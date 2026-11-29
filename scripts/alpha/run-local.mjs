import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {localOrigin, route} from './local-only.mjs';
assert.equal(process.env.ALPHA_LOCAL_TESTS, '1', 'Explicit local test mode required');
const config = JSON.parse(await readFile(process.env.ALPHA_STATUS_FILE, 'utf8'));
const origin = localOrigin(config.API_URL);
assert.ok(config.ANON_KEY && config.SERVICE_ROLE_KEY, 'Local CLI credentials required');
let assertions = 0;
let checkpoint = 'synthetic account setup';
const checks = [];
async function check(name, fn) {
  checkpoint = name;
  await fn(); assertions++; checks.push(name); console.log(`PASS ${name}`);
}
async function api(path, {token, method = 'GET', body, admin = false} = {}) {
  route(path);
  assert.ok(!admin || path === '/auth/v1/admin/users', 'Admin key only provisions synthetic users');
  const key = admin ? config.SERVICE_ROLE_KEY : config.ANON_KEY;
  const response = await fetch(origin + path, {method, redirect: 'error', signal: AbortSignal.timeout(15000), headers: {
    apikey: key, Authorization: `Bearer ${token || key}`, 'Content-Type': 'application/json', Prefer: 'return=representation',
  }, body: body === undefined ? undefined : JSON.stringify(body)});
  const text = await response.text();
  let data; try { data = JSON.parse(text); } catch { data = null; }
  return {status: response.status, ok: response.ok, data};
}
async function ok(path, options) { const r = await api(path, options); assert.ok(r.ok, `API ${path.split('?')[0]} status ${r.status}`); return r.data; }
async function rpc(name, token, body) { return ok('/rest/v1/rpc/' + name, {token, method: 'POST', body}); }
const suffix = randomUUID();
const password = randomUUID() + '!aA7';
async function user(label) {
  const email = `${label}-${suffix}@example.test`;
  await ok('/auth/v1/admin/users', {admin: true, method: 'POST', body: {email, password, email_confirm: true}});
  const session = await ok('/auth/v1/token?grant_type=password', {method: 'POST', body: {email, password}});
  return {...session, email};
}
try {
  const master = await user('master'), player = await user('player'), secondPlayer = await user('player-two'), other = await user('other-master');
  const m = master.access_token, p = player.access_token, o = other.access_token;
  await check('public signup creates no campaign membership', async () => {
    const r = await ok('/auth/v1/signup', {method: 'POST', body: {email: `new-${suffix}@example.test`, password}});
    assert.ok(r.user?.id && r.access_token, 'Local signup returns a session (email confirmation tested in UI)');
    const memberships = await ok(`/rest/v1/campaign_members?user_id=eq.${r.user.id}`, {token:r.access_token});
    assert.deepEqual(memberships, []);
  });
  await check('profiles allow own name changes and reject another account', async () => {
    const path = id => `/rest/v1/profiles?id=eq.${id}&select=display_name`;
    const changed = await ok(path(player.user.id), {token:p, method:'PATCH', body:{display_name:'Player renamed'}});
    assert.equal(changed[0].display_name, 'Player renamed');
    const denied = await api(path(master.user.id), {token:p, method:'PATCH', body:{display_name:'Intruder'}});
    assert.ok(!denied.ok || denied.data.length === 0);
    assert.notEqual((await ok(path(master.user.id), {token:m}))[0].display_name, 'Intruder');
  });
  const a = await rpc('create_campaign', m, {p_name: 'Isolated A'});
  const b = await rpc('create_campaign', o, {p_name: 'Isolated B'});
  const code = await rpc('create_invite', m, {p_campaign_id: a});
  await check('invite assigns player role and campaigns remain isolated', async () => {
    assert.equal(await rpc('join_campaign', p, {p_code: code}), a);
    assert.equal(await rpc('join_campaign', secondPlayer.access_token, {p_code: code}), a);
    const memberships = await ok(`/rest/v1/campaign_members?campaign_id=eq.${a}`, {token: p});
    assert.equal(memberships.find(x => x.user_id === player.user.id).role, 'jogador');
    assert.deepEqual(await ok(`/rest/v1/campaigns?id=eq.${b}`, {token: p}), []);
    const promote = await api('/rest/v1/rpc/set_member_role', {token: p, method: 'POST', body: {p_campaign_id: a, p_user_id: player.user.id, p_role: 'mestre'}});
    assert.equal(promote.ok, false);
  });
  const codexVersion = async (id) => (await rpc('codex_list',m,{p_campaign:a})).find(x=>x.id===id).version;
  const reveal = async (id, revealed, visible = true, links = {}) =>
    api('/rest/v1/rpc/codex_reveal',{token:m,method:'POST',body:{p_campaign:a,p_entry:id,p_version:await codexVersion(id),p_visible:visible,p_revealed:revealed,p_links:links}});
  await check('codex: REST/JWT field projection, links, mutation denial, private notes and notifications', async () => {
    const data = {category:'item',systemId:'dnd5e-2014',definitionId:'dagger',title:'Goblin de teste',
      description:[{type:'paragraph',content:[{type:'text',text:'Texto autorizado'}]}],secret:'DO NOT PROJECT',fields:{nickname:'Alcunha'},
      sheet:[{k:'ac',l:'CA',v:'15'},{k:'vulnerabilities',l:'Vulnerabilidades',v:'fogo'}]};
    const id = await rpc('codex_save',m,{p_campaign:a,p_entry:null,p_version:0,p_data:data});
    const list=()=>rpc('codex_list',p,{p_campaign:a});
    assert.equal((await list()).some(x=>x.id===id),false);
    assert.equal((await reveal(id,['nickname','sheet:vulnerabilities'])).ok,true);
    let projection=(await list()).find(x=>x.id===id);
    assert.equal(projection.title,'Alcunha');assert.deepEqual(projection.sheet,[data.sheet[1]]);
    for(const key of ['secret','description','definitionId','revealed','imagePath'])assert.equal(key in projection,false,key);
    assert.equal(JSON.stringify(projection).includes('Goblin'),false);
    assert.deepEqual(await ok(`/rest/v1/notes?id=eq.${id}`,{token:p}),[]);
    assert.deepEqual(await ok(`/rest/v1/campaign_codex?id=eq.${id}`,{token:p}),[]);
    const other = await rpc('codex_save',m,{p_campaign:a,p_entry:null,p_version:0,p_data:{category:'location',title:'Local secreto'}});
    const link = await rpc('codex_link',m,{p_campaign:a,p_source:id,p_target:other,p_kind:'located',p_relation:'Localizado em',p_inverse:'Contém',p_revealed:false});
    assert.equal((await reveal(other,['name'])).ok,true);
    assert.deepEqual(await rpc('codex_links_for',p,{p_campaign:a,p_entry:id}),[]);
    assert.deepEqual(await rpc('codex_links_for',p,{p_campaign:a,p_entry:other}),[]);
    assert.deepEqual(await ok('/rest/v1/codex_links?select=id',{token:p}),[]);
    assert.equal((await reveal(id,['nickname'],true,{[link]:true})).ok,true);
    assert.equal((await rpc('codex_links_for',p,{p_campaign:a,p_entry:other}))[0].relation,'Contém');
    for(const token of [p,o]) {
      for (const [fn, body] of [['codex_save',{p_campaign:a,p_entry:id,p_version:1,p_data:data}],['codex_reveal',{p_campaign:a,p_entry:id,p_version:1,p_visible:true,p_revealed:['name']}],['codex_preview',{p_campaign:a,p_entry:id}],['codex_remove',{p_campaign:a,p_entry:id,p_version:1}],['codex_definition_save',{p_campaign:a,p_kind:'item',p_definition_id:'club',p_version:0,p_base_id:null,p_data:{definition:{id:'club',nome:'x'}},p_sheet:[]}]])
        assert.equal((await api('/rest/v1/rpc/'+fn,{token,method:'POST',body})).ok,false,fn);
    }
    assert.equal((await api('/rest/v1/rpc/codex_list',{token:o,method:'POST',body:{p_campaign:a}})).ok,false);
    assert.equal((await api('/rest/v1/rpc/codex_list',{method:'POST',body:{p_campaign:a}})).ok,false);
    const notices=()=>ok(`/rest/v1/codex_notifications?entry_id=eq.${id}`,{token:p});
    // Leitura por IDs congelados: outro destinatário continua protegido por RLS.
    const pending=await notices(), ownIds=pending.filter(n=>!n.read_at).map(n=>n.id);
    assert.ok(ownIds.length>0);
    const otherNotices=await ok(`/rest/v1/codex_notifications?entry_id=eq.${id}`,{token:secondPlayer.access_token});
    assert.ok(otherNotices.some(n=>!n.read_at));
    await ok(`/rest/v1/codex_notifications?id=in.(${[...ownIds,...otherNotices.map(n=>n.id)].join(',')})`,{token:p,method:'PATCH',body:{read_at:new Date().toISOString()}});
    assert.ok((await notices()).filter(n=>ownIds.includes(n.id)).every(n=>n.read_at));
    assert.ok((await ok(`/rest/v1/codex_notifications?entry_id=eq.${id}`,{token:secondPlayer.access_token})).every(n=>!n.read_at));
    const freshSession=await ok('/auth/v1/token?grant_type=password',{method:'POST',body:{email:player.email,password}});
    assert.ok((await ok(`/rest/v1/codex_notifications?entry_id=eq.${id}`,{token:freshSession.access_token})).filter(n=>ownIds.includes(n.id)).every(n=>n.read_at));
    const before=(await notices()).length;
    await rpc('codex_save',m,{p_campaign:a,p_entry:id,p_version:await codexVersion(id),p_data:{...data,title:'Texto corrigido'}});
    assert.equal((await notices()).length,before);
    const secondSession=await ok('/auth/v1/token?grant_type=password',{method:'POST',body:{email:player.email,password}});
    assert.deepEqual(await rpc('codex_list',secondSession.access_token,{p_campaign:a}),await list());
    assert.equal((await api('/rest/v1/rpc/codex_save',{token:m,method:'POST',body:{p_campaign:a,p_entry:id,p_version:2,p_data:data}})).ok,false);
    assert.equal((await api(`/rest/v1/notes?id=eq.${id}`,{token:m,method:'PATCH',body:{visibility:'campaign'}})).ok,false);
    await rpc('codex_definition_save',m,{p_campaign:a,p_kind:'item',p_definition_id:'club',p_version:0,p_base_id:null,p_data:{definition:{id:'club',nome:'Clava da mesa'}},p_sheet:[]});
    assert.equal((await ok(`/rest/v1/campaign_definitions?campaign_id=eq.${a}`,{token:m})).length,1);
    for(const token of [p,o]) assert.deepEqual(await ok(`/rest/v1/campaign_definitions?campaign_id=eq.${a}`,{token}),[]);
    await rpc('codex_remove',m,{p_campaign:a,p_entry:id,p_version:await codexVersion(id)});
    assert.equal((await list()).some(x=>x.id===id),false);
    assert.deepEqual(await notices(),[]);
  });
  await check('codex bestiary (0020): no creature statistics or definition reach the player at any level; NPC sheet link is master-only', async () => {
    const definitionId = 'custom-creature-' + randomUUID();
    await rpc('codex_definition_save',m,{p_campaign:a,p_kind:'monster',p_definition_id:definitionId,p_version:0,p_base_id:null,p_data:{definition:{id:definitionId,nome:'TRUE-CREATURE'}},p_sheet:[]});
    const data = {category:'monster',systemId:'dnd5e-2014',definitionId,title:'Troll',fields:{habitat:'Swamps'},sheet:[{k:'hp',l:'PV',v:'STAT-VALUE'}]};
    const id = await rpc('codex_save',m,{p_campaign:a,p_entry:null,p_version:0,p_data:data});
    assert.equal((await reveal(id,['name','habitat','sheet','sheet:hp'])).ok,true);
    const views = [await rpc('codex_list',p,{p_campaign:a}), await rpc('codex_definitions_for',p,{p_campaign:a})];
    assert.equal(/STAT-VALUE|TRUE-CREATURE|custom-creature/.test(JSON.stringify(views)),false);
    assert.equal(views[0].find(x=>x.id===id).fields.habitat,'Swamps');
    const npc = await rpc('codex_save',m,{p_campaign:a,p_entry:null,p_version:0,p_data:{category:'npc',title:'Guard'}});
    const body = {p_campaign:a,p_entry:npc,p_version:1,p_definition_id:definitionId};
    for (const token of [p,o]) assert.equal((await api('/rest/v1/rpc/codex_set_combat_sheet',{token,method:'POST',body})).ok,false);
    assert.equal((await api('/rest/v1/rpc/codex_set_combat_sheet',{token:m,method:'POST',body})).ok,true);
    assert.equal((await reveal(npc,['name'])).ok,true);
    assert.equal(JSON.stringify(await rpc('codex_list',p,{p_campaign:a})).includes('custom-creature'),false);
    for (const entry of [id,npc]) await rpc('codex_remove',m,{p_campaign:a,p_entry:entry,p_version:await codexVersion(entry)});
  });
  await check('NPC character sheet (0022): real embed marks it, only the master reads or writes it, the page stays private', async () => {
    const npc = await rpc('codex_save',m,{p_campaign:a,p_entry:null,p_version:0,p_data:{category:'npc',title:'Sheeted NPC',secret:'NPC-SECRET'}});
    const draft = {id:npc,name:'Sheeted NPC',level:3,classId:'fighter',inventory:[]};
    const set = async (p_nova, extra = {}) => ({p_campaign:a,p_entry:npc,p_version:await codexVersion(npc),p_nova,p_operation:randomUUID(),...extra});
    const body = await set({tipo:'personagem',draft});
    for (const token of [p,o]) assert.equal((await api('/rest/v1/rpc/codex_npc_sheet_set',{token,method:'POST',body})).ok,false);
    await rpc('codex_npc_sheet_set',m,body);
    // a mesma seleção do aplicativo (fichas.listar): o vínculo composto desambigua o embed
    // codificada: o validador de rotas do teste não aceita ':', '>' nem '!' soltos
    const select = encodeURIComponent('character_id,owner_id,revision,nome:draft->>name,nota:notes!character_sheets_nota_campanha_fk(kind)').replace(/!/g,'%21');
    const rows = await ok(`/rest/v1/character_sheets?campaign_id=eq.${a}&select=${select}`,{token:m});
    assert.equal(rows.find(x=>x.character_id===npc)?.nota?.kind,'npc');
    assert.deepEqual(await ok(`/rest/v1/character_sheets?character_id=eq.${npc}`,{token:p}),[]);
    assert.equal((await ok(`/rest/v1/character_sheets?campaign_id=eq.${a}&select=${select}`,{token:p})).some(x=>x.character_id===npc),false);
    assert.equal((await reveal(npc,['name'])).ok,true);
    assert.equal(/characterSheet|NPC-SECRET|fighter/.test(JSON.stringify(await rpc('codex_list',p,{p_campaign:a}))),false);
    assert.equal((await rpc('codex_list',m,{p_campaign:a})).find(x=>x.id===npc).characterSheet,true);
    await rpc('save_guided_character',m,{p_id:npc,p_expected_revision:1,p_draft:{...draft,name:'Renamed sheet',_protocolo:2}});
    assert.equal((await rpc('codex_list',m,{p_campaign:a})).find(x=>x.id===npc).secret,'NPC-SECRET');
    assert.equal((await api('/rest/v1/rpc/codex_remove',{token:m,method:'POST',body:{p_campaign:a,p_entry:npc,p_version:await codexVersion(npc)}})).ok,false);
    // substituir exige confirmação e revisão; a cópia privada não aparece pela API para ninguém
    const creature = {tipo:'criatura',base:'bandit',definicao:{id:'custom-npc-'+npc,nome:'OWN-CREATURE'},secoes:[]};
    assert.equal((await api('/rest/v1/rpc/codex_npc_sheet_set',{token:m,method:'POST',body:await set(creature)})).ok,false);
    await rpc('codex_npc_sheet_set',m,await set(creature,{p_confirm:'remover-ficha',p_revision:2}));
    assert.deepEqual(await ok(`/rest/v1/character_sheets?character_id=eq.${npc}`,{token:m}),[]);
    assert.equal(/OWN-CREATURE|custom-npc/.test(JSON.stringify([await rpc('codex_list',p,{p_campaign:a}),await rpc('codex_definitions_for',p,{p_campaign:a})])),false);
    for (const token of [m,p]) assert.equal((await api('/rest/v1/npc_ficha_eventos',{token})).ok,false);
    await rpc('codex_npc_sheet_set',m,await set(null,{p_confirm:'remover-ficha'}));
    await rpc('codex_remove',m,{p_campaign:a,p_entry:npc,p_version:await codexVersion(npc)});
  });
  await check('codex Storage: real upload, replacement, read boundary and denied writes',async()=>{
    const data={category:'monster',systemId:'dnd5e-2014',definitionId:'storage-test',title:'Storage isolado'};
    const id=await rpc('codex_save',m,{p_campaign:a,p_entry:null,p_version:0,p_data:data});
    const path=`${a}/${id}/${randomUUID()}`,next=`${a}/${id}/${randomUUID()}`;
    const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==','base64');
    async function object(name,token,method='GET',mime='image/png'){
      const path='/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'codex-assets'+(method==='DELETE'?'':'/'+name);
      route(path);return fetch(origin+path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:config.ANON_KEY,Authorization:`Bearer ${token}`,'Content-Type':method==='DELETE'?'application/json':mime},body:method==='POST'?pixel:method==='DELETE'?JSON.stringify({prefixes:[name]}):undefined});
    }
    assert.equal((await object(path,m,'POST')).ok,true);
    await rpc('codex_save',m,{p_campaign:a,p_entry:id,p_version:1,p_data:{...data,imagePath:path}});
    assert.equal((await reveal(id,['name'])).ok,true);
    assert.equal((await object(path,p)).ok,false);assert.equal((await object(path,config.ANON_KEY)).ok,false);
    for(const token of[p,o])assert.equal((await object(next,token,'POST')).ok,false);
    assert.equal((await object(next,m,'POST','text/html')).ok,false);
    assert.equal((await rpc('codex_list',m,{p_campaign:a})).find(x=>x.id===id).imagePath,path);
    assert.equal((await reveal(id,['name','image'])).ok,true);
    assert.equal((await object(path,p)).ok,true);assert.equal((await object(path,o)).ok,false);
    assert.equal((await object(next,m,'POST')).ok,true);
    const failedPointer=await api('/rest/v1/rpc/codex_save',{token:m,method:'POST',body:{p_campaign:a,p_entry:id,p_version:2,p_data:{...data,imagePath:next}}});
    assert.equal(failedPointer.ok,false);assert.equal((await object(path,p)).ok,true);assert.equal((await object(next,p)).ok,false);
    await rpc('codex_save',m,{p_campaign:a,p_entry:id,p_version:await codexVersion(id),p_data:{...data,imagePath:next}});
    assert.equal((await object(path,p)).ok,false);assert.equal((await object(path,config.ANON_KEY)).ok,false);assert.equal((await object(next,p)).ok,true);
    await object(next,p,'DELETE');assert.equal((await object(next,m)).ok,true);
    await rpc('codex_save',m,{p_campaign:a,p_entry:id,p_version:await codexVersion(id),p_data:data});
    assert.equal((await object(next,p)).ok,false);assert.equal((await object(next,m,'DELETE')).ok,true);
    await rpc('codex_remove',m,{p_campaign:a,p_entry:id,p_version:await codexVersion(id)});
  });
  await check('cover framing (0012): master saves, members read, player cannot write, invalid rejected', async () => {
    const framing = {zoom: 1.5, x: 20, y: 80};
    await ok(`/rest/v1/campaigns?id=eq.${a}`, {token: m, method: 'PATCH', body: {cover_framing: framing}});
    assert.deepEqual((await ok(`/rest/v1/campaigns?id=eq.${a}&select=cover_framing`, {token: p}))[0].cover_framing, framing);
    const denied = await api(`/rest/v1/campaigns?id=eq.${a}`, {token: p, method: 'PATCH', body: {cover_framing: {zoom: 3, x: 0, y: 0}}});
    assert.ok(!denied.ok || denied.data.length === 0, 'player must not update framing');
    assert.equal((await api(`/rest/v1/campaigns?id=eq.${a}`, {token: m, method: 'PATCH', body: {cover_framing: {zoom: 9, x: 0, y: 0}}})).ok, false);
    assert.deepEqual((await ok(`/rest/v1/campaigns?id=eq.${a}&select=cover_framing`, {token: m}))[0].cover_framing, framing);
  });
  const [note] = await ok('/rest/v1/notes', {token: p, method: 'POST', body: {campaign_id: a, title: 'Private fixture'}});
  await check('private notes hidden even from master; sharing explicit; foreign campaign hidden', async () => {
    assert.equal(note.visibility, 'private');
    assert.deepEqual(await ok(`/rest/v1/notes?id=eq.${note.id}`, {token: m}), []);
    assert.deepEqual(await ok(`/rest/v1/notes?id=eq.${note.id}`, {token: secondPlayer.access_token}), []);
    await ok(`/rest/v1/notes?id=eq.${note.id}&version=eq.${note.version}`, {token: p, method: 'PATCH', body: {visibility: 'campaign'}});
    assert.equal((await ok(`/rest/v1/notes?id=eq.${note.id}`, {token: m})).length, 1);
    assert.deepEqual(await ok(`/rest/v1/notes?id=eq.${note.id}`, {token: o}), []);
    assert.deepEqual(await ok(`/rest/v1/notes?id=eq.${note.id}&version=eq.${note.version}`, {token: p, method: 'PATCH', body: {title: 'stale'}}), []);
  });
  const draft = {nome: 'Fixture', inventario: [{id: 'fixture-item', quantidade: 2}]};
  const [character] = await rpc('create_guided_character', p, {p_campaign_id: a, p_title: 'Fixture', p_meta: {}, p_publish: false, p_draft: draft});
  await check('campaign items: grant, unidentified token without true identity over REST/JWT, identify', async () => {
    await rpc('codex_definition_save',m,{p_campaign:a,p_kind:'item',p_definition_id:'custom-secret-key',p_version:0,p_base_id:null,p_data:{definition:{id:'custom-secret-key',nome:'TRUE-NAME'},descricao:'TRUE-EFFECT'},p_sheet:[]});
    const [hero] = await rpc('create_guided_character', p, {p_campaign_id: a, p_title: 'Items', p_meta: {}, p_publish: false, p_draft: {name: 'Items', level: 1, inventory: []}});
    const grant = {p_campaign:a,p_character:hero.character_id,p_definition_id:'custom-secret-key',p_quantity:1,p_mask:{nome:'Odd key'},p_operation:randomUUID()};
    for (const token of [p, o]) assert.equal((await api('/rest/v1/rpc/codex_grant_item',{token,method:'POST',body:grant})).ok,false);
    await rpc('codex_grant_item', m, grant);
    const view = async () => [await ok(`/rest/v1/character_sheets?character_id=eq.${hero.character_id}`,{token:p}), await rpc('codex_definitions_for',p,{p_campaign:a}), await rpc('codex_list',p,{p_campaign:a})];
    const before = await view(), unid = before[0][0].draft.inventory[0].itemId;
    assert.match(unid, /^unid-[0-9a-f]{32}$/);
    assert.equal(/custom-secret-key|TRUE-NAME|TRUE-EFFECT|identifiesAs/.test(JSON.stringify(before)), false);
    assert.equal((await api('/rest/v1/rpc/codex_definitions_for',{token:o,method:'POST',body:{p_campaign:a}})).ok,false);
    assert.equal((await api('/rest/v1/rpc/codex_identify_item',{token:p,method:'POST',body:{p_campaign:a,p_token:unid}})).ok,false);
    await rpc('codex_identify_item', m, {p_campaign:a,p_token:unid});
    const after = await view();
    assert.equal(after[0][0].draft.inventory[0].itemId, 'custom-secret-key');
    assert.ok(after[1].some(d => d.definitionId === 'custom-secret-key'));
  });
  await check('character and inventory survive remote reload; second session cannot overwrite stale revision', async () => {
    checkpoint = 'second session login';
    const second = await ok('/auth/v1/token?grant_type=password', {method: 'POST', body: {email: player.email, password}});
    checkpoint = 'second session sheet reload';
    const [sheet] = await ok(`/rest/v1/character_sheets?character_id=eq.${character.character_id}`, {token: second.access_token});
    checkpoint = 'inventory reload assertion';
    assert.deepEqual(sheet.draft.inventario, draft.inventario);
    checkpoint = 'first session save';
    await rpc('save_guided_character', p, {p_id: character.character_id, p_expected_revision: character.revision, p_draft: {...draft, nome: 'Updated'}});
    checkpoint = 'second session stale save';
    const stale = await api('/rest/v1/rpc/save_guided_character', {token: second.access_token, method: 'POST', body: {p_id: character.character_id, p_expected_revision: character.revision, p_draft: draft}});
    checkpoint = 'stale revision HTTP status';
    console.log(`INFO stale revision response: HTTP ${stale.status}, SQLSTATE ${/^[A-Z0-9]{4,6}$/.test(stale.data?.code ?? '') ? stale.data.code : 'unknown'}`);
    assert.ok(stale.status === 409 || (stale.status === 500 && stale.data?.code === '40001'), 'Stale revision must fail with a recognized concurrency conflict');
    if (stale.status === 500) console.log('WARN stale revision is rejected with HTTP 500/SQLSTATE 40001; normalize to HTTP 409 before Beta');
    checkpoint = 'foreign campaign sheet isolation';
    assert.deepEqual(await ok(`/rest/v1/character_sheets?character_id=eq.${character.character_id}`, {token: o}), []);
    checkpoint = 'master sees updated character';
    assert.equal((await ok(`/rest/v1/character_sheets?character_id=eq.${character.character_id}`, {token: m}))[0].draft.nome, 'Updated');
  });
  await check('sheet rules (0013): campaign coins are master-only, restricted items and grants are refused for players, presentation is automatic', async () => {
    checkpoint = 'sheet rules (0013) assertion 1';
    await ok(`/rest/v1/campaigns?id=eq.${a}`, {token: m, method: 'PATCH', body: {enabled_coins: ['cp', 'sp', 'gp']}});
    checkpoint = 'sheet rules (0013) assertion 2';
    assert.deepEqual((await ok(`/rest/v1/campaigns?id=eq.${a}&select=enabled_coins`, {token: p}))[0].enabled_coins, ['cp', 'sp', 'gp']);
    checkpoint = 'sheet rules (0013) assertion 3';
    const denied = await api(`/rest/v1/campaigns?id=eq.${a}`, {token: p, method: 'PATCH', body: {enabled_coins: ['pp']}});
    checkpoint = 'sheet rules (0013) assertion 4';
    assert.ok(!denied.ok || denied.data.length === 0, 'player must not change coins');
    const item = (itemId, quantity) => ({id: itemId, itemId, quantity, equipped: false, origin: 'acquired'});
    const sheetOf = async token => (await ok(`/rest/v1/character_sheets?character_id=eq.${character.character_id}`, {token}))[0];
    const save = async (token, patch) => { const cur = await sheetOf(token); return api('/rest/v1/rpc/save_guided_character', {token, method: 'POST', body: {p_id: character.character_id, p_expected_revision: cur.revision, p_draft: {...cur.draft, ...patch, _protocolo: 2}}}); };
    checkpoint = 'sheet rules (0013) assertion 5';
    assert.ok((await save(p, {inventory: [item('longsword', 1)]})).ok, 'player can add mundane equipment');
    assert.equal((await save(p, {inventory: [item('potion-of-healing-common', 1)]})).ok, false, '0027: common healing potion requires master grant');
    assert.equal((await save(p, {inventory: [item('potion-of-climbing', 1)]})).ok, false, '0027: climbing potion requires master grant');
    checkpoint = 'sheet rules (0013) assertion 6';
    assert.equal((await save(p, {inventory: [item('potion-of-healing-greater', 1)]})).ok, false);
    checkpoint = 'sheet rules (0013) assertion 7';
    assert.equal((await save(p, {inventory: [item('potion-of-healing-greater', 7), {...item('potion-of-healing-greater', -7), id: 'offset'}]})).ok, false, 'offsetting quantities must be refused');
    checkpoint = 'sheet rules (0013) assertion 8';
    await ok(`/rest/v1/notes?id=eq.${character.character_id}`, {token: p, method: 'PATCH', body: {meta: {guiado: true, identidadePublica: {settings: {imageUrl: null, title: 'OLD-SECRET', name: {mode: 'real'}, surname: {mode: 'hidden', customValue: 'HIDDEN-SECRET'}, race: {mode: 'hidden'}, characterClass: {mode: 'hidden'}, description: ''}, card: {imageUrl: null, title: '', name: null, surname: null, race: null, characterClass: null, description: ''}}}}});
    checkpoint = 'sheet rules (0013) assertion 9';
    assert.ok(!/OLD-SECRET|HIDDEN-SECRET/.test(JSON.stringify(await ok(`/rest/v1/notes?id=eq.${character.character_id}`, {token: m}))), 'hidden text must never be stored in the campaign-readable row');
    checkpoint = 'sheet rules (0013) assertion 10';
    assert.equal((await save(p, {play: {concedidos: [{id: 'g', tipo: 'talento', nome: 'X', origem: 'Y'}]}})).ok, false);
    checkpoint = 'sheet rules (0013) assertion 11';
    assert.ok((await save(m, {inventory: [item('potion-of-healing-greater', 1)], name: 'Renamed by master', level: 4})).ok);
    checkpoint = 'sheet rules (0013) assertion 12';
    const [shown] = await ok(`/rest/v1/notes?id=eq.${character.character_id}`, {token: p});
    checkpoint = 'sheet rules (0013) assertion 13';
    assert.equal(shown.visibility, 'campaign');
    checkpoint = 'sheet rules (0013) assertion 14';
    assert.equal(shown.meta.identidadePublica.card.name, 'Renamed by master');
    checkpoint = 'sheet rules (0013) assertion 15';
    assert.equal(shown.meta.identidadePublica.card.level, '4');
    checkpoint = 'sheet rules (0013) assertion 16';
    assert.ok(!JSON.stringify(shown).includes('potion-of-healing'));
    checkpoint = 'sheet rules (0013) assertion 17';
    assert.deepEqual(await ok(`/rest/v1/notes?id=eq.${character.character_id}`, {token: o}), []);
  });
  const state = {combatentes: [{id: 'fixture-enemy', nome: 'Fixture', lado: 'inimigo', iniciativa: 12, pvMax: 20, pv: 20}], turno: 'fixture-enemy', rodada: 1};
  await ok('/rest/v1/campaign_combats', {token: m, method: 'POST', body: {campaign_id: a, state}});
  await check('combat hidden via direct API from player, foreign master and anonymous', async () => {
    for (const token of [p, o, undefined]) {
      const r = await api(`/rest/v1/campaign_combats?campaign_id=eq.${a}`, {token});
      assert.ok(r.ok ? r.data.length === 0 : [401, 403].includes(r.status));
      const write = await api('/rest/v1/campaign_combats', {token, method: 'POST', body: {campaign_id: a, state}});
      assert.ok([401, 403].includes(write.status), 'Unauthorized combat insert must be rejected by permission checks');
      const update = await api(`/rest/v1/campaign_combats?campaign_id=eq.${a}&version=eq.1`, {token, method: 'PATCH', body: {state, version: 2}});
      assert.ok(update.ok ? update.data.length === 0 : [401, 403].includes(update.status));
    }
    const write = await api(`/rest/v1/campaign_combats?campaign_id=eq.${a}&version=eq.1`, {token: o, method: 'PATCH', body: {state, version: 2}});
    assert.ok(write.ok ? write.data.length === 0 : write.status === 403);
  });
  await check('combat compare-and-swap preserves winning update across sessions', async () => {
    const path = `/rest/v1/campaign_combats?campaign_id=eq.${a}&version=eq.1`;
    const results = await Promise.all([2, 3].map(rodada => ok(path, {token: m, method: 'PATCH', body: {state: {...state, rodada, combatentes: [{...state.combatentes[0], pv: rodada}]}, version: 2}})));
    assert.deepEqual(results.map(x => x.length).sort(), [0, 1]);
    const [saved] = await ok(`/rest/v1/campaign_combats?campaign_id=eq.${a}`, {token: m});
    assert.equal(saved.version, 2);
    assert.equal(saved.state.rodada, results.find(x => x.length)[0].state.rodada);
    assert.equal(saved.state.combatentes[0].pv, saved.state.rodada);
    assert.equal(saved.state.turno, 'fixture-enemy');
  });
  const encontros = {encontros: [{id: 'e1', nome: 'Emboscada', participantes: [{id: 'p1', nome: 'Goblin', quantidade: 2, pv: 7, ref: {tipo: 'monstro', id: 'goblin'}}]}]};
  await check('encounters: master saves and reloads; player, foreign master and anonymous see nothing and cannot write; nobody deletes via API', async () => {
    await ok('/rest/v1/campaign_encounters', {token: m, method: 'POST', body: {campaign_id: a, state: encontros}});
    assert.deepEqual((await ok(`/rest/v1/campaign_encounters?campaign_id=eq.${a}`, {token: m}))[0].state, encontros);
    for (const token of [p, o, undefined]) {
      const r = await api(`/rest/v1/campaign_encounters?campaign_id=eq.${a}`, {token});
      assert.ok(r.ok ? r.data.length === 0 : [401, 403].includes(r.status));
      const w = await api(`/rest/v1/campaign_encounters?campaign_id=eq.${a}&version=eq.1`, {token, method: 'PATCH', body: {state: {encontros: []}, version: 2}});
      assert.ok(w.ok ? w.data.length === 0 : [401, 403].includes(w.status));
    }
    const del = await api(`/rest/v1/campaign_encounters?campaign_id=eq.${a}`, {token: m, method: 'DELETE'});
    assert.ok([401, 403].includes(del.status), 'Data API must not delete encounters');
    const invalid = await api(`/rest/v1/campaign_encounters?campaign_id=eq.${a}&version=eq.1`, {token: m, method: 'PATCH', body: {state: {encontros: [{id: 'x', nome: ' ', participantes: []}]}, version: 2}});
    assert.equal(invalid.ok, false);
    assert.equal((await ok(`/rest/v1/campaign_encounters?campaign_id=eq.${a}`, {token: m}))[0].version, 1);
  });
  await check('combat finalization removes only the active combat; encounters survive; a new combat starts at version 1', async () => {
    const cur = await ok(`/rest/v1/campaign_combats?campaign_id=eq.${a}`, {token: m});
    const stale = await api(`/rest/v1/campaign_combats?campaign_id=eq.${a}&version=eq.${cur[0].version + 5}`, {token: m, method: 'DELETE', });
    assert.ok(stale.ok ? stale.data.length === 0 : false, 'Stale finalize must delete nothing');
    for (const token of [p, o]) { const r = await api(`/rest/v1/campaign_combats?campaign_id=eq.${a}&version=eq.${cur[0].version}`, {token, method: 'DELETE'}); assert.ok(r.ok ? r.data.length === 0 : [401, 403].includes(r.status)); }
    assert.equal((await ok(`/rest/v1/campaign_combats?campaign_id=eq.${a}&version=eq.${cur[0].version}`, {token: m, method: 'DELETE'})).length, 1);
    assert.deepEqual(await ok(`/rest/v1/campaign_combats?campaign_id=eq.${a}`, {token: m}), []);
    assert.equal((await ok(`/rest/v1/campaign_encounters?campaign_id=eq.${a}`, {token: m})).length, 1);
    assert.equal((await ok('/rest/v1/campaign_combats', {token: m, method: 'POST', body: {campaign_id: a, state}}))[0].version, 1);
  });
  await check('combat status reaches the player sheet through the authorized flow only', async () => {
    const id = character.character_id;
    assert.ok(await rpc('set_combat_status', m, {p_character_id: id, p_current_hp: 7, p_max_hp: 12, p_conditions: ['Caído']}));
    const mine = await ok(`/rest/v1/character_combat_status?character_id=eq.${id}`, {token: p});
    assert.equal(mine.length, 1); assert.deepEqual(Object.keys(mine[0]).sort(), ['campaign_id', 'character_id', 'conditions', 'current_hp', 'max_hp', 'updated_at', 'version']);
    assert.equal(mine[0].current_hp, 7); assert.deepEqual(mine[0].conditions, ['Caído']);
    assert.deepEqual(await ok(`/rest/v1/campaign_combats?campaign_id=eq.${a}`, {token: p}), []);   // o jogador continua sem ver o combate
    for (const token of [o, undefined]) { const r = await api(`/rest/v1/character_combat_status?character_id=eq.${id}`, {token}); assert.ok(r.ok ? r.data.length === 0 : [401, 403].includes(r.status)); }
    for (const token of [p, o]) { const r = await api('/rest/v1/rpc/set_combat_status', {token, method: 'POST', body: {p_character_id: id, p_current_hp: 1, p_max_hp: 12, p_conditions: []}}); assert.equal(r.ok, false); }
    for (const token of [m, p]) { const r = await api('/rest/v1/character_combat_status', {token, method: 'POST', body: {character_id: id, campaign_id: a, conditions: []}}); assert.equal(r.ok, false, 'Direct writes are closed'); }
    const [sheet] = await ok(`/rest/v1/character_sheets?character_id=eq.${id}`, {token: p});
    assert.equal(sheet.draft.nome, 'Updated', 'status does not touch the sheet');
    assert.equal(await rpc('clear_combat_status', m, {p_campaign_id: a}), 1);
    assert.deepEqual(await ok(`/rest/v1/character_combat_status?character_id=eq.${id}`, {token: p}), []);
  });
  await check('vital state and inventory operations are atomic, idempotent and authorized (0014)', async () => {
    const id = character.character_id;
    const sheetOf = async token => (await ok(`/rest/v1/character_sheets?character_id=eq.${id}&select=draft,revision,vitals_version`, {token}))[0];
    // 0027: magical consumables are supplied by the master, not self-granted by the player.
    const start = await sheetOf(m);
    await rpc('save_guided_character', m, {p_id: id, p_expected_revision: start.revision, p_draft: {...start.draft, _protocolo: 2, inventory: [{id: 'pocao', itemId: 'potion-of-healing-common', quantity: 2, equipped: false, origin: 'acquired'}]}});
    const before = await sheetOf(p);
    const op = crypto.randomUUID();
    const set = await rpc('alterar_vitais', m, {p_character_id: id, p_acao: {tipo: 'definir', valor: 9, maximo: 20}, p_operacao: op});
    assert.equal(set.pv, 9); assert.equal(set.revision, before.revision, 'vital operations do not bump the sheet revision');
    const hit = crypto.randomUUID();
    for (let i = 0; i < 2; i++) assert.equal((await rpc('alterar_vitais', p, {p_character_id: id, p_acao: {tipo: 'dano', valor: 4}, p_operacao: hit})).pv, 5);
    // a stale full save never overwrites hit points
    const outdated = await api(`/rest/v1/character_sheets?character_id=eq.${id}`, {token: p, method: 'PATCH', body: {draft: {...before.draft, currentHp: 999}}});
    assert.equal(outdated.ok, false, 'a pre-0014 client changing hit points must get a visible error');
    await ok(`/rest/v1/character_sheets?character_id=eq.${id}`, {token: p, method: 'PATCH', body: {draft: {...before.draft, currentHp: 999, _protocolo: 2}}});
    assert.equal((await sheetOf(m)).draft._protocolo, undefined, 'the transport marker is never stored');
    assert.equal((await sheetOf(m)).draft.currentHp, 5);
    assert.equal((await rpc('alterar_vitais', p, {p_character_id: id, p_acao: {tipo: 'cura', valor: 0, maximo: 20}, p_operacao: crypto.randomUUID()})).pv, 5);
    // simultaneous damage from master and player is never lost
    await Promise.all([m, p].map(token => rpc('alterar_vitais', token, {p_character_id: id, p_acao: {tipo: 'dano', valor: 1}, p_operacao: crypto.randomUUID()})));
    assert.equal((await sheetOf(p)).draft.currentHp, 3);
    const use = crypto.randomUUID();
    for (let i = 0; i < 2; i++) { const r = await rpc('usar_consumivel', p, {p_character_id: id, p_instancia: 'pocao', p_cura: 6, p_maximo: 20, p_operacao: use}); assert.equal(r.pv, 9); assert.equal(r.draft.inventory[0].quantity, 1); }
    for (const token of [o, undefined]) {
      for (const [fn, body] of [['alterar_vitais', {p_character_id: id, p_acao: {tipo: 'dano', valor: 1}, p_operacao: crypto.randomUUID()}], ['usar_consumivel', {p_character_id: id, p_instancia: 'pocao', p_cura: 1, p_maximo: 20, p_operacao: crypto.randomUUID()}], ['transferir_item', {p_origem: id, p_destino: crypto.randomUUID(), p_instancia: 'pocao', p_quantidade: 1, p_operacao: crypto.randomUUID()}]]) {
        const r = await api(`/rest/v1/rpc/${fn}`, {token, method: 'POST', body}); assert.equal(r.ok, false, `${fn} must be refused`);
      }
    }
    const bad = await api('/rest/v1/rpc/transferir_item', {token: p, method: 'POST', body: {p_origem: id, p_destino: crypto.randomUUID(), p_instancia: 'pocao', p_quantidade: 1, p_operacao: crypto.randomUUID()}});
    assert.equal(bad.ok, false, 'transfer to a character outside the campaign is refused');
    assert.equal((await sheetOf(p)).draft.inventory[0].quantity, 1);
  });
  await check('character lifecycle (0021): release revokes the old session, transfer needs acceptance, definitive deletion is master-only', async () => {
    const meta = {identidadePublica: {settings: {imageUrl: null, title: '', name: {mode: 'real'}, surname: {mode: 'real'}, race: {mode: 'hidden'}, characterClass: {mode: 'real'}, description: ''}, card: {imageUrl: null, title: '', name: 'x', surname: null, race: null, characterClass: null, description: ''}}};
    const [hero] = await rpc('create_guided_character', p, {p_campaign_id: a, p_title: 'Lifecycle', p_meta: meta, p_publish: false, p_draft: {name: 'Lifecycle', level: 2, inventory: [{id: 'i1', itemId: 'longsword', quantity: 1, equipped: false, origin: 'acquired'}]}});
    const id = hero.character_id, path = `/rest/v1/character_sheets?character_id=eq.${id}&select=owner_id,revision,draft`;
    const sheet = async token => (await ok(path, {token}))[0];
    const act = (token, p_action, extra = {}) => api('/rest/v1/rpc/character_lifecycle', {token, method: 'POST', body: {p_campaign: a, p_ids: [id], p_action, p_operation: randomUUID(), ...extra}});
    const revision = async () => (await sheet(m)).revision;
    const before = await sheet(p);
    assert.equal((await act(secondPlayer.access_token, 'renunciar', {p_revisions: {[id]: before.revision}})).ok, false);
    assert.equal((await act(o, 'excluir', {p_revisions: {[id]: before.revision}})).ok, false);
    assert.ok((await act(p, 'renunciar', {p_revisions: {[id]: before.revision}})).ok);
    assert.equal(await sheet(p), undefined);
    assert.equal((await api('/rest/v1/rpc/save_guided_character', {token: p, method: 'POST', body: {p_id: id, p_expected_revision: before.revision + 1, p_draft: before.draft}})).ok, false, 'the old session cannot write');
    assert.deepEqual((await sheet(m)).draft.inventory, before.draft.inventory);
    assert.equal((await ok(`/rest/v1/notes?id=eq.${id}&select=visibility`, {token: secondPlayer.access_token}))[0].visibility, 'campaign');
    const notices = async token => ok(`/rest/v1/character_notices?character_id=eq.${id}&select=id,kind`, {token});
    assert.deepEqual((await notices(m)).map(n => n.kind), ['renuncia']);
    assert.deepEqual(await notices(p), []);
    assert.ok((await act(m, 'transferir', {p_target: secondPlayer.user.id})).ok);
    assert.equal(await sheet(secondPlayer.access_token), undefined, 'nothing of the sheet before acceptance');
    const offers = await rpc('character_offers', secondPlayer.access_token, {p_campaign: a});
    const offer = offers.find(x => x.characterId === id);
    assert.ok(offer && !JSON.stringify(offers).includes('longsword'));
    assert.equal((await api('/rest/v1/rpc/character_offer_answer', {token: p, method: 'POST', body: {p_offer: offer.id, p_accept: true}})).ok, false);
    await rpc('character_offer_answer', secondPlayer.access_token, {p_offer: offer.id, p_accept: true});
    assert.equal((await sheet(secondPlayer.access_token)).owner_id, secondPlayer.user.id);
    assert.equal(await sheet(p), undefined);
    assert.equal((await act(secondPlayer.access_token, 'excluir', {p_revisions: {[id]: await revision()}})).ok, false);
    assert.equal((await act(m, 'excluir', {p_revisions: {[id]: 1}})).ok, false, 'stale revision is refused');
    assert.equal((await act(m, 'excluir', {p_revisions: {[id]: await revision()}})).ok, false, 'definitive deletion needs the explicit confirmation');
    assert.ok((await act(m, 'excluir', {p_revisions: {[id]: await revision()}, p_confirm: 'excluir-sem-recuperacao'})).ok);
    for (const token of [m, p, secondPlayer.access_token]) {
      assert.equal(await sheet(token), undefined);
      assert.deepEqual(await ok(`/rest/v1/notes?id=eq.${id}&deleted_at=is.null`, {token}), []);
    }
    assert.equal((await api('/rest/v1/rpc/character_states', {token: o, method: 'POST', body: {p_campaign: a}})).ok, false);
  });
  await check('password recovery remains available with public signup', async () => {
    await ok('/auth/v1/recover', {method: 'POST', body: {email: player.email}});
  });
  await check('expired JWT refused and refresh restores the existing account', async () => {
    const expiry = JSON.parse(Buffer.from(p.split('.')[1], 'base64url').toString()).exp;
    assert.ok(expiry * 1000 - Date.now() < 70000, 'Disposable JWT expiry must be short');
    while (Date.now() <= (expiry + 2) * 1000) await new Promise(resolve => setTimeout(resolve, 1000));
    let expired = await api('/rest/v1/campaigns?select=id', {token: p});
    // Some JWT verifiers allow a short clock-skew window. Bound the real check.
    const deadline = Date.now() + 60000;
    while (expired.status !== 401 && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      expired = await api('/rest/v1/campaigns?select=id', {token: p});
    }
    assert.equal(expired.status, 401);
    const refreshed = await ok('/auth/v1/token?grant_type=refresh_token', {method: 'POST', body: {refresh_token: player.refresh_token}});
    assert.equal((await ok(`/rest/v1/campaigns?id=eq.${a}`, {token: refreshed.access_token})).length, 1);
  });
  await writeFile('alpha-local-report.json', JSON.stringify({passed: assertions, checks, limitations: ['Stale character revision currently returns HTTP 500/SQLSTATE 40001 instead of HTTP 409; normalize before Beta', 'Recovery email and password-change flow not yet exercised', 'Browser, realtime subscription, network failure and UI migration remain pending', 'Encounters have no remote persistence yet']}, null, 2));
} catch (error) {
  if (/^API \/(auth|rest)\/v1\/[a-z_/]+ status \d+$/.test(error.message)) console.error(error.message);
  // Never print bodies, credentials, JWTs or fixture emails to CI logs/artifacts.
  console.error(`FAIL isolated API validation after ${assertions} completed checks; checkpoint: ${checkpoint}`);
  if (process.env.GITHUB_ACTIONS) console.log(`::error title=Alpha isolado::apos ${assertions} verificacoes; falhou em: ${checkpoint}`
    + (/^API \/(auth|rest)\/v1\/[a-z_/]+ status \d+$/.test(error.message) ? ` (${error.message})` : ''));
  process.exitCode = 1;
}
