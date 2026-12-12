/* Quadro do fluxo dos cadastros · CONTEÚDO (textos, travas, dependências e links).
   Fonte: lib/api/<modulo>.js e docs/ROLES-E-INTEGRACOES.md. Mudou uma regra na API, atualize o passo aqui.
   Passo: { t título, tipo, quem, curto (texto do cartão), onde, fazer, fase2, links, deps, fonte }
     tipo: '' passo normal · 'trava' o cadastro para até alguém agir · 'paralelo' corre junto e não para o cadastro · 'fim' aprovado
     deps: { idDependencia: 'trava' | 'apoio' } → seta vermelha cheia ou azul tracejada */
window.FluxoCadastros = (() => {
  'use strict';
  const usuario = (modulo, txt) => ({ txt, url: LS.modulos.obter(modulo).caminho });
  const adm = (rota, txt) => ({ txt, url: 'dashboard-adm/index.html#/' + rota });
  const ADM_FASE2 = 'ADM Interna, no painel oficial (love-sale). As mesmas regras passam para o backend.';

  const entrada = (modulo, convidantes) => ({
    t: 'Entrada e conta',
    quem: 'Interessado',
    curto: 'Pelo site ou por convite.',
    onde: 'Não trava: a entrada é aberta pelo site. O convite (?ref=) é opcional e só registra quem indicou. Quem convida: ' + convidantes + '.',
    fazer: 'Abra a tela e crie a conta com e-mail e senha.',
    fase2: 'Backend de contas, com o envio real dos convites.',
    links: [usuario(modulo, 'Abrir a entrada')],
    deps: { convite: 'apoio' },
    fonte: 'lib/kit/ls-base.js · LS.convite'
  });

  const ROLES = [
    {
      id: 'advogados',
      icone: 'balanca',
      passos: [
        entrada('advogados', 'a ADM'),
        {
          t: 'Cadastro básico',
          quem: 'Advogado',
          curto: 'Preenche a etapa 1 e envia.',
          onde: 'Depende só do advogado. CPF e OAB não podem repetir.',
          fazer: 'Preencha a etapa 1 e envie. O cadastro vira NOVO ADVOGADO – PENDENTE.',
          fase2: 'O próprio advogado, no site oficial.',
          links: [usuario('advogados', 'Abrir o cadastro')],
          fonte: 'lib/api/advogados.js · enviarBasico'
        },
        {
          t: 'Consultar a OAB',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Consultar o CNA e registrar a situação.',
          onde: 'O cadastro fica parado até a ADM registrar a situação da OAB, consultada fora do sistema (site do CNA).',
          fazer: 'Em Pendentes › Cadastro básico, consulte a OAB e escolha a situação. Não há anexo: fica registrado quem consultou e quando.',
          fase2: 'ADM Interna, com consulta automática ao CNA se houver integração.',
          links: [adm('advogados/pendentes', 'Abrir na ADM')],
          deps: { externas: 'trava' },
          fonte: 'lib/api/advogados.js · registrarOAB'
        },
        {
          t: 'Aprovar o básico',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Só com OAB REGULAR.',
          onde: 'Sem OAB REGULAR e conferida, o botão de aprovar não libera.',
          fazer: 'Em Pendentes › Conferir OAB, aprove. Com a OAB irregular, peça correção ou recuse com motivo.',
          fase2: ADM_FASE2,
          links: [adm('advogados/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/advogados.js · aprovar'
        },
        {
          t: 'Completar o perfil',
          quem: 'Advogado',
          curto: 'Etapas 2 a 8, com documentos.',
          onde: 'Depende só do advogado. O perfil só é enviado com as 8 etapas completas.',
          fazer: 'Entre como advogado aprovado e conclua as etapas 2 a 8.',
          fase2: 'O próprio advogado, no site oficial.',
          links: [usuario('advogados', 'Abrir o cadastro')],
          fonte: 'lib/api/advogados.js · concluirPerfil'
        },
        {
          t: 'Conferir documentos',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Dar parecer em cada arquivo.',
          onde: 'Cada documento precisa de parecer. Um erro devolve o cadastro ao advogado, que reenvia só o que foi apontado.',
          fazer: 'Em Pendentes › Conferir documentos, marque Correto ou Erro (com motivo) em todos.',
          fase2: ADM_FASE2,
          links: [adm('advogados/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/advogados.js · conferirDocumentos'
        },
        {
          t: 'Liberar na rede',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Ação separada da conferência.',
          onde: 'Mesmo com tudo conferido, o advogado só entra no diretório depois que a ADM libera.',
          fazer: 'Em Pendentes › Conferir documentos, use Liberar no cadastro já conferido.',
          fase2: ADM_FASE2,
          links: [adm('advogados/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/advogados.js · liberar'
        },
        {
          t: 'Ativo no diretório',
          tipo: 'fim',
          quem: 'Parceria de 6 meses',
          curto: 'Depois, a ADM decide renovar.',
          onde: 'Cadastro concluído. Atenção: hoje nada no código muda sozinho de ATIVO para renovação quando os 6 meses vencem.',
          fazer: 'Use os exemplos em Pendentes › Renovações para testar Renovar ou Encerrar.',
          fase2: 'Uma rotina do backend confere o vencimento e a ADM Interna decide.',
          links: [adm('advogados/cadastrados', 'Ver ativos'), adm('advogados/pendentes', 'Ver renovações')],
          deps: { prazos: 'apoio' },
          fonte: 'lib/api/advogados.js · renovar'
        }
      ]
    },
    {
      id: 'correspondentes',
      icone: 'banco',
      passos: [
        entrada('correspondentes', 'a ADM'),
        {
          t: 'Cadastro completo',
          quem: 'Correspondente',
          curto: '4 etapas, com certificado.',
          onde: 'Depende só do correspondente. O certificado é obrigatório e o comprovante bancário é opcional.',
          fazer: 'Preencha as 4 etapas e envie.',
          fase2: 'O próprio correspondente, no site oficial.',
          links: [usuario('correspondentes', 'Abrir o cadastro')],
          fonte: 'lib/api/correspondentes.js · enviarCadastro'
        },
        {
          t: 'Conferir documentos',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Certificado e comprovante.',
          onde: 'Sem o certificado conferido o cadastro não avança. Se a pessoa enviou comprovante bancário, ele também precisa ser conferido.',
          fazer: 'Em Pendentes › Conferir documentos, dê o parecer. Depois a ADM pode enviar o comprovante ao financeiro, ' +
            'mas a resposta do financeiro não trava o cadastro.',
          fase2: 'ADM Interna confere. O Setor Financeiro (outra equipe) valida a conta.',
          links: [adm('correspondentes/pendentes', 'Abrir na ADM')],
          deps: { financeiro: 'apoio' },
          fonte: 'lib/api/correspondentes.js · conferirDocumentos, enviarComprovante'
        },
        {
          t: 'Verificar o cadastro',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Libera o contrato.',
          onde: 'O contrato só aparece para o correspondente depois desta verificação.',
          fazer: 'Em Pendentes › Verificar cadastro, clique em Verificar.',
          fase2: ADM_FASE2,
          links: [adm('correspondentes/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/correspondentes.js · verificar'
        },
        {
          t: 'Aceitar o contrato',
          tipo: 'trava',
          quem: 'Correspondente',
          curto: 'A ADM não aceita por ele.',
          onde: 'O cadastro fica em Aguardando contrato até a própria pessoa aceitar. Sem o aceite, ela não pode responder SPC nem crédito.',
          fazer: 'Entre como o correspondente verificado e aceite o contrato.',
          fase2: 'O próprio correspondente, no site oficial.',
          links: [usuario('correspondentes', 'Abrir como correspondente'), adm('correspondentes/pendentes', 'Acompanhar na ADM')],
          fonte: 'lib/api/correspondentes.js · aceitarContrato'
        },
        {
          t: 'Ativo na vitrine',
          tipo: 'fim',
          quem: 'Correspondente',
          curto: 'Passa a responder SPC e crédito.',
          onde: 'Cadastro concluído. A partir daqui pode ser escolhido para responder consultas de Corretores, Locatários e Investidores.',
          fazer: 'Veja os ativos na ADM e os pedidos na fila de consultas.',
          fase2: 'Área de Trabalho do Correspondente (outra equipe).',
          links: [adm('correspondentes/cadastrados', 'Ver ativos'), adm('correspondentes/consultas', 'Abrir a fila SPC')],
          deps: { spc: 'apoio', prazos: 'apoio' },
          fonte: 'lib/api/correspondentes.js · vitrine, consultas'
        }
      ]
    },
    {
      id: 'fotografos',
      icone: 'camera',
      passos: [
        entrada('fotografos', 'a ADM'),
        {
          t: 'Cadastro e contrato',
          quem: 'Fotógrafo',
          curto: 'Etapas, portfólio e aceite.',
          onde: 'Depende só do fotógrafo. Quem oferece drone precisa do SISANT. Os dados bancários são coletados e ficam mascarados.',
          fazer: 'Preencha as etapas, aceite o contrato, confira os anexos e envie.',
          fase2: 'O próprio fotógrafo. O Setor Financeiro usa os dados bancários.',
          links: [usuario('fotografos', 'Abrir o cadastro')],
          deps: { financeiro: 'apoio' },
          fonte: 'lib/api/fotografos.js · enviarCadastro'
        },
        {
          t: 'Conferir documentos',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Anexos e portfólio.',
          onde: 'Todos os anexos e o portfólio precisam de parecer. Um erro devolve as etapas ao fotógrafo.',
          fazer: 'Em Pendentes › Conferir documentos, marque Correto ou Erro em tudo.',
          fase2: ADM_FASE2,
          links: [adm('fotografos/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/fotografos.js · conferirDocumentos'
        },
        {
          t: 'Aprovar o cadastro',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Aprova ou envia ao líder.',
          onde: 'A ADM escolhe: aprovar direto (o fotógrafo já fica ATIVO e pula o próximo passo) ou pedir o parecer do líder da região.',
          fazer: 'Em Pendentes › Aprovar cadastro, use Aprovar ou Enviar ao líder.',
          fase2: ADM_FASE2,
          links: [adm('fotografos/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/fotografos.js · aprovar, enviarLider'
        },
        {
          t: 'Parecer do líder',
          tipo: 'trava',
          quem: 'Líder da região',
          curto: 'Só se a ADM enviou ao líder.',
          onde: 'Parado até o líder aprovar, pedir ajuste ou sugerir recusa. Não há prazo nem lembrete, e a Área do Líder ainda não tem essa fila.',
          fazer: 'Em Pendentes › Com o líder da região, use Simular resposta. A ADM também pode retomar o cadastro para si.',
          fase2: 'O líder, na Área do Líder definitiva (outra equipe).',
          links: [adm('fotografos/pendentes', 'Simular na ADM')],
          deps: { lider: 'trava' },
          fonte: 'lib/api/fotografos.js · liderRecusou, retomarDaLideranca'
        },
        {
          t: 'Ativo na rede',
          tipo: 'fim',
          quem: 'Fotógrafo',
          curto: 'Disponível para indicações.',
          onde: 'Cadastro concluído.',
          fazer: 'Veja os ativos na ADM.',
          fase2: 'ADM Interna acompanha, inativa ou reativa.',
          links: [adm('fotografos/cadastrados', 'Ver ativos')],
          fonte: 'lib/api/fotografos.js · aprovar'
        }
      ]
    },
    {
      id: 'corretores',
      icone: 'corretor',
      passos: [
        entrada('corretores', 'a ADM, líderes e corretores'),
        {
          t: 'Cadastro básico',
          quem: 'Corretor',
          curto: 'Autoriza a consulta de CPF e CRECI.',
          onde: 'Depende só do corretor. Sem a autorização o CPF não pode ir ao correspondente (LGPD).',
          fazer: 'Preencha o básico, marque os dois aceites e envie.',
          fase2: 'O próprio corretor, no site oficial.',
          links: [usuario('corretores', 'Abrir o cadastro')],
          fonte: 'lib/api/corretores.js · enviarBasico'
        },
        {
          t: 'Consultar CRECI (SPC opcional)',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'CRECI obrigatório; SPC opcional.',
          onde: 'A ADM registra o CRECI. O SPC pode ser registrado pela própria ADM ou, se ela quiser, encaminhado ao correspondente.',
          fazer: 'Em Pendentes › Cadastro básico, use Consultar CRECI. No botão SPC, escolha Registrar resultado (ADM) ' +
            'ou Encaminhar ao correspondente.',
          fase2: 'ADM Interna registra o CRECI e, se quiser, o SPC. O Correspondente Bancário é opcional.',
          links: [adm('corretores/pendentes', 'Abrir na ADM'), adm('correspondentes/consultas', 'Fila SPC (opcional)')],
          deps: { spc: 'apoio', externas: 'trava', prazos: 'apoio' },
          fonte: 'lib/api/corretores.js · resultadoCreci, registrarSpcAdm, enviarCpf'
        },
        {
          t: 'Aprovar o básico',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Só com CRECI ATIVO.',
          onde: 'A aprovação exige CRECI ATIVO. O SPC é opcional: sem ele, o histórico registra "aprovado pela ADM sem consulta SPC".',
          fazer: 'Em Pendentes, use Aprovar, peça ajuste ou recuse.',
          fase2: ADM_FASE2,
          links: [adm('corretores/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/corretores.js · aprovar'
        },
        {
          t: 'Escolher liderança',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Líder, Rede ou sem líder.',
          onde: 'Aprovado, mas parado até a ADM escolher. Com a Rede Love Sale ou sem líder, o próximo passo é pulado.',
          fazer: 'Em Pendentes › Escolher liderança, defina uma das 3 opções. Um líder com a equipe cheia não pode receber.',
          fase2: ADM_FASE2,
          links: [adm('corretores/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/corretores.js · escolherLideranca'
        },
        {
          t: 'Aceite do líder',
          tipo: 'trava',
          quem: 'Líder de Vendas',
          curto: 'Até 48 h para aceitar.',
          onde: 'Parado até o líder aceitar ou devolver. Passar de 48 h só gera aviso à ADM; o sistema não aceita sozinho.',
          fazer: 'Na tela de espera do corretor, use Líder aceitou. Ou, na ADM, troque a liderança para a Rede Love Sale.',
          fase2: 'O líder, na Área do Líder definitiva (outra equipe).',
          links: [usuario('corretores', 'Simular como corretor'), adm('corretores/pendentes', 'Abrir na ADM')],
          deps: { lider: 'trava', prazos: 'apoio' },
          fonte: 'lib/api/corretores.js · liderAceitar, liderDevolver, realocar'
        },
        {
          t: 'Completar o perfil',
          quem: 'Corretor',
          curto: '8.1 a 8.8, com documentos.',
          onde: 'Depende só do corretor. Recebe um lembrete por dia, por 5 dias. Os dados bancários são coletados e ficam mascarados.',
          fazer: 'Entre como corretor aprovado, conclua de 8.1 a 8.8 e finalize o perfil.',
          fase2: 'O próprio corretor. O Setor Financeiro usa os dados bancários.',
          links: [usuario('corretores', 'Abrir o cadastro')],
          deps: { financeiro: 'apoio', prazos: 'apoio' },
          fonte: 'lib/api/corretores.js · salvarEtapa, concluirPerfil'
        },
        {
          t: 'Liberar o início',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Conferir documentos e aprovar.',
          onde: 'São duas ações: conferir cada documento e, depois, aprovar o início dos trabalhos.',
          fazer: 'Em Pendentes › Conferir documentos, aprove os arquivos e depois o início dos trabalhos.',
          fase2: ADM_FASE2,
          links: [adm('corretores/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/corretores.js · conferirDocs, aprovarInicio'
        },
        {
          t: 'Corretor ATIVO',
          tipo: 'fim',
          quem: 'Corretor',
          curto: 'Já pode atender clientes.',
          onde: 'Cadastro concluído. Pode convidar, receber locatários e investidores e ser promovido a Líder pela ADM.',
          fazer: 'Veja os ativos na ADM.',
          fase2: 'Área de Trabalho / CRM (outra equipe).',
          links: [adm('corretores/cadastrados', 'Ver ativos')],
          deps: { crm: 'apoio' },
          fonte: 'lib/api/corretores.js · ativos'
        }
      ]
    },
    {
      id: 'lideres',
      icone: 'lider',
      passos: [
        {
          t: 'Convite ou promoção',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Única role sem entrada aberta.',
          onde: 'Ninguém começa sozinho. Ou a ADM envia um convite pessoal (uso único, 7 dias, só para aquele e-mail) ' +
            'ou promove um Corretor ATIVO.',
          fazer: 'Em Líderes › Pendentes, use + Convidar líder e abra o link gerado. Para promover, abra a ficha de um Corretor ATIVO.',
          fase2: 'ADM Interna gera o convite. O envio real é da mensageria e o backend guarda só o hash do token.',
          links: [adm('lideres/pendentes', 'Convidar líder'), adm('corretores/cadastrados', 'Promover corretor')],
          deps: { convite: 'trava' },
          fonte: 'lib/api/lideres.js · convidar, promoverCorretor'
        },
        {
          t: 'Cadastro de líder',
          quem: 'Líder',
          curto: '9 etapas. Na promoção, só as que faltam.',
          onde: 'Depende só do líder. Na promoção, Básico e Bancários vêm prontos do cadastro de corretor.',
          fazer: 'Abra o link do convite, ou entre com a conta de corretor promovido, e conclua as etapas.',
          fase2: 'O próprio líder. O Setor Financeiro usa os dados bancários.',
          links: [usuario('lideres', 'Abrir o cadastro')],
          deps: { financeiro: 'apoio' },
          fonte: 'lib/api/lideres.js · concluir, concluirPromocao'
        },
        {
          t: 'Conferir documentos',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Libera a consulta do CRECI.',
          onde: 'Sem todos os documentos corretos, a consulta do CRECI não abre. A ADM é lembrada após 24 h; ' +
            'ajuste sem resposta em 48 h gera lembrete.',
          fazer: 'Em Pendentes › Conferir documentos, dê o parecer em todos.',
          fase2: ADM_FASE2,
          links: [adm('lideres/pendentes', 'Abrir na ADM')],
          deps: { prazos: 'apoio' },
          fonte: 'lib/api/lideres.js · conferirDocs'
        },
        {
          t: 'Consultar o CRECI',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Registrar a situação (sem anexo).',
          onde: 'A consulta é feita fora do sistema, no site do CRECI. O cadastro fica parado até a ADM registrar o resultado.',
          fazer: 'Em Pendentes › Consultar CRECI e aprovar, registre a situação. Fica registrado quem consultou e quando.',
          fase2: 'ADM Interna, com consulta automática ao CRECI se houver integração.',
          links: [adm('lideres/pendentes', 'Abrir na ADM')],
          deps: { externas: 'trava' },
          fonte: 'lib/api/lideres.js · consultarCreci'
        },
        {
          t: 'Aprovar o líder',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Só com CRECI ATIVO.',
          onde: 'Precisa de documentos corretos e CRECI ATIVO.',
          fazer: 'Em Pendentes › Consultar CRECI e aprovar, use Aprovar. Se estiver irregular, peça ajuste.',
          fase2: ADM_FASE2,
          links: [adm('lideres/pendentes', 'Abrir na ADM')],
          fonte: 'lib/api/lideres.js · aprovar'
        },
        {
          t: 'Líder VERIFICADO',
          tipo: 'fim',
          quem: 'Líder',
          curto: 'Já lidera e atende como corretor.',
          onde: 'Cadastro aprovado. Já abre a Área do Líder, convida e recebe corretores, locatários e investidores.',
          fazer: 'Veja os cadastrados na ADM e defina o nível.',
          fase2: 'Área do Líder e CRM (outra equipe).',
          links: [adm('lideres/cadastrados', 'Ver líderes')],
          deps: { crm: 'apoio' },
          fonte: 'lib/api/lideres.js · aprovar, nivel'
        },
        {
          t: 'Formar a equipe',
          tipo: 'trava',
          quem: 'Líder e ADM',
          curto: 'Falta 1 corretor ATIVO.',
          onde: 'Não impede o líder de trabalhar, mas o status só vira ATIVO COM EQUIPE com pelo menos 1 corretor ATIVO na equipe.',
          fazer: 'Leve um corretor da equipe até ATIVO (raia Corretores). O status do líder muda sozinho.',
          fase2: 'O líder aceita corretores na Área do Líder e o backend atualiza o status.',
          links: [adm('corretores/pendentes', 'Abrir Corretores na ADM')],
          deps: { lider: 'trava' },
          fonte: 'lib/api/lideres.js · sincronizarEquipe'
        },
        {
          t: 'Ativo com equipe',
          tipo: 'fim',
          quem: 'Líder',
          curto: 'Reavaliação a cada 6 meses.',
          onde: 'Fluxo completo. Depois de 6 meses o sistema libera a reavaliação.',
          fazer: 'Na Área do Líder, use Simular 6 meses para testar.',
          fase2: 'Uma rotina do backend controla o prazo.',
          links: [adm('lideres/cadastrados', 'Ver líderes'), usuario('lideres', 'Abrir como líder')],
          deps: { prazos: 'apoio' },
          fonte: 'lib/api/lideres.js · reavaliar, verificarPrazos'
        }
      ]
    },
    {
      id: 'locatarios',
      icone: 'locacao',
      passos: [
        entrada('locatarios', 'a ADM, líderes e corretores'),
        {
          t: 'Cadastro básico',
          quem: 'Locatário',
          curto: '3 etapas, com autorização SPC.',
          onde: 'Depende só do locatário. Sem a autorização o CPF não vai ao correspondente (LGPD).',
          fazer: 'Preencha as 3 primeiras etapas e os aceites.',
          fase2: 'O próprio locatário, no site oficial.',
          links: [usuario('locatarios', 'Abrir o cadastro')],
          fonte: 'lib/api/locatarios.js · enviarBasico'
        },
        {
          t: 'Renda (SPC opcional)',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Renda obrigatória; SPC opcional.',
          onde: 'A ADM confere a renda. O SPC pode ser registrado pela própria ADM ou, se ela quiser, encaminhado ao correspondente.',
          fazer: 'Em Pendentes, use Analisar renda. No botão SPC, escolha Registrar resultado (ADM) ou Encaminhar ao correspondente.',
          fase2: 'ADM Interna confere a renda e, se quiser, o SPC. O Correspondente Bancário é opcional.',
          links: [adm('locatarios/novos', 'Abrir na ADM'), adm('correspondentes/consultas', 'Fila SPC (opcional)')],
          deps: { spc: 'apoio', prazos: 'apoio' },
          fonte: 'lib/api/locatarios.js · resultadoRenda, resultadoSPC, enviarVerificacao'
        },
        {
          t: 'Aprovar o básico',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Renda conferida (SPC opcional).',
          onde: 'Aprova com a renda "Conferida". O SPC é opcional; se for registrado com restrição, resta pedir ajuste ou recusar.',
          fazer: 'Em Pendentes, use Aprovar.',
          fase2: ADM_FASE2,
          links: [adm('locatarios/verificacoes', 'Abrir na ADM')],
          fonte: 'lib/api/locatarios.js · aprovarBasico'
        },
        {
          t: 'Escolher corretor',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Corretor, líder ou Rede.',
          onde: 'O locatário não completa o perfil enquanto a ADM não define quem vai atender.',
          fazer: 'Em Pendentes › Escolher corretor, atribua um corretor, um líder ou a Rede Love Sale (opções A, B e C).',
          fase2: ADM_FASE2,
          links: [adm('locatarios/escolher-corretor', 'Abrir na ADM')],
          fonte: 'lib/api/locatarios.js · atribuir'
        },
        {
          t: 'Completar o perfil',
          quem: 'Locatário',
          curto: 'Etapas 4 a 6. Corretor aceita em 12 h.',
          onde: 'Depende só do locatário. O aceite do corretor corre em paralelo e não impede o envio do perfil nem a liberação.',
          fazer: 'Entre como locatário e conclua as etapas. Para o aceite, use Meus locatários; se atrasar, prorrogue ou troque o corretor na ADM.',
          fase2: 'Locatário no site. O corretor aceita no CRM (outra equipe).',
          links: [usuario('locatarios', 'Abrir o cadastro'), adm('locatarios/corretor', 'Aceitar como corretor')],
          deps: { crm: 'apoio', prazos: 'apoio' },
          fonte: 'lib/api/locatarios.js · concluirPerfil, aceitar, prorrogar'
        },
        {
          t: 'Conferir garantia',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Com fiador, o fiador precisa aceitar.',
          onde: 'Parado até a ADM conferir a garantia. Se for fiador, a ADM confirma também o aceite dele.',
          fazer: 'Em Pendentes › Conferir garantia, confira ou peça ajuste.',
          fase2: ADM_FASE2,
          links: [adm('locatarios/completos', 'Abrir na ADM')],
          fonte: 'lib/api/locatarios.js · conferirGarantia'
        },
        {
          t: 'Liberar locação',
          tipo: 'trava',
          quem: 'ADM Interna',
          curto: 'Libera por 90 dias.',
          onde: 'Precisa de garantia conferida e corretor definido.',
          fazer: 'Em Pendentes › Conferir garantia, use Liberar.',
          fase2: ADM_FASE2,
          links: [adm('locatarios/completos', 'Abrir na ADM')],
          fonte: 'lib/api/locatarios.js · liberar'
        },
        {
          t: 'Aprovado para alugar',
          tipo: 'fim',
          quem: 'Vale 90 dias',
          curto: 'Visita e proposta com o corretor.',
          onde: 'Cadastro concluído; não é contrato. O corretor precisa aceitar o atendimento para marcar visita ou registrar proposta. ' +
            'Vence em 90 dias.',
          fazer: 'Simule visita e proposta em Meus locatários. Cadastro vencido é reaberto pela ficha.',
          fase2: 'CRM de locação (outra equipe) e uma rotina do backend para o vencimento.',
          links: [adm('locatarios/cadastrados', 'Ver aprovados'), adm('locatarios/corretor', 'Ver como corretor')],
          deps: { crm: 'apoio', prazos: 'apoio' },
          fonte: 'lib/api/locatarios.js · visita, proposta, verificarPrazos'
        }
      ]
    },
    {
      id: 'investidores',
      icone: 'leilao',
      passos: [
        entrada('investidores', 'a ADM, líderes e corretores'),
        {
          t: 'Cadastro completo',
          quem: 'Investidor',
          curto: '5 etapas. Sem aprovação da ADM.',
          onde: 'Depende só do investidor. Os dados bancários são opcionais e ficam mascarados.',
          fazer: 'Preencha as 5 etapas e o termo.',
          fase2: 'O próprio investidor. O Setor Financeiro usa os dados bancários, se houver.',
          links: [usuario('investidores', 'Abrir o cadastro')],
          deps: { financeiro: 'apoio' },
          fonte: 'lib/api/investidores.js · enviarCadastro'
        },
        {
          t: 'Definir responsável',
          quem: 'Sistema',
          curto: 'Corretor, líder ou Rede.',
          onde: 'Automático: quem veio por convite de corretor ou líder ativo vai para essa pessoa. Os demais vão para a Rede Love Sale.',
          fazer: 'Nada a fazer. A ADM pode trocar o responsável em Pendentes.',
          fase2: 'O backend define. Rede Love Sale e ADM podem trocar.',
          links: [adm('investidores/pendentes', 'Abrir na ADM')],
          deps: { convite: 'apoio' },
          fonte: 'lib/api/investidores.js · rotear, atribuir'
        },
        {
          t: 'Iniciar atendimento',
          tipo: 'trava',
          quem: 'Responsável',
          curto: 'Corretor, líder ou Rede, em 24 h.',
          onde: 'Fica em Pendentes até o responsável iniciar. Passar de 24 h só avisa a ADM, que pode trocar o responsável.',
          fazer: 'Em Meus investidores, use Iniciar atendimento.',
          fase2: 'Corretor ou líder, no CRM (outra equipe).',
          links: [adm('investidores/responsavel', 'Iniciar como responsável'), adm('investidores/pendentes', 'Trocar na ADM')],
          deps: { crm: 'trava', prazos: 'apoio' },
          fonte: 'lib/api/investidores.js · iniciarAtendimento'
        },
        {
          t: 'Análise de crédito',
          tipo: 'paralelo',
          quem: 'ADM (Correspondente opcional)',
          curto: 'Só se não tem crédito aprovado.',
          onde: 'Não para o cadastro, só o financiamento. Sem a autorização do investidor o pedido não abre, ' +
            'e hoje não existe tela para autorizar depois do envio.',
          fazer: 'Em Financiamentos, registre a simulação e o Resultado direto. Encaminhar ao banco/correspondente é opcional.',
          fase2: 'ADM Interna decide; o Correspondente Bancário, na área dele, é opcional.',
          links: [adm('correspondentes/consultas', 'Responder o crédito'), adm('investidores/financiamentos', 'Ver financiamentos')],
          deps: { spc: 'apoio' },
          fonte: 'lib/api/investidores.js · abrirPreAnalise, receberCredito'
        },
        {
          t: 'Captar o imóvel',
          tipo: 'paralelo',
          quem: 'Captador',
          curto: 'Só se tem imóvel para vender.',
          onde: 'Não para o cadastro. Quando o investidor quer ou precisa vender um imóvel, nasce um item de captação com o mesmo responsável.',
          fazer: 'Em Captação, agende a visita e registre Captado ou Não captado.',
          fase2: 'Módulo de Captação (outra equipe).',
          links: [adm('investidores/captacao', 'Abrir a captação')],
          deps: { crm: 'apoio' },
          fonte: 'lib/api/investidores.js · agendar, captar'
        },
        {
          t: 'Em atendimento',
          tipo: 'fim',
          quem: 'Responsável',
          curto: 'Oferta imóveis compatíveis.',
          onde: 'Já conta como cadastrado. Alterna entre Em atendimento e Aguardando imóvel.',
          fazer: 'Em Meus investidores, oferte um imóvel ou marque Aguardando imóvel.',
          fase2: 'Corretor ou líder, no CRM (outra equipe).',
          links: [adm('investidores/cadastrados', 'Ver cadastrados'), adm('investidores/responsavel', 'Ver como responsável')],
          deps: { crm: 'apoio' },
          fonte: 'lib/api/investidores.js · oportunidade, aguardarImovel'
        },
        {
          t: 'Compra realizada',
          tipo: 'fim',
          quem: 'Responsável',
          curto: 'Registra o imóvel comprado.',
          onde: 'Fim do fluxo. A compra só pode ser registrada com o investidor Em atendimento.',
          fazer: 'Em Meus investidores, registre a compra com o código do imóvel.',
          fase2: 'Corretor ou líder, no CRM (outra equipe).',
          links: [adm('investidores/responsavel', 'Registrar como responsável')],
          fonte: 'lib/api/investidores.js · compra'
        }
      ]
    }
  ];

  // Ordem da esquerda para a direita, próxima da coluna de onde as setas saem.
  const DEPENDENCIAS = [
    {
      id: 'convite',
      t: 'Convite e links',
      libera: 'Enviar o link à pessoa certa. Só trava em Líderes.',
      porque: 'O protótipo gera o link, mas não envia.',
      onde: 'Há dois tipos de link. ?ref=CÓDIGO: aberto, opcional, mostra só o código de quem indicou (ADM, LID-0000 ou CRT-0000). ' +
        'Convite de líder: pessoal, uso único, vale 7 dias e só para o e-mail convidado. Sem ele, o cadastro de líder não abre.',
      fazer: 'Copie o link gerado na ADM e abra em outra aba para simular o convidado.',
      fase2: 'Equipe de plataforma: envio real por WhatsApp e e-mail, com o token protegido no servidor.',
      links: [
        adm('lideres/pendentes', 'Convidar líder'),
        { txt: 'Exemplo com ?ref=', url: 'app/dashboard/corretores/index.html?ref=LID-0001' }
      ]
    },
    {
      id: 'financeiro',
      t: 'Setor Financeiro',
      libera: 'Validar conta, PIX e comprovante bancário.',
      porque: 'É de outra equipe. Não trava nenhum cadastro hoje.',
      onde: 'Os cadastros só coletam e mascaram os dados bancários. Nenhuma aprovação espera o financeiro.',
      fazer: 'Só Correspondentes tem simulação: confira ou aponte divergência em Dados bancários. Nas outras roles não há nada a liberar.',
      fase2: 'Setor Financeiro (módulo de outra equipe, com acesso restrito por LGPD).',
      links: [adm('correspondentes/financeiro', 'Abrir dados bancários')]
    },
    {
      id: 'externas',
      t: 'Consultas OAB e CRECI',
      libera: 'Registrar a situação (sem anexo).',
      porque: 'A consulta é feita em sites de fora, sem integração.',
      onde: 'Advogados param na OAB (CNA). Corretores e Líderes param no CRECI. Só REGULAR ou ATIVO permite aprovar.',
      fazer: 'A ADM consulta o site, volta ao cadastro e marca o resultado. Fica registrado quem consultou e quando.',
      fase2: 'ADM Interna, ou o backend se houver integração com CNA e CRECI.',
      links: [
        adm('advogados/pendentes', 'OAB · Advogados'),
        adm('corretores/pendentes', 'CRECI · Corretores'),
        adm('lideres/pendentes', 'CRECI · Líderes')
      ]
    },
    {
      id: 'spc',
      t: 'Fila SPC e pré-análise de crédito',
      libera: 'Responder o SPC ou o pedido de crédito.',
      porque: 'Opcional desde 11/12/2026: a ADM pode registrar o SPC e o crédito direto.',
      onde: 'Nenhum cadastro para na fila: o SPC é opcional para aprovar. Em Investidores, o crédito corre em paralelo. ' +
        'O prazo é de 4 h e, depois, há lembrete a cada 2 h.',
      fazer: 'Abra a fila, escolha Superadmin ou um correspondente ativo e responda. Restrição exige texto (sem anexo).',
      fase2: 'Área de Trabalho do Correspondente (outra equipe). Está previsto incluir a ADM Financeira entre quem responde.',
      links: [adm('correspondentes/consultas', 'Abrir a fila')]
    },
    {
      id: 'lider',
      t: 'Área do Líder',
      libera: 'Aceitar o corretor na equipe e avaliar o fotógrafo.',
      porque: 'A decisão é do líder, não da ADM.',
      onde: 'O corretor espera o aceite (48 h). O fotógrafo espera o parecer, sem prazo. O líder só vira ATIVO COM EQUIPE com 1 corretor ATIVO.',
      fazer: 'Corretor: na tela de espera, use Líder aceitou. Fotógrafo: em Com o líder da região, use Simular resposta. ' +
        'A ADM também pode trocar a liderança ou retomar o cadastro.',
      fase2: 'Área do Líder definitiva (outra equipe). A fila de fotógrafos ainda precisa ser criada lá.',
      links: [
        usuario('corretores', 'Corretor em espera'),
        adm('fotografos/pendentes', 'Fotógrafo com o líder'),
        usuario('lideres', 'Abrir a Área do Líder')
      ]
    },
    {
      id: 'crm',
      t: 'Área de Trabalho, CRM e Captação',
      libera: 'Iniciar atendimento, marcar visita e captar.',
      porque: 'O dia a dia do corretor é de outra equipe.',
      onde: 'Só o investidor trava aqui, até o responsável iniciar o atendimento. Locatários, captação e negócios usam a área sem travar o cadastro.',
      fazer: 'Use as simulações da ADM: Meus locatários, Meus investidores e Captação.',
      fase2: 'Equipe da Área de Trabalho / CRM / Captação.',
      links: [
        adm('locatarios/corretor', 'Meus locatários'),
        adm('investidores/responsavel', 'Meus investidores'),
        adm('investidores/captacao', 'Captação')
      ]
    },
    {
      id: 'prazos',
      t: 'Mensageria e prazos',
      libera: 'Enviar WhatsApp e e-mail e rodar os relógios.',
      porque: 'O protótipo só confere prazos quando alguém abre a tela.',
      onde: 'Nenhum prazo libera cadastro sozinho. Eles avisam ou vencem: SPC 4 h, aceite do corretor 12 h, investidor 24 h, ' +
        'aceite do líder 48 h, locatário 90 dias, reavaliação do líder 6 meses.',
      fazer: 'Abra a ADM para os prazos serem conferidos. As mensagens ficam registradas no sistema, sem envio real.',
      fase2: 'Backend: rotinas automáticas e integração com WhatsApp e e-mail.',
      links: [adm('catalogo-mensagens', 'Catálogo de mensagens'), adm('corretores/mensagens', 'Mensagens de Corretores')]
    }
  ];

  const raias = ROLES.map(raia => {
    const { nome, sigla } = LS.modulos.obter(raia.id);
    return { ...raia, nome, prefixo: sigla };
  });
  return Object.freeze({ ROLES: raias, DEPENDENCIAS });
})();
