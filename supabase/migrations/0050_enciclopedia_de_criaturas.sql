-- 0050 (PROPOSTA, não aplicada; depende da 0049): o Bestiário do jogador é uma enciclopédia, nunca uma ficha de combate.
-- Só seções "con-*" (conhecimento) e "hab-*" (habilidades narrativas) podem chegar ao jogador: blocos mecânicos da 0049
-- deixam de ser entregues. Novos níveis de conhecimento. Não apaga textos, imagens, vínculos nem registros e não revela nada.
begin;
do $$
declare
  troca record; texto text;
begin
  for troca in select * from (values
    ('public.codex_reveal(uuid,uuid,integer,boolean,text[],jsonb,jsonb)',
     $a$k like 'sheet:bloco-%'$a$, $b$k like 'sheet:con-%' or k like 'sheet:hab-%'$b$),
    ('public.codex_project(uuid,boolean)',
     $a$(s.value->>'k') like 'bloco-%' and$a$, $b$((s.value->>'k') like 'con-%' or (s.value->>'k') like 'hab-%') and$b$),
    ('public.codex_announce(uuid)',
     $a$(s->>'k') like 'bloco-%'$a$, $b$(s->>'k') like 'con-%' or (s->>'k') like 'hab-%'$b$),
    ('public.codex_knowledge_set(uuid,uuid,integer,text,text[],jsonb,jsonb)',
     $a$'desconhecido','rumor','identificado','conhecido','descoberta'$a$,
     $b$'desconhecido','rumor','identificado','conhecido','descoberta','relatado','reconhecido','estudado','especializado','aprofundado','localizado','visitado','explorado'$b$),
    ('public.codex_knowledge_set(uuid,uuid,integer,text,text[],jsonb,jsonb)',
     $a$case when p_level in ('rumor','identificado','conhecido') then p_level end$a$,
     $b$case when p_level not in ('desconhecido','descoberta') then p_level end$b$)
  ) as t(funcao, antes, depois)
  loop
    texto := pg_get_functiondef(troca.funcao::regprocedure);
    if position(troca.antes in texto) = 0 then raise exception 'migracao_0050_funcao_diferente: %', troca.funcao; end if;
    execute replace(texto, troca.antes, troca.depois);
  end loop;
end $$;

alter table public.campaign_codex drop constraint campaign_codex_knowledge_level_check;
alter table public.campaign_codex add constraint campaign_codex_knowledge_level_check check (knowledge_level in
  ('rumor','identificado','conhecido','relatado','reconhecido','estudado','especializado','aprofundado','localizado','visitado','explorado'));
-- Só o rótulo do nível muda; a lista de informações liberadas é a mesma.
update public.campaign_codex set knowledge_level=case
  when knowledge_level='rumor' then 'relatado'
  when knowledge_level='identificado' then case category when 'location' then 'localizado' when 'organization' then 'identificado' else 'reconhecido' end
  else case category when 'monster' then 'estudado' when 'location' then 'visitado' else 'conhecido' end end
 where knowledge_level in ('rumor','identificado','conhecido');
-- Escolhas feitas com os blocos da 0049: o que não é mecânico passa para a chave nova; CA, PV, deslocamento, ND, perícias e ações saem.
update public.campaign_codex c set revealed=array(
  select distinct n from unnest(c.revealed) k cross join lateral unnest(case k
    when 'sheet:bloco-tipo' then array['sheet:con-tipo','sheet:con-tamanho','sheet:con-tendencia']
    when 'sheet:bloco-atributos' then array['sheet:con-atributos']
    when 'sheet:bloco-sentidos' then array['sheet:con-sentidos','sheet:con-idiomas']
    when 'sheet:bloco-defesas' then array['sheet:con-resistencias','sheet:con-imunidades','sheet:con-vulnerabilidades']
    else case when k like 'sheet:bloco-%' then array[]::text[] else array[k] end end) n order by n)
 where c.category='monster' and exists(select 1 from unnest(c.revealed) k where k like 'sheet:bloco-%');

-- Editar o registro ou a definição regrava a ficha técnica: as seções de conhecimento da criatura são preservadas.
create function public.codex_keep_knowledge_sections() returns trigger language plpgsql security definer set search_path='' as $$
declare novo jsonb; antigas jsonb;
begin
  if jsonb_typeof(old.meta->'sheet') is distinct from 'array' then return new; end if;
  if not exists(select 1 from public.campaign_codex c where c.id=new.id and c.category='monster') then return new; end if;
  novo := case when jsonb_typeof(new.meta->'sheet')='array' then new.meta->'sheet' else '[]'::jsonb end;
  select jsonb_agg(o.value order by o.ordinality) into antigas from jsonb_array_elements(old.meta->'sheet') with ordinality o
   where ((o.value->>'k') like 'con-%' or (o.value->>'k') like 'hab-%')
     and not exists(select 1 from jsonb_array_elements(novo) n where n.value->>'k'=o.value->>'k');
  if antigas is not null then new.meta := jsonb_set(new.meta,'{sheet}',novo||antigas); end if;
  return new;
end $$;
revoke all on function public.codex_keep_knowledge_sections() from public,anon,authenticated;
create trigger codex_keep_knowledge_sections before update of meta on public.notes
  for each row execute function public.codex_keep_knowledge_sections();

create function public.codex_encyclopedia_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_encyclopedia_capability() from public,anon;
grant execute on function public.codex_encyclopedia_capability() to authenticated;
commit;
