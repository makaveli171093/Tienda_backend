import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StoreStatus, SubscriptionStatus, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { DEFAULT_STORE_THEME } from '../../common/constants/marketplace.constants';
import { normalizeAndValidatePhone } from '../../common/utils/phone.util';
import { assertValidStoreSlug } from '../../common/utils/slug.util';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AssignPlanDto } from './dto/assign-plan.dto';
import { CreateStoreAdminDto } from './dto/create-store-admin.dto';
import { ListAdminStoresDto } from './dto/list-admin-stores.dto';
import { ResetVendorPasswordDto } from './dto/reset-vendor-password.dto';
import { UpdateStoreAdminDto } from './dto/update-store-admin.dto';
import { StoresRepository } from './stores.repository';

function computeEffectiveStatus(status: StoreStatus, expiresAt: Date): StoreStatus {
  if (status === StoreStatus.ACTIVE && expiresAt.getTime() <= Date.now()) {
    return StoreStatus.EXPIRED;
  }
  return status;
}

function computeDaysRemaining(expiresAt: Date): number {
  const diffMs = expiresAt.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

@Injectable()
export class StoresService {
  private readonly defaultPhonePrefix: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storesRepository: StoresRepository,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
  ) {
    this.defaultPhonePrefix = this.configService.get<string>('DEFAULT_PHONE_COUNTRY_CODE', '+591');
  }

  async getAdminDashboardSummary() {
    const summary = await this.storesRepository.getDashboardSummary();
    return {
      ...summary,
      expiringList: summary.expiringList.map((s) => ({
        ...s,
        effectiveStatus: computeEffectiveStatus(s.status, s.expiresAt),
        daysRemaining: computeDaysRemaining(s.expiresAt),
      })),
    };
  }

  async listAdminStores(query: ListAdminStoresDto) {
    const result = await this.storesRepository.findPaginatedAdmin(query);
    return {
      items: result.items.map((store) => {
        const activeSub = store.subscriptions[0] ?? null;
        return {
          ...store,
          effectiveStatus: computeEffectiveStatus(store.status, store.expiresAt),
          daysRemaining: computeDaysRemaining(store.expiresAt),
          activeSubscription: activeSub,
        };
      }),
      meta: result.meta,
    };
  }

  async getAdminStoreDetail(id: string) {
    const store = await this.storesRepository.findByIdAdmin(id);
    if (!store) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'Tienda no encontrada.',
      });
    }

    return {
      ...store,
      effectiveStatus: computeEffectiveStatus(store.status, store.expiresAt),
      daysRemaining: computeDaysRemaining(store.expiresAt),
    };
  }

  async createStoreWithVendor(dto: CreateStoreAdminDto, adminId: string, ipAddress?: string) {
    const slug = assertValidStoreSlug(dto.slug || dto.storeName);

    const [existingSlug, existingOwner, plan] = await Promise.all([
      this.storesRepository.findBySlug(slug),
      this.storesRepository.findUserByEmail(dto.ownerEmail),
      this.storesRepository.findPlanById(dto.planId),
    ]);

    if (existingSlug) {
      throw new ConflictException({
        errorCode: ERROR_CODES.CONFLICT,
        message: `El slug de tienda "${slug}" ya está en uso.`,
      });
    }

    if (existingOwner) {
      throw new ConflictException({
        errorCode: ERROR_CODES.CONFLICT,
        message: `Ya existe un usuario registrado con el correo "${dto.ownerEmail}".`,
      });
    }

    if (!plan) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'El plan de alojamiento seleccionado no existe.',
      });
    }

    let normalizedWhatsapp: string | null = null;
    if (dto.whatsappNumber?.trim()) {
      const phoneCheck = normalizeAndValidatePhone(dto.whatsappNumber, this.defaultPhonePrefix);
      if (!phoneCheck.valid) {
        throw new BadRequestException({
          errorCode: ERROR_CODES.INVALID_PHONE,
          message: phoneCheck.reason || 'Número de WhatsApp inválido.',
        });
      }
      normalizedWhatsapp = phoneCheck.normalized;
    }

    let normalizedOwnerPhone: string | null = null;
    if (dto.ownerPhone?.trim()) {
      const phoneCheck = normalizeAndValidatePhone(dto.ownerPhone, this.defaultPhonePrefix);
      if (!phoneCheck.valid) {
        throw new BadRequestException({
          errorCode: ERROR_CODES.INVALID_PHONE,
          message: phoneCheck.reason || 'Teléfono del vendedor inválido.',
        });
      }
      normalizedOwnerPhone = phoneCheck.normalized;
    }

    const startsAt = new Date();
    const expiresAt = dto.expiresAt
      ? new Date(dto.expiresAt)
      : new Date(startsAt.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

    if (Number.isNaN(expiresAt.getTime())) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.VALIDATION_ERROR,
        message: 'La fecha de vencimiento proporcionada no es válida.',
      });
    }

    const passwordHash = await argon2.hash(dto.ownerPassword, { type: argon2.argon2id });

    const created = await this.prisma.$transaction(async (tx) => {
      const owner = await tx.user.create({
        data: {
          email: dto.ownerEmail,
          passwordHash,
          fullName: dto.ownerFullName.trim(),
          phone: normalizedOwnerPhone,
          role: UserRole.VENDOR,
          isActive: true,
          mustChangePassword: true,
        },
      });

      const store = await tx.store.create({
        data: {
          ownerId: owner.id,
          currentPlanId: plan.id,
          name: dto.storeName.trim(),
          slug,
          description: dto.description?.trim() || null,
          currency: dto.currency ?? 'BOB',
          whatsappNumber: normalizedWhatsapp,
          address: dto.address?.trim() || null,
          status: dto.status ?? StoreStatus.ACTIVE,
          themeConfig: DEFAULT_STORE_THEME,
          expiresAt,
        },
      });

      const subscription = await tx.storeSubscription.create({
        data: {
          storeId: store.id,
          planId: plan.id,
          assignedByAdminId: adminId,
          planNameSnapshot: plan.name,
          priceCentsSnapshot: plan.priceCents,
          currencySnapshot: plan.currency,
          durationDaysSnapshot: plan.durationDays,
          maxProductsSnapshot: plan.maxProducts,
          maxImagesSnapshot: plan.maxImagesPerProduct,
          allowCustomThemeSnapshot: plan.allowCustomTheme,
          isFeaturedSnapshot: plan.isFeatured,
          startsAt,
          expiresAt,
          status: SubscriptionStatus.ACTIVE,
          notes: dto.notes?.trim() || 'Asignación inicial de tienda',
        },
      });

      return { store, owner, subscription };
    });

    await this.auditService.log({
      actorId: adminId,
      action: 'STORE_CREATED',
      entityType: 'Store',
      entityId: created.store.id,
      after: {
        storeName: created.store.name,
        slug: created.store.slug,
        ownerEmail: created.owner.email,
        planName: plan.name,
        expiresAt: created.store.expiresAt,
      },
      ipAddress,
    });

    return this.getAdminStoreDetail(created.store.id);
  }

  async updateStoreAdmin(
    id: string,
    dto: UpdateStoreAdminDto,
    adminId: string,
    ipAddress?: string,
  ) {
    const current = await this.storesRepository.findByIdAdmin(id);
    if (!current) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'Tienda no encontrada.',
      });
    }

    let nextSlug: string | undefined;
    if (dto.slug !== undefined) {
      nextSlug = assertValidStoreSlug(dto.slug);
      if (nextSlug !== current.slug) {
        const collision = await this.storesRepository.findBySlug(nextSlug);
        if (collision) {
          throw new ConflictException({
            errorCode: ERROR_CODES.CONFLICT,
            message: `El slug "${nextSlug}" ya está en uso por otra tienda.`,
          });
        }
      }
    }

    let nextWhatsapp: string | null | undefined;
    if (dto.whatsappNumber !== undefined) {
      if (dto.whatsappNumber.trim() === '') {
        nextWhatsapp = null;
      } else {
        const check = normalizeAndValidatePhone(dto.whatsappNumber, this.defaultPhonePrefix);
        if (!check.valid) {
          throw new BadRequestException({
            errorCode: ERROR_CODES.INVALID_PHONE,
            message: check.reason || 'Número de WhatsApp inválido.',
          });
        }
        nextWhatsapp = check.normalized;
      }
    }

    let nextExpiresAt: Date | undefined;
    if (dto.expiresAt !== undefined) {
      nextExpiresAt = new Date(dto.expiresAt);
      if (Number.isNaN(nextExpiresAt.getTime())) {
        throw new BadRequestException({
          errorCode: ERROR_CODES.VALIDATION_ERROR,
          message: 'Fecha de vencimiento inválida.',
        });
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.store.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
          ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
          ...(nextWhatsapp !== undefined ? { whatsappNumber: nextWhatsapp } : {}),
          ...(dto.contactEmail !== undefined
            ? { contactEmail: dto.contactEmail.trim() || null }
            : {}),
          ...(dto.address !== undefined ? { address: dto.address.trim() || null } : {}),
          ...(dto.businessHours !== undefined
            ? { businessHours: dto.businessHours.trim() || null }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(nextExpiresAt !== undefined ? { expiresAt: nextExpiresAt } : {}),
        },
      });

      if (nextExpiresAt !== undefined) {
        await tx.storeSubscription.updateMany({
          where: { storeId: id, status: SubscriptionStatus.ACTIVE },
          data: { expiresAt: nextExpiresAt },
        });
      }

      if (dto.ownerFullName !== undefined || dto.ownerIsActive !== undefined) {
        await tx.user.update({
          where: { id: current.ownerId },
          data: {
            ...(dto.ownerFullName !== undefined ? { fullName: dto.ownerFullName.trim() } : {}),
            ...(dto.ownerIsActive !== undefined ? { isActive: dto.ownerIsActive } : {}),
          },
        });
        if (dto.ownerIsActive === false) {
          await tx.refreshToken.updateMany({
            where: { userId: current.ownerId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }
    });

    const updated = await this.getAdminStoreDetail(id);

    await this.auditService.log({
      actorId: adminId,
      action: 'STORE_UPDATED',
      entityType: 'Store',
      entityId: id,
      before: {
        name: current.name,
        slug: current.slug,
        status: current.status,
        currency: current.currency,
        expiresAt: current.expiresAt,
      },
      after: {
        name: updated.name,
        slug: updated.slug,
        status: updated.status,
        currency: updated.currency,
        expiresAt: updated.expiresAt,
      },
      ipAddress,
    });

    return updated;
  }

  async assignPlan(storeId: string, dto: AssignPlanDto, adminId: string, ipAddress?: string) {
    const [store, plan] = await Promise.all([
      this.storesRepository.findByIdAdmin(storeId),
      this.storesRepository.findPlanById(dto.planId),
    ]);

    if (!store) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'Tienda no encontrada.',
      });
    }
    if (!plan) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'Plan de alojamiento no encontrado.',
      });
    }

    const now = new Date();
    let newExpiresAt: Date;

    if (dto.customExpiresAt) {
      newExpiresAt = new Date(dto.customExpiresAt);
      if (Number.isNaN(newExpiresAt.getTime())) {
        throw new BadRequestException({
          errorCode: ERROR_CODES.VALIDATION_ERROR,
          message: 'La fecha de vencimiento personalizada no es válida.',
        });
      }
    } else {
      const baseDate =
        dto.extendFromCurrentExpiry !== false && store.expiresAt.getTime() > now.getTime()
          ? store.expiresAt
          : now;
      newExpiresAt = new Date(baseDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.storeSubscription.updateMany({
        where: { storeId, status: SubscriptionStatus.ACTIVE },
        data: { status: SubscriptionStatus.SUPERSEDED },
      });

      await tx.storeSubscription.create({
        data: {
          storeId,
          planId: plan.id,
          assignedByAdminId: adminId,
          planNameSnapshot: plan.name,
          priceCentsSnapshot: plan.priceCents,
          currencySnapshot: plan.currency,
          durationDaysSnapshot: plan.durationDays,
          maxProductsSnapshot: plan.maxProducts,
          maxImagesSnapshot: plan.maxImagesPerProduct,
          allowCustomThemeSnapshot: plan.allowCustomTheme,
          isFeaturedSnapshot: plan.isFeatured,
          startsAt: now,
          expiresAt: newExpiresAt,
          status: SubscriptionStatus.ACTIVE,
          notes: dto.notes?.trim() || null,
        },
      });

      await tx.store.update({
        where: { id: storeId },
        data: {
          currentPlanId: plan.id,
          expiresAt: newExpiresAt,
          status: StoreStatus.ACTIVE,
        },
      });
    });

    await this.auditService.log({
      actorId: adminId,
      action: 'STORE_PLAN_ASSIGNED',
      entityType: 'Store',
      entityId: storeId,
      before: {
        planName: store.currentPlan?.name ?? null,
        expiresAt: store.expiresAt,
        status: store.status,
      },
      after: {
        planName: plan.name,
        maxProducts: plan.maxProducts,
        expiresAt: newExpiresAt,
        status: StoreStatus.ACTIVE,
        notes: dto.notes ?? null,
      },
      ipAddress,
    });

    return this.getAdminStoreDetail(storeId);
  }

  async resetVendorPassword(
    storeId: string,
    dto: ResetVendorPasswordDto,
    adminId: string,
    ipAddress?: string,
  ) {
    const store = await this.storesRepository.findByIdAdmin(storeId);
    if (!store) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'Tienda no encontrada.',
      });
    }

    const newHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: store.ownerId },
        data: {
          passwordHash: newHash,
          mustChangePassword: true,
        },
      });
      await tx.refreshToken.updateMany({
        where: { userId: store.ownerId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await this.auditService.log({
      actorId: adminId,
      action: 'VENDOR_PASSWORD_RESET',
      entityType: 'User',
      entityId: store.ownerId,
      after: { storeId, mustChangePassword: true },
      ipAddress,
    });

    return {
      message: 'Contraseña temporal restablecida. El vendedor deberá cambiarla al iniciar sesión.',
    };
  }
}
