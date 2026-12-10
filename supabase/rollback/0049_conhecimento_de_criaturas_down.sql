-- Reversão da 0049: o jogador volta a não receber nada da ficha da criatura. Os blocos gravados e as escolhas ficam intactos.
begin;
do $$
declare texto text;
begin
  texto := pg_get_functiondef('public.codex_project(uuid,boolean)'::regprocedure);
  execute regexp_replace(texto, 'if monster then sheet:=coalesce\(.*?''\[\]''::jsonb\); end if;', 'if monster then sheet:=''[]''::jsonb; end if;');
end $$;
drop function public.codex_monster_knowledge_capability();
commit;
