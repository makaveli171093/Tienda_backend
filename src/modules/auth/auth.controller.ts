import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CookieOptions, Request, Response } from 'express';
import { AllowPasswordChange } from '../../common/decorators/allow-password-change.decorator';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';

const REFRESH_COOKIE_NAME = 'refresh_token';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private buildRefreshCookieOptions(): CookieOptions {
    const days = this.configService.get<number>('JWT_REFRESH_EXPIRES_DAYS', 7);
    const secure = this.configService.get<boolean>('COOKIE_SECURE', false);
    const sameSite = this.configService.get<'lax' | 'strict' | 'none'>('COOKIE_SAME_SITE', 'lax');
    const domain = this.configService.get<string>('COOKIE_DOMAIN') || undefined;

    return {
      httpOnly: true,
      secure,
      sameSite,
      domain,
      path: '/',
      maxAge: days * 24 * 60 * 60 * 1000,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Iniciar sesión (Super Admin o Vendedor)' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, this.buildRefreshCookieOptions());

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Renueva el Access Token rotando el Refresh Token HttpOnly' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    try {
      const result = await this.authService.refresh(rawCookie, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, this.buildRefreshCookieOptions());

      return {
        accessToken: result.accessToken,
        user: result.user,
      };
    } catch (error) {
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/' });
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cierra la sesión y revoca la familia de Refresh Tokens' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await this.authService.logout(rawCookie);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/' });
    return { message: 'Sesión cerrada correctamente.' };
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @AllowPasswordChange()
  @ApiOperation({ summary: 'Obtiene el perfil del usuario autenticado' })
  async me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user.id);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @AllowPasswordChange()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Cambia la contraseña del usuario autenticado' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.changePassword(user.id, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, this.buildRefreshCookieOptions());

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }
}
