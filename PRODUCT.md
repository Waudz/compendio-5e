# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Mestre (game master):** runs a Dungeons & Dragons 5e (2014 rules) table session from a desktop or laptop browser, with several panels open at once.
- **Jogadores (players):** follow the same campaign on their phones (installed as a PWA), each controlling their own character sheet.

## Product Purpose
Compêndio 5e is a table companion for running D&D 5e 2014 sessions in Brazilian Portuguese: campaign records, character sheets, creatures, items, encounters and initiative, shared in real time between the game master and the players.

## Domain Model
- The app opens on **Início** for everyone (game master and players), with the campaign cover, latest journal entry, featured places and the party.
- People (player characters, NPCs, companions) share one page and one card; only the set of visible fields changes by role. Merchants (NPCs with a shop), companions (NPCs that travel with the party) and places each have their own role.
- Each person has a real name, an alias and a public name; players only see what the game master has revealed, field by field.
- Moves like buying, selling and handing out loot go through the same inventory flow for characters, NPCs and the party.

## Operating Context
- Played at a physical table: real dice and miniatures; any battle map is shown on a TV by a separate app. The Compêndio is not a virtual tabletop and has no tokens or interactive maps.
- Long preparation happens outside the app; the Compêndio is used to **run** the session, so speed of finding and acting matters more than richness of editing.
- Game master on a wide screen with multiple groups/panels; players on small touch screens, often one-handed, with the app installed from the browser.

## Capabilities and Constraints
- Interface language: pt-BR only. D&D terminology follows the Portuguese translation of the 2014 rules; never mix 2024 (SRD 5.2) content.
- Web app (React + TypeScript + Vite) hosted as static files; backend on a hosted Postgres with row-level security and realtime. Data transfer is limited, so screens must not load data the user is not looking at.
- Dark theme by default, light theme as a user preference.

## Product Principles
- Running the session comes first: fewer clicks, fewer cards, nothing duplicated.
- One way to do each thing: reuse existing components instead of creating parallel ones.
- Each player controls their own sheet; the game master distributes rewards.
- Never lose user data: changes are compatible, and destructive actions always confirm.

## Accessibility & Inclusion
- Contrast AA for text in both themes; visible focus on every control; keyboard reachable menus and dialogs.
- Touch targets of at least 40px on coarse pointers; respect `prefers-reduced-motion`.
