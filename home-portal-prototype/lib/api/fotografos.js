/* Fotógrafos · camada de dados do PROTÓTIPO (equivale a lib/api/fotografos.ts).
   Usa a base do kit (LS.criarApi). Dados fictícios. No sistema real: API + backend (senha só no servidor). */
window.ApiFotografos = (() => {
  'use strict';
  const D = () => window.FotografosDados;
  const ST = () => D().ST;
  const ADM = 'Armando (ADM)';

  // ---------- cadastros de exemplo (nomes e dados fictícios; e-mails @example.invalid) ----------
  const completo = (n, nome, servicos, cidades, extra = {}) => {
    const tem = s => servicos.includes(s),
      cpf = LS.cpfTeste(318450000 + n);
    const op = id =>
      D()
        .etapas.flatMap(e => e.secoes.flatMap(s => s.campos))
        .find(c => c.id === id)
        .opcoes.slice();
    const precos = [
      {
        tipo: 'kit',
        fotos: tem('Fotografia') ? 'R$ 250,00' : '',
        video: tem('Vídeo') ? 'R$ 500,00' : '',
        drone: tem('Drone') ? 'R$ 350,00' : '',
        combo: servicos.length === 3 ? 'R$ 1.000,00' : ''
      },
      // Imóveis com 1, 2 e 3 dormitórios (preço do imóvel inteiro); a linha (X) dormitórios fica opcional.
      ...[1, 2, 3].map(q => ({
        tipo: 'd' + q,
        fotos: tem('Fotografia') ? LS.mascara('moeda', String((250 + q * 100) * 100)) : '',
        video: tem('Vídeo') ? LS.mascara('moeda', String((500 + q * 150) * 100)) : '',
        drone: tem('Drone') ? LS.mascara('moeda', String((350 + q * 100) * 100)) : '',
        combo: servicos.length === 3 ? LS.mascara('moeda', String((1000 + q * 250) * 100)) : ''
      })),
      { tipo: 'dx', quartos: '', fotos: '', video: '', drone: '', combo: '' }
    ];
    const email = LS.primeiroNome(nome).toLowerCase() + '.foto@example.invalid';
    return {
      nome_completo: nome,
      data_nascimento: 10 + n + '/0' + (1 + (n % 9)) + '/19' + (80 + n),
      estado_civil: ['Solteiro(a)', 'Casado(a)', 'União estável'][n % 3],
      nacionalidade: 'Brasileira',
      tipo_pessoa: 'Pessoa física (CPF)',
      cpf_cnpj: cpf,
      whatsapp: '(' + (n > 5 && n % 2 ? 11 : 13) + ') 9' + (5100 + n * 211) + '-' + (2200 + n * 177),
      email,
      foto_perfil: 'foto_perfil.jpg',
      origem_cadastro: n % 2 ? 'Google' : LS.cadastroBasico.INDICADO_CORRETOR,
      corretor_indicacao: n % 2 ? '' : D().CORRETORES[n],
      horario_contato: 'Manhã',
      aceite_lgpd: true,
      autoriza_consulta_spc: true,
      aceite_whatsapp: true,
      cep: '11060-' + String(n).padStart(3, '0'),
      logradouro: ['Av. Ana Costa', 'Rua Frei Gaspar', 'Av. Presidente Wilson', 'Rua Goiás', 'Rua Azevedo Sodré'][n % 5],
      numero: String(100 + n * 13),
      complemento: '',
      bairro: ['Gonzaga', 'Centro', 'Itararé', 'Pompeia', 'Boqueirão'][n % 5],
      cidade: cidades[0],
      estado: 'SP',
      comprovante_residencia: 'conta_luz.pdf',
      tem_estudio: n % 2 ? 'Não' : 'Sim',
      estudio_endereco: n % 2 ? '' : 'Rua das Palmeiras, 120, Santos/SP',
      ponto_referencia: 'Perto da praça central',
      banco: D().BANCOS[n % D().BANCOS.length],
      agencia: String(1000 + n * 37),
      numero_conta: 20000 + n * 911 + '-' + (n % 9),
      tipo_conta: 'Corrente',
      favorecido_nome: nome,
      favorecido_cpf_cnpj: cpf,
      tipo_chave_pix: 'E-mail',
      chave_pix: email,
      aceite_banco: op('aceite_banco'),
      emite_nota_fiscal: n % 2 ? 'Sim' : 'Não',
      tipo_empresa: n % 2 ? 'MEI' : '',
      servicos,
      nivel_fotografia: tem('Fotografia') ? 'Profissional' : '',
      nivel_video: tem('Vídeo') ? 'Intermediário' : '',
      nivel_drone: tem('Drone') ? 'Intermediário' : '',
      equipamentos: 'Câmera full frame, lentes 16-35 mm e 24-70 mm, tripé, flash' + (tem('Drone') ? ', drone' : ''),
      drone_sisant: tem('Drone') ? 'Sim' : '',
      numero_sisant: tem('Drone') ? 'PP-' + (554100 + n) : '',
      certificado_sisant: tem('Drone') ? 'certificado_sisant.pdf' : '',
      aceite_drone: tem('Drone') ? op('aceite_drone') : [],
      edicao_inclusa: 'Sim',
      faz_tour_360: n % 2 ? 'Não' : 'Sim',
      portfolio: ['apto_sala.jpg', 'apto_cozinha.jpg', 'casa_fachada.jpg', 'casa_piscina.jpg'].slice(0, 2 + (n % 3)),
      estado_atuacao: 'SP',
      cidades_atuacao: cidades,
      distancia_maxima_km: '30 km',
      cobra_deslocamento: 'Não',
      dias_disponiveis: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
      horarios_disponiveis: ['Manhã', 'Fim de tarde (luz natural)'],
      atende_urgencia: 'Sim',
      precos_categorias: precos,
      prazo_entrega_dias: '3 dias',
      aceita_indicacoes: 'Sim',
      aceita_taxa_10: 'Sim',
      aceites_contrato: op('aceites_contrato'),
      documento_identidade: 'rg_frente_verso.pdf',
      autoriza_uso_portfolio: 'Sim',
      canal_pedidos: 'App',
      selfie_documento: 'selfie_documento.jpg',
      ...extra
    };
  };
  // Exemplo de quem enviou o cadastro e deixou a conta para depois.
  const SEM_CONTA = { banco: '', agencia: '', numero_conta: '', tipo_conta: '', favorecido_nome: '', favorecido_cpf_cnpj: '', tipo_chave_pix: '', chave_pix: '', aceite_banco: [] };
  const SEMENTE = () => {
    const S = ST();
    const r = (n, data, status, d, extra = {}) => {
      d.contrato_em = data + ' 10:00';
      d.contrato_versao = '1.0';
      d.contrato_texto = window.FotografosContrato.clausulas(d, d.contrato_versao);
      const registro = {
        id: 'FOT-' + String(n).padStart(4, '0'),
        status,
        criado: data,
        pct: 100,
        exemplo: true,
        contrato: { em: d.contrato_em, versao: '1.0' },
        d,
        hist: [[d.contrato_em, 'Contrato aceito e cadastro enviado · ' + S.AGUARD]],
        ...extra
      };
      const evento = extra.decisao || extra.correcao || extra.parecerLider || extra.encaminhamento;
      if (![S.AGUARD, S.PEND].includes(status)) {
        registro.docsPor = ADM;
        registro.docsEm = data + ' 11:15';
        registro.docs = Object.fromEntries(acoes.docsEnviados(registro).map(doc => [doc.id, { st: 'ok', motivo: '' }]));
        registro.hist.push([registro.docsEm, 'ADM · documentos conferidos, todos corretos']);
      }
      if (evento) registro.hist.push([evento.em, status + ' · ' + (evento.motivo || registro.lider)]);
      return registro;
    };
    const por = (motivo, em, autor = ADM) => ({ motivo, por: autor, em });
    const falta = 'A identificação está ilegível. Envie outra imagem com frente e verso.';
    const sugestao = 'O portfólio apresentado não demonstra experiência com fotografia imobiliária.';
    const recusa = 'O portfólio não atende aos requisitos de fotografia imobiliária.';
    const inativo = 'A profissional solicitou a suspensão dos atendimentos na região.';
    return [
      r(5, '04/12/2026', S.AGUARD, completo(5, 'Camila Rocha Nunes', ['Fotografia', 'Vídeo', 'Drone'], ['Santos', 'São Vicente', 'Guarujá']), { novo: true }),
      r(
        4,
        '01/12/2026',
        S.AGUARD,
        completo(4, 'Rafael Torres Lima', ['Fotografia', 'Drone'], ['São Vicente', 'Praia Grande'], {
          drone_sisant: 'Não',
          numero_sisant: '',
          certificado_sisant: ''
        })
      ),
      r(3, '29/11/2026', S.PEND, completo(3, 'Juliana Alves Prado', ['Fotografia', 'Vídeo'], ['Santos']), {
        falta,
        blocos: [6],
        correcao: por(falta, '29/11/2026 14:25'),
        docs: { documento_identidade: { st: 'erro', motivo: falta } }
      }),
      r(6, '05/12/2026', S.ANALISE, completo(6, 'Lívia Martins Pires', ['Fotografia', 'Vídeo'], ['Praia Grande', 'Mongaguá'], SEM_CONTA)),
      r(7, '04/12/2026', S.ANALISE, completo(7, 'André Moraes Faria', ['Fotografia', 'Drone'], ['Santos', 'Cubatão'])),
      r(8, '03/12/2026', S.ANALISE, completo(8, 'Nicole Leite Campos', ['Fotografia'], ['Santos']), {
        lider: 'Luciana Prado Martins',
        lider_id: 'LID-0006',
        recusaLider: sugestao,
        parecerLider: por(sugestao, '04/12/2026 16:20', 'Líder Luciana Prado Martins')
      }),
      r(2, '28/11/2026', S.LIDER, completo(2, 'Bruno Costa Ramos', ['Fotografia', 'Vídeo', 'Drone'], ['Guarujá', 'Bertioga', 'Santos']), {
        lider: 'Marcelo Tavares Lima',
        lider_id: 'LID-0001',
        encaminhamento: por('', '28/11/2026 14:30')
      }),
      r(9, '02/12/2026', S.LIDER, completo(9, 'Eduardo Barros Veiga', ['Fotografia', 'Vídeo'], ['São Vicente', 'Santos']), {
        lider: 'Renata Lopes Andrade',
        lider_id: 'LID-0002',
        encaminhamento: por('', '03/12/2026 09:45')
      }),
      r(1, '20/11/2026', S.ATIVO, completo(1, 'Marcelo Dias Souza', ['Fotografia'], ['Cubatão']), { aprovado: true, desde: '21/11/2026' }),
      r(10, '25/11/2026', S.ATIVO, completo(10, 'Isabela Castro Fontes', ['Fotografia', 'Vídeo'], ['Guarujá', 'Bertioga']), {
        aprovado: true,
        desde: '26/11/2026'
      }),
      r(11, '26/11/2026', S.ATIVO, completo(11, 'Renato Duarte Sales', ['Fotografia', 'Drone'], ['Praia Grande', 'Itanhaém']), {
        aprovado: true,
        desde: '27/11/2026'
      }),
      r(12, '24/11/2026', S.REC, completo(12, 'Henrique Reis Tavares', ['Fotografia'], ['Santos']), {
        motivo: recusa,
        decisao: por(recusa, '25/11/2026 15:10')
      }),
      r(13, '22/11/2026', S.INATIVO, completo(13, 'Patrícia Neves Vidal', ['Fotografia', 'Vídeo'], ['Bertioga']), {
        motivo: inativo,
        decisao: por(inativo, '27/11/2026 10:40')
      })
    ];
  };
  const B = LS.criarApi({ ns: 'ls-fotografos-v1', prefixo: LS.modulos.obter('fotografos').sigla, semente: SEMENTE ,
    inicio: { dono: 'fotografo', etapas: () => D().etapas } });

  // Troca só exemplos antigos intactos e respeita códigos já usados por cadastros manuais.
  function migrarSemente() {
    if (B.st.ler('esteiraAdm', false)) return;
    const atuais = B.st.ler('cadastros', null);
    if (atuais) {
      const exemplos = SEMENTE();
      let maior = Math.max(B.st.ler('seq', 0), ...atuais.concat(exemplos).map(r => Number(r.id.split('-')[1])));
      for (const novo of exemplos) {
        const indice = atuais.findIndex(r => r.d.email === novo.d.email && r.d.cpf_cnpj === novo.d.cpf_cnpj);
        if (indice >= 0) {
          const antigo = atuais[indice];
          if (antigo.id === novo.id && antigo.hist?.length === 1 && !antigo.exemplo && antigo.status === novo.status) atuais[indice] = novo;
          continue;
        }
        const ocupado = atuais.some(r => r.id === novo.id) || Number(novo.id.split('-')[1]) <= B.st.ler('seq', 0);
        if (ocupado) novo.id = 'FOT-' + String(++maior).padStart(4, '0');
        atuais.push(novo);
      }
      B.gravarLista(atuais);
    }
    B.st.gravar('esteiraAdm', true);
  }

  // Os exemplos antigos citavam líderes inexistentes: passam para os líderes reais da semente (só registros de demonstração).
  function migrarLideres() {
    const novos = { 'Carla Menezes': 'FOT-0008', 'Marcos Silva': 'FOT-0002', 'Diego Ramos': 'FOT-0009' };
    const registros = B.lista();
    const antigos = registros.filter(r => r.exemplo && !r.lider_id && Object.hasOwn(novos, r.lider));
    if (!antigos.length) return;
    const exemplos = SEMENTE();
    for (const r of antigos) {
      const { lider, lider_id } = exemplos.find(x => x.id === novos[r.lider]);
      if (r.parecerLider) r.parecerLider.por = 'Líder ' + lider;
      Object.assign(r, { lider, lider_id });
    }
    B.gravarLista(registros);
  }

  // Líderes reais (VERIFICADOS ou ATIVOS) do módulo Líderes de Vendas. Só existem nas páginas que carregam ApiLideres (ADM).
  const lideres = () => window.ApiLideres?.comoCorretor() || [];

  // CPF/CNPJ repetido em outro cadastro (menos o próprio e os recusados)
  const usado = (doc, menosId) => !!doc && B.lista().some(r => r.id !== menosId && r.status !== ST().REC && LS.dig(r.d.cpf_cnpj) === doc);
  const emailUsado = (email, menosId) => !!email && B.lista().some(r => r.id !== menosId && String(r.d.email).toLowerCase() === String(email).toLowerCase());
  const servTxt = d => (d.servicos || []).map(s => (s === 'Fotografia' ? 'Foto' : s)).join(' · ');
  const vars = (r, mais = {}) => {
    const d = (r && r.d) || {},
      dt = new Date();
    return {
      nome: d.nome_completo || '',
      primeiro: LS.primeiroNome(d.nome_completo),
      cod: r ? r.id || '' : '',
      email: d.email || '',
      servicos: servTxt(d) || '—',
      cidades: (d.cidades_atuacao || []).join(', ') || '—',
      estado: d.estado_atuacao || '',
      prazo: String(d.prazo_entrega_dias || '').replace(/\D.*$/, '') || '—',
      lider: (r && r.lider) || '',
      data: dt.toLocaleDateString('pt-BR'),
      hora: dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      ...mais
    };
  };
  // registra a mensagem padrão já preenchida e devolve para mostrar na tela
  // destinos: códigos de quem recebe quando a mensagem é para outra role (líder ou corretores).
  function enviar(cod, r, mais = {}, para = '', destinos = null, evento = '') {
    const m = D().MENSAGENS.find(x => x.id === cod);
    if (!m) return null;
    const v = vars(r, mais);
    return B.registrarMensagem({
      cod,
      tag: m.tag,
      titulo: B.preencher(m.titulo, v),
      texto: B.preencher(m.texto, v),
      destaque: B.preencher(m.destaque || '', v),
      para: para || m.para,
      reg: r && r.id ? r.id : '',
      ...(destinos ? { destinos } : {}),
      ...(evento ? { evento } : {})
    });
  }
  // LS-0319: corretores ativos das cidades onde o fotógrafo atende.
  const corretoresDasCidades = r => {
    const cidades = r.d.cidades_atuacao || [];
    return (window.ApiCorretores?.lista() || []).filter(c => c.status === 'ativo' &&
      (cidades.includes(D().TODAS_CIDADES) ? c.d.estado_desejado === r.d.estado_atuacao : cidades.includes(c.d.cidade_desejada))).map(c => c.id);
  };
  // "22/12/2026 10:30" ou "22/12/2026" → milissegundos.
  const emMs = texto => {
    const m = /(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{2}):(\d{2}))?/.exec(String(texto || ''));
    return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime() : 0;
  };
  const nomesEtapas = idx => idx.map(i => D().etapas[i].titulo).join(', ');

  // ================= REGRAS: ações que mudam o cadastro =================
  // Usadas pela visão do usuário (módulo), pela visão de administrador (dashboard-adm) e pelas simulações do protótipo.
  // Cada ação grava status + histórico e dispara a mensagem padrão do documento. Devolve a mensagem do fotógrafo, quando houver.
  // No sistema real, cada uma vira um endpoint do backend.
  const mudar = (id, status, obs, fn) =>
    B.atualizar(id, x => {
      x.status = status;
      if (fn) fn(x);
      B.historico(x, status + (obs ? ' · ' + obs : ''));
    });
  const daAdm = r => !!r && [ST().AGUARD, ST().ANALISE].includes(r.status);
  const doLider = (r, quem) => r?.status === ST().LIDER && r.lider && quem === 'Líder ' + r.lider;
  const droneSemSisant = d => window.ValidacaoFotografos.droneSemSisant(d) || ((d.servicos || []).includes('Drone') && !d.certificado_sisant);
  const estacao = r => {
    if (r.status === ST().LIDER) return 'g3';
    if (r.status === ST().PEND) return 'g1';
    if (daAdm(r)) return acoes.documentosOk(r) ? 'g2' : 'g1';
    return '';
  };
  const parecer = (por, motivo = '') => ({ por, em: LS.agora(), motivo });
  const erro = erro => ({ erro });
  // Conta deixada para depois do envio.
  const bloqueioConta = r => D().CONTA.bloqueio(r.d, [...D().EM_ANALISE, ST().ATIVO].includes(r.status));
  const acoes = {
    // --- fotógrafo ---
    jaCadastrado: d => enviar('LS-0301', { d }),
    semSisant: d => enviar('LS-0302', { d }),
    naoInteresse: d => enviar('LS-0304', { d }),
    enviarCadastro(d) {
      const contato = B.erroContato(d);
      if (contato) return erro(contato);
      if (Object.keys(window.ValidacaoFotografos?.aceites(d) || {}).length) return erro('Marque os termos obrigatórios do resumo.');
      d = LS.aceitesResumo.gravar(D().aceites, d);
      const id = B.codigoDoCadastro(d.email),
        l = B.lista();
      l.unshift({
        id,
        d: JSON.parse(JSON.stringify(d)),
        status: ST().AGUARD,
        criado: LS.hoje(),
        pct: 100,
        novo: true,
        contrato: { em: d.contrato_em, versao: d.contrato_versao },
        hist: [[LS.agora(), 'Contrato aceito e cadastro enviado · ' + ST().AGUARD]]
      });
      B.gravarLista(l);
      enviar('LS-0308', B.obter(id));
      const m = enviar('LS-0307', B.obter(id));
      return { id, m };
    },
    reenviarCorrecao(id, d) {
      const contato = B.erroContato(d, id);
      if (contato) return erro(contato);
      const r = B.obter(id);
      if (r?.status !== ST().PEND) return erro('Este cadastro não tem correção pendente.');
      const campos = nomesEtapas(r.blocos || []) || 'cadastro';
      mudar(id, ST().ANALISE, 'fotógrafo corrigiu e reenviou', x => {
        x.d = JSON.parse(JSON.stringify(d));
        x.contrato = { em: d.contrato_em, versao: d.contrato_versao };
        x.falta = '';
        x.blocos = [];
        x.docs = {};
        delete x.docsPor;
        delete x.docsEm;
      });
      return enviar('LS-0314', B.obter(id), { campos });
    },
    // --- ADM e líder ---
    abrir(id) {
      if (B.obter(id)?.status === ST().AGUARD)
        mudar(id, ST().ANALISE, 'cadastro aberto pela ADM', x => {
          x.novo = false;
        });
    },
    enviarLider(id, liderId, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (!daAdm(r) || !acoes.documentosOk(r)) return erro('Confira os documentos antes de enviar ao líder.');
      const escolhido = lideres().find(l => l.id === liderId);
      if (!escolhido) return erro('Escolha um líder verificado ou ativo.');
      const lider = escolhido.nome;
      mudar(id, ST().LIDER, quem + ' · enviado para ' + lider + ' (' + liderId + ')', x => {
        x.lider = lider;
        x.lider_id = liderId;
        x.encaminhamento = parecer(quem);
        x.recusaLider = '';
        x.novo = false;
      });
      return enviar('LS-0310', B.obter(id), { lider }, 'líder', [liderId]);
    },
    pedirCorrecao(id, etapas, motivo, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (!daAdm(r) && !doLider(r, quem)) return erro('O cadastro não está disponível para pedir ajuste.');
      motivo = String(motivo || '').trim();
      if (!motivo || !etapas?.length || !etapas.every(i => Number.isInteger(i) && i >= 0 && i < D().ANEXOS_I)) {
        return erro('Informe o motivo e marque as etapas a corrigir.');
      }
      mudar(id, ST().PEND, quem + ' · ' + motivo, x => {
        x.falta = motivo;
        x.blocos = [...new Set(etapas)].sort((a, b) => a - b);
        x.correcao = parecer(quem, motivo);
        x.recusaLider = '';
        x.novo = false;
      });
      return enviar('LS-0312', B.obter(id), { motivo, campos: nomesEtapas(etapas) });
    },
    aprovar(id, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (!daAdm(r) && !doLider(r, quem)) return erro('O cadastro não está disponível para aprovação.');
      if (!acoes.documentosOk(r)) return erro('Confira todos os documentos e o portfólio antes de aprovar.');
      if (!r.contrato) return erro('O fotógrafo ainda precisa aceitar o contrato.');
      mudar(id, ST().ATIVO, quem + ' · cadastro aprovado', x => {
        x.aprovado = true;
        x.desde = LS.hoje();
        x.falta = '';
        x.blocos = [];
        x.recusaLider = '';
        x.novo = false;
      });
      const aprovado = B.obter(id);
      enviar('LS-0318', aprovado, { aprovado_por: quem });
      enviar('LS-0319', aprovado, {}, 'corretor', corretoresDasCidades(aprovado));
      return enviar('LS-0317', aprovado);
    },
    // Depois do envio nada muda pela área. Só entra a conta que a pessoa deixou para depois, uma vez (28/12/2026).
    cadastrarConta(id, d) {
      const r = B.obter(id);
      const motivo = r ? bloqueioConta(r) : 'Cadastro não encontrado.';
      if (motivo) return { ok: false, ...erro(motivo) };
      if (Object.keys(window.ValidacaoFotografos.conta(d)).length) return { ok: false, ...erro('Complete os campos antes de salvar.') };
      const cadastro = B.atualizar(id, x => {
        D().CONTA.copiar(d, x.d);
        B.historico(x, 'fotógrafo cadastrou a conta bancária depois do envio');
      });
      return { ok: true, cadastro };
    },
    recusar(id, motivo, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (!daAdm(r) && r?.status !== ST().PEND) return erro('O cadastro não está disponível para recusa pela ADM.');
      motivo = String(motivo || '').trim();
      if (motivo.length < 10) return erro('Escreva o motivo com pelo menos 10 caracteres.');
      mudar(id, ST().REC, quem + ' · ' + motivo, x => {
        x.motivo = motivo;
        x.decisao = parecer(quem, motivo);
        x.recusaLider = '';
        x.novo = false;
      });
      return enviar('LS-0316', B.obter(id), { motivo });
    },
    retomarDaLideranca(id, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (r?.status !== ST().LIDER) return erro('Este cadastro não está com o líder da região.');
      const anterior = r.lider || 'líder';
      mudar(id, ST().ANALISE, quem + ' · retomado do líder ' + anterior, x => {
        x.lider = '';
        x.lider_id = '';
        x.recusaLider = '';
        x.novo = false;
      });
      return B.obter(id);
    },
    inativar(id, motivo, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (r?.status !== ST().ATIVO) return erro('Só é possível inativar um fotógrafo ativo.');
      motivo = String(motivo || '').trim();
      if (motivo.length < 10) return erro('Escreva o motivo com pelo menos 10 caracteres.');
      mudar(id, ST().INATIVO, quem + ' · inativado: ' + motivo, x => {
        x.motivo = motivo;
        x.decisao = parecer(quem, motivo);
      });
      return B.obter(id);
    },
    reativar(id, motivo, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (r?.status !== ST().INATIVO) return erro('Só é possível reativar um fotógrafo inativo.');
      motivo = String(motivo || '').trim();
      if (motivo.length < 10) return erro('Escreva o motivo com pelo menos 10 caracteres.');
      mudar(id, ST().ATIVO, quem + ' · cadastro reativado · Motivo: ' + motivo, x => {
        x.motivo = '';
      });
      return B.obter(id);
    },
    reabrir(id, motivo, quem = LS.quemAdm()) {
      const r = B.obter(id);
      if (r?.status !== ST().REC) return erro('Só é possível reabrir um cadastro recusado.');
      motivo = String(motivo || '').trim();
      if (motivo.length < 10) return erro('Escreva o motivo com pelo menos 10 caracteres.');
      if (usado(LS.dig(r.d.cpf_cnpj), id)) return erro('Já existe outro cadastro com este CPF ou CNPJ. Não é possível reabrir.');
      mudar(id, ST().ANALISE, quem + ' · cadastro reaberto para nova análise · Motivo: ' + motivo, x => {
        x.motivo = '';
        x.recusaLider = '';
      });
      return B.obter(id);
    },
    // Lembretes automáticos do catálogo, um por evento: análise parada na ADM (LS-0309) ou no líder (LS-0311) há 24 h,
    // pendência sem resposta há 48 h (LS-0313) e revisão do perfil 30 dias depois de ativo e a cada 90 dias (LS-0320).
    // Avaliados durante o uso do protótipo; no sistema real, é uma rotina do servidor.
    verificarPrazos(agora = Date.now()) {
      const HORA = 3600000;
      const lembrar = (cod, r, chave, mais, para, destinos) => {
        const evento = [r.id, cod, chave].join('|');
        if (!B.mensagens().some(m => m.evento === evento)) enviar(cod, r, mais, para, destinos, evento);
      };
      for (const r of B.lista()) {
        const desde = r.hist?.at(-1)?.[0] || r.criado;
        const horas = (agora - emMs(desde)) / HORA;
        if (daAdm(r) && horas >= 24) lembrar('LS-0309', r, desde);
        if (r.status === ST().LIDER && r.lider_id && horas >= 24) lembrar('LS-0311', r, desde, {}, 'líder', [r.lider_id]);
        if (r.status === ST().PEND && horas >= 48) lembrar('LS-0313', r, desde, { campos: nomesEtapas(r.blocos || []) || 'cadastro' });
        const dias = (agora - emMs(r.desde || r.criado)) / (24 * HORA);
        if (r.status === ST().ATIVO && dias >= 30) lembrar('LS-0320', r, 'revisao' + Math.floor((dias - 30) / 90));
      }
    },
    // A recusa do líder volta para a ADM confirmar.
    liderRecusou(id, motivo) {
      const r = B.obter(id);
      if (r?.status !== ST().LIDER) return erro('O cadastro não está com o líder.');
      motivo = String(motivo || '').trim();
      if (motivo.length < 10) return erro('Escreva o motivo com pelo menos 10 caracteres.');
      const quem = 'Líder ' + r.lider;
      mudar(id, ST().ANALISE, quem + ' · recusa sugerida: ' + motivo, x => {
        x.recusaLider = motivo;
        x.parecerLider = parecer(quem, motivo);
      });
      return enviar('LS-0315', B.obter(id), { motivo });
    },
    conferirDocumentos(id, resultado) {
      const r = B.obter(id);
      if (!daAdm(r) || estacao(r) !== 'g1') return erro('O cadastro não está disponível para conferência.');
      const docs = acoes.docsEnviados(r);
      if (!docs.length || docs.some(({ id }) => !['ok', 'erro'].includes(resultado?.[id]?.st))) {
        return erro('Registre o parecer de todos os documentos e do portfólio.');
      }
      const erros = docs.filter(({ id }) => resultado[id].st === 'erro');
      if (erros.some(({ id }) => !String(resultado[id].motivo || '').trim())) return erro('Explique o erro de cada anexo.');
      if (docs.some(({ id }) => resultado[id].st === 'ok' && (resultado[id].disponivel === false || !acoes.temConteudo(r, id)))) {
        return erro('Há arquivo sem conteúdo disponível. Aponte o erro para pedir o reenvio.');
      }
      const conferidos = Object.fromEntries(
        docs.map(({ id }) => [
          id,
          {
            st: resultado[id].st,
            motivo: String(resultado[id].motivo || '').trim()
          }
        ])
      );
      if (!erros.length && !acoes.documentosOk({ ...r, docs: conferidos })) {
        return erro(droneSemSisant(r.d) ? 'Falta o SISANT. Use Pedir ajuste para solicitar o registro.' : 'Faltam anexos. Use Pedir ajuste.');
      }
      const registro = parecer(LS.quemAdm());
      B.atualizar(id, x => {
        x.docs = conferidos;
        x.conferencia = registro;
        x.novo = false;
        if (!erros.length) {
          x.docsPor = registro.por;
          x.docsEm = registro.em;
          x.status = ST().ANALISE;
        }
        B.historico(x, erros.length ? 'ADM · documentos com erro: ' + erros.length : 'ADM · documentos conferidos, todos corretos');
      });
      if (!erros.length) return null;
      const motivo = erros.map(doc => doc.l + ': ' + conferidos[doc.id].motivo).join(' · ');
      return acoes.pedirCorrecao(
        id,
        erros.map(doc => doc.etapa),
        motivo
      );
    },
    // Versão enviada do anexo: referência local, exemplo da demonstração ou, no portfólio, uma referência por foto.
    refDocumento(r, id) {
      const ref = r.d.anexos?.[id];
      return ref || (r.exemplo || r.d[id] === 'EXEMPLO-' + id + '.png' ? 'exemplo' : '');
    },
    temConteudo(r, id) {
      const ref = acoes.refDocumento(r, id);
      return id === 'portfolio' && ref !== 'exemplo' ? r.d.portfolio.every(nome => !!ref?.[nome]) : !!ref;
    },
    docsEnviados(r) {
      const docs = D()
        .DOCS.filter(x => LS.campos.visivel(x.campo, r.d) && r.d[x.id])
        .map(x => ({ id: x.id, l: x.campo.l, etapa: x.etapa }));
      if ((r.d.portfolio || []).length) docs.push({ id: 'portfolio', l: 'Portfólio de fotografias', etapa: 3 });
      return docs;
    },
    documentosOk(r) {
      const documentos = acoes.docsEnviados(r);
      const esperados = D().DOCS.filter(x => LS.campos.visivel(x.campo, r.d)).length + 1;
      return !droneSemSisant(r.d) && documentos.length === esperados && documentos.every(x => r.docs?.[x.id]?.st === 'ok');
    }
  };
  migrarSemente();
  migrarLideres();
  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada"). Texto vazio = ação liberada.
  const juntar = itens => (itens.length <= 1 ? itens[0] || '' : itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1]);
  const bloqueio = {
    enviar: r => {
      if (!lideres().length) return 'Nenhum líder verificado ou ativo no momento.';
      if (!daAdm(r)) return 'Só cadastros em análise pela ADM podem ser encaminhados ao líder.';
      return acoes.documentosOk(r) ? '' : 'Confira todos os documentos e o portfólio antes de enviar ao líder.';
    },
    retomar: r => (r.status === ST().LIDER ? '' : 'O cadastro não está com o líder da região.'),
    aprovar: r => {
      if (r.status === ST().LIDER) return 'O cadastro está com o líder da região. Aguarde a resposta, simule ou use Retomar.';
      if (r.status === ST().PEND) return 'Aguarde o fotógrafo corrigir e reenviar o cadastro.';
      if (r.status === ST().ATIVO) return 'Este fotógrafo já está ativo na rede.';
      if (!daAdm(r)) return 'Cadastro recusado ou inativo não está disponível para aprovação.';
      const faltas = [];
      if (!acoes.documentosOk(r)) faltas.push('conferir todos os documentos e o portfólio');
      if (!r.contrato) faltas.push('o aceite do contrato');
      return faltas.length ? 'Antes de aprovar, é necessário ' + juntar(faltas) + '.' : '';
    },
    falta: r => {
      if (daAdm(r)) return '';
      if (r.status === ST().LIDER) return 'O cadastro está com o líder da região. Use Simular resposta para o líder pedir ajuste.';
      if (r.status === ST().PEND) return 'Já existe uma correção pendente aguardando o fotógrafo.';
      return 'O pedido de ajuste só se aplica a cadastros em análise pela ADM.';
    },
    recusar: r => {
      if (daAdm(r) || r.status === ST().PEND) return '';
      if (r.status === ST().LIDER) return 'O cadastro está com o líder. Se o líder sugerir recusa, ela volta para a ADM confirmar.';
      if (r.status === ST().ATIVO) return 'Fotógrafo ativo deve ser inativado, não recusado.';
      if (r.status === ST().REC) return 'Este cadastro já está recusado.';
      return 'Fotógrafo inativo não está disponível para recusa.';
    },
    inativar: r => {
      if (r.status === ST().ATIVO) return '';
      if (r.status === ST().INATIVO) return 'Este fotógrafo já está inativo.';
      if (r.status === ST().REC) return 'Cadastro recusado não está ativo na rede.';
      return 'Este fotógrafo ainda não está ativo na rede; não é possível inativar.';
    },
    // Reabrir ou Reativar, conforme o status.
    voltar: r => {
      if ([ST().REC, ST().INATIVO].includes(r.status)) return '';
      if (r.status === ST().ATIVO) return 'Fotógrafo ativo não precisa ser reaberto nem reativado.';
      return 'Só cadastros recusados ou fotógrafos inativos podem ser reabertos ou reativados.';
    }
  };
  const noHistorico = (r, texto) => (r.hist || []).some(h => texto.test(h[1] || ''));
  const feito = {
    conferir: r => acoes.documentosOk(r) || [ST().ATIVO, ST().REC, ST().INATIVO].includes(r.status),
    enviar: r => !!r.lider || noHistorico(r, /enviado para/i),
    retomar: r => noHistorico(r, /retomado do líder/i),
    aprovar: r => !!r.aprovado || [ST().ATIVO, ST().INATIVO].includes(r.status),
    falta: r => !!r.falta || !!r.correcao,
    recusar: r => r.status === ST().REC,
    inativar: r => r.status === ST().INATIVO,
    voltar: r => noHistorico(r, /reaberto para nova análise|reativado/i)
  };
  return Object.freeze({
    aguardaAdm: daAdm,
    grupoCadastro: r => LS.grupoCadastro(r.status, [ST().ATIVO]),
    ...B,
    lideres,
    usado,
    emailUsado,
    servTxt,
    vars,
    enviar,
    estacao,
    daAdm,
    droneSemSisant,
    bloqueioConta,
    acoes,
    bloqueio,
    feito
  });
})();
