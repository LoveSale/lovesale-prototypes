/* Colaboradores da Rede (v8) · módulo interno da ADM (somente desenho e navegação).
   As regras ficam em lib/api/colaboradores.js (API.acoes, API.bloqueio). Esta tela só chama a API.
   Rotas: #/colaboradores (P1) · /pendentes (P14) · /cadastrados · /recusados · /enviar (P13)
          /ficha/COL-0000 (P15) · /cadastro/novo/<parte> e /cadastro/COL-0000/<parte> (P2 a P4, 4 etapas)
          /convite/COL-0000/<parte> (Preenchimento pelo link sem menu e sem campos da ADM)
          /contrato[/COL-0000] (P5) · /modelo-contrato (P12) · /valores[/COL-0000] (P6)
          /pagamentos (P8) · /bonus[/COL-0000] (P7 legado se aberto por URL). */
(() => {
  'use strict';

  const D = window.ColaboradoresDados;
  const V = window.ValidacaoColaboradores;
  const API = window.ApiColaboradores;
  const A = API.acoes;
  const UI = LS.ui;
  const ADM = LS.adm;
  const C = LS.campos;
  const I = LS.icones;
  const esc = LS.esc;
  const { ST, NF, PG, PREMIO } = D;
  const MOD = LS.modulos.obter('colaboradores');
  const P = MOD.sigla.toLowerCase() + '-'; // prefixo das ações da ADM (todos os módulos dividem a página)
  const E = () => ADM.estado(MOD.codigo);
  const reg = id => API.obter(id);
  const ir = rota => LS.ir(MOD.codigo + (rota ? '/' + rota : ''));
  const parteDaRota = () => LS.rota().split('?')[0].split('/').slice(1);
  const selo = txt => UI.selo(txt, D.COR[txt] || 'cinza');
  const FECHAR = { txt: 'Fechar', cls: 'contorno' };

  // ---------- moldura: menu lateral de 9 botões 3D (v8 / P16) ----------
  const GESTAO = {
    contrato: { nome: 'Aprovação de contratação', sub: 'Contrato de prestação de serviços entre empresas (PJ), sem vínculo empregatício', icone: I.documento },
    valores: { nome: 'Valores de contratação', sub: 'Valor combinado por entrega, pago à PJ com nota fiscal', icone: I.dinheiro },
    bonus: { nome: 'Bônus de produtividade', sub: 'Prêmio por resultado previsto no contrato: variável e pago por entrega', icone: I.lider }
  };
  function menu() {
    const aberta = parteDaRota()[0] || '';
    return {
      titulo: 'Colaboradores',
      itens: [
        { nome: 'Enviar cadastro', v: MOD.codigo + '/enviar', icone: I.balao, on: aberta === 'enviar' },
        { nome: 'Aprovação de contratação', v: MOD.codigo + '/contrato', icone: I.documento, on: aberta === 'contrato' },
        { nome: 'Modelo de contrato', v: MOD.codigo + '/modelo-contrato', icone: I.documento, on: aberta === 'modelo-contrato' },
        { nome: 'Valores de contratação', v: MOD.codigo + '/valores', icone: I.dinheiro, on: aberta === 'valores' },
        { nome: 'Pagamentos', v: MOD.codigo + '/pagamentos', icone: I.dinheiro, on: aberta === 'pagamentos' },
        { nome: 'Recibo / Nota fiscal', act: P + 'modal-recibo', icone: I.documento },
        { nome: 'Bônus de produtividade', act: P + 'modal-bonus', icone: I.lider },
        { nome: 'Módulos', act: P + 'modal-modulos', icone: I.cadastrados },
        { nome: 'Senhas de acesso', act: P + 'modal-senhas', icone: I.locacao },
        { nome: 'Tutorial do módulo', act: P + 'tutorial', icone: I.coracao }
      ]
    };
  }
  const shell = (resto, miolo, voltar) => ADM.shell({
    trilha: ADM.trilha(MOD, ...resto),
    voltar: voltar || { act: 'ir', v: MOD.codigo },
    miolo,
    menu: menu()
  });
  // Tela de preenchimento pelo link do colaborador: pública, cabeçalho em largura total (.principal.cheia) e sem menu lateral ADM.
  const shellConvite = (resto, miolo) =>
    '<div class="principal cheia">' +
    UI.topo({ titulo: 'Colaboradores da Rede', trilha: 'Convite · ' + (resto[0]?.txt || 'Cadastro') }) +
    '<main class="conteudo">' + miolo + '</main></div>';
  const botao = (txt, act, cls, id = '') =>
    '<button type="button" class="btn ' + cls + '" data-act="' + act + '" data-id="' + esc(id) + '">' + esc(txt) + '</button>';
  const VOLTAR = botao('Voltar', P + 'voltar', 'contorno');
  const cartao = ({ titulo, sub, etapa = '', corpo, acoes = '', nErros = 0, semVoltar = false }) =>
    '<div class="card form"><div class="form-top"><div><h2>' + esc(titulo) + '</h2><p>' + esc(sub) + '</p></div>' +
    (etapa ? '<span class="pill">' + esc(etapa) + '</span>' : '') + '</div>' +
    (nErros ? '<div class="erro-geral" role="alert">Confira ' + nErros + (nErros === 1 ? ' campo' : ' campos') + ' em vermelho.</div>' : '') +
    corpo + '<div class="rodape">' + (semVoltar ? '<span></span>' : VOLTAR) + '<div class="linha">' + acoes + '</div></div></div>';
  const pagina = html => '<div class="adm-pagina"><div class="hub">' + html + '</div></div>';
  const bloco = (titulo, corpo) => '<section class="secao"><div class="sec-t">' + esc(titulo) + '</div>' + corpo + '</section>';
  const tabela = (cabecalho, linhas, cls = '') =>
    '<div class="esc-wrap"><table class="esc-tab' + cls + '"><thead><tr>' +
    cabecalho.map(c => '<th>' + esc(c) + '</th>').join('') +
    '</tr></thead><tbody>' + linhas.join('') + '</tbody></table></div>';
  const travado = (l, v) => C.html({ id: 'auto', l, tipo: 'texto', travado: true }, { auto: v });

  // ---------- P1 & P14: GRID com Pendentes, Cadastrados e Recusados + Consulta dupla ----------
  const FILTROS = Object.keys(ADM.gruposCadastro);
  const consulta = { nome: '', setor: '' };
  const botoesCadastrado = r => [
    ['📂', 'Abrir ficha', 'abrir'],
    ['📦', 'Entregas', 'entregas'],
    ['🔑', 'Acessos', 'acessos'],
    ['🧾', 'Notas fiscais', 'notas'],
    ['💰', 'Pagamentos', 'pagamentos'],
    ['💬', 'Mensagem', 'mensagem'],
    ['🕘', 'Histórico', 'historico'],
    r.suspenso ? ['🔓', 'Liberar acesso', 'liberar'] : ['🔒', 'Suspender acesso', 'suspender'],
    ['⛔', 'Encerrar contrato', 'encerrar']
  ];
  const botoesPendente = r => [
    ['📂', 'Abrir ficha', 'abrir'],
    ['✏️', 'Continuar contratação', 'continuar'],
    ['✅', 'Aprovar', 'aprovar'],
    ['✖', 'Recusar', 'recusar'],
    ['📨', 'Reenviar link', 'reenviar'],
    ['💬', 'Mensagem', 'mensagem'],
    ['🕘', 'Histórico', 'historico']
  ];
  const botoesRecusado = r => [
    ['📂', 'Abrir ficha', 'abrir'],
    ...(r.status === ST.ENCERRADO ? [['🔄', 'Renovar contrato', 'renovar']] : []),
    ['💬', 'Mensagem', 'mensagem'],
    ['🕘', 'Histórico', 'historico']
  ];
  const acao = (r, [ico, txt, act]) =>
    ADM.gbGrade({ ico, txt, act: P + act, id: r.id, prim: act === 'abrir', motivo: API.bloqueio[act]?.(r) || '' });
  const filtrar = lista => {
    const busca = E().busca.toLowerCase().trim();
    const digitos = LS.dig(busca);
    const nomeFiltro = consulta.nome.toLowerCase().trim();
    const setorFiltro = consulta.setor.toLowerCase().trim();
    return lista.filter(r => {
      if (nomeFiltro && !API.nome(r).toLowerCase().includes(nomeFiltro) && !r.id.toLowerCase().includes(nomeFiltro)) return false;
      if (setorFiltro && String(r.d.setor || '').toLowerCase() !== setorFiltro) return false;
      if (!busca) return true;
      return [r.id, API.nome(r), r.d.email, r.d.funcao, r.d.setor].some(v => String(v || '').toLowerCase().includes(busca)) ||
        (digitos && LS.dig(r.d.cpf).includes(digitos));
    });
  };
  function celulaContrato(r) {
    const falta = r.status === ST.PENDENTE ? API.parteQueFalta(r) + 1 : 0;
    const nota = falta ? 'Falta a etapa ' + falta + ' do cadastro' : r.suspenso ? 'Acesso suspenso' : '';
    return '<td>' + selo(API.situacaoContrato(r)) + (nota ? '<small>' + esc(nota) + '</small>' : '') + '</td>';
  }
  function barraConsulta() {
    const opcoesSetor = '<option value="">Todos os setores</option>' +
      D.SETORES.map(s => '<option value="' + esc(s) + '"' + (consulta.setor === s ? ' selected' : '') + '>' + esc(s) + '</option>').join('');
    return '<div class="card">' +
      '<div class="campos tres">' +
      '<label class="campo"><span class="rot">Consultar por nome</span>' +
      '<input class="inp" type="text" data-col-q="nome" value="' + esc(consulta.nome) + '" placeholder="Digite o nome ou código"></label>' +
      '<label class="campo"><span class="rot">Consultar por setor</span>' +
      '<select class="inp" data-col-q="setor">' + opcoesSetor + '</select></label>' +
      '<div class="campo"><span class="rot">&nbsp;</span>' +
      '<div class="linha">' +
      '<button type="button" class="btn azul" data-act="' + P + 'consultar">Consultar</button>' +
      ((consulta.nome || consulta.setor) ? '<button type="button" class="btn contorno" data-act="' + P + 'limpar-consulta">Limpar</button>' : '') +
      '</div></div></div></div>';
  }
  function grade(rota) {
    const filtro = FILTROS.includes(rota) ? rota : 'cadastrados';
    const doGrupo = grupo => API.lista().filter(r => API.grupoCadastro(r) === grupo);
    const abas = FILTROS.map(v => '<button class="' + (v === filtro ? 'on' : '') + '" data-act="ir" data-v="' + MOD.codigo + '/' + v + '">' +
      esc(ADM.gruposCadastro[v].nome) + ' <span>' + doGrupo(v).length + '</span></button>');
    const ordenados = filtrar(ADM.ordenarCadastros(doGrupo(filtro)).sort((a, b) => a.id.localeCompare(b.id)));
    let colunas, linhas;
    if (filtro === 'pendentes') {
      colunas = ['Código / Nome', 'Situação', 'Ações'];
      linhas = ordenados.map(r => {
        const sit = API.situacaoPendente(r);
        const det = r.status === ST.LINK_ENVIADO ? 'Aguardando envio pelo link' : r.status === ST.RECEBIDO ? 'Pronto para ADM concluir' : 'Em preenchimento';
        return '<tr>' +
          ADM.codNome({ cod: r.id, nome: API.nome(r), detalhe: esc(r.d.email) }) +
          '<td>' + selo(sit) + '<small>' + esc(det) + '</small></td>' +
          '<td class="acoes">' + botoesPendente(r).map(b => acao(r, b)).join('') + '</td></tr>';
      });
    } else if (filtro === 'recusados') {
      colunas = ['Código / Nome', 'Função / Setor', 'Situação', 'Ações'];
      linhas = ordenados.map(r => '<tr>' +
        ADM.codNome({ cod: r.id, nome: API.nome(r), detalhe: esc(r.d.email) }) +
        ADM.cel(esc(r.d.funcao || '-'), esc(r.d.setor || '-')) +
        celulaContrato(r) +
        '<td class="acoes">' + botoesRecusado(r).map(b => acao(r, b)).join('') + '</td></tr>');
    } else {
      colunas = ['Código / Nome', 'Função / Setor', 'Contrato', 'Ações'];
      linhas = ordenados.map(r => '<tr>' +
        ADM.codNome({ cod: r.id, nome: API.nome(r), detalhe: esc(r.d.email) }) +
        ADM.cel(esc(r.d.funcao), esc(r.d.setor)) +
        celulaContrato(r) +
        '<td class="acoes">' + botoesCadastrado(r).map(b => acao(r, b)).join('') + '</td></tr>');
    }
    return shell([{ txt: ADM.gruposCadastro[filtro].nome }], barraConsulta() + ADM.grade({
      titulo: 'Colaboradores da rede',
      desc: 'Pessoas que trabalham internamente na Rede Love Sale.',
      busca: E().busca,
      buscaPh: 'Buscar por nome, código, função ou CPF',
      convidar: 'Novo colaborador',
      convidarAct: P + 'novo',
      navegacao: '<div class="abas">' + abas.join('') + '</div>',
      gpadT: MOD.sigla + ' · ' + ADM.gruposCadastro[filtro].nome.toUpperCase() + ' (ADM)',
      colunas,
      linhas,
      vazio: 'Nenhum colaborador nesta aba.',
      rodape: '<p class="linha sep-topo">' + VOLTAR + '</p>'
    }), { act: 'adm-setor', v: 'pessoas-e-contratacao' });
  }

  LS.acao(P + 'consultar', () => {
    consulta.nome = document.querySelector('[data-col-q="nome"]')?.value || '';
    consulta.setor = document.querySelector('[data-col-q="setor"]')?.value || '';
    LS.render();
  });
  LS.acao(P + 'limpar-consulta', () => {
    consulta.nome = '';
    consulta.setor = '';
    LS.render();
  });

  // ---------- P13: Enviar cadastro (link de convite + prévia M1) ----------
  let conviteForm = { nome_convite: '', celular_convite: '', email_convite: '', canal_convite: 'Zap' };
  let ultimoConvite = null;
  function previaM1HTML(dados, registro) {
    const nome = dados.nome_convite || 'Colaborador';
    const cod = registro?.id || 'COL-0000';
    const canal = dados.canal_convite || 'Zap';
    return '<div class="v4-card">' +
      '<h3 class="v4-tit">PREENCHA O SEU CADASTRO</h3>' +
      '<span class="v4-sep"></span>' +
      '<div class="v4-corpo">' +
      '<p>Olá, <b>' + esc(LS.primeiroNome(nome)) + '</b>!</p>' +
      '<p>A Rede Love Sale convidou você para preencher seu cadastro de colaborador (<b>' + esc(cod) + '</b>).</p>' +
      '<p>Canal selecionado: <b>' + esc(canal) + '</b>.</p>' +
      '<p class="linha"><span class="btn azul">PREENCHER MEU CADASTRO</span></p>' +
      '</div>' +
      '<div class="v4-pe"><span>MENSAGEM M1</span><span>' + esc(cod) + '</span></div>' +
      '</div>';
  }
  function telaEnviarCadastro() {
    abrirForm('enviar', '', () => ({ ...conviteForm }));
    ligar(D.camposConvite, () => {
      conviteForm = { ...F.d };
    });
    const r = ultimoConvite && reg(ultimoConvite);
    const previaDados = (F.d.nome_convite || F.d.email_convite || !r)
      ? F.d
      : { nome_convite: r.d.nome_completo, canal_convite: r.convite?.canal || 'Zap' };
    const urlZap = r ? linkWhatsApp(r) : '';
    const avisoEnvio = r
      ? '<div class="okbox">Convite <b>' + esc(r.id) + '</b> gerado via <b>' + esc(r.convite?.canal || 'Zap') + '</b>. ' +
        'Link gerado: <code>' + esc(API.linkConvite(r)) + '</code> ' +
        (r.convite?.canal === 'Zap' && urlZap
          ? '<a class="btn verde mini" href="' + esc(urlZap) + '" target="_blank" rel="noopener">Abrir no WhatsApp</a> '
          : '') +
        '<button type="button" class="btn contorno mini" data-act="ir" data-v="' + esc(API.linkConvite(r).replace(/^#\//, '')) + '">Abrir link do colaborador</button></div>'
      : '';
    return shell([{ txt: 'Enviar cadastro' }], pagina(cartao({
      titulo: 'Enviar cadastro',
      sub: 'Gere o código COL e envie o link de convite (M1) para o colaborador preencher P2, P3 e P4.',
      nErros: Object.keys(F.erros).length,
      corpo: avisoEnvio +
        bloco('DADOS PARA ENVIO', '<div class="campos tres">' + D.camposConvite.map(c => C.html(c, F.d, F.erros)).join('') + '</div>') +
        bloco('PRÉVIA DA MENSAGEM (M1)', previaM1HTML(previaDados, r)),
      acoes: botao('Enviar cadastro', P + 'enviar-convite', 'verde')
    })));
  }
  function linkWhatsApp(r) {
    const fone = LS.dig(r.d?.celular || '');
    const numero = fone.startsWith('55') ? fone : '55' + fone;
    const urlConvite = location.href.split('#')[0] + API.linkConvite(r);
    const msg = API.mensagemM1(r);
    const texto = msg.titulo + '\n\n' + msg.texto + '\n\n' + urlConvite;
    return 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texto);
  }
  LS.acao(P + 'enviar-convite', () => {
    const canal = F.d.canal_convite;
    const res = A.enviarConvite(F.d);
    if (!res.ok) return concluir(res);
    ultimoConvite = res.cadastro.id;
    conviteForm = { nome_convite: '', celular_convite: '', email_convite: '', canal_convite: 'Zap' };
    F = null;
    if (canal === 'Zap') window.open(linkWhatsApp(res.cadastro), '_blank', 'noopener');
    LS.toast(canal === 'Zap' ? 'Convite gerado e WhatsApp aberto · ' + res.cadastro.id : 'Convite gerado · ' + res.cadastro.id);
    LS.render();
  });

  // ---------- P15: Abrir ficha (Cadastro completo) ----------
  function campoFicha(label, valor) {
    return '<div class="rs-l"><small>' + esc(label) + '</small><b>' + (valor ? esc(valor) : '<span class="fc-opcional">Não informado</span>') + '</b></div>';
  }
  function docFicha(label, idCampo, r) {
    const arq = r.d[idCampo];
    const btn = arq
      ? ' <button type="button" class="btn contorno mini" data-act="' + P + 'abrir-doc" data-id="' + esc(r.id) + '" data-f="' + esc(idCampo) + '">👁 Abrir</button>'
      : '';
    return '<div class="rs-l"><small>' + esc(label) + '</small><b>' + (arq ? esc(arq) + btn : '<span class="fc-opcional">Não anexado</span>') + '</b></div>';
  }
  function ficha(r) {
    const d = r.d;
    const c = API.contrato(r);
    const botoes = API.ehPendente(r) ? botoesPendente(r) : RECUSADOS_SET.has(r.status) ? botoesRecusado(r) : botoesCadastrado(r);
    const capMarcadas = (d.capacidades || []).map(nome => {
      const cap = D.CAPACIDADES.find(x => x.nome === nome);
      if (!cap) return '';
      return '<tr><td><b>' + esc(nome) + '</b></td><td>' + esc(d['nivel_' + cap.id] || '-') + '</td><td>' +
        (d['comprovante_' + cap.id]
          ? esc(d['comprovante_' + cap.id]) + ' <button type="button" class="btn contorno mini" data-act="' + P + 'abrir-doc" data-id="' + esc(r.id) + '" data-f="comprovante_' + cap.id + '">👁 Abrir</button>'
          : '<span class="fc-opcional">Não anexado</span>') + '</td></tr>';
    }).filter(Boolean);
    const notasLinhas = (d.capacidades || []).map(nome => {
      const cap = D.CAPACIDADES.find(x => x.nome === nome);
      if (!cap) return '';
      return '<tr><td><b>' + esc(nome) + '</b></td><td>' + esc(d['nota_' + cap.id] || '-') + '</td><td>' + esc(d['nota_adm_' + cap.id] || '-') + '</td></tr>';
    }).filter(Boolean);
    const cab = '<div class="card form"><div class="form-top"><div><h2>' + esc(API.nome(r)) + '</h2>' +
      '<p>' + esc([r.id, d.funcao || 'Sem função', d.setor || 'Sem setor', 'Acesso: ' + API.acesso(r)].join(' · ')) + '</p></div>' +
      selo(API.situacaoContrato(r)) + '</div>' +
      '<div class="linha">' + botoes.slice(1).map(b => acao(r, b)).join('') + '</div>';
    const b1 = bloco('DADOS BÁSICOS', '<div class="rs-grade">' +
      campoFicha('Nome completo', d.nome_completo) +
      campoFicha('CPF', ADM.mascararDoc ? ADM.mascararDoc(d.cpf) : d.cpf ? '***.***.***-' + LS.dig(d.cpf).slice(-2) : '') +
      campoFicha('WhatsApp', d.celular ? '(**) *****-' + LS.dig(d.celular).slice(-4) : '') +
      campoFicha('E-mail', d.email ? '***@' + (String(d.email).split('@')[1] || '') : '') +
      campoFicha('Como conheceu a rede', d.origem) +
      (d.corretor_indicacao ? campoFicha('Corretor que indicou', d.corretor_indicacao) : '') +
      (d.observacoes_basico ? campoFicha('Observações', d.observacoes_basico) : '') +
      campoFicha('Política de Privacidade (LGPD)', d.aceite_lgpd ? 'Aceita' : '') +
      campoFicha('Avisos no WhatsApp', d.aceite_whatsapp ? 'Aceitos' : '') +
      '</div>');
    const bEmpresa = bloco('EMPRESA (PJ)', '<div class="rs-grade">' +
      campoFicha('Endereço', d.endereco) +
      campoFicha('Razão social', d.razao_social) +
      campoFicha('CNPJ', d.cnpj ? '**.***.***/****-' + LS.dig(d.cnpj).slice(-2) : '') +
      campoFicha('Conta / Pix PJ', d.conta_pix_pj ? 'Protegido (LGPD)' : '') +
      '</div>');
    const b2 = bloco('NA REDE', '<div class="rs-grade">' +
      campoFicha('Função', d.funcao) +
      campoFicha('Setor', d.setor) +
      campoFicha('Setores com acesso', (d.nivel_acesso || []).join(', ')) +
      campoFicha('Data de início', d.data_inicio) +
      campoFicha('Data de término', d.data_termino) +
      campoFicha('Dia do pagamento', d.dia_pagamento || 'Dia 5') +
      '</div>');
    const b3 = bloco('CAPACIDADES TÉCNICAS',
      (capMarcadas.length ? tabela(['Capacidade', 'Nível', 'Certificado / Portfólio'], capMarcadas) : '<p class="mp">Nenhuma capacidade marcada.</p>') +
      '<div class="rs-grade sep-topo">' + docFicha('Currículo do colaborador', 'curriculo', r) + '</div>');
    const b4 = bloco('PERFIL DE CONHECIMENTO', '<div class="rs-grade">' +
      campoFicha('Escolaridade', d.escolaridade) +
      campoFicha('Cursos', d.cursos) +
      campoFicha('CRECI', d.creci) +
      campoFicha('Tempo no ramo', d.tempo_ramo) +
      campoFicha('Sistemas', d.sistemas) +
      '</div>' +
      (notasLinhas.length ? tabela(['Tema', 'Nota do colaborador', 'Nota confirmada pela ADM'], notasLinhas) : ''));
    const b5 = bloco('CONTRATO', '<div class="rs-grade">' +
      campoFicha('Situação', c.situacao) +
      campoFicha('Serviço', c.servico) +
      campoFicha('Vigência', [c.data_inicio, c.data_termino].filter(Boolean).join(' a ')) +
      '</div><p class="linha sep-topo">' +
      '<button type="button" class="btn contorno" data-act="' + P + 'ver-contrato" data-id="' + esc(r.id) + '">👁 Abrir contrato</button></p>');
    const bHist = bloco('HISTÓRICO', '<ul class="hist">' + r.hist.map(([q, t]) => '<li><b>' + esc(q) + '</b> · ' + esc(t) + '</li>').join('') + '</ul>');
    return shell([{ txt: 'Ficha ' + r.id }], pagina(cab + b1 + bEmpresa + b2 + b3 + b4 + b5 + bHist + '<div class="rodape">' + VOLTAR + '<span></span></div></div>'));
  }
  const RECUSADOS_SET = new Set([ST.RECUSADO, ST.ENCERRADO]);
  LS.acao(P + 'abrir-doc', el => {
    const r = reg(el.dataset.id);
    const campo = el.dataset.f;
    if (!r || !campo || !r.d[campo]) return;
    const ref = r.d.anexos?.[campo];
    ADM.prepararAnexo(campo, ref).then(() => C.verArquivo(campo, r.d[campo], campo, !ref || ref === 'exemplo', ref || 'local-' + campo));
  });

  // ---------- formulário aberto: F = { chave, id, d, erros }. Só um por vez ----------
  let F = null;
  let consultada = '';
  const registrarConsulta = (id, tipo) => {
    if (consultada === LS.rota()) return;
    consultada = LS.rota();
    API.registrarConsultaFicha(id, tipo);
  };
  window.addEventListener('hashchange', () => {
    if (consultada !== LS.rota()) consultada = '';
  });
  const abrirForm = (chave, id, dados) => {
    if (F?.chave !== chave) F = { chave, id, d: dados(), erros: {} };
    return F;
  };
  const ligar = (campos, mudou) => {
    C.definir(campos);
    C.ligar(() => F?.d, (id, redesenhar) => {
      if (id && F.erros[id]) delete F.erros[id];
      const parou = mudou?.(id);
      if (redesenhar && !parou) LS.render();
    });
  };
  function concluir(res, texto) {
    LS.toast(res.ok ? texto : res.erro);
    if (res.ok) F = null;
    else if (F && res.erros) F.erros = res.erros;
    LS.render();
    if (!res.ok) document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
    return res.ok;
  }

  // ---------- P2 a P4: cadastro em 4 etapas (ADM e link do colaborador) ----------
  const RASCUNHOS = 'rascunho';
  const CAMPOS = D.etapas.flatMap((_, i) => V.campos(i));
  const lerRascunho = id => API.st.ler(RASCUNHOS, {})[id || 'novo'] || {};
  function limparRascunho(id) {
    const todos = API.st.ler(RASCUNHOS, {});
    delete todos[id || 'novo'];
    API.st.gravar(RASCUNHOS, todos);
  }
  function guardarRascunho(id, d) {
    const salvo = (id && reg(id)?.d) || {};
    const texto = v => JSON.stringify(v ?? '');
    const pendentes = [...CAMPOS.map(campo => campo.id), 'anexos'].filter(k => texto(d[k]) !== texto(salvo[k]));
    const todos = API.st.ler(RASCUNHOS, {});
    delete todos[id || 'novo'];
    if (pendentes.length) todos[id || 'novo'] = Object.fromEntries(pendentes.map(k => [k, d[k] ?? '']));
    API.st.gravar(RASCUNHOS, todos);
  }
  function dadosDoCadastro(id, r) {
    const d = { ...r?.d, contrato_assinado: !!r && API.estaAssinado(r) };
    const rascunho = lerRascunho(id);
    for (const campo of CAMPOS) if (C.travado(campo, d)) delete rascunho[campo.id];
    return { ...d, ...rascunho };
  }
  const indiceDe = slug => D.etapas.findIndex(e => e.slug === slug);
  const rotaCadastro = (id, i) => 'cadastro/' + (id || 'novo') + '/' + D.etapas[i].slug;
  const rotaConvite = (id, i) => 'convite/' + id + '/' + D.etapas[i].slug;
  function anexo(f, d) {
    const nome = d[f.id];
    const bt = (txt, act, cls) => '<button type="button" class="btn ' + cls + ' mini" data-act="' + act + '" data-f="' + f.id + '">' + txt + '</button>';
    return '<div class="linha">' + (nome ? '<span class="fot-doc-status">📄 ' + esc(nome) + '</span>' + bt('Ver', 'up-ver', 'contorno') + bt('Remover', 'up-remover', 'contorno') : '') +
      bt(nome ? 'Trocar' : 'Anexar', 'up-anexar', 'azul') + '</div>';
  }
  function tabelaCapacidades(s, d, erros, modoConvite = false) {
    const cols = modoConvite ? s.tabela.colunas.filter(col => !col[0]?.adm) : s.tabela.colunas;
    const cab = modoConvite ? s.tabela.cabecalho.slice(0, cols.length + 1) : s.tabela.cabecalho;
    const linhas = D.CAPACIDADES.map((c, i) => [c, i])
      .filter(([, i]) => C.visivel(cols[0][i], d))
      .map(([c, i]) => '<tr><td><b>' + esc(c.nome) + '</b></td>' +
        cols.map(coluna => '<td>' + (coluna[i].tipo === 'upload' ? anexo(coluna[i], d) : C.html(coluna[i], d, erros)) + '</td>').join('') + '</tr>');
    return bloco(s.titulo, linhas.length ? tabela(cab, linhas) : '<div class="aviso">Marque pelo menos uma capacidade para abrir esta tabela.</div>');
  }
  function renderSecaoCadastro(s, d, erros, modoConvite) {
    if (modoConvite && s.adm) return '';
    if (s.tabela) return tabelaCapacidades(s, d, erros, modoConvite);
    const temUpload = s.campos.some(f => f.tipo === 'upload');
    if (temUpload) {
      return bloco(s.titulo, s.campos.map(f => '<div class="campo"><div class="rot">' + esc(f.l) + '</div>' + anexo(f, d) + '</div>').join(''));
    }
    return C.secao(s, d, erros);
  }
  function cadastro(id, i, modoConvite = false) {
    const r = id && reg(id);
    const etapa = D.etapas[i];
    const chave = (modoConvite ? 'convite/' : 'cadastro/') + id;
    abrirForm(chave, id, () => dadosDoCadastro(id, r));
    F.d.contrato_assinado = !!r && API.estaAssinado(r);
    if (r && !modoConvite) registrarConsulta(id, 'dados');
    ligar(CAMPOS, () => guardarRascunho(id, F.d));
    const opcoes = modoConvite ? { convite: true } : {};
    const completas = D.etapas.map((_, k) => !!r && V.completa(k, r.d, opcoes));
    const passos = D.etapas.map((e, k) => (k && !r
      ? { nome: e.nome, estado: 'bloq', msg: 'Salve primeiro o cadastro básico.' }
      : { nome: e.nome, estado: k === i ? 'atual' : completas[k] ? 'ok' : '' }));
    const ultima = i === D.etapas.length - 1;
    const miolo = pagina(
      UI.progresso({ etapas: passos, atual: i, pct: Math.round((completas.filter(Boolean).length / D.etapas.length) * 100) }) +
      cartao({
        titulo: (i + 1) + ' · ' + etapa.titulo,
        sub: etapa.sub,
        etapa: 'Etapa ' + (i + 1) + ' de ' + D.etapas.length,
        corpo: etapa.secoes.map(s => renderSecaoCadastro(s, F.d, F.erros, modoConvite)).join(''),
        nErros: Object.keys(F.erros).length,
        semVoltar: modoConvite && i === 0,
        acoes: '<span class="salvo">✓ Rascunho salvo automaticamente</span>' +
          (modoConvite
            ? (ultima ? botao('Enviar', P + 'enviar-link', 'verde', id) : botao('Salvar e continuar', P + 'salvar-link', 'azul', id))
            : botao(ultima ? 'Salvar' : 'Salvar e continuar', P + 'salvar-parte', 'azul'))
      })
    );
    if (modoConvite) return shellConvite([{ txt: 'Preencher cadastro ' + id }], miolo);
    return shell([{ txt: r ? 'Cadastro ' + id : 'Novo colaborador' }], miolo);
  }
  function telaConviteEnviado(r) {
    return shellConvite([{ txt: 'Cadastro enviado' }], pagina(
      '<div class="card form"><div class="form-top"><div><h2>Cadastro recebido!</h2>' +
      '<p>Obrigado, ' + esc(API.nome(r)) + ' (' + esc(r.id) + '). Seus dados foram enviados para a equipe Love Sale.</p></div>' +
      selo('Cadastro recebido') + '</div>' +
      '<div class="okbox">A equipe ADM vai revisar seu cadastro, preencher os dados internos da contratação e entrar em contato. Os dados não mudam mais por este link: para alterar, fale com a equipe.</div></div>'
    ));
  }
  LS.acao(P + 'salvar-link', el => {
    const [, id, slug] = parteDaRota();
    const i = indiceDe(slug);
    const res = A.salvarParte(id || el.dataset.id, i, F.d, { convite: true });
    if (!res.ok) return concluir(res);
    guardarRascunho(res.cadastro.id, { ...F.d });
    F = null;
    LS.toast('Etapa ' + (i + 1) + ' salva.');
    ir(rotaConvite(res.cadastro.id, i + 1));
  });
  LS.acao(P + 'enviar-link', el => {
    const id = parteDaRota()[1] || el.dataset.id;
    const res = A.enviarPeloLink(id, F.d);
    if (!res.ok) return concluir(res);
    limparRascunho(id);
    F = null;
    LS.toast('Cadastro enviado com sucesso · ' + id);
    ir('convite/' + id + '/enviado');
  });
  LS.acao(P + 'salvar-parte', () => {
    const [, , slug] = parteDaRota();
    const i = indiceDe(slug);
    const digitado = F.d;
    const res = A.salvarParte(F.id, i, digitado);
    if (!res.ok) return concluir(res);
    const r = res.cadastro;
    const falta = API.parteQueFalta(r);
    const resto = { ...digitado };
    for (const campo of V.campos(i)) {
      resto[campo.id] = r.d[campo.id];
      if (campo.tipo === 'upload') resto.anexos = r.d.anexos;
    }
    if (!F.id) limparRascunho('');
    guardarRascunho(r.id, resto);
    F = null;
    if (i < D.etapas.length - 1) {
      LS.toast('Etapa ' + (i + 1) + ' salva · ' + r.id);
      return ir(rotaCadastro(r.id, i + 1));
    }
    if (falta >= 0) {
      LS.toast('Falta completar a etapa ' + (falta + 1) + '.');
      return ir(rotaCadastro(r.id, falta));
    }
    if (r.status === ST.RECEBIDO) {
      LS.toast('Dados da ADM salvos. Agora clique em Aprovar em Pendentes.');
      return ir('pendentes');
    }
    LS.toast('Cadastro completo · ' + r.id);
    ir('cadastrados');
  });
  LS.acao('etapa', el => {
    const [tela, id] = parteDaRota();
    if (tela === 'cadastro') ir('cadastro/' + id + '/' + D.etapas[+el.dataset.i].slug);
    if (tela === 'convite') ir('convite/' + id + '/' + D.etapas[+el.dataset.i].slug);
  });

  // ---------- P12: Modelo de contrato (somente leitura) ----------
  function telaModeloContrato() {
    return shell([{ txt: 'Modelo de contrato' }], pagina(
      '<div class="card form"><div class="form-top"><div><h2>Modelo de contrato (PJ)</h2>' +
      '<p>Quadro Inicial (1 a 12) e Cláusulas (1ª a 16ª) em modo somente leitura.</p></div>' +
      '<span class="pill">Somente leitura</span></div>' +
      window.ColaboradoresContrato.modeloHTML() +
      '<div class="rodape">' + VOLTAR + '<span></span></div></div>'
    ));
  }

  // ---------- P8: Pagamentos (relatório) ----------
  function telaPagamentos() {
    const linhas = API.resumoPagamentos().map(item =>
      '<tr><td><b>' + esc(item.nome) + '</b><small>' + esc(item.id) + '</small></td>' +
      '<td>' + esc(item.setor) + '</td>' +
      '<td>' + esc(item.dia_pagamento) + '</td>' +
      '<td>' + esc(item.valor_mensal) + '</td>' +
      '<td>' + esc(item.valor_quinzenal) + '</td></tr>'
    );
    return shell([{ txt: 'Pagamentos' }], pagina(
      '<div class="card form"><div class="form-top"><div><h2>Pagamentos</h2>' +
      '<p>Relatório de entregas por colaborador ativo (mensal e quinzenal).</p></div>' +
      '<span class="pill">Relatório P8</span></div>' +
      tabela(['Nome', 'Setor', 'Dia do pagamento', 'Valor mensal', 'Valor quinzenal'],
        linhas.length ? linhas : ['<tr><td colspan="5">Nenhum colaborador ativo encontrado.</td></tr>']) +
      '<div class="rodape">' + VOLTAR + '<span></span></div></div>'
    ));
  }

  // ---------- Modais P9, P7, P10, P11 ----------
  LS.acao(P + 'modal-recibo', () => {
    const opcoes = D.OPCOES_RECIBO.map((op, idx) =>
      '<label class="opt"><input type="radio" name="col_recibo" value="' + esc(op) + '"' + (idx === 0 ? ' checked' : '') + '> <span>' + esc(op) + '</span></label>'
    ).join('');
    LS.modal({
      titulo: 'Recibo / Nota fiscal',
      corpo: '<div class="aviso">' + esc(D.AVISOS.construcao) + '</div><div class="chips">' + opcoes + '</div>',
      botoes: [{ txt: 'Voltar', cls: 'contorno' }]
    });
  });
  LS.acao(P + 'modal-bonus', () => {
    const atual = API.obterObsBonus();
    LS.modal({
      titulo: 'Bônus de produtividade',
      largo: true,
      corpo: '<div class="aviso">' + esc(D.AVISOS.construcao) + '</div>' +
        '<label class="campo"><div class="rot">Observação</div>' +
        '<textarea class="inp" id="col-bonus-obs" rows="10" placeholder="Registre observações sobre bônus por resultado...">' + esc(atual) + '</textarea></label>',
      botoes: [
        { txt: 'Voltar', cls: 'contorno' },
        {
          txt: 'Salvar',
          cls: 'azul',
          fn: caixa => {
            const texto = caixa.querySelector('#col-bonus-obs')?.value || '';
            A.salvarObsBonus(texto);
            LS.toast('Observação de bônus salva.');
            return true;
          }
        }
      ]
    });
  });
  LS.acao(P + 'modal-modulos', () => {
    LS.modal({
      titulo: 'Módulos',
      corpo: '<div class="aviso">' + esc(D.AVISOS.construcao) + '</div>',
      botoes: [FECHAR]
    });
  });
  LS.acao(P + 'modal-senhas', () => {
    LS.modal({
      titulo: 'Senhas de acesso',
      corpo: '<div class="aviso">' + esc(D.AVISOS.senhas) + '</div>',
      botoes: [FECHAR]
    });
  });

  // ---------- escolha da pessoa em P5, P6 e P7 ----------
  const rotuloPessoa = r => r.id + ' · ' + API.nome(r);
  const campoPessoa = () => ({ id: 'colaborador', l: 'Colaborador', tipo: 'select', opcoes: API.lista().filter(r => !API.ehPendente(r)).map(rotuloPessoa) });
  const trocouPessoa = tela => id => {
    if (id !== 'colaborador') return false;
    ir(tela + '/' + F.d.colaborador.split(' ')[0]);
    return true;
  };
  const cabecaPessoa = (autos = []) => bloco('COLABORADOR', '<div class="campos tres">' + C.html(campoPessoa(), F.d, F.erros) + autos.map(([l, v]) => travado(l, v)).join('') + '</div>');
  function semPessoa(tela) {
    const g = GESTAO[tela];
    abrirForm(tela + '/', '', () => ({}));
    ligar([campoPessoa()], trocouPessoa(tela));
    return shell([{ txt: g.nome }], pagina(cartao({ titulo: g.nome, sub: g.sub, corpo: cabecaPessoa() + '<div class="aviso">Escolha o colaborador para continuar.</div>' })));
  }

  // ---------- P5: aprovação de contratação / contrato ----------
  function contrato(r) {
    const g = GESTAO.contrato;
    const c = API.contrato(r);
    const motivo = API.bloqueio.contrato(r);
    abrirForm('contrato/' + r.id, r.id, () => ({ ...c, colaborador: rotuloPessoa(r) }));
    const campos = D.camposContrato.map(campo => (motivo ? { ...campo, travado: true } : campo));
    const [condicoes] = campos.splice(-1);
    ligar([campoPessoa(), ...D.camposContrato], trocouPessoa('contrato'));
    const lista = motivo ? '<ul class="hist">' + c.condicoes.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : C.html({ ...condicoes, semRotulo: true }, F.d, F.erros);
    return shell([{ txt: g.nome }], pagina(cartao({
      titulo: g.nome,
      sub: g.sub,
      nErros: Object.keys(F.erros).length,
      corpo: cabecaPessoa([['CNPJ', c.cnpj], ['Razão social', c.razao_social]]) +
        bloco('CONTRATO', '<div class="campos tres">' + travado('Regime de contratação', D.REGIME) + campos.map(campo => C.html(campo, F.d, F.erros)).join('') + '</div>') +
        bloco('CONDIÇÕES DO CONTRATO', lista) +
        bloco('SITUAÇÃO', '<p class="linha">' + selo(c.situacao) + (c.enviado ? '<small>Enviado em ' + esc(c.enviado) + '</small>' : '<small>Ainda não enviado</small>') + '</p>' +
          '<div class="aviso">' + esc(D.AVISOS.contrato) + '</div>'),
      acoes: botao('Ver contrato', P + 'ver-contrato', 'contorno', r.id) + botao('Salvar', P + 'salvar-contrato', 'azul', r.id) +
        botao('Enviar para assinatura', P + 'enviar-contrato', 'verde', r.id)
    })));
  }
  const bloqueado = (tipo, r) => {
    const motivo = API.bloqueio[tipo](r);
    if (motivo) LS.modal({ titulo: 'Ação bloqueada', corpo: '<p class="mp">' + esc(motivo) + '</p>', botoes: [FECHAR] });
    return !!motivo;
  };
  LS.acao(P + 'salvar-contrato', el => {
    const { id } = el.dataset;
    if (!bloqueado('contrato', reg(id))) concluir(A.salvarContrato(id, F.d), 'Contrato salvo. Falta enviar para assinatura.');
  });
  LS.acao(P + 'enviar-contrato', el => {
    const r = reg(el.dataset.id);
    if (bloqueado('contrato', r)) return;
    LS.confirmar({
      titulo: 'Enviar para assinatura',
      texto: 'Enviar o contrato para <b>' + esc(API.nome(r)) + '</b> assinar pelo e-mail <b>' + esc(r.d.email) + '</b>?',
      sim: 'Enviar',
      cls: 'verde',
      fn: () => {
        concluir(A.enviarContrato(r.id, F.d), 'Contrato enviado para assinatura.');
      }
    });
  });
  LS.acao(P + 'ver-contrato', el => {
    const r = reg(el.dataset.id);
    const aberto = { ...API.contrato(r), ...(F?.chave === 'contrato/' + r.id ? F.d : {}) };
    API.registrarConsultaFicha(r.id, 'contrato');
    LS.modal({
      titulo: 'Contrato · ' + r.id,
      largo: true,
      corpo: window.ColaboradoresContrato.html({ ...aberto, situacao: API.situacaoContrato(r) }),
      botoes: API.bloqueio.assinatura(r) ? [FECHAR] : [FECHAR, {
        txt: 'Simular assinatura',
        cls: 'verde',
        fn: () => {
          concluir(A.registrarAssinatura(r.id), 'Contrato assinado (simulação).');
        }
      }]
    });
  });

  // ---------- P6 e P7 (legado por URL): tabelas de entregas e prêmios ----------
  const TELAS = {
    valores: { tipo: 'entregas', titulo: 'VALORES POR ENTREGA', novo: '+ Nova entrega', total: 'Total das entregas (automático)' },
    bonus: { tipo: 'premios', titulo: 'PRÊMIOS POR RESULTADO', novo: '+ Novo prêmio', total: 'Total de prêmios (automático)' }
  };
  const pago = item => [item.pagamento, item.situacao].includes(PG.PAGO);
  const paraCampos = (tipo, lista) => Object.assign({ linhas: lista.map(item => item.k) },
    ...lista.map(item => Object.fromEntries(D.TABELAS[tipo].colunas.map(c => [c.id + '_' + item.k, item[c.id]]))));
  const paraLista = tipo => F.d.linhas.map(k => ({ k, ...Object.fromEntries(D.TABELAS[tipo].colunas.map(c => [c.id, F.d[c.id + '_' + k]])) }));
  const campoDaCelula = (coluna, item) => ({ ...coluna, id: coluna.id + '_' + item.k, semRotulo: true, ...(coluna.opcoesPor ? { opcoes: coluna.opcoesPor(item) } : {}) });
  function linhaTabela(tipo, item, salvo) {
    const fechada = !!salvo && pago(salvo);
    const celulas = D.TABELAS[tipo].colunas.map(coluna => {
      const valor = item[coluna.id];
      const semEscolha = coluna.leitura || (coluna.opcoesPor && coluna.opcoesPor(item).length < 2);
      if (!fechada && !semEscolha) return C.html(campoDaCelula(coluna, item), F.d, F.erros);
      return D.COR[valor] ? selo(valor) : coluna.id === 'nome' ? '<b>' + esc(valor) + '</b>' : esc(valor);
    });
    const nome = item.nome || D.TABELAS[tipo].item + ' ' + item.k;
    const remover = fechada ? '<small>Não muda mais</small>' : '<button type="button" class="btn contorno mini" data-act="' + P + 'remover-item" data-v="' + item.k + '" aria-label="' + esc('Remover ' + nome) + '">Remover</button>';
    return '<tr><td>' + celulas.join('</td><td>') + '</td><td class="esc-acao">' + remover + '</td></tr>';
  }
  function gestao(tela, r) {
    const g = GESTAO[tela];
    const t = TELAS[tela];
    const { colunas } = D.TABELAS[t.tipo];
    abrirForm(tela + '/' + r.id, r.id, () => ({ ...paraCampos(t.tipo, r[t.tipo]), colaborador: rotuloPessoa(r) }));
    registrarConsulta(r.id, 'financeiro');
    const itens = paraLista(t.tipo);
    ligar([campoPessoa(), ...itens.flatMap(item => colunas.filter(c => !c.leitura).map(c => campoDaCelula(c, item)))], id => {
      if (trocouPessoa(tela)(id)) return true;
      const [coluna, k] = String(id || '').split('_');
      if (coluna === 'nota' && tela === 'valores') F.d['pagamento_' + k] = F.d[id] === NF.RECEBIDA ? PG.LIBERADO : PG.SEM_NOTA;
      const alvo = document.querySelector('[data-col-total]');
      if (alvo) alvo.textContent = API.total(paraLista(t.tipo));
      return false;
    });
    const linhas = itens.map(item => linhaTabela(t.tipo, item, r[t.tipo].find(x => x.k === item.k)));
    const vazia = '<tr><td colspan="' + (colunas.length + 1) + '">Nenhum item ainda. Clique em ' + esc(t.novo) + '.</td></tr>';
    return shell([{ txt: g.nome }], pagina(cartao({
      titulo: g.nome,
      sub: g.sub,
      nErros: Object.keys(F.erros).length,
      corpo: cabecaPessoa([['CNPJ', r.d.cnpj], tela === 'valores' ? ['Conta ou Pix em nome da PJ', r.d.conta_pix_pj] : ['Contrato', API.situacaoContrato(r)]]) +
        bloco(t.titulo, tabela([...colunas.map(c => c.l), 'Ação'], linhas.length ? linhas : [vazia], ' esc-edita') + '<p class="linha sep-topo">' + botao(t.novo, P + 'novo-item', 'contorno') + ' ' + botao('Salvar', P + 'salvar-itens', 'azul', r.id) + '</p>') +
        bloco('TOTAL', '<div class="campo"><div class="rot">' + esc(t.total) + '</div><div class="valor-calculado"><b data-col-total aria-live="polite">' + esc(API.total(itens)) + '</b></div></div>') +
        '<div class="aviso">' + esc(D.AVISOS[tela]) + '</div>',
      acoes: tela === 'bonus' ? botao('Aprovar prêmio', P + 'aprovar', 'verde', r.id) : ''
    })));
  }
  const telaAberta = () => TELAS[parteDaRota()[0]];
  function novaLinha() {
    const { tipo } = telaAberta();
    const salvos = reg(F.id)[tipo].map(item => item.k);
    const k = Math.max(0, ...salvos, ...F.d.linhas) + 1;
    const { linhas, ...celulas } = paraCampos(tipo, [{ ...D.TABELAS[tipo].novo, k }]);
    Object.assign(F.d, celulas, { linhas: [...F.d.linhas, ...linhas] });
    return k;
  }
  LS.acao(P + 'novo-item', () => {
    const k = novaLinha();
    LS.render();
    document.querySelector('[data-f="nome_' + k + '"]')?.focus();
  });
  LS.acao(P + 'remover-item', el => {
    F.d.linhas = F.d.linhas.filter(k => k !== Number(el.dataset.v));
    LS.render();
  });
  const salvarItens = id => {
    const { tipo } = telaAberta();
    return tipo === 'entregas' ? A.salvarEntregas(id, paraLista(tipo)) : A.salvarPremios(id, paraLista(tipo));
  };
  LS.acao(P + 'salvar-itens', el => {
    const { id } = el.dataset;
    const { tipo } = telaAberta();
    const salvos = reg(id)[tipo];
    const pagar = paraLista(tipo).filter(item => pago(item) && !salvos.some(x => x.k === item.k && pago(x)));
    const salvar = () => {
      concluir(salvarItens(id), tipo === 'entregas' ? 'Valores salvos.' : 'Prêmios salvos.');
    };
    if (!pagar.length) return salvar();
    LS.confirmar({
      titulo: 'Confirmar pagamento',
      texto: 'Marcar como pago <b>' + esc(API.total(pagar)) + '</b> (' + pagar.map(item => esc(item.nome || 'sem nome')).join(', ') + ')? Depois de salvar, a linha não muda mais.',
      sim: 'Confirmar e salvar',
      cls: 'verde',
      fn: salvar
    });
  });
  LS.acao(P + 'aprovar', el => {
    const r = reg(el.dataset.id);
    if (!r) return;
    if (API.ehPendente(r)) {
      if (bloqueado('aprovar', r)) return;
      LS.confirmar({
        titulo: 'Aprovar colaborador · ' + r.id,
        texto: 'Aprovar <b>' + esc(API.nome(r)) + '</b> e mover para Cadastrados?',
        sim: 'Aprovar',
        cls: 'verde',
        fn: () => responder(A.aprovar(r.id), 'Colaborador aprovado.')
      });
      return;
    }
    const { id } = el.dataset;
    if (!concluir(salvarItens(id), 'Prêmios salvos.')) return;
    const atualizado = reg(id);
    const abertos = atualizado.premios.filter(p => p.situacao === PREMIO.AGUARDANDO);
    if (!abertos.length) return LS.toast('Nenhum prêmio aguardando a ADM.');
    const opcoes = abertos.map(p => {
      const motivo = API.bloqueioPremio(atualizado, p);
      return '<label class="opt"><input type="radio" name="col_premio" value="' + p.k + '"' + (motivo ? ' disabled' : '') + '> <span>' + esc(p.nome + ' · ' + p.valor) +
        (motivo ? '<br><small>' + esc(motivo) + '</small>' : '') + '</span></label>';
    });
    const pode = abertos.some(p => !API.bloqueioPremio(atualizado, p));
    LS.modal({
      titulo: 'Aprovar prêmio · ' + id,
      corpo: '<p class="mp">' + (pode ? 'Qual prêmio você aprova? Ele passa para <b>Pago</b> e não muda mais.' : 'Nenhum prêmio pode ser aprovado agora. Veja o motivo de cada um.') + '</p><div class="chips">' + opcoes.join('') + '</div>',
      botoes: !pode ? [FECHAR] : [{ txt: 'Cancelar', cls: 'contorno' }, {
        txt: 'Aprovar',
        cls: 'verde',
        fn: caixa => {
          const escolhido = caixa.querySelector('[name="col_premio"]:checked');
          if (escolhido) return concluir(A.aprovarPremio(id, escolhido.value), 'Prêmio aprovado.');
          LS.toast('Escolha um prêmio.');
          return false;
        }
      }]
    });
  });

  // ---------- ações do GRID e da ficha ----------
  LS.acao(P + 'voltar', () => {
    const [tela, id, slug] = parteDaRota();
    const i = indiceDe(slug);
    if (tela === 'cadastro' && i > 0) return ir(rotaCadastro(id, i - 1));
    if (tela === 'convite' && i > 0) return ir(rotaConvite(id, i - 1));
    if (tela && !FILTROS.includes(tela)) return ir('');
    LS.ir('setor/pessoas-e-contratacao');
  });
  LS.acao(P + 'tutorial', () => UI.tutorial({ chave: 'ls-tutorial-v1:' + MOD.codigo, subtitulo: MOD.nome + ' · módulo interno da ADM (v8)', secoes: D.TUTORIAL }));
  LS.acao(P + 'novo', () => ir(rotaCadastro('', 0)));
  LS.acao(P + 'abrir', el => ir('ficha/' + el.dataset.id));
  LS.acao(P + 'continuar', el => {
    const r = reg(el.dataset.id);
    if (!r || bloqueado('continuar', r)) return;
    ir(rotaCadastro(r.id, Math.max(0, API.parteQueFalta(r))));
  });
  LS.acao(P + 'editar', el => ir(rotaCadastro(el.dataset.id, Math.max(0, API.parteQueFalta(reg(el.dataset.id))))));
  LS.acao(P + 'reenviar', el => {
    const r = reg(el.dataset.id);
    if (!r || bloqueado('reenviar', r)) return;
    responder(A.reenviarLink(r.id), 'Link de convite (M1) reenviado.');
  });
  LS.acao(P + 'recusar', el => {
    const r = reg(el.dataset.id);
    if (!r || bloqueado('recusar', r)) return;
    pedirMotivo({
      titulo: 'Recusar cadastro · ' + r.id,
      texto: 'Recusar o cadastro de <b>' + esc(API.nome(r)) + '</b>? A linha vai para Recusados.',
      sim: 'Recusar',
      fn: motivo => responder(A.recusar(r.id, motivo), 'Cadastro recusado.')
    });
  });
  LS.acao(P + 'renovar', el => {
    const r = reg(el.dataset.id);
    if (!r || bloqueado('renovar', r)) return;
    LS.confirmar({
      titulo: 'Renovar contrato · ' + r.id,
      texto: 'Reabrir <b>' + esc(API.nome(r)) + '</b> para renovar o contrato em Aprovação de contratação (P5)?',
      sim: 'Renovar',
      cls: 'verde',
      fn: () => {
        if (responder(A.renovar(r.id), 'Contrato reaberto para renovação.')) ir('contrato/' + r.id);
        return true;
      }
    });
  });
  LS.acao(P + 'entregas', el => ir('valores/' + el.dataset.id));
  LS.acao(P + 'mensagem', el => {
    const r = reg(el.dataset.id);
    ADM.zap({
      api: API, nome: API.nome(r), cod: r.id, papel: r.d.funcao || 'Colaborador', selo: selo(API.situacaoContrato(r)), tel: r.d.celular, email: r.d.email,
      mensagem: r.status === ST.LINK_ENVIADO ? API.mensagemM1(r).texto : 'Olá, ' + LS.primeiroNome(API.nome(r)) + '! Aqui é da equipe Love Sale.'
    });
  });
  const info = (rotulo, valor) => '<p class="mp"><b>' + esc(rotulo) + ':</b> ' + esc(valor) + '</p>';
  LS.acao(P + 'acessos', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Acessos · ' + r.id,
      corpo: info('Colaborador', API.nome(r)) + info('Acesso ao sistema', API.acesso(r)) + (r.suspenso ? info('Motivo da suspensão', r.suspenso.motivo) : '') +
        info('Setores que pode acessar', (r.d.nivel_acesso || []).join(', ')),
      botoes: API.bloqueio.editar(r) ? [FECHAR] : [FECHAR, { txt: 'Mudar setores', cls: 'azul', fn: () => ir(rotaCadastro(r.id, 0)) }]
    });
  });
  const lancamentos = r => [
    ...r.entregas.map(item => ({ ...item, tipo: 'Entrega', situacao: item.pagamento })),
    ...r.premios.map(item => ({ ...item, tipo: 'Prêmio' }))
  ];
  const listaModal = (r, titulo, coluna, valorDe, resumo) => {
    const itens = lancamentos(r);
    const linhas = itens.map(item => '<tr><td><b>' + esc(item.nome) + '</b><small>' + item.tipo + '</small></td><td>' + esc(item.valor) + '</td><td>' + selo(valorDe(item)) + '</td></tr>');
    LS.modal({
      titulo: titulo + ' · ' + r.id,
      largo: true,
      corpo: info('Colaborador', API.nome(r)) + (itens.length ? tabela(['Entrega ou prêmio', 'Valor', coluna], linhas) + resumo(itens) : '<p class="mp">Nenhuma entrega ou prêmio lançado.</p>'),
      botoes: [FECHAR, { txt: 'Abrir valores', cls: 'azul', fn: () => ir('valores/' + r.id) }]
    });
  };
  LS.acao(P + 'notas', el => listaModal(reg(el.dataset.id), 'Notas fiscais', 'Nota fiscal', item => item.nota,
    itens => '<div class="sep-topo">' + info('Notas que faltam', String(itens.filter(item => item.nota !== NF.RECEBIDA).length)) + '</div>'));
  LS.acao(P + 'pagamentos', el => listaModal(reg(el.dataset.id), 'Pagamentos', 'Situação', item => item.situacao,
    itens => '<div class="sep-topo">' + info('Já pago', API.total(itens.filter(pago))) + info('Falta pagar', API.total(itens.filter(item => !pago(item)))) + '</div>'));
  LS.acao(P + 'historico', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Histórico · ' + r.id,
      largo: true,
      corpo: '<ul class="hist">' + r.hist.map(([quando, texto]) => '<li><b>' + esc(quando) + '</b> · ' + esc(texto) + '</li>').join('') + '</ul>',
      botoes: [FECHAR]
    });
  });
  const pedirMotivo = ({ titulo, texto, sim, fn }) => LS.modal({
    titulo,
    corpo: '<p class="mp">' + texto + '</p><label class="campo"><div class="rot">Motivo <span class="ast">*</span></div><textarea class="inp" id="adm-motivo" rows="3"></textarea></label>',
    botoes: [{ txt: 'Cancelar', cls: 'contorno' }, { txt: sim, cls: 'verm', fn: caixa => fn(caixa.querySelector('#adm-motivo').value) }]
  });
  const responder = (res, texto) => {
    LS.toast(res.ok ? texto : res.erro);
    if (res.ok) LS.render();
    return res.ok;
  };
  LS.acao(P + 'suspender', el => {
    const r = reg(el.dataset.id);
    pedirMotivo({
      titulo: 'Suspender acesso · ' + r.id,
      texto: '<b>' + esc(API.nome(r)) + '</b> fica sem acesso ao sistema até você liberar de novo. O contrato continua valendo.',
      sim: 'Suspender',
      fn: motivo => responder(A.suspender(r.id, motivo), 'Acesso suspenso.')
    });
  });
  LS.acao(P + 'liberar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Liberar acesso · ' + r.id,
      texto: 'Liberar de novo o acesso de <b>' + esc(API.nome(r)) + '</b>?',
      sim: 'Liberar',
      cls: 'verde',
      fn: () => responder(A.liberar(r.id), 'Acesso liberado.')
    });
  });
  LS.acao(P + 'encerrar', el => {
    const r = reg(el.dataset.id);
    const aberto = lancamentos(r).filter(item => !pago(item));
    pedirMotivo({
      titulo: 'Encerrar contrato · ' + r.id,
      texto: 'Encerrar o contrato de <b>' + esc(API.nome(r)) + '</b>? A linha vai para Recusados, o acesso termina e o histórico é mantido.' +
        (aberto.length ? ' Ainda falta pagar <b>' + esc(API.total(aberto)) + '</b>.' : ''),
      sim: 'Encerrar',
      fn: motivo => responder(A.encerrar(r.id, motivo), 'Contrato encerrado. A linha foi para Recusados.')
    });
  });

  // ---------- Preencher e Reiniciar (botões utilitários) ----------
  const EXEMPLO = {
    nome_completo: 'Elisa Exemplo Prado', origem: 'Instagram', aceite_lgpd: true, aceite_whatsapp: true, celular: '(13) 99700-3055', endereco: 'Avenida de Exemplo, 500, Gonzaga, Santos/SP', cnpj: '00.000.000/0055-00',
    razao_social: 'Elisa Exemplo Marketing Ltda', conta_pix_pj: 'financeiro.elisa@example.invalid', funcao: 'Marketing', setor: 'Marketing', nivel_acesso: ['Marketing', 'Comercial'],
    data_inicio: '11/01/2027', data_termino: '31/12/2027', capacidades: ['Marketing', 'Design'], escolaridade: 'Pós-graduação', cursos: 'Marketing digital',
    tempo_ramo: '5 anos', sistemas: 'Planilhas, editor de imagens e CRM', servico: 'Marketing',
    nome_convite: 'Lucas Exemplo Ferreira', celular_convite: '(13) 99700-4455', canal_convite: 'Zap'
  };
  function pessoaNova() {
    let n = 55;
    while (API.usado('')('email', 'elisa' + n + '@example.invalid')) n += 1;
    return {
      ...EXEMPLO,
      cpf: LS.cpfTeste(731400000 + n),
      cnpj: '00.000.000/00' + String(n).padStart(2, '0') + '-00',
      email: 'elisa' + n + '@example.invalid',
      email_convite: 'convite' + n + '@example.invalid'
    };
  }
  function preencher() {
    const [tela, , slug] = parteDaRota();
    const vazio = id => LS.vazio(F.d[id]);
    if (tela === 'enviar') {
      const nova = pessoaNova();
      for (const campo of D.camposConvite) {
        if (vazio(campo.id)) F.d[campo.id] = nova[campo.id];
      }
      conviteForm = { ...F.d };
    } else if (tela === 'cadastro' || tela === 'convite') {
      const nova = pessoaNova();
      const opcoes = tela === 'convite' ? { convite: true } : {};
      for (let vez = 0; vez < 2; vez += 1) {
        for (const campo of V.campos(indiceDe(slug), opcoes)) {
          if (!C.visivel(campo, F.d) || !vazio(campo.id) || campo.tipo === 'upload' || ['creci', 'observacoes_basico'].includes(campo.id)) continue;
          F.d[campo.id] = nova[campo.id] ?? (campo.id.startsWith('nota') ? '4' : C.valorPadrao(campo, F.d));
        }
      }
      guardarRascunho(F.id, F.d);
    } else if (tela === 'contrato') {
      if (vazio('servico')) F.d.servico = EXEMPLO.servico;
      F.d.condicoes = D.CONDICOES.slice();
    } else {
      const { tipo } = telaAberta();
      if (!F.d.linhas.some(k => vazio('nome_' + k))) novaLinha();
      const exemplo = { nome: D.TABELAS[tipo].item === 'entrega' ? 'Entrega de exemplo' : 'Prêmio de exemplo', valor: 'R$ 500,00', resultado: 'Entregar antes do prazo' };
      for (const k of F.d.linhas) {
        for (const [coluna, valor] of Object.entries(exemplo)) {
          if ((coluna + '_' + k) in F.d && vazio(coluna + '_' + k)) F.d[coluna + '_' + k] = valor;
        }
      }
    }
    F.erros = {};
    LS.render();
    LS.toast('Campos vazios preenchidos com dados fictícios.');
  }
  const utilitarios = {
    podePreencher() {
      const [tela, id] = parteDaRota();
      return !!F && (
        tela === 'enviar' ||
        ((tela === 'cadastro' || tela === 'convite') && !!id) ||
        (Object.hasOwn(GESTAO, tela || '') && !!id && !(tela === 'contrato' && API.bloqueio.contrato(reg(id))))
      );
    },
    preencher,
    textoReiniciar: () => 'Apagar o que foi digitado e voltar os colaboradores de exemplo? Os colaboradores que você cadastrou neste navegador serão apagados.',
    reiniciar() {
      F = null;
      ultimoConvite = null;
      conviteForm = { nome_convite: '', celular_convite: '', email_convite: '', canal_convite: 'Zap' };
      API.reiniciarTudo();
      ir('');
      LS.render();
      LS.toast('Colaboradores de exemplo de volta.');
    }
  };

  // ---------- rotas ----------
  const lembrete = () => API.lembrarAdm('ADM', API.lista().filter(API.aguardaAdm).map(r => r.id + ' · ' + API.nome(r) + ': ' + API.proximo(r)));
  ADM.registrar({
    ...MOD,
    icone: 'pessoa',
    lembrete,
    existe: id => !!reg(id),
    linha: () => ADM.resumoCadastro(API),
    utilitarios,
    rotas(rota) {
      const limpa = String(rota || '').split('?')[0];
      const [tela, id, slug] = limpa.split('/');
      if (!limpa || FILTROS.includes(limpa)) return [P + 'grid', limpa ? 'ADM · ' + ADM.gruposCadastro[limpa].nome : MOD.nome, grade(limpa)];
      if (tela === 'enviar') return [P + 'enviar', 'Enviar cadastro', telaEnviarCadastro()];
      if (tela === 'modelo-contrato') return [P + 'modelo-contrato', 'Modelo de contrato', telaModeloContrato()];
      if (tela === 'pagamentos') return [P + 'pagamentos', 'Pagamentos', telaPagamentos()];
      if (tela === 'convite') {
        const query = String(rota || '').split('?')[1] || String(location.hash || '').split('?')[1] || '';
        const r = API.garantirConviteDaUrl(id, query);
        if (!r) {
          return [P + 'convite-invalido', 'Convite não encontrado', shellConvite([{ txt: 'Convite não encontrado' }], pagina(
            '<div class="card form"><h2>Convite não encontrado</h2>' +
            '<p class="mp">Este link de convite é inválido ou não contém os dados necessários para iniciar o cadastro.</p></div>'
          ))];
        }
        if (slug === 'enviado' || !API.linkAberto(r)) return [P + 'convite-enviado', 'Cadastro enviado', telaConviteEnviado(r)];
        const i = indiceDe(slug);
        if (i < 0) return null;
        return [P + 'convite-' + slug, D.etapas[i].nome, cadastro(id, i, true)];
      }
      if (tela === 'cadastro') {
        const i = indiceDe(slug);
        const r = reg(id);
        if (i < 0 || (id === 'novo' ? i > 0 : !r || API.bloqueio.editar(r))) return null;
        return [P + 'cadastro-' + slug, D.etapas[i].nome, cadastro(id === 'novo' ? '' : id, i, false)];
      }
      if (Object.hasOwn(GESTAO, tela)) {
        const r = id && reg(id);
        if (!id) return [P + tela, GESTAO[tela].nome, semPessoa(tela)];
        if (!r || API.ehPendente(r)) return null;
        return [P + tela, GESTAO[tela].nome, tela === 'contrato' ? contrato(r) : gestao(tela, r)];
      }
      return tela === 'ficha' && reg(id) ? [P + 'ficha', 'ADM · Ficha', ficha(reg(id))] : null;
    }
  });
})();
