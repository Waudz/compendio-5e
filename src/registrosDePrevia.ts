/** "Ver como jogador": só o Diário compartilhado e os aventureiros publicados, em leitura. A sessão continua sendo a do mestre, então o recorte é aqui. */
import { publicado, type RegistrosApi } from "./registros";

const SO_LEITURA = { ok: false as const, error: "Somente leitura na visão de jogador." };
const visivel = (r: { kind: string; visibility: string }) => (r.kind === "diary" && publicado(r as Parameters<typeof publicado>[0])) || (r.kind === "character" && r.visibility === "campaign");

export const registrosDePrevia = (api: RegistrosApi): RegistrosApi => ({
  list: async (campanha, kind) => { const r = await api.list(campanha, kind); return r.ok ? { ok: true, data: r.data.filter(visivel) } : r; },
  get: async id => { const r = await api.get(id); return r.ok && r.data && !visivel(r.data) ? { ok: true, data: null } : r; },
  create: async () => SO_LEITURA,
  update: async () => SO_LEITURA,
  remove: async () => SO_LEITURA,
});
