// ===== BOTÃO 2 · CONTRATOS ENVIADOS (grid 2 · somente consulta) e CONSULTAS (grid 3) · tarefa v3 passo 10, págs. 41–42 =====
// Não tem cadastro: cada envio do aplicativo vira uma linha (aqui: registros FICTÍCIOS). Nada é editado nem apagado.
// Ações: 📂 Ver (texto exato enviado) · 📄 Comprovante (DEMONSTRATIVO, sem valor jurídico) · 🕘 Histórico (todos os envios da mesma pessoa).
// 🔍 CONSULTAS: módulo, tipo de usuário, código, nome ou CPF/CNPJ, canal e período. Exportar: PDF (simulado) e planilha (CSV com os fictícios).
// Contatos sempre com parte oculta no grid (sugestão do v3: dado pessoal não fica exposto).
const filtroVazio = () => ({ aberto: false, modulo: '', tipo: '', codigo: '', nome: '', canal: '', de: '', ate: '' });
if (!S.filtro) S.filtro = filtroVazio();
const dataISO = (br) => { const [d, m, a] = String(br).split('/'); return a ? `${a}-${m}-${d}` : ''; };
const somenteDig = (t) => String(t || '').replace(/\D/g, '');
function filtrarEnviados() {
  const f = S.filtro; const nome = semAcento(f.nome.trim()); const cod = f.codigo.trim().toUpperCase();
  return DB.enviados.filter((e) => (!f.modulo || e.modulo === f.modulo) && (!f.tipo || e.tipo === f.tipo) && (!f.canal || e.canal === f.canal)
    && (!cod || e.cod_usuario.toUpperCase().includes(cod) || e.cod === cod.padStart(4, '0') || e.id.toUpperCase() === cod)
    && (!nome || semAcento(e.nome).includes(nome) || (somenteDig(nome) && somenteDig(e.doc).includes(somenteDig(nome))))
    && (!f.de || dataISO(e.data) >= f.de) && (!f.ate || dataISO(e.data) <= f.ate)).slice().reverse();
}
const filtroAtivo = () => ['modulo', 'tipo', 'codigo', 'nome', 'canal', 'de', 'ate'].some((k) => S.filtro[k]);
const SIT_COR = { ENVIADA: 's-cinza', ENTREGUE: 's-amarelo', LIDA: 's-azul', CIENTE: 's-verde', ASSINADO: 's-verde' };
const situacaoSelo = (s) => `<span class="selo ${SIT_COR[s] || 's-cinza'}">${esc(s)}</span>`;
function consultasHTML() {
  const f = S.filtro; const mods = [...new Set(DB.enviados.map((e) => e.modulo))].sort();
  const sel = (k, rot, ops) => `<label class="f-sub">${rot}<select class="inp ok" data-fx="${k}"><option value="">Todos</option>${ops.map(([v, n]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  return `<div class="ct-consultas" id="ct-consultas" role="search" aria-label="Consultas dos contratos enviados">
    ${sel('modulo', 'Módulo', mods.map((m) => [m, m]))}${sel('tipo', 'Tipo de usuário', TIPOS_USUARIO.map((t) => [t, t]))}
    <label class="f-sub">Código<input class="inp ok" data-fx="codigo" value="${esc(f.codigo)}" placeholder="COR-0018 · cód. 0003" autocomplete="off"></label>
    <label class="f-sub">Nome ou CPF/CNPJ<input class="inp ok" data-fx="nome" value="${esc(f.nome)}" placeholder="Digite" autocomplete="off"></label>
    ${sel('canal', 'Canal', Object.entries(CANAIS_CURTO))}
    <label class="f-sub">Período · de<input class="inp ok" type="date" data-fx="de" value="${esc(f.de)}"></label>
    <label class="f-sub">até<input class="inp ok" type="date" data-fx="ate" value="${esc(f.ate)}"></label>
    <div class="ct-cons-bts"><button class="btn contorno" data-act="env-limpar" ${filtroAtivo() ? '' : 'disabled'}>✕ Limpar</button></div></div>`;
}
function enviadosLinhas(lista) {
  if (!lista.length) return `<tr><td colspan="6" class="vazio-t">${filtroAtivo() ? 'Nenhum contrato enviado com esses filtros. <button class="lp-link" data-act="env-limpar">Limpe a consulta</button>.' : 'Nenhum contrato enviado ainda.'}</td></tr>`;
  return lista.map((e) => `<tr class="${S.destaque === e.id ? 'nova' : ''}">
    <td><b class="g-cod">${esc(e.cod)} · ${esc(e.titulo)}</b><small>${esc(CANAIS_CURTO[e.canal] || e.canal)}</small></td>
    <td><b class="g-mod">${esc(e.modulo)}</b><small>${esc(e.cod_usuario)}</small></td>
    <td><span class="g-nome">${esc(e.nome)}</span><small>${esc(e.contato)}</small></td>
    <td><span>${esc(e.data)} ${esc(e.hora)}</span><small>${situacaoSelo(e.situacao)}</small></td>
    <td><span class="tag">v${esc(e.versao)}</span></td>
    <td><div class="g-acoes"><button class="gb prim" data-act="env-ver" data-id="${esc(e.id)}"><span aria-hidden="true">📂</span>Ver</button><button class="gb" data-act="env-comp" data-id="${esc(e.id)}"><span aria-hidden="true">📄</span>Comprovante</button><button class="gb" data-act="env-hist" data-id="${esc(e.id)}"><span aria-hidden="true">🕘</span>Histórico</button></div></td></tr>`).join('');
}
function enviadosHTML() {
  const lista = filtrarEnviados(); const f = S.filtro;
  return `${cabecalho(trilha(2))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarInicio()}</div>
    <div class="pag-topo"><div><h2>2 · CONTRATOS ENVIADOS</h2><p>Cada envio do aplicativo vira uma linha. <b>Somente consulta</b>: envio é prova, nada é editado nem apagado. Registros fictícios.</p></div>
      <div class="pag-bts"><button class="btn ${f.aberto ? 'navy' : 'contorno'}" data-act="env-consultas" aria-expanded="${f.aberto}" aria-controls="ct-consultas">🔍 CONSULTAS${filtroAtivo() ? ' · filtrando' : ''}</button></div></div>
    ${f.aberto ? consultasHTML() : ''}
    <section class="g-box" aria-label="Grid de contratos enviados">
      <div class="lp-topo"><h3 class="g-tit">GRID PADRÃO LOVE SALE · CONTRATOS ENVIADOS NO APLICATIVO</h3>
        <div class="ct-export"><span id="env-res" aria-live="polite">${filtroAtivo() ? `Mostrando <b>${lista.length}</b> de ${DB.enviados.length}` : `${DB.enviados.length} envio(s)`}</span><button class="btn contorno" data-act="env-pdf">📄 PDF</button><button class="btn contorno" data-act="env-csv">📊 Planilha</button></div></div>
      <div class="tabwrap"><table class="g-tab ct-tab2"><thead><tr><th>CONTRATO</th><th>MÓDULO</th><th>ENVIADA PARA</th><th>DATA E HORA</th><th>VERSÃO</th><th class="g-th-acoes">AÇÕES</th></tr></thead>
      <tbody>${enviadosLinhas(lista)}</tbody></table></div>
    </section>
    <div class="legenda">${SITUACOES.map((s) => `<span>${situacaoSelo(s)}</span>`).join('')}<span class="ct-mini">Enviada → Entregue → Lida → Ciente (LI E ESTOU CIENTE) → Assinado (D4Sign)</span></div>
  </main>`;
}
const envPorId = (id) => DB.enviados.find((e) => e.id === id);
// texto exato enviado: a versão do contrato com os dados de quem recebeu (fictícios)
function dadosDoEnvio(e) {
  const c = ctrPorCod(e.cod); const v = c && (c.versoes.find((x) => x.versao === Number(e.versao)));
  const d = v ? copia(v.dados) : { conteudo: '(contrato não encontrado)', escolhidas: [], vars: {}, destinatarios: [] };
  ['nome_cliente', 'nome_completo'].forEach((n) => { if (d.vars[n]) d.vars[n].exemplo = e.nome; });
  if (d.vars.cpf_cliente) d.vars.cpf_cliente.exemplo = e.doc; if (d.vars.cod_usuario) d.vars.cod_usuario.exemplo = e.cod_usuario;
  if (d.vars.data_assinatura) d.vars.data_assinatura.exemplo = e.data;
  d.destinatarios = [e.nome + ' · ' + e.tipo];
  return d;
}
function eventosHTML(e) { return `<ol class="ct-linha-tempo">${SITUACOES.map((s) => { const x = e.eventos.find((y) => y.s === s); return `<li class="${x ? 'ok' : ''}"><b>${esc(s)}</b>${x ? `<small>${esc(x.em)} · IP ${esc(x.ip)} · ${esc(x.aparelho)}</small>` : '<small>—</small>'}</li>`; }).join('')}</ol>`; }
function abrirEnvio(id) {
  const e = envPorId(id); if (!e) return; S.pop = { t: 'envio-ver', id };
  const dados = dadosDoEnvio(e);
  const prox = SITUACOES[SITUACOES.indexOf(e.situacao) + 1];
  popup(`<div class="pop-caixa larga" role="dialog" aria-modal="true" aria-label="Contrato enviado ${esc(e.id)}">
    <div class="pop-top"><div><small>BOTÃO 2 · VER · TEXTO EXATO ENVIADO (SOMENTE LEITURA)</small><b>${esc(e.cod)} · ${esc(e.titulo)} · v${esc(e.versao)} → ${esc(e.nome)}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo"><div class="pv-info"><span>📤 ${esc(CANAIS_CURTO[e.canal] || e.canal)} · ${esc(e.contato)}</span><span>🕘 ${esc(e.data)} ${esc(e.hora)}</span><span>${situacaoSelo(e.situacao)}</span><span class="pv-nada">Registro fictício · nada foi enviado</span></div>
      ${eventosHTML(e)}${dados.anexo?.editado ? cvPdfQuadro(cvPdfTela(dados)) : previaContrato(dados, e.cod)}
      ${prox ? `<div class="sim-box"><b>SIMULAÇÃO · só nesta prévia</b><span>Evento que o aplicativo gravaria (tabela só de inclusão: nada é editado nem apagado).</span><div class="sim-bts"><button class="btn-sim2" data-act="env-evento" data-id="${esc(e.id)}">▶ Simular: ${esc(prox)}${prox === 'ASSINADO' ? ' no D4Sign' : ''}</button></div></div>` : ''}</div>
    <div class="pop-pe"><button class="btn contorno" data-act="env-comp" data-id="${esc(e.id)}">📄 Comprovante</button><button class="btn contorno" data-act="pop-fechar">Fechar</button></div></div>`);
  if (dados.anexo?.editado) {
    const v = ctrPorCod(e.cod).versoes.find(x => x.versao === Number(e.versao));
    cvMostrarPdf(cvPdfDados(dados, e.valores || cvValoresDaVersao(e.cod, v)));
  }
}
async function codigoConferencia(e) {
  const txt = JSON.stringify([e.id, e.cod, e.versao, e.nome, e.canal, e.data, e.hora, e.eventos]);
  try { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase().match(/.{4}/g).join('-'); }
  catch (x) { let h = 0; for (const ch of txt) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(16).toUpperCase(); }
}
async function abrirComprovante(id) {
  const e = envPorId(id); if (!e) return; S.pop = { t: 'comprovante', id }; const cod = await codigoConferencia(e);
  popup(`<div class="pop-caixa" role="dialog" aria-modal="true" aria-label="Comprovante demonstrativo">
    <div class="pop-top"><div><small>BOTÃO 2 · COMPROVANTE</small><b>Comprovante do envio ${esc(e.id)}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo"><div class="ct-demo-selo">DEMONSTRATIVO · SEM VALOR JURÍDICO · DADOS FICTÍCIOS</div>
      <div class="ficha ct-comp">
        <div><small>Contrato</small><b>${esc(e.cod)} · ${esc(e.titulo)}</b><i>versão v${esc(e.versao)} · ${esc(e.modulo)}</i></div>
        <div><small>Destinatário</small><b>${esc(e.nome)}</b><i>${esc(e.tipo)} · ${esc(e.cod_usuario)} · ${esc(e.contato)}</i></div>
        <div><small>Canal</small><b>${esc(CANAIS_CURTO[e.canal] || e.canal)}</b></div>
        <div><small>Data e hora do envio</small><b>${esc(e.data)} ${esc(e.hora)}</b><i>situação atual: ${esc(e.situacao)}</i></div>
        <div class="larga"><small>Eventos (data, hora, IP e aparelho)</small>${eventosHTML(e)}</div>
        <div class="larga"><small>Código de conferência (demonstrativo)</small><b class="ct-hash">${esc(cod)}</b><i>No sistema real: hash do registro lacrado, conferido na tela de validação da rede; PDF gerado pelo servidor.</i></div>
      </div></div>
    <div class="pop-pe"><button class="btn contorno" data-act="env-pdf">📄 Gerar PDF (simulado)</button><button class="btn contorno" data-act="pop-fechar">Fechar</button></div></div>`);
}
function abrirHistPessoa(id) {
  const e = envPorId(id); if (!e) return; S.pop = { t: 'envio-hist', id };
  const lista = DB.enviados.filter((x) => x.cod_usuario === e.cod_usuario).slice().reverse();
  popup(`<div class="pop-caixa" role="dialog" aria-modal="true" aria-label="Histórico de ${esc(e.nome)}">
    <div class="pop-top"><div><small>BOTÃO 2 · HISTÓRICO · TODOS OS CONTRATOS DA MESMA PESSOA</small><b>${esc(e.nome)} · ${esc(e.cod_usuario)}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo"><ul class="h-ev">${lista.map((x) => `<li><b>${esc(x.data)} ${esc(x.hora)}</b> · ${esc(x.cod)} · ${esc(x.titulo)} · v${esc(x.versao)} · ${esc(CANAIS_CURTO[x.canal] || x.canal)} · ${situacaoSelo(x.situacao)} <button class="lp-link" data-act="env-ver" data-id="${esc(x.id)}">ver</button></li>`).join('')}</ul></div>
    <div class="pop-pe"><button class="btn contorno" data-act="pop-fechar">Fechar</button></div></div>`);
}
function baixarCSV() {
  const lin = [['Envio', 'Contrato', 'Título', 'Versão', 'Módulo', 'Canal', 'Enviada para', 'Tipo', 'Código do usuário', 'Contato (parcial)', 'Data', 'Hora', 'Situação'],
    ...filtrarEnviados().map((e) => [e.id, e.cod, e.titulo, 'v' + e.versao, e.modulo, CANAIS_CURTO[e.canal] || e.canal, e.nome, e.tipo, e.cod_usuario, e.contato, e.data, e.hora, e.situacao])];
  const csv = '﻿' + lin.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'contratos-enviados-ficticios.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  toast('Planilha baixada (CSV) com os registros fictícios da consulta.');
}
// envio simulado a partir de Abrir (contrato ATIVO): cria uma linha nova no Botão 2
function simularEnvio(cod) {
  const c = ctrPorCod(cod); const d = dadosAtuais(c);
  const p = PESSOAS_FICTICIAS[DB.enviados.filter((e) => e.simulado).length % PESSOAS_FICTICIAS.length];
  const n = DB.enviados.length + 1; const agoraD = new Date(); const hora = agoraD.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const canal = d.canais.includes('whatsapp') ? 'whatsapp' : d.canais[0] || 'app';
  const e = { id: 'E-' + String(n).padStart(4, '0'), cod, titulo: d.titulo, versao: versaoAtual(c).versao, modulo: d.modulo, canal, ...p, data: hojeTxt(), hora, situacao: 'ENVIADA', simulado: true, valores: copia(cvValoresAtuais(cod)),
    eventos: [{ s: 'ENVIADA', em: hojeTxt() + ' ' + hora, ip: 'servidor', aparelho: 'servidor Love Sale' }] };
  DB.enviados.push(e); c.eventos.push({ em: agoraTxt(), por: 'aplicativo (simulação)', txt: `Envio simulado ${e.id} para ${p.nome} por ${CANAIS_CURTO[canal]}.` }); gravarDB();
  modal('Envio simulado', `<p class="mp">O contrato <b>${esc(cod)}</b> foi “enviado” para <b>${esc(p.nome)}</b> (${esc(p.tipo)}, fictício) por ${esc(CANAIS_CURTO[canal])}. Nada foi disparado. A linha <b>${esc(e.id)}</b> entrou no Botão 2 · Contratos enviados.</p>`,
    [{ n: 'Ver no Botão 2', cls: 'azul', fn: () => { S.destaque = e.id; S.view = { t: 'enviados' }; salvarTela(); } }], 'Continuar aqui');
  render();
}
document.addEventListener('input', (ev) => { const k = ev.target.dataset && ev.target.dataset.fx; if (!k || ev.target.tagName === 'SELECT') return; S.filtro[k] = ev.target.value; envAtualizar(); });
document.addEventListener('change', (ev) => { const k = ev.target.dataset && ev.target.dataset.fx; if (!k) return; S.filtro[k] = ev.target.value; envAtualizar(); });
// troca só as linhas e o resumo (o foco e o teclado do celular continuam no campo)
function envAtualizar() {
  const lista = filtrarEnviados(); const tb = document.querySelector('.ct-tab2 tbody'); if (tb) tb.innerHTML = enviadosLinhas(lista);
  const r = document.getElementById('env-res'); if (r) r.innerHTML = filtroAtivo() ? `Mostrando <b>${lista.length}</b> de ${DB.enviados.length}` : `${DB.enviados.length} envio(s)`;
  const l = document.querySelector('[data-act="env-limpar"]'); if (l) l.disabled = !filtroAtivo();
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return; const id = el.dataset.id;
  switch (el.dataset.act) {
    case 'env-consultas': S.filtro.aberto = !S.filtro.aberto; render(); if (S.filtro.aberto) { const i = document.querySelector('[data-fx]'); if (i) i.focus(); } break;
    case 'env-limpar': S.filtro = { ...filtroVazio(), aberto: S.filtro.aberto }; render(); break;
    case 'env-ver': abrirEnvio(id); break;
    case 'env-comp': abrirComprovante(id); break;
    case 'env-hist': abrirHistPessoa(id); break;
    case 'env-pdf': toast('PDF simulado: nesta prévia nada é exportado em PDF. No sistema real, o servidor gera o PDF.'); break;
    case 'env-csv': baixarCSV(); break;
    case 'env-evento': { const e = envPorId(id); const prox = SITUACOES[SITUACOES.indexOf(e.situacao) + 1]; if (!prox) break; const agoraD = new Date();
      e.eventos.push({ s: prox, em: hojeTxt() + ' ' + agoraD.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), ip: '189.40.xx.' + (20 + e.eventos.length), aparelho: prox === 'ASSINADO' ? 'D4Sign (simulação)' : 'Android · app Love Sale' });
      e.situacao = prox; gravarDB(); render(); abrirEnvio(id); toast(`Situação: ${prox} (simulação).`); break; }
  }
});
