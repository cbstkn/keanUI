// The unit and contract tests of @keanui/ui-react: jsdom, Testing Library, and the coverage the plan asks of the
// logic (90 % of lines and branches of the bindings and the provider; the components are covered by the manifest
// states under the guards of the gallery).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.tsx'],
    setupFiles: ['test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      reporter: ['text-summary'],
      thresholds: {
        'src/bindings/**': { lines: 90, branches: 90 },
        'src/provider/**': { lines: 90, branches: 90 },
        // The sheets and the floating messages: their logic is ui-core's, their branches mostly the browser's
        // absences (no animation, no popover, no matchMedia), which jsdom shows only in part.
        'src/sheet/**': { lines: 90, branches: 80 },
        'src/feedback/**': { lines: 90, branches: 85 },
      },
    },
  },
});
