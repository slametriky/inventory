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
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Can(InventoryPolicy, 'readMaster')
  @Get()
  findAll(@Query() query: PaginationQueryDto) {
    return this.categoriesService.findAll(query);
  }

  @Can(InventoryPolicy, 'readMaster')
  @Get(':id')
  findOne(@Param('id', ParseUlidPipe) id: string) {
    return this.categoriesService.findOne(id);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Post()
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Patch(':id')
  update(
    @Param('id', ParseUlidPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }

  @Can(InventoryPolicy, 'manageMaster')
  @Delete(':id')
  remove(@Param('id', ParseUlidPipe) id: string) {
    return this.categoriesService.remove(id);
  }
}
