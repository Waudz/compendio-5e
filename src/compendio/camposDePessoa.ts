/** Campos de uma pessoa (aventureiro, NPC com registro, personagem que virou NPC, companheiro): rótulo e chave do olho em um só lugar.
 *  As telas (página, cartão, "Gerenciar conhecimento", edição com olhos) leem daqui; criar ou liberar um campo é mudar uma linha. */
export const ROTULO_PESSOA = {
  name: "Nome", publicName: "Nome público", nickname: "Alcunha", race: "Raça", class: "Classe", level: "Nível", classAndLevel: "Classe e nível",
  occupation: "Função", birthplace: "Naturalidade", residence: "Residência", description: "Descrição", history: "História", vitalStatus: "Estado",
} as const;
export type ChaveDePessoa = keyof typeof ROTULO_PESSOA;

/** Chaves que o mestre pode liberar (olho) e que a identidade pública do servidor entende, na ordem em que aparecem. */
export const IDENTIDADE_LIBERAVEL = ["name", "race", "class", "occupation", "birthplace", "residence", "description"] as const satisfies readonly ChaveDePessoa[];

/** Identidade pública aplicada pelo servidor a partir da lista liberada de um personagem que virou NPC. */
export const identidadeDaLista = (liberado: readonly string[]): string[] => IDENTIDADE_LIBERAVEL.filter(k => liberado.includes(k));

const junta = (...partes: (string | null | undefined)[]) => partes.map(p => p?.trim()).filter(Boolean).join(" · ");
/** Linha de apoio do cartão e da lista de uma pessoa. NPC com registro: "Função · Raça". Ficha de personagem: "Raça · Classe · nível N". */
export const detalheDeNpc = (campos?: { occupation?: string; race?: string }) => junta(campos?.occupation, campos?.race);
export const detalheDeFicha = (p: { raca?: string | null; classe?: string | null; nivel?: number | null }) => junta(p.raca, p.classe, p.nivel != null ? `nível ${p.nivel}` : null);
