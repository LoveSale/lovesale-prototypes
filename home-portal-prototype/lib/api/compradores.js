/* Compradores (job v11) · dados fictícios e REGRAS do módulo (window.ApiCompradores). Toda ação que muda um comprador fica em API.acoes.
   - Login rápido pelo WhatsApp: o mesmo número entra no mesmo cadastro (nunca dois compradores com o mesmo WhatsApp).
   - Cada cadastro salvo (básico, imóvel desejado, perfil financeiro) já cai no grid NOVOS COMPRADORES da ADM.
   - Distribuição: ADM → líder de vendas da cidade (ENVIAR PARA LÍDER COMPRADOR) → liderado (ENVIAR PARA LIDERADO).
   - LGPD: a ADM vê todos; o líder vê só os compradores enviados a ele; o corretor vê só os compradores dele.
   - Cada movimento do comprador (favoritou, quer visita, quer simulação, precisa vender, resumo do pedido) vira um botão nos 3 grids.
   Líderes e corretores vêm das bases dos módulos Líderes e Corretores (neste navegador); sem base, entra uma amostra fictícia.
   Persistência local: ls-compradores-v1. Depende do kit (LS), de CompradoresDados e de ValidacaoCompradores. */
(() => {
  'use strict';

  const LS = window.LS;
  const D = window.CompradoresDados;
  const V = window.ValidacaoCompradores;
  const NS = 'ls-compradores-v1';
  const st = LS.store(NS);
  const HORA = 3600000;
  const DIA = 24 * HORA;
  const PAGINA = 'app/dashboard/compradores/index.html';

  const agora = () => Date.now();
  const quando = ms => (ms ? new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const norm = v =>
    String(v || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
      .toLowerCase();
  const erro = txt => ({ ok: false, erro: txt });

  // ---------- líderes e corretores (bases dos outros módulos, lidas só em tempo de execução) ----------
  // Amostra só quando a base do módulo ainda não existe neste navegador (mesmos códigos das sementes de Líderes e Corretores).
  const AMOSTRA_LIDERES = [
    { id: 'LID-0001', nome: 'Renato Guimarães Prado', cidade: 'Santos' },
    { id: 'LID-0006', nome: 'Juliana Moreira Castro', cidade: 'Santos' },
    { id: 'LID-0008', nome: 'Paulo Henrique Viana', cidade: 'Praia Grande' },
    { id: 'LID-0009', nome: 'Simone Arantes Lima', cidade: 'São Vicente' }
  ];
  const AMOSTRA_CORRETORES = [
    { id: 'CRT-0001', nome: 'Mariana Alves Ribeiro', lider: 'LID-0001', cidade: 'Santos' },
    { id: 'CRT-0002', nome: 'Diego Fontes Carvalho', lider: 'LID-0001', cidade: 'Santos' },
    { id: 'CRT-0003', nome: 'Larissa Nogueira Pinto', lider: 'LID-0001', cidade: 'São Vicente' },
    { id: 'CRT-0011', nome: 'Thiago Rezende Matos', lider: 'LID-0008', cidade: 'Praia Grande' },
    { id: 'CRT-0012', nome: 'Camila Duarte Freitas', lider: 'LID-0009', cidade: 'São Vicente' }
  ];
  const ST_LIDER = ['ativo', 'verificado'];
  function base(api, ns) {
    try {
      const l = window[api]?.lista?.();
      if (Array.isArray(l)) return l;
    } catch (e) {
      /* base com erro: usa o armazenamento */
    }
    const salvos = LS.store(ns).ler('cadastros', null);
    return Array.isArray(salvos) ? salvos : null;
  }
  function lideres() {
    const l = base('ApiLideres', 'ls-lideres-v1');
    if (!l) return AMOSTRA_LIDERES.slice();
    return l
      .filter(r => ST_LIDER.includes(r.status))
      .map(r => ({ id: r.id, nome: r.d?.nome_completo || r.id, cidade: r.d?.cidade_atuacao || r.d?.cidade || '' }));
  }
  function corretores() {
    const l = base('ApiCorretores', 'ls-corretores-v1');
    if (!l) return AMOSTRA_CORRETORES.slice();
    return l
      .filter(r => r.status === 'ativo')
      .map(r => ({ id: r.id, nome: r.d?.nome_completo || r.id, lider: r.lider_id || '', cidade: r.d?.cidade_atuacao || r.d?.cidade_desejada || '' }));
  }
  const lider = id => lideres().find(l => l.id === id) || null;
  const corretor = id => corretores().find(c => c.id === id) || null;
  const liderados = liderId => corretores().filter(c => c.lider === liderId);
  // Líderes da cidade onde o comprador quer comprar (botão LÍDER). Sem líder na cidade: todos, para a ADM escolher.
  function lideresDaCidade(cidade) {
    const todos = lideres().map(l => ({ ...l, liderados: liderados(l.id).length }));
    const daCidade = todos.filter(l => norm(l.cidade) === norm(cidade));
    return { daCidade: daCidade.length > 0, lista: daCidade.length ? daCidade : todos };
  }

  // ---------- semente (compradores fictícios) ----------
  const codigo = n => D.SIGLA + '-' + String(n).padStart(4, '0');
  const indicadoPor = c => c.nome + (c.cidade ? ' · ' + c.cidade : ''); // mesmo texto da lista "Corretor que indicou"
  const pessoa = (l, campos) => (l ? { id: l.id, nome: l.nome, ...campos } : null);
  function semente() {
    const t = agora();
    // O primeiro corretor da base (CRT-0001) e o líder dele: abrindo o grid do corretor, ele já vê um comprador de exemplo.
    const C1 = corretor('CRT-0001') || AMOSTRA_CORRETORES[0];
    const L1 = lider(C1.lider) || lider('LID-0001') || AMOSTRA_LIDERES[0];
    const basico = (nome, extra) => ({
      nome_completo: nome,
      email: LS.primeiroNome(nome).toLowerCase() + '.compradora@example.invalid',
      cpf: LS.cpfTeste(731300 + nome.length * 7 + nome.charCodeAt(0)),
      cidade_compra: 'Santos',
      origem: 'Instagram',
      horario: 'Tarde',
      atendimento: 'WhatsApp',
      aceite_lgpd: true,
      aceite_whatsapp: true,
      ...extra
    });
    const imovel = extra => ({
      tipo_imovel: ['Apartamento'],
      finalidade: 'Morar',
      nao_pode_faltar: 'Varanda e boa iluminação.',
      cidades_interesse: 'Santos',
      bairros: 'Gonzaga, Embaré',
      valor_de: 'R$ 450.000,00',
      valor_ate: 'R$ 700.000,00',
      dormitorios: '2',
      banheiros: '2',
      vagas: '1',
      andar: 'Do 4º ao 7º andar',
      elevador: 'Sim',
      lazer: ['Piscina', 'Churrasqueira'],
      estado: 'Usado',
      animais: 'Sim',
      perto_de: ['Praia', 'Comércio'], praia_distancia: '2 quadras mar',
      prazo: 'Até 6 meses',
      ja_viu: 'Não',
      ...extra
    });
    const financeiro = {
      forma_pagamento: 'Financiamento',
      renda: 'R$ 14.000,00',
      tipo_trabalho: 'CLT',
      entrada: 'R$ 120.000,00',
      fgts: 'R$ 35.000,00',
      bem_troca: 'Não',
      simulacao_agora: 'Depois',
      aceite_declaracao: true
    };
    const reg = (n, whatsapp, d, extra = {}) => ({
      id: codigo(n),
      whatsapp,
      criadoEm: t - (extra.horas || 1) * HORA,
      d: { whatsapp, ...d },
      salvas: {},
      origem: d.origem || '',
      lider: null,
      corretor: null,
      movimentos: [],
      resumosContato: [],
      envios: [],
      favoritos: [],
      recebidos: [],
      hist: [[quando(t - (extra.horas || 1) * HORA), 'Login rápido pelo WhatsApp']],
      ...extra
    });
    const salvas = (...slugs) => Object.fromEntries(slugs.map(s => [s, t - 2 * HORA]));
    const lista = [
      reg(1, '(13) 90000-1101', { ...basico('Mariana Costa Teixeira'), ...imovel({ bairros: 'Gonzaga, Embaré, Aparecida', valor_ate: 'R$ 800.000,00' }), ...financeiro, autoriza_consulta_spc: true }, {
        horas: 70,
        salvas: salvas('basico', 'imovel', 'financeiro'),
        caminho: 'completo',
        lider: pessoa(L1, { cidade: L1.cidade, em: t - 60 * HORA }),
        corretor: pessoa(C1, { em: t - 50 * HORA }),
        movimentos: [
          { tipo: 'favoritou', em: t - 20 * HORA, imovel: 'IM-2101' },
          { tipo: 'favoritou', em: t - 19 * HORA, imovel: 'IM-2102' },
          { tipo: 'visita', em: t - 5 * HORA, imovel: 'IM-2101' }
        ],
        favoritos: ['IM-2101', 'IM-2102'],
        recebidos: ['IM-2101', 'IM-2102', 'IM-2103'],
        envios: [{ tipo: 'imoveis', em: t - 30 * HORA, por: C1.nome }]
      }),
      reg(2, '(13) 90000-1102', {
        ...basico('Paulo Roberto Siqueira', {
          cidade_compra: 'São Vicente',
          origem: LS.cadastroBasico.INDICADO_CORRETOR,
          corretor_indicacao: indicadoPor(C1)
        }),
        ...imovel({ tipo_imovel: ['Sobrado'], cidades_interesse: 'São Vicente', bairros: 'Itararé', valor_ate: 'R$ 550.000,00' })
      }, {
        horas: 30,
        salvas: salvas('basico', 'imovel'),
        caminho: 'completo',
        lider: pessoa(L1, { cidade: L1.cidade, em: t - 20 * HORA }),
        movimentos: [{ tipo: 'simulacao', em: t - 3 * HORA }]
      }),
      reg(3, '(13) 90000-1103', {
        ...basico('Ana Lúcia Brandão', {
          cidade_compra: 'Praia Grande',
          origem: 'Outro',
          origem_outro: 'Indicação de uma amiga'
        })
      }, {
        horas: 26,
        salvas: salvas('basico'),
        caminho: 'resumo',
        resumo: { texto: 'Procuro casa de 2 dormitórios perto da praia, até R$ 450 mil, para mudar em 3 meses.', em: t - 25 * HORA },
        movimentos: [{ tipo: 'resumo', em: t - 25 * HORA }]
      }),
      reg(4, '(13) 90000-1104', { nome_completo: 'Sérgio Antunes Braga' }, { horas: 2 }),
      reg(5, '(13) 90000-1105', {
        ...basico('Fernanda Lopes Aguiar', { cidade_compra: 'Guarujá', origem: 'Facebook' }),
        ...imovel({ cidades_interesse: 'Guarujá', bairros: 'Pitangueiras' })
      }, {
        horas: 8,
        salvas: salvas('basico', 'imovel'),
        caminho: 'completo',
        movimentos: [{ tipo: 'vender', em: t - 7 * HORA }]
      })
    ];
    return lista;
  }

  // ---------- armazenamento ----------
  function lista() {
    let l = st.ler('cadastros', null);
    if (!Array.isArray(l)) {
      l = semente();
      st.gravar('cadastros', l);
    }
    // Cadastros antigos guardavam um tipo de imóvel só; agora é uma lista.
    for (const r of l) if (typeof r?.d?.tipo_imovel === 'string') r.d.tipo_imovel = r.d.tipo_imovel ? [r.d.tipo_imovel] : [];
    return l;
  }
  const gravar = l => st.gravar('cadastros', l);
  const obter = id => lista().find(r => r.id === id) || null;
  const porWhatsapp = tel => lista().find(r => LS.dig(r.whatsapp) === LS.dig(tel)) || null;
  function atualizar(id, fn) {
    const l = lista();
    const r = l.find(x => x.id === id);
    if (!r) return erro('Comprador não encontrado.');
    const ret = fn(r);
    if (ret && ret.ok === false) return ret;
    if (!gravar(l)) return erro('Não foi possível salvar neste navegador (espaço cheio).');
    return { ok: true, r, ...(ret || {}) };
  }
  // Mudança que vem do formulário do comprador: parada depois do envio, se for a própria pessoa.
  const preencher = (id, fn) => atualizar(id, r => (travado(r) ? erro(TRAVADO) : fn(r)));
  const historico = (r, txt) => {
    r.hist = r.hist || [];
    r.hist.push([quando(agora()), txt]);
  };
  // Ficha na ADM: abrir fica registrado, como nos outros cadastros.
  const CONSULTAS = { ficha: 'abriu a ficha do cadastro' };
  const registrarConsultaFicha = (id, tipo) =>
    Object.hasOwn(CONSULTAS, tipo) && atualizar(id, r => historico(r, LS.quemAdm() + ' · ' + CONSULTAS[tipo])).ok;
  // Mensagens do cadastro: o comprador, o líder e o corretor recebem em MINHAS MENSAGENS (lib/api/todas-mensagens.js entrega).
  const mensagens = () => st.ler('mensagens', []) || [];
  function avisar(ret, cod, modelo, { destinos = null, total = '', pedido = '' } = {}) {
    if (!ret.ok) return ret;
    const r = ret.r;
    const v = { nome: nome(r), codigo: r.id, total, pedido };
    const id = 'm-' + agora() + '-' + Math.random().toString(36).slice(2, 10);
    const nova = { id, ts: agora(), quando: LS.agora(), lida: false, cod, titulo: modelo.titulo,
      texto: modelo.texto.replace(/\[(nome|codigo|total|pedido)\]/g, (_, k) => v[k]), para: destinos ? 'Rede' : 'Comprador', reg: r.id, ...(destinos ? { destinos } : {}) };
    st.gravar('mensagens', [nova, ...mensagens()].slice(0, 300));
    return ret;
  }
  // O corretor deixou de atender o comprador: o aviso do envio some, se ele ainda não leu; se já leu, recebe outro dizendo que foi cancelado.
  function avisarCancelado(ret, corretorId) {
    if (!ret.ok || !corretorId) return ret;
    const envio = m => m.reg === ret.r.id && m.titulo === D.AVISOS.corretor.titulo && !!m.destinos?.includes(corretorId);
    const jaLeu = window.ApiTodasMensagens?.retirarAviso('compradores', corretorId, envio);
    return jaLeu ? avisar(ret, D.AVISOS['corretor-cancelado'].codigo, D.AVISOS['corretor-cancelado'], { destinos: [corretorId] }) : ret;
  }
  const lembretes = () => st.ler('lembretes', []) || [];
  const meusLembretes = por => lembretes().filter(x => x.por === por);
  const proximo = () => codigo(lista().reduce((n, r) => Math.max(n, +String(r.id).split('-')[1] || 0), 0) + 1);

  // ---------- situação ----------
  function etapa(r) {
    const s = r.salvas || {};
    if (s.basico && s.imovel && s.financeiro) return D.ETAPAS.COMPLETO;
    if (s.basico && s.imovel) return D.ETAPAS.IMOVEL;
    if (s.basico) return D.ETAPAS.BASICO;
    return D.ETAPAS.LOGIN;
  }
  // ---------- etapas do cadastro (21/12/2026) ----------
  // Etapa resolvida: salva ou, nas opcionais (perfil financeiro e permuta), pulada pelo comprador.
  const resolvida = (r, slug) => !!r.salvas?.[slug] || !!r.puladas?.[slug];
  const pulada = (r, slug) => !r.salvas?.[slug] && !!r.puladas?.[slug];
  // Cadastros de antes das etapas (sem r.fluxo) com os 3 cadastros salvos já contam como concluídos.
  const concluido = r => !!r.concluidoEm || (!r.fluxo && etapa(r) === D.ETAPAS.COMPLETO);
  // Cadastro enviado: a própria pessoa só consulta (28/12/2026). A equipe ainda completa pelo telefone.
  const travado = r => concluido(r) && st.ler('sessao', null)?.id === r.id;
  const TRAVADO = 'O seu cadastro já foi enviado e é só para consulta. Para alterar, fale com o suporte.';
  // Etapa que impede o envio: obrigatória sem salvar ou resposta apagada numa edição não salva (o rascunho grava ao digitar).
  const etapaPendente = r =>
    D.PASSOS.find(p => !resolvida(r, p.slug) || (r.salvas?.[p.slug] && Object.keys(validar(r, p.slug, r.d)).length)) || null;
  // Primeira tela que falta, na ordem do cadastro. As mensagens (pedido, escolha, troca) ficam entre as etapas.
  // Quem mandou só o resumo do pedido não terminou o cadastro: segue para a etapa 2 (22/12/2026).
  function proximaTela(r) {
    if (concluido(r)) return 'area';
    if (!r.salvas?.basico) return 'basico';
    if (!r.caminho) return 'pedido';
    if (r.caminho === 'resumo' && !r.salvas?.imovel) return r.resumo ? 'detalhar' : 'resumo';
    if (!r.salvas?.imovel) return 'imovel';
    if (!resolvida(r, 'financeiro')) return r.escolhaFinanceiro === 'perfil' ? 'financeiro' : 'escolha';
    if (!resolvida(r, 'permuta')) return r.querPermuta ? 'permuta' : 'troca';
    return 'conferir';
  }
  // Uma etapa só abre depois das anteriores; quem ainda não respondeu a mensagem dela passa pela mensagem antes.
  function liberada(r, slug) {
    if (concluido(r)) return true;
    const i = D.PASSOS.findIndex(p => p.slug === slug);
    return D.PASSOS.slice(0, i).every(p => resolvida(r, p.slug)) && (i < 1 || r.caminho === 'completo' || !!r.resumo);
  }
  const nome = r => r.d?.nome_completo || r.d?.lembrar_nome || 'Comprador sem nome';
  const cidade = r => r.d?.cidade_compra || V.lista(r.d?.cidades_interesse)[0] || '';
  const origem = r => r.d?.origem || (r.link ? 'Convite de ' + r.link.nome : '');
  const valorMaximo = r => r.d?.valor_ate || '';
  const outroComCpf = id => cpf => !!LS.dig(cpf) && lista().some(x => x.id !== id && LS.dig(x.d?.cpf) === LS.dig(cpf));
  const validar = (r, slug, d) => V.validar(slug, d, { outroComCpf: outroComCpf(r.id) });
  // Movimentos agrupados por tipo, na ordem em que apareceram (um botão por tipo, com a contagem).
  function movimentos(r) {
    const grupos = new Map();
    for (const m of r.movimentos || []) {
      const g = grupos.get(m.tipo) || { tipo: m.tipo, n: 0, ultimo: 0 };
      g.n += 1;
      g.ultimo = Math.max(g.ultimo, m.em);
      grupos.set(m.tipo, g);
    }
    return [...grupos.values()];
  }
  // ---------- imóveis da rede (29/12/2026) ----------
  // Lê os cadastros de imóveis deste navegador, sem gravar neles. Entra só o que está à venda, aprovado pela ADM e liberado para toda a rede.
  const centavos = v => Number(LS.dig(v) || 0);
  const soEquipe = p => p?.tipo === 'EQUIPE' && agora() < new Date(p.confirmadoEm).getTime() + p.dias * DIA;
  function estaNaRede(x, loja) {
    if (!x.finalizadoEm || !x.aprovadoEm || x.recusadoEm || x.vendidoEm || x.exclusividadeTravada) return false;
    const periodo = loja ? x.exclusividade : x.disponivel;
    if (loja && !periodo) return false;
    // Lojas liberadas para a rede continuam nela; nos outros tipos, a exclusividade encerrada tira o imóvel.
    if (x.liberadaEm && !(loja && periodo.tipo === 'REDE')) return false;
    return !soEquipe(periodo);
  }
  const imovelDaRede = (fonte, [id, bairro, cid, valor, dormitorios = '', tipoLoja = '']) => {
    const tipo = tipoLoja || fonte.tipo;
    return { id, tipo, bairro, cidade: cid, valor, dormitorios, pagina: fonte.pagina, titulo: tipo + ' · ' + bairro };
  };
  function daFonte(fonte) {
    const salvos = LS.store(fonte.ns).ler('cadastros', null);
    if (!Array.isArray(salvos)) return D.EXEMPLOS_IMOVEIS[fonte.pagina].map(x => imovelDaRede(fonte, x));
    const loja = fonte.pagina === 'lojas';
    return salvos
      .filter(x => estaNaRede(x, loja) && centavos(x.dados?.financeiro?.valor_venda) && !/^loca/i.test(x.dados.financeiro.finalidade || ''))
      .map(x => {
        const { bairro = '', cidade_uf: cidadeUf = '', tipo_loja: tipoLoja = '' } = x.dados.inicial || {};
        const quartos = x.dados.especificacoes?.dormitorios || x.dados.benfeitorias?.dormitorios || '';
        const nomeLoja = loja && tipoLoja ? (/shopping/i.test(tipoLoja) ? 'Loja de shopping' : 'Loja de rua') : '';
        return imovelDaRede(fonte, [x.id, bairro, cidadeUf.split(' / ')[0], x.dados.financeiro.valor_venda, String(quartos), nomeLoja]);
      });
  }
  const imoveisDaRede = () => D.FONTES_IMOVEIS.flatMap(daFonte);
  // O que a busca usa: cidade, até 3 bairros e preço de 15% abaixo do mínimo até 15% acima do máximo do pedido. Sem bairro ou sem preço, não filtra por ele.
  const MARGEM_PRECO = 0.15;
  function criterios(r) {
    const d = r.d || {};
    const de = centavos(d.valor_de) || centavos(d.valor_ate);
    const ate = centavos(d.valor_ate);
    const cidades = V.lista(d.cidades_interesse);
    return {
      cidades: cidades.length ? cidades : V.lista(d.cidade_compra),
      bairros: V.lista(d.bairros).slice(0, 3),
      de: Math.round(de * (1 - MARGEM_PRECO)),
      ate: ate ? Math.round(ate * (1 + MARGEM_PRECO)) : 0
    };
  }
  const tipoPedido = (r, tipo) => (D.TIPO_NO_PEDIDO[tipo] || [tipo]).some(t => (r.d?.tipo_imovel || []).includes(t));
  // Os tipos que o comprador pediu aparecem primeiro; depois, do menor para o maior preço.
  function compativeis(r) {
    const c = criterios(r);
    const semUf = v => norm(v).split(/ \/ | - /)[0];
    const cidades = c.cidades.map(semUf);
    const bairros = c.bairros.map(norm);
    if (!cidades.length) return [];
    return imoveisDaRede()
      .filter(i => cidades.includes(semUf(i.cidade)) && (!bairros.length || bairros.includes(norm(i.bairro))))
      .filter(i => centavos(i.valor) >= c.de && (!c.ate || centavos(i.valor) <= c.ate))
      .sort((a, b) => tipoPedido(r, b.tipo) - tipoPedido(r, a.tipo) || centavos(a.valor) - centavos(b.valor));
  }
  const imovel = id => imoveisDaRede().find(i => i.id === id) || D.IMOVEIS.find(i => i.id === id) || null;
  // Endereço do imóvel no módulo dele.
  const linkImovel = i => LS.raiz + 'app/dashboard/' + i.pagina + '/index.html#/' + (i.pagina === 'lojas' ? 'imovel/' + i.id + '/final' : 'ver/' + i.id);

  // ---------- quem vê (LGPD) ----------
  // perfil: { papel: 'adm' } · { papel: 'lider', id: 'LID-0001' } · { papel: 'corretor', id: 'CRT-0001' }
  function visivel(r, perfil) {
    if (!perfil || perfil.papel === 'adm') return true;
    if (perfil.papel === 'lider') return r.lider?.id === perfil.id;
    if (perfil.papel === 'corretor') return r.corretor?.id === perfil.id;
    return false;
  }
  // Busca do grid: nome, código ou WhatsApp. Texto com letra (ex.: CMP-0001) não procura no telefone.
  function acha(r, texto) {
    const numero = /\p{L}/u.test(texto) ? '' : LS.dig(texto);
    return norm(nome(r)).includes(norm(texto)) || norm(r.id).includes(norm(texto)) || (numero.length > 3 && LS.dig(r.whatsapp).includes(numero));
  }
  function grade(perfil, filtro = {}) {
    return lista()
      .filter(r => visivel(r, perfil))
      .filter(r => !filtro.cidade || norm(cidade(r)) === norm(filtro.cidade))
      .filter(r => !filtro.origem || origem(r) === filtro.origem)
      .filter(r => !filtro.etapa || etapa(r) === filtro.etapa)
      .filter(r => !filtro.busca || acha(r, filtro.busca))
      .sort((a, b) => b.criadoEm - a.criadoEm);
  }
  const opcoesFiltro = perfil => {
    const l = grade(perfil);
    const unicos = xs => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return { cidades: unicos(l.map(cidade)), origens: unicos(l.map(origem)), etapas: Object.values(D.ETAPAS) };
  };
  const hoje = ms => new Date(ms).toDateString() === new Date().toDateString();
  const chegaramHoje = () => lista().filter(r => hoje(r.criadoEm)).length;
  // Sugestão do Claude (seção 20): comprador sem líder há mais de 24 horas.
  const semLider24h = () => lista().filter(r => !r.lider && agora() - r.criadoEm > DIA);

  // ---------- SPC (fila compartilhada do módulo Correspondentes, carregada na ADM) ----------
  const RESULTADO_SPC = Object.freeze({ SEM_RESTRICOES: 'Sem restrições', COM_RESTRICOES: 'Possui restrições' });
  const filaSpc = () => window.ApiCorrespondentes?.consultas || null;

  // ---------- botões do grid: motivo do bloqueio e ação já feita (regras, não telas) ----------
  // SPC: só a ADM consulta ou encaminha (22/12/2026). Líder e corretor abrem o botão e veem o retorno da ADM (24/12/2026).
  function bloqueio(r, act, papel = 'adm') {
    if (act === 'cmp-spc') return papel === 'adm' ? bloqueioSpc(r) : '';
    if (act === 'cmp-imoveis' && !r.salvas?.imovel) return 'Libera depois do cadastro do imóvel desejado.';
    if (act === 'cmp-analise' && !r.salvas?.basico) return 'Libera depois do cadastro básico.';
    return '';
  }
  function bloqueioSpc(r) {
    if (!LS.dig(r.d?.cpf)) return 'Falta o CPF do comprador no cadastro básico.';
    if (!r.d.autoriza_consulta_spc) return 'O comprador ainda não autorizou a consulta do SPC (termo do resumo do cadastro).';
    return '';
  }
  // Retorno do SPC para o líder e o corretor: só a situação. Pendências, quem consultou e número do pedido ficam com a ADM (LGPD).
  const RETORNO_SPC = Object.freeze({
    SEM_RESTRICOES: { selo: 'Não possui restrições', cor: 'verde', texto: 'A ADM confirmou que este comprador não possui restrições no SPC.' },
    COM_RESTRICOES: {
      selo: 'Possui restrições', cor: 'vermelho',
      texto: 'A ADM confirmou que este comprador possui restrições no SPC. Os detalhes ficam com a ADM: fale com ela para saber como seguir.'
    },
    EM_CONSULTA: { selo: 'Consulta em andamento', cor: 'amarelo', texto: 'A ADM já pediu a consulta. O retorno aparece aqui assim que chegar.' },
    NAO_CONSULTADO: { selo: 'Ainda não consultado', cor: 'cinza', texto: 'O cadastro está pronto para a consulta. A ADM ainda não registrou o resultado.' },
    SEM_CPF: { selo: 'Falta o CPF', cor: 'cinza', texto: 'A ADM só consulta depois que o comprador preencher o CPF no cadastro básico.' },
    SEM_AUTORIZACAO: {
      selo: 'Falta a autorização', cor: 'cinza',
      texto: 'A ADM só consulta depois que o comprador autorizar a consulta do SPC, no resumo do cadastro.'
    }
  });
  function retornoSpc(r) {
    const semResultado = () => {
      if (r.spc?.status === 'aguardando') return 'EM_CONSULTA';
      if (!LS.dig(r.d?.cpf)) return 'SEM_CPF';
      return r.d.autoriza_consulta_spc ? 'NAO_CONSULTADO' : 'SEM_AUTORIZACAO';
    };
    const situacao = r.spc?.status === 'respondida' ? r.spc.resultado : semResultado();
    return { situacao, ...RETORNO_SPC[situacao], em: r.spc?.status === 'respondida' ? r.spc.em : 0 };
  }
  const TIPO_ENVIO = { 'cmp-zap': 'zap', 'cmp-pedido': 'pedido', 'cmp-analise': 'analise', 'cmp-imoveis': 'imoveis' };
  function feito(r, act) {
    if (act === 'cmp-spc') return r.spc?.status === 'respondida';
    if (act === 'cmp-resumo-contato') return (r.resumosContato || []).length > 0;
    const tipo = TIPO_ENVIO[act];
    return !!tipo && (r.envios || []).some(e => e.tipo === tipo);
  }

  // ---------- quem convida (Convidar comprador, na área de trabalho de todas as roles) ----------
  // por: "modulo:REG" (ex.: corretores:CRT-0001). Código sem módulo vale como corretor (links antigos).
  const PAPEIS = {
    advogados: 'advogado',
    correspondentes: 'correspondente bancário',
    fotografos: 'fotógrafo',
    investidores: 'investidor',
    locatarios: 'locatário',
    lideres: 'líder de vendas',
    corretores: 'corretor',
    administradoras: 'administradora',
    escreventes: 'escrevente de cartório',
    despachantes: 'despachante imobiliário'
  };
  function convidante(por) {
    const [modulo, reg] = String(por || '').includes(':') ? String(por).split(':') : ['corretores', String(por || '')];
    const cat = LS.modulos?.obter(modulo);
    if (!cat || !reg) return null;
    const c = modulo === 'corretores' ? corretor(reg) : null;
    const salvo = (LS.store(cat.ns).ler('cadastros', []) || []).find(x => x?.id === reg);
    const nomeSalvo = salvo?.d?.nome_completo || salvo?.d?.nome || salvo?.d?.nome_fantasia || '';
    const nome = c?.nome || nomeSalvo;
    if (!nome) return null;
    return { modulo, id: reg, nome, papel: PAPEIS[modulo] || cat.nome, corretor: c };
  }
  // Quem está logado em um cadastro deste navegador (sessão "<ns>:sessao" de cada módulo).
  const regLogado = modulo => {
    const cat = LS.modulos?.obter(modulo);
    return cat ? (LS.store(cat.ns).ler('sessao', {}) || {}).reg || '' : '';
  };
  const corretorLogado = () => corretor(regLogado('corretores'));
  const liderLogado = () => lider(regLogado('lideres'));

  // ---------- mensagens prontas ----------
  const linkCadastro = por => LS.raiz + PAGINA + '#/' + (por ? '?por=' + encodeURIComponent(por) : '');
  const textoLink = (quem, link) =>
    'Olá! Aqui é ' + (quem ? quem.nome + ', ' + quem.papel + ' da Rede Love Sale' : 'a Rede Love Sale') +
    '. Vamos encontrar seu imóvel? Toque em CONTINUAR no link e faça o seu cadastro: ' + link;
  const textoZap = (r, quem) =>
    'Olá, ' + LS.primeiroNome(nome(r)) + '! Aqui é ' + (quem || 'a Rede Love Sale') + '. ' +
    'Recebemos o seu cadastro de comprador e vamos ajudar você a encontrar o seu imóvel.';
  // Pedido do comprador: mensagem padrão com o link do formulário. Entrando com o mesmo WhatsApp, a pessoa abre o próprio cadastro.
  const textoPedido = (r, quem) =>
    LS.mensagensPadrao.usar('compradores:pedido-zap', { nome: LS.primeiroNome(nome(r)), quem: quem || 'a Rede Love Sale', link: linkCadastro('') }).texto;
  const linkZap = (tel, texto) => 'https://wa.me/55' + LS.dig(tel) + '?text=' + encodeURIComponent(texto);

  // ---------- ações (regras) ----------
  const acoes = {
    // Login rápido pelo WhatsApp. por: quem enviou o convite ("modulo:REG", botão Convidar comprador da área de trabalho).
    // nome: entra no básico e aparece no grid da ADM, do líder e do corretor desde o primeiro contato.
    loginRapido(whatsapp, { por = '', nome: digitado = '' } = {}) {
      const nomeCompleto = String(digitado || '').trim().replace(/\s+/g, ' ');
      const erros = {};
      if (!nomeCompleto) erros.login_nome = 'Informe o seu nome.';
      if (!LS.valido.tel(whatsapp)) erros.login_whatsapp = 'Informe um WhatsApp com DDD válido.';
      if (Object.keys(erros).length) return { ok: false, erro: Object.values(erros)[0], erros };
      const existe = porWhatsapp(whatsapp);
      if (existe) {
        // O nome já cadastrado não muda aqui (só na etapa Básico); quem estava sem nome passa a ter.
        if (LS.vazio(existe.d.nome_completo)) {
          st.gravar('sessao', { id: existe.id });
          return { ...atualizar(existe.id, r => { r.d.nome_completo = nomeCompleto; }), novo: false };
        }
        st.gravar('sessao', { id: existe.id });
        return { ok: true, r: existe, novo: false };
      }
      const l = lista();
      const quem = convidante(por);
      const c = quem?.corretor || null;
      const tel = LS.mascara('tel', whatsapp);
      const r = {
        id: proximo(),
        whatsapp: tel,
        criadoEm: agora(),
        fluxo: 2,
        d: { whatsapp: tel, nome_completo: nomeCompleto },
        salvas: {},
        puladas: {},
        origem: '',
        link: quem ? { id: quem.id, nome: quem.nome, papel: quem.papel, modulo: quem.modulo, em: agora() } : null,
        lider: null,
        corretor: null,
        movimentos: [],
        resumosContato: [],
        envios: [],
        favoritos: [],
        recebidos: [],
        hist: []
      };
      historico(r, 'Login rápido pelo WhatsApp' + (quem ? ' · convite enviado por ' + quem.nome + ' (' + quem.id + ' · ' + quem.papel + ')' : ''));
      // Grava dia, hora e quem convidou (briga de indicação). Convite de corretor: o comprador já é dele (e do líder dele).
      if (c) {
        r.corretor = { id: c.id, nome: c.nome, em: agora() };
        const l0 = c.lider ? lider(c.lider) : null;
        if (l0) r.lider = { id: l0.id, nome: l0.nome, cidade: l0.cidade, em: agora() };
      }
      l.push(r);
      if (!gravar(l)) return erro('Não foi possível salvar neste navegador (espaço cheio).');
      st.gravar('sessao', { id: r.id });
      return { ok: true, r, novo: true };
    },
    sair() {
      st.apagar('sessao');
      return { ok: true };
    },
    // Rascunho: guarda o que foi digitado, sem validar (a etapa só conta no grid depois do CONTINUAR).
    rascunho(id, slug, dados) {
      const ids = D.camposDe(slug).map(f => f.id);
      return preencher(id, r => {
        for (const k of ids) if (Object.hasOwn(dados, k) && D.camposDe(slug).find(f => f.id === k)?.travado !== true) r.d[k] = dados[k];
        if (slug === 'conferir' && dados.desmarcados_resumo) r.d.desmarcados_resumo = dados.desmarcados_resumo;
      });
    },
    // CONTINUAR / SALVAR: valida, grava e marca a etapa. Cada cadastro salvo já vai para a ADM.
    salvar(id, slug, dados) {
      if (!D.FORMULARIOS[slug]) return erro('Cadastro desconhecido.');
      return preencher(id, r => {
        const campos = D.camposDe(slug);
        const novo = { ...r.d };
        for (const f of campos) if (Object.hasOwn(dados, f.id) && f.travado !== true) novo[f.id] = dados[f.id];
        novo.whatsapp = r.whatsapp;
        const erros = validar(r, slug, novo);
        if (Object.keys(erros).length) return { ok: false, erro: 'Confira os campos em vermelho.', erros };
        // Limpa as respostas condicionais que ficaram escondidas (ex.: "Quem indicou?" depois de trocar a origem).
        for (const f of campos) if (f.se && !f.se(novo)) delete novo[f.id];
        // A cidade da compra (escolha do líder e filtro do grid) é a primeira das cidades de interesse.
        if (slug === 'imovel') novo.cidade_compra = V.lista(novo.cidades_interesse)[0];
        r.d = novo;
        const primeira = !r.salvas[slug];
        r.salvas[slug] = agora();
        if (r.puladas) delete r.puladas[slug];
        if (slug === 'basico') r.origem = novo.origem;
        historico(r, D.FORMULARIOS[slug].nome + (primeira ? ' salvo · já está no grid da ADM' : ' atualizado'));
        if (slug === 'financeiro' && novo.simulacao_agora === D.SIMULACAO_SIM) r.movimentos.push({ tipo: 'simulacao', em: agora() });
      });
    },
    // Tela 1.1: resumo do pedido ou pedido de imóvel completo.
    escolherCaminho(id, caminho) {
      if (!['resumo', 'completo'].includes(caminho)) return erro('Escolha uma opção.');
      return preencher(id, r => {
        r.caminho = caminho;
        historico(r, 'Mensagem P1.1 · ' + (caminho === 'resumo' ? 'quer passar só um resumo do pedido' : 'quer fazer o pedido de imóvel completo'));
      });
    },
    // Tela 1.2 → 1.3: o corretor recebe o resumo no grid (botão novo Resumo do pedido).
    enviarResumo(id, texto, cidadeCompra) {
      const erros = V.validar('resumo', { resumo_texto: texto, cidade_compra: cidadeCompra });
      if (Object.keys(erros).length) return { ok: false, erro: 'Informe a cidade e escreva o resumo do pedido.', erros };
      const ret = preencher(id, r => {
        r.d.cidade_compra = cidadeCompra;
        r.d.resumo_texto = texto;
        r.resumo = { texto, em: agora() };
        r.movimentos.push({ tipo: 'resumo', em: agora() });
        historico(r, 'Resumo do pedido enviado ao corretor');
      });
      return avisar(ret, D.MENSAGENS['P1.3'].codigo, D.MENSAGENS['P1.3']);
    },
    // Tela 1.5: precisa vender um imóvel primeiro (botão novo Precisa vender imóvel).
    precisaVender(id) {
      const repetido = (obter(id)?.movimentos || []).some(m => m.tipo === 'vender');
      const ret = atualizar(id, r => {
        if (!repetido) r.movimentos.push({ tipo: 'vender', em: agora() });
        historico(r, 'Mensagem P1.5 · precisa vender um imóvel primeiro');
      });
      return repetido ? ret : avisar(ret, D.MENSAGENS['P1.5'].codigo, D.MENSAGENS['P1.5']);
    },
    // Mensagem P2.1: preencher o perfil financeiro (etapa 3) ou fazer a análise de crédito (a etapa 3 fica para depois).
    escolherFinanceiro(id, escolha) {
      if (!['perfil', 'analise'].includes(escolha)) return erro('Escolha uma opção.');
      return preencher(id, r => {
        r.escolhaFinanceiro = escolha;
        if (escolha === 'analise' && !r.salvas.financeiro) r.puladas = { ...r.puladas, financeiro: agora() };
        if (escolha === 'analise') r.movimentos.push({ tipo: 'simulacao', em: agora() });
        historico(r, 'Mensagem P2.1 · ' + (escolha === 'perfil' ? 'vai enviar o perfil financeiro' : 'quer fazer a análise financeira'));
      });
    },
    // Mensagem P3.1: quer cadastrar o imóvel para dar na troca (etapa 4).
    querPermuta(id) {
      return preencher(id, r => {
        r.querPermuta = true;
        historico(r, 'Mensagem P3.1 · quer fazer permuta');
      });
    },
    // Pular uma etapa opcional. O que já foi salvo não se perde.
    pularEtapa(id, slug) {
      const passo = D.PASSOS.find(p => p.slug === slug);
      if (!passo?.opcional) return erro('Esta etapa é obrigatória.');
      return preencher(id, r => {
        if (r.salvas?.[slug]) return;
        r.puladas = { ...r.puladas, [slug]: agora() };
        historico(r, D.FORMULARIOS[slug].nome + ' · etapa pulada pelo comprador');
      });
    },
    // Resumo do cadastro › ENVIAR CADASTRO.
    concluir(id, d = {}) {
      const ret = atualizar(id, r => {
        if (concluido(r)) return erro('Este cadastro já foi enviado.');
        const falta = etapaPendente(r);
        if (falta) return erro('Confira a etapa ' + falta.nome + ' antes de enviar.');
        const termos = D.camposDe('conferir');
        const dados = { ...r.d, ...Object.fromEntries(termos.filter(f => Object.hasOwn(d, f.id)).map(f => [f.id, d[f.id]])) };
        if (Object.keys(LS.campos.validar(termos, dados)).length) return erro('Marque os termos obrigatórios do resumo.');
        r.d = LS.aceitesResumo.gravar(termos, dados);
        r.concluidoEm = agora();
        historico(r, 'Cadastro enviado pelo comprador');
      });
      return avisar(ret, D.AVISOS.concluido.codigo, D.AVISOS.concluido);
    },
    // Botão LÍDER (ADM): ENVIAR PARA LÍDER COMPRADOR.
    enviarParaLider(id, liderId) {
      const l0 = lider(liderId);
      if (!l0) return erro('Escolha um líder de vendas.');
      let anterior = '';
      const ret = atualizar(id, r => {
        if (r.lider?.id === l0.id) return erro(nome(r) + ' já está com ' + l0.nome + '.');
        r.lider = { id: l0.id, nome: l0.nome, cidade: l0.cidade, em: agora() };
        // Troca de líder: o corretor da equipe anterior deixa de ver o comprador.
        if (r.corretor && !liderados(l0.id).some(c => c.id === r.corretor.id)) {
          anterior = r.corretor.id;
          r.corretor = null;
        }
        historico(r, 'ADM enviou ao líder ' + l0.nome + ' (' + l0.id + ')');
      });
      avisarCancelado(ret, anterior);
      return avisar(ret, D.AVISOS.lider.codigo, D.AVISOS.lider, { destinos: [l0.id] });
    },
    // Botão LIDERADOS (líder): ENVIAR PARA LIDERADO. Só o líder do comprador pode enviar, e só a um liderado dele.
    enviarParaLiderado(id, corretorId, liderId) {
      const c = corretor(corretorId);
      if (!c) return erro('Escolha um liderado.');
      const ret = atualizar(id, r => {
        if (!r.lider || r.lider.id !== liderId) return erro('Este comprador não está com você.');
        if (c.lider !== liderId) return erro(c.nome + ' não é seu liderado.');
        r.corretor = { id: c.id, nome: c.nome, em: agora() };
        historico(r, 'Líder ' + r.lider.nome + ' enviou ao liderado ' + c.nome + ' (' + c.id + ')');
      });
      return avisar(ret, D.AVISOS.corretor.codigo, D.AVISOS.corretor, { destinos: [c.id] });
    },
    // Desfaz o envio ao liderado: o comprador volta para o líder como Novo e sai da área do corretor.
    cancelarEnvioLiderado(id, liderId) {
      const corretorId = obter(id)?.corretor?.id;
      return avisarCancelado(atualizar(id, r => {
        if (!r.lider || r.lider.id !== liderId) return erro('Este comprador não está com você.');
        if (!r.corretor) return erro('Este comprador ainda não foi enviado para um corretor.');
        const { id: codigo, nome: quem } = r.corretor;
        r.corretor = null;
        historico(r, 'Líder ' + r.lider.nome + ' cancelou o envio ao liderado ' + quem + ' (' + codigo + ')');
      }), corretorId);
    },
    resumoContato(id, texto, por) {
      if (LS.vazio(texto)) return erro('Escreva o que foi conversado.');
      return atualizar(id, r => {
        r.resumosContato = r.resumosContato || [];
        r.resumosContato.push({ em: agora(), por, texto: String(texto).trim() });
        historico(r, 'Resumo do contato · ' + por);
      });
    },
    // Corrige um resumo já salvo: guarda quem editou e quando; a data da conversa não muda.
    editarResumoContato(id, indice, texto, por) {
      if (LS.vazio(texto)) return erro('Escreva o que foi conversado.');
      return atualizar(id, r => {
        const c = (r.resumosContato || [])[indice];
        if (!c) return erro('Este resumo não foi encontrado.');
        Object.assign(c, { texto: String(texto).trim(), editadoEm: agora(), editadoPor: por });
        historico(r, 'Resumo do contato editado · ' + por);
      });
    },
    // SPC registrado pela própria ADM. Se havia pedido aberto na fila do correspondente, ele é fechado.
    registrarSpc(id, resultado, pendencias = '') {
      const texto = String(pendencias || '').trim();
      if (!RESULTADO_SPC[resultado]) return erro('Escolha o resultado do SPC.');
      if (resultado === 'COM_RESTRICOES' && !texto) return erro('Com restrições, descreva as pendências.');
      const ret = atualizar(id, r => {
        const motivo = bloqueioSpc(r);
        if (motivo) return erro(motivo);
        r.spc = { status: 'respondida', resultado, pendencias: resultado === 'COM_RESTRICOES' ? texto : '', por: LS.quemAdm(), em: agora() };
        historico(r, 'SPC consultado pela ADM · ' + LS.quemAdm());
      });
      if (ret.ok) filaSpc()?.fecharPelaOrigem('compradores', id, RESULTADO_SPC[resultado]);
      return ret;
    },
    // SPC encaminhado: a ADM escolhe o correspondente, o pedido entra na fila de consultas (24 horas) e o correspondente é avisado.
    encaminharSpc(id, correspondenteId) {
      const r0 = obter(id);
      if (!r0) return erro('Comprador não encontrado.');
      const motivo = bloqueioSpc(r0);
      if (motivo) return erro(motivo);
      if (r0.spc?.status === 'aguardando') return erro('Já existe um pedido aberto: ' + r0.spc.pedido + '.');
      if (!correspondenteId) return erro('Escolha o correspondente.');
      if (!filaSpc()) return erro('A fila de consultas não está disponível nesta página.');
      const q = filaSpc().solicitar({
        tipo: 'SPC', modulo: 'compradores', ref_id: id, nome: nome(r0), cpf: r0.d.cpf, cidade: cidade(r0),
        consentimento: r0.d.autoriza_consulta_spc, correspondente_id: correspondenteId
      });
      if (!q.ok) return q;
      const responsavel = filaSpc().obter(q.id).correspondente_nome;
      const ret = atualizar(id, r => {
        r.spc = { status: 'aguardando', pedido: q.id, correspondente_id: correspondenteId, por: responsavel, em: agora() };
        historico(r, 'SPC encaminhado pela ADM para ' + responsavel + ' · pedido ' + q.id);
      });
      if (!ret.ok) {
        filaSpc().cancelarPelaOrigem('compradores', id, 'o cadastro do comprador não foi salvo');
        return ret;
      }
      // O Superadmin é a própria ADM: não recebe mensagem de correspondente.
      return correspondenteId === 'SUPERADMIN' ? ret : avisar(ret, D.AVISOS.spc.codigo, D.AVISOS.spc, { destinos: [correspondenteId], pedido: q.id });
    },
    // Resposta do correspondente (fila de consultas). Só vale para o pedido que está aberto no cadastro.
    receberSpc(q) {
      return atualizar(q.ref_id, r => {
        if (r.spc?.status !== 'aguardando' || r.spc.pedido !== q.id) return erro('Este pedido não está aberto no cadastro.');
        r.spc = { ...r.spc, status: 'respondida', resultado: q.resultado, pendencias: q.pendencias_texto || '', correspondente_id: q.correspondente_id,
          por: q.correspondente_nome || r.spc.por, em: agora() };
        historico(r, 'SPC respondido por ' + r.spc.por + ' · pedido ' + q.id);
      });
    },
    // Envios do grid: zap, pedido do comprador, análise / crédito e imóveis compatíveis.
    enviar(id, act, por) {
      const tipo = TIPO_ENVIO[act];
      if (!tipo) return erro('Ação desconhecida.');
      const r0 = obter(id);
      if (!r0) return erro('Comprador não encontrado.');
      const motivo = bloqueio(r0, act);
      if (motivo) return erro(motivo);
      const ret = atualizar(id, r => {
        const envio = { tipo, em: agora(), por };
        if (tipo === 'imoveis') {
          const ids = compativeis(r).map(i => i.id);
          if (!ids.length) return erro('Nenhum imóvel da rede combina com o cadastro agora. Cada novo imóvel captado será enviado.');
          envio.imoveis = ids;
          r.recebidos = [...new Set([...(r.recebidos || []), ...ids])];
        }
        r.envios.push(envio);
        const txt = {
          zap: 'Falar no zap',
          pedido: 'Pedido do comprador enviado pelo WhatsApp',
          analise: 'Cadastro da análise de crédito enviado',
          imoveis: 'Imóveis compatíveis enviados'
        };
        historico(r, txt[tipo] + ' · ' + por);
        return { envio };
      });
      const n = ret.envio?.imoveis?.length || 0;
      return D.AVISOS[tipo] ? avisar(ret, D.AVISOS[tipo].codigo, D.AVISOS[tipo], { total: n + (n === 1 ? ' imóvel' : ' imóveis') }) : ret;
    },
    // Comprador nos imóveis recebidos: favoritar (liga e desliga), quero visita e quero simulação primeiro.
    movimento(id, tipo, imovelId) {
      if (!['favoritou', 'visita', 'simulacao'].includes(tipo)) return erro('Movimento desconhecido.');
      return atualizar(id, r => {
        if (imovelId && !(r.recebidos || []).includes(imovelId)) return erro('Imóvel não enviado a este comprador.');
        if (tipo === 'favoritou') {
          const fav = new Set(r.favoritos || []);
          if (fav.has(imovelId)) {
            fav.delete(imovelId);
            r.favoritos = [...fav];
            historico(r, 'Tirou dos favoritos ' + imovelId);
            return { favorito: false };
          }
          fav.add(imovelId);
          r.favoritos = [...fav];
        }
        r.movimentos.push({ tipo, em: agora(), imovel: imovelId || '' });
        historico(r, D.MOVIMENTOS[tipo].txt + (imovelId ? ' · ' + imovelId : ''));
        return { favorito: tipo === 'favoritou' ? true : undefined };
      });
    },
    // QUERO LEMBRAR (botão da área de trabalho das roles): nome do comprador, data para iniciar os trabalhos e observações.
    // por: quem lembra ("modulo:REG"). Cada pessoa vê só os próprios lembretes.
    lembrar(por, dados) {
      const quem = convidante(por);
      if (!quem) return erro('Entre na sua conta para salvar o lembrete.');
      const erros = V.validar('lembrar', dados);
      if (Object.keys(erros).length) return { ok: false, erro: 'Confira os campos em vermelho.', erros };
      const l = lembretes();
      const item = { id: 'LEM-' + String(l.length + 1).padStart(4, '0'), por, nome: dados.lembrar_nome, data: dados.lembrar_data, obs: dados.lembrar_obs || '', em: agora() };
      l.push(item);
      if (!st.gravar('lembretes', l)) return erro('Não foi possível salvar neste navegador (espaço cheio).');
      return { ok: true, item };
    },
    // Login rápido da prévia (tela Entrar): cria, para o corretor e o líder dele, um comprador em cada situação do grid,
    // com todos os movimentos e ações. Chamar de novo troca os cenários antigos pelos novos (não duplica).
    popularCenarios({ corretorId, liderId }) {
      const c = corretor(corretorId);
      const l0 = lider(liderId || c?.lider);
      if (!c || !l0) return erro('Corretor ou líder não encontrado neste navegador.');
      const l = lista().filter(r => r.cenario !== 'rapido');
      const t = agora();
      let n = l.reduce((m, r) => Math.max(m, +String(r.id).split('-')[1] || 0), 0);
      const L = { id: l0.id, nome: l0.nome, cidade: l0.cidade, em: t - 40 * HORA };
      const Cr = { id: c.id, nome: c.nome, em: t - 30 * HORA };
      const basico = (nome, extra = {}) => ({
        nome_completo: nome,
        email: LS.primeiroNome(nome).toLowerCase() + '.cenario@example.invalid',
        cpf: LS.cpfTeste(732300 + nome.length * 7 + nome.charCodeAt(0)),
        cidade_compra: l0.cidade || 'Santos',
        origem: 'Instagram',
        horario: 'Tarde',
        atendimento: 'WhatsApp',
        aceite_lgpd: true,
        aceite_whatsapp: true,
        ...extra
      });
      const imovel = {
        tipo_imovel: ['Apartamento'], finalidade: 'Morar', nao_pode_faltar: 'Varanda.', cidades_interesse: l0.cidade || 'Santos', bairros: 'Gonzaga',
        valor_de: 'R$ 400.000,00', valor_ate: 'R$ 750.000,00', dormitorios: '2', banheiros: '2', vagas: '1', andar: 'Do 4º ao 7º andar',
        elevador: 'Sim', lazer: ['Piscina'], estado: 'Usado', animais: 'Sim', perto_de: ['Praia'], praia_distancia: '1 quadra mar', prazo: 'Até 6 meses', ja_viu: 'Não'
      };
      const financeiro = {
        forma_pagamento: 'Financiamento', renda: 'R$ 13.000,00', tipo_trabalho: 'CLT', entrada: 'R$ 90.000,00', fgts: 'R$ 25.000,00',
        bem_troca: 'Veículo', veiculo_valor: 'R$ 45.000,00', simulacao_agora: 'Sim', aceite_declaracao: true
      };
      const salvas = (...slugs) => Object.fromEntries(slugs.map(x => [x, t - 20 * HORA]));
      const novo = (horas, tel, d, extra) => {
        n += 1;
        const whatsapp = '(13) 90000-' + tel;
        return {
          id: codigo(n), cenario: 'rapido', whatsapp, criadoEm: t - horas * HORA, d: { whatsapp, ...d }, salvas: {}, origem: d.origem || '',
          link: null, lider: L, corretor: Cr, movimentos: [], resumosContato: [], envios: [], favoritos: [], recebidos: [],
          hist: [[quando(t - horas * HORA), 'Login rápido pelo WhatsApp · cenário da prévia']], ...extra
        };
      };
      const ids = D.IMOVEIS.filter(i => i.tipo === 'Apartamento').map(i => i.id).slice(0, 3);
      const cenarios = [
        // Só login, pelo convite do corretor.
        novo(3, '9501', { nome_completo: 'Helena Prates Moura' }, { link: { id: c.id, nome: c.nome, papel: 'corretor', modulo: 'corretores', em: t - 3 * HORA } }),
        // Básico + resumo do pedido (para aqui).
        novo(10, '9502', basico('Rita Cardoso Mendes'), {
          salvas: salvas('basico'), caminho: 'resumo',
          resumo: { texto: 'Procuro apartamento de 2 dormitórios perto da praia, até R$ 500 mil.', em: t - 9 * HORA },
          movimentos: [{ tipo: 'resumo', em: t - 9 * HORA }]
        }),
        // Básico + imóvel, precisa vender o imóvel dele; já tem resumo do contato.
        novo(26, '9503', { ...basico('Otávio Pires Lacerda', { origem: LS.cadastroBasico.INDICADO_CORRETOR, corretor_indicacao: indicadoPor(c), cpf: LS.cpfTeste(731210) }), ...imovel, autoriza_consulta_spc: true }, {
          salvas: salvas('basico', 'imovel'), caminho: 'completo', escolhaFinanceiro: 'perfil',
          spc: { status: 'respondida', resultado: 'COM_RESTRICOES', pendencias: 'Pendência fictícia em loja.', por: 'ADM Love Sale', em: t - 20 * HORA },
          movimentos: [{ tipo: 'vender', em: t - 24 * HORA }],
          resumosContato: [{ em: t - 22 * HORA, por: c.nome, texto: 'Quer vender o apartamento atual antes. Vou indicar um captador.' }]
        }),
        // Cadastro completo com todos os movimentos e todas as ações do grid já usadas.
        novo(60, '9504', { ...basico('Beatriz Lemos Arruda', { cpf: LS.cpfTeste(731209) }), ...imovel, ...financeiro, permuta_tipo: 'Casa', permuta_cidade: 'São Vicente', permuta_bairro: 'Centro', permuta_valor: 'R$ 260.000,00', permuta_quitado: 'Sim', autoriza_consulta_spc: true }, {
          salvas: salvas('basico', 'imovel', 'financeiro', 'permuta'), caminho: 'completo', escolhaFinanceiro: 'perfil',
          recebidos: ids, favoritos: ids.slice(0, 2),
          movimentos: [
            { tipo: 'favoritou', em: t - 30 * HORA, imovel: ids[0] },
            { tipo: 'favoritou', em: t - 29 * HORA, imovel: ids[1] },
            { tipo: 'simulacao', em: t - 20 * HORA },
            { tipo: 'visita', em: t - 4 * HORA, imovel: ids[0] }
          ],
          resumosContato: [{ em: t - 50 * HORA, por: c.nome, texto: 'Aprovação de crédito em andamento; prefere visitas no sábado.' }],
          spc: { status: 'respondida', resultado: 'SEM_RESTRICOES', pendencias: '', por: 'ADM Love Sale', em: t - 36 * HORA },
          envios: ['zap', 'analise', 'imoveis'].map((tipo, i) => ({ tipo, em: t - (48 - i * 6) * HORA, por: c.nome, ...(tipo === 'imoveis' ? { imoveis: ids } : {}) }))
        }),
        // Com o líder e ainda sem corretor: para o botão LIDERADOS.
        novo(8, '9505', { ...basico('Gustavo Rangel Freire', { origem: 'Google', cpf: LS.cpfTeste(731211) }), ...imovel, autoriza_consulta_spc: true }, { salvas: salvas('basico', 'imovel'), caminho: 'completo', corretor: null })
      ];
      for (const r of cenarios) l.push(r);
      if (!gravar(l)) return erro('Não foi possível salvar neste navegador (espaço cheio).');
      // Um lembrete do corretor (QUERO LEMBRAR) para a próxima semana.
      const por = 'corretores:' + c.id;
      const dia = new Date(t + 7 * DIA).toLocaleDateString('pt-BR');
      const outros = lembretes().filter(x => !(x.por === por && x.cenario));
      st.gravar('lembretes', [...outros, { id: 'LEM-' + String(outros.length + 1).padStart(4, '0'), por, nome: 'Henrique Bastos Teles', data: dia, obs: 'Ligar depois que ele voltar de viagem.', em: t, cenario: true }]);
      return { ok: true, comprador: cenarios[3], lista: cenarios };
    },
    // Prévia: volta aos compradores de exemplo.
    recomecar() {
      st.apagar('sessao');
      return gravar(semente()) ? { ok: true } : erro('Não foi possível salvar neste navegador.');
    }
  };

  // Resposta da fila de consultas (Correspondentes) → SPC do comprador.
  filaSpc()?.aoResponder('compradores', q => acoes.receberSpc(q));

  window.ApiCompradores = Object.freeze({
    NS,
    retornoSpc,
    RESULTADO_SPC,
    PAGINA,
    st,
    lista,
    obter,
    porWhatsapp,
    sessao: () => st.ler('sessao', null),
    etapa,
    resolvida,
    pulada,
    concluido,
    travado,
    etapaPendente,
    proximaTela,
    liberada,
    nome,
    cidade,
    origem,
    valorMaximo,
    movimentos,
    compativeis,
    imovel,
    criterios,
    imoveisDaRede,
    linkImovel,
    validar,
    visivel,
    registrarConsultaFicha,
    grade,
    opcoesFiltro,
    chegaramHoje,
    semLider24h,
    bloqueio,
    feito,
    lideres,
    corretores,
    lider,
    corretor,
    liderados,
    lideresDaCidade,
    linkCadastro,
    textoLink,
    convidante,
    corretorLogado,
    meusLembretes,
    mensagens,
    liderLogado,
    textoZap,
    textoPedido,
    linkZap,
    quando,
    acoes
  });
})();
