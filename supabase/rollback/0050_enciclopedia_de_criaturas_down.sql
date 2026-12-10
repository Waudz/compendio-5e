-- Reverte a 0050. Os níveis novos voltam aos antigos; informações liberadas e textos gravados ficam como estão.
begin;
drop function if exists public.codex_encyclopedia_capability();
drop trigger if exists codex_keep_knowledge_sections on public.notes;
drop function if exists public.codex_keep_knowledge_sections();
update public.campaign_codex set knowledge_level=case
  when knowledge_level='relatado' then 'rumor'
  when knowledge_level in ('reconhecido','localizado') then 'identificado'
  when knowledge_level in ('estudado','especializado','aprofundado','visitado','explorado') then 'conhecido'
  else knowledge_level end
 where knowledge_level is not null;
alter table public.campaign_codex drop constraint campaign_codex_knowledge_level_check;
alter table public.campaign_codex add constraint campaign_codex_knowledge_level_check check (knowledge_level in ('rumor','identificado','conhecido'));
do $$
declare
  troca record; texto text;
begin
  for troca in select * from (values
    ('public.codex_reveal(uuid,uuid,integer,boolean,text[],jsonb,jsonb)',
     $a$k like 'sheet:con-%' or k like 'sheet:hab-%'$a$, $b$k like 'sheet:bloco-%'$b$),
    ('public.codex_project(uuid,boolean)',
     $a$((s.value->>'k') like 'con-%' or (s.value->>'k') like 'hab-%') and$a$, $b$(s.value->>'k') like 'bloco-%' and$b$),
    ('public.codex_announce(uuid)',
     $a$(s->>'k') like 'con-%' or (s->>'k') like 'hab-%'$a$, $b$(s->>'k') like 'bloco-%'$b$),
    ('public.codex_knowledge_set(uuid,uuid,integer,text,text[],jsonb,jsonb)',
     $a$'desconhecido','rumor','identificado','conhecido','descoberta','relatado','reconhecido','estudado','especializado','aprofundado','localizado','visitado','explorado'$a$,
     $b$'desconhecido','rumor','identificado','conhecido','descoberta'$b$),
    ('public.codex_knowledge_set(uuid,uuid,integer,text,text[],jsonb,jsonb)',
     $a$case when p_level not in ('desconhecido','descoberta') then p_level end$a$,
     $b$case when p_level in ('rumor','identificado','conhecido') then p_level end$b$)
  ) as t(funcao, antes, depois)
  loop
    texto := pg_get_functiondef(troca.funcao::regprocedure);
    if position(troca.antes in texto) = 0 then raise exception 'rollback_0050_funcao_diferente: %', troca.funcao; end if;
    execute replace(texto, troca.antes, troca.depois);
  end loop;
end $$;
commit;
