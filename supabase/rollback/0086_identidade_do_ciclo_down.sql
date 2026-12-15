-- Desfaz a 0086: tira a função e a coluna. As escolhas de identidade que o mestre já aplicou ficam como estão na nota (só o dono as altera de volta).
-- Para devolver ao que o dono tinha, antes de desfazer: update notes set meta = jsonb_set(meta,'{identidadePublica,settings}', c.identidade_original) a partir de private_ficha.ciclo.
drop function if exists public.character_public_set(uuid, uuid, text[]);
alter table private_ficha.ciclo drop column if exists identidade_original;
