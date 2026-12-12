// Talentos do Livro do Jogador de 2014 para o humano variante. Só o nome e um resumo PRÓPRIO para a escolha na mesa (nenhum texto
// oficial). Os efeitos que são só um número entram nas contas; os demais ficam por conta do mestre e do jogador.
export const TALENTOS_2014: Record<string, [nome: string, resumo: string]> = {
  "feat-alert": ["Alerta", "+5 na iniciativa; não fica surpreso enquanto consciente, e quem está escondido não ganha vantagem contra você."],
  "feat-athlete": ["Atleta", "+1 em Força ou Destreza (anote o aumento nos atributos); levanta e escala com menos custo de movimento."],
  "feat-actor": ["Ator", "+1 em Carisma; vantagem para se passar por outra pessoa e imitar vozes."],
  "feat-charger": ["Investida", "Depois de usar Disparada, pode atacar ou empurrar com uma ação bônus, com reforço se correu em linha reta."],
  "feat-crossbow-expert": ["Especialista em Bestas", "Ignora a recarga de bestas, atira sem desvantagem a curta distância e ganha um disparo extra com besta de mão."],
  "feat-defensive-duelist": ["Duelista Defensivo", "Com arma de acuidade, usa a reação para somar a proficiência à CA contra um ataque (requer Destreza 13)."],
  "feat-dual-wielder": ["Combatente com Duas Armas", "+1 de CA lutando com duas armas e pode usar armas de uma mão que não sejam leves."],
  "feat-dungeon-delver": ["Explorador de Masmorras", "Vantagem para achar portas secretas e contra armadilhas, e resistência ao dano delas."],
  "feat-durable": ["Vigoroso", "+1 em Constituição; recupera um mínimo maior ao gastar dados de vida."],
  "feat-elemental-adept": ["Adepto Elemental", "Suas magias de um tipo de elemento ignoram resistência e melhoram os dados mais baixos (requer conjurar magias)."],
  "feat-grappler": ["Agarrador", "Vantagem contra quem você está agarrando e pode tentar imobilizar (requer Força 13)."],
  "feat-great-weapon-master": ["Mestre em Armas Grandes", "Ataque extra após crítico ou derrubar um alvo; pode trocar -5 no acerto por +10 no dano com arma pesada."],
  "feat-healer": ["Curandeiro", "Com um kit de curandeiro, reanima e cura aliados."],
  "feat-heavily-armored": ["Treinado em Armadura Pesada", "+1 em Força e proficiência com armaduras pesadas (requer armaduras médias)."],
  "feat-heavy-armor-master": ["Mestre em Armadura Pesada", "+1 em Força; em armadura pesada, reduz dano físico não mágico (requer armadura pesada)."],
  "feat-inspiring-leader": ["Líder Inspirador", "Um discurso dá pontos de vida temporários ao grupo (requer Carisma 13)."],
  "feat-keen-mind": ["Mente Afiada", "+1 em Inteligência; noção de norte, das horas e memória precisa do último mês."],
  "feat-lightly-armored": ["Treinado em Armadura Leve", "+1 em Força ou Destreza e proficiência com armaduras leves."],
  "feat-linguist": ["Linguista", "+1 em Inteligência, três idiomas e cifras escritas."],
  "feat-lucky": ["Sortudo", "Três pontos de sorte por descanso longo para rolar outro d20."],
  "feat-mage-slayer": ["Matador de Conjuradores", "Reage a magias conjuradas ao seu lado e atrapalha a concentração do alvo."],
  "feat-magic-initiate": ["Iniciado em Magia", "Dois truques e uma magia de 1º círculo de uma classe conjuradora."],
  "feat-martial-adept": ["Adepto Marcial", "Duas manobras de combate e um dado de superioridade."],
  "feat-medium-armor-master": ["Mestre em Armadura Média", "Armadura média não atrapalha a furtividade e aceita até +3 de Destreza na CA (requer armaduras médias)."],
  "feat-mobile": ["Móvel", "+3 m de deslocamento; quem você ataca corpo a corpo não faz ataque de oportunidade contra você."],
  "feat-moderately-armored": ["Treinado em Armadura Média", "+1 em Força ou Destreza, armaduras médias e escudos (requer armaduras leves)."],
  "feat-mounted-combatant": ["Combatente Montado", "Vantagens ao lutar montado e proteção para a montaria."],
  "feat-observant": ["Observador", "+1 em Inteligência ou Sabedoria, +5 nas perícias passivas e leitura de lábios."],
  "feat-polearm-master": ["Mestre em Armas de Haste", "Ataque bônus com a outra ponta e ataque de oportunidade quando alguém entra no alcance."],
  "feat-resilient": ["Resiliente", "+1 em um atributo à escolha e proficiência na salvaguarda dele."],
  "feat-ritual-caster": ["Conjurador de Rituais", "Aprende e conjura magias como ritual (requer Inteligência ou Sabedoria 13)."],
  "feat-savage-attacker": ["Atacante Selvagem", "Uma vez por turno, rola de novo o dano de um ataque corpo a corpo e escolhe."],
  "feat-sentinel": ["Sentinela", "Ataques de oportunidade param o alvo e protegem aliados ao lado."],
  "feat-sharpshooter": ["Atirador de Elite", "Ignora alcance longo e parte da cobertura; pode trocar -5 no acerto por +10 no dano."],
  "feat-shield-master": ["Mestre do Escudo", "Empurra com o escudo como ação bônus e o usa para escapar de efeitos de Destreza."],
  "feat-skilled": ["Perito", "Três perícias ou ferramentas à escolha (anote com o mestre)."],
  "feat-skulker": ["Espreitador", "Esconde-se com pouca cobertura e errar um tiro não revela a posição (requer Destreza 13)."],
  "feat-spell-sniper": ["Franco-atirador Arcano", "Dobra o alcance de magias de ataque, ignora parte da cobertura e ganha um truque (requer conjurar magias)."],
  "feat-tavern-brawler": ["Brigão de Taverna", "+1 em Força ou Constituição, luta improvisada e agarrar como ação bônus."],
  "feat-tough": ["Duro de Matar", "+2 pontos de vida máximos por nível."],
  "feat-war-caster": ["Conjurador de Guerra", "Vantagem para manter concentração, gestos com as mãos ocupadas e magia como ataque de oportunidade (requer conjurar magias)."],
  "feat-weapon-master": ["Mestre de Armas", "+1 em Força ou Destreza e proficiência com quatro armas (anote as armas)."],
};
export const IDS_DE_TALENTO = Object.keys(TALENTOS_2014).sort((a, b) => TALENTOS_2014[a][0].localeCompare(TALENTOS_2014[b][0], "pt-BR"));

type Atributo = "str" | "dex" | "con" | "int" | "wis" | "cha";
/** Pré-requisitos do Livro do Jogador (2014). Em cada exigência de atributo basta UM dos pares ("Inteligência ou Sabedoria 13"). */
export type PreRequisito2014 = { atributo: [Atributo, number][] } | { armadura: "light" | "medium" | "heavy" } | { conjurar: true };
export const PRE_REQUISITOS_TALENTO: Record<string, PreRequisito2014[]> = {
  "feat-defensive-duelist": [{ atributo: [["dex", 13]] }],
  "feat-grappler": [{ atributo: [["str", 13]] }],
  "feat-inspiring-leader": [{ atributo: [["cha", 13]] }],
  "feat-skulker": [{ atributo: [["dex", 13]] }],
  "feat-ritual-caster": [{ atributo: [["int", 13], ["wis", 13]] }],
  "feat-heavily-armored": [{ armadura: "medium" }],
  "feat-heavy-armor-master": [{ armadura: "heavy" }],
  "feat-medium-armor-master": [{ armadura: "medium" }],
  "feat-moderately-armored": [{ armadura: "light" }],
  "feat-elemental-adept": [{ conjurar: true }],
  "feat-spell-sniper": [{ conjurar: true }],
  "feat-war-caster": [{ conjurar: true }],
};
/** +1 em atributo que o talento concede (o jogador escolhe entre os listados). */
export const BONUS_DE_TALENTO: Record<string, Atributo[]> = {
  "feat-athlete": ["str", "dex"], "feat-actor": ["cha"], "feat-durable": ["con"], "feat-heavily-armored": ["str"], "feat-heavy-armor-master": ["str"],
  "feat-keen-mind": ["int"], "feat-lightly-armored": ["str", "dex"], "feat-linguist": ["int"], "feat-moderately-armored": ["str", "dex"],
  "feat-observant": ["int", "wis"], "feat-resilient": ["str", "dex", "con", "int", "wis", "cha"], "feat-tavern-brawler": ["str", "con"], "feat-weapon-master": ["str", "dex"],
};
/** Podem ser escolhidos mais de uma vez (cada vez com outra opção, que o jogador anota). */
export const TALENTOS_REPETIVEIS = new Set(["feat-magic-initiate", "feat-elemental-adept"]);
/** Talentos cujo efeito numérico entra sozinho nas contas da ficha; os demais ficam por conta do jogador e do mestre. */
export const TALENTOS_AUTOMATIZADOS = new Set(["feat-alert", "feat-tough", "feat-mobile", "feat-observant", ...Object.keys(BONUS_DE_TALENTO)]);
