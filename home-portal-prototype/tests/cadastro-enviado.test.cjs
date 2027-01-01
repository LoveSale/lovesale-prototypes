/* Depois do envio, a própria pessoa só consulta o cadastro, em todas as roles (28/12/2026).
   Ficam de fora: correção pedida pela ADM e perfis antigos que ainda não foram terminados.
   Rode na raiz: node --test tests/cadastro-enviado.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const RAIZ = path.resolve(__dirname, '..');
// comPessoa: o cadastro ainda está com ela (convite, correção pedida pela ADM ou perfil antigo sem terminar).
const status = (...lista) => r => lista.includes(r.status);
const ROLES = {
  corretores: { api: 'ApiCorretores', dados: 'CorretoresDados', comPessoa: status('convidado', 'aprovado', 'falta') },
  lideres: { api: 'ApiLideres', dados: 'LideresDados', comPessoa: status('promocao', 'ajuste') },
  correspondentes: { api: 'ApiCorrespondentes', dados: 'CorrespondentesDados', comPessoa: status('corrigir') },
  advogados: { api: 'ApiAdvogados', dados: 'AdvogadosDados', comPessoa: r => !!r.falta || r.status === 'PREENCHENDO PERFIL' },
  fotografos: { api: 'ApiFotografos', dados: 'FotografosDados', comPessoa: status('PENDENTE DE INFORMAÇÕES') },
  investidores: { api: 'ApiInvestidores', dados: 'InvestidoresDados', comPessoa: () => false },
  locatarios: { api: 'ApiLocatarios', dados: 'LocatariosDados', comPessoa: r => !!r.falta || r.id === 'LOC-0003' }, // LOC-0003: perguntas em aberto
  administradoras: { api: 'ApiAdministradoras', dados: 'AdministradorasDados', comPessoa: status('falta_info', 'perfil_incompleto') },
  escreventes: { api: 'ApiEscreventes', dados: 'EscreventesDados', comPessoa: status('indicado', 'link') },
  despachantes: { api: 'ApiDespachantes', dados: 'DespachantesDados', comPessoa: status('pendente') }
};
// Botões e campos que mudam o cadastro. Ver um anexo (up-ver, portfolio-ver) não muda nada.
const EDICAO = ['[data-act="rs-editar"]', '[data-act="cr-abrir-etapa"]', '[data-act="avancar"]', '.form [data-f]:not([data-act="up-ver"]):not([data-act="portfolio-ver"])']
  .map(s => '#app ' + s).join(', ');

function pagina(t, role) {
  const relativo = 'app/dashboard/' + role + '/index.html';
  const arquivo = path.join(RAIZ, relativo);
  const html = fs.readFileSync(arquivo, 'utf8');
  const vc = new VirtualConsole();
  const erros = [];
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + relativo, runScripts: 'outside-only', virtualConsole: vc });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  return { w, erros };
}

for (const [role, cfg] of Object.entries(ROLES)) {
  test(role + ': cadastro enviado abre só para consulta', t => {
    const { w, erros } = pagina(t, role);
    const API = w[cfg.api];
    // Com documento recusado, a pessoa reenvia só o arquivo (31/12/2026): o teste fica em correcao-focada.
    const enviados = API.lista().filter(r => !cfg.comPessoa(r) && !API.docsParaReenviar?.(r).length);
    assert.ok(enviados.length, 'exemplos já enviados');
    const rotas = ['ver-cadastro', 'meus-dados', 'resumo', ...w[cfg.dados].etapas.map(e => 'cadastro/' + e.slug)];
    for (const r of enviados) {
      API.st.gravar('sessao', { email: r.d.email, reg: r.id });
      for (const rota of rotas) {
        w.history.replaceState(null, '', '#/' + rota);
        w.LS.render();
        const edita = w.document.querySelector(EDICAO);
        assert.equal(edita, null, r.id + ' (' + r.status + ') em ' + rota + ': ' + edita?.outerHTML.slice(0, 120));
      }
    }
    assert.deepEqual(erros, []);
  });
}
