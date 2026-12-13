import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsOptionalDefined } from '../../common/validators/is-optional-defined.decorator.js';
import { IsRequiredUlid } from '../../common/validators/is-required-ulid.decorator.js';

export class UpdateProductDto {
  @IsOptionalDefined()
  @IsString()
  @IsNotEmpty({ message: 'Nama barang tidak boleh kosong' })
  @MaxLength(150)
  name?: string;

  @IsOptionalDefined()
  @IsRequiredUlid({
    requiredMessage: 'Kategori tidak boleh kosong',
    invalidMessage: 'categoryId harus berupa ULID yang valid',
  })
  categoryId?: string;
}
