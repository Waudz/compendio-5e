# Produção de textos do Compêndio 5e 2.0

Você (Codex) escreve e revisa textos. Não altera código, regras nem dados do aplicativo: a importação é feita pelo Claude.

## O que há aqui

- `registros/<categoria>[-lote].json`: os registros. Categorias: criaturas, itens, magias, racas (raças, sub-raças e características raciais), classes (classes e subclasses), origens, habilidades (talentos e habilidades) e regras (condições).
- `RESUMO.json`: quantidade por categoria e estado, e o commit de origem.

## Formato

```json
{ "categoria": "criaturas", "commit": "abc1234", "lote": 1, "registros": [ {
  "id": "goblin", "nome": "Goblin", "nomeOriginal": "Goblin", "classificacao": "...", "fonte": "...",
  "estado": "sem-conteudo", "camposPendentes": ["descricao"],
  "referencia": { "...": "somente leitura" },
  "campos": { "descricao": "", "habilidades": { "Cimitarra": "" } },
  "base": "marca do texto exportado"
} ] }
```

- **Só `campos` pode ser alterado.** Não mude `id`, `nome`, `nomeOriginal`, `classificacao`, `fonte`, `referencia` nem `base`; `estado` e `camposPendentes` são informativos.
- Não crie nem renomeie campos nem chaves de `habilidades`. Texto vazio é ignorado (não apaga o que existe).
- Mantenha JSON válido em UTF-8; parágrafos separados por `\n\n`.

## Estados e prioridade

`sem-conteudo` e `incompleto` primeiro; depois `revisar` (há texto em inglês ou suspeito). **`concluido` não deve ser refeito**: só corrija erro evidente.

Ordem sugerida: criaturas comuns de aventura (feras, humanoides, mortos-vivos, ND baixo) → origens → classes e subclasses → raças → itens sem texto → demais criaturas.

## O que escrever

### Texto narrativo autoral (criaturas, raças, classes, subclasses, origens)

- Útil à mesa: o que se vê, ouve e percebe; onde vive; como age; o que pode virar gancho.
- Não é lore oficial. Não atribua a um livro e não cite cenário, editora ou personagem protegido.
- **Criaturas: nenhum número** (a importação recusa) e nada que revele mecânica: sem CA, PV, dano, CD, alcance, bônus, resistências ditas em linguagem de regra. O jogador lê esses textos.
- `habilidades`: uma ou duas frases sobre o que se percebe quando a capacidade é usada, sem a regra. Veja `referencia.capacidades`.
- Criaturas: `descricao` (aparência e presença), `habitat` (lista curta), `comportamento`; `alimentacao`, `sociedade` e `origem` quando fizer sentido (deixe vazio se não fizer).
- Raças e classes: quem são, como costumam ser vistos, como é jogar com eles. Não repita a lista de características nem a tabela de níveis.
- Origens: a vida anterior ao ofício de aventureiro e ganchos de interpretação. A característica, as perícias e o ouro já aparecem na tela. Origens marcadas como `compendio` são resumo próprio: **não reproduza o texto do Livro do Jogador**.

### Texto de regra (habilidades, características raciais, magias, itens, condições)

- Somente D&D 5e de **2014**, **SRD 5.1** (CC BY 4.0). Nada de 2024.
- Traduza ou adapte o que está no SRD; use `referencia.original` quando houver. **Não invente** efeito, valor, duração ou restrição. Sem fonte no SRD, deixe como está e anote em um arquivo `PENDENCIAS.md`.
- Medidas métricas: 5 pés = 1,5 m. Vocabulário: salvaguarda, círculo, pontos de vida (PV), classe de armadura (CA), classe de dificuldade (CD), ação bônus, reação, descanso curto e longo, vantagem e desvantagem.

## Estilo

Português brasileiro, direto, sem emojis, sem repetir o nome em cada frase e sem tamanho mínimo. Subtítulos já são os campos; dentro de um texto longo use parágrafos curtos.

## Exemplo correto (criatura)

```json
"campos": {
  "descricao": "Pequeno humanoide de pele esverdeada ou amarelada, orelhas pontudas, olhos vivos e dentes afiados. Veste o que consegue saquear.",
  "habitat": "Cavernas, florestas, ruínas, colinas, margens de estradas",
  "comportamento": "Covarde em campo aberto e ousado em bando. Prefere emboscadas e foge assim que a vantagem desaparece.",
  "alimentacao": "Come quase tudo: caça, restos, provisões roubadas e fungos de caverna.",
  "sociedade": "Vive em tocas apertadas, liderado pelo mais forte ou pelo mais esperto.",
  "origem": "Há muitas versões, e os próprios goblins contam as mais exageradas.",
  "habilidades": { "Escapada Ágil": "Particularmente habilidoso em escapar de um confronto e sumir de vista no meio da luta." }
}
```

Referências completas já aprovadas: todos os registros `concluido` de `criaturas-*.json` (por exemplo `goblin`, `owlbear`, `troll`).

## Como devolver

Os mesmos arquivos JSON (todos ou só os lotes trabalhados), com o mesmo nome, numa pasta ou ZIP chamado `conteudo-preenchido`. Pode entregar em partes: cada lote é importado sozinho. Registre dúvidas em `PENDENCIAS.md` na mesma pasta.

## Atribuição

Material do System Reference Document 5.1, Wizards of the Coast LLC, licença CC BY 4.0 (https://dnd.wizards.com/resources/systems-reference-document). Textos autorais pertencem ao projeto.

---

### Para quem integra (Claude)

```
node scripts/editorial.mjs importar <pasta>            # validação prévia
node scripts/editorial.mjs importar <pasta> --aplicar
```
