# Módulo Visita ao Imóvel — guia para agentes e desenvolvedores

Este diretório é um **módulo autocontido** do protótipo Home/ADM da Love Sale.
Ele roda sozinho em `index.html`, usa o Design Kit do projeto e não depende de
build, framework, servidor de aplicação nem variáveis de ambiente.

> Regra de ouro: **tudo que é específico de visitas fica aqui**. Se precisa de
> algo genérico (botão, campo, carta de mensagem, selo, grade), use o kit.

---

## 1. Como rodar e testar

```bash
cd home-portal-prototype
npm run serve -- --port 8000     # sobe o site estático em http://127.0.0.1:8000
npm test                          # suíte completa (tests/*.test.cjs)
npm run verify                    # gate de dev (lint/checagens do kit)
```

- URL do módulo: `http://127.0.0.1:8000/app/dashboard/visitas/index.html`
- Base pública (Vercel): `https://lovesale-home-portal-prototype.vercel.app/app/dashboard/visitas/index.html`
- Demo: `armando@lovesale.com` / `amor121212` (tela "Entrar para pedir a visita").

O `vercel.json` declara `framework: null`, `buildCommand: ""` e
`outputDirectory: "."`: **emular a produção é só servir arquivos estáticos**.
O script `scripts/serve-local.mjs` já replica os headers do `vercel.json`, então
o que você vê localmente é o que vai para o Vercel. Trabalhe local, acumule
mudanças e só faça push/squash quando estiver validado.

### Branch
Trabalhe em `modulo/visitas`. Não publicar na `main` sem confirmação; o fluxo
acordado é **squash merge no final**. Ao integrar mudanças de outros devs, use
merge (nunca force).

---

## 2. Arquitetura (ordem de carregamento em `index.html`)

O kit carrega **antes** do módulo. Essa ordem importa: os scripts do módulo
podem chamar `LS.*` e registrar listeners que rodam depois dos do kit.

### Kit (fora da pasta)
| Arquivo | Para que serve |
|---|---|
| `lib/modulos.js` | Catálogo de módulos/navegação. |
| `lib/kit/ls-base.js` | `LS.esc`, `LS.dig`, `LS.mascara`, `LS.valido`, `LS.toast`, `LS.mensagem`, ações da grade e o "Mais...". |
| `lib/kit/ls-campos.js` | `LS.campos`: render de campos (`C.html`), validação (`C.validar`) e o handler global de `input` que aplica máscaras. |
| `lib/kit/ls-cadastro.js` | `LS.ui.topo`, `LS.ui.selo`, tutorial, cartões. |
| `lib/kit/ls-api.js` | `LS.criarApi` (localStorage com namespace), `registrarMensagem`. |
| `lib/baloes-textos.js` | Textos editáveis dos balões por área (`body[data-testes="visitas"]`). |
| `lib/kit/ls-baloes.js` | Liga `data-balao` aos textos. |
| `lib/auth/*` | Sessão de demonstração (`armando@lovesale.com`). |
| `dashboard-adm/componentes-adm.js` | `ADM.grade`: monta o grid com `.gpad > .gpad-t + table.gadv`. |
| `prototipo/*` | Menu Testes, sincronização entre abas, edição de balões. |

### Módulo (dentro da pasta) — organizado por domínio

| Pasta | Arquivo | Responsabilidade |
|---|---|---|
| `dados/records/` | `maps.js` | **Fonte única** de status, opções de formulário e data de teste. Carregado primeiro. |
| `dados/records/` | `dados.js` | Dados puros: `STATUS`, `IMOVEL`, `MENSAGENS`, `GRIDS`, `SEED`. |
| `dados/` | `repositorio.js` | Acesso ao localStorage. Uma única operação de restauração: `RepoPedidos.resetar()`. |
| `infra/` | `botoes.js` | **Catálogo único** de ações/botões e regras de disponibilidade por perfil/status. |
| `infra/` | `regras.js` | **Fonte única** das regrinhas do módulo: `erroData`, `horarioPassado`, `erroHoras`, `visitaAindaNaoAconteceu` e helpers de caret (`ajusteCaret`, `digitosAte`, `posAposDigito`, `definirCaret`). |
| `infra/` | `validacao.js` | Definições dos campos do pedido/relatório/extras via `LS.campos.definir`; consome `regras.js`. |
| `infra/` | `api.js` | Regras de negócio e transições de status. Toda mudança passa por `ApiVisitas.acoes`. |
| `infra/` | `app.js` | Router `LS.app`: `render(rota)` / `tela()`, títulos e barra de atalhos (sem selo de versão). |
| `infra/` | `estado.js` | **Estado do fio**: `formState`, `formRelatorio`, `formStateVisita`, perfil, mensagens; correção do caret e validação da data/horários (blur + debounce). |
| `infra/` | `acoes.js` | Liga `data-act` → `ApiVisitas.acoes` → mensagem/navegação. |
| `infra/` | `adm-visitas.js` | Integração com a ADM. |
| `fluxo/` | `pedido.js` | C01 — formulário de pedido (raiz, sem hash). |
| `fluxo/` | `pedidos.js` | Grid P2 — `#/pedidos` (e alias `#/corretor`). |
| `fluxo/` | `visita.js` | Tela de visitação — `#/visita/V-XXXX` (alias `#/detalhes`, `#/proprietario`). |
| `fluxo/` | `cancelamento.js` | Tela de cancelamento com motivo — `#/cancelamento/V-XXXX`. |
| `ui/` | `mensagens.js` | `#/mensagens` — histórico e padrões V01–V13. |
| `ui/` | `modais.js` | Configuração dos modais (Zap, Maps, resultado, similares). |
| `ui/` | `perfil.js` | Cargo derivado da conta logada ("Quem sou eu"), sem seletor nem `?perfil=`. |

**Busca em tempo real (`fluxo/pedidos.js` + `infra/estado.js`):** o grid de
pedidos usa o campo `data-gbusca` do kit (`ADM.grade` com `buscaAbaixo: true`).
`ADM.ligarBusca` filtra a cada tecla digitada (por nome, status, data, hora,
motivo, crédito ou código) e redesenha sem perder o foco/caret; o termo fica em
`FluxoApp.buscaPedidos`.

**Regra de ouro sobre CSS: o módulo não tem CSS local nem CSS inline.** Tudo
usa classes do kit (`.btn`, `.gb`, `.tool3d`, `.ficha`, `.info`, `.selo`,
`.lsm-carta`, `.inp`, `.inp-trav`). Se faltar um ajuste visual, ele vai para o
kit — não se cria `perfil.css`, `botoes.css`, `links.css` etc. daqui.

**Fundo:** o `body` do kit (`base.css`) já define `background: var(--ls-fundo)`.
O módulo **não carrega `landing.css`** (folha da Home), seguindo o guia do
programador do kit: só `kit.css`, `estilo-adm.css` e `testes.css`. Por isso não
há dois tons de fundo, nenhuma alteração no kit e nenhum CSS local. Os cartões
brancos seguem com `var(--ls-branco)`.

Os botões da C02 usam `.btn grande w100 contorno` do kit (`botoes.css` +
`base.css`), com ícone e texto lado a lado — **não** `.tool3d`, que é peça da
Home e fica só no `landing.css`.

**Data do pedido:** a regra fica em `infra/validacao.js` (`erroData`) e é
reusada por `estado.js` (feedback no campo) e `api.js` (envio). Data válida é
**posterior a hoje** — hoje e datas passadas são recusadas; datas impossíveis
também. No campo, o erro aparece ao parar de digitar (debounce de 400 ms) e ao
perder o foco (`focusout`). A máscara do kit joga o caret para o fim ao trocar
`el.value`; `estado.js` registra `beforeinput`/`input` para recolocá-lo: ao
**digitar**, avança um algarismo; ao **backspace**, recua uma posição lógica
(inclusive sobre uma barra); ao **Delete**, mantém a posição.

---

## 3. Rotas e telas

| Rota | Tela | `LS.app.tela().id` |
|---|---|---|
| (sem hash) | C01 · Pedido de visita | `pedido` |
| `#/pedidos` | Grid P2 · Pedidos de visitas | `pedidos` |
| `#/corretor` | alias de `#/pedidos` | `pedidos` |
| `#/visita/V-0005` | Visita ao imóvel | `visita` |
| `#/detalhes/V-0005`, `#/proprietario/V-0005` | aliases de `#/visita` | `visita` |
| `#/cancelamento/V-0005` | Cancelamento | `cancelamento` |
| `#/meus-pedidos` | Grid só dos pedidos do usuário logado | `pedidos` |
| `#/avaliar/V-0005` | Avaliação da visita (corretor, só após confirmada e realizada + data/hora) | `avaliar` |
| `#/mensagens` | Mensagens padrão | `mensagens` |

`#/pedido` não é tela: o formulário é a raiz. Links antigos com esse hash são
redirecionados para a raiz (`app.js`).

O `document.title` vem de `ls-base.js`: `'Love Sale · ' + LS.app.tela().nome`.
Os nomes ficam em `NOMES` (`app.js`) e **não** incluem códigos como C01/Grid P2:
são "Pedido de visita", "Pedidos de visitas", "Visita ao imóvel", "Cancelamento da
visita", "Avaliar visita" e "Mensagens".

---

## 4. Status e fluxo (5 estados)

Fonte: `records/maps.js` → `STATUS`, reutilizado por `dados.js`.

| # | Nome | Classe do selo | Significado |
|---|---|---|---|
| 1 | Pedido pendente | `s-amarelo` | Pedido enviado ao corretor **e** ao proprietário ao mesmo tempo. No grid, para corretor/proprietário/ADM/líder, o selo detalha "AGUARDANDO CORRETOR" ou "AGUARDANDO PROPRIETÁRIO" quando só um confirmou; o comprador vê "PEDIDO PENDENTE". |
| 2 | Visita confirmada | `s-verde` | Corretor **e** proprietário confirmaram. |
| 3 | Visita realizada | `s-azul` | Corretor finalizou a visita. |
| 4 | Pedido cancelado | `s-vermelho` | Alguém cancelou ainda no pedido pendente. |
| 5 | Visita cancelada | `s-vermelho` | Alguém cancelou depois de confirmada. |

### Regras (`api.js`)
- `pedido(d)` valida data/horário/pessoas, cria registro no status 1 e envia
  **duas V02** (corretor e proprietário).
- `confirmar(id, quem)`: corretor e proprietário confirmam; grava
  `confirmadoCorretor` / `confirmadoProprietario`. **Só quando os dois
  confirmam** muda para 2 e envia V08 ao corretor e ao comprador + V09 a todos.
- `cancelarPedido(id, motivo, quem)`: no status 1 → 4. Grava `cancelamentoMotivo` e
  `canceladoPor`.
- `cancelar(id, motivo, quem)`: no status 2 → 5. Grava `cancelamentoMotivo` e
  `canceladoPor`.
- `finalizar(id)`: 2 → 3, envia V09. Do corretor na visita confirmada: ele
  avisa que a visita foi realizada. Não é atalho do modal C07.
- `relatorio(id, dados)`: **C07 · Avaliar visita**, do comprador em todo pedido.
  No status 2 finaliza (→ 3, V09) e grava `relatorioComprador`; no 3 só grava
  as respostas; antes da confirmação avisa e não faz nada. Envia V12. Depois
  do envio marca `resultadoCompradorEnviado` e o botão some do pedido (sem
  reenvio). O modal não tem mais botão "Finalizar visita" no rodapé.
- `maps(id, destinatarios)` e `credito(id)` registram mensagens sem mudar status
  (exceto a marcação de `analiseCredito`). `credito` não tem bloqueio por status:
  funciona inclusive em pedido cancelado.

**Cancelamento:** todo cancelamento usa o mesmo botão "Cancelar Pedido" e a
mesma página `#/cancelamento/V-XXXX`. Não existe mais "recusa": no pedido
pendente (01 → 04) ou na visita confirmada (02 → 05), o registro sempre traz
**motivo e quem enviou**.

---

## 5. Perfis ("Se não pode, não vê")

Perfis em `perfil.js`: `comprador`, `corretor`, `lider`, `proprietario`, `adm`.

- Não há mais seletor "Ver como" nem `?perfil=`: o cargo vem da conta logada
  ("Quem sou eu"), lida em `ui/perfil.js`; sem sessão, assume comprador.
- **ADM e líder**: só leitura. Veem o grid, a C02 e os quatro botões padrão;
  nenhum botão de operação. Na C02, o formulário aparece em coluna única e os
  campos usam `.inp-trav`.
- **Corretor e proprietário**: confirmam no pedido pendente; cancelam no pendente ou confirmado. O corretor envia crédito/chaves.
- **Comprador**: pede a visita, vê "Imóveis similares" (V13) e avalia a visita
  pelo C07 ("Avaliar visita") em todo pedido; o envio finaliza a visita e o
  botão some.
- O botão AUTORIZAR não existe mais: `CONFIRMAR` dos dois substitui a autorização.

---

## 6. Botões (`botoes.js`)

### Catálogo
| Ação | `data-act` | Rótulo | O que faz |
|---|---|---|---|
| `pedido` | `fluxo-abrir-visita` | Abrir | Abre a tela de visitação do pedido. |
| `imovel` | `fluxo-abrir-imovel` | Imóvel | Abre a página do imóvel (em construção no protótipo: mostra aviso). |
| `maps` | `fluxo-abrir-maps` | Maps | Abre o Google Maps em nova aba e mostra a carta V03, **para qualquer perfil**. |
| `zap` | `fluxo-modal-zap` | Contato | Abre o modal com Vendedor captador, Corretor Vendas, Líder e Proprietário; leva ao perfil do usuário (contatos) e mostra V15. |
| `confirmar` | `fluxo-confirmar` | Confirmar visitação | Registra a confirmação de quem clicou. |
| `cancelarPedido` | `fluxo-cancelar` | Cancelar Pedido | Único botão de cancelamento, sempre presente; só navega a `#/cancelamento`, onde a página valida o status. |
| `credito` | `fluxo-credito` | Análise de crédito | Do corretor em **todos** os status de pedido (inclusive cancelado); envia V04 (ou lembra com V05). |
| `chaves` | `fluxo-chaves` | Chaves | Do corretor em **todos** os status; mostra carta V14 (módulo simulado). |
| `resultado` | `fluxo-avaliar-visita` | Avaliar visita | Do corretor, em todo pedido; navega a `#/avaliar/V-XXXX`, que só libera após status 3. O botão FINALIZAR da C02 realiza (2→3, V09) antes de liberar. |
| `similares` | `fluxo-modal-similares` | Imóveis similares | Sugestão para o comprador (V13), sem mudar status. |

### Ordem (contrato)
1. **Pedido → Imóvel.**
2. **Confirmar e Cancelar Pedido logo após Imóvel** (corretor e proprietário).
3. Maps → Contato.
4. Ações específicas (crédito, chaves, avaliar, similares).

O grid usa o token `--ls-acoes-max` do kit (sem override local). Confira:
nome do comprador legível, sem barra horizontal e sem botões cortados. Se os
botões caírem no "Mais...", a correção vai no kit — não se cria CSS no módulo.

**Regra dos botões de estado/ação única (contrato do módulo):** todo botão que
altera estado ou executa uma ação que só acontece uma vez (ou poucas) **fica
sempre presente** no perfil correto, **em qualquer status**, mesmo depois de
executado. Depois
do uso ele recebe a marca do kit `.gb.feito`. Um novo clique **não é silencioso**:
a API devolve o motivo e o módulo abre uma carta padrão (`LS.mensagem`) com
título "AÇÃO NÃO POSSÍVEL" e o texto do erro. Aplicam-se: Confirmar,
Cancelar Pedido, Cancelar visita, Avaliar visita e Enviar para comprador. **Não** se aplica a ações não
únicas (Análise de crédito, Chaves, Maps), que podem ser repetidas.

**Regra global de mensagem padrão:** todo botão de ação ou submissão de
formulário mostra uma carta do kit (`LS.mensagem` → `.lsm-carta`) explicando o
que aconteceu e o que pode acontecer a seguir — inclusive erros de validação e
sem permissão. Mensagens novas criadas para isso: **V14** (Chaves) e **V15**
(Contato / perfil aberto), listadas na seção 7.

**Pontos de entrada (todos por cargo, sem pop-up):** `LS.visitasBotoes()`
(`lib/kit/ls-cadastro.js`) gera os botões direto: **Novo Pedido** (todo usuário),
**Meus pedidos** (`#/meus-pedidos`) e **Grid de Pedidos** (**só ADM, líder e
corretores**). No setor `visitas-de-imoveis` da ADM
(`dashboard-adm/modulos-adm.js`) os três aparecem como cards direto (sem o
antigo link de Testes); na rotina, "Visitas do dia" abre o módulo direto; na
grade de compradores, `LS.visitasBotoes()` mostra os botões do cargo. Sem
`?perfil=`: o cargo vem da sessão logada (na ADM, sempre `adm`).

**Validação nas páginas (botões que navegam):** o botão de cancelamento só leva a
`#/cancelamento`. Quem verifica se a ação é possível é a **página de destino**: nos
status 3/4/5 ela mostra a carta "Ação não possível" com o motivo e um botão
**Voltar** no rodapé (`fluxo/cancelamento.js`), sem formulário de envio.

A C02 (tela de visitação) mostra o formulário completo em coluna única. No
rodapé, para o corretor, há **ENVIAR PARA COMPRADOR** e **FINALIZAR** (este
leva a `#/avaliar/V-XXXX`, cujo envio finaliza a visita). No topo do formulário
vêm "Quantas pessoas irão na visita?" e "Estarei visitando o imóvel com estas
pessoas", antes de data/horário.

### Barra de controles (abaixo do cabeçalho, em TODA página)

Logo **abaixo do título "Visita de Imóveis"** (dentro de `barra()`, antes dos
atalhos do portal), `infra/app.js` renderiza sempre: **Grid de pedidos**
(`visitas-ir-pedidos`) e **Novo Pedido** (`visitas-ir-formulario`). Eles só
navegam, sem alterar o cargo — a conta logada define o perfil. A antiga
pilha flutuante (`.pt-pilha`) foi removida.

**Voltar** (`visitas-voltar`, em `infra/acoes.js`): o link do topo sempre diz
apenas "Voltar" (nunca "Voltar para home"). O helper dá `history.back()` quando
há página anterior externa ao módulo; se não há histórico ou a anterior é o
`index.html` do próprio módulo, limpa os rascunhos (`FluxoApp.limparRascunhos`)
e abre o grid, para não ficar com as últimas respostas. "Novo Pedido" também
limpa os rascunhos.

### Modal Contato (.antigo Zap)
Botão do grid rotulado **Contato**; balão fala em abrir o **perfil do usuário**
(onde ficam os contatos), sem WhatsApp. O modal tem quatro botões: **Vendedor
captador**, **Corretor Vendas**, **Líder** e **Proprietário**. Não há botão "Fechar": o ✕ do cabeçalho
serve para isso. Os links abrem em nova aba:

- **Corretor Vendas** → `dashboard-adm/index.html#/corretores/ficha/CRT-0001`
- **Líder** → `dashboard-adm/index.html#/lideres/ficha/LID-0001`
- **Proprietário** → `app/dashboard/lojas/index.html#/imovel/LJ-0101/proprietarios`

Todos mostram a carta **V15**; o botão do próprio perfil usa `contorno` e
apenas explica que você já está nele.

---

## 7. Mensagens padrão (`dados.js` → `MENSAGENS`)

V01 a V13 do script (com V06 e V10 fora do código) **mais V14 e V15, criadas
neste módulo** para a regra de carta padrão em todo botão. As mensagens usam a
carta do kit (`LS.mensagem` → `.lsm-carta`) com título, texto, código e rodapé.

| Cód | Uso típico |
|---|---|
| V01 | Pedido enviado ao comprador / dados enviados a ele. |
| V02 | Novo pedido — enviado ao corretor **e** ao proprietário. |
| V03 | Localização/Maps. |
| V04 · V05 | Link de análise de crédito e lembrete. |
| V07 | Cancelamento do pedido (motivo + quem). |
| V08 | Visita aprovada — ao corretor e ao comprador. |
| V09 | Confirmação/visita realizada a todos. |
| V11 | Cancelamento da visita (motivo + quem). |
| V12 | Relatório enviado. |
| V13 | Imóveis similares ao comprador. |
| **V14** | **Criada aqui**: Chaves do imóvel (módulo simulado; no sistema, mostra o local das chaves e combina a retirada). |
| **V15** | **Criada aqui**: Perfil aberto em outra aba (Contato → Corretor Vendas, Líder ou Proprietário). |

Ao registrar via `ApiVisitas.registrar`, o texto passa por `FluxoDados.mensagem`
e variáveis como `[imovel]`, `[dia]`, `[hora]` são preenchidas.

---

## 8. Formulário e validação

- Campos definidos em `infra/validacao.js` com `LS.campos.definir`.
- Data é campo `texto` com `mask: "data"` (`dd/mm/aaaa`) — **o kit não tem
  `type="date"`**. O valor padrão é **o próximo dia** (`infra/estado.js`).
- O handler global do kit (`ls-campos.js`) aplica máscara com `el.value = novo`,
  o que move o caret. `infra/estado.js` registra `beforeinput`/`input` extras
  para **preservar o ponteiro** após a barra inserida.
- `erroData` aceita **hoje e datas futuras**; datas passadas e impossíveis são
  rejeitadas. Usada no campo, no envio e no feedback ao parar de digitar/sair.
- `erroHoras`: quando a data é **hoje**, horários iguais ou anteriores ao agora
  são rejeitados — ao selecionar a chip (`infra/estado.js`) e no envio
  (`api.js` → `pedido`). Em datas futuras qualquer horário da lista serve.
- **"Outro"** é uma opção do `multi` de horários (até 3), junto com `17:00`. O
  campo `horaOutro` fica **sempre visível ao lado das opções** (`.linha`), como
  **texto livre sem máscara**, e só é **obrigatório** quando "Outro" está
  marcado. No envio, "Outro" é substituído pelo texto digitado.
- No formulário de pedido (C01), "Quantas pessoas irão na visita?" e
  "Estarei visitando o imóvel com estas pessoas" vêm **no topo**, antes da
  data e dos horários.
- Horários: `tipo: "multi"` com `max: 3`, gravados como array e exibidos
  juntos com " · ".
- O campo `maps` tem o rótulo "Gostaria de receber o local no maps?".
- **Enviar pedido leva ao grid `#/pedidos`** (não à tela de visitação).
- **Todos os formulários e exibições de respostas são de coluna única**
  (`.campos`, sem `.ficha`/seções/`.campos.tres`): pedido (C01), visitação
  (C02), cancelamento e avaliação. O formulário de avaliação mora em `#/avaliar/V-XXXX`
  (`fluxo/avaliar.js`): só do corretor, **depois de confirmada e realizada (status 3)** e da
data/hora da visita (último horário); o envio grava `relatorioCorretor` e V12. O retorno ao grid acontece **só ao
  fechar a carta** V12; reenvio é permitido **apenas se alguma resposta mudou**
  (caso contrário, carta "A avaliação já foi enviada e nada foi alterado").
- **Ordem do formulário de avaliação** (todos os textos deixam o cargo explícito):
  preço do corretor → o que o comprador mais gostou → o que o comprador não
  gostou → interesse do comprador → se o comprador esteve na visita → nota final
  do imóvel para o corretor → nota final para aparência para o corretor →
  **campos de texto livre no final** (sugestão de valor e pendências).
  **Trava**: não é permitido marcar a mesma opção em "o que mais gostou" e "o
  que não gostou" (`V.validarRelatorio`).
- Motivos, crédito e qualidade usam `chips`; `maps` é booleano.

---

## 9. Dados de teste e limpeza

- `dados/records/maps.js` → `dataTeste` (base das datas do SEED) e `opcoes`.
- `dados/records/dados.js` → `SEED` (16 registros cobrindo os 5 status; vários
  confirmados em data/hora passada para testar `#/avaliar` e vários pendentes)
  e `IMOVEL` (endereço e
  URL do Google Maps usada pelo botão Maps).
- Namespace do localStorage: `ls-visitas-v1:`; chave de cadastros:
  `ls-visitas-v1:cadastros`.
- Abas diferentes sincronizam via evento `storage`.
- **Limpeza manual**, no console do navegador:
  ```js
  RepoPedidos.resetar()
  ```
  Inspecionar chaves:
  ```js
  Object.keys(localStorage).filter(k => k.startsWith('ls-visitas-v1'))
  ```
  **Reset automático silencioso a cada 6 horas** (`dados/repositorio.js`): um
  `setInterval` de 6h chama `resetar()`; o timestamp fica em
  `ls-visitas-reset-ts` (fora do namespace do módulo), então se a aba ficou
  fechada mais de 6h o reset ocorre ao reabrir. Vale por navegador/aba.

---

## 10. Convenções e armadilhas

- **Não modifique `home-portal-prototype/README.md`.**
- Um botão novo: adicione em `ACAO` (`infra/botoes.js`), defina em `ui/modais.js`
  se abrir modal, ligue o `data-act` em `infra/acoes.js`, a regra em `infra/api.js`
  e o texto do balão em `lib/baloes-textos.js` (área `visitas`). Atualize os testes.
- `ADM.grade` sempre gera `.gpad > .gpad-t + table.gadv`. A faixa `.gpad-t`
  ("GRID PADRÃO LOVE SALE") aparece — o módulo não tem CSS local para escondê-la.
- Não use `ADM.gbGrade`: o kit marca botões com `.gb.feito` e confunde cliques.
  Os botões do grid são gerados diretamente em `fluxo/pedidos.js`.
- Todos os `data-act` de botões do grid e da C02 devem ter `data-balao`.
- Sem CSS inline (`style=`/`onclick=`) — os testes verificam isso.
- Sem títulos `.sec-t` redundantes no formulário e sem botão "Voltar" interno
  (só o do topo).
- Nome do comprador na tabela: sem código de pedido/imóvel.
- Ao mexer em status, atualize **todos**: `dados/records/maps.js`, fallback em
  `dados/records/dados.js`, `infra/api.js`, `infra/botoes.js`, SEED e
  `tests/visitas.test.cjs`.

---

## 11. Checklist antes de integrar

```bash
cd home-portal-prototype
npm test                 # suíte completa
npm run verify           # gate sem erros
npm run serve -- --port 8000
# conferir no navegador: ordem dos botões, Contato, Maps, cancelamento
```

Só então fazer `git add -A`, commit na `modulo/visitas` e, com autorização,
squash merge na `main`. Nunca forçar push.
