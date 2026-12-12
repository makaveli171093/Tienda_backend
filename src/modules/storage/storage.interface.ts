export interface UploadFileInput {
  buffer: Buffer;
  folder: 'stores' | 'products';
  mimeType: string;
  extension: string;
}

export interface StoredFileResult {
  key: string;
  url: string;
}

export interface StorageProvider {
  upload(input: UploadFileInput): Promise<StoredFileResult>;
  delete(key: string): Promise<void>;
}

export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');
