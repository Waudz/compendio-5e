# Arquitetura do Compêndio 5e 2.0

Referência técnica para quem desenvolve. O planejamento de produto não fica neste repositório.

## Pilha

React 18, TypeScript e Vite; publicação no GitHub Pages; Supabase (Auth, Postgres com RLS, Storage, Realtime). Projeto de produção: `gwcttjlxzelzjhbuitmi`. Só a chave pública vai ao cliente. `npm run dev` com `?demo=mestre` / `?demo=jogador` usa memória do navegador (implementações `*Memoria*`), sem Supabase.

## Princípio: um registro, várias visões

Não criar sistemas paralelos sincronizados.

- Bestiário e ficha de monstro: a mesma definição.
- Item do catálogo e exemplares: definição única (`src/catalogue`), exemplar com estado próprio (`src/itens`, `src/ficha`).
- Documento no Compêndio e no inventário: o mesmo registro; o exemplar físico aponta para ele.
- NPC e ficha opcional: mesmo ID.
- Criatura preparada no encontro e participante da Iniciativa: a mesma instância de combate.
- Anotações, Diário e Documentos: mesmo editor, finalidades e permissões diferentes.

## Componentes compartilhados

Navegação e abas (`src/navigation.ts`: um personagem tem uma instância só); `src/ui` (modal, menus, combobox, avisos); consultas do Compêndio (`src/compendio`); inventário (`src/ficha/inventarioAcoes.ts`, `useDestinos`); identidade pública (`src/rules/public-identity.ts`); identificação de itens (`src/itens/identificacao.ts`); vitais (`src/vitais`); entrega de loot (`src/compendio/lootDeDescobertas.tsx`).

## Dados

- `campaigns`, `campaign_members`, `profiles`, convites.
- `notes`: fonte narrativa (`meta`, `content`); a nota de um personagem guarda o cartão público em `meta.identidadePublica {settings, card}`, **legível pelos membros**: nada privado pode ir ali.
- `character_sheets`: ficha privada (`draft`), com revisão.
- `campaign_codex` e `codex_links`: índice do Compêndio, conhecimento e vínculos; `codex_npc_inventory`.
- `campaign_combats`, `campaign_encounters`, `character_life`.
- Esquema `private*`: situação, histórico e funções internas, fora da API.
- Armazenamento: `campaign-assets` e `codex-assets` (privado).
- Chaves locais e identificadores técnicos não mudam com o nome do produto.

## Permissões e persistência

- RLS em todas as tabelas; o cliente nunca é a barreira. Operações que tocam mais de um registro são funções no servidor: atômicas, com versão/identificador de operação (idempotentes).
- Projeções (identidade pública, conhecimento) são calculadas no servidor.
- PV, temporários, condições e morte só mudam por operações de vitais; gravar a ficha inteira os preserva.
- Salvamento automático com indicação discreta, recuperação de falha e aviso de conflito.

## Migrações

Numeração, estado, preflight e reversão: [../supabase/migrations/LEIA-ME.md](../supabase/migrations/LEIA-ME.md). Não editar migração aplicada. Aplicar só após verificação de segurança, junto com a publicação do aplicativo correspondente.

Visibilidade por campo: `settings.visibility` na linha pública; descrição não publicada fica em `draft.story.descricao`. `draft.pvMaximo` é publicado por quem controla o personagem, para curas de terceiros. Sair de 0 PV é tratado num único ponto no servidor (`private_ficha.gravar`) e no espelho `aplicarAcao`.

## Integrações e publicação

GitHub Actions: `validar.yml` (tipos, build, testes), `e2e.yml` (Playwright), `alpha-supabase.yml` (Auth/REST/RLS reais isolados), `pages.yml` (publica só depois de validar). Configuração administrativa: [CONFIGURACAO-GITHUB.md](CONFIGURACAO-GITHUB.md). Dados SRD e sua origem: [CATALOGO-DND-2014.md](CATALOGO-DND-2014.md).

## Desenvolvimento local

`npm ci`, depois `npm run dev`; `npm run build` e `npm test`. Sem Supabase: `http://localhost:5173/compendio-5e/?demo=mestre` e, em outra aba, `?demo=jogador`.

Ver também [Migrações](../supabase/migrations/LEIA-ME.md) e [configuração do GitHub](CONFIGURACAO-GITHUB.md). O aplicativo anterior (`rastreador-dnd`) permanece independente.

## Testes

- **Proteger sempre:** segurança, RLS, isolamento de campanhas, privacidade, integridade, transações, duplicação de itens e migrações. Não remover proteção para passar.
- Unitários: Vitest (`src`, `tests`); banco: PGlite (`supabase/*.test.ts`); interface: Playwright (`e2e`).
- Em PR: documentação pura roda só `tests/`; código roda `tests/` e os testes ligados aos arquivos alterados (`vitest --changed`); mudança em `supabase/` roda todos os testes de banco e a pilha Supabase; E2E só quando muda interface (a suíte do criador só quando muda criador, regras ou catálogo).
- Suíte completa: na `main`, na publicação, no agendamento diário e por execução manual.
- Sem teste novo para ajuste visual; teste obsoleto de comportamento substituído de propósito é atualizado ou removido.

## Código desativado

Os quadros das anotações (`src/Planning.tsx`, `src/quadro.ts`, registros `board`) saíram da interface; código e dados ficam, sem chave de ativação. As anotações são os registros `scene` (`src/Anotacoes.tsx`).

Identidade pública: só `name` e `race` aceitam `custom`; `publicIdentityCard` ignora escolhas de classe e nível. O cartão já gravado só muda na próxima gravação pelo dono.

## Comércio, locais e NPCs (refinamento do PR 3)

- Fonte única do estoque: `codex_storages` (0033). `note_id` é o NPC responsável (opcional) e `location_id` o local (opcional). A página do NPC lê por `note_id`; a página do local lê por `location_id` (`api.depositos(cid, noteId, locationId)`): são as mesmas linhas, então o estoque nunca é duplicado.
- `src/npc/Comercio.tsx` concentra tudo: `useArmazenamentos({noteId|locationId})` (leitura por dono ou por local; toda gravação avisa `avisarConhecimento` e as outras telas se relêem), `PainelDeArmazenamentos` (cartões clicáveis por finalidade), `ConteudoDoArmazenamento` (loja ou recipiente: vínculos, moedas, mercadorias à vista; usa `CartaoDoExemplar`, `ImagemDoExemplar` e `JanelaAdicionarItem`, os mesmos do inventário), `Negociar` (compra, venda e transferência na `codex_trade`; no recipiente só transferir, sem preço), `AbaComercioNpc` (um comércio abre direto; vários, cartões; recipientes abaixo) e `ArmazenamentosDoLocal`. Terminologia: comércio = `estoque`, recipiente = `deposito`; nomes internos não mudam.
- Movimentações (padronização de vendas, compras, transferências e loot): `src/itens/Movimentacao.tsx` tem as peças (`Passo`, `TabelaDeMovimentacao`, total por moeda sem conversão) e `JanelaMovimentacao` (modos venda, compra e transferência; a origem é a do contexto, o mestre escolhe só o outro lado; preço negociado nunca altera o preço do estoque; pagamento começa desmarcado e, desmarcado, só os itens mudam de mãos). `src/itens/Distribuicao.tsx` é a janela "Distribuir tesouro" (destinatário por linha ou geral, dividir uma linha entre personagens sem passar do restante, moedas divididas por igual com a sobra mantida no tesouro; as opções de identificação, base, aparência e imagem vêm de `useOpcoesDeEntrega`, as mesmas regras de sempre). `src/itens/selecao.tsx` (`useSelecao`, `BarraDeSelecao`) e `CartaoDoExemplar` (`selecao`) dão a seleção múltipla. Servidor: migração 0041 (**aplicada em produção, 06/12/2026, registro `20261206232344`**) com `codex_trade_batch` (repete `codex_trade` por linha com operações derivadas, tudo ou nada, idempotente), `codex_loot_deliver_batch` e `codex_storage_loot_collect_batch` (repetem as funções já aplicadas encadeando a versão do encontro); capability `codex_movement_capability` (`CodexApi.movimentacao`). Sem ela o cliente só move uma linha por operação pelas funções antigas; nunca encadeia chamadas independentes.
- Os dois painéis do local (Comércios e Recipientes) ficam em `complemento` de `VisaoRegistro`, então aparecem igualmente na janela de consulta e na página; só para o mestre e fora da prévia de jogador. Jogadores nunca recebem comércios, recipientes, preços ou moedas (RLS `select` só do mestre).
- Página do NPC (`src/npc/PaginaNpc.tsx`): cabeçalho compartilhado e abas internas Identidade, Ficha, Inventário e Comércio (esta só quando há comércio ou recipiente; sem eles, `OpcaoDeArmazenamento` oferece criar ou vincular no Inventário). Na aba Ficha de um NPC com ficha vê-se só a ficha; os itens comerciais nunca entram no inventário pessoal.
- Migração 0040 (aplicada em produção em 06/12/2026, registro 20261206191329): `codex_storage_link` (a `codex_storage_save` só define NPC na criação), `codex_storage_loot_collect` (retira do recipiente e grava a recompensa no encontro numa transação, idempotente por operação, sem copiar o conteúdo) e `codex_storage_capability`. Sem ela o cliente esconde "Vincular" e os recipientes do Compêndio no encontro (`CodexApi.armazenamentos`). O encontro guarda só ids em `armazenamentos` (`src/RecipientesNoEncontro.tsx`); duplicar ou restaurar não cria estoque.
- Campos narrativos (descrição, rumor, história, observações privadas) usam o editor de blocos compartilhado por `CampoRico`. O valor guardado continua sendo o texto com `@[nome](id)` e `## `; `src/compendio/textoRico.ts` converte nos dois sentidos (ligação interna `citacao.compendio.local`, sem ID visível). Registros antigos abrem e salvam sem migração; formatação além de subtítulo e citação não é guardada.
- Popovers (`src/ui/Flutuante.tsx`) saem do cartão por portal e se reposicionam pelo espaço livre; o menu de reticências (`MenuDeAcoes`) mantém a lógica própria de lado e de abertura para cima.
- Loot individual na Iniciativa: `LootDaCriatura` edita `participante.loot` (criatura individual) ou `individuais[n].loot` (grupo antigo) e o encontro normaliza as linhas.
- Migração 0035 (aplicada em produção em 06/12/2026, registro 20261206131613; função de capacidade, coluna `item_id`, `codex_item_images` e RLS conferidos pelo ChatGPT). A 0039 (aplicada em 06/12/2026, registro 20261206134906) restringe `codex_item_images` à posse do exemplar: galeria por item do catálogo e aparência do exemplar. A galeria reaproveita `campaign_image_gallery` (tipo `Item` + `item_id`, um padrão por item, sem limite por item; teto de 600 imagens de item por campanha). A aparência é a chave `imageId` do próprio exemplar (uuid de uma imagem da galeria): entra na lista de chaves de `codex_npc_inventory_check`, é copiada por `codex_trade` (venda, doação e movimentação entre depósitos), aceita em `codex_grant_item` e `codex_loot_deliver` (via máscara) e atravessa a identificação, que só troca o `itemId`. O jogador não lê a galeria: `codex_item_images` devolve apenas a imagem (sem nome nem item de origem) dos ids que ele já tem e o padrão dos itens pedidos, nunca o padrão de item não identificado. Excluir uma imagem não reescreve inventários; o cliente trata `imageId` sem imagem como "sem aparência própria".
- Cliente: `src/itens/imagensDeItens.ts` (leitura em lote com cache e estado neutro enquanto carrega, para o padrão não aparecer antes da imagem própria), `ImagemDoExemplar` (imageId, depois padrão do item, depois catálogo, depois ícone), `JanelaDeImagensDoItem` ("Gerenciar imagens" no menu do item do inventário do NPC e dos depósitos; mesma janela escolhe a aparência de um exemplar) e `EscolherImagemDoExemplar` na entrega e na distribuição de loot. Exemplares com `imageId` diferentes nunca se juntam (cada exemplar com estado próprio continua uma linha).


### Inventário físico do local

A migração 0044 usa o mesmo armazenamento e operações dos recipientes para o inventário próprio do local. A categoria `inventario_local` distingue a linha dos recipientes e do estoque comercial legado. O banco valida o tipo do local, fixa seu vínculo e garante um inventário próprio por local. Cada saldo é independente e a consulta continua exclusiva do mestre. O cliente consulta `codex_location_inventory_capability` antes de oferecer a criação, preservando o comportamento do banco anterior. A 0044 não converte os estoques comerciais.


### Comércio por ofertas e transição dos estoques

A 0045 guarda nome, vínculos e titular financeiro em tabelas privadas. Uma oferta referencia o par de origem física e ID do exemplar. A consulta agrupa as ofertas por origem e usa as quantidades atuais do inventário. Os inventários disponíveis vêm dos NPCs, dos locais e dos recipientes vinculados a esses registros. A venda usa a movimentação já existente e grava débito e crédito na mesma transação, com identificador de operação para repetição segura.

A ordem é [0044](../supabase/migrations/0044_inventario_dos_locais.sql), [0045](../supabase/migrations/0045_ofertas_comerciais.sql) e [0046](../supabase/migrations/0046_conversao_de_estoques.sql). Após backup verificável e autorização para aplicar no ambiente hospedado, confirme que o cliente publicado abre os novos comércios. Antes de converter, registre por campanha a quantidade de lojas, as linhas de itens com seus IDs, quantidades, preços e moedas. Execute `codex_converter_estoques(campanha)` na sessão autenticada do mestre durante a janela de transição, com os editores de estoque fechados, e confira vínculos, origens, saldos e totais. O retorno informa comércios convertidos, exemplares, exemplares movidos e recipientes preservados. Uma repetição sem novos estoques deve retornar contadores zerados.

A conversão prefere inventário de local permitido. Se o comércio tiver apenas NPC, usa o inventário dele. Quando faltar uma origem inequívoca ou houver conflito, a linha antiga permanece como um recipiente físico, sem copiar o conteúdo. O comércio herda o ID antigo e os preços dos exemplares passam para as ofertas. A aplicação das migrações preserva o funcionamento dos estoques até chamar a conversão.

### Obtenção por instância e origens no encontro

A preparação guarda `cd` no item do encontro e `obtencao` na configuração da criatura. A projeção para a execução copia a CD à linha individual em `atual.loot`; `atual.criaturas` guarda `resultadosObtencao` por ID de instância. A melhor tentativa libera todas as CDs atingidas. Os campos permanecem na linha `campaign_encounters`, protegida pelas políticas do mestre. O aplicativo filtra itens antes de abrir a distribuição compartilhada. Os procedimentos existentes continuam responsáveis por versões, idempotência, movimentação efetiva e histórico.

As confirmações de gravação do estado do encontro são anunciadas aos painéis diretamente na resposta de sucesso do salvamento versionado. A Iniciativa mantém a sincronização de PV e condições. A criação contextual reutiliza o formulário de recipientes persistentes e grava o identificador em `armazenamentos`. O tesouro preparado para a execução usa `recipientes` dentro do encontro enquanto o armazenamento persistente mantém seu próprio saldo e conteúdo.

O índice de locais percorre os vínculos projetados pelo servidor em lotes e restringe a árvore aos registros acessíveis. A busca continua global para a categoria Locais.


## Assistente da campanha (conector do Claude) — 15/12/2026

- O mestre gera em Gerenciar campanha → Assistente uma chave (`cmp_…`) presa a uma campanha; o banco guarda só o SHA-256 (`private_assistente`, migração 0069).
- Função Edge `assistente` (MCP por HTTP, sem estado, `--no-verify-jwt`): recebe a chave, chama `assistant_call` com a chave pública; o banco assume a identidade do mestre **só na transação** e despacha para `codex_definition_save` e `codex_save`. Sem service_role, sem exclusões, sem tocar no catálogo padrão (só `custom-…`).
- Núcleo em `src/assistente/nucleo.ts`, empacotado para Deno por `scripts/assistente/empacotar.mjs`: valida com os mesmos esquemas (`monstroSchema`, `itemSchema`) e gera a ficha com `secoesDoMonstro`/`secoesDoItem`.
- Testes: `src/assistente/nucleo.test.ts`, `supabase/assistente-0069.test.ts` (PGlite) e o laboratório (`scripts/lab/`), que sobe o Supabase local com contas de mestre e jogador.
