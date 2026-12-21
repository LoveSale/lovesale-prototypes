/* Corretores · campo próprio registrado no kit (LS.campos.tipos):
   - bairros-cr: bairros de atuação da cidade escolhida no Cadastro 1 (v5). A pessoa escolhe o bairro na lista do kit (bairro_add)
     e clica em + ADICIONAR: cada bairro vira um chip com ✕ para remover; o 6º é bloqueado com aviso. O chip "Todos os bairros"
     marca d.todos_bairros = true e limpa a lista. Valor guardado: ['Gonzaga', 'Boqueirão', ...].
   Os eventos usam data-act com prefixo cr- para não interferir nos outros módulos da página da ADM. */
window.CorretoresCampos = (() => {
  'use strict';
  const esc = LS.esc;
  const MAX = 5;
  let obter = () => null,
    mudou = () => {};
  const lista = (d, f) => (Array.isArray(d[f.id]) ? d[f.id] : []);
  // bairros_desejados_2 e todos_bairros_2 seguem o sufixo da cidade (_2, _3); a 1ª cidade não tem sufixo
  const sufixo = id => id.slice('bairros_desejados'.length);
  // chip do bairro escolhido, com ✕ para remover
  const chip = (b, f) => {
    const v = esc(b);
    return '<button type="button" class="chip on" data-act="cr-bairro-del" data-f="' + f.id + '" data-v="' + v + '" aria-label="Remover ' + v + '">' + v + ' ✕</button>';
  };

  LS.campos.tipos['bairros-cr'] = {
    html(f, d, erros) {
      const v = lista(d, f),
        err = erros[f.id],
        todos = !!d['todos_bairros' + sufixo(f.id)];
      const max = f.max || MAX;
      const contador = todos ? 'Todos os bairros' : v.length + ' de ' + max;
      const chips = todos
        ? ''
        : v.length
          ? v.map(b => chip(b, f)).join('')
          : '<span class="fc-opcional">Nenhum bairro adicionado ainda.</span>';
      return (
        '<div class="campo' +
        (err ? ' tem-erro' : '') +
        ' campo-cheio"><div class="rot">' +
        esc(f.l) +
        ' <span class="ast">*</span> <span class="cont">' +
        esc(contador) +
        '</span></div><div class="chips">' +
        '<button type="button" class="chip todas' +
        (todos ? ' on' : '') +
        '" data-act="cr-bairro-todos" data-f="' +
        f.id +
        '">Todos os bairros</button>' +
        (todos ? '' : '<button type="button" class="chip todas" data-act="cr-bairro-add" data-f="' + f.id + '">+ ADICIONAR</button>') +
        chips +
        '</div>' +
        (err ? '<div class="erro">' + esc(err) + '</div>' : '') +
        '</div>'
      );
    },
    valor: (f, v, d) =>
      d && d['todos_bairros' + sufixo(f.id)]
        ? 'Todos os bairros'
        : Array.isArray(v) && v.length
          ? esc(v.join(', '))
          : '<span class="fc-vazio">Não preenchido</span>',
    validar(f, d) {
      if (d['todos_bairros' + sufixo(f.id)]) return '';
      const n = lista(d, f).length;
      if (!n) return 'Adicione pelo menos um bairro ou marque todos os bairros.';
      return n > (f.max || MAX) ? 'Escolha no máximo ' + (f.max || MAX) + ' bairros.' : '';
    }
  };

  LS.acao('cr-bairro-add', el => {
    const d = obter();
    if (!d) return;
    const id = el.dataset.f || 'bairros_desejados',
      s = sufixo(id),
      atual = Array.isArray(d[id]) ? d[id] : [];
    const bairro = String(d['bairro_add' + s] || '').trim();
    if (!bairro) return LS.toast('Informe o bairro antes de adicionar.');
    if (atual.some(b => b.toLowerCase() === bairro.toLowerCase())) return LS.toast('Este bairro já está na lista.');
    if (atual.length >= MAX) return LS.toast('Escolha no máximo ' + MAX + ' bairros. Remova um para trocar ou marque todos os bairros.');
    d[id] = [...atual, bairro];
    d['bairro_add' + s] = '';
    mudou(id, true);
  });
  LS.acao('cr-bairro-del', el => {
    const d = obter();
    if (!d) return;
    const id = el.dataset.f || 'bairros_desejados';
    d[id] = (d[id] || []).filter(b => b !== el.dataset.v);
    mudou(id, true);
  });
  // Liga e desliga "Todos os bairros" (ligado: a lista de bairros fica vazia).
  LS.acao('cr-bairro-todos', el => {
    const d = obter();
    if (!d) return;
    const id = el.dataset.f || 'bairros_desejados',
      s = sufixo(id);
    d['todos_bairros' + s] = !d['todos_bairros' + s];
    if (d['todos_bairros' + s]) {
      d[id] = [];
      d['bairro_add' + s] = '';
    }
    mudou(id, true);
  });

  return Object.freeze({
    MAX,
    ligar(fnObter, fnMudou) {
      obter = fnObter;
      mudou = fnMudou;
    }
  });
})();
