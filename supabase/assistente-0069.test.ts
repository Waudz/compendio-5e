// Migração 0069 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
// O conector inteiro (HTTP, Deno, PostgREST) é exercitado no laboratório: scripts/lab/assistente.mjs.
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
let db:PGlite,cid:string,outra:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002', other='00000000-0000-4000-8000-000000000003';
async function rpc(who:string|null,fn:string,...args:unknown[]){
 await db.exec(who?'set role authenticated':'set role anon');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return (await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r;}
 finally{await db.exec('reset role');}
}
const chamar=(chave:string,acao:string,args:object={})=>rpc(null,'assistant_call',chave,acao,JSON.stringify(args));
const ficha=[{k:'ac',l:'CA',v:'13'}];
const monstro=(id:string,nome:string)=>({definition:{id,nome}});
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4),($5,$6)',[master,'m@example.invalid',player,'p@example.invalid',other,'o@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 outra=await rpc(other,'create_campaign','Outra','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
});
afterAll(async()=>{await db?.close();});

it('só o mestre gera, lista e revoga chaves; o banco guarda só o hash',async()=>{
 await expect(rpc(player,'assistant_key_create',cid,'x')).rejects.toThrow(/sem_permissao/);
 await expect(rpc(master,'assistant_key_create',outra,'x')).rejects.toThrow(/sem_permissao/);
 const k=await rpc(master,'assistant_key_create',cid,'Claude') as string;
 expect(k).toMatch(/^cmp_[0-9a-f]{64}$/);
 const lista=await rpc(master,'assistant_keys',cid) as {prefixo:string}[];
 expect(lista).toHaveLength(1);expect(lista[0].prefixo).toBe(k.slice(0,10));
 expect(JSON.stringify((await db.query('select * from private_assistente.chaves')).rows)).not.toContain(k.slice(10));
 await expect(rpc(player,'assistant_keys',cid)).rejects.toThrow(/sem_permissao/);
});

it('a chave age como o mestre só na própria campanha, sem excluir nada e sem tocar no catálogo',async()=>{
 const k=await rpc(master,'assistant_key_create',cid,'Sessão') as string;
 expect(await chamar(k,'campanha')).toMatchObject({id:cid,nome:'Teste'});
 const def='custom-'+crypto.randomUUID();
 expect(await chamar(k,'salvar_criacao',{tipo:'monster',definitionId:def,versao:0,dados:monstro(def,'Ogro'),ficha})).toMatchObject({definitionId:def,versao:1});
 await expect(chamar(k,'salvar_criacao',{tipo:'monster',definitionId:'goblin',versao:0,dados:monstro('goblin','Goblin'),ficha})).rejects.toThrow(/so_criacoes_proprias/);
 await expect(chamar(k,'salvar_criacao',{tipo:'monster',definitionId:def,versao:0,dados:monstro(def,'Ogro 2'),ficha})).rejects.toThrow(/conflito_de_versao/);
 const npc=await chamar(k,'salvar_pagina',{versao:0,dados:{category:'npc',title:'Bartolomeu',description:[],fields:{occupation:'Taverneiro'},secret:'espião'}}) as {id:string;versao:number};
 expect(npc.versao).toBe(1);
 await expect(chamar(k,'salvar_pagina',{versao:0,dados:{category:'discovery',title:'X'}})).rejects.toThrow(/categoria_invalida/);
 expect(await chamar(k,'ler_pagina',{id:npc.id})).toMatchObject({titulo:'Bartolomeu',segredo:'espião',campos:{occupation:'Taverneiro'}});
 await expect(chamar(k,'remover',{id:npc.id})).rejects.toThrow(/acao_desconhecida/);
 const lista=await chamar(k,'listar') as {paginas:{titulo:string}[];criacoes:{nome:string}[]};
 expect(lista.paginas.map(p=>p.titulo)).toContain('Bartolomeu');expect(lista.criacoes.map(c=>c.nome)).toContain('Ogro');
 // a outra campanha continua invisível
 await rpc(other,'codex_save',outra,null,0,JSON.stringify({category:'npc',title:'Segredo da outra mesa'}));
 expect(JSON.stringify(await chamar(k,'listar'))).not.toContain('Segredo da outra mesa');
 expect(JSON.stringify(await chamar(k,'ler_pagina',{id:(await db.query<{id:string}>("select id from public.notes where title='Segredo da outra mesa'")).rows[0].id}))).toBe('null');
 // o jogador não vê o que o assistente criou
 expect(JSON.stringify(await rpc(player,'codex_list',cid))).not.toContain('Bartolomeu');
 expect((await db.query<{n:number}>('select count(*)::int n from private_assistente.registro')).rows[0].n).toBeGreaterThan(0);
});

it('chave falsa, revogada ou de quem deixou de ser mestre não funciona; a identidade não vaza para fora da chamada',async()=>{
 await expect(chamar('cmp_'+'0'.repeat(64),'campanha')).rejects.toThrow(/chave_invalida/);
 await expect(chamar('qualquer','campanha')).rejects.toThrow(/chave_invalida/);
 const k=await rpc(master,'assistant_key_create',cid,'Temporária') as string;
 const id=(await rpc(master,'assistant_keys',cid) as {id:string;nome:string}[]).find(c=>c.nome==='Temporária')!.id;
 await rpc(master,'assistant_key_revoke',cid,id);
 await expect(chamar(k,'campanha')).rejects.toThrow(/chave_invalida/);
 const k2=await rpc(master,'assistant_key_create',cid,'Ex-mestre') as string;
 // simula a perda do papel de mestre (os gatilhos do app impedem tirar o último mestre; aqui eles são suspensos)
 const papel=async(r:string)=>{await db.exec('set session_replication_role=replica');try{await db.query('update public.campaign_members set role=$3 where campaign_id=$1 and user_id=$2',[cid,master,r]);}finally{await db.exec('set session_replication_role=default');}};
 await papel('jogador');
 try{await expect(chamar(k2,'campanha')).rejects.toThrow(/chave_sem_mestre/);}
 finally{await papel('mestre');}
 // set_config(..., true) vale só para a transação da chamada
 const k3=await rpc(master,'assistant_key_create',cid,'Escopo');
 await db.query("select set_config('request.jwt.claim.sub','',false)");
 await db.exec('begin');await db.exec('set local role anon');
 await db.query("select public.assistant_call($1,'campanha','{}')",[k3]);
 await db.exec('commit');
 expect((await db.query<{u:string|null}>('select auth.uid()::text u')).rows[0].u).toBeNull();
});

it('limite de 5 chaves ativas por campanha',async()=>{
 const ativas=(await rpc(master,'assistant_keys',cid) as unknown[]).length;
 for(let i=ativas;i<5;i++)await rpc(master,'assistant_key_create',cid,'k'+i);
 await expect(rpc(master,'assistant_key_create',cid,'demais')).rejects.toThrow(/limite_de_chaves/);
});
