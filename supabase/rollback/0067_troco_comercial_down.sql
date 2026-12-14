-- Restaura o cálculo da 0064 sem regravar carteiras.
create or replace function private_ficha.pagar_na_campanha(p_campaign uuid,p_coins jsonb,p_valor bigint,p_moeda text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare ativas text[];taxas jsonb:='{"cp":1,"sp":10,"ep":50,"gp":100,"pp":1000}';total bigint:=0;k text;saida jsonb:=p_coins;
begin
 select enabled_coins into ativas from public.campaigns where id=p_campaign;
 if not(p_moeda=any(ativas))then raise exception 'moeda_desabilitada';end if;
 if coalesce((p_coins->>p_moeda)::bigint,0)>=p_valor then return p_coins||jsonb_build_object(p_moeda,coalesce((p_coins->>p_moeda)::bigint,0)-p_valor);end if;
 foreach k in array ativas loop total:=total+coalesce((p_coins->>k)::bigint,0)*(taxas->>k)::bigint;saida:=saida||jsonb_build_object(k,0);end loop;
 total:=total-p_valor*(taxas->>p_moeda)::bigint;if total<0 then raise exception 'moedas_insuficientes';end if;
 foreach k in array array['pp','gp','ep','sp','cp'] loop if k=any(ativas) then saida:=saida||jsonb_build_object(k,total/(taxas->>k)::bigint);total:=total%(taxas->>k)::bigint;end if;end loop;
 if total<>0 then raise exception 'troco_indisponivel';end if;return saida;
end $$;
