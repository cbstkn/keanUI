// Local, dependency-free workflow. No package lifecycle scripts, framework imports or shell commands.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { inventory } from './inventory.mjs';

const commands = {
  scan: ['guide'], prepare: [], review: ['checks'], apply: ['preview', 'approved'], rollback: ['revision'],
};
const skip = new Set(['node_modules','vendor','dist','dist-test','build','coverage','target','out','storybook-static','playwright-report','test-results','__pycache__']);
const include = /^(?:[cm]?[jt]sx?|vue|svelte|astro|html?|css|scss|sass|less|styl|jsonc?|ya?ml|toml|graphql|gql|mdx?|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|lock|hbs|twig|php|erb|cshtml|razor)$/i;
const secret = /(?:^|[-_.])(?:credentials?|secrets?|tokens?(?=\.json$)|passwords?|service[-_]?account|id_rsa)(?:[-_.]|$)/i;
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = value => hash(JSON.stringify(value));
const check = (ok, message) => { if (!ok) throw new Error(message); };
const stat = path => lstatSync(path, { throwIfNoEntry:false });
const paths = records => Object.keys(records).sort();
const inside = (parent, child) => child === parent || child.startsWith(parent + sep);
const load = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { flag:'wx', mode:0o600 });

function walk(root) {
  check(stat(root)?.isDirectory(), 'Expected a real directory');
  const files = [];
  let excluded = 0;
  let bytes = 0;
  function visit(base) {
    for (const entry of readdirSync(base, {withFileTypes:true})) {
      const file = join(base, entry.name);
      const name = relative(root, file);
      if (entry.name.startsWith('.') || skip.has(entry.name) || entry.isSymbolicLink() ||
        /[\p{Cc}\\]/u.test(entry.name) || secret.test(entry.name)) {
        excluded++;
      } else if (entry.isDirectory()) visit(file);
      else if (entry.isFile() && include.test(extname(entry.name).slice(1))) {
        const {size} = lstatSync(file);
        check(size <= 32 * 1024 ** 2 && (bytes += size) <= 512 * 1024 ** 2 && files.length < 50000,
          'Snapshot limit exceeded. Select a smaller frontend root.');
        files.push(name);
      } else excluded++;
    }
  }
  visit(root);
  return {files:files.sort(), excluded};
}

function fingerprint(root, files = walk(root).files) {
  return Object.fromEntries(files.map(name => {
    const file = join(root, name);
    return [name, hash(readFileSync(file)) + (lstatSync(file).mode & 0o111 ? '+x' : '')];
  }));
}

function copy(source, destination, files) {
  for (const name of files) {
    const target = join(destination, name);
    mkdirSync(dirname(target), {recursive:true, mode:0o700});
    copyFileSync(join(source, name), target);
  }
}

function prepare(root, location) {
  const session = join(realpathSync(dirname(resolve(location))), basename(resolve(location)));
  check(root !== sep && !inside(root, session), 'Choose a new session directory outside the project');
  const {files, excluded} = walk(root);
  check(files.length, 'No supported files under this root');
  const before = fingerprint(root, files);
  mkdirSync(session, {mode:0o700});
  for (const folder of ['before','after']) copy(root, join(session,folder), files);
  save(join(session,'session.json'), {root, baseline:digest(before)});
  return {session, copied:files.length, excluded};
}

// Only selected files enter the temporary diff. A dependency install in the draft cannot
// cause a generated directory, a symlink or an environment file to enter the patch.
function git(cwd, args, input) {
  // Ignore even local Git configuration and filters in an untrusted frontend.
  const result = spawnSync('git', ['--git-dir=/dev/null', '--work-tree=' + cwd, ...args], {
    cwd, input, maxBuffer:64 * 1024 ** 2,
    env:{ PATH:process.env.PATH, GIT_CONFIG_GLOBAL:'/dev/null', GIT_CONFIG_NOSYSTEM:'1',
      GIT_CEILING_DIRECTORIES:dirname(cwd), GIT_OPTIONAL_LOCKS:'0' },
  });
  if (result.error) throw result.error;
  check(result.status === 0 || (args[0] === 'diff' && result.status === 1), result.stderr.toString() || 'Git failed');
  return result.stdout;
}

function patchFor(session, files, before, after) {
  const temp = mkdtempSync(join(tmpdir(), 'frontend-diff-'));
  try {
    for (const [folder, state] of [['before',before], ['after',after]]) {
      const out = join(temp,folder);
      mkdirSync(out);
      copy(join(session,folder), out, files.filter(f => Object.hasOwn(state,f)));
    }
    return git(temp, ['diff','--no-index','--binary','--no-ext-diff','--no-textconv','--no-renames','--','before','after']);
  } finally {
    rmSync(temp, {recursive:true});
  }
}

function checkPath(root, name, mustExist) {
  const parts = name.split(sep);
  let current = root;
  for (const part of parts.slice(0,-1)) {
    current = join(current,part);
    const info = stat(current);
    check(!info || info.isDirectory(), 'Path changed or is a link: ' + name);
  }
  const info = stat(join(root,name));
  check(mustExist ? info?.isFile() : !info, 'Path changed or is a link: ' + name);
}

function change(session, command, options) {
  const {root, baseline} = load(join(session,'session.json'));
  check(realpathSync(root) === root && !inside(root,session), 'Invalid project location');
  const before = fingerprint(join(session,'before'));
  const after = fingerprint(join(session,'after'));
  check(digest(before) === baseline, 'The baseline changed. Prepare another session.');
  const files = [...new Set([...paths(before), ...paths(after)])].sort().filter(f => before[f] !== after[f]);
  check(files.length, 'No changes in the supported source set');
  const patch = patchFor(session, files, before, after);
  const review = command === 'review';
  const reverse = command === 'rollback';
  const requested = options.approved ?? options.revision;
  if (!review) check(/^[0-9a-f]{64}$/.test(requested) && stat(join(session,requested))?.isDirectory(), 'Invalid revision');
  const checks = readFileSync(review ? options.checks : join(session,requested,'checks.md'), 'utf8');
  check(checks.trim(), 'List the checks run and their outcomes');
  const revision = digest({root, baseline, after:digest(after), patch:hash(patch), checks:hash(checks)});
  const location = join(session,revision);
  if (!review) check(requested === revision, 'Proposal changed since review. Review a new revision.');
  if (command === 'apply') {
    const board = readFileSync(options.preview,'utf8');
    check(board.includes('<meta name="refactor-revision" content="' + revision + '">'), 'The preview must match this revision');
  }
  const state = reverse ? after : before;
  for (const name of files) checkPath(root,name,Object.hasOwn(state,name));
  const live = fingerprint(root);
  const relevant = reverse ? files : [...new Set([...paths(live),...paths(state)])];
  check(relevant.every(name => state[name] === live[name]), 'Project changed. Keep local work and prepare a fresh session.');
  const args = ['apply','-p2','--whitespace=nowarn',...(reverse ? ['--reverse'] : [])];
  git(root,[...args,'--check','-'],patch);
  if (review) {
    if (!stat(location)) {
      mkdirSync(location, {mode:0o700});
      writeFileSync(join(location,'changes.patch'), patch, {flag:'wx',mode:0o600});
      writeFileSync(join(location,'checks.md'), checks, {flag:'wx',mode:0o600});
    }
  }
  const stored = join(location,'changes.patch');
  check(hash(readFileSync(stored)) === hash(patch), 'Stored review patch changed');
  if (!review) {
    git(root,[...args,'-'],patch);
    const actual = fingerprint(root);
    const expected = reverse ? before : after;
    check(files.every(name => expected[name] === actual[name]), 'Unexpected result. Inspect the worktree and preserve local edits.');
  }
  return {command, root, revision, files, patch:stored};
}

function main() {
  const command = process.argv[2];
  check(Object.hasOwn(commands,command), 'Choose scan, prepare, review, apply or rollback');
  const {values,positionals} = parseArgs({
    args:process.argv.slice(3), allowPositionals:true,
    options:Object.fromEntries(commands[command].map(key => [key,{type:'string'}])),
  });
  check(positionals.length === (command === 'prepare' ? 2 : 1), 'Missing or extra path');
  for (const key of commands[command]) if (key !== 'guide') check(values[key], 'Missing --' + key);
  const path = realpathSync(positionals[0]);
  if (command === 'scan') return inventory(path, walk(path), values.guide && load(values.guide));
  if (command === 'prepare') return prepare(path,positionals[1]);
  return change(path, command, values);
}

try {
  console.log(JSON.stringify(main(),null,2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
