/* Design Kit · Guias do Armando (22/12/2026).
   Tudo o que não é design: guias, documentos, planilhas e o passo a passo para plugar no módulo.
   Página ?secao=guias-armando. Recurso novo: acrescente uma linha no grupo certo de GRUPOS.
   Item: [título, descrição, endereço]. Endereço com http abre em outra aba. */
window.GuiasArmando = (() => {
  'use strict';

  const doc = id => 'https://docs.google.com/document/d/' + id;
  const planilha = id => 'https://docs.google.com/spreadsheets/d/' + id;
  const guia = id => 'index.html?secao=' + id;

  const GRUPOS = [
    {
      id: 'comece',
      nome: 'Comece por aqui',
      desc: 'Este portal é o frontend de teste para o Armando validar telas e fluxos, não o projeto final. Quem é novo lê estes guias, nesta ordem.',
      itens: [
        ['Guia rápido para novos devs', 'Do protótipo na Vercel à implementação e revisão no repositório principal.', 'guia-rapido-devs.html'],
        ['Plugar seu módulo no protótipo', 'O caminho enxuto para colocar um módulo novo no portal estático da Love Sale.', 'guia-plugar-modulo.html'],
        ['Design Kit e elementos padrão', 'Como usar as peças aprovadas do portal sem criar CSS novo.', 'guia-design-kit.html'],
        ['Adicionar módulo no Dashboard ADM', 'Rotas, menu lateral, GRID, ficha e regras em lib/api/.', 'guia-dashboard-adm.html'],
        ['Como usar uma peça', 'Como carregar o kit e levar uma peça do Design Kit para o seu código.', guia('como-usar')]
      ]
    },
    {
      id: 'telas',
      nome: 'Montar telas e peças',
      desc: 'Como montar a tela de cada role, a tela da ADM e o que fazer quando a peça não existe.',
      itens: window.GuiasTelas.itens.map(g => [g.nome, g.acesso, guia(g.id)])
    },
    {
      id: 'documentos',
      nome: 'Documentos e planilhas',
      desc: 'Arquivos no Google e o termo de entrega.',
      itens: [
        ['Entrega do módulo pronto', 'Fazer uma cópia desse checklist e enviar ao Armando.', planilha('1MvS0mB2wkLh2XLWcb0vmXfkimbDJYmkPRh163QhMVhQ/edit?gid=0#gid=0')],
        ['Termos de aceitação', 'Checklist de aceite e liberação de pagamento dos programadores contratados.', 'termos-aceitacao.html'],
        ['Mensagem padrão', 'Modelo de mensagem aprovado para falar com o candidato.', doc('1N1pqr41v_D1At62TIvBh4V2r7B9eidccqlE9xCOdvE0/edit?usp=sharing')],
        ['Módulo de contratos digitais', 'Documento do módulo de contratos digitais.', doc('1WKbJSQTWL_f2uTLP7OB_nmmu_4yi37jT36MZUF4jZkA/edit?tab=t.0')],
        ['Contratos digitáveis', 'Planilha da versão digitável dos contratos.', planilha('1frLrp7-SeU-zKPjOAf3JgOA_o5ix7a4l-mewvS7To7s/edit?gid=0#gid=0')],
        ['Módulo aprovado do site em app', 'Documento de referência no Google Docs.', doc('1egMn9VToxOZqzplYBabubEwscx3yPs1lHzeAZxRblHs/edit?tab=t.0')],
        ['Tutorial Claude', 'Tutorial no Google Docs.', doc('1EDxCpGHUWAYuLaOFl4kxjY8tJnDNMhPzX5-5NGDKVLw/edit?tab=t.0')],
        ['Backend', 'Documentação técnica do backend do portal.', doc('1u30Spzk7X5gdcRektTvtR39OFOTx3LpP9fbQ-xsc1AQ/edit?usp=sharing')],
        ['Controle APIs', 'Planilha de controle das APIs do portal.', planilha('10uZoGqtyPYNFD2gToWxZHpwzJUeY4zasH3IFKSxogPg/edit?usp=sharing')]
      ]
    },
    {
      id: 'plugar',
      nome: 'Como plugar no seu módulo',
      desc: 'O passo a passo de cada padrão que já está pronto.',
      itens: [
        ['Cadastro básico', 'A primeira etapa igual em todas as roles: dados, como conheceu, observações e termos.', guia('cadastro-basico')],
        ['Código no início', 'A pessoa recebe o código ao criar a conta e aparece em Preenchendo na ADM até enviar.', guia('codigo-inicio')],
        ['Cidades e bairros', 'Lista com busca para escolher uma ou várias cidades e bairros.', guia('cidades-bairros')],
        ['Todas as Mensagens', 'Como ligar o botão TODAS AS MENSAGENS e a tela de mensagens na sua role.', guia('todas-mensagens')],
        ['Mensagens em chat', 'Regras do chat: contatos, consultas, balões e o que a ADM vê.', guia('mensagens-chat')],
        ['Mensagens com código', 'Como dar o código oficial às mensagens e deixar o texto editável pela ADM.', guia('mensagens-padrao')],
        ['MENU ADM', 'Como registrar o módulo e montar o quadro e os botões da ADM.', guia('menu-adm')],
        ['Botões do GRID', 'Como implementar o GRID de ações no módulo.', guia('grade')],
        ['Balões dos botões', 'O texto que explica cada botão e como o gestor edita pelo menu Testes.', guia('baloes')],
        ...window.GuiasCadastro.itens.map(g => [g.nome, g.acesso, guia(g.id)])
      ]
    },
    {
      id: 'login-testes',
      nome: 'Login, senhas e testes',
      desc: 'Sessão do portal e as ferramentas do protótipo.',
      itens: [
        ['Login padrão', 'Guia de implementação do login padrão do Diego Sampaio.', guia('login-padrao')],
        ['Sistema de senhas', 'Sessão do portal e configuração do Google.', guia('senhas')],
        ['Botão de Testes', 'Como instalar o botão flutuante Testes e registrar testes por tela.', guia('testes')],
        ['Contas demo', 'Como criar a conta demo de um cadastro novo no botão Quem sou eu.', guia('contas-demo')]
      ]
    }
  ];

  const cartao = ([titulo, descricao, href]) => '<article class="vt-acesso"><b>' + titulo + '</b><p>' + descricao + '</p>' +
    '<a class="btn azul" href="' + href + '"' + (href.startsWith('http') ? ' target="_blank" rel="noopener"' : '') + ' aria-label="Abrir ' + titulo + '">Abrir</a></article>';

  return Object.freeze({
    GRUPOS,
    html: sec => GRUPOS.map(g => sec('armando-' + g.id, g.nome, g.desc, '<div class="vt-acessos">' + g.itens.map(cartao).join('') + '</div>')).join('')
  });
})();
