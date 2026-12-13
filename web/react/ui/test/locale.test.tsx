import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';

import { UiProvider, useLocale } from '../src/index.ts';

it('lets adapters use the nearest configured language', () => {
  const { result } = renderHook(() => useLocale(), {
    wrapper: ({ children }) => <UiProvider locale="it-IT">{children}</UiProvider>,
  });
  expect(result.current).toBe('it-IT');
});
