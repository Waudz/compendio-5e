// Banco local descartável (PGlite): galerias de imagens (0034).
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

let db:PGlite,cid:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function como<T>(who:string|null,f:()=>Promise<T>){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return await f();}finally{await db.exec('reset role');}
}
const rpc=(who:string|null,fn:string,...args:unknown[])=>como(who,async()=>(await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r);
type Inv={items:{id:string;itemId:string;quantity:number}[];coins:Record<string,number>;version:number};
const itens=JSON.stringify([{id:'a',itemId:'longsword',quantity:1},{id:'b',itemId:'potion-of-healing',quantity:3,customName:'Frasco azul'}]);
const op=(n:number)=>`00000000-0000-4000-8000-0000000001${String(n).padStart(2,'0')}`;
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[master,'m@example.invalid',player,'p@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
});
afterAll(async()=>{await db?.close();});


const img='data:image/webp;base64,AAAA', img2='data:image/png;base64,BBBB';
const lista=()=>rpc(master,'codex_gallery_list',cid) as Promise<{id:string;tipo:string;name:string;isDefault:boolean;image:string}[]>;
const padrao=()=>db.query<{tipo:string;image:string}>('select tipo,image from public.campaign_discovery_images where campaign_id=$1',[cid]).then(r=>r.rows);
it('só o mestre gerencia; jogador e anônimo não leem a galeria nem a tabela',async()=>{
 await expect(rpc(player,'codex_gallery_add',cid,'Carta','x',img,false)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(player,'codex_gallery_list',cid)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(null,'codex_gallery_list',cid)).rejects.toThrow(/permission denied/);
 await rpc(master,'codex_gallery_add',cid,'Carta','Lacre vermelho',img,false);
 await expect(como(player,()=>db.query('select * from public.campaign_image_gallery'))).rejects.toThrow(/permission denied/);
});
it('muitas imagens por tipo, nomes editáveis, um só padrão que vira o padrão do tipo',async()=>{
 const a=await rpc(master,'codex_gallery_add',cid,'Carta','Pergaminho',img2,true) as string;
 const b=await rpc(master,'codex_gallery_add',cid,'Carta','Papel velho',img,false) as string;
 expect((await lista()).filter(g=>g.tipo==='Carta')).toHaveLength(3);
 expect((await padrao())).toEqual([{tipo:'Carta',image:img2}]);
 await rpc(master,'codex_gallery_default',cid,'Carta',b);
 expect((await lista()).filter(g=>g.isDefault).map(g=>g.id)).toEqual([b]);
 expect(await padrao()).toEqual([{tipo:'Carta',image:img}]);
 await rpc(master,'codex_gallery_rename',cid,a,'Pergaminho claro');
 expect((await lista()).find(g=>g.id===a)!.name).toBe('Pergaminho claro');
 await expect(rpc(master,'codex_gallery_default',cid,'Mapa',b)).rejects.toThrow(/imagem_indisponivel/);   // imagem de outro tipo não vira padrão
 await rpc(master,'codex_gallery_remove',cid,b);   // excluir o padrão devolve o tipo à imagem original
 expect(await padrao()).toEqual([]);
 expect((await lista()).some(g=>g.id===b)).toBe(false);
});
it('imagem inválida é recusada',async()=>{
 await expect(rpc(master,'codex_gallery_add',cid,'Carta','x','http://exemplo.invalid/a.png',false)).rejects.toThrow();
 await expect(rpc(master,'codex_gallery_add',cid,'Tipo inventado','x',img,false)).rejects.toThrow();
});
