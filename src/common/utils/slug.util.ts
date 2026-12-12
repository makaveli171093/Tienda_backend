import { BadRequestException } from '@nestjs/common';
import { RESERVED_SLUGS } from '../constants/marketplace.constants';
import { ERROR_CODES } from '../constants/error-codes';

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function assertValidStoreSlug(rawSlug: string): string {
  const clean = slugify(rawSlug);
  if (clean.length < 3) {
    throw new BadRequestException({
      errorCode: ERROR_CODES.VALIDATION_ERROR,
      message: 'El identificador URL (slug) debe tener al menos 3 caracteres alfanuméricos.',
    });
  }
  if (RESERVED_SLUGS.has(clean)) {
    throw new BadRequestException({
      errorCode: ERROR_CODES.SLUG_RESERVED,
      message: `El identificador "${clean}" está reservado por el sistema. Elige otro.`,
    });
  }
  return clean;
}
