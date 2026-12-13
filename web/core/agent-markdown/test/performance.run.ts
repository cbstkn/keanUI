// Measures the stream on a deterministic answer and prints the numbers as
// JSON. The cost test runs this in its own process, without the coverage
// instrumentation of the test run, which slows the parser two to three times
// and is not what an application runs.
import { parseBlock } from '../src/parse.ts';
import { DEFAULT_POLICY } from '../src/policy.ts';
import { createMarkdownStreamWith } from '../src/stream.ts';

const WORDS = ['notice', 'period', 'renewal', 'fee', 'contract', 'clause', 'archive', 'record', 'review', 'party', 'term', 'date'];

/** A reproducible answer: sections of prose, lists, code and tables, from a small linear congruential generator. */
export function answer(length: number): string {
  let seed = 42;
  const next = (bound: number) => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed % bound;
  };
  const word = () => WORDS[next(WORDS.length)] as string;
  const sentence = () => {
    const words = Array.from({ length: 6 + next(10) }, word);
    const marked = next(4);
    if (marked === 0) words[1] = `**${words[1]}**`;
    if (marked === 1) words[2] = `*${words[2]}*`;
    if (marked === 2) words[3] = `[${words[3]}](https://docs.example.com/${words[3]})`;
    return `${words.join(' ')}.`;
  };
  const sections: string[] = [];
  let total = 0;
  for (let index = 0; total < length; index += 1) {
    const kind = index % 5;
    const section =
      kind === 0
        ? `## Section ${index}`
        : kind === 1
          ? Array.from({ length: 3 + next(4) }, sentence).join(' ')
          : kind === 2
            ? Array.from({ length: 3 + next(4) }, () => `- ${sentence()}`).join('\n')
            : kind === 3
              ? `\`\`\`ts\n${Array.from({ length: 4 + next(8) }, (_, line) => `const ${word()}${line} = ${next(1000)};`).join('\n')}\n\`\`\``
              : `| Term | Value |\n|---|---|\n${Array.from({ length: 2 + next(4), }, () => `| ${word()} | ${next(90)} days |`).join('\n')}`;
    sections.push(section);
    total += section.length + 2;
  }
  return sections.join('\n\n').slice(0, length);
}

function run(text: string, chunk: number) {
  let work = 0;
  const stream = createMarkdownStreamWith(DEFAULT_POLICY, (source, policy, context) => {
    work += source.length;
    return parseBlock(source, policy, context);
  });
  const times: number[] = [];
  for (let end = chunk; end < text.length + chunk; end += chunk) {
    const started = performance.now();
    stream.update(text.slice(0, end), { streaming: true });
    times.push(performance.now() - started);
  }
  stream.update(text, { streaming: false });
  const sorted = [...times].sort((a, b) => a - b);
  return { work, updates: times.length, median: sorted[Math.floor(sorted.length / 2)] ?? 0, max: sorted.at(-1) ?? 0, total: times.reduce((a, b) => a + b, 0) };
}

run(answer(5_000), 250); // warm the parser up
const half = run(answer(25_000), 250);
const full = run(answer(50_000), 250);
console.log(JSON.stringify({ length: answer(50_000).length, half, full }));
