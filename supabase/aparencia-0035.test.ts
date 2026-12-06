// Banco local descartável (PGlite): depósitos e comércio (0033).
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

let db:PGlite,cid:string,npc:string,local:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function como<T>(who:string|null,f:()=>Promise<T>){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return await f();}finally{await db.exec('reset role');}
}
const rpc=(who:string|null,fn:string,...args:unknown[])=>como(who,async()=>(await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r);
type Inv={items:{id:string;itemId:string;quantity:number;imageId?:string}[];coins:Record<string,number>;version:number};
const img='data:image/webp;base64,AAAA', img2='data:image/png;base64,BBBB';
const nova=(n:number)=>`00000000-0000-4000-8000-0000000003${String(n).padStart(2,'0')}`;
const inv=(id:string)=>rpc(master,'codex_holder',cid,id) as Promise<Inv>;
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[master,'m@example.invalid',player,'p@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
 const dados=(category:string,title:string)=>JSON.stringify({category,systemId:'dnd5e-2014',title,description:[],fields:{},sheet:[]});
 npc=await rpc(master,'codex_save',cid,null,0,dados('npc','Aldric')) as string;
 local=await rpc(master,'codex_save',cid,null,0,dados('npc','Bruna')) as string;
});
afterAll(async()=>{await db?.close();});

it('galeria por item: sem limite por item, um padrão por item, só o mestre grava',async()=>{
 await expect(rpc(player,'codex_item_gallery_add',cid,'longsword','x',img,false)).rejects.toThrow(/sem_permissao/);
 const ids:string[]=[];
 for(let n=0;n<45;n++)ids.push(await rpc(master,'codex_item_gallery_add',cid,'longsword','Espada '+n,img,n===0) as string);   // além do teto de 40 dos documentos
 const outra=await rpc(master,'codex_item_gallery_add',cid,'dagger','Adaga',img2,true) as string;
 await rpc(master,'codex_item_gallery_default',cid,'longsword',ids[3]);
 const g=await rpc(master,'codex_gallery_list',cid) as {id:string;itemId?:string;isDefault:boolean}[];
 expect(g.filter(x=>x.itemId==='longsword'&&x.isDefault).map(x=>x.id)).toEqual([ids[3]]);
 expect(g.find(x=>x.id===outra)!.isDefault).toBe(true);   // o padrão de outro item não é tocado
 await expect(rpc(master,'codex_item_gallery_default',cid,'dagger',ids[3])).rejects.toThrow(/imagem_indisponivel/);
 await expect(rpc(master,'codex_item_gallery_add',cid,'Item Ruim','x',img,false)).rejects.toThrow();
});
it('jogador sem o exemplar não lê imagem nenhuma (0039); a tabela segue fechada',async()=>{
 const lista=await rpc(master,'codex_gallery_list',cid) as {id:string;itemId?:string;isDefault:boolean}[];
 const outra=lista.find(x=>x.itemId==='longsword'&&!x.isDefault)!.id;
 expect(await rpc(player,'codex_item_images',cid,['dagger','longsword'],[outra])).toEqual([]);
 expect((await rpc(master,'codex_item_images',cid,[],[outra]) as unknown[]).length).toBe(1);
 await expect(rpc(null,'codex_item_images',cid,[],[])).rejects.toThrow(/permission denied/);
 await expect(como(player,()=>db.query('select * from public.campaign_image_gallery'))).rejects.toThrow(/permission denied/);
});
it('a aparência do exemplar viaja na venda, na divisão da pilha e na entrega; é validada',async()=>{
 const lista=await rpc(master,'codex_gallery_list',cid) as {id:string;itemId?:string}[];
 const a=lista.find(x=>x.itemId==='longsword')!.id;
 const itens=JSON.stringify([{id:'a',itemId:'longsword',quantity:3,imageId:a},{id:'b',itemId:'longsword',quantity:1}]);
 await rpc(master,'codex_npc_inventory_save',cid,npc,0,itens,'{}');
 await expect(rpc(master,'codex_npc_inventory_save',cid,local,0,JSON.stringify([{id:'x',itemId:'longsword',quantity:1,imageId:'nao-e-uuid'}]),'{}')).rejects.toThrow(/inventario_invalido/);
 await rpc(master,'codex_npc_inventory_save',cid,local,0,'[]','{}');
 await rpc(master,'codex_trade',cid,npc,local,'a',1,null,nova(1));
 await rpc(master,'codex_trade',cid,npc,local,'b',1,null,nova(2));
 const dest=(await inv(local)).items;
 expect(dest.find(i=>i.imageId===a)).toMatchObject({itemId:'longsword',quantity:1});
 expect(dest.find(i=>!i.imageId)).toMatchObject({itemId:'longsword',quantity:1});   // sem aparência própria continua sem
 expect((await inv(npc)).items.find(i=>i.id==='a')).toMatchObject({quantity:2,imageId:a});
 // a exclusão da imagem não deixa o inventário inválido: a referência fica e o cliente a ignora
 await rpc(master,'codex_gallery_remove',cid,a);
 expect((await inv(local)).items.some(i=>i.imageId===a)).toBe(true);
 expect(await rpc(player,'codex_item_images',cid,[],[a])).toEqual([]);
});
it('a entrega do mestre leva a aparência escolhida; o jogador identifica e ela continua; imagem de outro tipo é recusada',async()=>{
 const real={mode:'real'};
 const meta=JSON.stringify({ identidadePublica: { settings: { imageUrl: null, title: '', name: real, surname: real, race: real, characterClass: real, level: real, description: '' }, card: { imageUrl: null, title: '', name: 'x', surname: null, race: 'x', characterClass: 'x', level: '1', description: '' } } });
 const ficha=(await como(player,async()=>(await db.query<{character_id:string}>("select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)",[cid,meta,JSON.stringify({id:'p',name:'Darius',level:3,publicLabels:{},inventory:[],currentHp:20,temporaryHp:0})])).rows))[0].character_id;
 const g=(await rpc(master,'codex_gallery_list',cid) as {id:string;itemId?:string}[]).find(x=>x.itemId==='dagger')!.id;
 const carta=await rpc(master,'codex_gallery_add',cid,'Carta','Lacre',img,false) as string;
 const mascara=(extra:object)=>JSON.stringify({nome:'Adaga estranha',descricao:'Ainda não identificada.',base:{categoria:'arma',arma:{categoria:'simple',alcance:'melee',propriedades:[],dano:{dado:'1d4'}}},baseItemId:'dagger',...extra});
 await expect(rpc(master,'codex_grant_item',cid,ficha,'weapon-2',1,mascara({imageId:carta}),nova(10))).rejects.toThrow(/imagem_indisponivel/);
 await rpc(master,'codex_grant_item',cid,ficha,'weapon-2',1,mascara({imageId:g}),nova(11));
 await rpc(master,'codex_grant_item',cid,ficha,'longsword',2,JSON.stringify({nome:'Espada',identificado:true,imageId:g}),nova(12));
 const lista=async()=>(await db.query<{draft:{inventory:{id:string;itemId:string;imageId?:string}[]}}>('select draft from public.character_sheets where character_id=$1',[ficha])).rows[0].draft.inventory;
 const oculto=(await lista()).find(i=>i.itemId.startsWith('unid-'))!;
 expect(oculto.imageId).toBe(g);
 expect(JSON.stringify(oculto)).not.toContain('weapon-2');
 expect((await lista()).find(i=>i.itemId==='longsword')!.imageId).toBe(g);
 await rpc(player,'codex_identify_instance',ficha,oculto.id,nova(13));
 expect((await lista()).find(i=>i.id===oculto.id)).toMatchObject({itemId:'weapon-2',imageId:g});
 // posse: o jogador lê a imagem do exemplar dele e o padrão do item que tem, mas não a de um id que não está na ficha
 const outroId=(await rpc(master,'codex_gallery_list',cid) as {id:string;itemId?:string}[]).find(x=>x.itemId==='longsword'&&x.id!==g)!.id;
 const lidas=await rpc(player,'codex_item_images',cid,['longsword'],[g,outroId]) as {id:string}[];
 expect(lidas.map(x=>x.id)).toContain(g);
 expect(lidas.map(x=>x.id)).not.toContain(outroId);
});
