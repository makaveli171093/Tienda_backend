import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditRepository, ListAuditLogsParams } from './audit.repository';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'currentPassword',
  'newPassword',
  'refreshToken',
  'tokenHash',
  'accessToken',
]);

function sanitizeForAudit(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  try {
    const serialized = JSON.stringify(value, (key, val) => {
      if (SENSITIVE_KEYS.has(key)) return '[REDACTED]';
      return val;
    });
    return JSON.parse(serialized) as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

export interface LogAuditInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly auditRepository: AuditRepository) {}

  async log(input: LogAuditInput): Promise<void> {
    try {
      await this.auditRepository.create({
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        beforeJson: sanitizeForAudit(input.before),
        afterJson: sanitizeForAudit(input.after),
        ipAddress: input.ipAddress,
      });
    } catch (error) {
      this.logger.error(`Error guardando AuditLog (${input.action}): ${String(error)}`);
    }
  }

  async list(params: ListAuditLogsParams) {
    return this.auditRepository.findPaginated(params);
  }
}
