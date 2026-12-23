/* Confere se um módulo segue o Design Kit. Só lê os arquivos: não muda nada.
   Uso:
     npm run conferir -- advogados                      (nome do módulo: usuário, API e ADM; vale também visitas, lojas, contratos...)
     npm run conferir -- app/adm/contratos              (uma ou mais pastas ou arquivos)
     npm run conferir -- C:/outro/projeto/pasta --tudo  (--tudo mostra todas as linhas; sem ele, as 5 primeiras)
   ERRO: está fora do padrão. AVISO: pode estar; olhe a tela e decida.
   O comando não vê desenho: tela sem erro aqui ainda precisa ser comparada com o Design Kit.
   Regra nova: acrescente em REGRAS (nome, tipo de arquivo, o que procurar e como corrigir). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSOES = new Set(['.html', '.js', '.mjs', '.css']);
const PULAR_PASTA = new Set(['node_modules', '.git', '.vercel', 'vendor']);
const PULAR_ARQUIVO = /\.min\.|tokens\.css$|documentos-exemplo/;

export const REGRAS = [
  { nivel: 'ERRO', nome: 'Cor fora dos tokens', em: /./, re: /(?<![\w&/-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|\b(?:rgb|hsl)a?\(\s*\d/i, corrigir: 'use var(--ls-...) de styles/kit/tokens.css' },
  { nivel: 'ERRO', nome: 'Pop-up fora do kit', em: /./, re: /<dialog\b|\.showModal\(/i, corrigir: 'use LS.modal' },
  { nivel: 'ERRO', nome: 'Aviso do navegador', em: /html|js/, re: /(?<![\w.$])(?:window\.)?(?:alert|confirm|prompt)\(/, corrigir: 'use LS.toast ou LS.confirmar' },
  { nivel: 'ERRO', nome: 'Clique escrito no HTML', em: /html|js/, re: /\son(?:click|change|input|submit|keyup|keydown)\s*=\s*\\?["']/i, corrigir: 'use data-act e LS.acao' },
  { nivel: 'ERRO', nome: 'Imagem embutida em base64', em: /./, re: /data:(?:image|font|application)\/[\w.+-]+;base64,/i, corrigir: 'ponha em public/assets/ e use LS.asset' },
  { nivel: 'ERRO', nome: 'Letra escrita sem o token', em: /./, re: /font-family\s*:(?!\s*(?:var\(--ls-|inherit|Consolas|monospace))/i, corrigir: 'use var(--ls-fonte)' },
  { nivel: 'ERRO', nome: 'Botão antigo do GRID', em: /js/, onde: /dashboard-adm\//, re: /\b(?:UI|ADM|LS\.ui|LS\.adm)\.gb\(/, corrigir: 'use ADM.gbGrade' },
  { nivel: 'ERRO', nome: 'Texto em outro alfabeto', em: /./, re: /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/, corrigir: 'escreva em português do Brasil' },
  { nivel: 'AVISO', nome: 'Estilo fixo no HTML', em: /html|js/, re: /\sstyle=\\?"(?!width:\s*\d+%)[^"'+$]+\\?"/i, corrigir: 'use uma classe do kit' },
  { nivel: 'AVISO', nome: 'Bloco de estilo dentro da página', em: /html/, re: /<style\b/i, corrigir: 'use as classes do kit; o que faltar vira peça do Design Kit' },
  { nivel: 'AVISO', nome: 'Medida fora dos tokens', em: /css|html/, re: /(?:font-size|border-radius)\s*:\s*[\d.]+(?:px|rem|em)/i, corrigir: 'use --ls-fonte-... e --ls-raio-...' },
  { nivel: 'AVISO', nome: 'Pode ser pop-up próprio', em: /css/, re: /^\s*[.#][\w-]*(?:modal|popup|pop-up|overlay|backdrop)[\w-]*[^{]*[{,]\s*$/i, corrigir: 'se for pop-up, use LS.modal' }
];

const tipo = arquivo => path.extname(arquivo).slice(1).replace('mjs', 'js');

// Comentário não conta. As quebras de linha ficam, para o número da linha bater com o do arquivo.
export function semComentarios(texto, ext) {
  const vazio = trecho => trecho.replace(/[^\n]/g, ' ');
  let limpo = texto.replace(/(^|[\s;{}(,])\/\*[\s\S]*?\*\//g, vazio);
  if (ext === 'html') limpo = limpo.replace(/<!--[\s\S]*?-->/g, vazio);
  if (ext !== 'css') limpo = limpo.replace(/(^|\s)\/\/[^\n]*/g, vazio);
  return limpo;
}

// Classes desenhadas pelo kit: mudar uma delas no módulo muda a peça só ali.
let doKit;
function classesDoKit() {
  if (doKit) return doKit;
  const pasta = path.join(RAIZ, 'styles/kit/componentes');
  const css = fs.readdirSync(pasta).map(f => semComentarios(fs.readFileSync(path.join(pasta, f), 'utf8'), 'css')).join('\n');
  doKit = new Set([...css.matchAll(/^\.([a-z][\w-]*)\s*[{,]/gm)].map(m => m[1]));
  return doKit;
}

export function conferirTexto(texto, arquivo) {
  const ext = tipo(arquivo);
  const linhas = semComentarios(texto, ext).split(/\r?\n/);
  const lugar = arquivo.replace(/\\/g, '/');
  const achados = [];
  const anotar = (regra, linha) => achados.push({ nivel: regra.nivel, nome: regra.nome, corrigir: regra.corrigir, arquivo, linha });
  linhas.forEach((linha, i) => {
    if (/<meta\b[^>]*theme-color/i.test(linha)) return; // a cor da barra do navegador não aceita token
    for (const regra of REGRAS) {
      if (regra.em.test(ext) && (!regra.onde || regra.onde.test(lugar)) && regra.re.test(linha)) anotar(regra, i + 1);
    }
    const classe = ext === 'css' && /^\s*\.([a-z][\w-]*)\s*[{,]/.exec(linha)?.[1];
    if (classe && classesDoKit().has(classe)) {
      anotar({ nivel: 'AVISO', nome: 'Muda uma classe do kit', corrigir: 'tire do módulo; a mudança, se for preciso, é feita no kit' }, i + 1);
    }
  });
  if (ext === 'html' && /<html\b/i.test(texto) && !/styles\/kit\/kit\.css/.test(texto)) {
    anotar({ nivel: 'ERRO', nome: 'Página sem o Design Kit', corrigir: 'carregue styles/kit/kit.css' }, 1);
  }
  return achados;
}

function listar(alvo) {
  if (!fs.existsSync(alvo)) return [];
  if (fs.statSync(alvo).isFile()) return EXTENSOES.has(path.extname(alvo)) && !PULAR_ARQUIVO.test(alvo) ? [alvo] : [];
  return fs.readdirSync(alvo, { withFileTypes: true })
    .filter(item => !(item.isDirectory() && PULAR_PASTA.has(item.name)))
    .flatMap(item => listar(path.join(alvo, item.name)));
}

// Pasta ou arquivo que existe é caminho. Só um nome vira os lugares onde um módulo pode ter arquivos (o que não existe é ignorado).
const LUGARES = ['app/dashboard/*', 'app/adm/*', 'app/*', 'components/dashboard/*', 'lib/api/*.js', 'lib/validation/*.js', 'dashboard-adm/modulos/*.js',
  'dashboard-adm/*-adm.js'];
const FORA_DO_NOME = { captacao: ['app/captar-imovel'] };
export function alvosDe(pedido) {
  const caminho = path.isAbsolute(pedido) ? pedido : path.join(RAIZ, pedido);
  if (fs.existsSync(caminho) || !/^[a-z0-9-]+$/.test(pedido)) return [caminho];
  return LUGARES.map(lugar => lugar.replace('*', pedido)).concat(FORA_DO_NOME[pedido] || []).map(rel => path.join(RAIZ, rel));
}

export function conferir(pedidos) {
  const arquivos = [...new Set(pedidos.flatMap(alvosDe).flatMap(listar))];
  return { arquivos, achados: arquivos.flatMap(a => conferirTexto(fs.readFileSync(a, 'utf8'), a)) };
}

function principal() {
  const pedidos = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const tudo = process.argv.includes('--tudo');
  if (!pedidos.length) {
    console.log('Diga o módulo ou a pasta. Ex.: npm run conferir -- advogados   ·   npm run conferir -- app/adm/contratos');
    process.exitCode = 2;
    return;
  }
  const { arquivos, achados } = conferir(pedidos);
  if (!arquivos.length) {
    console.log('Nenhum arquivo encontrado em: ' + pedidos.join(', '));
    process.exitCode = 2;
    return;
  }
  const nomes = [...new Set(achados.map(a => a.nome))];
  const grupos = nomes.map(nome => achados.filter(a => a.nome === nome)).sort((a, b) => b[0].nivel.localeCompare(a[0].nivel) || b.length - a.length);
  for (const grupo of grupos) {
    console.log('\n' + grupo[0].nivel + ' · ' + grupo[0].nome + ' · ' + grupo.length + ' linha(s) · ' + grupo[0].corrigir);
    for (const a of tudo ? grupo : grupo.slice(0, 5)) console.log('  ' + path.relative(RAIZ, a.arquivo).replace(/\\/g, '/') + ':' + a.linha);
    if (!tudo && grupo.length > 5) console.log('  ... e mais ' + (grupo.length - 5) + '. Use --tudo para ver todas.');
  }
  const erros = achados.filter(a => a.nivel === 'ERRO').length;
  console.log('\n' + arquivos.length + ' arquivo(s) · ' + erros + ' erro(s) · ' + (achados.length - erros) + ' aviso(s)');
  console.log(erros ? 'Fora do padrão. Guia: app/kit/index.html?secao=corrigir-modulo' : 'Sem erro no código. Agora compare a tela com o Design Kit.');
  process.exitCode = erros ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) principal();
