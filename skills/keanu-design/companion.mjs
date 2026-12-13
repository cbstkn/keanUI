import { createHash } from 'node:crypto';
import { appendFileSync, constants, copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const { values, positionals } = parseArgs({ options: {
  serve: { type:'boolean' }, out:{ type:'string' }, site:{ type:'string' },
}, allowPositionals:true });
if (!values.out || positionals.length > 1) throw Error('Usage: node companion.mjs [proposal.json] --out NEW_FOLDER [--site BUILT_CATALOGUE] [--serve]');
const out = resolve(values.out);
const site = resolve(values.site ?? join(here, '../../web/catalogue/dist'));
if (!relative(site, out).startsWith('..' + sep)) throw Error('Keep proposals outside the catalogue.');
const proposal = JSON.parse(readFileSync(positionals[0] ?? join(here, 'example.json'), 'utf8'));
// Only a locally built, trusted gallery is an executable input. Proposals are data.
const { components } = await import(pathToFileURL(join(site, 'components.mjs')));
const { default: data } = await import(pathToFileURL(join(site, 'data.mjs')));
const ids = components.map(component => component.id);
const check = (valid, name) => { if (!valid) throw Error('Invalid proposal field: ' + name); };
function fields(value, allowed) {
  check(value && typeof value === 'object' && !Array.isArray(value), 'object');
  for (const key of Object.keys(value)) check(allowed.includes(key), key);
}
function label(value) {
  const valid = text => typeof text === 'string' && text.trim().length && text.length <= 280;
  check(valid(value) || (valid(value?.it) && valid(value?.en)), 'label');
}
fields(proposal, ['id','revision','question','options']);
const { id, revision, options } = proposal;
check(typeof id === 'string' && /^[a-z][a-z0-9-]{0,62}$/.test(id), 'id');
check(Number.isSafeInteger(revision) && revision > 0, 'revision');
label(proposal.question);
check(Array.isArray(options) && options.length >= 2 && options.length <= 4, 'options');
for (const option of options) {
  fields(option, ['title','detail','style','brand','density','components']);
  label(option.title);
  if (option.detail !== undefined) label(option.detail);
  check(data.styles.includes(option.style), 'style');
  check([undefined,'default','harbor','meadow'].includes(option.brand), 'brand');
  check([undefined,'standard','compact','comfortable'].includes(option.density), 'density');
  check(Array.isArray(option.components) && option.components.length >= 1 && option.components.length <= 4, 'components');
  for (const part of option.components) {
    check(ids.includes(part?.id), 'component ' + part?.id);
    const allowed = ['id'];
    if (part.id === 'assistant') allowed.push('layout');
    if (part.id === 'sidebar') allowed.push('collapsed');
    if (part.id === 'page-header') allowed.push('stacked');
    if (['button','switch','field','choices','choice','segmented-control'].includes(part.id)) allowed.push('disabled');
    fields(part, allowed);
    for (const key of allowed.slice(1)) {
      if (part[key] === undefined) continue;
      check(key === 'layout' ? ['chat','inline','workbench','sidecar','floating'].includes(part[key]) : typeof part[key] === 'boolean',key);
    }
  }
}

const digest = createHash('sha256').update(JSON.stringify(proposal)).digest('hex');
const types = { mjs:'text/javascript', js:'text/javascript', html:'text/html', css:'text/css', woff2:'font/woff2',
  md:'text/markdown', txt:'text/plain', svg:'image/svg+xml', png:'image/png', json:'application/json' };
const files = new Map();
// The output is append-only across revisions. Avoid touching existing project files.
mkdirSync(out);
function include(path, source) {
  const type = types[path.split('.').at(-1)];
  if (typeof type !== 'string') return;
  const target = join(out,path);
  if (source) {
    mkdirSync(dirname(target), { recursive:true });
    copyFileSync(source,target,constants.COPYFILE_EXCL);
  }
  files.set('/' + path, { type, target });
}
for (const name of ['board.mjs','index.html','board.css']) include(name, join(here,name));
for (const item of readdirSync(site,{withFileTypes:true,recursive:true})) {
  if (!item.isFile()) continue;
  const source = join(item.parentPath,item.name);
  include('catalogue/' + relative(site,source).split(sep).join('/'),source);
}
writeFileSync(join(out,'proposal.mjs'), 'export default ' + JSON.stringify({...proposal,digest}) + ';\n');
include('proposal.mjs');

if (!values.serve) console.log(out);
else {
  let origin;
  const feedback = out + '.feedback.jsonl';
  // A local listener collects explicit choices only. Never serve arbitrary parent paths or feedback.
  const server = createServer(async (req,res) => {
    const end = (status, body) => res.writeHead(status).end(body);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Frame-Options','SAMEORIGIN');
    if ('http://' + req.headers.host !== origin) return end(403);
    if (req.method === 'POST' && req.url === '/feedback') {
      if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return end(403);
      let body = '';
      try {
        req.setEncoding('utf8');
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 16384) return end(413);
        }
        const data = JSON.parse(body);
        const { choice, notes, framework, theme, lang, size } = data;
        if (data.id !== id || data.revision !== revision || data.digest !== digest ||
          !(choice === null || Array.from('ABCD'.slice(0,options.length)).includes(choice)) ||
          typeof notes !== 'string' || notes.length > 2000 || !(choice || notes.trim()) ||
          !['angular','react'].includes(framework) || !['light','dark'].includes(theme) ||
          !['it','en'].includes(lang) || !['auto','phone'].includes(size)) return end(400);
        const record = { id, revision, digest, choice, notes, framework, theme, lang, size, at:new Date().toISOString() };
        appendFileSync(feedback,JSON.stringify(record) + '\n',{
          flag: constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | constants.O_NOFOLLOW, mode:0o600,
        });
        return end(204);
      } catch {
        return end(400);
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405);
    const path = req.url.split('?')[0];
    const file = files.get(path.endsWith('/') ? path + 'index.html' : path);
    if (!file) return end(404);
    try {
      res.setHeader('Content-Type',file.type);
      return end(200,req.method === 'HEAD' ? undefined : readFileSync(file.target));
    } catch { return end(404); }
  });
  server.listen(0,'127.0.0.1',() => {
    origin = 'http://127.0.0.1:' + server.address().port;
    console.log(origin + '/?session=local');
    console.log('Feedback file',feedback);
  });
}
