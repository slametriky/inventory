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
import { CreateProductDto } from './dto/create-product.dto.js';
import { QueryProductsDto } from './dto/query-products.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Can(InventoryPolicy, 'readMaster')
  @Get()
  findAll(@Query() query: QueryProductsDto) {
    return this.productsService.findAll(query);
  }

  @Can(InventoryPolicy, 'readMaster')
  @Get(':id')
  findOne(@Param('id', ParseUlidPipe) id: string) {
    return this.productsService.findOne(id);
  }

  @Can(InventoryPolicy, 'readMaster')
  @Get(':id/movements')
  listMovements(
    @Param('id', ParseUlidPipe) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.productsService.listMovements(id, query);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Patch(':id')
  update(
    @Param('id', ParseUlidPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, dto);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Delete(':id')
  remove(@Param('id', ParseUlidPipe) id: string) {
    return this.productsService.remove(id);
  }
}
