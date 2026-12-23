/* Locatários · API local de demonstração. RL-01 a RL-29: regras, histórico e mensagens.
  Nenhuma consulta, mensagem, proposta ou decisão real é executada. */
window.ApiLocatarios = (() => {
  'use strict';
  const D = window.LocatariosDados, V = window.ValidacaoLocatarios, K = window.LocatariosCampos, S = D.ST;
  // Elegíveis (ROLES-E-INTEGRACOES §5.2): Corretores ATIVOS (CRT) + Líderes VERIFICADOS/ATIVOS (LID · Líder também é CORRETOR).
  // A = locação da área (cidade + especialidade Locação; no Líder, "Conheço" na matriz de Locação), B = qualquer elegível da rede,
  // C = Rede Love Sale (fundador). Ordem: indicador do convite › conhecimento em locação › bairros em comum.
  // Conhecimentos não abrem a opção A: todo corretor de exemplo conhece locação e a regra aprovada é "A exige Locação".
  // O corretor/líder nunca vê CPF, renda, SPC ou referências.
  const FUNDADOR = { id: 'CRT-FUNDADOR', nome: 'Armando Ferrari Neto', cidade: 'Rede Love Sale', especialidades: [], conhecimentos: [], bairros: [] };
  const corretores = () => [
    ...(window.ApiCorretores
      ? window.ApiCorretores.ativos().map(c => ({ id: c.id, nome: c.d.nome_completo, cidade: c.d.cidade_desejada, especialidades: c.d.especialidades || [],
        conhecimentos: c.d.conhecimentos || [], bairros: c.d.todos_bairros ? ['*'] : c.d.bairros_desejados || [] }))
      : []),
    ...(window.ApiLideres
      ? window.ApiLideres.comoCorretor().map(l => ({ id: l.id, nome: l.nome, cidade: l.cidade, especialidades: l.especialidades,
        conhecimentos: l.conhecimentos, bairros: [l.bairros], lider: true }))
      : []),
    FUNDADOR
  ];
  const resumo = c => ({ id: c.id, nome: c.nome, cidade: c.cidade, ...(c.lider ? { lider: true } : {}) });
  const locacaoDaArea = (c, cidade) => c.cidade === cidade && c.especialidades.includes('Locação');
  const conheceLocacao = c => (c.conhecimentos || []).some(k => /loca/i.test(k));
  // Bairros do locatário que o elegível atende (lista de bairros do corretor ou texto de regiões do líder).
  const bairrosEmComum = (c, d) => {
    const alvo = d.bairros_busca || [];
    if ((c.bairros || []).includes('*')) return alvo.length;
    const txt = (c.bairros || []).join(' ').toLowerCase();
    return alvo.filter(b => txt.includes(String(b).toLowerCase())).length;
  };
  // Indicador do convite (?ref=CRT/LID ou o link antigo ?corretor=) quando ele é elegível: sugerido no topo.
  const sugestao = r => {
    const cod = LS.convite.normalizar(r.d.indicador_codigo || r.d.corretor_indicador_id || '');
    const c = cod && corretores().find(x => x.id === cod);
    return c ? { opcao: locacaoDaArea(c, r.d.cidade_busca) ? 'A' : 'B', id: c.id, nome: c.nome, lider: !!c.lider } : null;
  };
  const ordenados = (r, lista) => {
    const ind = sugestao(r)?.id;
    return lista.slice().sort((a, b) => (b.id === ind) - (a.id === ind) || b.especialidades.includes('Locação') - a.especialidades.includes('Locação') ||
      conheceLocacao(b) - conheceLocacao(a) || bairrosEmComum(b, r.d) - bairrosEmComum(a, r.d));
  };
  const HORA = 3600000, DIA = 24 * HORA;
  const nomes = ['Fernanda Lima Barbosa', 'Paulo Souza Martins', 'Ana Ribeiro Duarte', 'Carlos Mota Ferreira', 'Marina Alves Castro'];
  const exemplo = (n = 1) => ({
    nome_completo: nomes[(n - 1) % nomes.length], cpf: LS.cpfTeste(478635100 + n), whatsapp: '(13) 99821-7' + String(410 + n),
    email: 'locatario' + n + '@example.invalid', profissao_marido: 'Técnico em logística', renda_bruta_marido: 'R$ 8.200,00',
    qtd_moradores: '2', moradores: [{ nome: 'Daniela Freitas Lima', parentesco: 'Cônjuge', idade: '35' }], tem_animais: 'Não',
    origem_cadastro: 'Redes sociais', data_nascimento: '10/05/1985', acessibilidade: 'Não', aceite_lgpd: true, aceite_whatsapp: true, aceite_termos_rede: true,
    autoriza_consulta_spc: true, cidade_busca: 'Santos', bairros_busca: ['Gonzaga', 'Embaré', 'Boqueirão'],
    tipo_imovel: 'Apartamento', dormitorios: '2', tipo_garagem: 'Para 1 ou mais automóveis', mobilias: 'Com ou sem', valor_total_max: 'R$ 2.300,00',
    data_mudanca: '15/01/2027', precisa_lazer: 'Tanto faz', tempo_locacao: '1 a 3 anos', tipo_garantia: D.garantias[2], caucao_parcelas: 'À vista',
    fiador_nome: 'Renato Almeida Reis', fiador_cpf: LS.cpfTeste(478655100 + n), fiador_whatsapp: '(13) 90000-0002', fiador_imovel_proprio: 'Sim',
    fiador_cidade_imovel: 'Santos', simular_seguro: 'Sim', rg: '45.721.890-3', rg_orgao: 'SSP/SP', profissao: 'Analista administrativo', estado_civil: 'Solteiro(a)', nacionalidade: 'Brasileira',
    cep: '11060-002', logradouro: 'Rua das Palmeiras', bairro: 'Gonzaga', cidade: 'Santos', estado: 'SP',
    numero_complemento: '145 · apto 32', mora_aluguel: 'Sim',
    nome_conjuge: 'Daniela Freitas Lima', cpf_conjuge: LS.cpfTeste(478675100 + n), ref_pessoal_nome: 'Beatriz Almeida Rocha',
    ref_pessoal_tel: '(13) 90000-0003', autoriza_contato_ref: 'Sim', atraso_aluguel: 'Não', motivo_mudanca: 'Morar mais perto do trabalho',
    canais: ['WhatsApp', 'E-mail'], horario_contato: ['Tarde'], horario_visitas: ['Sábado'], aceite_ofertas: true,
    ofertas_zap: 'Sim', frequencia_ofertas: '1× por dia', decisor: 'Não', decisor_nome: 'Daniela Freitas Lima', decisor_whatsapp: '(13) 90000-0002'
  });
  const semente = () => {
    const agora = Date.now(), corretor = corretores().find(c => c.id !== FUNDADOR.id);
    const dados = (id, n, nome, status, extra = {}) => {
      // Padrão de 17/12/2026: o locatário envia as seis etapas de uma vez, então toda semente chega completa.
      const fase = extra.fase || 'basico', d = exemplo(n);
      const codigo = 'LOC-' + String(id).padStart(4, '0');
      return { id: codigo, exemplo: codigo, d: { ...d, nome_completo: nome }, status, fase, completo: true, criado: LS.hoje(),
        hist: [[LS.agora(), 'Registro fictício · ' + status]], ...extra };
    };
    const emConsulta = { correspondente: 'Sérgio Almeida' };
    const verificado = { ...emConsulta, spc: 'Nada consta', renda: 'Conferida' };
    const atribuido = corretor ? { corretor: resumo(corretor), opcao: 'B' } :
      { corretor: resumo(FUNDADOR), opcao: 'C', aceitoEm: agora };
    const perfil = { ...verificado, ...atribuido, fase: 'perfil', aceitoEm: agora };
    const ativo = { ...perfil, garantiaOk: true, venc: agora + 90 * DIA };
    const atrasado = { ...atribuido, prazo: corretor ? agora - HORA : null, perfilIniciadoEm: agora - DIA };
    return [
      dados(1, 1, nomes[0], S.NOVO),
      dados(2, 2, nomes[1], S.VERIF, emConsulta),
      dados(3, 3, nomes[2], S.OK, verificado),
      dados(4, 4, nomes[3], S.COMPLETO, perfil),
      dados(5, 5, nomes[4], S.LOC, ativo),
      dados(6, 21, 'Helena Mendes Vieira', S.AGU, verificado),
      dados(7, 22, 'Rafael Nunes Azevedo', S.COMPLETO, { ...verificado, ...atrasado, fase: 'perfil' }),
      dados(8, 23, 'Camila Reis Moreira', S.COMPLETO, {
        ...verificado, corretor: resumo(FUNDADOR), opcao: 'C', aceitoEm: agora, fase: 'perfil'
      }),
      dados(9, 24, 'Bruno Rocha Duarte', S.FALTA, { motivo: 'Atualize a renda bruta mensal do titular.' }),
      dados(10, 25, 'Juliana Ramos Brito', S.FALTA, { ...perfil, motivo: 'Revise a modalidade de garantia escolhida.' }),
      dados(11, 26, 'Marcelo Nogueira Pinto', S.REC, { ...verificado, renda: 'Insuficiente', motivo: 'Renda' }),
      dados(12, 27, 'Patrícia Correia Gomes', S.VENC, { ...ativo, venc: agora - DIA }),
      dados(13, 28, 'Eduardo Fonseca Melo', S.COMPLETO, {
        ...verificado, ...atribuido, prazo: corretor ? agora + 12 * HORA : null, fase: 'perfil'
      }),
      dados(14, 29, 'Isabela Cardoso Prado', S.VERIF, { ...emConsulta, renda: 'Conferida' }),
      dados(15, 30, 'Vinícius Pires Campos', S.LOC, { ...ativo, venc: agora + 58 * DIA })
    ].reverse();
  };
  const B = LS.criarApi({ ns: 'ls-locatarios-v1', prefixo: LS.modulos.obter('locatarios').sigla, semente ,
    inicio: { dono: 'Locatário', etapas: () => D.etapas } });
  // Atualiza rótulos/estrutura dos registros antigos sem perder os valores originais.
  const registros = B.lista(), antes = JSON.stringify(registros);
  // Vínculos com o código antigo do protótipo de Corretores (CR-00NN) passam para o código oficial v5 (CRT-00NN).
  registros.forEach(r => {
    D.normalizar(r.d);
    if (r.corretor && /^CR-\d{4}$/.test(r.corretor.id)) r.corretor.id = r.corretor.id.replace('CR-', 'CRT-');
    if (/^CR-\d{4}$/.test(r.d.corretor_indicador_id || '')) r.d.corretor_indicador_id = r.d.corretor_indicador_id.replace('CR-', 'CRT-');
  });
  if (JSON.stringify(registros) !== antes)
    B.gravarLista(registros);
  // Completa sementes no armazenamento antigo. Se um código já foi usado, o exemplo recebe um novo.
  function sincronizarExemplos() {
    const lista = B.lista(), exemplos = semente();
    const ids = new Set(lista.map(r => r.id));
    const chaves = new Set(lista.map(r => r.exemplo));
    const emails = new Set(lista.map(r => r.d.email?.toLowerCase()));
    const cpfs = new Set(lista.map(r => LS.dig(r.d.cpf)));
    const maiorId = [...ids, ...exemplos.map(r => r.id)].map(id => Number(id.split('-')[1]));
    let ultimo = Math.max(B.st.ler('seq', 0), ...maiorId);
    let mudou = false;
    for (const r of exemplos) {
      if (chaves.has(r.exemplo) || emails.has(r.d.email) || cpfs.has(LS.dig(r.d.cpf))) continue;
      if (ids.has(r.id)) {
        if (Number(r.id.slice(4)) <= 5) continue;
        r.id = 'LOC-' + String(++ultimo).padStart(4, '0');
      }
      lista.unshift(r);
      mudou = true;
    }
    if (mudou) B.gravarLista(lista);
  }
  sincronizarExemplos();
  const erro = mensagem => ({ ok: false, erro: mensagem });
  const usado = (cpf, menosId) => B.lista().some(r => r.id !== menosId && ![S.REC, S.VENC].includes(r.status) && LS.dig(r.d.cpf) === cpf);
  const emailUsado = email => !!B.st.ler('contas', {})[email.toLowerCase()];
  const moeda = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const data = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : '—';
  const mensagens = (n, r, extra = {}, chave = '') => {
    const cod = 'LS-02' + String(n).padStart(2, '0'), m = window.LocatariosMensagens.find(x => x.id === cod);
    if (!m || B.mensagens().some(x => x.reg === r.id && x.cod === cod && (x.evento || '') === chave))
      return;
    const d = r.d, v = { nome: d.nome_completo, primeiro: LS.primeiroNome(d.nome_completo), cod: r.id, cidade: d.cidade_busca,
      valor: d.valor_total_max, percentual: K.percentual(d), garantia: d.tipo_garantia, tipo: d.tipo_imovel,
      corretor: r.corretor?.nome || '', correspondente: r.correspondente || '', spc: r.spc, renda: r.renda, motivo: r.motivo || '',
      cpf: LS.mascarar('cpf', d.cpf),
      venc: data(r.venc), perfil: r.fase === 'perfil' ? 100 : 50, nota: r.nota || '', ...extra };
    // Aviso para outra role: leva o código de quem recebe (lib/api/todas-mensagens.js entrega no grid da pessoa).
    const correspondenteId = m.para === 'CORRESPONDENTE' ? correspondentesSpc().find(c => c.nome === r.correspondente)?.id : '';
    const destinos = { CORRETOR: [r.corretor?.id], CORRESPONDENTE: [correspondenteId] }[m.para];
    return B.registrarMensagem({ cod, tag: m.tag, para: m.para, reg: r.id, evento: chave, ...(destinos ? { destinos: destinos.filter(Boolean) } : {}),
      titulo: B.preencher(m.titulo, v), texto: B.preencher(m.texto, v), destaque: B.preencher(m.destaque, v) });
  };
  const mudar = (id, pred, fn, texto, nums = []) => {
    const r = B.obter(id);
    if (!r || !pred(r))
      return erro('RL-27 · Ação indisponível neste status ou falta requisito.');
    const novo = B.atualizar(id, x => {
      const anterior = x.status;
      fn(x);
      B.historico(x, texto + ' · ' + anterior + ' → ' + x.status);
    });
    nums.forEach(n => mensagens(n, novo, {}, String(novo.hist.length)));
    return { ok: true, id, r: novo };
  };
  const basico = d => LS.valido.email(d.email) && [0, 1, 2].every(i => V.completa(i, d));
  const perfil = d => D.etapas.every((_, i) => V.completa(i, d));
  const mesmosCampos = (r, d, etapas) => etapas.flatMap(i => V.campos(i)).every(f => JSON.stringify(r.d[f.id] ?? null) === JSON.stringify(d[f.id] ?? null));
  const verificando = r => [S.VERIF, S.OK].includes(r.status);
  const ambos = r => !!r.spc && !!r.renda;
  // Decisão de 11/12/2026: a ADM aprova direto com a renda conferida. O SPC é opcional; com restrição, não aprova.
  const podeAprovarBasico = r => [S.NOVO, S.VERIF, S.OK].includes(r.status) && r.renda === 'Conferida' && r.spc !== 'Restrição';
  const prazoAtrasado = r => !!r.corretor && r.corretor.id !== FUNDADOR.id && !r.aceitoEm &&
    !!r.prazo && r.prazo <= Date.now() && [S.APROV, S.COMPLETO, S.LOC].includes(r.status);
  const estacao = r => {
    if (r.status === S.FALTA) return r.fase === 'perfil' ? 'completos' : 'novos';
    return {
      [S.NOVO]: 'novos', [S.VERIF]: 'verificacoes', [S.OK]: 'verificacoes',
      [S.AGU]: 'escolher-corretor', [S.APROV]: 'preenchendo-perfil', [S.COMPLETO]: 'completos'
    }[r.status];
  };
  const destinoReabertura = r => {
    if (r.status === S.VENC || r.statusAnterior === S.LOC || r.fase === 'perfil') return S.COMPLETO;
    if (r.statusAnterior === S.APROV && r.corretor) return S.APROV;
    return S.NOVO;
  };
  // Correspondentes para a consulta SPC (ROLES-E-INTEGRACOES §5.2): os ATIVOS reais do módulo Correspondentes.
  // Os dois nomes fictícios antigos continuam aceitos para não quebrar testes e simulações já aprovados.
  const CORRESPONDENTES_LEGADO = ['Sérgio Almeida', 'Paula Nogueira'];
  const correspondentesSpc = () => [
    { id: 'SUPERADMIN', nome: 'Superadmin (Armando · ADM)' },
    ...(window.ApiCorrespondentes?.vitrine() || []).map(c => ({ id: c.id, nome: c.nome }))
  ];
  const acoes = {
    // RL-01/RL-23 · estados anteriores ao envio do básico, separados do grid de registros enviados.
    estadoRascunho(email, status) {
      if (![S.CONV, S.INCOMP, S.SEMINT, S.OFERTAS].includes(status))
        return erro('Status de rascunho inválido.');
      const l = B.st.ler('situacoes-rascunho', {}), anterior = l[email];
      if (anterior?.status === status)
        return { ok: true };
      l[email] = { status, em: Date.now(), hist: [...(anterior?.hist || []), [LS.agora(), status]] };
      B.st.gravar('situacoes-rascunho', l);
      return { ok: true };
    },
    // RL-04, RL-07, RL-08 · grava os três aceites e o protocolo somente após validar as seis etapas.
    // Padrão de 17/12/2026: o cadastro é enviado completo de uma vez; a ADM verifica (SPC e renda), aprova,
    // indica o corretor e confere a garantia, sem parada no básico.
    enviar(d) {
      const contato = B.erroContato(d);
      if (contato) return erro(contato);
      if (!basico(d) || !perfil(d) || usado(LS.dig(d.cpf)))
        return erro('RL-04/RL-07 · Revise as seis etapas do cadastro e os aceites.');
      const id = B.codigoDoCadastro(d.email), r = { id, d: { ...d }, status: S.NOVO, fase: 'basico', completo: true, criado: LS.hoje(),
        aceites: D.aceites.map(f => ({ id: f.id, versao: 'demo-1', em: LS.agora(), ip: null, aceito: true })), hist: [[LS.agora(),
          'Cadastro completo recebido']] };
      B.gravarLista([r, ...B.lista()]);
      mensagens(2, r);
      mensagens(3, r);
      return { ok: true, id };
    },
    reenviar(id, d) {
      const contato = B.erroContato(d, id);
      if (contato) return erro(contato);
      const completo = !!B.obter(id)?.completo;
      if (!basico(d) || (completo && !perfil(d)) || usado(LS.dig(d.cpf), id))
        return erro(completo ? 'Revise as seis etapas do cadastro.' : 'Revise o cadastro básico.');
      return mudar(id, r => r.status === S.FALTA && (r.fase !== 'perfil' || (perfil(d) && mesmosCampos(r, d, [0, 1]))), r => {
        r.d = { ...d };
        r.status = r.fase === 'perfil' ? S.COMPLETO : S.NOVO;
        r.motivo = '';
        r.garantiaOk = false;
        if (r.fase === 'basico') {
          r.spc = '';
          r.renda = '';
          r.correspondente = '';
          r.consultaId = '';
          if (window.ApiCorrespondentes) window.ApiCorrespondentes.consultas.cancelarPelaOrigem('locatarios', id, 'locatário reenviou o cadastro básico');
        }
      }, 'Locatário reenviou os dados', [28]);
    },
    // Aceita correspondentes reais ATIVOS (vitrine de Correspondentes) e, por compatibilidade, os dois nomes fictícios antigos.
    // Com o módulo Correspondentes carregado, o pedido entra na fila compartilhada de consultas SPC (SLA 24 h).
    enviarVerificacao(id, correspondente) {
      const real = correspondentesSpc().find(c => c.nome === correspondente || c.id === correspondente);
      const nome = real ? real.nome : correspondente;
      const atual = B.obter(id);
      const permitido = r => [S.NOVO, S.VERIF].includes(r.status) && r.d.autoriza_consulta_spc && !r.correspondente;
      if (!atual || !permitido(atual) || (!real && !CORRESPONDENTES_LEGADO.includes(correspondente)))
        return erro('Escolha o correspondente e confira a autorização e o status da consulta.');
      let consultaId = '';
      if (window.ApiCorrespondentes) {
        const q = window.ApiCorrespondentes.consultas.solicitar({
          tipo: 'SPC', modulo: 'locatarios', ref_id: id, nome: atual.d.nome_completo, cpf: atual.d.cpf,
          cidade: atual.d.cidade_busca, consentimento: atual.d.autoriza_consulta_spc, correspondente_id: real?.id, correspondente_nome: nome
        });
        if (!q.ok) return q;
        consultaId = q.id;
      }
      return mudar(id, permitido, r => {
        r.correspondente = nome;
        r.status = S.VERIF;
        r.solicitadoEm = Date.now();
        r.consultaId = consultaId;
      }, consultaId ? 'ADM · pedido ' + consultaId + ' aberto para ' + nome : 'ADM · consulta fictícia solicitada', [5]);
    },
    // Resultado do SPC. Pela fila (consultaId) ou registrado pela própria ADM, sem correspondente (decisão de 11/12/2026).
    resultadoSPC(id, resultado, consultaId = '') {
      const direto = !consultaId;
      const permitido = r => (r.status === S.NOVO || verificando(r)) && !r.spc && ['Nada consta', 'Restrição'].includes(resultado) &&
        (direto ? !!r.d.autoriza_consulta_spc : !!r.correspondente && r.consultaId === consultaId);
      const texto = direto ? LS.quemAdm() + ' · SPC registrado pela ADM: ' + resultado : 'SPC · resultado do correspondente: ' + resultado;
      const ret = mudar(id, permitido, r => {
        r.spc = resultado;
        r.spcEm = LS.agora();
        if (direto) {
          r.spcPor = LS.quemAdm();
          r.correspondente = r.correspondente || 'ADM (consulta direta)';
        }
        r.status = ambos(r) ? S.OK : S.VERIF;
      }, texto, []);
      // Fecha o pedido aberto na fila (quando a ADM registrou o resultado por aqui, sem passar pela fila).
      if (ret.ok && !consultaId && window.ApiCorrespondentes)
        window.ApiCorrespondentes.consultas.fecharPelaOrigem('locatarios', id, resultado);
      if (ret.ok && ret.r.status === S.OK)
        mensagens(8, ret.r);
      return ret;
    },
    resultadoRenda(id, resultado) {
      const ret = mudar(id, r => (r.status === S.NOVO || verificando(r)) && !r.renda && ['Conferida', 'Insuficiente'].includes(resultado), r => {
        r.renda = resultado;
        r.status = ambos(r) ? S.OK : S.VERIF;
      }, 'ADM · resultado de renda fictício');
      if (ret.ok && ret.r.status === S.OK)
        mensagens(8, ret.r);
      return ret;
    },
    aprovarBasico(id) {
      const r0 = B.obter(id);
      const semSpc = !!r0 && !r0.spc;
      const ret = mudar(id, podeAprovarBasico, r => {
        r.status = S.AGU;
        r.aprovadoPor = LS.quemAdm();
        r.aprovadoSemSpc = semSpc;
      }, LS.quemAdm() + ' · cadastro básico aprovado' + (semSpc ? ' sem consulta SPC' : ''));
      // Pedido de SPC ainda aberto na fila deixa de ser necessário.
      if (ret.ok && semSpc && window.ApiCorrespondentes)
        window.ApiCorrespondentes.consultas.cancelarPelaOrigem('locatarios', id, 'ADM aprovou o cadastro sem aguardar o SPC');
      return ret;
    },
    atribuir(id, corretorId, opcao, nota = '') {
      const c = corretores().find(x => x.id === corretorId);
      if (!c || !['A', 'B', 'C'].includes(opcao) || (opcao === 'C') !== (c.id === 'CRT-FUNDADOR') || nota.split('\n').length > 5)
        return erro('RL-17 · Escolha um corretor cadastrado e informe nota de até cinco linhas.');
      return mudar(id, r => [S.AGU, S.APROV, S.COMPLETO, S.LOC].includes(r.status) &&
        (r.status !== S.APROV || prazoAtrasado(r)) && (r.status !== S.COMPLETO || r.garantiaOk || prazoAtrasado(r)) &&
        (opcao !== 'A' || locacaoDaArea(c, r.d.cidade_busca)), r => {
        r.corretor = resumo(c);
        r.opcao = opcao;
        r.nota = nota;
        r.prazo = opcao === 'C' ? null : Date.now() + 12 * HORA;
        r.aceitoEm = opcao === 'C' ? Date.now() : null;
        if (r.status === S.AGU && perfil(r.d)) {
          r.status = S.COMPLETO;
          r.fase = 'perfil';
        } else if (r.status === S.AGU) {
          r.status = S.APROV;
          r.perfilIniciadoEm = Date.now();
        }
      }, 'ADM · corretor atribuído', perfil(B.obter(id)?.d || {}) ? [11, 13] : [11, 12, 13]);
    },
    aceitar(id) {
      return mudar(id, r => !!r.corretor && !r.aceitoEm && ![S.REC, S.VENC].includes(r.status), r => {
        r.aceitoEm = Date.now();
      }, 'Corretor · iniciou atendimento');
    },
    prorrogar(id) {
      return mudar(id, prazoAtrasado, r => { r.prazo = Date.now() + 4 * HORA; },
        'ADM · prazo prorrogado em 4 horas');
    },
    concluirPerfil(id, d) {
      if (!perfil(d))
        return erro('Revise as seis etapas.');
      return mudar(id, r => r.status === S.APROV && mesmosCampos(r, d, [0, 1, 2]), r => {
        r.d = { ...d };
        r.fase = 'perfil';
        r.status = S.COMPLETO;
      }, 'Locatário · perfil completo', [18, 27]);
    },
    conferirGarantia(id, fiadorAceitou = false) {
      return mudar(id, r => r.status === S.COMPLETO && (r.d.tipo_garantia !== 'Fiador' || fiadorAceitou), r => {
        r.garantiaOk = true;
        r.fiadorAceitou = fiadorAceitou;
      }, 'ADM · conferência fictícia da garantia');
    },
    liberar(id) {
      return mudar(id, r => r.status === S.COMPLETO && r.garantiaOk && !!r.corretor, r => {
        r.status = S.LOC;
        r.venc = Date.now() + 90 * DIA;
      }, 'ADM · aprovação para selecionar imóvel, não contrato', [20, 21]);
    },
    falta(id, motivo) {
      if (!motivo.trim() || motivo.split('\n').length > 5)
        return erro('RL-16 · Informe o motivo em até cinco linhas.');
      const r = B.obter(id);
      const ret = mudar(id, x => [S.NOVO, S.VERIF, S.OK, S.COMPLETO].includes(x.status), x => {
        x.motivo = motivo;
        x.status = S.FALTA;
        x.garantiaOk = false;
      }, 'ADM · correção solicitada: ' + motivo, [r?.fase === 'perfil' ? 19 : 9]);
      if (ret.ok && r.fase === 'basico')
        window.ApiCorrespondentes?.consultas.cancelarPelaOrigem('locatarios', id, 'ADM pediu correção do cadastro básico');
      return ret;
    },
    recusar(id, motivo, detalhe = '') {
      detalhe = String(detalhe || '').trim();
      if (!D.MOTIVOS_RECUSA.includes(motivo)) return erro('RL-16 · Selecione o motivo da recusa.');
      if (!detalhe && !D.MOTIVOS_OBJETIVOS.includes(motivo)) return erro('Explique o motivo da recusa.');
      if (detalhe.split('\n').length > 5) return erro('Explique em até cinco linhas.');
      if (detalhe) motivo = motivo === 'Outro' ? detalhe : motivo + ': ' + detalhe;
      const ret = mudar(id, r => [S.NOVO, S.VERIF, S.OK, S.FALTA, S.AGU, S.APROV, S.COMPLETO].includes(r.status), r => {
        r.statusAnterior = r.status;
        r.status = S.REC;
        r.motivo = motivo;
      }, 'ADM · recusa fictícia: ' + motivo, [10]);
      if (ret.ok) window.ApiCorrespondentes?.consultas.cancelarPelaOrigem('locatarios', id, 'ADM recusou o cadastro');
      return ret;
    },
    inativar(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo || motivo.split('\n').length > 5) return erro('Informe o motivo em até cinco linhas.');
      return mudar(id, r => r.status === S.LOC, r => {
        r.statusAnterior = r.status;
        r.status = S.REC;
        r.motivo = motivo;
      }, LS.quemAdm() + ' · inativou o cadastro: ' + motivo);
    },
    reabrir(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo || motivo.split('\n').length > 5) return erro('Informe o motivo em até cinco linhas.');
      const r = B.obter(id);
      if (r && usado(LS.dig(r.d.cpf), id)) return erro('Já existe outro cadastro aberto para este CPF.');
      // Reabrir volta à conferência da fase anterior, sem restaurar uma aprovação ou consulta encerrada.
      return mudar(id, x => [S.REC, S.VENC].includes(x.status), x => {
        x.status = destinoReabertura(x);
        x.fase = x.status === S.COMPLETO ? 'perfil' : 'basico';
        x.motivo = '';
        x.venc = null;
        x.garantiaOk = false;
        delete x.statusAnterior;
        if (x.status === S.APROV) {
          x.perfilIniciadoEm = Date.now();
          if (!x.aceitoEm && x.corretor.id !== FUNDADOR.id) x.prazo = Date.now() + 12 * HORA;
        }
        if (x.status === S.NOVO) {
          x.spc = '';
          x.spcEm = '';
          x.renda = '';
          x.correspondente = '';
          x.consultaId = '';
          x.solicitadoEm = null;
        }
      }, LS.quemAdm() + ' · reabriu o cadastro: ' + motivo);
    },
    visita(id, cod, dia) {
      return mudar(id, r => !!r.aceitoEm && ![S.REC, S.VENC].includes(r.status) && !!cod && LS.valido.data(dia), r => { r.visita = { cod, dia }; },
        'Corretor · visita fictícia agendada');
    },
    proposta(id, cod) {
      return mudar(id, r => r.status === S.LOC && r.venc > Date.now() && !!r.aceitoEm && !!cod, r => { r.proposta = cod; },
        'Corretor · proposta fictícia registrada; análise real não iniciada');
    },
    verificarPrazos() {
      for (const r of B.lista()) {
        if (r.status === S.LOC && r.venc <= Date.now())
          mudar(r.id, x => x.status === S.LOC, x => { x.status = S.VENC; }, 'Sistema · validade de 90 dias encerrada', [22]);
        if (prazoAtrasado(r)) {
          mensagens(14, r, {}, String(r.prazo));
          mensagens(15, r, {}, String(r.prazo));
        }
        // RL-14 · só registros locais, avaliados durante o uso do protótipo; o job real pertence ao backend.
        if (r.status === S.VERIF && r.correspondente && !r.spc && r.solicitadoEm) {
          const horas = Math.floor((Date.now() - r.solicitadoEm) / 3600000);
          if (horas >= 4)
            mensagens(6, r, { horas }, String(Math.floor(horas / 2) * 2));
          const limite = new Date(r.solicitadoEm);
          limite.setDate(limite.getDate() + 1);
          while ([0, 6].includes(limite.getDay()))
            limite.setDate(limite.getDate() + 1);
          if (Date.now() >= +limite)
            mensagens(7, r, {}, String(r.solicitadoEm));
        }
        // RL-22 · cinco lembretes locais de perfil incompleto, sem envio externo.
        if (r.status === S.APROV && r.perfilIniciadoEm) {
          const hoje = new Date(), dias = Math.floor((Date.now() - r.perfilIniciadoEm) / 86400000);
          const draft = B.st.ler('rascunhos', {})[r.d.email]?.d || r.d;
          const percentual = Math.round(D.etapas.filter((_, i) => V.completa(i, draft)).length / 6 * 100);
          if (dias >= 1 && dias <= 5 && hoje.getHours() >= 12)
            mensagens(16, r, { perfil: percentual }, LS.hoje());
          if (dias >= 5)
            mensagens(17, r, { perfil: percentual }, String(r.perfilIniciadoEm));
        }
      }
    }
  };
  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada"). Texto vazio = ação liberada.
  const em = (r, ...lista) => lista.includes(r.status);
  const bloqueio = {
    zap: r => (r.d.whatsapp ? '' : 'WhatsApp não cadastrado.'),
    // A ADM registra o SPC direto ou encaminha ao correspondente (opcional).
    spc: r => {
      if (r.spc) return 'O resultado do SPC já foi registrado.';
      if (!r.d.autoriza_consulta_spc) return 'O locatário não autorizou a consulta SPC.';
      return em(r, S.NOVO, S.VERIF, S.OK) ? '' : 'A consulta SPC não se aplica ao status atual.';
    },
    renda: r => {
      if (r.renda) return 'A renda já foi analisada.';
      return em(r, S.NOVO, S.VERIF, S.OK) ? '' : 'A análise de renda não se aplica ao status atual.';
    },
    aprovar: r => {
      if (podeAprovarBasico(r)) return '';
      if (em(r, S.NOVO, S.VERIF, S.OK))
        return r.spc === 'Restrição' ? 'O SPC tem restrição: a aprovação fica bloqueada.' : 'A aprovação exige a renda conferida.';
      if (r.status === S.FALTA) return 'Aguarde o reenvio do cadastro.';
      return feito.aprovar(r) ? 'O cadastro já foi aprovado.' : 'O cadastro não está disponível para aprovação.';
    },
    corretor: r => {
      if (em(r, S.AGU, S.LOC)) return '';
      if (em(r, S.NOVO, S.VERIF, S.OK, S.FALTA)) return 'Escolha o corretor depois da aprovação básica.';
      if (r.status === S.COMPLETO) return r.garantiaOk ? '' : 'Confira a garantia antes de escolher o corretor.';
      if (r.status === S.APROV) return prazoAtrasado(r) ? '' : 'O corretor já está definido. Use Mais 4 h na ficha se o prazo venceu.';
      return em(r, S.REC, S.VENC) ? 'Cadastro encerrado.' : 'O cadastro não está disponível para escolher corretor.';
    },
    garantia: r => {
      if (r.garantiaOk) return 'A garantia já foi conferida.';
      return r.status === S.COMPLETO ? '' : 'A garantia só é conferida no perfil completo.';
    },
    liberar: r => {
      if (em(r, S.LOC, S.VENC)) return 'O cadastro já foi aprovado para locação.';
      if (r.status !== S.COMPLETO) return 'A liberação só fica disponível com o perfil completo.';
      if (!r.garantiaOk) return 'Confira a garantia antes de liberar.';
      return r.corretor ? '' : 'Escolha o corretor antes de liberar.';
    },
    falta: r => {
      if (r.status === S.FALTA) return 'Já está em correção.';
      return em(r, S.NOVO, S.VERIF, S.OK, S.COMPLETO) ? '' : 'O pedido de ajuste só se aplica antes da aprovação.';
    },
    encerrar: r => {
      if (em(r, S.REC, S.VENC)) return 'O cadastro já está encerrado.';
      return em(r, S.LOC, S.NOVO, S.VERIF, S.OK, S.FALTA, S.AGU, S.APROV, S.COMPLETO) ? '' : 'O cadastro não está disponível para recusa.';
    },
    reabrir: r => (em(r, S.REC, S.VENC) ? '' : 'Só cadastros recusados ou vencidos podem ser reabertos.'),
    // Visão do corretor
    visita: r => (r.aceitoEm && r.status !== S.VENC ? '' : 'Inicie o atendimento primeiro.'),
    proposta: r => (r.status === S.LOC && r.venc > Date.now() && r.aceitoEm ? '' : 'Exige aprovação válida para locação.')
  };
  const feito = {
    spc: r => !!r.spc,
    renda: r => !!r.renda,
    aprovar: r => em(r, S.AGU, S.APROV, S.COMPLETO, S.LOC, S.VENC),
    corretor: r => !!r.corretor,
    garantia: r => !!r.garantiaOk,
    liberar: r => em(r, S.LOC, S.VENC) || r.statusAnterior === S.LOC,
    falta: r => r.status === S.FALTA,
    encerrar: r => r.status === S.REC,
    reabrir: r => (r.hist || []).some(h => /reaberto/i.test(h[1] || ''))
  };
  acoes.enviarBasico = acoes.enviar;
  // Resposta da fila de consultas (Correspondentes) → resultado SPC do locatário.
  if (window.ApiCorrespondentes)
    window.ApiCorrespondentes.consultas.aoResponder('locatarios', q =>
      acoes.resultadoSPC(q.ref_id, q.resultado === 'SEM_RESTRICOES' ? 'Nada consta' : 'Restrição', q.id));
  return {
    aguardaAdm: r => {
      if ([S.NOVO, S.OK, S.AGU, S.COMPLETO].includes(r.status)) return true;
      return (r.status === S.VERIF && !r.renda) || prazoAtrasado(r);
    },
    grupoCadastro: r => LS.grupoCadastro(r.status, [S.LOC], [S.VENC, S.SEMINT]),
    ...B, acoes, bloqueio, feito, usado, emailUsado, exemplo, locacaoDaArea, sugestao, ordenados, bairrosEmComum, moeda, data, mensagensPadrao: mensagens, ambos, correspondentesSpc,
    CORRESPONDENTES_LEGADO, estacao, podeAprovarBasico, prazoAtrasado, destinoReabertura, sincronizarExemplos,
    get corretores() { return corretores(); }
  };
})();
