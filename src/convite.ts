/** Convite de campanha: basta abrir o link. O código fica no aparelho até ser usado e vai junto da conta criada, para a confirmação
 *  por e-mail poder abrir em outro navegador sem perder o convite. Quem decide se ele vale é o servidor. */
const CHAVE = "compendio5e:convite";
const valido = (v: unknown): v is string => typeof v === "string" && /^[A-Z0-9]{12}$/i.test(v);
const ler = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
export const conviteDaUrl = () => new URLSearchParams(window.location.search).get("convite") ?? "";
export function guardarConvite() { const c = conviteDaUrl(); if (valido(c)) try { localStorage.setItem(CHAVE, c.toUpperCase()); } catch { /* sem armazenamento, resta o link */ } }
export function esquecerConvite() { try { localStorage.removeItem(CHAVE); } catch { /* nada a apagar */ } }
/** O que ainda falta aceitar. O da conta só vale para quem não está em campanha nenhuma, para não repetir a cada entrada. */
export function convitePendente(daConta?: unknown, semCampanhas = false): string {
  const direto = conviteDaUrl() || ler() || "";
  return direto || (semCampanhas && valido(daConta) ? daConta.toUpperCase() : "");
}
