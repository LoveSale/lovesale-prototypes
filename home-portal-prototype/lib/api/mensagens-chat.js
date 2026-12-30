/* Love Sale · Mensagens em chat (prévia, 22/12/2026) · regras.
   Setores da rede: usa as mensagens de lib/api/todas-mensagens.js, sem gravar nada. Cada setor que envia vira um contato.
   Pessoas: conversa entre duas contas de qualquer role, gravada aqui (só neste navegador). As duas veem a mesma conversa. */
(() => {
  'use strict';

  const LS = window.LS;
  const st = LS.store('ls-mensagens-chat-v2');
  const POR_CONVERSA = 50;
  const MAX_TEXTO = 1000;
  // Mesmo critério do grid: não lida ou termo sem aceite pede atenção.
  const pedeAtencao = m => !m.lida || m.termoPendente;
  const maisAntiga = (a, b) => a.ts - b.ts || String(a.cod).localeCompare(String(b.cod));

  function montar(setor, itens) {
    const mensagens = [...itens].sort(maisAntiga);
    return {
      id: setor,
      nome: setor,
      mensagens,
      ultima: mensagens.at(-1),
      naoLidas: mensagens.filter(m => !m.lida).length,
      termosPendentes: mensagens.filter(m => m.termoPendente).length
    };
  }
  // Um contato por setor que enviou.
  function conversas(itens) {
    const setores = [...new Set(itens.map(m => m.setor))];
    return ordenar(setores.map(s => montar(s, itens.filter(m => m.setor === s))));
  }
  // Ordem só pela data da última mensagem, enviada ou recebida. Abrir, ler ou ter pendência não muda o lugar do contato.
  const ordenar = lista => [...lista].sort((a, b) => (b.ultima?.ts || 0) - (a.ultima?.ts || 0));
  // Parte da conversa que aparece: as mais novas. Não esconde mensagem pendente que ficou para trás.
  function trecho(conversa, limite = POR_CONVERSA) {
    const total = conversa.mensagens.length;
    const primeira = conversa.mensagens.findIndex(pedeAtencao);
    const inicio = Math.max(0, total - Math.max(limite, primeira < 0 ? 0 : total - primeira));
    return { mensagens: conversa.mensagens.slice(inicio), anteriores: inicio };
  }
  // Termo, contrato ou botão de ação continuam na janela Abrir; o resto se lê inteiro no balão.
  const precisaAbrir = m => !!(m.termo || m.acao?.rotulo || m.rodape?.esquerda || m.rodape?.direita);

  // ---------- conversas entre pessoas ----------
  // Gravado: [{ id, pessoas: ['role|código', 'role|código'], nomes: { 'role|código': nome }, mensagens: [{ id, de, ts, texto, lida }] }]. lida: a outra pessoa leu.
  const chave = p => p.papel + '|' + p.reg;
  const pessoaDe = k => {
    const [papel = '', reg = ''] = String(k || '').split('|');
    return { papel, reg };
  };
  const normal = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const tsDe = (dia, hora) => {
    const [d, m, a] = dia.split('/').map(Number);
    const [h, min] = hora.split(':').map(Number);
    return new Date(a, m - 1, d, h, min).getTime();
  };

  // Conversa de exemplo (22/12/2026): advogado e líder de vendas das contas demo. Dados fictícios.
  const EXEMPLO = (() => {
    const helena = 'advogados|ADV-0105';
    const marcelo = 'lideres|LID-0001';
    const falas = [
      [marcelo, '14:05', 'Olá! Minha equipe tem dúvidas sobre distrato. Você toparia explicar o assunto em uma reunião rápida?'],
      [helena, '14:31', 'Olá! Claro. Uns 30 minutos bastam para os pontos principais.'],
      [marcelo, '14:35', 'Perfeito. Pode ser em janeiro, na primeira semana?'],
      [helena, '15:02', 'Pode sim. Prefiro a terça-feira de manhã.']
    ];
    return {
      id: helena + '~' + marcelo,
      pessoas: [helena, marcelo],
      nomes: { [helena]: 'Helena Castro Machado', [marcelo]: 'Marcelo Tavares Lima' },
      mensagens: falas.map(([de, hora, texto], i) => ({ id: 'ex-' + i, de, ts: tsDe('17/12/2026', hora), texto, lida: true }))
    };
  })();
  function ler() {
    const lista = st.ler('conversas', []) || [];
    return lista.some(c => c.id === EXEMPLO.id) ? lista : [...lista, JSON.parse(JSON.stringify(EXEMPLO))];
  }

  // Conversas de quem está logado, no formato da tela. Só entra quem participa.
  function pessoas(eu) {
    return ler().filter(c => c.pessoas.includes(chave(eu)) && (c.mensagens.length || c.nomes)).map(c => {
      const outra = c.pessoas.find(k => k !== chave(eu)) || c.pessoas[c.pessoas.length - 1];
      const pessoa = pessoaDe(outra);
      const mensagens = c.mensagens.map(m => ({ ...m, minha: m.de === chave(eu), vista: m.lida, lida: m.de === chave(eu) || m.lida }));
      return { ...montar(c.id, mensagens), nome: c.nomes?.[outra] || (c.id === EXEMPLO.id && EXEMPLO.nomes[outra]) || pessoa.reg, pessoa };
    });
  }
  // Soma no sino da role.
  const naoLidas = (papel, reg) => pessoas({ papel, reg }).reduce((n, c) => n + c.naoLidas, 0);
  // Mesmos filtros da tela. f.nomeCargo(papel): nome da role, para achar pela busca e pelos cargos marcados em f.cargo. f.manter: ids que continuam em Não lidas
  // mesmo depois de lidos, até a pessoa trocar de filtro ou sair da tela.
  function filtrar(lista, f) {
    if (f.aba === 'termos') return [];
    const busca = normal(f.busca).trim();
    const de = f.de ? new Date(f.de + 'T00:00:00').getTime() : -Infinity;
    const ate = f.ate ? new Date(f.ate + 'T23:59:59').getTime() : Infinity;
    return lista.flatMap(c => {
      if (f.aba === 'naolidas' && !c.naoLidas && !f.manter?.has(c.id)) return [];
      if (f.cargo?.length && !f.cargo.includes(f.nomeCargo(c.pessoa.papel))) return [];
      const achouPessoa = normal([c.nome, f.nomeCargo(c.pessoa.papel), c.pessoa.reg].join(' ')).includes(busca);
      const mensagens = c.mensagens.filter(m => m.ts >= de && m.ts <= ate && (achouPessoa || normal(m.texto).includes(busca)));
      return mensagens.length || (!busca && de === -Infinity && ate === Infinity && c.pessoa)
        ? [{ ...montar(c.id, mensagens), nome: c.nome, pessoa: c.pessoa }] : [];
    });
  }
  // Seletor da tela (24/12/2026). pessoas: conversas com outras roles. rede: tudo que o sistema, a ADM e o suporte enviam.
  const GRUPOS = Object.freeze({ pessoas: 'Mensagens', rede: 'Avisos da Rede' });
  // A tela abre onde há algo para ler: primeiro Mensagens, depois Avisos da Rede. Sem conversa nenhuma, Avisos da Rede.
  function grupoInicial(eu, avisosNaoLidos) {
    const minhas = pessoas(eu);
    if (minhas.some(c => c.naoLidas)) return 'pessoas';
    return avisosNaoLidos || !minhas.length ? 'rede' : 'pessoas';
  }
  function mudar(eu, id, fn) {
    const lista = ler();
    const c = lista.find(x => x.id === id && x.pessoas.includes(chave(eu)));
    if (!c) return { erro: 'Conversa não encontrada.' };
    const r = fn(c);
    if (!r.erro) st.gravar('conversas', lista);
    return r;
  }
  // Abrir a conversa marca como lidas as mensagens da outra pessoa.
  const marcarLidas = (eu, id) => mudar(eu, id, c => {
    c.mensagens.forEach(m => {
      if (m.de !== chave(eu)) m.lida = true;
    });
    return { ok: true };
  });
  const enviar = (eu, id, texto) => mudar(eu, id, c => {
    const t = String(texto || '').trim();
    if (!t) return { erro: 'Escreva a mensagem.' };
    if (t.length > MAX_TEXTO) return { erro: 'A mensagem pode ter até ' + MAX_TEXTO + ' letras.' };
    const ts = Math.max(Date.now(), (c.mensagens.at(-1)?.ts || 0) + 1);
    if (eu.nome) c.nomes = { ...c.nomes, [chave(eu)]: eu.nome };
    c.mensagens.push({ id: 'm-' + ts.toString(36), de: chave(eu), ts, texto: t, lida: false });
    return { ok: true };
  });

  // Escreve para uma pessoa: usa a conversa que já existe ou começa uma. pessoa: { papel, reg, nome }. Devolve { ok, id } ou { erro }.
  // Quem pode falar com quem é regra do módulo que chama (ex.: despachante → líder responsável).
  function escreverPara(eu, pessoa, texto) {
    const [a, b] = [chave(eu), chave(pessoa)];
    const lista = ler();
    const atual = lista.find(c => c.pessoas.includes(a) && c.pessoas.includes(b));
    const id = atual?.id || a + '~' + b;
    const t = String(texto || '').trim();
    if (!atual && t && t.length <= MAX_TEXTO) st.gravar('conversas', [...lista, { id, pessoas: [a, b], nomes: { [a]: eu.nome, [b]: pessoa.nome }, mensagens: [] }]);
    if (!atual && !t) return { erro: 'Escreva a mensagem.' };
    const r = enviar(eu, id, t);
    return r.erro ? r : { ok: true, id };
  }

  window.ApiMensagensChat = Object.freeze({ st, GRUPOS, grupoInicial, POR_CONVERSA, MAX_TEXTO, ordenar, pessoas, naoLidas, filtrar, marcarLidas, enviar, escreverPara, conversas, trecho, pedeAtencao, precisaAbrir });
})();
