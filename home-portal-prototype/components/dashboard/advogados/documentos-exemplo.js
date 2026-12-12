/* Advogados · documentos FICTÍCIOS de exemplo (só modelos, sem rosto, nome ou dados reais).
   Aparecem no "Ver"/"Abrir" quando o arquivo de teste não está guardado (sempre no protótipo).
   Vieram da versão aprovada de Advogados. São registrados no kit: LS.campos.exemplos[chave]. */
(() => {
  'use strict';
  // peças de desenho do kit (LS.campos.desenho)
  const K = LS.campos.desenho,
    MARCA = K.marca,
    SIL = K.silhueta,
    L = K.linha,
    T = K.texto,
    svgDoc = K.svg;
  function cartaoAdv(x, verso) {
    return `<g transform="translate(${x} 40)"><rect width="440" height="280" rx="16" fill="cor:ilustra-creme" stroke="cor:ilustra-vinho" stroke-width="3"/><rect width="440" height="46" rx="16" fill="cor:ilustra-vinho"/><rect y="30" width="440" height="16" fill="cor:ilustra-vinho"/>
      ${T(220, 30, verso ? 'CARTEIRA DE ADVOGADO · VERSO' : 'CARTEIRA DE ADVOGADO · FRENTE', { s: 15, b: 1, c: 'cor:branco', a: 'middle' })}
      ${
        verso
          ? `${T(24, 80, 'FILIAÇÃO', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(24, 100, 'NONONONO NONONONO', { s: 14, b: 1 })}${T(24, 118, 'NONONONO NONONONO', { s: 14, b: 1 })}
        ${T(24, 150, 'NATURALIDADE', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(24, 170, 'NONONONO / NO', { s: 14, b: 1 })}${T(240, 150, 'EXPEDIÇÃO', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(240, 170, 'DD / MM / AAAA', { s: 14, b: 1 })}
        ${T(24, 202, 'CPF', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(24, 222, '000.000.000-00', { s: 14, b: 1 })}<rect x="300" y="190" width="110" height="60" fill="none" stroke="cor:ilustra-marrom" stroke-dasharray="4 3"/>${T(355, 268, 'assinatura', { s: 10, c: 'cor:ilustra-marrom', a: 'middle' })}`
          : `${SIL(22, 66, 0.95)}${T(150, 82, 'NOME', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(150, 102, 'NONONONO NONONONO', { s: 14, b: 1 })}${T(150, 120, 'NONONONO', { s: 14, b: 1 })}
        ${T(150, 152, 'INSCRIÇÃO', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(150, 172, '000.000', { s: 16, b: 1 })}${T(290, 152, 'SECCIONAL', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(290, 172, 'NO', { s: 16, b: 1 })}
        ${T(150, 204, 'VALIDADE', { s: 11, b: 1, c: 'cor:ilustra-marrom' })}${T(150, 224, 'DD / MM / AAAA', { s: 14, b: 1 })}`
      }</g>`;
  }
  const DOC_MODELOS = {
    doc_oab: () => svgDoc(960, 360, `<rect width="100%" height="100%" fill="cor:ilustra-mesa"/>${cartaoAdv(30, false)}${cartaoAdv(490, true)}${MARCA('60%')}`),
    doc_rg_cpf: () => LS.asset('exemplo-cin.jpg'),
    doc_comprovante: o => LS.campos.desenho.contaLuz(o),
    doc_certidao: () =>
      svgDoc(
        720,
        960,
        `${T(360, 80, 'CERTIDÃO DE REGULARIDADE', { s: 26, b: 1, c: 'cor:azul-escuro', a: 'middle' })}${T(360, 110, 'Inscrição profissional · documento de exemplo', { s: 14, c: 'cor:texto-suave', a: 'middle' })}<line x1="60" y1="135" x2="660" y2="135" stroke="cor:ilustra-vinho" stroke-width="3"/>
      ${T(60, 190, 'Certificamos que NONONONO NONONONO, inscrição nº 000.000,', { s: 16 })}${T(60, 218, 'seccional NO, encontra-se em situação REGULAR nesta data.', { s: 16 })}
      ${[270, 300, 330, 360, 390, 420].map((y, i) => L(60, y, 600 - (i % 2) * 140)).join('')}${T(60, 500, 'Emitida em DD / MM / AAAA · válida por 30 dias', { s: 15, b: 1 })}${T(60, 528, 'Código de autenticidade: 0000-0000-0000', { s: 14, c: 'cor:texto-suave' })}
      <rect x="460" y="600" width="200" height="200" fill="none" stroke="cor:texto-forte" stroke-dasharray="5 4"/>${T(560, 705, 'QR CODE', { s: 14, c: 'cor:texto-suave', a: 'middle' })}<line x1="60" y1="760" x2="360" y2="760" stroke="cor:texto-forte"/>${T(60, 782, 'assinatura eletrônica', { s: 12, c: 'cor:texto-suave' })}${MARCA('55%')}`
      ),
    doc_selfie: () =>
      svgDoc(
        720,
        900,
        `<rect width="100%" height="100%" fill="cor:ilustra-gelo"/><circle cx="360" cy="300" r="130" fill="cor:ilustra-cinza"/><path d="M110 900c10-250 120-380 250-380s240 130 250 380z" fill="cor:ilustra-cinza"/>
      <g transform="rotate(-6 360 600)"><rect x="200" y="520" width="320" height="200" rx="14" fill="cor:ilustra-creme" stroke="cor:ilustra-vinho" stroke-width="3"/><rect x="200" y="520" width="320" height="36" rx="14" fill="cor:ilustra-vinho"/>${T(360, 544, 'CARTEIRA DE ADVOGADO', { s: 13, b: 1, c: 'cor:branco', a: 'middle' })}${SIL(220, 570, 0.7)}${[580, 605, 630, 655].map(y => L(320, y, 170, 10)).join('')}</g>
      <ellipse cx="200" cy="700" rx="46" ry="34" fill="cor:ilustra-cinza"/><ellipse cx="520" cy="700" rx="46" ry="34" fill="cor:ilustra-cinza"/>${T(360, 70, 'SELFIE SEGURANDO A CARTEIRA · MODELO', { s: 20, b: 1, c: 'cor:azul-escuro', a: 'middle' })}${MARCA('45%')}`
      ),
    doc_contrato_social: () =>
      svgDoc(
        720,
        960,
        `${T(360, 80, 'CONTRATO SOCIAL', { s: 26, b: 1, c: 'cor:azul-escuro', a: 'middle' })}${T(360, 110, 'NONONONO ADVOGADOS ASSOCIADOS · CNPJ 00.000.000/0000-00', { s: 13, c: 'cor:texto-suave', a: 'middle' })}<line x1="60" y1="135" x2="660" y2="135" stroke="cor:azul" stroke-width="3"/>
      ${[0, 1, 2].map(k => `${T(60, 185 + k * 230, 'CLÁUSULA ' + (k + 1) + 'ª', { s: 15, b: 1 })}${[0, 1, 2, 3, 4, 5].map(j => L(60, 205 + k * 230 + j * 28, 600 - (j % 3) * 100)).join('')}`).join('')}${MARCA('55%')}`
      )
  };
  Object.entries(DOC_MODELOS).forEach(([k, fn]) => {
    LS.campos.exemplos[k] = fn;
  });
})();
