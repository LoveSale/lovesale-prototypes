/* Servidor HTTP local leve para abrir os prototipos sem bloqueios de file://.
   Uso: node scripts/serve-local.mjs [--port 8000] */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
};

// Cabeçalhos globais do vercel.json (source "/(.*)"), para o teste local reproduzir os da produção.
function cabecalhosGlobais(raiz) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8'));
    const global = (config.headers || []).find(regra => regra.source === '/(.*)');
    return Object.fromEntries((global?.headers || []).map(({ key, value }) => [key, value]));
  } catch {
    return {};
  }
}

export function createStaticServer(rootDir = ROOT) {
  const raiz = fs.realpathSync(path.resolve(rootDir));
  const globais = cabecalhosGlobais(raiz);
  const dentroDaRaiz = alvo => {
    const relativo = path.relative(raiz, alvo);
    return relativo !== '..' && !relativo.startsWith('..' + path.sep) && !path.isAbsolute(relativo);
  };
  return http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    let relPath;
    try {
      relPath = decodeURIComponent(cleanUrl).replace(/^\/+/, '');
    } catch {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }
    if (relPath.includes('\0')) {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }
    const fullPath = path.resolve(raiz, relPath || 'index.html');
    if (!dentroDaRaiz(fullPath)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    let target = fullPath;
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      target = path.join(target, 'index.html');
    }
    if (!fs.statSync(target, { throwIfNoEntry: false })?.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found: ' + cleanUrl);
      return;
    }
    target = fs.realpathSync(target);
    if (!dentroDaRaiz(target)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { ...globais, 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
}

// Executa como CLI quando chamado diretamente
const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const portIdx = process.argv.indexOf('--port');
  const port = portIdx !== -1 ? Number(process.argv[portIdx + 1]) || 8000 : 8000;
  const server = createStaticServer(ROOT);
  server.listen(port, '127.0.0.1', () => {
    console.log(`Servidor local LoveSale Cadastros ativo em http://127.0.0.1:${port}/`);
    console.log('Pressione Ctrl+C para encerrar.');
  });
}
