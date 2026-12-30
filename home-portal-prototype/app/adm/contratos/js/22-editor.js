// Cada versão aponta para seu próprio modelo sem valores. A prévia usa o mesmo preenchimento de Abrir.
async function cvePreencher(b, d, valores) {
  const vals = cvCheios(valores || {});
  if (!Object.keys(vals).length) return { bytes: b };
  try {
    const r = await cvPdfValores(b, d.conteudo, vals, d.detectadas, true, d.trechos || (d.anexo && d.anexo.trechos));
    if (r.faltaram.length) throw new Error('Há valores que não couberam.');
    const pdf = await cvpAbrir(r.bytes.slice().buffer);
    if (pdf.paginas.length !== r.paginas.length) throw new Error('Faltou uma página.');
    for (const [i, pg] of r.paginas.entries()) {
      if (!pg.esperado) continue;
      const { glifos } = await cvpLerPagina(pdf, pdf.paginas[i]);
      const letras = glifos.filter(g => g.ch.trim());
      if (cveJunta(glifos.map(g => g.ch).join('')) !== cveJunta(pg.esperado) ||
          cveSobrepoe(letras) > pg.sobre || letras.some(g => g.x < 0 || g.x2 > pg.larg || g.y < 0 || g.y > pg.alt)) {
        throw new Error('Confira a página ' + (i + 1));
      }
    }
    return r;
  } catch (erro) {
    const r = await cvPdfDoTexto(d.conteudo, vals);
    if (r.fora.length) throw new Error('A fonte não aceita o símbolo ' + r.fora[0]);
    return { bytes: r.b, remontado: erro.message };
  }
}

async function cveLer(d) {
  const pdf = cvPdfDe(d);
  if (!pdf) {
    const blocos = d.conteudo.split(/\r?\n/).filter(t => t.trim()).map((txt, i) =>
      ({ id: 'b' + i, txt, tipo: i ? 'texto' : 'titulo' }));
    if (!blocos.length) throw new Error('O arquivo está vazio.');
    return { blocos, conteudo: d.conteudo, detectadas: d.detectadas };
  }
  const b = await cvPdfBytes(pdf);
  if (!b) throw new Error('O arquivo não está disponível neste navegador.');
  const base = await cveBlocos(b, d.conteudo, d.detectadas, d.anexo && d.anexo.editado && d.anexo.trechos);
  if (base.doc.pags.some(pg => !pg.glifos.some(g => g.ch.trim()))) throw new Error('Há uma página sem texto selecionável.');
  return base;
}

async function cveGerar(base, lista, valores) {
  const linhas = lista.filter(x => !x.apagado && x.txt.trim());
  const conteudo = linhas.map(x => x.txt.trim()).join('\n');
  if (!conteudo) throw new Error('O contrato ficou vazio.');
  for (const [, nome] of conteudo.matchAll(/\[([^\[\]\n]+)\]/g)) {
    if ((nome.length > 40 && !base.blocos.some(b => b.txt.includes(`[${nome}]`))) || nome.trim() in Object.prototype) throw new Error('Confira o nome entre colchetes. Use até 40 letras.');
  }
  const logo = new Uint8Array(await (await fetch('arquivos/padrao/logo-love-sale.png')).arrayBuffer());
  let r;
  if (base.doc) {
    r = await cveMontar(base, copia(lista), logo);
  } else {
    const pdf = await cvTextoParaPdf(conteudo, {}, logo);
    if (pdf.fora.length) throw new Error('A fonte não aceita o símbolo ' + pdf.fora[0]);
    r = { bytes: pdf.bytes, conteudo, detectadas: cveDetectadas(base.detectadas, conteudo, base.conteudo), trechos: pdf.trechos, visual: [] };
  }
  const nomes = varsDoTexto(r.conteudo);
  const noEditor = varsDoTexto(conteudo);
  const originais = varsDoTexto(base.blocos.map(b => b.txt).join('\n'));
  const faltou = varsDoTexto(base.conteudo).find(n => !nomes.includes(n) && (noEditor.includes(n) || !originais.includes(n)));
  if (faltou) throw new Error('O PDF perderia o campo [' + faltou + ']. Confira o trecho antes de salvar.');
  const cheio = await cvePreencher(r.bytes.slice().buffer, r, cvComExtenso(r.conteudo, valores));
  return { ...r, pronto: cheio.bytes, remontado: cheio.remontado };
}
let cveSessao;
const cveChave = (cod, versao) => 'ls-contrato-texto-' + cod + '-' + versao;
const cveAtivo = s => s === cveSessao && S.view.texto && S.rasc?.cod === s.cod;
const cveMudou = (s, b) => b.novo || b.apagado || b.txt !== s.iniciais.get(b.id).txt;
const cveResumo = s => s.lista.flatMap((b, i) => {
  if (!cveMudou(s, b) || (b.novo && !b.txt.trim())) return [];
  const antigo = s.iniciais.get(b.id)?.txt || '';
  const acao = b.apagado || !b.txt.trim() ? 'Excluído' : b.novo ? 'Incluído' : 'Alterado';
  let inicio = 0;
  const novo = b.apagado ? '' : b.txt.trim();
  while (inicio < antigo.length && antigo[inicio] === novo[inicio]) inicio++;
  const trecho = t => {
    const de = Math.max(0, inicio - 18);
    return (de ? '…' : '') + t.slice(de, de + 70) + (t.length > de + 70 ? '…' : '');
  };
  const resumo = [antigo, novo].filter(Boolean).map(trecho).join(' → ');
  return [`${acao} · trecho ${i + 1} · ${resumo}`];
});

function cveEntrar() {
  const r = S.rasc;
  lerDeOutraAba();
  if (cvEnviadoAssinatura(r.cod)) return cvTrocaBloqueada(r.cod, true);
  if (cveSessao?.falha && cveSessao.cod !== r.cod) return toast('Volte ao contrato ' + cveSessao.cod + ' e copie o rascunho antes de continuar.');
  if (r.det) return toast('Salve a troca ou mantenha o arquivo atual antes de editar o texto.');
  S.view = { t: 's-cad', cod: r.cod, texto: true };
  salvarTela();
  const aberta = cveSessao;
  render();
  window.scrollTo(0, 0);
  if (aberta?.lista && aberta === cveSessao) cvePerguntarRascunho(aberta); // voltou ao editor: quem deixou para decidir depois vê o rascunho de novo
}

async function cvePreparar(s) {
  try {
    s.base = await cveLer(dadosAtuais(ctrPorCod(s.cod)));
    s.iniciais = new Map(s.base.blocos.map(b => [b.id, b]));
    let salvo;
    try { salvo = localStorage.getItem(s.chave); } catch { s.falha = true; }
    if (!salvo && !s.falha) salvo = cveTrazerRascunho(s);
    s.lista = salvo ? JSON.parse(salvo) : copia(s.base.blocos);
    s.estado = s.falha ? 'O navegador bloqueou o rascunho. Copie o texto antes de sair.' : salvo ? 'Rascunho recuperado.' : 'As alterações ficam neste navegador até você salvar.';
  } catch (e) {
    s.erro = 'Não foi possível editar este arquivo. ' + (e.name === 'Error' ? e.message : 'O navegador não conseguiu ler o documento.') + ' Volte e use Trocar arquivo com um documento que tenha texto selecionável.';
  }
  if (cveAtivo(s)) {
    render();
    await cvePerguntarRascunho(s);
  }
}

// rascunhos de versões anteriores do contrato, do mais novo para o mais antigo: [{ v, chave, igual }]
// igual: a versão nova tem o mesmo arquivo e o mesmo texto (só mudaram o nome, o resumo…) e o rascunho continua valendo
function cveRascunhosAntigos(cod) {
  const c = ctrPorCod(cod);
  const atual = versaoAtual(c);
  return c.versoes.filter(v => v !== atual).reverse().flatMap(v => {
    const chave = cveChave(cod, v.versao);
    try { if (!localStorage.getItem(chave)) return []; } catch { return []; }
    return [{ v, chave, igual: cvMesmoArquivo(v.dados, atual.dados) }];
  });
}
// salvar o nome do contrato cria outra versão com o mesmo texto: o rascunho vai junto
function cveTrazerRascunho(s) {
  const r = cveRascunhosAntigos(s.cod).find(x => x.igual);
  if (!r) return null;
  const txt = localStorage.getItem(r.chave);
  try {
    localStorage.setItem(s.chave, txt);
    localStorage.removeItem(r.chave);
  } catch { /* Sem espaço: o rascunho fica na chave antiga e continua valendo nesta tela. */ }
  return txt;
}
// rascunho feito sobre outro texto: mostra o que tinha e deixa a pessoa decidir. Só some se ela descartar
async function cvePerguntarRascunho(s) {
  const r = cveRascunhosAntigos(s.cod).find(x => !x.igual);
  if (!r) return;
  let textos;
  try {
    const lista = JSON.parse(localStorage.getItem(r.chave));
    const era = await cveLer(r.v.dados).then(b => new Map(b.blocos.map(x => [x.id, x.txt])), () => null);
    const mudou = lista.filter(b => b.novo || b.apagado || !era || era.get(b.id) !== b.txt).filter(b => b.txt.trim());
    textos = mudou.map(b => (b.apagado ? 'Trecho apagado: ' : b.novo ? 'Parágrafo incluído: ' : 'Trecho alterado: ') + b.txt);
  } catch { textos = []; }
  if (!textos.length || !cveAtivo(s)) return;
  modal('Há um rascunho de outra versão', `<p class="mp">O rascunho do texto foi feito na versão ${Number(r.v.versao)}. O texto do contrato mudou depois, e o rascunho não vale para a versão ${Number(s.versao)}.</p>
    <p class="mp">Copie o que quiser aproveitar. O rascunho só some se você descartar.</p>
    <label class="f-rot" for="cve-antigo">O que estava no rascunho</label>
    <textarea id="cve-antigo" class="inp ct-area" rows="8" readonly>${esc(textos.join('\n\n'))}</textarea>`,
  [{ n: 'Descartar rascunho', cls: 'verm', fn: () => { try { localStorage.removeItem(r.chave); } catch { /* continua guardado */ } toast('Rascunho da versão ' + r.v.versao + ' descartado.'); } }], 'Manter e decidir depois');
}
// no cadastro, ao lado de Editar texto do contrato
function cveAvisoRascunho(r) {
  if (!cvValido(r.cod) || !DB.ctrs[r.cod]) return '';
  let tem;
  try { tem = localStorage.getItem(cveChave(r.cod, versaoAtual(ctrPorCod(r.cod)).versao)); } catch { return ''; }
  const antigo = cveRascunhosAntigos(r.cod)[0];
  if (!tem && !antigo) return '';
  return `<span class="cv-mini" id="cve-tem-rascunho">Há um rascunho do texto${tem || antigo.igual ? '' : ' feito na versão ' + Number(antigo.v.versao)}, ainda não salvo no contrato. Para ver, clique em <b>Editar texto do contrato</b>.</span>`;
}
// o navegador não guardou o rascunho: sair do editor perderia o texto
const cveSemGuardar = () => !!(cveSessao && cveSessao.falha && cveSessao.lista && cveAtivo(cveSessao) && cveResumo(cveSessao).length);
function cvePerguntarSaida(vai) {
  modal('Sair e perder o texto?', '<p class="mp">O navegador não conseguiu guardar o rascunho. Se sair agora, o que você escreveu nesta tela será perdido.</p><p class="mp">Para não perder, continue no editor e copie o texto.</p>',
    [{ n: 'Sair e perder o texto', cls: 'verm', fn: () => { setTimeout(() => { cveSessao = null; vai(); }, 0); } }], 'Continuar no editor');
}
// mensagem simples: as do próprio módulo passam; a do navegador, em inglês, não
function cveMensagem(e) {
  if (e && e.name === 'QuotaExceededError') return 'O navegador ficou sem espaço. O texto continua no editor.';
  if (e && e.name === 'Error' && e.message) return e.message;
  return 'O navegador não deixou guardar o PDF. O texto continua no editor. Tente de novo.';
}

function cveAvisos(s) {
  const contar = blocos => {
    const m = new Map();
    for (const b of blocos) {
      if (b.apagado) continue;
      for (const [marca] of b.txt.matchAll(RX_VAR)) {
        const [n] = varsDoTexto(marca);
        if (n) m.set(n, (m.get(n) || 0) + 1);
      }
    }
    return m;
  };
  const a = contar(s.base.blocos);
  const b = contar(s.lista);
  return [...new Set([...a.keys(), ...b.keys()])].flatMap(n => {
    const antes = a.get(n) || 0;
    const agora = b.get(n) || 0;
    if (antes === agora) return [];
    const nova = agora > 1 ? 'Nova e duplicada, para preencher' : 'Nova para preencher';
    const tipo = agora < antes ? 'Apagada' : !antes ? nova : 'Duplicada';
    return [`${tipo} [${n}] · ${antes} → ${agora}`];
  });
}

function cveStatus(s) {
  const mud = cveResumo(s);
  return `<span>${esc(s.estado)}</span>
    ${cveAvisos(s).map(t => `<strong class="cv-falta-txt">${esc(t)}</strong>`).join(' ')}
    ${mud.length ? `<details><summary>O que mudou (${mud.length})</summary>${mud.map(t => `<p>${esc(t)}</p>`).join('')}</details>` : ''}`;
}

function cveTrecho(s, b) {
  const marcas = varsDoTexto(b.txt);
  return `${marcas.map(n => `<strong class="cv-tag-rasc">[${esc(n)}]</strong>`).join(' ')}
    ${cveMudou(s, b) ? `<button type="button" class="link" data-act="cv-txt-desfazer">Desfazer</button>
      ${b.novo ? '' : `<details><summary>Texto anterior</summary>${esc(s.iniciais.get(b.id).txt)}</details>`}` : ''}`;
}

function cveLinha(s, b, i) {
  const nome = { titulo: 'Título', texto: 'Parágrafo', quadro: 'Quadro', rodape: 'Rodapé' }[b.tipo];
  return `<div class="f-campo" data-trecho="${i}">
    <label class="f-rot" for="cve-${i}">${i + 1}. ${nome} ${b.pag ? '· Página ' + Number(b.pag) : ''}</label>
    ${b.apagado ? '<strong>Trecho apagado</strong>' : `<textarea id="cve-${i}" rows="${Math.min(14, 2 + Math.floor(b.txt.length / 75))}" class="inp ct-area">${esc(b.txt)}</textarea>`}
    <div class="cv-mini" data-marcas>${cveTrecho(s, b)}</div>
    <div class="cv-imp-bts">
      ${b.tipo === 'rodape' ? '' : '<button class="link" data-act="cv-txt-mais">+ Incluir parágrafo</button>'}
      ${b.apagado ? '' : '<button class="link" data-act="cv-txt-menos">Apagar trecho</button>'}
    </div></div>`;
}

function cveTela() {
  const cod = S.rasc.cod;
  const versao = versaoAtual(ctrPorCod(cod)).versao;
  const chave = cveChave(cod, versao);
  if (cveSessao?.chave !== chave) {
    cveSessao = { cod, versao, chave };
    cvePreparar(cveSessao);
  }
  const s = cveSessao;
  const voltar = '<button class="btn contorno" data-act="cv-txt-voltar">VOLTAR</button>';
  const corpo = s.erro || !s.lista ? `<p>${esc(s.erro || 'Lendo o documento…')}</p>${voltar}` :
    `<details><summary>Tutorial · Como editar o texto</summary>
      <p>Altere um trecho ou inclua um parágrafo. Escreva [NOME DA VARIÁVEL] para criar um campo. Preencha o valor em Editar variáveis. As letras que fazem parte de uma imagem não podem ser editadas. Confira o PDF antes de salvar. A versão anterior fica no Histórico.</p></details>
      <div id="cve-acoes"><div class="cv-bts">${voltar}
      <button class="btn contorno" data-act="cv-txt-previa">PRÉ-VISUALIZAR</button>
      <button class="btn azul" data-act="cv-txt-salvar">SALVAR</button></div>
      <div id="cve-estado" class="cv-mini" role="status">${cveStatus(s)}</div></div>
      <div id="cve-lista">${s.lista.map((b, i) => cveLinha(s, b, i)).join('')}</div>`;
  return cvPagina('s-edit', '✏️', 'EDITAR TEXTO DO CONTRATO Nº ' + cod, esc(S.rasc.dados.titulo), corpo);
}

function cveRegistrar(s) {
  s.previa = null;
  try {
    if (s.lista.some(b => cveMudou(s, b))) {
      localStorage.setItem(s.chave, JSON.stringify(s.lista));
      s.estado = 'Rascunho salvo neste navegador.';
    } else {
      localStorage.removeItem(s.chave);
      s.estado = 'O texto está igual ao do contrato.';
    }
    s.falha = false;
  } catch {
    s.falha = true;
    s.estado = 'Não foi possível guardar o rascunho. Copie o texto antes de sair.';
    toast(s.estado);
  }
  document.getElementById('cve-estado').innerHTML = cveStatus(s);
}

window.addEventListener('beforeunload', ev => {
  if (cveSessao?.falha && cveSessao.lista && cveResumo(cveSessao).length) {
    ev.preventDefault();
    ev.returnValue = '';
  }
});

document.addEventListener('input', ev => {
  const campo = ev.target.closest('#cve-lista textarea');
  if (!campo) return;
  const s = cveSessao;
  const linha = campo.closest('[data-trecho]');
  const b = s.lista[linha.dataset.trecho];
  b.txt = campo.value;
  linha.querySelector('[data-marcas]').innerHTML = cveTrecho(s, b);
  cveRegistrar(s);
});

function cveValidar(s) {
  lerDeOutraAba();
  if (cvEnviadoAssinatura(s.cod)) throw new Error('Aguarde a assinatura ou o cancelamento do envio.');
  if (versaoAtual(ctrPorCod(s.cod)).versao !== s.versao) throw new Error('Outra versão foi salva. Copie o texto e abra o contrato novamente.');
  if (!cvValidar()) throw new Error('Volte e complete o módulo, o nome e o resumo.');
  if (s.lista.some(b => b.tipo === 'rodape' && !b.apagado && b.txt.trim().includes('\n'))) throw new Error('Use uma linha por rodapé.');
  if (!cveResumo(s).length) throw new Error('Altere um trecho antes de continuar.');
}

async function cveFinalizar(s, salvar) {
  if (s.ocupado) return;
  s.ocupado = true;
  const lista = JSON.stringify(s.lista);
  try {
    cveValidar(s);
    const vals = copia(cvValores(s.cod));
    const chave = JSON.stringify([lista, vals]);
    const atual = () => cveAtivo(s) && lista === JSON.stringify(s.lista);
    toast('Conferindo o PDF…');
    const r = s.previa?.chave === chave ? s.previa.r : await cveGerar(s.base, s.lista, vals);
    if (!atual()) return;
    const avisos = cveAvisos(s);
    const mudou = r.montado || r.remontado || r.visual.length || r.mudou?.length > 1;
    if (!salvar || (s.previa?.chave !== chave && (mudou || avisos.length))) {
      s.previa = { chave, r };
      S.pop = { t: 'cv-previa' };
      const nome = { arquivo: 'Contrato ' + s.cod + '.pdf' };
      const aviso = r.montado || r.remontado ? 'O texto foi montado no padrão Love Sale. O visual pode mudar.' :
        mudou ? 'A fonte, os links ou a divisão das páginas podem mudar.' : '';
      const texto = [aviso, ...avisos, 'Feche para continuar a edição ou salvar.'].filter(Boolean).join(' ');
      popup(cvCaixa('PRÉ-VISUALIZAR CONTRATO', 'azul',
        `<p class="mp">${esc(texto)}</p>${cvPdfQuadro(nome)}`,
        '<button class="btn contorno" data-act="pop-fechar">VOLTAR</button>'), 'cv-pop cv-pop-pdf');
      await cvMostrarPdf({ pdf: { ...nome, enviado: true }, prontoEditor: r.pronto, titulo: S.rasc.dados.titulo });
      return;
    }
    const id = await cvGuardarPdf(new Blob([r.bytes], { type: 'application/pdf' })).catch(e => { throw cveErro(cveMensagem({ name: e && e.name === 'QuotaExceededError' ? e.name : '' })); });
    try {
      if (!atual()) throw new Error('O texto mudou. Confira a prévia novamente.');
      cveValidar(s);
      if (chave !== JSON.stringify([lista, cvValores(s.cod)])) throw new Error('Os valores mudaram. Confira a prévia novamente.');
      const dados = cvDadosParaGravar();
      delete dados.planilha;
      dados.anexo = { nome: 'Contrato ' + s.cod + '.pdf', tamanho: r.bytes.length, pdf: id, editado: true, trechos: r.trechos };
      dados.conteudo = r.conteudo;
      dados.original = r.conteudo;
      dados.detectadas = r.detectadas;
      const anterior = copia(DB);
      const gravou = DB_GRAVOU;
      try {
        const motivo = ['Texto editado', ...cveResumo(s), ...avisos].join(' · ');
        DB.cv.valores[s.cod] = vals;
        gravarContrato({ cod: s.cod, dados, motivo });
        if (!DB_GRAVOU) throw new Error('Não foi possível salvar. O texto continua no editor.');
      } catch (e) {
        DB = anterior;
        DB_GRAVOU = gravou;
        throw e;
      }
    } catch (e) {
      await cvPdfBanco('readwrite', st => st.delete(id)).catch(() => {});
      throw e;
    }
    try { localStorage.removeItem(s.chave); } catch { /* A versão nova usa outra chave. */ }
    cveSessao = null;
    S.rasc = null;
    S.recemSalvo = s.cod;
    S.destaque = s.cod;
    S.view = { t: 's-todos' };
    salvarTela();
    render();
    window.scrollTo(0, 0);
    toast('Contrato salvo. Versão ' + (s.versao + 1) + ' disponível no Histórico.');
  } catch (e) {
    s.estado = 'Não foi possível concluir. ' + cveMensagem(e);
    if (cveAtivo(s)) {
      document.getElementById('cve-estado').innerHTML = cveStatus(s);
      toast(s.estado);
    }
  } finally {
    s.ocupado = false;
  }
}

document.addEventListener('click', ev => {
  const acao = ev.target.closest('[data-act]')?.dataset.act;
  if (!acao?.startsWith('cv-txt-')) return;
  const s = cveSessao;
  if (!s || !cveAtivo(s)) return;
  if (acao === 'cv-txt-voltar') {
    if (s.falha && s.lista && cveResumo(s).length) return toast(s.estado);
    delete S.view.texto;
    salvarTela();
    render();
    document.querySelector('[data-act="cv-editar-trechos"]')?.focus();
    if (s.lista && cveResumo(s).length) toast('O rascunho continua em Editar texto do contrato.');
    return;
  }
  if (acao === 'cv-txt-previa' || acao === 'cv-txt-salvar') return cveFinalizar(s, acao === 'cv-txt-salvar');
  const i = Number(ev.target.closest('[data-trecho]').dataset.trecho);
  const b = s.lista[i];
  if (acao === 'cv-txt-mais') s.lista.splice(i + 1, 0, { novo: true, tipo: 'texto', txt: '' });
  else if (b.novo) s.lista.splice(i, 1);
  else if (acao === 'cv-txt-menos') b.apagado = true;
  else s.lista[i] = copia(s.iniciais.get(b.id));
  cveRegistrar(s);
  render();
  document.getElementById('cve-' + (acao === 'cv-txt-mais' ? i + 1 : i))?.focus();
});