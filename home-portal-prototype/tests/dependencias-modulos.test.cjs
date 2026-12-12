/* Dependências entre cadastros: toda referência a outro módulo precisa estar declarada no catálogo (lib/modulos.js),
   em dependeDe (carrega antes) ou integraCom (só em tempo de execução), e nenhum módulo grava no armazenamento de outro. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const catalogo = require('../lib/modulos.js');

const RAIZ = path.resolve(__dirname, '..');

// Nome usado nos globais do navegador (ApiLideres, CorretoresDados…) → código do catálogo.
const pascal = codigo => codigo.charAt(0).toUpperCase() + codigo.slice(1);
const porNome = new Map(catalogo.lista.map(m => [pascal(m.codigo), m.codigo]));
const nomes = [...porNome.keys()].join('|');
const referencia = new RegExp('window\\.(?:Api|Validacao|Vitrine)?(' + nomes + ')[A-Z]?[a-z]*\\b', 'g');

// Arquivos de um módulo: telas, regras, validação e visão da ADM.
function arquivosDo(codigo) {
  const pasta = path.join(RAIZ, 'components/dashboard', codigo);
  return [
    ...fs.readdirSync(pasta).filter(f => f.endsWith('.js')).map(f => path.join(pasta, f)),
    path.join(RAIZ, 'lib/api', codigo + '.js'),
    path.join(RAIZ, 'lib/validation', codigo + '.js'),
    path.join(RAIZ, 'dashboard-adm/modulos', codigo + '.js')
  ].filter(f => fs.existsSync(f));
}

test('toda referência a outro cadastro está declarada em dependeDe ou integraCom', () => {
  const faltando = [];
  for (const modulo of catalogo.lista) {
    const declarados = new Set([...modulo.dependeDe, ...modulo.integraCom]);
    for (const arquivo of arquivosDo(modulo.codigo)) {
      for (const [, nome] of fs.readFileSync(arquivo, 'utf8').matchAll(referencia)) {
        const alvo = porNome.get(nome);
        if (alvo !== modulo.codigo && !declarados.has(alvo)) {
          faltando.push(modulo.codigo + ' → ' + alvo + ' (' + path.relative(RAIZ, arquivo) + ')');
        }
      }
    }
  }
  assert.deepEqual([...new Set(faltando)], [], 'Declare em lib/modulos.js');
});

test('dependeDe e integraCom apontam para cadastros do catálogo, sem repetir', () => {
  for (const modulo of catalogo.lista) {
    for (const alvo of [...modulo.dependeDe, ...modulo.integraCom]) {
      assert.ok(catalogo.obter(alvo), modulo.codigo + ': ' + alvo + ' fora do catálogo');
      assert.notEqual(alvo, modulo.codigo, modulo.codigo + ' depende de si mesmo');
    }
    const comuns = modulo.dependeDe.filter(alvo => modulo.integraCom.includes(alvo));
    assert.deepEqual(comuns, [], modulo.codigo + ': use só dependeDe ou só integraCom');
  }
});

test('a página do usuário carrega a API de cada módulo em dependeDe antes da própria', () => {
  for (const modulo of catalogo.lista) {
    const html = fs.readFileSync(path.join(RAIZ, modulo.caminho), 'utf8');
    const propria = html.indexOf('lib/api/' + modulo.codigo + '.js');
    assert.ok(propria > 0, modulo.codigo + ': página sem a própria API');
    for (const alvo of modulo.dependeDe) {
      const posicao = html.indexOf('lib/api/' + alvo + '.js');
      assert.ok(posicao > 0 && posicao < propria, modulo.codigo + ': carregue lib/api/' + alvo + '.js antes da própria API');
    }
  }
});

test('nenhum cadastro lê ou grava o armazenamento (st) de outro módulo', () => {
  const diretos = [];
  for (const modulo of catalogo.lista) {
    for (const arquivo of arquivosDo(modulo.codigo)) {
      const texto = fs.readFileSync(arquivo, 'utf8');
      for (const [trecho] of texto.matchAll(/window\.Api[A-Z][a-z]+\.st\.[a-z]+/g)) {
        diretos.push(path.relative(RAIZ, arquivo) + ': ' + trecho);
      }
    }
  }
  assert.deepEqual(diretos, [], 'Use uma função pública da API do outro módulo');
});
