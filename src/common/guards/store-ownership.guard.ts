import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Store } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../decorators/current-user.decorator';
import { ERROR_CODES } from '../constants/error-codes';

@Injectable()
export class StoreOwnershipGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
      store?: Store;
    }>();

    if (!request.user) {
      throw new ForbiddenException({
        errorCode: ERROR_CODES.FORBIDDEN,
        message: 'Usuario no autenticado.',
      });
    }

    const store = await this.prisma.store.findUnique({
      where: { ownerId: request.user.id },
    });

    if (!store) {
      throw new ForbiddenException({
        errorCode: ERROR_CODES.FORBIDDEN,
        message: 'No tienes una tienda asignada a tu cuenta.',
      });
    }

    request.store = store;
    return true;
  }
}
