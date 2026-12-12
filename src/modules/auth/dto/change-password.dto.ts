import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  currentPassword: string;

  @ApiProperty({
    description: 'Mínimo 8 caracteres, incluyendo mayúscula, minúscula y número.',
  })
  @IsString()
  @MinLength(8, { message: 'La nueva contraseña debe tener al menos 8 caracteres.' })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'La nueva contraseña debe incluir al menos una mayúscula, una minúscula y un número.',
  })
  newPassword: string;
}
