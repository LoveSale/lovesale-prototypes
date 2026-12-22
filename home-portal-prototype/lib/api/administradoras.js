/* Administradoras de Imóveis · camada de dados e REGRAS do módulo (vira o backend na Fase 2).
   Toda ação que muda um cadastro fica em API.acoes, com status, histórico de transição e mensagem padrão AI-xx.
   As telas (corretor, responsável e ADM) só chamam estas funções: nunca mudam um registro por conta própria.
   Papéis: IND/CORR (indica e consulta o Diretório) · RESP/ADM-I (cadastro e perfil) · ADM Love Sale (verifica, aprova, renova).
   Dados 100% fictícios, guardados no navegador (localStorage), na chave própria ls-administradoras-v1. */
window.ApiAdministradoras = (() => {
  'use strict';

  const D = window.AdministradorasDados;
  const V = window.ValidacaoAdministradoras;
  const ST = D.ST;
  const MOD = LS.modulos.obter('administradoras');
  const SISTEMA = 'Sistema Love Sale';
  const WHATSAPP_ADM = '(13) 99000-0000';
  const DIA = 24 * 60 * 60 * 1000;
  const PRAZO_PERFIL_DIAS = 5;
  const LEMBRETES_PERFIL = 5;
  const HORA_LEMBRETE = 12;
  const codigo = n => MOD.sigla + '-' + String(n).padStart(4, '0');
  const quem = () => LS.quemAdm();

  // ---------- datas (ISO no registro; dd/mm/aaaa na tela) ----------
  let relogio = () => new Date();
  const agora = () => relogio();
  const somarDias = (data, dias) => new Date(new Date(data).getTime() + dias * DIA);
  const somarMeses = (data, meses) => {
    const nova = new Date(data);
    nova.setMonth(nova.getMonth() + meses);
    return nova;
  };
  const dataBR = iso => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
  const diaChave = data => new Date(data).toISOString().slice(0, 10);
  const mesesDe = texto => parseInt(String(texto || '3'), 10) || 3;

  // ---------- documentos fictícios válidos ----------
  const cnpjTeste = base => {
    let s = String(base).padStart(8, '0').slice(-8) + '0001';
    const pesos = [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]];
    for (const p of pesos) {
      const resto = p.reduce((soma, peso, i) => soma + peso * +s[i], 0) % 11;
      s += resto < 2 ? 0 : 11 - resto;
    }
    return LS.mascara('cnpj', s);
  };

  // ---------- cadastros fictícios iniciais (nomes variados, e-mails @example.invalid) ----------
  const responsavel = (n, nome, cidade) => ({
    nome_completo: nome,
    cpf: LS.cpfTeste(713400000 + n),
    whatsapp: '(13) 99' + String(6200000 + n * 173).slice(0, 3) + '-' + String(3100 + n * 197).slice(0, 4),
    email: nome.split(' ')[0].toLowerCase() + '.adm' + n + '@example.invalid',
    cidade,
    origem: 'Google',
    aceite_lgpd: true,
    aceite_whatsapp: true,
    aceite_termos_rede: true
  });
  const empresa = (n, fantasia, sede, cidades, operacoes) => ({
    ind_nome_fantasia: fantasia,
    ind_cidade: sede,
    ind_whatsapp: '(13) 3' + String(2210000 + n * 311).slice(0, 3) + '-' + String(4400 + n * 53).slice(0, 4),
    nome_fantasia: fantasia,
    razao_social: fantasia + ' Administração de Imóveis Ltda',
    cnpj: cnpjTeste(41870000 + n * 37),
    creci_j: String(28000 + n * 41) + '-J',
    creci_fisico: String(151000 + n * 97) + '-F',
    cidade_sede: sede,
    cidades_atuacao: cidades,
    qtd_imoveis: String(80 + n * 23),
    tempo_empresa: (4 + n) + ' anos',
    tipo_operacao: operacoes,
    taxa_adm: ['6%', '7%', '8%', '10%'][n % 4],
    advogado: n % 2 ? 'Sim' : 'Não',
    repasse: n % 3 ? 'Sim' : 'Não',
    vistoria: n % 2 ? 'a) Temos nosso próprio vistoriador' : 'b) Usamos vistoriador externo',
    valor_vistoria: 'R$ ' + (250 + n * 10) + ',00',
    quem_paga_vistoria: ['Proprietário', 'Inquilino', 'Dividido entre os dois'][n % 3],
    autoriza_consulta: true,
    autoriza_consulta_spc: true
  });
  const perfilCompleto = n => ({
    sede_cep: '11010-' + String(100 + n).slice(-3),
    sede_logradouro: ['Rua Amador Bueno', 'Avenida Ana Costa', 'Rua Frei Gaspar', 'Avenida Puglisi'][n % 4],
    sede_numero: String(100 + n * 7) + ', sala ' + (n % 5 + 1),
    sede_bairro: ['Centro', 'Gonzaga', 'Boqueirão', 'Pitangueiras'][n % 4],
    sede_cidade: 'Santos',
    sede_uf: 'SP',
    telefone_fixo: '(13) 3' + String(2240000 + n * 211).slice(0, 3) + '-' + String(5100 + n * 37).slice(0, 4),
    estado_civil: ['Solteiro(a)', 'Casado(a)', 'União estável'][n % 3],
    nacionalidade: 'Brasileira',
    site: 'www.administradora' + n + '.example.invalid',
    pessoas: ['1 a 3', '4 a 10', 'Mais de 10'][n % 3],
    servicos: ['Locação residencial', 'Cobrança e repasse de aluguéis', 'Vistoria de entrada e de saída', 'Prestação de contas mensal']
      .concat(n % 2 ? ['Locação comercial'] : ['Garantias locatícias']),
    qtd_residenciais: String(60 + n * 11),
    qtd_comerciais: String(10 + n * 3),
    doc_cartao_cnpj: 'cartao-cnpj.pdf',
    doc_contrato_social: 'contrato-social.pdf',
    doc_certidao_creci_j: 'certidao-creci-j.pdf',
    doc_creci_juridico: 'carteira-creci-juridico.jpg',
    doc_comprovante_sede: 'comprovante-sede.pdf',
    doc_creci_fisico: 'carteira-creci-fisico.jpg',
    doc_cpf: 'cpf-responsavel.jpg',
    doc_foto_creci: 'foto-segurando-creci.jpg',
    prazo_resposta: ['Até 2 h', 'Até 24 h', 'Até 48 h'][n % 3],
    horarios: 'Seg. a sex. das 9h às 18h; sáb. das 9h às 12h',
    decl_regulares: true,
    decl_sem_processo: true,
    caucao: 'Sim',
    decl_prestacao: true,
    decl_nao_abordar: true,
    decl_decisao: true,
    decl_parceria: true,
    seguro_rc: n % 2 ? 'Sim' : 'Não',
    termo_final: true
  });
  const verificacaoOk = (dias, periodicidade = '3 meses') => ({
    v_creci_j: 'ATIVO',
    v_creci_fisico: 'ATIVO',
    v_cnpj: 'ATIVA',
    v_atividade: 'Sim',
    v_print: 'print-consulta.png',
    v_periodicidade: periodicidade,
    regular: true,
    por: 'Armando (ADM)',
    em: dataBR(somarDias(agora(), -dias)) + ' 10:00'
  });
  const termosAssinados = dias => Object.entries(D.TERMOS).map(([termo, t]) => ({
    termo,
    nome: t.nome,
    versao: t.versao,
    em: dataBR(somarDias(agora(), -dias)) + ' 11:00',
    ip: 'IP simulado 10.0.0.' + (20 + dias)
  }));
  const registro = (n, status, d, extras = {}) => ({
    id: codigo(n),
    status,
    criado: dataBR(somarDias(agora(), -(30 - n))) + ' 09:' + String(10 + n).slice(-2),
    d,
    indicacao: { por: ['CRT-0001', 'CRT-0002', 'LID-0001'][n % 3], em: dataBR(somarDias(agora(), -(31 - n))) + ' 08:30' },
    indicacoesExtras: [],
    termos: [],
    docs: {},
    docsOk: false,
    reportes: [],
    transicoes: [],
    hist: [[dataBR(somarDias(agora(), -(31 - n))) + ' 08:30', 'Indicação recebida (C01)']],
    ...extras
  });

  const semente = () => {
    const hoje = agora();
    const completo = (n, fantasia, nome, sede, cidades, operacoes) => ({
      ...responsavel(n, nome, sede),
      ...empresa(n, fantasia, sede, cidades, operacoes),
      ...perfilCompleto(n)
    });
    const inicial = (n, fantasia, nome, sede, cidades, operacoes) => ({
      ...responsavel(n, nome, sede),
      ...empresa(n, fantasia, sede, cidades, operacoes)
    });
    const indicada = (n, fantasia, sede) => {
      const e = empresa(n, fantasia, sede, [], []);
      return { ind_nome_fantasia: e.ind_nome_fantasia, ind_cidade: e.ind_cidade, ind_whatsapp: e.ind_whatsapp, ind_obs: 'Atende bem a região do Canal 3.' };
    };
    const ops = [D.OPERACOES[0], D.OPERACOES[2]];
    return [
      registro(1, ST.INDICADA, indicada(1, 'Maré Alta Imóveis', 'Santos')),
      registro(2, ST.CONVIDADA, indicada(2, 'Porto Seguro Gestão Imobiliária', 'São Vicente'), {
        convite: { em: dataBR(somarDias(hoje, -2)) + ' 14:00', por: 'Armando (ADM)' }
      }),
      registro(3, ST.PENDENTE, completo(3, 'Orla Administração', 'Rogério Antunes Vasconcelos', 'Guarujá', ['Guarujá', 'Bertioga'], ops), {
        completo: true,
        termos: termosAssinados(3)
      }),
      registro(4, ST.VERIFICACAO, completo(4, 'Baía Locações', 'Patrícia Moreira Lemos', 'Praia Grande', ['Praia Grande', 'Mongaguá'], [D.OPERACOES[0]]), {
        completo: true,
        termos: termosAssinados(4)
      }),
      registro(5, ST.VERIFICADA, completo(5, 'Litoral Prime Administradora', 'Fernando Quintela Brandão', 'Santos', ['Santos', 'São Vicente', 'Cubatão'], ops), {
        completo: true,
        termos: termosAssinados(5),
        verificacao: verificacaoOk(1)
      }),
      registro(6, ST.FALTA_INFO, completo(6, 'Ancora Imóveis', 'Juliana Prates Montenegro', 'Itanhaém', ['Itanhaém', 'Peruíbe'], [D.OPERACOES[0]]), {
        completo: true,
        ajuste: { motivo: 'Confirme o número do CRECI físico do responsável.', por: 'Armando (ADM)', em: dataBR(somarDias(hoje, -1)) + ' 16:20' }
      }),
      registro(7, ST.PERFIL_INCOMPLETO, {
        ...inicial(7, 'Costa Azul Administração', 'Marcelo Rangel Duarte', 'Bertioga', ['Bertioga', 'Guarujá'], ops),
        sede_cep: '11250-000',
        sede_logradouro: 'Avenida Anchieta',
        sede_numero: '450',
        sede_bairro: 'Centro',
        sede_cidade: 'Bertioga',
        sede_uf: 'SP'
      }, {
        verificacao: verificacaoOk(8),
        aprovado1: { por: 'Armando (ADM)', em: dataBR(somarDias(hoje, -6)) + ' 10:30' },
        perfilPrazo: somarDias(hoje, -1).toISOString(),
        lembretesPerfil: 5
      }),
      registro(8, ST.AGUARDANDO_LIBERACAO, completo(8, 'Vila Rica Imóveis', 'Cláudia Bittencourt Saraiva', 'Santos', ['Santos', 'Guarujá'], ops), {
        verificacao: verificacaoOk(10),
        aprovado1: { por: 'Armando (ADM)', em: dataBR(somarDias(hoje, -9)) + ' 09:00' },
        termos: termosAssinados(2)
      }),
      registro(9, ST.ATIVA, completo(9, 'Atlântica Gestão de Locações', 'Ricardo Albuquerque Neves', 'Santos', ['Santos', 'São Vicente', 'Praia Grande'], ops), {
        verificacao: verificacaoOk(40),
        aprovado1: { por: 'Armando (ADM)', em: dataBR(somarDias(hoje, -45)) + ' 09:00' },
        termos: termosAssinados(42),
        docsOk: true,
        revalidarEm: somarDias(hoje, 50).toISOString()
      }),
      registro(10, ST.ATIVA, completo(10, 'Mar e Sol Administradora', 'Helena Duarte Pacheco', 'Guarujá', ['Guarujá', 'Bertioga'], [D.OPERACOES[0]]), {
        verificacao: verificacaoOk(30),
        aprovado1: { por: 'Armando (ADM)', em: dataBR(somarDias(hoje, -35)) + ' 09:00' },
        termos: termosAssinados(32),
        docsOk: true,
        revalidarEm: somarDias(hoje, 60).toISOString(),
        reportes: [{
          id: 'RP-1',
          por: 'CRT-0002',
          em: dataBR(somarDias(hoje, -1)) + ' 17:40',
          texto: 'A administradora não respondeu a indicação em 72 h e procurou o proprietário diretamente.',
          st: 'aberto'
        }]
      }),
      registro(11, ST.SUSPENSA, completo(11, 'Horizonte Imóveis', 'Sérgio Lacerda Fontes', 'São Vicente', ['São Vicente', 'Cubatão'], ops), {
        verificacao: { ...verificacaoOk(2), v_cnpj: 'SUSPENSA', regular: false },
        termos: termosAssinados(60),
        docsOk: true,
        suspensao: { motivo: 'CNPJ (Receita Federal): SUSPENSA', por: SISTEMA, em: dataBR(somarDias(hoje, -2)) + ' 10:00' }
      }),
      registro(12, ST.RENOVACAO, completo(12, 'Recanto Administração de Bens', 'Luciana Ferraz Campelo', 'Praia Grande', ['Praia Grande', 'Mongaguá', 'Itanhaém'], ops), {
        verificacao: verificacaoOk(92),
        termos: termosAssinados(95),
        docsOk: true,
        revalidarEm: somarDias(hoje, -2).toISOString()
      }),
      registro(13, ST.RECUSADA, inicial(13, 'Pérola do Litoral Imóveis', 'Wagner Teixeira Bastos', 'Peruíbe', ['Peruíbe'], [D.OPERACOES[1]]), {
        recusa: { motivo: 'CNPJ sem atividade de administração de imóveis.', por: 'Armando (ADM)', em: dataBR(somarDias(hoje, -4)) + ' 15:10' }
      })
    ];
  };

  const base = LS.criarApi({ ns: MOD.ns, prefixo: MOD.sigla, semente ,
    inicio: { dono: 'usuario', etapas: () => D.etapas.concat(D.perfil), emAberto: r => r.status === D.ST.CONVIDADA } });

  // ---------- consultas usadas pelas telas, pelo contador e pelo agrupamento da ADM ----------
  const nome = r => r.d.nome_fantasia || r.d.ind_nome_fantasia || r.id;
  const cidade = r => r.d.cidade_sede || r.d.ind_cidade || '';
  const telefone = r => r.d.whatsapp || r.d.ind_whatsapp || '';
  const percentual = r => V.percentualPerfil(r.d, V.blocosPerfil(r));
  // Fluxo único (18/12/2026): a cidade da sede vem do endereço (CEP) e o total de imóveis é a soma da carteira.
  // Vale no envio completo, na correção e no perfil legado (Dados complementares).
  const derivados = d => {
    if (d.sede_cidade) d.cidade_sede = d.sede_cidade;
    if (!LS.vazio(d.qtd_residenciais) || !LS.vazio(d.qtd_comerciais))
      d.qtd_imoveis = String((+LS.dig(d.qtd_residenciais) || 0) + (+LS.dig(d.qtd_comerciais) || 0));
    return d;
  };
  const reportesAbertos = r => (r.reportes || []).filter(x => x.st === 'aberto');
  const prazoVencido = r => !!r.perfilPrazo && new Date(r.perfilPrazo) <= agora();
  const indicadorNome = cod => {
    const x = LS.roles.resolver(cod);
    return x ? x.nome + ' (' + cod + ')' : cod;
  };

  const AGUARDA_ADM = [ST.INDICADA, ST.PENDENTE, ST.VERIFICACAO, ST.VERIFICADA, ST.AGUARDANDO_LIBERACAO, ST.SUSPENSA, ST.RENOVACAO];
  const aguardaAdm = r => AGUARDA_ADM.includes(r.status) ||
    reportesAbertos(r).length > 0 ||
    (r.status === ST.PERFIL_INCOMPLETO && prazoVencido(r));
  const grupoCadastro = r => LS.grupoCadastro(r.status, [ST.ATIVA], [ST.RECUSADA, ST.DESLIGADA]);

  // As 8 filas da ADM (recortes do PDF) na ordem do fluxo. "Encerradas" reúne recusadas e desligadas.
  const FILAS = Object.freeze([
    { v: 'indicacoes', txt: 'Indicações', guia: 'Enviar convite', st: [ST.INDICADA, ST.CONVIDADA] },
    { v: 'novas', txt: 'Novas administradoras', guia: 'Conferir registros', st: [ST.PENDENTE, ST.VERIFICACAO, ST.FALTA_INFO] },
    { v: 'verificacao', txt: 'Resultado da verificação', guia: 'Aprovar registros', st: [ST.VERIFICADA] },
    { v: 'perfis', txt: 'Perfis incompletos', guia: '+5 dias ou arquivar', st: [ST.PERFIL_INCOMPLETO] },
    { v: 'liberacao', txt: 'Aguardando liberação', guia: 'Conferir 8 docs', st: [ST.AGUARDANDO_LIBERACAO] },
    { v: 'diretorio', txt: 'Diretório', guia: 'Administradoras ativas', st: [ST.ATIVA] },
    { v: 'renovacoes', txt: 'Renovações pendentes', guia: 'Liberar, bloquear ou desligar', st: [ST.RENOVACAO, ST.BLOQUEADA] },
    { v: 'reclamacoes', txt: 'Reclamações e suspensões', guia: 'Tratar relatos', st: [ST.SUSPENSA], reportes: true }
  ]);
  const naFila = (r, fila) => fila.st.includes(r.status) || (!!fila.reportes && reportesAbertos(r).length > 0);
  const encerrada = r => [ST.RECUSADA, ST.DESLIGADA].includes(r.status);

  // Diretório: só ATIVA + perfil 100% (regra 2). Filtros por cidade, serviço, tipo de operação e repasse.
  const diretorio = (filtros = {}) => base.lista()
    .filter(r => r.status === ST.ATIVA && percentual(r) === 100)
    .filter(r => !filtros.cidade || (r.d.cidades_atuacao || []).some(c => c === filtros.cidade || c === 'Todas as cidades') || r.d.cidade_sede === filtros.cidade)
    .filter(r => !filtros.servico || (r.d.servicos || []).includes(filtros.servico))
    .filter(r => !filtros.operacao || (r.d.tipo_operacao || []).includes(filtros.operacao))
    .filter(r => !filtros.repasse || r.d.repasse === filtros.repasse);

  // Duplicidade: nome fantasia, WhatsApp da administradora ou CNPJ já existentes na rede.
  const normalizar = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const ativoNaRede = r => !encerrada(r);
  function duplicada({ nomeFantasia = '', whatsapp = '', cnpj = '' }, exceto = '') {
    const alvoNome = normalizar(nomeFantasia);
    const alvoTel = LS.dig(whatsapp);
    const alvoCnpj = LS.dig(cnpj);
    return base.lista().find(r => r.id !== exceto && ativoNaRede(r) && (
      (alvoNome && [r.d.nome_fantasia, r.d.ind_nome_fantasia].some(n => normalizar(n) === alvoNome)) ||
      (alvoTel && [r.d.ind_whatsapp, r.d.whatsapp].some(t => LS.dig(t) === alvoTel)) ||
      (alvoCnpj && LS.dig(r.d.cnpj) === alvoCnpj)
    )) || null;
  }
  const mensagemDuplicidade = r => base.preencher(D.DUPLICIDADE, {
    cnpj: r.d.cnpj ? LS.mascarar('cnpj', r.d.cnpj) : 'ainda não informado',
    nome_fantasia: nome(r),
    indicador: r.indicacao?.por || 'cadastro direto pelo site'
  });
  const cnpjUsado = (cnpj, exceto) => {
    const r = duplicada({ cnpj }, exceto);
    return r ? 'Administradora já na rede.' : '';
  };

  // Quem pode indicar e reportar problema (Roberto, 22/12/2026): só corretor ou líder liberado e com a conta aberta neste navegador.
  // Devolve { id, papel, liberado, area } ou null para o visitante. O código do link (?ref=) não vale como login.
  const INDICADORES = [
    { modulo: 'corretores', papel: 'corretor', liberados: ['ativo'] },
    { modulo: 'lideres', papel: 'líder', liberados: ['verificado', 'ativo'] }
  ];
  function indicadorLogado() {
    for (const { modulo, papel, liberados } of INDICADORES) {
      const item = LS.modulos.obter(modulo);
      const loja = LS.store(item.ns);
      const s = loja.ler('sessao', {}) || {};
      if (!s.email) continue;
      const email = String(s.email).toLowerCase();
      const r = loja.ler('cadastros', []).find(x => x.id === s.reg && String(x.d?.email || '').toLowerCase() === email);
      return { id: r ? LS.convite.normalizar(r.id) : '', papel, liberado: !!r && liberados.includes(r.status), area: item.caminho + '#/area' };
    }
    return null;
  }

  // Regra A5: o CPF já existente na rede (qualquer cadastro) pré-preenche nome, WhatsApp e cidade.
  function pessoaNaRede(cpf) {
    const alvo = LS.dig(cpf);
    if (alvo.length !== 11) return null;
    for (const modulo of LS.modulos.lista) {
      const registros = modulo.codigo === MOD.codigo ? base.lista() : LS.store(modulo.ns).ler('cadastros', []);
      const achado = registros.find(r => LS.dig(r.d?.cpf || r.d?.cpf_cnpj) === alvo);
      if (achado) {
        return {
          origem: modulo.nome,
          nome_completo: achado.d.nome_completo || achado.d.nome || '',
          whatsapp: achado.d.whatsapp || achado.d.celular || achado.d.telefone || '',
          cidade: D.CIDADES.includes(achado.d.cidade) ? achado.d.cidade : ''
        };
      }
    }
    return null;
  }

  // ---------- mensagens padrão (texto do catálogo em dados.js preenchido com os dados do cadastro) ----------
  const linkCadastro = r => LS.raiz + MOD.caminho + (r && r.status === ST.CONVIDADA ? '?convite=' + r.id : '#/');
  function avisar(idMensagem, r, extras = {}) {
    const modelo = D.MENSAGENS.find(m => m.id === idMensagem);
    const valores = {
      ...r.d,
      codigo: r.id,
      nome_fantasia: nome(r),
      cidade: cidade(r),
      nome_responsavel: r.d.nome_completo || 'responsável',
      link_cadastro: linkCadastro(r),
      link_perfil: LS.raiz + MOD.caminho + '#/perfil',
      whatsapp_adm: WHATSAPP_ADM,
      percentual: percentual(r),
      ...extras
    };
    base.registrarMensagem({
      cod: modelo.id,
      tag: modelo.tag,
      titulo: modelo.titulo,
      texto: base.preencher(modelo.texto, valores),
      botao: modelo.botao,
      para: modelo.para,
      reg: r.id
    });
  }

  // ---------- histórico e transições (quem, quando, de, para, ação, detalhe) ----------
  function mudarStatus(r, para, por, acao, detalhe = '') {
    const de = r.status;
    r.status = para;
    r.transicoes = r.transicoes || [];
    r.transicoes.push({ quem: por, quando: LS.agora(), de, para, acao, detalhe });
    const texto = acao + ' · ' + D.STATUS[de].txt + ' → ' + D.STATUS[para].txt + ' · ' + por + (detalhe ? ' · ' + detalhe : '');
    base.historico(r, texto);
  }
  function registrarTermos(r, nomes) {
    r.termos = r.termos || [];
    for (const termo of nomes) {
      const t = D.TERMOS[termo];
      r.termos.push({ termo, nome: t.nome, versao: t.versao, em: LS.agora(), ip: 'IP simulado 10.0.0.' + (r.termos.length + 10) });
    }
  }

  // ---------- regras de verificação (C11) ----------
  const ITENS_VERIFICACAO = [
    ['v_creci_j', 'CRECI jurídico', 'ATIVO'],
    ['v_creci_fisico', 'CRECI físico do responsável', 'ATIVO'],
    ['v_cnpj', 'CNPJ (Receita Federal)', 'ATIVA'],
    ['v_atividade', 'Atividade de administração de imóveis', 'Sim']
  ];
  const irregularidades = v => ITENS_VERIFICACAO
    .filter(([campo, , esperado]) => v[campo] !== esperado)
    .map(([campo, rotulo]) => ({ documento: rotulo, situacao: v[campo] || 'não informado' }));
  const verificacaoRegular = v => !!v && !irregularidades(v).length && !!v.v_print;

  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada").
  const em = (r, lista) => lista.includes(r.status);
  const bloqueio = {
    convite: r => (r.status === ST.INDICADA ? '' : 'O convite só sai de uma indicação ainda não convidada.'),
    verificar: r => (em(r, [ST.PENDENTE, ST.VERIFICACAO, ST.VERIFICADA, ST.ATIVA, ST.SUSPENSA, ST.RENOVACAO, ST.BLOQUEADA])
      ? ''
      : 'A verificação do CRECI e do CNPJ só vale depois do envio do cadastro.'),
    aprovar: r => {
      if (!em(r, [ST.VERIFICACAO, ST.VERIFICADA])) return 'Só cadastros verificados podem ter os registros aprovados.';
      if (!r.verificacao) return 'Registre a verificação do CRECI e do CNPJ (C11) antes de aprovar.';
      const erros = irregularidades(r.verificacao);
      if (erros.length) return 'Registro irregular: ' + erros.map(x => x.documento + ' ' + x.situacao).join(', ') + '.';
      return r.verificacao.v_print ? '' : 'Anexe o print da consulta antes de aprovar.';
    },
    pedirInfo: r => (em(r, [ST.PENDENTE, ST.VERIFICACAO, ST.VERIFICADA]) ? '' : 'O pedido de informações vale para o cadastro em análise.'),
    conferir: r => (r.status === ST.AGUARDANDO_LIBERACAO ? '' : 'Os 8 documentos são conferidos depois da aprovação dos registros (aguardando liberação).'),
    liberar: r => {
      if (r.status !== ST.AGUARDANDO_LIBERACAO) return 'Só administradoras com perfil completo aguardando liberação podem ser liberadas.';
      if (!verificacaoRegular(r.verificacao)) return 'O CRECI-J, o CRECI físico e o CNPJ precisam estar regulares (C11).';
      if (percentual(r) !== 100) return 'O perfil precisa estar 100%.';
      return r.docsOk ? '' : 'Confira os 8 documentos antes de liberar.';
    },
    renovar: r => (r.status === ST.RENOVACAO ? '' : 'A decisão de renovação (C12) só vale quando o prazo da administradora venceu.'),
    prazo: r => (r.status === ST.PERFIL_INCOMPLETO ? '' : 'Mais 5 dias só vale para perfis incompletos.'),
    reportes: r => ((r.reportes || []).length ? '' : 'Nenhum problema reportado pelos corretores.'),
    suspender: r => (em(r, [ST.ATIVA, ST.RENOVACAO, ST.BLOQUEADA]) ? '' : 'Só administradoras ativas, em renovação ou bloqueadas podem ser suspensas.'),
    recusar: r => (em(r, [ST.INDICADA, ST.CONVIDADA, ST.PENDENTE, ST.VERIFICACAO, ST.VERIFICADA, ST.FALTA_INFO, ST.PERFIL_INCOMPLETO])
      ? ''
      : 'Recusar ou arquivar só vale antes da liberação. Para ativas, use Suspender ou a renovação.'),
    reabrir: r => {
      if (r.status !== ST.RECUSADA) return 'Só cadastros recusados ou arquivados podem ser reabertos.';
      const outra = duplicada({ nomeFantasia: nome(r), whatsapp: telefone(r), cnpj: r.d.cnpj }, r.id);
      return outra ? 'Já existe outro cadastro desta administradora na rede (' + outra.id + '). Não é possível reabrir.' : '';
    }
  };
  const feito = {
    convite: r => !!r.convite,
    verificar: r => verificacaoRegular(r.verificacao) && !em(r, [ST.SUSPENSA, ST.RENOVACAO]),
    aprovar: r => !!r.aprovado1,
    pedirInfo: r => r.status === ST.FALTA_INFO,
    conferir: r => !!r.docsOk,
    liberar: r => em(r, [ST.ATIVA, ST.RENOVACAO, ST.BLOQUEADA]) || (r.status === ST.SUSPENSA && !!r.docsOk),
    renovar: r => !!r.renovacao,
    reportes: r => (r.reportes || []).length > 0 && !reportesAbertos(r).length
  };

  // ---------- ações: toda mudança de registro passa por aqui ----------
  const resultado = (r, erro, extra = {}) => (erro ? { ok: false, erro, ...extra } : { ok: true, cadastro: r, ...extra });
  function mudar(id, regra, fn) {
    const atual = base.obter(id);
    if (!atual) return resultado(null, 'Cadastro não encontrado.');
    const erro = regra ? regra(atual) : '';
    if (erro) return resultado(null, erro);
    const r = base.atualizar(id, fn);
    return resultado(r);
  }
  const textoObrigatorio = (texto, erro) => (String(texto || '').trim() ? '' : erro);

  const acoes = {
    // C01 · corretor indica. Avisa se já está na rede e mostra quem indicou primeiro.
    indicar(d, indicador) {
      const erros = V.indicacao(d);
      if (Object.keys(erros).length) return resultado(null, 'Preencha os campos obrigatórios.', { erros });
      const por = LS.convite.normalizar(indicador);
      if (!por) return resultado(null, 'Entre com a sua conta de corretor ou líder para indicar.');
      const existente = duplicada({ nomeFantasia: d.ind_nome_fantasia, whatsapp: d.ind_whatsapp });
      if (existente) {
        base.atualizar(existente.id, r => {
          r.indicacoesExtras = r.indicacoesExtras || [];
          r.indicacoesExtras.push({ por, em: LS.agora() });
          base.historico(r, 'Nova indicação repetida por ' + por + ' (primeiro indicador mantido: ' + (r.indicacao?.por || 'site') + ')');
        });
        return resultado(null, mensagemDuplicidade(existente), { duplicada: true, id: existente.id });
      }
      const lista = base.lista();
      const r = {
        id: base.proximoCodigo(),
        status: ST.INDICADA,
        criado: LS.agora(),
        d: {
          ind_nome_fantasia: d.ind_nome_fantasia.trim(),
          ind_cidade: d.ind_cidade,
          ind_whatsapp: d.ind_whatsapp,
          ind_obs: d.ind_obs || ''
        },
        indicacao: { por, em: LS.agora(), obs: d.ind_obs || '' },
        indicacoesExtras: [],
        termos: [],
        docs: {},
        docsOk: false,
        reportes: [],
        transicoes: [{ quem: por, quando: LS.agora(), de: '', para: ST.INDICADA, acao: 'Indicação (C01)', detalhe: '' }],
        hist: []
      };
      base.historico(r, 'Indicação recebida (C01) · ' + por);
      lista.unshift(r);
      base.gravarLista(lista);
      avisar('AI-13', r, {
        nome_indicador: indicadorNome(por),
        cidade: r.d.ind_cidade,
        whatsapp_indicada: r.d.ind_whatsapp
      });
      return resultado(r, '', { id: r.id });
    },

    // ADM envia o link de convite (AI-00) a partir da indicação.
    enviarConvite(id) {
      const res = mudar(id, bloqueio.convite, r => {
        r.convite = { em: LS.agora(), por: quem(), link: LS.raiz + MOD.caminho + '?convite=' + r.id };
        mudarStatus(r, ST.CONVIDADA, quem(), 'Convite enviado (AI-00)');
      });
      if (res.ok) avisar('AI-00', res.cadastro, { link_convite: res.cadastro.convite.link });
      return res;
    },

    // Responsável abriu o link do convite e criou a conta: boas-vindas (AI-01).
    aceitarConvite(id, email) {
      const res = mudar(id, r => (r.status === ST.CONVIDADA ? '' : 'Este convite não está mais disponível.'), r => {
        r.d.email = email;
        r.conviteAceito = LS.agora();
        base.historico(r, 'Convite aceito · conta criada pelo responsável');
      });
      if (res.ok) avisar('AI-01', res.cadastro);
      return res;
    },
    // Convite válido para a tela de entrada (só o código; nunca o nome de quem indicou).
    conviteAberto(id) {
      const r = base.obter(id);
      return r && r.status === ST.CONVIDADA ? r : null;
    },

    // C02 a C04 + perfil 5.1 a 5.6 · envio do cadastro completo de uma vez (padrão de 17/12/2026):
    // NOVA ADMINISTRADORA – PENDENTE + AI-02. A ADM verifica os registros, confere os 8 documentos e libera.
    enviarCadastro(d, conviteId = '') {
      const falta = D.etapas.findIndex((_, i) => !V.completa(i, d, campo => (campo.id === 'cnpj' ? cnpjUsado(d.cnpj, conviteId) : '')));
      if (falta >= 0) return resultado(null, 'Complete a etapa ' + (falta + 1) + ' antes de enviar.');
      const faltaPerfil = D.perfil.findIndex((_, i) => !V.blocoCompleto(i, d));
      if (faltaPerfil >= 0)
        return resultado(null, 'Complete a etapa ' + (D.etapas.length + faltaPerfil + 1) + ' · ' + D.perfil[faltaPerfil].nome + ' antes de enviar.');
      if (Object.keys(V.aceites(d)).length) return resultado(null, 'Marque os termos obrigatórios do resumo.');
      d = LS.aceitesResumo.gravar(D.aceitesEnvio, d);
      const lista = base.lista();
      let r = conviteId ? lista.find(x => x.id === conviteId && x.status === ST.CONVIDADA) : null;
      if (!r) {
        r = {
          id: base.codigoDoCadastro(d.email),
          status: ST.CONVIDADA,
          criado: LS.agora(),
          d: {},
          indicacao: null,
          indicacoesExtras: [],
          termos: [],
          docs: {},
          docsOk: false,
          reportes: [],
          transicoes: [],
          hist: []
        };
        base.historico(r, 'Cadastro aberto pelo site');
        lista.unshift(r);
      }
      r.d = derivados({ ...r.d, ...d });
      r.completo = true;
      registrarTermos(r, ['Termo 1', 'Termo 2', 'Autorização', 'Termo 3', 'Termo 4', 'Termo 5']);
      mudarStatus(r, ST.PENDENTE, r.d.nome_completo + ' (responsável)', 'Cadastro completo enviado (C02 a C04 e perfil 5.1 a 5.6)');
      base.gravarLista(lista);
      base.fecharCadastro(d.email);
      avisar('AI-02', r);
      return resultado(r, '', { id: r.id });
    },

    // Responsável corrige o que a ADM pediu (Falta informações) e reenvia.
    reenviar(id, d) {
      const regra = r => {
        if (r.status !== ST.FALTA_INFO) return 'Não há pedido de informações pendente neste cadastro.';
        if (!r.completo) return '';
        const dados = { ...r.d, ...d };
        const falta = D.perfil.findIndex((_, i) => !V.blocoCompleto(i, dados));
        return falta >= 0 ? 'Complete a etapa ' + (D.etapas.length + falta + 1) + ' · ' + D.perfil[falta].nome + ' antes de reenviar.' : '';
      };
      return mudar(id, regra, r => {
        r.d = derivados({ ...r.d, ...d });
        delete r.ajuste;
        mudarStatus(r, ST.PENDENTE, r.d.nome_completo + ' (responsável)', 'Cadastro reenviado com as informações pedidas');
      });
    },

    // ADM abriu o C11 com a senha master: EM VERIFICAÇÃO.
    iniciarVerificacao(id) {
      return mudar(id, bloqueio.verificar, r => {
        base.historico(r, 'Verificação aberta com senha master · ' + quem());
        if (r.status === ST.PENDENTE) mudarStatus(r, ST.VERIFICACAO, quem(), 'Verificação iniciada (C11)');
      });
    },

    // C11 · registra a consulta. Já ativa com irregularidade → SUSPENSA + AI-20 (suspensão automática).
    registrarVerificacao(id, v) {
      const erros = V.verificacao(v);
      if (Object.keys(erros).length) return resultado(null, 'Preencha a situação de cada registro e anexe o print.', { erros });
      let suspensa = null;
      const res = mudar(id, bloqueio.verificar, r => {
        const irregular = irregularidades(v);
        r.verificacao = {
          v_creci_j: v.v_creci_j,
          v_creci_fisico: v.v_creci_fisico,
          v_cnpj: v.v_cnpj,
          v_atividade: v.v_atividade,
          v_print: v.v_print,
          v_print_em: LS.agora(),
          v_periodicidade: v.v_periodicidade || '3 meses',
          regular: !irregular.length,
          por: quem(),
          em: LS.agora()
        };
        const resumo = irregular.length ? irregular.map(x => x.documento + ': ' + x.situacao).join(', ') : 'todos regulares';
        base.historico(r, 'Verificação registrada (C11) · ' + resumo + ' · ' + quem());
        if (em(r, [ST.ATIVA, ST.RENOVACAO, ST.BLOQUEADA]) && irregular.length) {
          r.suspensao = { motivo: resumo, por: SISTEMA, em: LS.agora() };
          mudarStatus(r, ST.SUSPENSA, SISTEMA, 'Suspensão automática por irregularidade', resumo);
          suspensa = irregular[0];
          return;
        }
        if (em(r, [ST.ATIVA, ST.RENOVACAO, ST.BLOQUEADA])) {
          r.revalidarEm = somarMeses(agora(), mesesDe(r.verificacao.v_periodicidade)).toISOString();
          base.historico(r, 'Revalidação regular · próxima em ' + dataBR(r.revalidarEm));
          return;
        }
        if (r.status === ST.SUSPENSA && !irregular.length) {
          delete r.suspensao;
          r.revalidarEm = somarMeses(agora(), mesesDe(r.verificacao.v_periodicidade)).toISOString();
          mudarStatus(r, ST.ATIVA, quem(), 'Reativada após verificação regular');
          return;
        }
        if (em(r, [ST.PENDENTE, ST.VERIFICACAO]) && !irregular.length) {
          mudarStatus(r, ST.VERIFICADA, quem(), 'Registros regulares');
        }
        if (r.status === ST.VERIFICADA && irregular.length) {
          mudarStatus(r, ST.VERIFICACAO, quem(), 'Registro irregular na nova consulta', resumo);
        }
      });
      if (res.ok && suspensa) {
        avisar('AI-20', res.cadastro, { documento: suspensa.documento, situacao: suspensa.situacao, data: LS.agora() });
      }
      return res;
    },

    // "Você foi aprovado": só com CRECI-J, CRECI físico, CNPJ e atividade regulares + print.
    // Cadastro completo (padrão de 17/12/2026): segue direto para a conferência dos 8 documentos, sem parar no perfil.
    aprovarPrimeiraEtapa(id) {
      const completo = !!base.obter(id)?.completo;
      if (completo) {
        const res = mudar(id, bloqueio.aprovar, r => {
          r.aprovado1 = { por: quem(), em: LS.agora() };
          mudarStatus(r, ST.AGUARDANDO_LIBERACAO, quem(), 'Registros aprovados · cadastro completo segue para a conferência dos documentos');
        });
        return res;
      }
      const res = mudar(id, bloqueio.aprovar, r => {
        r.aprovado1 = { por: quem(), em: LS.agora() };
        r.perfilPrazo = somarDias(agora(), PRAZO_PERFIL_DIAS).toISOString();
        r.lembretesPerfil = 0;
        delete r.aviso09;
        mudarStatus(r, ST.PERFIL_INCOMPLETO, quem(), 'Primeira etapa aprovada (AI-06)');
      });
      if (res.ok) avisar('AI-06', res.cadastro);
      return res;
    },

    pedirInformacoes(id, itens) {
      const erro = textoObrigatorio(itens, 'Informe o que está faltando.');
      if (erro) return resultado(null, erro);
      const res = mudar(id, bloqueio.pedirInfo, r => {
        r.ajuste = { motivo: itens, por: quem(), em: LS.agora() };
        mudarStatus(r, ST.FALTA_INFO, quem(), 'Falta informações (AI-04)', itens);
      });
      if (res.ok) avisar('AI-04', res.cadastro, { itens_faltando: itens });
      return res;
    },

    // Recusa (AI-05). Para indicações e perfis vencidos, a ADM usa a mesma ação para arquivar.
    recusar(id, motivo) {
      const erro = textoObrigatorio(motivo, 'Informe o motivo.');
      if (erro) return resultado(null, erro);
      let avisarUsuario = false;
      const res = mudar(id, bloqueio.recusar, r => {
        avisarUsuario = !!r.d.nome_completo;
        r.recusa = { motivo, por: quem(), em: LS.agora() };
        mudarStatus(r, ST.RECUSADA, quem(), r.status === ST.INDICADA ? 'Indicação arquivada' : 'Cadastro recusado (AI-05)', motivo);
      });
      if (res.ok && avisarUsuario) avisar('AI-05', res.cadastro, { motivo });
      return res;
    },

    // Reabrir (Roberto, 22/12/2026): a recusada volta para nova análise, com motivo, e a verificação é refeita.
    // Arquivadas antes do envio voltam para onde estavam: indicação, convite ou perfil incompleto (com novo prazo).
    reabrir(id, motivo) {
      const erro = textoObrigatorio(motivo, 'Informe o motivo da reabertura.');
      if (erro) return resultado(null, erro);
      return mudar(id, bloqueio.reabrir, r => {
        const antes = (r.transicoes || []).filter(t => t.para === ST.RECUSADA).pop()?.de;
        delete r.recusa;
        if (!r.d.creci_j) {
          mudarStatus(r, r.convite ? ST.CONVIDADA : ST.INDICADA, quem(), 'Cadastro reaberto', motivo);
          return;
        }
        if (antes === ST.PERFIL_INCOMPLETO) {
          r.perfilPrazo = somarDias(agora(), PRAZO_PERFIL_DIAS).toISOString();
          r.lembretesPerfil = 0;
          delete r.aviso09;
          mudarStatus(r, ST.PERFIL_INCOMPLETO, quem(), 'Cadastro reaberto com mais 5 dias para o perfil', motivo);
          return;
        }
        delete r.verificacao;
        delete r.aprovado1;
        delete r.ajuste;
        mudarStatus(r, ST.PENDENTE, quem(), 'Cadastro reaberto para nova análise', motivo);
      });
    },

    // Perfil (C05 a C10): salvamento automático a cada alteração.
    salvarPerfil(id, d) {
      return mudar(id, r => (r.status === ST.PERFIL_INCOMPLETO ? '' : 'O perfil só pode ser editado enquanto está incompleto.'), r => {
        r.d = derivados({ ...r.d, ...d });
      });
    },
    // "Assinar e concluir": perfil 100% → PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO + AI-10.
    concluirPerfil(id, d) {
      const regra = r => {
        if (r.status !== ST.PERFIL_INCOMPLETO) return 'O perfil não está aberto para conclusão.';
        const dados = { ...r.d, ...d };
        // Perfil legado: também exige os Dados complementares (sede, carteira, atendimento…).
        const blocos = V.blocosPerfil(r);
        const falta = blocos.find(p => !V.blocoDeCompleto(p, dados));
        return falta ? 'Complete ' + falta.nome + ' antes de assinar.' : '';
      };
      const res = mudar(id, regra, r => {
        r.d = derivados({ ...r.d, ...d });
        r.docs = Object.fromEntries(Object.entries(r.docs || {}).filter(([, doc]) => doc.st === 'ok'));
        registrarTermos(r, ['Termo 3', 'Termo 4', 'Termo 5']);
        delete r.perfilPrazo;
        mudarStatus(r, ST.AGUARDANDO_LIBERACAO, r.d.nome_completo + ' (responsável)', 'Perfil 100% e termos assinados (AI-10)');
      });
      if (res.ok) avisar('AI-10', res.cadastro);
      return res;
    },

    // AI-09 · Dar mais 5 dias.
    maisPrazo(id) {
      return mudar(id, bloqueio.prazo, r => {
        r.perfilPrazo = somarDias(agora(), PRAZO_PERFIL_DIAS).toISOString();
        r.lembretesPerfil = 0;
        delete r.aviso09;
        base.historico(r, 'Mais 5 dias para completar o perfil · até ' + dataBR(r.perfilPrazo) + ' · ' + quem());
      });
    },

    // Conferência dos 8 documentos (ok/erro individual). Erro volta ao perfil + AI-04 com os itens.
    conferirDocs(id, conferencia) {
      const erros = Object.entries(conferencia || {}).filter(([, doc]) => doc.st === 'erro');
      const res = mudar(id, bloqueio.conferir, r => {
        r.docs = { ...conferencia };
        r.docsPor = quem();
        r.docsEm = LS.agora();
        if (!erros.length) {
          r.docsOk = true;
          base.historico(r, 'Documentos conferidos: 8 de 8 corretos · ' + quem());
          return;
        }
        r.docsOk = false;
        r.perfilPrazo = somarDias(agora(), PRAZO_PERFIL_DIAS).toISOString();
        r.lembretesPerfil = 0;
        const lista = erros.map(([chave, doc]) => nomeDoc(chave) + ': ' + doc.motivo).join('; ');
        mudarStatus(r, ST.PERFIL_INCOMPLETO, quem(), 'Documentos com erro', lista);
      });
      if (res.ok && erros.length) {
        const itens = erros.map(([chave, doc]) => '• ' + nomeDoc(chave) + ': ' + doc.motivo).join('\n');
        avisar('AI-04', res.cadastro, { itens_faltando: itens, link_cadastro: LS.raiz + MOD.caminho + '#/perfil' });
      }
      return res;
    },

    // "Quero aprovar essa administradora": ATIVA + AI-11 + próxima revalidação.
    liberar(id) {
      const res = mudar(id, bloqueio.liberar, r => {
        r.liberada = { por: quem(), em: LS.agora() };
        r.revalidarEm = somarMeses(agora(), mesesDe(r.verificacao.v_periodicidade)).toISOString();
        mudarStatus(r, ST.ATIVA, quem(), 'Administradora liberada (AI-11)', 'Próxima revalidação em ' + dataBR(r.revalidarEm));
      });
      if (res.ok) avisar('AI-11', res.cadastro);
      return res;
    },

    // C12 · decisão de renovação: liberar por meses, bloquear por dias ou desligar.
    decidirRenovacao(id, v) {
      const erros = V.renovacao(v);
      if (Object.keys(erros).length) return resultado(null, 'Preencha a decisão.', { erros });
      const opcao = String(v.r_decisao).charAt(0);
      if (opcao === '3' && !String(v.r_motivo || '').trim()) return resultado(null, 'Informe os motivos do desligamento.');
      if (opcao === '3' && String(v.r_motivo).split('\n').length > 5) return resultado(null, 'Use no máximo 5 linhas.');
      const n = parseInt(v.r_quantidade, 10);
      return mudar(id, bloqueio.renovar, r => {
        r.renovacao = { decisao: v.r_decisao, quantidade: n || '', motivo: v.r_motivo || '', por: quem(), em: LS.agora(), venceuEm: dataBR(r.revalidarEm) };
        if (opcao === '1') {
          r.revalidarEm = somarMeses(agora(), n).toISOString();
          mudarStatus(r, ST.ATIVA, quem(), 'Renovação (C12): liberada por mais ' + n + ' meses', 'Próxima revalidação em ' + dataBR(r.revalidarEm));
          return;
        }
        if (opcao === '2') {
          r.bloqueadaAte = somarDias(agora(), n).toISOString();
          mudarStatus(r, ST.BLOQUEADA, quem(), 'Renovação (C12): envios bloqueados por ' + n + ' dias', 'Até ' + dataBR(r.bloqueadaAte));
          return;
        }
        r.desligamento = { motivo: v.r_motivo, por: quem(), em: LS.agora() };
        mudarStatus(r, ST.DESLIGADA, quem(), 'Renovação (C12): desligada da rede', v.r_motivo);
      });
    },

    // Suspensão manual pela ADM (reclamação grave, por exemplo). Sai do Diretório.
    suspender(id, motivo) {
      const erro = textoObrigatorio(motivo, 'Informe o motivo da suspensão.');
      if (erro) return resultado(null, erro);
      return mudar(id, bloqueio.suspender, r => {
        r.suspensao = { motivo, por: quem(), em: LS.agora() };
        mudarStatus(r, ST.SUSPENSA, quem(), 'Suspensa pela ADM', motivo);
      });
    },

    // Reportar Problema (corretor, discreto): só a ADM vê o relato.
    reportar(id, texto, por) {
      const erros = V.reporte({ rp_texto: texto });
      if (Object.keys(erros).length) return resultado(null, 'Descreva o problema.', { erros });
      const autor = LS.convite.normalizar(por);
      if (!autor) return resultado(null, 'Entre com a sua conta de corretor ou líder para reportar.');
      return mudar(id, r => (r.status === ST.ATIVA ? '' : 'Só administradoras ativas no Diretório recebem relatos.'), r => {
        r.reportes = r.reportes || [];
        r.reportes.push({
          id: 'RP-' + (r.reportes.length + 1),
          por: autor,
          em: LS.agora(),
          texto: String(texto).trim(),
          st: 'aberto'
        });
        base.historico(r, 'Problema reportado por corretor (visível só para a ADM)');
      });
    },
    tratarReporte(id, reporteId, nota) {
      const erro = textoObrigatorio(nota, 'Registre o que foi feito.');
      if (erro) return resultado(null, erro);
      return mudar(id, r => ((r.reportes || []).some(x => x.id === reporteId && x.st === 'aberto') ? '' : 'Relato não encontrado ou já tratado.'), r => {
        const rp = r.reportes.find(x => x.id === reporteId);
        rp.st = 'tratado';
        rp.nota = nota;
        rp.tratadoPor = quem();
        rp.tratadoEm = LS.agora();
        base.historico(r, 'Relato ' + reporteId + ' tratado · ' + quem() + ' · ' + nota);
      });
    },

    // Prazos automáticos: AI-08 (diário 12 h, 5 dias), AI-09 (5 dias), AI-12 (revalidação) e fim do bloqueio.
    verificarPrazos() {
      const hoje = agora();
      const lista = base.lista();
      const avisos = [];
      let mudou = false;
      for (const r of lista) {
        if (r.status === ST.PERFIL_INCOMPLETO) {
          const dia = diaChave(hoje);
          const lembretes = r.lembretesPerfil || 0;
          if (!prazoVencido(r) && hoje.getHours() >= HORA_LEMBRETE && r.ultimoLembrete !== dia && lembretes < LEMBRETES_PERFIL) {
            r.lembretesPerfil = lembretes + 1;
            r.ultimoLembrete = dia;
            base.historico(r, 'Lembrete diário de perfil incompleto (AI-08) · ' + r.lembretesPerfil + ' de ' + LEMBRETES_PERFIL);
            avisos.push(['AI-08', r]);
            mudou = true;
          }
          if (prazoVencido(r) && !r.aviso09) {
            r.aviso09 = LS.agora();
            base.historico(r, 'Perfil não completado em 5 dias (AI-09)');
            avisos.push(['AI-09', r]);
            mudou = true;
          }
        }
        if (r.status === ST.ATIVA && r.revalidarEm && new Date(r.revalidarEm) <= hoje) {
          delete r.renovacao;
          mudarStatus(r, ST.RENOVACAO, SISTEMA, 'Prazo de revalidação vencido (AI-12)', dataBR(r.revalidarEm));
          avisos.push(['AI-12', r]);
          mudou = true;
        }
        if (r.status === ST.BLOQUEADA && r.bloqueadaAte && new Date(r.bloqueadaAte) <= hoje) {
          r.revalidarEm = somarMeses(hoje, mesesDe(r.verificacao?.v_periodicidade)).toISOString();
          delete r.bloqueadaAte;
          mudarStatus(r, ST.ATIVA, SISTEMA, 'Fim do bloqueio temporário');
          mudou = true;
        }
      }
      if (mudou) base.gravarLista(lista);
      for (const [cod, r] of avisos) avisar(cod, r, { prazo: dataBR(r.revalidarEm) });
      return avisos.length;
    }
  };

  // Nome do documento pelo campo de upload (C08).
  const camposDocs = () => D.perfil.find(p => p.slug === 'documentos').secoes.flatMap(s => s.campos);
  const nomeDoc = chave => camposDocs().find(f => f.id === chave)?.l || chave;

  return Object.freeze({
    ...base,
    cpfTeste: LS.cpfTeste,
    cnpjTeste,
    nome,
    cidade,
    telefone,
    percentual,
    reportesAbertos,
    prazoVencido,
    dataBR,
    aguardaAdm,
    grupoCadastro,
    FILAS,
    naFila,
    encerrada,
    diretorio,
    duplicada,
    cnpjUsado,
    pessoaNaRede,
    irregularidades,
    verificacaoRegular,
    camposDocs,
    nomeDoc,
    indicadorLogado,
    bloqueio,
    feito,
    acoes,
    // Só para testes automatizados: fixa o relógio usado pelas regras de prazo.
    definirRelogio(fn) {
      relogio = fn || (() => new Date());
    }
  });
})();
