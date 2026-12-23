// ===== IMPORTAR MENSAGEM FEITA FORA DO SISTEMA (PDF v8 p. 4–5 · RM-14) =====
// 1 Escrever fora (IA) → 2 Importar (colar o texto ou enviar .txt/.docx) → 3 Conferir variáveis → 4 Prévia → 5 Salvar como RASCUNHO, origem IMPORTADA.
const EXEMPLO_IA = 'Olá, [nome]!\nO imóvel [imovel] em [bairro_imovel] teve o preço alterado para [valor].\nFale com [nome_corretor] e veja: [link_imovel]';
let IMP = null;
const importarMudou = () => !!(IMP && IMP.texto.trim());
const normalizarVar = (x) => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
function abrirImportar() { IMP = { passo: 'colar', texto: '', arquivo: '', erro: '', trocas: {} }; S.pop = { t: 'importar' }; impRender(); }
function confirmarSairImport() {
  modal('Fechar sem importar?', '<p class="mp">O texto colado ainda não foi importado. Se fechar agora, ele será descartado.</p>', [{ n: 'Fechar sem importar', cls: 'verm', fn: () => { IMP = null; setTimeout(fecharModal, 0); } }], 'Voltar para a importação');
  // o modal genérico substitui o pop-up: ao voltar, desenha de novo
  const voltar = document.querySelector('#modal .mpe .btn.contorno'); if (voltar) voltar.addEventListener('click', (e) => { e.stopPropagation(); impRender(); }, { once: true });
}
function impChips(t) { return esc(t).replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => { const tr = IMP.trocas[n]; const cls = varConhecida(n) ? '' : tr ? 'troca' : 'bad'; return `<span class="var-chip ${cls}">[${esc(n)}]${tr ? ` → [${esc(tr.n)}]` : ''}</span>`; }).replace(/\n/g, '<br>'); }
function impRender() {
  let corpo, pe;
  if (IMP.passo === 'colar') {
    corpo = `<ol class="imp-passos">${VARIAVEIS_ATIVAS ? '<li class="ok">1 · Escrever fora</li><li class="on">2 · Importar</li><li>3 · Conferir variáveis</li><li>4 · Prévia</li><li>5 · Salvar</li>' : '<li class="ok">1 · Escrever fora</li><li class="on">2 · Importar</li><li>3 · Cadastro</li><li>4 · Prévia e salvar</li>'}</ol>
      <p class="mp">Escreva a mensagem numa IA fora do sistema (ChatGPT, Claude, Gemini…)${VARIAVEIS_ATIVAS ? ', com as variáveis entre colchetes: <b>[nome]</b>, <b>[imovel]</b>, <b>[valor]</b>…' : '.'} Depois cole o texto aqui ou envie um arquivo <b>.txt</b> ou <b>.docx</b>.${VARIAVEIS_ATIVAS ? '' : ' O texto entra no padrão Love Sale, com parágrafos e quebras de linha.'}</p>
      <label class="campo"><div class="rot">Cole o texto da mensagem</div><textarea id="imp-texto" class="inp ok" rows="7" maxlength="2000" placeholder="Cole aqui o texto feito fora do sistema">${esc(IMP.texto)}</textarea></label>
      <div class="imp-arq"><label class="btn contorno imp-file">📎 Enviar arquivo .txt ou .docx<input type="file" id="imp-arquivo" accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label>
        <button class="btn contorno" data-act="imp-exemplo">Usar texto de exemplo (feito numa IA)</button>${IMP.arquivo ? `<span class="arq ok">✓ ${esc(IMP.arquivo)}</span>` : ''}</div>
      <p class="ct-mini">O arquivo é lido só neste navegador; nada é enviado. .doc antigo, PDF e imagens não são aceitos.</p>
      ${IMP.erro ? `<div class="erro-geral">${esc(IMP.erro)}</div>` : ''}`;
    pe = `<button class="btn contorno" data-act="pop-fechar">Cancelar</button><button class="btn azul" data-act="imp-ler">${VARIAVEIS_ATIVAS ? 'Ler o texto e encontrar as variáveis →' : 'Ler o texto e continuar para o cadastro →'}</button>`;
  } else {
    const nomes = varsDoTexto(IMP.texto); const conh = nomes.filter(varConhecida); const desc = nomes.filter((n) => !varConhecida(n));
    const pend = desc.filter((n) => !IMP.trocas[n]);
    const opts = todasVariaveis().map((n) => `<option value="${esc(n)}">[${esc(n)}] · ${esc(varPadrao(n).origem)}</option>`).join('');
    corpo = `<ol class="imp-passos"><li class="ok">1 · Escrever fora</li><li class="ok">2 · Importar</li><li class="on">3 · Conferir variáveis</li><li>4 · Prévia</li><li>5 · Salvar</li></ol>
      <div class="imp-texto">${impChips(IMP.texto)}</div>
      <p class="mp"><span class="var-chip">azul</span> = variável conhecida, ligada à lista do sistema e travada · <span class="var-chip bad">vermelha</span> = desconhecida, precisa corrigir · <span class="var-chip troca">verde</span> = corrigida.</p>
      ${conh.length ? `<div class="imp-ok"><b>Conhecidas (${conh.length}):</b> ${conh.map((n) => `<span class="var-chip">[${esc(n)}]</span>`).join(' ')}</div>` : ''}
      ${desc.length ? `<div class="imp-lista"><b>Desconhecidas (${desc.length}) · troque por uma variável da lista ou cadastre como nova:</b>
        ${desc.map((n) => { const tr = IMP.trocas[n]; return `<div class="imp-item ${tr ? 'ok' : ''}"><span class="var-chip ${tr ? 'troca' : 'bad'}">[${esc(n)}]</span>
          <select class="inp ok" data-imp-troca="${esc(n)}" aria-label="Trocar [${esc(n)}] por"><option value="">Trocar por…</option>${opts}</select>
          <button class="btn contorno" data-act="imp-nova" data-v="${esc(n)}">Cadastrar como nova [${esc(normalizarVar(n) || 'variavel')}]</button>
          ${tr ? `<span class="imp-res">✓ ${tr.tipo === 'nova' ? 'nova variável' : 'trocada por'} [${esc(tr.n)}] <button class="link" data-act="imp-desfazer" data-v="${esc(n)}">desfazer</button></span>` : ''}</div>`; }).join('')}</div>` : '<div class="okbox">Todas as variáveis foram reconhecidas.</div>'}
      ${!nomes.length ? '<div class="aviso">O texto não tem variáveis entre colchetes. Pode seguir assim mesmo.</div>' : ''}
      ${IMP.erro ? `<div class="erro-geral">${esc(IMP.erro)}</div>` : ''}`;
    pe = `<button class="btn contorno" data-act="imp-voltar">← Voltar e trocar o texto</button><button class="btn azul" data-act="imp-continuar" ${pend.length ? 'aria-disabled="true"' : ''}>Continuar para o cadastro →</button>`;
  }
  popup(`<div class="mcaixa pop-caixa larga" role="dialog" aria-modal="true" aria-label="Importar mensagem">
    <div class="mhead pop-top"><div><small>IMPORTAR MENSAGEM FEITA FORA DO SISTEMA</small><b>Importar mensagem</b></div><button class="x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="mcorpo pop-corpo">${corpo}</div><div class="mpe pop-pe">${pe}</div></div>`);
  S.pop = { t: 'importar' };
  const ta = document.getElementById('imp-texto'); if (ta) ta.focus();
}

// leitura de arquivo: .txt direto; .docx = zip com word/document.xml (lido no navegador, sem biblioteca)
async function lerDocx(buf) {
  const dv = new DataView(buf); let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('não é um .docx válido');
  const total = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < total; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    if (nome === 'word/document.xml') {
      const ini = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true);
      const dados = new Uint8Array(buf, ini, tam);
      let xml;
      if (metodo === 0) xml = new TextDecoder().decode(dados);
      else if (metodo === 8) xml = await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      else throw new Error('compressão não suportada');
      // só o texto dos <w:t>, um parágrafo por linha (o espaço entre as tags do XML não conta)
      const txt = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((p) => [...p[0].replace(/<w:tab\/>/g, '<w:t>\t</w:t>').replace(/<w:br[^>]*\/>/g, '<w:t>\n</w:t>')
        .matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join('')).join('\n');
      const t = document.createElement('textarea'); t.innerHTML = txt; return t.value;
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('texto do documento não encontrado');
}
document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.id === 'imp-arquivo') {
    const f = el.files && el.files[0]; if (!f || !IMP) return;
    IMP.erro = '';
    try {
      if (f.size > 2 * 1024 * 1024) throw new Error('arquivo maior que 2 MB');
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      let t;
      if (ext === 'txt') t = await f.text();
      else if (ext === 'docx') t = await lerDocx(await f.arrayBuffer());
      else throw new Error('use um arquivo .txt ou .docx');
      IMP.texto = t.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000); IMP.arquivo = f.name;
      if (!IMP.texto) throw new Error('o arquivo está vazio');
    } catch (e) { IMP.erro = 'Não foi possível ler o arquivo: ' + e.message + '.'; IMP.arquivo = ''; }
    impRender();
  }
  if (el.dataset && el.dataset.impTroca && IMP) { const n = el.dataset.impTroca; if (el.value) IMP.trocas[n] = { tipo: 'var', n: el.value }; impRender(); }
});
document.addEventListener('input', (ev) => { if (ev.target.id === 'imp-texto' && IMP) { IMP.texto = ev.target.value; IMP.arquivo = ''; } });
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el || !IMP) return;
  switch (el.dataset.act) {
    case 'imp-exemplo': IMP.texto = EXEMPLO_IA; IMP.arquivo = ''; IMP.erro = ''; impRender(); break;
    case 'imp-ler': IMP.texto = IMP.texto.trim(); if (IMP.texto.length < 5) { IMP.erro = 'Cole o texto da mensagem ou envie um arquivo antes de continuar.'; impRender(); break; } IMP.erro = ''; IMP.trocas = {};
      if (!VARIAVEIS_ATIVAS) { // nesta rodada não há conferência de variáveis: o texto vai direto para o cadastro
        const dados = dadosVazios(); dados.conteudo = IMP.texto; IMP = null; fecharModal(); iniciarNova(dados, 'IMPORTADA');
        toast('Texto importado. Complete o cadastro e confira a prévia antes de salvar.'); break;
      }
      IMP.passo = 'conferir'; impRender(); break;
    case 'imp-voltar': IMP.passo = 'colar'; IMP.erro = ''; impRender(); break;
    case 'imp-nova': { const n = el.dataset.v; const nn = normalizarVar(n); if (!/^[a-z][a-z0-9_]{1,39}$/.test(nn)) { IMP.erro = `[${n}] não serve como nome de variável. Use “Trocar por…”.`; impRender(); break; } IMP.trocas[n] = { tipo: varConhecida(nn) ? 'var' : 'nova', n: nn }; IMP.erro = ''; impRender(); break; }
    case 'imp-desfazer': delete IMP.trocas[el.dataset.v]; impRender(); break;
    case 'imp-continuar': {
      const desc = varsDoTexto(IMP.texto).filter((n) => !varConhecida(n));
      const pend = desc.filter((n) => !IMP.trocas[n]);
      if (pend.length) { IMP.erro = 'RM-14: o texto importado só é salvo quando todas as variáveis forem reconhecidas. Falta corrigir: [' + pend.join('], [') + '].'; impRender(); break; }
      const texto = IMP.texto.replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => (IMP.trocas[n] ? '[' + IMP.trocas[n].n + ']' : m));
      const novas = [...new Set(Object.values(IMP.trocas).filter((t) => t.tipo === 'nova').map((t) => t.n))];
      const dados = dadosVazios(); dados.conteudo = texto;
      IMP = null; fecharModal();
      iniciarNova(dados, 'IMPORTADA'); S.rasc.novas = novas; salvarTela(); render();
      toast('Texto importado. Complete o cadastro, confira as variáveis e a prévia antes de salvar.');
      break;
    }
  }
});
