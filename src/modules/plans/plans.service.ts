import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { slugify } from '../../common/utils/slug.util';
import { AuditService } from '../audit/audit.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { PlansRepository } from './plans.repository';

@Injectable()
export class PlansService {
  constructor(
    private readonly plansRepository: PlansRepository,
    private readonly auditService: AuditService,
  ) {}

  findAllAdmin() {
    return this.plansRepository.findAllAdmin();
  }

  findPublicActive() {
    return this.plansRepository.findPublicActive();
  }

  async create(dto: CreatePlanDto, actorId: string, ipAddress?: string) {
    const slug = slugify(dto.slug || dto.name);
    const existing = await this.plansRepository.findBySlug(slug);
    if (existing) {
      throw new ConflictException({
        errorCode: ERROR_CODES.CONFLICT,
        message: `Ya existe un plan con el identificador "${slug}".`,
      });
    }

    const plan = await this.plansRepository.create({
      name: dto.name.trim(),
      slug,
      description: dto.description?.trim() || null,
      priceCents: dto.priceCents,
      currency: dto.currency ?? 'BOB',
      durationDays: dto.durationDays,
      maxProducts: dto.maxProducts,
      maxImagesPerProduct: dto.maxImagesPerProduct ?? 3,
      allowCustomTheme: dto.allowCustomTheme ?? false,
      isFeatured: dto.isFeatured ?? false,
      isActive: dto.isActive ?? true,
    });

    await this.auditService.log({
      actorId,
      action: 'PLAN_CREATED',
      entityType: 'HostingPlan',
      entityId: plan.id,
      after: plan,
      ipAddress,
    });

    return plan;
  }

  async update(id: string, dto: UpdatePlanDto, actorId: string, ipAddress?: string) {
    const current = await this.plansRepository.findById(id);
    if (!current) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'Plan de alojamiento no encontrado.',
      });
    }

    let nextSlug: string | undefined;
    if (dto.slug) {
      nextSlug = slugify(dto.slug);
      if (nextSlug !== current.slug) {
        const collision = await this.plansRepository.findBySlug(nextSlug);
        if (collision) {
          throw new ConflictException({
            errorCode: ERROR_CODES.CONFLICT,
            message: `Ya existe un plan con el identificador "${nextSlug}".`,
          });
        }
      }
    }

    const updated = await this.plansRepository.update(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
      ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
      ...(dto.priceCents !== undefined ? { priceCents: dto.priceCents } : {}),
      ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
      ...(dto.durationDays !== undefined ? { durationDays: dto.durationDays } : {}),
      ...(dto.maxProducts !== undefined ? { maxProducts: dto.maxProducts } : {}),
      ...(dto.maxImagesPerProduct !== undefined
        ? { maxImagesPerProduct: dto.maxImagesPerProduct }
        : {}),
      ...(dto.allowCustomTheme !== undefined ? { allowCustomTheme: dto.allowCustomTheme } : {}),
      ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });

    await this.auditService.log({
      actorId,
      action: 'PLAN_UPDATED',
      entityType: 'HostingPlan',
      entityId: id,
      before: current,
      after: updated,
      ipAddress,
    });

    return updated;
  }

  async remove(id: string, actorId: string, ipAddress?: string) {
    const current = await this.plansRepository.findById(id);
    if (!current) {
      throw new NotFoundException({
        errorCode: ERROR_CODES.NOT_FOUND,
        message: 'Plan de alojamiento no encontrado.',
      });
    }

    if (current._count.currentStores > 0) {
      throw new ConflictException({
        errorCode: ERROR_CODES.CONFLICT,
        message:
          'Este plan tiene tiendas asignadas actualmente. Desactívalo en lugar de eliminarlo.',
      });
    }

    await this.plansRepository.delete(id);

    await this.auditService.log({
      actorId,
      action: 'PLAN_DELETED',
      entityType: 'HostingPlan',
      entityId: id,
      before: current,
      ipAddress,
    });

    return { message: 'Plan eliminado correctamente.' };
  }
}
