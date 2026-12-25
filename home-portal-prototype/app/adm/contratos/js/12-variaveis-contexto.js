// ===== VARIÁVEIS PELO CONTEXTO · leitura de contratos importados (carga da planilha, .txt e .docx) =====
// Modelos reais usam marcadores genéricos repetidos: [E-mail] do locador e do locatário, [Número] do CPF, do RG e da
// matrícula. Esta leitura dá a cada marcador um nome próprio pelo que está em volta, sem mudar o resto do texto:
//   - parte do bloco: item do quadro ("1 Locador(es)"), linha de assinatura ("LOCATÁRIO(A) Nome: …") ou marcador com a
//     parte no nome ([Nome do Corretor 3]);
//   - rótulo logo antes: "CPF/MF nº", "RG nº", "e-mail:", "Matrícula nº", "Agência", "Chave PIX:"…;
//   - item do quadro ou cláusula, para valores e datas ("7 Valor do Aluguel Mensal" → [VALOR DO ALUGUEL MENSAL]).
// Ignora as caixas de marcar ([ ], [X] isolado) e preserva os e-mails fixos da Love Sale ([contato@example.invalid]).
// Sem contexto seguro, o nome é só uma sugestão e a variável fica "a conferir". O vínculo com as tabelas do Diego fica
// pendente em todas até esse módulo existir: o contrato é salvo como RASCUNHO. Funções puras (testáveis fora do navegador).

const CVX_MAX = 40; // mesmo limite de RX_VAR (js/3-armazenamento.js)
const cvxNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const cvxUp = (s) => String(s || '').toLocaleUpperCase('pt-BR').replace(/\s+/g, ' ').trim();
function cvxCurto(nome) {
  let n = cvxUp(nome).replace(/[\[\]\n"“”'‘’]/g, '').replace(/[\s:;,.\-–(·]+$/, '');
  if (n.length <= CVX_MAX) return n;
  n = n.slice(0, CVX_MAX + 1); const i = n.lastIndexOf(' ');
  return (i > 20 ? n.slice(0, i) : n.slice(0, CVX_MAX)).replace(/\s+(D[AEO]S?|E|EM|NO|NA|POR|PARA|OU|A|O)$/, '').replace(/[\s:;,.\-–(·]+$/, '');
}

// partes: [palavra no texto (sem acento), nome da variável, artigo]. A primeira que aparecer no rótulo vale.
const CVX_PARTES = [
  ['LOCATARI', 'LOCATÁRIO', 'DO'], ['INQUILIN', 'LOCATÁRIO', 'DO'], ['LOCADOR', 'LOCADOR', 'DO'], ['PROPRIETARI', 'PROPRIETÁRIO', 'DO'],
  ['PROMITENTE VENDEDOR', 'VENDEDOR', 'DO'], ['PROMITENTE COMPRADOR', 'COMPRADOR', 'DO'], ['VENDEDOR', 'VENDEDOR', 'DO'], ['COMPRADOR', 'COMPRADOR', 'DO'],
  ['TESTEMUNHA', 'TESTEMUNHA', 'DA'], ['FIADOR', 'FIADOR', 'DO'], ['PARCEIRO CAPTADOR', 'PARCEIRO CAPTADOR', 'DO'], ['PARCEIRO VENDEDOR', 'PARCEIRO VENDEDOR', 'DO'],
  ['CORRETOR', 'CORRETOR', 'DO'], ['LIDER', 'LÍDER', 'DO'], ['CORRESPONDENTE', 'CORRESPONDENTE', 'DO'], ['NOTIFICANTE', 'NOTIFICANTE', 'DO'],
  ['NOTIFICAD', 'NOTIFICADO', 'DO'], ['PAGADOR', 'PAGADOR', 'DO'], ['RECEBEDOR', 'RECEBEDOR', 'DO'], ['DEVEDOR', 'DEVEDOR', 'DO'],
  ['ADMINISTRADORA', 'ADMINISTRADORA', 'DA'], ['IMOBILIARIA', 'IMOBILIÁRIA', 'DA'], ['INTERMEDIADORA', 'IMOBILIÁRIA', 'DA'], ['SEGURADORA', 'SEGURADORA', 'DA'],
  ['CONDOMINIO', 'CONDOMÍNIO', 'DO'], ['INDICADO', 'INDICADO', 'DO']
];
// parte e número (CORRETOR (2), TESTEMUNHA 1, FIADOR(A) 2) num rótulo · null quando não há parte
function cvxParteDe(rotulo) {
  const t = cvxNorm(rotulo); let melhor = null;
  CVX_PARTES.forEach(([chave, nome, art]) => { const i = t.search(new RegExp('\\b' + chave)); if (i >= 0 && (!melhor || i < melhor.i)) melhor = { i, nome, art }; });
  if (!melhor) return null;
  const depois = t.slice(melhor.i).match(/^[A-Z]+(?:\(A\)|\(ES\)|\(S\)|\(AS\))?\s*(?:\/\s*[A-Z() -]+?\s*)?\(?\s*(\d)\s*\)?/);
  return { nome: melhor.nome, art: melhor.art, num: depois ? depois[1] : '' };
}
const cvxParteTxt = (p, comNum) => p ? `${p.art} ${p.nome}${comNum && p.num ? ' ' + p.num : ''}` : '';

// marcadores pessoais genéricos: o nome vem do marcador (ou do rótulo) + a parte
const CVX_PESSOAIS = { 'NOME COMPLETO': 'NOME COMPLETO', 'NOME': 'NOME', 'SOBRENOME': 'SOBRENOME', 'NACIONALIDADE': 'NACIONALIDADE', 'ESTADO CIVIL': 'ESTADO CIVIL',
  'PROFISSAO': 'PROFISSÃO', 'ENDERECO COMPLETO': 'ENDEREÇO', 'ENDERECO': 'ENDEREÇO', 'TELEFONE': 'TELEFONE', 'E-MAIL': 'E-MAIL', 'EMAIL': 'E-MAIL',
  'NOME COMPLETO / RAZAO SOCIAL': 'NOME OU RAZÃO SOCIAL' };
// marcadores de valor genéricos: o nome vem do rótulo, do item do quadro ou da cláusula
const CVX_GENERICOS = /^(NUMERO|VALOR|VALOR EM REAIS|VALOR EM REAIS OU R\$ 0,00|VALOR POR EXTENSO|0,00|QUANTIDADE|DIA|MES|ANO|DD\/MM\/AAAA|HH:MM|MES\/ANO|DATA LIMITE|COMARCA|CIDADE\/UF|CHAVE|X|\d+%|[A-Z ]+ POR CENTO|\d+ \([A-Z ]+\)|ATE \d+ \([A-Z ]+\)|\d+% \/ X%|NOME DO BANCO|EX: .*)$/;
// rótulos logo antes do marcador: [expressão, nome do campo, pessoal?]
const CVX_ROTULOS = [
  [/CPF\s*\/\s*CNPJ/, 'CPF/CNPJ', true], [/\bCPF\b/, 'CPF', true], [/\bCNPJ\b/, 'CNPJ', true], [/\bRG\b/, 'RG', true], [/\bCRECI\b/, 'CRECI', true],
  [/TELEFONE|CELULAR|WHATSAPP/, 'TELEFONE', true], [/E-?MAIL/, 'E-MAIL', true], [/RESIDENTE|DOMICILIAD|COM SEDE|ENDERECO/, 'ENDEREÇO', true],
  [/MATRICULA/, 'MATRÍCULA DO IMÓVEL', false], [/IPTU|INSCRICAO MUNICIPAL/, 'INSCRIÇÃO IPTU DO IMÓVEL', false], [/\bCRI\b|CARTORIO/, 'COMARCA DO CARTÓRIO (CRI)', false],
  [/AGENCIA/, 'AGÊNCIA', false], [/CHAVE PIX|\bPIX\b/, 'CHAVE PIX', false], [/\bCONTA\b|CONTA CORRENTE/, 'CONTA', false], [/\bBANCO\b/, 'BANCO', false],
  [/TITULAR/, 'TITULAR DA CONTA', false], [/APOLICE/, 'Nº DA APÓLICE', false], [/CONCESSIONARIA/, 'CONCESSIONÁRIA', false],
  [/LEITURA/, 'LEITURA', false], [/MEDIDOR|HIDROMETRO|INSTALACAO|\bRGI\b/, 'Nº DO MEDIDOR', false], [/INICIO/, 'DATA DE INÍCIO', false],
  [/TERMINO/, 'DATA DE TÉRMINO', false], [/VENCID|VENCIMENTO/, 'VENCIMENTO', false], [/NOME:?$/, 'NOME', true]
];

function cvxRotulo(antes) {
  const t = cvxNorm(antes).replace(/\s+/g, ' ');
  const cauda = t.split(/[|;•]|, (?=[A-Z])/).pop().trim().slice(-40);
  for (const [rx, nome, pessoal] of CVX_ROTULOS) if (rx.test(cauda)) return { nome, pessoal, cauda };
  return { nome: '', pessoal: false, cauda };
}
const CVX_FRASE_OK = /^(valor|taxa|prazo|saldo|data|total|comiss|multa|sinal|aluguel|novo|desconto|encargo|cau[çc]|pre[çc]o|parcela|juros|percentual|[íi]ndice|quantia|recursos|lucro|iptu|condom|consumo|alugu)/i;
// frase útil antes de um valor ("Valor proposto para compra: R$" → VALOR PROPOSTO PARA COMPRA)
function cvxFrase(antesOriginal) {
  const c = String(antesOriginal).split(/[|;•.]|\(item \d+\)|, (?=[a-zà-úA-ZÀ-Ú])/).pop().replace(/R\$\s*-?\s*$/, '').replace(/(?<![\wÀ-ú])(de|em|até|nº|n°|no|na|a|o|é|:)\s*$/i, '')
    .replace(/(?<![\wÀ-ú])(de|em|até|nº|n°|no|na|a|o|é|:)\s*$/i, '').replace(/[:(\-–\s]+$/, '').trim();
  // só vale como nome quando diz que valor é ("Valor do sinal", "Prazo para pagamento"); "no montante de" não serve
  return c.split(/\s+/).length >= 2 && c.length >= 6 && !/\]/.test(c) && CVX_FRASE_OK.test(c) ? c : '';
}

// lê o texto e devolve o conteúdo com nomes próprios e a lista de variáveis detectadas
// opcoes.importacao (21/12/2026 · arquivos enviados no Cadastrar contrato): regras a mais, sem mudar a carga da planilha:
//   [6]% / [120] (número já escrito) ganham o nome do item; [seis por cento] logo depois vira o EXTENSO dele;
//   [Cidade/UF], [Dia] de [Mês] de [Ano] = data da assinatura (a mesma no quadro e no fim); [Comarca] = comarca do cartório;
//   [E-mail de Contato] / [Nome Completo ou N/A] / [Nome do Corretor Captação] usam a parte do trecho;
//   no fim, "CPF DO PROPRIETÁRIO" (quadro) e "CPF DO PROPRIETÁRIO 1" (assinatura) viram a mesma variável.
function cvDetectarVariaveis(texto, opcoes) {
  const imp = !!(opcoes && opcoes.importacao); let ultNome = '', ultFim = -1, ultL = -1;
  const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n');
  const RX = /\[([^\[\]\n]{0,80})\]/g;
  const achados = []; // { l, ini, fim, orig, nome, parte, conferir, motivo, ignorar }
  let parte = null, item = '', clausula = '';
  const itens = {}; // número do item do quadro → nome ("6" → "Valor do Sinal"), para "(item 6)" nas cláusulas
  const FICHA = /^([^\[\]:]{2,70}?)\s+Nome(?:\/Raz[ãa]o Social)?:/;
  linhas.forEach((linha, l) => {
    const s = linha.trim(); if (!s) return;
    // cabeçalhos: cláusula "3. DO ALUGUEL…", item do quadro "7 Valor do Aluguel Mensal", ficha de assinatura "LOCADOR(A) Nome:", bloco em maiúsculas
    const cl = s.match(/^(\d{1,2})\.\s+([^\[]{3,90})$/);
    // 22/12/2026 · item do quadro seguido de um rótulo curto com valor (coluna do PDF): "3 Imobiliária / Razão social: …"
    const it = !cl && (s.match(/^(\d{1,2})\s+([A-Za-zÀ-ú][^\[\]:|]{2,70}?)(?=\s*\[|\s*$)/) || s.match(/^(\d{1,2})\s+([A-Za-zÀ-ú][^\[\]:|]{2,70}?)(?=\s+[A-ZÀ-Ú][a-zà-ú]+(?:\s[a-zà-ú]+){0,2}:)/));
    const ficha = s.match(FICHA);
    if (cl) { clausula = cl[2].trim(); item = ''; parte = null; }
    else if (it) { item = it[2].trim().replace(/\s+R\$\s*$/, '').replace(/\s*\([^)]*$/, '').trim();
      // 22/12/2026 · título do item quebrado no PDF: a linha seguinte só com 1 a 3 palavras minúsculas é o resto dele ("Comissão de" + "intermediação")
      const resto = imp && /\[/.test(s) && (linhas[l + 1] || '').trim(); if (resto && /^[a-zà-ú]+(?: [a-zà-ú]+){0,2}$/.test(resto)) item += ' ' + resto;
      parte = cvxParteDe(item); if (!itens[it[1]]) itens[it[1]] = item; }
    else if (ficha) { parte = cvxParteDe(ficha[1]); item = ''; }
    else if (!/\[/.test(s) && s.length <= 70 && s === s.toUpperCase()) { const p = cvxParteDe(s); if (p) parte = p; else if (!/^(R\$|•)/.test(s)) { item = ''; parte = null; } }
    let parteLinha = parte; let fim = 0;
    for (const m of linha.matchAll(RX)) {
      const orig = m[1]; const o = cvxNorm(orig).trim(); const antes = linha.slice(fim, m.index); fim = m.index + m[0].length;
      const depois = linha.slice(fim, fim + 8);
      const base = { l, ini: m.index, fim, orig };
      if (imp) {
        const segue = linha.slice(fim, fim + 2); const parteImp = parteLinha || parte;
        const pAntesI = antes.match(/([A-ZÀ-Ú][A-ZÀ-Ú()\/ 0-9-]{3,60})\s+Nome:\s*$/); const pI = pAntesI ? cvxParteDe(pAntesI[1]) || parteImp : parteImp;
        let nomeI = '';
        if (/^\d+([.,]\d+)?$/.test(o) && (item || clausula)) nomeI = cvxCurto((item || clausula) + (segue[0] === '%' ? ' (%)' : ''));
        else if (/^[a-zà-ú][a-zà-ú ]+$/.test(orig.trim()) && ultL === l && /^\]?%?\s*\(\s*$/.test(linha.slice(ultFim, m.index)) && ultNome) nomeI = cvxCurto(ultNome.replace(/ \(%\)$/, ' (%)') + ' (EXTENSO)');
        else if (/^(DIA|MES|ANO)$/.test(o) && /\[Dia\]\s+de\s+\[M[êe]s\]\s+de\s+\[Ano\]/i.test(linha)) nomeI = { DIA: 'DIA', MES: 'MÊS', ANO: 'ANO' }[o] + ' DA ASSINATURA';
        else if (o === 'CIDADE/UF' && /^\s*,\s*\[Dia\]/i.test(linha.slice(fim))) nomeI = 'CIDADE DA ASSINATURA';
        else if (o === 'COMARCA') nomeI = 'COMARCA DO CARTÓRIO (CRI)';
        else if (/^E-?MAIL( DE CONTATO)?$/.test(o) && pI) nomeI = cvxCurto('E-MAIL ' + cvxParteTxt(pI, true));
        // 22/12/2026 · documento sem a parte no rótulo (lacuna do js/13 chamada só "CRECI", "CPF"…): a parte vem do item do quadro
        else if (/^(CPF|CNPJ|RG|CRECI|TELEFONE)$/.test(o) && pI) nomeI = cvxCurto(o + ' ' + cvxParteTxt(pI, true));
        else if (/^NOME COMPLETO OU N\/A$/.test(o) && pI) nomeI = cvxCurto('NOME COMPLETO ' + cvxParteTxt(pI, true));
        else if (/^NOME D[OA] /.test(o) && cvxParteDe(orig) && !/\d/.test(o) && !/ OU |\//.test(o)) { const pp = cvxParteDe(orig); nomeI = cvxCurto('NOME ' + cvxParteTxt(pp, false)); parteLinha = pp; }
        else if (/^DESCRICAO D[OA] [A-Z ]+:/.test(o)) nomeI = cvxCurto(cvxUp(orig.split(':')[0]));
        if (nomeI) { achados.push({ ...base, nome: nomeI, conferir: '', parte: pI ? pI.nome : '' }); ultNome = nomeI; ultFim = fim; ultL = l; continue; }
      }
      // 1. caixas de marcar: [ ] (e [X] marcado) não são variáveis
      if (!o || (o === 'X' && /^\s*$/.test(antes.slice(-1)) && /^\s+[A-ZÀ-Ú]/.test(depois) && !/CL[ÁA]USULA\s*$/i.test(antes))) { achados.push({ ...base, ignorar: 'caixa' }); continue; }
      // nome já no padrão do sistema ([nome_cliente], [data_assinatura]): já é próprio, fica como está
      if (/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(orig.trim())) { achados.push({ ...base, nome: orig.trim(), conferir: '', parte: '' }); continue; }
      // 2. e-mail fixo da Love Sale: preservado como está
      const mail = orig.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/);
      const soEmail = mail && mail[0] === orig.trim();
      if (soEmail && /@(?:lovesale\.com(?:\.br)?|example\.invalid)$/i.test(mail[0])) { achados.push({ ...base, ignorar: 'email' }); continue; }
      // parte escrita logo antes, na mesma linha ("CORRETOR (2) Nome: Janaina [Sobrenome]", assinaturas lado a lado)
      const pAntes = antes.match(/([A-ZÀ-Ú][A-ZÀ-Ú()\/ 0-9-]{3,60})\s+Nome(?:\/Raz[ãa]o Social)?:\s*(?:[A-Za-zÀ-ú]+\s*)?$/); if (pAntes) { const pa = cvxParteDe(pAntes[1]); if (pa) parteLinha = pa; }
      const rot = cvxRotulo(antes); const frase = cvxFrase(antes);
      const ref = linha.slice(fim, fim + 90).match(/^[^\[]*?\(item (\d+)\)/); const refItem = ref && itens[ref[1]] && !item ? itens[ref[1]] : '';
      let nome = '', conferir = '', p = parteLinha;
      const docNum = /n[º°]\s*LS-?[A-Z]*-?\s*$/i.test(antes) && /^\/\[Ano\]/i.test(linha.slice(fim)) ? 'NUM' : /n[º°]\s*LS-?[A-Z]*-?\[[^\]]+\]\/\s*$/i.test(linha.slice(0, m.index)) && o === 'ANO' ? 'ANO' : '';
      if (docNum) { // "Termo nº LS-TP-[Número]/[Ano]": número do próprio documento; dentro de um item, o do contrato citado
        const de = item && !FICHA.test(s) && !/^[A-ZÀ-Ú ]+N[º°]/.test(s.toUpperCase().slice(0, 4)) && !/^(TERMO|PROPOSTA|CONTRATO|RECIBO|NOTIFICA|ADITIVO|INSTRUMENTO)/i.test(s) ? item : 'DOCUMENTO';
        nome = (docNum === 'NUM' ? 'Nº DO ' : 'ANO DO ') + de;
      } else if (mail) { // e-mail de exemplo (parceiro@email.com) ou misto (armando@… / e-mail profissional)
        const pm = cvxParteDe(mail[0].split('@')[0]) || p;
        nome = 'E-MAIL ' + (pm ? cvxParteTxt(pm, true) : 'DO ' + cvxUp(mail[0].split('@')[0]));
        if (!soEmail) conferir = 'e-mail fixo da Love Sale ou do profissional: confirmar';
      } else if (rot.nome && !rot.pessoal && /^(NOME|NUMERO|NOME DO BANCO)$/.test(o)) { // "Concessionária: [Nome]", "Banco: [Nome do Banco]", "Agência [Número]"
        nome = rot.nome + (p && /CONTA|AGÊNCIA|BANCO|PIX|TITULAR/.test(rot.nome) ? ' ' + cvxParteTxt(p, true) : '') + (/^(CONCESSIONÁRIA|LEITURA|Nº DO MEDIDOR)$/.test(rot.nome) && item ? ' · ' + item : '');
        if (/CONTA|AGÊNCIA|BANCO|PIX|TITULAR/.test(rot.nome) && !p && item) nome = rot.nome + ' · ' + item;
      } else if (CVX_PESSOAIS[o] || (rot.pessoal && /^(NUMERO|NOME|E-MAIL|TELEFONE|ENDERECO( COMPLETO)?)$/.test(o))) {
        const campo = rot.pessoal && rot.nome !== 'NOME' ? rot.nome : CVX_PESSOAIS[o] || rot.nome;
        if (p) nome = `${campo} ${cvxParteTxt(p, true)}`;
        else { nome = campo + (item ? ' · ' + item : ''); conferir = 'sem a parte (locador, comprador…) no trecho'; }
      } else if (CVX_GENERICOS.test(o)) {
        const extenso = /EXTENSO/.test(o); const pct = /%|POR CENTO/.test(o);
        if (/^(DIA|MES|ANO)$/.test(o) && /^\s*[A-ZÀ-Úa-zà-ú ]+\/[A-Z]{2},\s*\[/.test(linha)) nome = `${{ DIA: 'DIA', MES: 'MÊS', ANO: 'ANO' }[o]} DA ASSINATURA`;
        else if (o === 'X' && /CL[ÁA]USULA\s*$/i.test(antes)) nome = 'NÚMERO DA CLÁUSULA';
        else if (o === 'X' && /\bdo\s*$/i.test(antes)) nome = 'Nº DO CARTÓRIO DE REGISTRO';
        else if (o === 'DIA' && rot.nome === 'VENCIMENTO') nome = 'DIA DO VENCIMENTO';
        else if (rot.nome && !rot.pessoal) nome = rot.nome + (p && /CONTA|AGÊNCIA|BANCO|PIX|TITULAR/.test(rot.nome) ? ' ' + cvxParteTxt(p, true) : '') + (/^(CONCESSIONÁRIA|LEITURA|Nº DO MEDIDOR)$/.test(rot.nome) && item ? ' · ' + item : '');
        else if (rot.nome && rot.pessoal && p) nome = `${rot.nome} ${cvxParteTxt(p, true)}`;
        else if (rot.nome && rot.pessoal) { nome = rot.nome + (item ? ' · ' + item : ''); conferir = 'sem a parte (locador, comprador…) no trecho'; }
        else if (refItem) nome = refItem + (extenso ? ' (EXTENSO)' : pct ? ' (%)' : '');
        else if (frase) nome = frase + (extenso ? ' (EXTENSO)' : pct ? ' (%)' : '');
        else if (item && /^(DIA|MES|ANO|DD\/MM\/AAAA|MES\/ANO)$/.test(o)) nome = /^(data|m[êe]s|dia|prazo|vencimento)/i.test(item) ? item : 'DATA DO ' + item;
        else if (item) nome = item + (extenso ? ' (EXTENSO)' : pct ? ' (%)' : '');
        else { nome = cvxUp(orig) + (clausula ? ' · ' + clausula : ''); conferir = 'marcador genérico sem rótulo nem item do quadro'; }
      } else {
        // marcador já descritivo ([Nome Completo do Locador], [Número da Apólice]); se cita uma parte, ela vale para o resto da linha
        const pm = cvxParteDe(orig); if (pm && /NOME|CORRETOR/.test(o) && !/ OU |\//.test(o)) parteLinha = pm;
        nome = cvxUp(orig.replace(/^Ex:\s*/i, '').split(/,\s*/)[0]).replace(/^NOME COMPLETO DO\(A\)\s+/, 'NOME COMPLETO DO ').replace(/\(A\)|\(ES\)|\(S\)/g, '');
        if (/ OU |\//.test(o) && cvxParteDe(orig) && !/^NOME COMPLETO DO/.test(o)) conferir = 'escolha entre partes: confirmar quem é';
        else if (/ \/ |\|/.test(o)) { // escolha entre opções: o nome diz o que se escolhe
          const f = /PIX|BOLETO|TRANSFER|DEPOSITO/.test(o) ? 'FORMA DE PAGAMENTO' : /IGP|IPCA/.test(o) ? 'ÍNDICE DE REAJUSTE' : (frase.split(' ').length >= 3 && frase) || item;
          if (f) nome = f; else conferir = 'opções sem rótulo'; }
      }
      achados.push({ ...base, nome: cvxCurto(nome), conferir, parte: p ? p.nome : '' });
      ultNome = cvxCurto(nome); ultFim = fim; ultL = l;
    }
  });
  if (imp) { // parte sem número no quadro = parte 1 quando o documento tem partes numeradas (assinaturas)
    const nomes = new Set(achados.filter((a) => !a.ignorar).map((a) => a.nome));
    achados.forEach((a) => { if (a.ignorar) return; const mm = a.nome.match(/^(.+ D[OA] )([A-ZÀ-Ú]+)$/); if (!mm) return;
      if ([...nomes].some((n) => new RegExp(' D[OA] ' + mm[2] + ' \\d$').test(n))) a.nome = cvxCurto(a.nome + ' 1'); });
  }
  achados.forEach((a) => { if (a.ignorar || a.ctx !== undefined) return; const t = linhas[a.l].slice(Math.max(0, a.ini - 60), a.ini); a.ctx = a.ini > 60 ? t.slice(t.indexOf(' ') + 1) : t; });
  // conteúdo com os nomes próprios (só os colchetes mudam; caixas e e-mails fixos ficam como estão)
  const porLinha = {}; achados.forEach((a) => (porLinha[a.l] = porLinha[a.l] || []).push(a));
  const conteudo = linhas.map((linha, l) => { const as = porLinha[l]; if (!as) return linha; let out = '', i = 0;
    as.forEach((a) => { out += linha.slice(i, a.ini) + (a.ignorar ? linha.slice(a.ini, a.fim) : '[' + a.nome + ']'); i = a.fim; }); return out + linha.slice(i); }).join('\n');
  const vars = {};
  achados.filter((a) => !a.ignorar).forEach((a) => {
    const v = vars[a.nome] = vars[a.nome] || { nome: a.nome, originais: [], vezes: 0, conferir: '', parte: a.parte, contexto: String(a.ctx || '').trim() };
    v.vezes++; if (!v.originais.includes(a.orig)) v.originais.push(a.orig); if (a.conferir && !v.conferir) v.conferir = a.conferir;
  });
  return { conteudo, variaveis: Object.values(vars), caixas: achados.filter((a) => a.ignorar === 'caixa').length,
    emailsFixos: [...new Set(achados.filter((a) => a.ignorar === 'email').map((a) => a.orig))] };
}
if (typeof module !== 'undefined') module.exports = { cvDetectarVariaveis };
