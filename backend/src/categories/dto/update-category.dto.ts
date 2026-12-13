import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsOptionalDefined } from '../../common/validators/is-optional-defined.decorator.js';

export class UpdateCategoryDto {
  @IsOptionalDefined()
  @IsString()
  @IsNotEmpty({ message: 'Nama kategori tidak boleh kosong' })
  @MaxLength(100)
  name?: string;
}
