/* Lojas Comerciais · seções de cada cadastro (com os blocos que se repetem) e validações próprias do módulo.
   As validações comuns (obrigatório, CPF/CNPJ, CEP, telefone, e-mail, máscara) já ficam no kit: LS.campos.validar.
   No sistema real o backend repete todas as validações. */
window.ValidacaoLojas = (() => {
  'use strict';

  const LS = window.LS;
  const C = LS.campos;
  const esc = LS.esc;
  const D = () => window.LojasDados;
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });

  // ---------- tipo próprio: contato para venda (botões com o nome de cada proprietário, valor = p1, p2…) ----------
  const donos = d => Array.from({ length: +d.n || 0 }, (_, k) => ({ id: 'p' + (k + 1), nome: String(d['p' + (k + 1) + '_nome'] || '').trim() }));
  const nomeDono = (d, id) => {
    const i = donos(d).findIndex(p => p.id === id);
    return i < 0 ? '' : donos(d)[i].nome || 'Proprietário ' + (i + 1);
  };
  C.tipos['lj-contato'] = {
    html(f, d, erros) {
      const err = erros[f.id];
      return (
        '<div class="campo' + (err ? ' tem-erro' : '') + '" style="grid-column: span 3"><div class="rot">' + esc(f.l) +
        ' <span class="ast">*</span></div><div class="chips">' +
        donos(d).map(p => '<button type="button" class="chip ' + (d[f.id] === p.id ? 'on' : '') + '" data-act="chip" data-f="' + f.id +
          '" data-v="' + p.id + '">' + esc(nomeDono(d, p.id)) + '</button>').join('') +
        '</div><small class="up-dica">↑ lista com os proprietários já cadastrados</small>' + (err ? '<div class="erro">' + esc(err) + '</div>' : '') + '</div>'
      );
    },
    valor: (f, v, d) => esc(nomeDono(d, v) || '—'),
    validar: (f, d) => (donos(d).some(p => p.id === d[f.id]) ? '' : 'Escolha qual proprietário será o contato para venda.')
  };

  // ---------- seções de cada cadastro ----------
  // d: dados do cadastro aberto. ctx: { vendedor, total } (modo vendedor esconde a pergunta do link).
  function secoes(slug, d, ctx = {}) {
    const dd = D();
    if (slug === 'proprietarios') {
      const lista = [];
      if (!ctx.vendedor) {
        lista.push(sec('PARTE 1 · QUEM PREENCHE', 'Se Sim: o app envia o link (botão 📲) e o corretor não digita os dados duas vezes.', [
          { id: 'por_link', l: '78. O proprietário vai preencher pelo link?', tipo: 'chips', span: 3, opcoes: dd.OPCOES.porLink }
        ]));
      }
      if (d.por_link === dd.POR_LINK.NAO) {
        lista.push(sec('PARTE 2 · PROPRIETÁRIOS', 'Informe quantos são; cada um ganha o seu bloco.', [
          { id: 'qtd', l: '8. Quantos proprietários?', tipo: 'chips', span: 3, opcoes: dd.OPCOES.quantidade }
        ]));
        for (let i = 1; i <= (+d.n || 0); i++) lista.push(sec('PROPRIETÁRIO ' + i, '', dd.proprietario(i)));
        lista.push(sec('PARTE 3 · CONTATO PARA VENDA', '', [{ id: 'contato', l: '16. Qual proprietário será o contato para venda?', tipo: 'lj-contato' }]));
      }
      if (d.por_link) {
        lista.push(sec('PARTE ' + (lista.length + 1) + ' · DESTINO E OBSERVAÇÕES', '', [
          { id: 'destino', l: '17. Após a venda, qual será o destino do capital?', tipo: 'multi', span: 3, req: false, opcoes: dd.OPCOES.destino },
          { id: 'obs', l: '18. Observações gerais', tipo: 'area', span: 3, linhas: 4, req: false }
        ]));
      }
      return lista;
    }
    if (slug === 'dividas') {
      const lista = [sec('PARTE 1 · EXISTEM DÍVIDAS?', 'Esse cadastro não é obrigatório para fazer anúncios.', [
        { id: 'existe', l: '66. Existem dívidas sobre o imóvel?', tipo: 'chips', span: 3, req: false, opcoes: dd.OPCOES.existeDivida }
      ])];
      if (d.existe === 'Sim') {
        lista[0].campos.push({ id: 'tipos', l: '67. Se sim: quais?', tipo: 'multi', span: 3, req: false, opcoes: dd.OPCOES.tiposDivida });
        for (let i = 1; i <= (+d.n || 0); i++) lista.push(sec('DÍVIDA ' + i + (d['d' + i + '_tipo'] ? ' · ' + d['d' + i + '_tipo'] : ''), '', dd.divida(i)));
      }
      lista.push(sec('PARTE 2 · OBSERVAÇÕES', '', [{ id: 'obs', l: '73. Observações gerais', tipo: 'area', span: 3, linhas: 4, req: false }]));
      return lista;
    }
    if (slug === 'certidoes') {
      return [
        sec('OBSERVAÇÕES E DECLARAÇÃO', 'A declaração (termo 4) é obrigatória para enviar o cadastro do imóvel.', [
          { id: 'obs', l: '75. Observações gerais', tipo: 'area', span: 3, linhas: 4, req: false },
          { id: 'termo4', l: 'Termo 4', tipo: 'aceite', span: 3, html: '<b>Termo 4 · </b>' + esc(dd.TERMOS[4].texto) }
        ])
      ];
    }
    if (slug === 'fotos') return [];
    if (slug === 'anexos') return [sec('OBSERVAÇÕES', '', [{ id: 'obs', l: '74. Observações gerais', tipo: 'area', span: 3, linhas: 4, req: false }])];
    return dd.etapas.find(e => e.slug === slug).secoes;
  }
  const campos = (slug, d, ctx) => secoes(slug, d, ctx).flatMap(s => s.campos);

  // ---------- validação de um cadastro ----------
  // outros: { duplicada(cep, numero) → captação com o mesmo endereço ou null }
  function etapa(slug, d, ctx = {}, outros = {}) {
    const e = C.validar(campos(slug, d, ctx), d);
    if (slug === 'inicial' && outros.duplicada) {
      const dup = outros.duplicada(d.cep, d.numero);
      if (dup) e.numero = 'Imóvel já cadastrado na rede: ' + dup.id + ' (captador ' + dup.captador + ') tem o mesmo CEP e número.';
    }
    if (slug === 'proprietarios') {
      if (!ctx.vendedor && !d.por_link) e.por_link = 'Responda se o proprietário vai preencher pelo link.';
      if (d.por_link === D().POR_LINK.NAO) {
        const vistos = new Set();
        for (let i = 1; i <= (+d.n || 0); i++) {
          const doc = LS.dig(d['p' + i + '_doc']);
          if (doc && vistos.has(doc) && !e['p' + i + '_doc']) e['p' + i + '_doc'] = 'Há proprietários com o mesmo CPF/CNPJ.';
          vistos.add(doc);
        }
      }
    }
    return e;
  }

  return Object.freeze({ secoes, campos, etapa, donos, nomeDono });
})();
