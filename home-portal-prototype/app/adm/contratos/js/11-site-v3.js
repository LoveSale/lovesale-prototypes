// ===== CONTRATOS DIGITÁVEIS · TELA DO SITE (PDF v3, 14/12/2026) · 6 botões na lateral =====
// 1 Cadastrar contrato · 2 Todos os contratos · 3 Contratos por módulo · 4 Variáveis · 5 Assinatura digital · 6 Histórico de versões.
// Usa os mesmos contratos, versões e eventos já gravados (js/3-armazenamento.js): nada do que existia é apagado.
// PRÉVIA: o envio para o D4Sign é SIMULADO (nada é enviado nem assinado). As variáveis vêm de tabelas FICTÍCIAS
// no lugar do módulo de tabelas do Diego (js/1-dados.js · CV_TABELAS), até essa fonte estar disponível.
const CV_BOTOES = [
  ['s-cad', '➕', 'CADASTRAR CONTRATO', 'novo modelo'],
  ['s-todos', '📚', 'TODOS OS CONTRATOS', 'mais recentes primeiro'],
  ['s-mod', '🗂️', 'CONTRATOS POR MÓDULO', 'consulta por módulo'],
  ['s-vars', '🔤', 'VARIÁVEIS', 'variáveis de cada contrato'],
  ['s-ass', '✍️', 'ASSINATURA DIGITAL', 'envio pelo D4Sign'],
  ['s-ver', '🕓', 'HISTÓRICO DE VERSÕES', 'quem alterou e quando']
];
const CV_ALERTA_EMAIL = 'contrato não possui e-mail das partes. Não será possível o envio pelo e-mail ao cliente pelo D4Sign app.';
const CV_ALERTA_EDITAR = '<p><b>Atenção</b>, quando você editar o conteúdo, pode ser que necessite de alguma <b>variável não prevista no cadastro</b> onde será originado o contrato.</p><p>Nesse caso, o melhor será <b>excluir o contrato e salvar outro feito em IA externamente</b>.</p><p>Att., <b>Armando</b>.</p>';
const CV_ST = { 'SEM E-MAIL': 'cv-selo-falta', 'E-MAIL INVÁLIDO': 'cv-selo-falta', 'NÃO ENVIADO': 's-cinza', 'ENVIADO · AGUARDANDO': 's-amarelo', 'ASSINADO': 's-verde' };

// ----- migração: acrescenta o exemplo do PDF e o registro de assinaturas, sem mexer no que já existe -----
function cvMigrar(db) {
  if (!db || db.cv) return db;
  db.cv = { assin: {} };
  const tem = Object.values(db.ctrs).some((c) => c.versoes.some((v) => v.dados.modulo === 'Love Repasse de Imóveis'));
  if (!tem) { const n = String(Math.max(0, ...Object.keys(db.ctrs).map(Number)) + 1).padStart(4, '0'); db.ctrs[n] = cvSeedRepasse(n); }
  return db;
}
// ----- carga dos modelos reais da planilha do Armando (js/1b): uma vez por navegador, sem mexer no que já existe -----
// Cada modelo vira um contrato com número sequencial do sistema, status RASCUNHO e origem PLANILHA. O conteúdo é o texto
// do PDF com as variáveis renomeadas pelo contexto (js/12); o texto como veio do PDF fica em "original" (exceto quando o
// modelo tem "semOriginal": aí o original fica só no Drive, pelo link).
function cvDetectar(texto) {
  const r = cvDetectarVariaveis(texto); const detectadas = {};
  r.variaveis.forEach((v) => { detectadas[v.nome] = { originais: v.originais, vezes: v.vezes, conferir: v.conferir }; });
  return { conteudo: r.conteudo, detectadas, ignoradas: { caixas: r.caixas, emailsFixos: r.emailsFixos } };
}
// importação no Cadastrar contrato (21/12/2026): lacunas do Word viram variáveis (js/13) e os colchetes ganham nome pelo
// contexto com as regras de importação (js/12). A carga da planilha continua usando só cvDetectar (sem mudança).
function cvDetectarImportacao(texto) {
  // 23/12/2026 · valores já preenchidos no documento viram lacunas (js/13 · cvValoresDoc) e voltam como valor do campo
  const pre = cvValoresDoc(texto); const lac = cvLacunas(pre.texto);
  const r = cvDetectarVariaveis(lac.texto, { importacao: true });
  // 22/12/2026 · cada valor vai para o nome FINAL do seu trecho (o js/12 completa "CRECI" → "CRECI DO CORRETOR" pela parte do quadro):
  // o mesmo dado no quadro e na assinatura vira um campo só, e dois valores diferentes pedem confirmação
  const linC = r.conteudo.split('\n'); const nomeFinalDe = (i) => { const p = lac.posicoes && lac.posicoes[i]; const m = p && linC[p.l] && linC[p.l].match(/\[[^\[\]\n]{0,80}\]/g);
    return m && m[p.k] ? m[p.k].slice(1, -1) : lac.marcas[i]; };
  const doDoc = {}; if (lac.marcas.length === pre.slots.length) pre.slots.forEach((v, i) => { if (v !== null) { const n = nomeFinalDe(i); (doDoc[n] = doDoc[n] || []).push(v); } });
  const doWord = Object.fromEntries(lac.variaveis.map((v) => [v.nome, v])); let conteudo = r.conteudo; const detectadas = {};
  r.variaveis.forEach((v) => { const w = doWord[v.nome];
    detectadas[v.nome] = w ? { originais: w.originais, vezes: v.vezes, conferir: w.conferir || v.conferir || '', contexto: w.contexto || '', lacuna: true }
      : { originais: v.originais, vezes: v.vezes, conferir: v.conferir || '', contexto: v.contexto || '' }; });
  cvDecisoes(detectadas);
  // "[X (EXTENSO)]" logo depois de "R$ [X]" = valor em reais por extenso: vira "X POR EXTENSO" e é calculado (cvBaseCalculada)
  Object.keys(detectadas).forEach((n) => { const b = n.replace(/ \(EXTENSO\)$/, ''); if (b === n || !conteudo.includes('R$ [' + b + ']')) return;
    const novo = b + CV_SUF_EXTENSO; if (novo.length > 40 || detectadas[novo]) return;
    conteudo = conteudo.split('[' + n + ']').join('[' + novo + ']'); detectadas[novo] = detectadas[n]; delete detectadas[n]; });
  // valores: do documento (por nome, já com o rename do extenso) e os que o modelo traz no próprio marcador ([6], [cento e vinte])
  const valores = {}; const nomeFinal = (n) => detectadas[n] ? n : detectadas[n.replace(/ \(EXTENSO\)$/, '') + CV_SUF_EXTENSO] ? n.replace(/ \(EXTENSO\)$/, '') + CV_SUF_EXTENSO : n;
  Object.entries(doDoc).forEach(([n0, vs]) => { const n = nomeFinal(n0); const v = detectadas[n]; if (!v) return;
    const unicos = []; vs.forEach((x) => { const t = String(x).replace(/\s+/g, ' ').trim(); if (t && !unicos.some((u) => u.toLowerCase() === t.toLowerCase())) unicos.push(t); });
    v.doc = unicos; v.docVezes = vs.length;
    if (unicos.length > 1) { v.opcoes = unicos; v.conferir = 'O documento traz valores diferentes para este campo: escolha qual vale'; }
    else if (unicos.length) { valores[n] = unicos[0]; if (/^sem rótulo|^lacuna sem rótulo/.test(v.conferir || '')) v.conferir = ''; } });
  cvEmailsDoMarcador(detectadas, valores);
  conteudo = cvCamposEscritos(conteudo, detectadas, valores);
  Object.entries(detectadas).forEach(([n, v]) => { if (v.lacuna || valores[n] || v.opcoes || v.originais.length !== 1) return;
    const o = String(v.originais[0]).trim(); if (cvValorDoModelo(o)) { valores[n] = o; v.doc = [o]; v.doModelo = true; } });
  conteudo = cvDataSemRotulo(conteudo, detectadas, valores);
  return { conteudo, detectadas, valores, ignoradas: { caixas: r.caixas, emailsFixos: r.emailsFixos } };
}
// 21/12/2026 · data sem rótulo com o mesmo valor de uma única data nomeada do documento ("Data: 04/01/2027" no fim e
// "Data da assinatura: 04/01/2027" no quadro): é a mesma data; vira o campo nomeado e não pede confirmação.
// Sem valor, ou com valor igual a nenhuma/várias datas, continua em "Precisa de confirmação".
function cvDataSemRotulo(conteudo, detectadas, valores) {
  Object.entries(detectadas).forEach(([n, v]) => {
    if (!/^data sem rótulo/.test(v.conferir || '') || !valores[n]) return;
    const iguais = Object.keys(detectadas).filter((k) => k !== n && /\bDATA\b/.test(k) && !/^data sem rótulo/.test(detectadas[k].conferir || '') && String(valores[k] || '').trim() === String(valores[n]).trim());
    if (iguais.length !== 1) return; const alvo = detectadas[iguais[0]];
    conteudo = conteudo.split('[' + n + ']').join('[' + iguais[0] + ']');
    alvo.vezes += v.vezes; alvo.originais = [...new Set([...alvo.originais, ...v.originais])]; alvo.docVezes = (alvo.docVezes || 0) + (v.docVezes || 0);
    alvo.nota = 'a data sem rótulo (“' + (v.contexto || '').replace(/▢/g, valores[n]).trim().slice(0, 60) + '”) tem o mesmo valor e virou este campo';
    delete detectadas[n]; delete valores[n]; });
  return conteudo;
}
// valor já escrito dentro do marcador do modelo: número ("6", "120") ou número por extenso ("seis por cento", "cento e vinte")
const CV_EXT_PAL = /^(um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|trezentos|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos|mil|e|por|cento|reais|real|dias?|meses|m[eê]s|anos?)$/i;
const CV_NUM_PAL = /^(um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|trezentos|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos|mil)$/i;
const cvValorDoModelo = (o) => /^\d+(?:[.,]\d+)*%?$/.test(o) || o.split(/\s+/).every((w) => CV_EXT_PAL.test(w)) && o.split(/\s+/).some((w) => CV_NUM_PAL.test(w));
  // endereço concreto num marcador com alternativa genérica ("[armando@lovesale.com.br / e-mail profissional]"): valor inicial editável;
  // dois endereços concretos diferentes para o mesmo campo (no marcador ou no documento): pede revisão
function cvEmailsDoMarcador(detectadas, valores) {
  Object.entries(detectadas).forEach(([n, v]) => { if (v.lacuna) return;
    const doMarcador = v.originais.map((o) => { const m = String(o).match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/); return m && m[0] !== String(o).trim() ? m[0] : ''; }).filter(Boolean);
    if (!doMarcador.length) return;
    const cand = []; [...(v.doc || []), ...doMarcador].forEach((x) => { if (!cand.some((c) => c.toLowerCase() === x.toLowerCase())) cand.push(x); });
    if (cand.length > 1) { delete valores[n]; v.opcoes = cand; v.doc = cand; v.conferir = 'O documento traz valores diferentes para este campo: escolha qual vale'; }
    else { valores[n] = cand[0]; v.doc = cand; v.doModelo = !(v.docVezes > 0); v.nota = 'o modelo sugere este endereço ou outro (“' + v.originais.find((o) => /@/.test(o)) + '”): troque se for outro'; } });
  return valores;
}
// 24/12/2026 · dados escritos fora dos colchetes que o próprio documento identifica como campo:
// 1. "LOVESALE - REDE … (Razão Social da Imobiliária Parceira/Franquia)": o texto antes da indicação é o valor do campo nomeado por ela;
// 2. "São Vicente/SP, [DIA DA ASSINATURA] de [MÊS…] de [ANO…]" quando outro trecho tem [CIDADE DA ASSINATURA] + a mesma data: é a mesma cidade.
function cvCamposEscritos(conteudo, detectadas, valores) {
  const ligar = (nome, escrito, ctx) => {
    const v = detectadas[nome] = detectadas[nome] || { originais: [], vezes: 0, conferir: '', contexto: ctx, escrito: true };
    v.escrito = true; v.vezes++; if (!v.originais.includes(escrito)) v.originais.push(escrito); if (!v.contexto) v.contexto = ctx;
    const cand = [...(v.doc || [])]; if (!cand.some((c) => c.toLowerCase() === escrito.toLowerCase())) cand.push(escrito); v.doc = cand;
    if (cand.length > 1) { delete valores[nome]; v.opcoes = cand; v.conferir = 'O documento traz valores diferentes para este campo: escolha qual vale'; }
    else valores[nome] = cand[0];
  };
  conteudo = conteudo.replace(/(^|\]\s*|:\s*)([A-ZÀ-Ú0-9][A-ZÀ-Ú0-9 .&\/-]{2,80}?)\s*\((Raz[ãa]o Social) (d[aoe]s?) ([A-Za-zÀ-ú]+)[^)\n]*\)/gm, (x, a, val, rs, art, quem, pos, todo) => {
    const nome = ('RAZÃO SOCIAL ' + art + ' ' + quem).toUpperCase(); const fim = pos + x.length;
    ligar(nome, val.trim(), '▢' + todo.slice(fim, fim + 50).split('\n')[0]); return a + '[' + nome + ']'; });
  if (detectadas['CIDADE DA ASSINATURA'] && /\[CIDADE DA ASSINATURA\],?\s*\[DIA DA ASSINATURA\]/.test(conteudo))
    conteudo = conteudo.replace(/^(\s*)([A-ZÀ-Ú][^,\[\]\n]{1,40}?),(\s*\[DIA DA ASSINATURA\] de \[MÊS DA ASSINATURA\] de \[ANO DA ASSINATURA\])/gm, (x, a, cid, resto) => {
      ligar('CIDADE DA ASSINATURA', cid.trim(), '▢, [Dia] de [Mês] de [Ano] (data da assinatura)'); return a + '[CIDADE DA ASSINATURA],' + resto; });
  return conteudo;
}
// 23/12/2026 · "Precisa de confirmação" só quando há decisão real a tomar:
// - e-mail misto ("[armando@lovesale.com.br / e-mail profissional]"): já sabemos de quem é; sem "a conferir". O endereço concreto
//   vira o valor inicial editável (cvDetectarImportacao) e vale para todos os trechos; o marcador fica no modelo;
// - lacuna sem rótulo sugerida pela ordem da tabela da mesma parte não pede confirmação (o nome segue a tabela).
function cvDecisoes(det) {
  Object.entries(det).forEach(([n, v]) => {
    const fixo = cvEhEmail(n) && v.originais.map((o) => (String(o).match(/[\w.+-]+@lovesale\.com(\.br)?/i) || [])[0]).find(Boolean);
    if (fixo && v.conferir) { v.campo = 'email'; v.conferir = ''; }
    else if (/^sem rótulo: sugerido pela ordem/.test(v.conferir || '')) { v.conferir = ''; v.nota = 'nome pela ordem da tabela da mesma parte'; }
  });
  return det;
}
// nome claro para a revisão: "NOME COMPLETO DO PROPRIETÁRIO 1" → "Nome do proprietário 1" (o número some quando só existe uma pessoa)
const CV_SIGLAS = /^(CPF|RG|CNPJ|CRECI|IPTU|CRI|PIX|UF|CEP|ART|RRT|CNH|PIS|NIS|OAB|LS)$/;
function cvRotuloClaro(n, todos) {
  let t = String(n).replace(/\bNOME COMPLETO\b/, 'NOME').replace(/\s*\(EXTENSO\)$/, ' POR EXTENSO');
  const m = t.match(/^(.* D[OA] )([A-ZÀ-Ú]+) 1$/);
  if (m && !(todos || []).some((x) => new RegExp(' D[OA] ' + m[2] + ' [2-9]$').test(x))) t = m[1] + m[2];
  const pal = t.split(' ').map((w, i) => { const lim = w.replace(/[(),·]/g, '');
    if (CV_SIGLAS.test(lim)) return w; if (/^E-MAIL$/.test(w)) return i ? 'e-mail' : 'E-mail';
    const l = w.toLocaleLowerCase('pt-BR'); return i ? l : l.charAt(0).toLocaleUpperCase('pt-BR') + l.slice(1); });
  return pal.join(' ');
}
// marcador como veio no documento: lacuna do Word ("CPF: _____") ou colchete ("[Número]")
const cvOrigTxt = (dt, o) => (dt && dt.lacuna ? o : dt && dt.escrito && !/[\[\]]/.test(o) && (dt.doc || []).includes(o) ? '“' + o + '” (escrito)' : '[' + o + ']');
function cvCarregarPlanilha(db) {
  if (!db || !db.cv || db.cv.planilha || typeof CV_PLANILHA_MODELOS === 'undefined') return db;
  const em = agoraTxt(); const cods = [];
  CV_PLANILHA_MODELOS.forEach((m) => { // o Contrato de Locação vem primeiro na lista (validou o fluxo), depois os demais
    const n = String(Math.max(0, ...Object.keys(db.ctrs).map(Number)) + 1).padStart(4, '0');
    const det = cvDetectar(m.texto); const nv = Object.keys(det.detectadas).length;
    const conferir = Object.values(det.detectadas).filter((v) => v.conferir).length;
    const dados = { ...dadosVazios(), modulo: m.modulo, titulo: m.titulo, resumo: m.resumo, feito_por: 'Armando (planilha)', conteudo: det.conteudo,
      original: m.semOriginal ? '' : m.texto, canais: ['d4sign'], anexo: { nome: m.arquivo, tamanho: m.tamanho }, varsExtras: [], detectadas: det.detectadas, ignoradas: det.ignoradas,
      planilha: { linha: m.linha, link: m.link, tipo: m.tipo, moduloPlanilha: m.moduloPlanilha, aviso: m.aviso || '', nota: m.nota || '', semOriginal: !!m.semOriginal } };
    db.ctrs[n] = { cod: n, data_cadastro: hojeTxt(), status: 'RASCUNHO', origem: 'PLANILHA',
      eventos: [{ em, por: 'sistema', txt: `Carga da planilha de contratos (linha ${m.linha}, ${m.arquivo}): ${nv} variável(is) detectada(s)${conferir ? `, ${conferir} a conferir` : ''}. Vínculo com as tabelas do Diego pendente: fica como RASCUNHO.` }],
      versoes: [{ versao: 1, em, por: ADM_NOME, motivo: `Carga da planilha (linha ${m.linha})`, dados }] };
    cods.push(n);
  });
  db.cv.ajustes = Object.fromEntries(CV_PLANILHA_MODELOS.filter((m) => m.revisao).map((m) => [m.linha, m.revisao]));
  db.cv.planilha = { em, cods, pendentes: CV_PLANILHA_PENDENTES.map(({ linha, titulo, modulo, link, motivo }) => ({ linha, titulo, modulo, link, motivo })) };
  return db;
}
// trocas no conteúdo já com nomes (navegadores com carga antiga). Padrões sem dados pessoais: casam pela forma
// (nome próprio + CRECI numérico, primeiro nome + [SOBRENOME…]) e não pelo nome. rev = revisão do ajuste.
const CV_AJUSTES_PLANILHA = { 13: [
  { rev: 1, desc: 'corretor 1 (nome e CRECI fixos)', de: /[A-ZÀ-Ý][a-zà-ÿ]+(?: (?:d[aeo]s? )?[A-ZÀ-Ý][a-zà-ÿ]+){1,4} \(CRECI \d{1,3}\.\d{3}\)/g, para: '[NOME DO CORRETOR 1] (CRECI [CRECI DO CORRETOR 1])' },
  { rev: 1, desc: 'corretor 1 na assinatura (nome, CRECI e e-mail fixos)', de: /CORRETOR \(1\) Nome: [A-ZÀ-Ý][a-zà-ÿ]+(?: (?:d[aeo]s? )?[A-ZÀ-Ý][a-zà-ÿ]+){1,4} CRECI: \d{1,3}\.\d{3} \| E-mail: [\w.+-]+@lovesale\.com(?:\.br)?/g, para: 'CORRETOR (1) Nome: [NOME DO CORRETOR 1] CRECI: [CRECI DO CORRETOR 1] | E-mail: [E-MAIL DO CORRETOR 1]' },
  { rev: 1, desc: 'corretor 2 na assinatura (primeiro nome fixo)', de: /CORRETOR \(2\) Nome: [A-ZÀ-Ý][a-zà-ÿ]+ \[SOBRENOME[^\]]*\] CRECI: \[[^\]]+\] \| E-mail: \[[^\]]+\]/g, para: 'CORRETOR (2) Nome: [NOME DO CORRETOR 2] CRECI: [CRECI DO CORRETOR 2] | E-mail: [E-MAIL DO CORRETOR 2]' },
  { rev: 1, desc: 'corretor 2 (primeiro nome fixo)', de: /\b[A-ZÀ-Ý][a-zà-ÿ]+ \[SOBRENOME[^\]]*\] \(CRECI \[[^\]]+\]\)/g, para: '[NOME DO CORRETOR 2] (CRECI [CRECI DO CORRETOR 2])' },
  { rev: 2, desc: 'corretor 3 com um só campo de nome', de: /\[CORRETOR 3\]/g, para: '[NOME DO CORRETOR 3]' },
  { rev: 2, desc: 'item 13 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(setecentos e cinquenta reais\)/g, para: 'R$ [VALOR DA TAXA DE AVALIAÇÃO] ([VALOR DA TAXA DE AVALIAÇÃO POR EXTENSO])' },
  { rev: 3, desc: 'item 6: data-limite separada do valor do sinal', de: /até (a data de )?\[VALOR DO SINAL\]/g, para: 'até $1[DATA-LIMITE DO SINAL]' },
  { rev: 3, desc: 'item 4 com o valor por extenso calculado', de: /\[VALOR DE VENDA ANUNCIADO \(EXTENSO\)\]/g, para: '[VALOR DE VENDA ANUNCIADO POR EXTENSO]' },
  { rev: 3, desc: 'item 5 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(cento e noventa e cinco mil reais\)/g, para: 'R$ [VALOR PROPOSTO PARA COMPRA] ([VALOR PROPOSTO PARA COMPRA POR EXTENSO])' },
  { rev: 3, desc: 'item 6 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(cinco mil reais\)/g, para: 'R$ [VALOR DO SINAL] ([VALOR DO SINAL POR EXTENSO])' },
  { rev: 3, desc: 'item 7 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(cento e noventa mil reais\)/g, para: 'R$ [SALDO REMANESCENTE] ([SALDO REMANESCENTE POR EXTENSO])' },
  { rev: 3, desc: 'item 8 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(duzentos e quarenta mil reais\)/g, para: 'R$ [VALOR ESTIMADO DE AVALIAÇÃO] ([VALOR ESTIMADO DE AVALIAÇÃO POR EXTENSO])' },
  { rev: 3, desc: 'item 9 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(seis mil, setecentos e cinquenta reais\)/g, para: 'R$ [LUCRO IMOBILIÁRIO ESTIMADO] ([LUCRO IMOBILIÁRIO ESTIMADO POR EXTENSO])' },
  { rev: 3, desc: 'item 10 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(cento e oitenta e quatro mil reais\)/g, para: 'R$ [VALOR MÁX. DO FINANCIAMENTO] ([VALOR MÁX. DO FINANCIAMENTO POR EXTENSO])' },
  { rev: 3, desc: 'item 11 com o valor por extenso calculado', de: /\[COMISSÃO DE INTERMEDIAÇÃO \(EXTENSO\)\]/g, para: '[COMISSÃO DE INTERMEDIAÇÃO POR EXTENSO]' },
  { rev: 3, desc: 'item 14 com o valor por extenso calculado', de: /R\$ \[[^\]]+\] \(dois mil reais\)/g, para: 'R$ [VALOR MÁX. DOS ARMÁRIOS] ([VALOR MÁX. DOS ARMÁRIOS POR EXTENSO])' },
] };
// navegador que já tinha a carga antiga: aplica só as revisões que faltam, trocando os trechos no conteúdo ATUAL (o que o
// usuário editou fica como está). Gera uma versão nova; trecho não encontrado (editado ou apagado) fica no histórico.
// Revisão gravada antes como data (1ª correção, 18/12) conta como 1. Modelo "semOriginal": a cópia do PDF sai de todas as versões.
function cvAjustarPlanilha(db) {
  if (!db || !db.cv || !db.cv.planilha || typeof CV_PLANILHA_MODELOS === 'undefined') return db;
  db.cv.ajustes = db.cv.ajustes || {};
  CV_PLANILHA_MODELOS.filter((m) => m.revisao).forEach((m) => {
    const feito = db.cv.ajustes[m.linha]; const rev = typeof feito === 'number' ? feito : (feito ? 1 : 0);
    if (rev >= m.revisao) return;
    const em = agoraTxt(); db.cv.ajustes[m.linha] = m.revisao;
    const c = Object.values(db.ctrs).find((x) => x.origem === 'PLANILHA' && x.versoes[0].dados.planilha && x.versoes[0].dados.planilha.linha === m.linha);
    if (!c) return;
    if (m.semOriginal) c.versoes.forEach((v) => { v.dados.original = ''; if (v.dados.planilha) v.dados.planilha.semOriginal = true; });
    const ant = versaoAtual(c).dados; let conteudo = ant.conteudo || ''; const feitos = []; const faltaram = [];
    (CV_AJUSTES_PLANILHA[m.linha] || []).filter((a) => a.rev > rev).forEach((a) => {
      const n = (conteudo.match(a.de) || []).length; if (n) { conteudo = conteudo.replace(a.de, a.para); feitos.push(a.desc); } else faltaram.push(a.desc);
    });
    const vs = varsDoTexto(conteudo); const detectadas = {};
    vs.forEach((n) => { detectadas[n] = (ant.detectadas || {})[n] || { originais: [n], vezes: conteudo.split('[' + n + ']').length - 1, conferir: '' }; });
    const planilha = { ...ant.planilha, aviso: m.aviso || '', nota: m.nota || '', semOriginal: !!m.semOriginal };
    if (conteudo !== ant.conteudo) {
      c.versoes.push({ versao: versaoAtual(c).versao + 1, em, por: 'sistema', motivo: `Ajuste da prévia (revisão ${m.revisao})`, dados: { ...ant, conteudo, detectadas, planilha } });
    } else { ant.planilha = planilha; }
    c.eventos.push({ em, por: 'sistema', txt: `Ajuste da prévia (revisão ${m.revisao}). ${feitos.length ? 'Aplicado: ' + feitos.join('; ') + '.' : 'Nenhum trecho alterado.'}`
      + `${faltaram.length ? ' Não encontrado no texto atual (editado ou já ajustado), mantido como está: ' + faltaram.join('; ') + '.' : ''}${m.semOriginal ? ' A cópia do PDF saiu da prévia; o original continua no Drive.' : ''}` });
  });
  return db;
}
function cvMigrarTudo(db) { cvMigrar(db); cvCarregarPlanilha(db); cvAjustarPlanilha(db); return db; }
cvMigrarTudo(DB); gravarDB();

// ----- variáveis, partes e e-mails -----
const cvNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const cvPalavras = (s) => cvNorm(s).split(' ');
const cvEhEmail = (n) => /(^| )E ?MAIL( |$)/.test(cvNorm(n));
// variável calculada: [X POR EXTENSO] é gerada a partir de [X] (não vira campo a preencher)
const CV_SUF_EXTENSO = ' POR EXTENSO';
const cvBaseCalculada = (n, todas) => { if (!n.endsWith(CV_SUF_EXTENSO)) return ''; const b = n.slice(0, -CV_SUF_EXTENSO.length); return todas.includes(b) ? b : ''; };
const cvTodasVars = (d) => [...new Set([...varsDoTexto(d.conteudo), ...(d.escolhidas || []), ...(d.varsExtras || [])])];
const cvVarsDe = (d) => { const t = cvTodasVars(d); return t.filter((n) => !cvBaseCalculada(n, t)); };
const cvCalculadas = (d) => { const t = cvTodasVars(d); return t.map((n) => [n, cvBaseCalculada(n, t)]).filter(([, b]) => b); };
// valor em reais por extenso: aceita "750", "750,00", "1.234,56", "R$ 1234.5"; null se não for um número
function cvNumeroReais(txt) {
  let s = String(txt || '').replace(/R\$|\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const v = Math.round(Number(s) * 100); return Number.isFinite(v) && v < 1e15 ? v : null;
}
function cvExtensoInteiro(n) {
  const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const ate999 = (x) => { if (x === 100) return 'cem'; const p = []; if (x >= 100) p.push(C[Math.floor(x / 100)]); const r = x % 100;
    if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : '')); return p.join(' e '); };
  if (n === 0) return 'zero';
  const escalas = [['', ''], ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões'], ['trilhão', 'trilhões']];
  const grupos = []; for (let x = n; x > 0; x = Math.floor(x / 1000)) grupos.push(x % 1000);
  const partes = []; grupos.forEach((g, i) => { if (!g) return;
    const txt = i === 1 && g === 1 ? 'mil' : ate999(g) + (i ? ' ' + escalas[i][g === 1 ? 0 : 1] : ''); partes.unshift({ g, txt }); });
  return partes.map((p, k) => (k === 0 ? '' : (k === partes.length - 1 && (p.g < 100 || p.g % 100 === 0) ? ' e ' : ', ')) + p.txt).join('');
}
function cvExtensoReais(txt) {
  const c = cvNumeroReais(txt); if (c === null) return null;
  const r = Math.floor(c / 100); const ct = c % 100; const p = [];
  if (r || !ct) p.push(cvExtensoInteiro(r) + (r % 1000000 === 0 && r ? ' de reais' : (r === 1 ? ' real' : ' reais')));
  if (ct) p.push(cvExtensoInteiro(ct) + (ct === 1 ? ' centavo' : ' centavos'));
  return p.join(' e ');
}
const cvTabela = (modulo) => CV_TABELAS[modulo] || CV_TABELA_GERAL;
function cvSugestaoEmail(chave, vs) { return vs.some((n) => /_/.test(n) && n === n.toLowerCase()) ? 'email_' + chave.toLowerCase().replace(/ /g, '_') : 'E-MAIL DO ' + chave; }
// 21/12/2026 · cada signatário numerado é uma pessoa: CONTRATADO 1 e CONTRATADO 2 (CORRETOR 1, 2…) têm cada um o seu e-mail.
// O número é a palavra logo depois da parte ([CPF DO CONTRATADO 2]); variável da parte sem número fica com a nº 1.
function cvPartes(d) {
  const vs = cvVarsDe(d); const lista = [];
  CV_PARTES.forEach(([chave, parte]) => {
    const minhas = vs.filter((n) => cvPalavras(n).includes(chave)); if (!minhas.length) return;
    const numDe = (n) => { const p = cvPalavras(n); const i = p.indexOf(chave); return /^\d$/.test(p[i + 1] || '') ? p[i + 1] : ''; };
    const nums = [...new Set(minhas.map(numDe).filter(Boolean))].sort();
    const grupos = nums.length ? nums.map((k) => [k, minhas.filter((n) => numDe(n) === k || (k === nums[0] && !numDe(n)))]) : [['', minhas]];
    grupos.forEach(([k, doGrupo]) => {
      const email = doGrupo.find(cvEhEmail) || '';
      const nome = doGrupo.find((n) => !cvEhEmail(n) && cvPalavras(n).includes('NOME')) || doGrupo.find((n) => !cvEhEmail(n)) || '';
      lista.push({ chave: k ? chave + ' ' + k : chave, parte: k ? parte + ' ' + k : parte, nome, email, sugestao: cvSugestaoEmail(k ? chave + ' ' + k : chave, vs) });
    });
  });
  return lista;
}
// 22/12/2026 · envio para assinatura usa o e-mail PREENCHIDO em VARIÁVEIS (DB.cv.valores) de cada signatário
const CV_RX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function cvSignatarios(cod, d) {
  const vals = (DB.cv.valores && DB.cv.valores[cod]) || {};
  return cvPartes(d).map((p) => { const v = p.email ? String(vals[p.email] || '').trim() : ''; const ok = !!v && CV_RX_EMAIL.test(v);
    return { ...p, valor: v, ok, motivo: ok ? '' : !p.email ? 'falta a variável de e-mail no contrato' : !v ? 'e-mail não preenchido' : 'e-mail inválido' }; });
}
// quem impede o envio (lista vazia = pode enviar)
const cvBloqueiaEnvio = (cod, d) => { const s = cvSignatarios(cod, d); return s.length ? s.filter((x) => !x.ok) : [{ parte: 'Nenhum signatário', motivo: 'nenhuma parte reconhecida nas variáveis' }]; };
const cvBloqueioTxt = (b) => `<ul class="cv-lista cv-bloq-lista">${b.map((x) => `<li><b>${esc(x.parte)}</b> · ${esc(x.motivo)}${x.valor && !x.ok ? ` (“${esc(x.valor)}”)` : ''}${x.email && !x.ok ? ` · preencha [${esc(x.email)}] em VARIÁVEIS` : ''}</li>`).join('')}</ul>`;
const cvFaltamTxt = (d) => { const f = cvPartes(d).filter((p) => !p.email); return f.length ? `<p class="cv-mini"><b class="cv-falta-txt">Falta o e-mail de: ${f.map((p) => esc(p.parte)).join(', ')}</b> (cada signatário precisa do seu, por exemplo [${esc(f[0].sugestao)}]).</p>` : ''; };
const cvFaltaEmail = (d) => { const p = cvPartes(d); return !p.length || p.some((x) => !x.email); };
function cvDescVar(n, modulo) {
  if (cvEhEmail(n)) return 'obrigatório · envio D4Sign';
  const t = cvTabela(modulo).find((x) => cvNorm(x[0]) === cvNorm(n)); if (t) return t[1];
  const s = VARIAVEIS_SISTEMA[n]; if (s) return s[0].toLowerCase() + (s[1] ? ' · ' + s[1] : '');
  return 'cadastro do contrato';
}
// variável detectada na importação: de onde veio, quantas vezes e se precisa conferir. O vínculo com as tabelas do Diego
// fica pendente em todas até esse módulo existir (a tabela de demonstração não conta como vínculo real).
const cvDet = (d, n) => (d.detectadas && d.detectadas[n]) || null;
const cvConferir = (d) => Object.entries(d.detectadas || {}).filter(([n, v]) => v.conferir && varsDoTexto(d.conteudo).includes(n)).map(([n]) => n);
const cvLinkSeguro = (u) => (/^https:\/\/(docs|drive)\.google\.com\//.test(u || '') ? u : '');
const cvRealce = (t) => esc(t || '').replace(/\[([^\[\]\n]{1,40})\]/g, (m) => `<mark class="cv-v">${m}</mark>`);
const cvCodsRecentes = (comRetirados) => cvCods(comRetirados).sort((a, b) => (Number(b) - Number(a)) || b.localeCompare(a));
const cvCods = (comRetirados) => Object.keys(DB.ctrs).sort((a, b) => a.localeCompare(b)).filter((k) => comRetirados || !DB.ctrs[k].retirado);
const cvCodPadrao = () => { const l = cvCods(); return l.find((k) => !cvFaltaEmail(dadosAtuais(DB.ctrs[k]))) || l[0] || ''; };

// ----- página: lateral com os 6 botões + painel -----
const cvTrilha = (t) => `<span>Área de trabalho da ADM</span><i>›</i><button class="link" data-act="cv-ir" data-v="s-todos">Contratos Digitáveis</button><i>›</i><b>${esc(t)}</b>`;
function cvPagina(chave, ico, titulo, sub, corpo) {
  const ativo = chave === 's-edit' ? 's-todos' : chave;
  return `${cabecalho(cvTrilha(titulo))}
  <main class="adm-pag cv-pag"><div class="cv-grade">
    <nav class="cv-lado" aria-label="Botões do módulo Contratos Digitáveis">
      <small class="cv-lado-t">⚖️ CONTRATOS DIGITÁVEIS</small>
      ${CV_BOTOES.map(([v, i, n, s]) => `<button class="cv-bt ${v === ativo ? 'on' : ''}" data-act="cv-ir" data-v="${v}" ${v === ativo ? 'aria-current="page"' : ''}><span class="cv-bt-i" aria-hidden="true">${i}</span><span><b>${n}</b><small>${s}</small></span></button>`).join('')}
      <button class="cv-bt-env" data-act="nav-enviados" title="Consulta dos envios já registrados (tela anterior, preservada)">📨 Envios registrados</button>
    </nav>
    <section class="cv-painel" aria-label="${esc(titulo)}">
      <header class="cv-head"><h2><span aria-hidden="true">${ico}</span> ${esc(titulo)}</h2><p>${sub}</p></header>
      <div class="cv-corpo">${corpo}</div>
    </section>
  </div></main>`;
}
const cvVoltar = () => '<button class="btn contorno cv-voltar" data-act="cv-voltar"><span aria-hidden="true">↩</span> VOLTAR</button>';

// ----- 1 · CADASTRAR CONTRATO (e editar, depois do alerta e da senha master) -----
function cvNovoRasc(modo, cod, d) {
  const dados = { modulo: d.modulo || '', titulo: d.titulo || '', resumo: d.resumo || '', conteudo: d.conteudo || '' };
  return { v3: true, modo, cod: cod || '', dados, inicial: JSON.stringify(dados), erros: {}, det: null };
}
function cvNova() { if (!(S.rasc && S.rasc.v3 && S.rasc.modo === 'nova')) S.rasc = cvNovoRasc('nova', '', {}); S.view = { t: 's-cad' }; salvarTela(); render(); window.scrollTo(0, 0); }
function cvIniciarEdicao(cod) { const c = ctrPorCod(cod); if (!c) return; S.rasc = cvNovoRasc('editar', cod, dadosAtuais(c)); S.view = { t: 's-cad' }; salvarTela(); render(); window.scrollTo(0, 0); }
const cvMudou = () => !!(S.rasc && S.rasc.v3 && JSON.stringify(S.rasc.dados) !== S.rasc.inicial);
const cvErro = (k) => (S.rasc.erros[k] ? `<div class="erro">${esc(S.rasc.erros[k])}</div>` : '');
function cvVarsTextoHTML(d) {
  const vs = varsDoTexto(d.conteudo);
  return vs.length ? `${vs.length} variável(is) no texto: ${vs.map((n) => `<mark class="cv-v">[${esc(n)}]</mark>`).join(' ')}` : 'Escreva as variáveis entre colchetes, por exemplo [NOME DO VENDEDOR].';
}
function cvCadHTML() {
  const r = S.rasc; const d = r.dados; const ed = r.modo === 'editar';
  const num = ed ? r.cod : proximoCodigo();
  const mods = MODULOS.slice().sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const corpo = `
    ${ed ? `<div class="cv-alerta-ed" role="note"><b>✏️ EDITAR CONTRATO · ATENÇÃO</b>${CV_ALERTA_EDITAR}</div>` : ''}
    <div class="cv-f3">
      <label class="f-campo ${r.erros.modulo ? 'tem-erro' : ''}"><span class="f-rot">1. Nome do módulo <span class="ast">*</span></span>
        <select class="inp" id="cv-mod"><option value="">Escolha o módulo</option>${mods.map((m) => `<option ${m === d.modulo ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>${cvErro('modulo')}</label>
      <label class="f-campo ${r.erros.titulo ? 'tem-erro' : ''}"><span class="f-rot">2. Nome do contrato <span class="ast">*</span></span>
        <input class="inp" id="cv-tit" maxlength="90" value="${esc(d.titulo)}" placeholder="Ex.: Contrato de cessão de direitos para repasse de financiamento">${cvErro('titulo')}</label>
      <div class="f-campo"><span class="f-rot">3. Nº do contrato</span><div class="cv-num" title="Sequencial automático (0001, 0002, 0003…) · não pode ser alterado"><span aria-hidden="true">🔒</span> Nº ${num} · ${ed ? 'travado' : 'automático'}</div></div>
    </div>
    <label class="f-campo ${r.erros.resumo ? 'tem-erro' : ''}"><span class="f-rot">4. Resumo do assunto do contrato <span class="ast">*</span> <small>· 3 linhas</small></span>
      <textarea class="inp cv-resumo" id="cv-res" rows="3" maxlength="400" placeholder="Em poucas palavras, do que trata o contrato">${esc(d.resumo)}</textarea>${cvErro('resumo')}</label>
    ${cvImpHTML(r)}
    <label class="f-campo ${r.erros.conteudo ? 'tem-erro' : ''}"><span class="f-rot">5. Conteúdo do contrato <span class="ast">*</span> <small>· as variáveis ficam no botão VARIÁVEIS</small></span>
      <textarea class="inp cv-conteudo" id="cv-cont" rows="12" placeholder="Cole ou escreva o texto do contrato. Use [NOME DA VARIÁVEL] onde entra um dado.">${esc(d.conteudo)}</textarea>${cvErro('conteudo')}
      <span class="cv-vtxt" id="cv-vtxt">${cvVarsTextoHTML(d)}</span></label>
    <div class="cv-bts cv-bts-fixa">${cvVoltar()}<button class="btn contorno cv-bt-previa" data-act="cv-previa"><span aria-hidden="true">👁️</span> <span class="cv-so-largo">PRÉ-VISUALIZAR</span><span class="cv-so-estreito">PRÉVIA</span></button><button class="btn navy" data-act="cv-salvar" ${ed ? '' : 'title="Salva o modelo com status CADASTRADO. As variáveis de cada cliente podem ficar em branco."'}><span aria-hidden="true">💾</span> <span class="cv-so-largo">SALVAR CONTRATO</span><span class="cv-so-estreito">SALVAR</span></button></div>`;
  return cvPagina(ed ? 's-edit' : 's-cad', ed ? '✏️' : '📄', ed ? `EDITAR CONTRATO Nº ${r.cod}` : 'CONTRATOS DIGITÁVEIS · CADASTRAR CONTRATO',
    'ADM · todos os contratos da rede num só lugar', corpo);
}
// importar contrato (21/12/2026): botões acima do campo 5, no padrão do "Cadastro 3 · Importar contrato" (js/7-importar.js)
// um botão só para arquivo (22/12/2026): o tipo vem da extensão (.pdf, .docx ou .txt)
const CV_IMP_ACEITA = '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';
const CV_IMP_COLADO = 'texto colado no campo 5';
function cvImpHTML(r) {
  return `<div class="f-campo cv-imp"><span class="f-rot">Importar contrato <small>· opcional · envie o arquivo do contrato ou cole o texto no campo 5 e clique em IMPORTAR TEXTO</small></span>
    <div class="cv-imp-bts"><span class="cv-imp-arq"><label class="btn navy ct-file"><span aria-hidden="true">📁</span> ENVIAR ARQUIVO<input type="file" id="cv-imp-arq" data-cvimp="arquivo" accept="${CV_IMP_ACEITA}" aria-describedby="cv-imp-aceita"></label>
      <small class="cv-imp-aceita" id="cv-imp-aceita">Aceita PDF, Word (.docx) e TXT</small></span>
      <button type="button" class="btn contorno" data-act="cv-imp-texto"><span aria-hidden="true">📥</span> IMPORTAR TEXTO</button>
      <button type="button" class="btn contorno cv-imp-limpar" data-act="cv-imp-limpar" ${r.det || r.erros.imp ? '' : 'disabled'} title="Remove o texto importado, o arquivo e as sugestões desta importação. Os campos 1 a 4 ficam como estão."><span aria-hidden="true">🧹</span> LIMPAR IMPORTAÇÃO</button></div>
    <span class="cv-mini${r.det ? ' cv-imp-res-arq' : ''}" id="cv-imp-res">${cvImpResumo(r)}</span>
    ${r.erros.imp ? `<div class="erro cv-imp-erro" role="alert">${esc(r.erros.imp)}</div>` : ''}
    <div id="cv-imp-rev">${cvRevisaoHTML(r)}</div></div>`;
}
// revisão das sugestões (21/12/2026): três grupos calculados a partir do resultado de cada importação
// 1. "Já preenchidos" (aberto, no topo): valor vindo do documento ou digitado, sempre visível e editável;
// 2. "Precisa de confirmação": só quando há dúvida real (valores diferentes no documento, data ou parte sem rótulo);
// 3. "Campos em branco" (recolhido): abre pelo botão MOSTRAR; os detalhes técnicos ficam em "Ver detalhes".
function cvGruposRevisao(det) {
  const vals = det.valores || {}; const doc = det.valoresDoc || {}; const todas = Object.keys(det.detectadas);
  const tem = (n) => !!String(vals[n] || '').trim();
  const pronto = (n) => { const b = cvBaseCalculada(n, todas); return b ? tem(b) || doc[b] !== undefined : tem(n) || doc[n] !== undefined; };
  const g = { preenchidos: [], confirmar: [], brancos: [], total: todas.length };
  Object.entries(det.detectadas).forEach(([n, v]) => g[v.conferir ? 'confirmar' : pronto(n) ? 'preenchidos' : 'brancos'].push([n, v]));
  return g;
}
// 22/12/2026 · importação sem nenhum campo: quase sempre é o arquivo errado ou um modelo sem marcadores. Avisa sem bloquear.
// O aviso sai quando a pessoa troca o arquivo, limpa a importação ou escreve um [CAMPO] no texto.
const cvImpZero = (r) => !!(r && r.det && !Object.keys(r.det.detectadas).length);
const cvImpSemCampos = (r) => cvImpZero(r) && !varsDoTexto(r.dados.conteudo).length;
const cvImpColado = (r) => r.det.arquivo.nome === CV_IMP_COLADO;
const cvImpOnde = (r) => cvImpColado(r) ? 'no texto colado' : `em “${esc(r.det.arquivo.nome)}”`;
function cvSemCamposHTML(r) {
  const col = cvImpColado(r);
  return `<section class="cv-aviso-zero" role="alert"><span class="cv-aviso-zero-i" aria-hidden="true">⚠️</span><div>
    <h3>Nenhum campo encontrado ${cvImpOnde(r)}</h3>
    <p>O texto foi importado, mas não achamos dados para preencher, como nome, CPF ou valor. <b>${col ? 'Confira se este é o texto certo.' : 'Confira se este é o arquivo certo.'}</b></p>
    <p>${col ? 'Se for, tente enviar o arquivo do contrato.' : `Se for, tente enviar o mesmo contrato em ${/\.pdf$/i.test(r.det.arquivo.nome) ? 'Word (.docx)' : 'PDF'}.`}</p>
    <button type="button" class="btn navy" data-act="cv-imp-outro"><span aria-hidden="true">📁</span> ${col ? 'ENVIAR UM ARQUIVO' : 'ENVIAR OUTRO ARQUIVO'}</button></div></section>`;
}
// texto do campo 5 mudou: atualiza só o resumo e o aviso, sem redesenhar a tela (o cursor fica no lugar)
function cvAtualizarAvisoZero() {
  const r = S.rasc; if (!cvImpZero(r)) return;
  const res = document.getElementById('cv-imp-res'); if (res) res.innerHTML = cvImpResumo(r);
  const rev = document.getElementById('cv-imp-rev'); const sem = cvImpSemCampos(r); if (rev && sem !== !!rev.firstElementChild) rev.innerHTML = cvRevisaoHTML(r);
}
function cvConfirmarSemCampos() {
  modal('Salvar contrato sem campos?', `<p class="mp">Este contrato <b>não tem nenhum campo para preencher</b>. Ele vai sair igual para todos os clientes.</p><p class="mp">Texto importado ${cvImpColado(S.rasc) ? 'por colagem no campo 5' : `de <b>${esc(S.rasc.det.arquivo.nome)}</b>`}.</p>`,
    [{ n: 'Salvar mesmo assim', cls: 'contorno', fn: () => { cvSalvar(true); } }], 'Voltar e revisar', 'cv-m-zero');
}
function cvRevisaoHTML(r) {
  if (!r.det) return '';
  if (cvImpZero(r)) return cvImpSemCampos(r) ? cvSemCamposHTML(r) : '';
  const vals = r.det.valores || {}; const todas = Object.keys(r.det.detectadas); const nomes = todas;
  const calc = (n) => cvBaseCalculada(n, todas);
  const g = cvGruposRevisao(r.det); const aberto = !!r.det.verBrancos;
  const detalhes = (n, v) => `<details class="cv-rev-det"><summary>Ver detalhes</summary>
      ${v.doc && v.doc.length ? `<div class="cv-rev-c"><small>${v.doModelo ? 'valor que veio no modelo' : 'valor no documento'}</small>${v.doc.map((x) => esc(x)).join(' · ')}</div>` : ''}
      <div class="cv-rev-o"><small>marcador no documento</small>${v.originais.map((o) => `<code>${esc(cvOrigTxt(v, o))}</code>`).join(' ')}</div>
      <div class="cv-rev-x2"><small>ocorrências</small>${v.vezes > 1 ? `aparece ${v.vezes} vezes no contrato · um campo só preenche todas` : 'aparece 1 vez no contrato'}</div>
      ${v.contexto ? `<div class="cv-rev-c"><small>trecho</small>…${esc(v.contexto)}</div>` : ''}${v.nota ? `<div class="cv-rev-c"><small>observação</small>${esc(v.nota)}</div>` : ''}
      <label class="cv-rev-n"><small>nome da variável no sistema · mude só se estiver errado</small><input class="inp" data-cvren="${esc(n)}" value="${esc(n)}" maxlength="40"></label></details>`;
  const campo = (n, v) => { if (calc(n)) return `<p class="cv-mini cv-rev-calc">Calculado automaticamente a partir de ${esc(cvRotuloClaro(calc(n), nomes))}.</p>`;
    const val = vals[n] || ''; const mail = cvEhEmail(n);
    return `<label class="cv-rev-campo"><input class="inp" ${mail ? 'type="email" inputmode="email"' : 'type="text"'} autocomplete="off" data-cvimpval="${esc(n)}" value="${esc(val)}" placeholder="${v.opcoes ? 'escolha acima ou digite' : 'vazio · preencha aqui'}" maxlength="200" aria-label="${esc(cvRotuloClaro(n, nomes))}"${mail && val && !CV_RX_EMAIL.test(val.trim()) ? ' aria-invalid="true"' : ''}></label>`; };
  const opcoes = (n, v) => `<fieldset class="cv-esc"><legend>Qual valor vale para este campo?</legend>${v.opcoes.map((o) => `<label class="cv-esc-op ${vals[n] === o ? 'on' : ''}"><input type="radio" name="op-${esc(n)}" data-cvop="${esc(n)}" value="${esc(o)}" ${vals[n] === o ? 'checked' : ''}><span><b>${esc(o)}</b></span></label>`).join('')}</fieldset>`;
  const selo = (n, v) => v.conferir ? ' <span class="cv-st conf">⚠ Precisa de confirmação</span>' : v.confirmado ? ' <span class="cv-st ok">✔ confirmado</span>'
    : !calc(n) && !String(vals[n] || '').trim() && (r.det.valoresDoc || {})[n] !== undefined ? ' <span class="cv-st pend">valor apagado</span>' : '';
  const item = (n, v) => `<div class="cv-rev-i ${v.conferir ? 'conf' : ''}">
      <div class="cv-rev-tit"><b>${esc(cvRotuloClaro(n, nomes))}</b>${selo(n, v)}</div>
      ${v.opcoes && v.conferir ? `<p class="cv-rev-q">O documento traz ${v.opcoes.length} valores diferentes.</p>${opcoes(n, v)}` : v.conferir ? `<p class="cv-rev-q">${esc(cvPergunta(v.conferir))}</p><button type="button" class="btn contorno cv-rev-ok" data-act="cv-rev-ok" data-n="${esc(n)}">✔ ESTÁ CERTO</button>` : ''}
      ${campo(n, v)}${detalhes(n, v)}</div>`;
  const lista = (xs) => `<div class="cv-rev-l">${xs.map(([n, v]) => item(n, v)).join('')}</div>`;
  const qtd = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;
  return `<section class="cv-rev" aria-label="Revisar os campos do contrato">
    <h3 class="cv-rev-cab">🔎 Revisar os campos do contrato · ${qtd(g.total, 'campo', 'campos')}</h3>
    <p class="cv-rev-tot"><span class="cv-st ok">${qtd(g.preenchidos.length, 'preenchido', 'preenchidos')}</span>${g.confirmar.length ? ` <span class="cv-st conf">${g.confirmar.length} para confirmar</span>` : ''} <span class="cv-st pend">${g.brancos.length} em branco</span></p>
    <p class="cv-mini">Cada campo vale para todos os trechos em que aparece. Os valores ficam no rascunho e podem ser mudados aqui ou depois em VARIÁVEIS; o texto do modelo continua com os marcadores. Confira em <button type="button" class="link" data-act="cv-previa">PRÉ-VISUALIZAR</button>.</p>
    <h4 class="cv-rev-gr ok">✔ Já preenchidos · ${g.preenchidos.length}</h4>
    ${g.preenchidos.length ? lista(g.preenchidos) : '<p class="cv-mini cv-rev-vazio">O documento não trouxe nenhum valor preenchido.</p>'}
    ${g.confirmar.length ? `<h4 class="cv-rev-gr">⚠ Precisa de confirmação · ${g.confirmar.length}</h4>${lista(g.confirmar)}` : ''}
    ${g.brancos.length ? `<div class="cv-rev-brancos"><h4 class="cv-rev-gr br">Campos em branco · ${g.brancos.length}</h4>
      <button type="button" class="btn contorno cv-rev-exp" data-act="cv-rev-brancos" aria-expanded="${aberto}" aria-controls="cv-rev-brancos-l"><span aria-hidden="true">${aberto ? '▴' : '▾'}</span> ${aberto ? 'ESCONDER OS CAMPOS EM BRANCO' : `MOSTRAR OS ${g.brancos.length} CAMPOS EM BRANCO`}</button>
      <div id="cv-rev-brancos-l"${aberto ? '' : ' hidden'}>${lista(g.brancos)}</div></div>` : '<p class="cv-esc-ok">✔ Nenhum campo em branco.</p>'}</section>`;
}
// abre/fecha os campos em branco sem redesenhar a tela (o que foi digitado continua no lugar)
function cvAlternarBrancos(bt) {
  const r = S.rasc; if (!r || !r.det) return; r.det.verBrancos = !r.det.verBrancos; salvarTela();
  const l = document.getElementById('cv-rev-brancos-l'); const n = cvGruposRevisao(r.det).brancos.length;
  if (l) l.hidden = !r.det.verBrancos;
  if (bt) { bt.setAttribute('aria-expanded', String(r.det.verBrancos)); bt.innerHTML = `<span aria-hidden="true">${r.det.verBrancos ? '▴' : '▾'}</span> ${r.det.verBrancos ? 'ESCONDER OS CAMPOS EM BRANCO' : `MOSTRAR OS ${n} CAMPOS EM BRANCO`}`; }
}
// texto da decisão em forma de pergunta
function cvPergunta(c) {
  if (/^data sem rótulo/.test(c)) return 'Qual data é esta? Confira o trecho em “Ver detalhes”.';
  if (/^sem a parte/.test(c)) return 'De quem é este dado (locador, comprador…)? O trecho não diz.';
  return c.charAt(0).toUpperCase() + c.slice(1);
}
// conflito: a pessoa escolhe qual dos valores do documento vale
function cvImpOpcao(n, valor) {
  const r = S.rasc; const v = r && r.det && r.det.detectadas[n]; if (!v) return;
  r.det.valores = r.det.valores || {}; r.det.valores[n] = valor; v.conferir = ''; v.confirmado = true; r.det.revisado = (r.det.revisado || 0) + 1;
  salvarTela(); render(); toast(`${cvRotuloClaro(n)}: ${valor}`);
}
// valor digitado na revisão (e-mail do corretor): guardado no rascunho; a prévia mostra nos trechos; ao salvar vai para VARIÁVEIS
function cvImpValor(n, valor, el) {
  const r = S.rasc; if (!r || !r.det) return; r.det.valores = r.det.valores || {};
  if (String(valor).trim()) r.det.valores[n] = valor; else delete r.det.valores[n];
  if (el) el.setAttribute('aria-invalid', String(valor).trim() && !CV_RX_EMAIL.test(String(valor).trim()) ? 'true' : 'false');
  salvarTela();
}
function cvImpResumo(r) {
  if (!r.det) return 'O texto do arquivo vai para o campo 5. Cada dado a preencher vira uma variável entre colchetes, como [CPF DO PROPRIETÁRIO 1]. Depois você confere os nomes aqui.';
  if (cvImpZero(r)) { const n = varsDoTexto(r.dados.conteudo).length; return `📁 <b>${esc(r.det.arquivo.nome)}</b> · ${n ? `${n} campo(s) escrito(s) no texto` : 'nenhum campo encontrado'}`; }
  const g = cvGruposRevisao(r.det);
  return `📁 <b>${esc(r.det.arquivo.nome)}</b> · ${g.total} campo(s) · ${g.preenchidos.length} preenchido(s) · ${g.brancos.length} em branco${g.confirmar.length ? ` · <b class="cv-falta-txt">${g.confirmar.length} precisa(m) de confirmação</b>` : ''}${r.det.ignoradas.caixas ? ` · ${r.det.ignoradas.caixas} caixa(s) [ ] ignorada(s)` : ''}${r.det.ignoradas.emailsFixos.length ? ` · e-mail fixo preservado: ${esc(r.det.ignoradas.emailsFixos.join(', '))}` : ''}`;
}
// limpeza de texto de IA (js/6) sem estragar lacunas: "__texto__" (negrito do Markdown) não pode comer "_____" do Word
const cvLimparTexto = (t) => limparIA(String(t || '').replace(/_{2,}/g, (m) => '\u0001' + m.length + '\u0002')).replace(/\u0001(\d+)\u0002/g, (m, n) => '_'.repeat(Number(n)));
async function cvLerArquivo(f) {
  const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (ext === 'txt') return await f.text();
  if (ext === 'docx') return await cvLerDocx(await f.arrayBuffer());
  if (ext === 'pdf') return await cvLerPdf(await f.arrayBuffer());
  throw new Error(`o arquivo .${ext || '?'} não é aceito: envie PDF, Word (.docx) ou TXT${ext === 'doc' ? ' (o .doc antigo precisa ser salvo como .docx no Word)' : ''}`);
}
async function cvImportarArquivo(f) {
  const r = S.rasc; if (!r || !r.v3 || !f) return;
  try {
    const txt = cvLimparTexto(await cvLerArquivo(f)); if (!txt.trim()) throw new Error('o arquivo está vazio');
    cvAplicarImportacao(txt, { nome: f.name, tamanho: f.size });
  } catch (e) { r.erros.imp = (e.soImagem || e.semTexto ? '📄 Não dá para importar: ' : 'Não foi possível ler o arquivo: ') + e.message + '.'; salvarTela(); render(); }
}
// antes = o campo 5 antes da primeira importação (o LIMPAR volta para ele); texto colado conta como importado
function cvAplicarImportacao(txt, arquivo, antes) {
  const r = S.rasc; const det = cvDetectarImportacao(txt);
  r.det = { ...det, valores: { ...det.valores }, valoresDoc: { ...det.valores }, original: txt, arquivo, antes: r.det ? r.det.antes : antes !== undefined ? antes : r.dados.conteudo, base: det.conteudo, revisado: 0 };
  r.dados.conteudo = det.conteudo; delete r.erros.imp; delete r.erros.conteudo;
  salvarTela(); render();
  if (cvImpZero(r)) { toast(`${arquivo.nome}: texto importado, mas nenhum campo encontrado. Veja o aviso.`); return; }
  const g = cvGruposRevisao(r.det);
  toast(`${arquivo.nome}: ${g.total} campo(s), ${g.preenchidos.length} preenchido(s), ${g.brancos.length} em branco${g.confirmar.length ? `, ${g.confirmar.length} precisa(m) de confirmação` : ''}. Revise abaixo dos botões.`);
}
function cvImportarTexto() {
  const r = S.rasc; if (!r || !r.v3) return; const txt = r.dados.conteudo;
  if (!txt.trim()) { r.erros.imp = 'Para IMPORTAR TEXTO, cole primeiro o texto do contrato no campo 5 (logo abaixo). Para um arquivo, use ENVIAR ARQUIVO.'; render(); return; }
  cvAplicarImportacao(cvLimparTexto(txt), { nome: CV_IMP_COLADO, tamanho: txt.length }, '');
}
// alterações feitas depois da importação: texto do campo 5 editado ou variáveis revisadas (renomeadas/confirmadas)
const cvImpValMudou = (r) => JSON.stringify(r.det.valores || {}) !== JSON.stringify(r.det.valoresDoc || {});
const cvImpAlterado = (r) => !!(r && r.det && (r.det.revisado || cvImpValMudou(r) || (r.det.base !== undefined && r.dados.conteudo !== r.det.base)));
let CV_TROCA_OK = false;
function cvAvisoTroca() {
  const r = S.rasc; const ed = r.det.base !== undefined && r.dados.conteudo !== r.det.base; const rv = r.det.revisado || 0; const dg = cvImpValMudou(r) ? 1 : 0;
  modal('Trocar o arquivo?', `<p class="mp">Você já mexeu nesta importação de <b>${esc(r.det.arquivo.nome)}</b>:</p><ul class="cv-lista">${ed ? '<li>editou o texto do campo 5</li>' : ''}${rv ? `<li>revisou ${rv} variável(is) (nome trocado ou confirmado)</li>` : ''}${dg ? '<li>preencheu ou mudou valores na revisão</li>' : ''}</ul>
    <p class="mp">Se escolher outro arquivo, <b>essas alterações serão substituídas</b> pelo conteúdo do novo arquivo. Módulo, título e resumo ficam como estão.</p>`,
    [{ n: '📁 Escolher outro arquivo', cls: 'verm', fn: () => { fecharModal(); CV_TROCA_OK = true; const i = document.getElementById('cv-imp-arq'); if (i) i.click(); CV_TROCA_OK = false; return false; } }], 'Manter o que fiz');
}
function cvLimparImportacao() {
  const r = S.rasc; if (!r || !r.v3) return;
  if (r.det) r.dados.conteudo = r.det.antes || '';
  r.det = null; delete r.erros.imp; salvarTela(); render();
  toast('Importação limpa: texto importado, arquivo e sugestões removidos. Os campos 1 a 4 ficaram como estavam.');
}
// renomear uma sugestão: troca todas as ocorrências no campo 5; nome que já existe liga os dois marcadores
// confirmar uma sugestão "a conferir" sem trocar o nome
function cvConfirmarSug(n) {
  const r = S.rasc; const v = r && r.det && r.det.detectadas[n]; if (!v) return;
  v.conferir = ''; v.confirmado = true; r.det.revisado = (r.det.revisado || 0) + 1; salvarTela(); render(); toast(`${cvRotuloClaro(n)} confirmado.`);
}
// confirmar no contrato já salvo (tela VARIÁVEIS): registra no histórico, sem criar versão
function cvConfirmarSalva(cod, n) {
  const c = ctrPorCod(cod); const dt = c && cvDet(dadosAtuais(c), n); if (!dt) return;
  dt.conferir = ''; dt.confirmado = true; c.eventos.push({ em: agoraTxt(), por: ADM_NOME, txt: `Variável [${n}] conferida e confirmada.` }); gravarDB(); render(); toast(`[${n}] confirmada.`);
}
function cvRenomear(de, para, el) {
  const r = S.rasc; if (!r || !r.det || !r.det.detectadas[de]) return;
  para = String(para || '').replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!para || para === de) { if (el) el.value = de; return; }
  r.dados.conteudo = r.dados.conteudo.split('[' + de + ']').join('[' + para + ']');
  const v = r.det.detectadas[de]; const ja = r.det.detectadas[para]; const novo = {};
  Object.entries(r.det.detectadas).forEach(([k, x]) => {
    if (k === de) { if (!ja) novo[para] = { ...v, conferir: '' }; return; }
    if (k === para) { novo[k] = { ...x, originais: [...new Set([...x.originais, ...v.originais])], vezes: x.vezes + v.vezes, conferir: '', lacuna: x.lacuna && v.lacuna }; return; }
    novo[k] = x; });
  r.det.detectadas = novo; r.det.revisado = (r.det.revisado || 0) + 1; salvarTela(); render();
  toast(ja ? `[${de}] ligado a [${para}]: as ocorrências viraram a mesma variável.` : `[${de}] agora é [${para}] em todo o texto.`);
}
function cvValidar() {
  const d = S.rasc.dados; const e = {};
  if (!d.modulo) e.modulo = 'Escolha o módulo.';
  if (!d.titulo.trim()) e.titulo = 'Digite o nome do contrato.';
  if (!d.resumo.trim()) e.resumo = 'Digite o resumo do assunto.';
  if (!d.conteudo.trim()) e.conteudo = 'Digite o conteúdo do contrato.';
  S.rasc.erros = e; return !Object.keys(e).length;
}
// dados que serão gravados: na edição parte da versão atual (preserva o que já existia); no novo, do cadastro vazio
function cvDadosParaGravar() {
  const r = S.rasc; const base = r.modo === 'editar' ? copia(dadosAtuais(ctrPorCod(r.cod))) : { ...dadosVazios(), varsExtras: [] };
  const imp = r.det ? { detectadas: r.det.detectadas, ignoradas: r.det.ignoradas, original: r.det.original, anexo: r.det.arquivo } : {};
  return { ...base, ...imp, modulo: r.dados.modulo, titulo: r.dados.titulo.trim(), resumo: r.dados.resumo.trim(), conteudo: r.dados.conteudo };
}
// 22/12/2026 · SALVAR CONTRATO: com os campos obrigatórios (1, 2, 4 e 5) preenchidos, grava o modelo com status CADASTRADO e volta
// para Todos os contratos. As variáveis de cada cliente (e-mails incluídos) podem ficar em branco: não interrompem o salvamento;
// a falta de e-mail só bloqueia o envio para assinatura, que continua sendo uma ação separada.
function cvSalvar(semCamposOk) {
  if (!cvValidar()) { render(); setTimeout(() => { const el = document.querySelector('.tem-erro .inp'); if (el) el.focus(); }, 0); return; }
  if (!semCamposOk && cvImpSemCampos(S.rasc)) { cvConfirmarSemCampos(); return; }
  const dados = cvDadosParaGravar();
  const r = S.rasc; const ed = r.modo === 'editar';
  const c = gravarContrato({ cod: ed ? r.cod : '', dados, motivo: ed ? 'Edição' : r.det ? `Importado de ${r.det.arquivo.nome}` : 'Criação', origem: !ed && r.det ? 'IMPORTADO' : undefined, status: 'CADASTRADO' });
  if (r.det && r.det.valores) Object.keys(r.det.detectadas).forEach((n) => { if (dados.conteudo.includes('[' + n + ']') && (r.det.valores[n] !== undefined || (r.det.valoresDoc || {})[n] !== undefined || cvValores(c.cod)[n] !== undefined)) cvGuardarValor(c.cod, n, r.det.valores[n] || ''); });
  fecharModal(); S.rasc = null; S.destaque = c.cod; S.view = { t: 's-todos' }; salvarTela(); render(); window.scrollTo(0, 0);
  toast(`Contrato salvo · Nº ${c.cod}${ed ? ' · versão ' + versaoAtual(c).versao : ''} · status ${c.status === 'CADASTRADO' ? 'Cadastrado' : c.status}.${cvConferir(dados).length ? ` ${cvConferir(dados).length} variável(is) a conferir em VARIÁVEIS.` : ''}${cvFaltaEmail(dados) ? ' Complete os e-mails das partes em VARIÁVEIS.' : ''}`);
}
const cvCaixa = (t, cor, corpo, bts) => `<div class="cv-caixa ${cor}" role="dialog" aria-modal="true" aria-label="${esc(t)}"><div class="cv-caixa-top">${esc(t)}<button class="cv-caixa-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div><div class="cv-caixa-corpo">${corpo}</div><div class="cv-caixa-pe">${bts}</div></div>`;
function cvFicha(cod, d, c, vals) {
  const cheios = vals ? cvCheios(vals) : {}; const temVal = Object.keys(cheios).length > 0;
  return `<div class="cv-ficha"><div class="cv-ficha-top"><b>CONTRATO Nº ${esc(cod)}</b><span>${esc(d.modulo || '—')}</span>${c ? `<span>versão ${versaoAtual(c).versao}</span>` : '<span>ainda não salvo</span>'}</div>
    <h4>${esc(d.titulo || 'sem título')}</h4>
    <p class="cv-ficha-res"><small>Resumo</small>${d.resumo ? esc(d.resumo) : '<i>— cadastrado antes do campo Resumo (tarefa anterior)</i>'}</p>
    ${d.planilha ? `<p class="cv-origem">📊 Planilha de contratos · linha ${esc(d.planilha.linha)} · ${esc(d.planilha.tipo)} / ${esc(d.planilha.moduloPlanilha)} · 📄 ${esc(d.anexo ? d.anexo.nome : '')}${cvLinkSeguro(d.planilha.link) ? ` · <a href="${esc(cvLinkSeguro(d.planilha.link))}" target="_blank" rel="noopener noreferrer">abrir o documento original</a>` : ''}</p>${d.planilha.aviso ? `<p class="cv-origem cv-falta-txt">⚠ ${esc(d.planilha.aviso)}</p>` : ''}${d.planilha.nota ? `<p class="cv-origem">✔ ${esc(d.planilha.nota)}</p>` : ''}` : ''}
    ${temVal ? `<p class="cv-mini">✔ ${Object.keys(cheios).length} valor(es) ${c ? 'salvo(s) em VARIÁVEIS' : 'digitado(s) na revisão'} aparecem no texto; campos vazios mostram o marcador.</p>` : ''}<div class="cv-texto">${(temVal ? cvPreenchido(d.conteudo, cheios, true) : cvRealce(d.conteudo)) || '<i>sem conteúdo</i>'}</div>
    ${d.original ? `<details class="cv-orig"><summary>Texto original do documento (marcadores como vieram, antes de ganharem nome)</summary><div class="cv-texto">${cvRealce(d.original)}</div></details>`
      : (d.planilha && d.planilha.semOriginal ? `<details class="cv-orig" open><summary>Texto original do documento</summary><p class="cv-mini">A cópia integral do PDF não fica na prévia. O original continua no Drive${cvLinkSeguro(d.planilha.link) ? `: <a href="${esc(cvLinkSeguro(d.planilha.link))}" target="_blank" rel="noopener noreferrer">abrir o documento original no Drive</a>` : '.'}</p></details>` : '')}</div>`;
}
function cvPrevia() {
  const r = S.rasc; const d = r.dados; S.pop = { t: 'cv-previa' };
  popup(cvCaixa('👁️ PRÉ-VISUALIZAR CONTRATO', 'azul', cvFicha(r.modo === 'editar' ? r.cod : proximoCodigo(), d, null, { ...(r.modo === 'editar' ? cvValores(r.cod) : {}), ...((r.det && r.det.valores) || {}) }) + '<p class="cv-mini">As variáveis aparecem marcadas. No envio, cada uma é trocada pelo dado do cadastro de origem.</p>',
    '<button class="btn navy" data-act="pop-fechar">FECHAR</button>'), 'cv-pop');
}

// ----- 2 · TODOS OS CONTRATOS e 3 · POR MÓDULO: grid padrão MÓDULO · TÍTULO · Nº CONTRATO · ABRIR · EDITAR · SAIR -----
function cvGrid(cods, vazio) {
  const linhas = cods.map((cod) => {
    const c = ctrPorCod(cod); const d = dadosAtuais(c);
    return `<tr class="${S.destaque === cod ? 'nova' : ''} ${c.retirado ? 'cv-ret' : ''}">
      <td data-r="Módulo">${esc(d.modulo || '—')}</td>
      <td data-r="Título"><span class="g-nome">${esc(d.titulo || 'sem título')}</span>${cvFaltaEmail(d) ? '<span class="cv-tag-falta" title="' + esc(CV_ALERTA_EMAIL) + '">⚠ sem e-mail das partes</span>' : ''}<span class="cv-tag-rasc${c.status === 'CADASTRADO' ? ' cv-tag-cad' : ''}" title="${esc((STATUS[c.status] || ['', ''])[1])}">${c.status === 'CADASTRADO' ? 'Cadastrado' : esc(c.status)}${d.detectadas ? ` · ${varsDoTexto(d.conteudo).length} variáveis${cvConferir(d).length ? ` · ${cvConferir(d).length} a conferir` : ''}` : ''}</span>${c.retirado ? `<span class="cv-tag-ret">fora do grid desde ${esc(c.retirado.em)}</span>` : ''}</td>
      <td data-r="Nº contrato"><b class="g-cod">${cod}</b></td>
      <td><div class="g-acoes">${c.retirado ? `<button class="g-bt" data-act="cv-devolver" data-cod="${cod}"><span aria-hidden="true">↩</span>Devolver</button>` : `
        <button class="g-bt abrir" data-act="cv-abrir" data-cod="${cod}"><span aria-hidden="true">📂</span>Abrir</button>
        <button class="g-bt" data-act="cv-editar" data-cod="${cod}"><span aria-hidden="true">✏️</span>Editar</button>
        <button class="g-bt" data-act="cv-sair" data-cod="${cod}" title="Tira o contrato do grid. Nada é apagado: versões e histórico ficam guardados."><span aria-hidden="true">✖</span>Sair</button>`}</div></td></tr>`;
  }).join('');
  return `<div class="tabwrap"><table class="g-tab cv-tab"><thead><tr><th>MÓDULO</th><th>TÍTULO</th><th>Nº CONTRATO</th><th class="g-th-acoes">AÇÕES</th></tr></thead>
    <tbody>${linhas || `<tr><td colspan="4" class="vazio-t">${vazio}</td></tr>`}</tbody></table></div>`;
}
function cvRetiradosBt(n) { return n ? `<button class="link cv-ret-bt" data-act="cv-ret-ver">${S.cvRet ? 'Esconder' : 'Mostrar'} os ${n} contrato(s) fora do grid</button>` : ''; }
function cvTodosHTML() {
  const ret = cvCods(true).length - cvCods().length;
  // 22/12/2026 · do maior número para o menor (0025 → 0024 → 0023): o contrato recém-criado fica na primeira linha
  return cvPagina('s-todos', '📚', 'TODOS OS CONTRATOS', 'Mais recentes primeiro',
    `${cvGrid(cvCodsRecentes(S.cvRet), 'Nenhum contrato cadastrado.')}
    <div class="cv-linha">${cvRetiradosBt(ret)}</div>
    ${cvPlanilhaHTML()}
    <div class="cv-bts"><button class="btn navy" data-act="cv-ir" data-v="s-cad"><span aria-hidden="true">📄</span> CADASTRAR CONTRATO</button></div>`);
}
// link da planilha do Armando, o que entrou e o que ficou pendente (com o motivo)
function cvPlanilhaHTML() {
  const pl = DB.cv && DB.cv.planilha; const url = typeof CV_PLANILHA_URL !== 'undefined' ? CV_PLANILHA_URL : '';
  if (!url) return '';
  const entrou = pl ? pl.cods.filter((k) => DB.ctrs[k]) : []; const pend = pl ? pl.pendentes : [];
  return `<div class="cv-planilha"><div class="cv-planilha-top"><a class="btn contorno cv-pl-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">📊</span> Planilha de contratos</a>
    <span class="cv-mini">Carga da planilha do Armando: <b>${entrou.length}</b> modelo(s) cadastrado(s) como RASCUNHO (Nº ${entrou[0] || '—'} a ${entrou[entrou.length - 1] || '—'})${pend.length ? ` · <b>${pend.length}</b> pendente(s)` : ''} · vínculo das variáveis com as tabelas do Diego pendente</span></div>
    ${pend.length ? `<details class="cv-pend"><summary>Ver os ${pend.length} modelo(s) pendente(s) e o motivo</summary><div class="tabwrap"><table class="g-tab cv-tab"><thead><tr><th>LINHA</th><th>MODELO</th><th>MÓDULO</th><th>MOTIVO</th></tr></thead><tbody>
      ${pend.map((p) => `<tr><td data-r="Linha">${esc(p.linha)}</td><td data-r="Modelo">${esc(p.titulo)}</td><td data-r="Módulo">${esc(p.modulo)}</td><td data-r="Motivo">${esc(p.motivo)}${cvLinkSeguro(p.link) ? ` · <a href="${esc(cvLinkSeguro(p.link))}" target="_blank" rel="noopener noreferrer">link</a>` : ''}</td></tr>`).join('')}
    </tbody></table></div></details>` : ''}</div>`;
}
function cvModHTML() {
  const mod = S.view.modulo || '';
  const conta = (m) => cvCods().filter((k) => dadosAtuais(DB.ctrs[k]).modulo === m).length;
  const mods = MODULOS.slice().sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const cods = mod ? cvCods(S.cvRet).filter((k) => dadosAtuais(DB.ctrs[k]).modulo === mod) : [];
  return cvPagina('s-mod', '🗂️', 'CONTRATOS POR MÓDULO', 'Escolha o módulo e aparece o grid padrão só com os contratos daquele módulo',
    `<label class="f-campo cv-mod-sel"><span class="f-rot">Módulo</span><select class="inp" id="cv-pm"><option value="">Escolha o módulo</option>${mods.map((m) => `<option value="${esc(m)}" ${m === mod ? 'selected' : ''}>${esc(m)} (${conta(m)})</option>`).join('')}</select></label>
    ${mod ? cvGrid(cods, 'Nenhum contrato neste módulo.') : '<p class="cv-vazio">Escolha um módulo para ver os contratos.</p>'}
    ${mod ? `<div class="cv-linha">${cvRetiradosBt(cvCods(true).filter((k) => DB.ctrs[k].retirado && dadosAtuais(DB.ctrs[k]).modulo === mod).length)}</div>` : ''}
    <div class="cv-bts">${cvVoltar()}</div>`);
}
function cvAbrir(cod) {
  const c = ctrPorCod(cod); if (!c) return; const d = dadosAtuais(c); const v = versaoAtual(c);
  S.pop = { t: 'cv-abrir' };
  const vs = cvVarsDe(d);
  popup(cvCaixa(`📂 CONTRATO Nº ${cod}`, 'azul', `${cvFicha(cod, d, c, cvValores(cod))}
    <p class="cv-mini">Versão ${v.versao} · ${esc(v.motivo)} por ${esc(v.por)} em ${esc(v.em)} · cadastrado em ${esc(c.data_cadastro)}</p>
    <div class="cv-mini"><b>${vs.length} variável(is):</b> ${vs.map((n) => `<mark class="cv-v ${cvEhEmail(n) ? 'email' : ''} ${cvDet(d, n) && cvDet(d, n).conferir ? 'conf' : ''}">[${esc(n)}]</mark>`).join(' ') || '—'}</div>
    ${cvConferir(d).length ? `<p class="cv-mini cv-falta-txt">⚠ ${cvConferir(d).length} variável(is) a conferir (nome sugerido pelo contexto) · veja em VARIÁVEIS.</p>` : ''}
    ${cvFaltaEmail(d) ? `<div class="cv-aviso-verm"><b>ATENÇÃO:</b> ${esc(CV_ALERTA_EMAIL)}</div>` : ''}`,
    `<button class="btn contorno" data-act="cv-ir" data-v="s-vars" data-cod="${cod}">🔤 Variáveis</button><button class="btn contorno" data-act="cv-ir" data-v="s-ass" data-cod="${cod}">✍️ Assinatura</button><button class="btn contorno" data-act="cv-ir" data-v="s-ver" data-cod="${cod}">🕓 Histórico</button><button class="btn navy" data-act="pop-fechar">FECHAR</button>`), 'cv-pop');
}
function cvPedirEdicao(cod) {
  S.pop = { t: 'cv-editar' };
  popup(cvCaixa('✏️ EDITAR CONTRATO · ATENÇÃO', 'azul', CV_ALERTA_EDITAR, `<button class="btn contorno" data-act="pop-fechar">✖ CANCELAR</button><button class="btn navy" data-act="cv-editar-ok" data-cod="${cod}">✏️ CONTINUAR EDITANDO</button>`));
}

// ----- seletor módulo · título · número (Variáveis e Assinatura digital) -----
function cvSeletor(cod) {
  const d = dadosAtuais(ctrPorCod(cod)); const lista = cvCods();
  const mods = [...new Set(lista.map((k) => dadosAtuais(DB.ctrs[k]).modulo || '—'))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const doMod = lista.filter((k) => (dadosAtuais(DB.ctrs[k]).modulo || '—') === (d.modulo || '—'));
  return `<div class="cv-sel3">
    <label class="f-campo"><span class="f-rot">Módulo</span><select class="inp" id="cv-s-mod">${mods.map((m) => `<option ${m === (d.modulo || '—') ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
    <label class="f-campo"><span class="f-rot">Título</span><select class="inp" id="cv-s-cod">${doMod.map((k) => `<option value="${k}" ${k === cod ? 'selected' : ''}>${esc(dadosAtuais(DB.ctrs[k]).titulo || 'sem título')}</option>`).join('')}</select></label>
    <label class="f-campo"><span class="f-rot">Nº contrato</span><select class="inp" id="cv-s-num">${lista.map((k) => `<option ${k === cod ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>`;
}
const cvValido = (k) => !!(k && DB.ctrs[k] && !DB.ctrs[k].retirado);
// contrato da tela: o escolhido no seletor; senão o último salvo/destacado; senão o primeiro com e-mails completos
const cvCodDaTela = () => [S.view.cod, S.destaque].find(cvValido) || cvCodPadrao();

// ----- 4 · VARIÁVEIS -----
function cvVarsHTML() {
  const cod = cvCodDaTela(); if (!cod) return cvPagina('s-vars', '🔤', 'VARIÁVEIS DO CONTRATO', '', '<p class="cv-vazio">Nenhum contrato no grid.</p>');
  S.view.cod = cod; const d = dadosAtuais(ctrPorCod(cod)); const vs = cvVarsDe(d); const partes = cvPartes(d); const faltas = partes.filter((p) => !p.email);
  const vals = cvValores(cod);
  const cards = vs.slice().sort((a, b) => ((cvDet(d, b) || {}).conferir ? 1 : 0) - ((cvDet(d, a) || {}).conferir ? 1 : 0)).map((n) => { const dt = cvDet(d, n);
    return `<div class="cv-var ${cvEhEmail(n) ? 'email' : ''} ${dt && dt.conferir ? 'conf' : ''}"><b>[${esc(n)}]</b><small>${esc(cvDescVar(n, d.modulo))}</small>${dt ? `<small class="cv-var-de">no documento: ${dt.originais.map((x) => esc(cvOrigTxt(dt, x))).join(' ')}${dt.vezes > 1 ? ` · ${dt.vezes}×` : ''}</small>${dt.contexto ? `<small class="cv-var-de cv-var-ctx">trecho: …${esc(dt.contexto)}</small>` : ''}` : ''}
      <label class="cv-var-val"><span>Valor</span><input class="inp" data-cvval="${esc(n)}" data-cod="${cod}" value="${esc(vals[n] || '')}" maxlength="200" placeholder="vazio · a prévia mostra o marcador"></label>${dt ? `
      <span class="cv-var-st">${dt.conferir ? `<span class="cv-st conf">⚠ conferir · ${esc(dt.conferir)}</span><button type="button" class="g-bt" data-act="cv-var-conf" data-cod="${cod}" data-n="${esc(n)}">✔ Confirmar</button>` : ''}<span class="cv-st pend">⏳ vínculo pendente · tabelas do Diego</span></span>` : ''}</div>`; }).join('')
    + cvCalculadas(d).map(([n, b]) => `<div class="cv-var calc"><b>[${esc(n)}]</b><small>calculada automaticamente a partir de [${esc(b)}] · não precisa preencher</small></div>`).join('')
    + faltas.map((p) => `<div class="cv-var falta"><b>[${esc(p.sugestao)}]</b><small>falta · e-mail de ${esc(p.parte)} · obrigatório para o D4Sign</small><button class="g-bt" data-act="cv-var-add" data-cod="${cod}" data-nome="${esc(p.sugestao)}">+ Incluir</button></div>`).join('');
  return cvPagina('s-vars', '🔤', 'VARIÁVEIS DO CONTRATO', 'Escolha módulo, título e número · aparecem todas as variáveis necessárias',
    `${cvSeletor(cod)}
    <p class="cv-sub"><b>${vs.length} variáveis deste contrato</b>${partes.length ? ` · partes: ${partes.map((p) => esc(p.parte)).join(', ')}` : ''}</p>
    ${cvDetResumoHTML(d, vs)}
    ${!partes.length ? `<div class="cv-aviso-verm"><b>ATENÇÃO:</b> ${esc(CV_ALERTA_EMAIL)} Nenhuma parte foi reconhecida nas variáveis: inclua o e-mail de cada parte, por exemplo [${esc((cvTabela(d.modulo).find((x) => cvEhEmail(x[0])) || ['E-MAIL DO CLIENTE'])[0])}].</div>` : faltas.length ? `<div class="cv-aviso-verm"><b>ATENÇÃO:</b> ${esc(CV_ALERTA_EMAIL)}</div>` : ''}
    ${vs.length ? `<button type="button" class="link cv-so-estreito cv-val-ir" data-act="cv-val-prev">👁️ Ver a prévia com os valores (abaixo das variáveis)</button>` : ''}
    <div class="cv-vals"><div class="cv-vars">${cards || '<p class="cv-vazio">Este contrato ainda não tem variáveis.</p>'}</div>
      ${vs.length ? `<div class="cv-vals-prev" id="cv-val-prev"><div class="cv-vals-top"><b>👁️ PRÉVIA COM OS VALORES</b><span class="cv-mini" id="cv-val-salvo">${cvSalvoTxt(cod)}</span></div>
        <div class="cv-texto cv-vals-txt" id="cv-val-txt" aria-live="polite">${cvPreenchido(d.conteudo, cvCheios(vals), true)}</div></div>` : ''}</div>
    <div class="cv-nota"><b>⚠️ IMPORTANTE · VARIÁVEIS VÊM DO MÓDULO DE TABELAS DO DIEGO</b><p>Nesta prévia, as variáveis usam <b>dados de demonstração</b>. Os dados reais virão do módulo de tabelas.</p></div>
    <div class="cv-bts">${cvVoltar()}<button class="btn contorno" data-act="cv-teste" data-cod="${cod}" ${vs.length ? '' : 'disabled'}><span aria-hidden="true">🧪</span> TESTAR PREENCHIMENTO</button><button class="btn navy" data-act="cv-var-nova" data-cod="${cod}"><span aria-hidden="true">＋</span> NOVA VARIÁVEL</button></div>`);
}
// valores digitados em VARIÁVEIS: ficam no rascunho do contrato (DB.cv.valores[cod]); vazio = a prévia volta ao marcador
const cvValores = (cod) => { DB.cv.valores = DB.cv.valores || {}; return DB.cv.valores[cod] || {}; };
const cvCheios = (vals) => Object.fromEntries(Object.entries(vals).filter(([, v]) => String(v).trim()));
const cvSalvoTxt = (cod) => { const em = DB.cv.valoresEm && DB.cv.valoresEm[cod]; return em ? `💾 Rascunho salvo em ${esc(em)}` : 'Os valores são salvos no rascunho enquanto você digita.'; };
function cvGuardarValor(cod, nome, valor) {
  DB.cv.valores = DB.cv.valores || {}; DB.cv.valoresEm = DB.cv.valoresEm || {};
  const vals = DB.cv.valores[cod] = DB.cv.valores[cod] || {};
  if (String(valor).trim()) vals[nome] = valor; else delete vals[nome];
  DB.cv.valoresEm[cod] = agoraTxt(); gravarDB();
  const campo = document.querySelector(`[data-cvval="${CSS.escape(nome)}"]`);
  if (campo && cvEhEmail(nome)) { const ruim = !!String(valor).trim() && !CV_RX_EMAIL.test(String(valor).trim()); campo.setAttribute('aria-invalid', ruim ? 'true' : 'false'); campo.title = ruim ? 'E-mail inválido: o envio para assinatura fica bloqueado' : ''; }
  const t = document.getElementById('cv-val-txt'); if (t) t.innerHTML = cvPreenchido(dadosAtuais(ctrPorCod(cod)).conteudo, cvCheios(vals), true);
  const s = document.getElementById('cv-val-salvo'); if (s) s.innerHTML = cvSalvoTxt(cod);
}
// resumo da importação: o que foi detectado, ignorado e o que falta para sair do rascunho
function cvDetResumoHTML(d, vs) {
  if (!d.detectadas) return '';
  const conf = cvConferir(d); const ig = d.ignoradas || { caixas: 0, emailsFixos: [] };
  const poucas = vs.length < 3;
  return `<div class="cv-det"><b>🔎 Variáveis detectadas na importação${d.planilha ? ` · planilha, linha ${esc(d.planilha.linha)}` : ''}</b>
    <ul><li>${vs.length} variável(is) com nome pelo contexto (ex.: [E-mail] do locador e do locatário viram variáveis diferentes).</li>
      ${ig.caixas ? `<li>${ig.caixas} caixa(s) de marcar [ ] ignorada(s): ficam no texto como estão.</li>` : ''}
      ${ig.emailsFixos.length ? `<li>E-mail fixo preservado (não é variável): ${esc(ig.emailsFixos.join(', '))}.</li>` : ''}
      <li>${conf.length ? `<b class="cv-falta-txt">${conf.length} a conferir</b>: o contexto não bastou para dar um nome seguro (marcadas em vermelho).` : 'Nenhuma variável ambígua.'}</li>
      <li><b>Vínculo com as tabelas do Diego: pendente em todas</b> (módulo de tabelas ainda não entregue). Os modelos da planilha ficam como <b>RASCUNHO</b>; o contrato salvo pela ADM fica como <b>CADASTRADO</b>.</li>
      ${d.planilha && d.planilha.aviso ? `<li><b class="cv-falta-txt">⚠ ${esc(d.planilha.aviso)}</b></li>` : ''}
      ${poucas ? '<li><b class="cv-falta-txt">Quase sem marcadores [ ]:</b> o documento parece preenchido com dados de exemplo. Precisa do modelo em branco ou de marcar as variáveis.</li>' : ''}</ul></div>`;
}
// ----- teste de preenchimento com dados FICTÍCIOS (nada é salvo nem enviado; D4Sign segue simulado) -----
// emReais: o marcador vem logo depois de "R$" no texto (então é valor em reais, nunca percentual: evita "R$ 6%").
// Partes numeradas (CORRETOR 1, 2, 3; TESTEMUNHA 1, 2) ganham nome, CRECI e e-mail diferentes, para conferir cada campo.
const CV_EX_VALORES = [[/TAXA/, '750,00'], [/VENDA ANUNCIAD/, '250.000,00'], [/PROPOST/, '195.000,00'], [/SINAL/, '5.000,00'], [/SALDO/, '190.000,00'],
  [/AVALIACAO/, '240.000,00'], [/LUCRO/, '6.750,00'], [/FINANCIAMENTO/, '184.000,00'], [/COMISSAO/, '12.000,00'], [/ARMARIO/, '2.000,00'],
  [/ALUGUEL/, '2.500,00'], [/CONDOMINIO/, '650,00']];
function cvExemplo(n, emReais) {
  const t = cvNorm(n); const pm = t.match(/\b(LOCADOR|LOCATARIO|VENDEDOR|COMPRADOR|FIADOR|CORRETOR|TESTEMUNHA|LIDER|CORRESPONDENTE|PAGADOR|RECEBEDOR|NOTIFICANTE|NOTIFICADO|PARCEIRO)\b(?: (\d))?/) || [];
  const parte = pm[1] || ''; const num = Number(pm[2] || 0);
  const nomes = { LOCADOR: 'Roberto Fictício Lima', LOCATARIO: 'Ana Exemplo Souza', VENDEDOR: 'Carlos Teste Moura', COMPRADOR: 'Beatriz Modelo Reis', FIADOR: 'Jorge Exemplo Prado',
    CORRETOR: 'Paula Fictícia Nunes', TESTEMUNHA: 'Lucas Teste Alves', LIDER: 'Renata Exemplo Dias', CORRESPONDENTE: 'Marcos Fictício Rocha', PAGADOR: 'Ana Exemplo Souza',
    RECEBEDOR: 'Roberto Fictício Lima', NOTIFICANTE: 'Love Sale (exemplo)', NOTIFICADO: 'Ana Exemplo Souza', PARCEIRO: 'Paula Fictícia Nunes' };
  const numerados = { CORRETOR: ['Paula Fictícia Nunes', 'Rafael Exemplo Costa', 'Marina Teste Lopes'], TESTEMUNHA: ['Lucas Teste Alves', 'Clara Exemplo Pinto'] };
  const nomeDaParte = (numerados[parte] && num && numerados[parte][num - 1]) || nomes[parte];
  if (/E ?MAIL/.test(t)) return (parte || 'parte').toLowerCase() + (num || '') + '.ficticio@exemplo.com';
  if (/CPF ?CNPJ|\bCPF\b/.test(t)) return '123.456.789-09';
  if (/CNPJ/.test(t)) return '12.345.678/0001-90';
  if (/\bRG\b/.test(t)) return '12.345.678-9';
  if (/CRECI/.test(t)) return num ? '00000' + num + '-F' : '000000-F';
  if (emReais && !/EXTENSO/.test(t)) return (CV_EX_VALORES.find(([rx]) => rx.test(t)) || [, '2.000,00'])[1];
  if (/TELEFONE/.test(t)) return '(13) 99999-0000';
  if (/NACIONALIDADE/.test(t)) return 'brasileira';
  if (/ESTADO CIVIL/.test(t)) return 'casado(a)';
  if (/PROFISSAO/.test(t)) return 'engenheiro(a)';
  if (/SOBRENOME/.test(t)) return 'Exemplo';
  if (/NOME|TITULAR|QUALIFICACAO/.test(t)) return nomeDaParte || 'Nome Fictício';
  if (/ENDERECO|DESCRICAO/.test(t)) return 'Rua Fictícia, 100 · Centro · São Vicente/SP';
  if (/MATRICULA/.test(t)) return '12.345';
  if (/IPTU/.test(t)) return '000.000.000.000';
  if (/COMARCA|CARTORIO|FORO|CIDADE/.test(t)) return 'São Vicente/SP';
  if (/AGENCIA/.test(t)) return '0001';
  if (/CONTA/.test(t)) return '12345-6';
  if (/PIX/.test(t)) return 'pix.ficticio@exemplo.com';
  if (/BANCO/.test(t)) return 'Banco Exemplo';
  if (/EXTENSO/.test(t)) return 'dois mil reais';
  if (/\(%\)|PERCENT|COMISSAO/.test(t)) return '6%';
  if (/^DIA\b/.test(t)) return '10';
  if (/^MES\b/.test(t)) return 'janeiro';
  if (/^ANO\b/.test(t)) return '2027';
  if (/DATA|VENCIMENTO|INICIO|TERMINO/.test(t)) return '10/01/2027';
  if (/PRAZO/.test(t)) return '30 (trinta) meses';
  if (/FORMA DE PAGAMENTO/.test(t)) return 'PIX';
  if (/INDICE/.test(t)) return 'IPCA';
  if (/VALOR|TAXA|SALDO|PRECO|SINAL|ALUGUEL|TOTAL|MULTA|IPTU|CONDOMINIO|LUCRO|RECURSOS/.test(t)) return '2.000,00';
  if (/^N |NUMERO|QUANTIDADE|PARCELA|LEITURA/.test(t)) return '1';
  return 'exemplo';
}
function cvPreenchido(texto, valores, marcarVazios) {
  return esc(texto || '').replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => { const k = n.trim();
    const b = cvBaseCalculada(k, Object.keys(valores)); if (b) { const e = cvExtensoReais(valores[b]); return `<mark class="cv-v cheio cv-calc" title="[${esc(k)}] · calculado de [${esc(b)}]">${esc(e || 'informe o valor em números')}</mark>`; }
    return k in valores ? `<mark class="cv-v cheio" title="[${esc(k)}]">${esc(valores[k] || '—')}</mark>` : marcarVazios ? `<mark class="cv-v">${m}</mark>` : m; });
}
function cvTeste(cod) {
  const d = dadosAtuais(ctrPorCod(cod)); const vs = cvVarsDe(d); const valores = {}; const txt = d.conteudo || '';
  vs.forEach((n) => { valores[n] = cvExemplo(n, txt.includes('R$ [' + n + ']')); });
  S.pop = { t: 'cv-teste', cod, valores };
  // no celular (uma coluna, js/14: max-width 760px) o contrato fica abaixo dos campos: a instrução diz onde olhar
  popup(cvCaixa(`🧪 TESTAR PREENCHIMENTO · CONTRATO Nº ${cod}`, 'azul', `<p class="cv-mini">Dados <b>fictícios</b>, só para conferir o texto preenchido. Mude qualquer campo e o contrato <span class="cv-so-largo">ao lado</span><span class="cv-so-estreito">abaixo dos campos</span> se atualiza.<b>Nada é salvo nem enviado</b>; o D4Sign continua simulado.</p>
    <div class="cv-teste"><div class="cv-teste-campos">${vs.map((n) => `<label class="f-campo"><span class="f-rot">[${esc(n)}]${cvDet(d, n) && cvDet(d, n).conferir ? ' <span class="cv-falta-txt">· conferir</span>' : ''}</span><input class="inp" data-tp="${esc(n)}" value="${esc(valores[n])}" maxlength="120"></label>`).join('')}</div>
    <div class="cv-texto cv-teste-txt" id="cv-teste-txt" aria-live="polite">${cvPreenchido(d.conteudo, valores)}</div></div>`,
    '<button class="btn navy" data-act="pop-fechar">FECHAR</button>'), 'cv-pop cv-pop-larga');
}
function cvNovaVar(cod) {
  const d = dadosAtuais(ctrPorCod(cod)); const ja = cvVarsDe(d).map(cvNorm);
  const op = cvTabela(d.modulo).filter((x) => !ja.includes(cvNorm(x[0])));
  S.pop = { t: 'cv-nova-var', cod };
  popup(cvCaixa('＋ NOVA VARIÁVEL', 'azul', `<p class="cv-mini">Contrato Nº ${esc(cod)} · ${esc(d.titulo)} · módulo ${esc(d.modulo || '—')}</p>
    <label class="f-campo"><span class="f-rot">Da tabela do módulo (demonstração)</span><select class="inp" id="cv-nv-tab"><option value="">${op.length ? 'Escolha a variável' : 'Todas as variáveis da tabela já estão no contrato'}</option>${op.map((x) => `<option value="${esc(x[0])}">[${esc(x[0])}] · ${esc(cvEhEmail(x[0]) ? 'e-mail · obrigatório D4Sign' : x[1])}</option>`).join('')}</select></label>
    <label class="f-campo"><span class="f-rot">ou digite outra variável</span><input class="inp" id="cv-nv-txt" maxlength="40" placeholder="Ex.: E-MAIL DO FIADOR"></label>
    <p class="cv-mini">Variável fora da tabela fica pendente de ligação com o módulo de tabelas do Diego.</p><div id="cv-nv-erro"></div>`,
    `<button class="btn contorno" data-act="pop-fechar">CANCELAR</button><button class="btn navy" data-act="cv-var-ok" data-cod="${cod}">INCLUIR VARIÁVEL</button>`), 'cv-pop');
}
function cvVarIncluir(cod, nome) {
  nome = String(nome || '').trim().replace(/^\[|\]$/g, '').trim();
  const erro = (t) => { const el = document.getElementById('cv-nv-erro'); if (el) el.innerHTML = `<div class="erro">${esc(t)}</div>`; else toast(t); };
  if (!nome) return erro('Escolha uma variável da tabela ou digite o nome.');
  if (/[\[\]\n]/.test(nome) || nome.length > 40) return erro('Use até 40 caracteres, sem colchetes.');
  const c = ctrPorCod(cod); const d = copia(dadosAtuais(c));
  if (cvVarsDe(d).some((n) => cvNorm(n) === cvNorm(nome))) return erro('Esta variável já está no contrato.');
  d.varsExtras = [...(d.varsExtras || []), nome];
  gravarContrato({ cod, dados: d, motivo: `Variável incluída: [${nome}]` });
  fecharModal(); render(); toast(`[${nome}] incluída no contrato ${cod} (versão ${versaoAtual(c).versao}).`);
}

// ----- 5 · ASSINATURA DIGITAL (D4Sign simulado) -----
function cvAssHTML() {
  const cod = cvCodDaTela(); if (!cod) return cvPagina('s-ass', '✍️', 'ASSINATURA DIGITAL · D4SIGN', '', '<p class="cv-vazio">Nenhum contrato no grid.</p>');
  S.view.cod = cod; const c = ctrPorCod(cod); const d = dadosAtuais(c); const partes = cvSignatarios(cod, d); const reg = DB.cv.assin[cod]; const bloq = cvBloqueiaEnvio(cod, d); const falta = bloq.length > 0;
  const st = (p) => (reg && reg.partes[p.chave]) || null;
  const linhas = partes.map((p) => { const s = st(p); const status = !p.ok ? (p.motivo === 'e-mail inválido' ? 'E-MAIL INVÁLIDO' : 'SEM E-MAIL') : s ? s.status : 'NÃO ENVIADO';
    return `<tr><td data-r="Parte">${esc(p.parte)}</td><td data-r="Nome">${p.nome ? (cvValores(cod)[p.nome] ? esc(cvValores(cod)[p.nome]) : `[${esc(p.nome)}]`) : '—'}</td><td data-r="E-mail">${p.ok ? `<b class="cv-mail-ok">${esc(p.valor)}</b>` : `<b class="cv-falta-txt">${esc(p.motivo)}${p.valor ? ` (“${esc(p.valor)}”)` : ''}</b><small class="cv-mini cv-mail-var">${p.email ? `preencha [${esc(p.email)}] em VARIÁVEIS` : `inclua [${esc(p.sugestao)}] em VARIÁVEIS`}</small>`}</td>
      <td data-r="Status D4Sign"><span class="selo ${CV_ST[status] || 'cv-selo-falta'}">${status === 'ASSINADO' ? '✅ ' : ''}${esc(status)}</span>${s && s.em && status === 'ASSINADO' ? `<small class="cv-mini"> ${esc(s.em)}</small>` : ''}</td>
      <td>${s && status === 'ENVIADO · AGUARDANDO' ? `<button class="btn-sim2" data-act="cv-ass-assinar" data-cod="${cod}" data-p="${p.chave}">✔ Simular assinatura</button>` : ''}</td></tr>`; }).join('');
  const mudou = reg && reg.versao !== versaoAtual(c).versao;
  const todas = reg && partes.length && partes.every((p) => st(p) && st(p).status === 'ASSINADO');
  return cvPagina('s-ass', '✍️', 'ASSINATURA DIGITAL · D4SIGN', 'O contrato é enviado pelo e-mail das partes · conexão com a API D4Sign',
    `${cvSeletor(cod)}
    <p class="cv-sub"><b>Partes que vão assinar · e-mail vem das variáveis</b></p>
    <div class="tabwrap"><table class="g-tab cv-tab cv-ass"><thead><tr><th>PARTE</th><th>NOME</th><th>E-MAIL</th><th>STATUS D4SIGN</th><th><span class="sr">Simulação</span></th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="5" class="vazio-t">Nenhuma parte reconhecida nas variáveis deste contrato.</td></tr>'}</tbody></table></div>
    ${falta ? `<div class="cv-aviso-verm" role="alert"><b>ENVIO BLOQUEADO:</b> cada signatário precisa de um e-mail válido preenchido. Falta para:${cvBloqueioTxt(bloq)}<button class="btn navy cv-bt-compl" data-act="cv-ir" data-v="s-vars" data-cod="${cod}">🔤 PREENCHER EM VARIÁVEIS</button> <span class="cv-mini">O contrato está salvo. Só o envio fica bloqueado.</span></div>` : ''}
    ${reg ? `<p class="cv-mini">Enviado para assinatura em ${esc(reg.em)} por ${esc(reg.por)} · versão ${reg.versao}${todas ? ' · <b>todas as partes assinaram</b>' : ''}.${mudou ? ` <b>O contrato mudou depois do envio (agora v${versaoAtual(c).versao}): envie de novo.</b>` : ''}</p>` : ''}
    <div class="sim-box"><b>SIMULAÇÃO · só nesta prévia</b><span>Nada é enviado ao D4Sign nem por e-mail. O envio real depende da integração com a API D4Sign.</span>${reg ? `<div class="sim-bts"><button class="btn-sim2" data-act="cv-ass-zerar" data-cod="${cod}">↺ Recomeçar a simulação</button></div>` : ''}</div>
    <div class="cv-bts">${cvVoltar()}<button class="btn navy ${falta ? 'cv-bloq' : ''}" data-act="cv-ass-enviar" data-cod="${cod}" ${falta ? 'aria-disabled="true"' : ''}><span aria-hidden="true">✍️</span> ${reg && !mudou ? 'REENVIAR' : 'ENVIAR'} PARA ASSINATURA</button></div>`);
}
function cvAssEnviar(cod) {
  const c = ctrPorCod(cod); const d = dadosAtuais(c);
  const bloq = cvBloqueiaEnvio(cod, d);
  if (bloq.length) {
    S.pop = { t: 'cv-sem-email-envio' };
    popup(cvCaixa('⚠️ ENVIO BLOQUEADO · FALTA E-MAIL', 'verm', `<p><b>Não dá para enviar para assinatura.</b> Cada signatário precisa de um e-mail válido, preenchido em VARIÁVEIS. Falta para:</p>${cvBloqueioTxt(bloq)}<p class="cv-mini">O contrato está salvo. Depois de preencher, volte aqui e envie.</p>`,
      `<button class="btn contorno" data-act="pop-fechar">FECHAR</button><button class="btn navy" data-act="cv-ir" data-v="s-vars" data-cod="${cod}">🔤 COMPLETAR VARIÁVEIS</button>`));
    return;
  }
  const partes = cvSignatarios(cod, d); S.pop = { t: 'cv-enviar' };
  popup(cvCaixa('✍️ ENVIAR PARA ASSINATURA', 'azul', `<p>O contrato <b>Nº ${esc(cod)} · ${esc(d.titulo)}</b> (versão ${versaoAtual(c).versao}) vai pelo e-mail de cada parte:</p>
    <ul class="cv-lista">${partes.map((p) => `<li><b>${esc(p.parte)}</b> · ${esc(p.valor)}</li>`).join('')}</ul><p class="cv-mini">SIMULAÇÃO: nada é enviado.</p>`,
    `<button class="btn contorno" data-act="pop-fechar">CANCELAR</button><button class="btn navy" data-act="cv-ass-ok" data-cod="${cod}">✍️ ENVIAR (SIMULAÇÃO)</button>`));
}
function cvAssConfirmar(cod) {
  const c = ctrPorCod(cod); const em = agoraTxt(); const partes = {};
  cvSignatarios(cod, dadosAtuais(c)).forEach((p) => { partes[p.chave] = { status: 'ENVIADO · AGUARDANDO', email: p.valor, em }; });
  DB.cv.assin[cod] = { em, por: ADM_NOME, versao: versaoAtual(c).versao, partes };
  c.eventos.push({ em, por: ADM_NOME + ' (simulação)', txt: `Enviado para assinatura digital (D4Sign simulado) · versão ${versaoAtual(c).versao}.` });
  gravarDB(); fecharModal(); render(); toast('Envio para assinatura simulado. Status: ENVIADO · AGUARDANDO.');
}

// ----- 6 · HISTÓRICO DE VERSÕES: quem alterou cada contrato e quando, com o número da versão -----
const cvData = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})\D*(\d{2})?:?(\d{2})?/); return m ? `${m[3]}${m[2]}${m[1]}${m[4] || '00'}${m[5] || '00'}` : ''; };
function cvVerHTML() {
  const filtro = S.view.cod && DB.ctrs[S.view.cod] ? S.view.cod : '';
  const linhas = [];
  cvCods(true).filter((k) => !filtro || k === filtro).forEach((k) => DB.ctrs[k].versoes.forEach((v) => linhas.push({ k, v })));
  linhas.sort((a, b) => cvData(b.v.em).localeCompare(cvData(a.v.em)) || b.k.localeCompare(a.k) || b.v.versao - a.v.versao);
  return cvPagina('s-ver', '🕓', 'HISTÓRICO DE VERSÕES', 'Quem alterou cada contrato e quando',
    `<label class="f-campo cv-mod-sel"><span class="f-rot">Contrato</span><select class="inp" id="cv-ver-f"><option value="">Todos os contratos</option>${cvCods(true).map((k) => `<option value="${k}" ${k === filtro ? 'selected' : ''}>${k} · ${esc(dadosAtuais(DB.ctrs[k]).titulo || 'sem título')}</option>`).join('')}</select></label>
    <div class="tabwrap"><table class="g-tab cv-tab"><thead><tr><th>Nº</th><th>TÍTULO</th><th>VERSÃO</th><th>ALTERADO POR</th><th>DATA</th><th class="g-th-acoes">AÇÕES</th></tr></thead><tbody>
    ${linhas.map(({ k, v }) => `<tr><td data-r="Nº"><b class="g-cod">${k}</b></td><td data-r="Título">${esc(v.dados.titulo || 'sem título')}<small class="cv-mini"> · ${esc(v.motivo)}</small></td><td data-r="Versão">v${v.versao}</td><td data-r="Alterado por">${esc(v.por)}</td><td data-r="Data">${esc(v.em)}</td>
      <td><div class="g-acoes"><button class="g-bt" data-act="nav-hist" data-cod="${k}" title="Versões, o que mudou e voltar à versão anterior (senha master)"><span aria-hidden="true">🔎</span>Detalhes</button></div></td></tr>`).join('') || '<tr><td colspan="6" class="vazio-t">Nenhuma versão.</td></tr>'}
    </tbody></table></div>
    <div class="cv-bts">${cvVoltar()}</div>`);
}

// ----- render das telas novas (chamado por render() em js/5-telas.js) -----
function cvRender(t) {
  if (t === 's-cad') { if (!S.rasc || !S.rasc.v3) S.rasc = cvNovoRasc('nova', '', {}); return cvCadHTML(); }
  if (t === 's-todos') return cvTodosHTML();
  if (t === 's-mod') return cvModHTML();
  if (t === 's-vars') return cvVarsHTML();
  if (t === 's-ass') return cvAssHTML();
  if (t === 's-ver') return cvVerHTML();
  return null;
}
function cvIr(v, cod) {
  if (v === 's-cad') { ir(null, () => cvNova()); return; }
  ir(cod ? { t: v, cod } : { t: v });
}

// ----- eventos -----
document.addEventListener('click', (ev) => {
  // trocar o arquivo depois de editar/revisar: avisa antes de abrir a escolha do arquivo
  if (!CV_TROCA_OK && ev.target.closest && ev.target.closest('.cv-imp-arq') && cvImpAlterado(S.rasc)) { ev.preventDefault(); cvAvisoTroca(); return; }
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act; const cod = el.dataset.cod;
  switch (a) {
    case 'cv-ir': cvIr(el.dataset.v, cod); break;
    case 'cv-voltar': { const ant = S.cvAnt; if (ant && ant.t !== S.view.t) { if (ant.t === 's-cad') cvIr('s-cad'); else ir(ant); } else cvIr(S.view.t === 's-todos' ? 's-cad' : 's-todos'); break; }
    case 'cv-previa': cvPrevia(); break;
    case 'cv-imp-texto': cvImportarTexto(); break;
    case 'cv-imp-outro': { const i = document.getElementById('cv-imp-arq'); if (i) i.click(); break; }
    case 'cv-imp-limpar': cvLimparImportacao(); break;
    case 'cv-rev-ok': cvConfirmarSug(el.dataset.n); break;
    case 'cv-rev-brancos': cvAlternarBrancos(el); break;
    case 'cv-var-conf': cvConfirmarSalva(cod, el.dataset.n); break;
    case 'cv-val-prev': { const p = document.getElementById('cv-val-prev'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    case 'cv-salvar': cvSalvar(); break;
    case 'cv-abrir': cvAbrir(cod); break;
    case 'cv-editar': cvPedirEdicao(cod); break;
    case 'cv-editar-ok': fecharModal(); pedirSenha({ acao: 'editar-v3', cod }); break;
    case 'cv-sair': modal(`Tirar o contrato ${cod} do grid?`, `<p class="mp">O contrato <b>${esc(cod)} · ${esc(dadosAtuais(ctrPorCod(cod)).titulo)}</b> sai do grid e das telas de Variáveis e Assinatura. <b>Nada é apagado</b>: as versões e o histórico ficam guardados, o número ${esc(cod)} nunca é reaproveitado e o contrato pode voltar ao grid.</p>`,
      [{ n: 'Sim, tirar do grid', cls: 'verm', fn: () => { const c = ctrPorCod(cod); const em = agoraTxt(); c.retirado = { em, por: ADM_NOME }; c.eventos.push({ em, por: ADM_NOME, txt: 'Contrato tirado do grid (SAIR). Nada foi apagado.' }); gravarDB(); setTimeout(() => toast(`Contrato ${cod} fora do grid. Nada foi apagado.`), 0); } }], 'Cancelar'); break;
    case 'cv-devolver': { const c = ctrPorCod(cod); c.eventos.push({ em: agoraTxt(), por: ADM_NOME, txt: 'Contrato devolvido ao grid.' }); delete c.retirado; gravarDB(); render(); toast(`Contrato ${cod} de volta ao grid.`); break; }
    case 'cv-ret-ver': S.cvRet = !S.cvRet; render(); break;
    case 'cv-var-nova': cvNovaVar(cod); break;
    case 'cv-teste': cvTeste(cod); break;
    case 'cv-var-add': cvVarIncluir(cod, el.dataset.nome); break;
    case 'cv-var-ok': cvVarIncluir(cod, mval('cv-nv-txt') || mval('cv-nv-tab')); break;
    case 'cv-ass-enviar': cvAssEnviar(cod); break;
    case 'cv-ass-ok': cvAssConfirmar(cod); break;
    case 'cv-ass-assinar': { const r = DB.cv.assin[cod]; const p = r && r.partes[el.dataset.p]; if (!p) break; p.status = 'ASSINADO'; p.em = agoraTxt();
      const c = ctrPorCod(cod); c.eventos.push({ em: p.em, por: 'D4Sign (simulação)', txt: `Assinado por ${el.dataset.p.toLowerCase()} (${p.email}).` });
      gravarDB(); render(); toast('Assinatura simulada.'); break; }
    case 'cv-ass-zerar': delete DB.cv.assin[cod]; gravarDB(); render(); toast('Simulação recomeçada: nenhuma parte enviada.'); break;
  }
});
document.addEventListener('input', (ev) => {
  if (ev.target.dataset && ev.target.dataset.cvimpval) { cvImpValor(ev.target.dataset.cvimpval, ev.target.value, ev.target); return; }
  const tp = ev.target.dataset && ev.target.dataset.tp;
  if (tp && S.pop && S.pop.t === 'cv-teste') { S.pop.valores[tp] = ev.target.value; const el = document.getElementById('cv-teste-txt'); if (el) el.innerHTML = cvPreenchido(dadosAtuais(ctrPorCod(S.pop.cod)).conteudo, S.pop.valores); return; }
  const vn = ev.target.dataset && ev.target.dataset.cvval;
  if (vn !== undefined) { cvGuardarValor(ev.target.dataset.cod, vn, ev.target.value); return; }
  const id = ev.target.id; if (!S.rasc || !S.rasc.v3) return;
  const campo = { 'cv-tit': 'titulo', 'cv-res': 'resumo', 'cv-cont': 'conteudo', 'cv-mod': 'modulo' }[id]; if (!campo) return;
  S.rasc.dados[campo] = ev.target.value; if (S.rasc.erros[campo]) { delete S.rasc.erros[campo]; const f = ev.target.closest('.f-campo'); if (f) { f.classList.remove('tem-erro'); const e = f.querySelector('.erro'); if (e) e.remove(); } }
  if (campo === 'conteudo') { const el = document.getElementById('cv-vtxt'); if (el) el.innerHTML = cvVarsTextoHTML(S.rasc.dados); cvAtualizarAvisoZero(); }
  salvarTela();
});
document.addEventListener('change', (ev) => {
  if (ev.target.dataset && ev.target.dataset.cvop) { cvImpOpcao(ev.target.dataset.cvop, ev.target.value); return; }
  const id = ev.target.id; const v = ev.target.value;
  const ti = ev.target.dataset && ev.target.dataset.cvimp;
  if (ti) { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; cvImportarArquivo(f); return; }
  const ren = ev.target.dataset && ev.target.dataset.cvren;
  if (ren) { cvRenomear(ren, v, ev.target); return; }
  if (id === 'cv-mod' && S.rasc && S.rasc.v3) { S.rasc.dados.modulo = v; salvarTela(); return; }
  if (id === 'cv-pm') { S.view = { t: 's-mod', modulo: v }; salvarTela(); render(); return; }
  if (id === 'cv-ver-f') { S.view = { t: 's-ver', cod: v }; salvarTela(); render(); return; }
  if (id === 'cv-s-cod' || id === 'cv-s-num') { S.view.cod = v; salvarTela(); render(); return; }
  if (id === 'cv-s-mod') { const k = cvCods().find((x) => (dadosAtuais(DB.ctrs[x]).modulo || '—') === v); if (k) { S.view.cod = k; salvarTela(); render(); } }
});
