// ===== PRÉVIA DO CONTRATO NO PADRÃO LOVE SALE (tarefa v3 · passo 7 e botão 6 VISUALIZAR CONTRATO) =====
// Logo à esquerda e o início do contrato na mesma linha, em destaque (ex.: Olá, Marcos Ribeiro!); faixa amarela;
// quadro inicial com as variáveis e seus exemplos; texto com as variáveis preenchidas; link de assinatura (campo 12);
// rodapé com o coração vermelho, "Enviado para:" em letra menor e o código sempre no final.
// Prévia com dados de exemplo: nada é enviado e nada é assinado.

// valor de cada variável na prévia: escolhida (campo 8) → exemplo; fora do sistema (campo 9: "[nome] = valor") → valor digitado
function valoresFora(fora) {
  const o = {}; String(fora || '').split('\n').forEach((l) => { const m = l.match(/^\s*\[?([^\[\]=]{1,40}?)\]?\s*=\s*(.+)$/); if (m) o[m[1].trim()] = m[2].trim(); }); return o;
}
function valorVar(n, d) {
  if ((d.escolhidas || []).includes(n)) { const v = (d.vars || {})[n] || varPadrao(n); return { t: v.exemplo || '[' + n + ']', cls: v.exemplo ? 'pv-var' : 'pv-var falta' }; }
  const f = valoresFora(d.fora)[n]; if (f) return { t: f, cls: 'pv-var digitada' };
  if (varConhecida(n)) return { t: '__________', cls: 'pv-var branco', title: 'Variável não escolhida no campo 8: fica em branco para preencher' };
  return { t: '[' + n + ']', cls: 'pv-var falta', title: 'Variável que não está no sistema: preencha no campo 9' };
}
function preencher(linha, d) {
  return esc(linha).replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => { const v = valorVar(n.trim(), d); return `<b class="${v.cls}"${v.title ? ` title="${esc(v.title)}"` : ''}>${esc(v.t)}</b>`; });
}
const enviadoPara = (dest) => (dest || []).join(' · ') || 'destinatários a definir';
function quadroInicial(d) {
  const noTexto = varsDoTexto(d.conteudo); const nomes = [...(d.escolhidas || []), ...Object.keys(valoresFora(d.fora)).filter((n) => noTexto.includes(n))];
  if (!nomes.length) return '';
  return `<div class="ct-quadro"><b>QUADRO INICIAL · DADOS DESTE CONTRATO</b><dl>${nomes.map((n) => `<div><dt>[${esc(n)}]</dt><dd>${esc(valorVar(n, d).t)}</dd></div>`).join('')}</dl></div>`;
}
function previaContrato(d, cod) {
  const linhas = String(d.conteudo || '').split('\n');
  while (linhas.length && !linhas[linhas.length - 1].trim()) linhas.pop();
  const i0 = linhas.findIndex((l) => l.trim());
  const ola = i0 >= 0 ? preencher(linhas[i0], d) : '<span class="pv-var falta">Escreva o conteúdo do contrato</span>';
  const corpo = linhas.slice(i0 + 1).map((l) => (l.trim() ? `<p>${preencher(l, d)}</p>` : '<p class="ct-vazio" aria-hidden="true"></p>')).join('');
  const link = d.link && d.link.sim ? `<div class="pv-extra"><span>✍️ Contrato para assinatura: <b>${esc(CONTRATOS_VINCULO[d.link.id] || 'contrato não escolhido')}</b></span><button type="button" class="pv-contrato" data-act="pv-assinar">🖋 ABRIR CONTRATO DE ASSINATURA DIGITAL</button></div>` : '';
  return `<article class="pv-card ct-card" aria-label="Contrato no padrão visual Love Sale">
    <div class="pv-topo"><img src="${LOGO_H}" alt="Love Sale"><div class="pv-ola">${ola}</div></div>
    <div class="pv-corpo">${quadroInicial(d)}${corpo}</div>${link}
    <div class="pv-pe"><span class="pv-cor">${CORACAO_SVG}</span><span class="pv-para"><b>Enviado para:</b> ${esc(enviadoPara(d.destinatarios))}</span><span class="pv-cod">cód. ${esc(cod || '····')}</span></div>
  </article>`;
}
function previaInfo(d) {
  const canais = (d.canais || []).map((c) => CANAIS[c] || c).join(' + ') || 'nenhum canal';
  return `<div class="pv-info"><span>📤 Enviar por: <b>${esc(canais)}</b></span><span>📎 ${esc(d.anexo ? d.anexo.nome : 'sem anexo')}</span><span class="pv-nada">Prévia com dados de exemplo · nada é enviado nem assinado</span></div>`;
}
const LEGENDA_PREVIA = '<p class="ct-mini">Azul = exemplo da variável escolhida · verde = valor digitado no campo 9 · ____ = variável não escolhida (fica em branco) · vermelho = variável que não está no sistema.</p>';
// pop-up PRÉVIA do grid / do Histórico
function abrirPreviaPop(cod, versao) {
  const c = ctrPorCod(cod); if (!c) return;
  const v = versao ? c.versoes.find((x) => String(x.versao) === String(versao)) : versaoAtual(c); if (!v) return;
  S.pop = { t: 'previa', cod, versao: versao || '' };
  popup(`<div class="pop-caixa larga" role="dialog" aria-modal="true" aria-label="Prévia do contrato ${esc(cod)}">
    <div class="pop-top"><div><small>PRÉVIA · CONTRATO NO PADRÃO VISUAL LOVE SALE</small><b>${esc(cod)} · ${esc(v.dados.titulo || 'sem título')}${versao ? ' · versão ' + esc(v.versao) : ''}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo">${previaInfo(v.dados)}${previaContrato(v.dados, cod)}${LEGENDA_PREVIA}</div>
    <div class="pop-pe"><button class="btn contorno" data-act="pop-fechar">Fechar</button></div></div>`);
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.dataset.act === 'pv-assinar') toast('Prévia: nenhum contrato é aberto nem assinado. No sistema real, abre o contrato escolhido para assinatura no D4Sign.');
});
