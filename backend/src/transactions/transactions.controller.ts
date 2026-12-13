import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth.types.js';
import { InventoryPolicy } from '../auth/policies/inventory.policy.js';
import { ParseUlidPipe } from '../common/pipes/parse-ulid.pipe.js';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { QueryTransactionsDto } from './dto/query-transactions.dto.js';
import { UpdateTransactionDto } from './dto/update-transaction.dto.js';
import { TransactionsService } from './transactions.service.js';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Can(InventoryPolicy, 'readTransaction')
  @Get()
  findAll(@Query() query: QueryTransactionsDto) {
    return this.transactionsService.findAll(query);
  }

  @Can(InventoryPolicy, 'readTransaction')
  @Get(':id')
  findOne(@Param('id', ParseUlidPipe) id: string) {
    return this.transactionsService.findOne(id);
  }

  @Can(InventoryPolicy, 'createTransaction')
  @Post()
  create(
    @Body() dto: CreateTransactionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactionsService.create(dto, user.id);
  }

  @Can(InventoryPolicy, 'manageTransaction')
  @Patch(':id')
  update(
    @Param('id', ParseUlidPipe) id: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.transactionsService.update(id, dto);
  }

  @Can(InventoryPolicy, 'manageTransaction')
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(
    @Param('id', ParseUlidPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactionsService.cancel(id, user.id);
  }

  @Can(InventoryPolicy, 'manageTransaction')
  @Delete(':id')
  remove(
    @Param('id', ParseUlidPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactionsService.cancel(id, user.id);
  }
}
