import test, {before, mock} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import worker from './src/index.mjs';
const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync(new URL('./migrations/0001_extension.sql',import.meta.url),'utf8'));
db.exec(fs.readFileSync(new URL('./migrations/0002_profiles.sql',import.meta.url),'utf8'));
const issuer='https://tamadev-test.cloudflareaccess.com';
const aud='example-audience';
const env={REGISTRATION_OPEN:'true',ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,ORGANIZER_EMAIL:'host@example.test',DB:{prepare(sql){
 const stmt=db.prepare(sql);
 const bound=(params)=>({
  all:async()=>({results:stmt.all(...params)}),
  run:async()=>({meta:{changes:stmt.run(...params).changes}})
 });
 return {...bound([]),bind:(...params)=>bound(params)};
}}};
const base='https://example.test', day='2026-12-26';
let owner;
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
let keys;
async function token(overrides={}){
 const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const p=b64({alg:'RS256',kid:'key'})+'.'+b64({iss:issuer,aud:[aud],email:env.ORGANIZER_EMAIL,exp:Math.floor(Date.now()/1000)+900,...overrides});
 const sig=await crypto.subtle.sign({name:algorithm.name},keys.privateKey,new TextEncoder().encode(p));
 return p+'.'+Buffer.from(sig).toString('base64url');
}
before(async()=>{
 mock.method(Date,'now',()=>Date.parse('2026-12-30T00:00:00Z'));
 keys=await crypto.subtle.generateKey({...algorithm,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);
 mock.method(globalThis,'fetch',async url=>{assert.equal(url,issuer+'/cdn-cgi/access/certs');return Response.json({keys:[{...jwk,kid:'key'}]})});
 owner={'Cf-Access-Jwt-Assertion':await token()};
});
const get=(path,admin=false)=>worker.fetch(new Request(base+path,{headers:admin?owner:{}}),env);
const post=(path,data,admin=false,origin=base)=>worker.fetch(new Request(base+path,{method:'POST',headers:{Origin:origin,...(admin?owner:{})},body:new URLSearchParams(data)}),env);
test('original embed, all six dates, moderated submit, publish, edit and duplicate handling',async()=>{
 let r=await get('/'); let html=await r.text();
 assert.equal(r.status,200);
 assert.match(html,/adventar\.org\/calendars\/12773\/embed/);
 assert.equal([...html.matchAll(/datetime="/g)].length,6);
 assert.match(html,/12\/31（木）/);
 assert.doesNotMatch(html,/2027-01-01|1\/1（金）/);
 assert(html.includes('href="/manage"'));
 assert.equal((await get('/manage')).status,403);
 const t={day,author:'架空の多摩さん',title:'<年末LT>',url:''};
 assert.equal((await post('/register',{...t,url:'http://example.test'})).headers.get('Location'),'/?status=invalid#register');
 assert.equal((await post('/register',t,false,'https://other.example.test')).status,403);
 assert.equal((await post('/register',t)).headers.get('Location'),'/?status=sent#register');
 assert.equal((await post('/register',t)).headers.get('Location'),'/?status=taken#register');
 const b={...t,author:'別の人'};
 assert.equal((await post('/register',b)).headers.get('Location'),'/?status=sent#register');
 assert(!(await (await get('/')).text()).includes(t.author));
 assert((await (await get('/manage',true)).text()).includes(t.author));
 const id=db.prepare('select id from extension_entries where author=?').get(t.author).id;
 const id2=db.prepare('select id from extension_entries where author=?').get(b.author).id;
 assert.equal((await post('/manage/action',{id,action:'approve'})).status,403);
 assert.equal((await post('/manage/action',{id,action:'approve'},true)).headers.get('Location'),'/manage?status=done');
 html=await (await get('/')).text();
 assert(html.includes(t.author));assert(html.includes('&lt;年末LT&gt;'));assert(!html.includes(b.author));
 assert.equal((await post('/manage/action',{id:id2,action:'approve'},true)).headers.get('Location'),'/manage?status=busy');
 assert.equal((await post('/manage/edit',{id,...t,url:'https://example.org/story'},true)).headers.get('Location'),'/manage?status=done');
 assert((await (await get('/')).text()).includes('href="https://example.org/story"'));
 assert.equal((await post('/manage/action',{id,action:'unpublish'},true)).headers.get('Location'),'/manage?status=done');
 assert(!(await (await get('/')).text()).includes(t.author));
});

test('browser Access cookie uses the same full verification and cannot override a signed assertion', async()=>{
 const browser=(value)=>new Request(base+'/manage',{headers:{Cookie:'other=value; CF_Authorization='+value}});
 assert.equal((await worker.fetch(browser(await token()),env)).status,200);
 for(const overrides of [{exp:1},{aud:['different-app']},{email:'other@example.test'},{iss:'https://other.cloudflareaccess.com'},{nbf:Math.floor(Date.now()/1000)+999}]){
  assert.equal((await worker.fetch(browser(await token(overrides)),env)).status,403);
 }
 assert.equal((await worker.fetch(browser('not-a-token'),env)).status,403);
 const valid=await token();
 const [head,body,sig]=valid.split('.');
 const invalidSignature=[head,body,(sig[0]==='A'?'B':'A')+sig.slice(1)].join('.');
 assert.equal((await worker.fetch(browser(invalidSignature),env)).status,403);
 const duplicate=new Request(base+'/manage',{headers:{Cookie:'CF_Authorization='+valid+'; CF_Authorization='+valid}});
 assert.equal((await worker.fetch(duplicate,env)).status,403);
 const headerFirst=new Request(base+'/manage',{headers:{Cookie:'CF_Authorization='+valid,'Cf-Access-Jwt-Assertion':'invalid'}});
 assert.equal((await worker.fetch(headerFirst,env)).status,403);
 const cookiePost=new Request(base+'/manage/action',{method:'POST',headers:{Cookie:'CF_Authorization='+valid,Origin:'https://other.example.test'},body:new URLSearchParams({action:'approve'})});
 assert.equal((await worker.fetch(cookiePost,env)).status,403);
});
test('verified Cloudflare runtime identity still requires the expected application and organizer',async()=>{
 const request=()=>new Request(base+'/manage');
 const access=(email,audience=aud)=>({access:{aud:audience,getIdentity:async()=>({email})}});
 assert.equal((await worker.fetch(request(),env,access(env.ORGANIZER_EMAIL))).status,200);
 assert.equal((await worker.fetch(request(),env,access('other@example.test'))).status,403);
 assert.equal((await worker.fetch(request(),env,access(env.ORGANIZER_EMAIL,'different-app'))).status,403);
 assert.equal((await worker.fetch(request(),env,{access:{aud,getIdentity:async()=>null}})).status,403);
 assert.equal((await worker.fetch(new Request(base+'/manage',{headers:owner}),env,{access:{aud,getIdentity:async()=>null}})).status,200);
 assert.equal((await worker.fetch(request(),{...env,ACCESS_AUD:''},access(env.ORGANIZER_EMAIL))).status,403);
});
test('retired January 1 slot is not public or bookable, but existing data is preserved',async()=>{
 const retired={day:'2027-01-01',author:'旧元旦枠の参加者',title:'旧日程'};
 db.prepare("INSERT INTO extension_entries(id, day, author, title, approved) VALUES('retired',?,?,?,1)").run(retired.day,retired.author,retired.title);
 assert.equal((await post('/register',retired)).headers.get('Location'),'/?status=invalid#register');
 assert.equal((await post('/manage/edit',retired,true)).headers.get('Location'),'/manage?status=invalid');
 assert(!(await (await get('/?day=2027-01-01')).text()).includes(retired.author));
 const admin=await (await get('/manage',true)).text();
 assert(admin.includes('対象期間外（保存済み）'));
 assert(admin.includes(retired.author));
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM extension_entries WHERE id='retired'").get().n,1);
});
test('optional website profile and avatar are public only after approval',async()=>{
 const pic='UklGRlgAAABXRUJQVlA4IEwAAABwBgCdASqAAIAAPm02mkmkIyKhIIgAgA2JaW7hdJAAVnYi8QVHPbEXiCo57Yi8QVHPbEXiCo57Yi8QU9AA/vrbO//160tzbiAAAAAA';
 const simpleWebp=Buffer.from(pic,'base64');
 const chunk=(tag,payload)=>{
  const size=Buffer.alloc(4);size.writeUInt32LE(payload.length);
  return Buffer.concat([Buffer.from(tag),size,payload,Buffer.alloc(payload.length%2)]);
 };
 const wrap=(...chunks)=>{
  const body=Buffer.concat([Buffer.from('WEBP'),...chunks]);
  const size=Buffer.alloc(4);size.writeUInt32LE(body.length);
  return Buffer.concat([Buffer.from('RIFF'),size,body]).toString('base64');
 };
 const ext=chunk('VP8X',Buffer.from([40,0,0,0,127,0,0,127,0,0]));
 const canvasLike=wrap(ext,chunk('ICCP',Buffer.from('test-color-profile')),simpleWebp.subarray(12),chunk('EXIF',Buffer.from('not persisted')));
 const profile='https://github.com/example';
 const d={day:'2026-12-28',author:'プロフィールテスト',title:'',profile,avatar:canvasLike};
 for(const invalid of ['javascript:alert(1)','https://example.com@evil.example/','http://example.com/']){
  assert.equal((await post('/register',{...d,profile:invalid})).headers.get('Location'),'/?status=invalid#register');
 }
 assert.equal((await post('/register',{...d,avatar:btoa('<svg onload=alert(1)>')})).headers.get('Location'),'/?status=badimage#register');
 assert.equal((await post('/register',{...d,avatar:pic+'A'.repeat(24576)})).headers.get('Location'),'/?status=badimage#register');
 assert.equal((await post('/register',{...d,avatar:wrap(ext,chunk('ANIM',Buffer.alloc(6)),simpleWebp.subarray(12))})).headers.get('Location'),'/?status=badimage#register');
 assert.equal((await post('/register',d)).headers.get('Location'),'/?status=sent#register');
 let html=await (await get('/')).text();
 assert(!html.includes(pic)&&!html.includes(profile));
 const id=db.prepare('SELECT id FROM extension_entries WHERE author=?').get(d.author).id;
 const adminHtml=await (await get('/manage',true)).text();
 assert(adminHtml.includes(pic)&&adminHtml.includes(profile));
 assert.equal((await post('/manage/action',{id,action:'approve'},true)).headers.get('Location'),'/manage?status=done');
 html=await (await get('/')).text();
 assert(html.includes('data:image/webp;base64,'+pic));
 assert(html.includes('タイトル未定'));
 assert(!html.includes(canvasLike));
 assert(html.includes('href="'+profile+'" target="_blank" rel="noopener noreferrer"'));
 assert.equal((await post('/manage/edit',{id,author:d.author,title:'変更'},true)).headers.get('Location'),'/manage?status=done');
 assert((await (await get('/')).text()).includes(pic));
 assert.equal((await post('/manage/edit',{id,author:d.author,title:'更新',remove_avatar:'1',profile:'https://x.com/example'},true)).headers.get('Location'),'/manage?status=done');
 html=await (await get('/')).text();
 assert(!html.includes(pic)&&html.includes('https://x.com/example'));
 assert((await (await get('/avatar.js')).text()).includes('canvas'));
});
test('only date and display name are required',async()=>{
 const html=await (await get('/')).text();
 assert.match(html,/name="title"[^>]*maxlength="120">/);
 assert.equal((await post('/register',{day:'2026-12-29',author:'タイトル空欄'})).headers.get('Location'),'/?status=sent#register');
 assert.equal((await post('/register',{day:'2026-12-29'})).headers.get('Location'),'/?status=invalid#register');
 assert.equal((await post('/manage/edit',{day:'2026-12-30',author:'主催者登録',url:'https://example.org/article'},true)).headers.get('Location'),'/manage?status=done');
 assert.match(await (await get('/')).text(),/https:\/\/example.org\/article" target="_blank" rel="noopener noreferrer">記事を読む/);
});
test('admin cannot open with expired or wrong-audience token and closed registration stays closed', async()=>{
 for(const overrides of [{exp:1},{aud:['other']},{email:'other@example.test'}]){
   const r=await worker.fetch(new Request(base+'/manage',{headers:{'Cf-Access-Jwt-Assertion':await token(overrides)}}),env);
   assert.equal(r.status,403);
 }
 const forged=new Request(base+'/manage',{headers:{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':env.ORGANIZER_EMAIL}});
 assert.equal((await worker.fetch(forged,env)).status,403);
 const req=()=>new Request(base+'/register',{method:'POST',headers:{Origin:base,'CF-Connecting-IP':'192.0.2.1'},body:new URLSearchParams({day,author:'確認',title:'確認'})});
 assert.equal((await worker.fetch(req(),{...env,REGISTRATION_OPEN:'false'})).status,403);
 assert.equal((await worker.fetch(req(),{...env,SUBMIT_LIMITER:{limit:async()=>({success:false})}})).status,429);
 mock.method(Date,'now',()=>Date.parse('2026-12-31T23:59:59.999+09:00'));
 assert.equal((await post('/register',{day:'2026-12-31',author:'最終日',title:'締切前'})).headers.get('Location'),'/?status=sent#register');
 mock.method(Date,'now',()=>Date.parse('2027-01-01T00:00:00+09:00'));
 assert.equal((await worker.fetch(req(),env)).status,403);
 const archived=await (await get('/')).text();
 assert(!archived.includes('action="/register"'));
 assert.equal([...archived.matchAll(/datetime="/g)].length,6);
});
