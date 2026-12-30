// ===== MÓDULO SUPORTE v5 · DADOS E REGRAS (prévia simulada) =====
// v5 (14/12/2026): cada pedido guarda também o Assunto da tela inicial (campos.assunto); pedidos antigos sem assunto mostram
// o começo do texto. "Ouvidoria" aparece para o corretor como "Denúncia de condutas" (mesmo tipo 'ouvidoria', mesmo sigilo).
// Tudo fica neste navegador (localStorage, chave CHAVE). O portal (/) lê a mesma chave para o sino de respostas.
// Nenhum envio real: as mensagens SU-01..SU-12 vão para a "caixa de avisos" simulada (S.avisos).
// Regra 12 (nada se apaga): não existe ação de apagar pedido, resposta, aviso ou histórico.
'use strict';

// Raiz do portal (mesmo valor de LS.raiz): este arquivo fica em app/suporte/js/. Funciona na raiz do domínio e em /home-portal-prototype/.
const RAIZ_PORTAL = new URL('../../../', document.currentScript.src).href;
const CHAVE = 'lovesale_previa_suporte_v1';
const VERSAO_DADOS = 1;
const PRAZO_TI_H = 48; // regra 5 · corridas ou úteis? pendência 4 da página 70 (aqui: horas corridas, provisório)
const VERSAO_APP = 'LoveSale app 0.9.0 (prévia)';
const LIM = { linhas5: 600, linhas2: 250, linhas15: 1800, prints: 3, provas: 3, printMB: 5, provaMB: 10 };

// ---- pessoas fictícias (regra 1: o cadastro do corretor já diz quem é o líder) ----
const LIDERES = {
  L1: { id: 'L1', nome: 'Marcos Lima', email: 'lider.marcos@exemplo.invalid' },
  L2: { id: 'L2', nome: 'Juliana Freitas', email: 'lider.juliana@exemplo.invalid' },
};
const CORRETORES = {
  c1: { id: 'c1', nome: 'Ana Ribeiro', cidade: 'Santos', lider: 'L1' },
  c2: { id: 'c2', nome: 'Paulo Souza', cidade: 'Campinas', lider: 'L2' },
  c3: { id: 'c3', nome: 'Carla Mendes', cidade: 'São Paulo', lider: 'L1' },
};
// perfis da ADM (simulação de permissão; no sistema real vem do login)
const PERFIS_ADM = {
  'lider:L1': { nome: 'Líder de vendas · Marcos Lima', papel: 'lider', lider: 'L1' },
  'lider:L2': { nome: 'Líder de vendas · Juliana Freitas', papel: 'lider', lider: 'L2' },
  ti: { nome: 'T.I. · área de tecnologia', papel: 'ti' },
  gestor: { nome: 'Gestor da ADM', papel: 'gestor' },
  principal: { nome: 'Principal gestor · Armando Ferrari Neto', papel: 'principal' },
};
// quem pode abrir cada grid (regra 9: ouvidoria só o principal gestor; nem ADM nem líder)
const ACESSO = {
  grid1: ['lider', 'principal'],
  grid2: ['ti', 'principal'],
  grid3: ['gestor', 'principal'], // "(e T.I. ???)" · pendência 3 da página 70: T.I. fora até o gestor decidir
  grid4: ['principal'],
  grid6: ['ti', 'gestor', 'principal'], // SU-11 vai "PARA T.I. E ADM"; setor ??? · pendência 7
};

// opções de cada atendimento: as mesmas do Suporte da área de trabalho (lib/api/suporte-area.js)
const atendimento = (tipo) => window.ApiSuporteArea.ATENDIMENTOS[tipo];
const TIPOS = {
  lider: { nome: 'Líder', longo: 'Suporte do líder de vendas', icone: '👥' },
  tecnico: { nome: 'Técnico', longo: 'Suporte técnico do aplicativo', icone: '🛠️' },
  sugestao: { nome: 'Sugestão', longo: 'Sugestão de melhoria', icone: '💡' },
  ouvidoria: { nome: 'Denúncia', longo: 'Denúncia de condutas · sigilosa', icone: '🔒' },
};

// ---- mensagens: texto de referência do módulo Mensagens ADM (seção 6 do PDF). Aqui só simuladas. ----
// Textos em js/mensagens.js. Título, texto e número vêm de Mensagens ADM Interno, com a edição da ADM (lib/mensagens-codigos.js).
const comEdicaoDaAdm = (codigo, m) => ({ ...m, get atual() { return MensagensCodigos.ler('suporte:' + codigo, m); } });
const MSG = Object.fromEntries(Object.entries(SuporteMensagens).map(([codigo, m]) => [codigo, comEdicaoDaAdm(codigo, m)]));
// texto com os colchetes preenchidos; o que não vier fica como está (como no módulo Mensagens)
function msgTexto(codigo, v) {
  return MSG[codigo].atual.texto.replace(/\[([^\]]+)\]/g, (todo, nome) => (v && v[nome] != null && v[nome] !== '' ? v[nome] : todo));
}

// ---- termos de aceite: PROPOSTAS (seção 10). "IREMOS USAR? ○SIM ○NÃO" ainda sem resposta → não obrigatórios ----
const TERMOS = {
  T1: { nome: 'Termo 1 · Uso dos dados do aparelho', onde: 'tela 3', texto: 'Autorizo o envio do modelo do meu celular, da versão do app e dos prints, somente para resolver este problema.' },
  T2: { nome: 'Termo 2 · Boa-fé na ouvidoria', onde: 'tela 5', texto: 'Declaro que o relato é verdadeiro e feito de boa-fé, e entendo que será tratado em sigilo pelo principal gestor.' },
  T3: { nome: 'Termo 3 · Uso das sugestões', onde: 'tela 4', texto: 'Autorizo a Rede Love Sale a usar livremente a minha sugestão para melhorar a rede.' },
};

// ---- relógio da prévia (regra 5: o prazo de 48 h pode ser adiantado para testar) ----
const H = 3600000;
const agora = () => Date.now() + (S.horas_extra || 0) * H;
function horasAberto(p) { return Math.max(0, Math.floor((agora() - (p.prazo_desde || p.criado_ts)) / H)); }
const emAberto = (p) => p.status === 'ABERTO' || p.status === 'EM ATENDIMENTO';
const tecnicoEmAberto = (p) => p.tipo === 'tecnico' && emAberto(p);
const atrasado = (p) => tecnicoEmAberto(p) && horasAberto(p) > PRAZO_TI_H;

// ---- estado ----
let S = null;
function exemplo() {
  const t = Date.now();
  const base = { anexos: [], termos: {}, respostas: [], historico: [], resolvido: '' };
  const st = {
    v: VERSAO_DADOS, corretor_id: 'c1', perfil_adm: 'principal', seq_sup: 3, seq_id: 6, horas_extra: 0,
    pedidos: [
      { ...base, id: 'P-0001', tipo: 'lider', corretor_id: 'c1', lider_id: 'L1', criado_ts: t - 3 * H, status: 'ABERTO',
        campos: { assunto: 'Dúvida sobre comissão', pedido: 'Dúvida na comissão: como fica a divisão quando a venda é feita junto com outra imobiliária da rede?', resposta_por: 'E-mail' },
        historico: [{ ts: t - 3 * H, quem: 'Ana Ribeiro', acao: 'Pedido enviado ao líder (SU-02)' }] },
      { ...base, id: 'P-0002', tipo: 'tecnico', protocolo: 'SUP-0001', corretor_id: 'c2', criado_ts: t - 5 * H, prazo_desde: t - 5 * H, status: 'EM ATENDIMENTO',
        campos: { assunto: 'Erro ao salvar o comprador', modulo: 'Cadastros', descricao: 'Ao salvar o cadastro do comprador aparece uma mensagem de erro e os dados digitados somem.', aparelho: 'Android 14 · Samsung A54', versao: VERSAO_APP },
        historico: [{ ts: t - 5 * H, quem: 'Paulo Souza', acao: 'Protocolo SUP-0001 aberto (SU-05 à T.I.)' }, { ts: t - 4 * H, quem: 'T.I.', acao: 'Aberto para atendimento · EM ATENDIMENTO' }] },
      { ...base, id: 'P-0003', tipo: 'tecnico', protocolo: 'SUP-0002', corretor_id: 'c1', criado_ts: t - 30 * H, prazo_desde: t - 30 * H, status: 'RESPONDIDO',
        campos: { assunto: 'Aviso de mensagem não chega', modulo: 'Mensagens', descricao: 'O aviso de nova mensagem não aparece no celular, só quando abro o app.', aparelho: 'iOS 18 · iPhone 13', versao: VERSAO_APP },
        respostas: [{ ts: t - 6 * H, quem: 'T.I.', papel: 'T.I.', texto: 'Corrigimos o envio das notificações no iPhone. Atualize o app e confira se o aviso chega.' }],
        historico: [{ ts: t - 30 * H, quem: 'Ana Ribeiro', acao: 'Protocolo SUP-0002 aberto (SU-05 à T.I.)' }, { ts: t - 6 * H, quem: 'T.I.', acao: 'Resposta enviada · status RESPONDIDO (SU-10 ao corretor)' }] },
      { ...base, id: 'P-0004', tipo: 'tecnico', protocolo: 'SUP-0003', corretor_id: 'c3', criado_ts: t - 60 * H, prazo_desde: t - 60 * H, status: 'ABERTO',
        campos: { assunto: 'Data errada no contrato', modulo: 'Locação', descricao: 'O contrato de locação gerado sai com a data de início errada.', aparelho: 'Android 13 · Motorola G84', versao: VERSAO_APP },
        historico: [{ ts: t - 60 * H, quem: 'Carla Mendes', acao: 'Protocolo SUP-0003 aberto (SU-05 à T.I.)' }] },
      { ...base, id: 'P-0005', tipo: 'sugestao', corretor_id: 'c3', criado_ts: t - 20 * H, status: 'NOVA',
        campos: { assunto: 'Filtro por bairro', parte: 'App', sugestao: 'Filtro por bairro na busca de imóveis, com mais de um bairro ao mesmo tempo.' },
        historico: [{ ts: t - 20 * H, quem: 'Carla Mendes', acao: 'Sugestão enviada ao gestor (SU-07)' }] },
      { ...base, id: 'P-0006', tipo: 'ouvidoria', corretor_id: 'c2', criado_ts: t - 9 * H, status: 'NOVA',
        campos: { assunto: 'Conduta de corretor · sigilo', relato: 'Cobrança indevida de taxa de parceria por um corretor da rede, fora do que está no contrato.', retorno: 'Zap' },
        historico: [{ ts: t - 9 * H, quem: '(sigiloso)', acao: 'Ouvidoria enviada ao principal gestor (SU-09)' }] },
    ],
    avisos: [], rascunhos: {}, notas: {},
  };
  S = st;
  const P = (id) => st.pedidos.find((p) => p.id === id);
  aviso('SU-02', P('P-0001'), { para: 'Líder Marcos Lima', para_id: 'L1', ts: t - 3 * H });
  aviso('SU-05', P('P-0002'), { ts: t - 5 * H });
  aviso('SU-05', P('P-0003'), { ts: t - 30 * H });
  aviso('SU-10', P('P-0003'), { ts: t - 6 * H, resposta: P('P-0003').respostas[0] });
  aviso('SU-05', P('P-0004'), { ts: t - 60 * H });
  aviso('SU-07', P('P-0005'), { ts: t - 20 * H });
  aviso('SU-09', P('P-0006'), { ts: t - 9 * H });
  S = JSON.parse(JSON.stringify(S)); // cada pedido com as suas próprias listas (o modelo "base" é compartilhado)
  return S;
}
function carregar() {
  try { const st = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (st && st.v === VERSAO_DADOS && Array.isArray(st.pedidos)) { S = st; regularizarStatusExternos(); apagarRascunhosAntigos(); return; } } catch (e) {}
  exemplo(); salvar();
}
// Pedidos vindos da área de trabalho (corretor_id "papel:reg") que ficaram como ABERTO em sugestão ou denúncia viram NOVA:
// a ADM só responde NOVA ou EM ANÁLISE. Mesma regra de lib/api/suporte-area.js, para valer também quando a ADM abre primeiro.
function regularizarStatusExternos() {
  let mudou = false;
  S.pedidos.forEach((p) => {
    if ((p.tipo === 'sugestao' || p.tipo === 'ouvidoria') && p.status === 'ABERTO' && !p.respostas.length && String(p.corretor_id).includes(':')) { p.status = 'NOVA'; mudou = true; }
  });
  if (mudou) salvar();
}
// 29/12/2026: o rascunho do pedido saiu daqui (ver formSite, em 2-telas.js). O que tinha ficado guardado, igual para todas as contas,
// é apagado sem ser mostrado. Pedidos enviados e rascunhos das respostas da ADM não mudam.
function apagarRascunhosAntigos() {
  const velhos = ['t1', 't2', 't3', 't4', 't5'].filter((k) => S.rascunhos && S.rascunhos[k]);
  if (!velhos.length) return;
  const enviados = S.pedidos.flatMap((p) => p.anexos || []).map((a) => a.ref);
  velhos.forEach((k) => {
    (S.rascunhos[k].anexos || []).filter((a) => a.ref && !enviados.includes(a.ref)).forEach((a) => window.ApiSuporteArea && window.ApiSuporteArea.apagarAnexo(a.ref));
    delete S.rascunhos[k];
  });
  salvar();
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(S)); return true; } catch (e) { return false; }
}
const NAO_GRAVOU = 'Não foi possível gravar neste navegador (sem espaço ou bloqueado).';
// Ação que só vale se o navegador gravar (enviar, responder, concluir, cobrar...). fazer() muda S e devolve o resultado.
// Devolve esse resultado; false quando a ação foi recusada; null quando não gravou. Nos dois últimos, tudo volta a ser como era
// antes, inclusive o texto digitado. Uma dentro da outra: só a de fora grava.
let GRAVANDO = false;
function gravarOuDesfazer(fazer) {
  if (GRAVANDO) return fazer();
  const antes = JSON.stringify(S);
  let feito = false;
  let gravou = false;
  GRAVANDO = true;
  try {
    feito = fazer();
    gravou = !!feito && salvar();
  } finally {
    GRAVANDO = false;
    if (!gravou) S = JSON.parse(antes);
  }
  return gravou ? feito : feito ? null : false;
}
// Ação sem campo na tela: se não gravar, desfaz e avisa. oQue: a frase do que não aconteceu.
function gravarOuAvisar(oQue, fazer) {
  const feito = gravarOuDesfazer(() => { fazer(); return true; });
  if (!feito) toast(`${NAO_GRAVOU} ${oQue}`);
  return !!feito;
}
const restaurarExemplos = () => gravarOuAvisar('Os exemplos não foram restaurados.', exemplo);

// ---- utilidades ----
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dois = (n) => String(n).padStart(2, '0');
function dataHora(ts) { const d = new Date(ts); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`; }
function dataCurta(ts) { const d = new Date(ts); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`; }
// usuários de outras áreas de trabalho (ex.: Advogados) entram em S.usuarios pelo envio do Suporte da área de trabalho (lib/api/suporte-area.js)
const corretor = (id) => CORRETORES[id] || (S && S.usuarios && S.usuarios[id]) || { nome: '?', cidade: '?', lider: '' };
const liderDe = (cid) => LIDERES[corretor(cid).lider] || null;
const pedido = (id) => S.pedidos.find((p) => p.id === id);
const resumo = (txt, n = 42) => { const s = String(txt || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function novoId() { S.seq_id += 1; return 'P-' + dois(S.seq_id).padStart(4, '0'); }
function novoProtocolo() { S.seq_sup += 1; return 'SUP-' + String(S.seq_sup).padStart(4, '0'); } // regra 3: SUP-0001 sequencial
const aparelho = () => window.ApiSuporteArea.aparelho(); // regra 4: modelo do celular e versão do app, automáticos

// ---- avisos simulados (mensagens SU que "saem" do módulo Mensagens ADM) ----
function aviso(codigo, p, extra = {}) {
  const c = corretor(p.corretor_id), lid = liderDe(p.corretor_id);
  const r = extra.resposta;
  const valores = {
    'nome do líder': lid && lid.nome, nome: c.nome, cidade: c.cidade, 'texto do pedido': p.campos.pedido,
    'SUP-0000': p.protocolo, módulo: p.campos.modulo, descrição: p.campos.descricao || p.campos.problema,
    modelo: p.campos.aparelho, versão: p.campos.versao, prints: `${(p.anexos || []).length} print(s)`,
    'texto da sugestão': p.campos.sugestao, 'nome do corretor': c.nome, relato: p.campos.relato,
    'zap ou e-mail': p.campos.retorno, 'Líder / T.I. / gestor': r && r.papel, 'protocolo, se houver': p.protocolo || '',
    resposta: r && r.texto, horas: String(horasAberto(p)),
  };
  const destinos = {
    'SU-02': { para: lid ? 'Líder ' + lid.nome : 'ADM (corretor sem líder)', para_id: lid ? lid.id : 'adm' },
    'SU-05': { para: 'T.I.', para_id: 'ti' }, 'SU-07': { para: 'Gestor', para_id: 'gestor' },
    'SU-09': { para: 'Principal gestor', para_id: 'principal' }, 'SU-11': { para: 'T.I. e ADM', para_id: 'ti+adm' },
    'SU-10': { para: c.nome, para_id: c.id },
  };
  // canal: SU-10 vai pelo canal que o corretor escolheu (regra 10); os demais, área de trabalho (simulação)
  const canal = codigo === 'SU-10' ? (p.campos.resposta_por || p.campos.retorno || 'Área de trabalho') : 'Área de trabalho';
  const a = { id: 'A-' + (S.avisos.length + 1), codigo, ts: extra.ts || agora(), pedido_id: p.id, canal, lido: false,
    titulo: MSG[codigo].atual.titulo, texto: msgTexto(codigo, valores), sigilo: p.tipo === 'ouvidoria', ...destinos[codigo] };
  if (extra.para) { a.para = extra.para; a.para_id = extra.para_id; if (codigo === 'SU-10') a.canal = 'Área de trabalho'; } // cópia ao líder: na área de trabalho dele
  S.avisos.push(a);
  return a;
}

// ---- regra 5: protocolo vencido gera SU-11 uma vez (e de novo só pelo "Cobrar") ----
function conferirPrazos() {
  let mudou = false;
  S.pedidos.filter(atrasado).forEach((p) => {
    if (!p.su11_ts || p.su11_ts < (p.prazo_desde || p.criado_ts)) {
      aviso('SU-11', p); p.su11_ts = agora();
      p.historico.push({ ts: agora(), quem: 'Sistema', acao: `Passou de ${PRAZO_TI_H} h · SU-11 à T.I. e ADM` });
      mudou = true;
    }
  });
  if (mudou) salvar();
}

// ---- ações (cada uma grava histórico; nada se apaga) ----
const criarPedido = (tipo, campos, anexos, termos) => gravarOuDesfazer(() => {
  const c = corretor(S.corretor_id);
  const p = { id: novoId(), tipo, corretor_id: c.id, criado_ts: agora(), campos, anexos: anexos || [], termos: termos || {},
    respostas: [], historico: [], resolvido: '' };
  const quem = tipo === 'ouvidoria' ? '(sigiloso)' : c.nome;
  if (tipo === 'lider') { p.lider_id = c.lider; p.status = 'ABERTO'; aviso('SU-02', p); p.historico.push({ ts: p.criado_ts, quem, acao: 'Pedido enviado ao líder (SU-02)' }); }
  if (tipo === 'tecnico') { p.protocolo = novoProtocolo(); p.prazo_desde = p.criado_ts; p.status = 'ABERTO'; aviso('SU-05', p); p.historico.push({ ts: p.criado_ts, quem, acao: `Protocolo ${p.protocolo} aberto (SU-05 à T.I.)` }); }
  if (tipo === 'sugestao') { p.status = 'NOVA'; aviso('SU-07', p); p.historico.push({ ts: p.criado_ts, quem, acao: 'Sugestão enviada ao gestor (SU-07)' }); }
  if (tipo === 'ouvidoria') { p.status = 'NOVA'; aviso('SU-09', p); p.historico.push({ ts: p.criado_ts, quem, acao: 'Ouvidoria enviada ao principal gestor (SU-09)' }); }
  Object.keys(p.termos).forEach((k) => p.historico.push({ ts: p.criado_ts, quem, acao: `${TERMOS[k].nome}: aceito (proposta, ainda não definitiva)` }));
  S.pedidos.push(p);
  return p;
});
// resposta de líder (tela 6), T.I. (tela 8) ou gestor (sugestões e denúncias) · regra 10: SU-10 ao corretor
// 29/12/2026: a equipe responde quantas vezes precisar; chamado concluído não recebe resposta (devolve false)
// Não gravou no navegador: devolve null e nada muda (gravarOuDesfazer). O mesmo vale para as outras ações abaixo.
// O status depois da resposta é sempre este, por tipo: quem chama não escolhe.
const statusRespondido = (p) => (p.tipo === 'sugestao' || p.tipo === 'ouvidoria' ? 'RESPONDIDA' : 'RESPONDIDO');
const responder = (p, papel, quem, texto) => gravarOuDesfazer(() => {
  if (ApiSuporteArea.concluido(p)) return false;
  const r = { ts: ApiSuporteArea.horaNaConversa(p, agora()), quem, papel, texto };
  p.respostas.push(r);
  p.status = statusRespondido(p);
  p.resolvido = '';
  p.historico.push({ ts: r.ts, quem, acao: `Resposta enviada · status ${p.status} (SU-10 ao corretor pelo ${p.campos.resposta_por || p.campos.retorno || 'canal escolhido'})` });
  aviso('SU-10', p, { resposta: r });
  if (p.origem_id) { // regra 7: protocolo que veio do líder · a resposta também vai ao líder (tela 8)
    const lid = liderDe(p.corretor_id);
    if (lid) { aviso('SU-10', p, { resposta: r, para: 'Líder ' + lid.nome + ' (cópia)', para_id: lid.id }); }
  }
  return true;
});
// regra 7: líder encaminha à T.I. (tela 7) → gera protocolo e vai ao grid 2
const encaminharTI = (origem, campos, quem) => gravarOuDesfazer(() => {
  const p = { id: novoId(), tipo: 'tecnico', origem_id: origem.id, corretor_id: origem.corretor_id, criado_ts: agora(),
    protocolo: novoProtocolo(), status: 'ABERTO', anexos: [], termos: {}, respostas: [], historico: [], resolvido: '',
    campos: { assunto: origem.campos.assunto, modulo: campos.modulo, problema: campos.problema, obs: campos.obs, descricao: campos.problema, aparelho: '', resposta_por: origem.campos.resposta_por, pedido_original: origem.campos.pedido } };
  p.prazo_desde = p.criado_ts;
  p.historico.push({ ts: p.criado_ts, quem, acao: `Protocolo ${p.protocolo} aberto pelo líder a partir do pedido ${origem.id} (SU-05 à T.I.)` });
  aviso('SU-05', p);
  S.pedidos.push(p);
  origem.status = 'ENCAMINHADO À T.I.';
  origem.encaminhado_para = p.id;
  origem.historico.push({ ts: p.criado_ts, quem, acao: `Encaminhado à T.I. · protocolo ${p.protocolo}` });
  return p;
});
// RESOLVER: a sugestão respondida vira protocolo do setor técnico (grid 2), aberto pelo gestor
const sugestaoParaTI = (origem, obs, quem) => gravarOuDesfazer(() => {
  const p = { id: novoId(), tipo: 'tecnico', sugestao_id: origem.id, corretor_id: origem.corretor_id, criado_ts: agora(),
    protocolo: novoProtocolo(), status: 'ABERTO', anexos: (origem.anexos || []).slice(), termos: {}, respostas: [], historico: [], resolvido: '',
    campos: { assunto: origem.campos.assunto, modulo: origem.campos.parte || 'Sugestão', problema: origem.campos.sugestao, descricao: origem.campos.sugestao, obs, aparelho: '', resposta_por: origem.campos.resposta_por } };
  p.prazo_desde = p.criado_ts;
  p.historico.push({ ts: p.criado_ts, quem, acao: `Protocolo ${p.protocolo} aberto pelo gestor a partir da sugestão ${origem.id} (SU-05 à T.I.)` });
  aviso('SU-05', p);
  S.pedidos.push(p);
  origem.status = 'ENVIADA AO SETOR TÉCNICO';
  origem.encaminhado_para = p.id;
  origem.historico.push({ ts: p.criado_ts, quem, acao: `Enviada ao setor técnico · protocolo ${p.protocolo}` });
  return p;
});
// um protocolo técnico por vez: enquanto o que saiu deste pedido não for concluído, ele não vai de novo à T.I.
const podeIrTI = (p) => /^RESPONDID[OA]$/.test(p.status) && !(p.encaminhado_para && pedido(p.encaminhado_para) && !ApiSuporteArea.concluido(pedido(p.encaminhado_para)));
function marcarLidos(p) {
  let mudou = false;
  S.avisos.forEach((a) => { if (a.pedido_id === p.id && a.codigo === 'SU-10' && a.para_id === p.corretor_id && !a.lido) { a.lido = true; mudou = true; } });
  if (mudou) salvar();
}
const naoLidosDoCorretor = (cid) => S.avisos.filter((a) => a.codigo === 'SU-10' && a.para_id === cid && !a.lido);
const pill = (p) => { const st = ApiSuporteArea.statusVisivel(p); return `<span class="selo ${ApiSuporteArea.corStatus(st)}">${esc(st)}</span>${p.reaberto && !ApiSuporteArea.concluido(p) ? ' <span class="selo s-amarelo">reaberto</span>' : ''}`; };
