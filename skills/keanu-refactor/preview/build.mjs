/** Build a single local comparison document. Inputs are data, never templates or executable code. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({options:{out:{type:'string'}}, allowPositionals:true});
const check = (condition, field) => { if (!condition) throw new Error('Review input error — ' + field); };
check(positionals.length === 1 && values.out?.endsWith('.html'), 'use node build.mjs review.json --out review.html');
const input = realpathSync(positionals[0]);
const root = dirname(input);
const files = [];
const images = new Map();
const sha = (source, encoding) => createHash('sha256').update(source).digest(encoding);
const template = file => readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n');

function fields(value, allowed) {
  check(value && typeof value === 'object' && !Array.isArray(value), 'object');
  check(Object.keys(value).every(key=>allowed.includes(key)), 'unknown property');
}
function text(value) {
  check(typeof value === 'string' && value.trim(), 'non-empty string');
  return value;
}
function label(value) {
  if (typeof value === 'string') return text(value);
  fields(value,['it','en']);
  return {it:text(value.it), en:text(value.en)};
}

function image(file) {
  check(!isAbsolute(text(file)) && !file.includes(':') && !file.includes('\\') && !file.split('/').includes('..') && /\.png$/i.test(file), 'relative PNG path');
  const path = resolve(root,file);
  check(path.startsWith(root + sep) && realpathSync(path) === path && statSync(path).isFile(), 'unsafe image path');
  if (images.has(path)) return images.get(path);
  const bytes = readFileSync(path);
  check(bytes.length >= 45 && bytes.subarray(0,16).toString('hex') === '89504e470d0a1a0a0000000d49484452' && bytes.subarray(-8).toString('hex') === '49454e44ae426082', 'expected a PNG capture');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  check(width && height, 'empty PNG');
  const index = files.push('data:image/png;base64,' + bytes.toString('base64')) - 1;
  const item = {width,height,index};
  images.set(path,item);
  return item;
}

function pair(capture) {
  const a = image(capture.before);
  const b = image(capture.after);
  check(a.width === b.width && a.height === b.height, 'capture both images at the same viewport size');
  return {before:a.index, after:b.index, width:a.width, height:a.height};
}

const spec = JSON.parse(readFileSync(input,'utf8'));
fields(spec,['title','revision','screens']);
check(typeof spec.revision === 'string' && /^[a-f0-9]{64}$/.test(spec.revision), 'revision must be a SHA-256 digest');
check(Array.isArray(spec.screens) && spec.screens.length, 'screens');
const seen = new Set();
const screens = spec.screens.map(item=>{
  fields(item,['title','state','route','why','changes','before','after','phone']);
  const route = text(item.route);
  const state = text(item.state);
  const key = JSON.stringify([route,state]);
  check(!seen.has(key), 'duplicate route and state');
  seen.add(key);
  check(Array.isArray(item.changes) && item.changes.length, 'changes');
  if (item.phone !== undefined) fields(item.phone,['before','after']);
  return {title:label(item.title), route, state, why:label(item.why), changes:item.changes.map(label),
    desktop:pair(item), phone:item.phone === undefined ? null : pair(item.phone)};
});

const board = {title:label(spec.title), revision:spec.revision, screens, files};
board.digest = sha(JSON.stringify(board),'hex');
const script = template('board.mjs');
const css = template('board.css');
const tokens = {
  revision:board.revision,
  scriptHash:sha(script,'base64'), cssHash:sha(css,'base64'),
  script, css, data:JSON.stringify(board).replaceAll('<','\\u003c'),
};
const page = template('page.html').replace(/@@(\w+)@@/g, (_,key)=>tokens[key]);
mkdirSync(dirname(values.out), {recursive:true});
writeFileSync(values.out,page,{flag:'wx',mode:0o600});
console.log(JSON.stringify({file:values.out,revision:board.revision,digest:board.digest,screens:screens.length}));
