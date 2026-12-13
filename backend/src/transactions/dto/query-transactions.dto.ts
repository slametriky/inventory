import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { IsUlid } from '../../common/validators/is-ulid.decorator.js';
import { TransactionType } from '../../generated/prisma/enums.js';

export class QueryTransactionsDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(TransactionType, { message: 'Tipe transaksi harus IN atau OUT' })
  type?: TransactionType;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  isCanceled?: boolean;

  @IsOptional()
  @IsString()
  @IsUlid({ message: 'productId harus berupa ULID yang valid' })
  productId?: string;

  @IsOptional()
  @IsString()
  @IsUlid({ message: 'supplierId harus berupa ULID yang valid' })
  supplierId?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Format startDate harus ISO 8601' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Format endDate harus ISO 8601' })
  endDate?: string;
}
