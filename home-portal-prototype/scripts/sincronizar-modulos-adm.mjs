/* Sincroniza os scripts clássicos da ADM com o catálogo e a ordem das dependências. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import modulos from '../lib/modulos.js';

const raiz = new URL('../', import.meta.url);
const paginaAdm = new URL('dashboard-adm/index.html', raiz);
// Cadastros públicos e módulos internos da ADM (internos não têm página própria).
const todos = [...modulos.lista, ...modulos.internos];
const linha = caminho => '    <script src="' + caminho + '" defer></script>';

function ordemDosDados() {
  const visitados = new Set();
  const emVisita = new Set();
  const resultado = [];

  function visitar(codigo) {
    if (visitados.has(codigo)) return;
    if (emVisita.has(codigo)) throw new Error('Dependência circular no cadastro ' + codigo);
    const modulo = modulos.obter(codigo);
    if (!modulo) throw new Error('Dependência fora do catálogo: ' + codigo);
    emVisita.add(codigo);
    modulo.dependeDe.forEach(visitar);
    emVisita.delete(codigo);
    visitados.add(codigo);
    resultado.push(modulo);
  }

  todos.forEach(({ codigo }) => visitar(codigo));
  return resultado;
}

function atualizarBloco(html, nome, arquivos) {
  const inicio = '    <!-- Início ' + nome + ' -->';
  const fim = '    <!-- Fim ' + nome + ' -->';
  const de = html.indexOf(inicio);
  const ate = html.indexOf(fim, de + inicio.length);
  if (de < 0 || ate < 0) throw new Error('Marcadores da ADM ausentes: ' + nome);
  for (const arquivo of arquivos) {
    if (!fs.existsSync(new URL(arquivo, paginaAdm))) throw new Error('Script da ADM ausente: ' + arquivo);
  }
  return html.slice(0, de) + [inicio, ...arquivos.map(linha), ''].join('\n') + html.slice(ate);
}

export function sincronizarModulosAdm({ gravar = false } = {}) {
  const codigos = new Set();
  const siglas = new Set();
  for (const { codigo, sigla, caminho } of todos) {
    if (codigos.has(codigo) || siglas.has(sigla)) throw new Error('Cadastro duplicado: ' + codigo);
    if (!fs.existsSync(new URL(caminho.split('#')[0], raiz))) throw new Error('Página de cadastro ausente: ' + caminho);
    codigos.add(codigo);
    siglas.add(sigla);
  }
  const dados = ordemDosDados().flatMap(({ codigo, scripts }) => [
    ...['dados', ...scripts].map(script => '../components/dashboard/' + codigo + '/' + script + '.js'),
    '../lib/validation/' + codigo + '.js',
    '../lib/api/' + codigo + '.js'
  ]);
  const visoes = todos.map(({ codigo }) => 'modulos/' + codigo + '.js');
  const atual = fs.readFileSync(paginaAdm, 'utf8').replace(/\r\n/g, '\n');
  const atualizado = atualizarBloco(atualizarBloco(atual, 'dos dados de cadastro', dados), 'das visões de cadastro', visoes);
  if (gravar) fs.writeFileSync(paginaAdm, atualizado);
  else if (atual !== atualizado) throw new Error('Catálogo da ADM desatualizado. Execute npm run modulos:adm.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) sincronizarModulosAdm({ gravar: true });
