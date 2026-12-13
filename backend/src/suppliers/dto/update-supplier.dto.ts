import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { IsOptionalDefined } from '../../common/validators/is-optional-defined.decorator.js';

export class UpdateSupplierDto {
  @IsOptionalDefined()
  @IsString()
  @IsNotEmpty({ message: 'Nama Supplier tidak boleh kosong' })
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  address?: string | null;
}
