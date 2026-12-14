import test, {before, mock} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import worker, { previewSource, previewImage, articleCard } from './src/index.mjs';

const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for(const file of ['0001_extension.sql','0002_profiles.sql','0003_entry_ownership.sql','0004_edit_device.sql','0005_article_history.sql']){
 db.exec(fs.readFileSync(new URL('./migrations/'+file,import.meta.url),'utf8'));
}
const env={REGISTRATION_OPEN:'true',DB:{prepare(sql){
 const stmt=db.prepare(sql);
 const bound=params=>({first:async()=>stmt.get(...params)??null,all:async()=>({results:stmt.all(...params)}),execute:()=>({meta:{changes:stmt.run(...params).changes}}),run:async()=>({meta:{changes:stmt.run(...params).changes}})});
 return {...bound([]),bind:(...params)=>bound(params)};
},async batch(statements){
 db.exec('BEGIN');
 try{const out=statements.map(stmt=>stmt.execute()); db.exec('COMMIT'); return out;}
 catch(e){db.exec('ROLLBACK');throw e;}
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

const editDay='2026-12-30', editPage='/edit?day='+editDay;
const original={day:editDay,author:'後日追記の人',title:'最初のタイトル',profile:'https://example.org/author'};
let editorOwner;
const articleRow=()=>db.prepare('SELECT day,author,title,url,profile_url FROM extension_entries WHERE id=?').get(slotId(editDay));
const versions=()=>db.prepare('SELECT revision,title,url FROM extension_article_history WHERE entry_id=? ORDER BY revision').all(slotId(editDay));
test('anyone can open the edit form and update the article alone, even after signup closes',async()=>{
 now();
 editorOwner=await newCookie();
 assert.equal(await location(post('/register',original,editorOwner)),'/?status=sent#register');
 const id=slotId(editDay);
 const initialHome=await (await get()).text();
 assert.doesNotMatch(initialHome,/<a class="article-card"/);
 const start={id,day:editDay,revision:0,title:'記事「完成」',url:'https://example.org/story?x=1&y=2'};
 assert.match(await (await get()).text(),/href="\/edit\?day=2026-12-30">最初のタイトル/);
 const edit=await (await get(editPage)).text();
 assert.match(edit,/id="edit-title"[^>]+value="最初のタイトル"/);
 assert.doesNotMatch(edit,/name="author"|name="profile"|action="\/restore"/);
 assert.equal((await post('/edit',start,'','https://other.example')).status,403);
 assert.equal((await post('/edit',start,'',base,{...env,SUBMIT_LIMITER:{limit:async()=>({success:false})}})).status,429);
 for(const url of ['http://example.org','javascript:alert(1)','https://user@example.org','https://example.org/'+ 'x'.repeat(1500)]){
  assert.equal(await location(post('/edit',{...start,url})),editPage+'&status=badedit');
 }
 assert.equal((await get('/edit?day=2026-12-25')).status,404);
 assert.equal((await post('/edit',{...start,day:'2027-01-01'})).status,400);
 assert.equal(await location(post('/edit',{...start,id:slotId('2026-12-29')})),editPage+'&status=conflict');
 now('2027-01-01T00:00:00+09:00');
 assert.equal(await location(post('/edit',{...start,author:'編集者',profile:'https://example.net/'})),'/?status=edited#extension');
 assert.deepEqual({...articleRow()},{day:editDay,author:original.author,title:start.title,url:start.url,profile_url:original.profile});
 const publicHtml=await (await get()).text();
 assert(publicHtml.includes('href="https://example.org/story?x=1&amp;y=2"')&&publicHtml.includes(start.title));
 assert.match(publicHtml,/<a class="article-card" href="https:\/\/example\.org\/story\?x=1&amp;y=2" target="_blank" rel="noopener noreferrer"><span class="article-card-content"><span class="article-card-label">記事を読む<\/span><span class="article-card-domain">example\.org<\/span>/);
 assert.match(publicHtml, /href="\/edit\?day=2026-12-30">記事「完成」<\/a>/);

 assert.equal(versions().length,1);
 assert.equal(await location(post('/edit',{...start,revision:1})),'/?status=edited#extension');
 assert.equal(versions().length,1);
});
test('competing edits use one revision and only the registering browser can restore earlier text',async()=>{
 const id=slotId(editDay), team2=await (await get('/',editorOwner)).headers.get('Set-Cookie'), fields={id,day:editDay,revision:1,url:''};
 assert.equal(team2,null);
 const concurrent=await Promise.all([location(post('/edit',{...fields,title:'次の版'})),location(post('/edit',{...fields,title:'もう一つの版'}))]);
 assert.deepEqual(concurrent.sort(),[editPage+'&status=conflict','/?status=edited#extension'].sort());
 assert.equal(versions().length,2);
 const ownerHtml=await (await get(editPage,editorOwner)).text(), guest=await (await get(editPage)).text();
 assert.match(ownerHtml,/変更履歴・復元/);
 assert.match(ownerHtml,/最初のタイトル/);
 assert.doesNotMatch(guest,/最初のタイトル|変更履歴・復元/);
 const restore={id,day:editDay,revision:2,target:1};
 assert.equal(await location(post('/restore',restore)),editPage+'&status=notrestore');
 const other=(await (await get('/',editorOwner)).text()).includes('自分の投稿を削除');
 assert.equal(other,true);
 assert.equal(await location(post('/restore',restore,'__Host-tamadev-advent-owner='+'1'.repeat(64))),editPage+'&status=notrestore');
 assert.equal(await location(post('/delete',{id})),'/?status=notmine#register');
 assert.equal((await post('/restore',restore,editorOwner,'https://other.example')).status,403);
 assert.equal(await location(post('/restore',{...restore,revision:1},editorOwner)),editPage+'&status=conflict');
 assert.equal(await location(post('/restore',restore,editorOwner)),'/?status=restored#extension');
 assert.equal(articleRow().title,original.title);
 assert.equal(versions().length,3);
});
test('edit can be stopped without affecting reading, secure restoration, or deleting',async()=>{
 const id=slotId(editDay), stopped={...env,PUBLIC_EDIT_ENABLED:'false'};
 assert.doesNotMatch(await (await get('/', '', stopped)).text(),/href="\/edit\?day=/);
 assert.match(await (await get(editPage,editorOwner,stopped)).text(),/変更履歴・復元/);
 assert.equal((await post('/edit',{id,day:editDay,revision:3,title:'停止中',url:''},'',base,stopped)).status,403);
 assert.equal(await location(post('/restore',{id,day:editDay,revision:3,target:2},editorOwner,base,stopped)),'/?status=restored#extension');
 assert.equal(await location(post('/delete',{id},editorOwner,base,stopped)),'/?status=removed#register');
 assert.equal(db.prepare('SELECT count(*) AS n FROM extension_article_history WHERE entry_id=?').get(id).n,0);
});

test('preview fetches known article origins only and strips query and fragment',()=>{
 const known='https://hiliteeternal.hatenablog.com/entry/2026/12/06/081157';
 assert.equal(previewSource(known+'?private_token=no#body'),known);
 assert.equal(previewSource('https://note.com/example/n/n123abc'),'https://note.com/example/n/n123abc');
 assert.equal(previewSource('https://zenn.dev/example/articles/my-article'),'https://zenn.dev/example/articles/my-article');
 assert.equal(previewSource('https://qiita.com/example/items/a1010'),'https://qiita.com/example/items/a1010');
 for(const url of ['https://127.0.0.1/entry/a','https://blog.hatenablog.com.evil.example/entry/a','https://blog.hatenablog.com:444/entry/a','https://blog.hatenablog.com@evil.example/entry/a','https://note.com/api/admin','https://note.com/example/../api/admin','http://blog.hatenablog.com/entry/a','https://note.com/example/n/not-an-article']){
  assert.equal(previewSource(url),null,url);
 }
});
test('only supported HTTPS image sources appear; metadata is escaped and card remains usable without it',()=>{
 const r={url:'https://blog.hatenablog.com/entry/abc',title:'仮タイトル'};
 const image='https://cdn.image.st-hatena.com/image/abc';
 assert.equal(previewImage(image,r.url),image);
 assert.equal(previewImage('https://evil.example/pixel.png',r.url),'');
 assert.equal(previewImage('https://cdn.image.st-hatena.com@evil.example/image',r.url),'');
 assert.equal(previewImage('http://cdn.image.st-hatena.com/pixel.png',r.url),'');
 const card=articleCard(r,{title:'<試し書き>',description:'a & b',image});
 assert.match(card,/article-card-rich/);
 assert.match(card,/class="article-preview-image"/);
 assert.match(card,/referrerpolicy="no-referrer"/);
 assert.match(card,/&lt;試し書き&gt;/);
 assert.match(card,/a &amp; b/);
 assert.doesNotMatch(card,/<試し書き>/);
 assert.doesNotMatch(articleCard(r,null),/<img/);
 assert.match(articleCard(r,null),/記事を読む/);
 assert.equal(articleCard({...r,url:''},null),'');
});
