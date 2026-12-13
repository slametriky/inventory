import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';

export const ULID_REGEX = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

@Injectable()
export class ParseUlidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!ULID_REGEX.test(value)) {
      throw new BadRequestException('Format ID ULID tidak valid');
    }
    return value.toUpperCase();
  }
}
