import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsOptionalDefined } from '../../common/validators/is-optional-defined.decorator.js';
import { IsUlid } from '../../common/validators/is-ulid.decorator.js';
import { TransactionType } from '../../generated/prisma/enums.js';

export class TransactionItemDto {
  @IsString()
  @IsUlid({ message: 'productId harus berupa ULID yang valid' })
  productId!: string;

  @Type(() => Number)
  @IsInt({ message: 'qty harus berupa bilangan bulat' })
  @Min(1, { message: 'Jumlah barang minimal 1' })
  qty!: number;
}

export class CreateTransactionDto {
  @IsEnum(TransactionType, { message: 'Tipe transaksi harus IN atau OUT' })
  type!: TransactionType;

  @IsOptionalDefined()
  @IsString()
  @IsUlid({ message: 'supplierId harus berupa ULID yang valid' })
  supplierId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsArray({ message: 'items harus berupa array' })
  @ArrayMinSize(1, { message: 'Minimal terdapat 1 barang dalam transaksi' })
  @ValidateNested({ each: true })
  @Type(() => TransactionItemDto)
  items!: TransactionItemDto[];
}
