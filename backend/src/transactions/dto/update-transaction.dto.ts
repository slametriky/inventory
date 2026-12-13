import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  IsNotEmpty,
  ValidateNested,
} from 'class-validator';
import { IsOptionalDefined } from '../../common/validators/is-optional-defined.decorator.js';
import { IsUlid } from '../../common/validators/is-ulid.decorator.js';
import { TransactionType } from '../../generated/prisma/enums.js';
import { TransactionItemDto } from './create-transaction.dto.js';

export class UpdateTransactionDto {
  @IsOptionalDefined()
  @IsString()
  @IsNotEmpty({ message: 'Nomor transaksi tidak boleh kosong' })
  @MaxLength(50)
  transactionNumber?: string;

  @IsOptionalDefined()
  @IsEnum(TransactionType, { message: 'Tipe transaksi harus IN atau OUT' })
  type?: TransactionType;

  @IsOptionalDefined()
  @IsDateString({}, { message: 'Format transactionDate harus ISO 8601' })
  transactionDate?: string;

  @IsOptional()
  @IsString()
  @IsUlid({ message: 'supplierId harus berupa ULID yang valid' })
  supplierId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptionalDefined()
  @IsArray({ message: 'items harus berupa array' })
  @ArrayMinSize(1, { message: 'Minimal terdapat 1 barang dalam transaksi' })
  @ValidateNested({ each: true })
  @Type(() => TransactionItemDto)
  items?: TransactionItemDto[];
}
