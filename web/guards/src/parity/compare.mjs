/**
 * The comparisons of the parity guard, on plain data: what was measured in the Angular gallery against what was
 * measured in the React one, for one state in one look. Each returns the differences it finds, `{ check, part,
 * measured }`; none is tolerated here beyond the one pixel of the geometry. A difference that cannot be removed is
 * listed with its reason in `parity/differences.json`, and `matchDifferences` holds a run to that list both ways:
 * a difference that is not listed fails, and so does a listed one that no longer occurs.
 */
import { createHash } from 'node:crypto';

/** The measures that gate; the pixels are a report. */
export const CHECKS = ['tree', 'geometry', 'style', 'keys', 'completeness'];

const indent = (line) => line.length - line.trimStart().length;

/**
 * A tree with a subtree masked: `block` is the ARIA snapshot of the element alone, as it stands in the tree at some
 * depth; one line takes its place. The playground's code panel is masked so, the only part of a screen that is
 * framework syntax by design. A tree that does not hold the block (a dialog over the page hides what is behind it)
 * is returned as it is: a mask that failed leaves the code in both trees, which then differ.
 */
export function maskTree(tree, block, label = 'code sample') {
  const lines = tree.split('\n');
  const wanted = block.split('\n');
  for (let start = 0; start + wanted.length <= lines.length; start++) {
    const depth = indent(lines[start]);
    if (wanted.every((line, i) => lines[start + i] === ' '.repeat(depth) + line)) {
      return [...lines.slice(0, start), `${' '.repeat(depth)}- ${label}`, ...lines.slice(start + wanted.length)].join('\n');
    }
  }
  return tree;
}

/** The steps that turn one list of lines into another: `same`, `angular` (only there) or `react` (only there). */
function steps(angular, react) {
  let head = 0;
  while (head < angular.length && head < react.length && angular[head] === react[head]) head++;
  let tail = 0;
  while (tail < angular.length - head && tail < react.length - head && angular.at(-1 - tail) === react.at(-1 - tail)) tail++;
  const a = angular.slice(head, angular.length - tail);
  const r = react.slice(head, react.length - tail);
  // The longest common run of lines between the two middles, from the end back.
  const longest = Array.from({ length: a.length + 1 }, () => new Uint32Array(r.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = r.length - 1; j >= 0; j--) {
      longest[i][j] = a[i] === r[j] ? longest[i + 1][j + 1] + 1 : Math.max(longest[i + 1][j], longest[i][j + 1]);
    }
  }
  const found = angular.slice(0, head).map(() => 'same');
  for (let i = 0, j = 0; i < a.length || j < r.length; ) {
    if (i < a.length && j < r.length && a[i] === r[j]) {
      found.push('same');
      i++;
      j++;
    } else if (i < a.length && (j === r.length || longest[i + 1][j] >= longest[i][j + 1])) {
      found.push('angular');
      i++;
    } else {
      found.push('react');
      j++;
    }
  }
  return found.concat(angular.slice(angular.length - tail).map(() => 'same'));
}

/** The role of a line of a tree: its first word, whether the line is quoted or not. */
const role = (line) => /^\s*- '?([^\s":']+)/.exec(line)?.[1] ?? 'text';

/** The roles of what holds the line at `index`, from the page in: `main > region`, or `body` at the top. */
function path(lines, index) {
  const roles = [];
  let depth = indent(lines[index]);
  for (let i = index - 1; i >= 0 && depth > 0; i--) {
    if (indent(lines[i]) >= depth) continue;
    depth = indent(lines[i]);
    roles.unshift(role(lines[i]));
  }
  return roles.join(' > ') || 'body';
}

/** The runs of lines two lists differ by: each a list of `{ side, index, line }`, the lines only one side has. */
function runsOf(angular, react) {
  const sides = { angular, react };
  const at = { angular: 0, react: 0 };
  const found = [];
  let run = null;
  for (const step of steps(angular, react)) {
    if (step === 'same') {
      run = null;
      at.angular++;
      at.react++;
      continue;
    }
    if (!run) {
      run = [];
      found.push(run);
    }
    run.push({ side: step, index: at[step], line: sides[step][at[step]] });
    at[step]++;
  }
  return found;
}

/**
 * The runs of lines two trees differ by. Each run is a difference: its part is the roles around it (never a name,
 * so that it reads the same in every language), its size the lines themselves, marked with the side that has them.
 */
export function compareTrees(angular, react) {
  const sides = { angular: angular.split('\n'), react: react.split('\n') };
  return runsOf(sides.angular, sides.react).map((lines) => {
    // The shallowest line of the run says where it stands.
    const depth = Math.min(...lines.map(({ line }) => indent(line)));
    const top = lines.find(({ line }) => indent(line) === depth);
    return {
      check: 'tree',
      part: path(sides[top.side], top.index),
      measured: lines.map(({ side, line }) => `${side}: ${line.slice(depth)}`).join('\n'),
    };
  });
}

/**
 * Pairs the parts of two measures by their names (`.keanu-pager#0`: a part class or a host tag, and its place in the
 * order of the page). Returns the pairs, each once under the first name that pairs it, and the names only one side has.
 */
export function pairParts(angular, react) {
  const names = (parts) => new Map(parts.flatMap((part) => part.keys.map((key) => [key, part])));
  const [inAngular, inReact] = [names(angular), names(react)];
  const pairs = [];
  const only = [];
  const paired = new Set();
  for (const [key, part] of inAngular) {
    const twin = inReact.get(key);
    if (!twin) only.push({ part: key, side: 'angular' });
    else if (!paired.has(`${angular.indexOf(part)}:${react.indexOf(twin)}`)) {
      paired.add(`${angular.indexOf(part)}:${react.indexOf(twin)}`);
      pairs.push({ part: key, angular: part, react: twin });
    }
  }
  for (const key of inReact.keys()) if (!inAngular.has(key)) only.push({ part: key, side: 'react' });
  return { pairs, only };
}

const signed = (value) => `${value > 0 ? '+' : ''}${Math.round(value * 100) / 100}`;

/**
 * The geometry of paired parts: each side of a part's box within `tolerance` pixels of its twin's (React less
 * Angular in the size reported). A part only one side draws is a difference too.
 */
export function compareParts(angular, react, tolerance = 1) {
  const { pairs, only } = pairParts(angular, react);
  const differences = only.map(({ part, side }) => ({ check: 'geometry', part, measured: `only in ${side}` }));
  for (const pair of pairs) {
    const off = ['x', 'y', 'width', 'height']
      .map((side) => [side, pair.react.box[side] - pair.angular.box[side]])
      .filter(([, by]) => Math.abs(by) > tolerance);
    if (off.length) differences.push({ check: 'geometry', part: pair.part, measured: off.map(([side, by]) => `${side} ${signed(by)} px`).join(', ') });
  }
  return differences;
}

/** The computed styles of paired parts, which must be equal: each property that is not, as `property: Angular / React`. */
export function compareStyles(angular, react) {
  const differences = [];
  for (const pair of pairParts(angular, react).pairs) {
    const properties = [...new Set([...Object.keys(pair.angular.styles), ...Object.keys(pair.react.styles)])].sort();
    const off = properties.filter((property) => pair.angular.styles[property] !== pair.react.styles[property]);
    if (off.length) {
      differences.push({ check: 'style', part: pair.part, measured: off.map((property) => `${property}: ${pair.angular.styles[property]} / ${pair.react.styles[property]}`).join('; ') });
    }
  }
  return differences;
}

/** A state of a screen, measured in both galleries (`{ tree, parts }`): its tree, its geometry and its styles. */
export function compareState(angular, react) {
  return [...compareTrees(angular.tree, react.tree), ...compareParts(angular.parts, react.parts), ...compareStyles(angular.parts, react.parts)];
}

/** A step of a key log as one line: the key, what has the focus and where, what floats, what was said. */
function spoken(step) {
  const floats = step.open.length ? `; open: ${step.open.join(', ')}` : '';
  const said = step.said.map(({ manner, words, exposed }) => `${manner}: ${words}${exposed ? '' : ' [hidden]'}`);
  return `${step.key} → ${step.focus} in ${step.part}${floats}${said.length ? `; said: ${said.join(' | ')}` : ''}`;
}

/**
 * The logs of a key script played in both galleries: where the focus is after each key (the role and name a reader
 * hears, and the part that holds it), what floats, and what the live regions said since the key before. Each run of
 * steps the two logs differ by is a difference, named by the first key of the run and its place in the script, so
 * that a stop only one side has is one difference and not every stop after it.
 */
export function compareKeys(angular, react) {
  const logs = { angular, react };
  const signature = ({ key, focus, part, open, said }) => JSON.stringify([key, focus, part, open, said.map(({ manner, words, exposed }) => [manner, words, exposed])]);
  return runsOf(angular.map(signature), react.map(signature)).map((lines) => ({
    check: 'keys',
    part: `${lines[0].index + 1} ${logs[lines[0].side][lines[0].index].key}`,
    measured: lines.map(({ side, index }) => `${side}: ${spoken(logs[side][index])}`).join('\n'),
  }));
}

/**
 * A difference as it is listed: its words in full in English, and as their SHA-256 in any other language (with the
 * words beside it as `detail`, for the person reading a run), so that the list holds no interface text outside the
 * catalogues, as the recordings of the trees do. Sizes and values are no words and stay as measured.
 */
export function listed(difference, look) {
  if (look.locale === 'en' || (difference.check !== 'tree' && difference.check !== 'keys')) return difference;
  return { ...difference, measured: `sha256:${createHash('sha256').update(difference.measured).digest('hex')}`, detail: difference.measured };
}

const FIELDS = ['screen', 'state', 'look', 'check', 'part', 'measured', 'reason'];

const SCOPE = ['screen', 'state', 'look', 'part'];
const stands = (entry, difference) =>
  entry.check === difference.check &&
  entry.measured === difference.measured &&
  SCOPE.every((field) => entry[field] === difference[field]);

/**
 * Holds the differences of a run to the list: `unlisted` are those no entry stands for, `justified` the entries that
 * stood for one, `stale` the entries that stood for none. Every field except the reason must match exactly.
 */
export function matchDifferences(found, entries) {
  const used = new Set();
  const unlisted = found.filter((difference) => {
    const standing = entries.filter((entry) => stands(entry, difference));
    for (const entry of standing) used.add(entry);
    return standing.length === 0;
  });
  return { unlisted, justified: entries.filter((entry) => used.has(entry)), stale: entries.filter((entry) => !used.has(entry)) };
}

/** What is wrong with the list of differences as written: every entry has every field, a check that gates, a size and a reason. */
export function checkEntries(entries) {
  if (!Array.isArray(entries)) return ['The differences are a list of entries.'];
  const faults = [];
  entries.forEach((entry, index) => {
    const fault = (text) => faults.push(`entry ${index + 1}: ${text}`);
    for (const field of FIELDS) if (typeof entry[field] !== 'string' || entry[field].trim() === '') fault(`no ${field}`);
    for (const field of Object.keys(entry)) if (!FIELDS.includes(field)) fault(`the field "${field}" is not one of ${FIELDS.join(', ')}`);
    for (const field of SCOPE) if (typeof entry[field] === 'string' && entry[field].includes('*')) fault(`${field} must name an exact value`);
    if (typeof entry.check === 'string' && !CHECKS.includes(entry.check)) fault(`the check "${entry.check}" is not one of ${CHECKS.join(', ')}`);
    if (typeof entry.measured === 'string' && entry.measured.trim() === '*') fault('measured is a size, not a star');
  });
  return faults;
}
