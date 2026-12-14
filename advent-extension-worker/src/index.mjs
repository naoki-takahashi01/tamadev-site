const days=['2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31'];
const weekdays=['土','日','月','火','水','木'];
const original='https://adventar.org/calendars/12773';
const esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayText=d=>{const [,m,n]=d.split('-').map(Number);return m+'/'+n+'（'+(weekdays[days.indexOf(d)]??'金')+'）'};
const clean=(s,n)=>typeof s==='string'?s.trim().replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,n):'';
function link(s){if(!s)return ''; if(s.length>1500)return null;try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
import {isAdmin} from './access.mjs';
// Retain only the 128x128 image chunk. Some browsers wrap it in VP8X
// with a color profile; never preserve metadata or multiple image frames.
function avatar(value){
 if(!value)return '';
 if(value.length>24576||!(/^[A-Za-z0-9+/]+={0,2}$/).test(value)||value.length%4)return null;
 try{
  const raw=atob(value);
  const n=i=>raw.charCodeAt(i);
  const le=i=>n(i)+n(i+1)*256+n(i+2)*65536+n(i+3)*16777216;
  if(btoa(raw)!==value||raw.length<25||raw.slice(0,4)!=='RIFF'||raw.slice(8,12)!=='WEBP'||le(4)!==raw.length-8)return null;
  let image='';
  for(let i=12;i<raw.length;){
   if(i+8>raw.length)return null;
   const type=raw.slice(i,i+4), len=le(i+4), p=i+8, end=p+len+(len%2);
   if(end>raw.length)return null;
   if(type==='VP8 '||type==='VP8L'){
    if(image)return null;
    if(type==='VP8 '){
     if(len<10||n(p)%2||raw.slice(p+3,p+6)!=='\x9d\x01\x2a')return null;
     if(((n(p+6)+256*n(p+7))&16383)!==128||((n(p+8)+256*n(p+9))&16383)!==128)return null;
    }else{
     if(len<5||n(p)!==47||n(p+4)>>5)return null;
     if(1+n(p+1)+(n(p+2)&63)*256!==128||1+(n(p+2)>>6)+n(p+3)*4+(n(p+4)&15)*1024!==128)return null;
    }
    image=raw.slice(i,p+len)+(len%2?'\0':'');
   }else if(type==='VP8X'){
    if(i!==12||len!==10||n(p)&2)return null;
   }else if(!['ICCP','ALPH','EXIF','XMP '].includes(type))return null;
   i=end;
  }
  if(!image)return null;
  const size=image.length+4;
  return btoa('RIFF'+String.fromCharCode(size&255,(size>>8)&255,(size>>16)&255,(size>>24)&255)+'WEBP'+image);
 }catch{return null}
}
const avatarScript=String.raw`
for(const picker of document.querySelectorAll('[data-avatar]')){
 const form=picker.form, hidden=form.elements.avatar, status=picker.nextElementSibling, submit=form.querySelector('button:not([type=button])');
 picker.closest('[hidden]').hidden=false;
 let seq=0;
 picker.addEventListener('change',async()=>{
  const serial=++seq; hidden.value=''; status.textContent=''; submit.disabled=false;
  const file=picker.files[0]; if(!file)return;
  submit.disabled=true;
  let url;
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error();
   url=URL.createObjectURL(file);
   const image=new Image(); image.src=url; await image.decode();
   if(seq!==serial)return;
   const canvas=document.createElement('canvas'); canvas.width=canvas.height=128;
   const ctx=canvas.getContext('2d',{alpha:false}); ctx.fillStyle='#ffffff';ctx.fillRect(0,0,128,128);
   const side=Math.min(image.naturalWidth,image.naturalHeight);
   ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,128,128);
   const result=canvas.toDataURL('image/webp',.8);
   if(!result.startsWith('data:image/webp;base64,')||result.length>24598)throw Error();
   hidden.value=result.slice('data:image/webp;base64,'.length);
   status.textContent='アイコンを添付しました。';
  }catch{
   if(seq===serial){picker.value='';status.textContent='画像を添付できませんでした。5 MB以下のJPEG・PNG・WebPをお試しください。画像なしでも送信できます。'}
  }finally{if(url)URL.revokeObjectURL(url);if(seq===serial)submit.disabled=false}
 });
}
`;
const cutoff=Date.parse('2027-01-01T00:00:00+09:00');
const registrationOpen=env=>env.REGISTRATION_OPEN==='true'&&Date.now()<cutoff;
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src data: blob:; frame-src https://adventar.org; frame-ancestors 'self'; form-action 'self'; base-uri 'none'"};
const style=`
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font:16px/1.6 system-ui,sans-serif;color:#173731;background:#f5f5ea;overflow-wrap:anywhere}a{color:#0a5145;text-underline-offset:.18em}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #a5701b;outline-offset:3px}.top{background:#133e35;color:#fff;padding:45px 18px 35px}.inside,main{width:min(100% - 32px,52rem);margin:auto}.top .inside{width:min(100%,52rem)}.tag{font-size:14px;letter-spacing:.12em;font-weight:750;color:#f9d691}.top h1{font-size:clamp(2rem,8vw,3.5rem);line-height:1.18;margin:9px 0}.top p{margin:0;max-width:40rem;color:#e3f3e9}.top nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}.top nav a{background:#f2e5bb;color:#183d32;padding:9px 15px;border-radius:30px;font-weight:700;text-decoration:none}.top nav a:last-child{background:#d9ebdf}section{margin:30px 0}h2{font-size:1.5rem;line-height:1.28;margin:0 0 8px}h3{margin:0;font-size:1.03rem}section p{margin:.35em 0 .8em}.kicker{font-weight:750;color:#68501e;font-size:.88rem;margin-bottom:6px}.embed,.slot,form.entry,.panel{background:#fffdf6;border:1px solid #d5dfd4;border-radius:14px}.embed{padding:8px;overflow:hidden}.embed iframe{display:block;border:0;width:100%;height:410px;background:#fff}.schedule{padding:0;margin:0;list-style:none;display:grid;gap:8px}.slot{display:grid;grid-template-columns:6rem minmax(0,1fr);align-items:start;gap:10px;padding:13px}.slot time{font-weight:800;font-variant-numeric:tabular-nums;color:#164d40}.slot .empty,.hint{color:#566860;font-size:.91rem}.slot p{margin:1px 0}.slot .reserve{font-size:.9rem;white-space:normal}.entry,.panel{padding:16px;margin:12px 0}.entry label{display:block;font-weight:690;margin:12px 0 4px}.entry input,.entry select{width:100%;min-height:44px;font:inherit;color:#173731;background:white;border:1px solid #719083;border-radius:7px;padding:8px}button{min-height:44px;border:0;border-radius:9px;background:#135244;color:#fff;padding:8px 15px;font:inherit;font-weight:750;cursor:pointer}.entry button{margin-top:13px}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions form{margin:0}.muted{background:#e2e8df;color:#163c32}.notice{padding:10px 14px;background:#e5f0d9;border-radius:8px}.bad{background:#f9e2d3}footer{margin:30px 0 24px;color:#425e54;font-size:.91rem}.entry input[type=checkbox]{width:auto;min-height:0}button:disabled{opacity:.55;cursor:wait}.byline{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.avatar{width:26px;height:26px;object-fit:cover;border-radius:50%}details summary{cursor:pointer;font-weight:700;margin:12px 0}@media(max-width:460px){.top{padding:28px 16px}.slot{grid-template-columns:5.45rem 1fr;padding:10px;gap:6px}.embed iframe{height:430px}}
`;
function wrap(body,admin){return new Response(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>多摩.dev アドカレ2026｜年末の延長戦</title><style>${style}</style><script src="/avatar.js" defer></script></head><body><header class="top"><div class="inside"><div class="tag">多摩.dev · ADVENT CALENDAR 2026</div><h1>年末の延長戦</h1><p>12月25日で終わらず、大晦日まで。技術の話も、まちの話も、気軽に一つ。</p><nav aria-label="期間を選ぶ"><a href="/#adventar">12/1〜12/25</a><a href="/#extension">12/26〜12/31</a></nav></div></header><main>${body}<footer><a href="https://tamadev.jp/">多摩.dev</a> ・ 元の登録と編集は<a href="${original}">Adventar</a>で行えます。 ・ <a href="/manage">主催者用</a></footer></main></body></html>`,{headers})}
const msg={
sent:'申込みを受け付けました。主催者の確認後にカレンダーに表示されます。',invalid:'日付と表示名を入力してください。記事URLとプロフィールURLは https:// から始まるものに限ります。',badimage:'画像を読み取れませんでした。選び直すか、画像なしでお申し込みください。',taken:'この日には公開済みの枠があるか、同じ名前で申込み済みです。空いている日をご確認ください。',done:'変更を反映しました。',busy:'この日にはすでに公開済みの枠があります。先に公開済みの枠を確認してください。'
};
const notice=c=>msg[c]?'<p role="status" class="notice'+(['invalid','badimage','taken','busy'].includes(c)?' bad':'')+'">'+msg[c]+'</p>':'';
const options=(list,pick)=>list.map(d=>`<option value="${d}" ${d===pick?'selected':''}>${dayText(d)}</option>`).join('');
const fields=(r={}, prefix="")=>`<label for="${prefix}author">表示名</label><input id="${prefix}author" name="author" value="${esc(r.author)}" maxlength="50" required><label for="${prefix}title">記事タイトル／予定テーマ（任意）</label><input id="${prefix}title" name="title" value="${esc(r.title)}" maxlength="120"><label for="${prefix}url">記事URL（あとからでも可）</label><input id="${prefix}url" type="url" inputmode="url" name="url" value="${esc(r.url)}" maxlength="1500" placeholder="https://…"><label for="${prefix}profile">プロフィールURL（任意）</label><input id="${prefix}profile" type="url" inputmode="url" name="profile" value="${esc(r.profile_url)}" maxlength="1500" placeholder="https://…"><p class="hint">GitHub、X、個人サイトなど</p><div hidden><label for="${prefix}avatar-file">アイコン画像（任意、5 MBまで）</label><input id="${prefix}avatar-file" type="file" data-avatar accept="image/jpeg,image/png,image/webp"><p class="hint" role="status"></p><input type="hidden" name="avatar" value=""></div>${r.avatar_webp?`<label><input type="checkbox" name="remove_avatar" value="1"> 登録済みのアイコン画像を削除する</label>`:''}`;
function article(r){const url=link(r.url); const label=esc(r.title||(url?'記事を読む':'タイトル未定'));return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:label}
function author(r){
 const profile=link(r.profile_url);
 const icon=avatar(r.avatar_webp);
 const name=esc(r.author);
 return `<span class="byline">${icon?`<img class="avatar" src="data:image/webp;base64,${icon}" alt="" width="26" height="26">`:''}${profile?`<a href="${esc(profile)}" target="_blank" rel="noopener noreferrer">${name}</a>`:name}</span>`;
}
async function home(url,env,admin){
 const {results}=await env.DB.prepare('SELECT day,author,title,url,profile_url,avatar_webp FROM extension_entries WHERE approved=1 ORDER BY day').all();
 const active=registrationOpen(env);
 const open=days.filter(d=>!results.some(r=>r.day===d));
 const listed=days.map(d=>{const r=results.find(x=>x.day===d);return `<li class="slot"><time datetime="${d}">${dayText(d)}</time><div>${r?`<h3>${article(r)}</h3><div class="hint">${author(r)}${r.url?'':'記事URLは後日'}</div>`:`<p class="empty">${active?'募集中':'掲載なし'}</p>${active?`<a class="reserve" href="/?day=${d}#register">この日に申し込む</a>`:''}`}</div></li>`}).join('');
 return wrap(`<section id="adventar"><div class="kicker">DEC 01–25</div><h2>12月25日まではAdventar</h2><p>元のカレンダーをそのまま表示しています。記事一覧や参加登録は<a href="${original}" target="_blank" rel="noopener noreferrer">Adventar本体を開く</a>。</p><div class="embed"><iframe src="${original}/embed" title="多摩.dev Advent Calendar 2026（12/1〜12/25）" loading="lazy"></iframe></div></section>
 <section id="extension"><div class="kicker">DEC 26–31</div><h2>延長戦の6日間</h2><p>2026年12月26日から12月31日まで。各日1枠です。</p><ol class="schedule">${listed}</ol></section>
 <section id="register"><h2>延長戦に申し込む</h2>${notice(url.searchParams.get('status'))}${!active?'<p>延長戦の申込み受付は開いていません。公開済みの記事は引き続き読めます。</p>':open.length?`<p>希望日と表示名だけで申し込めます。記事タイトル・記事URL・プロフィールURL・アイコン画像は任意です。入力内容は、主催者が確認してから公開されます。修正・URL追記は主催者にお知らせください。</p><form class="entry" action="/register" method="post"><label for="day">希望日</label><select id="day" name="day" required>${options(open,url.searchParams.get('day'))}</select>${fields()}<button type="submit">申し込む</button></form>`:'<p>延長枠はすべて埋まりました。</p>'}</section>`,admin);
}
const buttonForm=(id,op,label,cls='')=>`<form method="post" action="/manage/action"><input type="hidden" name="id" value="${esc(id)}"><button name="action" value="${op}" class="${cls}">${label}</button></form>`;
async function manage(url,env){
 const {results}=await env.DB.prepare('SELECT * FROM extension_entries ORDER BY day, approved DESC, created').all();
 const archived=results.filter(r=>!days.includes(r.day));
 const archive=archived.length?`<h3>対象期間外（保存済み）</h3><ul>${archived.map(r=>`<li>${dayText(r.day)} ・ ${esc(r.author)}：${article(r)}（${r.approved?'公開設定あり':'確認待ち'}）</li>`).join('')}</ul>`:'';
 const listing=(approved)=>results.filter(r=>days.includes(r.day)&&r.approved===approved).map(r=>`<div class="panel"><h3>${dayText(r.day)}</h3>${author(r)}<p>${article(r)}</p><div class="actions">${approved?buttonForm(r.id,'unpublish','非公開に戻す','muted'):buttonForm(r.id,'approve','公開')+buttonForm(r.id,'discard','申込みを削除','muted')}</div>${approved?`<details><summary>タイトル・プロフィールなどを編集</summary><form class="entry" method="post" action="/manage/edit"><input type="hidden" name="id" value="${esc(r.id)}">${fields(r, "row-"+r.id+"-")}<button>保存</button></form></details>`:''}</div>`).join('')||'<p>まだありません。</p>';
 return wrap(`<section><h2>主催者用</h2>${notice(url.searchParams.get('status'))}<p>同じ日に公開できるのは1件です。記事URLやテーマをあとから更新できます。</p><h3>確認待ち</h3>${listing(0)}<h3>公開済み</h3>${listing(1)}${archive}<details><summary>主催者が直接登録する</summary><form class="entry" action="/manage/edit" method="post"><label for="day">日付</label><select id="day" name="day">${options(days,'')}</select>${fields()}<button>登録して公開</button></form></details></section>`,true)
}
const go=(path,status,hash='')=>new Response(null,{status:303,headers:{Location:path+'?status='+status+hash,'Cache-Control':'no-store'}});
const simple=(text,status)=>new Response(text,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
async function post(req,url,env,admin){
 if(req.headers.get('Origin')!==url.origin)return simple('同じページから操作してください。',403);
 if(url.pathname.startsWith('/manage/')&&!admin)return simple('主催者のみ操作できます。',403);
 if(!['/register','/manage/edit','/manage/action'].includes(url.pathname))return simple('ページが見つかりません。',404);
 if(!req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return simple('フォーム形式を確認してください。',415);
 const reader=req.body?.getReader();let size=0;const decoder=new TextDecoder();let raw='';
 if(!reader)return simple('フォームが空です。',400);
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>100000){await reader.cancel();return simple('入力が長すぎます。',413)}raw+=decoder.decode(value,{stream:true})}
 const f=new URLSearchParams(raw+decoder.decode());
 const id=f.get('id')??'', d=f.get('day'), a=clean(f.get('author'),50), t=clean(f.get('title'),120), l=link(f.get('url')?.trim());
 const profile=link(f.get('profile')?.trim()), icon=avatar(f.get('avatar'));
 if(url.pathname==='/register'){
  if(!registrationOpen(env))return simple('延長戦の申込み受付は開いていません。',403);
  const ip=req.headers.get('CF-Connecting-IP');
  if(env.SUBMIT_LIMITER&&ip&&!(await env.SUBMIT_LIMITER.limit({key:ip})).success)return simple('少し時間を空けてからお試しください。',429);
  if(icon===null)return go('/','badimage','#register');
  if(!days.includes(d)||!a||l===null||profile===null)return go('/','invalid','#register');
  const res=await env.DB.prepare(`INSERT OR IGNORE INTO extension_entries(id,day,author,title,url,profile_url,avatar_webp)
    SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM extension_entries WHERE day=? AND approved=1)
    AND (SELECT count(*) FROM extension_entries WHERE day=? AND approved=0)<15`).bind(crypto.randomUUID(),d,a,t,l,profile,icon,d,d).run();
  return go('/',res.meta.changes?'sent':'taken','#register');
 }
 if(url.pathname==='/manage/edit'){
  if(icon===null)return go('/manage','badimage');
  if(!a||l===null||profile===null)return go('/manage','invalid');
  if(id){
   const nextIcon=f.get('remove_avatar')==='1'?'':icon||null;
   await env.DB.prepare('UPDATE extension_entries SET author=?,title=?,url=?,profile_url=COALESCE(?,profile_url),avatar_webp=COALESCE(?,avatar_webp) WHERE id=? AND approved=1').bind(a,t,l,f.has('profile')?profile:null,nextIcon,id).run();
   return go('/manage','done')
  }
  if(!days.includes(d))return go('/manage','invalid');
  const res=await env.DB.prepare('INSERT OR IGNORE INTO extension_entries(id,day,author,title,url,profile_url,avatar_webp,approved) VALUES(?,?,?,?,?,?,?,1)').bind(crypto.randomUUID(),d,a,t,l,profile,icon).run();
  return go('/manage',res.meta.changes?'done':'busy');
 }
 const op=f.get('action');
 const sql={approve:'UPDATE OR IGNORE extension_entries SET approved=1 WHERE id=? AND approved=0',unpublish:'UPDATE OR IGNORE extension_entries SET approved=0 WHERE id=? AND approved=1',discard:'DELETE FROM extension_entries WHERE id=? AND approved=0'}[op];
 if(!sql||typeof sql!=='string')return simple('操作が正しくありません。',400);
 const res=await env.DB.prepare(sql).bind(id).run();return go('/manage',res.meta.changes?'done':'busy');
}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url);
 try{
  const management=url.pathname==='/manage'||url.pathname.startsWith('/manage/');
  const admin=management&&await isAdmin(req,env,ctx);
  if(management&&!admin)return simple('主催者のみ閲覧・操作できます。',403);
  if(req.method==='POST')return await post(req,url,env,admin);
  if(req.method!=='GET'&&req.method!=='HEAD')return simple('未対応です。',405);
  if(url.pathname==='/avatar.js')return new Response(avatarScript,{headers:{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}});
  if(url.pathname==='/manage'){
   return await manage(url,env);
  }
  return url.pathname==='/'?await home(url,env,admin):simple('ページが見つかりません。',404);
 }catch(e){console.error('Calendar request failed:',e?.message);return simple('一時的にカレンダーを表示できません。時間をおいてお試しください。',503)}
}};
