/* Colaboradores da Rede (v8) · modelo do contrato PJ (modal em P5/P15 e tela somente leitura P12).
   Quadro Inicial (1 a 12) e Cláusulas 1ª a 16ª com dados 100% fictícios (@example.invalid). */
window.ColaboradoresContrato = (() => {
  'use strict';

  const D = window.ColaboradoresDados;
  const esc = LS.esc;
  const clausula = (titulo, texto) => '<p><strong>' + titulo + '</strong> ' + texto + '</p>';
  const valor = (v, nome) => '<strong>' + esc(v || '[' + nome + ']') + '</strong>';

  const QUADRO_INICIAL = [
    ['1. Contratante', 'Rede Love Sale Negócios Imobiliários Ltda (exemplo)'],
    ['2. CNPJ da Contratante', '00.000.000/0001-00 (exemplo)'],
    ['3. Endereço da Contratante', 'Av. de Exemplo, 1000, Santos/SP'],
    ['4. E-mail da Contratante', 'contratos@example.invalid'],
    ['5. Contratada (PJ)', 'Empresa Exemplo Prestação de Serviços Ltda'],
    ['6. CNPJ da Contratada', '00.000.000/0002-00 (exemplo)'],
    ['7. Representante Legal', 'Nome Fictício do Colaborador'],
    ['8. E-mail da Contratada', 'colaborador.exemplo@example.invalid'],
    ['9. Objeto / Serviço', 'Prestação de serviços especializados por entrega'],
    ['10. Prazo de Vigência', '12 meses (conforme datas do cadastro)'],
    ['11. Forma de Pagamento', 'Por entrega concluída, mediante nota fiscal da PJ'],
    ['12. Foro', 'Comarca de Santos/SP']
  ];

  const CLAUSULAS = [
    ['Cláusula 1ª · Objeto.', 'O presente contrato tem por objeto a prestação de serviços especializados por pessoa jurídica (PJ), de forma autônoma e por entrega.'],
    ['Cláusula 2ª · Natureza Jurídica.', 'As partes declaram relação estritamente comercial, sem vínculo empregatício, subordinação jurídica, pessoalidade ou exclusividade.'],
    ['Cláusula 3ª · Liberdade de Execução.', 'A Contratada define seus próprios métodos, horários e local de execução, podendo recusar tarefas incompatíveis com sua agenda.'],
    ['Cláusula 4ª · Ausência de Exclusividade.', 'A Contratada é livre para prestar serviços a terceiros, inclusive em segmentos correlatos, respeitando o sigilo acordado.'],
    ['Cláusula 5ª · Entregas e Aceite.', 'Cada demanda será descrita com escopo, prazo e valor previamente combinados, sendo validada mediante aceite da Contratante.'],
    ['Cláusula 6ª · Remuneração.', 'O pagamento ocorrerá exclusivamente por entrega aprovada, sem valor fixo mensal, 13º, férias ou adicional por presença/horas.'],
    ['Cláusula 7ª · Nota Fiscal.', 'A liberação financeira fica condicionada à emissão e envio prévio de nota fiscal válida pela Contratada (PJ).'],
    ['Cláusula 8ª · Prêmio por Resultado.', 'Eventuais bônus de produtividade serão variáveis, definidos por meta objetiva de entrega e pagos também mediante nota fiscal.'],
    ['Cláusula 9ª · Prazo e Renovação.', 'A vigência respeita as datas informadas no cadastro, podendo ser renovada mediante novo termo aprovado pelas partes.'],
    ['Cláusula 10ª · Encerramento.', 'Qualquer parte pode encerrar o contrato mediante registro formal; entregas já aprovadas com NF serão quitadas normalmente.'],
    ['Cláusula 11ª · Confidencialidade.', 'A Contratada obriga-se a manter sigilo sobre dados estratégicos, processos internos e informações comerciais da Rede Love Sale.'],
    ['Cláusula 12ª · Proteção de Dados (LGPD).', 'O tratamento de dados pessoais seguirá estritamente a Lei nº 13.709/2018 (LGPD), limitado às finalidades deste contrato.'],
    ['Cláusula 13ª · Acessos e Segurança.', 'Os acessos aos setores autorizados são pessoais, intransferíveis e serão revogados automaticamente no encerramento ou suspensão.'],
    ['Cláusula 14ª · Responsabilidade Tributária.', 'Todos os tributos, encargos previdenciários e obrigações contábeis da PJ são de responsabilidade exclusiva da Contratada.'],
    ['Cláusula 15ª · Comunicações.', 'Comunicações formais entre as partes serão realizadas pelos canais oficiais cadastrados e registradas no histórico do módulo.'],
    ['Cláusula 16ª · Foro.', 'Fica eleito o foro da Comarca indicada no Quadro Inicial para dirimir eventuais dúvidas oriundas deste instrumento.']
  ];

  // c: dados do contrato (API.contrato) exibido em modal (P5 / P15).
  const html = c =>
    '<div class="contrato-fot-aviso">Modelo para demonstração: o texto definitivo e os valores entre colchetes dependem do Jurídico e de um advogado trabalhista. ' +
    'A assinatura deste protótipo é simulada.</div>' +
    '<article class="contrato-fot-papel"><header><img src="' + LS.asset('logo-h.png') + '" alt="Love Sale">' +
    '<h2>Contrato de prestação de serviços entre empresas (PJ)</h2>' +
    '<small>' + esc(c.codigo) + ' · ' + esc(c.situacao) + '</small></header>' +
    '<p>Contratante: <strong>[RAZÃO SOCIAL DA REDE LOVE SALE]</strong>, CNPJ <strong>[CNPJ DA REDE]</strong>. Contratada: ' +
    valor(c.razao_social, 'RAZÃO SOCIAL') + ', CNPJ ' + valor(c.cnpj, 'CNPJ') + ', representada por ' + valor(c.nome, 'NOME') + '.</p>' +
    clausula('1. Regime.', esc(D.REGIME) + ', sem vínculo empregatício.') +
    clausula('2. Serviço contratado.', valor(c.servico, 'SERVIÇO') + '.') +
    clausula('3. Prazo.', 'De ' + valor(c.data_inicio, 'INÍCIO') + ' a ' + valor(c.data_termino, 'TÉRMINO') + '.') +
    clausula('4. Condições.', c.condicoes.length ? c.condicoes.map(esc).join('; ') + '.' : '[CONDIÇÕES]') +
    clausula('5. Prêmio por resultado.', 'Variável, combinado por entrega e pago com nota fiscal.') +
    '</article>';

  // P12: tela somente leitura com Quadro Inicial (1 a 12) e Cláusulas (1ª a 16ª).
  const modeloHTML = () =>
    '<div class="contrato-fot-aviso">Modelo de referência (somente leitura) com dados fictícios (@example.invalid). ' +
    'O texto definitivo depende do Jurídico e de um advogado trabalhista.</div>' +
    '<article class="contrato-fot-papel"><header><img src="' + LS.asset('logo-h.png') + '" alt="Love Sale">' +
    '<h2>Modelo de Contrato PJ · Prestação de Serviços</h2>' +
    '<small>P12 · Rede Love Sale · Somente leitura</small></header>' +
    '<h3>Quadro Inicial (Itens 1 a 12)</h3>' +
    '<div class="esc-wrap"><table class="esc-tab"><thead><tr><th>Item</th><th>Definição (exemplo)</th></tr></thead><tbody>' +
    QUADRO_INICIAL.map(([k, v]) => '<tr><td><b>' + esc(k) + '</b></td><td>' + esc(v) + '</td></tr>').join('') +
    '</tbody></table></div>' +
    '<h3>Cláusulas (1ª a 16ª)</h3>' +
    CLAUSULAS.map(([t, txt]) => clausula(esc(t), esc(txt))).join('') +
    '</article>';

  return Object.freeze({ html, modeloHTML, QUADRO_INICIAL, CLAUSULAS });
})();
