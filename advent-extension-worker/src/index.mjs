const days=['2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31'];
const weekdays=['土','日','月','火','水','木'];
const original='https://adventar.org/calendars/12773';
const esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayText=d=>{const [,m,n]=d.split('-').map(Number);return m+'/'+n+'（'+(weekdays[days.indexOf(d)]??'金')+'）'};
const clean=(s,n)=>typeof s==='string'?s.trim().replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,n):'';
function link(s){if(!s)return ''; if(s.length>1500)return null;try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
const cutoff=Date.parse('2027-01-01T00:00:00+09:00');
const registrationOpen=env=>env.REGISTRATION_OPEN==='true'&&Date.now()<cutoff;
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-src https://adventar.org; frame-ancestors 'self'; form-action 'self'; base-uri 'none'"};
const style=`
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font:16px/1.6 system-ui,sans-serif;color:#173731;background:#f5f5ea;overflow-wrap:anywhere}a{color:#0a5145;text-underline-offset:.18em}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #a5701b;outline-offset:3px}.top{background:#133e35;color:#fff;padding:45px 18px 35px}.inside,main{width:min(100% - 32px,52rem);margin:auto}.top .inside{width:min(100%,52rem)}.tag{font-size:14px;letter-spacing:.12em;font-weight:750;color:#f9d691}.top h1{font-size:clamp(2rem,8vw,3.5rem);line-height:1.18;margin:9px 0}.top p{margin:0;max-width:40rem;color:#e3f3e9}.top nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}.top nav a{background:#f2e5bb;color:#183d32;padding:9px 15px;border-radius:30px;font-weight:700;text-decoration:none}.top nav a:last-child{background:#d9ebdf}section{margin:30px 0}h2{font-size:1.5rem;line-height:1.28;margin:0 0 8px}h3{margin:0;font-size:1.03rem}section p{margin:.35em 0 .8em}.kicker{font-weight:750;color:#68501e;font-size:.88rem;margin-bottom:6px}.embed,.slot,form.entry,.panel{background:#fffdf6;border:1px solid #d5dfd4;border-radius:14px}.embed{padding:8px;overflow:hidden}.embed iframe{display:block;border:0;width:100%;height:410px;background:#fff}.schedule{padding:0;margin:0;list-style:none;display:grid;gap:8px}.slot{display:grid;grid-template-columns:6rem minmax(0,1fr);align-items:start;gap:10px;padding:13px}.slot time{font-weight:800;font-variant-numeric:tabular-nums;color:#164d40}.slot .empty,.hint{color:#566860;font-size:.91rem}.slot p{margin:1px 0}.slot .reserve{font-size:.9rem;white-space:normal}.entry,.panel{padding:16px;margin:12px 0}.entry label{display:block;font-weight:690;margin:12px 0 4px}.entry input,.entry select{width:100%;min-height:44px;font:inherit;color:#173731;background:white;border:1px solid #719083;border-radius:7px;padding:8px}button{min-height:44px;border:0;border-radius:9px;background:#135244;color:#fff;padding:8px 15px;font:inherit;font-weight:750;cursor:pointer}.entry button{margin-top:13px}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions form{margin:0}.muted{background:#e2e8df;color:#163c32}.notice{padding:10px 14px;background:#e5f0d9;border-radius:8px}.bad{background:#f9e2d3}footer{margin:30px 0 24px;color:#425e54;font-size:.91rem}.entry input[type=checkbox]{width:auto;min-height:0}button:disabled{opacity:.55;cursor:wait}.byline{display:flex;align-items:center;gap:6px;flex-wrap:wrap}details summary{cursor:pointer;font-weight:700;margin:12px 0}@media(max-width:460px){.top{padding:28px 16px}.slot{grid-template-columns:5.45rem 1fr;padding:10px;gap:6px}.embed iframe{height:430px}}
`;
function wrap(body){return new Response(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>多摩.dev アドカレ2026｜年末の延長戦</title><style>${style}</style></head><body><header class="top"><div class="inside"><div class="tag">多摩.dev · ADVENT CALENDAR 2026</div><h1>年末の延長戦</h1><p>12月25日で終わらず、大晦日まで。技術の話も、まちの話も、気軽に一つ。</p><nav aria-label="期間を選ぶ"><a href="/#adventar">12/1〜12/25</a><a href="/#extension">12/26〜12/31</a></nav></div></header><main>${body}<footer><a href="https://tamadev.jp/">多摩.dev</a> ・ 元の登録と編集は<a href="${original}">Adventar</a>で行えます。</footer></main></body></html>`,{headers})}
const msg=new Map([
 ['sent','登録しました。カレンダーに公開されました。'],
 ['removed','自分の投稿を削除しました。'],
 ['edited','記事タイトル・URLを保存しました。'],
 ['badedit','記事URLは https:// から始まるものに限ります。自分の投稿を開いて入力し直してください。'],
 ['cantedit','このブラウザから編集できる投稿が見つかりませんでした。'],
 ['connected','この端末を連携しました。カレンダーの「自分の投稿を編集」から変更できます。'],
 ['badcode','編集コードを確認してください。期限切れや使用済みの場合は、登録した端末で再発行してください。'],
 ['needcookie','Cookieを有効にして、この端末の連携ページを開き直してください。'],
 ['invalid','日付と表示名を入力してください。記事URLとプロフィールURLは https:// から始まるものに限ります。'],
 ['taken','この日はすでに登録されています。空いている日を選んでください。'],
 ['cookies','Cookieを有効にしてから、もう一度お申し込みください。'],
 ['notmine','このブラウザから削除できる投稿が見つかりませんでした。']
]);
const notice=c=>msg.has(c)?'<p role="status" class="notice'+(['sent','removed','edited','connected'].includes(c)?'':' bad')+'">'+msg.get(c)+'</p>':'';
const options=(list,pick)=>list.map(d=>`<option value="${d}" ${d===pick?'selected':''}>${dayText(d)}</option>`).join('');
const fields=()=>`<label for="author">表示名</label><input id="author" name="author" maxlength="50" required><label for="title">記事タイトル／予定テーマ（任意）</label><input id="title" name="title" maxlength="120"><label for="url">記事URL（任意）</label><input id="url" type="url" inputmode="url" name="url" maxlength="1500" placeholder="https://…"><label for="profile">プロフィールURL（任意）</label><input id="profile" type="url" inputmode="url" name="profile" maxlength="1500" placeholder="https://…"><p class="hint">GitHub、X、個人サイトなど</p>`;
function article(r){const url=link(r.url); const label=esc(r.title||(url?'記事を読む':'タイトル未定'));return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:label}
function author(r){
 const profile=link(r.profile_url);
 const name=esc(r.author);
 return `<span class="byline">${profile?`<a href="${esc(profile)}" target="_blank" rel="noopener noreferrer">${name}</a>`:name}</span>`;
}
const cookieName='__Host-tamadev-advent-owner';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
function browserKey(req){
 const values=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookieName+'='));
 const key=values.length===1?values[0].slice(cookieName.length+1):'';
 return /^[a-f0-9]{64}$/.test(key)?key:null;
}
const ownerHash=async key=>key?hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))):null;
const editStates=new Set(['edited','badedit','cantedit','connected']);
const deviceStates=new Set(['badcode','needcookie']);
const connectHref='/?connect=1#edit-device';
const utcSeconds=()=>Math.floor(Date.now()/1000);
function codeControl(id){
 return `<details><summary>別の端末で編集する</summary><p>編集コードは1回限り・15分有効です。連携できる別端末は1台で、新しく連携すると前の別端末に代わります。</p><form method="post" action="/edit-code"><input type="hidden" name="id" value="${esc(id)}"><button type="submit">編集コードを発行</button></form></details>`;
}
function codePage(token){
 const grouped=token.match(/.{8}/g).join('-');
 return wrap(`<section><h2>別の端末で編集するためのコード</h2><p>このコードは15分以内に1回だけ使えます。他の人と共有しないでください。</p><label for="device-code">編集コード</label><input id="device-code" type="text" readonly value="${grouped}" size="36" style="width:min(100%, 24rem); padding:8px; font:inherit"><p>別の端末で<a href="${connectHref}">編集コード入力ページ</a>を開き、コードを貼り付けてください。連携した端末から記事タイトルとURLを編集できます。投稿を削除できるのは登録した端末だけです。</p><p><a href="/#extension">カレンダーに戻る</a></p></section>`);
}
function connectForm(status){
 return `<section id="edit-device"><h2>別の端末で自分の投稿を編集する</h2>${deviceStates.has(status)?notice(status):''}<p>登録した端末の自分の枠で「別の端末で編集する」を開き、発行したコードをこの端末で入力してください。</p><form class="entry" method="post" action="/connect-edit"><label for="connect-code">編集コード</label><input id="connect-code" name="code" maxlength="50" required autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit">この端末を連携</button></form></section>`;
}
function editControl(r,status){
 const prefix='edit-'+r.day;
 return `<details${status==='badedit'?' open':''}><summary>自分の投稿を編集</summary><form class="entry" method="post" action="/edit"><input type="hidden" name="id" value="${esc(r.id)}"><label for="${prefix}-title">記事タイトル／予定テーマ（任意）</label><input id="${prefix}-title" name="title" maxlength="120" value="${esc(r.title)}"><label for="${prefix}-url">記事URL（任意）</label><input id="${prefix}-url" name="url" type="url" inputmode="url" maxlength="1500" placeholder="https://…" value="${esc(r.url)}"><button type="submit">変更を保存</button></form></details>`;
}
function deleteControl(id){
 return `<details><summary>自分の投稿を削除</summary><p>カレンダーから投稿を削除します。この操作は取り消せません。</p><form method="post" action="/delete"><input type="hidden" name="id" value="${esc(id)}"><button type="submit" class="muted">削除する</button></form></details>`;
}
async function home(url,env,owner){
 const {results}=await env.DB.prepare('SELECT id,day,author,title,url,profile_url,owner_hash,editor_hash FROM extension_entries WHERE approved=1 ORDER BY day').all();
 const active=registrationOpen(env), status=url.searchParams.get('status');
 const open=days.filter(d=>!results.some(r=>r.day===d));
 const listed=days.map(d=>{const r=results.find(x=>x.day===d);return `<li class="slot"><time datetime="${d}">${dayText(d)}</time><div>${r?`<h3>${article(r)}</h3><div class="hint">${author(r)}${r.url?'':'記事URLは後日'}</div>${owner&&(r.owner_hash===owner||r.editor_hash===owner)?editControl(r,status)+(r.owner_hash===owner?codeControl(r.id)+deleteControl(r.id):''):''}`:`<p class="empty">${active?'募集中':'掲載なし'}</p>${active?`<a class="reserve" href="/?day=${d}#register">この日に申し込む</a>`:''}`}</div></li>`}).join('');
 return wrap(`<section id="adventar"><div class="kicker">DEC 01–25</div><h2>12月25日まではAdventar</h2><p>元のカレンダーをそのまま表示しています。記事一覧や参加登録は<a href="${original}" target="_blank" rel="noopener noreferrer">Adventar本体を開く</a>。</p><div class="embed"><iframe src="${original}/embed" title="多摩.dev Advent Calendar 2026（12/1〜12/25）" loading="lazy"></iframe></div></section>
 <section id="extension"><div class="kicker">DEC 26–31</div><h2>延長戦の6日間</h2><p>2026年12月26日から12月31日まで。各日先着1枠です。</p>${editStates.has(status)?notice(status):''}<ol class="schedule">${listed}</ol></section>
 <section id="register"><h2>延長戦に申し込む</h2>${editStates.has(status)||deviceStates.has(status)?'':notice(status)}${!active?'<p>延長戦の申込み受付は開いていません。公開済みの記事は引き続き読めます。</p>':open.length?`<p>希望日と表示名だけで申し込めます。記事タイトル・記事URL・プロフィールURLは任意です。登録すると、入力した内容がすぐ公開されます。記事タイトル・URLは、登録したブラウザか連携した端末から編集できます。投稿を削除できるのは登録したブラウザだけです。</p><form class="entry" action="/register" method="post"><label for="day">希望日</label><select id="day" name="day" required>${options(open,url.searchParams.get('day'))}</select>${fields()}<button type="submit">申し込む</button></form>`:'<p>延長枠はすべて埋まりました。</p>'}</section>${url.searchParams.get('connect')==='1'||deviceStates.has(status)?connectForm(status):`<p><a href="${connectHref}">別の端末で編集する（コード入力）</a></p>`}`);
}
const go=(status)=>new Response(null,{status:303,headers:{Location:'/?status='+status+(editStates.has(status)?'#extension':deviceStates.has(status)?'&connect=1#edit-device':'#register'),'Cache-Control':'no-store'}});
const simple=(text,status)=>new Response(text,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
async function post(req,url,env){
 if(req.headers.get('Origin')!==url.origin)return simple('同じページから操作してください。',403);
 if(!['/register','/edit','/delete','/edit-code','/connect-edit'].includes(url.pathname))return simple('ページが見つかりません。',404);
 if(!req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return simple('フォーム形式を確認してください。',415);
 const deleting=url.pathname==='/delete', editing=url.pathname==='/edit', issuing=url.pathname==='/edit-code', connecting=url.pathname==='/connect-edit';
 if(url.pathname==='/register'&&!registrationOpen(env))return simple('延長戦の申込み受付は開いていません。',403);
 const owner=await ownerHash(browserKey(req));
 if(!owner)return go(deleting?'notmine':editing||issuing?'cantedit':connecting?'needcookie':'cookies');
 const ip=req.headers.get('CF-Connecting-IP');
 if(!deleting&&env.SUBMIT_LIMITER&&ip&&!(await env.SUBMIT_LIMITER.limit({key:ip})).success)return simple('少し時間を空けてからお試しください。',429);
 const reader=req.body?.getReader();let size=0;const decoder=new TextDecoder();let raw='';
 if(!reader)return simple('フォームが空です。',400);
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>(deleting||issuing||connecting?1024:32000)){await reader.cancel();return simple('入力が長すぎます。',413)}raw+=decoder.decode(value,{stream:true})}
 const f=new URLSearchParams(raw+decoder.decode());
 if(deleting){
  const id=f.get('id')??'';
  if(!/^[a-f0-9-]{36}$/.test(id))return go('notmine');
  const res=await env.DB.prepare('DELETE FROM extension_entries WHERE id=? AND owner_hash=? AND approved=1').bind(id,owner).run();
  return go(res.meta.changes?'removed':'notmine');
 }
 if(issuing){
  const id=f.get('id')??'';
  if(!/^[a-f0-9-]{36}$/.test(id))return go('cantedit');
  const token=hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash=await ownerHash('edit-code:'+token);
  const res=await env.DB.prepare('UPDATE extension_entries SET edit_code_hash=?, edit_code_expires=? WHERE id=? AND owner_hash=? AND approved=1').bind(hash,utcSeconds()+900,id,owner).run();
  return res.meta.changes?codePage(token):go('cantedit');
 }
 if(connecting){
  const token=(f.get('code')??'').trim().toLowerCase().replace(/[\s-]/g,'');
  if(!/^[a-f0-9]{32}$/.test(token))return go('badcode');
  const hash=await ownerHash('edit-code:'+token);
  // Matching, consuming and pairing happen atomically, so the code cannot be used twice.
  const res=await env.DB.prepare('UPDATE extension_entries SET editor_hash=?, edit_code_hash=NULL, edit_code_expires=NULL WHERE edit_code_hash=? AND edit_code_expires>? AND owner_hash<>? AND approved=1').bind(owner,hash,utcSeconds(),owner).run();
  return go(res.meta.changes?'connected':'badcode');
 }
 if(editing){
  const id=f.get('id')??'';
  if(!/^[a-f0-9-]{36}$/.test(id))return go('cantedit');
  const title=clean(f.get('title'),120), articleUrl=link(f.get('url')?.trim());
  if(!f.has('title')||!f.has('url')||articleUrl===null)return go('badedit');
  const res=await env.DB.prepare('UPDATE extension_entries SET title=?, url=? WHERE id=? AND (owner_hash=? OR editor_hash=?) AND approved=1').bind(title,articleUrl,id,owner,owner).run();
  return go(res.meta.changes?'edited':'cantedit');
 }
 const d=f.get('day'), a=clean(f.get('author'),50), t=clean(f.get('title'),120), l=link(f.get('url')?.trim());
 const profile=link(f.get('profile')?.trim());
 if(!days.includes(d)||!a||l===null||profile===null)return go('invalid');
 // Uniqueness of approved entries per day is enforced by the existing D1 index.
 const res=await env.DB.prepare(`INSERT INTO extension_entries(id,day,author,title,url,profile_url,approved,owner_hash)
   VALUES(?,?,?,?,?,?,1,?) ON CONFLICT DO NOTHING`).bind(crypto.randomUUID(),d,a,t,l,profile,owner).run();
 return go(res.meta.changes?'sent':'taken');
}
export default {async fetch(req,env){
 const url=new URL(req.url);
 try{
  if(!['/','/register','/edit','/delete','/edit-code','/connect-edit'].includes(url.pathname))return simple('ページが見つかりません。',404);
  if(req.method==='POST')return await post(req,url,env);
  if(req.method!=='GET'&&req.method!=='HEAD')return simple('未対応です。',405);
  if(url.pathname!=='/')return simple('ページが見つかりません。',404);
  const key=browserKey(req);
  const res=await home(url,env,await ownerHash(key));
  if(!key&&req.method==='GET'&&(registrationOpen(env)||url.searchParams.get('connect')==='1')){
   res.headers.set('Set-Cookie',cookieName+'='+hex(crypto.getRandomValues(new Uint8Array(32)))+'; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax');
  }
  return res;
 }catch(e){console.error('Calendar request failed:',e?.message);return simple('一時的にカレンダーを表示できません。時間をおいてお試しください。',503)}
}};
