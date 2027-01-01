import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import worker,{selectResult,composePng} from './index.mjs';
import {CARDS} from './cards.generated.mjs';
const origin='https://omikuji.tamadev.jp';
const known='v3.AgE1TBUiC5DV0IK9J7EwJN7UHLXLeFnqSgE1KPMBNUzpCNW_SwHVW2W_';
const keys=['fortune','city','action','value','declaration','event','community'].map(k=>Object.keys(CARDS[k]));
const valid=selectResult(known);assert(valid);assert.equal(valid[0].text,'小吉');assert.equal(valid[1].text,'西多摩 檜原村');
const og=await worker.fetch(new Request(origin+'/r/'+known,{headers:{'User-Agent':'Twitterbot/1.0'}}));
assert.equal(og.status,200);const html=await og.text();assert(html.includes('summary_large_image')&&html.includes(origin+'/og/'+known+'.png')&&html.includes('https://tamadev.jp/omikuji/?result='+known)); 
const image=await worker.fetch(new Request(origin+'/og/'+known+'.png'));assert.equal(image.headers.get('content-type'),'image/png');
assert.deepEqual(new Uint8Array(await image.arrayBuffer()),composePng(valid));
assert.equal((await worker.fetch(new Request(origin+'/og/'+known+'.png',{method:'HEAD'}))).headers.get('content-type'),'image/png');
assert.equal((await worker.fetch(new Request(origin+'/r/bad'))).status,404);
assert.equal((await worker.fetch(new Request(origin+'/r/'+known,{method:'POST'}))).status,405);
let invalid='v3.'+'A'.repeat(56);assert.equal(selectResult(invalid),null);
assert((await (await worker.fetch(new Request(origin+'/r/'+invalid))).text()).includes('share-card.jpg'));
assert.equal((await worker.fetch(new Request(origin+'/og/'+invalid+'.png'))).status,302);
mkdirSync('./test-images',{recursive:true});
const start=performance.now();
for(let i=0;i<100;i++){
 const view=new DataView(new ArrayBuffer(42));let key=j=>Number(keys[j][i%keys[j].length]);
 view.setUint8(0,(key(2)===0?1:0)|(key(6)===0?0:2));view.setUint32(1,20270101);view.setUint32(5,key(0));view.setUint32(9,key(1));view.setUint32(13,key(2));view.setUint32(17,key(3));view.setUint32(21,key(4));view.setUint32(25,0);
 const e=keys[5].map(Number).filter(x=>x===0||x>=20270101);view.setUint32(29,e[i%e.length]);view.setUint8(33,CARDS.advent[i%CARDS.advent.length]);view.setUint32(34,Number(Object.keys(CARDS.talks)[i%Object.keys(CARDS.talks).length]));view.setUint32(38,key(6));
 const token='v3.'+Buffer.from(view.buffer).toString('base64url');const records=selectResult(token);assert(records,token);
 writeFileSync('./test-images/'+i+'.png',composePng(records));
}
console.log('100 token/PNG cases, HTML, redirects, HEAD, invalid/method tests passed, '+Math.round(performance.now()-start)+'ms total');
let max=0;
for(let i=0;i<500;i++){const t=performance.now();composePng(valid);max=Math.max(max,performance.now()-t);}
console.log('warm render max ms',max);
