/* Catálogo dos cadastros do portal, usado pelo navegador e pelos scripts Node.
   dependeDe: módulos que precisam carregar ANTES (define a ordem dos scripts na ADM; não aceita ciclo).
   integraCom: módulos usados só em tempo de execução, se estiverem na página (pode haver ciclo; sempre via função,
   ex.: const L = () => window.ApiLideres || null). Toda referência a outro módulo precisa estar em um dos dois
   (tests/dependencias-modulos.test.cjs).
   mensagens: liga o cadastro novo em Minhas Mensagens, nas conversas e em Mensagens de todos, sem editar outros arquivos:
   { nome, plural, todos, dono (nome da pessoa no campo "para" das mensagens), cor (opcional),
   semConta (opcional: status de quem ainda não entrou na rede, só indicado ou convidado) }.
   internos: módulos que só existem dentro da ADM. Ficam fora de `lista` porque ela abre o Cadastre-se, o login e os convites;
   na ADM funcionam igual (obter, ADM.registrar e npm run modulos:adm). */
(() => {
  'use strict';

  const lista = [
    {
      codigo: 'advogados',
      nome: 'Advogados',
      sigla: 'ADV',
      ns: 'ls-advogados-v2',
      scripts: ['documentos-exemplo']
    },
    {
      codigo: 'correspondentes',
      nome: 'Correspondentes Bancários',
      sigla: 'COR',
      ns: 'ls-correspondentes-v2',
      // contrato: textos dos termos, catalogados no Controle de Termos também a partir da ADM (16/12/2026).
      scripts: ['contrato', 'campos']
    },
    {
      codigo: 'fotografos',
      nome: 'Fotógrafos',
      sigla: 'FOT',
      ns: 'ls-fotografos-v1',
      scripts: ['precos', 'portfolio', 'contrato', 'documentos-exemplo'],
      integraCom: ['corretores', 'lideres']
    },
    {
      codigo: 'investidores',
      nome: 'Investidores de Leilão',
      sigla: 'INV',
      ns: 'ls-investidores-v1',
      scripts: ['termo', 'grade'],
      dependeDe: ['correspondentes', 'corretores', 'lideres'],
      conviteDaRede: true
    },
    {
      codigo: 'locatarios',
      nome: 'Locatários',
      sigla: 'LOC',
      ns: 'ls-locatarios-v1',
      scripts: ['campos', 'termos', 'mensagens'],
      dependeDe: ['correspondentes', 'corretores'],
      integraCom: ['lideres'],
      conviteDaRede: true
    },
    {
      codigo: 'lideres',
      nome: 'Líderes de Vendas',
      sigla: 'LID',
      ns: 'ls-lideres-v1',
      scripts: ['campos'],
      dependeDe: ['correspondentes', 'corretores']
    },
    {
      codigo: 'corretores',
      nome: 'Corretores',
      sigla: 'CRT',
      ns: 'ls-corretores-v1',
      scripts: ['campos'],
      dependeDe: ['correspondentes'],
      integraCom: ['lideres'],
      conviteDaRede: true
    },
    {
      codigo: 'administradoras',
      nome: 'Administradoras de Imóveis',
      sigla: 'ADMI',
      ns: 'ls-administradoras-v1',
      scripts: ['campos', 'documentos-exemplo']
    },
    {
      codigo: 'escreventes',
      nome: 'Escreventes de Cartório',
      sigla: 'ESC',
      ns: 'ls-escreventes-v1',
      // Fila de consultas de SPC (Correspondentes).
      dependeDe: ['correspondentes'],
      mensagens: {
        nome: 'Escrevente de cartório',
        plural: 'Escreventes de Cartório',
        todos: 'todos os escreventes da rede',
        dono: 'usuario',
        cor: 'verde',
        semConta: ['indicado', 'link']
      }
    },
    {
      codigo: 'despachantes',
      nome: 'Despachante Imobiliário',
      sigla: 'DES',
      ns: 'ls-despachantes-v1',
      scripts: ['servicos', 'campos'],
      // Análise de restrições (SPC) pela fila compartilhada ls-consultas-v1; a ADM envia o cadastro ao líder da área.
      dependeDe: ['correspondentes'],
      integraCom: ['lideres'],
      mensagens: {
        nome: 'Despachante imobiliário',
        plural: 'Despachantes imobiliários',
        todos: 'todos os despachantes da rede',
        dono: 'usuario',
        cor: 'azul'
      }
    }
  ];
  const internos = [
    {
      codigo: 'colaboradores',
      nome: 'Colaboradores da Rede',
      sigla: 'COL',
      ns: 'ls-colaboradores-v1',
      scripts: ['contrato']
    },
    {
      codigo: 'visitas',
      nome: 'Visitas',
      sigla: 'VIS',
      ns: 'ls-visitas-v1'
    }
  ];
  const completar = (itens, caminho) => Object.freeze(itens.map(item => Object.freeze({
    ...item,
    conviteDaRede: item.conviteDaRede === true,
    scripts: Object.freeze(item.scripts || []),
    dependeDe: Object.freeze(item.dependeDe || []),
    integraCom: Object.freeze(item.integraCom || []),
    caminho: caminho(item.codigo)
  })));
  const publicos = completar(lista, codigo => 'app/dashboard/' + codigo + '/index.html');
  const daAdm = completar(internos, codigo => 'dashboard-adm/index.html#/' + codigo);
  const porCodigo = new Map([...publicos, ...daAdm].map(item => [item.codigo, item]));
  const catalogo = Object.freeze({
    lista: publicos,
    internos: daAdm,
    obter: codigo => porCodigo.get(codigo)
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = catalogo;
  else {
    window.LS = window.LS || {};
    window.LS.modulos = catalogo;
  }
})();
