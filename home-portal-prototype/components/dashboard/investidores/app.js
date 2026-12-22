/* Investidores de Leilão · tela do usuário (v3 mesclada). Entrada aberta (Cód. 1) ou ?ref=CODIGO (só o código);
   5 etapas: Básico, Atividade, Busca, Financeiro e Bancários OPCIONAL (antes dela o Cód. 2 deixa pular ou preencher).
   Compra com até 3 parceiros abre o Cód. 3. Ao finalizar: 100% + Cód. 4 (PARABÉNS) + Cód. 5 (contato em 24 h).
   Regras e roteamento ficam em lib/api/investidores.js. */
(() => {
  'use strict';
  const D = window.InvestidoresDados,
    V = window.ValidacaoInvestidores,
    API = window.ApiInvestidores,
    T = window.InvestidoresTermo;
  const UI = LS.ui,
    C = LS.campos,
    esc = LS.esc,
    st = API.st,
    MOD = LS.modulos.obter('investidores'),
    N = D.etapas.length;
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {}),
    meu = () => API.obter(sessao().reg),
    rascunhos = () => st.ler('rascunhos', {});
  // v: 3 = ordem atual das etapas; sem ela a migração da API devolveria o rascunho para a etapa 1.
  const novo = () => ({ v: 3, d: { email: sessao().email || '' }, etapa: 0, erros: {}, volta: false, ultimoAvanco: Date.now(), lembretes: [] });
  let R = rascunhos()[sessao().email] || novo(),
    erroConta = {},
    erroLogin = '',
    categoria = 'TODAS';
  // O VER TERMO preenche os campos [NOME_INVESTIDOR] e [CPF_INVESTIDOR] com os dados abertos do cadastro.
  LS.termos.dados('investidores', () => ({ NOME_INVESTIDOR: R.d.nome_completo || '', CPF_INVESTIDOR: R.d.cpf || '' }));
  const salvar = () => {
    if (!sessao().email) return;
    const rs = rascunhos();
    rs[sessao().email] = R;
    st.gravar('rascunhos', rs);
  };
  const sinc = () => {
    R.d.email = sessao().email || R.d.email;
    // Quer receber os novos imóveis do perfil: já abre em "Sim" (Roberto, 21/12/2026). A pessoa pode trocar.
    if (LS.vazio(R.d.info_leiloes)) R.d.info_leiloes = 'Sim';
    if (!D.precisaAnaliseCredito(R.d)) delete R.d.autorizou_consulta;
  };
  const OPC = D.OPCIONAL,
    COD = n => D.MENSAGENS.find(m => m.id === 'Cód. ' + n);
  // Cód. 3 · explicação da compra com até 3 parceiros (aparece ao marcar a opção).
  const mensagemParceria = () =>
    UI.mensagemCadastro({
      titulo: COD(3).titulo,
      codigo: '3',
      texto: COD(3).texto,
      acoesHTML: '<p class="lsm-carta-link"><button type="button" class="link" data-act="inv-sem-parceria">Voltar e escolher outra forma</button></p>',
      depois: () => {
        R.d.parceria_entendida = true;
        delete R.erros.formas_compra;
        salvar();
        LS.render();
      }
    });
  // O aviso mostra o próximo passo da captação antes do envio.
  const mensagemVenda = () =>
    UI.mensagemCadastro({
      titulo: COD(15).titulo,
      codigo: '15',
      texto: 'Após o envio do cadastro, o corretor responsável pela captação entrará em contato para ajudar você a vender seu imóvel.'
    });
  // Precisa vender antes da compra: ao enviar o cadastro, o pedido entra no grid de captação da ADM (lib/api/investidores.js).
  const mensagemVenderAntes = () =>
    UI.mensagemCadastro({
      titulo: COD(15).titulo,
      codigo: '15',
      texto: 'Em breve iremos entrar em contato com você para conhecer o imóvel que precisa vender, combinar uma visita e ajudar na venda antes da sua nova compra.\n\n' +
        'Para isso, é só concluir e enviar o seu cadastro.'
    });
  // Cód. 2 · dados bancários opcionais: pular (finalizar) ou preencher agora.
  const escolherBancarios = opcao => {
    R.d.bancarios_opcao = opcao;
    R.erros = {};
    salvar();
    if (opcao === 'pular') LS.ir('resumo');
    else irEtapa(OPC);
  };
  const botoesCod2 =
    '<button type="button" class="lsm-carta-btn" data-act="inv-bancarios" data-v="preencher">Quero preencher agora</button>' +
    '<p class="lsm-carta-link"><button type="button" class="link" data-act="inv-bancarios" data-v="pular">Continuar sem preencher</button></p>';
  const avisoBancarios = () => ({
      titulo: COD(2).titulo,
      codigo: '2',
      texto: COD(2).texto,
      botao: false,
      acoesHTML: botoesCod2
    });
  // Meus dados: bancários sempre mascarados (LGPD · Setor Financeiro fora de escopo).
  const mascarado = d => ({
    ...d,
    conta: d.conta ? LS.mascarar('conta', d.conta) : d.conta,
    pix: d.pix ? 'Chave cadastrada (mascarada)' : d.pix,
    cpf_cnpj_favorecido: d.cpf_cnpj_favorecido ? LS.mascarar('doc', d.cpf_cnpj_favorecido) : d.cpf_cnpj_favorecido
  });
  C.definir(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).concat(D.aceites));
  C.ligar(
    () => R.d,
    (id, redesenhar) => {
      delete R.erros[id];
      // Trocou entre CPF e CNPJ: o número do outro documento não serve mais.
      if (id === 'titular_tipo' && (LS.dig(R.d.cpf_cnpj_favorecido).length > 11) !== (R.d.titular_tipo === 'CNPJ')) {
        delete R.d.cpf_cnpj_favorecido;
        delete R.erros.cpf_cnpj_favorecido;
      }
      const comParceiros = (R.d.formas_compra || []).includes(D.PARCEIROS);
      if (id === 'formas_compra' && !comParceiros) delete R.d.parceria_entendida; // ao marcar de novo, explica de novo
      sinc();
      salvar();
      if (redesenhar) LS.render();
      if (id === 'formas_compra' && comParceiros && !R.d.parceria_entendida) mensagemParceria();
      if (id === 'imovel_para_venda' && R.d.imovel_para_venda === 'Sim') mensagemVenda();
      if (id === 'vender_antes' && R.d.vender_antes === 'Sim') mensagemVenderAntes();
    }
  );
  const mensagens = r => API.mensagens().filter(m => m.para === 'Investidor' && m.reg === r.id);
  const areaLiberada = r => r && API.grupoCadastro(r) === 'cadastrados';
  const topo = (titulo, rota) => {
    const r = meu();
    const naoLidas = r ? mensagens(r).filter(m => !m.lida).length : 0;
    return UI.topo({
      titulo,
      trilha: 'Rede Love Sale · Investidores de Leilão',
      conta: areaLiberada(r)
        ? UI.menuConta({
            nome: r.d.nome_completo,
            papel: 'Investidor · ' + r.id,
            avisos: naoLidas,
            itens: [
              { act: 'ir', extra: 'data-v="area"', icone: 'pessoa', rotulo: 'Minha área', on: rota === 'area' },
              { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: rota === 'meus-dados' },
              UI.itemNotificacoes(naoLidas, rota)
            ]
          })
        : r
          ? UI.menuAcompanhamento({ nome: r.d.nome_completo, papel: 'Investidor · ' + r.id, naoLidas, rota, area: true })
          : ''
    });
  };
  const pagina = (titulo, miolo, rota = '') => '<div class="principal cheia">' + topo(titulo, rota) + miolo + '</div>';
  const main = h => '<main class="conteudo"><div class="col-main conteudo-centro">' + h + '</div></main>';
  // A etapa opcional só conta como feita depois da escolha do Cód. 2 (pular ou preencher e validar).
  const completa = i => V.completa(i, R.d, API.usado) && (i !== 0 || R.d.aceite_lgpd === true) && (i !== OPC || !!R.d.bancarios_opcao);
  const primeiro = () => {
    const i = D.etapas.findIndex((_, i) => !completa(i));
    return i < 0 ? N - 1 : i;
  };
  const progresso = i =>
    UI.progresso({
      etapas: D.etapas.map((e, k) => ({
        nome: e.nome,
        estado: k === i ? 'atual' : completa(k) ? 'ok' : k > primeiro() ? 'bloq' : '',
        msg: 'Conclua as etapas anteriores.'
      })),
      atual: i,
      pct: Math.min(99, Math.round((D.etapas.filter((_, k) => completa(k)).length / N) * 99))
    });
  const lembreteRascunho = () => {
    if (!R.ultimoAvanco) R.ultimoAvanco = Date.now();
    const dias = Math.floor((Date.now() - R.ultimoAvanco) / 86400000);
    R.lembretes = R.lembretes || [];
    if (dias >= 1 && dias <= 3 && !R.lembretes.includes(dias)) {
      R.lembretes.push(dias);
      salvar();
    }
    return dias >= 1 && dias <= 3
      ? '<div class="aviso"><b>Cód. 6 · Continue seu cadastro</b><br>Seu cadastro está na etapa ' +
          (primeiro() + 1) +
          ' de 5. Faltam ' +
          D.etapas.filter((_, i) => !completa(i)).length +
          ' cadastros. Tudo o que você preencheu está salvo. Lembrete local de demonstração.</div>'
      : '';
  };
  const aceites = lista =>
    C.secao({ titulo: 'CONSENTIMENTO E PROTEÇÃO DE DADOS', sub: 'Leia o termo antes de marcar as autorizações.', campos: lista }, R.d, R.erros);
  const preferencias = r => {
    const receber = r.d.autoriza_oportunidades === true;
    return '<section class="card form"><h2>Preferências</h2>' +
      '<p>Oportunidades por WhatsApp e e-mail ' + (receber ? 'ativadas.' : 'desativadas.') + '</p>' +
      '<button type="button" class="btn contorno" data-act="inv-ofertas" data-v="' + !receber + '">' +
      (receber ? 'Desativar recebimento' : 'Ativar recebimento') + '</button>' +
      (API.podeSolicitarAnalise(r)
        ? '<button type="button" class="btn azul" data-act="inv-solicitar-credito">Solicitar análise de crédito</button>'
        : '') +
      '</section>';
  };
  const irEtapa = i => {
    R.etapa = Math.max(0, Math.min(i, primeiro()));
    R.erros = {};
    salvar();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  };
  // Bancários pulados aparecem como "não informados agora (opcional)".
  const SEM_BANCO = { id: 'bancarios_info', l: 'Dados bancários', tipo: 'texto', span: 3 };
  const resumo = (d, editar) =>
    D.etapas
      .map((e, i) => {
        const pulou = i === OPC && d.bancarios_opcao !== 'preencher';
        return UI.resumoBloco({
          i,
          total: N,
          titulo: e.titulo + (i === OPC ? ' (opcional)' : ''),
          campos: pulou ? [SEM_BANCO] : V.campos(i).filter(f => C.visivel(f, d) && f.resumo !== false),
          d: pulou ? { ...d, bancarios_info: 'Não informados agora (opcional). Você pode informar depois.' } : d,
          ok: editar ? completa(i) : true,
          editar
        });
      })
      .join('');
  const status = r => UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor);
  // Depois do cadastro o investidor acompanha o status, quem o atende e os imóveis que recebeu.
  const AVISO_STATUS = {
    novo: ['Cód. 5 · Contato em até 24 horas', 'Seu perfil foi confirmado. Um especialista da Rede Love Sale vai falar com você pelo WhatsApp em até 24 horas.'],
    atendimento: ['Atendimento em andamento', 'Seu responsável está buscando imóveis para o seu perfil.'],
    aguardando: ['Aguardando imóvel', 'Avisaremos você quando surgir um imóvel compatível com o seu perfil.'],
    compra: ['Compra realizada', 'Sua compra foi concluída. Obrigado por investir com a Rede Love Sale.'],
    inativo: ['Cadastro inativo', 'Fale com o suporte da Rede Love Sale se quiser retomar o atendimento.']
  };
  const analiseCadastro = 'A ADM está verificando seu cadastro. Depois da conferência, seu atendimento seguirá com um especialista em investimentos da Rede Love Sale.';
  const mostrarConclusao = r => UI.confirmacaoCadastro({
    nome: LS.primeiroNome(r.d.nome_completo),
    codigo: r.id,
    etiqueta: 'CADASTRO 100% CONCLUÍDO · CÓD. 4',
    titulo: 'PARABÉNS ❤️',
    texto: 'todo o cadastro de investidor foi concluído com sucesso.',
    avisoTitulo: AVISO_STATUS[r.status][0],
    avisoTexto: AVISO_STATUS[r.status][1]
  });
  const responsavelTxt = r => {
    const tipo = D.tipoResponsavel(r.responsavel);
    return r.responsavel && r.responsavel.tipo !== 'ADM' ? tipo + ' · ' + r.responsavel.nome : tipo;
  };
  const acompanhamento = r => {
    const linha = (rotulo, valor, largo = false) => '<div class="rs-l' + (largo ? ' largo' : '') + '"><small>' + rotulo + '</small>' + valor + '</div>';
    const imoveis = r.oportunidades || [];
    return (
      '<section class="rs-bloco texto-esq"><div class="rs-top"><h3>Acompanhe seu atendimento</h3></div><div class="rs-grade">' +
      linha('Status atual', '<div>' + UI.selo(D.STATUS[r.status].txt, D.STATUS[r.status].cor) + '</div>') +
      linha('Seu responsável', '<b>' + esc(responsavelTxt(r)) + '</b>') +
      linha(
        'Imóveis ofertados (' + imoveis.length + ')',
        imoveis.length
          ? imoveis.map(x => '<b>' + esc([x.codigo, x.tipo, x.cidade, x.valor].join(' · ')) + '</b>').join('')
          : '<b>Nenhum imóvel ofertado ainda.</b>',
        true
      ) +
      '</div></section>'
    );
  };
  function tela(rota) {
    if (!sessao().email) {
      // Entrada aberta pelo site ou por convite (?ref=CRT/LID/ADM): só o código de quem convidou aparece.
      const ent = LS.convite.entrada('investidores', 'INVESTIDORES DE LEILÃO');
      if (rota === 'criar-conta')
        return [
          'criar-conta',
          'Criar conta',
          pagina(
            'Criar conta',
            UI.criarConta({ tag: ent.tag, aviso: ent.aviso, texto: 'Crie sua conta para cadastrar seu perfil de investimento.', erros: erroConta })
          )
        ];
      if (rota === 'entrar') return ['entrar', 'Entrar', pagina('Entrar', UI.entrar({ erro: erroLogin }))];
      return [
        'convite',
        'Convite',
        pagina(
          'Investidores de Leilão',
          UI.boasVindas({
            tag: ent.tag,
            titulo: ent.ref ? ent.titulo : 'Seja bem-vindo à Rede Love Sale!',
            botao: 'INICIAR CADASTRO',
            texto:
              'Olá! Seja bem-vindo à Rede Love Sale. Para encontrarmos o imóvel certo para o seu investimento, complete o cadastro em 5 etapas; leva cerca de 10 minutos.<br><small>Código da mensagem: Cód. 1</small>' +
              ent.selo,
            passos: [
              ['Crie sua conta', 'e preencha as cinco etapas'],
              ['Finalize o cadastro', 'e receba seu protocolo'],
              ['Receba atendimento', 'de um corretor especialista']
            ],
            entrar: 'Se você já tem cadastro,'
          })
        )
      ];
    }
    const r = meu();
    if (r) {
      if (rota === 'ver-cadastro')
        return ['ver-cadastro', 'Meu cadastro', pagina('Meu cadastro', main(status(r) + UI.fichaCadastro({ codigo: r.id, corpo: resumo(mascarado(r.d), false) })), 'area')];
      if (rota === 'mensagens') {
        const itens = mensagens(r);
        if (itens.some(m => !m.lida)) API.marcarLidas(m => m.para === 'Investidor' && m.reg === r.id);
        return [
          'mensagens',
          'Mensagens',
          pagina(
            'Mensagens',
            '<main class="conteudo">' + UI.mensagens({ categorias: ['CADASTRO', 'AVISOS', 'FINANCIAMENTO', 'CAPTAÇÃO'], ativa: categoria, itens }) + '</main>',
            rota
          )
        ];
      }
      if (rota === 'meus-dados')
        return [
          'meus-dados',
          'Meus dados',
          pagina(
            'Meus dados',
            main(
              status(r) +
                '<div class="card form"><h2>Meus dados</h2><p>Somente consulta. Para alterações, fale com o suporte.</p>' +
                resumo(mascarado(r.d), false) +
                '</div>' +
                UI.voltarArea()
            ),
            rota
          )
        ];
      if (rota === 'acompanhar')
        return [
          'acompanhar',
          'Acompanhar cadastro',
          pagina(
            'Acompanhar cadastro',
            main(
              '<div class="prog"><b>' + N + ' de ' + N + ' etapas</b><span>100% preenchido</span></div>' +
                '<div class="barra"><i style="width:100%"></i></div>' + acompanhamento(r) +
                '<div class="rs-fim"><button class="btn contorno" data-act="ir" data-v="meus-dados">Ver cadastro enviado</button></div>'
            ),
            rota
          )
        ];
      return [
        'area',
        'Minha área',
        pagina(
          'Minha área',
          UI.areaTrabalho({
            usuario: r.d.nome_completo,
            cargo: 'Investidor de leilão',
            aviso: r.status === 'novo' ? UI.cadastroEmAnalise({ codigo: r.id, texto: analiseCadastro }) : '',
            conteudo: status(r) +
              acompanhamento(r) +
              preferencias(r) +
              '<div class="gpad"><div class="gpad-t">MEU CADASTRO · ' +
              esc(r.id) +
              '</div><table class="gadv"><thead><tr><th>Investidor</th><th>Cidades</th><th>Finalidade</th><th>Compra</th><th>Atendimento</th>' +
              '<th>Status</th><th>Ações</th></tr></thead><tbody><tr>' +
              UI.cel(esc(r.d.nome_completo), esc(LS.mascarar('tel', r.d.whatsapp))) +
              UI.cel(esc(D.regioesCompra(r.d).join(', '))) +
              UI.cel(esc((r.d.finalidades || []).join(', '))) +
              UI.cel(esc((r.d.formas_compra || []).join(', ')), esc(r.d.valor_dinheiro)) +
              UI.cel(esc(responsavelTxt(r)), esc(AVISO_STATUS[r.status][0])) +
              '<td>' +
              UI.selo(D.STATUS[r.status].txt, D.STATUS[r.status].cor) +
              '</td><td class="acoes">' +
              UI.gb({ ico: '📂', txt: 'Abrir', act: 'ir-dados', prim: true }) +
              '</td></tr></tbody></table></div>'
          }),
          'area'
        )
      ];
    }
    sinc();
    if (rota === 'resumo' && D.etapas.every((_, i) => completa(i)))
      return [
        'resumo',
        'Resumo do cadastro',
        pagina(
          'Resumo do cadastro',
          main(
            progresso(N - 1) +
              '<div class="card form"><div class="form-top"><div><h2>Confira seus dados</h2><p>Revise os cadastros e confirme as autorizações.</p></div></div>' +
              UI.concluirTopo({ act: 'enviar-cadastro', termos: aceites(D.aceites) }) +
              resumo(R.d, true) +
              '<div class="rodape"><span class="salvo">Rascunho salvo automaticamente</span><button class="btn verm grande rs-enviar" data-act="enviar-cadastro">ENVIAR CADASTRO</button></div>' +
              UI.guiaResumo({ botao: 'ENVIAR CADASTRO' }) +
              '</div>'
          )
        )
      ];
    const idx = D.etapas.findIndex(e => rota === 'cadastro/' + e.slug);
    R.etapa = Math.min(idx < 0 ? R.etapa : idx, primeiro());
    salvar();
    const e = D.etapas[R.etapa];
    if (R.etapa === OPC && R.d.bancarios_opcao !== 'preencher')
      return [
        'cadastro-bancarios-escolha',
        'Dados bancários (opcional)',
        UI.paginaMensagemCadastro(avisoBancarios())
      ];
    return [
      'cadastro-' + e.slug,
      e.titulo,
      pagina(
        'Cadastro de investidor',
        main(
          progresso(R.etapa) +
            lembreteRascunho() +
            UI.formEtapa({
              n: R.etapa + 1,
              total: N,
              titulo: e.titulo,
              nErros: Object.keys(R.erros).length,
              voltar: R.etapa > 0,
              avancar: R.volta || R.etapa === N - 1 ? 'Salvar e ver resumo' : 'Salvar e continuar →',
              corpo:
                C.secoesVisiveis(e.secoes, R.d).map(s => C.secao(s, R.d, R.erros)).join('') +
                (R.etapa === OPC
                  ? '<p class="aviso">Prefere deixar para depois? <button type="button" class="link" data-act="inv-bancarios" data-v="pular">' +
                    'Pular os dados bancários e finalizar</button></p>'
                  : '')
            })
        )
      )
    ];
  }
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('ir-dados', () => LS.ir('meus-dados'));
  LS.acao('voltar', () => LS.ir('area'));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim().toLowerCase(),
      s1 = document.getElementById('c_senha').value,
      s2 = document.getElementById('c_senha2').value;
    erroConta = {};
    if (!LS.valido.email(email) || await API.verificarEmailCadastro(email)) erroConta.c_email = 'Informe um e-mail válido ainda não cadastrado.';
    if (s1.length < 8) erroConta.c_senha = 'Use pelo menos 8 caracteres.';
    if (s1 !== s2) erroConta.c_senha2 = 'As senhas precisam ser iguais.';
    if (Object.keys(erroConta).length) {
      LS.render();
      document.getElementById('c_email').value = email;
      return;
    }
    await API.criarConta(email, s1);
    st.gravar('sessao', { email });
    R = novo();
    LS.convite.aplicar(R.d, 'investidores', 'origem');
    salvar();
    LS.ir('cadastro/basico');
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim().toLowerCase(),
      senha = document.getElementById('l_senha').value,
      ret = await API.entrar(email, senha);
    if (!ret.ok) {
      erroLogin = ret.erro;
      LS.render();
      return;
    }
    const reg = API.lista().find(r => r.d.email === email);
    st.gravar('sessao', { email, reg: reg?.id });
    R = rascunhos()[email] || novo();
    LS.ir(reg ? 'area' : 'cadastro/' + D.etapas[R.etapa].slug);
  });
  LS.acao('sair', () => {
    salvar();
    st.gravar('sessao', {});
    R = novo();
    LS.ir('convite');
  });
  LS.acao('etapa', el => irEtapa(+el.dataset.i));
  LS.acao('voltar-etapa', () => irEtapa(R.etapa - 1));
  LS.acao('avancar', async () => {
    sinc();
    R.erros = V.etapa(R.etapa, R.d, API.usado);
    if (R.etapa === 0) Object.assign(R.erros, LS.sincroniaCadastros?.disponivel()
      ? await API.verificarContato(R.d)
      : API.errosContato(R.d));
    if (R.etapa === 0 && !R.d.aceite_lgpd) R.erros.aceite_lgpd = 'Marque para continuar.';
    salvar();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    R.ultimoAvanco = Date.now();
    R.lembretes = [];
    if (R.etapa === 1 && R.d.cidades_compra === undefined && LS.vazio(R.d.cidades_compra_outras))
      R.d.cidades_compra = D.cidadesSugeridas(R.d);
    salvar();
    if (R.volta || R.etapa === N - 1) {
      R.volta = false;
      salvar();
      LS.ir('resumo');
    } else if (R.etapa === OPC - 1) {
      // Depois do Financeiro: Cód. 2 (bancários opcionais) antes da última etapa.
      if (R.d.bancarios_opcao === 'preencher') irEtapa(OPC);
      else if (R.d.bancarios_opcao === 'pular') LS.ir('resumo');
      else UI.mensagemCadastro(avisoBancarios());
    } else if (R.etapa === 0 && !meu()) {
      // Fim do Cadastro Básico: mensagem padrão + coração do fundador (uma vez), depois a etapa seguinte.
      LS.cadastroBasico.boasVindas({ R, salvar, papel: 'investidor', depois: () => irEtapa(1) });
    } else irEtapa(R.etapa + 1);
  });
  LS.acao('inv-bancarios', el => {
    const escolher = () => escolherBancarios(el.dataset.v);
    if (!UI.continuarMensagemCadastro(escolher)) escolher();
  });
  LS.acao('inv-sem-parceria', () => UI.continuarMensagemCadastro(() => {
    R.d.formas_compra = (R.d.formas_compra || []).filter(f => f !== D.PARCEIROS);
    salvar();
    LS.render();
  }));
  LS.acao('inv-ofertas', el => {
    const r = meu();
    if (!r || !['true', 'false'].includes(el.dataset.v)) return;
    const ret = API.acoes.preferenciaOportunidades(r.id, el.dataset.v === 'true');
    if (!ret.ok) return LS.toast(ret.erro);
    LS.render();
  });
  LS.acao('inv-solicitar-credito', () => {
    const r = meu();
    if (!API.podeSolicitarAnalise(r)) return;
    UI.mensagemCadastro({
      titulo: 'Solicitar análise de crédito',
      texto: 'Ao autorizar, você permite que a Rede Love Sale envie seu nome e CPF ao correspondente bancário para análise de crédito.',
      botao: 'Autorizar e solicitar análise',
      acoesHTML: '<p class="lsm-carta-link"><button type="button" class="link" data-act="inv-cancelar-credito">Voltar para a área de trabalho</button></p>',
      depois: () => {
        const ret = API.acoes.solicitarAnaliseCredito(r.id);
        LS.render();
        LS.toast(ret.ok ? 'Pré-análise solicitada.' : ret.erro);
      }
    });
  });
  LS.acao('inv-cancelar-credito', () => UI.continuarMensagemCadastro(() => LS.render()));
  LS.acao('rs-editar', el => {
    R.volta = true;
    irEtapa(+el.dataset.i);
  });
  LS.acao('ler-termo', () => {
    if (!LS.termos.abrir('investidores', 'lgpd')) LS.modal({ titulo: 'Termo LGPD – demonstração', largo: true, corpo: T.html(R.d) });
  });
  LS.acao('enviar-cadastro', () => {
    sinc();
    const falta = D.etapas.findIndex((_, i) => !completa(i));
    if (falta >= 0) {
      irEtapa(falta);
      return;
    }
    R.erros = V.aceites(R.d);
    if (Object.keys(R.erros).length) {
      LS.render();
      return;
    }
    const ret = API.acoes.enviarCadastro(R.d);
    if (!ret.ok) {
      LS.toast(ret.erro);
      return;
    }
    st.gravar('sessao', { email: sessao().email, reg: ret.id });
    R = novo();
    salvar();
    LS.ir('area', () => mostrarConclusao(meu()));
  });
  LS.acao('msg-cat', el => {
    categoria = el.dataset.v;
    LS.render();
  });
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Investidores de Leilão · texto provisório', secoes: D.TUTORIAL }));
  function preencher() {
    if (!window.LS_PROTOTIPO) return;
    if (LS.rota() === 'criar-conta') {
      for (const [id, v] of [
        ['c_email', 'investidor-teste-' + Date.now() + '@example.invalid'],
        ['c_senha', 'ExemploTeste123!'],
        ['c_senha2', 'ExemploTeste123!']
      ]) {
        const el = document.getElementById(id);
        if (el && !el.value) el.value = v;
      }
      return;
    }
    if (meu()) return;
    const ex = API.exemplo(1);
    ex.whatsapp = API.whatsappTeste();
    ex.nome_completo = API.nomeTeste();
    let n = 0;
    do {
      ex.cpf = LS.cpfTeste(871235000 + n++);
    } while (API.usado(LS.dig(ex.cpf)));
    for (const f of LS.rota() === 'resumo' ? D.aceites : V.campos(R.etapa)) {
      if (!C.precisaPreencher(f, R.d) || C.travado(f, R.d) || !C.visivel(f, R.d)) continue;
      if (f.id === 'favorecido' || f.id === 'nome_completo') R.d[f.id] = C.completarNome(R.d[f.id], f.id === 'favorecido' ? R.d.nome_completo : ex.nome_completo);
      else if (f.id === 'cpf_cnpj_favorecido' && R.d.titular_tipo === 'CNPJ') R.d[f.id] = '11.222.333/0001-81';
      else if (f.req !== false && ex[f.id] !== undefined) R.d[f.id] = ex[f.id];
      else if (f.req !== false && f.tipo !== 'info') R.d[f.id] = C.valorPadrao(f, R.d);
    }
    sinc();
    R.erros = {};
    salvar();
    LS.render();
    LS.toast('Campos vazios preenchidos com dados fictícios. Confira antes de continuar.');
  }
  LS.app = {
    modulo: MOD,
    render(rota) {
      const [id, nome, html] = tela(rota);
      this._tela = { id, nome };
      return html;
    },
    tela() {
      return this._tela || { id: 'inicio', nome: 'Início' };
    },
    podeReiniciar: () => !!sessao().email || LS.rota() === 'criar-conta',
    podePreencher: () => LS.rota() === 'criar-conta' || (!!sessao().email && !meu()),
    preencher,
    reiniciar() {
      salvar();
      st.gravar('sessao', {});
      R = novo();
      LS.ir('convite');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens, naArea: true });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
