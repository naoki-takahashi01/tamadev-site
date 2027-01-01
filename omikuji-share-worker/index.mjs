import {CARDS} from './cards.generated.mjs';
const SITE='https://tamadev.jp/omikuji/';
const GENERIC_IMAGE=SITE+'share-card.jpg';
const TOKEN=/^v3\.[A-Za-z0-9_-]{56}$/;
const MOD=65521;
const b64cache=new Map();
function from64(s){
 if(b64cache.has(s))return b64cache.get(s);
 const raw=atob(s),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 b64cache.set(s,bytes);
 return bytes;
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 let v=i;for(let k=0;k<8;k++)v=(v&1)?(0xedb88320^(v>>>1)):(v>>>1);return v>>>0;
});
function pngChunk(type,payload){
 const out=new Uint8Array(payload.length+12),v=new DataView(out.buffer);
 v.setUint32(0,payload.length);
 for(let i=0;i<4;i++)out[4+i]=type.charCodeAt(i);
 out.set(payload,8);
 let crc=0xffffffff;
 for(let i=4;i<8+payload.length;i++)crc=crcTable[(crc^out[i])&255]^(crc>>>8);
 v.setUint32(8+payload.length,(crc^0xffffffff)>>>0);
 return out;
}
function validDate(n){
 if(!Number.isInteger(n)||n<20270101||n>20271231)return false;
 const date=String(n).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
 const d=new Date(date+'T00:00:00Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===date;
}
export function selectResult(token){
 if(typeof token!=='string'||!TOKEN.test(token))return null;
 let b;try{b=Uint8Array.from(atob(token.slice(3).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0));}catch{return null;}
 if(b.length!==42||b[0]>3)return null;
 const v=new DataView(b.buffer),n=i=>v.getUint32(i),flag=b[0];
 const date=n(1),past=n(25),future=n(29);
 if(!validDate(date)||((flag&1)?n(13)!==0:n(13)===0)||((flag&2)?n(38)===0:n(38)!==0))return null;
 if(past&&(!CARDS.events.includes(past)||past>=date))return null;
 if(future&&(!CARDS.events.includes(future)||future<date))return null;
 if(!CARDS.advent.includes(b[33])||!CARDS.talks[n(34)]||CARDS.talks[n(34)]>=date)return null;
 const records=[CARDS.fortune[n(5)],CARDS.city[n(9)],CARDS.action[n(13)],CARDS.value[n(17)],CARDS.declaration[n(21)],CARDS.event[future],CARDS.community[n(38)]];
 return records.every(Boolean)?records:null;
}
export function composePng(records){
 let a=1,b=0;
 const chunks=[from64(CARDS.pngHead)];
 for(const [part,adler,len] of [...records.map(r=>r.strip),CARDS.footer]){
  chunks.push(from64(part));
  const a2=adler&65535,b2=adler>>>16;
  b=(b+b2+(len*(a-1))%MOD)%MOD;
  a=(a+a2-1+MOD)%MOD;
 }
 const tail=new Uint8Array(6);tail[0]=3;tail[1]=0;new DataView(tail.buffer).setUint32(2,((b<<16)|a)>>>0);
 chunks.push(pngChunk('IDAT',tail),from64(CARDS.pngEnd));
 const png=new Uint8Array(chunks.reduce((sum,x)=>sum+x.length,0));
 let offset=0;for(const chunk of chunks){png.set(chunk,offset);offset+=chunk.length;}
 return png;
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function documentHtml(url,token,records){
 const destination=SITE+(token?'?result='+encodeURIComponent(token):'');
 const title=records?'多摩.dev おみくじ 2027：'+records[0].text+'！':'多摩.dev おみくじ 2027';
 const description=records?records[1].text+' ／ '+records[2].text+' ／ '+records[5].text+' ／ '+records[6].text:'多摩で、新しい学びとご縁を。あなたも引いてみよう！';
 const image=records?url.origin+'/og/'+token+'.png':GENERIC_IMAGE;
 const cardUrl=token?url.origin+'/r/'+token:SITE;
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>'+escape(title)+'</title>'
 +'<meta property="og:type" content="website"><meta property="og:site_name" content="多摩.dev"><meta property="og:url" content="'+escape(cardUrl)+'"><meta property="og:title" content="'+escape(title)+'"><meta property="og:description" content="'+escape(description)+'"><meta property="og:image" content="'+escape(image)+'"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="'+escape(description)+'">'
 +'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+escape(title)+'"><meta name="twitter:description" content="'+escape(description)+'"><meta name="twitter:image" content="'+escape(image)+'"><meta name="twitter:image:alt" content="'+escape(description)+'">'
 +'</head><body style="font-family:system-ui,sans-serif;padding:2rem;background:#fffdf7;color:#214d40"><h1>'+escape(title)+'</h1><p><a href="'+escape(destination)+'">多摩.devのおみくじ結果を表示する →</a></p><script>location.replace('+JSON.stringify(destination)+')</script></body></html>';
}
export default {async fetch(request){
 const url=new URL(request.url);
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 if(url.pathname==='/')return Response.redirect(SITE,302);
 const match=url.pathname.match(/^\/r\/(v3\.[A-Za-z0-9_-]{56})$/);
 if(match){
  const token=match[1],records=selectResult(token);
  return new Response(request.method==='HEAD'?null:documentHtml(url,token,records),{headers:{'content-type':'text/html; charset=utf-8','cache-control':records?'public, max-age=3600':'public, max-age=60','x-content-type-options':'nosniff'}});
 }
 const img=url.pathname.match(/^\/og\/(v3\.[A-Za-z0-9_-]{56})\.png$/);
 if(img){
  const records=selectResult(img[1]);if(!records)return Response.redirect(GENERIC_IMAGE,302);
  const png=composePng(records);
  return new Response(request.method==='HEAD'?null:png,{headers:{'content-type':'image/png','content-length':String(png.length),'cache-control':'public, max-age=604800','x-content-type-options':'nosniff'}});
 }
 return new Response('Not found',{status:404,headers:{'content-type':'text/plain; charset=utf-8'}});
}};
