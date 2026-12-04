# DEC-20261130 — Escopo definitivo do Compêndio 5e 2.0

Aprovado pelo responsável em 30/11/2026. Lançamento: **12/12/2026**. Esta decisão prevalece sobre toda orientação anterior incompatível, inclusive DEC-046 e etapa 2. É requisito, não declaração de implementação.

## Entrega obrigatória
Fichas, criação e evolução, inventários, itens mágicos e mundanos, NPCs, locais, facções, iniciativa, encontros, loot, Compêndio, Enciclopédia e Documentos. Critério: mestrar uma sessão inteira no Compêndio; AFFiNE somente para planejamento narrativo.

## Itens
Todos os jogadores podem consultar e adicionar ao próprio inventário qualquer item mágico ou mundano disponível no catálogo, com propriedades, efeitos e maldições integralmente visíveis. Mestre e jogador usam a mesma consulta, com permissões de edição distintas. Inventário usa a mesma consulta integral. Equipar, desequipar, consumir, transferir e descartar funcionam normalmente. Sintonização essencial, limite padrão de três. Adiar identificação, investigação, maldições ocultas, poções desconhecidas, conhecimento individual e revelação parcial. Preservar dados legados; não apagar estados antigos indiscriminadamente.

## Documentos
Renomear Descobertas para Documentos (cartas, mapas, diários, livros, contratos e registros narrativos). Continuam itens físicos; categoria dentro do inventário, sem aba independente. Podem integrar loot de inimigos, baús, salas e encontros ou ser entregues diretamente pelo mestre. Apenas Liberado/Não liberado, controlado pelo mestre. Liberado significa consulta integral por todos os jogadores da campanha na Enciclopédia e possibilidade de adicionar ao próprio inventário. Não liberado não pode ser adicionado por iniciativa do jogador. Sem níveis, permissões individuais ou seleção de campos. Notas privadas do mestre jamais expostas.

Posse física e liberação independentes: inventário determina posse, Enciclopédia determina consulta coletiva. Transferir, perder ou destruir não altera liberação automaticamente. Documento único não duplica: se já possui dono, realizar transferência, com autorização de posse validada no servidor; não permitir apropriação unilateral de inventário alheio. A mesma interface de leitura e fonte de conteúdo serve inventário, Compêndio e Enciclopédia. Manter título, conteúdo, imagens, autor, destinatário e vínculos.

## Arquitetura
Um registro, diferentes visualizações. Reusar consulta de monstro no Bestiário e ficha; consulta de item no inventário e Compêndio; fonte única de documento. NPC com ficha funciona em encontros e iniciativa. Vínculos NPC/personagem/local/facção bidirecionais. Encontros e iniciativa preservam PV, condições, participantes e loot. Preservar conhecimento narrativo de outras categorias onde não conflita com esta decisão.

## Desenvolvimento
Priorizar estabilidade, integração e reuso. Simplificar regras, não adicionar exceções, tabelas ou sistemas paralelos. Agrupar alterações indispensáveis de banco, preservar dados existentes e isolamento de campanhas. Agrupar correções relacionadas. Testes direcionados aos fluxos essenciais, sem repetir suítes completas por pequenas alterações; validação integrada antes do lançamento. Não priorizar refinamentos visuais secundários. Registrar decisões e resultados no GitHub. Não transformar em reformulação completa.

## Adiado
Quadro infinito (prioridade 2.1 para substituir AFFiNE), anotações avançadas do mestre, substituição completa do AFFiNE, mapas interativos, identificação avançada, conhecimento individual de propriedades mágicas, integração Assimilação RPG e demais funcionalidades não essenciais.

## Ordem de trabalho proposta
1. Itens e inventário: remover filtros de conhecimento/identificação nas consultas e aquisição; manter sintonização e operações existentes. Verificar regras de servidor, não apenas UI.
2. Documentos e loot: reaproveitar registro Descoberta e exemplar físico existentes, reduzir projeção a liberação coletiva, reutilizar operação atômica de entrega/transferência e consulta única. Preservar notas privadas, impedir duplicação e acesso entre campanhas.
3. Integração: consulta de monstros, vínculos bidirecionais, NPC com ficha, encontros/iniciativa e persistência de PV/condições/loot.
4. Validar criação, evolução e inventário em sessão simulada com mestre e jogador, desktop e celular. Corrigir bloqueadores antes de refinamentos.

## Estado verificado em 30/11
Main consultada em 80677618757a2e8c0f028c839696720c231cf5b5. Histórico de migrações de produção confirma 0026 e 0027 aplicadas; não reaplicar. Continuidade anterior descreve consulta única de personagens, autoria e posse de Descobertas, entrega atômica codex_loot_deliver, sintonização e identificação por exemplar. Reusar essas estruturas; confirmar código e políticas antes de alterar. Não reverter 0027 nem apagar dados para simplificar. Nenhuma alteração de banco ou implementação funcional realizada nesta atualização documental.

## Atualização de 04/12/2026 (DEC-20261204)

A identificação de itens mágicos **voltou ao escopo** em forma simples (por exemplar, feita pelo próprio dono), com base mundana e loot distribuído só pelo mestre. A substituição do AFFiNE foi **abandonada definitivamente**; sai também dos itens adiados.
