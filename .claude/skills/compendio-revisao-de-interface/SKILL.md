---
name: compendio-revisao-de-interface
description: Revisar ou criar interface do Compêndio 5e (React+Mantine): checklist Vercel Web Interface Guidelines + regra de reaproveitar componentes e botões existentes.
---

# Revisão de interface do Compêndio 5e

Use ao criar ou revisar telas (React 18, TS, Vite, Mantine). Saída em pt-BR, curta, agrupada por arquivo, formato `arquivo:linha - problema`. Sem preâmbulo. Arquivo sem problema: `✓ ok`.

## Regras do Compêndio (prioridade máxima)
- Nada de botão, cor, espaçamento ou componente novo fora do padrão: reaproveitar variantes Mantine e componentes compartilhados existentes (CartoesCategoria, BarraDeFiltros, LateralDeGrupos, QuemRecebeMoedas etc.; classes btn-primary/btn-secondary/btn-link, ficha-filtro-acao). Sinalizar qualquer variante/tamanho/cor de botão diferente das telas vizinhas.
- Mestre e jogador usam os mesmos componentes. Abas internas sublinhadas, sem cartões extras.
- Diálogos próprios em vez de confirm do navegador. Ação destrutiva com confirmação ou desfazer.
- Ícones SVG, sem emoji. pt-BR (salvaguarda, círculo, metros). Nome exibido: "Compêndio".
- Carregamento com esqueleto e "Tentar de novo" após 20 s.
- Jogadores usam celular, mestre usa PC: conferir os dois.
- Antes de integrar: print da tela nova ao lado das telas vizinhas e comparar.

## Checklist Vercel (adaptado)
**Acessibilidade:** botão só de ícone com aria-label; campos com label; `<button>` para ação, link para navegação (nunca div com onClick); imagens com alt; ícones decorativos aria-hidden; avisos assíncronos aria-live="polite"; títulos hierárquicos.
**Foco:** foco visível (focus-visible); nunca outline none sem substituto; cabeçalhos/rodapés fixos não cobrem o foco.
**Formulários:** autocomplete e name; type/inputmode corretos; não bloquear colar; label clicável; botão enviar habilitado até iniciar, com carregando; erro ao lado do campo e foco no primeiro erro; placeholder termina com …; avisar ao sair com alterações não salvas.
**Animação:** respeitar prefers-reduced-motion; animar só transform/opacity; nunca transition: all; interrompível.
**Tipografia:** … em vez de ...; "Carregando…", "Salvando…"; tabular-nums em colunas de números (PV, CA, moedas, iniciativa); text-wrap balance em títulos.
**Conteúdo:** textos longos com truncate/line-clamp/quebra; filhos flex com min-width 0; estados vazios tratados; testar nomes curtos e muito longos.
**Imagens:** width/height explícitos; loading="lazy" fora da dobra.
**Desempenho:** listas > 50 itens virtualizadas; nada de medir layout no render; inputs controlados baratos por tecla.
**Navegação/estado:** URL reflete filtros, abas, painel aberto; links reais (Ctrl+clique funciona).
**Toque:** touch-action manipulation; overscroll-behavior contain em modais/gavetas; gestos com alternativa por toque/teclado; autoFocus só no PC.
**Layout:** safe-area-inset em telas cheias (celular); sem barras de rolagem indesejadas; flex/grid em vez de medir com JS; nada de deslocamento de layout ao selecionar/carregar.
**Tema:** color-scheme dark; meta theme-color igual ao fundo.
**Idioma:** datas e números com Intl (pt-BR), não formatos fixos.
**Estados:** hover/active/focus visíveis e mais contrastados que o repouso.
**Texto:** voz ativa; rótulo de botão específico ("Distribuir itens", não "Continuar"); erro diz como resolver.

## Anti-padrões (sempre sinalizar)
user-scalable=no; onPaste com preventDefault; transition: all; outline none sem foco; div/span clicável; imagem sem dimensões; .map() grande sem virtualizar; campo sem label; botão de ícone sem aria-label; data/número formatado à mão; autoFocus sem motivo; botão com variante fora do padrão do app.

Fonte do checklist: vercel-labs/web-interface-guidelines (commit 434b7f9), adaptado ao Compêndio.
