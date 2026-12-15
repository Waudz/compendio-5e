# Aplicar a 0069 — chave do assistente (conector do Claude)

**Estado:** proposta, não aplicada. Vem depois da `0068` (só pela numeração; não depende dela).

## O que muda, em termos simples

- Cria um lugar escondido no banco para guardar **chaves do assistente**. Cada chave vale para **uma** campanha e é de **um** mestre.
- O banco guarda só uma "impressão digital" da chave (hash), nunca a chave em si.
- Cria a função `assistant_call`, que recebe a chave e faz, **como aquele mestre**, só isto: ler o Compêndio da campanha,
  criar/editar monstros e itens próprios da campanha, e criar/editar páginas de NPC, local, organização, monstro e item.
  Usa as mesmas funções que o app já usa, então valem as mesmas regras (tudo nasce oculto para os jogadores).
- **Não apaga nada, não altera dados existentes ao ser aplicada e não toca no catálogo padrão.**
- Revogar a chave (no app) corta o acesso na hora. Se o dono deixar de ser mestre, a chave para de funcionar sozinha.

## Passos

1. Aplicar `supabase/migrations/0069_chave_do_assistente.sql` (depois da 0068).
2. Publicar a função Edge `assistente` **sem verificação de JWT** (a chave do assistente não é um JWT do Supabase):
   - pelo conector do Supabase no Claude: `deploy_edge_function` com os arquivos `index.ts` e `nucleo.gen.js` de
     `supabase/functions/assistente/`, `verify_jwt: false`; ou
   - pelo conector, sem colar o arquivo grande: publicar só um `index.ts` igual ao do repositório, trocando a importação
     `'./nucleo.gen.js'` por `'https://cdn.jsdelivr.net/gh/Waudz/compendio-5e@2cf085e2f53fdd60b976eaa15e367144712c445c/supabase/functions/assistente/nucleo.gen.js'`
     (o mesmo arquivo, preso a um commit; `nucleo.gen.js` tem ~800 KB porque carrega o catálogo de itens); ou
   - pela linha de comando: `npx supabase functions deploy assistente --no-verify-jwt --project-ref gwcttjlxzelzjhbuitmi`.
3. Publicar o app (a seção "Assistente (Claude)" em Gerenciar campanha só aparece quando a 0069 existe).
4. No app: Gerenciar campanha → Assistente (Claude) → Gerar endereço do conector → copiar.
5. No claude.ai: Configurações → Conectores → Adicionar conector personalizado → colar o endereço.

## Conferir

Antes: `select to_regnamespace('private_assistente');` → vazio (nada da 0069 existe).

Depois:

- `select count(*) from private_assistente.chaves;` → 0 logo após aplicar.
- `select public.assistant_call('cmp_' || repeat('0', 64), 'campanha', '{}');` → erro `chave_invalida`.
- `POST https://gwcttjlxzelzjhbuitmi.supabase.co/functions/v1/assistente` sem chave → 401 com a mensagem "Falta a chave do assistente".

## Reverter

`supabase/rollback/0069_chave_do_assistente_down.sql`: remove as funções, as chaves e o registro de uso.
O que o assistente criou (monstros, itens, páginas) fica. Depois disso, remover a função Edge `assistente`.

## Manutenção

O núcleo do conector é `src/assistente/nucleo.ts` (usa os esquemas e a ficha do próprio app). Depois de mudá-lo,
rodar `node scripts/assistente/empacotar.mjs` para regenerar `supabase/functions/assistente/nucleo.gen.js` e publicar a função de novo.
Teste completo, com banco real e a função rodando em Deno: `scripts/lab/LEIA-ME.md` e `node scripts/lab/assistente.mjs`.
