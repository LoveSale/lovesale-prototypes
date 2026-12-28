/* Dá número às mensagens novas do portal em lib/mensagens-codigos.js. Quem já tem número não muda.
   Quem roda é o GitHub, a cada push na main (.github/workflows/numerar-mensagens.yml). Não rode na sua cópia.
   Abre a página da ADM, que carrega as mensagens de todos os módulos. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const require = createRequire(import.meta.url);
const arquivo = fileURLToPath(new URL('../lib/mensagens-codigos.js', import.meta.url));
const codigos = { ...require(arquivo).CODIGOS };
const pagina = new URL('../dashboard-adm/index.html', import.meta.url);

let maior = Math.max(5, ...Object.values(codigos));
function numerar(chaves) {
  if (!chaves.length) return;
  for (const chave of chaves) codigos[chave] = ++maior;
  if (maior >= 4000) throw new Error('Acabaram os números do portal (0006 a 3999).');
  const linhas = Object.entries(codigos).sort((a, b) => a[1] - b[1]).map(([chave, n]) => "    '" + chave + "': " + n).join(',\n');
  const fonte = fs.readFileSync(arquivo, 'utf8');
  fs.writeFileSync(arquivo, fonte.replace(/const CODIGOS = \{[\s\S]*?\n {2}\};/, () => 'const CODIGOS = {\n' + linhas + '\n  };'));
}

// Número repetido só aparece se alguém editar a lista à mão: fica com quem está primeiro nela. A página não abre com repetido.
const usados = new Set();
const repetidas = Object.keys(codigos).filter(chave => usados.size === usados.add(codigos[chave]).size);
numerar(repetidas);

const html = fs.readFileSync(pagina, 'utf8');
const { window: w } = new JSDOM(html, { url: 'http://localhost/dashboard-adm/index.html', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
w.scrollTo = () => {};
for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(new URL(src, pagina), 'utf8'));
const chaves = Array.from(w.LS.mensagensPadrao.lista(), m => m.chave);
w.close();
const novas = chaves.filter(chave => !Object.hasOwn(codigos, chave));
numerar(novas);

const feitas = [...repetidas, ...novas];
console.log(feitas.length ? feitas.length + ' mensagem(ns) numerada(s):' : 'Nenhuma mensagem nova.');
feitas.forEach(chave => console.log(String(codigos[chave]).padStart(4, '0') + ' · ' + chave));
