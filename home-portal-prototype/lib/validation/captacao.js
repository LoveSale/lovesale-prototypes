/* Captação de imóveis (todos os tipos menos Lojas) · tipos de campo próprios, seções de cada cadastro e validações.
   As validações comuns (obrigatório, CEP, telefone, e-mail, máscara) ficam no kit: LS.campos.validar.
   Cadastro obrigatório só salva completo. Os outros salvam em branco: o que falta vira pendência e segura só o envio.
   No sistema real o backend repete todas as validações. */
window.ValidacaoCaptacao = (() => {
  'use strict';

  const LS = window.LS;
  const C = LS.campos;
  const K = window.CaptacaoComum;
  const D = window.CaptacaoDados;
  const esc = LS.esc;
  const ETAPA = Object.fromEntries(D.etapas.map(e => [e.slug, e]));
  const vazio = v => (Array.isArray(v) ? !v.length : v === false || LS.vazio(v));

  // ---------- moldura dos campos próprios ----------
  function campo(f, erros, miolo) {
    const err = erros[f.id];
    return '<div class="campo' + (err ? ' tem-erro' : '') + (f.tipo === 'cp-calc' ? ' trav' : '') + '" style="grid-column: span ' + (f.span || 1) + '">' +
      (f.l ? '<div class="rot">' + esc(f.l) + (C.obrig(f) && f.tipo !== 'cp-calc' ? ' <span class="ast">*</span>' : '') + '</div>' : '') + miolo +
      (f.dica || f.nota ? '<small class="up-dica">' + esc(f.dica || f.nota) + '</small>' : '') + (err ? '<div class="erro">' + esc(err) + '</div>' : '') + '</div>';
  }

  // Contato para venda: um botão com o nome de cada proprietário (valor = p1, p2…).
  const donos = d => Array.from({ length: +d.n || 0 }, (_, k) => ({ id: 'p' + (k + 1), nome: String(d['p' + (k + 1) + '_nome'] || '').trim() }));
  const nomeDono = (d, id) => {
    const i = donos(d).findIndex(p => p.id === id);
    return i < 0 ? '' : donos(d)[i].nome || 'Proprietário ' + (i + 1);
  };
  C.tipos['cp-contato'] = {
    html: (f, d, erros) => campo({ ...f, span: 3, dica: '↑ lista com os proprietários já cadastrados' }, erros, '<div class="chips">' +
      donos(d).map(p => '<button type="button" class="chip ' + (d[f.id] === p.id ? 'on' : '') + '" data-act="chip" data-f="' + f.id + '" data-v="' + p.id +
        '">' + esc(nomeDono(d, p.id)) + '</button>').join('') + '</div>'),
    valor: (f, v, d) => esc(nomeDono(d, v) || '—'),
    validar: (f, d) => (donos(d).some(p => p.id === d[f.id]) ? '' : 'Escolha qual proprietário será o contato para venda.')
  };

  // Campo 🔒 calculado pelo app. O valor troca enquanto a pessoa digita, sem redesenhar a tela (data-cp-calc).
  // ver: a conta só aparece ao clicar em VER (comissão dos apartamentos).
  const textoCalc = (f, d) => '🔒 ' + (f.ver ? f.base + (d._ver ? ' = ' + f.calc(d) : '') : f.calc(d));
  C.tipos['cp-calc'] = {
    html: (f, d, erros) => campo(f, erros, '<div class="cp-calc"><div class="inp-trav" data-cp-calc="' + f.id + '" aria-live="polite">' + esc(textoCalc(f, d)) +
      '</div>' + (f.ver ? '<a class="btn contorno mini" role="button" tabindex="0" data-act="cp-ver" aria-expanded="' + !!d._ver + '">VER</a>' : '') + '</div>'),
    valor: (f, v, d) => esc(textoCalc(f, d))
  };

  // Texto com o botão "Não sei" ao lado (ou outra resposta pronta, ex.: S/N).
  C.tipos['cp-ns'] = {
    html(f, d, erros) {
      const ns = f.ns || K.NAO_SEI;
      const v = d[f.id] || '';
      const on = v === ns;
      return campo(f, erros, '<div class="cp-ns"><input class="inp ' + (erros[f.id] ? 'err' : v ? 'ok' : 'vazio') + '" type="text" autocomplete="off" aria-label="' +
        esc(f.l) + '" placeholder="' + esc(on ? ns : f.ph || '') + '" value="' + esc(on ? '' : v) + '"' + (on ? ' disabled' : ' data-f="' + f.id + '"') + '>' +
        '<button type="button" class="chip ' + (on ? 'on' : '') + '" aria-pressed="' + on + '" data-act="cp-ns" data-f="' + f.id + '" data-v="' + esc(ns) + '">' +
        esc(f.nsTxt || ns) + '</button></div>');
    },
    valor: (f, v) => esc(v || '—'),
    validar(f, d) {
      const v = String(d[f.id] || '').trim();
      if (!v) return C.obrig(f) ? 'Preencha ou marque "' + (f.nsTxt || K.NAO_SEI) + '".' : '';
      return v === (f.ns || K.NAO_SEI) || !f.valida ? '' : f.valida(v, d);
    }
  };

  // Aviso fixo dentro do formulário.
  C.tipos['cp-aviso'] = { html: f => '<div class="aviso azulbox" style="grid-column: span ' + (f.span || 3) + '">' + esc(f.txt) + '</div>', valor: () => '' };

  // Botão dentro do formulário (preço por m², aceita permuta, regras da comissão).
  C.tipos['cp-botao'] = {
    html: (f, d) => campo({ ...f, l: '', dica: f.nota }, {}, '<button type="button" class="btn ' + (f.azul || (f.liga && d[f.id] === 'Sim') ? 'azul' : 'contorno') +
      '" data-act="' + f.act + '"' + (f.liga ? ' aria-expanded="' + (d[f.id] === 'Sim') + '"' : '') + '>' + esc(f.txt) + '</button>'),
    valor: (f, v) => esc(v || '—')
  };

  // Link do anúncio externo. Só http(s): o endereço é aberto em outra aba. Sem "https://" na frente, o app completa.
  function urlAnuncio(v) {
    const t = String(v || '').trim();
    try {
      const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : 'https://' + t);
      return /^https?:$/.test(u.protocol) && /\.[a-z\d-]{2,}$/i.test(u.hostname) ? u.href : '';
    } catch {
      return '';
    }
  }
  C.tipos['cp-link'] = {
    html(f, d, erros) {
      const v = d[f.id] || '';
      return campo({ ...f, span: 3 }, erros, '<div class="lj-anuncio-linha"><input class="inp ' + (erros[f.id] ? 'err' : v ? 'ok' : 'vazio') + '" data-f="' + f.id +
        '" type="url" inputmode="url" autocomplete="off" aria-label="' + esc(f.l) + '" placeholder="Cole aqui o link: https://…" value="' + esc(v) + '">' +
        '<button type="button" class="btn azul" data-act="cp-anuncio-ver">ABRIR ↗</button></div>');
    },
    valor: (f, v) => esc(v || '—'),
    validar: (f, d) => (!String(d[f.id] || '').trim() || urlAnuncio(d[f.id]) ? '' : 'Link inválido. Use um endereço como https://site.com.br/anuncio.')
  };

  // ---------- seções, erros e pendências ----------
  function secoes(slug, d) {
    const s = ETAPA[slug].secoes;
    return (typeof s === 'function' ? s(d) : s).filter(x => !x.se || x.se(d));
  }
  // Só os campos à mostra: o mesmo id pode ter uma versão obrigatória e outra opcional.
  const campos = (slug, d) => secoes(slug, d).flatMap(s => s.campos).filter(f => C.visivel(f, d));

  function conferir(slug, d) {
    const e = C.validar(campos(slug, d), d);
    if (slug === 'proprietarios') {
      const vistos = new Set();
      for (let i = 1; i <= (+d.n || 0); i++) {
        const id = 'p' + i + '_doc';
        const doc = LS.dig(d[id]);
        if (doc && vistos.has(doc) && !e[id]) e[id] = 'Há proprietários com o mesmo CPF.';
        vistos.add(doc);
      }
    }
    return e;
  }
  // Erros que seguram o SALVAR.
  function etapa(slug, d) {
    const e = conferir(slug, d);
    if (ETAPA[slug].obrigatoria) return e;
    return Object.fromEntries(Object.entries(e).filter(([id]) => !vazio(d[id]) || /^decl_/.test(id))); // sem as declarações, não salva
  }
  // O que ainda falta em um cadastro, em palavras (sem o número do campo).
  const semNumero = l => String(l).replace(/^\d+( \/ \d+)?\. /, '');
  function faltas(slug, d) {
    const e = conferir(slug, d);
    const lista = campos(slug, d).filter(f => e[f.id]).map(f => semNumero(C.rotulo(f, d)));
    if (slug === 'fotos') {
      const fotos = d.fotos || [];
      const imagens = fotos.filter(x => x.cat !== 'PLANILHA').length;
      D.FOTOS.categorias.filter(c => c.obrig && !fotos.some(x => x.cat === c.v)).forEach(c => lista.push('Foto: ' + c.txt.toLowerCase()));
      const temVideo = D.FOTOS.ouVideo && !!d.videos?.length;
      if (imagens < D.FOTOS.min && !temVideo) lista.push('Fotos: ' + imagens + ' de ' + D.FOTOS.min + (D.FOTOS.ouVideo ? ' ou 1 vídeo' : ' (mínimo)'));
    }
    return lista;
  }

  return Object.freeze({ secoes, campos, etapa, faltas, donos, nomeDono, urlAnuncio, textoCalc, vazio });
})();
