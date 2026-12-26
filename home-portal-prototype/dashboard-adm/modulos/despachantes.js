/* Despachante Imobiliário · VISÃO DE ADMINISTRADOR do módulo (somente desenho e navegação).
   As regras ficam em lib/api/despachantes.js (API.acoes, API.bloqueio, API.feito). Esta tela só chama a API.
   GRIDs com contador (Pendentes, Cadastrados e Recusados) e os mesmos botões em todas as linhas; o que não couber vai para Mais...
   Quem ainda preenche aparece em Preenchendo (ADM.preenchendo).
   Rotas: #/despachantes · /pendentes · /cadastrados · /recusados · /preenchendo · /ficha/DES-0000 · /perfil/DES-0000 · /mensagens-padrao */
(() => {
  'use strict';

  const D = window.DespachantesDados;
  const V = window.ValidacaoDespachantes;
  const API = window.ApiDespachantes;
  const A = API.acoes;
  const ST = D.ST;
  const UI = LS.ui;
  const ADM = LS.adm;
  const C = LS.campos;
  const esc = LS.esc;
  const MOD = LS.modulos.obter('despachantes');
  const P = MOD.sigla.toLowerCase() + '-';        // prefixo das ações da ADM (todos os módulos dividem a página)
  const E = () => ADM.estado(MOD.codigo);
  const reg = id => API.obter(id);
  const ROTA_REGISTRO = new RegExp('^(ficha|perfil)\\/(' + MOD.sigla + '-\\d+)$');
  const selo = r => UI.selo(D.STATUS[r.status].txt, D.STATUS[r.status].cor);
  const cidade = r => r.d.cidade + '/' + r.d.estado;
  const conta = r => (API.temConta(r) ? 'Conta cadastrada' : 'Conta no futuro');
  const motivoDe = r => (r.ajuste || r.recusa || r.inativo)?.motivo || '';
  const shell = (resto, miolo, voltar) => ADM.shell({
    trilha: ADM.trilha(MOD, ...resto),
    voltar: voltar || { act: 'ir', v: MOD.codigo },
    miolo
  });

  // ---------- GRIDs: Pendentes, Cadastrados e Recusados ----------
  const FILTROS = [
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' },
    { v: 'preenchendo', txt: 'Preenchendo' }
  ];
  const COLUNAS = ['Despachante', 'Serviços e conta', 'Status', 'Ações'];
  const filtrar = lista => {
    const busca = E().busca.toLowerCase().trim();
    if (!busca) return lista;
    const digitos = LS.dig(busca);
    return lista.filter(r => [r.id, r.d.nome_completo, r.d.cidade, ...r.d.servicos].some(v => String(v || '').toLowerCase().includes(busca)) ||
      (digitos && LS.dig(r.d.cpf).includes(digitos)));
  };

  // Todos os botões, na ordem do documento: [ícone, texto, ação, destaque]. O motivo do bloqueio vem da API e aparece no clique.
  const BOTOES = [
    ['📂', 'Abrir', 'abrir', true],
    ['💬', 'Zap', 'zap'],
    ['✅', 'Aprovar', 'aprovar'],
    ['✏️', 'Falta informações', 'ajuste'],
    ['⛔', 'Recusar', 'recusar'],
    ['🕘', 'Histórico', 'hist'],
    ['✉️', 'E-mail', 'email'],
    ['🪪', 'Ver perfil', 'perfil'],
    ['📑', 'Documentos', 'docs'],
    ['🔎', 'Pedir SPC', 'spc'],
    ['📊', 'Abrir SPC', 'verspc'],
    ['⏰', 'Lembrete', 'lembrete'],
    ['📞', 'Ligar', 'ligar'],
    ['📤', 'Enviar para', 'lider'],
    ['📝', 'Nota da ADM', 'nota'],
    ['📎', 'Anexar', 'anexar'],
    ['📜', 'Enviar contrato', 'contrato'],
    ['🔁', 'Mudar status', 'mudar'],
    ['🖊️', 'Editar', 'editar'],
    ['🔀', 'Transferir', 'transferir'],
    ['▶️', 'Reativar', 'reativar'],
    ['⏸️', 'Inativar', 'inativar']
  ];
  const acoesLinha = (r, naFicha = false) => BOTOES
    .filter(([, , acao]) => !naFicha || acao !== 'abrir')
    .map(([ico, txt, acao, prim = false]) => ADM.gbGrade({ ico, txt, act: P + acao, id: r.id, prim, feito: !!API.feito[acao]?.(r), motivo: API.bloqueio[acao]?.(r) || '' }))
    .join('');

  function grade(rota) {
    const todos = API.lista();
    const andamento = ADM.preenchendo(MOD.codigo, { busca: E().busca, colunas: COLUNAS.length });
    const filtro = FILTROS.find(x => x.v === rota) || FILTROS[0];
    const doGrupo = grupo => todos.filter(r => API.grupoCadastro(r) === grupo);
    const abas = FILTROS.map(x => ({ ...x, on: x.v === filtro.v, n: x.v === 'preenchendo' ? andamento.n : doGrupo(x.v).length }));
    const ordenados = ADM.ordenarCadastros(doGrupo(filtro.v), { grupo: API.grupoCadastro, status: Object.values(ST) });
    const linhas = filtro.v === 'preenchendo' ? andamento.linhas : filtrar(ordenados).map(r => '<tr>' +
      ADM.codNome({ cod: r.id, nome: r.d.nome_completo, detalhe: esc(cidade(r)) }) +
      ADM.cel(esc(API.totalServicos(r)), esc(conta(r))) +
      '<td><button type="button" class="adv-status" data-act="' + P + 'status" data-id="' + esc(r.id) + '">' + selo(r) + '</button></td>' +
      '<td class="acoes">' + acoesLinha(r) + '</td></tr>');
    return shell([{ txt: filtro.txt }], ADM.grade({
      titulo: 'Despachantes imobiliários',
      desc: 'Prestadores de serviços. Confira o cadastro e responda em até 48 horas.',
      busca: E().busca,
      buscaPh: 'Buscar por nome, código, cidade, serviço ou CPF',
      navegacao: '<div class="abas">' + abas.map(a => '<button class="' + (a.on ? 'on' : '') + '" data-act="ir" data-v="' +
        MOD.codigo + '/' + a.v + '">' + esc(a.txt) + ' <span>' + a.n + '</span></button>').join('') + '</div>',
      gpadT: MOD.sigla + ' · ' + filtro.txt.toUpperCase() + ' (ADM)',
      colunas: COLUNAS,
      linhas
    }), { act: 'ir', v: 'setor/cadastros' });
  }

  // ---------- ficha ----------
  // CPF, contatos e dados do Pix aparecem mascarados até a ADM clicar em Mostrar dados (o acesso fica no histórico).
  const MASCARA_PIX = { CPF: 'cpf', CNPJ: 'cnpj', Telefone: 'whatsapp', 'E-mail': 'email' };
  const valorCampo = (campo, d) => {
    const v = d[campo.id];
    if (campo.id === 'favorecido_cpf_cnpj') return UI.valor(campo, ADM.identificacaoFicha('cpf_cnpj', v), d);
    if (campo.id === 'numero_conta') return UI.valor(campo, ADM.identificacaoFicha('conta_pix_pj', v), d);
    if (campo.id === 'chave_pix') return UI.valor(campo, ADM.identificacaoFicha(MASCARA_PIX[d.tipo_chave_pix], v), d);
    return ADM.valorFicha(campo, d);
  };
  const vazio = txt => '<span class="fc-opcional">' + esc(txt) + '</span>';
  const linhaSpc = r => {
    if (!r.spc) return vazio('Não pedido');
    return esc(r.spc.status === 'aguardando' ? 'Aguardando ' + r.spc.por + ' (pedido ' + r.spc.pedido + ')' : API.RESULTADO_SPC[r.spc.resultado] + ' · ' + r.spc.em);
  };
  const linhaContrato = r => {
    if (!r.contrato) return vazio('Não enviado');
    return esc(r.contrato.status === 'assinado' ? 'Assinado em ' + r.contrato.assinado : 'Enviado em ' + r.contrato.enviado + ', falta assinar');
  };
  const blocoAcompanhamento = r => ({
    avulsa: 'CONTROLE INTERNO',
    titulo: 'Acompanhamento da ADM',
    secoes: [{
      t: 'SÓ A ADM VÊ',
      campos: [
        { l: 'Líder responsável', v: r.lider ? esc(r.lider.nome + ' (' + r.lider.id + ')') : vazio('Não enviado') },
        { l: 'SPC', v: linhaSpc(r) },
        { l: 'Contrato', v: linhaContrato(r) },
        { l: 'Nota da ADM', largo: true, v: r.nota ? esc(r.nota.texto).replace(/\n/g, '<br>') + '<br><small>' + esc(r.nota.por + ' · ' + r.nota.em) + '</small>' : vazio('Sem nota') },
        { l: 'Arquivos da ADM', largo: true, v: r.anexos?.length ? esc(r.anexos.map(x => x.nome).join(', ')) : vazio('Nenhum arquivo') }
      ]
    }]
  });
  function ficha(r) {
    const d = r.d;
    const pedida = i => r.status === ST.PENDENTE && r.ajuste.etapas.includes(i);
    const etapas = D.etapas.map((e, i) => ({
      titulo: e.titulo,
      tag: pedida(i) ? ADM.tag('Correção pedida', 'erro') : ADM.tag('Completa ✓', 'ok'),
      secoes: e.secoes.map(s => ({
        t: s.titulo,
        campos: s.campos.filter(campo => C.visivel(campo, d) && !['info', 'aceite'].includes(campo.tipo)).map(campo => ({
          l: campo.l,
          v: valorCampo(campo, d),
          largo: (campo.span || 1) >= 2
        }))
      })).filter(s => s.campos.length)
    }));
    const motivo = motivoDe(r);
    return shell([{ txt: 'Ficha ' + r.id }], ADM.ficha({
      nome: d.nome_completo,
      linha: r.id + ' · ' + cidade(r) + (motivo ? ' · Motivo: ' + motivo : ''),
      selo: selo(r),
      acoes: acoesLinha(r, true),
      // documentos: false: a ficha já tem o botão Documentos.
      consulta: { api: API, id: r.id, documentos: false },
      prog: { passos: D.etapas.map((e, i) => ({ nome: e.nome, estado: pedida(i) ? 'falta' : 'ok' })), pct: 100 },
      etapas: [...etapas, blocoAcompanhamento(r)],
      aceites: { campos: D.aceitesEnvio, d },
      historico: r.hist
    }));
  }

  // Ver perfil: o que a rede vê do despachante, sem CPF, endereço de casa ou banco.
  function perfil(r) {
    const p = API.perfilRede(r.id);
    const linhas = [['Cidade', p.cidade], ['WhatsApp', p.whatsapp], ['E-mail', p.email]];
    return shell([{ txt: 'Perfil ' + r.id }], '<div class="adm-pagina"><div class="hub"><div class="hub-card"><h2>' + esc(p.nome) + '</h2>' +
      '<p class="mp">' + selo(r) + ' ' + esc(p.id) + ' · Despachante imobiliário</p>' +
      '<div class="rs-grade">' + linhas.map(([rotulo, valor]) => '<div class="rs-l"><small>' + esc(rotulo) + '</small><b>' + esc(valor) + '</b></div>').join('') + '</div>' +
      '<h3>Serviços</h3>' + window.DespachantesCampos.listaServicos(r.d) +
      '<div class="aviso">' + esc(window.DespachantesCampos.AVISO_PRECO) + ' CPF, endereço de casa e dados bancários não aparecem para a rede.</div>' +
      '</div></div></div>', { act: 'ir', v: MOD.codigo + '/ficha/' + r.id });
  }

  // ---------- lembrete nas mensagens da ADM (regra do kit) ----------
  const lembrete = () => API.lembrarAdm('ADM', API.lista().filter(API.aguardaAdm).map(r => r.id + ' · ' + r.d.nome_completo + ': analisar e responder em até 48 horas'));
  const EXEMPLO = {
    nome: 'Camila', nome_completo: 'Camila Rezende Barros', codigo: MOD.sigla + '-0001', cidade: 'Santos', estado: 'SP', total_servicos: '3 serviços',
    motivo: 'Confira o endereço comercial.', pendencia: 'leia e assine o seu contrato.', mensagem: 'Precisamos falar sobre o seu cadastro.',
    indicado: 'Paula Exemplo Ribeiro', profissao: 'Corretores', zap_indicado: '(13) 99710-2101', parte: 'Área de atuação'
  };

  ADM.registrar({
    ...MOD,
    icone: 'pessoa',
    lembrete,
    existe: id => !!API.obter(id),
    tutorial: D.TUTORIAL,
    tutorialSub: MOD.nome + ' · primeira página do módulo',
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return [P + 'grid', MOD.nome, grade('')];
      if (FILTROS.some(x => x.v === rota)) return [P + 'grid', 'ADM · ' + ADM.gruposCadastro[rota].nome, grade(rota)];
      const [, tela, id] = ROTA_REGISTRO.exec(rota) || [];
      if (tela === 'ficha' && reg(id)) return [P + 'ficha', 'ADM · Ficha', ficha(reg(id))];
      if (tela === 'perfil' && reg(id)) return [P + 'perfil', 'ADM · Perfil', perfil(reg(id))];
      if (rota === 'mensagens-padrao') {
        return [P + 'mensagens-padrao', 'ADM · ' + MOD.nome + ' · Mensagens padrão', shell([{ txt: 'Mensagens padrão' }],
          ADM.mensagensPadrao({
            itens: D.MENSAGENS,
            sel: E().msgPadrao,
            previa: m => ADM.previaMensagem(m.titulo, API.preencher(m.texto, EXEMPLO), m.codigo)
          }))];
      }
      return null;
    }
  });

  // ---------- ações da ADM (cada uma chama a regra em API.acoes) ----------
  const concluir = (res, texto) => {
    LS.toast(res.ok ? texto : res.erro);
    if (res.ok) LS.render();
    return res.ok;
  };
  // O LS.modal fecha depois do clique: o próximo pop-up abre no ciclo seguinte.
  const depois = fn => {
    setTimeout(fn, 0);
  };
  const acao = (nome, fn) => LS.acao(P + nome, el => fn(reg(el.dataset.id)));
  const info = (rotulo, valor) => '<p class="mp"><b>' + esc(rotulo) + ':</b> ' + esc(valor) + '</p>';
  const FECHAR = [{ txt: 'Fechar', cls: 'contorno' }];
  const areaTexto = (rotulo, valor = '', linhas = 3) => '<label class="campo"><div class="rot">' + esc(rotulo) + ' <span class="ast">*</span></div>' +
    '<textarea class="inp" id="adm-motivo" rows="' + linhas + '">' + esc(valor) + '</textarea></label>';
  // Pop-up de um texto só (motivo, nota ou mensagem). fn(texto) devolve true para fechar.
  const pedirTexto = ({ titulo, topo = '', rotulo, valor, linhas, sim, cls = 'azul', fn }) => LS.modal({
    titulo,
    corpo: topo + areaTexto(rotulo, valor, linhas),
    botoes: [{ txt: 'Cancelar', cls: 'contorno' }, { txt: sim, cls, fn: caixa => fn(caixa.querySelector('#adm-motivo').value) }]
  });

  acao('abrir', r => LS.ir(MOD.codigo + '/ficha/' + r.id));
  acao('perfil', r => LS.ir(MOD.codigo + '/perfil/' + r.id));
  acao('zap', r => ADM.zap({ api: API, nome: r.d.nome_completo, cod: r.id, papel: 'Despachante imobiliário', selo: selo(r), tel: r.d.whatsapp, email: r.d.email }));
  acao('ligar', r => {
    if (!ADM.registrarConsultaFicha(API, r.id, 'contato')) return;
    LS.render();
    LS.modal({
      titulo: 'Ligar · ' + r.d.nome_completo,
      corpo: info('Celular', r.d.whatsapp) + '<p class="mp"><a class="btn verde" href="tel:+55' + LS.dig(r.d.whatsapp) + '">Ligar agora</a></p>',
      botoes: FECHAR
    });
  });
  acao('status', r => LS.modal({
    titulo: D.STATUS[r.status].txt,
    corpo: '<p class="mp">' + esc(D.STATUS[r.status].desc) + '</p>' + (motivoDe(r) ? info('Motivo', motivoDe(r)) : ''),
    botoes: FECHAR
  }));
  acao('hist', r => LS.modal({
    titulo: 'Histórico · ' + r.id,
    corpo: '<ul class="hist">' + r.hist.map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>',
    botoes: FECHAR
  }));

  // ---------- decisão ----------
  acao('aprovar', r => LS.modal({
    titulo: 'Aprovar · ' + r.id,
    corpo: '<p class="mp">Aprovar <b>' + esc(r.d.nome_completo) + '</b>? O despachante recebe a mensagem de aprovação e fica ativo na rede.</p>' +
      '<p class="mp"><b>SPC:</b> ' + linhaSpc(r) + '</p>' + (r.spc?.pendencias ? info('Pendências', r.spc.pendencias) : ''),
    botoes: [{ txt: 'Cancelar', cls: 'contorno' }, { txt: 'Aprovar', cls: 'verde', fn: () => concluir(A.aprovar(r.id), 'Despachante aprovado. A linha foi para Cadastrados.') }]
  }));
  const pedirAjuste = (r, motivo = '') => LS.modal({
    titulo: 'Falta informações · ' + r.id,
    corpo: '<p class="mp">O despachante corrige só os cadastros marcados. O resto continua salvo.</p>' +
      '<div class="campo"><div class="rot">O que precisa de correção <span class="ast">*</span></div><div class="checks um">' +
      D.etapas.map((e, i) => '<label class="ck"><input type="checkbox" name="adm-etapa" value="' + i + '"> <span>' + (i + 1) + ' · ' + esc(e.titulo) + '</span></label>').join('') +
      '</div></div>' + areaTexto('O que o despachante precisa corrigir?', motivo),
    botoes: [
      { txt: 'Cancelar', cls: 'contorno' },
      {
        txt: 'Pedir correção',
        cls: 'azul',
        fn: caixa => concluir(A.pedirAjuste(r.id, {
          motivo: caixa.querySelector('#adm-motivo').value,
          etapas: [...caixa.querySelectorAll('[name="adm-etapa"]:checked')].map(x => +x.value)
        }), 'Correção pedida ao despachante.')
      }
    ]
  });
  acao('ajuste', r => pedirAjuste(r));
  acao('recusar', r => pedirTexto({
    titulo: 'Recusar · ' + r.id,
    rotulo: 'Motivo da recusa',
    sim: 'Recusar',
    cls: 'verm',
    fn: texto => concluir(A.recusar(r.id, texto), 'Cadastro recusado. A linha foi para Recusados.')
  }));
  acao('inativar', r => pedirTexto({
    titulo: 'Inativar · ' + r.id,
    topo: '<p class="mp">O despachante sai de Cadastrados, sem apagar nada. A linha fica em Recusados, com o status INATIVO.</p>',
    rotulo: 'Motivo',
    sim: 'Inativar',
    cls: 'verm',
    fn: texto => concluir(A.inativar(r.id, texto), 'Despachante inativado.')
  }));
  acao('reativar', r => LS.confirmar({
    titulo: 'Reativar · ' + r.id,
    texto: 'Reativar <b>' + esc(r.d.nome_completo) + '</b>? O despachante volta para Cadastrados e é avisado.',
    sim: 'Reativar',
    cls: 'verde',
    fn: () => concluir(A.reativar(r.id), 'Despachante reativado.')
  }));
  acao('mudar', r => LS.modal({
    titulo: 'Mudar status · ' + r.id,
    corpo: info('Status atual', D.STATUS[r.status].txt) +
      '<div class="campo"><div class="rot">Novo status <span class="ast">*</span></div><div class="lider-lista">' + API.proximos(r).map(v =>
        '<label class="opt lider-op"><input type="radio" name="adm-status" value="' + v + '"><span><b>' + esc(D.STATUS[v].txt) + '</b><small>' + esc(D.STATUS[v].desc) + '</small></span></label>').join('') +
      '</div></div>' + areaTexto('Motivo da mudança'),
    botoes: [
      { txt: 'Cancelar', cls: 'contorno' },
      {
        txt: 'Mudar status',
        cls: 'azul',
        fn: caixa => {
          const novo = caixa.querySelector('[name="adm-status"]:checked')?.value;
          const motivo = caixa.querySelector('#adm-motivo').value;
          // Pendente precisa dizer quais cadastros corrigir: continua em Falta informações, com o mesmo texto.
          if (novo === ST.PENDENTE) return depois(() => pedirAjuste(r, motivo));
          return concluir(A.mudarStatus(r.id, novo, motivo), 'Status mudou para ' + (D.STATUS[novo]?.txt || '') + '.');
        }
      }
    ]
  }));

  // ---------- SPC ----------
  const abrirSpc = (r, consulta) => {
    const aberto = consulta && API.spcAberto(r);
    ADM.consultaSpc({
      id: r.id, nome: r.d.nome_completo, cpf: r.d.cpf, spc: r.spc, de: 'despachante', resultados: API.RESULTADO_SPC,
      registrar: aberto && ((codigo, texto) => {
        const res = A.registrarSpc(r.id, codigo, texto);
        concluir(res, 'SPC registrado.');
        return res;
      }),
      encaminhar: aberto && (correspondente => {
        const res = A.encaminharSpc(r.id, correspondente);
        concluir(res, 'SPC pedido ao correspondente.');
        return { ...res, pedido: res.cadastro?.spc.pedido };
      })
    });
  };
  acao('spc', r => abrirSpc(r, true));
  acao('verspc', r => abrirSpc(r, false));

  // ---------- mensagens, nota, contrato e arquivos ----------
  acao('email', r => pedirTexto({
    titulo: 'E-mail · ' + r.d.nome_completo,
    topo: '<p class="mp">A mensagem vai para ' + esc(LS.mascarar('email', r.d.email)) + ' e para Minhas Mensagens. O envio do e-mail é simulado.</p>',
    rotulo: 'Mensagem',
    linhas: 5,
    sim: 'Enviar e-mail',
    fn: texto => concluir(A.enviarEmail(r.id, texto), 'Mensagem enviada.')
  }));
  acao('lembrete', r => LS.confirmar({
    titulo: 'Enviar lembrete · ' + r.id,
    texto: 'Lembrar <b>' + esc(r.d.nome_completo) + '</b>: ' + esc(API.pendencia(r)),
    sim: 'Enviar lembrete',
    cls: 'azul',
    fn: () => concluir(A.lembrete(r.id), 'Lembrete enviado.')
  }));
  acao('nota', r => pedirTexto({
    titulo: 'Nota da ADM · ' + r.id,
    topo: '<p class="mp">Só a ADM vê esta nota. Use até 5 linhas.</p>',
    rotulo: 'Nota',
    valor: r.nota?.texto,
    linhas: 5,
    sim: 'Salvar nota',
    fn: texto => concluir(A.nota(r.id, texto), 'Nota salva.')
  }));
  acao('contrato', r => LS.confirmar({
    titulo: (r.contrato ? 'Reenviar contrato · ' : 'Enviar contrato · ') + r.id,
    texto: 'Enviar o contrato para <b>' + esc(r.d.nome_completo) + '</b> assinar na área dele? A assinatura digital é simulada.',
    sim: 'Enviar contrato',
    cls: 'azul',
    fn: () => concluir(A.enviarContrato(r.id), 'Contrato enviado para assinatura.')
  }));
  acao('anexar', r => C.anexar({
    nome: r.id,
    fn: (file, caixa) => {
      C.persistirArquivo(file)
        .then(ref => {
          if (!caixa.isConnected) return;
          LS.fecharModal();
          concluir(A.anexar(r.id, { nome: file.name, ref }), 'Arquivo anexado.');
        })
        .catch(erro => {
          const aviso = caixa.querySelector('.anexo-erro');
          aviso.hidden = false;
          aviso.textContent = erro.message || 'Não foi possível guardar o arquivo. Tente de novo.';
        });
      return false;
    }
  }));
  // O cadastro não pede documentos: aqui ficam o contrato e os arquivos que a ADM anexou.
  acao('docs', r => {
    if (!ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    const arquivos = (r.anexos || []).map((x, i) => '<p class="mp">📎 <b>' + esc(x.nome) + '</b> · ' + esc(x.por + ' · ' + x.em) +
      ' <button type="button" class="btn contorno mini" data-act="' + P + 'ver-anexo" data-id="' + r.id + '" data-i="' + i + '">Ver</button></p>').join('');
    LS.modal({
      titulo: 'Documentos · ' + r.id,
      corpo: '<p class="mp"><b>Contrato:</b> ' + linhaContrato(r) + '</p>' + (arquivos || '<p class="mp">Nenhum arquivo anexado. Use o botão Anexar.</p>'),
      botoes: FECHAR
    });
  });
  LS.acao(P + 'ver-anexo', async el => {
    const x = reg(el.dataset.id).anexos[+el.dataset.i];
    if (!(await C.carregarArquivo(x.ref, x.ref))) return LS.toast('Este arquivo está em outro navegador.');
    C.verArquivo(x.nome, x.nome, x.ref, false, x.ref);
  });

  // ---------- líder responsável ----------
  const escolherLider = (r, { titulo, texto, sim, fn, feito }) => {
    const lista = API.lideres().filter(l => l.id !== r.lider?.id);
    LS.modal({
      titulo: titulo + ' · ' + r.id,
      corpo: '<p class="mp">' + esc(texto) + '</p><div class="lider-lista">' + (lista.map(l => '<label class="opt lider-op"><input type="radio" name="adm-lider" value="' + esc(l.id) +
        '"><span><b>' + esc(l.nome) + '</b><small>' + esc([l.id, l.cidade].filter(Boolean).join(' · ')) + '</small></span></label>').join('') || '<p class="mp">Nenhum líder ativo agora.</p>') + '</div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        { txt: sim, cls: 'azul', fn: caixa => concluir(fn(r.id, caixa.querySelector('[name="adm-lider"]:checked')?.value), feito) }
      ]
    });
  };
  acao('lider', r => escolherLider(r, {
    titulo: 'Enviar para',
    texto: 'Escolha o líder da área que vai cuidar deste despachante.',
    sim: 'Enviar',
    fn: A.enviarPara,
    feito: 'Cadastro enviado para o líder.'
  }));
  acao('transferir', r => escolherLider(r, {
    titulo: 'Transferir',
    texto: 'O responsável hoje é ' + r.lider.nome + '. Escolha o novo responsável.',
    sim: 'Transferir',
    fn: A.transferir,
    feito: 'Cadastro transferido.'
  }));

  // ---------- editar a linha ----------
  // Mesmos campos do cadastro. O CPF e o e-mail de acesso não mudam aqui.
  const CAMPOS_LINHA = ['nome_completo', 'whatsapp', 'estado', 'cidade']
    .map(id => ({ ...D.etapas.flatMap(e => e.secoes).flatMap(s => s.campos).find(campo => campo.id === id), span: 1 }));
  acao('editar', r => {
    const d = Object.fromEntries(CAMPOS_LINHA.map(campo => [campo.id, r.d[campo.id]]));
    const html = erros => C.secao({ titulo: 'DADOS DA LINHA', campos: CAMPOS_LINHA }, d, erros);
    const desenhar = (erros = {}) => {
      const el = document.getElementById('des-editar');
      if (el) el.innerHTML = html(erros);
    };
    C.definir(CAMPOS_LINHA);
    C.ligar(() => d, (id, redesenhar) => {
      if (redesenhar) desenhar();
    });
    LS.modal({
      titulo: 'Editar · ' + r.id,
      classe: 'modal-formulario',
      largo: true,
      corpo: '<div id="des-editar">' + html({}) + '</div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Salvar',
          cls: 'azul',
          fn: () => {
            const erros = V.linha(d);
            if (Object.keys(erros).length) return desenhar(erros), false;
            return concluir(A.editar(r.id, d), 'Dados corrigidos.');
          }
        }
      ]
    });
  });
})();
