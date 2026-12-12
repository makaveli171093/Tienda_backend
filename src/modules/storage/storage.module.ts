import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { STORAGE_PROVIDER } from './storage.interface';
import { LocalStorageProvider } from './providers/local-storage.provider';
import { SupabaseStorageProvider } from './providers/supabase-storage.provider';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [
    LocalStorageProvider,
    SupabaseStorageProvider,
    {
      provide: STORAGE_PROVIDER,
      inject: [ConfigService, LocalStorageProvider, SupabaseStorageProvider],
      useFactory: (
        config: ConfigService,
        localProvider: LocalStorageProvider,
        supabaseProvider: SupabaseStorageProvider,
      ) => {
        const driver = config.get<string>('STORAGE_DRIVER', 'local');
        return driver === 'supabase' ? supabaseProvider : localProvider;
      },
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
