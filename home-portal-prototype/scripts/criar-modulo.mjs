/* Cria um módulo novo a partir do starter (starter-modulo/), nos mesmos caminhos dos cadastros oficiais.
   Uso:
     node scripts/criar-modulo.mjs --codigo vistoriadores --nome "Vistoriadores" --sigla VIS
     node scripts/criar-modulo.mjs ... --simular        (só mostra o plano, sem gravar nada)
     node scripts/criar-modulo.mjs ... --sem-registro   (copia os arquivos, mas não mexe em lib/modulos.js nem na ADM)
   O que faz:
     1. Copia os 6 arquivos do starter para app/, components/, lib/ e dashboard-adm/ com o código, o nome e a sigla.
     2. Acrescenta o módulo ao fim do catálogo lib/modulos.js.
     3. Executa npm run modulos:adm para gerar os scripts em dashboard-adm/index.html.
   Nunca sobrescreve arquivo existente. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import modulos from '../lib/modulos.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STARTER = path.join(ROOT, 'starter-modulo');
const AMOSTRA = 'exemplo';

// ---------- argumentos ----------
function lerArgumentos(argv) {
  const args = { simular: false, semRegistro: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--codigo') args.codigo = argv[++i];
    else if (argv[i] === '--nome') args.nome = argv[++i];
    else if (argv[i] === '--sigla') args.sigla = argv[++i];
    else if (argv[i] === '--simular') args.simular = true;
    else if (argv[i] === '--sem-registro') args.semRegistro = true;
  }
  return args;
}

function validar({ codigo, nome, sigla }) {
  const erros = [];
  if (!/^[a-z][a-z0-9]{2,29}$/.test(codigo || '')) {
    erros.push('--codigo: use de 3 a 30 letras minúsculas ou números, sem acento, espaço ou hífen (ex.: vistoriadores).');
  }
  if (!String(nome || '').trim()) erros.push('--nome: informe o nome do módulo (ex.: "Vistoriadores").');
  if (!/^[A-Z]{2,4}$/.test(sigla || '')) erros.push('--sigla: use de 2 a 4 letras maiúsculas (ex.: VIS).');
  if (codigo === AMOSTRA) erros.push('--codigo: "exemplo" é reservado para o starter.');
  if (sigla === 'EXE') erros.push('--sigla: "EXE" é reservada para o starter.');
  if (modulos.obter(codigo)) erros.push('--codigo: "' + codigo + '" já está no catálogo lib/modulos.js.');
  if (modulos.lista.some(m => m.sigla === sigla)) erros.push('--sigla: "' + sigla + '" já é usada por outro módulo.');
  return erros;
}

// ---------- arquivos do template ----------
function planoDeArquivos(codigo) {
  const pares = [
    ['app/dashboard/exemplo/index.html', 'app/dashboard/' + codigo + '/index.html'],
    ['components/dashboard/exemplo/dados.js', 'components/dashboard/' + codigo + '/dados.js'],
    ['components/dashboard/exemplo/app.js', 'components/dashboard/' + codigo + '/app.js'],
    ['lib/validation/exemplo.js', 'lib/validation/' + codigo + '.js'],
    ['lib/api/exemplo.js', 'lib/api/' + codigo + '.js'],
    ['dashboard-adm/modulos/exemplo.js', 'dashboard-adm/modulos/' + codigo + '.js']
  ];
  return pares.map(([de, para]) => ({ de: path.join(STARTER, de), para: path.join(ROOT, para), rel: para }));
}

// Troca somente os identificadores reservados do starter. Outras palavras "exemplo" do kit ficam intactas.
function transformar(texto, { codigo, nome, sigla }, html) {
  const pascal = codigo[0].toUpperCase() + codigo.slice(1);
  let saida = texto.replace(/\r\n/g, '\n');
  if (html) {
    saida = saida.split('\n').filter(linha => !linha.includes('<!-- STARTER -->')).join('\n');
    saida = saida.replaceAll('../../../../', '../../../');
  }
  const trocas = [
    ['ExemploDados', pascal + 'Dados'],
    ['ValidacaoExemplo', 'Validacao' + pascal],
    ['ApiExemplo', 'Api' + pascal],
    ["'exemplo'", "'" + codigo + "'"],
    ['"exemplo"', '"' + codigo + '"'],
    ['ls-exemplo-v1', 'ls-' + codigo + '-v1'],
    ['/exemplo/', '/' + codigo + '/'],
    ['/exemplo.js', '/' + codigo + '.js'],
    ['Módulo Exemplo', nome],
    ['/* Starter · ', '/* ' + nome + ' · '],
    ['<!-- Starter · ', '<!-- ' + nome + ' · ']
  ];
  for (const [de, para] of trocas) saida = saida.replaceAll(de, para);
  // Comentários do HTML que só fazem sentido dentro do starter.
  saida = saida.replace(/\n\s*scripts\/criar-modulo\.mjs ajusta os caminhos[^\n]*-->/, ' -->');
  const sobras = ['ExemploDados', 'ValidacaoExemplo', 'ApiExemplo', "'exemplo'", 'ls-exemplo-v1', '/exemplo/', 'EXE-']
    .filter(token => saida.includes(token));
  if (sobras.length) throw new Error('Identificadores do starter não substituídos: ' + sobras.join(', '));
  if (sigla && saida.includes("'EXE'")) throw new Error('Sigla do starter não substituída.');
  return saida;
}

// ---------- catálogo ----------
function entradaCatalogo({ codigo, nome, sigla }) {
  return ',\n    {\n' +
    "      codigo: '" + codigo + "',\n" +
    "      nome: '" + nome.replaceAll("'", "\\'") + "',\n" +
    "      sigla: '" + sigla + "'\n" +
    '    }';
}

function registrarNoCatalogo(cfg) {
  const arquivo = path.join(ROOT, 'lib', 'modulos.js');
  const texto = fs.readFileSync(arquivo, 'utf8').replace(/\r\n/g, '\n');
  const marcador = '\n  ].map(item => Object.freeze({';
  const pos = texto.indexOf(marcador);
  if (pos < 0) throw new Error('Não encontrei o fim da lista em lib/modulos.js. Registre o módulo manualmente.');
  const antes = texto.slice(0, pos).replace(/\s+$/, '');
  if (!antes.endsWith('}')) throw new Error('Formato inesperado em lib/modulos.js. Registre o módulo manualmente.');
  fs.writeFileSync(arquivo, antes + entradaCatalogo(cfg) + texto.slice(pos));
}

// ---------- execução ----------
function main() {
  const cfg = lerArgumentos(process.argv.slice(2));
  const erros = validar(cfg);
  if (erros.length) {
    console.error('Não foi possível criar o módulo:\n  - ' + erros.join('\n  - '));
    process.exit(1);
  }
  cfg.nome = cfg.nome.trim();

  const plano = planoDeArquivos(cfg.codigo);
  const existentes = plano.filter(item => fs.existsSync(item.para)).map(item => item.rel);
  if (existentes.length) {
    console.error('Arquivos já existem (nada foi gravado):\n  - ' + existentes.join('\n  - '));
    process.exit(1);
  }
  const conteudos = plano.map(item => ({
    ...item,
    texto: transformar(fs.readFileSync(item.de, 'utf8'), cfg, item.de.endsWith('.html'))
  }));

  console.log((cfg.simular ? '[SIMULAÇÃO] ' : '') + 'Módulo ' + cfg.nome + ' (' + cfg.codigo + ' · ' + cfg.sigla + ')');
  conteudos.forEach(item => console.log('  + ' + item.rel));
  if (!cfg.semRegistro) console.log('  ~ lib/modulos.js (nova entrada no fim da lista)\n  ~ dashboard-adm/index.html (npm run modulos:adm)');
  if (cfg.simular) return;

  for (const item of conteudos) {
    fs.mkdirSync(path.dirname(item.para), { recursive: true });
    fs.writeFileSync(item.para, item.texto);
  }
  if (!cfg.semRegistro) {
    registrarNoCatalogo(cfg);
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'sincronizar-modulos-adm.mjs')], { stdio: 'inherit' });
  }

  console.log('\nPróximos passos:');
  console.log('  1. Ajuste etapas, status e mensagens em components/dashboard/' + cfg.codigo + '/dados.js (docs/modulos/' + cfg.codigo + '.md).');
  console.log('  2. Ajuste as regras em lib/api/' + cfg.codigo + '.js e a grade em dashboard-adm/modulos/' + cfg.codigo + '.js.');
  console.log('  3. Rode npm test, npm run verify e confira no navegador (npm run serve).');
  console.log('  4. Siga docs/COMO-PLUGAR-MODULO.md para abrir o PR.');
}

main();
