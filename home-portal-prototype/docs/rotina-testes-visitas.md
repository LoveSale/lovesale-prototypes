# Rotina de teste · Módulo de Visitas (browser / `browse`)

Rode sempre na branch `modulo/visitas` com `npm run serve` e o plugin `browse`.
Antes de começar, resetar a base de visitas no navegador: `RepoPedidos.resetar()` (seed de 8 registros, todos com data <= hoje).

## 1. Quem sou eu: comprador
- Área de trabalho › **Nova Visitação**: botão Preencher → Enviar Pedido → carta V01 → ok → **voltar para a área de trabalho**.
- Área de trabalho › **Minhas Visitações**: ver o pedido criado, **Confirmar Comprador**, **Abrir** e **Voltar**.
- **Mensagem** (no Mais...): modal "Com quem deseja mandar mensagens?" com Vendedor, Captador, Proprietário, Líder de vendas. Em cada um, abrir o chat e enviar ao menos uma mensagem.
  - Vendedor e Captador apontam para o corretor (`CRT-0001`); Proprietário (`PR-0001`); Líder de vendas (`LID-0001`).
  - A rota do comprador usa prefixo `c/<reg>/todas-mensagens?conversa=...`.

## 2. Quem sou eu: corretor
- Área de trabalho › **Visitações**: abrir, **Confirmar Captador**, voltar.
- No **Mais...**: abrir os chats liberados (Vendedor e Captador ficam desabilitados para o próprio corretor; Proprietário e Líder de vendas liberados) e **Abrir imóvel** (abre `lojas/index.html#/imovel/LJ-0101/final` em nova aba).

## 3. Quem sou eu: proprietário
- Área de trabalho › **Visitações**: abrir, **Confirmar Proprietário**, voltar.
- No **Mais...**: **Proprietário** fica desabilitado (auto-conversa); Vendedor, Captador e Líder de vendas abrem `app/dashboard/proprietario/index.html#/todas-mensagens?conversa=...` (página mínima que reaproveita o kit), já na conversa da pessoa, com campo para escrever e enviar.

## 4. Quem sou eu: ADM
- Dashboard ADM › **Clientes e negócios › Visitas de imóveis** › **Visitações** → abre `visitas/index.html#/pedidos` e volta.
- › **Avaliações**:
  - **Visualizar Avaliação** em todas as linhas: V-0006 → "Link ainda não enviado"; V-0007 → "Ainda não foi respondido"; V-0003 → respostas.
  - **Enviar link** em V-0004 (confirmada): envia e fica `.feito` (azul).
  - Situação derivada dos dados: `Cancelada` > `Realizada` > `Link enviado` > `Confirmada` > `Pendente`.

## 5. Quem sou eu: corretor (resposta)
- Área de trabalho › **Minhas Mensagens** › **Avisos da Rede** › mensagem **AVALIAR VISITA** (cód. 0453): o texto traz o link clicável e o botão "✍ Avaliar visita".
- Clicar → `#/avaliar/V-0004` → Preencher → Enviar Avaliação → carta → ok → volta de onde veio.

## 6. Volta para ADM
- `#/avaliacoes` → V-0004 consta como **Realizada**; **Visualizar Avaliação** mostra as respostas enviadas pelo corretor.

## Correções feitas durante a rotina
- "Abrir imóvel" acrescentado ao fim das ações do grid de visitações (`#/pedidos`).
- Auto-conversa bloqueada no modal "Com quem deseja mandar mensagens?" (botão desabilitado + proteção no clique).
- Prefixo `c/<reg>/` nas URLs de mensagens do comprador.
- `pessoaDe`, `pessoas`, `ordenar`, `filtrar`, `quando`, `previa` toleram conversas vazias (sem tela em branco).
- `papelDe` e `CORES` toleram `proprietario` (fora do catálogo de cadastros).
