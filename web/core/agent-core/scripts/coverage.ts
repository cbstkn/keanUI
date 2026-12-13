// Reads the lcov report of the test run and fails when coverage is below the
// package's targets: 90% of lines and branches overall, 100% of the modules
// that decide what a thread becomes and what an interface says and shows of it.
import { readFileSync } from 'node:fs';

const OVERALL = 90;
const COMPLETE = [
  'src/reduce.ts',
  'src/chunks.ts',
  'src/patch.ts',
  'src/attachments.ts',
  // What an interface says and shows, shared by every adapter.
  'src/view/announce.ts',
  'src/view/branches.ts',
  'src/view/scroll.ts',
  'src/view/status.ts',
  'src/view/citations.ts',
  'src/view/approval.ts',
  'src/view/tool.ts',
  'src/view/form.ts',
];

interface Counts {
  lines: [hit: number, found: number];
  branches: [hit: number, found: number];
}

const files = new Map<string, Counts>();
let current: Counts | undefined;
for (const line of readFileSync(process.argv[2] ?? 'dist-test/lcov.info', 'utf8').split('\n')) {
  const [key, value = ''] = line.split(':');
  if (key === 'SF') files.set(value.replaceAll('\\', '/'), (current = { lines: [0, 0], branches: [0, 0] }));
  else if (!current) continue;
  else if (key === 'LH') current.lines[0] = Number(value);
  else if (key === 'LF') current.lines[1] = Number(value);
  else if (key === 'BRH') current.branches[0] = Number(value);
  else if (key === 'BRF') current.branches[1] = Number(value);
}

const percent = ([hit, found]: readonly [number, number]) => (found === 0 ? 100 : (100 * hit) / found);
const total: Counts = { lines: [0, 0], branches: [0, 0] };
const failures: string[] = [];
console.log('\nfile                      lines  branches');
for (const [file, counts] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
  for (const kind of ['lines', 'branches'] as const) {
    total[kind][0] += counts[kind][0];
    total[kind][1] += counts[kind][1];
  }
  console.log(`${file.padEnd(24)} ${percent(counts.lines).toFixed(1).padStart(6)} ${percent(counts.branches).toFixed(1).padStart(9)}`);
  if (COMPLETE.includes(file) && (percent(counts.lines) < 100 || percent(counts.branches) < 100)) failures.push(`${file} must be covered in full`);
}
console.log(`${'all files'.padEnd(24)} ${percent(total.lines).toFixed(1).padStart(6)} ${percent(total.branches).toFixed(1).padStart(9)}`);
for (const file of COMPLETE) if (!files.has(file)) failures.push(`${file} is missing from the report`);
if (percent(total.lines) < OVERALL) failures.push(`lines are below ${OVERALL}%`);
if (percent(total.branches) < OVERALL) failures.push(`branches are below ${OVERALL}%`);
if (failures.length > 0) {
  console.error(`\nCoverage: ${failures.join('; ')}.`);
  process.exit(1);
}
console.log(`Coverage meets its targets: ${OVERALL}% overall, 100% of ${COMPLETE.join(', ')}.`);
