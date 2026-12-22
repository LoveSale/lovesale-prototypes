// ===== ARMAZENAMENTO DA PRÉVIA DE TERMOS: só no navegador (localStorage), com chaves próprias de Termos =====
// No sistema real: tabelas de termos e de versões no banco, com validação no back-end.
const CHAVE_DB = 'lovesale_previa_termos_dados_v1';
const CHAVE_MENSAGENS_ADM = 'lovesale_previa_msgadm_dados_v1';
const CHAVE_FILA_CADASTROS = 'lovesale_termos_entrada_v1';
let DB = carregarDB();
function carregarDB() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(CHAVE_DB)); } catch (e) {}
  if (!(d && d.termos)) d = { termos: seedTermos() };
  // O catálogo-base vem antes da fila: códigos e textos oficiais não mudam conforme a ordem de abertura das telas.
  d = garantirTermosBase(d);
  return juntarTermosDosCadastros(d);
}
function normalizarTermo(valor) {
  return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
function assinaturaTermo(titulo, destinatarios) {
  const destinos = (Array.isArray(destinatarios) ? destinatarios : []).map(normalizarTermo).filter(Boolean).sort().join('|');
  return normalizarTermo(titulo) + '::' + destinos;
}
function termoEquivalenteSemOrigem(termo, item) {
  const dados = termo?.versoes?.[termo.versoes.length - 1]?.dados || {};
  const atual = assinaturaTermo(dados.titulo, dados.destinatarios);
  const alvo = assinaturaTermo(item.titulo, item.destinatarios);
  if (atual === alvo) return true;
  // Aceita também o título sem o prefixo do módulo (ex.: "Política de Privacidade (LGPD)" + Advogado).
  const curto = assinaturaTermo(String(item.titulo || '').split(' · ').pop(), item.destinatarios);
  return curto !== alvo && atual === curto;
}
// Código fixo (Roberto, 22/12/2026): o termo que entrou sozinho com um número qualquer passa para o código oficial do catálogo-base.
// Texto, versões e histórico continuam iguais. Termo criado à mão nunca muda de código: se ele ocupa o número, o outro fica como está.
function acertarCodigosOficiais(d, base) {
  const oficiais = new Map(base.filter((x) => x && x.origem && /^\d{4}$/.test(x.codigo)).map((x) => [x.origem, x]));
  const fora = Object.entries(d.termos).filter(([cod, t]) => t && oficiais.has(t.origem) && oficiais.get(t.origem).codigo !== cod);
  let mudou = false;
  for (const t of Object.values(d.termos)) {
    // Compradores entrou na fila sem nome nem destinatário próprios.
    const o = t && oficiais.get(t.origem);
    const dados = t?.versoes?.length === 1 && t.versoes[0].dados;
    if (!o || !dados || !/^compradores · /.test(dados.titulo || '')) continue;
    Object.assign(dados, { titulo: o.titulo, destinatarios: o.destinatarios });
    mudou = true;
  }
  if (!fora.length) return mudou;
  const saem = new Set(fora.map(([cod]) => cod));
  const podem = fora.filter(([, t]) => { const c = oficiais.get(t.origem).codigo; return !d.termos[c] || saem.has(c); });
  // Quem não pode ir para o código oficial mantém o número atual; repete até ninguém disputar o mesmo número.
  let lista = podem;
  for (;;) {
    const livres = new Set(lista.map(([cod]) => cod));
    const ok = lista.filter(([, t]) => { const c = oficiais.get(t.origem).codigo; return !d.termos[c] || livres.has(c); });
    if (ok.length === lista.length) break;
    lista = ok;
  }
  if (!lista.length) return mudou;
  const troca = {};
  lista.forEach(([cod]) => { delete d.termos[cod]; });
  lista.forEach(([cod, t]) => { const c = oficiais.get(t.origem).codigo; troca[cod] = c; d.termos[c] = { ...t, cod: c, codigo_anterior: cod }; });
  // As mensagens da ADM que levam um desses termos continuam apontando para o mesmo termo.
  try {
    const m = JSON.parse(localStorage.getItem(CHAVE_MENSAGENS_ADM));
    for (const msg of Object.values(m?.msgs || {})) for (const v of msg.versoes || []) {
      const id = String(v.dados?.termo?.id || '').replace(/^TC-/, '');
      if (troca[id]) v.dados.termo.id = troca[id];
    }
    if (m) localStorage.setItem(CHAVE_MENSAGENS_ADM, JSON.stringify(m));
  } catch (e) { /* sem mensagens salvas neste navegador */ }
  return true;
}
// Catálogo-base dos cadastros (lib/termos-cadastros.js): garante todos os termos no Controle de Termos sem
// sobrescrever registros já existentes (o que já está cadastrado aqui é o texto oficial). Código em conflito é renumerado.
// Termo manual já salvo sem origem, com mesmo título e destinatário normalizados, é adotado pela origem oficial.
function garantirTermosBase(d) {
  const base = typeof termosCadastrosBase === 'function' ? termosCadastrosBase() : [];
  if (!Array.isArray(base) || !base.length) return d;
  const acertou = acertarCodigosOficiais(d, base);
  const origens = new Set(Object.values(d.termos).map((t) => t && t.origem).filter(Boolean));
  const codigos = new Set(Object.keys(d.termos));
  let maior = Math.max(0, ...Object.keys(d.termos).map(Number).filter((n) => Number.isFinite(n)));
  const em = agoraTxt();
  let mudou = acertou;
  const semOrigem = Object.values(d.termos).filter((t) => t && !t.origem);
  for (const item of base) {
    if (!item || !item.origem || origens.has(item.origem)) continue;
    const achou = semOrigem.findIndex((t) => termoEquivalenteSemOrigem(t, item));
    if (achou >= 0) {
      const existente = semOrigem.splice(achou, 1)[0];
      existente.origem = item.origem;
      origens.add(item.origem);
      mudou = true;
      continue;
    }
    let cod = String(item.codigo || '').trim();
    if (!/^\d+$/.test(cod)) cod = String(maior + 1).padStart(4, '0');
    cod = cod.padStart(4, '0');
    if (codigos.has(cod)) cod = String(maior + 1).padStart(4, '0');
    while (codigos.has(cod)) { maior += 1; cod = String(maior + 1).padStart(4, '0'); }
    const dados = { modulo: item.modulo || 'Cadastros', titulo: item.titulo, feito_por: item.feito_por || 'Equipe Love Sale',
      destinatarios: Array.isArray(item.destinatarios) ? item.destinatarios : [], conteudo: item.conteudo || '' };
    if (item.protocolo) dados.protocolo = item.protocolo;
    d.termos[cod] = { cod, data_cadastro: item.data_cadastro || hojeTxt(), origem: item.origem,
      versoes: [{ versao: 1, em, por: 'Cadastros (catalogado)', motivo: 'Catalogado do cadastro de pessoas', dados }], eventos: [] };
    origens.add(item.origem);
    codigos.add(cod);
    maior = Math.max(maior, Number(cod) || 0);
    mudou = true;
  }
  // Contrato de Fotógrafos: registros automáticos antigos (texto estático com "Não informado") recebem o modelo
  // parametrizado com marcadores [fotografo_*], para o VER TERMO e o aceite usarem os dados do cadastro.
  const baseContrato = base.find((x) => x && x.origem === 'cadastro:fotografos:contrato');
  if (baseContrato && /\[fotografo_nome\]/.test(String(baseContrato.conteudo || ''))) {
    for (const termo of Object.values(d.termos)) {
      if (!termo || termo.origem !== 'cadastro:fotografos:contrato') continue;
      const versoes = Array.isArray(termo.versoes) ? termo.versoes : [];
      const ultima = versoes[versoes.length - 1];
      if (!ultima?.dados) continue;
      const automatico = versoes.every((v) => /cadastrado|catalogado|equipe love sale/i.test(String(v?.por || '')));
      if (automatico && !/\[fotografo_nome\]/.test(String(ultima.dados.conteudo || ''))) {
        ultima.dados = { ...ultima.dados, conteudo: baseContrato.conteudo };
        mudou = true;
      }
    }
  }
  if (mudou) { try { localStorage.setItem(CHAVE_DB, JSON.stringify(d)); } catch (e) {} }
  return d;
}
// Termos dos cadastros de pessoas (16/12/2026): cada cadastro manda os seus termos pela fila CHAVE_FILA_CADASTROS
// (lib/kit/ls-cadastro.js, LS.termos). Cada termo novo vira um registro daqui, com código próprio e versão 1,
// editável como os demais. "origem" liga o registro ao termo do cadastro e nunca se repete.
function juntarTermosDosCadastros(d) {
  let fila = [];
  try { fila = JSON.parse(localStorage.getItem(CHAVE_FILA_CADASTROS)) || []; } catch (e) {}
  if (!Array.isArray(fila)) return d;
  const ja = new Set(Object.values(d.termos).map((t) => t && t.origem).filter(Boolean));
  const novos = fila.filter((t) => t && t.origem && t.titulo && !ja.has(t.origem));
  if (!novos.length) return d;
  const em = agoraTxt();
  novos.forEach((t) => {
    const cod = String(Math.max(0, ...Object.keys(d.termos).map(Number)) + 1).padStart(4, '0');
    const dados = { modulo: t.modulo || 'Cadastros', titulo: String(t.titulo).slice(0, 120), feito_por: t.feito_por || 'Equipe Love Sale',
      destinatarios: Array.isArray(t.destinatarios) ? t.destinatarios : [], conteudo: String(t.conteudo || t.titulo).slice(0, 20000) };
    d.termos[cod] = { cod, data_cadastro: hojeTxt(), origem: t.origem, versoes: [{ versao: 1, em, por: 'Cadastros (catalogado)', motivo: 'Catalogado do cadastro de pessoas', dados }], eventos: [] };
  });
  try { localStorage.setItem(CHAVE_DB, JSON.stringify(d)); } catch (e) {}
  return d;
}
function gravarDB() { try { localStorage.setItem(CHAVE_DB, JSON.stringify(DB)); return true; } catch (e) { toast('Não foi possível gravar neste navegador (armazenamento cheio ou bloqueado).'); return false; } }
function restaurarDemonstracao() {
  try { localStorage.removeItem(CHAVE_DB); localStorage.removeItem(CHAVE_TELA); localStorage.removeItem(CHAVE_SENHA); } catch (e) {}
  DB = carregarDB(); S.view = { t: 'grid' }; S.rasc = null; S.destaque = ''; fecharModal(); gravarDB(); salvarTela(); render(); window.scrollTo(0, 0);
  toast('Termos de exemplo restaurados. Os testes do Armando não foram apagados.');
}

const termoPorCod = (cod) => DB.termos[cod] || null;
const versaoAtual = (m) => m.versoes[m.versoes.length - 1];
const dadosAtuais = (m) => versaoAtual(m).dados;
const codigos = () => Object.keys(DB.termos).sort((a, b) => b.localeCompare(a));
// código sequencial próprio de Termos: 0001, 0002... gerado ao salvar, nunca reaproveitado nem alterado
const proximoCodigo = () => String(Math.max(0, ...Object.keys(DB.termos).map(Number).filter(Number.isFinite)) + 1).padStart(4, '0');
// 21/12/2026 · numeração única do Controle de Termos: antes de gerar o código de um termo novo, junta o que outra aba ou o
// atalho Criar termo (Mensagens) já gravou neste navegador. Assim o código sai na hora de salvar e nunca se repete.
function juntarTermosGravados() {
  let d = null; try { d = JSON.parse(localStorage.getItem(CHAVE_DB)); } catch (e) { d = null; }
  if (d && d.termos) Object.keys(d.termos).forEach((k) => { if (!DB.termos[k]) DB.termos[k] = d.termos[k]; });
}

// ---------- negrito no conteúdo ----------
// O conteúdo continua sendo texto simples, linha a linha. Um trecho em negrito fica entre ** e **
// (nunca atravessa uma quebra de linha). Mensagens e versões antigas, sem **, abrem como sempre.
// Única formatação aceita: negrito. Todo texto é escapado antes de ir para a tela.
function pedacosNegrito(linha) {
  const partes = String(linha).split('**');
  if (partes.length % 2 === 0) { const ult = partes.pop(); partes[partes.length - 1] += '**' + ult; } // ** sem par fica como texto
  return partes.map((t, i) => ({ t, b: i % 2 === 1 })).filter((p) => p.t);
}
// monta o HTML linha a linha: fn(trecho) devolve o trecho já escapado; o negrito vira <b>
const linhasHTML = (t, fn, tag = 'b') => String(t || '').split('\n').map((l) => pedacosNegrito(l).map((p) => (p.b ? `<${tag}>${fn(p.t)}</${tag}>` : fn(p.t))).join(''));
const semNegrito = (t) => String(t || '').split('\n').map((l) => pedacosNegrito(l).map((p) => p.t).join('')).join('\n');
// sequência de pedaços {c: caractere} / {v: variável} / {n: quebra}, cada um com b = negrito -> texto com ** **
function tokensParaConteudo(tk) {
  const linhas = [[]]; tk.forEach((x) => { if (x.n) linhas.push([]); else linhas[linhas.length - 1].push(x); });
  return linhas.map((l) => {
    const segs = []; l.forEach((x) => { const s = x.v ? '[' + x.v + ']' : x.c.replace(/\*/g, '\u0001'); const u = segs[segs.length - 1]; if (u && u.b === x.b) u.t += s; else segs.push({ b: x.b, t: s }); });
    return segs.map((g) => {
      const t = g.t.replace(/\u0001{2,}/g, '\u0001').replace(/\u0001/g, '*'); // "**" digitado vira "*": ** é reservado para o negrito
      if (!g.b || !t.trim()) return t;
      const m = t.match(/^(\s*)([\s\S]*?)(\s*)$/); return m[1] + '**' + m[2] + '**' + m[3];
    }).join('').replace(/[ \t]+$/, '');
  }).join('\n').replace(/\s+$/, '').replace(/^\n+/, '');
}
// percorre um nó (editor ou HTML colado) e devolve os pedaços. Negrito: <b>, <strong>, títulos ou font-weight >= 600;
// font-weight normal desliga (o Google Docs embrulha tudo num <b style="font-weight:normal">).
const BLOCOS = /^(P|DIV|LI|H[1-6]|TR|BLOCKQUOTE|PRE|UL|OL|TABLE|SECTION|ARTICLE|HEADER|FOOTER)$/;
const PARAGRAFOS = /^(P|H[1-6]|BLOCKQUOTE|UL|OL|TABLE|PRE)$/;
const IGNORAR = /^(SCRIPT|STYLE|HEAD|META|TITLE|LINK|IMG|SVG|VIDEO|AUDIO|IFRAME|OBJECT|EMBED|TEMPLATE|NOSCRIPT|BUTTON|INPUT|SELECT|TEXTAREA)$/;
function negritoDe(el, herdado) {
  const fw = (el.style && el.style.fontWeight) || '';
  if (fw) return fw === 'bold' || fw === 'bolder' || parseInt(fw, 10) >= 600;
  return herdado || /^(B|STRONG|H[1-6]|TH)$/.test(el.tagName);
}
function lerPedacos(raiz, colado) {
  const tk = [];
  const ultimo = () => tk[tk.length - 1];
  const quebra = (n) => { // garante n quebras seguidas no fim (n = 1 linha nova, 2 = parágrafo)
    if (!tk.length) return; let k = 0; for (let i = tk.length - 1; i >= 0 && tk[i].n; i--) k++;
    for (; k < n; k++) tk.push({ n: true });
  };
  const walk = (no, b, pre) => { for (const c of no.childNodes) {
    if (c.nodeType === 3) {
      let t = c.data.replace(/\u200b/g, '').replace(/\u00a0/g, ' ');
      if (colado && !pre) { t = t.replace(/[\s\r\n]+/g, ' '); const u = ultimo(); if (!u || u.n || (u.c === ' ')) t = t.replace(/^ /, ''); }
      else t = t.replace(/\r\n?/g, '\n');
      for (const ch of t) tk.push(ch === '\n' ? { n: true } : { c: ch, b });
    } else if (c.nodeType === 1) {
      if (c.dataset && c.dataset.var) { tk.push({ v: c.dataset.var, b }); continue; }
      if (c.tagName === 'BR') { while (ultimo() && ultimo().c === ' ') tk.pop(); tk.push({ n: true }); continue; }
      if (IGNORAR.test(c.tagName) || (c.style && c.style.display === 'none')) continue;
      const bloco = BLOCOS.test(c.tagName); const par = colado && PARAGRAFOS.test(c.tagName) && c.tagName !== 'UL' && c.tagName !== 'OL';
      if (bloco) quebra(par ? 2 : 1);
      if (colado && c.tagName === 'LI') tk.push({ c: '•', b: false }, { c: ' ', b: false });
      walk(c, negritoDe(c, b), pre || c.tagName === 'PRE');
      if (bloco) { while (ultimo() && ultimo().c === ' ') tk.pop(); quebra(par ? 2 : 1); }
    } } };
  walk(raiz, false, false);
  // no máximo uma linha em branco entre parágrafos
  return tk.filter((x, i) => !(x.n && tk[i - 1] && tk[i - 1].n && tk[i - 2] && tk[i - 2].n));
}

// o que mudou entre duas versões (para o Histórico)
const ROTULOS = { modulo: 'Módulo', titulo: 'Título', feito_por: 'Feito por quem', destinatarios: 'Quem recebe', conteudo: 'Conteúdo do termo', canais: 'Enviar por', finalidade: 'Finalidade / onde será usado' };
function oQueMudou(a, b) {
  if (!a) return ['Cadastro inicial'];
  // campo ausente (termo do formulário anterior) conta como vazio: '' e [] não aparecem como mudança
  const val = (o, k) => { const x = o[k]; return x === undefined || x === '' || (Array.isArray(x) && !x.length) ? '' : JSON.stringify(x); };
  return Object.keys(ROTULOS).filter((k) => val(a, k) !== val(b, k)).map((k) => ROTULOS[k]);
}

// grava o termo novo ou a nova versão: cada edição gera versão; código e data de cadastro nunca mudam
function gravarTermo({ cod, dados, motivo }) {
  const em = agoraTxt();
  const m = cod && DB.termos[cod];
  if (!m) {
    juntarTermosGravados(); const c = proximoCodigo();
    DB.termos[c] = { cod: c, data_cadastro: hojeTxt(), versoes: [{ versao: 1, em, por: ADM_NOME, motivo: 'Criação', dados }], eventos: [] };
    gravarDB(); return DB.termos[c];
  }
  m.versoes.push({ versao: versaoAtual(m).versao + 1, em, por: ADM_NOME, motivo, dados });
  gravarDB(); return m;
}
