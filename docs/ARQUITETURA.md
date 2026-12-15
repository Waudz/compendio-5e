# Arquitetura do Compêndio 5e 2.0

Referência técnica. Regras de produto: [ESCOPO.md](ESCOPO.md).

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

Numeração, estado, preflight e reversão: [../supabase/migrations/LEIA-ME.md](../supabase/migrations/LEIA-ME.md). Não editar migração aplicada. Aplicar só após verificação de segurança, junto com a publicação do aplicativo correspondente. Procedimentos pendentes: `docs/APLICAR-00NN.md`.

Visibilidade por campo: `settings.visibility` na linha pública; descrição não publicada fica em `draft.story.descricao`. `draft.pvMaximo` é publicado por quem controla o personagem, para curas de terceiros. Sair de 0 PV é tratado num único ponto no servidor (`private_ficha.gravar`) e no espelho `aplicarAcao`.

## Integrações e publicação

GitHub Actions: `validar.yml` (tipos, build, testes), `e2e.yml` (Playwright), `alpha-supabase.yml` (Auth/REST/RLS reais isolados), `pages.yml` (publica só depois de validar). Configuração administrativa: [CONFIGURACAO-GITHUB.md](CONFIGURACAO-GITHUB.md). Dados SRD e sua origem: [CATALOGO-DND-2014.md](CATALOGO-DND-2014.md).

## Desenvolvimento local

`npm ci`, depois `npm run dev`; `npm run build` e `npm test`. Sem Supabase: `http://localhost:5173/compendio-5e/?demo=mestre` e, em outra aba, `?demo=jogador`.

Antes de mudar algo, leia [Escopo](ESCOPO.md); ver também [Migrações](../supabase/migrations/LEIA-ME.md) e [configuração do GitHub](CONFIGURACAO-GITHUB.md). O aplicativo anterior (`rastreador-dnd`) permanece independente.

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


## Serviços e modelos comerciais — 12/12/2026

### Hotfix de PV e revisão de perícias — sessão de 12/12

O cálculo provisório de atributos em `DistribuirAtributos` retirava a melhoria de Constituição sem retirar os PV atuais da avaliação. Exemplo: Mago 4 com Constituição final 16 possui 30 PV pela média; sem a melhoria, o cálculo provisório tem máximo 26 e lançava `Current HP exceeds maximum`, derrubando a tela. O valor salvo de 30 é legítimo e não deve ser reduzido nesse caso.

`sheet2014` calcula o máximo completo antes de limitar os PV, preservando temporários e todos os demais campos. Avaliações de atributos não dependem da vida salva. Entradas negativas/não inteiras continuam inválidas; o contrato estrito genérico permanece. `CriadorGuiado` repara excessos reais pelo protocolo vital já existente, com ajuste zero limitado ao máximo da ficha CONFIRMADA (incluindo exaustão), sem usar o formulário não salvo, sem recriar personagem nem sobrescrever inventário, condições ou temporários. A Iniciativa continua lendo a mesma ficha e usando seu cálculo de máximo. Nenhuma migração nem mudança de RLS.

A pendência racial pode ser real mesmo com duas opções marcadas: Arcanismo escolhido no Mago e novamente no meio-elfo repete a mesma proficiência; Intuição é independente quando não vem de outra fonte. A revisão agora identifica a perícia e a origem da duplicação, sem apagar escolhas nem atribuir substituta automaticamente. Corrigir uma das seleções remove a pendência. Não foi encontrada ficha moderna com PV acima do `pvMaximo` armazenado na consulta dirigida; o personagem reportado já tinha 30/30, portanto nenhum dado remoto foi alterado.

Regressões em `src/criador/hotfix-pv-pericias.test.tsx`: cálculo de 30 PV legítimos; simulação sem ASI; normalização de excesso, nível/Constituição e preservação de itens/temporários; abertura do componente de atributos; duplicidade real e remoção da pendência após escolha válida; correção pelo protocolo vital, sem cura e com exaustão. Validação: 360 testes aprovados em oito arquivos, cobrindo também persistência, evolução, domínio, PV e projeção na Iniciativa; TypeScript/build aprovados. Cinco regressões novas. Não foi executada bateria E2E completa durante o hotfix da sessão.

### Correções para a sessão (continuidade)

- `ComercioUnificado` é compartilhado pelas abas de comércio de NPCs e locais: estoque e serviços ficam diretamente na página. `LocalRegistroPagina` reutiliza a ficha de locais quando aberta por vínculo, inclusive no celular. Sobre não contém outra cópia do comércio.
- Consultas de monstros/instâncias/recipientes/comércios utilizam as abas existentes (`criatura`, `recipiente`, `comercio`) e o histórico. Modais ficam nas operações pontuais. Instâncias preparadas abrem com os próprios PV/CA/habilidades; não são substituídas por uma ficha estática do catálogo.
- Comércios antigos de ofertas continuam referenciando os inventários originais. A 0064 cria um armazenamento de suporte vazio, uma única vez, para serviços, imagens e novos produtos, identificado por `offer_commerce`; ele não duplica a apresentação nem copia pertences antigos. O mestre escolhe explicitamente quais itens oferecer. Recipientes independentes da mesma campanha aparecem como candidatos somente ao mestre; os itens só viram ofertas após seleção explícita. Nenhum pertence privado é colocado à venda automaticamente.
- Importar modelo em loja existente é aditivo e atômico: itens pelo ID canônico, serviços por catálogo/nome, sem substituir preços, serviços, moedas, estoque ou vínculos existentes. Ilimitado só se aplica às mercadorias mundanas novas escolhidas. Itens mágicos/especiais continuam limitados.
- Excluir fica no menu da ficha, com confirmação e aviso de itens/moedas/serviços/vínculos afetados. A 0064 exige mestre e versão atual, remove referências do encontro na mesma transação e preserva NPC/local. Desvincular apenas retira a relação. O rollback **suspende novas operações**, sem apagar colunas, dados ou proteções; não é uma restauração de conteúdo excluído explicitamente.
- `RetratoDeCriatura` consulta o registro autorizado do Bestiário (`imagePath` e enquadramento) antes do catálogo estático. Imagem explícita da instância tem prioridade. Abrir/atualizar retratos não grava PV, ataques, tesouro ou habilidades. Atualização usa os eventos, foco e releitura periódica já existentes; não foi criado catálogo público alternativo.
- Denominações vêm de `campaigns.enabled_coins` via `useDenominacoesDaCampanha`/`useMoedasDaCampanha`. Editores de tesouro, inventários, serviços, comércio e transferências usam essa configuração. A 0064 bloqueia mutações de moedas desabilitadas em fichas, inventários, recipientes, encontros e combate; preços de ofertas também são validados. Pagamentos/troco usam apenas moedas ativas, preservando saldos antigos. Nenhuma conversão automática de electro/platina ao iniciar encontros. Materializar uma moeda antiga na execução exige correspondência exata com a preparação anterior e progresso zero; alterar ou distribuir a moeda continua proibido.
- Tesouro preparado usa `ConteudoDoArmazenamento`, os mesmos cartões, imagens, consulta e painel monetário dos inventários. A ficha individual, o encontro e a iniciativa usam `TesouroDaCriatura`; abrir antes de iniciar não cria execução nem altera dados. Configurações individuais por criatura são preservadas. Editar tesouro permanece disponível.
- Novos tesouros são de obtenção direta (CD ausente). Moedas não exigem teste; itens sem CD não dependem de resultado de obtenção. Regras e CDs antigas permanecem. A condição da criatura e as permissões do encontro continuam respeitadas; entrega narrativa é explícita. **Pendente permitido pelo pedido:** perícia, tempo e limite de tentativas independentes POR ITEM; nesta entrega continua a CD individual e a regra de teste/tempo/tentativas da criatura.

### Banco e validação desta correção

**0063 aplicada**, versão `20261212112453`, conforme confirmação do ChatGPT. **0064 preparada, NÃO aplicada remotamente**: `supabase/migrations/0064_fluxo_comercial_recipientes.sql`, rollback não destrutivo em `supabase/rollback/0064_fluxo_comercial_recipientes_down.sql`. Não reaplicar 0022/0061/0062/0063. Aplicação pelo ChatGPT após revisão; esta rodada não modificou dados reais nem executou SQL remoto. Sem a 0064, importação em lojas existentes, exclusão com conteúdo e novas proteções do backend ainda não estarão disponíveis.

Validação isolada: 93 testes aprovados em nove arquivos direcionados (PostgreSQL/PGlite, permissões, importação idempotente, venda, moedas antigas, exclusão, rollback, retratos, movimentação e tesouros). TypeScript do aplicativo e dos E2E aprovado. Build de produção aprovado; `check-build-oficial.mjs` confirmou 56 arquivos sem demonstração. Permanecem avisos de tamanho dos chunks e comentários de dependências, sem erro de compilação. Playwright: seis casos aprovados em 1440×900, 375×812 e 390×844, usando demonstração local sem chamadas ao Supabase. Fluxos: criar taberna por modelo, vender com cobrança, importar/cobrar hospedagem, editar, reimportar sem duplicação, excluir dados fictícios; consultar Ettin preparado com retrato do Bestiário, PV/ataque próprios e tesouro sem iniciar. Verificação de ausência de rolagem horizontal e capturas nas três resoluções. Não equivalem a validação do Supabase hospedado.

Comandos: `npx vitest run --configLoader runner supabase/fluxo-comercial-0064.test.ts supabase/rls.test.ts src/retratos-moedas-regressao.test.tsx src/npc/comercioLocal.test.tsx src/itens/movimentacao.test.tsx src/loot.test.tsx src/lootDoCombate.test.tsx src/recipientePreparado.test.ts src/criaturasIndividuais.test.ts`; `npx tsc -b`; `npx tsc -p e2e/tsconfig.json`; `npm run build -- --configLoader runner`; `node scripts/check-build-oficial.mjs`; `npx playwright test -c playwright.comercio.config.ts`. No host Windows, a execução local usou preview do build de demonstração em 4187 (`E2E_PREVIEW=1`), mantendo bloqueio de rede dos fixtures.

Limites: não foi executada auditoria geral nem bateria E2E completa. A falta preexistente de rollback 0053 continua registrada na governança e não foi mascarada. Testar cobrança/exclusão em registros fictícios no Supabase depois de aplicar a 0064. Não usar O Barril Partido/Rudgar/Balcão reais para operações destrutivas.

A 0063 foi **aplicada e verificada em produção pelo ChatGPT, versão 20261212112453**. Não reaplicar. 0061 e 0062 já aplicadas: não reaplicar. O front detecta `codex_services_capability`; sem ela mantém os fluxos antigos e informa a dependência.

- `src/npc/modelosComerciais.ts`: nove configurações de criação (Personalizado, Estalagem, Taberna, Mercearia, Ferreiro, Armazém geral, Alquimista, Loja de artigos mágicos, Estábulo). IDs do catálogo existente; serviços oficiais versionados e alimentos referenciados pelos mesmos IDs físicos. Nenhum cadastro duplicado nem preços inventados. O catálogo Serviços fica no Compêndio, em Regras.
- A criação padrão, quando 0063 disponível, reutiliza `codex_storages` de tipo `estoque`; os comércios de ofertas já existentes continuam funcionando. Não cria outra entidade ou converte comércios antigos. Mercadorias e serviços são importações opcionais. Cada loja recebe novos IDs de exemplar e preços próprios. Itens mágicos/especiais são limitados; a loja mágica oferece inicialmente apenas a poção de cura cadastrada.
- `codex_commercial_create`: cria armazenamento, estoque, preços, serviços, configuração de ilimitados e imagem em uma transação. NPC/local permanecem vínculos do mesmo recipiente.
- `services` e `unlimited` pertencem ao recipiente comercial. `codex_commercial_content` valida versão e só o mestre grava. Serviços personalizados são ofertas daquela loja, sem alterar o catálogo. Imagens seguem o mecanismo de data URL já usado nos recipientes.
- `codex_service_charge`: só mestre, débito/crédito juntos, saldo pela função monetária existente, travas, versão e chave de operação idempotente. Uma linha por personagem e quantidade; nada entra no inventário. NPC vinculado recebe o valor; sem NPC a carteira é a do recipiente. Saldo insuficiente desfaz o grupo inteiro.
- Ilimitado não é uma quantidade elevada: IDs separados em `unlimited`; estoque físico preservado e exemplar recebido com novo ID. `codex_trade` só permite gerar exemplares ilimitados com pagamento positivo; transferências e coleta para tesouros recusam a operação. A lista de IDs mundanos aceitos é validada no servidor; propriedades especiais/mágicas não são elegíveis. Nenhum estoque existente é convertido automaticamente.

### Aplicação e rollback

A aplicação da 0063 já foi confirmada pelo responsável. A próxima migração é a **0064, ainda não aplicada**; revisar seu SQL e os testes antes de aplicá-la no projeto correto. Não executar scripts de proposta antigos. Esta implementação não acessou dados reais nem aplicou SQL remoto.

Rollback em `supabase/rollback/0063_servicos_estoque_ilimitado_down.sql`: revoga as novas RPCs, preserva serviços, preços, estoque e proteções contra entrega gratuita. Não remove colunas/tabelas nem restaura funções antigas que ignorariam a flag de ilimitado. Para retomar, restaurar somente os GRANTs finais da 0063 após revisão, sem reaplicar seus ALTER/CREATE. PostgreSQL/PGlite validam criação e rollback com dados fictícios; confirmar operação no Supabase após aplicação antes de usar na mesa.

### Verificação desta entrega

Testes direcionados cobrem modelos/IDs, importação opcional, preços independentes, catálogo e seleção múltipla, totais individuais/coletivos, idempotência, saldo insuficiente/rollback, permissões, JSON inválido, estoque limitado/ilimitado, coleta/transferência bloqueadas e NPC/local compartilhando o mesmo saldo/estoque. Validação final: 78/78 testes pertinentes aprovados em 10 arquivos; TypeScript e build concluídos com código 0 (`npm run build -- --configLoader runner`). O build mantém o aviso de chunks acima de 500 kB. Sem bateria E2E completa nem validação em dispositivo físico nesta rodada.

Pendência preexistente encontrada no teste de governança `tests/migracoes.test.ts`: a main não traz rollback da 0053. Não foi alterado o teste para esconder a ausência. A allowlist estrutural de RPCs/RLS foi atualizada para incluir as funções e tabelas já integradas até 0062, mantendo as verificações de acesso anônimo e RLS ativas.

### Estabilização pós-sessão (14/12/2026)

- A base deb9c31 já compartilha leituras, preserva o cache pesado após gravações de jogo, guarda imagens no aparelho e consulta a versão antes de reler estados de combate e encontro. As leituras remotas compartilhadas agora encerram em até 15 s na fase de resposta do transporte e liberam uma tentativa seguinte.
- Cenário local reproduzível em leituras-pos-sessao.test.ts: um mestre e sete jogadores, dois consumidores da mesma lista por sessão e uma atualização de combate entre duas leituras. Controle sem cache: 32 respostas e 132.160 bytes de corpo JSON. Após os hotfixes de cache: 8 respostas e 33.040 bytes. O limite de espera desta etapa mantém a economia e faz a requisição travada sair de uma espera sem limite para 15 s. São métricas sintéticas de payload, sem compressão ou tráfego de produção.
- Moedas usam as denominações ativas. A seleção de um destino recebe o saldo integral. A divisão igual preserva a sobra na origem.
- Venda avulsa pelo mestre começa sem cobrança automática. Os comércios legados mantêm sua origem de estoque. A migração 0064, que habilita a compatibilidade e importação aditiva, está aplicada em produção (20261212125837), conforme o histórico consultado no Supabase.
- A descrição de mapas usa a chave de divulgação description. A consulta sinaliza esse campo ao mestre e respeita a projeção autorizada do jogador.
- A Iniciativa com preparação explícita usa a migração 0065 (20261214160745), aplicada e validada em produção em 14/12/2026. O estado antigo permanece válido. O número zero gravado continua sendo um resultado válido.

### Catálogo e comércio após a estabilização

- Variações ficam na definição do item. A seleção materializa nome, descrição e imagem de galeria nos campos de aparência já persistidos pelo exemplar. O ID original e as regras continuam sendo a referência. Remover a variação do editor não remove imagens da galeria nem altera exemplares antigos.
- A criação rápida usa o mesmo cadastro e a seleção de itens existente; o fluxo continua aberto. O estoque pode alterar a aparência do exemplar mantendo seu ID e preço.
- A entrega coletiva de produtos e serviços tem uma transação por compra, destinatário por linha e cálculo de desconto e rateio independente. A cobrança automática vem ativa por padrão. O mestre pode desmarcá-la e manter apenas o rateio para conferência e a entrega. Para alimentos reconhecidos pelo ID canônico, consumir baixa o estoque sem criar item, e serviços de refeição antigos podem entregar o item correspondente. Os serviços existentes e seus preços são preservados. A ação depende da capacidade da migração 0066; a venda anterior continua disponível.

- Continuidade do comércio: o carrinho permite selecionar todos os aventureiros. Faltam integração com acompanhantes, saldo no rateio, troca da variação por linha e histórico consolidado da negociação. Estoque e entrega já preservam a aparência do exemplar. Ainda faltam inventário do grupo, montarias e distribuição direta pelo catálogo.

- Validação local do bloco comercial: 42 testes direcionados de variações, movimentação, rateio, cache e migração. A migração 0066 foi aplicada e verificada em produção sob a versão 20261214194949. A verificação de capacidade mantém o fluxo anterior disponível em ambientes sem a migração.

- Na compra coletiva, **Cada um paga pelo que recebe** é o padrão. O carrinho mantém as modalidades igualitária e personalizada para pagadores independentes. O desconto individual é proporcional e fecha na menor moeda habilitada. A cobrança manual continua enviando a entrega sem parcelas financeiras.
- A 0067 preserva as moedas que não participam do pagamento. A revisão de governança confirmou que a 0053 mudou quatro funções e acrescentou uma capacidade; um rollback válido precisa restaurar as definições anteriores. Também faltam rollbacks da 0054 e da 0055.
- Continuidade: notificações financeiras, saldos no carrinho, acompanhantes, seleção de variação por compra, histórico consolidado, validação visual, inventário coletivo, montarias e distribuição direta.

### Continuidade imediata do comércio e da preparação

Estado em 14/12/2026, sem migração nova.

- Comércio: NPC e local usam os mesmos estoques. No local, estoques, inventário e recipientes ficam numa única aba **Inventário**. Vender, Cobrar e Montar pedido abrem o mesmo carrinho (`EntregaComercial`), com cobrança automática e pagamento individual por padrão. Depois da compra, um aviso informa quem pagou, as moedas que saíram, o troco e o saldo (lidos antes e depois por `guardador`; se a leitura falhar, informa só o valor). O comércio legado foi validado no navegador com dados fictícios (`demo:codex:v2:ofertas`).
- Preparação da Iniciativa (`PreparacaoDaIniciativa.tsx`): tela única para montagem manual e para encontro. Aventureiros, Acompanhantes e Inimigos em linhas; d20 ou total; rolagens individuais, por seção e por grupo; sem PV ou condições. Iniciar combate só com todas as iniciativas. O encontro envia direto e abre essa tela; a antiga janela "Enviar à Iniciativa" foi removida. Sem ninguém no combate, ele volta à preparação.
- Pendências do comércio: aviso persistente de saída de moedas (o atual é temporário), saldo exibido no carrinho antes de confirmar, variação por linha, acompanhantes como pagadores, refeições para levar, histórico consolidado.
- Testes com falha já presente na `main` anterior (`6b5805b`): 24 em `src/compendio*`; no navegador, em `combate-nuvem.spec.ts` (recipiente, ficha da instância, materiais) e em `criatura-instancia`/`encontro-ninho` (consulta no seletor de criaturas).
- Depois: inventário do grupo, distribuição direta pelo catálogo, montarias e a navegação geral.

## Assistente da campanha (conector do Claude) — 15/12/2026

- O mestre gera em Gerenciar campanha → Assistente uma chave (`cmp_…`) presa a uma campanha; o banco guarda só o SHA-256 (`private_assistente`, migração 0069).
- Função Edge `assistente` (MCP por HTTP, sem estado, `--no-verify-jwt`): recebe a chave, chama `assistant_call` com a chave pública; o banco assume a identidade do mestre **só na transação** e despacha para `codex_definition_save` e `codex_save`. Sem service_role, sem exclusões, sem tocar no catálogo padrão (só `custom-…`).
- Núcleo em `src/assistente/nucleo.ts`, empacotado para Deno por `scripts/assistente/empacotar.mjs`: valida com os mesmos esquemas (`monstroSchema`, `itemSchema`) e gera a ficha com `secoesDoMonstro`/`secoesDoItem`.
- Testes: `src/assistente/nucleo.test.ts`, `supabase/assistente-0069.test.ts` (PGlite) e o laboratório (`scripts/lab/`), que sobe o Supabase local com contas de mestre e jogador.
