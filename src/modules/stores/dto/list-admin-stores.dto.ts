import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class ListAdminStoresDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: ['ALL', 'ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'SUSPENDED', 'DRAFT'],
    default: 'ALL',
  })
  @IsOptional()
  @IsIn(['ALL', 'ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'SUSPENDED', 'DRAFT'])
  statusFilter?: 'ALL' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'SUSPENDED' | 'DRAFT' = 'ALL';
}
