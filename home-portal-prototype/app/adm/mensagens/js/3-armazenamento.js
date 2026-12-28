// ===== ARMAZENAMENTO DA PRÉVIA: só no navegador (localStorage) =====
// No sistema real: tabelas de mensagens, versões e variáveis no banco, com validação no back-end (RM-07, RM-12).
const CHAVE_DB = 'lovesale_previa_msgadm_dados_v1';
let DB = carregarDB();
function carregarDB() {
  try { const d = JSON.parse(localStorage.getItem(CHAVE_DB)); if (d && d.msgs) { MensagensCodigos.arrumar(d); return juntarExemplos(d); } } catch (e) {}
  return { msgs: seedMensagens(), varsNovas: {} };
}
// As mensagens do portal se cadastram sozinhas aqui (LS.mensagensPadrao, lib/kit/ls-base.js), até com este módulo nunca aberto: nesse caso, os exemplos entram agora.
function juntarExemplos(d) { if (d.semExemplos) { d.msgs = { ...seedMensagens(), ...d.msgs }; delete d.semExemplos; } return d; }
function gravarDB() { try { localStorage.setItem(CHAVE_DB, JSON.stringify(DB)); if (typeof compartilharMudancas === 'function') compartilharMudancas(); return true; } catch (e) { toast('Não foi possível gravar neste navegador (armazenamento cheio ou bloqueado).'); return false; } }
function restaurarDemonstracao() {
  try { localStorage.removeItem(CHAVE_DB); localStorage.removeItem(CHAVE_TELA); localStorage.removeItem(CHAVE_SENHA); } catch (e) {}
  RETRATO = null; localStorage.removeItem(SINC.CHAVE_SINCRONIA); // o que já vale para todos volta da API, sem ser trocado pelos exemplos
  DB = carregarDB(); S.view = { t: 'grid' }; S.rasc = null; S.destaque = ''; fecharModal(); gravarDB(); salvarTela(); render(); window.scrollTo(0, 0);
  atualizarDaApi();
  toast('Dados de exemplo restaurados. Os testes do Armando não foram apagados.');
}

const msgPorCod = (cod) => DB.msgs[cod] || null;
const versaoAtual = (m) => m.versoes[m.versoes.length - 1];
const dadosAtuais = (m) => versaoAtual(m).dados;
const codigos = () => Object.keys(DB.msgs).sort((a, b) => b.localeCompare(a));
// RM-07: código sequencial, nunca reaproveitado. As criadas pela ADM começam em 5000; as do portal têm número fixo (lib/mensagens-codigos.js).
const proximoCodigo = () => MensagensCodigos.proximoDaAdm(DB.msgs);

// lista de variáveis conhecidas = sistema + novas cadastradas pela ADM (vão para o Cadastro das variáveis)
function varConhecida(n) { return !!(VARIAVEIS_SISTEMA[n] || DB.varsNovas[n]); }
function varPadrao(n) {
  if (VARIAVEIS_SISTEMA[n]) { const v = VARIAVEIS_SISTEMA[n]; return { origem: v[0], exemplo: v[1], ligacao: v[2] }; }
  if (DB.varsNovas[n]) return { origem: DB.varsNovas[n].origem || 'Outro', exemplo: DB.varsNovas[n].exemplo || '', ligacao: 'A LIGAR' };
  return { origem: 'Outro', exemplo: '', ligacao: 'A LIGAR' };
}
const todasVariaveis = () => [...Object.keys(VARIAVEIS_SISTEMA), ...Object.keys(DB.varsNovas)];
function cadastrarVarNova(n, por) { if (!varConhecida(n)) { DB.varsNovas[n] = { origem: 'Outro', exemplo: '', criada_por: por, criada_em: agoraTxt() }; gravarDB(); } }

// Rodada atual (feedback do Armando): variáveis retiradas por enquanto. Sem o seletor e sem a etapa "Variáveis";
// texto entre colchetes é texto comum. Mensagens antigas guardam as variáveis e a prévia continua usando os exemplos.
// true = volta o fluxo com variáveis travadas (seletor, etapa Variáveis, conferência na importação).
const VARIAVEIS_ATIVAS = false;

// variáveis que aparecem no texto, na ordem, sem repetir
const RX_VAR = /\[([^\[\]\n]{1,40})\]/g;
const varsDoTexto = (t) => [...new Set([...String(t || '').matchAll(RX_VAR)].map((x) => x[1]))];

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
const ROTULOS = { modulo: 'Módulo', nome: 'Título da mensagem', feito_por: 'Feito por', destinatarios: 'Quem recebe', conteudo: 'Conteúdo', canais: 'Enviar por', termo: 'Termo de aceitação', contrato: 'Contrato', grupos: 'Grupos do envio em massa', vars: 'Variáveis', obs: 'Observação ao programador' };
function oQueMudou(a, b) {
  if (!a) return ['Cadastro inicial'];
  return Object.keys(ROTULOS).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ROTULOS[k]);
}

// status depois de salvar (RM-10, RM-14, RM-15)
function statusDepois(m, dados, origem) {
  const falta = Object.values(dados.vars).some((v) => v.ligacao !== 'LIGADA');
  if (!m) return origem === 'IMPORTADA' ? 'RASCUNHO' : falta ? 'AGUARDANDO LIGAÇÃO' : 'RASCUNHO';
  if (m.status === 'PAUSADA') return 'PAUSADA';
  if (falta) return 'AGUARDANDO LIGAÇÃO';
  const antes = dadosAtuais(m);
  if ((m.status === 'ATIVA' || m.status === 'EM APROVAÇÃO') && dados.canais.includes('whatsapp') && antes.conteudo !== dados.conteudo) return 'EM APROVAÇÃO';
  return m.status === 'AGUARDANDO LIGAÇÃO' ? 'RASCUNHO' : m.status;
}

// grava a mensagem nova ou a nova versão (RM-12: cada edição gera versão; código e data de cadastro nunca mudam)
function gravarMensagem({ cod, dados, motivo, origem }) {
  const em = agoraTxt();
  const m = cod && DB.msgs[cod];
  if (!m) {
    const c = proximoCodigo();
    DB.msgs[c] = { cod: c, data_cadastro: hojeTxt(), status: statusDepois(null, dados, origem), origem: origem || 'CADASTRADA', versoes: [{ versao: 1, em, por: ADM_NOME, motivo: origem === 'IMPORTADA' ? 'Importada (texto feito fora do sistema)' : 'Criação', dados }], eventos: [] };
    gravarDB(); return DB.msgs[c];
  }
  const st = statusDepois(m, dados, m.origem);
  if (st === 'EM APROVAÇÃO' && m.status === 'ATIVA') m.eventos.push({ em, por: 'sistema', txt: `Texto de WhatsApp mudou: voltou para aprovação da Meta. Enquanto isso segue a versão aprovada v${versaoAtual(m).versao} (RM-15).` });
  m.versoes.push({ versao: versaoAtual(m).versao + 1, em, por: ADM_NOME, motivo, dados });
  if (st !== m.status) m.eventos.push({ em, por: 'sistema', txt: `Status: ${m.status} → ${st}.` });
  m.status = st;
  gravarDB(); return m;
}
function mudarStatus(cod, st, txt) { const m = msgPorCod(cod); if (!m) return; const em = agoraTxt(); m.eventos.push({ em, por: ADM_NOME + ' (simulação)', txt: txt || `Status: ${m.status} → ${st}.` }); m.status = st; gravarDB(); }
