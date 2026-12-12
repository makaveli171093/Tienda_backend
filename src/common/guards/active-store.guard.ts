import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Store, StoreStatus } from '@prisma/client';
import { ERROR_CODES } from '../constants/error-codes';

@Injectable()
export class ActiveStoreGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ store?: Store }>();
    const store = request.store;

    if (!store) {
      throw new ForbiddenException({
        errorCode: ERROR_CODES.FORBIDDEN,
        message: 'No se encontró contexto de tienda.',
      });
    }

    if (store.status === StoreStatus.SUSPENDED) {
      throw new ForbiddenException({
        errorCode: ERROR_CODES.STORE_SUSPENDED,
        message: 'Tu tienda está suspendida. Contacta al administrador.',
      });
    }

    if (store.status === StoreStatus.EXPIRED || store.expiresAt.getTime() <= Date.now()) {
      throw new ForbiddenException({
        errorCode: ERROR_CODES.STORE_EXPIRED,
        message:
          'La vigencia de tu tienda ha expirado. Contacta al administrador para renovar tu plan.',
      });
    }

    if (store.status !== StoreStatus.ACTIVE) {
      throw new ForbiddenException({
        errorCode: ERROR_CODES.STORE_NOT_ACTIVE,
        message: 'Tu tienda aún no está activa para realizar esta operación.',
      });
    }

    return true;
  }
}
