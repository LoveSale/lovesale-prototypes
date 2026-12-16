/* Administradoras de Imóveis · documentos FICTÍCIOS de exemplo (só modelos, sem rosto, nome ou dado real).
   Aparecem no "Ver"/"Abrir" quando o arquivo de teste não está guardado (sempre no protótipo).
   Registrados no kit: LS.campos.exemplos[chave], com a mesma chave do campo de upload (C08). */
(() => {
  'use strict';

  const K = LS.campos.desenho;
  const MARCA = K.marca;
  const SIL = K.silhueta;
  const L = K.linha;
  const T = K.texto;
  const svgDoc = K.svg;

  // Folha A4 com título, subtítulo e linhas de texto fictícias.
  const folha = (titulo, subtitulo, destaque) => svgDoc(
    720,
    960,
    T(360, 80, titulo, { s: 24, b: 1, c: 'cor:azul-escuro', a: 'middle' }) +
      T(360, 110, subtitulo, { s: 13, c: 'cor:texto-suave', a: 'middle' }) +
      '<line x1="60" y1="135" x2="660" y2="135" stroke="cor:azul" stroke-width="3"/>' +
      T(60, 190, destaque, { s: 16, b: 1 }) +
      [230, 260, 290, 320, 350, 380, 410, 440].map((y, i) => L(60, y, 600 - (i % 3) * 120)).join('') +
      T(60, 520, 'Emitido em DD / MM / AAAA', { s: 15, b: 1 }) +
      T(60, 548, 'Código de autenticidade: 0000-0000-0000', { s: 14, c: 'cor:texto-suave' }) +
      MARCA('55%')
  );

  // Carteira profissional (frente) com silhueta, sem rosto real.
  const carteira = titulo => svgDoc(
    960,
    360,
    '<rect width="100%" height="100%" fill="cor:ilustra-mesa"/>' +
      '<g transform="translate(260 40)"><rect width="440" height="280" rx="16" fill="cor:ilustra-creme" stroke="cor:azul" stroke-width="3"/>' +
      '<rect width="440" height="46" rx="16" fill="cor:azul"/><rect y="30" width="440" height="16" fill="cor:azul"/>' +
      T(220, 30, titulo, { s: 15, b: 1, c: 'cor:branco', a: 'middle' }) +
      SIL(22, 66, 0.95) +
      T(150, 82, 'NOME', { s: 11, b: 1, c: 'cor:texto-suave' }) +
      T(150, 102, 'NONONONO NONONONO', { s: 14, b: 1 }) +
      T(150, 152, 'INSCRIÇÃO', { s: 11, b: 1, c: 'cor:texto-suave' }) +
      T(150, 172, '000000', { s: 16, b: 1 }) +
      T(290, 152, 'REGIÃO', { s: 11, b: 1, c: 'cor:texto-suave' }) +
      T(290, 172, 'NO', { s: 16, b: 1 }) +
      T(150, 204, 'VALIDADE', { s: 11, b: 1, c: 'cor:texto-suave' }) +
      T(150, 224, 'DD / MM / AAAA', { s: 14, b: 1 }) +
      '</g>' +
      MARCA('60%')
  );

  const MODELOS = {
    doc_cartao_cnpj: () => folha('COMPROVANTE DE INSCRIÇÃO · CNPJ', 'Cadastro Nacional da Pessoa Jurídica · modelo', 'NONONONO ADMINISTRADORA LTDA · 00.000.000/0000-00'),
    doc_contrato_social: () => folha('CONTRATO SOCIAL', 'Última alteração contratual · modelo', 'NONONONO ADMINISTRADORA LTDA · CLÁUSULA 1ª'),
    doc_certidao_creci_j: () => folha('CERTIDÃO DE REGULARIDADE', 'CRECI jurídico · modelo', 'Inscrição 00000-J · situação REGULAR nesta data'),
    doc_creci_juridico: () => carteira('CARTEIRA CRECI · PESSOA JURÍDICA'),
    doc_creci_fisico: () => carteira('CARTEIRA CRECI · PESSOA FÍSICA'),
    doc_cpf: () => LS.asset('exemplo-cin.jpg'),
    doc_comprovante_sede: o => K.contaLuz(o),
    doc_foto_creci: () => svgDoc(
      720,
      900,
      '<rect width="100%" height="100%" fill="cor:ilustra-gelo"/><circle cx="360" cy="300" r="130" fill="cor:ilustra-cinza"/>' +
        '<path d="M110 900c10-250 120-380 250-380s240 130 250 380z" fill="cor:ilustra-cinza"/>' +
        '<g transform="rotate(-6 360 600)"><rect x="200" y="520" width="320" height="200" rx="14" fill="cor:ilustra-creme" stroke="cor:azul" stroke-width="3"/>' +
        '<rect x="200" y="520" width="320" height="36" rx="14" fill="cor:azul"/>' +
        T(360, 544, 'CARTEIRA CRECI', { s: 13, b: 1, c: 'cor:branco', a: 'middle' }) +
        SIL(220, 570, 0.7) +
        [580, 605, 630, 655].map(y => L(320, y, 170, 10)).join('') +
        '</g>' +
        T(360, 70, 'FOTO SEGURANDO A CARTEIRA DO CRECI · MODELO', { s: 20, b: 1, c: 'cor:azul-escuro', a: 'middle' }) +
        MARCA('45%')
    ),
    v_print: () => folha('CONSULTA DE REGISTRO', 'Print da consulta · modelo', 'Situação: NONONONO · consultado em DD / MM / AAAA')
  };

  Object.entries(MODELOS).forEach(([chave, fn]) => {
    LS.campos.exemplos[chave] = fn;
  });
})();
