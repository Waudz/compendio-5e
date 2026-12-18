# Compêndio 5e — guia para o Claude

App de gerenciamento de campanha D&D 5e (2014), em português. Mestre usa PC, jogadores usam celular. Beta fechada em uso real: **nunca testar em campanha real**, nunca apagar dados de usuários.

## Stack
React 18 + TypeScript + Vite, BlockNote (editor; traz o Mantine só para ele), FlexLayout, dnd-kit. A interface do app é HTML + CSS próprio (`src/style.css`, `src/ui/*.css`), sem componentes Mantine: o padrão visual vive nas classes e nos componentes de `src/ui/`. Supabase (Auth, Postgres com RLS, Storage, Realtime). Publicação: GitHub Pages (`pages.yml` publica a `main`). Testes: Vitest + PGlite (SQL) e Playwright (E2E).

## Mapa
- `src/` — app (um arquivo por tela/módulo; `src/compendio/` enciclopédia e catálogo, `src/criador/` criador de personagem, `src/ficha/`, `src/ui/` estilos compartilhados).
- `src/*Remoto.ts`, `src/linhaRemota.ts`, `src/cicloPersonagem.ts`… — acesso ao Supabase. Antes de criar uma consulta nova, procure se já existe uma; evite releituras (egress do plano gratuito já estourou).
- `supabase/migrations/` — migrações numeradas; `supabase/rollback/` — reversões; `supabase/*.test.ts` — testes PGlite. Livro-razão em `supabase/migrations/LEIA-ME.md`.
- `e2e/` — specs Playwright; `tests/` — governança/documentação; `docs/` — ARQUITETURA, CATALOGO-DND-2014.
- `.claude/skills/` — Impeccable (design) e `compendio-revisao-de-interface` (checklist de UI).

## Comandos
- `npm run check` — tsc + lint + testes dos arquivos alterados (use antes de commitar).
- `npm run build` (tsc -b + vite), `npm test` (Vitest completo; lento), `npx vitest run <arquivo>` (direcionado), `npm run test:e2e` (só antes de integrar).
- `npm run lint`.

## Regras
- Ler só os arquivos da tarefa (grep direcionado); sem auditorias amplas; testes só do que mudou.
- UI nova **reaproveita** componentes de `src/ui/`, classes de botão e espaçamento existentes (btn-primary/btn-secondary/btn-link, ficha-filtro-acao, etc.); comparar com telas vizinhas e passar pela skill `compendio-revisao-de-interface`. Textos curtos e naturais em pt-BR, ícones SVG, sem emoji.
- Mudança visual: validar no navegador (PC e celular) com dados fictícios; tipos e testes não bastam.
- Migração: número seguinte, único, nunca reaproveitado; sempre com rollback e teste PGlite; **nunca aplicar em produção sem ok expresso do William** (ele não lê SQL: explicar em linguagem simples). Atualizar o LEIA-ME.
- Planejamento, decisões de produto e relatos de sessão são **privados**: nunca commitar no repo (público). Nada de segredos nem `.env`.
- Não misturar SRD 2024. Não mexer no Assimilação RPG nem no Compêndio 1.0.
- Commits pequenos e focados; PR em branch `claude/...`; nunca afirmar aplicado/publicado sem verificar.

## Evitar
`<button>` direto em tela nova (use `Botao` de `src/ui/Botao.tsx`; campos: `Campo`); `<button>` sem `type` (use `type="button"`); `autoFocus` puro (use `focoAutomatico` de `src/ui/focoAutomatico.ts`); texto técnico para o jogador (nada de número de migração ou "banco" em mensagem de tela); nova releitura em `focus`/`visibilitychange` sem intervalo mínimo; Sistema paralelo ao existente; formatar data/número à mão (usar Intl pt-BR); `confirm()` do navegador; imagens em base64 no banco (usar Storage); consultas amplas ao PostgREST.

## Testes com falhas conhecidas (16/12/2026)
Vitest: 3 testes em `src/criador/persistenciaServidor.test.tsx` (ficha de outro jogador com botão "Adicionar (N)"; guiado privado com aviso; alcunha sob o nome nos cartões novos) seguem desatualizados pelos cartões novos. E2E: combate-nuvem, criatura-instancia, encontro-ninho. Consertar atualizando o teste ao comportamento atual; nunca pular o teste.
