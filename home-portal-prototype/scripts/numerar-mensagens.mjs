/* Dá número às mensagens novas do portal em lib/mensagens-codigos.js. Quem já tem número não muda.
   Abre a página da ADM, que carrega as mensagens de todos os módulos. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const require = createRequire(import.meta.url);
const arquivo = fileURLToPath(new URL('../lib/mensagens-codigos.js', import.meta.url));
const { CODIGOS } = require(arquivo);
const pagina = new URL('../dashboard-adm/index.html', import.meta.url);

const html = fs.readFileSync(pagina, 'utf8');
const { window: w } = new JSDOM(html, { url: 'http://localhost/dashboard-adm/index.html', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
w.scrollTo = () => {};
for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(new URL(src, pagina), 'utf8'));
const chaves = Array.from(w.LS.mensagensPadrao.lista(), m => m.chave);
w.close();

let maior = Math.max(5, ...Object.values(CODIGOS));
const novas = chaves.filter(chave => !Object.hasOwn(CODIGOS, chave));
const todas = { ...CODIGOS, ...Object.fromEntries(novas.map(chave => [chave, ++maior])) };
const linhas = Object.entries(todas).sort((a, b) => a[1] - b[1]).map(([chave, n]) => "    '" + chave + "': " + n).join(',\n');
const fonte = fs.readFileSync(arquivo, 'utf8');
fs.writeFileSync(arquivo, fonte.replace(/const CODIGOS = \{[\s\S]*?\n {2}\};/, () => 'const CODIGOS = {\n' + linhas + '\n  };'));
console.log(novas.length ? novas.length + ' mensagem(ns) numerada(s):\n' + novas.map(c => String(todas[c]).padStart(4, '0') + ' · ' + c).join('\n') : 'Nenhuma mensagem nova.');
