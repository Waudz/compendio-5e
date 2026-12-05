/** Personagem ativo do jogador neste aparelho: só o id, sob a chave do usuário e da campanha (o logout a apaga). */
const chave = (uid: string, cid: string) => `compendio5e:ficha-recente:${uid}:${cid}`;
export const lerFichaAtiva = (uid: string, cid: string) => { try { return localStorage.getItem(chave(uid, cid)); } catch { return null; } };
export const gravarFichaAtiva = (uid: string, cid: string, id: string) => { try { localStorage.setItem(chave(uid, cid), id); } catch { /* sem armazenamento */ } };
