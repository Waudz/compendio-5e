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

**Fora desta versão:** mapas interativos, automações avançadas, quadro infinito, Assimilação RPG, economia simulada (reabastecimento, lucro), pastas/etiquetas/subpáginas nas anotações, segunda Enciclopédia, barra lateral global no estilo AFFiNE, Iniciativa visível aos jogadores, notificações push do sistema operacional.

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

Relato do William e decisões combinadas com o ChatGPT em 12–14/12, registrados aqui em 15/12/2026. Princípio: **o Compêndio assume a parte operacional (cálculos, quantidades, quem paga o quê) e o mestre só mestra.** Nenhuma funcionalidade grande nova antes de amadurecer as existentes.

**O que aconteceu na mesa**
- O app travou com todos conectados. Egress de 6,62 GB em dois dias (limite gratuito de 5 GB, ciclo de 10/12/2026 a 10/01/2027) com 10 usuários ativos; **no dia 11, 91,2% veio do PostgREST (consultas ao banco), não das imagens**. Exceder o limite não bloqueou o uso na sessão. Consumo excessivo e lentidão podem ser problemas distintos.
- Encontros funcionaram bem como preparação.
- Iniciativa: o NPC aliado entrava junto ao enviar os jogadores; para monstros pedia o total em vez do dado; jogadores entravam com iniciativa zerada e, ao preenchê-la depois, o monstro continuava com o turno; criaturas iguais empatadas apareciam fora de ordem (Zumbi 3, 1, 2).
- Faltaram efeitos de combate além das condições (preso na teia da aranha, mortos-vivos afastados por Afastar Mortos-Vivos).
- Tesouro: era preciso distribuir item por item.
- Comércio não funcionou: o mestre consultou os itens pela referência e lançou direto nos inventários, calculando à mão quantidades, destinatários e quanto cada um pagava.

**Prioridades pós-sessão (ordem do William)**

| Prioridade | Tema | Situação em 15/12/2026 |
|---|---|---|
| P0 | Desempenho e consumo do Supabase | parcial: leituras compartilhadas e cache (`src/leituras.ts`, 12/12), versão antes de reler fichas/combate/encontros, imagens no Storage (0068). **Falta:** atacar o PostgREST (consultas repetidas, registros inteiros quando bastam alguns campos, releituras por tempo real, dados que ninguém está vendo, ciclos de atualização), medir no painel do Supabase e simular o mestre e sete jogadores por horas medindo tráfego e desempenho (`leituras-pos-sessao.test.ts` cobre só um trecho). Pagar o Pro não é a solução definitiva. |
| P0 | Comércio funcional e venda coletiva | implementado em 14/12 (carrinho único, cobrança por personagem, divisão, desconto, troco, migrações 0064–0067). **Falta:** confirmar no uso real; um paga pelos outros, oferta gratuita e negociação de preço por linha; pendências da seção 12. |
| P1 | Distribuição coletiva de tesouro | implementada nos Encontros (várias origens, uma confirmação). **Falta:** grade itens × personagens com "restam" e resumo por destinatário, se a janela atual não bastar; e a **distribuição pela página Itens** (abaixo). |
| P1 | Preparação unificada da Iniciativa | implementada em 14/12 (`PreparacaoDaIniciativa.tsx`, 0065): seções Aventureiros, Acompanhantes e Inimigos, dado ou total, início só com todas as iniciativas; desempate natural e manual em `src/combate.ts`. **Falta:** conferir no uso real as regras da seção 7. |
| P2 | Layout dos encontros | **pendente:** manter a estrutura; edição direta da descrição; um só caminho para adicionar criaturas (hoje há Adicionar e Selecionar); selecionar várias criaturas para editar, duplicar ou remover. |
| depois do P0 | Efeitos de combate | **pendente** (abaixo). |

**Distribuir itens e moedas pela página Itens (pendente).** Botão "Distribuir itens" na página Itens do Compêndio, sem precisar de inventário, encontro ou comércio: reaproveita a janela de seleção de tesouro das criaturas do encontro (aprovada pelo William; preservar o layout dela), com pesquisa e filtros que mantêm a seleção, moedas (PC, PP, PO) no mesmo seletor, quantidade por destinatário e uma única confirmação que cria os exemplares (não desconta moedas de ninguém). Continua havendo a entrega individual pelo menu do item. As quatro origens (catálogo cria exemplares; inventário transfere; encontro distribui tesouro; comércio vende e cobra) devem usar a mesma interface coletiva, cada uma com suas regras.

**Efeitos de combate (pendente, depois do desempenho).** Na Iniciativa, três tipos: condições oficiais; efeitos conhecidos (Teia de aranha: Impedido com teste para escapar; Afastar Mortos-Vivos: afasta-se da origem, sem reações, ações limitadas, termina ao sofrer dano ou em 1 minuto; Marca do Caçador; Maldição; Bênção; Perdição; Fúria; Concentração); e efeitos personalizados do mestre. Cada efeito com origem, duração em rodadas, descrição, condições associadas, modificadores e critério de encerramento, consultável na própria Iniciativa. Primeiro registrar e cronometrar; automatizar magias depois.

## 14. Pendências herdadas das issues antigas (a reverificar)

As issues abaixo foram fechadas em 15/12/2026 na limpeza do GitHub; o texto completo continua nelas. Muito do que pediam pode já ter sido feito depois; antes de trabalhar num item, conferir na versão atual.

- **Criador de personagem** ([#96](https://github.com/Waudz/compendio-5e/issues/96), [#99](https://github.com/Waudz/compendio-5e/issues/99), [#100](https://github.com/Waudz/compendio-5e/issues/100)): rascunho não pode se perder ao trocar de aba, recarregar ou durante um salvamento em andamento; novo personagem sem raça, classe e origem pré-escolhidas; equipamento de origem e classe chegando exatamente ao inventário; troca de classe com origem e destino claros; compra de 27 pontos com +/−.
- **Iniciativa e Encontros** ([#134](https://github.com/Waudz/compendio-5e/issues/134), [#186](https://github.com/Waudz/compendio-5e/issues/186)): turnos pulam inimigos a 0 PV sem tirá-los da lista; criatura avulsa não some ao finalizar combate vinculado; finalizar combate com modal próprio (sem confirmação nativa do navegador); quantidade e iniciativa definidas antes de adicionar criatura; ficha contextual da criatura com nome da instância e loot.
- **Início e painéis** ([#135](https://github.com/Waudz/compendio-5e/issues/135)): no máximo três painéis e um vazio por vez.
- **Anotações e documentos** ([#136](https://github.com/Waudz/compendio-5e/issues/136)): modo explícito de selecionar seções; biblioteca central de arquivos da campanha; menções @ dentro do editor de Diário e Anotações.
- **Telas e navegação** ([#186](https://github.com/Waudz/compendio-5e/issues/186)): só uma rolagem por painel; Locais sem piscar lista plana antes da árvore; recipientes com cabeçalho, descrição e resumo legíveis; edição de preços em lote no Comércio.
- **Planejamento** ([#29](https://github.com/Waudz/compendio-5e/issues/29)): arrastar cartões entre colunas, só se o quadro voltar ao escopo.
- **Referência de visual** ([#104](https://github.com/Waudz/compendio-5e/issues/104)): https://duality.mustachepenguins.com/ como inspiração futura, sem copiar nada.
