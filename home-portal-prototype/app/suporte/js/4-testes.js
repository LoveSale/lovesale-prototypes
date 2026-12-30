// ===== BOTÃO DE TESTES · TESTES DO ARMANDO · MÓDULO SUPORTE =====
// Mesmo padrão do portal e dos módulos: menu com 3 opções, painel da página, pop-up de criar, página com todos os testes.
// Contextos separados: TESTES SITE (telas do corretor) e TESTES ADM (áreas de trabalho). Cada teste grava área, módulo e tela.
// API: /api/testes-modulos?modulo=suporte (arquivo próprio no Blob, com etag/ifMatch e sem cache · api/testes.js).
// Sem perda: grava primeiro neste navegador; envia todos os pendentes (não só o último); tenta de novo a cada 30 s
// e ao sair da página (keepalive). O servidor só troca um teste por uma versão mais nova (ts). Lixeira = apagado:true
// (some da tela, continua guardado no servidor). Nada aqui apaga, sobrescreve ou migra anotações de outros arquivos.
'use strict';

const BT_API = RAIZ_PORTAL + 'api/testes-modulos?modulo=suporte';
const BT_LOCAL = 'lovesale_testes_armando_suporte';
const BT_LIMITE_ABERTOS = 20, BT_LIMITE_TEXTO = 300, BT_MIN = 3;
const BT_QUEM = 'Armando (link do Share)';
let BT = { cache: [], menu: false, painel: false, popup: false, status: '', filtroArea: 'todas', filtroSit: 'abertos', volta: '#/t1', timer: null };

function btPagina() {
  const r = rota();
  const m = {
    t1: ['sup-tela1', 'Tela 1 · Escolha o tipo'], t2: ['sup-tela2', 'Tela 2 · Líder de vendas'], t3: ['sup-tela3', 'Tela 3 · Suporte técnico'],
    t4: ['sup-tela4', 'Tela 4 · Sugestões'], t5: ['sup-tela5', 'Tela 5 · Ouvidoria'], meus: ['sup-grid5', 'Meus pedidos'],
    pedido: ['sup-pedido', 'Meus pedidos · ver pedido'], tutorial: ['sup-tutorial', 'Tutorial'],
  };
  const a = {
    '': ['sup-adm', 'Visão geral'], lider: ['sup-grid1', 'Falar com o líder'], t6: ['sup-tela6', 'Chamado · pedido ao líder'],
    t7: ['sup-tela7', 'Enviar ao suporte técnico'], ti: ['sup-grid2', 'Problema técnico'], t8: ['sup-tela8', 'Chamado · suporte técnico'],
    sugestoes: ['sup-grid3', 'Sugestões de melhorias'], ouvidoria: ['sup-grid4', 'Denúncias de condutas'], atrasados: ['sup-grid6', 'Protocolos atrasados (+48 h)'],
    resp: ['sup-resp-gestor', 'Chamado · sugestão ou denúncia'], avisos: ['sup-avisos', 'Caixa de avisos'], resolver: ['sup-resolver', 'Resolver sugestão'],
  };
  const adm = r.area === 'ADM';
  const [chave, rotulo] = (adm ? a[r.p[1] || ''] : m[r.p[0]]) || (adm ? a[''] : m.t1);
  // link direto: rotas com pedido apontam para a tela do mesmo pedido (BT "Ir para esta página")
  return { chave, rotulo, area: adm ? 'ADM' : 'SITE', url: '/suporte/' + (location.hash.split('?')[0] || '#/t1') };
}
const btGerarId = () => 't-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const btSalvarLocal = () => { try { localStorage.setItem(BT_LOCAL, JSON.stringify(BT.cache)); return true; } catch (e) { return false; } };
const btDaPagina = (chave) => BT.cache.filter((t) => t.tela_id === chave && !t.apagado).sort((a, b) => (a.concluido - b.concluido) || (a.criado_ts - b.criado_ts));
const btAbertos = (chave) => btDaPagina(chave).filter((t) => !t.concluido && t.linha_1.trim());

// testes já gravados guardam o nome antigo da tela ("Grid 2 · ..."): muda só o que aparece, o teste fica como está
const btNomeTela = (tela) => String(tela || '').replace(/Grid [1-6] · /, '').replace('Suporte técnico (padrão)', 'Suporte técnico');

function btMesclar(doServidor) {
  const porId = new Map(BT.cache.map((t) => [t.id, t]));
  doServidor.forEach((t) => { const atual = porId.get(t.id); if (!atual || (t.ts || 0) >= (atual.ts || 0)) porId.set(t.id, { ...t, sincronizado: true }); });
  BT.cache = [...porId.values()];
}
async function btCarregar() {
  try { BT.cache = JSON.parse(localStorage.getItem(BT_LOCAL) || '[]'); } catch (e) { BT.cache = []; }
  try { const r = await fetch(BT_API, { cache: 'no-store' }); if (r.ok) { btMesclar((await r.json()).testes || []); btSalvarLocal(); } } catch (e) {}
}
function btStatus(s) { BT.status = s; const el = document.getElementById('bt-status'); if (el) el.textContent = { salvando: 'Salvando…', offline: 'Sem conexão: fica guardado aqui e tenta de novo', semlocal: 'Sem conexão e não ficou guardado neste navegador', salvo: 'Salvo ✓', erro: 'O servidor recusou: confira o texto' }[s] || ''; }
async function btEnviar(t) {
  btStatus('salvando');
  try {
    const { sincronizado, ...corpo } = t;
    const r = await fetch(BT_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (r.status === 400) { btStatus('erro'); return; } // texto acima do limite etc.: não fica tentando para sempre
    if (!r.ok) throw new Error('falhou');
    t.sincronizado = true; btStatus('salvo');
  } catch (e) { t.sincronizado = false; btStatus(btSalvarLocal() ? 'offline' : 'semlocal'); return; }
  btSalvarLocal();
}
const btPendentes = () => BT.cache.filter((t) => t.sincronizado === false);
function btAgendar(t) {
  t.sincronizado = false; const guardou = btSalvarLocal(); btStatus('salvando');
  clearTimeout(BT.timer); BT.timer = setTimeout(() => btPendentes().forEach(btEnviar), 1500);
  return guardou;
}
setInterval(() => btPendentes().forEach(btEnviar), 30000);
window.addEventListener('pagehide', () => btPendentes().forEach((t) => {
  const { sincronizado, ...corpo } = t;
  try { fetch(BT_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), keepalive: true }); } catch (e) {}
}));

// null: o navegador não guardou; o teste não entra na lista nem é enviado
function btCriar(texto) {
  const pg = btPagina(); const t0 = Date.now();
  const t = { id: btGerarId(), pagina_url: pg.url, modulo: 'Suporte', area: pg.area, tela: `${pg.area} · ${pg.rotulo}`, tela_id: pg.chave,
    linha_1: texto.trim(), linha_2: '', concluido: false, criado_em: new Date(t0).toISOString(), criado_ts: t0, criado_por: BT_QUEM,
    concluido_em: '', concluido_ts: 0, concluido_por: '', apagado: false, ts: t0, alterado_por: BT_QUEM };
  BT.cache.push(t);
  if (!btSalvarLocal()) { BT.cache.pop(); return null; }
  btAgendar(t); return t;
}
function btMudar(id, fn) { const t = BT.cache.find((x) => x.id === id); if (!t) return false; fn(t); t.ts = Date.now(); t.alterado_por = BT_QUEM; return btAgendar(t); }

// Botão e menu: a mesma marcação e o mesmo CSS do botão Testes comum (prototipo/botao-testes.js e testes.css). Os testes já
// gravados do Suporte ficam no arquivo próprio dele, por isso as ações continuam aqui.
// Balões dos botões (padrão de Lojas Comerciais · components/modulos-adm/baloes-shim.js): "Editar balões" no menu Testes,
// na área do corretor e na da ADM, enquanto a área "suporte" não estiver travada. fecharMenuTestes() é a ação "ts-menu" do kit.
function baloesMenuHTML() {
  const B = window.LS && window.LS.edicaoBaloes;
  return B ? `<button type="button" role="menuitem" data-act="bl-modo">💬 ${B.ativo() ? 'Parar de editar balões' : 'Editar balões'} <span>Textos que explicam os botões</span></button>` : '';
}
function fecharMenuTestes() { if (BT.menu) { BT.menu = false; render(); } }
function btHTML() {
  const r = rota();
  if (r.p[0] === 'testes') return '';
  const pg = btPagina(); const n = btAbertos(pg.chave).length; const cheio = n >= BT_LIMITE_ABERTOS;
  return `<div class="bt-area">
    ${BT.menu ? `<div class="testes-menu" role="menu">
      <button type="button" role="menuitem" data-act="bt-painel">☑ Testes desta página <span>${n} ${n === 1 ? 'aberto' : 'abertos'}</span></button>
      <button type="button" role="menuitem" data-act="bt-criar" ${cheio ? 'disabled' : ''}>＋ Criar teste <span>Nesta página</span></button>
      ${baloesMenuHTML()}<button type="button" role="menuitem" data-act="bt-todos">☰ Ver página de testes</button></div>` : ''}
    <button type="button" class="pt-fab testes-fab" data-act="bt-menu" aria-expanded="${BT.menu}" title="Testes"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v3h8V3M8 12l2 2 4-4M8 17h8"/></svg><small>Testes</small>${n ? `<span class="tf-n">${n}</span>` : ''}</button>
  </div>`;
}
function btItem(t) {
  return `<div class="bt-item ${t.concluido ? 'concluido' : ''}">
    <input type="checkbox" data-act="bt-check" data-id="${t.id}" ${t.concluido ? 'checked' : ''} aria-label="Concluído">
    <textarea data-bt-texto="${t.id}" maxlength="${BT_LIMITE_TEXTO}" ${t.concluido ? 'readonly' : ''} aria-label="Texto do teste">${esc(t.linha_1)}</textarea>
    ${t.concluido ? `<span class="quem">${t.concluido_ts ? dataHora(t.concluido_ts) : ''} · ${esc(t.concluido_por || '')}</span>` : `<button type="button" class="lixo" data-act="bt-apagar" data-id="${t.id}" title="Apagar (some da tela, fica guardado no servidor)" aria-label="Apagar teste">🗑</button>`}</div>`;
}
function btPainelHTML(pg) {
  if (!BT.painel) return '';
  const itens = btDaPagina(pg.chave); const ab = itens.filter((t) => !t.concluido); const co = itens.filter((t) => t.concluido);
  const cheio = ab.length >= BT_LIMITE_ABERTOS;
  return modalBase(`Testes do Armando · ${pg.area}`, `<p class="sa-nota">📍 ${pg.area} · Suporte · ${esc(pg.rotulo)}</p>
    <div class="bt-cont"><span>Abertos: ${ab.length}</span><span>Concluídos: ${co.length}</span><span>Limite: ${BT_LIMITE_ABERTOS}</span><span id="bt-status"></span></div>
      ${ab.map(btItem).join('') || '<p class="mp">Nenhum teste aberto nesta página.</p>'}
      ${BT.popup ? `<div class="campo"><label for="bt-novo">Novo teste · ${esc(pg.rotulo)}</label>
        <textarea class="inp" id="bt-novo" rows="3" maxlength="${BT_LIMITE_TEXTO}" aria-describedby="bt-aviso"></textarea>
        <small class="sa-conta" data-conta="bt-novo">0/${BT_LIMITE_TEXTO}</small><div class="erro" id="bt-aviso" role="alert"></div>
        <div class="sa-acoes"><button type="button" class="btn contorno" data-act="bt-cancelar">Cancelar</button><button type="button" class="btn azul" data-act="bt-salvar">Salvar teste</button></div></div>`
        : `<button type="button" class="btn azul" data-act="bt-novo" ${cheio ? 'disabled' : ''}>+ NOVO TESTE</button>${cheio ? `<p class="erro">Limite de ${BT_LIMITE_ABERTOS} testes abertos. Conclua ou apague um para criar outro.</p>` : ''}`}
      ${co.length ? `<h3 class="sup-tit">Concluídos</h3>${co.map(btItem).join('')}` : ''}
    `, `<button type="button" class="btn contorno" data-act="bt-fechar">Fechar</button>`, { fechar: 'bt-fechar', fundo: 'bt-fundo', largo: true });
}
function btTodosHTML() {
  const vis = BT.cache.filter((t) => !t.apagado && t.linha_1.trim())
    .filter((t) => BT.filtroArea === 'todas' || t.area === BT.filtroArea)
    .filter((t) => BT.filtroSit === 'todos' || (BT.filtroSit === 'concluidos' ? t.concluido : !t.concluido));
  const grupos = new Map();
  vis.forEach((t) => { const k = t.tela_id; if (!grupos.has(k)) grupos.set(k, { tela: t.tela, url: t.pagina_url, area: t.area, itens: [] }); grupos.get(k).itens.push(t); });
  const totalAb = BT.cache.filter((t) => !t.apagado && !t.concluido && t.linha_1.trim()).length;
  return cartao({ titulo: 'TESTES DO ARMANDO · SUPORTE', sub: 'Todos os testes do módulo Suporte · SITE e ADM', largo: true, voltar: BT.volta || '#/t1', semDuo: true, semPerfil: true,
    corpo: `<div class="sup-barra"><span class="sa-nota sup-origem">Abertos no total: <b>${totalAb}</b> · Outros testes: <a href="${RAIZ_PORTAL}testes/index.html">Testes do portal</a></span>
        <label class="sup-sim">Área<select class="inp" data-act="bt-filtro-area">${[['todas', 'SITE e ADM'], ['SITE', 'Testes SITE'], ['ADM', 'Testes ADM']].map(([v, l]) => `<option value="${v}" ${BT.filtroArea === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="sup-sim">Situação<select class="inp" data-act="bt-filtro-sit">${[['abertos', 'Abertos'], ['concluidos', 'Concluídos'], ['todos', 'Todos']].map(([v, l]) => `<option value="${v}" ${BT.filtroSit === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <button type="button" class="btn contorno" data-act="bt-copiar">Copiar abertos</button><button type="button" class="btn contorno" data-act="bt-atualizar">Atualizar</button></div>
      ${[...grupos.values()].map((g) => `<div class="bt-grupo"><h3><span><span class="selo ${g.area === 'ADM' ? 's-amarelo' : 's-verde'}">${esc(g.area)}</span> Suporte · ${esc(btNomeTela(g.tela))}</span>
          <a class="btn azul" href="${esc(g.url)}" data-act="bt-ir">Ir para esta página →</a></h3>
          ${g.itens.map((t) => `<div class="bt-ov-item ${t.concluido ? 'concluido' : ''}"><input type="checkbox" data-act="bt-check" data-id="${t.id}" ${t.concluido ? 'checked' : ''} aria-label="Concluído"><span>${esc(t.linha_1)}</span></div>`).join('')}</div>`).join('') || '<p class="mp">Nenhum teste com esse filtro.</p>'}` });
}
// ações do botão de testes (chamadas pelo 5-app.js)
function btAcao(act, el, alvo) {
  if (act === 'bt-menu') { BT.menu = !BT.menu; render(); return true; }
  if (act === 'bt-painel') { BT.menu = false; BT.painel = true; render(); btCarregar().then(render); return true; }
  if (act === 'bt-criar' || act === 'bt-novo') { BT.menu = false; BT.painel = true; BT.popup = true; render(); setTimeout(() => document.getElementById('bt-novo')?.focus(), 0); return true; }
  if (act === 'bt-todos') { BT.menu = false; BT.volta = location.hash || '#/t1'; location.hash = '#/testes'; return true; }
  if (act === 'bt-cancelar') { BT.popup = false; render(); return true; }
  if (act === 'bt-salvar') {
    const campo = document.getElementById('bt-novo'); const txt = campo.value.trim();
    if (txt.length < BT_MIN) { document.getElementById('bt-aviso').textContent = 'Escreva o teste antes de salvar (mínimo 3 caracteres).'; campo.classList.remove('treme'); void campo.offsetWidth; campo.classList.add('treme'); campo.focus(); return true; }
    if (!btCriar(txt)) { document.getElementById('bt-aviso').textContent = `${NAO_GRAVOU} O teste não foi salvo. O seu texto continua na tela: tente de novo.`; campo.focus(); return true; }
    BT.popup = false; render(); toast('Teste salvo ✓'); return true;
  }
  if (act === 'bt-fechar' || (act === 'bt-fundo' && alvo === el)) {
    const vazio = btDaPagina(btPagina().chave).find((t) => !t.concluido && !t.linha_1.trim());
    if (vazio) { render(); toast('Escreva o teste antes de fechar, ou apague-o.'); return true; }
    BT.painel = false; BT.popup = false; render(); return true;
  }
  if (act === 'bt-check') { btMudar(el.dataset.id, (t) => { t.concluido = !t.concluido; t.concluido_ts = t.concluido ? Date.now() : 0; t.concluido_em = t.concluido ? new Date().toISOString() : ''; t.concluido_por = t.concluido ? BT_QUEM : ''; }); render(); return true; }
  if (act === 'bt-apagar') {
    const feito = btMudar(el.dataset.id, (t) => { t.apagado = true; });
    if (!feito) btMudar(el.dataset.id, (t) => { t.apagado = false; });
    render(); toast(feito ? 'Teste apagado da tela (continua guardado no servidor).' : `${NAO_GRAVOU} O teste não foi apagado.`); return true;
  }
  if (act === 'bt-copiar') {
    const txt = BT.cache.filter((t) => !t.apagado && !t.concluido && t.linha_1.trim()).map((t) => `- [${t.area} · Suporte · ${btNomeTela(t.tela)}] ${t.linha_1}`).join('\n');
    navigator.clipboard?.writeText(txt).then(() => toast('Testes abertos copiados.'), () => toast('Não foi possível copiar.')); return true;
  }
  if (act === 'bt-atualizar') { btCarregar().then(() => { render(); toast('Lista atualizada.'); }); return true; }
  return false;
}
