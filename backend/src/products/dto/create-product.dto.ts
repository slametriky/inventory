import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsRequiredUlid } from '../../common/validators/is-required-ulid.decorator.js';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama barang wajib diisi' })
  @MaxLength(150)
  name!: string;

  @IsRequiredUlid({
    requiredMessage: 'Kategori wajib diisi',
    invalidMessage: 'categoryId harus berupa ULID yang valid',
  })
  categoryId!: string;
}
