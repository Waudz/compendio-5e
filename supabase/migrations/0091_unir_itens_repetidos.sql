-- 0091 (aplicada em produção 16/12/2026): une, na ficha de um personagem, as linhas de inventário que são exatamente o mesmo exemplar.
-- Só o mestre da campanha pode chamar. Junta linhas com tudo igual (menos o identificador e a quantidade), não equipadas,
-- com quantidade numérica e soma até 1.000.000; mantém a primeira linha e a ordem. Não une exemplar preso a uma concessão
-- (talento, magia ou habilidade ligados à instância). Repetir a chamada não muda mais nada. Não mexe em moedas. O total de cada item
-- continua o mesmo; o histórico registra a mudança de linha com o texto "União de linhas repetidas do inventário" (um sai, outro entra, soma zero). Reverter: 0091_..._down.sql (remove só a função; as linhas já unidas não se separam).
begin;
create or replace function public.unir_itens_repetidos(p_character uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare s public.character_sheets; inv jsonb; saida jsonb := '[]'::jsonb; e jsonb; chaves text[] := '{}'; posicoes int[] := '{}'; k text; i int; unidos int := 0;
        preso text[]; soma numeric;
begin
  if (select auth.uid()) is null then raise exception 'nao_autenticado' using errcode = '42501'; end if;
  select * into s from public.character_sheets c where c.character_id = p_character for update;
  if not found or not public.is_master(s.campaign_id) then raise exception 'ficha_nao_encontrada' using errcode = 'P0002'; end if;
  inv := private_ficha.lista(s.draft -> 'inventory');
  if jsonb_array_length(inv) < 2 then return 0; end if;
  select coalesce(array_agg(c ->> 'itemInstancia') filter (where c ->> 'itemInstancia' is not null), '{}') into preso
    from jsonb_array_elements(private_ficha.lista(s.draft #> '{play,concedidos}')) c;
  for e in select x from jsonb_array_elements(inv) x loop
    if jsonb_typeof(e) = 'object' and coalesce(e ->> 'equipped', 'false') <> 'true' and jsonb_typeof(e -> 'quantity') = 'number'
       and (e ->> 'quantity')::numeric >= 0 and not (coalesce(e ->> 'id', '') = any (preso)) then
      k := (e - 'id' - 'quantity')::text;
      i := array_position(chaves, k);
      if i is not null then
        soma := (saida -> posicoes[i] ->> 'quantity')::numeric + (e ->> 'quantity')::numeric;
        if soma <= 1000000 then
          saida := jsonb_set(saida, array[posicoes[i]::text, 'quantity'], to_jsonb(soma));
          unidos := unidos + 1;
          continue;
        end if;
      else
        chaves := chaves || k; posicoes := posicoes || jsonb_array_length(saida);
      end if;
    end if;
    saida := saida || jsonb_build_array(e);
  end loop;
  if unidos = 0 then return 0; end if;
  perform set_config('compendio.texto', 'União de linhas repetidas do inventário', true);
  update public.character_sheets c set draft = jsonb_set(c.draft, '{inventory}', saida) where c.character_id = p_character;
  return unidos;
end $$;
revoke all on function public.unir_itens_repetidos(uuid) from public, anon;
grant execute on function public.unir_itens_repetidos(uuid) to authenticated;
commit;
