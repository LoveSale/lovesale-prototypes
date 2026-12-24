/* Colaboradores da Rede · módulo interno da ADM (somente desenho e navegação).
   As regras ficam em lib/api/colaboradores.js (API.acoes, API.bloqueio). Esta tela só chama a API.
   Rotas: #/colaboradores (P1) · /pendentes · /cadastrados · /recusados · /ficha/COL-0000 · /cadastro/novo/<parte> e /cadastro/COL-0000/<parte> (P2 a P4)
   /contrato (P5) · /valores (P6) · /bonus (P7), as três com /COL-0000 depois de escolher a pessoa. */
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
  const parteDaRota = () => LS.rota().split('/').slice(1);
  const selo = txt => UI.selo(txt, D.COR[txt] || 'cinza');
  const FECHAR = { txt: 'Fechar', cls: 'contorno' };

  // ---------- moldura: menu lateral do módulo, igual em todas as telas ----------
  const GESTAO = {
    contrato: { nome: 'Contratação / Contrato', sub: 'Contrato de prestação de serviços entre empresas (PJ), sem vínculo empregatício', icone: I.documento },
    valores: { nome: 'Valores de contratação', sub: 'Valor combinado por entrega, pago à PJ com nota fiscal', icone: I.dinheiro },
    bonus: { nome: 'Bônus de produtividade', sub: 'Prêmio por resultado previsto no contrato: variável e pago por entrega', icone: I.lider }
  };
  function menu() {
    const aberta = parteDaRota()[0];
    return {
      titulo: 'Colaboradores',
      itens: [
        { nome: 'Colaboradores', v: MOD.codigo, icone: I.pessoa, on: !Object.hasOwn(GESTAO, aberta || '') },
        ...Object.entries(GESTAO).map(([rota, g]) => ({ nome: g.nome, v: MOD.codigo + '/' + rota, icone: g.icone, on: rota === aberta })),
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
  const botao = (txt, act, cls, id = '') => '<button type="button" class="btn ' + cls + '" data-act="' + act + '" data-id="' + esc(id) + '">' + esc(txt) + '</button>';
  const VOLTAR = botao('Voltar', P + 'voltar', 'contorno');
  // Cartão das telas de formulário: Voltar à esquerda e as ações à direita.
  const cartao = ({ titulo, sub, etapa = '', corpo, acoes = '', nErros = 0 }) =>
    '<div class="card form"><div class="form-top"><div><h2>' + esc(titulo) + '</h2><p>' + esc(sub) + '</p></div>' +
    (etapa ? '<span class="pill">' + esc(etapa) + '</span>' : '') + '</div>' +
    (nErros ? '<div class="erro-geral" role="alert">Confira ' + nErros + (nErros === 1 ? ' campo' : ' campos') + ' em vermelho.</div>' : '') +
    corpo + '<div class="rodape">' + VOLTAR + '<div class="linha">' + acoes + '</div></div></div>';
  const pagina = html => '<div class="adm-pagina"><div class="hub">' + html + '</div></div>';
  const bloco = (titulo, corpo) => '<section class="secao"><div class="sec-t">' + esc(titulo) + '</div>' + corpo + '</section>';
  const tabela = (cabecalho, linhas, cls = '') => '<div class="esc-wrap"><table class="esc-tab' + cls + '"><thead><tr>' + cabecalho.map(c => '<th>' + esc(c) + '</th>').join('') +
    '</tr></thead><tbody>' + linhas.join('') + '</tbody></table></div>';
  const travado = (l, v) => C.html({ id: 'auto', l, tipo: 'texto', travado: true }, { auto: v });

  // ---------- P1: GRID com Pendentes, Cadastrados e Recusados ----------
  const FILTROS = Object.keys(ADM.gruposCadastro);
  const COLUNAS = ['Código / Nome', 'Função / Setor', 'Contrato', 'Ações'];
  // Sempre na mesma ordem. O que não couber na linha vai sozinho para Mais...
  const botoes = r => [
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
  const acao = (r, [ico, txt, act]) =>
    ADM.gbGrade({ ico, txt, act: P + act, id: r.id, prim: act === 'abrir', motivo: API.bloqueio[act]?.(r) || '' });
  const filtrar = lista => {
    const busca = E().busca.toLowerCase().trim();
    const digitos = LS.dig(busca);
    if (!busca) return lista;
    return lista.filter(r => [r.id, API.nome(r), r.d.email, r.d.funcao, r.d.setor].some(v => String(v || '').toLowerCase().includes(busca)) ||
      (digitos && LS.dig(r.d.cpf).includes(digitos)));
  };
  function celulaContrato(r) {
    const falta = r.status === ST.PENDENTE ? API.parteQueFalta(r) + 1 : 0;
    const nota = falta ? 'Falta a parte ' + falta + ' do cadastro' : r.suspenso ? 'Acesso suspenso' : '';
    return '<td>' + selo(API.situacaoContrato(r)) + (nota ? '<small>' + esc(nota) + '</small>' : '') + '</td>';
  }
  function grade(rota) {
    const filtro = FILTROS.includes(rota) ? rota : 'cadastrados';
    const doGrupo = grupo => API.lista().filter(r => API.grupoCadastro(r) === grupo);
    const abas = FILTROS.map(v => '<button class="' + (v === filtro ? 'on' : '') + '" data-act="ir" data-v="' + MOD.codigo + '/' + v + '">' +
      esc(ADM.gruposCadastro[v].nome) + ' <span>' + doGrupo(v).length + '</span></button>');
    const linhas = filtrar(ADM.ordenarCadastros(doGrupo(filtro)).sort((a, b) => a.id.localeCompare(b.id))).map(r => '<tr>' +
      ADM.codNome({ cod: r.id, nome: API.nome(r), detalhe: esc(r.d.email) }) +
      ADM.cel(esc(r.d.funcao), esc(r.d.setor)) +
      celulaContrato(r) +
      '<td class="acoes">' + botoes(r).map(b => acao(r, b)).join('') + '</td></tr>');
    return shell([{ txt: ADM.gruposCadastro[filtro].nome }], ADM.grade({
      titulo: 'Colaboradores da rede',
      desc: 'Pessoas que trabalham internamente na Rede Love Sale.',
      busca: E().busca,
      buscaPh: 'Buscar por nome, código, função ou CPF',
      convidar: 'Novo colaborador',
      convidarAct: P + 'novo',
      navegacao: '<div class="abas">' + abas.join('') + '</div>',
      gpadT: MOD.sigla + ' · ' + ADM.gruposCadastro[filtro].nome.toUpperCase() + ' (ADM)',
      colunas: COLUNAS,
      linhas,
      vazio: 'Nenhum colaborador nesta aba.',
      rodape: '<p class="linha sep-topo">' + VOLTAR + '</p>'
    }), { act: 'ir', v: 'setor/cadastros' });
  }

  // ---------- ficha ----------
  function ficha(r) {
    const d = r.d;
    const completas = D.etapas.map((_, i) => V.completa(i, d));
    const etapas = D.etapas.map((e, i) => ({
      titulo: e.titulo,
      tag: completas[i] ? ADM.tag('Completa ✓', 'ok') : ADM.tag('Falta preencher', 'erro'),
      secoes: e.secoes.map(s => ({
        t: s.titulo,
        campos: s.campos.filter(campo => C.visivel(campo, d) && campo.id !== 'confirmacao_email').map(campo => ({
          l: campo.l, v: ADM.valorFicha(campo, d), largo: (campo.span || 1) >= 2
        }))
      })).filter(s => s.campos.length)
    }));
    const documentos = D.etapas[1].secoes[1].campos.filter(campo => campo.tipo === 'upload');
    return shell([{ txt: 'Ficha ' + r.id }], ADM.ficha({
      nome: API.nome(r),
      linha: [r.id, d.funcao, d.setor, 'Acesso: ' + API.acesso(r), r.encerrado && 'Motivo do encerramento: ' + r.encerrado.motivo].filter(Boolean).join(' · '),
      selo: selo(API.situacaoContrato(r)),
      acoes: acao(r, ['✏️', r.status === ST.PENDENTE ? 'Continuar cadastro' : 'Editar cadastro', 'editar']) + botoes(r).slice(1).map(b => acao(r, b)).join(''),
      consulta: {
        api: API,
        id: r.id,
        documentos: c => ADM.documentosFicha(c, documentos, (dono, campo) => ADM.prepararAnexo(campo.id, dono.d.anexos?.[campo.id]))
      },
      prog: { passos: D.etapas.map((e, i) => ({ nome: e.nome, estado: completas[i] ? 'ok' : 'falta' })), pct: Math.round((completas.filter(Boolean).length / D.etapas.length) * 100) },
      etapas,
      historico: r.hist
    }));
  }

  // ---------- formulário aberto (P2 a P7): F = { chave, id, d, erros }. Só um por vez ----------
  let F = null;
  let consultada = ''; // tela com dado pessoal ou bancário: registra a consulta uma vez por abertura (LGPD)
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
  // O kit tem uma ligação só por página: cada tela liga a sua ao ser desenhada.
  const ligar = (campos, mudou) => {
    C.definir(campos);
    C.ligar(() => F?.d, (id, redesenhar) => {
      if (id && F.erros[id]) delete F.erros[id];
      const parou = mudou?.(id);
      if (redesenhar && !parou) LS.render();
    });
  };
  // Resposta de uma ação: erro fica no campo e no aviso rápido; acerto fecha o formulário e redesenha.
  function concluir(res, texto) {
    LS.toast(res.ok ? texto : res.erro);
    if (res.ok) F = null;
    else if (F && res.erros) F.erros = res.erros;
    LS.render();
    if (!res.ok) document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
    return res.ok;
  }

  // ---------- P2, P3 e P4: cadastro em 3 partes ----------
  // Um rascunho por pessoa, só com o que ainda não foi salvo: salvar uma parte não apaga o que foi digitado nas outras.
  const RASCUNHOS = 'rascunho'; // chave que o Reiniciar limpa
  const CAMPOS = D.etapas.flatMap((_, i) => V.campos(i));
  const lerRascunho = id => API.st.ler(RASCUNHOS, {})[id || 'novo'] || {};
  function guardarRascunho(id, d) {
    const salvo = (id && reg(id)?.d) || {};
    const texto = v => JSON.stringify(v ?? '');
    const pendentes = [...CAMPOS.map(campo => campo.id), 'anexos'].filter(k => texto(d[k]) !== texto(salvo[k]));
    const todos = API.st.ler(RASCUNHOS, {});
    delete todos[id || 'novo'];
    if (pendentes.length) todos[id || 'novo'] = Object.fromEntries(pendentes.map(k => [k, d[k] ?? '']));
    API.st.gravar(RASCUNHOS, todos);
  }
  // Cadastro salvo com o rascunho por cima. Campo travado pelo contrato assinado mostra sempre o valor salvo.
  function dadosDoCadastro(id, r) {
    const d = { ...r?.d, contrato_assinado: !!r && API.estaAssinado(r) };
    const rascunho = lerRascunho(id);
    for (const campo of CAMPOS) if (C.travado(campo, d)) delete rascunho[campo.id];
    return { ...d, ...rascunho };
  }
  const indiceDe = slug => D.etapas.findIndex(e => e.slug === slug);
  const rotaCadastro = (id, i) => 'cadastro/' + (id || 'novo') + '/' + D.etapas[i].slug;
  function anexo(f, d) {
    const nome = d[f.id];
    const bt = (txt, act, cls) => '<button type="button" class="btn ' + cls + ' mini" data-act="' + act + '" data-f="' + f.id + '">' + txt + '</button>';
    return '<div class="linha">' + (nome ? '<span class="fot-doc-status">📄 ' + esc(nome) + '</span>' + bt('Ver', 'up-ver', 'contorno') + bt('Remover', 'up-remover', 'contorno') : '') +
      bt(nome ? 'Trocar' : 'Anexar', 'up-anexar', 'azul') + '</div>';
  }
  // Uma linha por capacidade marcada (P3: nível e comprovante; P4: as duas notas).
  function tabelaCapacidades(s, d, erros) {
    const linhas = D.CAPACIDADES.map((c, i) => [c, i]).filter(([, i]) => C.visivel(s.tabela.colunas[0][i], d)).map(([c, i]) => '<tr><td><b>' + esc(c.nome) + '</b></td>' +
      s.tabela.colunas.map(coluna => '<td>' + (coluna[i].tipo === 'upload' ? anexo(coluna[i], d) : C.html(coluna[i], d, erros)) + '</td>').join('') + '</tr>');
    return bloco(s.titulo, linhas.length ? tabela(s.tabela.cabecalho, linhas) : '<div class="aviso">Marque pelo menos uma capacidade para abrir esta tabela.</div>');
  }
  function cadastro(id, i) {
    const r = id && reg(id);
    const etapa = D.etapas[i];
    abrirForm('cadastro/' + id, id, () => dadosDoCadastro(id, r));
    F.d.contrato_assinado = !!r && API.estaAssinado(r);
    if (r) registrarConsulta(id, 'dados');
    ligar(CAMPOS, () => guardarRascunho(id, F.d));
    const completas = D.etapas.map((_, k) => !!r && V.completa(k, r.d));
    const passos = D.etapas.map((e, k) => (k && !r
      ? { nome: e.nome, estado: 'bloq', msg: 'Salve primeiro os dados básicos.' }
      : { nome: e.nome, estado: k === i ? 'atual' : completas[k] ? 'ok' : '' }));
    const ultima = i === D.etapas.length - 1;
    return shell([{ txt: r ? 'Cadastro ' + id : 'Novo colaborador' }], pagina(
      UI.progresso({ etapas: passos, atual: i, pct: Math.round((completas.filter(Boolean).length / D.etapas.length) * 100) }) +
      cartao({
        titulo: (i + 1) + ' · ' + etapa.titulo,
        sub: etapa.sub,
        etapa: 'Etapa ' + (i + 1) + ' de ' + D.etapas.length,
        corpo: etapa.secoes.map(s => (s.tabela ? tabelaCapacidades(s, F.d, F.erros) : C.secao(s, F.d, F.erros))).join(''),
        nErros: Object.keys(F.erros).length,
        acoes: '<span class="salvo">✓ Rascunho salvo automaticamente</span>' + botao(ultima ? 'Salvar' : 'Salvar e continuar', P + 'salvar-parte', 'azul')
      })
    ));
  }
  LS.acao(P + 'salvar-parte', () => {
    const [, , slug] = parteDaRota();
    const i = indiceDe(slug);
    const digitado = F.d;
    const res = A.salvarParte(F.id, i, digitado);
    if (!res.ok) return concluir(res);
    const r = res.cadastro;
    const falta = API.parteQueFalta(r);
    // A parte salva sai do rascunho; o que está digitado nas outras partes continua.
    const resto = { ...digitado };
    for (const campo of V.campos(i)) {
      resto[campo.id] = r.d[campo.id];
      if (campo.tipo === 'upload') resto.anexos = r.d.anexos;
    }
    if (!F.id) guardarRascunho('', {});
    guardarRascunho(r.id, resto);
    F = null;
    if (i < D.etapas.length - 1) {
      LS.toast('Parte ' + (i + 1) + ' salva · ' + r.id);
      return ir(rotaCadastro(r.id, i + 1));
    }
    if (falta >= 0) {
      LS.toast('Falta completar a parte ' + (falta + 1) + '.');
      return ir(rotaCadastro(r.id, falta));
    }
    LS.toast('Cadastro completo · ' + r.id);
    ir('cadastrados');
  });
  LS.acao('etapa', el => {
    const [tela, id] = parteDaRota();
    if (tela === 'cadastro') ir('cadastro/' + id + '/' + D.etapas[+el.dataset.i].slug);
  });

  // ---------- escolha da pessoa em P5, P6 e P7 ----------
  const rotuloPessoa = r => r.id + ' · ' + API.nome(r);
  const campoPessoa = () => ({ id: 'colaborador', l: 'Colaborador', tipo: 'select', opcoes: API.lista().filter(r => r.status !== ST.PENDENTE).map(rotuloPessoa) });
  // Trocar a pessoa muda o endereço; o que foi digitado e não salvo da anterior é descartado.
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

  // ---------- P5: contratação / contrato ----------
  function contrato(r) {
    const g = GESTAO.contrato;
    const c = API.contrato(r);
    const motivo = API.bloqueio.contrato(r);
    abrirForm('contrato/' + r.id, r.id, () => ({ ...c, colaborador: rotuloPessoa(r) }));
    // Contrato assinado ou encerrado: a tela só mostra.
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
    // Mostra o que está na tela, mesmo antes de salvar.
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

  // ---------- P6 e P7: tabelas de entregas e prêmios ----------
  // No formulário cada célula é um campo "<coluna>_<linha>": as linhas viram campos do kit e voltam a ser lista ao salvar.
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
      // Uma opção só (nota pendente) não é escolha: aparece como selo.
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
      // Nota recebida libera o pagamento; nota pendente volta para Aguardando nota.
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
        // Salvar fica junto da tabela, ao lado do botão de nova linha, para a ADM não esquecer (24/12/2026).
        bloco(t.titulo, tabela([...colunas.map(c => c.l), 'Ação'], linhas.length ? linhas : [vazia], ' esc-edita') + '<p class="linha sep-topo">' + botao(t.novo, P + 'novo-item', 'contorno') + ' ' + botao('Salvar', P + 'salvar-itens', 'azul', r.id) + '</p>') +
        bloco('TOTAL', '<div class="campo"><div class="rot">' + esc(t.total) + '</div><div class="valor-calculado"><b data-col-total aria-live="polite">' + esc(API.total(itens)) + '</b></div></div>') +
        '<div class="aviso">' + esc(D.AVISOS[tela]) + '</div>',
      acoes: tela === 'bonus' ? botao('Aprovar prêmio', P + 'aprovar', 'verde', r.id) : ''
    })));
  }
  const telaAberta = () => TELAS[parteDaRota()[0]];
  // Acrescenta uma linha vazia e devolve o número dela.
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
    const { id } = el.dataset;
    if (!concluir(salvarItens(id), 'Prêmios salvos.')) return;
    const r = reg(id);
    const abertos = r.premios.filter(p => p.situacao === PREMIO.AGUARDANDO);
    if (!abertos.length) return LS.toast('Nenhum prêmio aguardando a ADM.');
    const opcoes = abertos.map(p => {
      const motivo = API.bloqueioPremio(r, p);
      return '<label class="opt"><input type="radio" name="col_premio" value="' + p.k + '"' + (motivo ? ' disabled' : '') + '> <span>' + esc(p.nome + ' · ' + p.valor) +
        (motivo ? '<br><small>' + esc(motivo) + '</small>' : '') + '</span></label>';
    });
    const pode = abertos.some(p => !API.bloqueioPremio(r, p));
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
    if (tela && !FILTROS.includes(tela)) return ir('');
    LS.ir('setor/cadastros');
  });
  LS.acao(P + 'tutorial', () => UI.tutorial({ chave: 'ls-tutorial-v1:' + MOD.codigo, subtitulo: MOD.nome + ' · módulo interno da ADM', secoes: D.TUTORIAL }));
  LS.acao(P + 'novo', () => ir(rotaCadastro('', 0)));
  LS.acao(P + 'abrir', el => ir('ficha/' + el.dataset.id));
  LS.acao(P + 'editar', el => ir(rotaCadastro(el.dataset.id, Math.max(0, API.parteQueFalta(reg(el.dataset.id))))));
  LS.acao(P + 'entregas', el => ir('valores/' + el.dataset.id));
  LS.acao(P + 'mensagem', el => {
    const r = reg(el.dataset.id);
    ADM.zap({
      api: API, nome: API.nome(r), cod: r.id, papel: r.d.funcao, selo: selo(API.situacaoContrato(r)), tel: r.d.celular, email: r.d.email,
      mensagem: 'Olá, ' + LS.primeiroNome(API.nome(r)) + '! Aqui é da equipe Love Sale.'
    });
  });
  const info = (rotulo, valor) => '<p class="mp"><b>' + esc(rotulo) + ':</b> ' + esc(valor) + '</p>';
  LS.acao(P + 'acessos', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Acessos · ' + r.id,
      corpo: info('Colaborador', API.nome(r)) + info('Acesso ao sistema', API.acesso(r)) + (r.suspenso ? info('Motivo da suspensão', r.suspenso.motivo) : '') +
        info('Setores que pode acessar', r.d.nivel_acesso.join(', ')),
      botoes: API.bloqueio.editar(r) ? [FECHAR] : [FECHAR, { txt: 'Mudar setores', cls: 'azul', fn: () => ir(rotaCadastro(r.id, 0)) }]
    });
  });
  // Entregas e prêmios da pessoa numa lista só, para conferir notas e pagamentos.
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
  // O erro mantém o pop-up aberto, com o motivo já digitado.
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
      texto: 'Encerrar o contrato de <b>' + esc(API.nome(r)) + '</b>? Não dá para desfazer. A linha vai para Recusados e o acesso termina.' +
        (aberto.length ? ' Ainda falta pagar <b>' + esc(API.total(aberto)) + '</b>.' : ''),
      sim: 'Encerrar',
      fn: motivo => responder(A.encerrar(r.id, motivo), 'Contrato encerrado. A linha foi para Recusados.')
    });
  });

  // ---------- Preencher e Reiniciar (botões utilitários) ----------
  const EXEMPLO = {
    nome_completo: 'Elisa Exemplo Prado', celular: '(13) 99700-3055', endereco: 'Avenida de Exemplo, 500, Gonzaga, Santos/SP', cnpj: '00.000.000/0055-00',
    razao_social: 'Elisa Exemplo Marketing Ltda', conta_pix_pj: 'financeiro.elisa@example.invalid', funcao: 'Marketing', setor: 'Marketing', nivel_acesso: ['Marketing', 'Comercial'],
    data_inicio: '11/01/2027', data_termino: '31/12/2027', capacidades: ['Marketing', 'Design'], escolaridade: 'Pós-graduação', cursos: 'Marketing digital',
    tempo_ramo: '5 anos', sistemas: 'Planilhas, editor de imagens e CRM', servico: 'Marketing'
  };
  // CPF e e-mail não podem repetir: cada pessoa de teste recebe um novo.
  function pessoaNova() {
    let n = 55;
    while (API.usado('')('email', 'elisa' + n + '@example.invalid')) n += 1;
    return { ...EXEMPLO, cpf: LS.cpfTeste(731400000 + n), email: 'elisa' + n + '@example.invalid', confirmacao_email: 'elisa' + n + '@example.invalid' };
  }
  function preencher() {
    const [tela, , slug] = parteDaRota();
    const vazio = id => LS.vazio(F.d[id]);
    if (tela === 'cadastro') {
      const nova = pessoaNova();
      if (vazio('confirmacao_email') && !vazio('email')) nova.confirmacao_email = F.d.email;
      // Duas passadas: marcar as capacidades abre os níveis e as notas.
      for (let vez = 0; vez < 2; vez += 1) {
        for (const campo of V.campos(indiceDe(slug))) {
          if (!C.visivel(campo, F.d) || !vazio(campo.id) || campo.tipo === 'upload' || campo.id === 'creci') continue;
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
      return !!F && ((tela === 'cadastro' && !!id) || (Object.hasOwn(GESTAO, tela || '') && !!id && !(tela === 'contrato' && API.bloqueio.contrato(reg(id)))));
    },
    preencher,
    textoReiniciar: () => 'Apagar o que foi digitado e voltar os colaboradores de exemplo? Os colaboradores que você cadastrou neste navegador serão apagados.',
    reiniciar() {
      F = null;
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
      const [tela, id, slug] = rota.split('/');
      if (!rota || FILTROS.includes(rota)) return [P + 'grid', rota ? 'ADM · ' + ADM.gruposCadastro[rota].nome : MOD.nome, grade(rota)];
      if (tela === 'cadastro') {
        const i = indiceDe(slug);
        const r = reg(id);
        if (i < 0 || (id === 'novo' ? i > 0 : !r || API.bloqueio.editar(r))) return null;
        return [P + 'cadastro-' + slug, D.etapas[i].nome, cadastro(id === 'novo' ? '' : id, i)];
      }
      if (Object.hasOwn(GESTAO, tela)) {
        const r = id && reg(id);
        if (!id) return [P + tela, GESTAO[tela].nome, semPessoa(tela)];
        if (!r || r.status === ST.PENDENTE) return null;
        return [P + tela, GESTAO[tela].nome, tela === 'contrato' ? contrato(r) : gestao(tela, r)];
      }
      return tela === 'ficha' && reg(id) ? [P + 'ficha', 'ADM · Ficha', ficha(reg(id))] : null;
    }
  });
})();
