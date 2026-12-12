import { Injectable } from '@nestjs/common';
import { Prisma, StoreStatus, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ListAdminStoresDto } from './dto/list-admin-stores.dto';

@Injectable()
export class StoresRepository {
  constructor(private readonly prisma: PrismaService) {}

  findBySlug(slug: string) {
    return this.prisma.store.findUnique({ where: { slug } });
  }

  findUserByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findPlanById(planId: string) {
    return this.prisma.hostingPlan.findUnique({ where: { id: planId } });
  }

  findByIdAdmin(id: string) {
    return this.prisma.store.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            isActive: true,
            mustChangePassword: true,
            lastLoginAt: true,
          },
        },
        currentPlan: true,
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            assignedByAdmin: {
              select: { id: true, fullName: true, email: true },
            },
          },
        },
        _count: {
          select: {
            products: { where: { status: { not: 'ARCHIVED' } } },
            orders: true,
          },
        },
      },
    });
  }

  async findPaginatedAdmin(query: ListAdminStoresDto) {
    const now = new Date();
    const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const conditions: Prisma.StoreWhereInput[] = [];

    if (query.search) {
      conditions.push({
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { owner: { fullName: { contains: query.search, mode: 'insensitive' } } },
          { owner: { email: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }

    switch (query.statusFilter) {
      case 'ACTIVE':
        conditions.push({ status: StoreStatus.ACTIVE, expiresAt: { gt: now } });
        break;
      case 'EXPIRING_SOON':
        conditions.push({
          status: StoreStatus.ACTIVE,
          expiresAt: { gt: now, lte: inSevenDays },
        });
        break;
      case 'EXPIRED':
        conditions.push({
          OR: [
            { status: StoreStatus.EXPIRED },
            { status: StoreStatus.ACTIVE, expiresAt: { lte: now } },
          ],
        });
        break;
      case 'SUSPENDED':
        conditions.push({ status: StoreStatus.SUSPENDED });
        break;
      case 'DRAFT':
        conditions.push({ status: StoreStatus.DRAFT });
        break;
      default:
        break;
    }

    const where: Prisma.StoreWhereInput = conditions.length > 0 ? { AND: conditions } : {};

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          owner: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phone: true,
              isActive: true,
              mustChangePassword: true,
            },
          },
          currentPlan: {
            select: { id: true, name: true, priceCents: true, currency: true, durationDays: true },
          },
          subscriptions: {
            where: { status: SubscriptionStatus.ACTIVE },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          _count: {
            select: {
              products: { where: { status: { not: 'ARCHIVED' } } },
              orders: true,
            },
          },
        },
      }),
      this.prisma.store.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getDashboardSummary() {
    const now = new Date();
    const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      totalStores,
      activeStores,
      expiringSoonStores,
      expiredStores,
      suspendedStores,
      totalProducts,
      totalOrders,
      activePlans,
      expiringList,
      recentAudits,
    ] = await Promise.all([
      this.prisma.store.count(),
      this.prisma.store.count({
        where: { status: StoreStatus.ACTIVE, expiresAt: { gt: now } },
      }),
      this.prisma.store.count({
        where: { status: StoreStatus.ACTIVE, expiresAt: { gt: now, lte: inSevenDays } },
      }),
      this.prisma.store.count({
        where: {
          OR: [
            { status: StoreStatus.EXPIRED },
            { status: StoreStatus.ACTIVE, expiresAt: { lte: now } },
          ],
        },
      }),
      this.prisma.store.count({ where: { status: StoreStatus.SUSPENDED } }),
      this.prisma.product.count({ where: { status: { not: 'ARCHIVED' } } }),
      this.prisma.order.count(),
      this.prisma.hostingPlan.count({ where: { isActive: true } }),
      this.prisma.store.findMany({
        where: { status: StoreStatus.ACTIVE, expiresAt: { lte: inSevenDays } },
        orderBy: { expiresAt: 'asc' },
        take: 6,
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          expiresAt: true,
          owner: { select: { fullName: true, email: true } },
          currentPlan: { select: { name: true } },
        },
      }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          actor: { select: { id: true, fullName: true, email: true, role: true } },
        },
      }),
    ]);

    return {
      metrics: {
        totalStores,
        activeStores,
        expiringSoonStores,
        expiredStores,
        suspendedStores,
        totalProducts,
        totalOrders,
        activePlans,
      },
      expiringList,
      recentAudits,
    };
  }
}
