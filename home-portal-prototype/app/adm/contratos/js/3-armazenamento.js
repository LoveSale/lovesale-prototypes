// ===== ARMAZENAMENTO DA PRÉVIA · CONTRATOS: só neste navegador (localStorage) =====
// No sistema real: tabelas contratos_modelo, contratos_versoes, contratos_destinatarios, contratos_variaveis e
// contratos_enviados (só inclusão), com validação no back-end. Chave própria: não mistura com Mensagens e Termos.
const CHAVE_DB = 'lovesale_previa_contratos_dados_v2'; // desde 26/12/2026, com os números trocados (js/11 · cvNumerar)
// chave de antes da troca: só leitura. Uma aba aberta antes da troca continua nela e não grava em contrato com outro número
const CHAVE_DB_ANTES = 'lovesale_previa_contratos_dados_v1';
const CHAVE_ENVIOS = 'lovesale_previa_contratos_envios_v1'; // cópia dos registros de envio para assinatura
const CHAVE_ENVIOS_N = 'lovesale_previa_contratos_envios_v2'; // a mesma cópia, depois da troca de números (js/11 · cvNumerar)
const chaveEnvios = () => (DB.cv.numeros ? CHAVE_ENVIOS_N : CHAVE_ENVIOS);
let DB = carregarDB();
function carregarDB() {
  for (const k of [CHAVE_DB, CHAVE_DB_ANTES]) try { const d = JSON.parse(localStorage.getItem(k)); if (d && d.ctrs && d.enviados) return d; } catch (e) {}
  return { ctrs: seedContratos(), enviados: seedEnviados(), varsNovas: {} };
}
let DB_GRAVOU = true; // a última gravação deu certo: o que está no navegador é igual ou mais novo que a memória desta aba
// outra aba pode ter enviado o contrato ou criado uma versão: antes de gravar, esta aba pega o que está no navegador
function lerDeOutraAba() {
  if (!DB_GRAVOU) return;
  try { const d = JSON.parse(localStorage.getItem(CHAVE_DB)); if (d && d.ctrs && d.enviados && d.cv) { DB = d; juntarEnvios(); guardarEnvios(); } } catch (e) { /* segue com a memória desta aba */ }
}
// Registro enviado, assinado ou cancelado não some: se uma aba aberta antes desta proteção apagar o registro dos dados, ele volta da cópia.
// Só "Restaurar dados de exemplo" apaga os dois
const envioEncerrado = (r) => { const p = Object.values(r.partes); return !!r.cancelado || (p.length > 0 && p.every((x) => x.status === 'ASSINADO')); };
function juntarEnvios() {
  if (!DB.cv || !DB.cv.assin) return;
  let salvos = {}; try { salvos = JSON.parse(localStorage.getItem(chaveEnvios())) || {}; } catch (e) { return; }
  Object.keys(salvos).filter((cod) => DB.ctrs[cod]).forEach((cod) => {
    const regs = [DB.cv.assin[cod], ...((DB.cv.assinAnt || {})[cod] || [])].filter(Boolean);
    salvos[cod].filter((s) => s.versao <= versaoAtual(DB.ctrs[cod]).versao).forEach((s) => {
      const i = regs.findIndex((r) => r.versao === s.versao);
      if (i < 0) regs.push(s);
      else if (envioEncerrado(s)) regs[i] = s;
      else if (!regs[i].cancelado) Object.entries(s.partes).forEach(([k, p]) => { if (p.status === 'ASSINADO') regs[i].partes[k] = p; });
    });
    if (!regs.length) return;
    regs.sort((a, b) => b.versao - a.versao); DB.cv.assin[cod] = regs[0];
    if (regs.length > 1) DB.cv.assinAnt = { ...(DB.cv.assinAnt || {}), [cod]: regs.slice(1) };
  });
}
function guardarEnvios() {
  if (!DB.cv || !DB.cv.assin) return;
  const txt = JSON.stringify(Object.fromEntries(Object.keys(DB.cv.assin).map((cod) => [cod, [DB.cv.assin[cod], ...((DB.cv.assinAnt || {})[cod] || [])]])));
  try { if (localStorage.getItem(chaveEnvios()) !== txt) localStorage.setItem(chaveEnvios(), txt); } catch (e) { /* sem espaço: os dados principais já foram gravados */ }
}
function gravarDB() { try { juntarEnvios(); localStorage.setItem(CHAVE_DB, JSON.stringify(DB)); DB_GRAVOU = true; guardarEnvios(); return true; } catch (e) { DB_GRAVOU = false; toast('Não foi possível gravar neste navegador (armazenamento cheio ou bloqueado).'); return false; } }
function restaurarDemonstracao() {
  try { localStorage.removeItem(CHAVE_DB); localStorage.removeItem(CHAVE_DB_ANTES); localStorage.removeItem(CHAVE_ENVIOS); localStorage.removeItem(CHAVE_ENVIOS_N); localStorage.removeItem(CHAVE_TELA); localStorage.removeItem(CHAVE_SENHA); } catch (e) {}
  DB = carregarDB(); if (typeof cvMigrarTudo === 'function') cvMigrarTudo(DB); S.view = { t: 'inicio' }; S.rasc = null; S.destaque = ''; S.filtro = filtroVazio(); fecharModal(); gravarDB(); salvarTela(); render(); window.scrollTo(0, 0);
  toast('Dados de exemplo restaurados. Os testes do Armando não foram apagados.');
}

const ctrPorCod = (cod) => DB.ctrs[cod] || null;
const versaoAtual = (c) => c.versoes[c.versoes.length - 1];
const dadosAtuais = (c) => versaoAtual(c).dados;
const codigos = () => Object.keys(DB.ctrs).sort((a, b) => b.localeCompare(a));
// código próprio do módulo: 0001, 0002… sequencial, nunca reaproveitado nem alterado (campo 3)
const proximoCodigo = () => String(Math.max(0, ...Object.keys(DB.ctrs).map(Number)) + 1).padStart(4, '0');

// variáveis: conhecidas = do sistema + as cadastradas pela ADM nesta prévia
const RX_VAR = /\[([^\[\]\n]{1,40})\]/g;
// caixas de marcar ([ ], [X]) e e-mails fixos da Love Sale ([contato@example.invalid]) não são variáveis
const varsDoTexto = (t) => [...new Set([...String(t || '').matchAll(RX_VAR)].map((x) => x[1].trim())
  .filter((n) => n && !/^x$/i.test(n) && !/^[\w.+-]+@(?:lovesale\.com(?:\.br)?|example\.invalid)$/i.test(n)))];
const varConhecida = (n) => !!(VARIAVEIS_SISTEMA[n] || DB.varsNovas[n]);
function varPadrao(n) {
  const v = VARIAVEIS_SISTEMA[n]; if (v) return { origem: v[0], detalhe: v[1], exemplo: v[2], ligacao: v[3] };
  const nv = DB.varsNovas[n]; return { origem: (nv && nv.origem) || 'Outro', detalhe: '', exemplo: (nv && nv.exemplo) || '', ligacao: 'A LIGAR' };
}
const todasVariaveis = () => [...Object.keys(VARIAVEIS_SISTEMA), ...Object.keys(DB.varsNovas)];
// nome parecido (ex.: [nome corretor] → [nome_corretor]): sugestão da tarefa v3, cadastro 3
const normalizarVar = (x) => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
function varParecida(n) { const k = normalizarVar(n); if (VARIAVEIS_SISTEMA[k] && k !== n) return k; return todasVariaveis().find((x) => x !== n && (x.replace(/_/g, '') === k.replace(/_/g, ''))) || ''; }

// o que mudou entre duas versões (Histórico)
const ROTULOS = { modulo: 'Módulo', titulo: 'Título', feito_por: 'Feito por', destinatarios: 'Quem recebe', anexo: 'Contrato anexado', escolhidas: 'Variáveis escolhidas',
  fora: 'Variáveis fora do sistema', conteudo: 'Conteúdo', canais: 'Enviar por', link: 'Link de assinatura', vars: 'Variáveis (ligação)', obs: 'Observação ao programador',
  resumo: 'Resumo do assunto', varsExtras: 'Variáveis (botão VARIÁVEIS)' }; // os 2 últimos: tela do site v3
function oQueMudou(a, b) { if (!a) return ['Cadastro inicial']; return Object.keys(ROTULOS).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ROTULOS[k]); }
const faltaLigar = (d) => (d.escolhidas || []).some((n) => !d.vars[n] || d.vars[n].ligacao !== 'LIGADA');

// status depois de salvar (passo 7: só fica ATIVO com todas as variáveis LIGADAS; PAUSADO nunca apaga;
// texto de WhatsApp mudado num contrato ativo volta para EM APROVAÇÃO da Meta)
function statusDepois(c, dados) {
  if (!c) return 'RASCUNHO';
  if (c.status === 'PAUSADO') return 'PAUSADO';
  if (c.status === 'CADASTRADO') return 'CADASTRADO'; // 22/12/2026 · modelo salvo pela tela v3: editar não muda o status
  if (faltaLigar(dados)) return c.status === 'AGUARDANDO LIGAÇÃO' ? 'AGUARDANDO LIGAÇÃO' : 'RASCUNHO';
  const antes = dadosAtuais(c);
  if ((c.status === 'ATIVO' || c.status === 'EM APROVAÇÃO') && dados.canais.includes('whatsapp') && antes.conteudo !== dados.conteudo) return 'EM APROVAÇÃO';
  return c.status === 'AGUARDANDO LIGAÇÃO' ? 'RASCUNHO' : c.status;
}
// grava o contrato novo ou a versão nova (código e data de cadastro nunca mudam)
function gravarContrato({ cod, dados, motivo, origem, status }) {
  const em = agoraTxt(); const c = cod && DB.ctrs[cod];
  if (!c) {
    const n = proximoCodigo();
    DB.ctrs[n] = { cod: n, data_cadastro: hojeTxt(), status: status || 'RASCUNHO', origem: origem || 'CADASTRADO', versoes: [{ versao: 1, em, por: ADM_NOME, motivo: motivo || (origem === 'IMPORTADO' ? 'Importado (texto feito fora do sistema)' : 'Criação'), dados }], eventos: [] };
    gravarDB(); return DB.ctrs[n];
  }
  const st = statusDepois(c, dados);
  if (st === 'EM APROVAÇÃO' && c.status === 'ATIVO') c.eventos.push({ em, por: 'sistema', txt: `Texto de WhatsApp mudou: voltou para aprovação da Meta. Enquanto isso segue a versão aprovada v${versaoAtual(c).versao}.` });
  versaoAtual(c).valores = cvComExtenso(dadosAtuais(c).conteudo, DB.cv && DB.cv.valores && DB.cv.valores[cod]); versaoAtual(c).extenso = true; // a versão que sai guarda os valores que tinha
  c.versoes.push({ versao: versaoAtual(c).versao + 1, em, por: ADM_NOME, motivo, dados });
  if (st !== c.status) c.eventos.push({ em, por: 'sistema', txt: `Status: ${c.status} → ${st}.` });
  c.status = st; gravarDB(); return c;
}
function mudarStatus(cod, st, txt) { const c = ctrPorCod(cod); if (!c) return; c.eventos.push({ em: agoraTxt(), por: ADM_NOME + ' (simulação)', txt: txt || `Status: ${c.status} → ${st}.` }); c.status = st; gravarDB(); }
