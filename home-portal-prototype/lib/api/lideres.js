/* Líderes de Vendas · dados do PROTÓTIPO e regras do módulo (RN-01 a RN-32).
   Toda mudança de status passa por `acoes` e fica no histórico (quem, quando, de qual para qual e o motivo · RN-30).
   Nenhum cadastro é apagado: só bloqueado (RN-31). Mensagens não se repetem para o mesmo evento (RN-32).
   A ADM confere os documentos, consulta o CRECI (RN-03, com resultado, quem consultou e quando) e só então aprova: três ações separadas.
   Entrada (ROLES-E-INTEGRACOES §3.1): aberta pelo site (`criarConta`), por convite da ADM (`convidar` · + Convidar líder) ou por promoção de um Corretor ATIVO
   (`promoverCorretor` · corretor_origem_id), que reaproveita Básico, CRECI, endereço, atividade parcial e bancários do corretor.
   Equipe (§4): a ADM coloca o corretor direto na equipe, se houver vaga (RN-19, contagem em ApiCorretores.ocupadas; até 10 por líder), e o líder
   não aceita nem devolve (31/12/2026). Ele fica ATIVO COM EQUIPE com pelo menos 1 corretor ATIVO (RN-20 · `sincronizarEquipe`). */
window.ApiLideres = (() => {
  'use strict';
  const D = window.LideresDados,
    V = window.ValidacaoLideres,
    K = window.LideresCampos;
  const HORA = 3600000,
    DIA = 24 * HORA;
  const ADM = 'Armando (ADM)';
  const resultadosCreci = () => window.CorretoresDados.RESULTADOS_CRECI;
  const chavesDocumentos = () => D.DOCS;
  const parecer = (motivo = '', por = LS.quemAdm()) => ({ motivo, por, em: LS.agora() });

  // Equipe real: corretores ligados ao líder (APROVADO, PERFIL COMPLETO ou ATIVO) do módulo Corretores com este líder (window.ApiCorretores).
  // Sem o módulo carregado na página, a equipe aparece vazia.
  const CR = () => window.ApiCorretores || null;
  const equipe = r => (r && CR() ? CR().equipe(r.id) : []);
  // Vagas usadas (RN-19).
  const reservadas = (r, menosId = '') => (r && CR() ? CR().ocupadas(r.id, menosId) : equipe(r).length);

  // ---------- dados de exemplo (fictícios, com aparência real) ----------
  const nomes = [
    'Marcelo Tavares Lima',
    'Renata Lopes Andrade',
    'Paulo Henrique Souza',
    'Carla Menezes Duarte',
    'Fernando Ribeiro Castro',
    'Luciana Prado Martins',
    'Ricardo Almeida Fontes',
    'Patrícia Gomes Siqueira',
    'André Luiz Barbosa',
    'Simone Carvalho Reis'
  ];
  const cidades = ['Guarujá', 'Praia Grande', 'São Vicente', 'Santos', 'Santos', 'Bertioga', 'São Vicente', 'Praia Grande', 'Cubatão', 'Santos'];
  const ruas = ['Av. Ana Costa', 'Rua Frei Gaspar', 'Av. Presidente Kennedy', 'Rua Tolentino Filgueiras', 'Av. Conselheiro Nébias'];
  const bairros = ['Gonzaga', 'Centro', 'Boqueirão', 'Embaré', 'Aparecida'];
  const matriz = escolha => Object.fromEntries(Object.entries(escolha).map(([id, cols]) => [id, Object.fromEntries(cols.map(c => [c, true]))]));
  const notas = (itens, base) => Object.fromEntries(itens.map((c, i) => [c.id, Math.min(5, Math.max(2, base + ((i * 7) % 3) - 1))]));
  const documentosExemplo = n => {
    const docs = {
      doc_cpf_cnh: 'cnh_lider_' + n + '.pdf',
      doc_creci_pf: 'creci_pf_lider_' + n + '.jpg',
      doc_creci_pj: n % 2 ? '' : 'creci_pj_lider_' + n + '.pdf',
      doc_comprovante_residencia: 'comprovante_residencia_lider_' + n + '.pdf'
    };
    return { ...docs, anexos: Object.fromEntries(Object.keys(docs).filter(k => docs[k]).map(k => [k, 'exemplo'])) };
  };
  const docsConferidos = d => Object.fromEntries(D.DOCS.filter(k => d[k]).map(k => [k, {
    st: 'ok', motivo: '', arquivo: d[k], ref: d.anexos?.[k], por: ADM, em: LS.agora()
  }]));
  const exemplo = n => {
    const i = (n - 1) % nomes.length,
      nome = nomes[i],
      cpf = LS.cpfTeste(512340000 + n * 37),
      cidade = cidades[i];
    const prefV = [
        ['casas', 'lancamentos', 'apartamentos'],
        ['alto_padrao', 'rural', 'casas'],
        ['apartamentos', 'leiloes', 'financiamento'],
        ['casas', 'lancamentos', 'condominios']
      ][i % 4],
      prefL = [
        ['residencial', 'temporada', 'comercial'],
        ['temporada', 'alto_padrao', 'residencial'],
        ['comercial', 'residencial', 'administracao'],
        ['residencial', 'administracao', 'temporada']
      ][i % 4];
    const vendas = { ...matriz(Object.fromEntries(prefV.map(id => [id, ['muito']]))), terrenos: { pouco: true }, permutas: { pouco: true } };
    const locacao = matriz(Object.fromEntries(prefL.map(id => [id, ['muito']])));
    return {
      nome_completo: nome,
      cpf,
      rg_orgao: 'SSP/SP',
      rg: 30 + n + '.' + (412 + n * 13) + '.' + (518 + n * 7) + '-' + (n % 9),
      data_nascimento: String(10 + (n % 18)).padStart(2, '0') + '/0' + (1 + (n % 9)) + '/' + (1972 + (n % 15)),
      estado_civil: ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)'][n % 3],
      nacionalidade: 'Brasileira',
      whatsapp: '(13) 9' + (8100 + ((n * 211) % 1800)) + '-' + (1000 + ((n * 157) % 8900)),
      email: 'lider' + n + '@example.invalid',
      origem: 'Instagram',
      aceite_lgpd: true,
      aceite_whatsapp: true,
      creci_fisico: LS.mascara('creci', String(245118 - ((n * 1731) % 90000))),
      vinculo: n % 2 ? 'Autônomo' : 'Imobiliária',
      imobiliaria_nome: n % 2 ? '' : 'Litoral Prime Imóveis',
      imobiliaria_cnpj: n % 2 ? '' : '11.222.333/0001-81',
      creci_juridico: n % 2 ? '' : LS.mascara('creci', String(31840 + n)),
      cep: '1106' + (n % 10) + '-0' + (10 + n),
      logradouro: ruas[i % ruas.length],
      numero: String(120 + n * 37),
      complemento: n % 2 ? 'Apto ' + (31 + n) : '',
      bairro: bairros[i % bairros.length],
      cidade: 'Santos',
      estado: 'SP',
      uf_atuacao: 'SP',
      cidade_atuacao: cidade,
      bairros_atuacao: bairros[i % bairros.length],
      canais: {
        instagram: { hoje: true },
        facebook: { hoje: true },
        zap: { hoje: true },
        vivareal: { usou: true },
        whatsapp: { hoje: true },
        olx: { usou: true }
      },
      outros_canais: '',
      trabalho_atual: n % 2 ? 'Corretor autônomo de vendas e locação' : 'Gerente de vendas na Litoral Prime Imóveis',
      tempo_servico: D.TEMPOS[2 + (n % 3)],
      ocupacao_atual: 'Corretor de imóveis',
      dias_disponiveis: D.DIAS.slice(0, 6),
      horarios_disponiveis: ['Manhã', 'Tarde'],
      outra_rede: 'Não',
      outra_rede_qual: '',
      banco: D.BANCOS[n % D.BANCOS.length],
      agencia: String(1200 + ((n * 41) % 8000)),
      conta: 31000 + ((n * 977) % 60000) + '-' + (n % 9),
      tipo_conta: 'Corrente',
      pix: 'lider' + n + '@example.invalid',
      favorecido: nome,
      doc_favorecido: cpf,
      tempo_mercado: D.TEMPOS[3 + (n % 2)],
      ja_liderou: 'Sim',
      maior_equipe: '6 a 10 pessoas',
      equipe_liderada: 'Equipe de oito corretores de vendas e locação, com metas mensais e reunião toda semana.',
      media_vendas_ano: String(10 + n * 3),
      media_locacoes_ano: String(15 + n * 2),
      qtd_carteira_venda: String(30 + n * 4),
      qtd_carteira_locacao: String(12 + n * 3),
      mais_experiencia: '',
      espec_vendas: vendas,
      obs_espec_vendas: '',
      espec_locacao: locacao,
      obs_espec_locacao: '',
      notas_tecnicas: notas(D.COMP_TECNICAS, 3 + (n % 2)),
      obs_comp_tecnicas: '',
      notas_emocionais: notas(D.COMP_EMOCIONAIS, 4),
      obs_comp_emocionais: '',
      capacidade_supervisao_opcao: ['3', '5', '10', '15', '20'][(n + 1) % 5],
      obs_supervisao: '',
      aceite_termo: true,
      autoriza_consulta_spc: true,
      autoriza_oportunidades: true,
      ...documentosExemplo(n)
    };
  };
  const codigo = (prefixo, n) => prefixo + '-' + String(n).padStart(4, '0');
  const registro = (n, status, extra = {}) => ({
    id: codigo('LID', n),
    d: exemplo(n),
    status,
    nivel: '',
    concluidoEm: Date.now() - 10 * DIA,
    criado: LS.agora(),
    aceite: { versao: D.TERMO.versao, em: LS.agora() },
    acessos: [],
    ciclos: [],
    hist: [[LS.agora(), 'Líder: cadastro concluído (10 etapas) · EM ANÁLISE']],
    ...extra
  });
  const semente = () => {
    // LID-0001 recebe os corretores de exemplo do módulo Corretores (CRT-0001 a CRT-0008 e CRT-0017, ATIVOS) e fica com uma vaga.
    const ativo = registro(1, 'ativo', { nivel: 'Diamante', verificadoEm: Date.now() - 60 * DIA });
    ativo.d.capacidade_supervisao_opcao = '10';
    ativo.hist.push(
      [LS.agora(), 'ADM interna · EM ANÁLISE → VERIFICADO · CRECI conferido (simulação)'],
      [LS.agora(), 'ADM interna · nível definido: Diamante'],
      [LS.agora(), 'Equipe · VERIFICADO → ATIVO COM EQUIPE · primeiro corretor ATIVO: Mariana Alves Ribeiro (CRT-0001)']
    );
    const verificado = registro(2, 'verificado', { verificadoEm: Date.now() - 2 * DIA });
    verificado.hist.push([LS.agora(), 'ADM interna · EM ANÁLISE → VERIFICADO · CRECI conferido (simulação)']);
    const ajuste = registro(3, 'ajuste', {
      ajusteEm: Date.now() - 3 * DIA,
      ...parecer('O CRECI físico informado não confere com o seu nome na consulta. Confira o número.', ADM)
    });
    ajuste.hist.push([ajuste.em, ajuste.por + ' · EM ANÁLISE → AJUSTE PEDIDO · Motivo: ' + ajuste.motivo]);
    const analise = registro(4, 'analise', { concluidoEm: Date.now() - 30 * HORA });
    const segundaAnalise = registro(5, 'analise', { concluidoEm: Date.now() - 3 * HORA });
    // Enviou sem a conta bancária: mostra o aviso para adicionar depois.
    Object.assign(segundaAnalise.d, { banco: '', agencia: '', conta: '', tipo_conta: '', pix: '', favorecido: '', doc_favorecido: '' });
    for (const r of [ativo, verificado, ajuste, segundaAnalise]) r.docs = docsConferidos(r.d);
    const aprovado = registro(6, 'verificado', { nivel: 'Prata', verificadoEm: Date.now(), ...parecer('', ADM) });
    aprovado.creci = { fisico: 'ATIVO', juridico: 'ATIVO', em: aprovado.em };
    aprovado.hist.push([aprovado.em, aprovado.por + ' · EM ANÁLISE → VERIFICADO · CRECI conferido']);
    const bloqueado = registro(7, 'bloqueado', {
      antes: 'analise',
      ...parecer('A pessoa confirmou que não reconhece o cadastro aberto com seus dados. O acesso foi bloqueado até a regularização.', ADM)
    });
    bloqueado.hist.push([bloqueado.em, bloqueado.por + ' · EM ANÁLISE → BLOQUEADO · Motivo: ' + bloqueado.motivo]);
    aprovado.docs = docsConferidos(aprovado.d);
    return [bloqueado, aprovado, segundaAnalise, analise, ajuste, verificado, ativo];
  };
  const B = LS.criarApi({ ns: 'ls-lideres-v1', prefixo: LS.modulos.obter('lideres').sigla, semente ,
    inicio: { dono: 'Líder', etapas: () => D.etapas } });

  // ---------- consultas ----------
  // Limite da equipe (RN-19): a quantidade que o líder disse que consegue supervisionar.
  // Vagas da equipe: o que o líder informou, até 10. Se a ADM mudou o tamanho da equipe (31/12/2026), vale o número dela.
  const capacidade = r => r.limite_equipe || Math.min(D.MAXIMO_EQUIPE,
    r.d.capacidade_supervisao_opcao === D.SUPERVISAO_OUTRA ? D.quantidadeEscrita(r.d.capacidade_supervisao_outra) : +r.d.capacidade_supervisao_opcao || 0);
  // Especializações em que o líder conhece muito (grid, filtros e aviso para a ADM).
  const prefVendas = d => K.conheceMuito(d, 'espec_vendas', D.ESPEC_VENDAS);
  const prefLocacao = d => K.conheceMuito(d, 'espec_locacao', D.ESPEC_LOCACAO);
  // RN-02: CPF, CRECI físico e usuário (e-mail) não se repetem. `meuId` ignora o próprio cadastro (correção).
  // O CRECI do cadastro de líder não tem mais UF (22/12/2026): a UF só separa dois registros quando os dois a informaram.
  const mesmoCreci = (a, b) => {
    const [n1, uf1] = String(a).split('/'), [n2, uf2] = String(b).split('/');
    return !!n1 && n1 === n2 && (!uf1 || !uf2 || uf1 === uf2);
  };
  const creciDe = d => LS.dig(d.creci_fisico) + '/' + (d.creci_fisico_uf || '');
  const comUf = (numero, uf) => numero + (uf ? '/' + uf : '');
  const usado = (campo, valor, meuId = '') =>
    B.lista().some(
      r =>
        r.id !== meuId &&
        (campo === 'cpf'
          ? LS.dig(r.d.cpf) === valor
          : campo === 'creci'
            ? mesmoCreci(creciDe(r.d), valor)
            : String(r.d.email).toLowerCase() === String(valor).toLowerCase())
    );
  const emailUsado = email => !!B.st.ler('contas', {})[email.toLowerCase()];
  // Líder também é CORRETOR (ROLES-E-INTEGRACOES §2): Locatários e Investidores leem os Líderes VERIFICADOS ou ATIVOS
  // no mesmo formato dos corretores. Conhecer (muito ou pouco) alguma linha de Locação → especialidade Locação; Leilões de imóveis → leilão.
  const conhece = (d, grupo) => Object.entries(d[grupo] || {}).filter(([, v]) => v && (v.muito || v.pouco)).map(([id]) => id);
  const comoCorretor = () =>
    B.lista()
      .filter(r => ['verificado', 'ativo'].includes(r.status))
      .map(r => {
        const vendas = conhece(r.d, 'espec_vendas'),
          locacao = conhece(r.d, 'espec_locacao');
        const nomesV = D.ESPEC_VENDAS.filter(l => vendas.includes(l.id)).map(l => l.nome),
          nomesL = D.ESPEC_LOCACAO.filter(l => locacao.includes(l.id)).map(l => l.nome);
        return {
          id: r.id,
          nome: r.d.nome_completo,
          whatsapp: r.d.whatsapp,
          cidade: r.d.cidade_atuacao,
          estado: r.d.uf_atuacao,
          bairros: String(r.d.bairros_atuacao || r.d.regioes_domina || ''),
          especialidades: [...(locacao.length ? ['Locação'] : []), ...(vendas.includes('leiloes') ? ['Leilões de imóveis'] : [])],
          conhecimentos: [...nomesV, ...nomesL.map(n => 'Locação ' + n.toLowerCase())],
          lider: true
        };
      });
  // Sugestão de nível para a ADM (regra provisória do protótipo; a regra oficial é do Armando).
  const sugestaoNivel = d => {
    const t = K.media(d, 'notas_tecnicas', D.COMP_TECNICAS),
      e = K.media(d, 'notas_emocionais', D.COMP_EMOCIONAIS);
    const faixaLegada = D.TEMPOS.indexOf(d.tempo_mercado);
    const anosMercado = Number(LS.dig(d.tempo_mercado));
    const anos = faixaLegada >= 0 ? faixaLegada : [1, 4, 6, 11].filter(limite => anosMercado >= limite).length;
    const pontos = (t + e) / 2 + (anos >= 3 ? 0.5 : anos <= 1 ? -0.5 : 0);
    const nivel = pontos >= 4.5 ? 'Diamante' : pontos >= 3.8 ? 'Ouro' : pontos >= 3 ? 'Prata' : 'Bronze';
    return { nivel, tecnicas: t, emocionais: e, tempo: d.tempo_mercado || '—' };
  };

  // ---------- mensagens (Cód. 1 a 14) ----------
  // Para o líder, o primeiro nome; para a ADM, o nome completo.
  const vars = (r, para, extra = {}) => ({
    nome_lider: para === 'Líder' ? LS.primeiroNome(r.d.nome_completo) : r.d.nome_completo,
    cod_lider: r.id,
    cidade_atuacao: r.d.cidade_atuacao + '/' + r.d.uf_atuacao,
    creci_fisico: comUf(r.d.creci_fisico + '-F', r.d.creci_fisico_uf),
    espec_pref_vendas: prefVendas(r.d).join(', ') || 'nenhuma informada',
    espec_pref_locacao: prefLocacao(r.d).join(', ') || 'nenhuma informada',
    motivo_ajuste: r.motivo || '',
    nivel_lider: r.nivel || '',
    capacidade_equipe: capacidade(r) + ' corretores',
    qtd_equipe: String(equipe(r).length),
    link_cadastro: 'app Love Sale › Cadastro do líder',
    link_area_lider: 'app Love Sale › Área do Líder',
    link_grid_lider: 'Dashboard ADM › Líderes de Vendas › ' + r.id,
    ...extra
  });
  // Uma mensagem por evento: antes de registrar, confere se já foi (RN-32).
  function mensagem(n, r, extra = {}, evento = '') {
    const m = D.MENSAGENS.find(x => x.id === 'Cód. ' + n);
    if (!m || m.sugestao) return;
    const chave = [r.id, m.id, evento].join('|');
    if (B.mensagens().some(x => x.evento === chave)) return;
    B.registrarMensagem({
      cod: m.id,
      titulo: m.titulo,
      tag: m.tag,
      texto: B.preencher(m.texto, vars(r, m.para, extra)),
      para: m.para,
      reg: r.id,
      evento: chave
    });
  }

  // ---------- mudança de status com histórico (RN-30) ----------
  const erro = msg => ({ ok: false, erro: msg });
  const mudar = (id, permitir, fn, quem, motivo = '') => {
    const r = B.obter(id);
    if (!r) return erro('Cadastro não encontrado.');
    if (!permitir(r)) return erro('Ação indisponível neste status.');
    const novo = B.atualizar(id, x => {
      const antes = x.status;
      const texto = fn(x) || '';
      const troca = antes !== x.status ? D.ST[antes].txt + ' → ' + D.ST[x.status].txt : '';
      B.historico(x, [quem, troca, texto, motivo ? 'Motivo: ' + motivo : ''].filter(Boolean).join(' · '));
    });
    return { ok: true, r: novo };
  };
  // Na promoção (corretor_origem_id), Básico e Bancários vêm do corretor e não são cobrados de novo (D.REAPROVEITADAS).
  const exigida = (i, promo) => !(promo && D.REAPROVEITADAS.includes(D.etapas[i].slug));
  const completo = (d, meuId, promo = false) =>
    D.etapas.every((_, i) => !exigida(i, promo) || V.completa(i, d, (c, v) => usado(c, v, meuId))) && !Object.keys(V.aceite(d)).length;
  // Convites de uso único (+ Convidar líder): token aleatório de 128 bits, válido por 7 dias e para 1 conta.
  const VALIDADE_CONVITE = 7 * DIA;
  const convites = () => {
    const lista = B.st.ler('convites', []);
    const exemplos = [8, 9].map(n => ({ ...exemplo(n), email: 'convite-lider-' + n + '@example.invalid' })).filter(d =>
      !lista.some(c => c.email === d.email) && !usado('email', d.email) && !emailUsado(d.email)
    );
    if (!exemplos.length) return lista;
    let n = Math.max(0, ...lista.map(c => +String(c.id).split('-')[1] || 0));
    const novos = exemplos.map(d => registroConvite(++n, d.nome_completo, d.email, d.whatsapp));
    B.st.gravar('convites', [...lista, ...novos]);
    return [...lista, ...novos];
  };
  const gerarToken = () => {
    let b;
    try {
      b = crypto.getRandomValues(new Uint8Array(16));
    } catch (e) {
      b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
    }
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  };
  const linkConvite = token => LS.raiz + 'app/dashboard/lideres/index.html?convite=' + token;
  function registroConvite(n, nome, email, whatsapp) {
    const token = gerarToken();
    const criadoEm = Date.now();
    return {
      id: codigo('CVL', n), nome, email, whatsapp: whatsapp || '', token,
      link: linkConvite(token), status: 'enviado', em: LS.agora(), criadoEm, validoAte: criadoEm + VALIDADE_CONVITE
    };
  }
  // enviado | usado | cancelado | expirado (vencido sem uso)
  const situacaoConvite = c => {
    if (c.status === 'cancelado') return 'cancelado';
    if (c.status === 'aceito' || c.status === 'usado' || B.st.ler('contas', {})[c.email]?.conviteId === c.id) return 'usado';
    if (c.status === 'enviado' && Date.now() >= (c.validoAte || 0)) return 'expirado';
    return c.status;
  };
  const convitesPendentes = () => {
    const emails = new Set(B.lista().filter(r => /^LID-\d+$/.test(r.id)).map(r => String(r.d.email || '').trim().toLowerCase()));
    return convites().filter(c => {
      const situacao = situacaoConvite(c);
      return situacao === 'enviado' || (situacao === 'usado' && !emails.has(String(c.email || '').trim().toLowerCase()));
    });
  };
  // Convites encerrados ficam guardados para consulta em Recusados.
  const convitesEncerrados = () => convites().filter(c => ['cancelado', 'expirado'].includes(situacaoConvite(c)));
  const daPromocao = corretorId => B.lista().find(r => r.corretor_origem_id === corretorId) || null;
  // Tempo de profissão do corretor (número + Meses/Anos) → faixa de tempo de serviço do líder.
  const tempoDoCorretor = (n, un) => {
    const anos = String(un || '').toLowerCase().startsWith('m') ? (+n || 0) / 12 : +n || 0;
    return anos < 1 ? D.TEMPOS[0] : anos < 3 ? D.TEMPOS[1] : anos < 5 ? D.TEMPOS[2] : anos < 10 ? D.TEMPOS[3] : D.TEMPOS[4];
  };
  // Guarda os nomes e as referências dos arquivos disponíveis no momento da promoção.
  const documentosDoCorretor = c => ({
    ...Object.fromEntries(chavesDocumentos().map(k => [k, c.d[k] || ''])),
    anexos: {
      ...Object.fromEntries(chavesDocumentos().filter(k => c.d[k]).map(k => [k, CR().refDocumento(c, k)]))
    }
  });
  const documentosDaPromocao = r => {
    if (!r.corretor_origem_id) return [];
    const origem = CR()?.obter(r.corretor_origem_id);
    // Fichas criadas antes do reaproveitamento ainda podem consultar os documentos na origem.
    const d = !Object.hasOwn(r.d, 'anexos') && origem ? documentosDoCorretor(origem) : r.d;
    return chavesDocumentos().filter(k => d[k]).map(k => ({
      chave: k, nome: CR()?.nomeDoc(k) || k, arquivo: d[k], ref: d.anexos?.[k]
    }));
  };

  // Dados do corretor → cadastro do líder (incluindo documentos e dados bancários protegidos).
  const bancosCompe = {
    '001': 'Banco do Brasil', '104': 'Caixa Econômica Federal', '341': 'Itaú', '237': 'Bradesco', '033': 'Santander',
    '260': 'Nubank', '077': 'Inter', '336': 'C6 Bank', '756': 'Sicoob', '748': 'Sicredi'
  };
  const dadosDoCorretor = c => {
    const x = c.d,
      imob = /imobili/i.test(x.tipo_trabalho || ''),
      banco = D.BANCOS.find(b => b === x.banco) || D.BANCOS.find(b => b.endsWith('· ' + bancosCompe[String(x.banco || '').slice(0, 3)])) || '';
    const dias = [
      +(x.dias_semana || 0) > 0 ? 'Dias úteis' : '',
      x.trabalha_sabado === 'Sim' ? 'Sábado' : '',
      x.trabalha_domingo_feriado === 'Sim' ? 'Domingo' : ''
    ].filter(Boolean);
    return {
      nome_completo: x.nome_completo,
      cpf: x.cpf,
      rg: x.rg || '',
      rg_orgao: x.rg_orgao || '',
      data_nascimento: x.data_nascimento,
      estado_civil: x.estado_civil || '',
      nacionalidade: x.nacionalidade || '',
      nacionalidade_outra: x.nacionalidade_outra || '',
      whatsapp: x.whatsapp,
      email: x.email,
      origem: x.origem || '',
      indicador_codigo: x.indicador_codigo || '',
      origem_ref: !!x.origem_ref,
      corretor_indicacao: x.corretor_indicacao || '',
      observacoes_basico: x.observacoes_basico || '',
      aceite_lgpd: x.aceite_lgpd === true,
      aceite_whatsapp: x.aceite_whatsapp === true || x.aceite_contato === true,
      // A autorização de SPC/Serasa já dada no cadastro de corretor vem marcada no resumo.
      autoriza_consulta_spc: x.autoriza_consulta_cpf_creci === true,
      creci_fisico: x.creci_pf_numero,
      creci_fisico_uf: x.creci_pf_uf,
      vinculo: imob ? 'Imobiliária' : 'Autônomo',
      imobiliaria_nome: imob ? x.imobiliaria_nome || '' : '',
      imobiliaria_cnpj: imob ? x.imobiliaria_cnpj || '' : '',
      creci_juridico: x.creci_pj_numero || '',
      creci_juridico_uf: x.creci_pj_uf || '',
      cep: x.cep,
      logradouro: x.endereco,
      numero: x.numero,
      complemento: x.complemento || '',
      bairro: x.bairro,
      cidade: x.cidade,
      estado: x.estado,
      uf_atuacao: x.estado_desejado,
      cidade_atuacao: x.cidade_desejada,
      bairros_atuacao: (x.bairros_desejados || []).join(', '),
      trabalho_atual: imob ? 'Corretor na ' + (x.imobiliaria_nome || 'imobiliária') : 'Corretor autônomo',
      tempo_servico: x.tempo_profissao ? tempoDoCorretor(x.tempo_profissao, x.tempo_unidade) : '',
      ocupacao_atual: 'Corretor de imóveis' + (x.funcao ? ' · ' + x.funcao.toLowerCase() : ''),
      dias_disponiveis: dias,
      banco,
      agencia: x.agencia || '',
      conta: x.conta || '',
      tipo_conta: x.tipo_conta === 'Poupança' ? 'Poupança' : x.tipo_conta ? 'Corrente' : '',
      pix: x.pix || '',
      favorecido: x.favorecido || '',
      titular_tipo: x.titular_tipo || 'CPF',
      doc_favorecido: x.cpf_cnpj_titular || x.cpf,
      ...documentosDoCorretor(c)
    };
  };
  // ---------- documentos (D1): convidado envia no Básico; promovido herda os do corretor, já com o parecer aprovado ----------
  // Documentos na etapa Dados (cadastro básico unificado, 18/12/2026).
  const camposDados = () => V.campos(D.etapas.findIndex(e => e.slug === 'dados'));
  const nomeDoc = k => camposDados().find(f => f.id === k).l;
  const docsEnviados = r => {
    if (r.corretor_origem_id) return documentosDaPromocao(r);
    return D.DOCS.filter(k => r.d[k]).map(k => ({ chave: k, nome: nomeDoc(k), arquivo: r.d[k], ref: r.d.anexos?.[k] }));
  };
  // Parecer do arquivo atual. Documento trocado perde o parecer; o aprovado em Corretores vale também aqui.
  const parecerDoc = (r, doc) => {
    const p = r.docs?.[doc.chave];
    if (p && p.arquivo === doc.arquivo && (p.ref || '') === (doc.ref || '')) return p;
    const origem = r.corretor_origem_id ? CR()?.obter(r.corretor_origem_id) : null;
    const herdado = origem?.docs?.[doc.chave];
    const mesmo = origem?.d[doc.chave] === doc.arquivo && (CR()?.refDocumento(origem, doc.chave) || '') === (doc.ref || '');
    return herdado?.st === 'ok' && mesmo ? { ...herdado, herdado: true } : null;
  };
  const docsFaltando = r => r.corretor_origem_id ? [] : camposDados().filter(f => D.DOCS.includes(f.id) && LS.campos.visivel(f, r.d) && !r.d[f.id]);
  const docsAConferir = r => docsEnviados(r).filter(doc => parecerDoc(r, doc)?.st !== 'ok');
  const docsOk = r => !docsFaltando(r).length && !docsAConferir(r).length;
  const docsComErro = r => docsEnviados(r).filter(doc => parecerDoc(r, doc)?.st === 'erro');

  // Na promoção o Básico vem do corretor: no ajuste, só o CRECI irregular e os documentos apontados podem ser corrigidos.
  const camposCorrecaoPromovido = r => {
    if (!r?.corretor_origem_id || r.status !== 'ajuste') return [];
    const creci = ['INATIVO', 'NÃO ENCONTRADO'].includes(r.creci?.resultado) ? V.camposCreci : [];
    const comErro = docsComErro(r).map(doc => doc.chave);
    return [...creci, ...camposDados().filter(f => comErro.includes(f.id))];
  };
  const dadosReaproveitados = d => {
    const campos = D.etapas.filter(e => D.REAPROVEITADAS.includes(e.slug))
      .flatMap(e => e.secoes.flatMap(s => s.campos.map(f => f.id)));
    return Object.fromEntries([...campos, ...chavesDocumentos(), 'anexos'].filter(k => Object.hasOwn(d, k)).map(k => [k, d[k]]));
  };

  const motivoAprovacao = r => {
    if (r.status !== 'analise') return 'O cadastro não está em análise.';
    if (!docsOk(r)) return 'Confira todos os documentos antes de aprovar.';
    if (r.creci?.resultado === 'ATIVO') return '';
    return r.creci ? 'A aprovação exige CRECI ATIVO. Resultado: ' + r.creci.resultado + '.' : 'Consulte o CRECI antes de aprovar.';
  };

  const registroPromocao = (id, c) => ({
    id,
    d: dadosDoCorretor(c),
    status: 'promocao',
    corretor_origem_id: c.id,
    nivel: '',
    promovidoEm: Date.now(),
    criado: LS.agora(),
    acessos: [],
    ciclos: [],
    hist: [[LS.agora(), 'ADM interna · promoção do corretor ' + c.id + ' · dados do corretor reaproveitados · ' + D.ST.promocao.txt]]
  });

  // Completa a demonstração sem substituir fichas existentes ou reutilizar códigos já ocupados.
  function sincronizarExemplos() {
    const lista = B.lista();
    // Exemplos gravados antes dos documentos (D1) recebem os arquivos de demonstração.
    let completou = false;
    for (const ex of semente()) {
      const r = lista.find(x => x.id === ex.id && x.d.email === ex.d.email && !x.corretor_origem_id);
      // Campos criados em 22/12/2026.
      for (const k of ['rg_orgao', 'equipe_liderada', 'autoriza_consulta_spc', 'autoriza_oportunidades'])
        if (r && r.d[k] === undefined) {
          r.d[k] = ex.d[k];
          completou = true;
        }
      if (!r || D.DOCS.some(k => r.d[k])) continue;
      Object.assign(r.d, Object.fromEntries([...D.DOCS, 'anexos'].map(k => [k, ex.d[k]])));
      if (['verificado', 'ativo'].includes(r.status)) r.docs = docsConferidos(r.d);
      completou = true;
    }
    if (completou) B.gravarLista(lista);
    const faltantes = semente().filter(r => !lista.some(x => x.d.email?.toLowerCase() === r.d.email ||
      LS.dig(x.d.cpf) === LS.dig(r.d.cpf) ||
      mesmoCreci(creciDe(x.d), creciDe(r.d))));
    const corretor = CR()?.obter('CRT-0017');
    if (corretor?.exemplo && corretor.status === 'ativo' && !daPromocao(corretor.id) &&
        !usado('cpf', LS.dig(corretor.d.cpf)) && !usado('email', corretor.d.email) && !emailUsado(corretor.d.email)) {
      faltantes.push(registroPromocao('LID-0008', corretor));
    }
    if (!faltantes.length) return;
    const ids = new Set(lista.map(r => r.id));
    for (const r of faltantes) {
      if (ids.has(r.id)) {
        do {
          r.id = B.proximoCodigo();
        } while (ids.has(r.id));
      }
      ids.add(r.id);
    }
    B.gravarLista([...faltantes, ...lista]);
  }

  // Dados de antes de 22/12/2026: "Preferida" vira Conheço muito, "Conheço" vira Conheço pouco e o tamanho da equipe vai para a supervisão.
  const atualizarRespostas = d => {
    let mudou = false;
    for (const grupo of ['espec_vendas', 'espec_locacao'])
      for (const [linha, v] of Object.entries(d[grupo] || {})) {
        if (!v || !('conhece' in v || 'preferida' in v)) continue;
        d[grupo][linha] = v.preferida ? { muito: true } : v.conhece ? { pouco: true } : {};
        mudou = true;
      }
    if ('capacidade_equipe' in d || 'capacidade_supervisao' in d) {
      const n = LS.dig(d.capacidade_equipe) || LS.dig(d.capacidade_supervisao);
      if (n) {
        d.capacidade_supervisao_opcao = D.SUPERVISAO.includes(n) ? n : D.SUPERVISAO_OUTRA;
        if (d.capacidade_supervisao_opcao === D.SUPERVISAO_OUTRA) d.capacidade_supervisao_outra = n;
      }
      delete d.capacidade_equipe;
      delete d.capacidade_supervisao;
      mudou = true;
    }
    return mudou;
  };
  {
    const l = B.lista();
    if (l.map(r => atualizarRespostas(r.d || {})).some(Boolean)) B.gravarLista(l);
    const rs = B.st.ler('rascunhos', {});
    if (Object.values(rs).map(R => atualizarRespostas(R?.d || {})).some(Boolean)) B.st.gravar('rascunhos', rs);
  }

  // Rascunhos de antes de 22/12/2026: Bancários era a 5ª etapa e passou para o fim. Ajusta a etapa aberta e as já salvas.
  {
    const rs = B.st.ler('rascunhos', {});
    const posicao = [0, 1, 2, 3, 9, 4, 5, 6, 7, 8];
    let mudou = false;
    for (const R of Object.values(rs)) {
      if (!R || R.v === 2) continue;
      R.etapa = posicao[R.etapa] ?? 0;
      for (const k of ['feitas', 'salvas']) if (Array.isArray(R[k])) R[k] = R[k].map(i => posicao[i] ?? i);
      R.v = 2;
      mudou = true;
    }
    if (mudou) B.st.gravar('rascunhos', rs);
  }

  // Conta deixada para depois do envio. Na promoção, a conta é a do cadastro de corretor.
  const bloqueioConta = r => (r.corretor_origem_id
    ? 'A conta é a mesma do seu cadastro de corretor. Para mudar, fale com o suporte.'
    : D.CONTA.bloqueio(r.d, ['analise', 'verificado', 'ativo'].includes(r.status)));

  const acoes = {
    // RN-10: só com as 10 etapas completas o cadastro entra no grid (EM ANÁLISE).
    concluir(d) {
      const contato = B.erroContato(d);
      if (contato) return erro(contato);
      if (!completo(d)) return erro('Confira as 10 etapas e o termo de aceite.');
      const email = String(d.email || '').toLowerCase();
      if (!emailUsado(email) && convites().some(c => c.email === email && c.status === 'cancelado'))
        return erro('Este convite foi cancelado pela ADM.');
      if (usado('cpf', LS.dig(d.cpf)) || usado('creci', creciDe(d)) || usado('email', d.email))
        return erro('Já existe um líder com este CPF, CRECI ou e-mail.');
      const id = B.codigoDoCadastro(d.email);
      const r = {
        id,
        d: JSON.parse(JSON.stringify(LS.aceitesResumo.gravar(D.aceites, d))),
        status: 'analise',
        nivel: '',
        concluidoEm: Date.now(),
        criado: LS.agora(),
        aceite: { versao: D.TERMO.versao, em: LS.agora() },
        acessos: [],
        ciclos: [],
        hist: [[LS.agora(), 'Líder: cadastro concluído (10 etapas) · termo aceito (' + D.TERMO.versao + ') · EM ANÁLISE']]
      };
      B.gravarLista([r, ...B.lista()]);
      mensagem(3, r);
      mensagem(4, r);
      return { ok: true, id };
    },
    // Correção depois de AJUSTE PEDIDO: volta para EM ANÁLISE (a ADM confere de novo).
    reenviar(id, d) {
      const r0 = B.obter(id);
      if (!r0?.corretor_origem_id) {
        const contato = B.erroContato(d, id);
        if (contato) return erro(contato);
      }
      const fixos = r0?.corretor_origem_id ? dadosReaproveitados(r0.d) : {};
      const corrigiveis = camposCorrecaoPromovido(r0);
      if (corrigiveis.length) {
        for (const campo of corrigiveis) delete fixos[campo.id];
        const dados = { ...d, ...fixos };
        if (Object.keys(V.etapa(D.etapas.findIndex(e => e.slug === 'dados'), dados, (c, v) => usado(c, v, id), corrigiveis)).length) {
          return erro('Confira os campos pedidos no ajuste.');
        }
        const docs = corrigiveis.map(campo => campo.id).filter(k => D.DOCS.includes(k));
        if (docs.length) fixos.anexos = { ...fixos.anexos, ...Object.fromEntries(docs.map(k => [k, d.anexos?.[k]])) };
      }
      if (r0 && docsComErro(r0).some(doc => d[doc.chave] === doc.arquivo && (d.anexos?.[doc.chave] || '') === (doc.ref || ''))) {
        return erro('Anexe uma nova versão de cada documento apontado.');
      }
      if (!completo(d, id, !!r0?.corretor_origem_id)) return erro('Confira as 10 etapas e o termo de aceite.');
      return mudar(
        id,
        r => r.status === 'ajuste',
        r => {
          r.d = JSON.parse(JSON.stringify({ ...d, ...fixos }));
          delete r.creci;
          r.status = 'analise';
          r.concluidoEm = Date.now();
          r.motivo = '';
          delete r.por;
          delete r.em;
          return 'cadastro corrigido e reenviado';
        },
        'Líder'
      );
    },
    // Depois do envio nada muda pela área. Só entra a conta que a pessoa deixou para depois, uma vez (28/12/2026).
    cadastrarConta(id, d) {
      const r0 = B.obter(id);
      const motivo = r0 ? bloqueioConta(r0) : 'Cadastro não encontrado.';
      if (motivo) return erro(motivo);
      if (Object.keys(V.conta(d)).length) return erro('Complete os campos antes de salvar.');
      return mudar(id, () => true, r => {
        D.CONTA.copiar(d, r.d);
        return 'conta bancária cadastrada depois do envio';
      }, 'Líder');
    },
    // Documentos conferidos pela ADM: { chave: { st, motivo, arquivo, ref, disponivel } }. Com erro, o cadastro volta ao líder para reenvio.
    conferirDocs(id, resultado = {}) {
      const r0 = B.obter(id);
      if (r0?.status !== 'analise') return erro('Ação indisponível neste status.');
      const docs = docsAConferir(r0);
      if (!docs.length) return erro('Nenhum documento aguarda conferência.');
      if (docs.some(doc => !['ok', 'erro'].includes(resultado[doc.chave]?.st))) return erro('Registre o parecer de todos os documentos.');
      const semMotivo = v => v.st === 'erro' && !String(v.motivo || '').trim();
      if (docs.some(doc => semMotivo(resultado[doc.chave]))) return erro('Explique o erro de cada documento.');
      const desatualizado = docs.some(doc => {
        const v = resultado[doc.chave];
        return v.arquivo !== doc.arquivo || (v.ref || '') !== (doc.ref || '') || (v.st === 'ok' && (!doc.ref || v.disponivel === false));
      });
      if (desatualizado) return erro('Abra a conferência novamente ou aponte o erro do documento indisponível.');
      const erros = docs.filter(doc => resultado[doc.chave].st === 'erro');
      const motivo = erros.map(doc => doc.nome + ': ' + String(resultado[doc.chave].motivo).trim()).join(' · ');
      const ret = mudar(
        id,
        r => r.status === 'analise',
        r => {
          const { por, em } = parecer();
          r.docs = { ...r.docs };
          for (const doc of docs) {
            const v = resultado[doc.chave];
            r.docs[doc.chave] = { st: v.st, motivo: v.st === 'erro' ? String(v.motivo).trim() : '', arquivo: doc.arquivo, ref: doc.ref, por, em };
          }
          if (!erros.length) return 'documentos conferidos, todos corretos';
          Object.assign(r, parecer(motivo));
          r.status = 'ajuste';
          r.ajusteEm = Date.now();
          return 'documentos com erro';
        },
        LS.quemAdm(),
        motivo
      );
      if (ret.ok && erros.length) mensagem(7, ret.r, {}, String(ret.r.ajusteEm));
      return ret;
    },
    // Consulta do CRECI: só registra o resultado. A aprovação é outra ação.
    // Sem comprovante (decisão de 11/12/2026): fica só quem consultou (usuário da sessão) e quando.
    consultarCreci(id, resultado) {
      if (!resultadosCreci().includes(resultado)) return erro('Escolha o resultado do CRECI.');
      return mudar(
        id,
        r => r.status === 'analise' && docsOk(r),
        r => {
          r.creci = { resultado, motivo: '', por: LS.quemAdm(), em: LS.agora() };
          return 'consulta do CRECI: ' + resultado;
        },
        LS.quemAdm()
      );
    },
    // Aprova o líder: documentos conferidos e CRECI ATIVO. Sem comprovante desde 11/12/2026.
    aprovar(id) {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (motivoAprovacao(r0)) return erro(motivoAprovacao(r0));
      const ret = mudar(
        id,
        r => r.status === 'analise',
        r => {
          Object.assign(r, parecer());
          r.status = 'verificado';
          r.verificadoEm = Date.now();
          return 'cadastro aprovado';
        },
        LS.quemAdm()
      );
      if (ret.ok) mensagem(6, ret.r);
      return ret;
    },
    pedirAjuste(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo do ajuste.');
      if (motivo.length > 300) return erro('O motivo tem no máximo 300 caracteres.');
      const ret = mudar(
        id,
        r => r.status === 'analise',
        r => {
          Object.assign(r, parecer(motivo));
          r.status = 'ajuste';
          r.ajusteEm = Date.now();
        },
        LS.quemAdm(),
        motivo
      );
      if (ret.ok) mensagem(7, ret.r, {}, String(ret.r.ajusteEm));
      return ret;
    },
    // RN-26: nível só depois de VERIFICADO.
    nivel(id, nivel) {
      if (!D.NIVEIS.includes(nivel)) return erro('Escolha um nível.');
      const ret = mudar(
        id,
        r => ['verificado', 'ativo'].includes(r.status),
        r => {
          const antes = r.nivel;
          r.nivel = nivel;
          return 'nível ' + (antes ? antes + ' → ' : 'definido: ') + nivel;
        },
        LS.quemAdm()
      );
      if (ret.ok) mensagem(9, ret.r, {}, nivel + '|' + ret.r.hist.length);
      return ret;
    },
    // A ADM muda o tamanho da equipe deste líder. Nunca fica menor que as vagas já ocupadas.
    limitarEquipe(id, limite) {
      const r0 = B.obter(id);
      if (!r0) return erro('Líder não encontrado.');
      const n = Number(limite);
      const usadas = reservadas(r0);
      if (!Number.isInteger(n) || n < 1 || n > D.LIMITE_ADM) return erro('Escreva um número de 1 a ' + D.LIMITE_ADM + '.');
      if (n < usadas) return erro('A equipe já tem ' + usadas + ' vagas ocupadas. O tamanho não pode ser menor que isso.');
      const antes = capacidade(r0);
      if (n === antes) return erro('A equipe já é de até ' + n + ' corretores.');
      return mudar(
        id,
        r => ['verificado', 'ativo'].includes(r.status),
        r => {
          r.limite_equipe = n;
          return 'tamanho da equipe: ' + antes + ' → ' + n + ' corretores';
        },
        LS.quemAdm()
      );
    },
    // RN-19 (chamado pelo módulo Corretores ao escolher a liderança, realocar ou reativar): a equipe nunca passa da capacidade. Só registra no histórico; o status vem de sincronizarEquipe (RN-20).
    vincularCorretor(id, c, texto = 'entrou na equipe') {
      const r0 = B.obter(id);
      if (!r0) return erro('Líder não encontrado.');
      if (!c || !c.id) return erro('Corretor inválido.');
      const usadas = reservadas(r0, c.id);
      if (usadas >= capacidade(r0)) return erro('A equipe de ' + r0.d.nome_completo + ' já está no limite de ' + capacidade(r0) + ' corretores (RN-19).');
      return mudar(
        id,
        r => ['verificado', 'ativo'].includes(r.status),
        () => 'corretor ' + c.nome + ' (' + c.id + ') ' + texto + ' (' + (usadas + 1) + ' de ' + capacidade(r0) + ' vagas)',
        'Corretores'
      );
    },
    // Corretor sai da equipe (troca de líder, recusa ou inativação): libera a vaga na hora.
    desvincularCorretor(id, c, texto = 'saiu da equipe') {
      if (!c || !c.id) return erro('Corretor inválido.');
      return mudar(
        id,
        r => ['verificado', 'ativo', 'bloqueado'].includes(r.status),
        r => 'corretor ' + c.nome + ' (' + c.id + ') ' + texto + ' (' + reservadas(r, c.id) + ' de ' + capacidade(r) + ' vagas)',
        'Corretores'
      );
    },
    // RN-20: VERIFICADO → ATIVO COM EQUIPE com pelo menos 1 corretor ATIVO (Cód. 10 e 11); sem nenhum ATIVO volta a VERIFICADO.
    sincronizarEquipe(id) {
      const r0 = B.obter(id);
      if (!r0 || !CR()) return { ok: true };
      const ativos = CR()
        .lista()
        .filter(c => c.lider_id === id && c.status === 'ativo')
        .sort((a, b) => (a.ativoEm || 0) - (b.ativoEm || 0));
      if (r0.status === 'verificado' && ativos.length) {
        const c = ativos[0];
        const ret = mudar(
          id,
          r => r.status === 'verificado',
          r => {
            r.status = 'ativo';
            return 'primeiro corretor ATIVO na equipe: ' + CR().nome(c) + ' (' + c.id + ')';
          },
          'Equipe (RN-20)'
        );
        mensagem(10, ret.r, { nome_corretor: CR().nome(c), qtd_equipe: String(equipe(ret.r).length) }, c.id);
        mensagem(11, ret.r, { nome_corretor: CR().nome(c) }, c.id);
        return ret;
      }
      if (r0.status === 'ativo' && !ativos.length)
        return mudar(
          id,
          r => r.status === 'ativo',
          r => {
            r.status = 'verificado';
            return 'nenhum corretor ATIVO na equipe';
          },
          'Equipe (RN-20)'
        );
      return { ok: true };
    },
    // Via 2 · "Promover a Líder" (ADM, só Corretor ATIVO): cria o processo de líder ligado ao corretor (corretor_origem_id),
    // reaproveita os dados dele e a mesma conta de acesso (1 usuário, 2 roles). Falta completar só as etapas exclusivas de Líder.
    promoverCorretor(corretorId) {
      if (!CR()) return erro('O módulo Corretores não está carregado nesta página.');
      const c = CR().obter(corretorId);
      if (!c) return erro('Corretor não encontrado.');
      if (c.status !== 'ativo') return erro('Só um Corretor ATIVO pode ser promovido a Líder.');
      const ja = daPromocao(corretorId);
      if (ja) return erro('Este corretor já tem processo de líder: ' + ja.id + ' (' + D.ST[ja.status].txt + ').');
      if (usado('cpf', LS.dig(c.d.cpf)) || usado('email', c.d.email)) return erro('Já existe um líder com este CPF ou e-mail.');
      const id = B.proximoCodigo();
      const r = registroPromocao(id, c);
      B.gravarLista([r, ...B.lista()]);
      // mesma conta (e-mail e senha) do corretor: 1 usuário com as roles CORRETOR + LIDER
      const contasCr = CR().st.ler('contas', {}),
        k = String(c.d.email).toLowerCase(),
        minhas = B.st.ler('contas', {});
      if (contasCr[k] && !minhas[k]) B.st.gravar('contas', { ...minhas, [k]: { ...contasCr[k], erros: 0 } });
      CR().atualizar(corretorId, x => B.historico(x, 'ADM interna · promovido a Líder: processo ' + id + ' (completar as etapas exclusivas de Líder)'));
      const convite = LS.mensagensPadrao.usar(window.CorretoresDados.AVISOS.promocao.codigo, { nome: LS.primeiroNome(c.d.nome_completo), processo: id });
      CR().registrarMensagem({
        cod: convite.codigo,
        tag: 'EQUIPE',
        titulo: convite.titulo,
        texto: convite.texto,
        para: 'Corretor',
        reg: corretorId
      });
      mensagem(1, r, { link_cadastro: 'app Love Sale › Líderes de Vendas (entre com o seu e-mail e senha de corretor)' }, 'promocao');
      return { ok: true, id };
    },
    // Promoção: o corretor completou as etapas exclusivas + termo de líder → EM ANÁLISE (Cód. 3 e 4).
    concluirPromocao(id, d) {
      const r0 = B.obter(id);
      if (!r0 || r0.status !== 'promocao') return erro('Este processo de promoção não está aberto.');
      if (!completo(d, id, true)) return erro('Confira as etapas de líder e o termo de aceite.');
      const ret = mudar(
        id,
        r => r.status === 'promocao',
        r => {
          // Básico e Bancários continuam os do corretor (não são editados na promoção)
          r.d = JSON.parse(JSON.stringify({ ...LS.aceitesResumo.gravar(D.aceites, d), ...dadosReaproveitados(r.d), aceite_lgpd: d.aceite_lgpd === true }));
          r.status = 'analise';
          r.concluidoEm = Date.now();
          r.aceite = { versao: D.TERMO.versao, em: LS.agora() };
          return 'etapas exclusivas de líder concluídas · termo aceito (' + D.TERMO.versao + ')';
        },
        'Líder (promoção de ' + r0.corretor_origem_id + ')'
      );
      if (ret.ok) {
        mensagem(3, ret.r);
        mensagem(4, ret.r);
      }
      return ret;
    },
    // Via 1 · "+ Convidar líder" (ADM): convite PESSOAL de uso único. O link leva um token aleatório (?convite=<token>), nunca ?ref=ADM:
    // um código fixo e público deixaria qualquer pessoa abrir o cadastro de líder. O token vale para 1 conta, só com o e-mail
    // convidado e por VALIDADE_CONVITE; depois de usado, cancelado ou vencido o link não abre mais o cadastro.
    // Protótipo: o token fica no navegador; no sistema real o backend guarda só o hash do token (nunca o token puro).
    convidar({ nome, whatsapp, email } = {}) {
      nome = String(nome || '').trim();
      email = String(email || '')
        .trim()
        .toLowerCase();
      if (nome.split(/\s+/).length < 2) return erro('Informe nome e sobrenome.');
      if (!LS.valido.email(email)) return erro('E-mail inválido.');
      if (whatsapp && !LS.valido.tel(whatsapp)) return erro('Informe um WhatsApp com DDD válido.');
      if (usado('email', email) || emailUsado(email)) return erro('Este e-mail já tem cadastro de líder.');
      const l = convites();
      if (l.some(x => x.email === email && situacaoConvite(x) === 'enviado')) return erro('Já existe um convite aberto para este e-mail.');
      const n = Math.max(0, ...l.map(x => +String(x.id).split('-')[1] || 0)) + 1;
      const convite = registroConvite(n, nome, email, whatsapp);
      B.st.gravar('convites', [convite, ...l]);
      B.registrarMensagem({
        cod: 'Cód. 1',
        titulo: D.MENSAGENS[0].titulo,
        tag: 'CADASTRO',
        texto: B.preencher(D.MENSAGENS[0].texto, { nome_lider: LS.primeiroNome(nome), link_cadastro: convite.link }),
        para: 'Líder',
        reg: '',
        evento: 'convite|' + convite.id
      });
      return { ok: true, convite };
    },
    // Confere o token do link (sem gastar): só ENVIADO e dentro da validade.
    conferirConvite(token) {
      const x = convites().find(c => c.token && c.token === String(token || ''));
      if (!x) return erro('Link de convite inválido.');
      const s = situacaoConvite(x);
      if (s === 'usado') return erro('Este convite já foi usado. Entre com o e-mail e a senha que você criou.');
      if (s === 'cancelado') return erro('Este convite foi cancelado pela ADM.');
      if (s === 'expirado') return erro('Este convite venceu. Peça um novo convite à ADM Love Sale.');
      return { ok: true, convite: { id: x.id, nome: x.nome, email: x.email } };
    },
    // Uma única gravação cria a conta e confirma o uso. Revalida depois de calcular o hash.
    async criarContaPorConvite(token, email, senha) {
      email = String(email || '').trim().toLowerCase();
      if (!LS.valido.email(email) || typeof senha !== 'string' || senha.length < 8) return erro('Confira o e-mail e a senha.');
      const inicial = acoes.conferirConvite(token);
      if (!inicial.ok) return inicial;
      if (inicial.convite.email !== email) return erro('Use o e-mail que recebeu o convite.');
      const conta = await B.prepararConta(email, senha);
      const gravar = () => {
        const c = acoes.conferirConvite(token);
        if (!c.ok) return c;
        if (c.convite.email !== email) return erro('Use o e-mail que recebeu o convite.');
        const contas = B.st.ler('contas', {});
        if (contas[email] || usado('email', email)) return erro('Este e-mail já tem cadastro de líder.');
        const salvo = B.st.gravar('contas', { ...contas, [email]: { ...conta, conviteId: c.convite.id } });
        if (salvo) B.abrirCadastro(email);
        return salvo ? { ok: true, id: c.convite.id } : erro('Não foi possível salvar a conta. Tente novamente neste navegador.');
      };
      return navigator.locks ? navigator.locks.request('ls-lideres-contas', gravar) : gravar();
    },
    // Entrada aberta pelo site: cria a conta sem convite; o cadastro segue as 10 etapas normalmente.
    async criarConta(email, senha) {
      email = String(email || '').trim().toLowerCase();
      if (!LS.valido.email(email) || typeof senha !== 'string' || senha.length < 8) return erro('Confira o e-mail e a senha.');
      if (emailUsado(email) || usado('email', email)) return erro('Este e-mail já tem cadastro de líder.');
      const conta = await B.prepararConta(email, senha);
      const gravar = () => {
        const contas = B.st.ler('contas', {});
        if (contas[email] || usado('email', email)) return erro('Este e-mail já tem cadastro de líder.');
        const salvo = B.st.gravar('contas', { ...contas, [email]: conta });
        if (salvo) B.abrirCadastro(email);
        return salvo ? { ok: true } : erro('Não foi possível salvar a conta. Tente novamente neste navegador.');
      };
      return navigator.locks ? navigator.locks.request('ls-lideres-contas', gravar) : gravar();
    },
    // ADM cancela um convite ainda não usado (o link para de funcionar na hora).
    // Vale também para quem criou a conta e não concluiu o cadastro: o acesso é encerrado e o registro fica guardado.
    cancelarConvite(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo do cancelamento.');
      if (!convitesPendentes().some(c => c.id === id)) return erro('Só um convite sem cadastro concluído pode ser cancelado.');
      const l = convites(),
        x = l.find(y => y.id === id);
      const contas = B.st.ler('contas', {});
      const contaDoConvite = contas[x.email]?.conviteId === id;
      const p = parecer(motivo);
      Object.assign(x, { status: 'cancelado', canceladoEm: p.em, canceladoPor: p.por, motivo });
      B.historico(x, p.por + ' · convite cancelado' + (contaDoConvite ? ' e acesso encerrado' : '') + ' · Motivo: ' + motivo);
      if (!B.st.gravar('convites', l)) return erro('Não foi possível salvar o cancelamento neste navegador.');
      if (contaDoConvite) {
        delete contas[x.email];
        B.fecharCadastro(x.email);
        B.st.gravar('contas', contas);
      }
      return { ok: true };
    },
    // Cartão de contato do convite (telefone e e-mail completos): acesso registrado no próprio convite (LGPD).
    registrarContatoConvite(id) {
      const l = convites(),
        x = l.find(y => y.id === id);
      if (!x) return false;
      B.historico(x, LS.quemAdm() + ' · consultou o telefone e o e-mail completos no cartão de contato (Zap)');
      return B.st.gravar('convites', l);
    },
    // RN-31: nada é apagado. Bloquear exige motivo; desbloquear volta ao status anterior.
    bloquear(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo do bloqueio.');
      return mudar(
        id,
        r => r.status !== 'bloqueado',
        r => {
          r.antes = r.status;
          r.parecer_anterior = { motivo: r.motivo, por: r.por, em: r.em };
          Object.assign(r, parecer(motivo));
          r.status = 'bloqueado';
        },
        LS.quemAdm(),
        motivo
      );
    },
    desbloquear(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo do desbloqueio.');
      return mudar(
        id,
        r => r.status === 'bloqueado',
        r => {
          r.status = r.antes && r.antes !== 'bloqueado' && Object.hasOwn(D.ST, r.antes) ? r.antes : 'analise';
          r.antes = '';
          if (r.parecer_anterior) {
            Object.assign(r, r.parecer_anterior);
            delete r.parecer_anterior;
          }
        },
        LS.quemAdm(),
        motivo
      );
    },
    // RN-13: o acesso bancário permanece na simulação financeira.
    registrarAcessoBancario(id) {
      if (B.obter(id)?.corretor_origem_id) return erro('Dados bancários do corretor ficam protegidos.');
      const quem = 'ADM financeira (simulação)';
      return mudar(
        id,
        () => true,
        r => {
          r.acessos = r.acessos || [];
          r.acessos.push({ recurso: 'BANCARIOS', quem, em: LS.agora() });
          return 'abriu os dados bancários';
        },
        quem
      );
    },
    // RN-27 e RN-28: reavaliação a cada 6 meses grava um ciclo novo e guarda o anterior.
    reavaliar(id, d) {
      const idx = D.REAVALIACAO;
      if (idx.some(i => !V.completa(i, d))) return erro('Confira experiência e competências.');
      const ret = mudar(
        id,
        r => r.reavaliar && ['verificado', 'ativo'].includes(r.status),
        r => {
          const chaves = idx.flatMap(i => V.campos(i).map(f => f.id));
          r.ciclos = r.ciclos || [];
          r.ciclos.push({ em: LS.agora(), dados: Object.fromEntries(chaves.map(k => [k, r.d[k]])) });
          chaves.forEach(k => (r.d[k] = JSON.parse(JSON.stringify(d[k] ?? ''))));
          r.reavaliar = false;
          r.verificadoEm = Date.now();
          return 'reavaliação de 6 meses concluída · ciclo anterior guardado (' + r.ciclos.length + ')';
        },
        'Líder'
      );
      return ret;
    },
    // Lembretes por prazo (RN-24, RN-27). Chamado ao abrir as telas; cada lembrete sai uma vez por evento.
    verificarPrazos(agora = Date.now()) {
      for (const r of B.lista()) {
        if (r.status === 'analise' && agora - r.concluidoEm >= DIA) mensagem(5, r, {}, String(r.concluidoEm));
        if (r.status === 'ajuste' && agora - r.ajusteEm >= 2 * DIA) mensagem(8, r, {}, String(r.ajusteEm));
        if (['verificado', 'ativo'].includes(r.status) && r.verificadoEm && agora - r.verificadoEm >= 180 * DIA && !r.reavaliar) {
          B.atualizar(r.id, x => {
            x.reavaliar = true;
            B.historico(x, 'Sistema · reavaliação de 6 meses liberada');
          });
          mensagem(12, r, {}, String(r.verificadoEm));
        }
      }
    },
    // Só no protótipo: adianta 6 meses para testar a reavaliação.
    simularSeisMeses(id) {
      if (!window.LS_PROTOTIPO) return erro('Disponível só no protótipo.');
      const r = B.atualizar(id, x => (x.verificadoEm = Date.now() - 181 * DIA));
      if (!r) return erro('Cadastro não encontrado.');
      acoes.verificarPrazos();
      return { ok: true };
    }
  };
  sincronizarExemplos();
  // Resolve LID-0000 → nome e status (somente telas internas: ADM e fila do indicador · ROLES-E-INTEGRACOES §3.4).
  LS.roles.fonte('LID', cod => {
    const r = B.obter(cod);
    return r ? { nome: r.d.nome_completo, status: r.status, ativo: ['verificado', 'ativo'].includes(r.status) } : null;
  });
  const { criarConta, prepararConta, ...api } = B;
  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada"). Texto vazio = ação liberada.
  const bloqueio = {
    zap: r => (r.d.whatsapp ? '' : 'WhatsApp não cadastrado.'),
    creci: r => {
      if (r.status !== 'analise') return 'O CRECI só é consultado na análise do cadastro.';
      return docsOk(r) ? '' : 'Confira todos os documentos antes de consultar o CRECI.';
    },
    aprovar: r => (r.status === 'analise'
      ? motivoAprovacao(r)
      : 'A aprovação só está disponível na análise, com documentos conferidos e CRECI ATIVO.'),
    nivel: r => (['verificado', 'ativo'].includes(r.status) ? '' : 'O nível só é definido depois que o líder for verificado.'),
    ajuste: r => {
      if (r.status === 'ajuste') return 'Já existe um pedido de ajuste aguardando o líder.';
      return r.status === 'analise' ? '' : 'O pedido de ajuste só se aplica durante a análise.';
    }
  };
  const feito = {
    conferir: r => docsEnviados(r).length > 0 && docsOk(r),
    creci: r => !!r.creci,
    aprovar: r => ['verificado', 'ativo'].includes(r.status),
    nivel: r => !!r.nivel,
    ajuste: r => r.status === 'ajuste'
  };
  return {
    aguardaAdm: r => r.status === 'analise' || (['verificado', 'ativo'].includes(r.status) && !r.nivel),
    grupoCadastro: r => LS.grupoCadastro(r.status, ['verificado', 'ativo']),
    camposCorrecaoPromovido,
    docsEnviados,
    parecerDoc,
    docsAConferir,
    docsComErro,
    docsOk,
    motivoAprovacao,
    convitesEncerrados,
    // O ajuste fica na estação em que foi pedido: documentos enquanto houver algum sem parecer correto, senão CRECI.
    estacaoAdm: r => r.status === 'promocao' ? 'promocao' : ['analise', 'ajuste'].includes(r.status) ? docsOk(r) ? 'analise' : 'documentos' : '',
    ...api,
    acoes,
    bloqueio,
    feito,
    usado,
    emailUsado,
    exemplo,
    comoCorretor,
    capacidade,
    prefVendas,
    prefLocacao,
    sugestaoNivel,
    equipe,
    reservadas,
    daPromocao,
    dadosDoCorretor,
    documentosDaPromocao,
    exigida,
    bloqueioConta,
    convites,
    convitesPendentes,
    situacaoConvite,
    get RESULTADOS_CRECI() { return resultadosCreci(); },
    VALIDADE_CONVITE,
    reiniciarTudo() {
      B.reiniciarTudo();
      B.st.apagar('convites');
      sincronizarExemplos();
    },
    DIA,
    HORA,
    // Contrato público da sessão do líder (usado por Corretores na promoção e pela ADM).
    // Outros módulos usam estas funções em vez de ler ou gravar o armazenamento de Líderes.
    sessaoLider: () => B.st.ler('sessao', {}),
    entrarComoLider: (email, reg) => B.st.gravar('sessao', { email: String(email || '').toLowerCase(), reg })
  };
})();
