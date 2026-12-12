import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StoreStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ALLOWED_CURRENCIES, AllowedCurrency } from '../../../common/constants/marketplace.constants';

export class CreateStoreAdminDto {
  // Datos de la tienda
  @ApiProperty({ example: 'Panadería El Sol' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  storeName: string;

  @ApiPropertyOptional({ example: 'panaderia-el-sol' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: ALLOWED_CURRENCIES, default: 'BOB' })
  @IsOptional()
  @IsIn(ALLOWED_CURRENCIES)
  currency?: AllowedCurrency = 'BOB';

  @ApiPropertyOptional({ example: '71234567' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsappNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  address?: string;

  @ApiPropertyOptional({ enum: StoreStatus, default: StoreStatus.ACTIVE })
  @IsOptional()
  @IsEnum(StoreStatus)
  status?: StoreStatus = StoreStatus.ACTIVE;

  // Plan y vigencia
  @ApiProperty({ description: 'UUID del plan de alojamiento a asignar' })
  @IsUUID()
  planId: string;

  @ApiPropertyOptional({
    description: 'Fecha personalizada de vencimiento (ISO 8601). Si se omite, se calcula según el plan.',
  })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;

  @ApiPropertyOptional({ description: 'Nota administrativa de la asignación inicial' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;

  // Cuenta del Vendedor propietario
  @ApiProperty({ example: 'María López' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  ownerFullName: string;

  @ApiProperty({ example: 'maria@panaderiasol.bo' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'El correo del vendedor no es válido.' })
  ownerEmail: string;

  @ApiProperty({
    example: 'Temp1234!',
    description: 'Contraseña temporal inicial (el vendedor deberá cambiarla al entrar).',
  })
  @IsString()
  @MinLength(8, { message: 'La contraseña inicial debe tener al menos 8 caracteres.' })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'La contraseña debe incluir al menos una mayúscula, una minúscula y un número.',
  })
  ownerPassword: string;

  @ApiPropertyOptional({ example: '71234567' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  ownerPhone?: string;
}
