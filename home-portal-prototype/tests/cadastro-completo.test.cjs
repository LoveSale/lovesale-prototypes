/* Padrão de 17/12/2026 (Roberto): em todas as roles, o cadastro é feito completo de uma vez.
   Ninguém para no cadastro básico esperando a ADM aprovar para depois preencher o restante.
   Dados fictícios (@example.invalid). Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');

// Abre a página e roda os scripts locais na ordem do HTML.
function pagina(rel) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return dom.window;
}

test('Locatários: o envio exige as seis etapas e a indicação do corretor leva direto à garantia', () => {
  const w = pagina('app/dashboard/locatarios/index.html');
  const API = w.ApiLocatarios, A = API.acoes, S = w.LocatariosDados.ST, V = w.ValidacaoLocatarios;
  const d = { ...API.exemplo(41), email: 'loc.completo@example.invalid', cpf: w.LS.cpfTeste(478639941), whatsapp: API.whatsappTeste() };
  const basico = Object.fromEntries(Object.entries(d).filter(([k]) => [0, 1, 2].some(i => V.campos(i).some(f => f.id === k))));
  assert.equal(A.enviar(basico).ok, false, 'só o básico não é enviado');
  const ret = A.enviar(d);
  assert.equal(ret.ok, true, ret.erro);
  const r = () => API.obter(ret.id);
  assert.equal(r().status, S.NOVO);
  assert.equal(r().completo, true);
  assert.equal(A.resultadoRenda(ret.id, 'Conferida').ok, true);
  assert.equal(A.aprovarBasico(ret.id).ok, true);
  assert.equal(A.atribuir(ret.id, 'CRT-FUNDADOR', 'C').ok, true);
  assert.equal(r().status, S.COMPLETO, 'sem a parada em "Perfil incompleto"');
  assert.equal(A.conferirGarantia(ret.id, r().d.tipo_garantia === 'Fiador').ok, true);
  assert.equal(A.liberar(ret.id).ok, true);
  assert.equal(r().status, S.LOC);
});

test('Administradoras: o envio exige o perfil 5.1 a 5.6 e a aprovação segue para a conferência dos documentos', () => {
  const w = pagina('app/dashboard/administradoras/index.html');
  const API = w.ApiAdministradoras, A = API.acoes;
  const exemplo = API.lista().find(x => x.status === 'ativa');
  const d = { ...exemplo.d, cnpj: API.cnpjTeste(61239901), cpf: API.cpfTeste(552309901), email: 'admi.completa@example.invalid',
    nome_fantasia: 'Administradora Completa Fictícia', autoriza_consulta: true };
  for (const campo of w.AdministradorasDados.aceitesEnvio) d[campo.id] = true;
  const semPerfil = Object.fromEntries(Object.entries(d).filter(([k]) => !w.AdministradorasDados.perfil.some(p => p.secoes.some(s => s.campos.some(f => f.id === k)))));
  assert.match(A.enviarCadastro(semPerfil).erro || '', /etapa 6/, 'sem documentos e termo, não envia (7 etapas desde 18/12/2026)');
  const ret = A.enviarCadastro(d);
  assert.equal(ret.ok, true, ret.erro);
  assert.equal(API.obter(ret.id).completo, true);
  assert.equal(API.percentual(API.obter(ret.id)), 100);
});

test('Corretores: o envio exige as 9 etapas e a liderança leva direto à conferência dos documentos', () => {
  const w = pagina('app/dashboard/corretores/index.html');
  const API = w.ApiCorretores, A = API.acoes;
  const d = { ...API.exemplo(61), email: 'crt.completo@example.invalid', cpf: w.LS.cpfTeste(642189961), whatsapp: API.whatsappTeste(),
    creci_pf_numero: w.LS.mascara('creci', '197961'), anexos: {} };
  delete d.creci_pj_numero;
  delete d.creci_pj_uf;
  w.CorretoresDados.DOCS.forEach(k => { if (d[k]) d.anexos[k] = 'exemplo'; });
  assert.equal(A.enviarCadastro({ ...d, aceite_termos_rede: false }).ok, false, 'sem o aceite dos termos da rede, não envia');
  assert.equal(A.enviarCadastro({ ...d, banco: '' }).ok, false, 'com uma etapa incompleta, não envia');
  const ret = A.enviarCadastro(d);
  assert.equal(ret.ok, true, ret.erro);
  const r = () => API.obter(ret.id);
  assert.equal(r().completo, true);
  assert.equal(API.pct(r().d), 100);
  assert.equal(A.resultadoCreci(ret.id, 'ATIVO').ok, true);
  assert.equal(A.aprovar(ret.id).ok, true);
  assert.equal(A.escolherLideranca(ret.id, { vinculo: 'SEM_LIDER' }).ok, true);
  assert.equal(r().status, 'completo', 'sem a parada em "Perfil incompleto"');
  assert.ok(API.docsAConferir(r()).length > 0, 'documentos na fila de conferência (Grid 7)');
});

test('as telas não pedem mais o "cadastro básico" antes da aprovação', () => {
  for (const m of ['corretores', 'locatarios', 'administradoras']) {
    const app = ler('components/dashboard/' + m + '/app.js');
    assert.doesNotMatch(app, /\['Crie sua conta', 'e (faça|preencha) o cadastro básico'\]/, m);
  }
  assert.doesNotMatch(ler('components/dashboard/administradoras/app.js'), /Depois da aprovação da primeira etapa você completa o perfil/);
});

test('Corretores: a ADM confirma os documentos pela ficha e libera o início (rechecagem do Testador, 17/12/2026)', async () => {
  const w = pagina('dashboard-adm/index.html');
  const API = w.ApiCorretores, A = API.acoes;
  // CRT-0026 tem os documentos aguardando conferência (Grid 7).
  w.LS.ir('corretores/ficha/CRT-0026');
  await new Promise(r => setTimeout(r, 50));
  const total = w.document.querySelectorAll('[data-act="cr-doc-ok"]').length;
  assert.ok(total > 0, 'botões Confirmar na ficha');
  // Cada clique confirma um documento diferente (os já confirmados continuam com o botão até concluir).
  const pend = API.docsAConferir(API.obter('CRT-0026'));
  for (const k of pend) w.document.querySelector('[data-act="cr-doc-ok"][data-k="' + k + '"]')?.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(API.docsAConferir(API.obter('CRT-0026')).length, 0, 'pareceres salvos');
  assert.equal(A.aprovarInicio('CRT-0026').ok, true, 'Liberar deixa de ficar bloqueado');
});

test('Administradoras: Pedir informações em cadastro completo abre os 9 blocos na correção (17/12/2026)', async () => {
  const w = pagina('app/dashboard/administradoras/index.html');
  const API = w.ApiAdministradoras;
  const r = API.lista().find(x => x.status === 'falta_info' && x.completo);
  assert.ok(r, 'exemplo em Falta informações com cadastro completo');
  API.st.gravar('sessao', { email: r.d.email, reg: r.id });
  w.LS.ir('correcao');
  await new Promise(res => setTimeout(res, 30));
  w.LS.render();
  const D = w.AdministradorasDados;
  assert.equal(w.document.querySelectorAll('.rs-bloco').length, D.etapas.length + D.perfil.length);
  w.document.querySelectorAll('[data-act="cf-etapa"]')[D.etapas.length].click();
  await new Promise(res => setTimeout(res, 30));
  assert.equal(w.location.hash, '#/perfil/' + D.perfil[0].slug, 'etapa de documentos aberta para correção');
  w.document.querySelector('[data-act="admi-perfil-avancar"]').click();
  await new Promise(res => setTimeout(res, 30));
  assert.equal(w.location.hash, '#/correcao');
});

test('Administradoras: correção na Tela de Correção Focada do kit; salvar o bloco marca "Revisada" e libera o Reenviar (17/12/2026)', async () => {
  const w = pagina('app/dashboard/administradoras/index.html');
  const API = w.ApiAdministradoras;
  const r = API.lista().find(x => x.status === 'falta_info' && x.completo);
  API.st.gravar('sessao', { email: r.d.email, reg: r.id });
  w.LS.ir('correcao');
  await new Promise(res => setTimeout(res, 30));
  w.LS.render();
  assert.ok(w.document.querySelector('.cf-banner'), 'banner da correção focada');
  assert.ok(w.document.querySelector('[data-act="cf-reenviar"]').disabled, 'Reenviar espera uma etapa salva');
  w.document.querySelectorAll('[data-act="cf-etapa"]')[0].click();
  await new Promise(res => setTimeout(res, 30));
  w.document.querySelector('[data-act="avancar"]').click();
  await new Promise(res => setTimeout(res, 30));
  w.LS.render();
  assert.equal(w.location.hash, '#/correcao');
  assert.match(w.document.querySelector('.cf-etapas').textContent, /Revisada ✓/);
  assert.equal(w.document.querySelector('[data-act="cf-reenviar"]').disabled, false);
});
