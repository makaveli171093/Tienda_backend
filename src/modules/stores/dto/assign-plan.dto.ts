import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class AssignPlanDto {
  @ApiProperty({ description: 'UUID del plan de alojamiento a asignar o renovar' })
  @IsUUID()
  planId: string;

  @ApiPropertyOptional({
    default: true,
    description:
      'Si true y la tienda aún tiene días vigentes, suma la duración del plan a la fecha actual de vencimiento.',
  })
  @IsOptional()
  @IsBoolean()
  extendFromCurrentExpiry?: boolean = true;

  @ApiPropertyOptional({
    description: 'Fecha exacta de vencimiento manual (ISO 8601). Sobrescribe el cálculo automático.',
  })
  @IsOptional()
  @IsISO8601()
  customExpiresAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
