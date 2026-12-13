import { ValidateIf, type ValidationOptions } from 'class-validator';

/**
 * Allows a field to be omitted (`undefined`), while still running subsequent
 * validators if `null` or any other value is explicitly sent.
 */
export function IsOptionalDefined(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateIf((_, value) => value !== undefined, validationOptions);
}
