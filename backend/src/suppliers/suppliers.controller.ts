import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { InventoryPolicy } from '../auth/policies/inventory.policy.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { ParseUlidPipe } from '../common/pipes/parse-ulid.pipe.js';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';
import { SuppliersService } from './suppliers.service.js';

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Can(InventoryPolicy, 'readMaster')
  @Get()
  findAll(@Query() query: PaginationQueryDto) {
    return this.suppliersService.findAll(query);
  }

  @Can(InventoryPolicy, 'readMaster')
  @Get(':id')
  findOne(@Param('id', ParseUlidPipe) id: string) {
    return this.suppliersService.findOne(id);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Post()
  create(@Body() dto: CreateSupplierDto) {
    return this.suppliersService.create(dto);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Patch(':id')
  update(
    @Param('id', ParseUlidPipe) id: string,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.suppliersService.update(id, dto);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Delete(':id')
  remove(@Param('id', ParseUlidPipe) id: string) {
    return this.suppliersService.remove(id);
  }
}
