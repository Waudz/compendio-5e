// Banco local descartável (PGlite); a 0026 é proposta e não é aplicada remotamente.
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

let db:PGlite,cid:string,edgar:string,guilda:string,antigo:string,carta:string,diario:string;
let antes:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function rpc(who:string|null,fn:string,...args:unknown[]){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return (await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r;}
 finally{await db.exec('reset role');}
}
const dados=(category:string,title:string,fields:Record<string,string>={})=>JSON.stringify({category,systemId:'dnd5e-2014',title,description:[{type:'paragraph',content:[{type:'text',text:'Descrição verdadeira de '+title}]}],fields,sheet:[],secret:'NOTA-PRIVADA'});
const versao=async(id:string)=>(await db.query<{version:number}>('select version from public.campaign_codex where id=$1',[id])).rows[0].version;
type Ent={id:string;title:string;fields?:Record<string,string>;description?:unknown;knowledgeLevel?:string;secret?:string};
const doJogador=async()=>await rpc(player,'codex_list',cid) as Ent[];
const nivel=async(id:string,n:string,chaves:string[])=>rpc(master,'codex_knowledge_set',cid,id,await versao(id),n,'{'+chaves.join(',')+'}','{}',null);
const aplicar=async(f:string)=>db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 const arquivos=readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort();
 for(const f of arquivos.filter(f=>f<'0026'))await aplicar(f);
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[master,'m@example.invalid',player,'p@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
 // conhecimento configurado ANTES da 0026: precisa continuar exatamente igual
 antigo=await rpc(master,'codex_save',cid,null,0,dados('location','Valebruma',{region:'Norte'})) as string;
 await rpc(master,'codex_reveal',cid,antigo,await versao(antigo),true,'{name,region}','{}',null);
 antes=JSON.stringify(await doJogador());
 await aplicar(arquivos.find(f=>f.startsWith('0026'))!);
 edgar=await rpc(master,'codex_save',cid,null,0,dados('npc','Edgar Voss',{nickname:'O Corvo Negro',rumor:'Dizem que controla o comércio ilegal.',occupation:'Comerciante'})) as string;
 guilda=await rpc(master,'codex_save',cid,null,0,dados('organization','Guilda Secreta')) as string;
 await rpc(master,'codex_link',cid,edgar,guilda,'member','Integra','Membro',false);
 carta=await rpc(master,'codex_save',cid,null,0,dados('discovery','Carta de Thamlin',{type:'Carta'})) as string;
 diario=(await db.query<{id:string}>("insert into public.notes(campaign_id,owner_id,kind,title,visibility) values($1,$2,'diary','Os segredos da abadia','campaign') returning id",[cid,master])).rows[0].id;
});
afterAll(async()=>{await db?.close();});

it('aplicar a 0026 não muda o que o jogador já via',async()=>{
 const agora=(await doJogador()).filter(e=>e.id===antigo);
 expect(JSON.stringify(agora)).toBe(antes);
 expect((await db.query<{knowledge_level:string|null}>('select knowledge_level from public.campaign_codex where id=$1',[antigo])).rows[0].knowledge_level).toBeNull();
});
it('desconhecido não aparece; rumor mostra só a alcunha e o rumor; o nível é exclusivo do mestre',async()=>{
 expect((await doJogador()).map(e=>e.id)).not.toContain(edgar);
 await nivel(edgar,'rumor',['nickname','rumor']);
 const [r]=(await doJogador()).filter(e=>e.id===edgar);
 expect(r.title).toBe('O Corvo Negro');
 expect(r.fields).toEqual({nickname:'O Corvo Negro',rumor:'Dizem que controla o comércio ilegal.'});
 expect(JSON.stringify(r)).not.toMatch(/Edgar|Comerciante|verdadeira|NOTA-PRIVADA|knowledgeLevel|identificado|conhecido|Guilda/);
 expect((await rpc(master,'codex_list',cid) as Ent[]).find(e=>e.id===edgar)!.knowledgeLevel).toBe('rumor');
 await nivel(edgar,'identificado',['name','nickname','description']);
 const [i]=(await doJogador()).filter(e=>e.id===edgar);
 expect(i.title).toBe('Edgar Voss');expect(i.fields?.rumor).toBeUndefined();
 await nivel(edgar,'desconhecido',['name']);
 expect((await doJogador()).map(e=>e.id)).not.toContain(edgar);
 await expect(rpc(player,'codex_knowledge_set',cid,edgar,1,'conhecido','{name}','{}',null)).rejects.toThrow(/sem_permissao/);
});
it('sem alcunha, o nome conhecido identifica o rumor sem revelar o nome verdadeiro',async()=>{
 const id=await rpc(master,'codex_save',cid,null,0,dados('npc','Nome Verdadeiro',{knownName:'O estranho do cais',rumor:'Vende mapas.'})) as string;
 await nivel(id,'rumor',['knownName','rumor']);
 const [e]=(await doJogador()).filter(x=>x.id===id);
 expect(e.title).toBe('O estranho do cais');expect(JSON.stringify(e)).not.toContain('Nome Verdadeiro');
});
const vincular=async(de:string,para:string,cargo:string)=>{const l=await rpc(master,'codex_link',cid,de,para,'member','Integra','Tem como integrante',false) as string;await rpc(master,'codex_link_role',cid,l,cargo);return l;};
const aberto=async(title:string)=>{const id=await rpc(master,'codex_save',cid,null,0,dados('organization',title)) as string;await rpc(master,'codex_reveal',cid,id,await versao(id),true,'{name}','{}',null);return id;};
const comVinculo=async(id:string,chaves:string,link:string)=>rpc(master,'codex_knowledge_set',cid,id,await versao(id),'rumor',chaves,JSON.stringify({[link]:true}),null);
it('Herdeira das Sombras: só a alcunha e a liderança do culto chegam ao jogador',async()=>{
 const h=await rpc(master,'codex_save',cid,null,0,dados('npc','Lyanna Morvane',{nickname:'Herdeira das Sombras',history:'Passado secreto',occupation:'Nobre'})) as string;
 const culto=await aberto('Culto do Véu'),outra=await aberto('Casa Oculta');
 const lider=await vincular(h,culto,'Líder');await vincular(h,outra,'Herdeira');
 await comVinculo(h,'{nickname}',lider);
 const [e]=(await doJogador()).filter(x=>x.id===h);
 expect(e.title).toBe('Herdeira das Sombras');expect(e.fields).toEqual({nickname:'Herdeira das Sombras'});
 expect(e).not.toHaveProperty('description');
 const dela=JSON.stringify(await rpc(player,'codex_links_for',cid,h)),doCulto=JSON.stringify(await rpc(player,'codex_links_for',cid,culto));
 expect(dela).toContain('Líder');expect(dela).toContain('Culto do Véu');expect(dela).not.toMatch(/Casa Oculta|"Herdeira"/);
 expect(doCulto).toContain('Herdeira das Sombras');
 const tudo=JSON.stringify([await doJogador(),dela,doCulto,await rpc(player,'codex_notification_feed',cid)]);
 expect(tudo).not.toMatch(/Lyanna|Morvane|Passado secreto|Nobre|knowledgeLevel/);
 expect(JSON.stringify(e)).not.toContain('NOTA-PRIVADA');
});
it('Darian: o primeiro nome como nome conhecido e o cargo de membro, sem o sobrenome',async()=>{
 const d=await rpc(master,'codex_save',cid,null,0,dados('npc','Darian Holloway',{knownName:'Darian',nickname:'Faca Cega'})) as string;
 const culto=await aberto('Culto da Maré');
 await comVinculo(d,'{knownName}',await vincular(d,culto,'Membro'));
 const [e]=(await doJogador()).filter(x=>x.id===d);
 expect(e.title).toBe('Darian');expect(e.fields).toEqual({knownName:'Darian'});
 const tudo=JSON.stringify([await doJogador(),await rpc(player,'codex_links_for',cid,d),await rpc(player,'codex_links_for',cid,culto),await rpc(player,'codex_notification_feed',cid)]);
 expect(tudo).toContain('Membro');expect(tudo).toContain('Darian');expect(tudo).not.toMatch(/Holloway|Faca Cega/);
});
it('Diário público não revela descoberta oculta; revelada, o vínculo vale nos dois sentidos',async()=>{
 await rpc(master,'codex_diary_link',cid,carta,diario,true);
 expect(await rpc(player,'codex_diary_links_for',cid)).toEqual([]);
 await expect(rpc(player,'codex_diary_link',cid,carta,diario,false)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(master,'codex_diary_link',cid,edgar,diario,true)).rejects.toThrow(/vinculo_invalido/);
 await nivel(carta,'descoberta',['name','description','type']);
 expect(await rpc(player,'codex_diary_links_for',cid)).toEqual([{entryId:carta,diaryId:diario,entryTitle:'Carta de Thamlin',diaryTitle:'Os segredos da abadia'}]);
 await db.query("update public.notes set visibility='private' where id=$1",[diario]);
 expect(await rpc(player,'codex_diary_links_for',cid)).toEqual([]);
 await expect(rpc(null,'codex_diary_links_for',cid)).rejects.toThrow(/permission denied/);
});
it('objeto de uma descoberta: só o mestre vincula; a posse não aparece sem ser revelada',async()=>{
 await rpc(master,'codex_discovery_object',cid,carta,await versao(carta),'longsword');
 await expect(rpc(player,'codex_discovery_object',cid,carta,1,null)).rejects.toThrow(/sem_permissao/);
 expect((await doJogador()).find(e=>e.id===carta)).not.toHaveProperty('objectDefinitionId');
 expect(await rpc(player,'codex_holders',cid,carta)).toEqual([]);
});
it('a imagem de um mapa e sua descrição são permissões independentes da nota privada',async()=>{
 const id=await rpc(master,'codex_save',cid,null,0,dados('discovery','Mapa do vale',{type:'Mapa'})) as string;
 await nivel(id,'descoberta',['name','image','type']);
 let mapa=(await doJogador()).find(e=>e.id===id);
 expect(mapa?.title).toBe('Mapa do vale');
 expect(mapa).not.toHaveProperty('description');
 await nivel(id,'descoberta',['name','image','type','description']);
 mapa=(await doJogador()).find(e=>e.id===id);
 expect(JSON.stringify(mapa?.description)).toContain('Descrição verdadeira de Mapa do vale');
 expect(JSON.stringify(mapa)).not.toContain('NOTA-PRIVADA');
});

it('a reversão recusa apagar o que existe; sem esses dados, volta à 0025',async()=>{
 const down=readFileSync(join(__dirname,'rollback','0026_conhecimento_descobertas_down.sql'),'utf8');
 await expect(db.exec(down)).rejects.toThrow(/reversao_0026_recusada/);await db.exec('rollback');
 await db.exec("delete from public.codex_diary_links; update public.campaign_codex set object_definition_id=null, revealed=array_remove(array_remove(revealed,'rumor'),'knownName')");
 // o gatilho das notas exige um usuário com permissão, também na limpeza manual
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[master]);
 await db.exec("update public.notes set meta=jsonb_set(meta,'{codex}',(meta->'codex')-'rumor'-'knownName') where jsonb_typeof(meta->'codex')='object'");
 await db.exec(down);
 expect((await db.query("select 1 from pg_proc where proname='codex_knowledge_set'")).rows).toHaveLength(0);
 expect(JSON.stringify((await doJogador()).filter(e=>e.id===antigo))).toBe(antes);
});
