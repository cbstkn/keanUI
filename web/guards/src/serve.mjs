/**
 * Serves a built gallery as a production server would: each locale under its
 * path, every other address of a locale answered with that locale's page (each
 * screen is an address of its own, `/en/sheets`).
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * @param {string} root the folder that holds one folder per locale (`dist/browser`)
 * @returns {import('node:http').Server}
 */
export function galleryServer(root) {
  return createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    if (path === '/') {
      response.writeHead(302, { location: '/it/' }).end();
      return;
    }
    const locale = path.split('/')[1] ?? '';
    let file = join(root, normalize(path));
    if (!file.startsWith(root) || locale === '' || !existsSync(join(root, locale, 'index.html'))) {
      response.writeHead(404).end();
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      // A file that is missing stays missing; any other address is a screen of the gallery.
      if (extname(path) !== '') {
        response.writeHead(404).end();
        return;
      }
      file = join(root, locale, 'index.html');
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    createReadStream(file).pipe(response);
  });
}
