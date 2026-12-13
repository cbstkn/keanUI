'use client';

import { type ReactElement, useId } from 'react';
import {
  type FieldPath,
  type FieldPathByValue,
  type FieldValues,
  type RegisterOptions,
  type UseControllerProps,
  type UseFormProps,
  type UseFormRegisterReturn,
  type UseFormReturn,
  useController,
  useForm as useHookForm,
} from 'react-hook-form';

import type { SegmentedControlProps } from '../choices/segmented-control.tsx';
import { FieldError } from '../states/field-error.tsx';

export type FieldBinding<Name extends string> = UseFormRegisterReturn<Name> & {
  readonly 'aria-busy'?: true | undefined;
  readonly 'aria-invalid': true | undefined;
  readonly 'aria-describedby': string | undefined;
};

export type Form<T extends FieldValues, Context = unknown, Output extends FieldValues = T> = UseFormReturn<T, Context, Output> & {
  field<Name extends FieldPath<T>>(name: Name, rules?: RegisterOptions<T, Name>, hintId?: string): FieldBinding<Name>;
  error(name: FieldPath<T>): ReactElement | null;
  errorId(name: FieldPath<T>): string | undefined;
};

/** Keep React Hook Form's return values, resolver and submit semantics. Only add the field to error link. */
export function useForm<T extends FieldValues, Context = unknown, Output extends FieldValues = T>(
  options?: UseFormProps<T, Context, Output>,
): Form<T, Context, Output> {
  const instance = useId();
  const form = useHookForm<T, Context, Output>({ mode: 'onTouched', ...options });
  const state = (name: FieldPath<T>) => form.getFieldState(name, form.formState);
  const errorId = (name: FieldPath<T>) => state(name).error?.message ? instance + '-' + encodeURIComponent(name) + '-error' : undefined;

  return {
    ...form,
    errorId,
    field(name, rules, hintId) {
      const id = errorId(name);
      return {
        ...form.register(name, rules),
        'aria-busy': state(name).isValidating || undefined,
        'aria-invalid': state(name).invalid || undefined,
        'aria-describedby': hintId && id ? hintId + ' ' + id : hintId || id,
      };
    },
    error(name) {
      const message = state(name).error?.message;
      return message ? <FieldError id={errorId(name)} role="alert">{message}</FieldError> : null;
    },
  };
}

/** A controlled radio group can report blur once for the group and receive focus on a failed submit. */
export function useSegmentedField<T extends FieldValues, Name extends FieldPathByValue<T, string | undefined>, Context, Output extends FieldValues>(
  form: Form<T, Context, Output>,
  name: Name,
  rules?: UseControllerProps<T, Name, Output>['rules'],
): Pick<SegmentedControlProps, 'name' | 'value' | 'onValueChange' | 'onBlur' | 'inputRef' | 'disabled' | 'busy' | 'invalid' | 'describedBy'> {
  const { field, fieldState } = useController<T, Name, Output>({ control: form.control, name, ...(rules && { rules }) });
  return {
    name,
    value: field.value ?? '',
    onValueChange: field.onChange,
    onBlur: field.onBlur,
    inputRef: field.ref,
    disabled: field.disabled,
    busy: fieldState.isValidating,
    invalid: fieldState.invalid,
    describedBy: form.errorId(name),
  };
}
