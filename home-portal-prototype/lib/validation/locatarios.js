/* Locatários · validação do cadastro de uma tela (P1) e das perguntas em aberto (P7).
   Para enviar: WhatsApp e os três aceites. O que foi respondido precisa estar certo; o que ficou vazio vira pergunta em aberto. */
window.ValidacaoLocatarios = (() => {
  'use strict';
  const LS = window.LS;
  const D = window.LocatariosDados;
  const C = LS.campos;
  const centavos = v => Number(LS.dig(v)) || 0;
  const emAberto = (f, d) => C.visivel(f, d) && LS.vazio(d[f.id]);

  // Perguntas visíveis ainda sem resposta (ids, na ordem do formulário).
  const abertas = d => D.CAMPOS.filter(f => emAberto(f, d)).map(f => f.id);

  // Campos do P7: os que estavam em aberto e os que dependem deles.
  const doPedido = ids => {
    const mostrar = new Set(ids);
    for (const f of D.CAMPOS) if (f.pai && mostrar.has(f.pai)) mostrar.add(f.id);
    return D.CAMPOS.filter(f => mostrar.has(f.id));
  };

  const regra = (f, v, d, usado) => {
    if (f.id === 'nome_completo' && String(v).trim().split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
    if (f.id === 'cpf' && usado(LS.dig(v))) return 'Este CPF já tem cadastro de locatário.';
    if (f.mask === 'moeda' && !centavos(v)) return 'Informe um valor maior que zero.';
    if (!f.lista && ['select', 'chips', 'multi', 'bool'].includes(f.tipo) && [].concat(v).some(x => !C.ops(f, d).includes(x))) return 'Escolha uma opção da lista.';
    if (f.lista && C.itens(f, d).some(x => !C.ops(f, d).includes(x))) return 'Escolha bairros da cidade desejada.';
    return '';
  };

  // Erros que impedem o envio. campos: só os que estão na tela (no P7, as perguntas em aberto).
  const envio = (d, opcoes) => ({ ...perguntas(d, opcoes), ...aceites(d) });
  // Só a etapa das perguntas: o que foi respondido está certo e o WhatsApp está preenchido.
  function perguntas(d, { usado = () => false, campos = D.CAMPOS } = {}) {
    const respondidos = campos.filter(f => f.id === 'whatsapp' || !emAberto(f, d));
    return C.validar(respondidos, d, (f, v) => regra(f, v, d, usado));
  }
  const aceites = d => C.validar(D.ACEITES, d);
  const completo = d => !abertas(d).length && !Object.keys(envio(d)).length;

  // Uma etapa de cada vez, no formato que o kit usa para medir o andamento.
  const campos = () => [...D.CAMPOS, ...D.ACEITES];
  const completa = (i, d) => (i === 0 ? !abertas(d).length && !Object.keys(perguntas(d)).length : !Object.keys(aceites(d)).length);

  return Object.freeze({ centavos, abertas, doPedido, envio, perguntas, aceites, completo, campos, completa });
})();
