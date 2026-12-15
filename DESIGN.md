---
name: Compêndio 5e
description: Mesa de D&D 5e (2014) em pt-BR. Azul discreto sobre azul-grafite, ações comuns neutras.
colors:
  grafite-fundo: "#141D27"
  grafite-painel: "#202C39"
  grafite-hover: "#293848"
  linha: "#2D3B4B"
  azul-acao: "#3B82F6"
  azul-texto: "#6BA4FF"
  texto: "#E7EBF2"
  texto-secundario: "#AAB6C5"
  texto-apagado: "#8C9AAB"
  texto-sobre-azul: "#0B1620"
  perigo: "#F08A8A"
  vida-alta: "#3fa45b"
  vida-media: "#d6a92f"
  vida-baixa: "#d9534f"
  claro-fundo: "#F3F4F7"
  claro-painel: "#FFFFFF"
  claro-azul: "#1D4ED8"
  claro-texto: "#1A2230"
  claro-perigo: "#B42318"
typography:
  titulo-pagina:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "26px"
    fontWeight: 650
  titulo-secao:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 650
  titulo-janela:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 650
  corpo:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  corpo-compacto:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  rotulo:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  sobretitulo:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    letterSpacing: "0.12em"
  numero-ficha:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    fontFeature: "tnum"
  leitura-documento:
    fontFamily: "Georgia, Times New Roman, serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.65
rounded:
  pequeno: "6px"
  botao: "7px"
  campo: "8px"
  cartao: "10px"
  janela: "12px"
  pilula: "999px"
spacing:
  1: "2px"
  2: "4px"
  3: "6px"
  4: "8px"
  5: "10px"
  6: "12px"
  7: "16px"
  recuo-painel: "clamp(8px, 2.8%, 24px)"
components:
  botao-primario:
    backgroundColor: "{colors.azul-acao}"
    textColor: "{colors.texto-sobre-azul}"
    typography: "{typography.corpo}"
    rounded: "{rounded.botao}"
    padding: "6px 12px"
    height: "34px"
  botao-secundario:
    backgroundColor: "{colors.grafite-painel}"
    textColor: "{colors.texto}"
    typography: "{typography.corpo}"
    rounded: "{rounded.botao}"
    padding: "6px 12px"
    height: "34px"
  botao-secundario-perigo:
    backgroundColor: "{colors.grafite-painel}"
    textColor: "{colors.perigo}"
    rounded: "{rounded.botao}"
    padding: "6px 12px"
    height: "34px"
  botao-link:
    textColor: "{colors.azul-texto}"
    padding: "2px 0"
  botao-icone:
    textColor: "{colors.texto-secundario}"
    rounded: "{rounded.botao}"
    size: "32px"
  gatilho-menu-acoes:
    backgroundColor: "{colors.grafite-painel}"
    textColor: "{colors.texto}"
    rounded: "{rounded.botao}"
    size: "30px"
  campo:
    backgroundColor: "{colors.grafite-fundo}"
    textColor: "{colors.texto}"
    rounded: "{rounded.campo}"
    padding: "7px 10px"
    height: "36px"
  cartao:
    backgroundColor: "{colors.grafite-painel}"
    textColor: "{colors.texto}"
    rounded: "{rounded.cartao}"
    padding: "12px 14px"
  janela:
    backgroundColor: "{colors.grafite-painel}"
    textColor: "{colors.texto}"
    rounded: "{rounded.janela}"
    padding: "14px 16px 16px"
  aviso:
    backgroundColor: "{colors.grafite-painel}"
    textColor: "{colors.texto}"
    rounded: "{rounded.botao}"
    padding: "10px 12px"
  selo:
    textColor: "{colors.texto-secundario}"
    rounded: "{rounded.pilula}"
    padding: "2px 7px"
---

# Design System: Compêndio 5e

<!-- Fonte da verdade dos valores: src/style.css (:root e :root[data-tema="claro"]), src/ui/ui.css e os componentes de src/ui/. Este arquivo descreve o visual ATUAL; ao mudar um token no CSS, atualize aqui. -->

## Overview

**Creative North Star: "A Mesa Organizada"**

O Compêndio é uma ferramenta de mesa, não uma vitrine. O mestre consulta e age durante a sessão com vários painéis abertos; os jogadores olham a própria ficha no celular entre uma rolagem e outra. O visual existe para sumir: azul-grafite escuro, um único azul de ação, texto claro com contraste AA e quase nenhuma decoração. O que chama atenção é o que precisa de decisão agora (a ação principal, o turno atual, a vida baixa).

Densidade de ferramenta de trabalho: texto de 12 a 14px, espaçamentos curtos (4 a 12px), cartões com borda fina em vez de sombra. A identidade de D&D vem do conteúdo (fichas, atributos, criaturas), não de pergaminho, ouro ou fontes medievais na interface. A única exceção é o leitor de documentos (`.documento-pergaminho`), que usa serifa para leitura longa.

**Key Characteristics:**
- Um tema escuro padrão e um tema claro com as mesmas variáveis CSS; nenhum valor de cor solto nos componentes.
- Uma ação primária azul por área; todo o resto é neutro (secundário, link ou ícone).
- Bordas de 1px na cor `linha` separam superfícies; sombra só em camadas flutuantes (menus e janelas).
- Mesmo vocabulário de botões em todas as telas, no computador e no celular.

## Colors

Paleta fria e contida: três tons de grafite para camadas, um azul para ação e foco, e cores de estado só onde há estado.

### Primary
- **Azul de ação** (#3B82F6; claro #1D4ED8): fundo do botão primário, foco (`outline 2px`), item de navegação selecionado (fundo `accent-soft`, rgba(59,130,246,.16)), divisor ativo das abas.
- **Azul de texto** (#6BA4FF; claro #1D4ED8): links e textos azuis sobre fundo escuro, com contraste AA. Nunca use #3B82F6 como cor de texto no tema escuro.

### Neutral
- **Grafite fundo** (#141D27; claro #F3F4F7): fundo da área de trabalho e dos campos.
- **Grafite painel** (#202C39; claro #FFFFFF): menu lateral, cartões, janelas, botões secundários.
- **Grafite hover** (#293848; claro #E9EDF3): fundo ao passar o mouse em itens de lista e menus.
- **Linha** (#2D3B4B; claro #D3D9E2): todas as bordas e divisórias.
- **Texto** (#E7EBF2), **Texto secundário** (#AAB6C5), **Texto apagado** (#8C9AAB): conteúdo, descrições e rótulos, sobretítulos e desabilitados.

### Estado
- **Perigo** (#F08A8A; claro #B42318): ações destrutivas e erros (`.notice.err`, `.btn-secondary.danger`, `.perigo` em menus).
- **Vida** alta #3fa45b, média #d6a92f, baixa #d9534f: só na barra de vida e indicadores de PV.

### Named Rules
**The Uma Variável Rule.** Toda cor sai de uma variável de `:root` (`--bg`, `--panel`, `--hover`, `--line`, `--accent`, `--accent-text`, `--text`, `--text-2`, `--muted`, `--danger`, `--vida-*`). Hex solto em componente quebra o tema claro.

**The Azul Tem Dono Rule.** Azul preenchido é exclusivo da ação principal da área. Confirmações, avisos e seleções usam borda ou faixa interna azul (`inset 3px 0 0 var(--accent)`), nunca fundo azul cheio.

## Typography

**Fonte da interface:** Inter, com fallback `system-ui, -apple-system, "Segoe UI", sans-serif`. Sem `font-synthesis`. Números de ficha e contadores usam `font-variant-numeric: tabular-nums`.
**Fonte de leitura:** Georgia (serifa), só no leitor de documentos.

### Hierarchy
- **Título de página** (650, 26px; 22px no celular): `.content h1`, um por página.
- **Título de janela** (650, 16px): `.modal-topo h2`, `.dlg h2`.
- **Título de seção** (650, 15px): `h2` de seções e blocos da ficha.
- **Corpo** (400, 14px): campos, texto de janelas e formulários.
- **Corpo compacto** (400, 13px): listas, menus, avisos, botões-link.
- **Rótulo** (400, 12px, `texto-secundario`): rótulos de campo acima do controle.
- **Sobretítulo** (400, 11px, espaçamento .12em, `texto-apagado`): `.eyebrow`.
- **Número de ficha** (700, 20px, tabular): valores de atributo.

Pesos em uso: 400, 600 (botão primário) e 650 (títulos, nomes). Evite 500 e 750.

## Layout

- **Computador:** menu lateral de 242px (48px recolhido) + área de trabalho com grupos/painéis. Margem interna do painel proporcional à largura do painel: `--recuo: clamp(8px, 2.8%, 24px)`.
- **Celular (≤700px):** menu inferior fixo de 64px (`--nav-h`) com ícones de 21px e cabeçalho de 45px (`--head-h`), ambos somem ao rolar para baixo. Respeite `env(safe-area-inset-*)`.
- **Ponto de quebra único da janela:** 700px (`max-width:700px` / `min-width:701px`). Dentro de painéis, prefira container queries (`@container`) pela largura do painel, não da janela.
- **Ritmo de espaçamento:** 2, 4, 6, 8, 10, 12, 16px. Dentro de um grupo de controles use 6 ou 8px; entre blocos, 10 a 12px; 16px só para separar seções. Valores fora da escala (3, 5, 7, 14px) existem por legado e não devem ser usados em código novo.
- **Largura de leitura:** textos longos até 70–78ch; formulários estreitos até 420px, largos até 720px.
- **Janelas:** só três larguras (440, 720 e 960px), definidas pelo componente `Modal`.

## Elevation & Depth

Interface plana com camadas tonais: fundo (`--bg`) → painel (`--panel`) → hover (`--hover`), separadas por borda de 1px (`--line`). Sombra só no que flutua sobre o conteúdo.

**Shadow Vocabulary:**
- `0 10px 30px rgba(0,0,0,.45)`: menu de contexto (`.ctx`).
- `0 8px 24px #0006`: menus de ações (`.menu-acoes-lista`) e flutuantes.
- Fundo de janela: `rgba(6,10,16,.72)` atrás de `.modal-caixa` (sem sombra própria).
- Indicadores internos (não são elevação): `inset 0 2px 0 var(--accent)` na aba ativa; `inset 3px 0 0 var(--accent)` em confirmação; `inset 2px 0 0 var(--accent)` no item focado do menu.

**The Borda Antes de Sombra Rule.** Cartão, campo, botão e seção nunca ganham sombra; se precisa destacar, troque a cor da borda para `--accent`.

## Shapes

Cantos suavemente arredondados, crescendo com o tamanho da superfície:
- 4–6px: itens de menu, botões de fechar, alças de arraste.
- 7px: todos os botões (primário, secundário, ícone, gatilho de menu) e avisos.
- 8px: campos, menus flutuantes, atributos da ficha.
- 10px: cartões e itens de lista clicáveis (`--raio-cartao`).
- 12px: janelas, colunas e cartões de entrada (login).
- 999px: selos e pílulas.

Bordas sempre de 1px sólida; tracejada só para "adicionar novo" e áreas vazias (`.placeholder`).

## Components

### Buttons (padrão obrigatório)
Vocabulário fechado. Todo botão novo usa **uma** destas classes ou componentes, sem redefinir tamanho, cor, borda ou raio localmente.

| Variante | Classe / componente | Quando usar | Medidas |
|---|---|---|---|
| Primário | `.btn-primary` | A ação principal da área (Salvar, Criar, Confirmar). No máximo uma por área visível. | altura mín. 34px (40px no toque), padding 6px 12px, texto 14px, raio 7px, peso 600, fundo `--accent`, texto `--on-accent` |
| Secundário | `.btn-secondary` | Qualquer outra ação com texto (Cancelar, Voltar, Adicionar, Filtrar). | mesma altura do primário: 34px (40px no toque), padding 6px 12px, texto 14px, raio 7px, fundo `--panel`, borda `--line` |
| Secundário destrutivo | `.btn-secondary.danger` | Remover/excluir. Fica à esquerda nos rodapés. | igual ao secundário, borda e texto `--danger` |
| Link | `.btn-link` | Navegação dentro do texto, "ver mais", ações terciárias. | sem fundo e sem borda, 13px, `--accent-text`, sublinha no hover |
| Ícone | `button.icon-btn` (ou `.icon` em listas densas) | Ação só com ícone, sempre com `aria-label`. | 32×32px (`.icon` 26×26px), transparente, hover com fundo `--hover` |
| Menu de ações | `MenuDeAcoes` (`.menu-acoes-gatilho`) | Agrupar ações secundárias de um item ("…"). | 30×30px, raio 7px; itens 13px, padding 8px 9px; destrutivo com `.perigo` |
| Criar | `BotaoCriar` | "+ Criar" com menu de tipos, igual em Personagens e no Compêndio. | é um `.btn-primary` com ícone 15px |
| Rodapé de formulário | `RodapeFormulario` | Remover (esquerda) · Cancelar · Salvar, em toda criação/edição. | gap 8px, alinhado à direita |
| Confirmação | `Confirmar` / `ConfirmarGlobal` | Antes de toda ação destrutiva. | Cancelar (`.btn-secondary`) + ação (`.btn-secondary.danger` se destrutiva, senão `.btn-primary`) |

Estados: hover do secundário troca a borda para `--accent`; hover do primário clareia (`brightness(1.1)`); desabilitado tem opacidade .55; foco visível `outline 2px solid var(--accent)`. Ícones lucide de 14–16px dentro de botões, 18px em botões só de ícone, com `gap` de 5–6px. Em ponteiro grosso (toque), todo botão, botão-link, ícone, gatilho de menu e caixa de seleção tem pelo menos 40px. O tamanho de texto de todos os botões e campos (14px) é definido uma vez em `src/style.css`; nenhuma tela o redefine.

### Inputs
Fundo `--bg` (mais escuro que o painel onde estão), borda `--line`, raio 8px, altura mín. 36px, padding 7px 10px, texto 14px. Rótulo em cima (12px, `--text-2`), gap 5px. Foco: contorno azul de 2px. Caixas de seleção e rádios têm sempre 18×18px e ficam ao lado do texto. Nenhum controle usa o visual nativo do navegador.

### Criar
Toda criação se chama "Criar …" (Criar encontro, Criar item, Criar anotação), é `.btn-primary` com ícone `+` e fica no canto direito do cabeçalho da página; o estado vazio repete o mesmo botão.

### Cards
Fundo `--panel`, borda 1px `--line`, raio 10px, padding 8–14px. Clicável: borda vira `--accent` no hover. Prévia de texto cortada em 2–3 linhas (`-webkit-line-clamp`).

### Navigation
Itens do menu lateral: transparente, texto `--text-2`, raio 7px, padding 11px, gap 13px. Selecionado: fundo `--accent-soft` e ícone azul. No celular viram ícones de 21px num menu inferior de 64px.

### Dialogs
`Modal` é a única janela: fundo `--panel`, borda, raio 12px, padding 14px 16px 16px, gap 12px; título 16px; botão fechar à direita; ações alinhadas à direita. Escape fecha, foco preso, foco volta a quem abriu. Em formulários longos no computador, as ações ficam fixas no rodapé.

### Notices and Badges
`.notice`: caixa de 13px com borda; `.err` em `--danger`; `.ok` com faixa azul interna. `.badge`: pílula de 11px com borda `--line`; `.on` em azul.

### Signature Component: Consulta rápida
A consulta rápida de criatura (`src/ConsultaRapidaCriatura.tsx`, `src/consultaRapida.css`) é a referência de acabamento do app: largura de até 430px, texto de 14px, nome em 16px, números em caixas de borda fina (raio 8px, padding 4px 8px) com rótulo de 11px em maiúsculas (`--muted`, espaçamento .03em) e valor em negrito tabular, atributos em grade de 6 colunas, pares rótulo/valor em grade de duas colunas (8.5em + resto), gap de 10px entre blocos e 2–6px dentro deles. Nada de fundo extra, sombra ou cor: hierarquia só por tamanho, peso e `--muted`. Telas novas de consulta (painel lateral, fichas resumidas) seguem este padrão.

## Do's and Don'ts

### Do:
- **Do** usar `.btn-primary`, `.btn-secondary`, `.btn-secondary.danger`, `.btn-link`, `.icon-btn`, `MenuDeAcoes`, `BotaoCriar` e `RodapeFormulario` para toda ação nova.
- **Do** comparar a tela nova com uma vizinha (mesmo tamanho de botão, mesmo espaçamento) antes de integrar.
- **Do** usar as variáveis de cor de `:root`; testar nos temas escuro e claro.
- **Do** manter espaçamentos na escala 2/4/6/8/10/12/16px e raios 6/7/8/10/12px.
- **Do** garantir 40px de alvo de toque no celular e foco visível em todo controle.

### Don't:
- **Don't** redefinir `height`, `padding`, `font-size` ou `border-radius` de `.btn-primary`/`.btn-secondary` dentro de uma tela específica. Se faltar um tamanho, crie a variante uma vez em `src/style.css` e documente aqui.
- **Don't** criar botão com estilo próprio (classe nova com fundo, borda e raio) quando uma variante existente serve.
- **Don't** pôr dois botões primários lado a lado, nem botão azul cheio para ação secundária.
- **Don't** usar sombra em cartões, campos ou botões; nem gradientes, ouro, pergaminho ou fontes decorativas na interface.
- **Don't** usar cor hex solta, `font-weight` 500/750 ou espaçamentos fora da escala em código novo.
- **Don't** criar janela, menu ou confirmação paralela a `Modal`, `MenuDeAcoes` e `Confirmar`.
