/* Design Kit · guias dos padrões de cadastro (22/12/2026).
   Cada guia vira uma página própria (?secao=<id>) e um cartão em Guias do Armando. Guia novo: acrescente um item em GUIAS.
   Usado só por app/kit/index.html. As amostras chamam as funções do kit, com dados fictícios. */
window.GuiasCadastro = (() => {
  'use strict';

  const UI = LS.ui;
  const esc = LS.esc;

  const passos = lista => '<ol class="mp">' + lista.map(item => '<li>' + item + '</li>').join('') + '</ol>';
  const peca = (titulo, html) => '<div class="vt-peca"><small>' + titulo + '</small>' + html + '</div>';
  const pecas = (...lista) => '<div class="vt-pecas sep-topo">' + lista.join('') + '</div>';
  const botoes = (...lista) => '<div class="vt-linha sep-topo">' + lista.map(([href, txt]) => '<a class="btn contorno" href="' + href + '">' + txt + '</a>').join('') + '</div>';
  const tabela = (colunas, linhas) => '<div class="tabwrap sep-topo"><table class="gadv"><thead><tr>' + colunas.map(c => '<th>' + c + '</th>').join('') +
    '</tr></thead><tbody>' + linhas.map(l => '<tr>' + l.map((c, i) => '<td>' + (i ? esc(c) : '<code>' + esc(c) + '</code>') + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>';

  const exemplo = { nome_completo: 'Pessoa de Exemplo', cpf: '000.000.000-00', whatsapp: '(13) 90000-0000' };
  const etapasExemplo = [{
    titulo: 'Cadastro básico Love Sale',
    campos: [
      { id: 'nome_completo', l: 'Nome completo', tipo: 'texto' },
      { id: 'cpf', l: 'CPF', tipo: 'texto' },
      { id: 'whatsapp', l: 'WhatsApp com DDD', tipo: 'texto' }
    ]
  }];
  const TOPICOS = '*1. O que é o tópico?*\nCada bloco com título numerado vira um quadro.\nExemplo: a linha que começa com Exemplo ganha fundo azul.\n\n' +
    '*2. Como separar?*\nDeixe uma linha em branco entre os blocos.';

  const GUIAS = [
    {
      id: 'conclusao-cadastro',
      nome: 'Conclusão e área de trabalho',
      trilha: 'Como enviar o cadastro e abrir a área de trabalho',
      acesso: 'O que acontece depois de ENVIAR CADASTRO: envio direto, carta com o código, área de trabalho e aviso de verificação.',
      titulo: 'Conclusão do cadastro e área de trabalho',
      desc: 'O envio é direto, sem pop-up de confirmação. A pessoa vê a carta com o código e continua para a área de trabalho, que já funciona ' +
        'enquanto a ADM analisa. É igual em todas as roles.',
      html: () => passos([
        'No resumo, use <code>UI.resumoTitulo()</code>, os blocos e <code>UI.resumoEnvio({ aceites, d, erros, act, bloqueio })</code>.',
        'Depois de <code>API.acoes.enviarCadastro(d)</code>, chame <code>UI.abrirAreaCadastro({ nome, codigo, avisoTexto })</code>. ' +
          'Ela abre a rota <code>#/area</code> e mostra a carta de <code>UI.confirmacaoCadastro</code>.',
        'Na área, use <code>UI.areaTrabalho({ usuario, cargo, antes: TM.cartoes(r), mensagens: false, aviso, conteudo })</code>. ' +
          'O atalho <strong>Ver cadastro</strong> já vem pronto e leva para <code>#/ver-cadastro</code>.',
        'Enquanto a ADM analisa, passe em <code>aviso</code> o <code>UI.cadastroEmAnalise({ codigo, texto })</code>.',
        'Conta bancária opcional: em <code>dados.js</code>, <code>LS.bancarios.depoisDoEnvio(secoes, ids)</code>. Na tela, <code>UI.contaDepois({ meu, conta, bloqueio, validar, salvar })</code>. ' +
          'Ele entrega o aviso, a tela <code>#/conta-bancaria</code> e o botão Salvar. A pessoa cadastra uma vez; depois, a conta só muda pelo Suporte. Modelo pronto: Escreventes.',
        'Mensagem de tela cheia no meio do cadastro: <code>UI.mensagemCadastro({ titulo, texto, depois })</code>. ' +
          'O botão próprio dela chama <code>UI.continuarMensagemCadastro(acao)</code>; o desenho é <code>UI.paginaMensagemCadastro</code>.',
        'Aviso que abre uma etapa uma vez só (ex.: dados bancários): <code>UI.avisoEtapaCadastro({ titulo, texto }, conta, etapa)</code>.',
        'Tela que pede login antes de abrir: <code>UI.depoisDeEntrar()</code> devolve a pessoa para o destino depois de entrar.',
        'Cadastro recusado, inativo ou bloqueado: <code>UI.espera({ alerta: true, ... })</code>. O botão Falar com o suporte entra sozinho.'
      ]) + pecas(
        peca('Aviso na área · LS.ui.cadastroEmAnalise', UI.cadastroEmAnalise({ codigo: 'EXE-0001', texto: 'A equipe está conferindo seus dados.' })),
        peca('Conta deixada para depois · LS.ui.avisoContaBancaria', UI.avisoContaBancaria()),
        peca('Fim de Meus dados e de Ver cadastro · LS.ui.voltarArea', UI.voltarArea()),
        peca('Telas de encerramento · LS.ui.botaoSuporte', UI.botaoSuporte())
      ) + botoes(['../../starter-modulo/index.html', 'Ver o fluxo completo no starter']),
      uso: "const res = API.acoes.enviarCadastro(R.d);\nif (!res.ok) return LS.toast(res.erro);\n" +
        "UI.abrirAreaCadastro({ nome: res.cadastro.d.nome_completo, codigo: res.cadastro.id, avisoTexto: ANALISE });"
    },
    {
      id: 'ver-cadastro',
      nome: 'Ver cadastro',
      trilha: 'Como mostrar a ficha do próprio cadastro',
      acesso: 'A ficha que a própria pessoa vê, só para consulta, montada com as etapas do módulo.',
      titulo: 'Ver cadastro: a ficha da própria pessoa',
      desc: 'Mostra tudo o que a pessoa enviou, sem editar. Os blocos saem das etapas do módulo, então campo novo aparece sozinho.',
      html: () => passos([
        'Crie a rota <code>#/ver-cadastro</code>. O atalho da área de trabalho já aponta para ela.',
        'Depois do envio, a pessoa <strong>só consulta</strong> (28/12/2026, todas as roles): sem EDITAR e sem etapa aberta pelo endereço. ' +
          'Ela só muda os dados quando a ADM pede correção; fora disso, pede ao Suporte. Bloqueie também na API. Teste: <code>tests/cadastro-enviado.test.cjs</code>.',
        'Monte com <code>UI.fichaCadastro({ codigo, corpo: UI.blocosFicha(D.etapas, r.d), atalhos: D.ATALHOS, etapas: D.etapas })</code>. O botão ← Área de trabalho vem junto.',
        'Atalhos do alto (26/12/2026, todas as roles): em <code>dados.js</code>, crie <code>ATALHOS</code> com um botão por etapa, menos o Básico. ' +
          'Use <code>{ ico, txt, secao: \'slug-da-etapa\' }</code> para descer até o bloco, <code>{ ico, txt, v: \'rota\' }</code> para abrir uma página e ' +
          '<code>{ ico, txt, act }</code> para uma ação do módulo. O nome tem até 2 linhas de 10 letras, para caber no botão padrão. ' +
          'Ficha montada sem o fichaCadastro (ex.: Compradores) usa <code>UI.atalhosFicha</code>.',
        'Campo que só serve para digitar (ex.: confirmar e-mail) leva <code>resumo: false</code> e não aparece.',
        'Dado bancário e documento seguem a mesma máscara do resumo. Não monte uma segunda ficha à mão.'
      ]) + '<div class="vt-caixa sep-topo">' + UI.fichaCadastro({
        codigo: 'EXE-0001',
        corpo: UI.blocosFicha(etapasExemplo, exemplo),
        atalhos: [{ ico: '👤', txt: 'Dados pessoais', secao: 'basico' }],
        etapas: [{ slug: 'basico' }]
      }) + '</div>',
      uso: "if (rota === 'ver-cadastro') return UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(D.etapas, r.d), atalhos: D.ATALHOS, etapas: D.etapas });"
    },
    {
      id: 'termos',
      nome: 'Termos e VER TERMO',
      trilha: 'Como registrar um termo e mostrar o aceite',
      acesso: 'Como cadastrar o termo do módulo, mostrar VER TERMO no aceite e montar os termos do resumo.',
      titulo: 'Termos: texto oficial, VER TERMO e aceite no resumo',
      desc: 'O texto oficial fica no Controle de Termos. O cadastro só guarda a chave e o aceite. O texto jurídico só muda com aprovação do Jurídico.',
      html: () => passos([
        'Termo novo: acrescente em <code>lib/termos-cadastros.js</code>, com o próximo código livre e a origem <code>cadastro:&lt;módulo&gt;:&lt;chave&gt;</code>. ' +
          'Carregue esse arquivo antes de <code>ls-cadastro.js</code>.',
        'No módulo, registre com <code>LS.termos.registrar(modulo, chave, { titulo, texto })</code>. O texto daqui é a reserva: vale o que estiver no Controle de Termos.',
        'No campo do tipo <code>aceite</code>, use <code>html: LS.termos.rotulo(texto, modulo, chave)</code>. O <strong>VER TERMO</strong> abre o cartão padrão.',
        'Campo entre colchetes, como <code>[razao_social]</code>, sai preenchido quando o módulo informa <code>LS.termos.dados(modulo, () =&gt; R.d)</code>.',
        'Fim do resumo: <code>LS.aceitesResumo.campos({ modulo, spc, extras })</code> traz LGPD, SPC e Serasa (obrigatórios) e oportunidades (opcional). ' +
          'No envio, grave com <code>LS.aceitesResumo.gravar(lista, d)</code>.',
        'Termo já aceito vem marcado, mas a pessoa pode desmarcar. Obrigatório desmarcado não envia.',
        'Para abrir por outro botão: <code>LS.termos.abrir(modulo, chave)</code>. Para desenhar dentro da tela: <code>LS.termos.cartao({ titulo, conteudo, codigo, versao })</code>.'
      ]) + '<div class="sep-topo">' + LS.termos.cartao({
        titulo: 'Termo de exemplo',
        conteudo: 'Finalidade: mostrar o cartão padrão dos termos.\n\nCada linha do texto vira um parágrafo.',
        codigo: '0000',
        versao: 1
      }) + '</div>',
      uso: "LS.termos.registrar('meumodulo', 'parceria', { titulo: 'Termo de Parceria', texto: TEXTO });\n" +
        "{ id: 'aceite_parceria', tipo: 'aceite', l: ROTULO, html: LS.termos.rotulo(ROTULO, 'meumodulo', 'parceria') }"
    },
    {
      id: 'consulta-spc',
      nome: 'Consulta de SPC',
      trilha: 'Como pedir uma consulta ao correspondente bancário',
      acesso: 'A ADM consulta ou encaminha ao correspondente, que responde na própria área em até 24 horas.',
      titulo: 'Consulta de SPC: a ADM consulta ou encaminha',
      desc: 'A ADM registra o resultado ou escolhe um correspondente. O correspondente responde em Consultas de SPC, na própria área, em até 24 horas. ' +
        'A fila é uma só para todos os cadastros.',
      html: () => passos([
        'Sem a autorização da pessoa (<code>autoriza_consulta_spc</code>), o CPF não sai do cadastro. A API recusa o pedido.',
        'A ADM consulta: <code>ADM.consultar({ titulo, topo, opcoes, detalhe, aoRegistrar })</code>, com os resultados de <code>consultas.RESULTADO_SPC</code>.',
        'Botão pronto do GRID: <code>ADM.consultaSpc({ id, nome, cpf, spc, de, resultados, registrar, encaminhar })</code> mostra a situação, registra o resultado ou encaminha ao correspondente. Exemplos: Compradores e Escreventes.',
        'A ADM encaminha: <code>ApiCorrespondentes.consultas.solicitar({ tipo, modulo, ref_id, nome, cpf, consentimento, correspondente_id })</code>.',
        'A resposta volta sozinha: registre <code>consultas.aoResponder(\'&lt;módulo&gt;\', fn)</code> na API do módulo. ' +
          'A função devolve <code>{ ok: true }</code> quando gravou o resultado.',
        'Se a ADM pedir correção do cadastro, feche o pedido com <code>consultas.cancelarPelaOrigem(modulo, ref_id, motivo)</code>.',
        'O prazo vem de <code>consultas.SLA_H</code>. Não escreva 24 na tela. Vencido, o sistema lembra a ADM e o correspondente.',
        'Quem não é da ADM vê só o retorno (sem restrições, com restrições ou em consulta), nunca as pendências. Exemplo: <code>API.retornoSpc(r)</code> em <code>lib/api/compradores.js</code>.',
        'Módulo novo: acrescente o código em <code>TIPOS</code> de <code>lib/api/correspondentes.js</code> (tipo SPC ou CREDITO).',
        'Declare <code>correspondentes</code> em <code>dependeDe</code> no catálogo <code>lib/modulos.js</code>.'
      ]) + botoes(['../../dashboard-adm/index.html#/correspondentes', 'Abrir a fila na ADM'], ['../../app/dashboard/correspondentes/index.html', 'Abrir a área do correspondente']),
      uso: "const Q = window.ApiCorrespondentes.consultas;\n" +
        "Q.aoResponder('meumodulo', x => acoes.resultadoSpc(x.ref_id, x.resultado));\n" +
        "const ret = Q.solicitar({ tipo: 'SPC', modulo: 'meumodulo', ref_id: r.id, nome, cpf, consentimento: r.d.autoriza_consulta_spc, correspondente_id });"
    },
    {
      id: 'suporte-area',
      nome: 'Suporte na área',
      trilha: 'Como abrir o suporte dentro da área de trabalho',
      acesso: 'Pedido de ajuda dentro de Minhas Mensagens: escolher o atendimento, descrever e acompanhar o protocolo.',
      titulo: 'Suporte na área de trabalho',
      desc: 'Quem está logado pede ajuda sem sair da área. O pedido ganha protocolo, e a resposta aparece no sino e em Meus pedidos.',
      html: () => passos([
        'Quem usa <code>UI.mensagensDaRole</code> já tem o suporte pronto em <code>#/suporte</code>. Não crie outra tela.',
        'Fora dela, desenhe com <code>UI.suporteArea({ papel, reg, usuario, voltar })</code>.',
        'Carregue <code>lib/api/suporte-area.js</code> e <code>lib/kit/ls-suporte-area.js</code> depois de Minhas Mensagens.',
        'As regras (atendimentos, limite de anexos, protocolo e respostas) ficam em <code>lib/api/suporte-area.js</code>.',
        'Quem não entrou na conta ou teve o cadastro encerrado usa <code>UI.botaoSuporte()</code>, que abre a página pública de suporte.'
      ]) + botoes(['../../app/dashboard/advogados/index.html#/suporte', 'Abrir exemplo em Advogados']),
      uso: "const TM = UI.mensagensDaRole({ papel: 'meumodulo', nome: r => r.d.nome_completo, mensagens: msgsUsuario });\n" +
        'const tm = TM.tela(rota, r); // cuida de #/todas-mensagens e de #/suporte'
    },
    {
      id: 'regras-botoes',
      nome: 'Regras dos botões da ADM',
      trilha: 'Onde ficam o motivo do bloqueio e a ação já feita',
      acesso: 'O motivo do bloqueio e o que já foi feito ficam na API do módulo. A tela só desenha.',
      titulo: 'Regras dos botões: API.bloqueio e API.feito',
      desc: 'A tela da ADM não decide se um botão pode ser usado. Ela pergunta para a API do módulo. Assim o botão e a gravação nunca discordam.',
      html: () => passos([
        '<code>API.bloqueio.&lt;ação&gt;(r)</code> devolve o motivo em texto, ou vazio quando a ação está liberada.',
        '<code>API.feito.&lt;ação&gt;(r)</code> devolve verdadeiro quando a ação já aconteceu.',
        'Na tela, um atalho só monta todos os botões com <code>ADM.gbGrade</code>. Não use <code>ADM.gb</code>, pulso nem botão cinza na grade.',
        'Na ADM, o azul suave aparece quando o gestor clica no botão pela primeira vez. É automático.',
        '<code>API.acoes.&lt;ação&gt;</code> confere a mesma regra antes de gravar.',
        '<strong>Conferir docs</strong> aparece só na ficha. <strong>Recusar</strong> dá lugar a <strong>Reabrir</strong> quando o cadastro está recusado.',
        'Quem fez a ação é <code>LS.quemAdm()</code>: o nome da pessoa que entrou na ADM. Não escreva um nome fixo.',
        'O teste <code>tests/padrao-kit.test.cjs</code> confere todos os cadastros.'
      ]) + botoes(['index.html?secao=grade', 'Ver Botões do GRID']),
      uso: "const b = (ico, txt, acao, prim = false) => {\n  const feito = !!API.feito[acao]?.(r);\n" +
        "  const motivo = feito ? '' : API.bloqueio[acao]?.(r) || '';\n" +
        "  return ADM.gbGrade({ ico, txt, act: 'meu-' + acao, id: r.id, prim, feito, motivo });\n};"
    },
    {
      id: 'sincronizacao',
      nome: 'Sincronização',
      trilha: 'Como o cadastro aparece em outro navegador',
      acesso: 'Como o cadastro enviado num navegador aparece na ADM de outro, sem código no módulo.',
      titulo: 'Sincronização dos cadastros entre navegadores',
      desc: 'O cadastro fica no navegador e uma cópia vai para um arquivo privado por módulo. O módulo não precisa de código próprio.',
      html: () => passos([
        'Informe <code>ns</code> na entrada do módulo em <code>lib/modulos.js</code> e use a mesma chave em <code>LS.criarApi</code>. O gerador já faz isso.',
        'Carregue <code>prototipo/sincronia-cadastros.js</code> depois do <code>app.js</code> e antes de <code>edicao-testes.js</code>.',
        'Grave só por <code>LS.store(ns)</code> ou pelas funções de <code>LS.criarApi</code>. Gravação direta no navegador não sincroniza.',
        'Viajam cadastros, quem está preenchendo e mensagens. Senha, sessão e rascunho nunca saem do navegador.',
        'No servidor local nada é enviado. Confira na Vercel, com dois navegadores.',
        'Quando precisar saber se está ligada: <code>LS.sincroniaCadastros?.disponivel()</code>.'
      ]),
      uso: "{ codigo: 'meumodulo', nome: 'Meu módulo', sigla: 'MEU', ns: 'ls-meumodulo-v1' }"
    },
    {
      id: 'mensagem-topicos',
      nome: 'Mensagem com tópicos',
      trilha: 'Como mostrar um texto longo em quadros',
      acesso: 'Texto explicativo em quadros numerados, com exemplo em azul, como na explicação do ITBI.',
      titulo: 'Mensagem com tópicos em quadros',
      desc: 'Para textos explicativos longos. É o desenho da explicação do ITBI na Home. Não crie CSS nem página nova para isso.',
      html: () => passos([
        'Separe os blocos com uma linha em branco e comece cada um com o título numerado: <code>*1. Título*</code>.',
        'A linha que começa com <code>Exemplo:</code> ganha fundo azul.',
        'Abra com <code>LS.mensagem({ titulo, texto, botao })</code>. A ADM edita o texto em Tecnologia › Mensagens ADM Interno.',
        'Texto de lei, com índice e muitos artigos, tem página própria. Modelo: <code>app/lei-inquilinato/</code>.'
      ]) + '<div class="vt-centro vt-fundo-modal sep-topo">' + LS.mensagemHTML({ titulo: 'Exemplo com tópicos', texto: TOPICOS, botao: 'Entendi', codigo: '0000', inerte: true }) + '</div>' +
        botoes(['../../app/lei-inquilinato/index.html', 'Abrir Lei do Inquilinato']),
      uso: "LS.mensagem({ titulo: 'O que é o ITBI?', texto: '*1. O que é?*\\n...\\nExemplo: ...\\n\\n*2. Quem paga?*\\n...' })"
    },
    {
      id: 'funcoes-apoio',
      nome: 'Funções de apoio',
      trilha: 'Funções prontas do kit para usar no código',
      acesso: 'Lista das funções prontas do kit: texto, máscara, validação, arquivos, conta, campos e ADM.',
      titulo: 'Funções de apoio do kit',
      desc: 'Antes de escrever uma função nova, procure aqui. Se ela já existe no kit, use a do kit.',
      html: () => '<h3>Texto, máscara e validação</h3>' + tabela(['Função', 'Para que serve'], [
        ['LS.esc(texto)', 'Escapa o texto antes de colocar no HTML. Obrigatório em todo dado digitado.'],
        ['LS.dig(texto)', 'Deixa só os números.'],
        ['LS.primeiroNome(nome)', 'Primeiro nome, para saudações.'],
        ['LS.mascara(tipo, valor)', 'Formata enquanto digita: cpf, cnpj, cep, tel, data, moeda.'],
        ['LS.mascarar(tipo, valor)', 'Esconde parte de documento, telefone, e-mail e conta nas grades e fichas.'],
        ['LS.valido.cpf / cnpj / email / idade', 'Conferências comuns. Campos do kit já usam sozinhos.'],
        ['LS.ui.formatar(texto)', 'Escapa e transforma *texto* em negrito.'],
        ['LS.cpfTeste(base)', 'CPF fictício com dígitos válidos, só para exemplos.']
      ]) + '<h3>Dados, conta e sessão</h3>' + tabela(['Função', 'Para que serve'], [
        ['LS.store(ns)', 'Lê e grava no navegador, separado por módulo.'],
        ['LS.aoGravar(fn)', 'Avisa a cada gravação. Uso interno da sincronização.'],
        ['LS.marcarNovo(ns, chave, id) · LS.origemNova', 'Diferencia códigos iguais criados em dois navegadores. LS.criarApi já chama.'],
        ['LS.iniciarEntrada(st)', 'Primeira linha do app.js: limpa a sessão quando a pessoa abre um cadastro novo.'],
        ['LS.contaUnica', 'Uma conta por navegador: entrar numa role encerra a outra.'],
        ['LS.preenchimento', 'Quem criou a conta e ainda não enviou: lista, obter, rascunho e avisar.'],
        ['LS.quemAdm()', 'Nome de quem está na ADM, para o histórico.'],
        ['LS.fecharModal()', 'Fecha o pop-up aberto.']
      ]) + '<h3>Campos e arquivos</h3>' + tabela(['Função', 'Para que serve'], [
        ['LS.campos.visivel(campo, d)', 'O campo aparece com as respostas atuais?'],
        ['LS.campos.secoesVisiveis(secoes, d)', 'Só as partes com campo visível, com a numeração certa.'],
        ['LS.campos.obrig(campo)', 'O campo é obrigatório?'],
        ['LS.campos.ops(campo, d)', 'Opções do campo, inclusive as que dependem de outra resposta.'],
        ['LS.campos.valorPadrao(campo, d)', 'Valor que o campo copia de outra resposta.'],
        ['LS.campos.precisaPreencher(campo, d) · completarNome', 'Usadas pelo botão Preencher essa parte.'],
        ['LS.campos.listaHTML · conferirLista', 'Desenho e conferência da lista com várias escolhas, em tela fora do formulário.'],
        ['LS.campos.verArquivo · previaArquivo', 'Abre ou desenha a prévia de um documento.'],
        ['LS.campos.persistirArquivo · carregarArquivo', 'Guarda e recupera o arquivo no navegador, com limite de tipo e tamanho.'],
        ['LS.campos.guardarArquivo · esquecerArquivo', 'Arquivo só desta sessão.'],
        ['LS.bancarios.campos({ ids, req, travarDocumento })', 'Campos bancários e Pix iguais em todas as roles. LS.bancarios.BANCOS tem a lista.']
      ]) + '<h3>Telas do kit e da ADM</h3>' + tabela(['Função', 'Para que serve'], [
        ['LS.ui.cadastrosHome()', 'Lista de Escolha seu cadastro, usada na Home e no Login.'],
        ['LS.visitasBotoes({ cls, cards })', 'Desenha os atalhos de Visitações como botões ou cartões. O grid "Visitações" aparece para ADM, líder, proprietário e corretor.'],
        ['LS.gradeCliques', 'Lembra em azul suave o botão que o gestor já clicou. Automático na grade da ADM.'],
        ['LS.raiz', 'Caminho até a raiz do portal, para montar links que funcionam em qualquer pasta.'],
        ['LS.agora() · LS.hoje()', 'Data e hora no formato do portal, para o histórico e as mensagens.'],
        ['LS.ui.todasMensagens · todasMensagensReiniciar', 'Tela de mensagens. No módulo use LS.ui.mensagensDaRole.'],
        ['LS.ui.menuBotao({ id, act, ico, txt, opcoes, atual })', 'Botão com menu suspenso para escolher uma opção de uma lista comprida, no lugar de muitas abas. Ex.: Por cargo.'],
        ['LS.ui.seloDica(txt, cor, dica)', 'Selo de situação que explica o estado no mouse, no clique e no teclado. Use no lugar de escrever a explicação embaixo do selo. Diga o que aconteceu, quando, e o que falta fazer. Exemplo: lista de Colaboradores.'],
        ['LS.ui.filtroBotao({ id, act, grupos })', 'Botão Filtro: menu suspenso com categorias que abrem e caixas de marcar. grupos: [{ id, nome, marcados: [valores], opcoes: [[valor, quantidade]] }]. Passe todas as opções que existem, mesmo sem ninguém. Dá para marcar várias: na mesma categoria vale qualquer uma; entre categorias, todas. A ação recebe data-g (categoria) e data-v (valor para ligar ou desligar) e, sem data-g, limpa tudo. Use em filtroBusca da grade. Exemplo: lista de Colaboradores.'],
        ['LS.ui.senhaMaster(opcoes) · senhaMasterTremer', 'Cartão da senha master da ADM: pede o PIN, mostra o erro e o bloqueio.'],
        ['LS.ui.grade(opcoes) · gradeMiolo', 'GRID padrão na área do usuário, com os mesmos campos do ADM.grade: título, busca, abas, colunas e linhas. A página fica em tela cheia sozinha. Não passe titulo quando a barra do alto já mostra o mesmo nome. Relatório sem botões: semAcoes: true. Uma linha só, sem campo de busca: semBusca: true. Botão no canto direito das ferramentas: acaoDireita. Busca em linha própria, em cima das abas: buscaAbaixo: true. Com ela, filtroBusca põe o botão Filtro (LS.ui.filtroBotao) depois da busca e sugestoes: [{ v, txt, cod, det }] com sugestaoAct completa o que a pessoa digita. Exemplo: lista de Colaboradores (dashboard-adm/modulos/colaboradores.js).'],
        ['LS.ui.ficha(opcoes) · fichaMiolo', 'Ficha do cadastro na área do usuário, com os mesmos campos do ADM.ficha: ações, progresso e etapas, com os dados à mostra e sem histórico. O 📂 Abrir da grade leva para ela em página própria, nunca em pop-up.'],
        ['LS.ui.areaTrabalho({ negocios, sinosNegocios }) · telaNegocio(rota, negocios)', 'Seção Clientes e negócios no início da área de Corretores e Líderes. Minhas Mensagens é o primeiro botão dela. Os botões Compradores e Locatários abrem os cartões de cada módulo. O líder também tem Equipe (com Distribuir cliente dentro) e Meus investidores. sinosNegocios mostra o número de pendências no botão.'],
        ['LS.ui.botoesLado({ titulo, itens, id }) · paginaLado({ botoes, conteudo })', 'Coluna de botões à esquerda e a ficha à direita. Na ADM, o menu lateral sai sozinho enquanto a página estiver aberta. itens: [{ act, v, balao, txt, obra, motivo, feito, on }]; botão que só muda de tela usa act "ir", v com a rota e balao com a chave do texto. O balão e o "?" usam o texto da ação em lib/baloes-textos.js. obra mostra EM CONSTRUÇÃO; motivo explica no clique por que ainda não dá; feito marca com ✓. Exemplos: ficha do locatário (components/dashboard/locatarios/grade.js) e todas as telas de Colaboradores (dashboard-adm/modulos/colaboradores.js).'],
        ['LS.campos.secaoNumerada({ titulo, campos, pergunta, nota }, d, erros)', 'Perguntas numeradas, uma por linha (n no campo: 1. Nome completo). Use como corpo de LS.ui.formEtapa, com LS.ui.progresso em cima. Os campos são os do formulário padrão e opções em caixas iguais. No campo: colunas (caixas por linha), textos (texto da opção), grupo (título acima das opções), escreve (linha para escrever dentro da opção) e abrir: { act, v } (botão Abrir do aceite). Use quando o cadastro tem as perguntas numeradas. Exemplo: cadastro do locatário.'],
        ['LS.campos.cartaoForm(titulo, html) · respostasNumeradas([{ n, l, v }])', 'Cartão com o título padrão para tela sem etapas, e a ficha: pergunta à esquerda e resposta na caixa azul. v é HTML: passe o texto por LS.esc.'],
        ['LS.ui.areaSecao({ id, titulo, itens })', 'Seção de botões grandes. Use para dividir uma tela cheia: cada parte vira um botão com a própria tela, sem tabela solta na área de trabalho. itens: [rota, título, emoji, sino, { act, sub }]. Exemplo: Rede Love Sale, na área do líder.'],
        ['MinhaEquipe.escolha({ nome, colunas, itens }) · escolhido(nome)', 'Tabela com uma opção (rádio) por linha: clicar na linha marca. Usada em Minha Equipe e em Todas equipes (components/dashboard/minha-equipe/telas.js).'],
        ['MinhaEquipe.distribuir(opcoes)', 'Grid do que vai ser enviado, com o botão Selecionar Corretor na linha. Ele abre um pop-up grande com o grid de quem pode receber; Selecionar pede a confirmação antes de enviar. O que já foi enviado fica com o selo azul. Com cancelar: fn, a linha enviada ganha o botão Cancelar, que desfaz o envio. Exemplos: Distribuir captação e Distribuir Cliente.'],
        ['class="conteudo pagina-grade"', 'Tela cheia para tabela que não usa LS.ui.grade (com ele, já é automático). Junte g-1-botao, g-2-botoes ou g-3-botoes conforme os botões da linha, sem-quebra na célula curta (data, CRECI) e selo-quebra na situação de texto comprido.'],
        ['LS.ui.pares(lista)', 'Lista separada por vírgula com dois itens por linha. Use na coluna Bairros dos grids.'],
        ['LS.ui.tag(txt, tipo)', 'Etiqueta pequena da ficha: Completa ✓, Não preenchida.'],
        ['LS.ui.ligarBusca(texto => ...)', 'Avisa o que foi digitado na busca do GRID. Confira a rota antes de redesenhar.'],
        ['LS.ui.tmLado · tmBotaoLado · tmFaixa', 'Coluna de botões à esquerda e faixa de título das telas de mensagens e suporte.'],
        ['LS.ui.tmAoMudarSetores', 'Liga uma lista de marcar (setores ou cargos) ao filtro da tela.']
      ]),
      uso: "LS.esc(nome)   ·   LS.mascarar('cpf', d.cpf)   ·   LS.campos.secoesVisiveis(e.secoes, d)"
    }
  ];

  return Object.freeze({
    ids: GUIAS.map(g => g.id),
    titulos: Object.fromEntries(GUIAS.map(g => [g.id, [g.nome, 'Design Kit · ' + g.trilha]])),
    secoes: sec => GUIAS.map(g => sec(g.id, g.titulo, g.desc, g.html(), g.uso)),
    itens: GUIAS.map(({ id, nome, acesso }) => ({ id, nome, acesso })) // cartões em Guias do Armando
  });
})();
