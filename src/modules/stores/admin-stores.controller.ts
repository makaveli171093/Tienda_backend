import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AssignPlanDto } from './dto/assign-plan.dto';
import { CreateStoreAdminDto } from './dto/create-store-admin.dto';
import { ListAdminStoresDto } from './dto/list-admin-stores.dto';
import { ResetVendorPasswordDto } from './dto/reset-vendor-password.dto';
import { UpdateStoreAdminDto } from './dto/update-store-admin.dto';
import { StoresService } from './stores.service';

@ApiTags('Admin - Tiendas y Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin')
export class AdminStoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get('dashboard/summary')
  @ApiOperation({ summary: 'Obtiene métricas globales, tiendas por vencer y auditoría reciente' })
  getDashboardSummary() {
    return this.storesService.getAdminDashboardSummary();
  }

  @Get('stores')
  @ApiOperation({ summary: 'Lista todas las tiendas con filtros de vigencia, estado y búsqueda' })
  listStores(@Query() query: ListAdminStoresDto) {
    return this.storesService.listAdminStores(query);
  }

  @Get('stores/:id')
  @ApiOperation({ summary: 'Obtiene el detalle completo e historial de planes de una tienda' })
  getStoreDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.storesService.getAdminStoreDetail(id);
  }

  @Post('stores')
  @ApiOperation({ summary: 'Crea una tienda nueva junto con su cuenta de vendedor y plan inicial' })
  createStore(
    @Body() dto: CreateStoreAdminDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.storesService.createStoreWithVendor(dto, user.id, req.ip);
  }

  @Patch('stores/:id')
  @ApiOperation({ summary: 'Modifica cualquier dato, estado o vigencia de una tienda' })
  updateStore(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStoreAdminDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.storesService.updateStoreAdmin(id, dto, user.id, req.ip);
  }

  @Post('stores/:id/assign-plan')
  @ApiOperation({ summary: 'Asigna, mejora o renueva el plan de alojamiento de una tienda' })
  assignPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignPlanDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.storesService.assignPlan(id, dto, user.id, req.ip);
  }

  @Post('stores/:id/reset-vendor-password')
  @ApiOperation({ summary: 'Restablece la contraseña temporal del vendedor de una tienda' })
  resetVendorPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetVendorPasswordDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.storesService.resetVendorPassword(id, dto, user.id, req.ip);
  }
}
