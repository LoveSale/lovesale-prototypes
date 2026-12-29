/* ===== Dashboard ADM · DISTRIBUIR CLIENTE (29/12/2026) =====
   Clientes e negócios › Distribuir Cliente (#/setor/distribuir-cliente): grid dos compradores; Selecionar Líder abre o pop-up com os líderes.
   O líder recebe em Distribuir Cliente, na área de trabalho dele. Regras em lib/api/minha-equipe.js (clientes e enviarCliente);
   o grid e o pop-up em components/dashboard/minha-equipe/telas.js. Carregado depois de minha-equipe-adm.js. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const esc = LS.esc;
  const API = window.ApiMinhaEquipe;
  const EQ = window.MinhaEquipe;
  const CHAVE = 'distribuir-cliente';
  const ROTA = 'setor/' + CHAVE;
  const NOME = 'Distribuir Cliente';
  const grupo = LS.moldura.catalogo.find(c => c.setores.some(s => s.chave === CHAVE));
  const setor = grupo.setores.find(s => s.chave === CHAVE);

  const miolo = EQ.distribuir({
    nome: 'cliente',
    quem: 'Líder',
    titulo: 'Compradores da rede',
    desc: 'Escolha o líder que vai cuidar de cada comprador.',
    gpadT: 'COMPRADORES',
    coluna: 'Comprador',
    situacao: 'Sem líder',
    enviado: 'Enviado para ',
    vazio: 'Nenhum comprador cadastrado.',
    itens: API.clientes,
    pessoas: API.lideres,
    colunasPessoas: ['Líder', 'Cidade', 'Qt. liderados'],
    celulasPessoa: l => [LS.ui.codNome({ cod: l.id, nome: l.nome }), esc(l.cidade), '<b>' + l.liderados + '</b>'],
    vazioPessoas: 'Nenhum líder aprovado.',
    enviar: API.acoes.enviarCliente
  });

  const renderAnterior = LS.app.render.bind(LS.app);
  LS.app.render = function (rota) {
    if (LS.auth.atual()?.role !== 'SUPERADM' || rota !== ROTA) return renderAnterior(rota);
    const raiz = { txt: 'Gestão de administração interna LoveSale', curto: 'Administração Interna', act: 'adm-inicio' };
    const caminho = ADM.caminho([raiz, { txt: NOME, role: true }], { act: 'adm-setor', v: grupo.chave });
    this._tela = { id: CHAVE, nome: NOME };
    return LS.moldura.adm({ conta: LS.auth.atual(), caminho, conteudo: '<div class="hub"><div class="eq-adm g-1-botao">' + miolo() + '</div></div>', grupo, setor });
  };
})();
