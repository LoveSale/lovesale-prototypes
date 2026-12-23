// ===== PDFs ORIGINAIS DA PLANILHA DO ARMANDO (22/12/2026) =====
// linha da planilha → arquivo em arquivos/planilha/ (cópia exata, byte a byte, do PDF do Drive) e número de páginas.
// arquivos/planilha/paginas/<linha>-<página>.webp: as mesmas páginas em imagem, para o celular (que não mostra PDF dentro da página).
// Fora daqui: linhas 13 e 18. Esses PDFs trazem nome e CRECI de pessoa real; ficam só no Drive e o contrato abre em texto.
const CV_PLANILHA_PDFS = {
  9: { arquivo: '09-Autorizacao_de_Venda_LoveSale.pdf', paginas: 2 },
  11: { arquivo: '11-Termo_de_Parceria_LoveSale.pdf', paginas: 3 },
  14: { arquivo: '14-Contrato_Compra_Venda_Financiamento_LoveSale.pdf', paginas: 3 },
  15: { arquivo: '15-Contrato_Compra_Venda_A_Vista_LoveSale.pdf', paginas: 2 },
  17: { arquivo: '17-Clausula_de_Permuta_de_Imovel_LoveSale.pdf', paginas: 1 },
  19: { arquivo: '19-Termo_de_Adesao_de_Lideres_LoveSale.pdf', paginas: 5 },
  20: { arquivo: '20-Termo_de_Adesao_Correspondente_Bancario_LoveSale.pdf', paginas: 3 },
  21: { arquivo: '21-Recibo_de_Pagamento_de_Parcela_LoveSale.pdf', paginas: 1 },
  22: { arquivo: '22-Recibo_de_Quitacao_de_Preco_LoveSale.pdf', paginas: 2 },
  28: { arquivo: '28-Contrato_de_Intermediacao_Locacao_LoveSale.pdf', paginas: 2 },
  29: { arquivo: '29-Contrato_de_Administracao_de_Imovel_LoveSale.pdf', paginas: 2 },
  30: { arquivo: '30-Contrato_de_Locacao_LoveSale.pdf', paginas: 2 },
  31: { arquivo: '31-Clausula_de_Fiadores_LoveSale.pdf', paginas: 2 },
  32: { arquivo: '32-Clausula_Seguro_Fianca_LoveSale.pdf', paginas: 1 },
  33: { arquivo: '33-Clausula_de_Caucao_LoveSale.pdf', paginas: 1 },
  35: { arquivo: '35-Termo_de_Entrega_de_Chaves_LoveSale.pdf', paginas: 2 },
  36: { arquivo: '36-Recibo_de_Aluguel_LoveSale.pdf', paginas: 1 },
  37: { arquivo: '37-Aditivo_Contratual_LoveSale.pdf', paginas: 2 },
  38: { arquivo: '38-Notificacao_Extrajudicial_LoveSale.pdf', paginas: 2 }
};
