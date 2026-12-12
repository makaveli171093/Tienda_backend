import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class PlansRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllAdmin() {
    return this.prisma.hostingPlan.findMany({
      orderBy: [{ isActive: 'desc' }, { priceCents: 'asc' }],
      include: {
        _count: {
          select: { currentStores: true, subscriptions: true },
        },
      },
    });
  }

  findPublicActive() {
    return this.prisma.hostingPlan.findMany({
      where: { isActive: true },
      orderBy: { priceCents: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        priceCents: true,
        currency: true,
        durationDays: true,
        maxProducts: true,
        maxImagesPerProduct: true,
        allowCustomTheme: true,
        isFeatured: true,
      },
    });
  }

  findById(id: string) {
    return this.prisma.hostingPlan.findUnique({
      where: { id },
      include: {
        _count: {
          select: { currentStores: true },
        },
      },
    });
  }

  findBySlug(slug: string) {
    return this.prisma.hostingPlan.findUnique({ where: { slug } });
  }

  create(data: Prisma.HostingPlanCreateInput) {
    return this.prisma.hostingPlan.create({ data });
  }

  update(id: string, data: Prisma.HostingPlanUpdateInput) {
    return this.prisma.hostingPlan.update({ where: { id }, data });
  }

  delete(id: string) {
    return this.prisma.hostingPlan.delete({ where: { id } });
  }
}
