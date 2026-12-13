import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { IsUlid } from '../../common/validators/is-ulid.decorator.js';

export class QueryProductsDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @IsUlid({ message: 'categoryId harus berupa ULID yang valid' })
  categoryId?: string;
}
