// ===== CONTRATOS DIGITÁVEIS · TELA DO SITE (PDF v3, 14/12/2026) · 5 botões na lateral =====
// 1 Todos os contratos (com CRIAR CONTRATO no topo) · 2 Contratos por módulo · 3 Histórico de versões ·
// 4 Padrão de formatação (js/15-padrao-formatacao.js) · 5 Assinatura digital (desceu em 28/12/2026).
// 22/12/2026: Cadastrar contrato e Variáveis saíram da lateral. As telas continuam: o cadastro abre em CRIAR CONTRATO e as
// variáveis em Editar variáveis e em Assinatura digital → Completar variáveis.
// Usa os mesmos contratos, versões e eventos já gravados (js/3-armazenamento.js): nada do que existia é apagado.
// PRÉVIA: o envio para o D4Sign é SIMULADO (nada é enviado nem assinado). As variáveis vêm de tabelas FICTÍCIAS
// no lugar do módulo de tabelas do Diego (js/1-dados.js · CV_TABELAS), até essa fonte estar disponível.
const CV_BOTOES = [
  ['s-todos', '📚', 'TODOS OS CONTRATOS', 'mais recentes primeiro'],
  ['s-mod', '🗂️', 'CONTRATOS POR MÓDULO', 'consulta por módulo'],
  ['s-ver', '🕓', 'HISTÓRICO DE VERSÕES', 'quem alterou e quando'],
  ['s-fmt', '🎨', 'PADRÃO DE FORMATAÇÃO', 'texto para o Claude e exemplo'],
  ['s-ass', '✍️', 'ASSINATURA DIGITAL', 'envio pelo D4Sign']
];
const CV_ALERTA_EMAIL = 'contrato não possui e-mail das partes. Não será possível o envio pelo e-mail ao cliente pelo D4Sign app.';
const CV_ALERTA_EDITAR = '<p><b>Atenção</b>, quando você editar o conteúdo, pode ser que necessite de alguma <b>variável não prevista no cadastro</b> onde será originado o contrato.</p><p>Nesse caso, o melhor será <b>excluir o contrato e salvar outro feito em IA externamente</b>.</p><p>Att., <b>Armando</b>.</p>';
const CV_ST = { 'SEM E-MAIL': 'cv-selo-falta', 'E-MAIL INVÁLIDO': 'cv-selo-falta', 'NÃO ENVIADO': 's-cinza', 'ENVIADO · AGUARDANDO': 's-amarelo', 'ASSINADO': 's-verde', 'CANCELADO': 'cv-selo-falta' };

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
  // endereço concreto num marcador com alternativa genérica ("[contato@example.invalid / e-mail profissional]"): valor inicial editável;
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
// - e-mail misto ("[contato@example.invalid / e-mail profissional]"): já sabemos de quem é; sem "a conferir". O endereço concreto
//   vira o valor inicial editável (cvDetectarImportacao) e vale para todos os trechos; o marcador fica no modelo;
// - lacuna sem rótulo sugerida pela ordem da tabela da mesma parte não pede confirmação (o nome segue a tabela).
function cvDecisoes(det) {
  Object.entries(det).forEach(([n, v]) => {
    const fixo = cvEhEmail(n) && v.originais.map((o) => (String(o).match(/[\w.+-]+@(?:lovesale\.com(?:\.br)?|example\.invalid)/i) || [])[0]).find(Boolean);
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
function cvNovoDaPlanilha(db, m, em) {
  const n = String(Math.max(0, ...Object.keys(db.ctrs).map(Number)) + 1).padStart(4, '0');
  const det = m.leitura === 'importacao' ? cvDetectarImportacao(m.texto) : cvDetectar(m.texto); const nv = Object.keys(det.detectadas).length;
  const conferir = Object.values(det.detectadas).filter((v) => v.conferir).length;
  const dados = { ...dadosVazios(), modulo: m.modulo, titulo: m.titulo, resumo: m.resumo, feito_por: 'Armando (planilha)', conteudo: det.conteudo,
    original: m.semOriginal ? '' : m.texto, canais: ['d4sign'], anexo: { nome: m.arquivo, tamanho: m.tamanho }, varsExtras: [], detectadas: det.detectadas, ignoradas: det.ignoradas,
    planilha: cvDadosPlanilha(m) };
  db.ctrs[n] = { cod: n, data_cadastro: hojeTxt(), status: 'RASCUNHO', origem: 'PLANILHA',
    eventos: [{ em, por: 'sistema', txt: `Carga da planilha de contratos (linha ${m.linha}, ${m.arquivo}): ${nv} variável(is) detectada(s)${conferir ? `, ${conferir} a conferir` : ''}. Fica como RASCUNHO.` }],
    versoes: [{ versao: 1, em, por: ADM_NOME, motivo: `Carga da planilha (linha ${m.linha})`, dados }] };
  if (det.valores && Object.keys(det.valores).length) { db.cv.valores = db.cv.valores || {}; db.cv.valores[n] = { ...det.valores }; }
  return n;
}
const cvDadosPlanilha = (m) => ({ linha: m.linha, link: m.link, tipo: m.tipo, moduloPlanilha: m.moduloPlanilha, aviso: m.aviso || '', nota: m.nota || '', semOriginal: !!m.semOriginal });
const cvPendentesPlanilha = () => CV_PLANILHA_PENDENTES.map(({ linha, titulo, modulo, link, motivo }) => ({ linha, titulo, modulo, link, motivo }));
function cvCarregarPlanilha(db) {
  if (!db || !db.cv || db.cv.planilha || typeof CV_PLANILHA_MODELOS === 'undefined') return db;
  const em = agoraTxt(); // o Contrato de Locação vem primeiro na lista (validou o fluxo), depois os demais
  const cods = CV_PLANILHA_MODELOS.map((m) => cvNovoDaPlanilha(db, m, em));
  db.cv.ajustes = Object.fromEntries(CV_PLANILHA_MODELOS.filter((m) => m.revisao).map((m) => [m.linha, m.revisao]));
  db.cv.planilha = { em, cods, pendentes: cvPendentesPlanilha() };
  return db;
}
// 22/12/2026 · navegador que já tinha a carga: inclui só as linhas que faltam, sem mudar número nem conteúdo do que existe.
// Se o mesmo arquivo já foi importado à mão (mesmo nome e tamanho), aproveita aquele contrato em vez de criar outro.
const cvNomeArq = (n) => String(n || '').replace(/\.[a-z0-9]+$/i, '').replace(/\s*\(\d+\)$/, '').trim().toLowerCase();
function cvCompletarPlanilha(db) {
  if (!db || !db.cv || !db.cv.planilha || typeof CV_PLANILHA_MODELOS === 'undefined') return db;
  const pl = db.cv.planilha; const em = agoraTxt(); const cods = () => Object.keys(db.ctrs).sort();
  const tem = new Set(cods().flatMap((k) => db.ctrs[k].versoes.map((v) => v.dados.planilha && v.dados.planilha.linha)).filter(Boolean));
  CV_PLANILHA_MODELOS.filter((m) => !tem.has(m.linha)).forEach((m) => {
    const igual = cods().filter((k) => !versaoAtual(db.ctrs[k]).dados.planilha && db.ctrs[k].versoes.some((v) => v.dados.anexo && v.dados.anexo.tamanho === m.tamanho && cvNomeArq(v.dados.anexo.nome) === cvNomeArq(m.arquivo)));
    const k = igual.find((x) => !db.ctrs[x].retirado) || igual[0];
    if (k) {
      versaoAtual(db.ctrs[k]).dados.planilha = cvDadosPlanilha(m);
      db.ctrs[k].eventos.push({ em, por: 'sistema', txt: `Contrato já cadastrado: vinculado à linha ${m.linha} da planilha e ao PDF original (${m.arquivo}). Número e conteúdo mantidos.` });
    }
    pl.cods.push(k || cvNovoDaPlanilha(db, m, em));
  });
  pl.pendentes = cvPendentesPlanilha();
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
    if (!c || !versaoAtual(c).dados.planilha) return; // arquivo trocado em EDITAR CONTEÚDO: o ajuste era do texto anterior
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
// aviso retirado da tela em 23/12/2026: sai também do histórico já gravado neste navegador
function cvLimparAvisoVinculo(db) {
  Object.values((db && db.ctrs) || {}).forEach((c) => (c.eventos || []).forEach((e) => {
    e.txt = String(e.txt || '').replace('Vínculo com as tabelas do Diego pendente: fica como RASCUNHO.', 'Fica como RASCUNHO.');
  }));
}
// 24/12/2026 · as cópias de demonstração da planilha passaram a usar um endereço fictício: troca também no que já estava neste navegador.
// Só nos contratos que vieram da planilha; arquivo enviado pela pessoa não é mexido.
function cvEmailFicticio(db) {
  const troca = (x) => JSON.parse(JSON.stringify(x).replace(/\b[a-z]+@lovesale\.com\.br\b/gi, 'contato@example.invalid'));
  Object.values((db && db.ctrs) || {}).forEach((c) => {
    const daPlanilha = c.versoes.filter((v) => v.dados.planilha); if (!daPlanilha.length) return;
    daPlanilha.forEach((v) => { v.dados = troca(v.dados); });
    const vals = db.cv && db.cv.valores; if (vals && vals[c.cod]) vals[c.cod] = troca(vals[c.cod]);
  });
}
// e-mail que era incluído como variável, fora do documento: o endereço passa para os dados de envio
function cvExtrasParaEnvio(db) {
  Object.values(db.ctrs).forEach((c) => {
    const d = versaoAtual(c).dados; const vals = (db.cv.valores || {})[c.cod] || {}; const noTexto = varsDoTexto(d.conteudo); const partes = cvPartes(d);
    (d.varsExtras || []).filter((n) => cvEhEmail(n) && !noTexto.includes(n) && String(vals[n] || '').trim()).forEach((n) => {
      const cabe = (chave) => chave.split(' ').every((x) => cvPalavras(n).includes(x));
      let p = partes.find((x) => !x.email && cabe(x.chave));
      if (!p && !partes.length) {
        const [chave, nome] = CV_PARTES.find(([k]) => cabe(k)) || ['DESTINATARIO 1', 'Destinatário']; p = { chave };
        const l = (db.cv.destAss = db.cv.destAss || {})[c.cod] = db.cv.destAss[c.cod] || []; if (!l.some((x) => x.chave === chave)) l.push({ chave, nome });
      }
      if (p) { const m = db.cv.emailsAss = db.cv.emailsAss || {}; m[c.cod] = { [p.chave]: String(vals[n]).trim(), ...(m[c.cod] || {}) }; }
      if (db.cv.valores && db.cv.valores[c.cod]) delete db.cv.valores[c.cod][n]; // passa uma vez só
    });
  });
}
function cvMigrarTudo(db) { const novo = !db.cv; cvLimparAvisoVinculo(db); cvEmailFicticio(db); cvMigrar(db); cvCarregarPlanilha(db); cvAjustarPlanilha(db); cvCompletarPlanilha(db); cvExtrasParaEnvio(db); cvNumerar(db, novo); cvPreencherExemplos(db); return db; }
// 26/12/2026 · os 5 primeiros contratos vêm com as variáveis preenchidas (js/1d), uma vez por navegador.
// O que a pessoa digitou fica; versão já enviada ou assinada não muda; valor apagado depois não volta.
function cvPreencherExemplos(db) {
  if (!db || !db.cv || db.cv.exemplos || typeof CV_EXEMPLO_VALORES === 'undefined') return db;
  db.cv.valores = db.cv.valores || {};
  Object.values(db.ctrs).forEach((c) => {
    const v = versaoAtual(c); const envio = (db.cv.assin || {})[c.cod];
    if (c.retirado || !v.dados.planilha || !CV_EXEMPLO_LINHAS.includes(v.dados.planilha.linha) || (envio && envio.versao === v.versao)) return;
    const vals = db.cv.valores[c.cod] = db.cv.valores[c.cod] || {};
    const vazio = (n) => !String(vals[n] || '').trim(); const vs = cvVarsDe(v.dados);
    vs.filter(vazio).forEach((n) => { if (Object.hasOwn(CV_EXEMPLO_VALORES, n)) vals[n] = CV_EXEMPLO_VALORES[n]; });
  });
  const cods = Object.keys(db.ctrs).filter((k) => { const p = versaoAtual(db.ctrs[k]).dados.planilha; return p && CV_EXEMPLO_LINHAS.includes(p.linha) && Object.keys(db.cv.valores[k] || {}).length; });
  db.cv.topo = { cods, ate: Math.max(0, ...Object.keys(db.ctrs).map(Number)) };
  db.cv.exemplos = agoraTxt();
  return db;
}

// ----- variáveis, partes e e-mails -----
const cvNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const cvPalavras = (s) => cvNorm(s).split(' ');
const cvEhEmail = (n) => /(^| )E ?MAIL( |$)/.test(cvNorm(n));
// variável calculada: [X POR EXTENSO] e [X (EXTENSO)] são geradas a partir do número, não são campos a preencher.
// 26/12/2026 · a origem é o campo escrito logo antes no documento, "R$ [X] ([Y])", mesmo com outro nome; sem ele, vale o nome.
// tipo: 'reais' (R$), 'porcento' (6%) ou 'numero' (120 dias). Na dúvida, não calcula: o campo continua para preencher
const CV_SUF_EXTENSO = ' POR EXTENSO';
const CV_RX_EXTENSO = / (?:POR EXTENSO|\(EXTENSO\))$/;
let CV_EXT_ULT = { txt: null, mapa: {} };
function cvExtensos(conteudo) {
  const txt = String(conteudo || ''); if (CV_EXT_ULT.txt === txt) return CV_EXT_ULT.mapa;
  const todas = varsDoTexto(txt); const mapa = {};
  todas.filter((n) => CV_RX_EXTENSO.test(n)).forEach((n) => {
    const casos = txt.split('[' + n + ']').slice(0, -1).map((antes, i) => {
      const m = antes.match(/(R\$\s*)?\[([^\[\]\n]{1,40})\]\s*(%?)\s*\(\s*$/); if (!m || CV_RX_EXTENSO.test(m[2].trim())) return null;
      const depois = txt.split('[' + n + ']')[i + 1];
      const tipo = m[1] ? 'reais' : m[3] ? 'porcento' : /^\s*\)?\s*(dias?|m[eê]s|meses|anos?)(?![\p{L}])/iu.test(depois) ? 'numero' : '';
      return { base: m[2].trim(), tipo };
    });
    const vistos = casos.filter(Boolean); const u = vistos.find((x) => x.tipo) || vistos[0]; // trecho sem R$ nem % segue o tipo dos outros
    if (u && vistos.some((x) => x.base !== u.base || (x.tipo && x.tipo !== u.tipo))) return; // cada trecho pede um número diferente
    const base = u ? u.base : n.replace(CV_RX_EXTENSO, ''); if (!todas.includes(base)) return;
    const tipo = (u && u.tipo) || (/ POR EXTENSO$/.test(n) && base === n.replace(CV_RX_EXTENSO, '') || new RegExp('R\\$\\s*\\[' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\]').test(txt) ? 'reais' : '');
    if (tipo) mapa[n] = { base, tipo };
  });
  CV_EXT_ULT = { txt, mapa }; return mapa;
}
const cvBaseCalculada = (n, todas, conteudo) => { const x = cvExtensos(conteudo)[n]; return x && todas.includes(x.base) ? x.base : ''; };
// texto do campo calculado; vazio enquanto o número não foi preenchido ou não é um número
function cvExtensoTxt(n, conteudo, vals) {
  const x = cvExtensos(conteudo)[n]; if (!x) return '';
  if (cvNaoSeAplica(vals[x.base])) return String(vals[x.base]).trim(); // N/A não vira valor por extenso: o espaço leva o mesmo que foi digitado
  return (x.tipo === 'reais' ? cvExtensoReais(vals[x.base]) : cvExtensoNumero(vals[x.base], x.tipo === 'porcento')) || '';
}
// valores do documento com os campos calculados sempre de acordo com o número
function cvComExtenso(conteudo, vals) {
  const v = Object.fromEntries(Object.entries(vals || {}).filter(([n, valor]) => !cvValorRuim(n, valor, conteudo))); // valor inválido não entra
  Object.keys(cvExtensos(conteudo)).forEach((n) => { const e = cvExtensoTxt(n, conteudo, v); if (e) v[n] = e; else delete v[n]; });
  return v;
}
// só entram os campos que aparecem no documento atual. Destinatário e e-mail que o documento não tem são dados de envio, na Assinatura digital
const cvTodasVars = (d) => [...new Set(varsDoTexto(d.conteudo))];
const cvVarsDe = (d) => { const t = cvTodasVars(d); return t.filter((n) => !cvBaseCalculada(n, t, d.conteudo)); };
const cvCalculadas = (d) => { const t = cvTodasVars(d); return t.map((n) => [n, cvBaseCalculada(n, t, d.conteudo)]).filter(([, b]) => b); };
// 29/12/2026 · o modelo prevê campo que não se aplica (ex.: segundo proprietário)
const cvNaoSeAplica = (v) => /^(n\/?a|n[ãa]o se aplica)$/i.test(String(v || '').normalize('NFC').trim().replace(/\s+/g, ' '));
// valor em reais por extenso: aceita "750", "750,00", "1.234,56", "R$ 1234.5"; null se não for um número
// 29/12/2026 · ponto separa milhar de três em três e vírgula separa centavos: "2,500.00" e "1.5,00" não passam
function cvNumeroReais(txt) {
  let s = String(txt || '').replace(/R\$|\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+([.,]\d{1,2})?$/.test(s)) return null;
  s = s.replace(',', '.');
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
// "120" → cento e vinte; "6" ou "5,5%" → seis por cento, cinco vírgula cinco por cento; null se não for um número
function cvExtensoNumero(txt, porcento) {
  let s = String(txt || '').replace(porcento ? /[%\s]/g : /\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  const m = s.match(/^(\d{1,12})(?:[.,](\d{1,4}))?$/); if (!m) return null;
  const dec = (m[2] || '').replace(/0+$/, ''); const zeros = dec.match(/^0*/)[0].length;
  return cvExtensoInteiro(Number(m[1])) + (dec ? ' vírgula ' + 'zero '.repeat(zeros) + cvExtensoInteiro(Number(dec)) : '') + (porcento ? ' por cento' : '');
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
// 24/12/2026 · se o documento não tem o campo de e-mail da parte, o endereço é preenchido na tela Assinatura digital e fica
// em DB.cv.emailsAss[contrato][parte]: é dado de envio, fora do PDF, da lista de variáveis e das versões
const cvEmailAss = (cod, chave) => String(((DB.cv.emailsAss || {})[cod] || {})[chave] || '').trim();
const CV_RX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// destinatário que o documento não identifica: DB.cv.destAss[contrato] = [{ chave, nome }]; o e-mail fica em emailsAss, como o dos outros
const cvDest = (cod) => (DB.cv.destAss || {})[cod] || [];
const cvPartesEnvio = (cod, d) => { const partes = cvPartes(d); return [...partes, ...cvDest(cod).filter((x) => !partes.some((p) => p.chave === x.chave)).map((x) => ({ chave: x.chave, parte: x.nome, nome: '', email: '', dest: true }))]; };
function cvSignatarios(cod, d) {
  const vals = cvValores(cod);
  return cvPartesEnvio(cod, d).map((p) => { const v = p.email ? String(vals[p.email] || '').trim() : cvEmailAss(cod, p.chave); const ok = !!v && CV_RX_EMAIL.test(v);
    return { ...p, valor: v, ok, motivo: ok ? '' : !p.email && !v ? 'falta o e-mail para assinatura' : !v ? 'e-mail não preenchido' : 'e-mail inválido' }; });
}
// quem impede o envio (lista vazia = pode enviar)
const cvBloqueiaEnvio = (cod, d) => { const s = cvSignatarios(cod, d); return s.length ? s.filter((x) => !x.ok) : [{ parte: 'Nenhum signatário', motivo: 'adicione nesta tela quem vai assinar' }]; };
const cvBloqueioTxt = (b) => `<ul class="cv-lista cv-bloq-lista">${b.map((x) => `<li><b>${esc(x.parte)}</b> · ${esc(x.motivo)}${x.valor && !x.ok ? ` (“${esc(x.valor)}”)` : ''}${x.email && !x.ok ? ` · preencha [${esc(x.email)}] em VARIÁVEIS` : x.chave ? ' · preencha nesta tela, ao lado do nome' : ''}</li>`).join('')}</ul>`;
const cvFaltamTxt = (d) => { const f = cvPartes(d).filter((p) => !p.email); return f.length ? `<p class="cv-mini"><b class="cv-falta-txt">Falta o e-mail de: ${f.map((p) => esc(p.parte)).join(', ')}</b> (cada signatário precisa do seu, por exemplo [${esc(f[0].sugestao)}]).</p>` : ''; };
const cvFaltaEmail = (d, cod) => { const p = cod ? cvPartesEnvio(cod, d) : cvPartes(d); return !p.length || p.some((x) => !x.email && !(cod && CV_RX_EMAIL.test(cvEmailAss(cod, x.chave)))); };
// e-mail é obrigatório para o D4Sign: vazio ou inválido fica vermelho; preenchido fica como os outros campos
function cvEmailRuim(n, valor) {
  if (!cvEhEmail(n)) return '';
  const v = String(valor || '').trim();
  if (!v) return 'falta preencher';
  return CV_RX_EMAIL.test(v) ? '' : 'e-mail inválido';
}
// 29/12/2026 · CPF, CNPJ e dinheiro são conferidos só pelo formato e pela quantidade de números (sem dígito verificador: os exemplos são fictícios).
// O valor errado fica no campo, em vermelho, e não entra no contrato. Na dúvida sobre o tipo do campo, não há conferência.
const CV_NAO_E_SO_CPF = /(^| )(NOME|RG|E|DATA|PIX|CHAVE|CONTA|BANCO|TIPO|QUALIFICACAO|TELEFONE|ENDERECO)( |$)/;
let CV_TIPO_ULT = { txt: null, tipos: {} }; // o mesmo documento é consultado muitas vezes enquanto se digita
function cvTipoValor(n, conteudo) {
  const txt = conteudo || '';
  if (CV_TIPO_ULT.txt !== txt) CV_TIPO_ULT = { txt, tipos: {} };
  if (!Object.hasOwn(CV_TIPO_ULT.tipos, n)) CV_TIPO_ULT.tipos[n] = cvAcharTipo(n, txt);
  return CV_TIPO_ULT.tipos[n];
}
function cvAcharTipo(n, txt) {
  const nome = cvNorm(n);
  const antes = txt.split('[' + n + ']').slice(0, -1).map((t) => t.slice(-40).replace(/^.*[\]\n]/s, '')); // o que está escrito logo antes de cada marcador
  if (/(^| )(CPF|CNPJ)( |$)/.test(nome)) {
    if (CV_NAO_E_SO_CPF.test(nome)) return '';
    const onde = ` ${nome} ${antes.map(cvNorm).join(' ')} `; // "CNPJ/CPF nº [CPF DO CORRETOR]" aceita os dois
    return (onde.includes(' CPF ') ? 'cpf' : '') + (onde.includes(' CNPJ ') ? 'cnpj' : '');
  }
  if (!antes.length || /%|EXTENSO/i.test(n) || /(^| )(INSCRICAO|MATRICULA|NUMERO|DATA|PRAZO)( |$)/.test(nome)) return '';
  const chamaValor = /^(VALOR|PRECO)( |$)/.test(nome);
  return antes.every((t) => /R\$\s*$/.test(t) || (chamaValor && /(valor|pre[çc]o|quantia) de\s*$/i.test(t))) ? 'dinheiro' : '';
}
// frase que ensina a preencher; vazia quando o valor serve, o campo está vazio ou o tipo não é conferido
function cvValorRuim(n, valor, conteudo) {
  const v = String(valor || '').trim(); const tipo = v && cvTipoValor(n, conteudo);
  if (!tipo || cvNaoSeAplica(v)) return '';
  if (tipo === 'dinheiro') return cvNumeroReais(v) === null ? 'Digite só o valor em números, como 2.500,00.' : '';
  const numeros = /^[\d.\-/\s]+$/.test(v) ? v.replace(/\D/g, '').length : 0;
  if ((tipo.includes('cpf') && numeros === 11) || (tipo.includes('cnpj') && numeros === 14)) return '';
  if (tipo === 'cpf') return 'Digite os 11 números do CPF, como 000.000.001-00.';
  if (tipo === 'cnpj') return 'Digite os 14 números do CNPJ, como 00.000.000/0001-00.';
  return 'Digite os 11 números do CPF ou os 14 números do CNPJ.';
}
// aviso do campo antes de salvar o contrato: o e-mail vazio ainda não é erro nessa hora
const cvImpRuim = (n, valor, conteudo) => (cvEhEmail(n) ? (String(valor || '').trim() ? cvEmailRuim(n, valor) : '') : cvValorRuim(n, valor, conteudo));
const cvTemAviso = (n, conteudo) => cvEhEmail(n) || !!cvTipoValor(n, conteudo);
const cvAvisoHTML = (n, conteudo, aviso) => (cvTemAviso(n, conteudo) ? `<small class="cv-email-st" role="status">${aviso}</small>` : '');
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
// TODOS OS CONTRATOS: do maior número para o menor (o contrato recém-criado fica na primeira linha).
// 24/12/2026 · arrumação dos contratos que já estavam na lista: os que mostram mais variáveis ficaram em cima.
// 26/12/2026 · os números acompanham a arrumação (cvNumerar), uma vez por navegador: o de cima tem o maior número.
// Cada número é a linha da planilha; 0 = exemplos antigos da prévia.
const CV_ARRUMACAO = [13, 15, 14, 22, 30, 9, 29, 28, 21, 11, 38, 35, 36, 37, 31, 33, 17, 20, 32, 19, 0, 18];
const cvLinhaDe = (c) => { const v = c.versoes.find((x) => x.dados.planilha); return v ? v.dados.planilha.linha : 0; };
const CV_DATA_ARRUMACAO = '2026-12-24';
const cvDataISO = (t) => String(t || '').split('/').reverse().join('-');
const cvContaVars = (c) => varsDoTexto(dadosAtuais(c).conteudo).length;
// do primeiro ao último da lista: criados desde 24/12; planilha pela arrumação; enviados antes disso, pela quantidade de variáveis; exemplos
function cvOrdemArrumada(db) {
  const todos = Object.keys(db.ctrs).sort((a, b) => Number(b) - Number(a));
  const linha = (k) => cvLinhaDe(db.ctrs[k]);
  const exemplo = (k) => !linha(k) && db.ctrs[k].origem !== 'IMPORTADO' && cvDataISO(db.ctrs[k].data_cadastro) <= '2026-12-13'; // data do último exemplo
  const fixos = todos.filter((k) => linha(k) || exemplo(k)).sort((a, b) => CV_ARRUMACAO.indexOf(linha(a)) - CV_ARRUMACAO.indexOf(linha(b)));
  const soltos = todos.filter((k) => !fixos.includes(k));
  const novos = soltos.filter((k) => cvDataISO(db.ctrs[k].data_cadastro) >= CV_DATA_ARRUMACAO);
  soltos.filter((k) => !novos.includes(k)).forEach((k) => {
    const i = fixos.findIndex((f) => cvContaVars(db.ctrs[f]) < cvContaVars(db.ctrs[k]));
    fixos.splice(i < 0 ? fixos.length : i, 0, k);
  });
  return [...novos, ...fixos];
}
// troca os números uma vez, em tudo o que usa o número: contratos, valores, assinaturas, envios e a lista da planilha
function cvNumerar(db, novo) {
  if (!db || !db.cv || db.cv.numeros) return db;
  const ordem = cvOrdemArrumada(db);
  const livres = [...ordem].sort((a, b) => Number(b) - Number(a));
  const para = Object.fromEntries(ordem.map((k, i) => [k, livres[i]]));
  const chaves = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [para[k] || k, v]));
  const em = agoraTxt();
  db.ctrs = chaves(db.ctrs);
  Object.entries(para).filter(([de, n]) => de !== n).forEach(([de, n]) => {
    const c = db.ctrs[n];
    c.cod = n;
    c.versoes.forEach((v) => { v.dados.conteudo = String(v.dados.conteudo || '').replace(`CONTRATO DE CESSÃO DE DIREITOS Nº ${de}\n`, `CONTRATO DE CESSÃO DE DIREITOS Nº ${n}\n`); }); // exemplo que traz o próprio número no texto
    if (novo) return; // navegador novo: ninguém viu o número antigo
    c.eventos = c.eventos || [];
    c.eventos.push({ em, por: 'sistema', txt: `Número trocado de ${de} para ${n}: a lista ficou do maior número para o menor.` });
  });
  ['valores', 'valoresEm', 'emailsAss', 'destAss', 'assin', 'assinAnt'].forEach((k) => { if (db.cv[k]) db.cv[k] = chaves(db.cv[k]); });
  if (db.cv.planilha && db.cv.planilha.cods) db.cv.planilha.cods = db.cv.planilha.cods.map((k) => para[k] || k);
  (db.enviados || []).forEach((e) => { e.cod = para[e.cod] || e.cod; });
  db.cv.numeros = { em, para };
  return db;
}
// a tela que estava aberta com o número antigo continua no mesmo contrato
function cvNumerarTela() {
  if (S.numeros || !DB.cv.numeros) return;
  const novo = (k) => DB.cv.numeros.para[k] || k;
  if (S.destaque) S.destaque = novo(S.destaque);
  if (S.view && S.view.cod) S.view.cod = novo(S.view.cod);
  if (S.rasc && S.rasc.cod) S.rasc.cod = novo(S.rasc.cod);
  S.numeros = true;
}
// criados depois do preenchimento; os 5 com valores de exemplo (cvPreencherExemplos); o resto, do maior número para o menor
function cvCodsRecentes(comRetirados) {
  const { cods = [], ate = 0 } = DB.cv.topo || {};
  const grupo = (k) => (cods.includes(k) ? 1 : Number(k) > ate ? 0 : 2);
  return cvCods(comRetirados).sort((a, b) => grupo(a) - grupo(b) || Number(b) - Number(a));
}
// uma vez por navegador: VARIÁVEIS e ASSINATURA abrem no primeiro da lista, já preenchido, e não no último contrato usado antes
function cvExemplosTela() {
  if (S.exemplos || !DB.cv.exemplos) return;
  S.destaque = '';
  if (S.view && ['s-vars', 's-ass'].includes(S.view.t)) delete S.view.cod;
  S.exemplos = true;
}
const cvCods = (comRetirados) => Object.keys(DB.ctrs).sort((a, b) => a.localeCompare(b)).filter((k) => comRetirados || !DB.ctrs[k].retirado);
const cvCodPadrao = () => { const l = cvCodsRecentes(); return l.find((k) => !cvFaltaEmail(dadosAtuais(DB.ctrs[k]))) || l[0] || ''; };

// ----- página: lateral com os 5 botões + painel -----
const cvTrilha = (t) => `<span>Área de trabalho da ADM</span><i>›</i><button class="link" data-act="cv-ir" data-v="s-todos">Contratos Digitáveis</button><i>›</i><b>${esc(t)}</b>`;
function cvPagina(chave, ico, titulo, sub, corpo) {
  const ativo = ['s-edit', 's-cad', 's-vars'].includes(chave) ? 's-todos' : chave; // telas abertas a partir de Todos os contratos
  return `${cabecalho(cvTrilha(titulo))}
  <main class="adm-pag cv-pag"><div class="cv-grade">
    <nav class="cv-lado" aria-label="Botões do módulo Contratos Digitáveis">
      <small class="cv-lado-t">⚖️ CONTRATOS DIGITÁVEIS</small>
      ${CV_BOTOES.map(([v, i, n, s]) => `<button class="cv-bt ${v === ativo ? 'on' : ''}" data-act="cv-ir" data-v="${v}" ${v === ativo ? 'aria-current="page"' : ''}><span class="cv-bt-i" aria-hidden="true">${i}</span><span><b>${n}</b><small>${s}</small></span></button>`).join('')}
      <button class="cv-bt-env" data-act="nav-enviados" title="Consulta dos envios já registrados (tela anterior, preservada)">📨 Enviados pelo D4SIGN</button>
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
function cvIniciarEdicao(cod) { const c = ctrPorCod(cod); if (!c) return; S.rasc = cvNovoRasc('editar', cod, dadosAtuais(c)); S.view = { t: 's-cad', cod }; salvarTela(); render(); window.scrollTo(0, 0); }
const cvMudou = () => !!(S.rasc && S.rasc.v3 && (JSON.stringify(S.rasc.dados) !== S.rasc.inicial || (S.rasc.modo === 'editar' && S.rasc.det)));
const cvErro = (k) => (S.rasc.erros[k] ? `<div class="erro">${esc(S.rasc.erros[k])}</div>` : '');
// 23/12/2026 · EDITAR mostra os campos 1 a 4 e a troca do arquivo (js/16-trocar-arquivo.js). Sem trocar o arquivo, o conteúdo e os
// valores gravados não mudam; os valores são editados em VARIÁVEIS.
// 23/12/2026 · CRIAR também não mostra o texto nem a lista de variáveis: o conteúdo vem do arquivo e se confere em PRÉ-VISUALIZAR.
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
    ${ed ? cvTrocaHTML(r) : cvImpHTML(r)}
    <div class="cv-bts cv-bts-fixa">${cvVoltar()}${ed ? `<button class="btn contorno" data-act="cv-ir" data-v="s-vars" data-cod="${r.cod}"><span aria-hidden="true">🔤</span> VARIÁVEIS</button>` : ''}<button class="btn contorno cv-bt-previa" data-act="cv-previa"><span aria-hidden="true">👁️</span> <span class="cv-so-largo">PRÉ-VISUALIZAR</span><span class="cv-so-estreito">PRÉVIA</span></button><button class="btn azul" data-act="cv-salvar" ${ed ? '' : 'title="Salva o modelo com status CADASTRADO. As variáveis de cada cliente podem ficar em branco."'}><span aria-hidden="true">💾</span> <span class="cv-so-largo">SALVAR CONTRATO</span><span class="cv-so-estreito">SALVAR</span></button></div>`;
  return cvPagina(ed ? 's-edit' : 's-cad', ed ? '✏️' : '📄', ed ? `EDITAR CONTRATO Nº ${r.cod}` : 'CONTRATOS DIGITÁVEIS · CADASTRAR CONTRATO',
    'ADM · todos os contratos da rede num só lugar', corpo);
}
// 5 · arquivo do contrato (obrigatório), no padrão do "Cadastro 3 · Importar contrato" (js/7-importar.js)
// um botão só para arquivo (22/12/2026): o tipo vem da extensão (.pdf, .docx ou .txt)
const CV_IMP_ACEITA = '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';
function cvImpHTML(r) {
  return `<div class="f-campo cv-imp ${r.erros.conteudo ? 'tem-erro' : ''}"><span class="f-rot">5. Arquivo do contrato <span class="ast">*</span> <small>· os dados que mudam ficam entre [colchetes]</small></span>
    <div class="cv-imp-bts"><span class="cv-imp-arq"><label class="btn azul ct-file"><span aria-hidden="true">📁</span> ENVIAR ARQUIVO DO CONTRATO<input type="file" id="cv-imp-arq" data-cvimp="arquivo" accept="${CV_IMP_ACEITA}" aria-describedby="cv-imp-aceita"></label>
      <small class="cv-imp-aceita" id="cv-imp-aceita">Aceita PDF, Word (.docx) e TXT</small></span>
      <button type="button" class="btn contorno cv-imp-limpar" data-act="cv-imp-limpar" ${r.det || r.erros.imp ? '' : 'disabled'} title="Remove o arquivo e as sugestões desta importação. Os campos 1 a 4 ficam como estão."><span aria-hidden="true">🧹</span> LIMPAR IMPORTAÇÃO</button>
      <button type="button" class="btn contorno cv-imp-vars" data-act="cv-imp-vars" ${r.det && !cvImpZero(r) ? '' : 'disabled'}><span aria-hidden="true">🔤</span> VARIÁVEIS</button></div>
    <span class="cv-mini${r.det ? ' cv-imp-res-arq' : ''}" id="cv-imp-res">${cvImpResumo(r)}</span>
    ${cvErro('conteudo')}${r.erros.imp ? `<div class="erro cv-imp-erro" role="alert">${esc(r.erros.imp)}</div>` : ''}
    ${cvWordHTML(r)}
    <div id="cv-imp-rev">${cvRevisaoHTML(r)}</div></div>`;
}
// revisão das sugestões (21/12/2026): grupos calculados a partir do resultado de cada importação
// 1. "Já preenchidos" (aberto, no topo): valor vindo do documento ou digitado, sempre visível e editável;
// 2. "Precisa de confirmação": só quando há dúvida real (valores diferentes no documento, data ou parte sem rótulo);
// Os campos em branco não aparecem aqui (23/12/2026): são preenchidos em VARIÁVEIS, depois de salvar.
function cvGruposRevisao(det, conteudo) {
  const vals = det.valores || {}; const doc = det.valoresDoc || {}; const todas = Object.keys(det.detectadas);
  const tem = (n) => !!String(vals[n] || '').trim();
  const pronto = (n) => { const b = cvBaseCalculada(n, todas, conteudo); return b ? tem(b) || doc[b] !== undefined : tem(n) || doc[n] !== undefined; };
  const g = { preenchidos: [], confirmar: [], brancos: [], total: todas.length };
  Object.entries(det.detectadas).forEach(([n, v]) => g[v.conferir ? 'confirmar' : pronto(n) ? 'preenchidos' : 'brancos'].push([n, v]));
  return g;
}
// 22/12/2026 · importação sem nenhum campo: quase sempre é o arquivo errado ou um modelo sem marcadores. Avisa sem bloquear.
// O aviso sai quando a pessoa troca o arquivo ou limpa a importação.
const cvImpZero = (r) => !!(r && r.det && !Object.keys(r.det.detectadas).length);
const cvImpSemCampos = (r) => cvImpZero(r) && !varsDoTexto(r.dados.conteudo).length;
function cvSemCamposHTML(r) {
  return `<section class="cv-aviso-zero" role="alert"><span class="cv-aviso-zero-i" aria-hidden="true">⚠️</span><div>
    <h3>Nenhum campo encontrado em “${esc(r.det.arquivo.nome)}”</h3>
    <p>O arquivo foi lido, mas não achamos dados para preencher, como nome, CPF ou valor. <b>Confira se este é o arquivo certo.</b></p>
    <p>Se for, tente enviar o mesmo contrato em ${/\.pdf$/i.test(r.det.arquivo.nome) ? 'Word (.docx)' : 'PDF'}.</p>
    <button type="button" class="btn navy" data-act="cv-imp-outro"><span aria-hidden="true">📁</span> ENVIAR OUTRO ARQUIVO</button></div></section>`;
}
function cvConfirmarSemCampos() {
  modal('Salvar contrato sem campos?', `<p class="mp">Este contrato <b>não tem nenhum campo para preencher</b>. Ele vai sair igual para todos os clientes.</p><p class="mp">Arquivo: <b>${esc(S.rasc.det.arquivo.nome)}</b>.</p>`,
    [{ n: 'Salvar mesmo assim', cls: 'contorno', fn: () => { cvSalvar(true); } }], 'Voltar e revisar', 'cv-m-zero');
}
function cvRevisaoHTML(r) {
  if (!r.det) return '';
  if (cvImpZero(r)) return cvImpSemCampos(r) ? cvSemCamposHTML(r) : '';
  const vals = r.det.valores || {}; const todas = Object.keys(r.det.detectadas); const nomes = todas;
  const calc = (n) => cvBaseCalculada(n, todas, r.dados.conteudo);
  const g = cvGruposRevisao(r.det, r.dados.conteudo); if (!g.preenchidos.length && !g.confirmar.length) return '';
  const detalhes = (n, v) => `<details class="cv-rev-det"><summary>Ver detalhes</summary>
      ${v.doc && v.doc.length ? `<div class="cv-rev-c"><small>${v.doModelo ? 'valor que veio no modelo' : 'valor no documento'}</small>${v.doc.map((x) => esc(x)).join(' · ')}</div>` : ''}
      <div class="cv-rev-o"><small>marcador no documento</small>${v.originais.map((o) => `<code>${esc(cvOrigTxt(v, o))}</code>`).join(' ')}</div>
      <div class="cv-rev-x2"><small>ocorrências</small>${v.vezes > 1 ? `aparece ${v.vezes} vezes no contrato · um campo só preenche todas` : 'aparece 1 vez no contrato'}</div>
      ${v.contexto ? `<div class="cv-rev-c"><small>trecho</small>…${esc(cvTrecho(n, v.contexto))}</div>` : ''}${v.nota ? `<div class="cv-rev-c"><small>observação</small>${esc(v.nota)}</div>` : ''}
      <label class="cv-rev-n"><small>nome da variável no sistema · mude só se estiver errado</small><input class="inp" data-cvren="${esc(n)}" value="${esc(n)}" maxlength="40"></label></details>`;
  const campo = (n, v) => { if (calc(n)) return `<p class="cv-mini cv-rev-calc">Calculado automaticamente a partir de ${esc(cvRotuloClaro(calc(n), nomes))}.</p>`;
    const val = vals[n] || ''; const mail = cvEhEmail(n); const ruim = cvImpRuim(n, val, r.dados.conteudo);
    return `<label class="cv-rev-campo"><input class="inp" ${mail ? 'type="email" inputmode="email"' : 'type="text"'} autocomplete="off" data-cvimpval="${esc(n)}" value="${esc(val)}" placeholder="${v.opcoes ? 'escolha acima ou digite' : 'vazio · preencha aqui'}" maxlength="200" aria-label="${esc(cvRotuloClaro(n, nomes))}"${ruim ? ' aria-invalid="true"' : ''}>${cvAvisoHTML(n, r.dados.conteudo, ruim)}</label>`; };
  // nenhuma opção vem marcada: clicar em qualquer uma já responde
  const opcoes = (n, v) => `<fieldset class="cv-esc"><legend>Qual valor vale para este campo?</legend>${v.opcoes.map((o) => `<label class="cv-esc-op"><input type="radio" name="op-${esc(n)}" data-cvop="${esc(n)}" value="${esc(o)}"><span><b>${esc(o)}</b></span></label>`).join('')}</fieldset>`;
  const selo = (n, v) => v.conferir ? ' <span class="cv-st conf">⚠ Precisa de confirmação</span>' : v.confirmado ? ' <span class="cv-st ok">✔ confirmado</span>'
    : !calc(n) && !String(vals[n] || '').trim() && (r.det.valoresDoc || {})[n] !== undefined ? ' <span class="cv-st pend">valor apagado</span>' : '';
  const item = (n, v) => `<div class="cv-rev-i ${v.conferir ? 'conf' : ''}">
      <div class="cv-rev-tit"><b>${esc(cvRotuloClaro(n, nomes))}</b>${selo(n, v)}</div>
      ${v.opcoes && v.conferir ? `<p class="cv-rev-q">O documento traz ${v.opcoes.length} valores diferentes.</p>${opcoes(n, v)}` : v.conferir ? `<p class="cv-rev-q">${esc(cvPergunta(v.conferir))}</p><button type="button" class="btn contorno cv-rev-ok" data-act="cv-rev-ok" data-n="${esc(n)}">✔ ESTÁ CERTO</button>` : ''}
      ${campo(n, v)}${detalhes(n, v)}</div>`;
  const lista = (xs) => `<div class="cv-rev-l">${xs.map(([n, v]) => item(n, v)).join('')}</div>`;
  const qtd = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;
  return `<section class="cv-rev" aria-label="Revisar os campos do contrato">
    <h3 class="cv-rev-cab">🔎 ${r.modo === 'editar' ? 'Conferir os campos preenchidos' : 'Conferir o que veio preenchido no arquivo'}</h3>
    <p class="cv-rev-tot"><span class="cv-st ok">${qtd(g.preenchidos.length, 'preenchido', 'preenchidos')}</span>${g.confirmar.length ? ` <span class="cv-st conf">${g.confirmar.length} para confirmar</span>` : ''}</p>
    ${g.preenchidos.length ? `<h4 class="cv-rev-gr ok">✔ Já preenchidos · ${g.preenchidos.length}</h4>${lista(g.preenchidos)}` : ''}
    ${g.confirmar.length ? `<h4 class="cv-rev-gr">⚠ Precisa de confirmação · ${g.confirmar.length}</h4>${lista(g.confirmar)}` : ''}</section>`;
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
  if (el) {
    const ruim = cvImpRuim(n, valor, r.dados.conteudo); el.setAttribute('aria-invalid', ruim ? 'true' : 'false');
    el.closest('.cv-var')?.classList.toggle('email-ruim', !!ruim);
    const aviso = el.closest('.cv-var, .cv-rev-campo')?.querySelector('.cv-email-st'); if (aviso) aviso.textContent = ruim;
  }
  salvarTela();
  if (S.pop && S.pop.t === 'cv-imp-vars') cvImpVarsMudou();
}
function cvImpResumo(r) {
  if (!r.det) return 'Envie o contrato já formatado. O Word (.docx) vira PDF no padrão Love Sale. Depois de salvar, os dados são preenchidos em Editar variáveis.';
  if (cvImpZero(r)) { const n = varsDoTexto(r.dados.conteudo).length; return `📁 <b>${esc(r.det.arquivo.nome)}</b> · ${n ? `${n} campo(s) escrito(s) no texto` : 'nenhum campo encontrado'}`; }
  const g = cvGruposRevisao(r.det, r.dados.conteudo);
  return `📁 <b>${esc(r.det.arquivo.nome)}</b> · ${g.total} campo(s)${g.preenchidos.length ? ` · ${g.preenchidos.length} já preenchido(s)` : ''}${g.confirmar.length ? ` · <b class="cv-falta-txt">${g.confirmar.length} precisa(m) de confirmação</b>` : ''}${r.det.ignoradas.caixas ? ` · ${r.det.ignoradas.caixas} caixa(s) [ ] ignorada(s)` : ''}${r.det.ignoradas.emailsFixos.length ? ` · e-mail fixo preservado: ${esc(r.det.ignoradas.emailsFixos.join(', '))}` : ''}`;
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
  if (r.modo === 'editar' && cvEnviadoAssinatura(r.cod)) { cvTrocaBloqueada(r.cod); return; }
  try {
    const word = /\.docx$/i.test(f.name) ? await cvWordImportar(f) : null; // Word vira PDF no padrão Love Sale (js/19)
    const txt = cvLimparTexto(word ? word.texto : await cvLerArquivo(f)); if (!txt.trim()) throw new Error('o arquivo está vazio');
    let pdf; if (/\.pdf$/i.test(f.name)) try { pdf = await cvGuardarPdf(f); } catch (e) { /* sem espaço ou navegação privada: a prévia segue em texto */ }
    cvAplicarImportacao(txt, { nome: f.name, tamanho: f.size, ...(pdf ? { pdf } : {}), ...(word ? word.arquivo : {}) });
  } catch (e) { r.erros.imp = (e.soImagem || e.semTexto ? '📄 Não dá para importar: ' : 'Não foi possível ler o arquivo: ') + e.message + '.'; salvarTela(); render(); }
}
function cvAplicarImportacao(txt, arquivo) {
  const r = S.rasc; const det = cvDetectarImportacao(txt);
  const { valores, diferentes } = cvManterValores(det, r.modo === 'editar' ? cvValores(r.cod) : {});
  r.det = { ...det, valores: { ...valores }, valoresDoc: { ...valores }, diferentes, original: txt, arquivo, base: det.conteudo, revisado: 0 };
  r.dados.conteudo = det.conteudo; delete r.erros.imp; delete r.erros.conteudo;
  salvarTela(); render();
  if (cvImpZero(r)) { toast(`${arquivo.nome}: arquivo lido, mas nenhum campo encontrado. Veja o aviso.`); return; }
  const g = cvGruposRevisao(r.det, r.dados.conteudo);
  toast(`${arquivo.nome}: ${g.total} campo(s)${g.preenchidos.length ? `, ${g.preenchidos.length} já preenchido(s)` : ''}${g.confirmar.length ? `, ${g.confirmar.length} precisa(m) de confirmação` : ''}. Confira em PRÉ-VISUALIZAR.`);
}
// alterações feitas depois da importação: variáveis revisadas (renomeadas/confirmadas) ou valores mudados
const cvImpValMudou = (r) => JSON.stringify(r.det.valores || {}) !== JSON.stringify(r.det.valoresDoc || {});
const cvImpAlterado = (r) => !!(r && r.det && (r.det.revisado || cvImpValMudou(r)));
let CV_TROCA_OK = false;
function cvAvisoTroca() {
  const r = S.rasc; const rv = r.det.revisado || 0; const dg = cvImpValMudou(r) ? 1 : 0;
  modal('Trocar o arquivo?', `<p class="mp">Você já mexeu nesta importação de <b>${esc(r.det.arquivo.nome)}</b>:</p><ul class="cv-lista">${rv ? `<li>revisou ${rv} variável(is) (nome trocado ou confirmado)</li>` : ''}${dg ? '<li>preencheu ou mudou valores na revisão</li>' : ''}</ul>
    <p class="mp">Se escolher outro arquivo, <b>essas alterações serão substituídas</b> pelo conteúdo do novo arquivo. Módulo, título e resumo ficam como estão.</p>`,
    [{ n: '📁 Escolher outro arquivo', cls: 'verm', fn: () => { fecharModal(); cvEscolherArquivo(); return false; } }], 'Manter o que fiz');
}
// abre a escolha do arquivo do computador, sem passar de novo pelos avisos do clique
function cvEscolherArquivo() { CV_TROCA_OK = true; const i = document.getElementById('cv-imp-arq'); if (i) i.click(); CV_TROCA_OK = false; }
function cvLimparImportacao() {
  const r = S.rasc; if (!r || !r.v3) return;
  if (r.det) r.dados.conteudo = r.modo === 'editar' ? dadosAtuais(ctrPorCod(r.cod)).conteudo || '' : '';
  r.det = null; delete r.erros.imp; salvarTela(); render();
  toast(r.modo === 'editar' ? 'Troca desfeita: o contrato continua com o arquivo atual.' : 'Importação limpa: arquivo e sugestões removidos. Os campos 1 a 4 ficaram como estavam.');
}
// renomear uma sugestão: troca todas as ocorrências no texto; nome que já existe liga os dois marcadores
// confirmar uma sugestão "a conferir" sem trocar o nome
function cvConfirmarSug(n) {
  const r = S.rasc; const v = r && r.det && r.det.detectadas[n]; if (!v) return;
  v.conferir = ''; v.confirmado = true; r.det.revisado = (r.det.revisado || 0) + 1; salvarTela(); render(); toast(`${cvRotuloClaro(n)} confirmado.`);
}
// confirmar no contrato já salvo (tela VARIÁVEIS): registra no histórico, sem criar versão
function cvConfirmarSalva(cod, n) {
  if (cvRecusaEdicao(cod)) return;
  const c = ctrPorCod(cod); const dt = c && cvDet(dadosAtuais(c), n); if (!dt) return;
  dt.conferir = ''; dt.confirmado = true; c.eventos.push({ em: agoraTxt(), por: ADM_NOME, txt: `Variável [${n}] conferida e confirmada.` }); gravarDB(); render(); toast(`[${n}] confirmada.`);
}
function cvRenomear(de, para, el) {
  const r = S.rasc; if (!r || !r.det || !r.det.detectadas[de]) return;
  para = String(para || '').replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!para || para === de) { if (el) el.value = de; return; }
  r.dados.conteudo = r.dados.conteudo.split('[' + de + ']').join('[' + para + ']');
  const v = r.det.detectadas[de]; const ja = r.det.detectadas[para]; const novo = {};
  const pendente = (x) => !!(x && x.conferir && x.opcoes); // a escolha entre valores diferentes continua até a pessoa responder
  Object.entries(r.det.detectadas).forEach(([k, x]) => {
    if (k === de) { if (!ja) novo[para] = { ...v, conferir: pendente(v) ? v.conferir : '' }; return; }
    if (k === para) { novo[k] = { ...x, originais: [...new Set([...x.originais, ...v.originais])], vezes: x.vezes + v.vezes, conferir: '', lacuna: x.lacuna && v.lacuna }; return; }
    novo[k] = x; });
  r.det.detectadas = novo; r.det.revisado = (r.det.revisado || 0) + 1;
  // 26/12/2026 · o valor acompanha o campo. Dois campos ligados com valores diferentes: a pessoa escolhe qual vale
  const vals = r.det.valores || {}; const a = String(vals[para] || '').trim(); const b = String(vals[de] || '').trim();
  ['valores', 'valoresDoc'].forEach((k) => { const o = r.det[k]; if (!o || o[de] === undefined) return; if (!String(o[para] || '').trim()) o[para] = o[de]; delete o[de]; });
  if (ja) { const x = novo[para]; const doc = [...new Set([...(ja.doc || []), ...(v.doc || [])])]; if (doc.length) x.doc = doc;
    const ops = [...new Set([...(pendente(ja) ? ja.opcoes : []), ...(pendente(v) ? v.opcoes : []), a, b].filter(Boolean))];
    if (ops.length > 1) { x.opcoes = ops; x.conferir = 'O documento traz valores diferentes para este campo: escolha qual vale'; x.confirmado = false; } }
  salvarTela(); render();
  toast(ja ? `[${de}] ligado a [${para}]: as ocorrências viraram a mesma variável.` : `[${de}] agora é [${para}] em todo o texto.`);
}
function cvValidar() {
  const d = S.rasc.dados; const e = {};
  if (!d.modulo) e.modulo = 'Escolha o módulo.';
  if (!d.titulo.trim()) e.titulo = 'Digite o nome do contrato.';
  if (!d.resumo.trim()) e.resumo = 'Digite o resumo do assunto.';
  if (S.rasc.modo !== 'editar' && !(S.rasc.det && d.conteudo.trim())) e.conteudo = 'Envie o arquivo do contrato (PDF, Word ou TXT).';
  S.rasc.erros = e; return !Object.keys(e).length;
}
// dados que serão gravados: na edição, a versão atual com os campos 1, 2 e 4 da tela (e o arquivo novo, se houve troca); no novo, o cadastro vazio com o que foi importado
function cvDadosParaGravar() {
  if (S.rasc.modo === 'editar') {
    const { modulo, titulo, resumo } = S.rasc.dados;
    const atual = copia(dadosAtuais(ctrPorCod(S.rasc.cod)));
    return { ...(S.rasc.det ? cvDadosTrocados(atual, S.rasc) : atual), modulo, titulo: titulo.trim(), resumo: resumo.trim() };
  }
  const r = S.rasc; const base = { ...dadosVazios(), varsExtras: [] };
  const imp = r.det ? { detectadas: r.det.detectadas, ignoradas: r.det.ignoradas, original: r.det.original, anexo: r.det.arquivo } : {};
  return { ...base, ...imp, modulo: r.dados.modulo, titulo: r.dados.titulo.trim(), resumo: r.dados.resumo.trim(), conteudo: r.dados.conteudo };
}
// 22/12/2026 · SALVAR CONTRATO: com os campos obrigatórios (1, 2, 4 e 5) preenchidos, grava o modelo com status CADASTRADO e volta
// para Todos os contratos. As variáveis de cada cliente (e-mails incluídos) podem ficar em branco: não interrompem o salvamento;
// a falta de e-mail só bloqueia o envio para assinatura, que continua sendo uma ação separada.
function cvSalvar(semCamposOk) {
  if (!cvValidar()) { render(); setTimeout(() => { const el = document.querySelector('.tem-erro .inp, .tem-erro input[type=file]'); if (el) el.focus(); }, 0); return; }
  if (S.rasc.modo === 'editar' && S.rasc.det && cvEnviadoAssinatura(S.rasc.cod)) { cvTrocaBloqueada(S.rasc.cod); return; }
  if (!semCamposOk && cvImpSemCampos(S.rasc)) { cvConfirmarSemCampos(); return; }
  const dados = cvDadosParaGravar();
  const r = S.rasc; const ed = r.modo === 'editar';
  const c = gravarContrato({ cod: ed ? r.cod : '', dados, motivo: ed ? (r.det ? `Arquivo trocado: ${r.det.arquivo.nome}` : 'Edição') : r.det ? `Importado de ${r.det.arquivo.nome}` : 'Criação', origem: !ed && r.det ? 'IMPORTADO' : undefined, status: 'CADASTRADO' });
  if (r.det && r.det.valores) Object.keys(r.det.detectadas).forEach((n) => { if (dados.conteudo.includes('[' + n + ']') && (r.det.valores[n] !== undefined || (r.det.valoresDoc || {})[n] !== undefined || cvValores(c.cod)[n] !== undefined)) cvGuardarValor(c.cod, n, r.det.valores[n] || ''); });
  fecharModal(); S.rasc = null; S.destaque = c.cod; S.recemSalvo = c.cod; S.view = { t: 's-todos' }; salvarTela(); render(); window.scrollTo(0, 0);
  toast(`Contrato salvo · Nº ${c.cod}${ed ? ' · versão ' + versaoAtual(c).versao : ''} · status ${c.status === 'CADASTRADO' ? 'Cadastrado' : c.status}.${cvConferir(dados).length ? ` ${cvConferir(dados).length} variável(is) a conferir em Editar variáveis.` : ''}${cvFaltaEmail(dados, c.cod) ? ` Complete os e-mails das partes em Assinatura digital.` : ''}`);
}
const cvCaixa = (t, cor, corpo, bts) => `<div class="cv-caixa ${cor}" role="dialog" aria-modal="true" aria-label="${esc(t)}"><div class="cv-caixa-top">${esc(t)}<button class="cv-caixa-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div><div class="cv-caixa-corpo">${corpo}</div><div class="cv-caixa-pe">${bts}</div></div>`;
function cvPrevia() {
  const r = S.rasc; const ed = r.modo === 'editar'; const d = ed ? cvDadosParaGravar() : r.dados; S.pop = { t: 'cv-previa' };
  const dp = ed ? d : { ...d, anexo: r.det && r.det.arquivo, detectadas: r.det && r.det.detectadas };
  popup(cvCaixa('👁️ PRÉ-VISUALIZAR CONTRATO', 'azul', cvPdfQuadro(cvPdfTela(dp)), '<button class="btn navy" data-act="pop-fechar">FECHAR</button>'), 'cv-pop cv-pop-pdf');
  cvMostrarPdf(cvPdfDados(dp, r.det ? cvComExtenso(dp.conteudo, r.det.valores) : cvValoresAtuais(r.cod)));
}

// ----- 2 · TODOS OS CONTRATOS e 3 · POR MÓDULO: grid padrão MÓDULO · TÍTULO · Nº CONTRATO · ABRIR · EDITAR CONTEÚDO · EDITAR VARIÁVEIS · ENVIAR D4SIGN · SAIR -----
// 24/12/2026 · ENVIAR D4SIGN é só visual nesta rodada: aparência normal, sem ação no clique. A assinatura simulada continua na aba Assinatura digital.
function cvGrid(cods, vazio) {
  const linhas = cods.map((cod) => {
    const c = ctrPorCod(cod); const d = dadosAtuais(c);
    return `<tr class="${S.recemSalvo === cod ? 'nova' : ''} ${c.retirado ? 'cv-ret' : ''}">
      <td data-r="Módulo">${esc(d.modulo || '—')}</td>
      <td data-r="Título"><span class="g-nome">${esc(d.titulo || 'sem título')}</span>${cvFaltaEmail(d, c.cod) ? '<span class="cv-tag-falta" title="' + esc(CV_ALERTA_EMAIL) + '">⚠ sem e-mail das partes</span>' : ''}<span class="cv-tag-rasc${c.status === 'CADASTRADO' ? ' cv-tag-cad' : ''}" title="${esc((STATUS[c.status] || ['', ''])[1])}">${c.status === 'CADASTRADO' ? 'Cadastrado' : esc(c.status)}${d.detectadas ? ` · ${varsDoTexto(d.conteudo).length} ${varsDoTexto(d.conteudo).length === 1 ? 'variável' : 'variáveis'}${cvConferir(d).length ? ` · ${cvConferir(d).length} a conferir` : ''}` : ''}</span>${c.retirado ? `<span class="cv-tag-ret">fora do grid desde ${esc(c.retirado.em)}</span>` : ''}</td>
      <td data-r="Nº contrato"><b class="g-cod">${cod}</b></td>
      <td><div class="g-acoes">${c.retirado ? `<button class="gb" data-act="cv-devolver" data-cod="${cod}"><span aria-hidden="true">↩</span>Devolver</button>` : `
        <button class="gb prim" data-act="cv-abrir" data-cod="${cod}"><span aria-hidden="true">📂</span>Abrir</button>
        <button class="gb" data-act="cv-editar" data-cod="${cod}"><span aria-hidden="true">✏️</span>Editar conteúdo</button>
        <button class="gb" data-act="cv-ir" data-v="s-vars" data-cod="${cod}"><span aria-hidden="true">🔤</span>Editar variáveis</button>
        <button class="gb" type="button"><span aria-hidden="true">✍️</span>Enviar D4Sign</button>
        <button class="gb" data-act="cv-sair" data-cod="${cod}"><span aria-hidden="true">✖</span>Excluir definitivamente</button>`}</div></td></tr>`;
  }).join('');
  return `<div class="tabwrap"><table class="g-tab cv-tab"><thead><tr><th>MÓDULO</th><th>TÍTULO</th><th>Nº CONTRATO</th><th class="g-th-acoes">AÇÕES</th></tr></thead>
    <tbody>${linhas || `<tr><td colspan="4" class="vazio-t">${vazio}</td></tr>`}</tbody></table></div>`;
}
function cvRetiradosBt(n) { return n ? `<button class="link cv-ret-bt" data-act="cv-ret-ver">${S.cvRet ? 'Esconder' : 'Mostrar'} os ${n} contrato(s) fora do grid</button>` : ''; }
function cvTodosHTML() {
  const ret = cvCods(true).length - cvCods().length;
  // ordem das linhas: cvCodsRecentes
  return cvPagina('s-todos', '📚', 'TODOS OS CONTRATOS', 'Mais recentes primeiro',
    `<div class="cv-linha cv-topo-todos"><span class="cv-sub"><b>${cvCods().length}</b> contrato(s) no grid</span><button class="btn azul cv-criar" data-act="cv-ir" data-v="s-cad"><span aria-hidden="true">＋</span> CRIAR CONTRATO</button></div>
    ${cvGrid(cvCodsRecentes(S.cvRet), 'Nenhum contrato cadastrado.')}
    <div class="cv-linha">${cvRetiradosBt(ret)}</div>
    ${cvPlanilhaHTML()}`);
}
// link da planilha do Armando, o que entrou e o que ficou pendente (com o motivo)
function cvPlanilhaHTML() {
  const pl = DB.cv && DB.cv.planilha; const url = typeof CV_PLANILHA_URL !== 'undefined' ? CV_PLANILHA_URL : '';
  if (!url) return '';
  const entrou = pl ? pl.cods.filter((k) => DB.ctrs[k]) : [];
  return `<div class="cv-planilha"><div class="cv-planilha-top"><a class="btn contorno cv-pl-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">📊</span> PLANILHA DE CONTRATOS</a>
    <span class="cv-mini"><b>${entrou.length}</b> contratos vieram desta planilha</span></div></div>`;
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
// PDF do contrato: o da planilha ou o enviado em CRIAR CONTRATO. Sem PDF, vale o que está em cvPdfAchar, logo abaixo.
const cvPdfDe = (d) => (d.planilha && typeof CV_PLANILHA_PDFS !== 'undefined' && CV_PLANILHA_PDFS[d.planilha.linha]) || (d.anexo && d.anexo.pdf ? { enviado: d.anexo.pdf, arquivo: d.anexo.nome.replace(/\.docx$/i, '.pdf') } : null);
// 26/12/2026 · todo contrato abre em páginas. A ordem é: o PDF dele (cvPdfDe); o PDF da planilha, se for o mesmo documento (cvPdfModelo);
// e, sem nenhum dos dois, páginas montadas na hora com o texto e os valores (js/18 · cvTextoParaPdf).
const cvPdfTexto = (d) => ({ texto: String(d.conteudo || ''), arquivo: (d.titulo || 'Contrato') + '.pdf' });
const cvPdfTela = (d) => cvPdfDe(d) || cvPdfTexto(d);
async function cvPdfDoTexto(texto, vals) {
  const x = await fetch('arquivos/padrao/logo-love-sale.png');
  if (!x.ok) throw new Error('logo não carregou');
  const r = await cvTextoParaPdf(texto, vals, new Uint8Array(await x.arrayBuffer()));
  return { b: r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.length), fora: r.fora };
}
// É o mesmo documento da planilha? Compara o texto fixo (sem os campos) com o do próprio PDF. Cláusula mudada, incluída ou retirada: não é.
// Mesmo nome e tamanho de arquivo aceita só a diferença do dado pessoal que a cópia da planilha trocou, e só se o texto não foi editado depois.
// caixa marcada e caixa vazia contam como texto: o PDF da planilha não mostraria a marca
const cvSoTexto = (t) => String(t || '').replace(/\[\s*x\s*\]|[☑☒]/gi, ' caixamarcada ').replace(/\[\s*\]|☐/g, ' caixavazia ').replace(/\[[^\[\]\n]*\]/g, ' ').toLowerCase();
const cvPalavrasDoc = (t) => (cvSoTexto(t).match(/[\p{L}\p{N}]+/gu) || []);
function cvParecido(a, b) {
  const n = {}; let iguais = 0;
  a.forEach((p) => { n[p] = (n[p] || 0) + 1; });
  b.forEach((p) => { if (n[p] > 0) { n[p]--; iguais++; } });
  return a.length || b.length ? 2 * iguais / (a.length + b.length) : 0;
}
const CV_MODELO_DE = new Map();
function cvPdfModelo(d) {
  if (d.planilha || typeof CV_PLANILHA_MODELOS === 'undefined' || !cvPalavrasDoc(d.conteudo).length) return Promise.resolve(null);
  const chave = JSON.stringify([d.conteudo, d.original, d.anexo && [d.anexo.nome, d.anexo.tamanho]]);
  if (!CV_MODELO_DE.has(chave)) CV_MODELO_DE.set(chave, cvAcharModelo(d).catch(() => { CV_MODELO_DE.delete(chave); return null; }));
  return CV_MODELO_DE.get(chave);
}
async function cvAcharModelo(d) {
  const meu = cvPalavrasDoc(d.conteudo);
  const cand = CV_PLANILHA_MODELOS.filter((m) => CV_PLANILHA_PDFS[m.linha]).map((m) => ({ pdf: CV_PLANILHA_PDFS[m.linha], nota: cvParecido(meu, cvPalavrasDoc(m.texto)),
    arquivo: !!d.anexo && d.anexo.tamanho === m.tamanho && cvNomeArq(d.anexo.nome) === cvNomeArq(m.arquivo) })).filter((m) => m.nota >= 0.85).sort((a, b) => b.nota - a.nota).slice(0, 3);
  for (const m of cand) {
    const doPdf = cvDetectarImportacao(cvLimparTexto(await cvLerPdf(await cvPdfBytes(m.pdf)))).conteudo;
    if (cvPalavrasDoc(doPdf).join('') === meu.join('') && (doPdf.match(RX_VAR) || []).length === (d.conteudo.match(RX_VAR) || []).length) return m.pdf;
    const semEdicao = d.original && cvPalavrasDoc(cvDetectarImportacao(d.original).conteudo).join('') === meu.join('');
    if (m.arquivo && semEdicao && cvParecido(meu, cvPalavrasDoc(doPdf)) >= 0.95) return m.pdf;
  }
  return null;
}
// acha o que mostrar: { pdf, b, pronto (valores já escritos), fora (símbolos trocados) }
async function cvPdfAchar(x) {
  const ler = async (pdf) => { try { return pdf && !pdf.texto ? await cvPdfBytes(pdf) : null; } catch (e) { return null; } };
  if (x.prontoEditor) return { pdf: x.pdf, b: x.prontoEditor, pronto: true, editado: true, fora: [] };
  if (x.dados.anexo?.editado) {
    const b = await cvPdfBytes(x.pdf);
    if (!b) throw new Error('O PDF desta versão não está disponível.');
    const r = await cvePreencher(b, x.dados, x.vals);
    return { pdf: x.pdf, b: r.bytes, pronto: true, editado: true, fora: [], remontado: r.remontado };
  }
  let b = await ler(x.pdf); if (b) return { pdf: x.pdf, b };
  const m = await cvPdfModelo(x.dados); b = await ler(m); if (b) return { pdf: m, b };
  const pdf = cvPdfTexto(x.dados); return { pdf, pronto: true, ...(await cvPdfDoTexto(pdf.texto, cvCheios(x.vals || {}))) };
}
// PDF enviado em CRIAR CONTRATO: guardado neste navegador (IndexedDB; o localStorage não comporta arquivo), para a prévia e o ABRIR
// mostrarem o próprio arquivo. No sistema real ficará no armazenamento do servidor.
const cvBancoPdf = () => new Promise((ok, erro) => { const q = indexedDB.open('lovesale-contratos-pdf', 1); q.onupgradeneeded = () => q.result.createObjectStore('pdfs'); q.onsuccess = () => ok(q.result); q.onerror = () => erro(q.error); });
async function cvPdfBanco(modo, fn) {
  const bd = await cvBancoPdf();
  try { return await new Promise((ok, erro) => { const tx = bd.transaction('pdfs', modo); const q = fn(tx.objectStore('pdfs')); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => erro(tx.error); }); } finally { bd.close(); }
}
async function cvGuardarPdf(f) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; const bytes = await f.arrayBuffer();
  await cvPdfBanco('readwrite', (st) => st.put(new Blob([bytes], { type: 'application/pdf' }), id)); return id;
}
// 22/12/2026 · o contrato aparece sempre no próprio PDF, com os valores escritos no lugar dos marcadores (js/14-pdf-valores.js).
// Sem valor preenchido, é o arquivo original, sem mudança. O quadro é o mesmo em ABRIR e PRÉ-VISUALIZAR.
const CV_PDF_BYTES = {}; let CV_PDF_VEZ = 0, CV_PDF_ULT = [];
async function cvPdfBytes(pdf) {
  const k = pdf.enviado || pdf.arquivo; if (CV_PDF_BYTES[k]) return CV_PDF_BYTES[k];
  let b; if (pdf.enviado) { const x = await cvPdfBanco('readonly', (st) => st.get(pdf.enviado)); b = x && await x.arrayBuffer(); } else { const x = await fetch(cvPdfCaminho(pdf)); b = x.ok && await x.arrayBuffer(); }
  if (b) CV_PDF_BYTES[k] = b; return b || null;
}
// celular: os contratos da planilha usam a imagem pronta de cada página, mais leve
const cvPdfCelular = () => matchMedia('(pointer: coarse), (max-width: 760px)').matches;
const cvPdfCaminho = (pdf) => 'arquivos/planilha/' + encodeURIComponent(pdf.arquivo);
const cvPdfQuadro = (pdf) => `<div class="cv-pdf-info"><span class="cv-mini">📄 <span class="cv-pdf-nome">${esc(pdf.arquivo.replace(/^\d+-/, ''))}</span><span class="cv-pdf-obs"></span></span><a class="btn contorno cv-pdf-abrir" target="_blank" rel="noopener" hidden>Abrir em nova aba</a><a class="btn contorno cv-baixar" hidden>Baixar PDF</a></div>
    <div class="cv-pdf-q" aria-live="polite"><p class="cv-vazio">Carregando o PDF…</p></div>`;
// x: { pdf, dados, conteudo, detectadas, vals, titulo }
async function cvMostrarPdf(x) {
  const vez = ++CV_PDF_VEZ; const q = document.querySelector('#modal .cv-pdf-q') || document.querySelector('.cv-pdf-q'); if (!q) return; // a janela aberta vale mais que a tela de trás
  const erro = (m) => { q.innerHTML = `<p class="cv-vazio" role="alert">${m}</p>`; };
  if (!x.pdf.enviado && !x.pdf.paginas && !x.pdf.texto.trim()) { erro('Este contrato ainda não tem texto. Envie o arquivo para ver as páginas.'); return; }
  let a0; try { a0 = await cvPdfAchar(x); } catch (e) { console.warn('Contratos: páginas do contrato', e); }
  if (vez !== CV_PDF_VEZ || !q.isConnected) return;
  if (!a0) { erro('Não foi possível carregar as páginas do contrato. Recarregue a página.'); return; }
  const b = a0.b; x = { ...x, pdf: a0.pdf };
  const nome = q.parentElement.querySelector('.cv-pdf-nome'); if (nome) nome.textContent = x.pdf.arquivo.replace(/^\d+-/, '') + (a0.editado ? (a0.remontado ? ' · visual adaptado aos valores' : '') : a0.pronto ? ' · páginas montadas com o texto do contrato' : '');
  const vals = cvCheios(x.vals || {}); const tem = !a0.pronto && Object.keys(vals).length; let res = null, falhou = false;
  if (tem) try { res = await cvPdfValores(b, x.conteudo, vals, x.detectadas); } catch (e) { falhou = true; console.warn('Contratos: valores no PDF', e); }
  if (vez !== CV_PDF_VEZ || !q.isConnected) return;
  const bytes = res ? res.bytes : b; const novo = (u) => URL.createObjectURL(new Blob([u], { type: 'application/pdf' })); const url = novo(bytes); const velhos = CV_PDF_ULT; if (velhos.length) setTimeout(() => velhos.forEach((u) => URL.revokeObjectURL(u)), 60000); CV_PDF_ULT = [url];
  const caixa = q.parentElement; const a = caixa.querySelector('.cv-pdf-abrir'); if (a) { a.href = url; a.hidden = false; }
  const baixar = caixa.querySelector('.cv-baixar');
  baixar.href = url;
  baixar.download = x.pdf.arquivo;
  baixar.hidden = false;
  const obs = caixa.querySelector('.cv-pdf-obs'); if (obs) obs.innerHTML = falhou ? ' · <b class="cv-falta-txt">Não foi possível escrever os valores neste PDF: este é o arquivo original.</b>' : res && res.faltaram.length ? ` · <b class="cv-falta-txt">Sem lugar achado no PDF: ${esc(res.faltaram.map((n) => cvRotuloClaro(n)).join(', '))}</b>` : a0.fora && a0.fora.length ? ` · <b class="cv-falta-txt">A letra do PDF não tem ${esc(a0.fora.join(' '))}: aparece como “?”.</b>` : '';
  // 28/12/2026 · as páginas são desenhadas aqui, sempre uma embaixo da outra. O leitor do navegador guarda a opção "duas páginas"
  // e a aplica em todo PDF: sobrava uma área cinza ao lado de cada página.
  const temImagens = !x.pdf.enviado && !a0.pronto;
  if (temImagens && cvPdfCelular()) { await cvPdfImagens(q, x, res); return; }
  q.innerHTML = '<p class="cv-vazio" role="status">Abrindo o PDF…</p>';
  try { await cvPdfTelas(q, x, bytes, () => vez === CV_PDF_VEZ && q.isConnected); }
  catch (e) {
    console.warn('Contratos: páginas do PDF', e); if (vez !== CV_PDF_VEZ || !q.isConnected) return;
    if (temImagens) await cvPdfImagens(q, x, res); else erro('Não foi possível mostrar este PDF aqui. Use “Abrir em nova aba”.');
  }
}
function cvPdfColuna(x) { const c = document.createElement('div'); c.className = 'cv-pdf-pags'; c.tabIndex = 0; c.setAttribute('role', 'group'); c.setAttribute('aria-label', `Páginas do contrato · ${x.titulo || ''}`); return c; }
// desenha cada página do próprio arquivo (já com os valores) numa tela, uma inteira abaixo da outra.
// O leitor (pdf.js, public/vendor/pdfjs) só é carregado aqui. Desenha as páginas perto da área visível e solta as distantes: contrato longo não pesa.
let CV_LEITOR = null;
function cvLeitorPdf() {
  const pasta = new URL('../../../public/vendor/pdfjs/', document.baseURI).href;
  CV_LEITOR = CV_LEITOR || (async () => { await import(pasta + 'compat.mjs'); await import(pasta + 'pdf.worker.mjs'); return { lib: await import(pasta + 'pdf.mjs'), pasta }; })();
  CV_LEITOR.catch(() => { CV_LEITOR = null; });
  return CV_LEITOR;
}
let CV_DOC_ULT = null;
async function cvPdfTelas(q, x, bytes, vale) {
  const { lib, pasta } = await cvLeitorPdf(); if (!vale()) return;
  if (CV_DOC_ULT) { CV_DOC_ULT.fim(); CV_DOC_ULT = null; }
  const tarefa = lib.getDocument({ data: new Uint8Array(bytes).slice(), standardFontDataUrl: pasta + 'standard_fonts/', wasmUrl: pasta + 'wasm/', verbosity: 0 });
  const doc = await tarefa.promise; if (!vale()) { tarefa.destroy(); return; }
  const caixa = cvPdfColuna(x); const telas = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i); if (!vale()) { tarefa.destroy(); return; }
    const v = pg.getViewport({ scale: 1 }); const c = document.createElement('canvas'); c.width = c.height = 1;
    c.style.aspectRatio = `${v.width} / ${v.height}`; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Página ${i} de ${doc.numPages} · ${x.titulo || ''}`);
    caixa.append(c); telas.push({ c, pg, v, on: false, vez: null });
  }
  const desenhar = async (t) => { // a folha antiga fica até a nova terminar; largura de 1240, a mesma das páginas da planilha
    const nova = document.createElement('canvas'); const vp = t.pg.getViewport({ scale: 1240 / t.v.width }); nova.width = Math.round(vp.width); nova.height = Math.round(vp.height);
    t.vez = t.pg.render({ canvas: nova, viewport: vp });
    try { await t.vez.promise; } catch (e) { if (e && e.name === 'RenderingCancelledException') return; throw e; } finally { t.vez = null; }
    if (!t.on) return; t.c.width = nova.width; t.c.height = nova.height; t.c.getContext('2d').drawImage(nova, 0, 0); nova.width = nova.height = 0; t.c.dataset.pronta = '1';
  };
  q.replaceChildren(caixa);
  const rola = getComputedStyle(caixa).overflowY === 'auto' ? caixa : null; // na janela quem rola é a coluna: a folga vale para ela
  const olho = new IntersectionObserver((es) => es.forEach((en) => { const t = telas.find((k) => k.c === en.target);
    if (en.isIntersecting && !t.on) { t.on = true; desenhar(t).catch((e) => { t.on = false; console.warn('Contratos: página do PDF', e); }); }
    else if (!en.isIntersecting && t.on) { t.on = false; if (t.vez) t.vez.cancel(); t.c.width = t.c.height = 1; delete t.c.dataset.pronta; } }), { root: rola, rootMargin: '1200px 0px' });
  CV_DOC_ULT = { fim: () => { olho.disconnect(); tarefa.destroy(); } };
  telas.forEach((t) => olho.observe(t.c));
}
// contratos da planilha, no celular ou quando o leitor não carrega: usa a imagem de cada página e escreve por cima os mesmos trechos do PDF preenchido
async function cvPdfImagens(q, x, res) {
  const lin = x.pdf.arquivo.slice(0, 2); const caixa = cvPdfColuna(x);
  for (let i = 0; i < x.pdf.paginas; i++) {
    const im = new Image(); im.width = 1240; im.height = 1754; im.alt = `Página ${i + 1} de ${x.pdf.paginas} · ${x.titulo || ''}`; im.src = `arquivos/planilha/paginas/${lin}-${i + 1}.webp`; caixa.append(im);
    const pg = res && res.paginas[i]; if (!pg || !pg.escrever.length) continue;
    im.decode().then(() => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.setAttribute('role', 'img'); c.setAttribute('aria-label', im.alt); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const k = c.width / pg.larg; const Y = (y) => (pg.alt - y) * k;
      pg.apagar.forEach((r) => { const px = g.getImageData(Math.max(0, Math.round(r.x0 * k) - 3), Math.round(Y((r.y0 + r.y1) / 2)), 1, 1).data; g.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`; g.fillRect(r.x0 * k, Y(r.y1), (r.x1 - r.x0) * k, (r.y1 - r.y0) * k); });
      pg.escrever.forEach((w) => { const n = w.cor.split(' ').map(Number); g.fillStyle = / rg$/.test(w.cor) ? `rgb(${n.slice(0, 3).map((v) => Math.round(v * 255)).join(',')})` : / g$/.test(w.cor) ? `rgb(${[0, 0, 0].map(() => Math.round(n[0] * 255)).join(',')})` : 'black'; g.font = `${w.neg ? 700 : 400} ${w.tam * k}px Arial, Helvetica, sans-serif`; g.fillText(w.txt, w.x * k, Y(w.y), w.w * k + 1); });
      im.replaceWith(c); }).catch(() => {});
  }
  q.replaceChildren(caixa);
}
const cvPdfDados = (d, vals) => ({ pdf: cvPdfTela(d), dados: d, conteudo: d.conteudo, detectadas: d.detectadas, vals, titulo: d.titulo });
// Histórico: o PDF daquela versão, com os valores do envio dela ou, sem envio, os que ela tinha quando foi substituída
function cvValoresDaVersao(cod, v) {
  const reg = cvRegDaVersao(cod, v.versao);
  const guardado = reg && reg.valores ? reg : v !== versaoAtual(ctrPorCod(cod)) && v.valores ? v : null;
  if (!guardado) return cvComExtenso(v.dados.conteudo, cvValores(cod));
  if (guardado.extenso) return guardado.valores; // já guardado com os campos por extenso
  // guardado antes de 26/12/2026: continua como a pessoa viu (só [X POR EXTENSO] era calculado)
  const r = { ...guardado.valores };
  Object.keys(r).forEach((b) => { const n = b + ' POR EXTENSO'; if (r[b] && varsDoTexto(v.dados.conteudo).includes(n)) r[n] = cvExtensoReais(r[b]) || ''; });
  return r;
}
const cvValoresAtuais = (cod) => cvValoresDaVersao(cod, versaoAtual(ctrPorCod(cod)));
// campos preenchidos com outro valor de uma versão para a outra (O que mudou, no Histórico)
function cvValoresMudados(cod, ant, v) {
  const a = cvValoresDaVersao(cod, ant); const b = cvValoresDaVersao(cod, v);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((n) => (a[n] || '') !== (b[n] || '')).map((n) => `[${n}]`);
}
function cvAbrirVersao(cod, n) {
  const c = ctrPorCod(cod); const v = c && c.versoes.find((x) => x.versao === Number(n)); if (!v) return;
  const pdf = cvPdfTela(v.dados);
  S.pop = { t: 'cv-versao' };
  popup(cvCaixa(`📂 CONTRATO Nº ${cod} · VERSÃO ${v.versao}`, 'azul', cvPdfQuadro(pdf), '<button class="btn navy" data-act="pop-fechar">FECHAR</button>'), 'cv-pop cv-pop-pdf');
  cvMostrarPdf(cvPdfDados(v.dados, cvValoresDaVersao(cod, v)));
}
function cvAbrir(cod) {
  const c = ctrPorCod(cod); if (!c) return; const d = dadosAtuais(c); const pdf = cvPdfTela(d);
  S.pop = { t: 'cv-abrir' }; S.destaque = cod; salvarTela(); // Assinatura digital e Variáveis, no menu, seguem com este contrato
  popup(cvCaixa(`📂 CONTRATO Nº ${cod} · ${d.titulo || 'sem título'}`, 'azul', `${cvPdfQuadro(pdf)}${d.planilha && d.planilha.aviso ? `<p class="cv-mini cv-falta-txt">⚠ ${esc(d.planilha.aviso)}</p>` : ''}`,
    `<button class="btn contorno" data-act="cv-ir" data-v="s-ver" data-cod="${cod}">🕓 Histórico</button><button class="btn navy" data-act="pop-fechar">FECHAR</button>`), 'cv-pop cv-pop-pdf');
  cvMostrarPdf(cvPdfDados(d, cvValoresAtuais(cod)));
}
function cvPedirEdicao(cod) {
  S.pop = { t: 'cv-editar' };
  popup(cvCaixa('✏️ EDITAR CONTRATO · ATENÇÃO', 'azul', CV_ALERTA_EDITAR, `<button class="btn contorno" data-act="pop-fechar">✖ CANCELAR</button><button class="btn navy" data-act="cv-editar-ok" data-cod="${cod}">✏️ CONTINUAR EDITANDO</button>`));
}

// ----- seletor módulo · título · número (Variáveis e Assinatura digital) -----
// mesma ordem de TODOS OS CONTRATOS: os de cima da lista (mais completos ou recém-criados) aparecem primeiro nos três campos
const cveBotaoPdf = cod => `<div><button type="button" class="btn contorno" data-act="cv-abrir" data-cod="${esc(cod)}">Abrir PDF</button></div>`;
function cvSeletor(cod) {
  const d = dadosAtuais(ctrPorCod(cod)); const lista = cvCodsRecentes();
  const mods = [...new Set(lista.map((k) => dadosAtuais(DB.ctrs[k]).modulo || '—'))];
  const doMod = lista.filter((k) => (dadosAtuais(DB.ctrs[k]).modulo || '—') === (d.modulo || '—'));
  return `<div class="cv-sel3">
    <label class="f-campo"><span class="f-rot">Módulo</span><select class="inp" id="cv-s-mod">${mods.map((m) => `<option ${m === (d.modulo || '—') ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
    <label class="f-campo"><span class="f-rot">Título</span><select class="inp" id="cv-s-cod">${doMod.map((k) => `<option value="${k}" ${k === cod ? 'selected' : ''}>${esc(dadosAtuais(DB.ctrs[k]).titulo || 'sem título')}</option>`).join('')}</select></label>
    <label class="f-campo"><span class="f-rot">Nº contrato</span><select class="inp" id="cv-s-num">${lista.map((k) => `<option ${k === cod ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>`;
}
const cvValido = (k) => !!(k && DB.ctrs[k] && !DB.ctrs[k].retirado);
// contrato da tela: o escolhido no seletor; senão o último salvo, aberto ou usado em outra tela (S.destaque, guardado por ir() e cvAbrir);
// senão o primeiro com e-mails completos. Assim o menu lateral não troca o contrato com que a pessoa estava trabalhando.
const cvCodDaTela = () => [S.view.cod, S.destaque].find(cvValido) || cvCodPadrao();

// ----- 4 · VARIÁVEIS -----
// PENDENTE · as variáveis ainda não estão ligadas às tabelas do Diego (módulo não entregue): o valor vem do arquivo ou é digitado.
// Os avisos "vínculo pendente" e "IMPORTANTE · VARIÁVEIS VÊM DO MÓDULO DE TABELAS DO DIEGO" saíram da tela em 23/12/2026, a pedido; a ligação entra no projeto oficial, com o banco de dados.
// "▢" marca, no trecho guardado, o lugar do próprio campo: na tela aparece o nome da variável.
const cvTrecho = (n, contexto) => String(contexto || '').replaceAll('▢', '[' + n + ']');
// 23/12/2026 · preenchidas primeiro; em cada grupo, as "a conferir" na frente e o resto na ordem do contrato.
// A ordem é a de quando a tela abre: o cartão não muda de lugar enquanto a pessoa digita.
function cvOrdemVars(vs, d, vals) {
  const peso = (n) => {
    const cheia = String(vals[n] || '').trim() ? 0 : 2;
    return cheia + ((cvDet(d, n) || {}).conferir ? 0 : 1);
  };
  return vs.slice().sort((a, b) => peso(a) - peso(b));
}
// origem e trecho ficam recolhidos: à vista, só o nome e o valor
const cvVarDetalhes = (n, linhas) => `<details class="cv-var-mais"><summary>Ver detalhes<span class="sr"> de ${esc(n)}</span></summary>${linhas.filter(Boolean).map((x) => `<small class="cv-var-de">${esc(x)}</small>`).join('')}</details>`;
function cvVarsHTML() {
  const cod = cvCodDaTela(); if (!cod) return cvPagina('s-vars', '🔤', 'VARIÁVEIS DO CONTRATO', '', '<p class="cv-vazio">Nenhum contrato no grid.</p>');
  S.view.cod = cod; const d = dadosAtuais(ctrPorCod(cod)); const vs = cvVarsDe(d); const partes = cvPartes(d);
  const semCampo = partes.filter((p) => !p.email); // e-mail fora do documento: preenchido na Assinatura digital
  const vals = cvValores(cod); const trava = cvTravaTxt(cod);
  const soLeitura = trava && !cvRegAtual(cod).digitados; // envio antigo: o que está na tela é o que foi no documento
  const doc = cvValoresAtuais(cod); const calculadas = cvCalculadas(d);
  const cards = cvOrdemVars(vs, d, vals).map((n) => { const dt = cvDet(d, n);
    const errado = soLeitura ? '' : cvValorRuim(n, vals[n], d.conteudo); const aviso = cvEmailRuim(n, vals[n]) || errado;
    return `<div class="cv-var ${aviso ? 'email-ruim' : ''} ${dt && dt.conferir ? 'conf' : ''}"><b>[${esc(n)}]</b>${cvAvisoHTML(n, d.conteudo, aviso)}
      <label class="cv-var-val"><span>Valor</span><input class="inp" data-cvval="${esc(n)}" data-cod="${cod}" value="${esc(vals[n] || '')}" maxlength="200" placeholder="vazio · o documento mostra o marcador"${errado ? ' aria-invalid="true"' : ''}${trava ? ' readonly' : ''}></label>
      ${dt && dt.conferir && !trava ? `<span class="cv-var-st"><span class="cv-st conf">⚠ conferir · ${esc(dt.conferir)}</span><button type="button" class="g-bt" data-act="cv-var-conf" data-cod="${cod}" data-n="${esc(n)}">✔ Confirmar</button></span>` : ''}
      ${cvVarDetalhes(n, [cvDescVar(n, d.modulo), dt ? `no documento: ${dt.originais.map((x) => cvOrigTxt(dt, x)).join(' ')}${dt.vezes > 1 ? ` · ${dt.vezes}×` : ''}` : '', dt && dt.contexto ? `trecho: …${cvTrecho(n, dt.contexto)}` : ''])}</div>`
      + calculadas.filter(([, b]) => b === n).map(([x]) => `<div class="cv-var calc"><b>[${esc(x)}]</b><label class="cv-var-val"><span>Valor</span><input class="inp" data-cvcalc="${esc(n)}" data-cvext="${esc(x)}" value="${esc(doc[x] || '')}" placeholder="preenchido pelo sistema" readonly></label>
      ${cvVarDetalhes(x, [`calculada automaticamente a partir de [${n}] · não precisa preencher`])}</div>`).join(''); }).join('');
  return cvPagina('s-vars', '🔤', 'VARIÁVEIS DO CONTRATO', 'Escolha módulo, título e número · aparecem só os campos do documento',
    `${cvSeletor(cod)}${cveBotaoPdf(cod)}
    <p class="cv-sub"><b>${vs.length === 1 ? '1 variável' : vs.length + ' variáveis'} deste contrato</b>${partes.length ? ` · partes: ${partes.map((p) => esc(p.parte)).join(', ')}` : ''}</p>
    ${trava ? `<div class="cv-det" role="status"><p>🔒 <b>Somente leitura.</b> ${esc(trava)}</p></div>` : cvDetResumoHTML(d, vs)}
    ${!partes.length || semCampo.length ? `<p class="cv-mini">${partes.length ? `O documento não tem campo de e-mail para: <b>${semCampo.map((p) => esc(p.parte)).join(', ')}</b>. O endereço é preenchido` : 'O documento não identifica quem vai assinar. O destinatário é informado'} na <button type="button" class="link" data-act="cv-ir" data-v="s-ass" data-cod="${cod}">Assinatura digital</button>.</p>` : ''}
    ${vs.length && !trava ? `<p class="cv-mini" id="cv-val-salvo">${cvSalvoTxt(cod)}</p>` : ''}
    <div class="cv-vars">${cards || '<p class="cv-vazio">Este contrato ainda não tem variáveis.</p>'}</div>
    <div class="cv-bts">${cvVoltar()}<button class="btn navy" data-act="cv-ir" data-v="s-ass" data-cod="${cod}"><span aria-hidden="true">✍️</span> IR PARA ASSINATURA DO Nº ${esc(cod)}</button></div>`);
}
// valores digitados em VARIÁVEIS: ficam no rascunho do contrato (DB.cv.valores[cod]); vazio = o documento volta a mostrar o marcador
// 24/12/2026 · versão enviada ou assinada: valem os valores registrados no envio, só para leitura, até existir uma versão nova
// 29/12/2026 · o envio guarda também o que foi digitado (digitados): o valor inválido não vai no documento, mas continua aqui, em vermelho
const cvValores = (cod) => { DB.cv.valores = DB.cv.valores || {}; const r = cvRegAtual(cod); return (r && (r.digitados || r.valores)) || DB.cv.valores[cod] || {}; };
const cvTravaTxt = (cod) => { const r = cvRegAtual(cod); return r ? `${r.cancelado ? `O envio da versão ${r.versao} foi cancelado` : `A versão ${r.versao} já foi ${cvRegAssinado(r) ? 'assinada' : 'enviada para assinatura'}`}. Os valores ficam só para leitura até existir uma nova versão do contrato.` : ''; };
function cvRecusaEdicao(cod) { const t = cvTravaTxt(cod); if (!t) return false; render(); toast(t); return true; }
// campo digitado em Editar variáveis: confere o envio no navegador antes de gravar (a tela pode estar aberta desde antes dele)
function cvEditarValor(cod, nome, valor) { lerDeOutraAba(); if (!cvRecusaEdicao(cod)) cvGuardarValor(cod, nome, valor); }
window.addEventListener('storage', (ev) => {
  if (ev.key !== CHAVE_DB || !ev.newValue) return;
  const antes = S.view.cod && DB.ctrs[S.view.cod] ? cvTravaTxt(S.view.cod) : '';
  lerDeOutraAba();
  if ((S.view.t === 's-ass' && S.view.cod) || (S.view.t === 's-vars' && antes !== cvTravaTxt(S.view.cod))) render(); // não interrompe quem está digitando sem necessidade
});
const cvCheios = (vals) => Object.fromEntries(Object.entries(vals).filter(([, v]) => String(v).trim()));
const cvSalvoTxt = (cod) => { const em = DB.cv.valoresEm && DB.cv.valoresEm[cod]; return em ? `💾 Rascunho salvo em ${esc(em)}` : 'Os valores são salvos no rascunho enquanto você digita.'; };
function cvGuardarValor(cod, nome, valor) {
  if (cvRegAtual(cod)) return;
  DB.cv.valores = DB.cv.valores || {}; DB.cv.valoresEm = DB.cv.valoresEm || {};
  const vals = DB.cv.valores[cod] = DB.cv.valores[cod] || {};
  if (String(valor).trim()) vals[nome] = valor; else delete vals[nome];
  DB.cv.valoresEm[cod] = agoraTxt(); gravarDB();
  const campo = document.querySelector(`[data-cvval="${CSS.escape(nome)}"]`);
  document.querySelectorAll(`[data-cvcalc="${CSS.escape(nome)}"]`).forEach((x) => { x.value = cvExtensoTxt(x.dataset.cvext, dadosAtuais(ctrPorCod(cod)).conteudo, vals); });
  const texto = dadosAtuais(ctrPorCod(cod)).conteudo; const errado = cvValorRuim(nome, valor, texto);
  const cartao = campo && cvTemAviso(nome, texto) && campo.closest('.cv-var');
  if (cartao) { const falta = cvEmailRuim(nome, valor) || errado; cartao.classList.toggle('email-ruim', !!falta); cartao.querySelector('.cv-email-st').textContent = falta; }
  if (campo && cvEhEmail(nome)) { const ruim = !!String(valor).trim() && !CV_RX_EMAIL.test(String(valor).trim()); campo.setAttribute('aria-invalid', ruim ? 'true' : 'false'); campo.title = ruim ? 'E-mail inválido: o envio para assinatura fica bloqueado' : ''; }
  else if (cartao) campo.setAttribute('aria-invalid', errado ? 'true' : 'false');
  const s = document.getElementById('cv-val-salvo'); if (s) s.innerHTML = cvSalvoTxt(cod);
}
// resumo da importação: o que foi detectado, ignorado e o que falta para sair do rascunho
// só o que pede uma ação de quem usa; os dados técnicos da leitura (caixas ignoradas, e-mail fixo, linha da planilha) não vão para a tela
function cvDetResumoHTML(d, vs) {
  if (!d.detectadas) return '';
  const conferir = cvConferir(d).length;
  const itens = [];
  if (conferir) itens.push(`<b>${conferir === 1 ? '1 variável para conferir' : conferir + ' variáveis para conferir'}:</b> veja os cartões marcados com “conferir” e clique em Confirmar.`);
  if (d.planilha && d.planilha.aviso) itens.push(esc(d.planilha.aviso));
  else if (vs.length < 3) itens.push('O arquivo tem poucos campos entre [colchetes]. Confira se ele é o modelo em branco.');
  if (!itens.length) return '';
  return `<div class="cv-det">${itens.map((x) => `<p>⚠ ${x}</p>`).join('')}</div>`;
}
function cvPreenchido(texto, valores, marcarVazios) {
  return esc(texto || '').replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => { const k = n.trim();
    const b = cvBaseCalculada(k, Object.keys(valores), texto); if (b) { const e = cvExtensoTxt(k, texto, valores); return `<mark class="cv-v cheio cv-calc" title="[${esc(k)}] · calculado de [${esc(b)}]">${esc(e || 'informe o valor em números')}</mark>`; }
    return k in valores ? `<mark class="cv-v cheio" title="[${esc(k)}]">${esc(valores[k] || '—')}</mark>` : marcarVazios ? `<mark class="cv-v">${m}</mark>` : m; });
}
// ----- 5 · ASSINATURA DIGITAL (D4Sign simulado) -----
// e-mail de envio de quem não tem o campo no documento. Rascunho por pessoa: salvar um não apaga o que foi digitado nos outros
const CV_MAIL = {}; // 'contrato|parte' → { txt, erro }; existe enquanto o campo está aberto com algo digitado
// Cada versão tem o seu envio: DB.cv.assin é o último; ao enviar uma versão nova, o da anterior vai para DB.cv.assinAnt
const cvRegAtual = (cod) => { const r = DB.cv.assin[cod]; return r && r.versao === versaoAtual(ctrPorCod(cod)).versao ? r : null; };
const cvRegAssinado = (r) => { const l = r ? Object.values(r.partes) : []; return l.length > 0 && l.every((p) => p.status === 'ASSINADO'); };
const cvRegDaVersao = (cod, versao) => [DB.cv.assin[cod], ...((DB.cv.assinAnt || {})[cod] || [])].find((r) => r && r.versao === versao) || null;
const cvSeloAssinada = (cod, versao) => { const r = cvRegDaVersao(cod, versao); return r && r.cancelado ? ` <span class="selo ${CV_ST.CANCELADO}">CANCELADO</span>` : cvRegAssinado(r) ? ` <span class="selo ${CV_ST.ASSINADO}">✅ ASSINADO</span>` : ''; };
const cvPartesTxt = (r) => Object.entries(r.partes).map(([k, p]) => `<em>${esc(p.parte || k)} · ${esc(p.email)} · ${p.status === 'ASSINADO' ? `assinou em ${esc(p.em)}` : 'não assinou'}</em>`).join(' ');
const cvAssinaturasTxt = (cod, versao) => { const r = cvRegDaVersao(cod, versao); return r && r.cancelado ? `<span class="h-mud">Envio cancelado: <em>por ${esc(r.cancelado.por)} em ${esc(r.cancelado.em)}</em></span><span class="h-mud">Destinatários: ${cvPartesTxt(r)}</span>` : cvRegAssinado(r) ? `<span class="h-mud">Assinado por: ${Object.entries(r.partes).map(([k, p]) => `<em>${esc(p.parte || k)} · ${esc(p.email)} · ${esc(p.em)}</em>`).join(' ')}</span>` : ''; };
const CV_JA_ASSINADA = 'Esta versão já foi assinada. Para enviar novamente, crie uma nova versão do contrato.';
const cvEnvioCancelado = (cod) => { const r = cvRegAtual(cod); return !!(r && r.cancelado); };
const cvEnvioEncerrado = (cod) => cvEnvioCancelado(cod) || cvRegAssinado(cvRegAtual(cod));
// por que a versão atual não pode ser enviada: vale no botão, ao abrir a confirmação e ao confirmar
function cvSemEnvioTxt(cod) {
  if (cvEnvioCancelado(cod)) return 'Este envio foi cancelado. Para enviar novamente, corrija o contrato.';
  if (cvRegAssinado(cvRegAtual(cod))) return CV_JA_ASSINADA;
  const r = cvEnviadoAssinatura(cod); // uma versão anterior ainda pode receber assinatura
  return r && !cvRegAtual(cod) ? `A versão ${r.versao} ainda aguarda assinatura. Cancele esse envio antes de enviar a versão atual.` : '';
}
function cvRecusaReenvio(cod) { const t = cvSemEnvioTxt(cod); if (!t) return false; fecharModal(); render(); toast(t); return true; }
// quem já assinou fica com o endereço do envio: a troca é recusada também com o campo já aberto
const cvAssinou = (cod, chave) => { const r = cvRegAtual(cod); const s = r && r.partes[chave]; return s && s.status === 'ASSINADO' ? s : null; };
const cvMailCampo = (cod, chave) => document.querySelector(`[data-cvmail="${CSS.escape(chave)}"][data-cod="${CSS.escape(cod)}"]`);
function cvMailHTML(cod, p) {
  const r = CV_MAIL[cod + '|' + p.chave];
  const dados = `data-cod="${esc(cod)}" data-p="${esc(p.chave)}"`;
  if (p.ok && !r) return `<b class="cv-mail-ok">${esc(p.valor)}</b><small class="cv-mini cv-mail-var">e-mail só para assinatura</small><button type="button" class="g-bt" data-act="cv-mail-alterar" ${dados} aria-label="Alterar o e-mail para assinatura de ${esc(p.parte)}">Alterar</button>`;
  const id = `cv-mail-${cod}-${p.chave.replace(/ /g, '-')}`;
  return `<div class="cv-mail-f"><label for="${id}">Preencher e-mail para assinatura<span class="sr"> de ${esc(p.parte)}</span></label>
    <span class="cv-mail-l"><input class="inp ok" type="email" id="${id}" data-cvmail="${esc(p.chave)}" data-cod="${esc(cod)}" value="${esc(r ? r.txt : p.valor)}" maxlength="200" autocomplete="off" placeholder="nome@exemplo.com" aria-describedby="${id}-e" aria-invalid="${r && r.erro ? 'true' : 'false'}">
    <button type="button" class="g-bt" data-act="cv-mail-salvar" ${dados}>Salvar</button>${p.ok ? `<button type="button" class="g-bt" data-act="cv-mail-cancelar" ${dados}>Cancelar</button>` : ''}</span>
    <div class="erro" id="${id}-e" role="alert">${r && r.erro ? esc(r.erro) : ''}</div></div>`;
}
function cvMailSalvar(cod, chave) {
  lerDeOutraAba();
  const campo = cvMailCampo(cod, chave); const p = cvSignatarios(cod, dadosAtuais(ctrPorCod(cod))).find((x) => x.chave === chave);
  if (!campo || !p || p.email || cvAssinou(cod, chave) || cvEnvioCancelado(cod)) return; // com campo no documento, o e-mail é só de Editar variáveis
  const txt = campo.value.trim();
  if (!CV_RX_EMAIL.test(txt)) {
    CV_MAIL[cod + '|' + chave] = { txt: campo.value, erro: txt ? 'E-mail inválido. Confira o endereço.' : 'Digite o e-mail.' };
    render(); const de = cvMailCampo(cod, chave); if (de) de.focus(); return;
  }
  DB.cv.emailsAss = DB.cv.emailsAss || {};
  DB.cv.emailsAss[cod] = { ...(DB.cv.emailsAss[cod] || {}), [chave]: txt };
  delete CV_MAIL[cod + '|' + chave];
  if (!gravarDB()) { render(); return; }
  render(); toast(`E-mail para assinatura de ${p.parte} salvo.`);
  const prox = document.querySelector('[data-cvmail]') || document.querySelector('[data-act="cv-ass-enviar"]'); if (prox) prox.focus();
}
// ADICIONAR DESTINATÁRIO: nome e e-mail só do envio; não cria variável nem versão, e o documento não muda
let CV_DEST = null; // { cod, nome, email, erroNome, erroEmail }: existe enquanto o formulário está aberto com algo digitado
function cvDestHTML(cod, temPartes) {
  const r = CV_DEST && CV_DEST.cod === cod ? CV_DEST : null;
  if (temPartes && !r) return `<p class="cv-dest-bt"><button type="button" class="g-bt" data-act="cv-dest-abrir" data-cod="${cod}">Adicionar destinatário</button></p>`;
  const campo = (k, rot, extra, erro) => `<div class="cv-mail-f"><label for="cv-dest-${k}">${rot}</label><input class="inp ok" id="cv-dest-${k}" data-cvdest="${k}" data-cod="${cod}" value="${esc((r && r[k]) || '')}" autocomplete="off" ${extra} aria-describedby="cv-dest-${k}-e" aria-invalid="${erro ? 'true' : 'false'}"><div class="erro" id="cv-dest-${k}-e" role="alert">${esc(erro || '')}</div></div>`;
  return `<div class="cv-dest"><p class="cv-sub"><b>Adicionar destinatário</b> · só para o envio; o documento não muda</p>
    ${campo('nome', 'Nome de quem vai assinar', 'type="text" maxlength="80"', r && r.erroNome)}${campo('email', 'E-mail para assinatura', 'type="email" maxlength="200" placeholder="nome@exemplo.com"', r && r.erroEmail)}
    <div class="cv-dest-bts"><button type="button" class="g-bt" data-act="cv-dest-salvar" data-cod="${cod}">Salvar</button>${temPartes ? `<button type="button" class="g-bt" data-act="cv-dest-fechar" data-cod="${cod}">Cancelar</button>` : ''}</div></div>`;
}
// depois do envio, os destinatários da versão não mudam: vale também com o formulário já aberto
function cvDestTravado(cod) { lerDeOutraAba(); if (!cvRegAtual(cod)) return false; CV_DEST = null; render(); toast('Esta versão já foi enviada. Os destinatários não podem mudar.'); return true; }
function cvDestSalvar(cod) {
  if (cvDestTravado(cod)) return;
  const v = (k) => { const i = document.getElementById('cv-dest-' + k); return i ? i.value.trim() : ''; };
  const nome = v('nome'); const email = v('email');
  const erroNome = nome ? '' : 'Digite o nome.'; const erroEmail = !email ? 'Digite o e-mail.' : CV_RX_EMAIL.test(email) ? '' : 'E-mail inválido. Confira o endereço.';
  if (erroNome || erroEmail) { CV_DEST = { cod, nome, email, erroNome, erroEmail }; render(); const i = document.getElementById(erroNome ? 'cv-dest-nome' : 'cv-dest-email'); if (i) i.focus(); return; }
  const lista = cvDest(cod); const chave = 'DESTINATARIO ' + (Math.max(0, ...lista.map((x) => Number(x.chave.split(' ')[1]) || 0)) + 1);
  DB.cv.destAss = { ...(DB.cv.destAss || {}), [cod]: [...lista, { chave, nome }] };
  DB.cv.emailsAss = { ...(DB.cv.emailsAss || {}), [cod]: { ...((DB.cv.emailsAss || {})[cod] || {}), [chave]: email } };
  CV_DEST = null; const ok = gravarDB(); render(); if (ok) toast(`${nome} vai receber o contrato para assinatura.`);
}
function cvDestTirar(cod, chave) {
  if (cvDestTravado(cod)) return;
  DB.cv.destAss[cod] = cvDest(cod).filter((x) => x.chave !== chave);
  if (DB.cv.emailsAss && DB.cv.emailsAss[cod]) delete DB.cv.emailsAss[cod][chave];
  delete CV_MAIL[cod + '|' + chave]; const ok = gravarDB(); render(); if (ok) toast('Destinatário retirado do envio.');
}
// 28/12/2026 · pelo menu, a tela abre na consulta, com os campos limpos (js/20-consulta-e-envio.js); com o contrato escolhido, mostra o envio
function cvAssHTML() {
  if (!cvValido(S.view.cod)) return cvConsultaHTML();
  const cod = S.view.cod; const c = ctrPorCod(cod); const d = dadosAtuais(c); const partes = cvSignatarios(cod, d); const reg = DB.cv.assin[cod]; const regAtual = cvRegAtual(cod); const cancelado = cvEnvioCancelado(cod); const semEnvio = cvSemEnvioTxt(cod); const pendente = cvEnviadoAssinatura(cod); const bloq = cvBloqueiaEnvio(cod, d); const falta = bloq.length > 0 && !cvEnvioEncerrado(cod);
  const st = (p) => (regAtual && regAtual.partes[p.chave]) || null;
  const linhas = partes.map((p) => { const s = st(p); const assinou = cvAssinou(cod, p.chave); const fixo = assinou || (cancelado && s); const outro = s && !fixo && p.ok && s.email !== p.valor; const status = !p.ok && !fixo ? (p.motivo === 'e-mail inválido' ? 'E-MAIL INVÁLIDO' : 'SEM E-MAIL') : s ? (cancelado && !assinou ? 'CANCELADO' : s.status) : 'NÃO ENVIADO';
    return `<tr><td data-r="Parte">${p.dest ? `Destinatário${s ? '' : `<button type="button" class="g-bt cv-dest-x" data-act="cv-dest-tirar" data-cod="${cod}" data-p="${esc(p.chave)}" aria-label="Retirar ${esc(p.parte)}">Retirar</button>`}` : esc(p.parte)}</td><td data-r="Nome">${p.dest ? esc(p.parte) : p.nome ? (cvValores(cod)[p.nome] ? esc(cvValores(cod)[p.nome]) : `[${esc(p.nome)}]`) : '—'}</td><td data-r="E-mail">${fixo ? `<b class="cv-mail-ok">${esc(fixo.email)}</b><small class="cv-mini cv-mail-var">endereço usado ${assinou ? 'na assinatura' : 'no envio'}</small>` : !p.email ? cvMailHTML(cod, p) : p.ok ? `<b class="cv-mail-ok">${esc(p.valor)}</b>` : `<b class="cv-falta-txt">${esc(p.motivo)}${p.valor ? ` (“${esc(p.valor)}”)` : ''}</b><small class="cv-mini cv-mail-var">preencha [${esc(p.email)}] em VARIÁVEIS</small>`}${outro ? `<small class="cv-mini cv-mail-var cv-falta-txt">Enviado para ${esc(s.email)}. Envie de novo para usar o endereço atual.</small>` : ''}</td>
      <td data-r="Status D4Sign"><span class="selo ${CV_ST[status] || 'cv-selo-falta'}">${status === 'ASSINADO' ? '✅ ' : ''}${esc(status)}</span>${s && s.em && status === 'ASSINADO' ? `<small class="cv-mini"> ${esc(s.em)}</small>` : ''}</td>
      <td>${s && status === 'ENVIADO · AGUARDANDO' ? `<button class="btn-sim2" data-act="cv-ass-assinar" data-cod="${cod}" data-p="${p.chave}">✔ Simular assinatura</button>` : ''}</td></tr>`; }).join('');
  const mudou = reg && !regAtual;
  const todas = cvRegAssinado(reg);
  return cvPagina('s-ass', '✍️', 'ASSINATURA DIGITAL · D4SIGN', 'O contrato é enviado pelo e-mail das partes · conexão com a API D4Sign',
    `${cvContratoLinha(cod)}${cveBotaoPdf(cod)}
    <p class="cv-sub"><b>Partes que vão assinar</b> · o e-mail vem das variáveis ou, se o documento não tiver o campo, é preenchido aqui</p>
    <div class="tabwrap"><table class="g-tab cv-tab cv-ass"><thead><tr><th>PARTE</th><th>NOME</th><th>E-MAIL</th><th>STATUS D4SIGN</th><th><span class="sr">Simulação</span></th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="5" class="vazio-t">O documento não identifica quem vai assinar.</td></tr>'}</tbody></table></div>
    ${regAtual ? '' : cvDestHTML(cod, partes.length)}
    ${falta ? `<div class="cv-aviso-verm" role="alert"><b>ENVIO BLOQUEADO:</b> cada signatário precisa de um e-mail válido preenchido. Falta para:${cvBloqueioTxt(bloq)}${bloq.some((x) => x.email) ? `<button class="btn navy cv-bt-compl" data-act="cv-ir" data-v="s-vars" data-cod="${cod}">🔤 PREENCHER EM VARIÁVEIS</button>` : ''} <span class="cv-mini">O contrato está salvo. Só o envio fica bloqueado.</span></div>` : ''}
    ${reg ? `<p class="cv-mini">Enviado para assinatura em ${esc(reg.em)} por ${esc(reg.por)} · versão ${reg.versao}${reg.cancelado ? ` · <b>envio cancelado</b> em ${esc(reg.cancelado.em)} por ${esc(reg.cancelado.por)}` : todas ? ' · <b>todas as partes assinaram</b>' : ''}.${mudou ? ` <b>A versão ${versaoAtual(c).versao} ainda não foi enviada.</b>` : ''}</p>` : ''}
    <div class="sim-box"><b>SIMULAÇÃO · só nesta prévia</b><span>Nada é enviado ao D4Sign nem por e-mail. O envio real depende da integração com a API D4Sign.</span></div>
    ${semEnvio ? `<p class="cv-sub" id="cv-ja-assinada"><b>${semEnvio}</b></p>` : ''}
    <div class="cv-bts">${cvVoltar()}${pendente ? `<button class="btn contorno" data-act="cv-ass-cancelar" data-cod="${cod}">CANCELAR ENVIO${regAtual ? '' : ` DA VERSÃO ${pendente.versao}`}</button>` : ''}${cancelado ? `<button class="btn navy" data-act="cv-ass-corrigir" data-cod="${cod}" data-v="${regAtual.versao}">CORRIGIR CONTRATO</button>` : `<button class="btn navy ${falta || semEnvio ? 'cv-bloq' : ''}" data-act="cv-ass-enviar" data-cod="${cod}" ${semEnvio ? 'disabled aria-describedby="cv-ja-assinada"' : falta ? 'aria-disabled="true"' : ''}><span aria-hidden="true">✍️</span> ${reg && !mudou ? 'REENVIAR' : 'ENVIAR'} PARA ASSINATURA</button>`}</div>`);
}
// 26/12/2026 · campos sem valor: o envio não é bloqueado (há linha que se preenche à mão), mas a pessoa vê quais são antes de enviar.
// As lacunas sem nome são contadas à parte: muitas são só a linha da assinatura
function cvVaziosTxt(cod, d) {
  const vals = cvValores(cod); const vazios = [...cvVarsDe(d).filter((n) => !String(vals[n] || '').trim() || cvValorRuim(n, vals[n], d.conteudo)),
    ...cvCalculadas(d).filter(([n, b]) => String(vals[b] || '').trim() && !cvExtensoTxt(n, d.conteudo, vals)).map(([n]) => n)]; // o valor digitado não é um número
  const lac = vazios.filter((n) => /^LACUNA\b/.test(n)).length; const nomes = vazios.filter((n) => !/^LACUNA\b/.test(n));
  if (!vazios.length) return '';
  const lista = nomes.slice(0, 6).map((n) => `<li>${esc(n)}</li>`).join('') + (nomes.length > 6 ? `<li>e mais ${nomes.length - 6}</li>` : '');
  const espacos = lac ? `${lac === 1 ? '1 espaço sem nome' : lac + ' espaços sem nome'}: confira se ${lac === 1 ? 'é linha' : 'são linhas'} de assinatura.` : '';
  return `<div class="cv-aviso-zero" role="alert"><span class="cv-aviso-zero-i" aria-hidden="true">⚠️</span><div><h3>${nomes.length ? (nomes.length === 1 ? 'Falta preencher 1 campo' : `Falta preencher ${nomes.length} campos`) : 'Há espaço em branco no contrato'}</h3>
    <p>O contrato vai ser enviado assim, sem ${vazios.length === 1 ? 'esse dado' : 'esses dados'}.</p>${lista ? `<ul class="cv-lista">${lista}</ul>` : ''}${espacos ? `<p>${lista ? 'Também há ' : ''}${espacos}</p>` : ''}</div></div>`;
}
function cvAssEnviar(cod) {
  lerDeOutraAba();
  if (cvRecusaReenvio(cod)) return;
  const c = ctrPorCod(cod); const d = dadosAtuais(c);
  const bloq = cvBloqueiaEnvio(cod, d);
  if (bloq.length) {
    S.pop = { t: 'cv-sem-email-envio' };
    popup(cvCaixa('⚠️ ENVIO BLOQUEADO · FALTA E-MAIL', 'verm', `<p><b>Não dá para enviar para assinatura.</b> Cada signatário precisa de um e-mail válido. Falta para:</p>${cvBloqueioTxt(bloq)}<p class="cv-mini">O contrato está salvo. Depois de preencher, volte aqui e envie.</p>`,
      `<button class="btn contorno" data-act="pop-fechar">FECHAR</button>${bloq.some((x) => !x.email) ? `<button class="btn navy" data-act="cv-mail-ir">${bloq[0].chave ? 'PREENCHER E-MAIL' : 'ADICIONAR DESTINATÁRIO'}</button>` : `<button class="btn navy" data-act="cv-ir" data-v="s-vars" data-cod="${cod}">🔤 COMPLETAR VARIÁVEIS</button>`}`));
    return;
  }
  const partes = cvSignatarios(cod, d); const vazios = cvTravaTxt(cod) ? '' : cvVaziosTxt(cod, d); S.pop = { t: 'cv-enviar' }; // no reenvio, os valores já estão travados
  popup(cvCaixa('✍️ ENVIAR PARA ASSINATURA', 'azul', `<p>O contrato <b>Nº ${esc(cod)} · ${esc(d.titulo)}</b> (versão ${versaoAtual(c).versao}) vai pelo e-mail de cada parte:</p>
    <ul class="cv-lista">${partes.map((p) => `<li><b>${esc(p.parte)}</b> · ${cvAssinou(cod, p.chave) ? 'já assinou, não recebe de novo' : esc(p.valor)}</li>`).join('')}</ul>${vazios}<p class="cv-mini">SIMULAÇÃO: nada é enviado.</p>`,
    vazios ? `<button class="btn contorno" data-act="cv-ass-ok" data-cod="${cod}">ENVIAR MESMO ASSIM</button><button class="btn navy" data-act="cv-ir" data-v="s-vars" data-cod="${cod}">🔤 PREENCHER CAMPOS</button>`
      : `<button class="btn contorno" data-act="pop-fechar">CANCELAR</button><button class="btn navy" data-act="cv-ass-ok" data-cod="${cod}">✍️ ENVIAR (SIMULAÇÃO)</button>`));
}
function cvAssConfirmar(cod) {
  lerDeOutraAba();
  if (cvRecusaReenvio(cod)) return;
  const c = ctrPorCod(cod); const em = agoraTxt(); const partes = {};
  cvSignatarios(cod, dadosAtuais(c)).forEach((p) => { partes[p.chave] = cvAssinou(cod, p.chave) || { status: 'ENVIADO · AGUARDANDO', parte: p.parte, email: p.valor, em }; }); // no reenvio, quem já assinou continua assinado
  const ant = DB.cv.assin[cod];
  if (ant && ant.versao !== versaoAtual(c).versao) { DB.cv.assinAnt = DB.cv.assinAnt || {}; DB.cv.assinAnt[cod] = [ant, ...(DB.cv.assinAnt[cod] || [])]; }
  DB.cv.assin[cod] = { em, por: ADM_NOME, versao: versaoAtual(c).versao, partes, valores: copia(cvValoresAtuais(cod)), digitados: copia(cvValores(cod)), extenso: true }; // valores do documento enviado e o que foi digitado
  c.eventos.push({ em, por: ADM_NOME + ' (simulação)', txt: `Enviado para assinatura digital (D4Sign simulado) · versão ${versaoAtual(c).versao} · ${Object.values(partes).filter((p) => p.status !== 'ASSINADO').map((p) => p.email).join(', ')}.` });
  gravarDB(); fecharModal(); render(); toast('Envio para assinatura simulado. Status: ENVIADO · AGUARDANDO.');
}

// 24/12/2026 · CANCELAR ENVIO: só enquanto falta alguém assinar. O registro (valores do PDF enviado, destinatários e assinaturas) fica
// guardado na versão, que não é reenviada; a correção é feita em uma versão nova, com o mesmo número
let CV_CANCELOU_EM = 0; // um clique duplo na confirmação não aciona Corrigir contrato, que aparece no mesmo lugar
function cvAssCancelar(cod, versao) {
  lerDeOutraAba();
  const r = cvEnviadoAssinatura(cod);
  if (!r || (versao && r.versao !== versao)) { // a confirmação vale só para o envio que estava na tela
    const v = (versao && cvRegDaVersao(cod, versao)) || DB.cv.assin[cod]; fecharModal(); render();
    toast(v && v.cancelado ? 'Este envio já foi cancelado.' : cvRegAssinado(v) ? 'Todos já assinaram: o envio não pode mais ser cancelado.' : 'Não há envio aguardando assinatura.'); return;
  }
  if (!versao) {
    S.pop = { t: 'cv-cancelar-envio' };
    popup(cvCaixa('⚠️ CANCELAR ENVIO', 'verm', `<p>Cancelar o envio do contrato <b>Nº ${esc(cod)}</b> (versão ${r.versao})? Quem ainda não assinou não poderá mais assinar.</p>`,
      `<button class="btn contorno" data-act="pop-fechar">MANTER ENVIO</button><button class="btn verm" data-act="cv-ass-cancelar-ok" data-cod="${cod}" data-v="${r.versao}">CANCELAR ENVIO</button>`));
    return;
  }
  const em = agoraTxt(); r.cancelado = { em, por: ADM_NOME }; CV_CANCELOU_EM = Date.now();
  Object.keys(r.partes).forEach((k) => delete CV_MAIL[cod + '|' + k]);
  const nomes = (ok) => Object.entries(r.partes).filter(([, p]) => (p.status === 'ASSINADO') === ok).map(([k, p]) => `${p.parte || k} (${p.email})`).join(', ') || 'ninguém';
  ctrPorCod(cod).eventos.push({ em, por: ADM_NOME + ' (simulação)', txt: `Envio cancelado · versão ${r.versao} · já tinham assinado: ${nomes(true)} · não assinaram: ${nomes(false)}.` });
  const ok = gravarDB(); fecharModal(); render(); if (!ok) return;
  if (!cvEnvioCancelado(cod)) { toast(`Envio da versão ${r.versao} cancelado. A versão atual já pode ser enviada.`); return; }
  S.pop = { t: 'cv-envio-cancelado' };
  popup(cvCaixa('ENVIO CANCELADO', 'azul', '<p>Os detalhes das assinaturas ficam no Histórico.</p>',
    `<button class="btn contorno" data-act="pop-fechar">FECHAR</button><button class="btn navy" data-act="cv-ass-corrigir" data-cod="${cod}" data-v="${r.versao}">CORRIGIR CONTRATO</button>`));
}
function cvCriarCorrigida(cod, versao) {
  lerDeOutraAba();
  if (!cvEnvioCancelado(cod) || cvRegAtual(cod).versao !== versao) { fecharModal(); render(); toast('A versão corrigida já foi criada.'); return; }
  const r = cvRegAtual(cod); const c = ctrPorCod(cod);
  if (r.valores) DB.cv.valores = { ...DB.cv.valores, [cod]: copia(r.digitados || r.valores) }; // parte do que estava digitado no envio
  gravarContrato({ cod, dados: copia(dadosAtuais(c)), motivo: `Versão corrigida · envio da versão ${r.versao} cancelado` });
  fecharModal(); cvIr('s-vars', cod); toast(`Versão ${versaoAtual(c).versao} criada, Não enviada. Corrija os campos e envie em Assinatura digital.`);
}

// ----- 6 · HISTÓRICO DE VERSÕES: quem alterou cada contrato e quando, com o número da versão -----
const cvData = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})\D*(\d{2})?:?(\d{2})?/); return m ? `${m[3]}${m[2]}${m[1]}${m[4] || '00'}${m[5] || '00'}` : ''; };
function cvVerLinhas() {
  const q = cvQ('ver'); const dia = q.data.replace(/-/g, ''); const linhas = [];
  cvConsultar(q, cvCods(true)).forEach((k) => DB.ctrs[k].versoes.forEach((v) => { if (!dia || cvData(v.em).slice(0, 8) === dia) linhas.push({ k, v }); }));
  linhas.sort((a, b) => cvData(b.v.em).localeCompare(cvData(a.v.em)) || b.k.localeCompare(a.k) || b.v.versao - a.v.versao);
  return linhas.map(({ k, v }) => `<tr><td data-r="Nº"><b class="g-cod">${k}</b></td><td data-r="Título">${esc(v.dados.titulo || 'sem título')}<small class="cv-mini"> · ${esc(v.motivo)}</small></td><td data-r="Versão">v${v.versao}${cvSeloAssinada(k, v.versao)}</td><td data-r="Alterado por">${esc(v.por)}</td><td data-r="Data">${esc(v.em)}</td>
      <td><div class="g-acoes"><button class="g-bt" data-act="nav-hist" data-cod="${k}" title="Versões, o que mudou e voltar à versão anterior (senha master)"><span aria-hidden="true">🔎</span>Detalhes</button></div></td></tr>`).join('') || '<tr><td colspan="6" class="vazio-t">Nenhuma versão encontrada.</td></tr>';
}
function cvVerHTML() {
  return cvPagina('s-ver', '🕓', 'HISTÓRICO DE VERSÕES', 'Quem alterou cada contrato e quando',
    `${cvFiltrosHTML('ver')}
    <div class="tabwrap"><table class="g-tab cv-tab"><thead><tr><th>Nº</th><th>TÍTULO</th><th>VERSÃO</th><th>ALTERADO POR</th><th>DATA</th><th class="g-th-acoes">AÇÕES</th></tr></thead><tbody id="cv-q-res">${cvVerLinhas()}</tbody></table></div>
    <div class="cv-bts">${cvVoltar()}</div>`);
}

// ----- render das telas novas (chamado por render() em js/5-telas.js) -----
function cvRender(t) {
  if (t === 's-cad') { if (!S.rasc || !S.rasc.v3) S.rasc = cvNovoRasc('nova', '', {});
    if (S.rasc.modo === 'editar' && S.rasc.det && !S.rasc.det.diferentes) S.rasc.det = null; // rascunho de edição aberto antes de 22/12, com importação na tela
    return S.view.texto && S.rasc.cod ? cveTela() : cvCadHTML(); }
  if (t === 's-todos') return cvTodosHTML();
  if (t === 's-mod') return cvModHTML();
  if (t === 's-vars') return cvVarsHTML();
  if (t === 's-ass') return cvAssHTML();
  if (t === 's-ver') return cvVerHTML();
  if (t === 's-fmt') return cvFmtHTML();
  return null;
}
function cvIr(v, cod) {
  if (v === 's-cad') { ir(null, () => cvNova()); return; }
  cvQPreparar(v, cod);
  ir(cod ? { t: v, cod } : { t: v });
}

// migração dos dados deste navegador: depois de todas as constantes acima (a leitura de importação usa várias delas)
juntarEnvios(); cvMigrarTudo(DB); cvNumerarTela(); cvExemplosTela(); if (gravarDB()) salvarTela();

// ----- eventos -----
document.addEventListener('click', (ev) => {
  // trocar o arquivo depois de editar/revisar: avisa antes de abrir a escolha do arquivo
  if (!CV_TROCA_OK && ev.target.closest && ev.target.closest('.cv-imp-arq') && cvImpAlterado(S.rasc)) { ev.preventDefault(); cvAvisoTroca(); return; }
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act; const cod = el.dataset.cod;
  switch (a) {
    case 'cv-ir': cvIr(el.dataset.v, cod); break;
    case 'cv-voltar': { const ant = S.cvAnt; if (ant && (ant.t !== S.view.t || (S.view.t === 's-ass' && S.view.cod && !ant.cod))) { if (ant.t === 's-cad' && cvValido(ant.cod)) cvIniciarEdicao(ant.cod); else if (ant.t === 's-cad') cvIr('s-cad'); else ir(ant); } else cvIr('s-todos'); break; }
    case 'cv-previa': cvPrevia(); break;
    case 'cv-imp-outro': cvEscolherArquivo(); break;
    case 'cv-imp-limpar': cvLimparImportacao(); break;
    case 'cv-editar-trechos': cveEntrar(); break;
    case 'cv-troca-bloq': cvTrocaBloqueada(cod); break;
    case 'cv-rev-ok': cvConfirmarSug(el.dataset.n); break;
    case 'cv-var-conf': cvConfirmarSalva(cod, el.dataset.n); break;
    case 'cv-salvar': cvSalvar(); break;
    case 'cv-abrir': cvAbrir(cod); break;
    case 'cv-editar': cvPedirEdicao(cod); break;
    case 'cv-editar-ok': fecharModal(); pedirSenha({ acao: 'editar-v3', cod }); break;
    case 'cv-sair': modal(`Tirar o contrato ${cod} do grid?`, `<p class="mp">O contrato <b>${esc(cod)} · ${esc(dadosAtuais(ctrPorCod(cod)).titulo)}</b> sai do grid e das telas de Variáveis e Assinatura. <b>Nada é apagado</b>: as versões e o histórico ficam guardados, o número ${esc(cod)} nunca é reaproveitado e o contrato pode voltar ao grid.</p>`,
      [{ n: 'Sim, tirar do grid', cls: 'verm', fn: () => { const c = ctrPorCod(cod); const em = agoraTxt(); c.retirado = { em, por: ADM_NOME }; c.eventos.push({ em, por: ADM_NOME, txt: 'Contrato tirado do grid (SAIR). Nada foi apagado.' }); gravarDB(); setTimeout(() => toast(`Contrato ${cod} fora do grid. Nada foi apagado.`), 0); } }], 'Cancelar'); break;
    case 'cv-devolver': { const c = ctrPorCod(cod); c.eventos.push({ em: agoraTxt(), por: ADM_NOME, txt: 'Contrato devolvido ao grid.' }); delete c.retirado; gravarDB(); render(); toast(`Contrato ${cod} de volta ao grid.`); break; }
    case 'cv-ret-ver': S.cvRet = !S.cvRet; render(); break;
    case 'cv-dest-abrir': case 'cv-dest-fechar': { CV_DEST = el.dataset.act === 'cv-dest-abrir' ? { cod, nome: '', email: '' } : null; render(); const i = document.querySelector(CV_DEST ? '[data-cvdest]' : '[data-act="cv-dest-abrir"]'); if (i) i.focus(); break; }
    case 'cv-dest-salvar': cvDestSalvar(cod); break;
    case 'cv-dest-tirar': cvDestTirar(cod, el.dataset.p); break;
    case 'cv-mail-salvar': cvMailSalvar(cod, el.dataset.p); break;
    case 'cv-mail-alterar': { const chave = el.dataset.p; if (cvAssinou(cod, chave) || cvEnvioCancelado(cod)) break; CV_MAIL[cod + '|' + chave] = { txt: cvEmailAss(cod, chave), erro: '' }; render(); const i = cvMailCampo(cod, chave); if (i) i.focus(); break; }
    case 'cv-mail-cancelar': delete CV_MAIL[cod + '|' + el.dataset.p]; render(); break;
    case 'cv-mail-ir': { fecharModal(); const i = document.querySelector('[data-cvmail]') || document.querySelector('[data-cvdest]'); if (i) i.focus(); break; }
    case 'cv-ass-enviar': cvAssEnviar(cod); break;
    case 'cv-ass-ok': cvAssConfirmar(cod); break;
    case 'cv-ass-cancelar': cvAssCancelar(cod); break;
    case 'cv-ass-cancelar-ok': cvAssCancelar(cod, Number(el.dataset.v)); break;
    case 'cv-ass-corrigir': if (Date.now() - CV_CANCELOU_EM > 600) cvCriarCorrigida(cod, Number(el.dataset.v)); break;
    case 'cv-ass-assinar': { lerDeOutraAba(); if (cvEnvioCancelado(cod)) { render(); toast('Este envio foi cancelado e não recebe mais assinaturas.'); break; } const r = cvRegAtual(cod); const p = r && r.partes[el.dataset.p]; if (!p || p.status === 'ASSINADO') { render(); break; } p.status = 'ASSINADO'; p.em = agoraTxt(); delete CV_MAIL[cod + '|' + el.dataset.p];
      const c = ctrPorCod(cod); c.eventos.push({ em: p.em, por: 'D4Sign (simulação)', txt: `Assinado por ${p.parte || el.dataset.p.toLowerCase()} (${p.email}) · versão ${r.versao}.` });
      gravarDB(); render(); toast('Assinatura simulada.'); break; }
  }
});
document.addEventListener('keydown', (ev) => {
  const d = ev.target.dataset; if (ev.key !== 'Enter' || !d || !(d.cvmail || d.cvdest)) return;
  if (d.cvdest) { ev.preventDefault(); cvDestSalvar(d.cod); return; }
  ev.preventDefault(); cvMailSalvar(d.cod, d.cvmail);
});
document.addEventListener('input', (ev) => {
  if (ev.target.dataset && ev.target.dataset.cvdest) { const d = ev.target.dataset; CV_DEST = { ...(CV_DEST && CV_DEST.cod === d.cod ? CV_DEST : { cod: d.cod }), [d.cvdest]: ev.target.value }; return; }
  if (ev.target.dataset && ev.target.dataset.cvmail) { CV_MAIL[ev.target.dataset.cod + '|' + ev.target.dataset.cvmail] = { txt: ev.target.value, erro: '' }; return; }
  if (ev.target.dataset && ev.target.dataset.cvimpval) { cvImpValor(ev.target.dataset.cvimpval, ev.target.value, ev.target); return; }
  const vn = ev.target.dataset && ev.target.dataset.cvval;
  if (vn !== undefined) { cvEditarValor(ev.target.dataset.cod, vn, ev.target.value); return; }
  const id = ev.target.id; if (!S.rasc || !S.rasc.v3) return;
  const campo = { 'cv-tit': 'titulo', 'cv-res': 'resumo', 'cv-mod': 'modulo' }[id]; if (!campo) return;
  S.rasc.dados[campo] = ev.target.value; if (S.rasc.erros[campo]) { delete S.rasc.erros[campo]; const f = ev.target.closest('.f-campo'); if (f) { f.classList.remove('tem-erro'); const e = f.querySelector('.erro'); if (e) e.remove(); } }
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
  if (id === 'cv-s-cod' || id === 'cv-s-num') { S.view.cod = S.destaque = v; salvarTela(); render(); return; }
  if (id === 'cv-s-mod') { const k = cvCodsRecentes().find((x) => (dadosAtuais(DB.ctrs[x]).modulo || '—') === v); if (k) { S.view.cod = S.destaque = k; salvarTela(); render(); } }
});
