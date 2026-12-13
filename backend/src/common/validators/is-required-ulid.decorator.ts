import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';
import { ULID_REGEX } from '../pipes/parse-ulid.pipe.js';

/**
 * Validates a required ULID field in two steps:
 * - empty (`undefined`, `null`, `''`) -> "wajib diisi" message
 * - non-empty but malformed -> "tidak valid" message
 *
 * Only one error is reported per field, so the response never contains
 * both messages at once.
 */
export function IsRequiredUlid(
  validationOptions?: ValidationOptions & {
    requiredMessage?: string;
    invalidMessage?: string;
  },
): PropertyDecorator {
  const requiredMessage =
    validationOptions?.requiredMessage ?? 'Field ini wajib diisi';
  const invalidMessage =
    validationOptions?.invalidMessage ?? 'Format ID ULID tidak valid';

  return (object: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isRequiredUlid',
      target: object.constructor,
      propertyName: propertyName as string,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (value === undefined || value === null || value === '') {
            return false;
          }
          return typeof value === 'string' && ULID_REGEX.test(value);
        },
        defaultMessage(args: ValidationArguments): string {
          const value = args.value;
          if (value === undefined || value === null || value === '') {
            return requiredMessage;
          }
          return invalidMessage;
        },
      },
    });
  };
}
