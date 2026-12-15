-- 0083: conversão de dados para a 0082 ("Nome para jogadores"). Precisa da 0082 já aplicada.
-- Para cada NPC cujo nome real NÃO está liberado e que hoje aparece aos jogadores com um nome diferente do neutro (por Nome conhecido
-- ou por Alcunha liberados), grava esse mesmo texto em `publicName`. O título público de cada NPC fica IDÊNTICO ao de antes:
-- não libera nada, não muda nível de conhecimento nem visibilidade; Nome conhecido e Alcunha continuam gravados (só o mestre os vê).
-- Só toca NPC com `publicName` vazio. Pode ser repetida sem efeito. Rollback: supabase/rollback/0083_nome_para_jogadores_conversao_down.sql.
with alvo as (
  select n.id, public.codex_public_title(c.id) as titulo
    from public.campaign_codex c join public.notes n on n.id = c.id
   where c.category = 'npc' and c.deleted_at is null and n.deleted_at is null
     and not ('name' = any(c.revealed))
     and nullif(btrim(n.meta #>> '{codex,publicName}'), '') is null
)
update public.notes n
   set meta = jsonb_set(n.meta, '{codex,publicName}', to_jsonb(a.titulo), true)
  from alvo a
 where n.id = a.id
   and a.titulo is not null and a.titulo <> public.codex_neutral_title('npc');
