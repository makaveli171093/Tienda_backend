import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHmac, randomBytes, randomUUID } from 'crypto';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { AuditService } from '../audit/audit.service';
import { AuthRepository } from './auth.repository';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { AccessTokenPayload } from './strategies/jwt.strategy';

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    mustChangePassword: boolean;
    store: {
      id: string;
      name: string;
      slug: string;
      status: string;
      expiresAt: Date;
      currency: string;
    } | null;
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshSecret: string;
  private readonly refreshExpiresDays: number;
  private readonly accessExpiresIn: string;

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {
    this.refreshSecret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.refreshExpiresDays = this.configService.get<number>('JWT_REFRESH_EXPIRES_DAYS', 7);
    this.accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m');
  }

  private hashRefreshToken(rawToken: string): string {
    return createHmac('sha256', this.refreshSecret).update(rawToken).digest('hex');
  }

  private generateRawRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  private getRefreshExpiryDate(): Date {
    return new Date(Date.now() + this.refreshExpiresDays * 24 * 60 * 60 * 1000);
  }

  private async signAccessToken(userId: string, role: string): Promise<string> {
    const payload: AccessTokenPayload = {
      sub: userId,
      role,
      type: 'access',
    };
    return this.jwtService.signAsync(payload, {
      expiresIn: this.accessExpiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
    });
  }

  async login(
    dto: LoginDto,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthSessionResult> {
    const user = await this.authRepository.findUserByEmail(dto.email);
    if (!user || !user.isActive) {
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Credenciales inválidas o cuenta deshabilitada.',
      });
    }

    const isPasswordValid = await argon2.verify(user.passwordHash, dto.password).catch(() => false);
    if (!isPasswordValid) {
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Credenciales inválidas o cuenta deshabilitada.',
      });
    }

    const rawRefreshToken = this.generateRawRefreshToken();
    const tokenHash = this.hashRefreshToken(rawRefreshToken);
    const familyId = randomUUID();

    await Promise.all([
      this.authRepository.createRefreshToken({
        userId: user.id,
        tokenHash,
        familyId,
        expiresAt: this.getRefreshExpiryDate(),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      }),
      this.authRepository.updateLastLogin(user.id),
    ]);

    const accessToken = await this.signAccessToken(user.id, user.role);

    await this.auditService.log({
      actorId: user.id,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        store: user.store ?? null,
      },
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.UNAUTHORIZED,
        message: 'No hay sesión activa.',
      });
    }

    const tokenHash = this.hashRefreshToken(rawRefreshToken);
    const storedToken = await this.authRepository.findRefreshTokenByHash(tokenHash);

    if (!storedToken) {
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.TOKEN_REVOKED,
        message: 'Sesión inválida. Inicia sesión nuevamente.',
      });
    }

    // Detección de reutilización de Refresh Token (posible robo de token)
    if (storedToken.revokedAt !== null) {
      this.logger.warn(
        `Reutilización detectada en familia de refresh tokens (${storedToken.familyId}) para usuario ${storedToken.userId}. Revocando familia completa.`,
      );
      await this.authRepository.revokeTokenFamily(storedToken.familyId);
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.TOKEN_REVOKED,
        message: 'Se detectó actividad sospechosa en tu sesión. Inicia sesión nuevamente.',
      });
    }

    if (storedToken.expiresAt.getTime() <= Date.now() || !storedToken.user.isActive) {
      await this.authRepository.revokeTokenById(storedToken.id);
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.TOKEN_EXPIRED,
        message: 'Tu sesión expiró. Inicia sesión nuevamente.',
      });
    }

    const nextRawRefreshToken = this.generateRawRefreshToken();
    const nextTokenHash = this.hashRefreshToken(nextRawRefreshToken);

    await this.authRepository.rotateRefreshToken({
      oldTokenId: storedToken.id,
      userId: storedToken.userId,
      newTokenHash: nextTokenHash,
      familyId: storedToken.familyId,
      expiresAt: this.getRefreshExpiryDate(),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const accessToken = await this.signAccessToken(storedToken.user.id, storedToken.user.role);

    return {
      accessToken,
      refreshToken: nextRawRefreshToken,
      user: {
        id: storedToken.user.id,
        email: storedToken.user.email,
        fullName: storedToken.user.fullName,
        role: storedToken.user.role,
        mustChangePassword: storedToken.user.mustChangePassword,
        store: storedToken.user.store ?? null,
      },
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = this.hashRefreshToken(rawRefreshToken);
    const storedToken = await this.authRepository.findRefreshTokenByHash(tokenHash);
    if (storedToken) {
      await this.authRepository.revokeTokenFamily(storedToken.familyId);
    }
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthSessionResult> {
    const user = await this.authRepository.findUserWithPasswordById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.UNAUTHORIZED,
        message: 'Usuario no válido.',
      });
    }

    const currentMatches = await argon2
      .verify(user.passwordHash, dto.currentPassword)
      .catch(() => false);
    if (!currentMatches) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'La contraseña actual no es correcta.',
      });
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.VALIDATION_ERROR,
        message: 'La nueva contraseña debe ser diferente a la actual.',
      });
    }

    const newHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await this.authRepository.updatePasswordAndRevokeSessions(user.id, newHash);

    const rawRefreshToken = this.generateRawRefreshToken();
    await this.authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: this.hashRefreshToken(rawRefreshToken),
      familyId: randomUUID(),
      expiresAt: this.getRefreshExpiryDate(),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const profile = await this.authRepository.findUserProfileById(user.id);
    const accessToken = await this.signAccessToken(user.id, user.role);

    await this.auditService.log({
      actorId: user.id,
      action: 'AUTH_CHANGE_PASSWORD',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        mustChangePassword: false,
        store: profile?.store ?? null,
      },
    };
  }

  async getMe(userId: string) {
    const profile = await this.authRepository.findUserProfileById(userId);
    if (!profile || !profile.isActive) {
      throw new UnauthorizedException({
        errorCode: ERROR_CODES.UNAUTHORIZED,
        message: 'Usuario no encontrado.',
      });
    }
    return profile;
  }
}
