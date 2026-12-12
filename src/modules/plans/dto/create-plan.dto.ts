import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ALLOWED_CURRENCIES, AllowedCurrency } from '../../../common/constants/marketplace.constants';

export class CreatePlanDto {
  @ApiProperty({ example: 'Plan Emprendedor' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ example: 'plan-emprendedor' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  slug?: string;

  @ApiPropertyOptional({ example: 'Ideal para pequeñas tiendas locales.' })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @ApiProperty({ example: 4900, description: 'Precio en centavos (ej. 4900 = Bs 49.00)' })
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceCents: number;

  @ApiPropertyOptional({ enum: ALLOWED_CURRENCIES, default: 'BOB' })
  @IsOptional()
  @IsIn(ALLOWED_CURRENCIES)
  currency?: AllowedCurrency = 'BOB';

  @ApiProperty({ example: 30, description: 'Duración del plan en días' })
  @IsInt()
  @Min(1)
  @Max(3650)
  durationDays: number;

  @ApiProperty({ example: 15, description: 'Máximo de productos activos permitidos' })
  @IsInt()
  @Min(1)
  @Max(50000)
  maxProducts: number;

  @ApiPropertyOptional({ example: 3, default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(15)
  maxImagesPerProduct?: number = 3;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  allowCustomTheme?: boolean = false;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean = false;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}
