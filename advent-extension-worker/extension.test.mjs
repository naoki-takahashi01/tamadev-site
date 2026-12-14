import test, {before, mock} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import worker from './src/index.mjs';

const db=new DatabaseSync(':memory:');
for(const file of ['0001_extension.sql','0002_profiles.sql','0003_entry_ownership.sql','0004_edit_device.sql']){
 db.exec(fs.readFileSync(new URL('./migrations/'+file,import.meta.url),'utf8'));
}
const env={REGISTRATION_OPEN:'true',DB:{prepare(sql){
 const stmt=db.prepare(sql);
 const bound=params=>({all:async()=>({results:stmt.all(...params)}),run:async()=>({meta:{changes:stmt.run(...params).changes}})});
 return {...bound([]),bind:(...params)=>bound(params)};
}}};
const base='https://example.test';
const get=(path='/',cookie='',e=env)=>worker.fetch(new Request(base+path,{headers:{Cookie:cookie}}),e);
const post=(path,data,cookie='',origin=base,e=env)=>worker.fetch(new Request(base+path,{method:'POST',headers:{Origin:origin,Cookie:cookie,'CF-Connecting-IP':'192.0.2.1'},body:new URLSearchParams(data)}),e);
const location=async res=>(await res).headers.get('Location');
const newCookie=async()=>(await get()).headers.get('Set-Cookie').split(';')[0];
const slotId=day=>db.prepare('SELECT id FROM extension_entries WHERE day=? AND approved=1').get(day)?.id;
const now=(s='2026-12-14T12:00:00+09:00')=>mock.method(Date,'now',()=>Date.parse(s));
before(()=>now());
test('original embed and six slots; browser gets secure persistent first-party cookie',async()=>{
 const r=await get(), html=await r.text();
 assert.match(r.headers.get('Set-Cookie'),/^__Host-tamadev-advent-owner=[a-f0-9]{64}; Path=\/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax$/);
 assert.match(r.headers.get('Cache-Control'),/private, no-store/);
 assert.match(html,/adventar\.org\/calendars\/12773\/embed/);
 assert.equal([...html.matchAll(/datetime="/g)].length,6);
 assert.match(html,/12\/31（木）/);
 assert.doesNotMatch(html,/2027-01-01|主催者用/);
 assert.equal((await get('/manage')).status,404);
 assert.equal((await post('/manage/action',{})).status,404);
 const cookie=await newCookie();
 assert.equal((await get('/',cookie)).headers.get('Set-Cookie'),null);
 assert.notEqual(await newCookie(),cookie);
});
test('posts publish instantly, hidden legacy submissions stay private, and one slot wins concurrent requests',async()=>{
 const day='2026-12-26';
 db.prepare("INSERT INTO extension_entries(id,day,author,title) VALUES('legacy-pending',?,'旧確認待ちの人','旧申請')").run(day);
 const a=await newCookie(),b=await newCookie();
 assert.equal(await location(post('/register',{day,author:'仮申込み'})),'/?status=cookies#register');
 const responses=await Promise.all([
  location(post('/register',{day,author:'投稿者一',title:'<記事>'},a)),
  location(post('/register',{day,author:'投稿者二',title:''},b))
 ]);
 assert.deepEqual(responses.slice().sort(),['/?status=sent#register','/?status=taken#register']);
 const row=db.prepare('SELECT * FROM extension_entries WHERE id=?').get(slotId(day));
 const html=await (await get()).text();
 assert(html.includes(row.author));
 assert(!html.includes('旧確認待ちの人')&&!html.includes(row.owner_hash)&&!html.includes(row.id));
 assert.equal(db.prepare("SELECT approved FROM extension_entries WHERE id='legacy-pending'").get().approved,0);
 assert.equal(db.prepare('SELECT count(*) AS n FROM extension_entries WHERE day=? AND approved=1').get(day).n,1);
});
test('only the registering browser can see and execute delete, never another browser or cross-origin caller',async()=>{
 const day='2026-12-27', owner=await newCookie(), other=await newCookie();
 assert.equal(await location(post('/register',{day,author:'同じ表示名'},owner)),'/?status=sent#register');
 const id=slotId(day);
 assert.match(await (await get('/',owner)).text(),/自分の投稿を削除/);
 assert.doesNotMatch(await (await get('/',other)).text(),/自分の投稿を削除/);
 assert.equal((await get('/delete?id='+id,owner)).status,404);
 assert.equal(await location(post('/delete',{id},other)),'/?status=notmine#register');
 assert.equal(await location(post('/delete',{id},owner+'; '+other)),'/?status=notmine#register');
 assert.equal((await post('/delete',{id},owner,'https://elsewhere.example')).status,403);
 assert.equal(slotId(day),id);
 assert.equal(await location(post('/delete',{id},owner)),'/?status=removed#register');
 assert.equal(slotId(day),undefined);
 assert.equal(await location(post('/register',{day,author:'次の人'},other)),'/?status=sent#register');
});
test('previously published entries stay visible, not claimable by someone with the same name',async()=>{
 const day='2026-12-29', id='00000000-0000-0000-0000-000000000029';
 db.prepare("INSERT INTO extension_entries(id,day,author,title,approved,avatar_webp) VALUES(?,?,'旧登録者','旧記事',1,'old-image-bytes')").run(id,day);
 const cookie=await newCookie();
 const html=await (await get('/',cookie)).text();
 assert.match(html,/旧記事/);
 assert(!html.includes(id)&&!html.includes('old-image-bytes'));
 assert.equal(await location(post('/delete',{id},cookie)),'/?status=notmine#register');
 assert.equal(await location(post('/register',{day,author:'旧登録者'},cookie)),'/?status=taken#register');
});
test('safe optional profile URLs; title optional; file contents are never accepted or served',async()=>{
 const day='2026-12-28', profile='https://github.com/example', cookie=await newCookie();
 const d={day,author:'<登録者>',profile,avatar:'unexpected-file-data', avatar_url:'https://avatars.githubusercontent.com/u/583231?v=4'};
 for(const invalid of ['javascript:alert(1)','https://example.com@evil.example/','http://example.com/']){
  assert.equal(await location(post('/register',{...d,profile:invalid},cookie)),'/?status=invalid#register');
 }
 assert.equal(await location(post('/register',d,cookie)),'/?status=sent#register');
 assert.equal(db.prepare('SELECT avatar_webp FROM extension_entries WHERE day=?').get(day).avatar_webp,'');
 const html=await (await get()).text();
 assert(!html.includes('type="file"')&&!html.includes('data:image')&&!html.includes('/u/583231')&&!html.includes('アイコン画像URL'));
 assert(html.includes('href="'+profile+'" target="_blank" rel="noopener noreferrer"'));
 assert(html.includes('タイトル未定')&&html.includes('&lt;登録者&gt;')&&!html.includes('<登録者>'));
 assert.equal((await get('/avatar.js')).status,404);
});
test('rate limit, JST cutoff, and deletion after signup closes',async()=>{
 const day='2026-12-31', cookie=await newCookie();
 const d={day,author:'締め切り確認'};
 assert.equal((await post('/register',d,cookie,base,{...env,REGISTRATION_OPEN:'false'})).status,403);
 assert.equal((await post('/register',d,cookie,base,{...env,SUBMIT_LIMITER:{limit:async()=>({success:false})}})).status,429);
 assert.equal(await location(post('/register',{...d,day:'2027-01-01'},cookie)),'/?status=invalid#register');
 now('2026-12-31T23:59:59.999+09:00');
 assert.equal(await location(post('/register',d,cookie)),'/?status=sent#register');
 now('2027-01-01T00:00:00+09:00');
 assert.equal((await post('/register',d,cookie)).status,403);
 assert.doesNotMatch(await (await get('/',cookie)).text(),/action="\/register"/);
 assert.equal(await location(post('/delete',{id:slotId(day)},cookie)),'/?status=removed#register');
});

test('only entry owner may update title and HTTPS article URL, even after the signup deadline',async()=>{
 now();
 const day='2026-12-30', owner=await newCookie(), other=await newCookie();
 const original={day,author:'後日追記の人',profile:'https://example.org/author'};
 assert.equal(await location(post('/register',original,owner)),'/?status=sent#register');
 const id=slotId(day);
 const form={id,title:'記事「完成」',url:'https://example.org/story?x=1&y=2',day:'2026-12-31',author:'別人',profile:'https://example.org/other'};
 assert.match(await (await get('/',owner)).text(),/自分の投稿を編集/);
 assert.doesNotMatch(await (await get('/',other)).text(),/自分の投稿を編集/);
 assert.equal((await get('/edit?id='+id,owner)).status,404);
 assert.equal((await post('/edit',form,owner,'https://other.example')).status,403);
 assert.equal(await location(post('/edit',form,other)),'/?status=cantedit#extension');
 assert.equal(await location(post('/edit',form)),'/?status=cantedit#extension');
 assert.equal(await location(post('/edit',{...form,url:'http://example.org'},owner)),'/?status=badedit#extension');
 const oldId=slotId('2026-12-29');
 assert.equal(await location(post('/edit',{...form,id:oldId},owner)),'/?status=cantedit#extension');
 now('2027-01-01T00:00:00+09:00');
 assert.equal(await location(post('/edit',form,owner)),'/?status=edited#extension');
 const stored=db.prepare('SELECT day,author,title,url,profile_url FROM extension_entries WHERE id=?').get(id);
 assert.deepEqual({...stored},{day,author:original.author,title:form.title,url:form.url,profile_url:original.profile});
 const publicHtml=await (await get()).text();
 assert(publicHtml.includes('href="https://example.org/story?x=1&amp;y=2"')&&publicHtml.includes(form.title));
 assert.equal(await location(post('/edit',{id,title:'',url:''},owner)),'/?status=edited#extension');
 assert.doesNotMatch(await (await get()).text(),/example.org\/story/);
});

test('existing owners may link one edit-only device, even after closing; codes expire and are single-use',async()=>{
 now();
 const day='2026-12-30', owner=await newCookie(), other=await newCookie(), third=await newCookie();
 const id=slotId(day);
 // Reuse the already-populated test day after removing its earlier synthetic fixture.
 db.prepare('DELETE FROM extension_entries WHERE id=?').run(id);
 assert.equal(await location(post('/register',{day,author:'端末連携の人'},owner)),'/?status=sent#register');
 const ownId=slotId(day);
 const old=await (await get('/',owner)).text();
 assert(old.includes('/edit-code'));
 assert(!((await (await get('/',other)).text()).includes('/edit-code')));
 assert.equal(await location(post('/edit-code',{id:ownId},other)),'/?status=cantedit#extension');
 assert.equal((await post('/edit-code',{id:ownId},owner,'https://other.example')).status,403);
 async function issue(){
  const response=await post('/edit-code',{id:ownId},owner);
  assert.equal(response.status,200);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  const code=(await response.text()).match(/value="([a-f0-9]{8}(?:-[a-f0-9]{8}){3})"/)[1];
  return code;
 }
 const first=await issue();
 const second=await issue();
 assert.notEqual(first,second);
 assert(!((await (await get()).text()).includes(second)));
 assert.equal(await location(post('/connect-edit',{code:first},other)),'/?status=badcode&connect=1#edit-device');
 assert.equal(await location(post('/connect-edit',{code:second})),'/?status=needcookie&connect=1#edit-device');
 assert.equal(await location(post('/connect-edit',{code:second},owner)),'/?status=badcode&connect=1#edit-device');
 const result=await Promise.all([location(post('/connect-edit',{code:second},other)),location(post('/connect-edit',{code:second},third))]);
 assert.deepEqual(result.slice().sort(),['/?status=badcode&connect=1#edit-device','/?status=connected#extension']);
 const linked=result[0].includes('connected')?other:third;
 const linkedPage=await (await get('/',linked)).text();
 assert(linkedPage.includes('自分の投稿を編集')&&!linkedPage.includes('/edit-code')&&!linkedPage.includes('自分の投稿を削除'));
 assert.equal(await location(post('/delete',{id:ownId},linked)),'/?status=notmine#register');
 assert.equal(await location(post('/edit',{id:ownId,title:'端末から追記',url:'https://example.org/article'},linked)),'/?status=edited#extension');
 now('2027-01-01T00:00:00+09:00');
 assert((await get('/?connect=1')).headers.get('Set-Cookie'));
 const expired=await issue();
 now('2027-01-01T00:15:00+09:00');
 assert.equal(await location(post('/connect-edit',{code:expired},third)),'/?status=badcode&connect=1#edit-device');
 const fresh=await issue(), replacement=result[0].includes('connected')?third:other;
 assert.equal(await location(post('/connect-edit',{code:fresh},replacement)),'/?status=connected#extension');
 assert.equal(await location(post('/edit',{id:ownId,title:'変更',url:''},linked)),'/?status=cantedit#extension');
 assert.equal(await location(post('/edit',{id:ownId,title:'変更',url:''},replacement)),'/?status=edited#extension');
 assert.equal(await location(post('/edit',{id:ownId,title:'変更',url:''},owner)),'/?status=edited#extension');
 assert.equal(await location(post('/delete',{id:ownId},owner)),'/?status=removed#register');
});
