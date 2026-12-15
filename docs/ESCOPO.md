# Escopo do Compêndio 5e 2.0undefinedconcluído: abas simples das fichas no celular (no computador as duas ficam na barra lateral); sombras de Encontros **não revistas** |undefinedconcluído |undefinedconcluído; estado vazio e rótulo da rodada compactos |undefinedconcluído |undefinedconcluído (`ui/Carregando.tsx`); "tentar de novo" na ficha roteada e na criatura instanciada; as demais falhas seguem com o aviso próprio de cada tela |undefineda listagem lê só os registros da campanha ativa e visíveis ao usuário; filtro lembrado na sessão podia esconder tudo com a mensagem de vazio. Agora a mensagem diz quantos estão escondidos ("Limpar filtros") ou qual campanha está vazia. **Conferir em produção** |undefineda mensagem só aparece em build sem nuvem (`preview-demo`, demonstração ou local sem configuração). O site oficial (`pages.yml`) compila com `VITE_COMBATE_REMOTO=1`. Sem indício de falta de migração ou permissão nesse caso; o texto agora diz o motivo. **Validar no aparelho com conta real** |undefinedparcial: criaturas (Bestiário e instância) com um Editar e um menu; retrato substituto de personagens, NPCs e abas com o nome da entidade **não revistos** |undefinedconcluído em criaturas (mesma ordem da ficha de jogador; deslocamento sem repetição); cartões e atributos já eram compartilhados |undefined**pendente**: a instância ainda é editada em "Editar criatura"/Iniciativa, sem os controles de PV, condições e exaustão dentro da ficha |undefinedjá usava `LinhaHabilidade`, o componente dos personagens; busca, filtros e favoritos **pendentes** |undefinedconcluído para monstros (`EditorDeCriatura`: Identidade, Estatísticas, Habilidades; cada camada salva a sua). NPC com ficha ainda usa "Gerenciar ficha" e a edição de identidade |undefinedparcial: sem "por ofertas". Moedas: no jogador "Transferir moedas" é só uma janela preparada e desativada (falta a operação protegida no banco); no NPC o botão não existe. Padronização dos inventários **pendente** |undefinedcartões já respondiam à largura do grupo (container queries, 6→3→2); barras discretas. Conferência com dois grupos lado a lado **não refeita** |undefinedconcluído: um "Fonte e tradução" recolhido, só na aba Ficha |undefinedparcial: mesma ficha, nome na janela, barra de PV, um Editar, menu com "Abrir no Bestiário"/"no outro grupo" (abre a criatura do catálogo, **não a instância**), aba Identidade, tesouro com ação compacta, notas já salvavam sozinhas. Altura da janela e estado comum Encontros/Iniciativa **não revistos** |

Fonte de verdade de produto. Atualizada em **05/12/2026**. Lançamento: **12/12/2026**. Decisões anteriores incompatíveis estão substituídas; o texto antigo fica no histórico do Git. Aqui está o que foi **decidido**; o estado de implementação está na seção 9. Como o sistema é construído: [ARQUITETURA.md](ARQUITETURA.md).

## Continuidade da preparação de campanha (08/12/2026)

A próxima revisão usa ofertas vinculadas a exemplares de um inventário físico de NPC, local ou recipiente. Cada recipiente tem suas próprias moedas. O comércio poderá aparecer em vários registros e a venda poderá creditar um titular financeiro escolhido.

O cliente permite incluir itens em lote, criar itens personalizados pelo seletor, editar moedas de recipientes no próprio inventário, consultar locais filhos e navegar pelos ancestrais autorizados. A interface de comércios por ofertas agrupa exemplares pelo inventário de origem, permite vínculos múltiplos, edição em lote e venda com pagamento opcional ao titular selecionado. Os estoques anteriores seguem disponíveis até a conversão. O índice de locais abre níveis e mantém a busca global. O cadastro de NPCs e locais permitidos oferece a configuração de comércio após salvar o registro quando a API de ofertas está disponível. O encontro permite preparar tesouro da execução, criar recipiente persistente ou vincular um existente. Permanecem pendentes a apresentação por abas nos locais, a associação direta a inventário próprio de local no encontro e os metadados de descrição e imagem dos recipientes persistentes.

Produção tem duas lojas legadas com 13 linhas de itens no total. As migrações 0042 (`20261207164301`) e 0043 (`20261207212935`) constam no histórico de produção. As migrações 0044, 0045 e 0046 foram validadas em banco descartável e aguardam aplicação. O cliente consulta as capacidades do banco antes de oferecer os novos fluxos. A 0046 instala a conversão, que é acionada separadamente por campanha após combinar a janela de transição com o mestre.

O fluxo de desenvolvimento e validação local está em [Configuração do GitHub](CONFIGURACAO-GITHUB.md).

## Obtenção de tesouros de criaturas (08/12/2026)

Cada ocorrência de item pode ter uma CD opcional. A configuração da criatura guarda o tipo de teste, o tempo e o limite de tentativas. O mestre digita o total e o mesmo teste libera cumulativamente todas as CDs iguais ou menores. Os resultados pertencem à instância. Resultados não obtidos ficam visíveis ao mestre e não entram na distribuição normal. Uma correção do último resultado exige ação explícita. Criaturas vivas ficam fora da seleção coletiva. O mestre pode permitir a entrega narrativa a partir do tesouro individual.

A lista de encontros usa linhas com nome, estado e contexto. A página individual usa o nome como título e mostra PV e resumos por criatura. O editor usa uma linha de item no desktop e duas quando necessário no celular, com quantidade e CD juntas. Itens, moedas e sobras seguem na janela compartilhada de distribuição. O encontro guarda apenas referências a recipientes persistentes.

A obtenção usa campos opcionais do JSON privado do encontro e é filtrada na interface. Nenhuma migração nova foi necessária para a persistência destes campos. As migrações comerciais 0044–0046 seguem pendentes no ambiente hospedado.

## Finalização dos encontros (08/12/2026)

A seleção de criaturas abre obtenção coletiva, com uma entrada por criatura derrotada, prévia cumulativa e gravação em lote. A mesma seleção distribui os itens liberados, preservando a origem. A edição coletiva reaproveita os itens idênticos dos selecionados e preserva seus IDs. A ficha de instância abre PV e CA do encontro e permite consultar a base no Bestiário. A distribuição começa com a quantidade disponível e coloca as opções avançadas junto da linha.

Pendências incluem proteção adicional de CD no servidor, ativação e conversão das migrações comerciais, vínculo direto de inventário de local ao encontro e validação com a conta real de jogador.

## Regra permanente: preservação de dados (07/12/2026)

O Compêndio é usado em campanhas reais. Vale para toda alteração futura:

- Nenhuma implementação, migração ou reformulação pode apagar ou reinicializar campanhas, personagens, inventários, NPCs, locais, documentos, imagens, anotações, encontros ou outros dados dos usuários.
- Alterações estruturais exigem migração compatível com os dados existentes (campos novos opcionais ou com valor padrão).
- Operações potencialmente destrutivas exigem backup verificável e autorização expressa.
- Testes usam ambientes e dados isolados, nunca campanhas reais.
- Publicar uma versão nova não pode interromper campanhas em andamento.
- Abrir ou editar uma ficha salva não pode adicionar, remover ou trocar nada sem um pedido explícito.

## 1. Objetivo e limites

Mestrar uma sessão completa de D&D 5e (regras de 2014) no Compêndio. Priorizar o essencial, estabilidade, integração e reuso. Evitar retrabalho, testes excessivos, PRs pequenos e implementações paralelas. Interface em pt-BR, ícones SVG (sem emojis), vocabulário: salvaguarda, círculo, metros. O Compêndio 1.0 (`rastreador-dnd`) não é alterado.

**Fora desta versão:** mapas interativos, automações avançadas, quadro infinito, Assimilação RPG, economia simulada (reabastecimento, carrinho, lucro), pastas/etiquetas/coleções/subpáginas nas anotações, segunda Enciclopédia. A substituição do AFFiNE foi abandonada.

## 2. Funcionalidades existentes

Campanhas com mestre e jogadores; criação, evolução e edição de personagens; fichas; inventário, moedas, sintonização e identificação por exemplar; catálogo de itens, magias, regras e bestiário SRD; NPCs (com ou sem ficha); locais e organizações; documentos físicos; conhecimento revelado pelo mestre; Diário; anotações; encontros preparados; Iniciativa (só do mestre); loot com entrega atômica; vínculos e referências `@`; navegação por abas com até dois grupos no desktop.

## 3. Regras permanentes

- **Privacidade e isolamento:** nada atravessa campanhas; a barreira é o servidor (RLS e funções), nunca a interface. A ficha é privada (dono e mestre); os demais veem só a identidade publicada. Jogadores nunca recebem estatísticas de monstros nem anotações privadas do mestre.
- **Integridade:** entregas, transferências, consumos e vendas são atômicos e idempotentes; itens não se duplicam; dados existentes não são apagados.
- **Itens:** o catálogo oficial é consultável e adicionável pelos jogadores (identificado). Entrega e loot de item mágico começam não identificados, salvo escolha do mestre; o próprio dono identifica. Transferência preserva o estado. Bônus automático só em Arma, Armadura e Munição +1/+2/+3. Limite de três sintonizados.
- **Iniciativa:** exclusiva do mestre. PV e condições têm uma única fonte (a ficha). 0 PV não é morte; a morte é confirmada pelo mestre.
- **Ciclo de vida:** o jogador renuncia ao controle e o mestre decide; só a exclusão definitiva apaga. Uma identidade por NPC e por personagem.
- **Navegação:** clique substitui a página da aba, com histórico; contexto abre em nova aba ou no outro grupo; no celular a página ocupa a tela. Operação sem suporte no banco aparece desabilitada e explicada.

## 4. Identidade, ficha, itens e consumíveis (PR 1)

**Identidade**
- Campos organizados por finalidade, sem blocos grandes "público" e "privado"; ocupação, naturalidade e residência próximos (mesma linha no desktop). Mesma organização na leitura e na edição.
- A visibilidade é configurada no próprio campo; não há seção de identidade pública.
- Nome e raça: verdadeiro (olho), oculto (cadeado) ou outra informação (usuários), em janela flutuante; abaixo do campo, só "Visível: …".
- Alcunha, Descrição, Ocupação, Naturalidade, Residência: público ou privado (um toque).
- Classe, nível e retrato: sempre públicos e verdadeiros, sem controle. História, Vínculos pessoais, Observações: sempre privados (cadeado fixo).
- Só nome e raça podem mostrar informação diferente; escolhas antigas de classe, nível ou alcunha inventada deixam de valer na próxima gravação da identidade. Nome oculto exige alcunha ou nome público.
- Os outros jogadores veem só os campos públicos, sem cadeados nem menção a campos privados.
- Botão "Editar identidade" posicionado no cabeçalho. Sem avisos persistentes de "personagem salvo"; indicação discreta de salvamento.
- Não há campo de "nome verdadeiro secreto" (pode ir na história privada).

**Descrições de itens:** parágrafos e separação lógica, preservando as regras na íntegra; a mesma descrição no catálogo, inventário, entrega e loot.

**Consumíveis:** em fórmulas com dados e modificador, o jogador informa a soma dos dados; o sistema soma o modificador e mostra o total (2d4+2: informa 2 a 8). A cura efetiva respeita o PV máximo.

**Curar outro personagem:** usa o consumível sobre outro personagem, com os seletores de destinatário e a infraestrutura de transferência; consumo e cura atômicos. Quem estava com 0 PV e recupera PV: salvaguardas contra a morte zeradas e inconsciência por 0 PV removida; demais condições (inclusive Caído) preservadas; ficha e Iniciativa atualizadas. Cura comum não ressuscita.

**Confirmações:** diálogos do aplicativo no lugar das confirmações do navegador nos fluxos modificados (inclui encerrar sintonização).

## 5. Documentos, imagens, Diário e Anotações (PR 2)

**Imagens**
- A janela "Imagens padrão" é substituída por galerias ligadas a itens e a tipos de documento: várias imagens, sem limite arbitrário, nome por imagem, uma padrão; adicionar, renomear, excluir, definir padrão. "Gerenciar imagens" no menu de reticências do registro; sem página própria.
- Criar, editar e entregar permitem escolher imagem existente ou enviar nova; arquivos reutilizados.
- A aparência pertence ao exemplar e acompanha transferências, vendas, inventários e loot. Trocar a padrão não altera exemplares personalizados. Não apagar arquivo em uso.
- Isolamento por campanha e permissões do mestre; a galeria não revela item mágico não identificado. A imagem padrão não pisca antes da personalizada.

**Documentos**
- Tipos: Carta, Mapa, Livro, Bilhete, Diário, Documento. Os tipos não físicos antigos (Item mágico, Artefato, Objeto relevante, Pista, Rumor, Segredo) saem da interface; "Diário encontrado" passa a "Diário". Dados preservados.
- Só **Liberado / Não liberado**: sem níveis, nome provisório, descoberta parcial, visibilidade por campo, prévia de conhecimento ou vocabulário de descoberta. O mestre libera e retira. Entregar a personagem de jogador libera para todos os jogadores; entregar a NPC não. Transferir, perder ou descartar não retira a liberação. Posse não é permissão de leitura. Anotações privadas do mestre continuam privadas. O sistema de conhecimento continua para monstros, NPCs e demais registros.
- Editor "Editar documento": Nome, Tipo de documento, Remetente e Destinatário (se aplicável), Imagem, Conteúdo (BlockNote), Anotações privadas do mestre.
- Leitura em área de pergaminho discreta: fundo claro, serifa legível, largura confortável, sem fontes manuscritas. Informações administrativas fora dela. Mesmo leitor no Compêndio e no inventário.
- Menu de reticências nos cartões e na página: Editar, Liberar documento / Retirar liberação, Gerenciar posse, Excluir (mais as opções de navegação do dispositivo); sem botão Editar separado. Ações do inventário não mudam. Filtros de conhecimento viram filtros de visibilidade.

**Referências `@`:** texto de exibição editável; link em negrito, mesma cor, sem sublinhado; navegação existente; registro não autorizado aparece como texto comum. O formato guardado é `@[nome](id)`; o editor mostra só o nome. Além dos registros da campanha, citam-se criaturas (mestre), itens e magias do catálogo.

**Diário**
- Lista com busca, filtros publicado/rascunho, título, data no mundo, prévia, indicador discreto de visibilidade e reticências. Abre em leitura; o mestre edita pelas reticências; jogadores veem só os publicados.
- Leitura confortável (sem pergaminho); BlockNote, referências e salvamento automático; publicar é separado de salvar. "Descobertas ligadas" vira "Documentos vinculados", compactos e clicáveis. Sem botões de voltar redundantes; sem textos do editor em inglês.

**Anotações (mestre e jogadores, desktop e celular)**
- Modelo das anotações pessoais do celular: lista com busca, título, prévia, data da última edição, reticências, botão nova anotação, BlockNote, salvamento automático e referências. Não abre a última automaticamente. Privadas.
- Seções, colunas, cartões de quadro, arrastar e quadros saem da interface; código e dados são mantidos desativados (sem chave de ativação). Anotações existentes continuam acessíveis, sem duplicar nem perder.

## 6. NPCs, inventários e comércio (PR 3)

- NPC tem inventário com ou sem ficha. Ficha adicionável depois (em branco, Bestiário ou criador) preservando id, relações, histórico e inventário. Só NPC com ficha entra na Iniciativa.
- Quatro conceitos, uma infraestrutura (`codex_storages`): **Inventário** (o que um personagem ou NPC carrega), **Comércio** (estoque à venda, `kind='estoque'`), **Recipiente** (baú, cofre, barril, `kind='deposito'`) e **Tesouro** (recompensas e recipientes do encontro, a coletar). A palavra "Depósitos" não aparece mais na interface. Um comércio ou recipiente é um registro independente com NPC e local opcionais (um, os dois ou nenhum; vários por NPC e por local); o estoque é um só e NPC e local o leem. Sem categoria global na navegação.
- Inventários, estoques e preços são só do mestre; visibilidade narrativa não dá acesso.
- Preço unitário sugerido pelo catálogo e editável; sem preço: "A negociar".
- O mestre vende (NPC → personagem), compra do personagem, transfere sem custo, recebe, move entre depósitos e ajusta moedas. Venda: personagem, quantidade e preço negociado; item, débito e crédito numa transação, preservando exemplar, imagem e identificação. O preço negociado não muda o do estoque. Vender não revela o NPC. Documentos seguem a regra de liberação.

## 7. Encontros, criaturas e Iniciativa

- Lista com busca e filtros por estado (Todos, Preparados, Em andamento, Concluídos); o cartão abre o encontro e a administração fica nas reticências.
- Cabeçalho com estado, uma ação principal (Iniciar, Concluir, Atualizar do combate, Restaurar) e reticências. Iniciar pergunta: com ou sem combate. Quatro seções recolhíveis: Descrição, Criaturas, Tesouro geral, Recipientes.
- Criaturas sempre individuais; iguais são agrupadas só na tela. Grupos antigos são separados ao abrir o encontro ainda não iniciado. Uma janela de edição (valores, iniciativa, notas, tesouro e, para NPC, o inventário real) e edição em lote que só muda o que foi preenchido.
- Recipientes pertencem ao encontro, com tipo e CDs opcionais de descobrir e abrir (referência do mestre: nada é rolado nem bloqueado). Não há mais vínculo de recipientes do Compêndio; vínculos antigos continuam visíveis para coleta.
- Na interface, "Tesouro" substitui "Loot". Distribuição e entregas continuam atômicas; restaurar não desfaz entregas.
- Identidade estável compartilhada com a Iniciativa; quem já está no combate não entra de novo.
- Limites: a Iniciativa ainda não agrupa criaturas iguais; grupo antigo já iniciado continua como "×N" até restaurar.

## 8. Processo

- Ordem: PR 1 → PR 2 → PR 3 → PR 4, cada um integrado antes do seguinte quando possível; depois estabilização final (verificações completas, fluxos de mestre e jogador, persistência, permissões, desktop/celular, migrações, publicação), sem funcionalidades novas.
- Testes: ver ARQUITETURA.md. Ao fim de cada PR: tipos, build, testes unitários relacionados e E2E só dos fluxos alterados.
- Autorizado pelo responsável (05/12/2026): branches, commits, PRs, integração dos PRs aprovados, migrações após verificação de segurança e documentação, sem pedir aprovação para decisões rotineiras. Nunca afirmar que algo foi integrado, publicado ou aplicado sem verificar. Nunca pedir nem gravar senha, token ou chave secreta.
- Cada PR relata: funcionalidades, PR e commit, testes executados, migrações, situação de integração/publicação, problemas restantes e próximo passo.

## 9. Estado e pendências

| Etapa | Situação |
|---|---|
| Base até o PR #182 (instância única de ficha) | integrada na `main` |
| PR 1 — identidade, ficha, consumíveis | integrado na `main` e publicado (6f5df71); 0031 aplicada em produção |
| PR 2 — documentos, Diário, Anotações, identidade | integrado na `main` (0522349); 0032 aplicada em produção; galerias de imagens na linha abaixo |
| PR 3 — NPCs, inventários, comércio | integrado na `main`; 0033 aplicada em produção; depósitos, estoque, preços e comércio atômico implementados |
| PR 4 — encontros, criaturas, Iniciativa | integrado na `main`; criaturas individuais (quantidade só na criação), cartão com menu, lote, envio à Iniciativa com modificadores e rolagem; sem migração. Recipientes de encontro ainda usam o formato do encontro, não os depósitos da 0033 |
| Galerias de imagens (pendência do PR 2) | integrada na `main`; 0034 aplicada em produção. Galeria por tipo de Descoberta/documento (várias imagens nomeadas, uma padrão), "Gerenciar imagens" no menu do registro. Galerias por item e aparência por exemplar: ver a linha da migração 0035 abaixo |
| Conclusão visual dos PRs 1–4 e comércio pelos locais (branch, na `main` após o push) | **Concluído**: campos padronizados por tema; Anotações com lista lateral recolhível, autosave, menu e retorno claros; Diário com edição centralizada e Publicar independente; Iniciativa com faixa de retratos, linha estável, popovers que se reposicionam, busca recolhível e loot individual editável em combate; Encontros como lista com menu; Personagens com nome sem truncamento desnecessário e NPCs sem ficha listados; página do NPC com cabeçalho compartilhado e quatro abas; inventário e moedas compactos com "Adicionar item"; formulário do NPC compacto (ocupação, naturalidade e residência na mesma linha) com editor de blocos nos campos narrativos; comércio na página do local reutilizando os depósitos do NPC (mesmas linhas, sem duplicar estoque). **Migração 0035 (proposta)**: galerias de imagens por item do catálogo e aparência por exemplar que viaja em venda, transferência, depósito, loot e identificação; interface "Gerenciar imagens" no menu do item. **Pendente 2.1**: cobrança de serviços (hospedagem, reparo etc.) sem item, que pede uma operação atômica de moedas nova no banco. **Limites conhecidos**: loot de NPC com inventário próprio só se edita na página do NPC; recipientes de encontro ainda não usam `codex_storages`; transferência entre dois depósitos de um local é gratuita; em modo demonstração o comprador de uma venda é um NPC (não há fichas de jogador). Verificação: tsc, Vitest direcionado, conferência visual em desktop e celular na demonstração (não valida persistência, permissões ou transações reais). |
| Migração 0035 — galerias por item e aparência do exemplar | **0035 aplicada em produção (06/12/2026, registro 20261206131613)**: `supabase/migrations/0035_galerias_de_itens_e_aparencia.sql` (+ reversão e testes PGlite `aparencia-0035.test.ts`). **0039 aplicada em produção (06/12/2026, registro 20261206134906)**: `codex_item_images` passa a exigir a posse do exemplar (jogador) em vez de só a participação na campanha. Cliente pronto e compatível com o banco sem a 0035 (a interface de galeria só aparece quando `codex_item_gallery_capability` existe). Depósitos sem conteúdo mostram um estado vazio com "Criar depósito". Verificação: SQL em PGlite, tsc e Vitest direcionado; conferência visual na demonstração; nada validado em produção. |
| Padronização de vendas, compras, transferências e loot | **Implementada**: janela única de movimentação (`src/itens/Movimentacao.tsx`: venda, compra, transferência e coleta de recipiente) e de distribuição de tesouro (`src/itens/Distribuicao.tsx`), com seleção múltipla direto nas listas de origem (estoque, recipiente, inventário de NPC, loot do encontro e da Iniciativa, recipiente no encontro); uma linha compacta por item (imagem, nome, quantidade com − e +, preço unitário com moeda, subtotal, X), total por denominação, pagamento automático opcional (começa desmarcado), uma única confirmação. Substitui a antiga janela "Negociar" e o "Distribuir" por linha. **Migração 0041 aplicada em produção (06/12/2026, registro `20261206232344`; não reaplicar)** (`codex_trade_batch`, `codex_loot_deliver_batch`, `codex_storage_loot_collect_batch`): o cliente a detecta por `codex_movement_capability`; em bancos sem ela move uma linha por operação. O inventário da ficha do personagem mantém o diálogo próprio (também usado pelo jogador). Testes: `supabase/movimentacao-0041.test.ts`, `src/itens/movimentacao.test.tsx`, `src/npc/vendaEmLote.test.tsx`, `src/lootDoCombate.test.tsx`, `e2e/comercio-armazenamentos.spec.ts` |
| Reformulação de comércio, recipientes e locais | **Implementada** (sem alterar migrações aplicadas): cartões clicáveis e janela de loja no lugar dos depósitos expansíveis; aba Comércio do NPC só quando há comércio/recipiente (opção discreta no Inventário); seções Comércios e Recipientes na página e na janela de consulta do local (causa do bug: só apareciam na página inteira); janela única de adicionar item; menus de reticências fixos, sem corte; "Registrar como descoberta" removido dos menus de inventário; recipiente do Compêndio vinculável a encontro, com coleta que retira do original. **Migração 0040 aplicada em produção (06/12/2026, registro 20261206191329)** (religar NPC/local e coletar do recipiente no encontro); o front funciona sem ela. Testes: `supabase/armazenamentos-0040.test.ts`, `src/npc/armazenamentos.test.tsx`, `e2e/comercio-armazenamentos.spec.ts` |
| Estabilização final | feita: CI (E2E e publicação) verde em 5581823; Vitest 1988, tsc e build ok. Migrações 0031 a 0034 aplicadas em produção (aplicação e verificação das funções e do RLS feitas pelo William/ChatGPT); falta conferir à mão os fluxos reais (venda com moedas, galerias, documentos liberados) |

Migrações: situação em [../supabase/migrations/LEIA-ME.md](../supabase/migrations/LEIA-ME.md). O responsável informou a 0030 aplicada em produção (não verificado por quem registrou).

## Consolidação (06/12/2026): estado e continuação

**Feito e publicado**: Diário no celular (atalho "Ver todo o Diário" na página inicial e navegação anterior/seguinte/lista na leitura; `e2e/diario-celular.spec.ts`); janela de movimentação refinada (colunas fixas, rótulos no celular; as imagens azuis das capturas são o pixel de teste do E2E, não um defeito); transferência da ficha na mesma janela (`transferir_item`, permissões do jogador intactas); ataque desarmado e Artes Marciais, valores de classe (`src/criador/valoresDeClasse.ts`: CD de Ki, Ataque Furtivo, dano da Fúria, Inspiração de Bardo, ataques por ação) e avisos de dano (`src/vitais/regrasDeDano.ts`: CD de concentração, 0 PV, morte instantânea); matriz de referência em `src/criador/matrizRegras.test.ts`.

**Matriz de regras (A automatizado, S assistido, M manual, P pendente)**: CA (sem armadura, leve/média/pesada, escudo, Defesa sem Armadura do monge e do bárbaro, Couraça de Dragão, estilo Defesa) A; Armadura Arcana, Escudo e cobertura S/M (modificador temporário). Proficiência, perícias, especialização, meia proficiência do bardo, salvaguardas, passivas A. Vantagem/desvantagem M (rolagens do cartão de ataque). Ataque e dano de armas (acuidade, arremesso, versátil, mágicas) A; crítico dobra só dados A; desarmado/Artes Marciais A (novo); Rajada de Golpes e ação bônus de monge S. Recursos de classe: Ki, Fúria, Retomar o Fôlego, Surto de Ação, Imposição das Mãos, Canalizar Divindade, Recuperação Arcana, espaços e Pacto A (usos e recarga por descanso); Pontos de Feitiçaria, Forma Selvagem e Inspiração de Bardo A (existem como recursos); Dados de Superioridade e recursos de subclasses fora do SRD P (exigem recurso personalizado cadastrado pelo mestre). Magias: CD, ataque, espaços, círculo superior A; concentração (limite de uma, teste ao sofrer dano) S (aviso de CD no dano; o controle de uma única concentração é P); salvaguardas contra magias e habilidades S. Descansos curto/longo A (cada recurso tem a sua recarga); resumo do que foi recuperado P. Condições: registro e sincronia com a Iniciativa A; efeitos mecânicos (desvantagem, deslocamento 0, falhas automáticas) S/M. Exaustão por níveis P. Multiclasse P (a ficha usa uma classe). Subclasses: conferir uma a uma é P.

**Próximas tarefas concretas** (por ordem): (1) recursos personalizados do mestre (Dados de Superioridade e subclasses fora do SRD) com usos e recarga; (2) controle de concentração única no estado de jogo (campo `play`, sem migração); (3) resumo de recuperação nos descansos; (4) auditar o loot e o encontro da Iniciativa por criatura repetida; (5) simulação de sessão completa em demonstração; (6) padronizar o cartão de inventário de NPC e de comércio com `CartaoDoExemplar`. Fora do escopo da 2.0 (registrar sem fazer): serviços comerciais automáticos, economia avançada, Iniciativa visível aos jogadores.

**Ações de classe (07/12/2026)**: `src/ficha/acoesDeClasse.ts` (testado) executa Retomar o Fôlego, Surto de Ação, Indomável, Rajada de Golpes, Defesa Paciente, Passo do Vento, Ataque Atordoante, Fúria (estado + resistências), Cura pelas Mãos, Canalizar Divindade, Inspiração de Bardo, Forma Selvagem, Recuperação Arcana, conversão de pontos de feitiçaria, Ataque Furtivo (rola o dano) e concentração única; resumo do que o descanso devolveu. Estado: implementado e testado em unidade; falta validação visual e e2e. Manuais: opções de Canalizar Divindade/subclasse, efeitos de Forma Selvagem, Dados de Superioridade (recursos personalizados), exaustão, multiclasse.

**Atualização (07/12/2026)**: recursos personalizados do mestre (usos e recarga por descanso, `estado.recursos`), exaustão por níveis (0 a 6, efeitos acumulados, deslocamento reduzido, descanso longo tira um nível) e resumo de descanso estão implementados e testados em unidade. Loot por criatura repetida: auditado, ids estáveis `c:<participante>#<n>|<item>` com loot individual por criatura (testes em `src/loot.test.tsx`). Ainda automáticos só em parte: efeitos mecânicos da exaustão (desvantagem, PV máximo pela metade) são lembrados, não aplicados nas rolagens; multiclasse e subclasses fora do SRD seguem manuais. Inventário único (cabeçalho, busca, filtros, lista/grade, moedas) e navegação única da ficha/NPC publicados; cartões de recipiente/loot e validação visual completa seguem pendentes.

**Itens 44 e 45 (pendentes, ordem de execução)**: (a) componente único de inventário (personagem, NPC com e sem ficha, comércio, recipiente, loot) por propriedades/capacidades, com seleção múltipla também no personagem; (b) verificar se moedas do NPC e do comércio são o mesmo saldo; (c) página única de personagem/NPC (cabeçalho, abas, identidade, habilidades quando houver ficha, comércio e recipientes como capacidades); (d) trocar "Descobertas relacionadas" por "Documentos relacionados"; (e) estados vazios discretos. Não migrar dados antigos sem checar vínculos.

**Exaustão automática (07/12/2026)**: nível 1 marca desvantagem em perícias e iniciativa da ficha; 2 reduz o deslocamento à metade; 3 aplica desvantagem automática nos acertos rolados na ficha e marca as salvaguardas; 4 reduz o PV máximo exibido e usado por cura/descanso à metade (valor original preservado, volta quando o nível baixa); 5 zera o deslocamento; 6 mostra alerta de morte. Parcial: a Iniciativa (combate) não lê a exaustão do personagem; a rolagem de iniciativa do combate aceita desvantagem (`rolarD20`) mas não é acionada por ela. Testes em `estadoJogo.test.ts` e `rolagens.test.ts`.

**Fichas e NPCs unificados (itens 44 a 50, 07/12/2026)**: todo NPC usa a mesma casca (`ficha-cabecalho` + navegação arredondada + região de conteúdo), com ou sem ficha: o cabeçalho tem retrato, nome, alcunha, resumo, **Editar** e **menu de reticências** nas mesmas posições em todas as abas (`acoesDoRegistro.ts` leva as ações do registro ao cabeçalho da ficha; o Editar muda de ação conforme a aba, não de lugar). NPC sem ficha só oculta Ficha e Habilidades; "Adicionar ficha" está no mesmo menu. A identidade do NPC prevalece sobre a criatura-base (alcunha do NPC; o nome em inglês da criatura deixou de aparecer). Identidade: Ocupação, Naturalidade e Residência lado a lado, com o nome do local vinculado clicável no próprio campo (NPCs e personagens jogadores); Descrição, Rumor e História com título; "Registros relacionados" só traz vínculos sem campo próprio; Documentos relacionados é uma lista direta de cartões (imagem, título, tipo · relação, remetente) sem expansão em níveis. Habilidades e ataques de criaturas usam o mesmo cartão expansível da ficha de personagem (`LinhaHabilidade`). Moedas do NPC no comércio: mesmo painel, saldo exibido com contraste normal e sem controles de edição. Testes: unidade (`conhecimento.test.tsx` confirma um só registro, o mesmo id e a identidade intacta ao associar a ficha) e e2e `npc-unificado.spec.ts` (geometria do cabeçalho idêntica entre abas, com e sem ficha).
**Investigação da duplicidade do Aldric (item 48)**: o banco associa a ficha ao registro existente (0022: `character_sheets.character_id = campaign_codex.id`, sem inserir outro NPC). A Enciclopédia soma duas fontes por desenho (registros do Compêndio e identidades de personagens, `useLinhasCampanha`), com ids distintos por construção; a fusão por id em `consulta.tsx` garante uma linha por entidade caso a fonte de personagens devolva a ficha de um NPC. Sem acesso aos dados reais da campanha (não alterados), a causa mais provável dos dois Aldric é um segundo registro cadastrado: nada é mesclado ou excluído automaticamente. Pendente: um modelo único de entidade (identidade + ficha + inventário + vínculos) resolvido antes das interfaces, também para Iniciativa, Encontros, transferências e pesquisa global; hoje esses consumidores leem as fontes separadas.

**Multiclasse (07/12/2026)**: integrada à ficha e ao Subir de nível (regras em `src/criador/multiclasse-2014.ts`). Ficha e NPC têm aba Magias quando há conjuração; Habilidades reúne ações e recursos num cartão por habilidade, com favoritos.
**Golpe Divino (paladino, 2º nível ou mais)**: ação de classe que gasta o espaço escolhido e rola (1 + círculo)d8 radiante (máximo 5d8, +1d8 contra morto-vivo ou ínfero, crítico dobra os dados). Testado. Bruxo: espaços de Pacto recuperam no descanso curto (já coberto). Patrulheiro: sem ação ativa fora de magias no SRD (Marca do Caçador é magia com concentração).

**Simulação de sessão (07/12/2026)**: `src/simulacaoDeSessao.test.ts` encadeia os motores reais numa sessão: criação de guerreiro, paladino e mago no 5º nível, evolução ao 6º (PV e espaços), combate com iniciativa (desvantagem por exaustão), ordem e rodadas, Retomar o Fôlego e Golpe Divino consumindo recursos, concentração e CD ao sofrer dano, criaturas derrotadas, loot individual por criatura até "distribuído" sem pendências, descanso curto e longo (exaustão cai um nível). É teste de motores; a validação pela interface continua nas specs e2e (`npc-unificado`, `comercio-armazenamentos`, `compendio-*`).

## Revisão integrada (07/12/2026): estado e continuação

**Feito**: criador começa sem raça, classe e origem (`aEscolher` no rascunho; o motor usa um valor provisório), lista recolhe após a escolha; compra de pontos começa em 8; PV rolados começam vazios e dispensam confirmação; equipamentos iniciais sem confirmação, com nomes do catálogo, consulta do item, seleção em janela e "Começar equipado" (`src/criador/equipamentoInicial.ts`, `EscolhasEquipamento.tsx`); Revisão resolve escolhas pendentes na própria etapa. Ficha: dano desarmado sem Artes Marciais; Arma Sagrada e Expulsar o Profano gastam o mesmo Canalizar Divindade; favoritos movem o cartão (Habilidades e Magias), com filtro e ordem; bloco de história saiu da aba Ficha (fica em Identidade); abas não quebram palavras; rodapé das regras e "Tudo salvo" deixaram de ocupar espaço. Sem migração.

**Segundo lote (07/12)**: estilo base para botões, `.link`, `.icon-btn`, checkboxes e radios (`src/style.css`); "Começar equipado" em cartões com CA e mãos; a ferramenta escolhida na origem entra no inventário; configurações do criador em blocos recolhíveis; estilos de luta com descrição. Os quadrados azuis das capturas são a imagem de teste do E2E; o aviso de armazenamento experimental só aparece sem servidor.

**Terceiro lote (07/12)**: melhoria de atributo por pontos e compra de pontos em cartões; abas fixas no celular; Arma Sagrada nos ataques; favoritas só na aba própria; concentração compacta; ficha salva não recebe equipamento inicial sozinha; galeria do item em grade (janela própria) e imagens de itens sem piscar; distribuição de tesouro abre com todos os personagens marcados.

**Simulado com dados na demonstração**: encontro com 3 goblins e baú, envio à Iniciativa, distribuição de moedas, anotação com referência clicável, galeria com duas imagens.

**Falta validar à mão, numa campanha de teste** (a demonstração não imita o servidor): moedas e itens distribuídos aparecendo no inventário dos personagens; aparência do exemplar após transferência e comércio (conferida só no código, migração 0035); layouts no aparelho real.

**Não conferido**: simulação encadeada de paladino, bárbaro, arqueiro e conjurador numa mesma ficha salva; NPC e tesouro geral dentro do encontro simulado; comparação tela a tela dos layouts 16 a 19.

**Quarto lote (07/12)**: faixa de turnos recentraliza quando muda de largura (causa da falha no CI); tesouro do combate com ações principais visíveis e o resto no ⋮; "Carregando personagens" antes de dividir moedas; galeria com cartões de mesma altura; rótulos técnicos "SRD/2014" removidos das telas (atribuição legal mantida na Conta); abas da ficha compactas e aviso de pendências clicável; Cura pelas Mãos em si ou em outro, na janela de destinatário da poção; espaços de magia no bloco Conjuração, com Magia de Pacto separada.

**Migração aplicada**: `0042_cura_pelas_maos.sql` (aditiva), registrada como `20261207164301`.

**Outras curas** (Curar Ferimentos, Palavra Curativa etc.): podem reusar a janela de destinatário, mas precisam de uma função no servidor que cobre o espaço de magia e cure o alvo na mesma operação. Não implementado.

**Simulado (07/12)**: paladino, arqueiro, bárbaro e conjurador em ficha salva; grupo de criaturas com tesouro individual e tesouro do combate no celular e no computador.

## Correções consolidadas dos testes de usabilidade (07/12/2026)

**Decisões definitivas**

- Encontro tem uma página só (descrição, criaturas, tesouro geral, recipientes), igual antes, durante e depois do combate. Não há "Andamento do tesouro" nem aba de tesouro encontrado.
- O encontro acompanha o combate sozinho (PV, condições, derrotados, nome, iniciativa). "Atualizar do combate" ficou no menu só como reserva.
- Distribuição sem coleta manual: escolher a origem, os itens e os destinatários, confirmar. Uma única janela para Encontros e Iniciativa. Tesouro de criatura viva só sai por escolha explícita.
- Nome público: "Nome" mostra só o nome, "Alcunha" só a alcunha, "Nome e alcunha" os dois.
- Conjuração com as duas mãos ocupadas avisa antes de gastar qualquer coisa; a confirmação cobre talento ou decisão do mestre (`src/ficha/componentes.ts`).
- Documentos sem imagem própria mostram o ícone do tipo; imagens enviadas pela campanha continuam.

**Não reproduzido**: erro "Error rendering component" ao jogador abrir a própria ficha. A causa original não foi identificada. A página passou a oferecer recuperação e exibir o erro.

**Falta validar** com conta de jogador e dados reais, e em aparelho físico: ficha própria, distribuição chegando aos inventários, sincronização encontro/combate, conjuração com escudo.

**Migração em produção**: `0042_cura_pelas_maos.sql`, registrada no Supabase como `20261207164301`.

**Ficou incompleto neste lote**: linhas de tesouro dos encontros ainda não usam o componente visual do inventário (sem imagem do item; o ajuste de itens é um bloco recolhido à parte); não foram revisados de novo a identidade em seletores e menções, os campos do paladino, a galeria de itens, o leitor de documentos, a navegação por abas e o celular tela a tela. Conjurador de Guerra não é detectado (usa-se a confirmação).


### Retomada da estabilização em 07/12

- Tesouro em Encontros e na Iniciativa usa a estrutura visual do inventário, incluindo no editor. Nos tesouros em andamento, o ajuste de item do tesouro geral e da janela individual na Iniciativa abre pelo menu da própria linha. Criaturas derrotadas têm ação direta para distribuir todos os itens e moedas disponíveis da instância. A seleção coletiva aceita grupos e mantém a marcação por instância.
- A página exibe iniciativa, condições e PV temporários das fichas sincronizadas pela Iniciativa. A barra de PV e as linhas de tesouro ocupam a largura útil do cartão.
- Próximo ponto em combate e tesouro: validar em navegador a jornada completa com inventários e histórico em ambiente com a 0043.

- Conjuração reconhece o talento concedido Conjurador de Guerra para gestos com arma e escudo. Arma Sagrada ganhou valores próprios, e o ataque desarmado comum oferece dano fixo na interface. Ainda falta validar a ficha de Gibraltar com a conta e os dados que apresentaram a falha.

- Abrir fichas pela Iniciativa e lista de criaturas preserva a aba de origem. As menções e os seletores de entrega, distribuição e comércio reaproveitam a apresentação de nome e alcunha. O leitor limita a coluna de texto, mantém a área de leitura na largura do cartão e abre referências autorizadas no inventário. A movimentação permite quebra de linha em nomes longos.

- Diagnóstico de Gibraltar em produção, somente leitura: ficha e nota ativas e do mesmo titular, Jogador Teste ainda é membro da campanha e satisfaz o predicado de leitura da ficha. O inventário contém 17 entradas com quantidades numéricas, e os campos de atributos, recursos, PV e escolhas têm os tipos esperados. Falta reproduzir a abertura com a sessão real pelo Início e pelo Compêndio e capturar a pilha do navegador se houver erro.

- Verificação em navegador local: a ficha de demonstração abriu pelo Início e pelo Compêndio em 390 e 1440 px, com itens personalizados e não identificados. Isso ainda precisa ser repetido com Gibraltar na sessão real. Uma mudança na quantidade disponível durante a distribuição agora bloqueia a confirmação e mantém a janela aberta com a orientação de repetir a seleção.

- O envio à Iniciativa usa Destreza do Bestiário ou da ficha de criatura do NPC, e a iniciativa calculada da ficha guiada. A entrada manual continua disponível. O valor aplicado no envio já aparece no encontro e o combate usa o total informado.

- Sentido Divino consome seu próprio uso. Arma Sagrada associa o efeito à arma equipada escolhida e divide a reserva de Canalizar Divindade com Expulsar o Profano. O ajuste foi validado na aba Habilidades com duas armas distintas.

- Banco local descartável: o cenário com cinco goblins, um NPC, dois destinatários e um baú confirmou a entrega individual, a distribuição de várias origens, as sobras, o estoque original, os registros de entrega e o fim do combate. A migração 0043 permite escolher o baú junto com outras origens e confirmar uma única vez. A transferência mantém o exemplar e retira os itens e as moedas do estoque original. O teste local cobre permissões, retirada de baú sem vínculo, repetição e reversão de um lote inválido.

- Publicação da 0043: o cliente detecta a função nova. Com a migração ausente, o recipiente vinculado continua exibindo o fluxo legado de coleta. Aplicada em 07/12/2026, mediante autorização expressa, no registro `20261207212935`. A função de capacidade respondeu em produção, a execução anônima foi negada pelo privilégio e a distribuição continuou sob as permissões e a RLS do chamador.

- A validação de conjuração distingue focos arcanos, druídicos e sagrados pela fonte da magia. A ficha pede confirmação para materiais com custo ou consumidos antes de gastar espaço. O ajuste de quantidade desses materiais continua manual no inventário.

### Ponto de continuidade

- PR #184, branch `codex/estabilizacao-2-0`. Última alteração de teste antes deste registro: `ddf22c4`, com 14 cenários locais aprovados e quatro exclusivos de desktop omitidos no celular. Build final e 457 testes locais direcionados passaram.
- Produção: 0042 aplicada como `20261207164301` e 0043 aplicada como `20261207212935`. A capacidade da 0043 e seus privilégios foram conferidos. O cenário de entrega em várias origens foi executado em banco descartável.
- Retomar pelos checks do PR. Após aprovação, integrar e conferir a publicação. Permanecem a abertura de Gibraltar pela conta Jogador Teste, a validação da distribuição na aplicação publicada, o fluxo direto para o inventário real de NPC, a baixa automática de materiais e a revisão restante de galeria, identidade e responsividade.


## Padronização de interface e navegação (08/12/2026)

| Área | Situação | O que falta |
|---|---|---|
| Moldura das páginas (padrão, leitura, trabalho), botão principal, três tamanhos de janela | V | revisão tela a tela no celular |
| Cartões sem imagem com fundo sólido e rodapé integrado | V | |
| Início sem capa: cabeçalho compacto | V | |
| Navegar na própria aba pelo menu (fixadas preservadas) | V | |
| Ficha completa da criatura individual (Iniciativa e Encontros) | V | atributos e habilidades alterados por instância não existem no modelo de dados |
| Consulta em janela: menu "Abrir", voltar e avançar, magias | P | documentos e entradas do Diário ainda abrem como página; menu de contexto ainda não em todos os registros |
| Menu compacto: Mesa, Campanha, Referência (submenu Regras); Pesquisar (Ctrl+K) | V | |
| Criaturas do encontro sem agrupamento | V | |
| Tesouro do combate em janela | V | |
| Recipientes do encontro: tipo, descrição, CDs e conteúdo no cartão | V | consulta em janela sem editar e imagem própria |
| Seletor de itens lado a lado; consulta de documentos e Diário em janela; Anotações, catálogos | N | |
| Personagens numa única página (aventureiros e NPCs) | P | o menu do mestre abre a lista única, com filtro de ficha; falta retirar a lista antiga do índice de pesquisa |
| Locais por níveis, com caminho de navegação | V | |
| Cartões da Iniciativa compactados | P | mais cartões por linha; botões ainda não revistos |
| Catálogos, Diário, Anotações e Documentos revistos | N | |

Migrações novas nesta etapa: nenhuma.

## Controle de conclusão (08/12/2026, complemento definitivo)

Legenda: **V** concluída e validada em testes locais; **I** implementada, sem validação real; **P** parcial; **N** pendente; **B** bloqueada. "Validada" nunca significa testada com a campanha real.

| Área | Situação | O que falta |
|---|---|---|
| Consulta da instância (PV, CA, nome) e ficha-base separada | I | Encontros priorizam o Tesouro e a Iniciativa a ficha; seletor de criaturas consulta por nome/imagem e adiciona pelo botão + |
| Encontro numa página só, painel com criaturas ao lado do tesouro | V | layouts em grupo dividido e celular revistos tela a tela |
| Descrição narrativa com edição contextual | V | |
| Seleção, edição coletiva, obtenção e distribuição coletivas | I | simulação completa das aranhas (CD 15/18/20) pelo mestre |
| CD de obtenção validada no servidor | I | migração 0047 publicada no repositório, **não aplicada** (ChatGPT) |
| Janela única de distribuição, opções na própria linha | I | agrupamento visual de itens equivalentes não conferido |
| Tesouro individual como inventário selecionável | I | |
| Notas longas fora dos cartões da Iniciativa (recolhidas) | V | |
| Vincular inventário de local ao encontro | I | cliente pronto e condicionado à capacidade; depende de aplicar a 0047 |
| Locais: campos, tipos, ícones, índice, elegibilidade, Rumores | I | página do local com a identidade das fichas (retrato ou ícone, nome, tipo, Editar e abas sublinhadas), conferida na demonstração (09/12) |
| Inventário e Comércio de locais; comércio por ofertas | B | aplicar 0044, 0045 e 0046 e converter as duas lojas legadas (com backup) |
| NPCs: Rumores, naturalidade Desconhecida | I | alinhamento de Ocupação/Naturalidade/Residência não conferido; criar comércio no cadastro depende da 0045 |
| Recipientes: tipo Cadáver | V | |
| Recipientes: imagem, descrição, consulta sem editar (layout 09) | I | imagem própria (retrato reaproveitado) no cartão, na consulta e na edição; ícone do tipo como reserva |
| Seletor de itens lado a lado (layout 08) | I | catálogo e selecionados lado a lado em tela larga (`JanelaAdicionarItem`), empilhado no celular; estado vazio explicado |
| Cartões da Iniciativa e carrossel (layout 07) | P | compactação visual não refeita |
| Fichas, criador, documentos e Diário (item 11) | P | ficha própria de Gibraltar e conta Jogador Teste (dados reais); War Caster não é detectado; galerias e navegação por abas não revistas |

**Próxima ação**: aplicar 0044–0046 (ChatGPT) e validar o comércio; depois a migração 0047 (inventário de local no encontro) e os layouts 08, 09 e 07.

## Explorador, combate e comércio (09/12/2026, issue 186)

Decisão: a barra lateral global no estilo AFFiNE está **descartada**. Valem o menu compacto, os grupos de abas independentes, o explorador lateral dentro das páginas e pop-ups só para ações pontuais e consultas durante o combate.

| Item | Situação |
|---|---|
| Explorador compartilhado (`src/ui/Explorador.tsx`): recolher, redimensionar, busca, rolagem própria, um lado por vez em grupo estreito | feito: Anotações, Diário, Locais, Personagens, Organizações, Documentos |
| Locais em árvore pelos vínculos reais, conteúdo do local no painel e "Sobre" abrindo a ficha | feito |
| Encontros e Regras no explorador; Bestiário, Itens e Magias consultando no painel | **falta** |
| Turnos pulam adversários e neutros a 0 PV (aliados continuam, por testes de morte) | feito |
| Quem entra pela Iniciativa num combate de um único encontro passa a ser do encontro | feito |
| Confirmação de quantidade e iniciativa antes de incluir criatura; janela própria ao finalizar (com "Salvar como encontro" para combate avulso) | feito. Não há "descartar" para combate de encontro: ele já acompanha o combate em tempo real |
| Preço da oferta no clique e ajuste em lote (valor, percentual, catálogo, a negociar, retirar) | feito nas ofertas; quantidade continua sendo a do inventário de origem |
| Recipiente: resumo horizontal e consulta separada da edição | feito; **falta** imagem própria |
| Seletor de itens lado a lado (`JanelaAdicionarItem`) | já existia em inventário, comércio, recipiente e tesouro |
| Menu do ícone sem repetir o menu lateral; destaque duplo Locais/Pesquisar; rolagem dupla pela margem em porcentagem | feito; **não reproduzida** a dificuldade de acessar outra campanha |
| Ficha contextual da criatura (CA duplicada, posições, tesouro), compactação da Iniciativa, seleção e distribuição de tesouro | **falta** |
| Encontros e itens personalizados entre dispositivos | **não investigado** (a demonstração é local; precisa de conta real) |

Migrações novas: nenhuma. Testes: Vitest 2141, E2E padrão 108. Sem validação com a campanha real.

Falhas que já existem na main (conferidas em 09/12/2026, fora desta rodada): 5 de `test:quality` (contraste no Início; largura do criador) e 5 de `test:creator`.

### Atualização 09/12/2026 (2ª rodada)
- Encontros no explorador lateral (busca, criar, rolagem própria); layout interno dos cartões preservado, como pedido.
- Confirmações nativas trocadas por janelas do aplicativo em Encontros, criaturas e recipientes (`useConfirmar`).
- Nome e imagem da criatura abrem a consulta da instância (CA uma só vez, botões Editar e Tesouro); a edição não abre mais a ficha atrás. Cartão mostra "N tipos de itens · M un." em vez de listar os itens e o link "Tesouro de X".
- Recipiente: consulta com moedas em seção própria e inventário com imagens.
- Pendente: imagem própria de recipiente; Regras e catálogos no explorador; seleção/distribuição de tesouro (origens, moedas); investigação de sincronização entre aparelhos; confirmações nativas restantes em outras páginas (Compêndio, Comércio, Personagens).

## Continuidade (09/12/2026)

- **Migrações:** 0044, 0045 e 0046 confirmadas em produção pelo ChatGPT. A 0047 (inventário do local ↔ encontros; hoje `codex_encounter_distribute` só aceita `kind='deposito'`) **não existe no repositório**: precisa ser escrita e aplicada com autorização.
- **Modo local:** "Modo local" aparece só quando não há nuvem (`useNuvem` → `VITE_COMBATE_REMOTO=1` + cliente Supabase). O workflow de produção (`pages.yml`) liga a nuvem; só o `preview-demo` a desliga. Campanha autenticada no site oficial não usa armazenamento local para encontros/combate (há cópia de segurança local `compendio5e:encontros-nuvem:*`, sem apagar dados). Depende de validação manual: encontros criados no desktop aparecendo no celular.
- **PWA (implementada, publicada):** manifesto, ícones (incl. maskable), service worker seguro (só mesma origem, sem cache de dados de campanha, página "Sem conexão"), aviso "Atualizar" protegido por alterações não salvas, aviso de falta de conexão, instruções de instalação em Sobre. Depende de validação em aparelho real (Android/iOS).
- **Testes:** `test:quality` e `test:creator` sem falhas após ajustes (contraste do `.btn-link`, margem da moldura sem rolagem dupla, testes alinhados às decisões de navegação).
- **Comércio por estoque:** edição individual (preço, moeda, quantidade) já existia; adicionada edição em lote ("Preços e quantidades" na barra de seleção) pela mesma gravação do inventário de origem. Teste em `src/npc/vendaEmLote.test.tsx`. Edição de quantidade nos comércios por ofertas continua vinculada ao inventário de origem (não há estoque independente).
- **Ainda pendente:** tesouro/moedas padronizados e seleção múltipla multi-origem, imagens dos recipientes, consulta contextual de criaturas (regras de 09/12), seletor de criaturas com "+", catálogos/exploradores/Locais, confirmações nativas restantes, migração 0047 e validação server-side das CDs de coleta.

- **0047 (proposta, não aplicada):** `supabase/migrations/0047_inventario_de_local_em_encontros_e_cds.sql`. Finalidade: vincular o inventário de um local a um encontro e validar as CDs de obtenção no servidor. Depende de 0035, 0043 e 0044; aplicar depois da 0046; não altera dados. Para o ChatGPT: aplicar o arquivo inteiro no SQL Editor de produção e conferir `select public.codex_encounter_location_inventory_capability();` = true. Sem aplicar, o app continua funcionando (o vínculo de local fica oculto).
- **Tesouro/consulta (09/12):** "Distribuir tudo" do encontro na Iniciativa (criaturas, tesouro geral e recipientes numa janela); consulta de criatura nos Encontros prioriza o Tesouro; seletor de criaturas: nome/imagem consultam e o botão + adiciona; recipientes ganham imagem própria (reaproveita o retrato; ícone do tipo como reserva).
- **Sincronização entre sessões (09/12):** causas prováveis de "só aparece depois do refresh": o combate/encontros (`useLinhaRemota`) só relia ao voltar o foco (sem leitura periódica nem ao recuperar a rede), e as definições/itens personalizados (`useDefinicoes`) não reagiam a `visibilitychange`/`online`/`pageshow` (o aplicativo instalado retoma sem `focus`). Agora: leitura a cada 20 s (combate/encontros) e 30 s (registros e definições) com a janela visível, e releitura ao voltar à aba, ao recuperar a rede e ao retomar o app. Nunca sobrescreve alteração local pendente (conflito continua indo para backup). Teste: `useLinhaRemota.test.tsx`. Validação manual pendente: criar encontro/item no desktop e conferir no celular sem recarregar.

- **Confirmações (09/12):** todas as janelas nativas do navegador (`window.confirm`) foram trocadas pela janela do aplicativo (`ui/ConfirmarGlobal.tsx` para fluxos assíncronos, `ui/Confirmar.tsx` nos componentes); restam só as de `dev/` (piloto interno).
- **Textos:** filtro "Documentos liberados/não liberados"; páginas de raças mostram tamanho em português e deslocamento em metros.
- **Validação manual pendente (ChatGPT/William):** PWA em aparelhos reais; edição em lote de preços no navegador; sincronização desktop ↔ celular; aplicar a 0047; layouts 07 (cartões da Iniciativa), Locais e exploradores revistos tela a tela.

## Rodada de 09/12/2026 (após e58653e2)
- Sincronização periódica: `useLinhaRemota.reler` não sobrepõe leituras (guarda `lendo`) e nunca sobrescreve alteração pendente; `useDefinicoes` não redesenha quando a lista é idêntica e mantém o que já estava se a releitura falhar. `useConhecimento` continua trocando a referência (posses e vínculos dependem dela). Teste direcionado em `useLinhaRemota.test.tsx`.
- Consulta da criatura (`FichaDaInstancia`): cabeçalho único (instância: PV, iniciativa, condições, ações) + abas Tesouro / Ficha completa / Notas, sem repetir PV e CA.
- Seletor de itens: lado a lado só em contêiner largo (≥940px); em grupo estreito/celular empilha, com o selecionado no topo e rolagem própria.
- Distribuição multi-origem: teste direcionado em `lootDoCombate.test.tsx` (quantidade parcial, moedas sem criar sobra, operação idempotente por entrega).
- Locais: "Sobre" ao lado do título; "Criar" e "Vincular" no cabeçalho da seção Locais (vínculo "Local superior"); cartões mostram o tipo específico do local.
- Exploradores: atalho da lista com nome contextual ("Todos os personagens", "Todos os documentos"…) no lugar de "Ver lista completa".
- Pendente de validação manual: PWA em aparelhos, edição coletiva de vendedores, sincronização desktop↔celular. Migração 0047 a cargo do ChatGPT.

## Decisões de 09/12/2026 (Locais, menu global, molduras, Personagens)
- **Locais:** o explorador lateral é só a hierarquia (níveis expansíveis, pesquisa, breadcrumb). O botão "Sobre" foi removido: o painel tem título, tipo, imagem (só se cadastrada) e abas **Sobre** (inicial), Locais, Personagens, Organizações, Documentos, Outros registros, Inventário, Comércio e Recipientes, conforme o conteúdo e o tipo do local (regras `capacidadesDoLocal` mantidas). "Criar" e "Vincular" ficam no cabeçalho da aba Locais. Sem mudança de modelo de dados. `ArmazenamentosDoLocal`/`ComercioEInventarioDoLocal` ganharam `parte`.
- **Menu global:** recolhido com 56 px, ícones de 20–21 px, opções de 36 px, texto de 14 px; Mesa/Campanha/Referência e o submenu Regras preservados. Recolhido, o botão de campanha é só o ícone centralizado (tooltip com o nome; abre o menu de troca), sem espaço reservado.
- **Molduras:** margem externa de 8–12 px, sem largura máxima fixa nas páginas de gestão (editores e textos longos mantêm largura de leitura); celular sem moldura.
- **Personagens:** filtro principal Todos/Personagens/NPCs; secundários Ficha (Todas/Com ficha/Sem ficha) e Situação (oculta em NPCs), combináveis com pesquisa e ordenação, numa barra horizontal (seletores compactos no painel estreito). Agrupamento Aventureiros/NPCs só com "Todos". Componentes compartilhados `FiltroSegmentado` e `FiltroCompacto` (`ComponentesCategoria.tsx`), a aplicar nos demais catálogos. Cartões sem "NPC ·" repetido (rodapé "Com ficha de …").

## Validação visual autônoma (iniciada em 09/12/2026)
**Método:** `e2e/revisao-visual.spec.ts` (só roda com `REVISAO_VISUAL=1`; `REVISAO_PASTA` aponta para uma pasta fora do repositório) percorre o menu global em 1920×1080, 1366×768 e 390×844 no modo demonstração local e salva uma imagem por tela; as imagens são analisadas uma a uma e não vão para o GitHub.
**Bloqueado:** validação no aplicativo publicado com contas reais de mestre e jogador — não há credenciais de teste neste ambiente e senhas não podem ser digitadas pelo agente. Para destravar: o William cria as contas de teste e uma sessão autenticada local (`storageState` fora do repositório) que o script possa reutilizar.
**Revisadas (modo demonstração, 1366 e 390; 1920 capturada, sem achados novos):** Início, Anotações, Diário, Iniciativa, Encontros, Personagens, Bestiário, Locais, Organizações, Documentos, Itens, Magias, Regras (menu), Campanhas.
**Corrigidas:** placeholders de imagem por categoria (Bestiário caveira, Magias faíscas, Itens mochila; antes todos "espadas"); Bestiário com ícone próprio no menu (dividia o escudo com Encontros); "0 resultados" redundante e filtro único "Todos" removidos; placeholder de pesquisa contextual ("Pesquisar em itens…"); filtro de tipo rotulado "Tipo: todos"; Diário/Anotações em explorador usam a largura do painel (antes caixa de 850 px centralizada); seletores do explorador com tamanho de fonte compatível; Locais vazio com orientação.
**Pendentes (decisão de design do William):** Bestiário/Itens/Magias/Regras não têm explorador lateral, ao contrário de Personagens, Locais, Encontros e Diário; filtros dos catálogos (lista + "Filtros" recolhível) diferem do padrão em barra de Personagens; cabeçalhos diferentes entre Iniciativa (rótulo "COMBATE"), Encontros e catálogos; "Adicionar combatentes" na Iniciativa com pouca affordance; submenu Regras recolhido mostra ícones repetidos (Raças usa o mesmo ícone de Personagens, Classes o de Iniciativa).
**Ainda não revisadas:** fichas, criador/evolução, consultas de criatura, distribuição de tesouro, comércios e recipientes, popups e menus de contexto, PWA instalada (dependem de dados que o modo demonstração não traz; exigem campanha de teste).

## Encontros e Iniciativa — bloco prioritário (09/12/2026)
**Implementado, testado localmente e publicado na main** (e2e `encontro-ninho` desktop+celular, `encontros-lista` desktop+celular, `encontro-grupos` 1366 e 1920 com dois grupos de abas reais, `combate-nuvem`, `historico`; vitest de loot, ficha, itens, npc, encontros):
- **Página do encontro**: cabeçalho, resumo (criaturas, recipientes, tesouro), descrição recolhível (leitura, edição sob demanda), criaturas em largura total (duas colunas conforme a largura do grupo, uma em celular/grupo estreito) e, abaixo, Recipientes e Tesouro geral lado a lado. O Tesouro geral só edita numa janela (nenhum campo permanente). Criaturas individualizadas; a primeira repetida passa a "Nome 1".
- **Cartões**: criaturas, recipientes (preparados e vinculados) e encontros da lista usam o mesmo cartão (`enc-criatura`): mesma superfície, borda, raio, imagem 44 px, menu de reticências e rodapé de resumo; sem caixa dentro de caixa.
- **Página de seleção**: indicadores (Preparados, Em andamento, Concluídos, mesmo componente do encontro aberto), filtros, lista/grade com preferência salva, cartões com ícone, estado, descrição (3 linhas), criaturas agrupadas por espécie (só informativo), recipientes e disponibilidade de tesouro; explorador lateral mantido. Filtro, pesquisa e visão persistem ao voltar (o painel não é desmontado).
- **Seleção de origens**: "Distribuir tesouro" do cabeçalho põe a caixa direto em cada cartão (criaturas, recipientes preparados e vinculados, tesouro geral); origens indisponíveis ficam visíveis com a razão (aguardando teste, obtenção sem sucesso, criatura viva, tudo distribuído, sem tesouro); barra com contagem, selecionar todas as disponíveis, limpar, cancelar e continuar.
- **Janela única de distribuição**: itens em uma linha (imagem, nome, disponível, quantidade a distribuir [padrão: total], destinatário, reticências com Consultar item, Alterar aparência, Configurar identificação, Dividir, Remover); opções avançadas sob demanda; sem resumo repetido; moedas sem repetir a origem quando é uma só. Abre pelo cabeçalho, ficha da criatura, ficha do recipiente e tesouro geral, antes, durante ou depois do combate.
- **Ficha de criatura**: ficha do Bestiário com dados da instância, abas Ficha, Tesouro (sempre, ao mestre) e Notas; nome e imagem abrem a mesma consulta; itens do tesouro abrem a consulta compartilhada.
- **Ficha única de recipiente** (`ui/FichaDeRecipiente`): Identidade, Inventário e Notas, usada nos recipientes preparados e, por `FichaDoDeposito`, nos persistentes consultados por Encontros, NPCs, Locais e Comércios (mesmo `ConteudoDoArmazenamento`, mesmo saldo: não há cópia de estoque).
- **Refinamento (09/12, implementado e testado localmente)**: distribuição coletiva agrupa itens equivalentes (mesmo item, base, aparência, descrição; exemplares diferentes ficam separados) com "N disponíveis · M origens", lista das origens e opção "Agrupar itens idênticos"; o consumo das origens é em ordem e cada linha continua ligada à sua origem; confirmação libera com pelo menos um destinatário e os itens sem destinatário ficam na origem (com aviso); moedas compactas (origem uma vez, `32 PO · 47 PP · 18 PC`, sobras); seleção de origens com caixa de largura fixa e motivo em linha própria; nomes repetidos de encontros antigos aparecem como "Nome 1" sem gravar; ficha de recipiente com cabeçalho único (imagem, nome, tipo) e edição visível em todas as abas; aba Tesouro da criatura com edição rápida de quantidade e CD, configuração compacta ("Sobrevivência · 10 minutos · 1 tentativa") e botão Distribuir tesouro sempre visível (desabilitado com motivo). Teste da faixa fixa da Iniciativa corrigido: a sondagem usava um ponto acima da área visível (a faixa gruda em top negativo).
- **Fechamento do bloco (09/12, validado localmente)**: (1) comparação visual com as referências feita nas capturas do Ninho (ficha de recipiente, seleção de origens, distribuição coletiva); corrigidos o cabeçalho do recipiente (imagem de 44 px, sem a moldura da ficha completa) e a barra de PV em linha. (2) Reuso confirmado: inventário de personagens, NPCs, comércios, recipientes e tesouro das criaturas usam `CartaoDoExemplar`/`LinhaDeInventario`. (3) Estrutura compartilhada: personagens, NPCs e criaturas já usavam `CabecalhoFicha`, `.ficha-subnav` e `.ficha-conteudo`; a ficha de recipiente passou a usar o mesmo `CabecalhoFicha`. (4) Rolagem da lista de encontros preservada ao voltar (`e2e/encontros-rolagem.spec.ts`, falha sem a correção). (5) Os testes de campanha/Início que falhavam já falhavam antes do bloco: o menu lateral nasce recolhido e os testes procuravam o botão expandido; ajustados (`navegacaoCampanha`, `inicioCampanha`); `fichaJogo` passa isolado (falha só sob carga da suíte completa). (6) Agrupamento: equivalência por item, base, aparência, descrição e descoberta; o modelo do tesouro não tem propriedades/modificações próprias e a identificação é escolhida por linha na distribuição (desagrupar permite tratar exemplares separadamente). **Bloco de Encontros encerrado**; pendente apenas a migração 0048 (ChatGPT) e a validação autenticada em produção.
- **Correção do inventário do recipiente preparado (09/12, validado localmente)**: a ficha do recipiente preparado ainda usava uma lista própria (moedas em texto, sem busca, filtros nem grade); o fechamento anterior só tinha validado o recipiente persistente. Agora `ConteudoDoArmazenamento` (o inventário completo) recebe o recipiente preparado por `recipientePreparado.ts` (loot do encontro ↔ depósito) e a lista antiga foi removida; não há outro caminho que renderize o inventário antigo (só há dois usos de `FichaDeRecipiente`, ambos com o inventário completo). Particularidades do preparado: sem transferência entre guardadores, "Distribuir tesouro" no lugar, moedas cobre/prata/ouro, CD de obtenção na linha, clique no item abre a consulta do exemplar; os dados continuam no JSON do encontro, então encontros existentes funcionam sem recriar nada (teste com dados antigos). A aparência escolhida do exemplar (`imageId`) passou a ser mantida no loot. A migração 0048 não interfere: não toca o JSON dos encontros e afeta só notas e imagem dos recipientes persistentes. E2E: `encontro-recipiente-preparado`.
- **Documentos, moedas e fichas (09/12, validado localmente, desktop e celular)**: documento no recipiente preparado aparece em Todos e em Documentos, com ícone/capa do tipo, e abre o leitor compartilhado (também no tesouro das criaturas e na distribuição); a referência (`descobertaId`) é preservada e registros antigos funcionam sem recriar. Preparados aceitam as cinco moedas; como o servidor distribui só cobre, prata e ouro (0043/0047), as linhas de distribuição convertem electro (5 PP) e platina (10 PO) sem perda de valor. Itens sem imagem usam o ícone da categoria. Ficha de recipiente na mesma estrutura da ficha de criatura (título genérico, retrato, tipo e vínculo, Editar, indicadores Tipos/Unidades/Patrimônio, abas Identidade e Inventário, Descrição e Notas do mestre em seções, só o conteúdo rola). Ficha de criatura: Editar em todas as abas, sem nome repetido, abas sem fundo próprio, altura fixa.
- Histórico por aba (Voltar do navegador só na aba ativa; Avançar fica na barra da aba).
**Validado só localmente** (demonstração em nuvem com servidor falso e testes SQL com PGlite): fluxo do Ninho das Aranhas completo; 1366×768, 1920×1080, 390×844 e dois grupos divididos reais, sem rolagem horizontal.
**Depende de sessão autenticada real (BLOQUEADO)**: entrega efetiva às fichas, persistência e sincronização entre dispositivos, o mesmo recipiente persistente consultado por NPC, Local, Comércio e Encontro no banco real, permissões mestre/jogador.
**Pendente**: aba Notas e imagem própria dos recipientes persistentes (exigem coluna nova: migração 0048 em `codex_storages`, não aplicada; informar ao ChatGPT); estrutura de ficha única também para personagens e NPCs (hoje só o recipiente e a criatura compartilham cabeçalho/abas); edição rápida de quantidade e CD na aba Tesouro da criatura; exibir a configuração de obtenção (perícia, tempo, tentativas) de forma compacta na aba Tesouro.

## Padrões globais de interface (decisão do William, 09/12/2026)
Aplicar às próximas telas trabalhadas (sem auditoria geral agora):
- Abas internas no estilo das fichas de personagens e NPCs: sublinhado na ativa, sem cartões nem sombreado.
- Janelas com várias abas mantêm tamanho e posição; cabeçalho, fechar, edição e rodapé não se movem; só o conteúdo rola.
- Indicadores e cartões de atributos contidos na própria seção, sem sobreposição.
- Reutilizar componentes completos (não só os elementos visuais).
- Validar registros existentes e novos, por todas as origens e caminhos de acesso.

## Usabilidade no celular (10/12/2026, pedido do William)

Decisões permanentes: a seta do cabeçalho só volta dentro da seção; seções da barra inferior (e Encontros) não formam histórico entre si; um único botão de voltar no celular; o Menu é uma página, com a campanha ativa e o seletor no topo ("Gerenciar campanhas" continua separado); Iniciativa e Encontros se alternam por abas internas; ações de abas e grupos não aparecem no celular; abas internas passam com gesto lateral (`ui/deslizarAbas.ts`); Diário usa "Privado" e "Compartilhado" (a visibilidade, não o estágio de edição).

| Item do pedido | Situação |
|---|---|
| Voltar contextual, botões duplicados, Menu em página, seletor de campanha, Encontros na Iniciativa, "Adicionar combatentes" visível, ações de aba ocultas, gestos, Diário privado/compartilhado | implementado e testado localmente; **validar no aparelho** (gesto e voltar do Android/iOS) |
| Espaços vazios no topo e títulos repetidos no celular | corrigidos na causa (conteúdo aninhado herdava o recuo do cabeçalho) e conferidos por imagem a 390 px em Encontros, Anotações, Diário, Locais, Menu e Compêndio; **demais telas não conferidas** |
| Estado do NPC sempre visível na identidade | implementado; edição pela edição da identidade |
| Locais abrindo direto na listagem no celular | implementado e testado localmente |
| Bestiário: concordância ("Fera média"), retrato do catálogo no editor, ambientes sem repetição | implementado e testado localmente |
| Bestiário: uma única interface de edição com seções; padronização das demais páginas de entidade | **pendente** |
| Tesouro/distribuição, inventários e comércio (itens 17 e 18) | parte já feita em rodadas anteriores; **pendente revisão** |
| PWA | já publicada em rodada anterior; **pendente validação em aparelho** |

Testes: Vitest 2153; E2E padrão 118; typecheck e build. Migração 0047 continua **proposta e não aplicada** (conferir antes com `select public.codex_encounter_location_inventory_capability();`). Em `test:quality` continua falhando "trocar papéis sintéticos" (já falhava em 006b533, antes desta rodada).

## Padronização das fichas e correções de navegação (10/12/2026, pedido do William)

Regra geral: corrigir nos componentes compartilhados, sem variantes novas nem implementação paralela; desktop compacto, celular com dimensões de toque; personagens, NPCs, monstros e instâncias na mesma estrutura, com capacidades condicionais.

| # | Ajuste | Situação |
|---|---|---|
| 1 | Iniciativa e Encontros com as abas simples das fichas (texto e sublinhado); sem sombras nos botões de Encontros | parcial: abas simples feitas; sombras dos botões de Encontros não revisadas na tela |
| 2 | Menu do celular com um pouco mais de espaço entre as opções | feita |
| 3 | Iniciativa no desktop: "Adicionar combatentes" compacto, na linha dos controles de visão (lados opostos), sem "COMBATE", estado vazio compacto | feita |
| 4 | Barra lateral: nome da campanha como seletor (trocar e gerenciar), "Opções" no rodapé (sai o menu no ícone), separadores com mais contraste e ~8 px entre grupos, tooltips quando recolhida | feita |
| 5 | Estado de carregamento compartilhado das consultas (margens, centralizado, tamanho estável, tentar novamente) | feita |
| 6 | Locais vazio: revisar o estado e achar a causa, sem criar nem recriar dados | parcial: a tela explica o filtro que esconde registros e oferece limpar; causa em produção não confirmada |
| 7 | Encontros em "modo local": identificar o que impede a sincronização | parcial: só ocorre em versão sem nuvem; falta confirmar no aparelho onde foi visto |
| 8 | Cabeçalho único das fichas (retrato, nome, subtítulo, Editar na mesma posição, um só menu), abas com o nome da entidade, retrato substituto por categoria | parcial: criaturas e NPC com ficha de criatura com um Editar e um menu; faltam NPC sem ficha/de personagem, nomes de aba e retratos por categoria |
| 9 | Cartões de combate na ordem CA, PV, Iniciativa, Percepção passiva, Deslocamento, Proficiência/ND; mesmos componentes de atributos, defesas e sentidos | feita (ordem dos cartões) |
| 10 | Controles de combate compartilhados (PV, PV temporários, condições, exaustão, modificadores, descansos); nenhum no catálogo | feita para criaturas em jogo (PV, temporários, condições, exaustão, modificadores); nenhum no catálogo. Descansos ficam só nos personagens |
| 11 | Habilidades de criaturas no componente das habilidades de personagem | parcial: mesmas linhas, pesquisa e filtro por ação; favoritos em criatura ainda não (não há onde gravá-los) |
| 12 | Aba "Bestiário" da criatura vira "Identidade"; editor único por seções (catálogo, campanha e instância distintos), sem botões de edição redundantes | feita para o Bestiário e para o NPC com ficha de criatura (mesmo editor por seções: Identidade, Estatísticas, Habilidades). NPC com ficha de personagem usa o criador; vínculo antigo continua criando a cópia própria |
| 13 | Inventários e comércio: mesmos componentes; por que Goro não tem transferência de moedas; sem "comércio por ofertas" | parcial: sem "comércio por ofertas". Transferência de moedas pronta no app e na **migração 0048 (proposta, não aplicada)**; a janela só envia depois de aplicada |
| 14 | Fichas respondendo à largura do próprio grupo (6→3 colunas), barras de rolagem discretas | parcial: ficha conferida em grupo dividido; falta revisar as demais telas |
| 15 | Avisos de tradução e conversão de distâncias consolidados, sem repetir em cada aba | feita |
| 16 | Criatura instanciada (Encontros e Iniciativa): mesma ficha do Bestiário com os dados da instância por cima; nome como título da janela; Editar e menu padrão; abrir em aba ou no outro grupo; barra de PV e controles dos personagens; deslocamento sem repetição; aba Identidade; Tesouro com ação compacta; notas privadas com salvamento automático; altura estável; instância nunca altera o catálogo nem as outras; Encontros e Iniciativa no mesmo estado | feita: mesma ficha com os dados da instância, controles dos personagens, aba própria e outro grupo, Encontros e Iniciativa no mesmo estado. No celular não há abas |

Validação (10/12): Vitest 2153, E2E 118, typecheck e build; conferência por imagem (1366×768 e 390×844) de Iniciativa, Menu, ficha e editor de monstro. Em `test:quality` segue falhando "trocar papéis sintéticos" (anterior a estas rodadas). Nenhuma migração nova; nada validado em produção.

### Ficha de combate das criaturas e aparência única (10/12/2026)

- Estado da criatura sem ficha em `src/vitais/criatura.ts`, com as regras da ficha de personagem; fica no combatente e na criatura do encontro (sem migração: o banco aceita as chaves novas porque não as valida). Enquanto ela está no combate, o que se faz nos Encontros grava no combate.
- Aba própria da instância (`criatura`, `src/CriaturaPagina.tsx`).
- Aparência única (pedido do William): fundo, cartões, arredondamento, botões do cabeçalho e cores de PV em variáveis compartilhadas; paleta inalterada. Aplicar também nas próximas telas de inventário e comércio, que ainda não foram revisadas uma a uma.

Validação: Vitest 2158, typecheck, build e os E2E relacionados (combate, encontros, iniciativa, NPC, comércio, responsivo e o novo `criatura-instancia`, desktop e celular). A suíte E2E completa não foi repetida. Sem migração nova; nada validado em produção.

Editor único de NPC (10/12/2026): reaproveita `EditorDeCriatura`. Corrigidos no próprio editor (afetavam também o Bestiário): abas esmagadas quando o formulário rolava e primeira alteração de um campo desfeita. Coberto por `e2e/npc-unificado`.

## Revisão para a sessão de 12/12 e enciclopédia (10/12/2026, pedido do William)

Commits na `main`: 0921388, 1f07996, bcd558d, a9eb05a, 19dafa6, 4852eb9, 9d73167, fd8a5d8, e5206cf, 2be030f, 748157f. Substitui os níveis Rumor/Identificado/Conhecido descritos antes.

### Decisões permanentes

- **Bestiário do jogador é enciclopédia, não ficha de combate.** Nunca chegam ao jogador, em nenhum nível e já no servidor: CA, PV, dados de vida, iniciativa, percepção passiva, deslocamento, ND, XP, bônus de ataque, dano, CD, texto de regra, tesouros e notas do mestre. Não vale para o combate autorizado nem para a ficha do próprio personagem.
- **Níveis são predefinições**, ajustáveis item a item, e mudar de nível preserva o que já foi descoberto (só "Restaurar padrão do nível" redefine). Criaturas: Relatado, Reconhecido, Estudado, Especializado. NPCs: Relatado, Reconhecido, Conhecido, Aprofundado. Locais: Relatado, Localizado, Visitado, Explorado. Organizações: Relatado, Identificado, Conhecido, Aprofundado. Vínculos nunca são revelados pelo nível.
- Habilidades são descobertas uma a uma; o jogador lê só a versão narrativa.
- Textos narrativos gerados ficam em `src/catalogue/sistemas/dnd5e-2014/narrativas/lote-*.ts`: complemento escrito com apoio de IA, não é lore oficial, sem números; o texto ajustado pelo mestre prevalece. Para continuar, criar `lote-02.ts` (o teste confere ids, nomes de capacidade e ausência de números).
- **Padrão visual:** imagens e ícones de entidades usam um único fundo, `--fundo-entidade` (o do Diário de Aventureiro no inventário de um recipiente). Elementos novos herdam essa variável.
- Mestre e jogador usam os mesmos componentes e exploradores; mudam dados autorizados e ações.

### Implementado e validado (testes e demonstração local)

- Consulta de criatura do jogador (Identidade, Características, Habilidades; sem abas vazias) e janela de conhecimento em grupos, com prévia e ajuste de texto.
- Personagens para o jogador com explorador; Meus personagens, Outros aventureiros e NPCs.
- Notificações: painel junto ao sino no computador, página no celular, filtro de não lidas; a consulta abre por cima, sem trocar a aba.
- Menu: Itens, Magias, Regras (página própria) e Pesquisar; Configurações sem janela central; Conta em blocos.
- Texto completo das 15 condições (SRD 5.1), fonte única do Compêndio, ficha e Iniciativa.
- Celular: Editar campanha em tela cheia; cabeçalho sem o ícone de livro.
- Celular: a troca de tela e de aba desliza em vez de piscar (a causa era a página ser remontada mostrando "Carregando"); Anotações lembra lista e busca; listas do Compêndio mais baixas, sem "Filtros" quando não há filtros. Falta conferir em aparelho real.
- Consulta pública de outro aventureiro: conferida no código, mostra todos os campos do cartão autorizado.
- Textos narrativos: 14 criaturas (goblin, hobgoblin, bugbear, lobo, lobo atroz, aranha gigante, rato gigante, esqueleto, zumbi, carniçal, bandido, cultista, orc, kobold).

### Implementado mas não validado em produção

- Migrações **propostas, não aplicadas**, nesta ordem: `0049` e depois `0050` (além das `0047` e `0048`, conforme `supabase/migrations/LEIA-ME.md`). Sem elas o jogador vê só nome, imagem e texto das criaturas, o aplicativo grava os níveis antigos e avisa o mestre. Nada mecânico é entregue em nenhum dos dois estados.
- Depois de aplicar, o mestre abre Gerenciar conhecimento e salva as criaturas já reveladas para gravar as novas seções.
- Atualização quase imediata do jogador (canal Realtime): não testada com duas contas reais.

### Pendente

- Consultas compactas de itens e magias, refinamentos de Iniciativa/Encontros no celular, áreas seguras dos cabeçalhos.
- Habilidades com nomes repetidos na lista (ex.: "Aptidão"): mostrar a origem para distinguir.
- Textos narrativos das demais criaturas; revisão de itens, magias, habilidades, talentos, raças, classes, origens e regras.
- Histórico de descobertas (quando, como e por qual acontecimento): melhoria futura, não iniciar antes da sessão.

### Notificações push

Não existe push do sistema operacional: há notificações internas e atualização com o aplicativo aberto. Com o aplicativo fechado nada é enviado. Faltaria service worker com `push`, chaves VAPID, tabela de inscrições, função de envio no Supabase e o pedido de permissão (alguns dias de trabalho, com teste em aparelho real).

## Finalização e estabilização (10/12/2026, pedido do William)

Migrações: `0044`–`0046` aplicadas; **`0047`–`0050` pendentes** (aplicação pelo ChatGPT, na ordem). Nenhuma nova foi criada nesta rodada.

Decisões: só a barra da janela é fixa; identidade e indicadores rolam, as abas param no topo e há uma única rolagem por ficha. Listas de consulta compactas, com ícone por categoria quando não há imagem. Textos de enciclopédia em subtítulos, sem um cartão por parágrafo. No celular o título da tela fica só na barra do alto.

### Concluída e validada (testes e demonstração local, computador e celular emulado)

- Rolagem única das fichas e abas fixas, inclusive a ficha do jogador a 390 px.
- Listas compactas; ícones por categoria; pesquisa global com ícone e nome antes do texto.
- Habilidades com classe, subclasse e nível e filtros; origens com característica e perícias.
- Notificações compactas, com "Marcar como lida" no menu da linha.
- Gerenciar conhecimento: prévia mais larga e edição por ícone; consulta da criatura em subtítulos.
- Editar campanha: salvar o nome não descarta mais capa ou moedas pendentes; Cancelar confirma.
- Personagens sem a marca repetida; títulos duplicados retirados de Personagens e Conta no celular.
- Jogador não lê mecânica de criatura por leitura direta das tabelas (teste SQL).

### Implementada, não validada em produção

- Envio dos encontros antigos do aparelho para a campanha (não apaga nada): conferir no computador onde foram criados.
- Níveis e liberação item a item de criaturas, NPCs, locais e organizações; criaturas dependem de `0049` e `0050`.
- Sessões reais de mestre e jogador ao mesmo tempo, atualização entre aparelhos, contador de notificações entre aparelhos e PWA instalada.

### Parcialmente concluída

- Textos de criaturas: **32 de 323**; faltam 291.
- Referências: condições completas; origens fora do SRD continuam como resumo próprio; itens, magias, raças, classes e regras sem revisão.
- Revisão funcional para 12/12: coberta pelos testes automatizados, sem roteiro manual completo.

### Pendente

- Itens personalizados que não apareciam no celular: pelo código, ficam no servidor e se atualizam sozinhos; a causa provável era o encontro salvo só no aparelho. Confirmar em uso real.
- Falha ao carregar o perfil: reproduzida só na demonstração (corrigida); nome, e-mail e senha não testados com conta real.
- Talentos de suplementos, histórico de descobertas, push externo e imagens em lote (depois da sessão).


## Desenvolvimento paralelo com o Codex (10/12/2026)

O Codex produz os textos; o Claude corrige, integra e publica. Pacote em `conteudo-editorial/` (instruções, 1734 registros, 437 pendentes na exportação). Importação: `node scripts/editorial.mjs importar <pasta> [--aplicar]`; os textos entram em `src/catalogue/editorial/dados/`, sem tocar nos arquivos do catálogo nem em personalizações de campanha.

### Situação

- Corrigido e testado localmente: raças com características em português e sub-raças; cartões de personagem no celular com a altura dos demais; criatura abre do início (conferido a 390 e 1440 px).
- Ficha manual antiga: aparece só para personagens que não passaram pelo criador guiado; mantida.
- Itens personalizados: ficam no servidor e são relidos ao voltar ao app; o jogador só recebe os que possui ou que foram identificados. Não reproduzido; **falta confirmar com contas reais**.
- Envio de encontros antigos: acrescenta só os que faltam (por identificador), sem duplicar nem apagar.
- PWA publicada: manifesto, ícones e service worker respondem; instalação em Android e iOS **não testada em aparelho**.
- Migrações `0047`–`0050`: pendentes no último informe, não reconfirmadas. Nenhuma nova.

### Roteiro de validação (mestre no computador, jogador no celular)

1. Instalar no celular: Android, menu do Chrome, "Instalar app"; iPhone, Safari, Compartilhar, "Adicionar à Tela de Início". Abrir pelo ícone, entrar, fechar e reabrir: continua conectado.
2. Jogador: abrir a própria ficha pelo Início e pelo Compêndio. Se der erro, fotografar a linha "Detalhe".
3. Jogador: mudar PV e usar um recurso. Mestre vê a mudança.
4. Mestre: criar um item personalizado e entregá-lo. Jogador vê o item no inventário e na busca.
5. Mestre: revelar uma criatura. Jogador recebe a notificação e não vê CA, PV, ND nem dano.
6. Mestre: abrir um documento para o jogador. Jogador lê.
7. Mestre: no computador dos encontros antigos, "Enviar para a campanha"; conferir no celular.
8. Rodar um encontro na Iniciativa até o fim e distribuir tesouro: um item a um jogador, moedas ao grupo e um item deixado em recipiente.
9. Jogador: conferir inventário e moedas; recarregar e conferir de novo.
10. Desligar a rede do celular: aparece o aviso; religar e conferir que tudo volta.

### Validação em produção (10/12/2026)

Migrações `0047`–`0050` aplicadas (confirmado pelo William). Conferido sem alterar dados: visitante sem login é recusado nas tabelas e funções testadas; com a sessão real do mestre, as 5 abas da ficha de Gibraltar abrem, Encontros e Bestiário carregam e a prévia de jogador mostra as 2 criaturas reveladas só pelo nome. Com conta real de jogador no Android (app instalado), em 10/12: a própria ficha de Gibraltar abre (item antes bloqueado, resolvido); a notificação do Acólito liberado chega; a consulta, a expandida e o Bestiário mostram só nome, imagem e tipo/tamanho, sem estatísticas. Faltam iPhone, itens personalizados, documentos, encontro e tesouro.


### Textos do Codex importados (10/12/2026)

- 437 registros aplicados em `src/catalogue/editorial/dados` (293 criaturas, 83 itens, 23 raças, 24 classes, 14 origens); 1.297 sem mudança, 0 conflitos, 0 erros.
- Importador: a recusa de números nas criaturas vale só para os textos; os nomes originais das habilidades ("Recarga 5–6") são preservados.
- Nos itens, o texto substitui o resumo estruturado; dano, CA e demais números continuam nos atributos.
- A importação não altera o conhecimento dos jogadores. Textos de regras: SRD 5.1, CC BY 4.0.
- Aviso de item recebido: depende da migração `0051` (proposta). Antes dela o app funciona igual, sem esse aviso.

### Integração e PWA (10/12/2026, tarde)

- `0051` aplicada em produção; segunda unidade do "Item de teste" entregue à Gibraltar. Falta confirmar a notificação no aparelho do jogador; depois, remover os itens de teste.
- Reorganização de Regras e ícones de criaturas (`46e0a9d`, Codex): na `main`, publicada, 1.656 testes aprovados.
- PWA: os arquivos do app não eram guardados e ele abria em branco sem rede (corrigido em `e6638de`, conferido em build local).

### Aviso de item, inventário e carregamento (10/12/2026)

- Validado em aparelho de jogador: o aviso de item chega. Itens de teste removidos da ficha e da campanha.
- O aviso mostra o nome do item (lido do histórico da ficha) e abre no Inventário; recebidos nas últimas 24 h levam a marca "Novo".
- Corrigidos: caixa de seleção abaixo do nome e menu de ações fora da tela entre 480 e 700 px.
- Início da campanha com um carregamento só.
- O aviso rola até o item recebido; o selo "Novo" fica no canto do cartão, sem mudar a altura, e o aviso usa só o nome que o jogador conhece.
- Cabeçalho das consultas em tela estreita: nome ao lado do retrato (valia para todas as entidades).

### Refinamentos de inventário, consultas e abas (10/12/2026)

- Quantidade editável no cartão (−, campo, +) em personagem, NPC, depósito/local e tesouro (`src/ui/ControleDeQuantidade.tsx`); cliques seguidos gravam uma vez; zero só digitando, com confirmação.
- Consulta de item: sem o caminho "Regras / Item", "Entregar" e reticências no cabeçalho, ícone de categoria sem imagem, fatos em duas colunas, fonte/licença recolhidas.
- Item não se registra mais como Descoberta (nem na criação); registros existentes continuam acessíveis.
- Abas Campanha/Regras no padrão das fichas; o gesto compartilhado acompanha o dedo (as fichas mantêm o gesto próprio).
- Falham sem relação com este bloco: dois casos de `e2e/compendio-conhecimento.spec.ts` no celular (rótulo da regra "Acólito"; contraste de botão primário).

### Navegação do celular e carregamento (10/12/2026)

Substitui o que valia antes sobre barras fixas nas fichas e gesto próprio das fichas.

- Barras recolhem ao rolar para baixo também nas fichas e no Compêndio; as abas internas ficam coladas ao topo visível. O respiro reservado que evita saltos de posição foi mantido.
- Um gesto só (`src/ui/deslizarAbas.ts`) para barra inferior, abas das fichas, Campanha/Regras e Iniciativa/Encontros: a tela acompanha o dedo, conclui por distância ou velocidade e a linha da aba anda junto. Respeita movimento reduzido (troca direta).
- A aba vizinha já visitada entra com um retrato do que estava nela (cópia inerte, descartada ao mudar usuário, campanha ou visão); a nunca visitada entra como esqueleto.
- Título do cabeçalho centrado na largura total.
- Quantidade à direita do cartão, antes das reticências, num controle único; Usar/Equipar à esquerda dela.
- Início: cada seção aparece assim que a própria leitura termina (antes tudo esperava a mais lenta); o que já foi visto reaparece na hora e é relido ao fundo (`src/memoria.ts`, só em memória, por usuário, campanha e papel); endereço assinado de imagem reaproveitado por 50 min.
- Esqueletos (`src/ui/Esqueleto.tsx`) no lugar de "Carregando…", com "Tentar de novo" após 20 s.
- Verificado em emulação (Chromium, toque emulado). Falta conferir na PWA instalada no Android. Não houve medição de tempo em rede real.
- Correção da piscada ao soltar: a animação de entrada não se repete em troca por gesto; a prévia só sai com o conteúdo definitivo montado, carregado e posicionado (limite de 1,5 s); prévia e tela final alinhadas. Sem rolagem lateral na tela do celular. Iniciativa/Encontros: abas afastadas do cabeçalho, margem lateral de 16 px e sem título repetido.

### Gestão da campanha num lugar só (10/12/2026)

- Janela **Gerenciar campanha** (antes "Editar campanha"): informações, capa, moedas, participantes, convites e exclusão.
- Chega-se a ela pelo botão "Gerenciar" no Início, pelo "Gerenciar" de cada campanha na lista de Campanhas (só mestre) e por "Convidar ou remover jogadores" sob os participantes.
- Remover participante pede confirmação e relê a lista.
- Nome exibido do aplicativo: **Compêndio** (sem "5e"), na página, no menu, na entrada, no "Sobre" e no app instalado. Endereço, repositório e identificadores técnicos não mudam. Quem já instalou pode precisar reinstalar para o nome do ícone atualizar.
- Menu de reticências desenhado fora do cartão (abria fora da tela nas listas). O mestre vê em cada linha o selo do que os jogadores enxergam; o documento tem botão de liberar à vista; "Editar registro" tem "Escolher o que os jogadores veem (salva antes)".
- Convite: basta abrir o link (código guardado no aparelho e na conta criada, `src/convite.ts`). Novos convites valem 7 dias e até 30 pessoas (o banco permite 50). Convites antigos mantêm o limite com que foram criados.
- A lista de personagens marca "Criação incompleta" (mestre e dono): escolhas pendentes, equipamento inicial por aceitar ou atributos ainda todos em 8 (`src/criador/incompleta.ts`).
- O cadastro pede o nome; conta que ainda usa o começo do e-mail é perguntada uma vez ao entrar (`src/NomeDaConta.tsx`, sem migração).

## Iniciativa e fichas no celular (10/12/2026)
- "Adicionar combatentes" abre uma janela única (personagens, NPCs, Bestiário, encontros e avulso) com várias escolhas e uma só confirmação; nada se expande na página.
- Encontro preparado: uma linha por criatura, com PV, CA e o motivo quando não pode entrar. Sem quantidades nem agrupamentos.
- Cabeçalho das fichas é compartilhado: trocar de aba (toque ou arrasto) não o mexe; cada aba guarda o ponto do próprio conteúdo (`src/ui/abasFixas.ts`). Tocar numa aba não faz as barras reaparecerem.

## Raças do Livro do Jogador de 2014 (10/12/2026)
- Todas as raças e sub-raças do criador: as do SRD mais anão da montanha, elfo da floresta, drow, halfling robusto, gnomo da floresta e humano variante (só mecânica, textos próprios).
- Talentos: escolhidos pelo humano variante. Entram sozinhos nas contas apenas Alerta, Duro de Matar, Móvel e Observador; aumentos de atributo e escolhas internas dos demais são anotados à mão. Talento no lugar do aumento de atributo (níveis 4+) continua entregue pelo mestre.

## Perfil e aplicativo instalável (10/12/2026)
- "Conta" e "Configurações" viraram um único item "Perfil" (menu lateral e menu do celular). No computador, "Gerenciar campanhas" e "Ver como jogador" ficam no seletor ao lado do nome da campanha.
- Perfil: Conta (nome, e-mail e senha em janelas), Preferências (tema), Aplicativo (instalar, atualizar, versão, Sobre) e Sessão.
- "Depois" no aviso de versão nova só esconde o aviso: o botão "Atualizar" continua no Perfil. "Aplicativo atualizado" só aparece quando a conferência com o servidor funciona.
- Futuro, não implementado: notificações do sistema (push). As notificações internas continuam como estavam.

## Encerramento de 10/12/2026

**ATIVIDADES ENCERRADAS — TODAS AS ALTERAÇÕES PUBLICADAS NO GITHUB.**

Este é o registro mais recente: onde seções anteriores disserem outra coisa (migrações 0047 a 0051 "propostas", textos de criaturas "32 de 323"), valem esta e `supabase/migrations/LEIA-ME.md`.

### Concluído
- Janela única "Adicionar combatentes" e encontro preparado em uma linha por criatura; aviso "X entrou no combate".
- Cabeçalho da ficha parado ao trocar de aba (toque ou arrasto).
- Raças e sub-raças do Livro do Jogador de 2014, com as seis que faltavam (entre elas o elfo da floresta).
- Iniciativa no celular sem rolagem lateral e com estado vazio compacto.
- Quantidade compacta nos inventários; dano versátil como "1d6/1d8".
- Habilidades: a escolha aparece junto do recurso, ferramentas só nas proficiências, nomes traduzidos; descansos só no cabeçalho.
- Perfil (une Conta e Configurações), instalação e atualização do aplicativo pelo Perfil.

### Parcial ou fora do escopo
- Talentos: só Alerta, Duro de Matar, Móvel e Observador entram sozinhos nas contas; talento no lugar do aumento de atributo continua com o mestre.
- Notificações push do sistema: não implementadas (futuro).

### Correções feitas na validação
- Dois testes de navegador procuravam o botão "Configurações" no computador; agora usam o seletor da campanha.

### Testes
- `npx vitest run src`: 194 arquivos, 1682 testes, todos passaram. `npx tsc -b` sem erros.
- Playwright completo (144): 116 passaram, 21 pulados por projeto, 7 falharam. Duas eram os testes acima (corrigidos e repetidos com sucesso).
- **Continuam falhando 5, que já falhavam na versão da manhã (`7286fc8`)**:
  - `compendio-conhecimento.spec.ts:27` (computador e celular): "Detalhes de Acólito" não aparece;
  - `compendio-conhecimento.spec.ts:78` (celular): contraste 4,19 no botão primário (o mínimo é 4,5), problema real de acessibilidade;
  - `historico.spec.ts:4` (computador): Voltar do navegador não retorna ao Diário;
  - `inicio-campanha.spec.ts:114` (computador): larguras de painel, tela dividida e histórico.
- Instáveis sob carga: testes do criador (`src/criador`) e `src/personagens.test.tsx`; `encontros-identidade.spec.ts` falhou uma vez e passou ao repetir.
- Conferência em emulação a 360, 390, 430 e 1440 px, mestre e jogador, em demonstração local: sem rolagem lateral e sem tela vazia ou "Carregando" ao alternar Iniciativa, Encontros, Compêndio, Início, Perfil e Diário.

### Conferido no site publicado (só leitura, conta do mestre no computador)
- Perfil, janela "Adicionar combatentes" (aberta e fechada sem adicionar) e sub-raças no Compêndio.
- Tela de entrada a 360, 390, 430 e 1440 px em Chromium limpo: service worker ativo, sem erros e sem rolagem lateral. O navegador embutido do assistente recusa registrar o service worker; no Chromium registra.

### Falta validar à mão
- Aparelho Android real: instalar o aplicativo, "Atualizar" depois de "Depois", gestos e piscada.
- Criar personagem com as raças novas e salvar em conta real.
- Nome, e-mail e senha pelo Perfil com conta real.
- Mestre e jogador ao mesmo tempo, em aparelhos diferentes.

### Banco de dados
- Nenhuma migração nova hoje; nada a aplicar para estas mudanças. A 0016 (antiga) segue proposta.

### Estado da `main`
- Último commit de código e testes: `03dc619`. Este registro entra no commit "chore: concluir atividades de 10/12/2026 e registrar encerramento", o último do dia. Tudo está na `main` de `Waudz/compendio-5e`; o GitHub Pages publicou `03dc619` com sucesso e publica este registro sem mudar o aplicativo.

## Inventário dos jogadores: catálogo e itens personalizados (10/12/2026)

**Causa do "não encontro":** o catálogo não tinha pedras preciosas, joias, objetos de arte, mercadorias, bebidas nem comida além de rações; a busca não aceitava plural nem termos como "comida"; e cortava em 30 resultados sem avisar. Poções já estavam liberadas no banco (`0028` aplicada: a `0029` e a `0030` só entram depois dela).

- 121 itens mundanos novos (`src/catalogue/itensDoCompendio.ts`, textos próprios): 22 comidas e bebidas, 22 mercadorias e animais, 44 pedras preciosas (10 a 5.000 PO), 11 joias, 7 objetos de arte, 5 pós de componente, 14 venenos e 2 jogos. Categorias novas: Alimento ou bebida; Joia, pedra ou arte; Material ou mercadoria. Total do catálogo: 702.
- Busca sem acento, no singular ou plural e por categoria; "Mostrar mais" em vez de corte silencioso.
- Regra: o jogador consulta e acrescenta todo o catálogo público, mágicos inclusive (entram identificados, pois ele escolheu pelo nome). Itens não identificados continuam vindo só da entrega do mestre.
- **Criar item personalizado** no próprio inventário (nome obrigatório; quantidade, categoria, peso, valor, descrição e imagem). Não entra no catálogo e não tem efeito mecânico. Funciona no banco atual, sem migração: é um exemplar sobre o objeto de origem (`background-trinket`) com os dados em `proprio`. Os itens novos do catálogo chegam ao inventário da mesma forma, com valor de referência.
- Alimentos, poções e pergaminhos próprios têm "Consumir" (baixa a quantidade, sem cura automática; para a poção de cura use a do catálogo).
- Mestre: **Vincular ao catálogo** no menu do item (mesmo exemplar, quantidade, descrição e imagem; permite criar a definição).
- **Migrações 0052 (`20261211025729`) e 0053 (`20261211025734`): aplicadas em produção** (informado pelo William; aplicadas pelo ChatGPT). Não reaplicar. Falta validar no app publicado a movimentação de itens próprios e a personalização.
- Limitação: loot distribuído de um recipiente (0047) ainda conserva só o nome desses dados.

## Sessão e login (10/12/2026)

Causas encontradas para o logout involuntário:

1. "Sair da conta" usava o padrão da biblioteca (`global`), que encerra a conta em **todos** os aparelhos. Agora é `local`.
2. Abrir o aplicativo com o acesso vencido e sem conseguir renovar (rede fora ou lenta) caía na tela de login, embora a sessão continuasse salva. Agora aparece "Reconectando", com nova tentativa automática.
3. Erro 429 ou 500 na renovação apagava a sessão. Agora é tratado como falha passageira (`src/sessao.ts`).

A atualização da PWA não toca na sessão: o service worker não intercepta o Supabase e só apaga os próprios caches.

**A conferir pelo ChatGPT responsável pelo Supabase** (Authentication > Sessions): "Single session per user" desligado; "Time-box user sessions" e "Inactivity timeout" sem limite (ou o desejado); detecção de reuso de refresh token com intervalo de 10 s; modelos de e-mail com o nome "Compêndio" (sem "5e"). Nada foi alterado em produção.

Testes: `src/sessao.test.tsx` (inclui a biblioteca real com rede simulada). Falta validar em aparelho real após dias sem uso.

## Entregas de 10/12/2026 (publicadas na main)

Publicado, com testes automáticos; **falta validar em aparelho real**:

- Domínios de clérigo do Livro do Jogador (Tempestade, Conhecimento, Enganação, Guerra, Luz, Natureza) em `src/criador/dominios-extra.ts`, com textos próprios, magias sempre preparadas, escolhas, recursos e opções de Canalizar Divindade.
- Habilidades da ficha sem duplicação: ações ligadas à característica por identificador; Canalizar Divindade é um recurso compartilhado.
- Criação salva sozinha na campanha assim que há nome, retoma na etapa; sem nome, fica em "Em criação". A subida de nível guarda as escolhas neste navegador (não sincroniza entre aparelhos).
- Selo "Novo" não expira; sai ao consultar ou "Marcar como visto" (jogador ou mestre; o estado fica na ficha).
- Valor de uma unidade nos inventários; "Equipamento base" escolhido no cartão de prévia da entrega.

Em aberto:

- Magia Onda Destrutiva, Vinha Agarradora e Manto do Cruzado existem no criador e na ficha, não na lista de magias do Compêndio.
- Magias do Círculo da Terra (druida) não são concedidas.
- Nomes de magias de 1º a 9º círculo: só "Identificar" corrigido; falta a lista do Livro do Jogador em português para conferir o restante.
- Ficha compacta, janelas e skeletons (§61–65, §70, §78–82, §86) e cabeçalho, grades, consultas e Fada no criador (§66–68, §71, §72, §74, §76–77).
- Testes de navegador falhando: `compendio-conhecimento.spec.ts:26` (computador e celular), `historico.spec.ts:4`, `inicio-campanha.spec.ts:114`.

## Categorias de itens (11/12/2026)

- Fonte única dos nomes: `src/catalogue/categorias-de-item.ts` (ícones em `src/ui/iconesDeEntidade.ts`). Identificadores gravados não mudaram.
- Armas, Armaduras, Equipamentos, Ferramentas, Poções, Pergaminhos, Alimentos e bebidas, Objetos de valor, Materiais (`mercadoria`), Materiais de criaturas (`material-criatura`), Itens de missão (`missao`, ícone de chave), Diversos; montarias e veículos só vêm do catálogo.
- Magia, raridade e sintonização são propriedades à parte; `Mágicos` é filtro transversal.
- Componente de magia: propriedade opcional `componente` do item (magias, consumido, valorMinimo, substituivelPorFoco), sem automação ainda.

## Itens: propriedades por exemplar e equipamento base (11/12/2026)
- Criar, editar, personalizar e entregar item usam o mesmo formulário de natureza mágica: "Item mágico", raridade, "Requer sintonização" e "Efeitos mecânicos" (só o mestre). Descrições aceitam até 10.000 caracteres. Tudo isso depende da migração `0054` (proposta, não aplicada); sem ela o formulário mostra só o que o banco guarda. Armas e armaduras avulsas não calculam dano nem CA.
- A escolha da base usa a pesquisa, os filtros, a ordenação e os cartões do catálogo, só com bases compatíveis.

## Diário (11/12/2026, pedido do William)
- Leitura (mestre e jogador) na mesma folha dos Documentos; edição na interface convencional, em uma coluna centralizada. Entrada sem texto mostra "Nenhum conteúdo escrito", sem folha vazia.
- Data opcional: dia (1 a 30), mês ou festividade de Harptos e ano. Festividade não tem dia; Shieldmeet só em anos múltiplos de quatro; o ano começa no da última entrada datada. Gravada em `meta.sessao` (`{dia, mes, ano}` ou `{festa, ano}`), sem migração. Não há tela de calendário nem passagem de tempo.
- Documentos vinculados: janela com pesquisa e seleção múltipla; seção compacta abaixo da folha, oculta quando vazia; "Vincular documento" no menu da entrada; desvincular não apaga o documento. Vincular não muda a visibilidade.
- O estado de salvamento tem largura fixa (Diário e Anotações). O editor de texto não aceita imagens.

## Fada (11/12/2026, pedido do William)
- Regras de The Wild Beyond the Witchlight (compatíveis com 2014): feérico, Pequena, 9 m, voo igual sem armadura média ou pesada, +2/+1 ou +1/+1/+1, Comum e mais um idioma, sem sub-raça; Arte Druídica (1º), Fogo das Fadas (3º) e Aumentar/Reduzir (5º), com Inteligência, Sabedoria ou Carisma; um uso por descanso longo ou espaço de magia. Sem migração.
- Personagem existente do criador guiado: Editar → Raça → Fada. Preserva atributos base, nível, classe, inventário, PV (limitados ao novo máximo) e escolhas que não eram da raça antiga. Quem já era Fada só completa as escolhas pendentes.
- Ficha simples (texto livre, sem regras) não calcula nada de raça; não há conversão automática para a ficha guiada.
- Testes: `src/criador/fada.test.ts` e `e2e/creator/fada.creator.ts`.

## Acabamento antes da sessão (11/12/2026, pedido do William)
- "Ver como jogador": no menu da campanha (celular: Menu). Em visão de jogador há faixa com "Voltar ao modo mestre"; o Diário mostra só entradas compartilhadas, em leitura. Anotações, fichas e ferramentas do mestre continuam fechadas.
- Conhecimento: informação pública não leva marca; o que o jogador não vê leva um olho riscado discreto (só o mestre) em fatos, seções, propriedades e vínculos. Raça do NPC aparece entre os fatos da identidade.
- A lateral de Personagens e demais registros mantém a busca também na listagem completa.
- Diário: lista só com título, data e privacidade; Início mostra a última entrada compartilhada (nunca privada); campos de data legíveis, "Dia" some em festividades; cabeçalho igual na leitura e na edição.
- Pendente (opcional): "Identificar referências" no Diário.

## Navegação entre registros (11/12)
- Um registro (NPC, personagem, local, organização, documento) não tem página isolada: aberto numa aba, é o explorador da categoria com ele selecionado (`compendio/RegistroNoExplorador.tsx`, `ui/pedidoDeRegistro.ts`).
- Clique em vínculo, citação, "Mencionados" ou documento relacionado abre a janela de consulta sobre a página de origem (`useAbrirConsulta`). "Abrir em nova aba" e "em outro grupo" usam a página com explorador.
- No celular não há explorador: a página do registro continua em tela cheia, com Voltar para a origem. Bestiário e catálogo não mudaram.
- Conhecimento a partir do cadastro ("salva antes") não deixa pendência falsa de alterações.

## Filtro de Local em Personagens (11/12) — implementado
Botão "Local" no cabeçalho de Personagens, com busca pela hierarquia. Vale qualquer vínculo do personagem com o local ou com o que fica dentro dele (distritos, estabelecimentos), sem duplicar; o cartão mostra o motivo ("Reside em: …"). Usa só os vínculos que o servidor entrega a quem pergunta; sem tabela ou campo novo. Combina com pesquisa e filtros; situação virou seletor compacto.

## Ajustes pedidos na véspera da sessão (11/12) — implementados
- Diário: data pela metade não acusa erro nem trava o salvamento; só é cobrada ao concluir a edição.
- Leitura: divisores aparecem como no editor.
- Documentos: "Escrito por" em Livro, Diário e Documento; "Diário encontrado" é exibido como "Diário" em toda a interface; campos de escrita com o mesmo fundo nos formulários.
- Galeria: "Usar neste documento" (menu Gerenciar imagens) e fotos da galeria em "Imagens prontas".
- Validado na demonstração; falta conferir na campanha real. Bilhete na galeria segue dependendo da migração 0055 (não aplicada).

## Cartões de NPCs e navegação entre registros (11/12/2026, pedido do William)
- Cartão de NPC (grade): nome (até duas linhas), alcunha, raça e ocupação sobre o retrato; nada abaixo da imagem; olho/olho riscado só para o mestre; "Morto" (ou outro estado) só quando não está vivo. Lista: os mesmos dados em linha compacta.
- **PV, condições, classe/nível e "Sem ficha" saíram do cartão de NPC** (continuam na ficha, na Iniciativa e no filtro "Ficha"). Aventureiros não mudaram.
- Clique em registro relacionado (vínculos, citações, descobertas, magia na ficha de criatura, regra relacionada) usa a mesma navegação do botão "Abrir como página": troca a página da aba, com histórico. Botão do meio e menu de contexto abrem em outra aba/grupo. Dentro de uma janela de consulta (combate, notificações) continua na janela.
- Corrigidos junto: página do NPC sem o botão "Gerenciar conhecimento" (desde `3f53c1f`); Voltar no celular que fechava o registro e caía na lista; página de registro que podia abrir na lista em vez do registro do título.

## Cartão padrão do Compêndio (11/12/2026, pedido do William)
- NPCs, Organizações, Locais, Bestiário e Documentos usam o mesmo cartão (`CartoesCategoria`): nome e dado complementar sobre a imagem, ícone da categoria sem imagem, olho/olho riscado no canto superior esquerdo (só mestre), reticências no direito. Selos textuais de conhecimento e liberação saíram.
- Personagem morto: caveira vermelha discreta ao lado do olho (tooltip "Morto"), sem texto; vivo e morto têm o mesmo desenho. Na página o estado continua por extenso.
- Nas páginas, o olho ao lado do Editar (`BotaoDeVisibilidade`) abre "Gerenciar conhecimento"; em Documentos libera/retira a liberação; em item mágico do catálogo alterna Conhecido/Desconhecido. Campos têm olho discreto (documentos não, a decisão é do documento inteiro).

## PV de NPC com ficha de monstro (11/12/2026)
- A ficha do NPC tem PV atual/máximo com barra, dano, cura, PV temporários, "Definir PV atuais" e condições, usando a mesma fila e a mesma gravação da Iniciativa (`character_life`, por NPC). Sem migração.
- PV máximo próprio: pelo Editar da ficha (a cópia do NPC; o Bestiário não muda). NPC ligado a criatura compartilhada cria a cópia própria ao editar.

## Relações entre personagens (11/12/2026)
- Novos tipos entre pessoas (profissionais, hierárquicas, familiares, sociais), seletor por grupos, inversa automática; cargo nos profissionais e hierárquicos. Sem migração (o banco aceita o "kind" livre).
- Editar relação personalizada recupera a inversa (lida no registro do outro lado, pois o servidor devolve só o lado da página).
- Lista e grade: a segunda linha é o tipo do registro; o conhecimento fica no olho (tooltip), nos filtros e no gerenciamento.

## Retrato do NPC: fonte única e privacidade (11/12/2026)
- **Fonte única:** a imagem do registro no Compêndio (`codex-assets`). A ficha do NPC (as duas formas) lê e grava nela; Iniciativa também. Retratos antigos, guardados só na ficha, são copiados uma vez para o registro pelo aplicativo do mestre; o arquivo e a ficha não são alterados. Se a chave `image` já estava marcada sem haver imagem, a cópia a desmarca (nada é revelado sozinho).
- Remover a imagem também esvazia o retrato antigo da ficha. Endereços externos que não permitam cópia continuam só na ficha (os jogadores não os recebem).
- **Visibilidade:** "Retrato" (NPC, criatura) / "Imagem" (local, organização) em Gerenciar conhecimento, pela chave `image`; olho sobre o retrato nas páginas do mestre. Aventureiros: retrato público.
- **Armazenamento (migração 0056):** o jogador deixa de ler no `campaign-assets` os arquivos que são ou foram retrato de ficha de NPC. Arquivos substituídos antes da 0056 e que nenhuma ficha cita mais não são identificáveis. **0056 aplicada em produção em 11/12/2026** (ChatGPT; política, funções, gatilhos e registro conferidos por ele, segundo o William). Não reaplicar.
- Validação: testes relacionados e SQL com contas sintéticas de mestre e jogador; conferência visual (desktop e celular) com dados fictícios.

## Notificações, retratos do Início e prévia do jogador (11/12/2026)

- Notificação de conhecimento ou de identidade abre a página completa do registro, pela navegação normal (entra no histórico). O pop-up de consulta foi removido; avisos de oferta e de gestão continuam em diálogo.

- Início: a regra antiga de `<img>` redonda do cartão atingia o retrato quadrado; agora vale só para imagem filha direta.

- "Ver como jogador": os aventureiros publicados aparecem na lista de Personagens (os privados não). O Início, na prévia, é a mesma página do jogador, só de leitura: sem fichas, sem personagem próprio e sem gestão; os participantes vêm de uma leitura própria (`consulta`), porque a prévia não tem API de escrita.

## Subclasses de 2014 e prévia dos benefícios (11/12/2026)

- Catálogo único: `criador/data/character-2014.json` mais `dominios-extra` e `subclasses-extra`, usado por criação, evolução, ficha e Regras. São as 40 subclasses do Livro do Jogador 2014.

- Licença: só o SRD 5.1 é CC BY 4.0. As 22 acrescentadas (como os domínios) trazem apenas a mecânica em resumos próprios; conferir com o livro da mesa. Xanathar, Tasha e outros não estão no catálogo: entram como subclasse própria.

- Subclasse própria: guardada em `draft.subclassesProprias` (na ficha, sem migração); não é compartilhada entre fichas.

- Cavaleiro Místico e Trapaceiro Arcano conjuram como um terço (também na multiclasse). A restrição de escola das magias é informada, não imposta.

- A prévia (`criador/Beneficios`) só mostra; quem concede continua sendo o motor, sem duplicar em evoluções.

## Regras do item editáveis na campanha (11/12/2026)

- Criar e editar usam o mesmo formulário (`EditorDefinicao` + `itens/CamposDeRegras`). Campos novos são opcionais na definição da campanha; não houve migração.

- "Arma de monge" é calculada (`ehArmaDeMonge`): espada curta ou simples corpo a corpo, sem pesada nem duas mãos. Artes Marciais exigem nenhuma armadura e nenhum escudo.

- Modificadores valem com o item equipado e, se exigir, sintonizado. Cargas gastas ficam em `spentResources["carga:<instância>"]`.

- Consumível próprio que não é poção, pergaminho nem tem cura sai pela alteração da ficha: o servidor só aceita `usar_consumivel` nesses casos.

- App em versão antiga não reconhece os campos novos e mostra o item original até atualizar.

## Escolas de magia do Mago (2014) — 11/12/2026
- Textos das 7 escolas não-SRD conferidos com o PHB (resumo próprio); nomes "X Instruída". Evocação segue o SRD.
- Proteção Arcana nasce sem barreira (`play.protecao`): "Criar barreira" ao conjurar abjuração; só recria depois do descanso longo. Presságio: d20 guardados em `play.presagio` (rolar ou registrar dado físico). Colheita Sinistra: uma vez por turno (`play.colheita`, "Novo turno" libera). Sobrecarga: `play.sobrecarga`.
- Servos Mortos-vivos e Metamorfo acrescentam a magia ao grimório (efeito `grantSpellbook`). Evocação Potencializada soma Int ao dano mostrado das magias de evocação de mago.
- Defesas automáticas: resistência necrótica, a magia (+ vantagem em salvaguardas contra magias, novo tipo "Vantagem") e a da Pedra do Transmutador. +3 m e visão no escuro da Pedra ficam só na descrição.

## Sub-região e fixados — 11/12/2026
- Tipo de local "Sub-região" (nível 3,5 na escala): cabe em região, continente e outra sub-região; ícone próprio; o servidor (0024) não tem rank para ele, então não restringe. Árvore de Locais com ícone por tipo.
- Fixados compartilhados em `src/compendio/fixados.tsx` (`useFixados`, `useAcoesDeFixar`, `useEhFixado`, `ListaDeFixados`): Locais, NPCs (aventureiros não se fixam) e Organizações. Preferência por usuário e campanha em `localStorage` (`compendio:fixados:v1:<uid>:<cid>:<seção>`), ou seja, por navegador; não há tabela no banco. Fixar não altera o registro. Para incluir Documentos: `SECAO_DA_CATEGORIA` + o grupo `Fixados` em `ComExplorador`.
- NPCs: Aventureiros, NPCs fixados, Demais NPCs (sem repetir) na página e na lateral.
- Vale do Delimbiyr: dado da campanha em produção, fica por conta do mestre (Editar > Tipo de local > Sub-região); os vínculos não mudam.

## Fixados no servidor e grupos de NPCs — 11/12/2026
- Migração **0057** (`supabase/migrations/0057_fixados_e_grupos_de_npcs.sql`, rollback `supabase/rollback/0057_fixados_e_grupos_de_npcs_down.sql`, testes `supabase/fixados-grupos-0057.test.ts`): **aplicada em produção em 11/12/2026** (pelo ChatGPT; 3 tabelas, RLS e 9 funções verificadas; não reaplicar). Em bancos sem ela o app segue com os fixados só no navegador e esconde os grupos (a API devolve `null`).
- Fixados: `codex_user_pins` (RLS: só a própria linha e só quem é membro). `SincronizadorDeFixados` (montado no App) traz a ordem do servidor ao entrar na campanha e ao voltar à aba; seção sem linha no servidor sobe com o que existe no navegador (migração única, nada se perde); cada ajuste local é enviado com 300 ms de atraso.
- Grupos de NPCs: `codex_npc_groups` / `codex_npc_group_members`; só o mestre grava; o jogador lê por `codex_npc_groups_list` apenas grupos "jogadores" e os NPCs com `campaign_codex.visible`. Excluir grupo não apaga NPCs; não toca em vínculos. Interface em `src/compendio/gruposDeNpcs.tsx`; lateral de Personagens: Aventureiros, NPCs fixados, Grupos de NPCs, Todos os NPCs. Nenhum grupo é criado automaticamente.
- `tests/migracoes.test.ts` já falhava antes: faltam rollbacks das 0053–0055 (não relacionado).
- Lateral de Personagens (reformulada): Todos os personagens, Aventureiros, NPCs fixados, Grupos de NPCs (pastas expansíveis: a seta só expande, o nome seleciona e filtra a página, que passa a ter o nome do grupo como título) e Sem grupo (NPCs fora de qualquer grupo que o usuário enxerga; "NPCs" quando não há grupos). Grupos abertos ficam em `compendio:grupos-abertos:v1:<uid>:<cid>`. Gestão pelo menu de reticências ou botão direito; sem novas tabelas.

## Explorador, fixados e barra de filtros — 11/12/2026
- Fixar/Desafixar em todos os pontos de acesso (cartões, lista, menu da árvore, cabeçalho do local, páginas de NPC/organização), com estado compartilhado e imediato.
- Locais: lateral com "Fixados" recolhível e independente da "Hierarquia geográfica" (atalho não expande a árvore; fixados expandem os subordinados na própria seção). Páginas com seções "Fixados" e "Demais …" recolhíveis. Título da aba acompanha a página aberta (`src/ui/tituloDaAba.ts`). Estado de seções em `src/ui/secoesAbertas.ts`.
- Personagens: lateral em árvore (Aventureiros, NPCs fixados, grupos, Sem grupo) com categorias clicáveis como filtro único; "Novo grupo" direto (botão na lateral ou botão direito em "Grupos de NPCs").
- `src/ui/BarraDeFiltros.tsx`: busca + Filtros (contagem, chips removíveis, Limpar tudo) + ordenação + visão + seleção múltipla compacta. Aplicada em Personagens; Locais, Organizações, Documentos, Bestiário e Itens ainda usam `FerramentasCategoria` e são o próximo passo de padronização.

## Menus na viewport e janela "Gerenciar grupos" — 11/12/2026
- `src/ui/MenuFlutuante.tsx` (posição fixa em portal, vira para o lado/para cima conforme o espaço) é a base de MenuDeAcoes, BotaoCriar (Criar), MenuDeOrdem e do novo `MenuDeContexto` (botão direito). Corrige o menu "Criar" cortado na borda direita.
- Menu do NPC: "Adicionar a grupos…" (vários grupos, "Criar novo grupo" com nome e visibilidade, NPC entra no novo; funciona sem grupos) antes de Excluir, que fica por último e separado.
- Lateral: "+" discreto no cabeçalho de Grupos de NPCs; botão direito abre menu (Novo grupo, Gerenciar grupos, Expandir/Recolher todos). Linhas dos grupos com coluna própria para reticências, nome truncado com tooltip, ícone de olho riscado para privado e quantidade à direita.
- "Gerenciar grupos": duas colunas (lista com arrastar e menu; detalhe com nome, visibilidade e Integrantes com retrato) e uma coluna no celular. Nome, visibilidade e integrantes são rascunho até Salvar; Adicionar abre seletor pesquisável de seleção múltipla.

## Padronização global da interface (11/12/2026)
- **Barra única de filtros** (`src/ui/BarraDeFiltros.tsx`): Personagens, Locais, Organizações, Documentos, Bestiário, Itens, Magias e Encontros. `FerramentasCategoria` virou adaptador fino (`filtros`, `personalizados` com `secao`, `selecao`, `barraDeSelecao`); `MenuDeOrdem` está em `src/ui/MenuDeOrdem.tsx`.
- **Lateral única** (`LateralDeGrupos` em `ExploradorDeRegistros.tsx`): atalho "Todos…", Fixados e categorias automáticas. Itens/Magias/Bestiário usam categorias "folha" (só filtram a página; contagem só de registros permitidos); Organizações e Documentos usam o tipo do registro; Encontros usam Preparados/Em andamento/Concluídos e itens que abrem pelo `aoClicar`.
- **Fixados** em todos os catálogos (documentos, itens, magias, criaturas e encontros, além de locais, personagens e organizações). Sincronização pela migração **0058** (proposta, não aplicada; reutiliza `codex_user_pins`, sem tabela nova). Sem ela os novos ficam só no navegador. Na primeira sincronização de cada aparelho os fixados locais entram depois dos do servidor, sem repetir (marca `compendio:fixados:v1:sync:...`); depois o servidor manda.
- Nomenclatura por tipo (Criar local/organização/documento/NPC, Novo encontro, "Selecionar documentos") e ícone próprio por tipo de documento.
- Categorias da lateral de Itens, Magias e Bestiário são pastas: a seta abre os registros (só então são montados, até 150 por categoria), o nome filtra a página, o registro abre; o estado de expansão é lembrado. Fixados ficam numa seção própria e não expandem a categoria. A lateral só conta e lista o que o perfil pode ver (jogador: itens liberados; Bestiário só do mestre).
- 0058 aplicada em produção (11/12/2026, informado pelo William). "Criar monstro" no Bestiário mantido.

### Correções finais de interface e funcionamento (11/12)
- Abas fixas (`.ficha-subnav`): o deslocamento `sticky` usava `-var(--recuo)` em porcentagem, que muda entre o rolador e o conteúdo e deixava uma faixa por onde o conteúdo aparecia. Agora `top: 0` e o recuo vai no `.ficha-largura`; vale para todas as fichas com abas.
- Exclusão de campanha: causa = chaves RESTRICT de `character_sheets`. Migração **0059** (`delete_campaign`, aplicada em produção em 12/12/2026). O app usa a função e, sem ela, tenta o DELETE; restrição do banco vira mensagem clara citando a 0059.
- Barra de filtros: filtro de marcar não repete o rótulo no painel; no celular o botão de seleção divide a linha com a pesquisa. Documentos relacionados usam as mesmas linhas dos demais vínculos. Título "Fixados" alinhado às linhas da árvore.
- Notificações: a renúncia só abre a janela de decisão se o personagem ainda aguarda o mestre (`situacaoDe`); caso contrário abre a página do personagem. Ofertas já resolvidas também abrem a página, nunca uma janela de gestão.
- 0057 e 0058 registradas como aplicadas.
- Abas fixas em Locais e cartas/recipientes (rolador `.content` com padding): o recuo de cima virou um espaçador que rola junto, sem faixa acima das abas. Rolagem horizontal dos exploradores: não reproduzida na demonstração (1024, 820 e 375 px, todas as categorias); sem alteração. Deploy do `a501502` concluído com sucesso.
- Migração **0059** (`delete_campaign`) aplicada e verificada em produção em 12/12/2026 pelo ChatGPT (versão 20261212013611); não reaplicar. A exclusão de campanha com fichas passa a usar a função.
- Fixados em Locais: causa do desalinhamento = `<ul class="lista-pastas">` com recuo (40px) e margens padrão do navegador. Zerados em `explorador.css`; medido no navegador com fixado presente: seta em x=69 como a de Faerûn, pino em x=94 como os ícones de primeiro nível, atalhos recuados 12px, contador à direita, linhas de 30px.
- Locais: ordenação por escala geográfica (maior para menor e menor para maior) no menu de ordem compartilhado. A escala (`ESCALA_DOS_LOCAIS` em `campos.ts`) cobre exatamente os tipos de `TIPOS_LOCAL`, do plano às residências; dentro do mesmo tipo vale A–Z nas duas direções e locais sem tipo ficam por último. Aplica-se depois dos filtros, na lista e na grade; a seção Fixados e a hierarquia da lateral não mudam; a preferência usa o mecanismo atual. Sem migração.

### Ações e habilidades próprias das criaturas de encontro (12/12)
- `ParticipanteEncontro.habilidades` (`{ tracos, acoes }`, mesmo formato do bloco do Bestiário) substitui as do Bestiário só naquela criatura; ausente = originais. Gravado no próprio JSON do encontro (`campaign_encounters.state`, sem restrição de campos no servidor: **sem migração**), lido por `lerEncontros` com esquema (`habilidadesDaInstanciaSchema`), preservado ao editar, salvar, reabrir, duplicar criatura e duplicar encontro; iniciar o encontro não o altera.
- Edição: seção "Ações e habilidades" em Editar criatura (`HabilidadesDaCriatura.tsx`), com "Personalizar" e "Restaurar habilidades originais". Reutiliza o editor do Bestiário, extraído para `compendio/EditorDeHabilidades.tsx`, agora com "Adicionar ataque": arma do catálogo (atributos e proficiência por ND da criatura, `ataqueDeArma.ts`) ou campos manuais (bônus, dano, tipo, alcance, descrição). O texto gerado usa o formato lido pelas rolagens de acerto e dano. Nada é adicionado ao tesouro.
- Consulta (`FichaDaInstancia`), página da criatura e Iniciativa mostram as habilidades da instância, com as rolagens.

## Transferência total do mestre (12/12)
- Migração **0060** (`codex_transfer_all`, **aplicada em produção em 12/12/2026**, versão 20261212045047, junto com a 0054 (versão 20261212045042); não reaplicar): o mestre move itens e moedas, numa única transação idempotente, entre qualquer personagem, NPC (com ou sem ficha) e recipiente persistente, independentemente do nível de conhecimento. Reaproveita `codex_trade` (desequipa e desfaz sintonização; preserva identificação, aparência, imagem, propriedades e quantidades) e o mesmo armazenamento de moedas. Recusa jogador, estranho e anônimo no banco; `transferir_item` e `codex_coin_transfer` do jogador seguem restritos a aventureiros. Não há sistema novo de permissões de recipiente.
- Interface (`TransferenciaDoMestre`): no inventário, "Transferir tudo" (todos os itens e moedas) e "Transferir" na seleção ("Selecionar todos" usa todas as unidades); destinatários por categoria (Personagens, NPCs, Recipientes, Comércios) com busca e o local vinculado do recipiente; "Todas as unidades" / "Uma de cada"; moedas na mesma operação. Sem a 0060 a janela usa a movimentação em lote da 0041 (só itens).
- Recipientes vinculados a encontros leem o inventário real do recipiente (0040/0043): confiscar para o baú e devolver pelo baú ou pela distribuição do tesouro usam o mesmo estoque, sem duplicar.
- Cargas e usos restantes: constatado que não acompanhavam o item (ficavam em `spentResources["carga:<id>"]` da origem). Migração **0061** (aplicada em produção em 12/12/2026, versão 20261212051515; requer a 0060) faz o gasto acompanhar o exemplar: chave `gasto` em NPCs e recipientes, convertida de e para a ficha em `guardador`/`guardar`; vale para `codex_trade` (venda, compra, distribuição de recipientes e tesouros, ofertas, transferência total) e `transferir_item`. Confiscar e devolver não restaura cargas; o gasto órfão da origem some; numa parte da pilha o gasto fica com o que resta.

- Interface simplificada: o botão separado "Transferir tudo" saiu. No modo de seleção o mestre marca itens e moedas; "Selecionar todos" marca todos os itens (todas as unidades) e todas as moedas; "Transferir" abre a mesma janela, com quantidades ajustáveis. Jogadores mantêm a transferência de um item por vez entre aventureiros.

## Imagem própria do recipiente (12/12)
- Causa: cartão, ficha e encontro mostravam o retrato do NPC vinculado (`d.noteId`). Agora cada recipiente usa a própria imagem (`Deposito.image`, via `RetratoQuadrado`), com ícone de baú quando não há; trocar o NPC ou o local não a altera. O formulário do recipiente usa o `SeletorDeImagem` (adicionar, alterar, remover). Migração **0062** (aplicada em produção em 12/12/2026, versão 20261212051519): coluna `image` e `codex_storage_image` (só o mestre).

## Editor compacto de ações e habilidades e correção da consulta (12/12)
- Bug: a consulta aberta pelo cartão da criatura no encontro (`CriaturasEncontro`) não recebia as habilidades do participante e mostrava as do Bestiário. Agora identidade e consulta usam o mesmo `daCriatura`, e a mescla é feita num só lugar, `comHabilidadesDaInstancia` (`FichaDaInstancia`, página da criatura e Iniciativa). Lista vazia vale (remover tudo); só "Restaurar habilidades originais" volta às do Bestiário. Teste: Guarda com a Lança trocada pela Adaga.
- `EditorDeHabilidades` (usado no Bestiário da campanha e na criatura do encontro): linhas compactas por grupo (características, ações, ações bônus, reações, lendárias; covil se houver) com resumo, editar e menu (editar, duplicar, remover). Adicionar e editar usam o mesmo formulário, que só grava ao confirmar; escolher uma arma do catálogo apenas preenche os campos (nome, tipo, bônus, alcance, dano, tipo de dano). Ataques existentes são lidos de volta pelo formato (`lerCamposDoAtaque`); o que foge do formato fica em texto livre, assim como as ações especiais.

## Talentos na Melhoria de Valor de Habilidade (12/12)
- Os 42 talentos do Livro do Jogador de 2014 (`talentos-2014.ts`, sem duplicar o catálogo) podem ser escolhidos por qualquer personagem no lugar da melhoria de atributos: a escolha `<classe>-asi-<nível>` é uma só, então talento e aumento são exclusivos. Níveis por classe inalterados (Guerreiro 4, 6, 8, 12, 14, 16, 19; Ladino 4, 8, 10, 12, 16, 19; demais 4, 8, 12, 16, 19). O humano variante segue com o talento racial.
- Pré-requisitos (`PRE_REQUISITOS_TALENTO`): atributo mínimo, proficiência com armaduras e capacidade de conjurar. Indisponíveis ficam fora das opções e aparecem na interface com o motivo; não se repete talento (exceto Iniciado em Magia e Adepto Elemental); reabrir não perde o já escolhido.
- Interface (`EscolhaDeTalento`): alternativa "Melhorar atributos" ou "Escolher um talento", busca por nome, filtro de disponíveis, descrição (resumo próprio), pré-requisitos e motivo; a Revisão da subida mostra o talento escolhido. Talentos com +1 de atributo abrem a escolha do atributo (Resiliente também dá a proficiência na salvaguarda). Entram sozinhos nas contas: Alerta, Duro de Matar, Móvel, Observador e os aumentos de atributo; os demais aparecem na ficha como Talento com o aviso de que o mestre confere os efeitos. Persistência: o rascunho já guarda as decisões; sem migração.
- Testes fora do escopo que já falhavam na `main` (089c445): 30 em `compendio`, `conhecimento`, `catalogo`, `vendaEmLote`, `armazenamentos` e `fichaJogo` (contagem de botões e janelas do Compêndio após a unificação de comércio).

## Carga no servidor (12/12, durante a sessão)
- `src/leituras.ts`: leituras iguais ao banco feitas ao mesmo tempo (ou com até 4 s de diferença) viram uma só; gravação e aviso de tempo real esvaziam; capacidades valem 5 min; login não passa por ali. Releituras de reserva: conhecimento 60 s, definições 120 s, notificações 60 s, ciclo 60 s, estado de NPC 30 s, estado vital 20 s.

## Incidente de tráfego (12/12): causas e correção
Ciclo desde 10/12: 6,6 GB de egress (limite 5 GB) com banco de 35 MB; em 11/12, PostgREST 3,2 GB (91%).
- **Causas no código:** imagens em base64 dentro de JSON (`codex_discovery_images`, `codex_item_images`, `codex_gallery_list`; até 400 KB cada) baixadas de novo a cada mudança da campanha ou volta à janela; `codex_list` e `codex_definitions_for` inteiros pedidos por vários componentes, cada um com o seu intervalo; rascunho da ficha, combate e encontros inteiros a cada releitura; capa com endereço assinado novo a cada leitura. Não foram encontrados testes apontando para produção (usam dublês e pglite).
- **Correção (cliente):** `src/leituras.ts` (validade por tipo; imagens 30 min e arquivos 24 h no Cache Storage do aparelho, apagados ao sair; listas pesadas 60 s; aviso em tempo real e gravação invalidam só o que muda; troca de imagem avisa os outros aparelhos); fichas, combate e encontros conferem a versão antes de baixar o conteúdo.
- **Medição simulada** (7 aparelhos, 1 h, tamanhos hipotéticos, sem produção): 16.580 → 5.928 pedidos; 2.640 → 313 MB. Falta medir em produção no painel do Supabase.
- **Pendente (exige migração):** servir imagens pelo Storage em vez de base64; versão resumida de `codex_list`/definições e leitura só do que mudou.
- **Imagens no Storage (15/12, migração 0068 proposta):** imagens padrão, galerias (de tipos e de itens), imagem do recipiente e dos serviços passam a ser arquivos no bucket público `campaign-images` (`<campanha>/<sha256>.<ext>`, cache de 1 ano; mesma imagem = um arquivo). O banco guarda só o endereço. Gravações novas já enviam o arquivo (`src/imagem/imagensNoStorage.ts`, nas funções da `createCodexApi`); as antigas o aplicativo do mestre move sozinho, uma vez por sessão e campanha (`codex_image_move`, com cópia do texto em `private_ficha.imagens_movidas` para a reversão). Sem a 0068 tudo continua como antes. Escolha do William (15/12): pasta pública com nome secreto. Ficam para depois: imagem dos itens próprios (até 60 KB, dentro do inventário) e capa/retratos (`campaign-assets`, privado, endereço assinado).
