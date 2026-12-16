/* Trava os balões de uma área: traz para o código os textos que o gestor definiu no site e desliga a edição.
   Depois de rodar, confira o diff de lib/baloes-textos.js e publique. Para reabrir, troque "travado" para false.
   Uso: node scripts/travar-baloes.mjs lojas [--site https://endereco-do-site] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import baloes from '../lib/baloes-textos.js';

const ARQUIVO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../lib/baloes-textos.js');
const SITE = 'https://lovesale-home-portal-prototype.vercel.app';

// Troca só o bloco "const areas = {…};": o comentário e o restante do arquivo ficam como estão.
export function escreverAreas(fonte, areas) {
  const bloco = /const areas = \{[\s\S]*?\n\};/;
  if (!bloco.test(fonte)) throw new Error('Bloco "const areas" não encontrado em lib/baloes-textos.js.');
  return fonte.replace(bloco, () => 'const areas = ' + JSON.stringify(areas, null, 2) + ';');
}

export function travar(areas, area, itens) {
  if (!Object.hasOwn(areas, area)) throw new Error('Área desconhecida. Use: ' + Object.keys(areas).join(', '));
  const textos = { ...areas[area].textos };
  for (const [chave, { texto }] of Object.entries(itens?.[area] || {})) textos[chave] = texto;
  return { ...areas, [area]: { ...areas[area], travado: true, textos } };
}

async function principal() {
  const area = process.argv[2];
  const i = process.argv.indexOf('--site');
  const site = i > 0 ? process.argv[i + 1] : SITE;
  if (baloes.areas[area]?.travado) throw new Error('Os balões de "' + area + '" já estão travados.');
  travar(baloes.areas, area, {});
  const resposta = await fetch(new URL('/api/baloes', site));
  if (resposta.status !== 200) throw new Error('O site respondeu ' + resposta.status + '. Nada foi alterado.');
  const { itens } = await resposta.json();
  fs.writeFileSync(ARQUIVO, escreverAreas(fs.readFileSync(ARQUIVO, 'utf8'), travar(baloes.areas, area, itens)));
  console.log('Balões de "' + area + '" travados com ' + Object.keys(itens[area] || {}).length + ' texto(s) do site. Confira o diff e publique.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  principal().catch(erro => {
    console.error(erro.message);
    process.exit(1);
  });
}
