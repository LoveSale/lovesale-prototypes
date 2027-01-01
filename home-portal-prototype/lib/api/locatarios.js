/* Locatários · API local de demonstração (PDF "Cadastro do locatário", versão de 01/01/2027).
   P1 cadastro de uma tela · P2 link pelo zap · P3 grid e P4 ficha (ADM, líder e corretor) · P6 correspondente · P7 perguntas em aberto.
   Status: NOVO LOCATÁRIO PENDENTE › EM VERIFICAÇÃO (SPC pedido, ou um dos dois resultados) › VERIFICADO (SPC e renda).
   FALTA INFORMAÇÕES: devolvido ao locatário até ele enviar de novo. Aprovação e recusa virão da Central de Aprovações (em construção).
   Nenhuma consulta, mensagem ou decisão real é executada. */
window.ApiLocatarios = (() => {
  'use strict';
  const LS = window.LS;
  const D = window.LocatariosDados;
  const V = window.ValidacaoLocatarios;
  const S = D.ST;
  const NS = 'ls-locatarios-v2';
  const PAGINA = LS.modulos.obter('locatarios').caminho;
  const MINIMO_RENDA = 3; // a renda bruta precisa ser de pelo menos 3 vezes o valor máximo
  const LINHAS_FALTA = 5;
  const DIAS_LEMBRETE = [1, 2, 3]; // quem criou a conta e não enviou recebe um e-mail por dia, por 3 dias
  const RESULTADO_SPC = Object.freeze({ SEM_RESTRICOES: 'Sem restrições', COM_RESTRICOES: 'Possui restrições' });

  const erro = mensagem => ({ ok: false, erro: mensagem });
  const dois = n => String(n).padStart(2, '0');
  const data = ts => {
    const d = new Date(ts);
    return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + '/' + d.getFullYear();
  };
  const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  // Protótipo: endereço reservado para documentação. No sistema real, o IP vem do servidor.
  const IP_SIMULADO = '203.0.113.10';

  // ---------- pessoas da rede ----------
  const FUNDADOR = { id: 'CRT-FUNDADOR', nome: 'Armando Ferrari Neto', cidade: 'Rede Love Sale', especialidades: [] };
  const corretores = () => [
    ...(window.ApiCorretores ? window.ApiCorretores.ativos().map(c => ({
      id: c.id, nome: c.d.nome_completo, cidade: c.d.cidade_desejada, especialidades: c.d.especialidades || []
    })) : []),
    ...(window.ApiLideres ? window.ApiLideres.comoCorretor().map(l => ({
      id: l.id, nome: l.nome, cidade: l.cidade, especialidades: l.especialidades || [], lider: true
    })) : []),
    FUNDADOR
  ];
  const locacaoDaArea = (c, cidade) => c.cidade === cidade && c.especialidades.includes('Locação');
  const papelDe = id => (/^LID-/.test(id) ? 'lider' : 'corretor');
  const pessoa = id => {
    if (!id) return null;
    const c = corretores().find(x => x.id === id);
    if (c) return { id: c.id, nome: c.nome };
    const modulo = LS.modulos.obter(papelDe(id) === 'lider' ? 'lideres' : 'corretores');
    const salvo = (LS.store(modulo.ns).ler('cadastros', null) || []).find(r => r.id === id);
    return salvo ? { id, nome: salvo.d?.nome_completo || id } : null;
  };
  const logado = papel => {
    const { reg } = LS.store(LS.modulos.obter(papel === 'lider' ? 'lideres' : 'corretores').ns).ler('sessao', {}) || {};
    const p = corretores().find(c => c.id === reg);
    return p ? { papel, id: p.id, nome: p.nome } : null;
  };
  const liderados = liderId => (window.ApiCorretores ? window.ApiCorretores.lista() : []).filter(c => c.lider_id === liderId).map(c => c.id);

  // ---------- exemplos ----------
  const exemplo = (n = 1) => ({
    nome_completo: ['Mariana Costa Ribeiro', 'Paulo Souza Martins', 'Fernanda Lima Barbosa', 'Carlos Mota Ferreira', 'Ana Ribeiro Duarte'][(n - 1) % 5],
    cpf: LS.cpfTeste(478635100 + n), whatsapp: '(13) 99821-7' + String(410 + n), email: 'locatario' + n + '@example.invalid',
    qtd_moradores: '3', tem_animais: 'Sim', animais: ['Cachorro'], cidade_busca: 'Santos', bairros_busca: ['Boqueirão', 'Embaré', 'Gonzaga'],
    tipo_imovel: 'Apartamento', dormitorios: '2', tipo_garagem: '1 ou mais automóveis', mobilias: 'Tanto faz', valor_total_max: 'R$ 2.500,00',
    tipo_garantia: 'Fiador com escritura', renda_bruta: 'R$ 9.000,00', aceite_lgpd: true, aceite_termos_rede: true, autoriza_consulta_spc: true
  });
  const carimbos = ts => D.ACEITES.map(f => ({ id: f.id, em: new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }), ip: IP_SIMULADO }));
  const semente = () => {
    const quando = (dia, hora, min) => new Date(2026, 11, dia, hora, min).getTime();
    const criar = (n, ts, status, d, extra = {}) => ({
      id: 'LOC-' + String(n).padStart(4, '0'), status, d: { ...exemplo(n), ...d }, criado: data(ts), criadoEm: ts, aceites: carimbos(ts),
      hist: [[data(ts), 'Cadastro recebido']], remetente: null, corretor: null, spc: null, renda: null, falta: null, ...extra
    });
    const spc = { status: 'respondida', resultado: 'SEM_RESTRICOES', correspondente: { id: 'SUPERADMIN', nome: 'Superadmin (ADM)' }, em: '29/12/2026' };
    return [
      // Chegou pelo link do corretor e ficou com três perguntas em aberto: serve para testar o P7.
      criar(3, quando(31, 10, 12), S.NOVO, {
        nome_completo: 'Fernanda Lima Barbosa', mobilias: '', tipo_garagem: '', renda_bruta: ''
      }, { remetente: { id: 'CRT-0001' } }),
      criar(2, quando(30, 15, 40), S.VERIF, {
        nome_completo: 'Paulo Souza Martins', cidade_busca: 'Guarujá', bairros_busca: [D.QUALQUER_BAIRRO], tipo_garantia: 'Seguro fiança', tipo_imovel: 'Casa',
        tem_animais: 'Não', animais: []
      }, { remetente: { id: 'LID-0001' }, renda: { resultado: 'ok', em: '30/12/2026', por: 'ADM interna' } }),
      criar(1, quando(29, 9, 5), S.OK, {
        nome_completo: 'Mariana Costa Ribeiro', cidade_busca: 'Praia Grande', bairros_busca: LS.lugares.bairros('Praia Grande').slice(0, 2), tipo_garantia: '3 meses depósito'
      }, { remetente: { id: 'CRT-0001' }, corretor: { id: 'CRT-0001', opcao: 'rede' }, spc, renda: { resultado: 'ok', em: '29/12/2026', por: 'ADM interna' } })
    ];
  };

  const B = LS.criarApi({ ns: NS, prefixo: LS.modulos.obter('locatarios').sigla, semente,
    inicio: { dono: 'Locatário', etapas: () => D.etapas, lembretes: DIAS_LEMBRETE } });
  const nome = r => r.d.nome_completo || 'Nome não informado';
  const usado = (cpf, menosId) => B.lista().some(r => r.id !== menosId && LS.dig(r.d.cpf) === cpf);
  const abertas = r => V.abertas(r.d);

  // ---------- quem vê o quê ----------
  const donos = r => [r.corretor?.id, r.remetente?.id].filter(Boolean);
  function visivel(r, perfil) {
    if (!r || !perfil) return false;
    if (perfil.papel === 'adm') return true;
    const meus = new Set([perfil.id, ...(perfil.papel === 'lider' ? liderados(perfil.id) : [])]);
    return donos(r).some(id => meus.has(id));
  }
  // Novo locatário (P3): os mais novos no topo.
  const grade = (perfil, { busca = '', status = '' } = {}) => {
    const t = String(busca).trim().toLowerCase();
    return B.lista()
      .filter(r => visivel(r, perfil) && (!status || r.status === status) &&
        (!t || [r.id, r.d.nome_completo, r.d.whatsapp, r.d.cidade_busca].some(v => String(v || '').toLowerCase().includes(t))))
      .sort((a, b) => b.criadoEm - a.criadoEm || b.id.localeCompare(a.id));
  };

  // ---------- mensagens ----------
  const assinante = r => pessoa(r.corretor?.id) || pessoa(r.remetente?.id);
  // "att.. Corretor Fulano" ou "att.. Equipe Love Sale" (sem corretor, ou Rede Love Sale).
  const assinatura = r => {
    const p = assinante(r);
    if (!p || p.id === FUNDADOR.id) return 'Equipe Love Sale';
    return (papelDe(p.id) === 'lider' ? 'Líder ' : 'Corretor ') + p.nome;
  };
  const situacao = r => {
    const n = abertas(r).length;
    return n ? 'Perguntas em aberto: ' + n + '.' : 'Cadastro completo.';
  };
  const valores = (r, extra = {}) => ({
    nome: LS.primeiroNome(r.d.nome_completo || '') || 'locatário', pessoa: nome(r), codigo: r.id, cidade: r.d.cidade_busca || 'cidade não informada',
    garantia: r.d.tipo_garantia || 'não informada', situacao: situacao(r), assinatura: assinatura(r), ...extra
  });
  const PARA = { ADM: 'ADM', Corretor: 'Corretor', Correspondente: 'Correspondente' };
  function avisar(id, r, { destinos, ...extra } = {}) {
    if (destinos && !destinos.length) return null;
    const m = LS.mensagensPadrao.usar('locatarios:' + id, valores(r, extra));
    const molde = window.LocatariosMensagens.find(x => x.id === id);
    return B.registrarMensagem({
      cod: m.codigo, tag: molde.tag, titulo: m.titulo, texto: m.texto + (extra.faltas ? '\n\nMotivo: ' + extra.faltas : ''), destaque: m.destaque,
      para: PARA[molde.para] || 'Locatário', reg: r.id, ...(destinos ? { destinos } : {})
    });
  }
  const equipe = r => [...new Set(donos(r))].filter(id => id !== FUNDADOR.id);
  const quemAssina = perfil => (perfil.papel === 'adm' ? 'da Rede Love Sale' : perfil.nome + ', da Rede Love Sale');

  // ---------- link de locação (P2 e P5) ----------
  const links = () => B.st.ler('links', []) || [];
  const linkPorId = id => (id ? links().find(x => x.id === id) || null : null);
  const codigoConvite = perfil => (perfil.papel === 'adm' ? 'ADM' : perfil.id);
  // O endereço leva só códigos: o nome e o zap ficam na base.
  const endereco = (perfil, id) => LS.convite.link(codigoConvite(perfil), 'locatarios', { link: id }) + '#/criar-conta';
  const textoConvite = nomePessoa => LS.mensagensPadrao.usar('locatarios:convite', { nome: LS.primeiroNome(nomePessoa || '') || 'tudo bem' });
  const linkZap = (tel, texto) => 'https://wa.me/55' + LS.dig(tel) + '?text=' + encodeURIComponent(texto);

  // ---------- SPC e renda ----------
  const recalcular = r => {
    if (r.falta) r.status = S.FALTA;
    else if (r.spc?.resultado && r.renda) r.status = S.OK;
    else r.status = r.spc || r.renda ? S.VERIF : S.NOVO;
  };
  const contaRenda = r => {
    const renda = V.centavos(r.d.renda_bruta);
    const valor = V.centavos(r.d.valor_total_max);
    return { renda, valor, minimo: valor * MINIMO_RENDA, ok: !!renda && !!valor && renda >= valor * MINIMO_RENDA };
  };
  const textoSpc = r => (!r.spc ? 'Não consultado' : r.spc.resultado ? RESULTADO_SPC[r.spc.resultado] : 'Aguardando correspondente');
  const textoRenda = r => (!r.renda ? 'Não analisada' : r.renda.resultado === 'ok' ? 'Compatível' : 'Abaixo de 3 vezes o valor');
  // ADM escolhe também o Superadmin (consulta direta); líder e corretor, só os correspondentes ativos.
  const correspondentes = perfil => [
    ...(window.ApiCorrespondentes?.vitrine() || []).map(c => ({ id: c.id, nome: c.nome })),
    ...(perfil?.papel === 'adm' ? [{ id: 'SUPERADMIN', nome: 'Superadmin (ADM)' }] : [])
  ];
  const fila = () => window.ApiCorrespondentes?.consultas;

  // Motivo que impede a ação agora; texto vazio = liberada.
  const bloqueio = {
    'loc-correspondente': r => {
      if (r.spc?.resultado) return 'O correspondente já respondeu: ' + textoSpc(r) + '.';
      if (r.spc) return 'O pedido já está com ' + r.spc.correspondente.nome + '.';
      if (!LS.valido.cpf(r.d.cpf) || !r.d.nome_completo) return 'Falta o nome ou o CPF do locatário. Use Falta informações para pedir.';
      return '';
    },
    'loc-renda': r => {
      if (r.renda) return 'A renda já foi analisada: ' + textoRenda(r).toLowerCase() + '.';
      const c = contaRenda(r);
      return c.renda && c.valor ? '' : 'Falta a renda ou o valor máximo. Use Falta informações para pedir.';
    },
    'loc-falta': r => (r.falta ? 'O cadastro já voltou para o locatário. Aguarde o novo envio.' : ''),
    'loc-zap': r => (r.d.whatsapp ? '' : 'WhatsApp não informado.')
  };
  const feito = {
    'loc-analise': r => !!r.analiseEm,
    'loc-correspondente': r => !!r.spc,
    'loc-renda': r => !!r.renda,
    'loc-falta': r => !!r.falta,
    'loc-zap': r => !!r.conversaEm
  };

  // Mudança pela equipe: confere se a pessoa pode ver o locatário e se a ação está liberada.
  function daEquipe(id, perfil, acao, fn, texto) {
    const atual = B.obter(id);
    if (!visivel(atual, perfil)) return erro('Este locatário não está com você.');
    const motivo = acao && bloqueio[acao]?.(atual);
    if (motivo) return erro(motivo);
    const r = B.atualizar(id, x => {
      fn(x);
      recalcular(x);
      B.historico(x, (perfil.nome || 'ADM interna') + ' · ' + texto);
    });
    return { ok: true, id, r };
  }
  const limitado = texto => String(texto || '').trim();

  const acoes = {
    // P2 · guarda o nome e o zap e devolve o link com a mensagem P5.
    enviarLink(perfil, { nome: nomePessoa, zap }) {
      const n = limitado(nomePessoa);
      if (!n) return erro('Informe o nome do locatário.');
      if (!LS.valido.tel(zap)) return erro('Informe o zap do locatário, com DDD.');
      const repetido = B.erroContato({ whatsapp: zap });
      if (repetido) return erro(repetido);
      const id = 'L' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
      const link = endereco(perfil, id);
      B.st.gravar('links', [{ id, por: codigoConvite(perfil), nome: n, whatsapp: zap, em: Date.now() }, ...links()].slice(0, 300));
      const m = textoConvite(n);
      return { ok: true, id, link, mensagem: m, texto: m.titulo + '\n\n' + m.texto + '\n\n' + link + '\n\n' + m.destaque };
    },
    // P1 · grava o cadastro. origem: { link, ref } guardados quando a conta foi criada.
    enviar(d, origem = {}) {
      const contato = B.erroContato(d);
      if (contato) return erro(contato);
      const erros = V.envio(d, { usado });
      if (Object.keys(erros).length) return erro(Object.values(erros)[0]);
      if (!LS.valido.email(d.email)) return erro('Informe um e-mail válido.');
      const agora = Date.now();
      const por = linkPorId(origem.link)?.por || LS.convite.normalizar(origem.ref || '');
      const r = {
        id: B.codigoDoCadastro(d.email), status: S.NOVO, d: { ...d }, criado: LS.hoje(), criadoEm: agora, aceites: carimbos(agora), hist: [],
        remetente: por && por !== 'ADM' ? { id: por } : null, corretor: null, spc: null, renda: null, falta: null
      };
      B.historico(r, 'Cadastro recebido · ' + situacao(r));
      B.gravarLista([r, ...B.lista()]);
      avisar(abertas(r).length ? 'incompleto' : 'recebido', r);
      avisar('novo', r);
      avisar('novo-corretor', r, { destinos: equipe(r) });
      return { ok: true, id: r.id, r, completo: !abertas(r).length };
    },
    // P7 · o locatário responde o que falta. CPF ou nome novo pede outro SPC; renda ou valor novo pede outra análise.
    completar(id, d) {
      const atual = B.obter(id);
      if (!atual || !(atual.falta || abertas(atual).length)) return erro('Este cadastro não tem perguntas em aberto.');
      const contato = B.erroContato(d, id);
      if (contato) return erro(contato);
      const erros = V.envio(d, { usado: cpf => usado(cpf, id) });
      if (Object.keys(erros).length) return erro(Object.values(erros)[0]);
      const mudou = campos => campos.some(c => String(atual.d[c] || '') !== String(d[c] || ''));
      const outroSpc = mudou(['cpf', 'nome_completo']);
      if (outroSpc && atual.spc) fila()?.cancelarPelaOrigem('locatarios', id, 'locatário mudou o nome ou o CPF');
      const r = B.atualizar(id, x => {
        if (outroSpc) x.spc = null;
        if (mudou(['renda_bruta', 'valor_total_max'])) x.renda = null;
        x.d = { ...d, email: x.d.email };
        x.falta = null;
        recalcular(x);
        B.historico(x, 'Locatário enviou de novo · ' + situacao(x));
      });
      avisar(abertas(r).length ? 'incompleto' : 'recebido', r);
      avisar('completou', r);
      avisar('completou-corretor', r, { destinos: equipe(r) });
      return { ok: true, id, r, completo: !abertas(r).length };
    },
    // P6 · entra na fila do correspondente (ls-consultas-v1).
    enviarCorrespondente(id, correspondenteId, perfil) {
      const c = correspondentes(perfil).find(x => x.id === correspondenteId);
      if (!c) return erro('Selecione o correspondente.');
      const r = B.obter(id);
      if (!visivel(r, perfil)) return erro('Este locatário não está com você.');
      const motivo = bloqueio['loc-correspondente'](r);
      if (motivo) return erro(motivo);
      if (!r.d.autoriza_consulta_spc) return erro('O locatário não autorizou a consulta de crédito.');
      const q = fila()?.solicitar({
        tipo: 'SPC', modulo: 'locatarios', ref_id: id, nome: r.d.nome_completo, cpf: r.d.cpf, cidade: r.d.cidade_busca || '', consentimento: true,
        solicitante: perfil.nome || 'ADM interna', correspondente_id: c.id, correspondente_nome: c.nome
      });
      if (!q) return erro('A fila do correspondente não está disponível nesta página.');
      if (!q.ok) return q;
      const ret = daEquipe(id, perfil, '', x => {
        x.spc = { status: 'aguardando', pedido: q.id, correspondente: c, em: LS.agora() };
      }, 'pedido ' + q.id + ' enviado para ' + c.nome);
      if (/^COR-/.test(c.id)) avisar('spc', ret.r, { destinos: [c.id], pedido: q.id });
      return ret;
    },
    // Resposta do correspondente: volta para o grid e para a ficha.
    resultadoSpc(id, resultado, pedido) {
      const atual = B.obter(id);
      if (!atual || atual.spc?.pedido !== pedido || atual.spc.resultado || !RESULTADO_SPC[resultado]) return erro('Este pedido não está aberto.');
      const r = B.atualizar(id, x => {
        Object.assign(x.spc, { status: 'respondida', resultado, respondidoEm: LS.agora() });
        recalcular(x);
        B.historico(x, 'SPC · resposta do correspondente: ' + RESULTADO_SPC[resultado]);
      });
      avisar('spc-resposta', r, { destinos: equipe(r), resultado: RESULTADO_SPC[resultado] });
      return { ok: true, id, r };
    },
    analisarRenda(id, perfil) {
      const atual = B.obter(id);
      const conta = atual && contaRenda(atual);
      const ret = daEquipe(id, perfil, 'loc-renda', x => {
        x.renda = { resultado: conta.ok ? 'ok' : 'abaixo', em: LS.agora(), por: perfil.nome || 'ADM interna' };
      }, 'análise de renda: ' + (conta?.ok ? 'compatível' : 'abaixo de 3 vezes o valor'));
      return ret.ok ? { ...ret, conta } : ret;
    },
    falta(id, texto, perfil) {
      const t = limitado(texto);
      if (!t) return erro('Escreva o que falta.');
      if (t.split('\n').length > LINHAS_FALTA) return erro('Use até ' + LINHAS_FALTA + ' linhas.');
      const ret = daEquipe(id, perfil, 'loc-falta', x => {
        x.falta = { texto: t, em: LS.agora(), por: perfil.nome || 'ADM interna' };
      }, 'devolveu ao locatário: ' + t);
      if (ret.ok) avisar('incompleto', ret.r, { faltas: t });
      return ret;
    },
    analise: (id, perfil) => daEquipe(id, perfil, 'loc-analise', x => { x.analiseEm = Date.now(); }, 'enviou o link da análise de crédito'),
    conversa: (id, perfil) => daEquipe(id, perfil, 'loc-zap', x => { x.conversaEm = Date.now(); }, 'abriu a conversa no zap'),
    // Quem atende: só a ADM escolhe. Quem apenas enviou o link continua vendo o locatário.
    atribuir(id, opcao, corretorId, perfil) {
      const r = B.obter(id);
      if (perfil?.papel !== 'adm') return erro('Só a ADM escolhe quem atende.');
      if (!r || !D.ATENDE[opcao]) return erro('Escolha quem vai atender.');
      const c = opcao === 'lovesale' ? FUNDADOR : paraAtender(r, opcao).find(x => x.id === corretorId);
      if (!c) return erro('Escolha o corretor.');
      const ret = daEquipe(id, perfil, '', x => { x.corretor = { id: c.id, opcao }; }, 'atendimento com ' + c.nome);
      if (ret.ok && c.id !== FUNDADOR.id) avisar('atende', ret.r, { destinos: [c.id] });
      return ret;
    }
  };
  const paraAtender = (r, opcao) => corretores().filter(c => c.id !== FUNDADOR.id && (opcao !== 'area' || locacaoDaArea(c, r.d.cidade_busca)))
    .sort((a, b) => (b.id === r.remetente?.id) - (a.id === r.remetente?.id) || a.nome.localeCompare(b.nome, 'pt-BR'));

  // ---------- textos do zap ----------
  const textoAnalise = r => {
    const m = LS.mensagensPadrao.usar('locatarios:analise', valores(r, { link: LS.raiz + PAGINA + '#/analise-credito' }));
    return m.titulo + '\n\n' + m.texto + '\n\n' + m.destaque;
  };
  const textoConversa = (r, perfil) => LS.mensagensPadrao.usar('locatarios:conversa', valores(r, { quem: quemAssina(perfil) })).texto;
  // Mensagem P7 na tela do locatário, com o que a equipe escreveu em Falta informações.
  const mensagemIncompleto = r => LS.mensagensPadrao.usar('locatarios:incompleto', valores(r));

  // Respostas da fila do correspondente.
  fila()?.aoResponder('locatarios', q => acoes.resultadoSpc(q.ref_id, q.resultado, q.id));

  return Object.freeze({
    ...B, acoes, exemplo, nome, usado, abertas, visivel, grade, corretores, pessoa, logado, liderados, locacaoDaArea, paraAtender, correspondentes,
    bloqueio, feito, contaRenda, textoSpc, textoRenda, assinatura, linkPorId, textoConvite, linkZap, textoAnalise, textoConversa, mensagemIncompleto,
    data, reais, RESULTADO_SPC, MINIMO_RENDA, LINHAS_FALTA,
    // Sem aprovação nem recusa até a Central de Aprovações: todo cadastro enviado está em andamento.
    grupoCadastro: () => 'pendentes',
    aguardaAdm: r => r.status === S.NOVO
  });
})();
