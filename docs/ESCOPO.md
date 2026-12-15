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

**Fora desta versão:** mapas interativos, automações avançadas, Assimilação RPG, economia simulada (reabastecimento, lucro), pastas/etiquetas/subpáginas nas anotações, segunda Enciclopédia, barra lateral global no estilo AFFiNE, Iniciativa visível aos jogadores, notificações push do sistema operacional. O canvas infinito de planejamento, antes fora do escopo, foi retomado em 15/12/2026 (seção 13).

## 3. Interface e navegação

- **Reuso:** corrigir nos componentes compartilhados, sem variantes novas; reutilizar componentes completos, não só a aparência. Mestre e jogador usam os mesmos componentes; mudam os dados autorizados e as ações.
- **Abas:** clique substitui a página da aba, com histórico por aba; contexto (botão do meio, menu) abre em nova aba ou no outro grupo; até dois grupos no desktop. Clique em vínculo, citação ou documento relacionado troca a página da aba; dentro de uma janela de consulta (combate, notificações) continua na janela.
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
- Migrações: quem desenvolve escreve a migração, o rollback e os testes PGlite, e explica em termos simples o que ela muda; o responsável aprova a aplicação em produção.

## 12. Situação atual (15/12/2026)

- Em produção: migrações até a 0068. Propostas não aplicadas e situação de cada uma: [LEIA-ME das migrações](../supabase/migrations/LEIA-ME.md).
- **Próxima sessão da campanha:** por volta de 25/12/2026 ou 01/01/2027.
- **Prioridade:** a ordem pós-sessão da seção 13 (P0 desempenho e comércio). Em paralelo, estabilizar, consertando os testes que falham (unitários em `src/compendio*`, `conhecimento`, `persistenciaServidor`, `fichaJogo`, `retrato`, `simulacaoDeSessao`; E2E em `combate-nuvem`, `criatura-instancia`, `encontro-ninho`) e os rollbacks que faltam (0053, 0054, 0055).
- **Pendências do comércio:** aviso persistente de saída de moedas, saldo no carrinho antes de confirmar, variação por linha, acompanhantes como pagadores, refeições para levar, histórico consolidado.
- **Imagens no Storage:** migração 0068 aplicada em 15/12/2026 (PR #189); falta conferir a mudança das imagens antigas e medir o tráfego. Depois: imagens dos itens próprios e capa/retratos.
- **Depois:** inventário do grupo; distribuição direta pelo catálogo; montarias; textos editoriais que faltam.
- **Falta validar com contas reais** (mestre e jogador em aparelhos diferentes): distribuição chegando aos inventários, sincronização entre aparelhos, PWA instalada em Android e iPhone, nome, e-mail e senha pelo Perfil.

## 13. Retorno da sessão de 12/12/2026 (primeira sessão real inteira)

Relato do William e decisões combinadas com o ChatGPT de 12 a 14/12, registrados aqui em 15/12/2026 a partir da conversa colada pelo William. Os layouts que o ChatGPT mostrou eram protótipos ilustrativos, não implementações.

**Princípios:** o Compêndio assume a parte operacional (cálculos, quantidades, quem paga o quê) e o mestre só mestra. Encontrar rápido qualquer informação; criar rápido qualquer registro; fazer em lote o que é repetitivo; não sair da tela atual para tarefas pequenas. Nenhuma funcionalidade grande nova antes de amadurecer as existentes. Meta: preparar e mestrar a sessão inteira sem depender do AFFiNE nem do ChatGPT para consultas rotineiras.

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

Tabela final combinada com o William, com a situação em 15/12/2026.

| Prioridade | Tema | Situação |
|---|---|---|
| P0 | Desempenho e consumo do Supabase | parcial: leituras compartilhadas e cache (`src/leituras.ts`), versão antes de reler fichas/combate/encontros, imagens no Storage (0068). **Falta:** atacar o PostgREST (consultas repetidas, registros inteiros quando bastam alguns campos, releituras por tempo real, dados que ninguém está vendo, ciclos de atualização); indicadores discretos de conexão, salvamento, sincronização e falha (nunca carregar indefinidamente); medir no painel do Supabase; simular o mestre e sete jogadores por horas medindo tráfego e desempenho (`leituras-pos-sessao.test.ts` cobre só um trecho). Pagar o Pro não é a solução definitiva. |
| P0 | Comércio funcional e venda coletiva | carrinho único implementado em 14/12 (cobrança por personagem, divisão, desconto, troco; 0064–0067). **Falta:** ver abaixo. |
| P1 | Preparação e ordenação da Iniciativa | implementada em 14/12 (`PreparacaoDaIniciativa.tsx`, 0065; desempate em `src/combate.ts`). **Falta:** conferir na mesa as regras da seção 7; consulta rápida das ações (abaixo). |
| P1 | Distribuição coletiva de itens e moedas | nos Encontros já existe. **Falta:** distribuição pela página Itens; conferir a correção das moedas (abaixo). |
| P1 | Catálogo como fonte única dos exemplares | **pendente** (abaixo). |
| P1 | Criação rápida e completa | **pendente** (abaixo). |
| P2 | Efeitos de combate | **pendente** (abaixo). |
| P2 | Histórico de movimentações (e desfazer) | **pendente** (abaixo). |
| P2 | Ações rápidas globais do mestre | rebaixada: não encher a interface de atalhos para tarefas raras. |
| P3 | Refinamento dos encontros | **pendente:** manter a estrutura; edição direta da descrição; um só caminho para adicionar criaturas (hoje há Adicionar e Selecionar); selecionar várias criaturas para editar, duplicar ou remover. |
| P3 | Diário | opcional: data real da sessão, datas na campanha, resumo privado do mestre, registro automático dos acontecimentos mecânicos como apoio ao resumo. |
| sem prioridade | Categorias de NPC, Planejamento em canvas, navegação, Enciclopédia | **pendentes** (abaixo). |

### Decisões e pendências por área

**Iniciativa**
- Consultar ações num **popover** sobre a lista, sem expandir a linha, sem nova aba e sem deslocar os combatentes; fecha ao clicar fora. Conteúdo compacto: atributos e modificadores; ataques com bônus, dano e alcance; ações, ações bônus e reações; traços; perícias e salvaguardas relevantes. O mesmo padrão serve para os efeitos ativos. O layout atual da Iniciativa fica.
- Na ficha de criatura, os atributos ficam sempre visíveis enquanto se lê qualquer seção, com o modificador do teste na própria habilidade.

**Efeitos de combate.** Três tipos: condições oficiais; efeitos conhecidos (Teia de aranha: Impedido com teste para escapar; Afastar Mortos-Vivos: afasta-se da origem, sem reações, ações limitadas, termina ao sofrer dano ou em 1 minuto; Queimando; Marca do Caçador; Maldição; Bênção; Perdição; Fúria; Concentração); e efeitos personalizados do mestre. Cada um com origem, duração em rodadas, descrição, condições associadas, modificadores, CD e teste para escapar e critério de encerramento, com a explicação mecânica consultável na Iniciativa. Primeiro registrar e cronometrar; automatizar depois.

**Distribuição de moedas.** Um único destinatário recebe o total automaticamente; "selecionar todos" reflete a seleção real; dividir igualmente recalcula ao marcar e desmarcar; a sobra fica disponível para distribuição manual. Em 14/12 foi registrado que um destino recebe o saldo integral e que a divisão preserva a sobra na origem: **conferir** o estado de "selecionar todos".

**Distribuir itens e moedas pela página Itens.** Botão "Distribuir itens" que reaproveita a janela de seleção de tesouro das criaturas do encontro (aprovada pelo William; preservar o layout dela), com pesquisa e filtros que mantêm a seleção. Moedas no mesmo seletor, só as denominações habilitadas na campanha. Pode distribuir só moedas, só itens ou os dois, com quantidades diferentes por personagem e divisão igual de moedas. Mantém as regras de identificação dos itens mágicos. Uma única confirmação, que cria os exemplares sem descontar moedas de ninguém. A entrega individual pelo menu do item continua. As quatro origens (catálogo cria exemplares; inventário transfere; encontro distribui tesouro; comércio vende e cobra) usam a mesma interface coletiva, cada uma com suas regras.

**Responsabilidades.** O mestre entrega recompensas, distribui itens e moedas, cria itens e gerencia comerciantes. Os jogadores gastam moedas, consomem, descartam, equipam e cuidam do próprio inventário. Não investir em ferramentas para o mestre administrar inventários individuais.

**Comércio**
- Funciona como um caixa: o mestre registra os pedidos de cada personagem e o sistema calcula. Mostrar quanto cada um paga; desconto na venda; um paga pelos outros; divisão igual; oferta gratuita; preço negociado por linha.
- Duas modalidades: **Venda** (entrega e desconta as moedas) e **Entrega** (entrega sem descontar; o jogador paga sozinho). Hoje a cobrança automática pode ser desmarcada: conferir se cobre a Entrega.
- Tipos de produto: itens e ingredientes (vão ao inventário); alimentos (inventário ou consumo imediato); serviços como hospedagem, refeição e aluguel (registro da compra, sem item); montarias; veículos. Ampliar o catálogo com os preços de referência do D&D 5e, com cada comerciante praticando os próprios valores. Cadastro rápido de produto ou serviço no próprio comércio.
- Refazer o layout do comércio aproveitando o que já existe.

**Catálogo como fonte única dos exemplares.** Editar um item no catálogo atualiza todos os exemplares (jogadores, NPCs, comerciantes, recipientes e tesouros), sem entregar de novo. Vêm do catálogo: nome original, descrição, categoria, raridade, peso, valor de referência, dano e propriedades, efeitos mágicos e imagem padrão. São do exemplar: quantidade, identificação, sintonização, equipado, cargas restantes, aparência e nome personalizados. A personalização do exemplar prevalece só nos campos alterados. Antes da migração: verificar como o código guarda os exemplares hoje, preservar as personalizações existentes e não revelar propriedades de itens não identificados.

**Criação rápida e completa (padrão para todo o Compêndio).** Dois modos no mesmo formulário, com o rápido como padrão. Os dois criam o mesmo registro no banco; tudo o que foi criado rápido pode ser editado por completo depois, sem recriar e sem perder vínculos; alternar entre os modos não apaga o que foi preenchido; a criação rápida não muda as regras de visibilidade. Campos do modo rápido: NPC (nome, categoria narrativa, raça, ocupação, residência, descrição curta); item (nome, categoria, descrição; item mágico, valor e imagem opcionais; campos próprios da categoria; item existente como base); local (nome, tipo, local superior); organização (nome, tipo, descrição); encontro (nome e criaturas); documento (título e conteúdo). Itens têm "Criar item", "Criar e distribuir" (abre a distribuição) e "Duplicar item". Revisar o formulário atual antes, sem perder funcionalidade.

**Histórico de movimentações.** Auditoria, não registro de cliques: alterações consecutivas no mesmo campo viram uma movimentação (cinco cliques em menos = −5, consolidados após cerca de 1 s sem nova alteração, sem perder nada ao fechar a tela). Mostra saldo anterior e posterior, quem fez, a origem (compra, venda, recompensa, transferência, consumo, ajuste manual) e tem filtros por personagem, item, moeda, período e tipo. O mestre vê tudo e cada jogador vê o próprio. Compras, transferências e entregas ficam como operações individuais. O jogador não precisa justificar gastos. Permitir desfazer uma operação errada.

**NPCs**
- Categoria narrativa, só para organização do mestre (não afeta permissões nem visibilidade): **Recorrentes** (padrão da lista), **Secundários** (já apareceram e podem ser procurados de novo) e **Reserva** (preparados para improviso, ainda não introduzidos). Um NPC muda de categoria sem perder dados nem vínculos; "Utilizar" um NPC da reserva pede ocupação, residência e organização. Importar uma lista inteira para a reserva. Aplicar também às listas de NPCs nos Locais e nas Organizações.
- Pesquisa também por ocupação, residência, organização e alcunha. Seção "Recentes" além dos Fixados. Visão em tabela com colunas configuráveis (nome, ocupação, residência, raça, organização, descrição curta, informações privadas).

**Navegação e interface**
- Setas para rolar as abas e menu das abas abertas quando o grupo é estreito.
- Minimizar o outro grupo sem fechá-lo.
- Diferenciar claramente "abrir em nova aba" de "substituir a atual".
- Padronizar ícones, nomes, posições e dicas ao passar o mouse.

**Mapas.** A descrição do mapa liberado precisa chegar aos jogadores. Em 14/12 foi registrada uma correção (chave de divulgação `description`): **conferir com a conta de jogador**.

**Enciclopédia.** Revisão de conteúdo, não só de interface: regras com o funcionamento mecânico, exceções, cálculos e relacionados. Pesquisa que encontra a regra sem o nome exato.

**Planejamento em canvas (decisão de 15/12, substitui "quadro infinito" fora do escopo).** O William prepara no AFFiNE em canvas infinito, organizado por local e por acontecimento (o que há no lugar, os NPCs, o que podem dizer e vender, os testes, os caminhos alternativos), com tabelas, listas, cores e tamanhos diferentes, e quer fazer isso no Compêndio. Proposta: uma página própria de Planejamento, só do mestre, numa única página grande em canvas infinito: zoom e movimentação; blocos de texto posicionáveis e redimensionáveis lado a lado; tabelas e listas; cores de texto e de fundo; tamanhos de fonte; imagens e mapas; vínculos que abrem NPCs, encontros, mapas e comércios; salvamento automático. Sem campos obrigatórios. As Anotações continuam gerais e independentes; o Diário registra o que aconteceu.

## 14. Pendências herdadas das issues antigas (a reverificar)

As issues abaixo foram fechadas em 15/12/2026 na limpeza do GitHub; o texto completo continua nelas. Muito do que pediam pode já ter sido feito depois; antes de trabalhar num item, conferir na versão atual.

- **Criador de personagem** ([#96](https://github.com/Waudz/compendio-5e/issues/96), [#99](https://github.com/Waudz/compendio-5e/issues/99), [#100](https://github.com/Waudz/compendio-5e/issues/100)): rascunho não pode se perder ao trocar de aba, recarregar ou durante um salvamento em andamento; novo personagem sem raça, classe e origem pré-escolhidas; equipamento de origem e classe chegando exatamente ao inventário; troca de classe com origem e destino claros; compra de 27 pontos com +/−.
- **Iniciativa e Encontros** ([#134](https://github.com/Waudz/compendio-5e/issues/134), [#186](https://github.com/Waudz/compendio-5e/issues/186)): turnos pulam inimigos a 0 PV sem tirá-los da lista; criatura avulsa não some ao finalizar combate vinculado; finalizar combate com modal próprio (sem confirmação nativa do navegador); quantidade e iniciativa definidas antes de adicionar criatura; ficha contextual da criatura com nome da instância e loot.
- **Início e painéis** ([#135](https://github.com/Waudz/compendio-5e/issues/135)): no máximo três painéis e um vazio por vez.
- **Anotações e documentos** ([#136](https://github.com/Waudz/compendio-5e/issues/136)): modo explícito de selecionar seções; biblioteca central de arquivos da campanha; menções @ dentro do editor de Diário e Anotações.
- **Telas e navegação** ([#186](https://github.com/Waudz/compendio-5e/issues/186)): só uma rolagem por painel; Locais sem piscar lista plana antes da árvore; recipientes com cabeçalho, descrição e resumo legíveis; edição de preços em lote no Comércio.
- **Planejamento** ([#29](https://github.com/Waudz/compendio-5e/issues/29)): arrastar cartões entre colunas, só se o quadro voltar ao escopo.
- **Referência de visual** ([#104](https://github.com/Waudz/compendio-5e/issues/104)): https://duality.mustachepenguins.com/ como inspiração futura, sem copiar nada.
