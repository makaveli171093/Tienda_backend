import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ERROR_CODES } from '../../common/constants/error-codes';
import { detectImageTypeFromBuffer } from '../../common/utils/file-validation.util';
import { STORAGE_PROVIDER, StorageProvider, StoredFileResult } from './storage.interface';

@Injectable()
export class StorageService {
  private readonly maxBytes: number;

  constructor(
    @Inject(STORAGE_PROVIDER) private readonly provider: StorageProvider,
    private readonly configService: ConfigService,
  ) {
    const maxMb = this.configService.get<number>('MAX_IMAGE_SIZE_MB', 3);
    this.maxBytes = Math.floor(maxMb * 1024 * 1024);
  }

  async uploadValidatedImage(
    buffer: Buffer,
    folder: 'stores' | 'products',
  ): Promise<StoredFileResult> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.VALIDATION_ERROR,
        message: 'El archivo de imagen está vacío.',
      });
    }

    if (buffer.length > this.maxBytes) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.FILE_TOO_LARGE,
        message: `La imagen supera el tamaño máximo permitido (${Math.round(this.maxBytes / (1024 * 1024))} MB).`,
      });
    }

    const detected = detectImageTypeFromBuffer(buffer);
    if (!detected) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.INVALID_FILE_TYPE,
        message: 'Solo se permiten imágenes reales en formato JPEG, PNG o WebP.',
      });
    }

    return this.provider.upload({
      buffer,
      folder,
      mimeType: detected.mime,
      extension: detected.ext,
    });
  }

  async deleteFile(key: string): Promise<void> {
    if (!key) return;
    await this.provider.delete(key);
  }
}
