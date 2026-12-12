import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { StorageProvider, StoredFileResult, UploadFileInput } from '../storage.interface';

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);
  private readonly uploadRoot: string;
  private readonly publicApiUrl: string;

  constructor(private readonly configService: ConfigService) {
    const dir = this.configService.get<string>('LOCAL_UPLOAD_DIR', 'uploads');
    this.uploadRoot = path.resolve(process.cwd(), dir);
    this.publicApiUrl = this.configService
      .get<string>('PUBLIC_API_URL', 'http://localhost:3000')
      .replace(/\/+$/, '');
  }

  async upload(input: UploadFileInput): Promise<StoredFileResult> {
    const safeFilename = `${randomUUID()}.${input.extension}`;
    const key = `${input.folder}/${safeFilename}`;
    const targetDir = path.join(this.uploadRoot, input.folder);
    const fullPath = path.join(targetDir, safeFilename);

    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(fullPath, input.buffer);

    return {
      key,
      url: `${this.publicApiUrl}/uploads/${key}`,
    };
  }

  async delete(key: string): Promise<void> {
    const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(this.uploadRoot, normalized);

    if (!fullPath.startsWith(this.uploadRoot)) {
      this.logger.warn(`Intento de borrado fuera de directorio bloqueado: ${key}`);
      return;
    }

    try {
      await fs.unlink(fullPath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        this.logger.warn(`No se pudo eliminar el archivo local ${key}: ${String(err)}`);
      }
    }
  }
}
