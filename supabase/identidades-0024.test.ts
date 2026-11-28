// Banco local descartável (PGlite); a 0024 é proposta e não é aplicada remotamente.
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {beforeAll,afterAll,it,expect} from 'vitest';
import {storageStub} from './stub-storage';
const stub = `
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
` + storageStub;

let db:PGlite,cid:string,pc:string,vila:string,taverna:string,regiao:string,oculto:string,npc:string,guilda:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002', outro='00000000-0000-4000-8000-000000000003';
async function rpc(who:string|null,fn:string,...args:unknown[]){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return (await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r;}
 finally{await db.exec('reset role');}
}
const registro=(category:string,title:string,type?:string)=>rpc(master,'codex_save',cid,null,0,JSON.stringify({category,systemId:'dnd5e-2014',title,description:[],fields:type?{type}:{},sheet:[]})) as Promise<string>;
const revelar=async(id:string)=>{const v=(await db.query<{version:number}>('select version from public.campaign_codex where id=$1',[id])).rows[0].version;await rpc(master,'codex_reveal',cid,id,v,true,'{name}','{}',null);};
const ligar=(a:string,b:string,kind='located')=>rpc(master,'codex_link',cid,a,b,kind,'Localizado em','Contém',false);
type Lugar={kind:string;locationId:string;title?:string};
const lugares=(who:string)=>rpc(who,'codex_character_places',cid,pc) as Promise<Lugar[]>;
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4),($5,$6)',[master,'m@example.invalid',player,'p@example.invalid',outro,'o@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 for(const u of [player,outro])await rpc(u,'join_campaign',await rpc(master,'create_invite',cid,10,7));
 pc=(await db.query<{id:string}>("insert into public.notes(campaign_id,owner_id,kind,title,visibility) values($1,$2,'character','Sabine','campaign') returning id",[cid,player])).rows[0].id;
 regiao=await registro('location','Costa','Região');vila=await registro('location','Valebruma','Vila');taverna=await registro('location','Névoa','Taverna');oculto=await registro('location','Refúgio','Cidade');
 npc=await registro('npc','Aldric');guilda=await registro('organization','Guarda');
 for(const id of [regiao,vila,taverna])await revelar(id);
});
afterAll(async()=>{await db?.close();});

it('o dono define naturalidade e residência visíveis; o mestre vê o vínculo nos dois lados',async()=>{
 await rpc(player,'codex_character_place_set',cid,pc,'originates',vila);
 await rpc(player,'codex_character_place_set',cid,pc,'resident',taverna);
 expect((await lugares(player)).map(l=>[l.kind,l.title])).toEqual([['originates','Valebruma'],['resident','Névoa']]);
 const doLocal=await rpc(master,'codex_links_for',cid,vila) as {targetId:string;relation:string}[];
 expect(doLocal).toEqual([expect.objectContaining({targetId:pc,relation:'Natural de'})]);
 // outro jogador não descobre nada: o vínculo nasce não revelado
 expect(await rpc(outro,'codex_links_for',cid,vila)).toEqual([]);
});
it('recusa local oculto, comércio como naturalidade, personagem alheio, anônimo e escrita em NPC',async()=>{
 await expect(rpc(player,'codex_character_place_set',cid,pc,'resident',oculto)).rejects.toThrow(/local_indisponivel/);
 await expect(rpc(player,'codex_character_place_set',cid,pc,'originates',taverna)).rejects.toThrow(/local_incompativel/);
 await expect(rpc(outro,'codex_character_place_set',cid,pc,'resident',vila)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(outro,'codex_character_places',cid,pc)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(null,'codex_character_places',cid,pc)).rejects.toThrow(/permission denied/);
 await expect(rpc(player,'codex_character_place_set',cid,npc,'resident',vila)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(player,'codex_character_place_set',cid,pc,'member',vila)).rejects.toThrow(/vinculo_invalido/);
 expect((await lugares(player)).map(l=>l.locationId)).toEqual([vila,taverna]);
});
it('vínculo secreto do mestre não aparece para o dono e não é apagado quando o dono troca o próprio',async()=>{
 await rpc(master,'codex_link',cid,pc,oculto,'resident','Reside em','Habitante',false);
 expect((await lugares(player)).map(l=>l.locationId)).not.toContain(oculto);
 await rpc(player,'codex_character_place_set',cid,pc,'resident',vila);
 expect((await lugares(player)).map(l=>[l.kind,l.locationId])).toEqual([['originates',vila],['resident',vila]]);
 expect((await lugares(master)).map(l=>l.locationId)).toContain(oculto);
 await rpc(player,'codex_character_place_set',cid,pc,'resident',null);
 expect((await lugares(player)).map(l=>l.kind)).toEqual(['originates']);
 // removido pelo lado do local, some também para o dono
 const l=(await rpc(master,'codex_links_for',cid,vila) as {id:string;targetId:string}[]).find(x=>x.targetId===pc)!;
 await rpc(master,'codex_unlink',cid,l.id);
 expect(await lugares(player)).toEqual([]);
});
it('hierarquia: um superior por local, sem ciclo e sem escala invertida',async()=>{
 await ligar(vila,regiao);await ligar(taverna,vila);
 await expect(ligar(regiao,taverna)).rejects.toThrow(/hierarquia_circular/);
 await expect(ligar(taverna,regiao)).rejects.toThrow(/local_ja_tem_superior|codex_links_pair/);
 const bar=await registro('location','Copo','Bar'),aldeia=await registro('location','Poço','Aldeia');
 await expect(ligar(aldeia,bar)).rejects.toThrow(/hierarquia_incompativel/);
 await ligar(bar,aldeia);
});
it('cargo: entra na edição atômica, aparece nos dois lados, muda por qualquer ponta e só o mestre grava',async()=>{
 const dados=JSON.stringify({category:'organization',systemId:'dnd5e-2014',title:'Guarda',description:[],fields:{},sheet:[]});
 const versao=async()=>(await db.query<{version:number}>('select version from public.campaign_codex where id=$1',[guilda])).rows[0].version;
 await rpc(master,'codex_save_edit',cid,guilda,await versao(),dados,JSON.stringify({remover:[],adicionar:[{source:npc,target:null,relation:{kind:'member',label:'Integra',inverse:'Membro',role:'Capitã da guarda'}}]}));
 const ida=await rpc(master,'codex_links_for',cid,npc) as {id:string;role?:string}[];
 const volta=await rpc(master,'codex_links_for',cid,guilda) as {role?:string;relation:string}[];
 expect(ida[0].role).toBe('Capitã da guarda');expect(volta[0]).toMatchObject({role:'Capitã da guarda',relation:'Membro'});
 await expect(rpc(player,'codex_link_role',cid,ida[0].id,'Rei')).rejects.toThrow(/sem_permissao/);
 const antes=await versao();
 await expect(rpc(master,'codex_save_edit',cid,guilda,antes,dados,JSON.stringify({remover:[],adicionar:[],cargos:[{id:ida[0].id,role:'x'.repeat(81)}]}))).rejects.toThrow(/cargo_invalido/);
 expect(await versao()).toBe(antes);
 await rpc(master,'codex_save_edit',cid,guilda,antes,dados,JSON.stringify({remover:[],adicionar:[],cargos:[{id:ida[0].id,role:'Tesoureira'}]}));
 expect((await rpc(master,'codex_links_for',cid,npc) as {role?:string}[])[0].role).toBe('Tesoureira');
});
it('a reversão recusa apagar cargos e, sem eles, devolve o estado da 0023 sem perder vínculos',async()=>{
 const down=readFileSync(join(__dirname,'rollback','0024_identidades_relacoes_down.sql'),'utf8');
 await expect(db.exec(down)).rejects.toThrow(/reversao_0024_recusada/);await db.exec('rollback');
 await db.exec('update public.codex_links set role=null');
 const antes=(await db.query('select id from public.codex_links')).rows.length;
 await db.exec(down);
 expect((await db.query('select id from public.codex_links')).rows).toHaveLength(antes);
 expect((await db.query("select 1 from pg_proc where proname='codex_character_places'")).rows).toHaveLength(0);
});
