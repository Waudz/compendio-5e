# Escopo do Compêndio 5e 2.0

Fonte de verdade de produto: o que está **decidido** e vale hoje. Reorganizado em 15/12/2026 a partir do registro cronológico, que foi preservado na íntegra em [HISTORICO-ESCOPO.md](HISTORICO-ESCOPO.md) (consulte-o para o contexto e a data de cada decisão). Como o sistema é construído: [ARQUITETURA.md](ARQUITETURA.md). Situação das migrações: [../supabase/migrations/LEIA-ME.md](../supabase/migrations/LEIA-ME.md).

Ao registrar algo novo: decisões que mudam o produto entram aqui, na seção da área; o relato da rodada (o que foi feito, testes, validações) vai para o fim do histórico.

## 1. Regras permanentes

**Preservação de dados (07/12/2026).** O Compêndio é usado em campanhas reais.

- Nenhuma implementação, migração ou reformulação pode apagar ou reinicializar campanhas, personagens, inventários, NPCs, locais, documentos, imagens, anotações, encontros ou outros dados dos usuários.
- Alterações estruturais exigem migração compatível com os dados existentes (campos novos opcionais ou com valor padrão).
- Operações potencialmente destrutivas exigem backup verificável e autorização expressa.
- Testes usam ambientes e dados isolados, nunca campanhas reais.
- Publicar uma versão nova não pode interromper campanhas em andamento.
- Abrir ou editar uma ficha salva não pode adicionar, remover ou trocar nada sem pedido explícito.

**Privacidade e isolamento.** Nada atravessa campanhas; a barreira é o servidor (RLS e funções), nunca a interface. A ficha é privada (dono e mestre); os demais veem só a identidade publicada. Jogadores nunca recebem estatísticas de monstros, inventários e preços de comércio, nem anotações privadas do mestre.

**Integridade.** Entregas, transferências, consumos, vendas e cobranças são atômicos e idempotentes; itens não se duplicam.

**Compatibilidade.** O cliente consulta as capacidades do banco antes de oferecer um fluxo novo; operação sem suporte aparece desabilitada e explicada. Uma migração só é aplicada em produção com autorização expressa do responsável.

## 2. Objetivo e limites

Mestrar uma sessão completa de D&D 5e (regras de 2014) no Compêndio. Priorizar o essencial, estabilidade, integração e reuso; evitar retrabalho, implementações paralelas e PRs pequenos demais. Interface em pt-BR, ícones SVG (sem emojis), vocabulário: salvaguarda, círculo, metros. Nome exibido do aplicativo: **Compêndio** (identificadores técnicos não mudam). O Compêndio 1.0 (`rastreador-dnd`) não é alterado.

**Fora desta versão:** mapas interativos, automações avançadas, Assimilação RPG, economia simulada (reabastecimento, lucro), pastas/etiquetas/subpáginas nas anotações, segunda Enciclopédia, barra lateral global no estilo AFFiNE, Iniciativa visível aos jogadores, notificações push do sistema operacional, canvas infinito e planejamento narrativo (ficam no AFFiNE; decisão de 15/12/2026, seção 13).

## 3. Interface e navegação

- **Reuso:** corrigir nos componentes compartilhados, sem variantes novas; reutilizar componentes completos, não só a aparência. Mestre e jogador usam os mesmos componentes; mudam os dados autorizados e as ações.
- **Abas** (em revisão: a seção 13 decide trocar o segundo grupo por um painel lateral de consulta): clique substitui a página da aba, com histórico por aba; contexto (botão do meio, menu) abre em nova aba ou no outro grupo; até dois grupos no desktop. Clique em vínculo, citação ou documento relacionado troca a página da aba; dentro de uma janela de consulta (combate, notificações) continua na janela.
- **Registros** (NPC, personagem, local, organização, documento) não têm página isolada: abertos numa aba, são o explorador da categoria com o registro selecionado. No celular, a página do registro ocupa a tela, com Voltar para a origem.
- **Padrões visuais:** abas internas sublinhadas, sem cartões nem sombra; janelas com abas mantêm tamanho e posição e só o conteúdo rola; uma rolagem por ficha, com abas paradas no topo; cartão padrão (`CartoesCategoria`) com nome sobre a imagem, ícone da categoria quando não há imagem, olho/olho riscado (só mestre) e reticências; fundo único de entidade (`--fundo-entidade`); diálogos do aplicativo no lugar das confirmações do navegador.
- **Menu:** compacto, com Mesa, Campanha, Referência (submenu Regras) e Pesquisar (Ctrl+K); nome da campanha como seletor (trocar, gerenciar, "Ver como jogador"); Perfil reúne Conta, Preferências, Aplicativo e Sessão.
- **Listas:** barra única de filtros (`BarraDeFiltros`) e lateral única (`LateralDeGrupos`) em todos os catálogos; Fixados em todos, sincronizados pelo servidor.
- **Celular:** a seta do cabeçalho volta só dentro da seção; seções da barra inferior não formam histórico entre si; um único botão de voltar; Menu é uma página; Iniciativa e Encontros se alternam por abas internas; um gesto lateral único para trocar abas; barras recolhem ao rolar; sem ações de abas e grupos; sem rolagem lateral.
- **Carregamento:** esqueletos no lugar de "Carregando…", com "Tentar de novo" após 20 s; cada seção aparece quando a própria leitura termina.

## 4. Identidade e conhecimento

- Campos organizados por finalidade; a visibilidade é configurada no próprio campo. Nome e raça: verdadeiro, oculto ou outra informação; nome oculto exige alcunha ou nome público. Alcunha, Descrição, Ocupação, Naturalidade e Residência: público ou privado. Classe, nível e retrato: sempre públicos. História, Vínculos pessoais e Observações: sempre privados. Os outros jogadores veem só os campos públicos, sem menção aos privados.
- **Conhecimento por níveis, que são predefinições** ajustáveis item a item; mudar de nível preserva o já descoberto. Criaturas: Relatado, Reconhecido, Estudado, Especializado. NPCs: Relatado, Reconhecido, Conhecido, Aprofundado. Locais: Relatado, Localizado, Visitado, Explorado. Organizações: Relatado, Identificado, Conhecido, Aprofundado. Vínculos nunca são revelados pelo nível; habilidades são descobertas uma a uma.
- **Bestiário do jogador é enciclopédia, não ficha de combate:** CA, PV, dados de vida, iniciativa, percepção passiva, deslocamento, ND, XP, ataques, dano, CD, texto de regra, tesouros e notas do mestre nunca chegam ao jogador (filtrado no servidor). Não vale para o combate autorizado nem para a ficha do próprio personagem.
- O mestre vê o que está oculto por um olho riscado discreto; informação pública não leva marca.
- Retrato do NPC: fonte única na imagem do registro do Compêndio; visibilidade pela chave `image`.
- Referências `@`: formato guardado `@[nome](id)`; o editor mostra só o nome; registro não autorizado aparece como texto comum.

## 5. Personagens, fichas e regras

- Regras de 2014: SRD 5.1 mais o conteúdo do Livro do Jogador de 2014 em resumos próprios (raças, sub-raças, 40 subclasses, 42 talentos, Fada de Witchlight). Xanathar, Tasha e outros entram como subclasse própria da ficha.
- Criador guiado salva sozinho assim que há nome; "Criação incompleta" sinaliza escolhas pendentes. Multiclasse integrada. Talento substitui a melhoria de atributo (escolha exclusiva); só Alerta, Duro de Matar, Móvel, Observador e os aumentos de atributo entram sozinhos nas contas; os demais efeitos o mestre confere.
- PV, temporários, condições e morte têm uma única fonte (a ficha) e só mudam por operações de vitais. 0 PV não é morte; a morte é confirmada pelo mestre. Cura comum não ressuscita; sair de 0 PV zera as salvaguardas contra a morte e remove a inconsciência.
- Consumíveis com dados: o jogador informa a soma dos dados e o sistema soma o modificador. Curar outro personagem é atômico (consumo e cura).
- Ciclo de vida: o jogador renuncia ao controle e o mestre decide; só a exclusão definitiva apaga. Uma identidade por NPC e por personagem.
- Automação parcial e conhecida: exaustão aplicada na ficha (não na rolagem de iniciativa do combate); efeitos de subclasses fora do SRD e da maioria dos talentos são manuais.

## 6. Itens, inventários e comércio

- **Itens:** catálogo oficial consultável e adicionável pelos jogadores (entram identificados). Entrega e tesouro de item mágico começam não identificados, salvo escolha do mestre. Transferência preserva estado, aparência, imagem, propriedades e cargas gastas. Bônus automático só em Arma, Armadura e Munição +1/+2/+3. Limite de três sintonizados. Jogador pode criar item personalizado no próprio inventário (sem efeito mecânico).
- **Aparência pertence ao exemplar** e acompanha transferências, vendas e tesouros; trocar a imagem padrão não altera exemplares personalizados.
- **Quatro conceitos, uma infraestrutura (`codex_storages`):** Inventário (o que um personagem ou NPC carrega), Comércio (estoque à venda), Recipiente (baú, cofre, cadáver) e Tesouro (recompensas do encontro). Comércio e recipiente são registros independentes, com NPC e local opcionais; NPC e local leem o mesmo estoque, nunca uma cópia. No local, estoques, inventário e recipientes ficam numa única aba Inventário.
- Inventários, estoques, preços e moedas de comércio são só do mestre.
- Moedas: só as denominações ativas da campanha (`campaigns.enabled_coins`), protegidas no servidor.
- **Vendas e cobranças:** Vender, Cobrar e Montar pedido abrem o mesmo carrinho. Cobrança automática ativa por padrão (o mestre pode desmarcar) e "Cada um paga pelo que recebe" como padrão na compra coletiva; desconto individual proporcional; troco nas denominações ativas, preservando as moedas que não participam. O preço negociado nunca altera o preço do estoque. Estoque ilimitado só para mercadorias mundanas; itens mágicos são sempre limitados.
- Modelos de estabelecimento (Estalagem, Taberna, Ferreiro etc.) usam IDs do catálogo, sem preços inventados; importar modelo em loja existente é aditivo.
- O mestre transfere itens e moedas entre quaisquer personagens, NPCs e recipientes numa única operação.

## 7. Encontros, tesouro e Iniciativa

- Encontro tem uma página só (descrição, criaturas, recipientes, tesouro geral), igual antes, durante e depois do combate, e acompanha o combate sozinho.
- Criaturas sempre individuais (iguais são agrupadas só na tela). Cada instância tem PV, CA, notas, tesouro e, se o mestre personalizar, habilidades próprias; a instância nunca altera o Bestiário.
- **Regras da preparação e da ordem (decididas após a sessão de 12/12):** preparar e iniciar são etapas separadas, também no combate criado direto pela Iniciativa. Antes de iniciar ninguém tem o turno e alterar iniciativas reordena livremente; o combate só inicia com todas as iniciativas informadas, e enquanto isso não há rodada nem avançar/voltar turno. Iniciativa não informada é campo vazio, nunca zero (zero e negativos são resultados válidos). Para criaturas o mestre informa o **dado** e o sistema soma o bônus; para aventureiros informa o **total** dito pelo jogador (os dois modos disponíveis para qualquer linha). Aliados (NPCs, acompanhantes) aparecem em seção própria e não entram ao selecionar todos os aventureiros. Ordem: maior iniciativa; empate entre criaturas iguais segue a ordem natural dos nomes (Zumbi 1, 2, … 10); empate entre combatentes diferentes o mestre resolve, e a ordem manual prevalece; a ordem fica estável entre rodadas, PV, condições e sincronizações. Durante o combate, alterar uma iniciativa não muda o combatente ativo.
- **Iniciativa:** exclusiva do mestre. "Adicionar combatentes" é uma janela única (personagens, NPCs, Bestiário, encontros, avulso). A preparação da Iniciativa é uma tela única (aventureiros, acompanhantes, inimigos; d20 ou total); o combate só começa com todas as iniciativas. Turnos pulam adversários a 0 PV; aliados continuam (testes de morte). Só NPC com ficha entra na Iniciativa.
- **Tesouro** (substitui "Loot" na interface): itens podem ter CD de obtenção, com teste por criatura e resultado por instância; novos tesouros são de obtenção direta. Distribuição numa janela única para Encontros e Iniciativa: escolher origens, itens e destinatários e confirmar; tesouro de criatura viva só sai por escolha explícita; restaurar não desfaz entregas.

## 8. Documentos, Diário e Anotações

- **Documentos:** tipos Carta, Mapa, Livro, Bilhete, Diário, Documento. Só Liberado / Não liberado; posse não é permissão de leitura; entregar a personagem de jogador libera para todos. Leitura em folha clara de pergaminho, a mesma no Compêndio, no inventário e no Diário.
- **Imagens:** galerias por tipo de documento e por item, com várias imagens nomeadas e uma padrão; a galeria não revela item mágico não identificado.
- **Diário:** Privado ou Compartilhado; jogadores veem só os compartilhados. Data opcional no calendário de Harptos (sem tela de calendário nem passagem de tempo). Documentos vinculados não mudam a visibilidade.
- **Anotações:** pessoais e privadas, em lista com busca e editor de blocos com salvamento automático. Quadros e colunas saíram da interface (código e dados preservados, desativados).

## 9. Campanha, conta e aplicativo

- Gerenciar campanha reúne informações, capa, moedas, participantes, convites e exclusão. Convite: basta abrir o link; vale 7 dias e até 30 pessoas.
- "Ver como jogador": prévia só de leitura, com faixa para voltar ao modo mestre.
- Sair da conta encerra só o aparelho atual; falha passageira na renovação mostra "Reconectando", sem deslogar.
- PWA instalável, sem cache de dados de campanha; atualização avisada e protegida por alterações não salvas.
- Notificações internas (sem push do sistema).
- Tráfego do Supabase (plano gratuito): leituras compartilhadas e com cache (`src/leituras.ts`); imagens não devem viajar em base64 dentro de JSON.
- Imagens da campanha (padrões, galerias, recipientes, serviços) são arquivos no bucket público `campaign-images`, com nome = sha256 do conteúdo e cache de 1 ano; o banco guarda só o endereço (migração 0068, decisão do William em 15/12: pasta pública com nome secreto). O app do mestre move sozinho as imagens antigas, com cópia do texto para a reversão.

## 10. Conteúdo editorial

- Textos narrativos de criaturas, raças, classes e origens são complementos autorais, não lore oficial; criaturas sem números nem mecânica, pois o jogador os lê. O texto ajustado pelo mestre prevalece. Regras: SRD 5.1 (CC BY 4.0). Formato e importação: `conteudo-editorial/INSTRUCOES.md` e `scripts/editorial.mjs`.

## 11. Processo

- Implementar e validar localmente (tipos, build, testes relacionados, E2E dos fluxos alterados, interfaces em desktop e celular, migrações em banco descartável) e integrar na `main`; ver [CONFIGURACAO-GITHUB.md](CONFIGURACAO-GITHUB.md).
- Autorizado pelo responsável: branches, commits, PRs e integração sem pedir aprovação para decisões rotineiras. Nunca afirmar que algo foi integrado, publicado ou aplicado sem verificar. Nunca pedir nem gravar senha, token ou chave secreta.
- **Antes de declarar algo pronto:** testes unitários não bastam. Validar no navegador o caminho real do usuário, incluindo entradas antigas que levam à mesma função (ex.: o botão "Enviar à Iniciativa" do encontro, que hoje cai na preparação nova), em computador e celular, com dados fictícios; tipos, build e testes direcionados ao que mudou (sem auditorias amplas); não criar sistema paralelo ao existente; não misturar regras do SRD 2024. O relatório final diz, em português e de forma curta: o que mudou, branch/commit, migração (se houver), testes, validação visual, publicação e pendências.
- Migrações: quem desenvolve escreve a migração, o rollback e os testes PGlite, e explica em termos simples o que ela muda; o responsável aprova a aplicação em produção.

## 12. Situação atual (15/12/2026)

- Em produção: migrações até a 0068. Propostas não aplicadas e situação de cada uma: [LEIA-ME das migrações](../supabase/migrations/LEIA-ME.md).
- **Próxima sessão da campanha:** por volta de 25/12/2026 ou 01/01/2027.
- **Prioridade:** a ordem pós-sessão da seção 13 (P0 desempenho e comércio). Em paralelo, estabilizar, consertando os testes que falham (unitários em `src/compendio*`, `conhecimento`, `persistenciaServidor`, `fichaJogo`, `retrato`, `simulacaoDeSessao`; E2E em `combate-nuvem`, `criatura-instancia`, `encontro-ninho`) e os rollbacks que faltam (0053, 0054, 0055).
- **Pendências do comércio:** aviso persistente de saída de moedas, saldo no carrinho antes de confirmar, variação por linha, acompanhantes como pagadores, refeições para levar, histórico consolidado.
- **Imagens no Storage:** migração 0068 aplicada em 15/12/2026 (PR #189); falta conferir a mudança das imagens antigas e medir o tráfego. Depois: imagens dos itens próprios e capa/retratos.
- **Depois:** inventário do grupo; distribuição direta pelo catálogo; montarias; textos editoriais que faltam.
- **Falta validar com contas reais** (mestre e jogador em aparelhos diferentes): distribuição chegando aos inventários, sincronização entre aparelhos, PWA instalada em Android e iPhone, nome, e-mail e senha pelo Perfil.

## 13. Retorno da sessão de 12/12/2026 e nova direção (15/12/2026)

Relato do William e decisões combinadas com o ChatGPT de 12 a 15/12, registrados a partir das conversas coladas pelo William. Os layouts que o ChatGPT mostrou eram protótipos ilustrativos, não implementações. Onde esta seção contradiz as seções 2 a 9, ela vale, e a mudança ainda precisa ser implementada.

**Nova direção: o AFFiNE prepara a campanha e o Compêndio executa a sessão.** O planejamento narrativo (acontecimentos, possibilidades, diálogos, canvas infinito) fica no AFFiNE; no Compêndio ficam Iniciativa, encontros (criaturas, tesouro, recipientes), fichas, inventários e distribuição, comércio, NPCs, locais e organizações, documentos e mapas, anotações rápidas, Diário e Enciclopédia. Exemplo: o encontro no AFFiNE tem o contexto e os desfechos possíveis; no Compêndio, as criaturas, o tesouro e os recipientes, prontos para a Iniciativa. Critério para qualquer funcionalidade nova: ela facilita executar a sessão ou só repete o que o AFFiNE já faz bem?

**Princípios:** o Compêndio assume a parte operacional (cálculos, quantidades, quem paga o quê) e o mestre só mestra. Simplificar o que existe em vez de criar mecanismos novos para contornar problemas: menos abas internas, menos cartões, menos espaçamento, nenhuma informação duplicada, listas compactas e informativas, abas só para funcionalidades realmente distintas. Encontrar rápido qualquer informação; criar rápido qualquer registro; fazer em lote o que é repetitivo. Não há Compêndio 3.0: é o amadurecimento do 2.0. Preservar o que funcionou: atualização dos inventários, PV controlados pelos jogadores, recipientes persistentes, estrutura dos encontros e revelação de conteúdo.

### O que aconteceu na mesa

- **Uso:** o mestre no computador; os jogadores só no celular. Na Iniciativa, visão em lista e dados físicos (priorizar a consulta rápida dos valores, não a rolagem automática). Os jogadores atualizaram os próprios PV; o mestre aplicou efeitos. Os jogadores não acompanham a Iniciativa pelo celular, e isso não deve existir.
- **Desempenho:** o app travou com todos conectados. Egress de 6,62 GB em dois dias (limite gratuito de 5 GB; ciclo de 10/12/2026 a 10/01/2027) com 10 usuários ativos; **no dia 11, 91,2% veio do PostgREST (consultas ao banco), não das imagens**. Exceder o limite não bloqueou o uso. Consumo e lentidão podem ser problemas distintos.
- **Funcionou bem:** encontros como preparação; Iniciativa; entrega de itens chegando aos inventários sem recarregar; recipiente persistente (pertences confiscados da prisão); jogadores gastando moedas e consumindo itens.
- **Iniciativa:** o NPC aliado entrava junto ao enviar os jogadores; para monstros pedia o total em vez do dado; jogadores entravam zerados e, ao preenchê-los, o monstro continuava com o turno; criaturas iguais empatadas fora de ordem (Zumbi 3, 1, 2). O que mais tomou tempo: consultar ataques (para Zumbi 1 e Zumbi 2 abria uma aba de cada) e arrumar essas iniciativas. Faltou mostrar o ataque dos monstros sem abrir a ficha.
- **Efeitos:** faltaram efeitos além das condições (queimando, preso na teia da aranha, envenenado, mortos-vivos afastados) e a explicação mecânica de cada um.
- **Ficha de criatura:** ao ler uma habilidade do Nothic que pedia um teste, era preciso trocar de aba para ver o atributo.
- **Tesouro:** a distribuição de ouro vinha com "dividir entre todos" marcado; ao deixar um só destinatário, o valor total não era preenchido sozinho e "todos selecionados" continuava aparecendo.
- **Comércio não funcionou:** layout confuso, nem todos os itens apareciam, não dava para distribuir. O mestre consultou preços em outro lugar e lançou direto nos inventários, calculando à mão quantidades, destinatários, descontos e quanto cada um pagava. Faltaram no catálogo: componentes de poção, comidas, serviços, aluguel e compra de carruagem e de cavalo.
- **Sem histórico:** não deu para acompanhar o que cada jogador recebeu.
- **Abas:** útil na Iniciativa, mas com muitas abas num grupo de meia tela não há como rolar até as outras; faltou minimizar o outro grupo sem fechá-lo; às vezes uma aba foi substituída sem querer; alguns botões confundiram.
- **NPCs:** difícil achá-los; o mestre usou mais a lista de NPCs e a lista de nomes aleatórios do AFFiNE. Encontrou NPCs pelos Locais. Procurava inventário, nome e ficha.
- **Preparação:** demorou; o mais trabalhoso foi, em ordem, comércio, NPCs e itens. Descrições dos encontros lidas no AFFiNE; descrições de locais não usadas; organizações não consultadas.
- **Conhecimento:** revelou monstros, documentos e mapas; **mapas apareceram aos jogadores só com nome e foto, sem a descrição**.
- **Improviso:** NPCs com nomes do AFFiNE; itens só anotados para criar depois.
- **Enciclopédia:** textos vagos e faltando informação; o ChatGPT foi usado no lugar.
- **Diário:** o resumo da sessão será escrito nele e os jogadores leem os anteriores. Não há campo de data real da sessão: a data vai no texto (prólogo e sessão principal na mesma entrada).

### Prioridades pós-sessão

Tabela final, aceita pelo William em 15/12/2026, com a situação de cada item.

| Prioridade | Área | O que inclui | Situação |
|---|---|---|---|
| P0 | Desempenho | travamentos, carregamento, consumo do Supabase e sincronização | parcial: leituras compartilhadas e cache (`src/leituras.ts`), versão antes de reler fichas/combate/encontros, imagens no Storage (0068). **Falta:** atacar o PostgREST (consultas repetidas, registros inteiros quando bastam alguns campos, releituras por tempo real, dados que ninguém está vendo, ciclos de atualização); indicadores discretos de conexão, salvamento, sincronização e falha; medir no painel do Supabase; simular o mestre e sete jogadores por horas medindo tráfego e desempenho. Pagar o Pro não é a solução definitiva. |
| P1 | Navegação | painel lateral da versão 1.0 e abas simplificadas | **pendente** |
| P1 | Comércio | refazer o layout, estoques, preços, descontos e distribuição das compras | carrinho único implementado em 14/12 (0064–0067); **falta** o resto |
| P1 | Iniciativa | preparação antes do combate, ordenação, consulta rápida de ataques e efeitos | preparação e ordem implementadas em 14/12 (0065; `src/combate.ts`); **falta** consulta e efeitos |
| P1 | Distribuição | vários itens e moedas direto pelo catálogo | **pendente** |
| P2 | Cadastros | criação rápida e completa de NPCs e itens | **pendente** |
| P2 | Inventários | catálogo como fonte única dos exemplares; histórico de movimentações | **pendente** |
| P2 | NPCs | vínculo principal, função, categorias, lista compacta, menus unificados | **pendente** |
| P2 | Locais | duas abas (Sobre e Inventário), encontros vinculados | **pendente** |
| P2 | Encontros | layout e adição de criaturas | **pendente** |
| P2 | Anotações | editor simples, rápido, com salvamento automático | parcial (já existem; simplificar) |
| P2 | Enciclopédia | revisar conteúdos vagos, incompletos e ausentes | **pendente** |
| P2 | Catálogo | ingredientes, alimentos, serviços, montarias e veículos | **pendente** |
| P2 | Documentos | descrição dos mapas para os jogadores | corrigido em 14/12; **conferir** com conta de jogador |
| P3 | Integração | links permanentes para registros, para usar no AFFiNE | **pendente** |
| P3 | Diário | registro e organização dos resumos das sessões | opcional |
| — | Efeitos de combate personalizados; histórico com desfazer | dentro de Iniciativa e Inventários | **pendente** |
| baixa | Ações rápidas globais do mestre | rebaixada: não encher a interface de atalhos para tarefas raras | — |

### Decisões e pendências por área

**Navegação e layout (substitui os dois grupos de abas da seção 3; detalhado em 15/12).** O segundo grupo de abas complicou o uso; só a Iniciativa e os Encontros aproveitaram a divisão. Decidido:
- **Sem grupos de abas** e sem "Abrir em outro grupo".
- **Três áreas:** explorador esquerdo (navegar e escolher registros do módulo), área principal (trabalhar e editar) e **painel direito de consulta** (recupera a consulta lateral da versão 1.0).
- **Painel direito:** um único painel, sem abas próprias, redimensionável, com **Voltar (←) e Fechar (X)** e histórico próprio. Uma consulta dentro do painel (personagem → inventário → item; personagem → magia → regra; local → NPC → organização) substitui o conteúdo, e Voltar retorna preservando filtros, seleção e rolagem. Clicar em outro combatente substitui e reinicia o histórico. Não abrir um segundo painel. Janelas flutuantes ficam só para operações (transferir, confirmar exclusão, distribuir, vender), não para navegar.
- **Onde abre cada clique** (pelo contexto, não pelo tipo de registro): registro no explorador ou no Acesso rápido abre na área principal; registro dentro de uma página (combatente na Iniciativa, item num inventário, magia na ficha, NPC de um local, link num documento) abre no painel direito; "expandir" promove a consulta à área principal; o menu de reticências tem "Abrir na área principal". Trocar o registro principal fecha o painel. A proteção de alterações não salvas continua valendo. Uma venda em andamento nunca é perdida por uma consulta.
- Na Iniciativa, o painel mostra a ficha do combatente com tudo o que o combate precisa (substitui a ideia do popover). Reutilizar as fichas e consultas existentes, sem versões reduzidas. Abrir e fechar consultas não pode recarregar catálogos inteiros (consumo do Supabase). No celular, a consulta ocupa a tela com Voltar.
- **Acesso rápido:** a página central de cada módulo deixa de ser "Todos os …" e passa a mostrar só os registros fixados, na ordem do mestre; sem fixados, fica vazia com orientação; com pesquisa ativa, mostra os resultados. "Acesso rápido" e "Todos os registros" ficam no topo do explorador, que mantém filtros, ordenação, seleção múltipla, lista e galeria. A hierarquia e as categorias ficam **só no explorador**, com linhas verticais e horizontais ligando pais e filhos, recuo de 14 a 16 px por nível, caminho do selecionado destacado, seta separada do nome e níveis abertos preservados; sai a seção Fixados da lateral (fica um alfinete na árvore). Exceções: Início (visão geral), Iniciativa (sem explorador), Diário e Anotações (listas simples).
- **Em definição (aguarda a análise dos prints do Duality que o William vai mandar):** trocar a coluna vertical de ícones, que ocupa espaço e confunde, por um menu superior compacto com nome e ícone, com até 5 módulos favoritos personalizáveis e um botão "Módulos" com todos; e possivelmente **sem abas superiores**, com cada módulo preservando o próprio estado (registro aberto, aba interna, pesquisa, consulta) e histórico de voltar e avançar. A principal dúvida é trabalhar com dois registros do mesmo módulo ao mesmo tempo. Validar com os fluxos da sessão (combate, monstros, comércio, distribuição, busca de NPCs) antes de implementar.
- **Anotações rápidas globais** (ideia do Duality): um botão na borda esquerda abre as anotações no lugar do explorador, em qualquer módulo, e elas continuam abertas ao trocar de módulo; a consulta continua no painel direito. Salvamento automático, várias anotações, listas e checklists, última anotação restaurada. São os mesmos registros do módulo Anotações.
- Antes de implementar, conferir como a navegação da versão 1.0 (`rastreador-dnd`) funcionava. Padronizar ícones, nomes, posições e dicas dos botões.

**Menus de ações unificados.** Cada tipo de registro tem **um único menu de contexto** (o mesmo componente e a mesma lógica), igual no botão direito e nas reticências do cartão, da lista, do explorador, do cabeçalho da página e dos registros vinculados; as opções dependem só do tipo e das permissões (hoje faltam Fixar, Editar, Gerenciar conhecimento, Adicionar ficha, grupos e Excluir em alguns lugares). Fixar vira Desafixar em todos. Vale para Personagens, Bestiário, Locais, Organizações, Documentos, Encontros, Itens e Magias. Rever os nomes "Gerenciar ficha" e "Gerenciar personagem".

**Iniciativa**
- A ficha de criatura deixa os atributos sempre visíveis enquanto se lê qualquer seção, com o modificador do teste na própria habilidade (caso do Nothic). Conteúdo prioritário na consulta: atributos, ataques com bônus, dano e alcance, ações, ações bônus, reações, traços, perícias e salvaguardas.
- **Efeitos de combate:** condições oficiais; efeitos conhecidos (Teia de aranha: Impedido com teste para escapar; Afastar Mortos-Vivos: afasta-se da origem, sem reações, ações limitadas, termina ao sofrer dano ou em 1 minuto; Queimando; Marca do Caçador; Maldição; Bênção; Perdição; Fúria; Concentração); e efeitos personalizados do mestre. Cada um com origem, duração em rodadas, descrição, condições associadas, modificadores, CD e teste para escapar e critério de encerramento, com a explicação mecânica consultável. Primeiro registrar e cronometrar; automatizar depois.

**Distribuição de moedas.** Um único destinatário recebe o total automaticamente; "selecionar todos" reflete a seleção real; dividir igualmente recalcula ao marcar e desmarcar; a sobra fica disponível. Em 14/12 foram registrados o saldo integral para um destino e a sobra preservada: **conferir** "selecionar todos".

**Distribuir itens e moedas pela página Itens.** Botão "Distribuir itens" que reaproveita a janela de seleção de tesouro das criaturas do encontro (aprovada pelo William; preservar o layout), com pesquisa e filtros que mantêm a seleção. Moedas no mesmo seletor, só as denominações habilitadas. Só moedas, só itens ou os dois, quantidades diferentes por personagem, divisão igual de moedas, regras de identificação dos itens mágicos preservadas, uma única confirmação que cria os exemplares sem descontar moedas. A entrega individual pelo menu do item continua. Catálogo (cria), inventário (transfere), encontro (distribui) e comércio (vende) usam a mesma interface coletiva, cada um com suas regras.

**Responsabilidades.** O mestre entrega, distribui, cria itens e gerencia comerciantes; os jogadores gastam moedas, consomem, descartam, equipam e cuidam do próprio inventário. Não investir em ferramentas para o mestre administrar inventários individuais.

**Comércio e inventários dos locais (substitui o modelo de abas separadas das seções 6 e 9 de 12/12)**
- **Um só sistema de inventário** para aventureiros, NPCs, locais e recipientes, com o mesmo componente do inventário de personagem (imagens, quantidades, moedas, seleção múltipla, pesquisa, filtros, reticências, transferir e distribuir); só somem ações sem sentido, como equipar e sintonizar.
- **O inventário de um local são os recipientes dele.** Um recipiente: aberto como um inventário comum. Vários: um abaixo do outro, 100% da largura, cada um recolhível, vários abertos ao mesmo tempo, estado mantido; nada de recuo, imagens menores ou cartão envolvendo. Nenhum: criar ou vincular. Conteúdo detalhado carregado só ao abrir. Não mostrar recipientes de locais subordinados.
- **Comércio é uma propriedade do recipiente** ("Disponibilizar para comércio", com comerciante responsável), que acrescenta preços, serviços, descontos e "Realizar venda". Sai a aba Comércio de locais e NPCs; o recipiente comercial aparece também no inventário do comerciante, com o mesmo estoque. Revisar o modelo de dados atual (`codex_storages`, inventário do local da 0044, comércios de ofertas) antes, preservando estoques e preços.
- **Venda:** caixa em que o mestre registra os pedidos de cada personagem e o sistema calcula; mostra quanto cada um paga; desconto; um paga pelos outros; divisão igual; oferta gratuita; preço negociado. Modalidades **Venda** (entrega e desconta) e **Entrega** (o jogador paga sozinho).
- **Tipos de produto:** itens e ingredientes (inventário); alimentos (inventário ou consumo imediato); serviços como hospedagem, refeição e aluguel (registro, sem item); montarias; veículos. Catálogo com os preços de referência do D&D 5e e preços próprios por comerciante. Cadastro rápido de produto ou serviço no próprio comércio.

**Catálogo como fonte única dos exemplares.** Editar um item no catálogo atualiza todos os exemplares, sem entregar de novo. Do catálogo: nome original, descrição, categoria, raridade, peso, valor de referência, dano e propriedades, efeitos mágicos, imagem padrão. Do exemplar: quantidade, identificação, sintonização, equipado, cargas restantes, aparência e nome personalizados (prevalecem só nos campos alterados). Antes da migração: verificar como os exemplares são guardados hoje, preservar personalizações e não revelar propriedades de itens não identificados.

**Criação rápida e completa (padrão para todo o Compêndio).** Dois modos no mesmo formulário, o rápido como padrão; o mesmo registro no banco; tudo editável por completo depois, sem recriar; alternar não apaga o preenchido; sem mudar a visibilidade. Item: nome, categoria, descrição (item mágico, valor, imagem e campos da categoria opcionais; item existente como base), com "Criar item", "Criar e distribuir" e "Duplicar item". Local: nome, tipo, local superior. Organização: nome, tipo, descrição. Encontro: nome e criaturas. Documento: título e conteúdo. NPC: abaixo.

**Histórico de movimentações.** Auditoria, não registro de cliques: alterações seguidas no mesmo campo viram uma só (cinco cliques em menos = −5, consolidados após cerca de 1 s, sem perder nada ao fechar). Saldo anterior e posterior, quem fez, origem (compra, venda, recompensa, transferência, consumo, ajuste), filtros por personagem, item, moeda, período e tipo. O mestre vê tudo; cada jogador, o próprio. Compras, transferências e entregas ficam separadas. Sem exigir justificativa. Permitir desfazer uma operação errada.

**NPCs**
- **Papel e ficha são independentes:** ser NPC ou aventureiro define o papel; ter ficha define os recursos mecânicos. Todo NPC tem as mesmas ações, com ou sem ficha e mesmo se foi convertido de aventureiro (caso da Sofia), e a conversão nos dois sentidos preserva todos os dados. NPC com ficha mostra PV e barra de vida no cartão, como os aventureiros (revê a decisão de 11/12 de tirar PV do cartão de NPC), respeitando a visibilidade.
- **Vínculo principal:** cada NPC tem no máximo um, com nome livre ("Julkoun e arredores", "Sociedade do Véu Negro") e associado a um local ou organização. Ele organiza os NPCs na lateral, na lista e nos cartões, e faz o NPC aparecer na página do local ou da organização. Substitui Naturalidade, Residência e os grupos manuais de NPCs (0057). Os **registros relacionados** continuam para relações específicas (Rudgar, proprietário do Barril Partido, aparece na página da taberna). O vínculo é só organização do mestre e não revela nada aos jogadores. Na transição, preservar os dados antigos de naturalidade, residência e grupos.
- **Função** (texto livre) substitui Ocupação: "Taberneiro no Coelho Caolho", "Mão direita da Herdeira".
- **Categoria narrativa** como filtro: Recorrentes (padrão), Secundários e Reserva; não afeta permissões. Mudar de categoria não perde nada.
- **Criação rápida:** só o nome é obrigatório; raça, função, vínculo, categoria, descrição e retrato. Vão para a criação completa: nome conhecido, alcunha, história, observações privadas; para configuração avançada: como exibir o personagem. Rumores se juntam à descrição ou às observações; "Vínculos" passa a "Registros relacionados"; configurar comércio só depois de criar. Sem campo separado de resumo: a descrição aparece na lista, respeitando a visibilidade.
- **Lista compacta:** linhas de 32 a 36 px, retrato de 26 px, quase sem espaço entre linhas, fundo só ao passar o mouse ou selecionar, nome com raça, função e descrição; agrupada pelos vínculos na mesma ordem da lateral, grupos recolhíveis, "Sem vínculo" no fim; sai a seção "Demais NPCs". A mesma compactação vale para as listas de Itens, Magias, Bestiário, Locais, Organizações e Documentos.
- Pesquisa também por função, vínculo, organização e alcunha; seção "Recentes" além dos Fixados.

**Locais**
- **Duas abas: Sobre e Inventário** (no lugar de até sete). Sobre: descrição, rumores e história, seguidos de seções compactas e recolhíveis só com relações diretas: locais subordinados, NPCs (nome, raça, função), organizações, documentos e encontros; seções vazias somem. Sai a seção genérica de registros relacionados, a hierarquia repetida e rótulos como "Contém · Locais". Uma cidade normalmente só tem Sobre.
- **Encontros vinculados a locais:** um encontro pode ter um local (opcional; um local pode ter vários); aparece na seção Encontros do local com ação para abrir a preparação da Iniciativa, sem cópia; só os encontros diretos do local. A lateral de Encontros passa a agrupar por local, com "Sem local vinculado".

**Anotações.** Continuam gerais, simples e rápidas, com salvamento automático; não viram ferramenta de planejamento.

**Mapas.** A descrição do mapa liberado precisa chegar aos jogadores. Correção registrada em 14/12 (chave `description`): **conferir** com conta de jogador.

**Enciclopédia.** Revisão de conteúdo: regras com funcionamento mecânico, exceções, cálculos e relacionados. Pesquisa que acha a regra sem o nome exato.

**Encontros.** Manter a estrutura; edição direta da descrição; um só caminho para adicionar criaturas (hoje há Adicionar e Selecionar); selecionar várias criaturas para editar, duplicar ou remover.

**Diário.** O resumo da sessão vai no Diário, com a data no texto. Opcional: data real da sessão, datas na campanha, resumo privado do mestre, registro automático dos acontecimentos mecânicos como apoio.

**Encontros em locais grandes.** A antiga ideia de "salas dentro dos encontros" (novembro) foi substituída pelos locais subordinados com encontros vinculados: Fortaleza de Crom → Portões, Cemitério, Claustro, Igreja, cada um com seus encontros, NPCs, documentos e inventário. Encontros avulsos (emboscadas, aleatórios) continuam sem local.

**Bestiário.** Explorador agrupado pelos tipos oficiais de criatura (sem categorias vazias), com pesquisa por nome, tipo e ND. A ficha do monstro reúne CA, PV, atributos, perícias, resistências, ataques, ações, reações e habilidades numa só aba: abas Sobre, Ficha e Inventário.

**Imagens por módulo.** Locais e encontros em formato retangular 16:9 (capa do local mais panorâmica, até 21:9, sem cortar o essencial); personagens, NPCs, monstros, itens e organizações 1:1; documentos 3:4 ou a proporção do original. Mapas ampliados mantêm a proporção. Os arquivos originais não mudam, só a apresentação.

**Abas internas propostas por registro:** aventureiro (Sobre, Ficha, Habilidades, Inventário, Magias); NPC sem ficha (Sobre, Inventário); NPC com ficha (Sobre, Ficha, Habilidades, Inventário, Magias quando houver); monstro (Sobre, Ficha, Inventário); local (Sobre, Inventário); organização (Sobre, Inventário quando houver); item, magia, documento e regra em página única; encontro em página única com seções recolhíveis. Só criar aba quando houver uma atividade diferente.

**Como a mesa joga (princípio, 15/12).** Dados e miniaturas físicos; cada jogador controla a própria ficha; o mestre controla os inimigos e distribui recompensas; os jogadores ajustam as quantidades que gastam e ganham. O Compêndio complementa a mesa física, não a substitui: sincronização rápida e confiável, poucos cliques, controle manual sem obstáculos; automações são opcionais. Sem notificação de turno para os jogadores.

**Mapas na TV.** O William quer usar uma TV deitada na mesa como mapa, com miniaturas e dados físicos, usando um aplicativo de mapas que já existe. O Compêndio **não** terá VTT, tokens digitais, neblina, medição ou transmissão de mapas, nem como funcionalidade futura. Mapas no Compêndio ficam como imagens/documentos de consulta.

**Inventário do Grupo.** Recipiente persistente da campanha (não de um personagem), aparece em Personagens. Recebe itens e moedas do comércio e dos tesouros, e deles se distribui para aventureiros e companheiros. Bens coletivos (ex.: carruagem) pertencem a ele.

**Montarias e carruagem.** Cavalos são instâncias individuais de criaturas do Bestiário (nome, PV, condições), vinculadas ao dono ou ao grupo; jogadores veem os PV das montarias; entram na Iniciativa só quando adicionadas explicitamente. Valores do SRD 5.1: cavalo de tração 50 PO, 19 PV, 12 m; cavalo de montaria 75 PO, 13 PV, 18 m. Carruagem do grupo (comprada por 100 PO com 2 cavalos de tração) é um recipiente do Inventário do Grupo, capacidade 8 passageiros + condutor. Não inventar regras de treinamento.

**Companheiros.** Um NPC que acompanha o grupo é um **estado de participação** (Adicionar/Remover dos companheiros no menu de reticências), separado da categoria narrativa (Recorrente/Secundário/Reserva); ao sair, volta à categoria e mantém itens, moedas, PV e vínculos. Se não tiver ficha, pede uma. Companheiros aparecem numa seção própria em Personagens com PV e condições; participam (opcionalmente) de divisão de moedas, compras coletivas, descansos e preparação da Iniciativa, mas não são marcados automaticamente.

**Compra coletiva (detalhes do retorno).** Pagamento e entrega dos itens são independentes: quem paga não precisa receber (ex.: 140 PO divididos por sete, itens para só alguns). Escolher pagadores (inclusive companheiros), modalidade (individual, igualitária, personalizada, manual) e quem recebe cada linha. Por padrão a compra desconta as moedas automaticamente, com opção manual. Aviso quando moedas saem da ficha do jogador. Troco: pagar 1 PC tendo só PO deve converter e devolver o troco. Pagamentos separados por pessoa na mesma loja. "Levar" uma refeição gera o consumível no inventário; serviços (hospedagem, transporte) não geram item. Variações (ex.: refeição modesta → ensopado de coelho) servem para qualquer item; variação por linha do carrinho continua pendente.

**Recursos rápidos na ficha.** Gastar espaço de magia escolhendo o nível direto na magia (truques não gastam); munição vinculada à arma na área de ataques, com −/+ que altera a mesma quantidade do inventário (flechas, virotes, pedras, armas arremessáveis); cargas de itens no mesmo lugar onde são usadas.

**Ideias da referência Duality a aproveitar (P3 ou depois, sem duplicar o AFFiNE):** calendário com data atual da campanha; linha do tempo; disposição dos NPCs com o grupo (como filtro, sem outra tela); organizações com líder, sede e hierarquia; locais com pontos de interesse; links `[[` entre registros e referências cruzadas. Ficam fora por ora: teia de relações, árvores genealógicas, agenda de facções, sistema separado de masmorras.

**Início.** Não foi usado na sessão: página simples (aventureiros, data atual, último registro do Diário), sem painel de gerenciamento; o app pode reabrir no último módulo usado; para jogadores a tela principal é a própria ficha.

**Ordem de implementação proposta (15/12, a confirmar):** 1) desempenho e Supabase (P0); 2) navegação e painel direito (P1), em etapas: painel com a Iniciativa; consultas de personagens, itens, magias, regras e documentos; Locais, NPCs, inventários e comércio; por fim, remover os grupos e unificar os menus; 3) inventário, comércio e catálogo (P1); 4) Locais, NPCs e organizações (P2); 5) Iniciativa e encontros (P2); 6) padronização visual (P3). Não misturar a navegação com mudanças nas regras de D&D nem nas fichas.

**Referência visual:** Duality (https://duality.mustachepenguins.com/), gerenciador de campanhas de Daggerheart, como inspiração sem copiar nada. O William vai mandar capturas das telas dele para uma análise antes de fechar o layout.

**Integração com o AFFiNE.** Links permanentes para qualquer registro (encontro, NPC, local), para colar no AFFiNE e abrir direto durante a sessão.

## 14. Pendências herdadas das issues antigas (a reverificar)

As issues abaixo foram fechadas em 15/12/2026 na limpeza do GitHub; o texto completo continua nelas. Muito do que pediam pode já ter sido feito depois; antes de trabalhar num item, conferir na versão atual.

- **Criador de personagem** ([#96](https://github.com/Waudz/compendio-5e/issues/96), [#99](https://github.com/Waudz/compendio-5e/issues/99), [#100](https://github.com/Waudz/compendio-5e/issues/100)): rascunho não pode se perder ao trocar de aba, recarregar ou durante um salvamento em andamento; novo personagem sem raça, classe e origem pré-escolhidas; equipamento de origem e classe chegando exatamente ao inventário; troca de classe com origem e destino claros; compra de 27 pontos com +/−.
- **Iniciativa e Encontros** ([#134](https://github.com/Waudz/compendio-5e/issues/134), [#186](https://github.com/Waudz/compendio-5e/issues/186)): turnos pulam inimigos a 0 PV sem tirá-los da lista; criatura avulsa não some ao finalizar combate vinculado; finalizar combate com modal próprio (sem confirmação nativa do navegador); quantidade e iniciativa definidas antes de adicionar criatura; ficha contextual da criatura com nome da instância e loot.
- **Início e painéis** ([#135](https://github.com/Waudz/compendio-5e/issues/135)): no máximo três painéis e um vazio por vez.
- **Anotações e documentos** ([#136](https://github.com/Waudz/compendio-5e/issues/136)): modo explícito de selecionar seções; biblioteca central de arquivos da campanha; menções @ dentro do editor de Diário e Anotações.
- **Telas e navegação** ([#186](https://github.com/Waudz/compendio-5e/issues/186)): só uma rolagem por painel; Locais sem piscar lista plana antes da árvore; recipientes com cabeçalho, descrição e resumo legíveis; edição de preços em lote no Comércio.
- **Planejamento** ([#29](https://github.com/Waudz/compendio-5e/issues/29)): arrastar cartões entre colunas, só se o quadro voltar ao escopo.
- **Referência de visual** ([#104](https://github.com/Waudz/compendio-5e/issues/104)): https://duality.mustachepenguins.com/ como inspiração futura, sem copiar nada.
