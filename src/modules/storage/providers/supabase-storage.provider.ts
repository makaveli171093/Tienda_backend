import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { StorageProvider, StoredFileResult, UploadFileInput } from '../storage.interface';

@Injectable()
export class SupabaseStorageProvider implements StorageProvider {
  private readonly logger = new Logger(SupabaseStorageProvider.name);
  private readonly supabaseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly bucket: string;

  constructor(private readonly configService: ConfigService) {
    this.supabaseUrl = this.configService.get<string>('SUPABASE_URL', '').replace(/\/+$/, '');
    this.serviceRoleKey = this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY', '');
    this.bucket = this.configService.get<string>('SUPABASE_STORAGE_BUCKET', 'tienda-media');
  }

  async upload(input: UploadFileInput): Promise<StoredFileResult> {
    const key = `${input.folder}/${randomUUID()}.${input.extension}`;
    const endpoint = `${this.supabaseUrl}/storage/v1/object/${this.bucket}/${key}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.serviceRoleKey}`,
        apikey: this.serviceRoleKey,
        'Content-Type': input.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(input.buffer),
    });

    if (!response.ok) {
      const body = await response.text();
      this.logger.error(`Error subiendo a Supabase Storage (${response.status}): ${body}`);
      throw new InternalServerErrorException('No se pudo almacenar la imagen.');
    }

    const publicUrl = `${this.supabaseUrl}/storage/v1/object/public/${this.bucket}/${key}`;
    return { key, url: publicUrl };
  }

  async delete(key: string): Promise<void> {
    const endpoint = `${this.supabaseUrl}/storage/v1/object/${this.bucket}`;
    const response = await fetch(endpoint, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.serviceRoleKey}`,
        apikey: this.serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: [key] }),
    });

    if (!response.ok) {
      this.logger.warn(`No se pudo eliminar ${key} en Supabase Storage (${response.status})`);
    }
  }
}
