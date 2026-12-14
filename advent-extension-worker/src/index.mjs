const days=['2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31'];
const weekdays=['土','日','月','火','水','木'];
const original='https://adventar.org/calendars/12773';
const esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayText=d=>{const [,m,n]=d.split('-').map(Number);return m+'/'+n+'（'+(weekdays[days.indexOf(d)]??'金')+'）'};
const clean=(s,n)=>typeof s==='string'?s.trim().replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,n):'';
function link(s){if(!s)return ''; if(s.length>1500)return null;try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
const cutoff=Date.parse('2027-01-01T00:00:00+09:00');
const registrationOpen=env=>env.REGISTRATION_OPEN==='true'&&Date.now()<cutoff;
const previewImageHosts=[
 'cdn.image.st-hatena.com','cdn-ak.f.st-hatena.com','ogimage.blog.st-hatena.com',
 'assets.st-note.com','og-image.zenn.dev','static.zenn.studio','cdn.qiita.com',
];
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-src https://adventar.org; img-src "+previewImageHosts.map(host=>'https://'+host).join(' ')+"; frame-ancestors 'self'; form-action 'self'; base-uri 'none'"};
const style=`
.article-card{display:flex;align-items:center;gap:12px;width:min(100%,28rem);margin:9px 0 5px;padding:10px 12px;border:1px solid #87a999;border-radius:10px;background:#edf5ed;color:#174e41;text-decoration:none}.article-card:hover{background:#e1efe3;border-color:#41796a}.article-card-content{flex:1;min-width:0}.article-card-label{display:block;font-weight:750;line-height:1.4}.article-card-domain{display:block;font-size:.82rem;line-height:1.4;color:#456257;overflow-wrap:anywhere}.article-card-mark{display:grid;place-items:center;flex:0 0 32px;height:32px;border-radius:8px;background:#dcebe0;font-size:1.18rem;font-weight:700}
.article-card-rich{display:block;overflow:hidden;padding:0}.article-preview-image{display:block;width:100%;height:auto;aspect-ratio:1200/630;object-fit:contain;background:#e2ece6}.article-preview-body{display:flex;align-items:center;gap:12px;padding:11px 12px}.article-preview-title{display:block;font-weight:750;line-height:1.42}.article-preview-description{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:4px 0;font-size:.85rem;color:#456257}.article-preview-body .article-card-domain{margin-top:4px}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font:16px/1.6 system-ui,sans-serif;color:#173731;background:#f5f5ea;overflow-wrap:anywhere}a{color:#0a5145;text-underline-offset:.18em}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #a5701b;outline-offset:3px}.top{background:#133e35;color:#fff;padding:45px 18px 35px}.inside,main{width:min(100% - 32px,52rem);margin:auto}.top .inside{width:min(100%,52rem)}.tag{font-size:14px;letter-spacing:.12em;font-weight:750;color:#f9d691}.top h1{font-size:clamp(2rem,8vw,3.5rem);line-height:1.18;margin:9px 0}.top p{margin:0;max-width:40rem;color:#e3f3e9}.top nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}.top nav a{background:#f2e5bb;color:#183d32;padding:9px 15px;border-radius:30px;font-weight:700;text-decoration:none}.top nav a:last-child{background:#d9ebdf}section{margin:30px 0}h2{font-size:1.5rem;line-height:1.28;margin:0 0 8px}h3{margin:0;font-size:1.03rem}section p{margin:.35em 0 .8em}.kicker{font-weight:750;color:#68501e;font-size:.88rem;margin-bottom:6px}.embed,.slot,form.entry,.panel{background:#fffdf6;border:1px solid #d5dfd4;border-radius:14px}.embed{padding:8px;overflow:hidden}.embed iframe{display:block;border:0;width:100%;height:410px;background:#fff}.schedule{padding:0;margin:0;list-style:none;display:grid;gap:8px}.slot{display:grid;grid-template-columns:6rem minmax(0,1fr);align-items:start;gap:10px;padding:13px}.slot time{font-weight:800;font-variant-numeric:tabular-nums;color:#164d40}.slot .empty,.hint{color:#566860;font-size:.91rem}.slot p{margin:1px 0}.slot .reserve{font-size:.9rem;white-space:normal}.entry,.panel{padding:16px;margin:12px 0}.entry label{display:block;font-weight:690;margin:12px 0 4px}.entry input,.entry select{width:100%;min-height:44px;font:inherit;color:#173731;background:white;border:1px solid #719083;border-radius:7px;padding:8px}button{min-height:44px;border:0;border-radius:9px;background:#135244;color:#fff;padding:8px 15px;font:inherit;font-weight:750;cursor:pointer}.entry button{margin-top:13px}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions form{margin:0}.muted{background:#e2e8df;color:#163c32}.notice{padding:10px 14px;background:#e5f0d9;border-radius:8px}.bad{background:#f9e2d3}footer{margin:30px 0 24px;color:#425e54;font-size:.91rem}.entry input[type=checkbox]{width:auto;min-height:0}button:disabled{opacity:.55;cursor:wait}.byline{display:flex;align-items:center;gap:6px;flex-wrap:wrap}details summary{cursor:pointer;font-weight:700;margin:12px 0}@media(max-width:460px){.top{padding:28px 16px}.slot{grid-template-columns:5.45rem 1fr;padding:10px;gap:6px}.embed iframe{height:430px}}
`;
function wrap(body){return new Response(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>多摩.dev アドカレ2026｜年末の延長戦</title><style>${style}</style></head><body><header class="top"><div class="inside"><div class="tag">多摩.dev · ADVENT CALENDAR 2026</div><h1>年末の延長戦</h1><p>12月25日で終わらず、大晦日まで。技術の話も、まちの話も、気軽に一つ。</p><nav aria-label="期間を選ぶ"><a href="/#adventar">12/1〜12/25</a><a href="/#extension">12/26〜12/31</a></nav></div></header><main>${body}<footer><a href="https://tamadev.jp/">多摩.dev</a> ・ 元の登録と編集は<a href="${original}">Adventar</a>で行えます。</footer></main></body></html>`,{headers})}
const msg=new Map([
 ['sent','登録しました。カレンダーに公開されました。'],
 ['removed','自分の投稿を削除しました。'],
 ['edited','記事タイトル・URLを保存しました。'],
 ['badedit','記事URLは https:// で始まるURLを入力してください。空欄にもできます。'],
 ['conflict','内容が先に変更されたか、枠が入れ替わりました。現在の内容を確認してから編集してください。'],
 ['restored','選んだ版に戻しました。'],
 ['notrestore','履歴を復元できるのは登録したブラウザだけです。'],
 ['invalid','日付と表示名を入力してください。記事URLとプロフィールURLは https:// から始まるものに限ります。'],
 ['taken','この日はすでに登録されています。空いている日を選んでください。'],
 ['cookies','Cookieを有効にしてから、もう一度お申し込みください。'],
 ['notmine','このブラウザから削除できる投稿が見つかりませんでした。']
]);
const notice=c=>msg.has(c)?'<p role="status" class="notice'+(['sent','removed','edited','restored'].includes(c)?'':' bad')+'">'+msg.get(c)+'</p>':'';
const options=(list,pick)=>list.map(d=>`<option value="${d}" ${d===pick?'selected':''}>${dayText(d)}</option>`).join('');
const fields=()=>`<label for="author">表示名</label><input id="author" name="author" maxlength="50" required><label for="title">記事タイトル／予定テーマ（任意）</label><input id="title" name="title" maxlength="120"><label for="url">記事URL（任意）</label><input id="url" type="url" inputmode="url" name="url" maxlength="1500" placeholder="https://…"><label for="profile">プロフィールURL（任意）</label><input id="profile" type="url" inputmode="url" name="profile" maxlength="1500" placeholder="https://…"><p class="hint">GitHub、X、個人サイトなど</p>`;
const publicEdit=env=>env.PUBLIC_EDIT_ENABLED!=='false';
const articleTitle=r=>esc(r.title||'タイトル未定');
const articleRead=r=>{const u=link(r.url);return u?`<a class="reserve" href="${esc(u)}" target="_blank" rel="noopener noreferrer">記事を読む</a>`:''};
// Fetch only public article paths on supported publishers. Never follow redirects
// or forward cookies, credentials, fragments, or query parameters.
function previewSource(url){
 const normalized=link(url);
 if(!normalized)return null;
 const u=new URL(normalized), h=u.hostname, p=u.pathname;
 const hatena=/^[a-z0-9-]+\.(?:hatenablog\.com|hatenablog\.jp|hatenadiary\.jp|hateblo\.jp|hatena-blog\.jp)$/.test(h)&&/^\/entry\/[A-Za-z0-9_%+./-]+$/.test(p);
 const note=h==='note.com'&&/^\/[A-Za-z0-9_-]+\/n\/n[a-f0-9]+\/?$/.test(p);
 const zenn=h==='zenn.dev'&&/^\/[a-z0-9_-]+\/(?:articles|books)\/[a-z0-9_-]+\/?$/.test(p);
 const qiita=h==='qiita.com'&&/^\/[A-Za-z0-9_-]+\/items\/[a-f0-9]+\/?$/.test(p);
 return !u.port&&(hatena||note||zenn||qiita)?u.origin+p:null;
}
function previewImage(value,source){
 try {
  if(!value)return '';
  const u=new URL(value,source);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.href.length<=2048&&previewImageHosts.includes(u.hostname)?u.href:'';
 }catch{return ''}
}
const previewText=(value,limit)=>clean(value,limit).replace(/\s+/g,' ');
async function extractPreview(response,source){
 if(!response.ok||!response.headers.get('Content-Type')?.toLowerCase().includes('text/html')||!response.body){
  void response.body?.cancel().catch(()=>{});
  return null;
 }
 const reader=response.body.getReader();
 const decoder=new TextDecoder();
 let head='',size=0, done=false;
 try{
  for(;;){
   const chunk=await reader.read();if(chunk.done){done=true;break}
   const usable=chunk.value.subarray(0,131072-size);
   size+=usable.length; head+=decoder.decode(usable,{stream:true});
   const stop=head.search(/<\/head\s*>/i);
   if(stop>=0){head=head.slice(0,stop);break}
   if(size>=131072)break;
  }
 }finally{if(!done)void reader.cancel().catch(()=>{});}
 head+=decoder.decode();
 const og={};
 const fields=new Set(['og:title','og:description','og:image','og:image:secure_url','twitter:image']);
 await new HTMLRewriter().on('meta',{element(m){
  const key=(m.getAttribute('property')||m.getAttribute('name')||'').toLowerCase();
  if(fields.has(key)&&!og[key])og[key]=m.getAttribute('content');
 }}).transform(new Response(head)).text();
 const title=previewText(og['og:title'],200),description=previewText(og['og:description'],240);
 const image=['og:image:secure_url','og:image','twitter:image'].map(k=>previewImage(og[k],source)).find(Boolean)||'';
 return title||image?{title,description,image}:null;
}
async function articlePreview(value,requestUrl,ctx){
 const source=previewSource(value);
 if(!source||typeof HTMLRewriter==='undefined')return null;
 const store=globalThis.caches?.default;
 let key;
 if(store){
  try{
   key=new Request(new URL('/_preview-cache/v1/'+await ownerHash(source),requestUrl.origin));
   const hit=await store.match(key);
   if(hit)return await hit.json();
  }catch{/* a cache failure must not break the page */}
 }
 let data=null;
 try{
  const response=await fetch(source,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(2300)});
  data=await extractPreview(response,source);
 }catch{/* keep a working reading link even when the upstream is unavailable */}
 if(store&&key&&ctx){
  ctx.waitUntil(store.put(key,Response.json(data,{headers:{'Cache-Control':data?'public, max-age=21600':'public, max-age=180'}})).catch(()=>{}));
 }
 return data;
}
function articleCard(r,preview){
 const url=link(r.url);
 if(!url)return '';
 const host=esc(new URL(url).hostname),a=`href="${esc(url)}" target="_blank" rel="noopener noreferrer"`;
 const arrow='<span class="article-card-mark" aria-hidden="true">↗</span>';
 if(!preview)return `<a class="article-card" ${a}><span class="article-card-content"><span class="article-card-label">記事を読む</span><span class="article-card-domain">${host}</span></span>${arrow}</a>`;
 const image=preview.image?`<img class="article-preview-image" src="${esc(preview.image)}" alt="" width="1200" height="630" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:'';
 return `<a class="article-card article-card-rich" ${a}>${image}<span class="article-preview-body"><span class="article-card-content"><span class="article-preview-title">${esc(preview.title||r.title||'記事を読む')}</span>${preview.description?`<span class="article-preview-description">${esc(preview.description)}</span>`:''}<span class="article-card-domain">${host}</span></span>${arrow}</span></a>`;
}
const editHref=day=>'/edit?day='+day;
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
const homeStates=new Set(['edited','restored']);
const idOK=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const version=v=>typeof v==='string'&&/^(0|[1-9]\d{0,11})$/.test(v)?Number(v):null;
const latest=`COALESCE((SELECT MAX(h.revision) FROM extension_article_history h WHERE h.entry_id=extension_entries.id),0)`;
const articleRecord=(env,day)=>env.DB.prepare(`SELECT id,day,author,title,url,owner_hash,${latest} AS revision FROM extension_entries WHERE day=? AND approved=1`).bind(day).first();

async function editPage(url,env,owner){
 const day=url.searchParams.get('day');
 if(!days.includes(day))return simple('ページが見つかりません。',404);
 const r=await articleRecord(env,day);
 if(!r)return simple('この日の掲載枠はありません。',404);
 const mine=!!owner&&owner===r.owner_hash;
 const status=url.searchParams.get('status');
 const common=`<input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="day" value="${day}"><input type="hidden" name="revision" value="${r.revision}">`;
 const form=publicEdit(env)?`<p>ログイン不要で、記事タイトルとURLだけ編集できます。日付・投稿者名・プロフィールは変わりません。</p><form class="entry" method="post" action="/edit">${common}<label for="edit-title">記事タイトル／予定テーマ（任意）</label><input id="edit-title" name="title" maxlength="120" value="${esc(r.title)}"><label for="edit-url">記事URL（任意）</label><input id="edit-url" name="url" type="url" inputmode="url" maxlength="1500" placeholder="https://…" value="${esc(r.url)}"><button type="submit">変更を保存</button></form>`:'<p>現在、記事の公開編集を停止しています。</p>';
 let history='';
 if(mine){
  const {results}=await env.DB.prepare("SELECT revision,title,url,strftime('%Y/%m/%d %H:%M',saved_at,'unixepoch','+9 hours') AS saved_jst FROM extension_article_history WHERE entry_id=? AND (revision=1 OR revision>?) ORDER BY revision DESC").bind(r.id,Math.max(0,r.revision-20)).all();
  if(results.length)history=`<details><summary>変更履歴・復元（登録したブラウザのみ）</summary><ol>${results.map(h=>`<li class="panel"><p><strong>${esc(h.title||'タイトル未定')}</strong></p><p>${esc(h.url||'URL未登録')}</p><p class="hint">${esc(h.saved_jst)} に変更される前の内容${h.revision===1?'（最初の版）':''}</p><form method="post" action="/restore">${common}<input type="hidden" name="target" value="${h.revision}"><button class="muted" type="submit">この版に戻す</button></form></li>`).join('')}</ol></details>`;
 }
 return wrap(`<section id="edit"><p><a href="/#slot-${day}">カレンダーに戻る</a></p><h2>${dayText(day)}の記事情報を編集</h2><p>投稿者：${esc(r.author)} ${articleRead(r)}</p>${['badedit','conflict','notrestore'].includes(status)?notice(status):''}${form}${history}</section>`);
}
function deleteControl(id){
 return `<details><summary>自分の投稿を削除</summary><p>カレンダーから投稿を削除します。この操作は取り消せません。</p><form method="post" action="/delete"><input type="hidden" name="id" value="${esc(id)}"><button type="submit" class="muted">削除する</button></form></details>`;
}
async function home(url,env,owner,ctx){
 const {results}=await env.DB.prepare('SELECT id,day,author,title,url,profile_url,owner_hash FROM extension_entries WHERE approved=1 ORDER BY day').all();
 const active=registrationOpen(env), status=url.searchParams.get('status');
 const open=days.filter(d=>!results.some(r=>r.day===d));
 const previews=new Map(await Promise.all(results.filter(r=>days.includes(r.day)&&r.url).map(async r=>[r.day,await articlePreview(r.url,url,ctx)])));
 const listed=days.map(d=>{const r=results.find(x=>x.day===d);return `<li class="slot" id="slot-${d}"><time datetime="${d}">${dayText(d)}</time><div>${r?`<h3>${publicEdit(env)?`<a href="${editHref(d)}">${articleTitle(r)}</a>`:articleTitle(r)}</h3><div class="hint">${author(r)}${link(r.url)?'':'記事URLは後日'}</div>${articleCard(r,previews.get(d))}${owner&&r.owner_hash===owner?`<p><a class="reserve" href="${editHref(d)}">変更履歴・復元</a></p>`+deleteControl(r.id):''}`:`<p class="empty">${active?'募集中':'掲載なし'}</p>${active?`<a class="reserve" href="/?day=${d}#register">この日に申し込む</a>`:''}`}</div></li>`}).join('');
 return wrap(`<section id="adventar"><div class="kicker">DEC 01–25</div><h2>12月25日まではAdventar</h2><p>元のカレンダーをそのまま表示しています。記事一覧や参加登録は<a href="${original}" target="_blank" rel="noopener noreferrer">Adventar本体を開く</a>。</p><div class="embed"><iframe src="${original}/embed" title="多摩.dev Advent Calendar 2026（12/1〜12/25）" loading="lazy"></iframe></div></section>
 <section id="extension"><div class="kicker">DEC 26–31</div><h2>延長戦の6日間</h2><p>2026年12月26日から12月31日まで。各日先着1枠です。</p>${publicEdit(env)?'<p class="hint">記事名をタップすると、ログインせずに記事名・URLを編集できます。記事を開くには、その下のリンクカードを選んでください。</p>':''}${homeStates.has(status)?notice(status):''}<ol class="schedule">${listed}</ol></section>
 <section id="register"><h2>延長戦に申し込む</h2>${homeStates.has(status)?'':notice(status)}${!active?'<p>延長戦の申込み受付は開いていません。公開済みの記事は引き続き読めます。</p>':open.length?`<p>希望日と表示名だけで申し込めます。記事タイトル・記事URL・プロフィールURLは任意です。登録すると、入力した内容がすぐ公開されます。記事タイトル・URLの公開編集が有効な場合は誰でも編集できます。履歴の確認・復元と投稿の削除は登録したブラウザだけです。</p><form class="entry" action="/register" method="post"><label for="day">希望日</label><select id="day" name="day" required>${options(open,url.searchParams.get('day'))}</select>${fields()}<button type="submit">申し込む</button></form>`:'<p>延長枠はすべて埋まりました。</p>'}</section>`);
}
const go=(status,day)=>new Response(null,{status:303,headers:{Location:day?homeStates.has(status)?'/?status='+status+'#extension':editHref(day)+'&status='+status:'/?status='+status+'#register','Cache-Control':'no-store'}});
const simple=(text,status)=>new Response(text,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
async function post(req,url,env){
 if(req.headers.get('Origin')!==url.origin)return simple('同じページから操作してください。',403);
 if(!['/register','/edit','/delete','/restore'].includes(url.pathname))return simple('ページが見つかりません。',404);
 if(!req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return simple('フォーム形式を確認してください。',415);
 const deleting=url.pathname==='/delete', editing=url.pathname==='/edit', restoring=url.pathname==='/restore';
 if(url.pathname==='/register'&&!registrationOpen(env))return simple('延長戦の申込み受付は開いていません。',403);
 const owner=await ownerHash(browserKey(req));
 if(!owner&&!editing&&!restoring)return go(deleting?'notmine':'cookies');
 const ip=req.headers.get('CF-Connecting-IP');
 if(!deleting&&env.SUBMIT_LIMITER&&ip&&!(await env.SUBMIT_LIMITER.limit({key:ip})).success)return simple('少し時間を空けてからお試しください。',429);
 const reader=req.body?.getReader();let size=0;const decoder=new TextDecoder();let raw='';
 if(!reader)return simple('フォームが空です。',400);
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>(deleting||restoring?1024:32000)){await reader.cancel();return simple('入力が長すぎます。',413)}raw+=decoder.decode(value,{stream:true})}
 const f=new URLSearchParams(raw+decoder.decode());
 if(deleting){
  const id=f.get('id')??'';
  if(!/^[a-f0-9-]{36}$/.test(id))return go('notmine');
  const res=await env.DB.prepare('DELETE FROM extension_entries WHERE id=? AND owner_hash=? AND approved=1').bind(id,owner).run();
  return go(res.meta.changes?'removed':'notmine');
 }
 if(editing||restoring){
  if(editing&&!publicEdit(env))return simple('現在、記事の公開編集を停止しています。',403);
  const day=f.get('day'), id=f.get('id'), rev=version(f.get('revision'));
  if(!days.includes(day)||!idOK(id)||rev===null)return simple('対象の日付・版を確認してください。',400);
  let title=clean(f.get('title'),120), articleUrl=link(f.get('url')?.trim());
  if(restoring){
   if(!owner)return go('notrestore',day);
   const target=version(f.get('target'));
   if(!target)return simple('復元する版を確認してください。',400);
   const previous=await env.DB.prepare(`SELECT h.title,h.url FROM extension_article_history h JOIN extension_entries e ON e.id=h.entry_id
    WHERE e.id=? AND e.day=? AND e.approved=1 AND e.owner_hash=? AND h.revision=?`).bind(id,day,owner,target).first();
   if(!previous)return go('notrestore',day);
   title=previous.title;
   articleUrl=link(previous.url);
  }
  if((editing&&(!f.has('title')||!f.has('url')))||articleUrl===null)return go('badedit',day);
  const current=await articleRecord(env,day);
  if(!current||current.id!==id||current.revision!==rev)return go('conflict',day);
  if(restoring&&current.owner_hash!==owner)return go('notrestore',day);
  if(current.title===title&&current.url===articleUrl)return go(restoring?'restored':'edited',day);
  const op=crypto.randomUUID();
  // Compare the submitted revision and save the replaced data + new entry atomically.
  const [saved,updated]=await env.DB.batch([
   env.DB.prepare(`INSERT INTO extension_article_history(entry_id,revision,operation_id,title,url)
    SELECT id,?,?,title,url FROM extension_entries WHERE id=? AND day=? AND approved=1 AND ${latest}=?${restoring?' AND owner_hash=?':''}`).bind(rev+1,op,id,day,rev,...(restoring?[owner]:[])),
   env.DB.prepare(`UPDATE extension_entries SET title=?,url=? WHERE id=? AND EXISTS
    (SELECT 1 FROM extension_article_history WHERE entry_id=? AND revision=? AND operation_id=?)`).bind(title,articleUrl,id,id,rev+1,op)
  ]);
  return go(saved.meta.changes&&updated.meta.changes?(restoring?'restored':'edited'):'conflict',day);
 }
 const d=f.get('day'), a=clean(f.get('author'),50), t=clean(f.get('title'),120), l=link(f.get('url')?.trim());
 const profile=link(f.get('profile')?.trim());
 if(!days.includes(d)||!a||l===null||profile===null)return go('invalid');
 // Uniqueness of approved entries per day is enforced by the existing D1 index.
 const res=await env.DB.prepare(`INSERT INTO extension_entries(id,day,author,title,url,profile_url,approved,owner_hash)
   VALUES(?,?,?,?,?,?,1,?) ON CONFLICT DO NOTHING`).bind(crypto.randomUUID(),d,a,t,l,profile,owner).run();
 return go(res.meta.changes?'sent':'taken');
}
export { previewSource, previewImage, extractPreview, articleCard };
export default {async fetch(req,env,ctx){
 const url=new URL(req.url);
 try{
  if(!['/','/register','/edit','/delete','/restore'].includes(url.pathname))return simple('ページが見つかりません。',404);
  if(req.method==='POST')return await post(req,url,env);
  if(req.method!=='GET'&&req.method!=='HEAD')return simple('未対応です。',405);
  const key=browserKey(req);
  if(url.pathname==='/edit')return await editPage(url,env,await ownerHash(key));
  if(url.pathname!=='/')return simple('ページが見つかりません。',404);
  const res=await home(url,env,await ownerHash(key),ctx);
  if(!key&&req.method==='GET'&&registrationOpen(env)){
   res.headers.set('Set-Cookie',cookieName+'='+hex(crypto.getRandomValues(new Uint8Array(32)))+'; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax');
  }
  return res;
 }catch(e){console.error('Calendar request failed:',e?.message);return simple('一時的にカレンダーを表示できません。時間をおいてお試しください。',503)}
}};
