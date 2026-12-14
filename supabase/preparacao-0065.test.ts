import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("preserva combate antigo e permite gravar uma preparação sem iniciativa", async () => {
  const db = new PGlite();
  try {
    await db.exec("create schema private_combates");
    await db.exec(readFileSync(new URL("./migrations/0065_preparacao_da_iniciativa.sql", import.meta.url), "utf8"));
    const validar = async (estado: unknown) => (await db.query<{ valido: boolean }>(
      "select private_combates.valid_campaign_combat_state($1::jsonb) as valido", [JSON.stringify(estado)],
    )).rows[0].valido;
    const zumbi = { id: "z", nome: "Zumbi", lado: "inimigo" };
    expect(await validar({ rodada: 1, turno: "z", combatentes: [{ ...zumbi, iniciativa: 0 }] })).toBe(true);
    expect(await validar({ rodada: 1, turno: "z", combatentes: [{ ...zumbi, iniciativa: -3 }] })).toBe(true);
    expect(await validar({ rodada: 1, preparando: true, turno: null, combatentes: [zumbi] })).toBe(true);
    expect(await validar({ rodada: 1, preparando: true, turno: "z", combatentes: [zumbi] })).toBe(false);
    expect(await validar({ rodada: 1, preparando: true, turno: null, combatentes: [{ ...zumbi, iniciativa: "zero" }] })).toBe(false);
  } finally {
    await db.close();
  }
});
