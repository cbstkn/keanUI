import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

export function serve(folder, port = 0) {
  const root = fileURLToPath(folder);
  if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) throw Error('Run pnpm catalogue:build first.');
  const server = createServer((request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const path = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (path !== resolve(root) && !path.startsWith(resolve(root) + sep)) throw Error('Outside the site');
      const directory = statSync(path).isDirectory();
      if (directory && !url.pathname.endsWith('/')) {
        response.writeHead(308, { location: './' + encodeURIComponent(path.split(sep).pop()) + '/' + url.search }).end();
        return;
      }
      const file = directory ? resolve(path, 'index.html') : path;
      if (!statSync(file).isFile()) throw Error('Missing file');
      response.writeHead(200, {
        'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      });
      createReadStream(file).on('error', () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
  return server.listen(port, '127.0.0.1');
}

if (import.meta.main) {
  const server = serve(new URL('../web/catalogue/dist/', import.meta.url), Number(process.argv[2] ?? 4173));
  server.on('listening', () => console.log('keanUI · http://127.0.0.1:' + server.address().port + '/'));
}
