-- 0049 (PROPOSTA, não aplicada): o conhecimento de uma criatura passa a poder liberar os blocos da ficha de jogo.
-- O mestre grava em notes.meta.sheet os blocos ("bloco-ca", "bloco-acoes"…) e escolhe um a um quais liberar; o jogador recebe
-- só os liberados. Aditiva: redefine três funções sem mudar assinatura, não altera dados e não revela nada sozinha.
begin;
do $$
declare
  troca record; texto text;
begin
  for troca in select * from (values
    ('public.codex_reveal(uuid,uuid,integer,boolean,text[],jsonb,jsonb)',
     $a$where c.category<>'monster' or not (k='sheet' or k like 'sheet:%') order by k$a$,
     $b$where c.category<>'monster' or (k<>'sheet' and (k not like 'sheet:%' or k like 'sheet:bloco-%')) order by k$b$),
    ('public.codex_project(uuid,boolean)',
     $a$if monster then sheet:='[]'::jsonb; end if;$a$,
     $b$if monster then sheet:=coalesce((select jsonb_agg(s.value order by s.ordinality) from jsonb_array_elements(sheet) with ordinality s
   where (s.value->>'k') like 'bloco-%' and ('sheet:'||(s.value->>'k'))=any(c.revealed)),'[]'::jsonb); end if;$b$),
    ('public.codex_announce(uuid)',
     $a$where c.category<>'monster' and ($a$,
     $b$where (c.category<>'monster' or (s->>'k') like 'bloco-%') and ($b$)
  ) as t(funcao, antes, depois)
  loop
    texto := pg_get_functiondef(troca.funcao::regprocedure);
    if position(troca.antes in texto) = 0 then raise exception 'migracao_0049_funcao_diferente: %', troca.funcao; end if;
    execute replace(texto, troca.antes, troca.depois);
  end loop;
end $$;

create function public.codex_monster_knowledge_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_monster_knowledge_capability() from public,anon;
grant execute on function public.codex_monster_knowledge_capability() to authenticated;
commit;
