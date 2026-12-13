import { Matches, type ValidationOptions } from 'class-validator';
import { ULID_REGEX } from '../pipes/parse-ulid.pipe.js';

export function IsUlid(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return Matches(ULID_REGEX, {
    message: 'Format ID ULID tidak valid',
    ...validationOptions,
  });
}
