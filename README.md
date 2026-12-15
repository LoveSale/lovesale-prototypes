# lovesale-prototypes — protótipos estáticos de referência visual

Repositório só de referência: protótipos estáticos (HTML + CSS + JS puro, sem build) usados para validar o visual e o fluxo das telas antes de qualquer implementação real no `Frontend-Lovesale`. Cada pasta é publicada como seu próprio projeto na Vercel — este repositório é apenas o código-fonte deles, não um app único.

## Estrutura

```
lovesale-prototypes/
├── portal-prototype/       # tela inicial do portal + módulos de exemplo (lovesale-portal-prototype.vercel.app)
├── gestor-prototype/       # dashboard do gestor/ADM (lovesale-gestor-prototype.vercel.app)
└── home-portal-prototype/  # home institucional, Dashboard ADM, 7 cadastros, Lojas Comerciais,
                            # Visita ao Imóvel e Design Kit (Poppins) — lovesale-home-portal-prototype.vercel.app
```

Cada pasta tem seu próprio `README.md` com os detalhes de como funciona, estrutura interna e como rodar/publicar.

## Para quem for integrar um módulo novo

O padrão "Botão de Testes" (ver `README.md` de cada protótipo, seção "Como funciona") é o que deve aparecer em toda tela nova do produto real. Use o código de `app.js` (funções `renderTestesBotao`, `renderTestesMenu`, `renderTestesPainel`, `criarTeste`, `editarTexto`, `alternarConcluido`, `apagarTeste`) e de `estilo.css` (classes `.testes-*`) como referência de implementação ao portar para o `Frontend-Lovesale`.
