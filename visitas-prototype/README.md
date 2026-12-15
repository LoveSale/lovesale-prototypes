# lovesale-visitas-prototype — protótipo do Módulo de Visita ao Imóvel

Protótipo estático (HTML/CSS/JS puro, sem build) do módulo **Visita ao Imóvel**: pedido pelo site (QUERO VISITAR → C01), área de serviço do corretor com os 11 botões do fluxo, resposta do proprietário, cancelamento, relatório e imóveis similares.

**Tudo é reutilizado do `home-portal-prototype`**: CSS do Design Kit, funções `LS.ui`, `LS.campos`, `LS.adm`, a cadeia do Botão de Testes e a API de testes. Nenhum CSS, componente visual ou arquivo de mídia é criado aqui. Se mudar algo no kit, este protótipo acompanha.

## Como rodar

Sirva a **raiz do repositório** (os caminhos `../../../../home-portal-prototype/...` da página esperam isso):

```powershell
npx serve .
# http://localhost:3000/visitas-prototype/  → redireciona para app/dashboard/visitas/
```

## Estrutura: por que cada arquivo está onde está

| Arquivo | Por que está aí | Referência seguida |
|---|---|---|
| `index.html` (raiz) | Porta de entrada do protótipo; só redireciona para a página do módulo. | `starter-modulo/index.html` (o modelo também tem uma entrada na raiz). |
| `app/dashboard/visitas/index.html` | Página do usuário, no caminho canônico do módulo; concentra os links do kit e a ordem dos scripts. | README do portal, seção **Estrutura de pastas** (`app/dashboard/<modulo>/`); cartilha, guia do programador passo 1 (`starter-modulo/app/dashboard/exemplo/index.html`). |
| `components/dashboard/visitas/dados.js` | Dados do módulo: status 01–11, mensagens V01–V15, grids, botões, termos e registros de exemplo — separados das telas. | README do portal, **Como plugar um módulo** item 1 (`components/dashboard/<codigo>/dados.js`); `starter-modulo/components/dashboard/exemplo/dados.js`. |
| `components/dashboard/visitas/paginas/*.js` | Cada página registra `window.PaginasVisitas.<nome> = function(ctx){ HTML }` (registry global, sem build): `pedido`, `fichaImovel`, `grid`, `telaCorretor`, `proprietario`, `detalhes`, `recusa`, `mensagens`, `modal`. | README do portal, **Telas × regras** (`components/dashboard/<modulo>/` só desenha). |
| `components/dashboard/visitas/app.js` | Entrypoint/router: só os padrões (`LS.ui.topo`, barra, QUERO VISITAR) e a escolha da página conforme o cargo e a rota — nenhuma tela aqui. Define `LS.app`. | Cartilha, guia passo 3 (`LS.app.render` devolve HTML); `starter-modulo/app/dashboard/exemplo/app.js`. |
| `dashboard-adm/modulos/visitas.js` | Shim de compatibilidade com o catálogo da ADM; delega `grid` e `telaCorretor` às páginas. | README do portal (Estrutura: `dashboard-adm/modulos/<modulo>.js`). |
| `lib/api/visitas.js` | Regras e mudanças de status em `API.acoes`; cada mudança grava histórico (quem, quando, de qual para qual). | README do portal, **Telas × regras** e item 3 de **Como plugar um módulo**; cartilha, guia **Como implementar o GRID** passo 1; `starter-modulo/lib/api/exemplo.js`. |
| `lib/validation/visitas.js` | Definições e validação dos campos (C01 e C07); a validação comum vem de `LS.campos`. | README do portal, Estrutura (`lib/validation/<modulo>.js`) e item 2 de **Como plugar um módulo**; `starter-modulo/lib/validation/exemplo.js`. |
| `assets/js/fluxo-app.js` | Fio do protótipo: estado, `LS.acao` (cliques) e `LS.campos.ligar`. O `LS.app` agora é do router (`app.js`). | Cartilha, guia passo 4 (`LS.acao`, sem `onclick`). |
| `assets/js/fluxo-testes.js` | Registra a área `visitas` no catálogo de telas do Botão de Testes antes da cadeia de sincronia/edição/botão. | Cartilha, seção **Botão de Testes** (ordem: `versoes-testes → dados-testes → sincronia-testes → edicao-testes → botao-testes`); `home-portal-prototype/prototipo/dados-testes.js`. |
| `README.md` | Documentação do módulo, como o repo exige para cada protótipo. | README raiz do repo: "Cada pasta tem seu próprio `README.md`". |

Nenhum arquivo de mídia está nesta pasta: logos, fundo do hero e demais imagens vêm de `home-portal-prototype/public/assets/`, acessados por `LS.asset('arquivo')` ou por caminho explícito (cartilha, seção **Media Kit**).

## Ordem dos scripts (seguindo a cartilha)

1. Kit: `lib/modulos.js`, `ls-base.js`, `ls-campos.js`, `ls-cadastro.js`, `ls-api.js`, `sha256.js`, `sessao.js`, `componentes-adm.js`.
2. Módulo: `dados.js`, `lib/validation/visitas.js`, `lib/api/visitas.js`, `paginas/pedido.js`, `paginas/corretor.js`, `paginas/proprietario.js`, `paginas/mensagens.js`, `paginas/modais.js`, `app.js` (router), `dashboard-adm/modulos/visitas.js` (shim), `assets/js/fluxo-app.js`.
3. Botão de Testes: `versoes-testes.js`, `dados-testes.js`, `fluxo-testes.js`, `sincronia-testes.js`, `edicao-testes.js`, `botao-testes.js`.

CSS carregado: `styles/kit/kit.css`, `styles/home/landing.css`, `dashboard-adm/estilo-adm.css`, `prototipo/testes.css`, `prototipo/prototipo.css`. Contêineres padrão do kit: `#app`, `#modal`, `#toast`.

## Fluxo implementado

| Etapa | Tela / peça do kit |
|---|---|
| QUERO VISITAR | `hero-stage` + `btn azul grande` do kit; sem login abre modal com `LS.auth.entrar` e volta ao imóvel (passo 1.3); logado vai direto ao C01 (sem etapa intermediária) |
| C01 · Pedido de visita | duas colunas (`.duo`), campos via `LS.campos.html` + validação `C.validar` |
| V01 · Pedido enviado | `LS.modal` sobre o formulário, com botão OK (não é página separada) |
| Grid P2 | `ADM.grade` + `ADM.gbGrade` (`.g-acoes`, "Mais..." automático), 7 colunas do padrão: Visita, Nome comprador, Dia visita, Hora visita, Motivo, Crédito, Ações |
| C02 · Tela do corretor | 11 botões `btn`/`w100` (título e ícone, sem descrição) na coluna esquerda; `.form-top`, `.aviso` de status, cadastro C01 em duas colunas e `VOLTAR` / `ENVIAR PARA COMPRADOR` ao final — sem "etapas de cadastro", que não existem neste módulo |
| V06 · Proprietário | SIM / NÃO (`btn verde` / `btn verm-cont`); `[ SIM ] [ NÃO ]` omitidos do texto da tela; `[ VER DETALHES ]` leva à rota `detalhes/<id>` (página do pedido, só o necessário conforme LGPD) |
| C05 · Recusa, C06 · Cancelamento, C07 · Relatório | `LS.modal` com campos do kit |
| V03, V04/V05, V06, V07, V08, V09, V11, V12, V13, V14, V15 | mensagens registradas em `mensagens_padrao`; as de tela abrem em `LS.modal` com `FluxoDados.html`: variáveis preenchidas em negrito, `[placeholders]` sem dado em negrito e ações como `[ VER DETALHES ]` linkadas por `data-act` |
| Botões 8 e 9 da C02 | Cadastro completo abre a ficha do imóvel; Chaves abre peça simulada (não geram grid) |

Status 01–11 com histórico (quem, quando, de qual para qual). Campos 1 a 9 da C02 são editáveis (o corretor pode corrigir) e são gravados no registro ao clicar em ENVIAR PARA COMPRADOR, sem mexer no rascunho do C01. Regra 1: só o corretor captador opera — os botões dos outros perfis abrem "Ação bloqueada" pelo `motivo` do `gbGrade`. Tutorial é o coração do `LS.ui.topo`.

Visão por cargo no mesmo endereço: ao trocar "Ver como perfil" o `#app` recebe a visão daquele cargo sem mudar o hash — comprador vê o C01, corretor/ADM/líder veem a C02 e proprietário vê a V06. Um F5 que restaura "comprador" também troca o conteúdo no lugar, sem deixar a área de serviço aberta para quem não pode operá-la. As ações não retrocedem status, o relatório só é liberado nos status 08/10 e as respostas da V15 alimentam o grid 11-Q.

## Referências (arquivos do repo)

- `home-portal-prototype/README.md` — estrutura de pastas, **Telas × regras**, **Como plugar um módulo** e o que um PR de módulo não deve tocar.
- `home-portal-prototype/app/kit/index.html` — cartilha: **Como usar**, guia do programador, **Como implementar o GRID**, **MENU ADM**, **Botão de Testes** e **Media Kit**.
- `home-portal-prototype/app/kit/guia-rapido-devs.html` — Conventional Commits em inglês, branch e Pull Request.
- `home-portal-prototype/app/kit/termos-aceitacao.html` — checklist de aceite das etapas.
- `home-portal-prototype/starter-modulo/` — modelo de arquivos e caminhos para um módulo novo.
- `home-portal-prototype/prototipo/` — cadeia de scripts do Botão de Testes e `testes.css`.

## Commits

Conventional Commits, **em inglês**, uma linha (conforme `guia-rapido-devs.html` e `termos-aceitacao.html`).

## Limitações

- Protótipo acoplado ao `home-portal-prototype` por causa dos caminhos `../../../../home-portal-prototype/...`: publicar só esta pasta não funciona — é preciso servir/publicar a raiz do repositório.
- Autenticação, WhatsApp, e-mail e Maps são simulados; nenhuma chave ou dado real está no código.
- A sincronização do Botão de Testes usa a API do `home-portal-prototype` (`api/testes`, resolvida a partir de `LS.raiz`). Para um deploy isolado, seria preciso registrar a área `visitas` no catálogo daquela API.
- A rotina automatizada que cria um pedido e percorre os 12 passos (seção "Botão de Teste Padrão" do script) não foi implementada: o protótipo usa o Botão de Testes padrão de anotações do gestor.
