'use client';
import { bindInput, type InputKind, type InputOptions, type InputValues } from '@keanui/ui-inputs';
import { useEffectEvent, useLayoutEffect, useReducer, useRef } from 'react';

import { useUi } from '../provider/context.ts';

export interface InputProps<T> extends InputOptions {
  readonly value?: T;
  readonly defaultValue?: T;
  readonly onValueChange?: (value: T) => void;
}

function control<K extends InputKind>(kind: K) {
  return function Input({ value, defaultValue, onValueChange, ...options }: InputProps<InputValues[K]>) {
    const { locale } = useUi();
    const host = useRef<HTMLDivElement>(null);
    const field = useRef<ReturnType<typeof bindInput<K>> | null>(null);
    const [, refresh] = useReducer(previous => !previous, false);
    const change = useEffectEvent((next: InputValues[K]) => {
      // Reapply a controlled value even when its owner declines an edit.
      if (value !== undefined) refresh();
      onValueChange?.(next);
    });
    useLayoutEffect(() => {
      if (!host.current) return;
      const initial = field.current === null;
      field.current ??= bindInput(host.current, kind, next => change(next));
      field.current.update({ locale, ...options }, initial && value === undefined ? defaultValue : value);
    });
    useLayoutEffect(() => () => {
      field.current?.destroy();
      field.current = null;
    }, []);
    return <div ref={host} className={'keanu-input-' + kind} />;
  };
}

export const Select = control('select');
export const Combobox = control('combobox');
export const Multiselect = control('multiselect');
export const TagInput = control('tag-input');
export const NumberInput = control('number-input');
export const OtpInput = control('otp-input');
export const DatePicker = control('date-picker');
export const DateRangePicker = control('date-range-picker');
export const TimePicker = control('time-picker');
export const Slider = control('slider');
export const RangeSlider = control('range-slider');
export const Toggle = control('toggle');
export const ToggleGroup = control('toggle-group');
