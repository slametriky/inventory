import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsOptionalDefined } from '../../common/validators/is-optional-defined.decorator.js';
import { IsUlid } from '../../common/validators/is-ulid.decorator.js';

export class UpdateProductDto {
  @IsOptionalDefined()
  @IsString()
  @IsNotEmpty({ message: 'Nama barang tidak boleh kosong' })
  @MaxLength(150)
  name?: string;

  @IsOptionalDefined()
  @IsString()
  @IsUlid({ message: 'categoryId harus berupa ULID yang valid' })
  categoryId?: string;
}
