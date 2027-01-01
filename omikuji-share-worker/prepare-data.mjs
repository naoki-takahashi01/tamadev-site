import {readFileSync,writeFileSync} from 'node:fs';
const html=readFileSync(new URL('../omikuji/index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/g).at(-1).slice(8,-9);
const marker=script.indexOf('function todayJst(');if(marker<0)throw Error('Unable to locate the data definitions');
const data=new Function(script.slice(0,marker)+'\nreturn {CITIES,cityLabels:CITIES.map(cityWithRegion),ACTIONS,CORE,SOBA,VALUES,DECLARATIONS,FORTUNES,CROSS_COMMUNITIES,FALLBACK_EVENTS,ADVENT_ARTICLES,FALLBACK};')();
const knowledge=JSON.parse(readFileSync(new URL('../ai/knowledge.json',import.meta.url),'utf8'));
data.talks=knowledge.talks;data.events=knowledge.events;
writeFileSync(new URL('./data.json',import.meta.url),JSON.stringify(data));
