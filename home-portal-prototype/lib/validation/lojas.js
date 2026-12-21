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

  // ---------- tipo próprio: link do anúncio externo (botão em destaque que vira campo + abrir) ----------
  const DICA_ANUNCIO = 'Coloque seu anúncio externo aqui para facilitar sua captação (se houver)';
  // Só http(s): o endereço é aberto em outra aba. Sem "https://" na frente, o app completa.
  function urlAnuncio(v) {
    const t = String(v || '').trim();
    try {
      const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : 'https://' + t);
      return /^https?:$/.test(u.protocol) && /\.[a-z\d-]{2,}$/i.test(u.hostname) ? u.href : '';
    } catch (e) {
      return '';
    }
  }
  C.tipos['lj-link'] = {
    html(f, d, erros) {
      const v = d[f.id] || '';
      const err = erros[f.id];
      if (!v && !d._link_aberto) {
        return '<div class="campo lj-anuncio" style="grid-column: span 3"><button type="button" class="btn azul grande" data-act="lj-anuncio">' +
          '🔗 ANEXAR LINK DE ANÚNCIO EXTERNO</button></div>';
      }
      return '<div class="campo lj-anuncio' + (err ? ' tem-erro' : '') + '" style="grid-column: span 3"><label class="rot" for="lj-link-anuncio">' + esc(f.l) +
        '</label><div class="lj-anuncio-linha"><input id="lj-link-anuncio" class="inp ' + (err ? 'err' : v ? 'ok' : 'vazio') + '" data-f="' + f.id +
        '" type="url" inputmode="url" autocomplete="off" placeholder="Cole aqui o link: https://…" title="' + DICA_ANUNCIO + '" value="' + esc(v) + '">' +
        '<button type="button" class="btn azul" data-act="lj-anuncio-ver">ABRIR ↗</button>' +
        '<button type="button" class="btn contorno" data-act="lj-anuncio-tirar">Remover</button></div>' + (err ? '<div class="erro">' + esc(err) + '</div>' : '') + '</div>';
    },
    valor: (f, v) => esc(v || '—'),
    validar: (f, d) => (!String(d[f.id] || '').trim() || urlAnuncio(d[f.id]) ? '' : 'Link inválido. Use um endereço como https://site.com.br/anuncio.')
  };

  // ---------- tipo próprio: comissão fixa, com o valor calculado sobre o campo 55 ----------
  function textoComissao(d) {
    const centavos = Math.round(((+LS.dig(d.valor_venda) || 0) * D().COMISSAO) / 100);
    return '🔒 ' + D().COMISSAO + '% (fixo)' + (centavos ? ' = ' + LS.mascara('moeda', String(centavos)) : '');
  }
  C.tipos['lj-comissao'] = {
    html: (f, d) => '<div class="campo"><div class="rot">' + esc(f.l) + '</div><div class="inp-trav" id="lj-comissao" aria-live="polite" ' +
      'title="Calculada pelo app sobre o valor de venda (campo 55)">' + esc(textoComissao(d)) + '</div></div>',
    valor: (f, v, d) => esc(textoComissao(d))
  };

  // ---------- tipo próprio: bônus de comissão, com o botão que abre a COD 17 ----------
  // O botão é um link com papel de botão: continua funcionando no cadastro já salvo, em que os campos ficam travados.
  C.tipos['lj-bonus'] = {
    html: (f, d) => '<div class="campo" style="grid-column: span ' + f.span + '"><div class="lj-rot-linha"><label class="rot" for="lj-bonus">' + esc(f.l) +
      '</label><a class="btn contorno mini" role="button" tabindex="0" data-act="lj-ver-comissoes">Ver sobre comissões</a></div>' +
      '<textarea id="lj-bonus" class="inp ' + (LS.vazio(d[f.id]) ? 'vazio' : 'ok') + '" data-f="' + f.id + '" rows="' + f.linhas + '">' +
      esc(d[f.id] || '') + '</textarea></div>',
    valor: (f, v) => esc(v || '—')
  };

  // ---------- seções de cada cadastro ----------
  // d: dados do cadastro aberto. ctx: { vendedor, total } (modo vendedor esconde a pergunta do link).
  function secoes(slug, d, ctx = {}) {
    const dd = D();
    if (slug === 'proprietarios') {
      const lista = [];
      if (!ctx.vendedor) {
        lista.push(sec('PARTE 1 · QUEM PREENCHE', 'Se Sim: copie o link com o seu nome e mande para o proprietário. Você não digita os dados duas vezes.', [
          { id: 'por_link', l: '78. O proprietário vai preencher pelo link?', tipo: 'chips', span: 3, opcoes: dd.OPCOES.porLink, rotulo: dd.rotuloPorLink }
        ]));
      }
      if (d.por_link === dd.POR_LINK.NAO) {
        lista.push(sec('PARTE 2 · PROPRIETÁRIOS', 'Informe quantos são; cada um ganha o seu bloco. Não há limite: use ADICIONAR OUTRO PROPRIETÁRIO.', [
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
        sec('OBSERVAÇÕES E DECLARAÇÃO', '', [
          { id: 'obs', l: '75. Observações gerais', tipo: 'area', span: 3, linhas: 4, req: false },
          { id: 'termo4', l: 'Termo 4', tipo: 'aceite', span: 3, html: '<b>Termo 4 · </b>' + esc(dd.TERMOS[4].texto) }
        ])
      ];
    }
    if (slug === 'fotos') return [];
    if (slug === 'anexos') return [sec('OBSERVAÇÕES', '', [{ id: 'obs', l: '74. Observações gerais', tipo: 'area', span: 3, linhas: 4, req: false }])];
    const fixas = dd.etapas.find(e => e.slug === slug).secoes;
    return ctx.vendedor ? fixas.filter(s => !s.campos.some(f => f.id === 'link_anuncio')) : fixas; // o link é ferramenta do corretor
  }
  const campos = (slug, d, ctx) => secoes(slug, d, ctx).flatMap(s => s.campos);

  // ---------- validação de um cadastro ----------
  // outros: { duplicada(cep, numero, complemento) → captação com o mesmo endereço ou null }
  function etapa(slug, d, ctx = {}, outros = {}) {
    const e = C.validar(campos(slug, d, ctx), d);
    if (slug === 'inicial' && outros.duplicada) {
      const dup = outros.duplicada(d.cep, d.numero, d.complemento);
      if (dup) e.numero = 'Imóvel já cadastrado na rede: ' + dup.id + ' (captador ' + dup.captador + ') tem o mesmo CEP e número.';
    }
    if (slug === 'proprietarios') {
      if (!ctx.vendedor && !d.por_link) e.por_link = 'Responda se o proprietário vai preencher pelo link.';
      if (d.por_link === D().POR_LINK.NAO) {
        const vistos = new Set();
        for (let i = 1; i <= (+d.n || 0); i++) {
          const doc = LS.dig(d['p' + i + '_doc']);
          if (!D().DADOS_LIVRES && doc && vistos.has(doc) && !e['p' + i + '_doc']) e['p' + i + '_doc'] = 'Há proprietários com o mesmo CPF/CNPJ.';
          vistos.add(doc);
        }
      }
    }
    return e;
  }

  return Object.freeze({ secoes, campos, etapa, donos, nomeDono, urlAnuncio, textoComissao });
})();
