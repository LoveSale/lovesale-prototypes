/* Lei do Inquilinato · busca de artigos por palavra-chave (pedido do Armando, 22/12/2026).
   Acha pelo número do artigo, pelo texto da lei e pelas palavras do dia a dia ("inquilino", "calção", "sair antes do prazo").
   Não muda nem resume o texto da lei: ele vem de lib/lei-inquilinato-texto.js. */
(() => {
  'use strict';

  const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Singular simples, para "aluguéis" achar "aluguel" e "multas" achar "multa".
  const raiz = p => {
    if (p.length < 4) return p;
    if (/(oes|aes)$/.test(p)) return p.slice(0, -3) + 'ao';
    if (/[aeou]is$/.test(p)) return p.slice(0, -2) + 'l';
    if (/[rsz]es$/.test(p)) return p.slice(0, -2);
    if (/ns$/.test(p)) return p.slice(0, -2) + 'm';
    return /s$/.test(p) && !/ss$/.test(p) ? p.slice(0, -1) : p;
  };
  const PALAVRA = /[\p{L}\p{N}]+/gu;
  const palavras = t => (semAcento(t).match(PALAVRA) || []).map(raiz);
  const VAZIAS = new Set(('a o as os um uma de do da dos das e ou em no na nos nas ao aos por para pra pro com sem que qual quais quem como quando onde se eu meu minha seu sua ' +
    'ele ela posso pode podem devo deve tem ter ser e sao foi vai quero desejo preciso saber sobre lei artigo art lugar caso mais muito').split(' ').map(raiz));
  // Como as pessoas falam → como a lei escreve.
  const SINONIMOS = {
    inquilino: ['locatario'], locador: ['locador'], dono: ['locador', 'proprietario'], proprietario: ['locador', 'proprietario'], senhorio: ['locador'],
    calcao: ['caucao'], deposito: ['caucao', 'deposito'], fiador: ['fiador', 'fianca'], avalista: ['fiador', 'fianca'], despejar: ['despejo'], despejado: ['despejo'], expulsar: ['despejo'],
    reajuste: ['reajuste', 'reajustamento', 'revisao', 'revisional'], aumento: ['reajuste', 'reajustamento', 'revisao'], aumentar: ['reajuste', 'reajustamento', 'revisao'],
    vender: ['venda', 'alienacao', 'alienado'], venda: ['venda', 'alienacao', 'alienado'], comprar: ['adquirir', 'preferencia', 'adquirente'], comprador: ['adquirente', 'comprador'],
    morte: ['morte', 'morrendo', 'falecimento'], morrer: ['morte', 'morrendo', 'falecimento'], falecimento: ['morte', 'morrendo', 'falecimento'],
    divorcio: ['divorcio', 'separacao'], separacao: ['divorcio', 'separacao'], reforma: ['reforma', 'reparo', 'obra', 'benfeitoria'], conserto: ['reparo', 'reparacao', 'dano'],
    obra: ['obra', 'reparo', 'benfeitoria'], melhoria: ['benfeitoria'], estrago: ['dano', 'deterioracao'], atraso: ['mora', 'falta', 'vencimento'],
    atrasado: ['mora', 'falta', 'vencimento'], inadimplencia: ['mora', 'falta'], comercial: ['comercio', 'comercial', 'residencial'], comercio: ['comercio', 'comercial'],
    loja: ['lojista', 'comercio', 'shopping'], airbnb: ['temporada'], praia: ['temporada'], ferias: ['temporada', 'ferias'], renovar: ['renovacao', 'renovatoria', 'renovar'],
    renovacao: ['renovacao', 'renovatoria', 'renovar'], sublocar: ['sublocacao', 'sublocatario'], quebra: ['multa', 'rescisao'], rescisao: ['rescisao', 'resilir', 'rescindido'],
    rescindir: ['rescisao', 'resilir', 'rescindido'], cancelar: ['rescisao', 'desfeita', 'denunciar'], iptu: ['imposto', 'taxa', 'tributo'], imposto: ['imposto', 'tributo'],
    agua: ['agua'], luz: ['luz'], vistoria: ['vistoria', 'descricao'], garantia: ['garantia'], condominio: ['condominio'], crime: ['crime', 'contravencao', 'penal'],
    marido: ['conjuge'], esposa: ['conjuge'], heranca: ['herdeiro', 'espolio'], reaver: ['reaver', 'retomado', 'retomada'], retomar: ['reaver', 'retomado', 'retomada']
  };
  // Assuntos do dia a dia por artigo: entram na busca, mas não aparecem como se fossem texto da lei.
  const ASSUNTOS = {
    '4': 'sair antes do prazo quebra de contrato multa devolver imovel entregar chaves', '6': 'sair aviso previo trinta dias entregar imovel prazo indeterminado',
    '8': 'dono vendeu imovel vendido novo dono comprador', '9': 'motivos rescisao cancelar contrato', '11': 'inquilino morreu', '12': 'divorcio separacao casal',
    '13': 'sublocar emprestar passar contrato', '17': 'reajuste aumento aluguel salario minimo dolar', '18': 'reajuste aumento aluguel', '19': 'reajuste aumento aluguel revisao tres anos',
    '20': 'aluguel adiantado antecipado', '22': 'deveres do dono quem paga iptu imposto condominio reforma', '23': 'deveres do inquilino quem paga conta agua luz condominio vistoria pintura',
    '26': 'conserto reparo urgente infiltracao vazamento', '27': 'inquilino comprar imovel preferencia venda', '35': 'reforma melhoria benfeitoria indenizacao',
    '37': 'garantia fiador calcao caucao seguro fianca', '38': 'calcao caucao tres meses deposito', '40': 'trocar fiador novo fiador fiador saiu', '46': 'contrato 30 meses',
    '47': 'contrato 12 meses menos de 30 meses uso proprio', '48': 'temporada airbnb praia ferias 90 dias', '51': 'ponto comercial renovar loja',
    '59': 'despejo rapido liminar falta de pagamento aluguel atrasado', '62': 'despejo falta de pagamento aluguel atrasado pagar divida', '63': 'prazo para sair despejo 30 dias'
  };
  const NUMEROS = { 1: 'um', 2: 'dois', 3: 'tres', 5: 'cinco', 6: 'seis', 7: 'sete', 10: 'dez', 12: 'doze', 15: 'quinze', 20: 'vinte', 24: 'vinte', 30: 'trinta', 60: 'sessenta', 90: 'noventa', 120: 'cento' };

  const itens = window.LeiInquilinatoTexto;
  let secao = '';
  const artigos = itens.reduce((lista, x) => {
    if (x.titulo) {
      if (x.nivel === 3 || x.nivel === 2) secao = x.titulo;
      return lista;
    }
    const texto = palavras(x.linhas.map(l => l[1]).join(' '));
    const conta = new Map();
    for (const p of texto) conta.set(p, (conta.get(p) || 0) + 1);
    lista.push({ ...x, secao, conta, tema: x.tema || '', extra: new Set([...palavras(x.tema), ...palavras(ASSUNTOS[x.art])]), daSecao: new Set(palavras(secao)) });
    return lista;
  }, []);
  const vocabulario = new Set([...artigos.flatMap(a => [...a.conta.keys(), ...a.extra, ...a.daSecao]), ...Object.keys(SINONIMOS).map(raiz)]);
  const sinonimos = new Map(Object.entries(SINONIMOS).map(([k, v]) => [raiz(k), v.map(raiz)]));

  // Uma letra errada, a mais, a menos ou trocada com a vizinha.
  function quaseIgual(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  const existe = p => vocabulario.has(p) || (p.length >= 4 && [...vocabulario].some(v => v.startsWith(p)));
  // Termo digitado → formas procuradas na lei.
  function formas(p) {
    const base = existe(p) || p.length < 5 ? [p] : [...vocabulario].filter(v => v.length > 3 && quaseIgual(p, v));
    const lista = (base.length ? base : [p]).flatMap(b => [b, ...(sinonimos.get(b) || [])]);
    if (NUMEROS[p]) lista.push(raiz(NUMEROS[p]));
    return [...new Set(lista)];
  }
  const combina = (palavra, forma) => palavra === forma || (forma.length >= 4 && palavra.startsWith(forma));

  function numeroPedido(texto) {
    const m = /^\s*(?:(?:art|artigo)s?\.?\s*)?(\d{1,2})\s*[ºo°.]?\s*(?:-?\s*(a))?\s*$/i.exec(texto);
    return m ? m[1].replace(/^0/, '') + (m[2] ? '-A' : '') : '';
  }

  /* { artigos, formas, parcial }: do mais provável para o menos. parcial: nenhum artigo tem todas as palavras. */
  function buscar(texto) {
    const numero = numeroPedido(texto);
    if (numero) return { artigos: artigos.filter(a => a.art === numero || a.art === numero + '-A'), formas: [], parcial: false };
    const termos = [...new Set(palavras(texto))].filter(p => !VAZIAS.has(p) && (p.length > 1 || /\d/.test(p))).map(formas);
    if (!termos.length) return { artigos: [], formas: [], parcial: false };
    const notas = artigos.map(a => {
      let achados = 0;
      let nota = a.principal ? 1 : 0;
      for (const lista of termos) {
        let vezes = 0;
        for (const [p, n] of a.conta) if (lista.some(f => combina(p, f))) vezes += n;
        const tem = conjunto => [...conjunto].some(p => lista.some(f => combina(p, f)));
        const assunto = tem(a.extra);
        const secaoFala = tem(a.daSecao);
        if (vezes || assunto || secaoFala) achados++;
        nota += Math.min(vezes, 4) + (assunto ? 8 : 0) + (secaoFala ? 2 : 0);
      }
      return { a, achados, nota };
    });
    const maximo = Math.max(...notas.map(n => n.achados));
    if (!maximo) return { artigos: [], formas: [], parcial: false };
    return {
      artigos: notas.filter(n => n.achados === maximo).sort((x, y) => y.nota - x.nota).map(n => n.a),
      formas: [...new Set(termos.flat())],
      parcial: maximo < termos.length
    };
  }
  // Partes do texto: [{ t, marca }]. A tela escreve cada parte com escape e destaca as marcadas.
  function marcar(texto, listaFormas) {
    const partes = [];
    let fim = 0;
    if (listaFormas.length) for (const m of String(texto).matchAll(PALAVRA)) {
      const p = raiz(semAcento(m[0]));
      if (!listaFormas.some(f => combina(p, f))) continue;
      if (m.index > fim) partes.push({ t: texto.slice(fim, m.index), marca: false });
      partes.push({ t: m[0], marca: true });
      fim = m.index + m[0].length;
    }
    if (fim < texto.length) partes.push({ t: texto.slice(fim), marca: false });
    return partes;
  }
  const rotulo = a => 'Art. ' + a.art + (/^\d$/.test(a.art) ? 'º' : '');

  window.ApiLeiInquilinato = Object.freeze({
    itens, artigos, buscar, marcar, rotulo,
    obter: n => artigos.find(a => a.art === String(n).toUpperCase()) || null,
    principais: () => artigos.filter(a => a.principal).sort((a, b) => a.principal - b.principal)
  });
})();
