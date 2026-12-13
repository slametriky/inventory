import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsUlid } from '../../common/validators/is-ulid.decorator.js';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama barang wajib diisi' })
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsUlid({ message: 'categoryId harus berupa ULID yang valid' })
  categoryId!: string;
}
