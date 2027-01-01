import json, zlib, struct, base64, pathlib
from PIL import Image, ImageDraw, ImageFont
W,H=1200,630
ROOT=pathlib.Path(__file__).parent
D=json.loads((ROOT/'data.json').read_text())
reg='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
bold='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
serif='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
green='#214d40';ink='#28372f';gold='#b78536';paper='#fffdf7';red='#a93638'
base=Image.new('RGB',(W,H),'#f5efe0')
draw=ImageDraw.Draw(base)
draw.rounded_rectangle((11,11,W-12,H-12),radius=20,fill=paper,outline=gold,width=3)
draw.rounded_rectangle((22,22,W-23,177),radius=14,fill=green)
draw.rounded_rectangle((600,34,1164,165),radius=10,fill=paper)
def font(n,face=bold):return ImageFont.truetype(face,n,index=0)
def fit(d,txt,width,size,face=bold,minimum=18):
 while size>minimum and d.textlength(txt,font=font(size,face))>width:size-=1
 return font(size,face)
def text(d,xy,txt,size,fill=ink,face=bold,anchor='lm',width=None):
 f=fit(d,txt,width,size,face) if width else font(size,face)
 d.text(xy,txt,font=f,fill=fill,anchor=anchor)
def wrapped(d,txt,width,size,max_lines=3):
 for n in range(size,17,-1):
  f=font(n,reg);lines=[];part=''
  for c in txt:
   if part and d.textlength(part+c,font=f)>width:
    if c in '、。！？' and len(part)>1:lines.append(part[:-1]);part=part[-1]+c
    else:lines.append(part);part=c
   else:part+=c
  if part:lines.append(part)
  if len(lines)<=max_lines:return f,lines
 raise ValueError(txt)
text(draw,(52,62),'多摩.dev おみくじ',43,'#fffdf7',width=410)
text(draw,(54,104),'2027   TAMA.DEV OMIKUJI',23,'#f4d392',face=reg)
text(draw,(54,143),'多摩で、新しい学びとご縁を。',22,'#f8f2e4',face=reg)
mascot=Image.open(ROOT.parent/'assets'/'tamanavi-kagamimochi.webp').convert('RGBA');mascot.thumbnail((145,145),Image.Resampling.LANCZOS)
base.paste(mascot,(439+(145-mascot.width)//2,29+(145-mascot.height)//2),mascot)
labels=['ラッキー多摩','ラッキー多摩.devアクション','ラッキー多摩.devバリュー','ラッキー多摩.dev宣言','ラッキーイベント','ラッキー地域コミュニティ']
for i,l in enumerate(labels):
 y=190+i*62
 draw.rounded_rectangle((35,y+2,1165,y+59),radius=10,fill='#f3f0e5' if i%2==0 else '#f9f6ed')
 draw.line((352,y+12,352,y+49),fill='#ddceb0',width=2)
 text(draw,(54,y+31),l,23,green,width=285)
draw.line((37,571,1163,571),fill=gold,width=2)
text(draw,(50,594),'あなたも引いてみよう！',26,green)
text(draw,(1150,594),'tamadev.jp/omikuji/   #tamadev',25,green,face=reg,anchor='rm')
# Each independently compressed strip contributes complete PNG scanlines.
# The raw deflate stream is flushed at each boundary, then joined without re-encoding.
def chunk(kind,payload):
 return struct.pack('>I',len(payload))+kind+payload+struct.pack('>I',zlib.crc32(kind+payload)&0xffffffff)
def b64(x):return base64.b64encode(x).decode()
# A common indexed palette keeps the worker asset bundle small.
swatch=base.copy();sd=ImageDraw.Draw(swatch)
for i,color in enumerate([red,'#9d641c',green,ink,gold,'#fffdf7','#f5efe0']):
 sd.rectangle((i*100,560,i*100+99,569),fill=color)
PAL=swatch.quantize(colors=192,method=Image.Quantize.MEDIANCUT)
def strip(img,y0,y1):
 tile=img.crop((0,y0,W,y1)).quantize(palette=PAL,dither=Image.Dither.NONE);pixels=tile.tobytes();stride=W
 raw=b''.join(b'\0'+pixels[i:i+stride] for i in range(0,len(pixels),stride))
 c=zlib.compressobj(9,zlib.DEFLATED,-15)
 raw_deflate=c.compress(raw)+c.flush(zlib.Z_SYNC_FLUSH)
 return [b64(chunk(b'IDAT',raw_deflate)),zlib.adler32(raw)&0xffffffff,len(raw)]
def fnv(v):
 h=2166136261
 for u in [int.from_bytes(v.encode('utf-16-le')[i:i+2],'little') for i in range(0,len(v.encode('utf-16-le')),2)]:
  h=((h^u)*16777619)&0xffffffff
 return str(h)
def item(row,key,val):
 img=base.copy();d=ImageDraw.Draw(img);y=190+row*62
 text(d,(378,y+31),val,32,ink,width=760)
 return strip(img,y,y+62)
def rowmap(row,values):
 return {k:{'text':v,'strip':item(row,k,v)} for k,v in values}
fort={}
for name,note in D['FORTUNES']:
 img=base.copy();d=ImageDraw.Draw(img)
 color=green if name in ('多摩吉','大多摩吉','超多摩吉') else '#9d641c' if name=='超大吉' else red
 text(d,(620,52),'今年の運勢',20,green)
 text(d,(738,104),name,76,color,serif,anchor='mm',width=236)
 d.line((862,48,862,151),fill=gold,width=2)
 f,lines=wrapped(d,note,278,24,4)
 for j,line in enumerate(lines):
  d.text((881,100+(j-(len(lines)-1)/2)*28),line,font=f,fill=ink,anchor='lm')
 fort[fnv(name)]={'text':name,'note':note,'strip':strip(img,0,190)}
data={
 'fortune':fort,
 'city':rowmap(0,[(fnv(k),v) for k,v in zip(D['CITIES'],D['cityLabels'])]),
 'action':rowmap(1,[(fnv(x[0]),x[0]) for x in D['ACTIONS']+[D['SOBA']]]+[('0',D['CORE'][0])]),
 'value':rowmap(2,[(fnv(x[0]),x[0]) for x in D['VALUES']]),
 'declaration':rowmap(3,[(fnv(x[0]),x[0]+'。') for x in D['DECLARATIONS']]),
 'event':rowmap(4,[(x['date'].replace('-',''),x['name']) for x in D['events']]+[('0','開催情報は公式サイトへ')]),
 'community':rowmap(5,[(fnv(x['id']),x['name']) for x in D['CROSS_COMMUNITIES']]+[('0','多摩で、新しい出会いを')]),
 'footer':strip(base,562,630),
 'events':[int(x['date'].replace('-','')) for x in D['events']],
 'advent':[x[0] for x in D['ADVENT_ARTICLES']],
 'talks':{fnv(t['materialUrl']):int(t['eventDate'].replace('-','')) for t in D['talks'] if t.get('materialStatus')=='published' and t['title'] not in ['オープニング','クロージング','自己紹介タイム','経験交換タイム']},
 'pngHead':b64(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',W,H,8,3,0,0,0))+chunk(b'PLTE',bytes(PAL.getpalette()[:768]))+chunk(b'IDAT',b'\x78\x01')),
 'pngEnd':b64(chunk(b'IEND',b''))
}
# Ensure all keys in each bank are unique and rendered.
assert len(data['city'])==30 and len(data['fortune'])==9 and len(data['community'])==25 and len(data['action'])==15
(ROOT/'cards.generated.mjs').write_text('export const CARDS='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
def make(keys,name):
 entries=[data[k][v]['strip'] for k,v in keys]+[data['footer']]
 a,b=1,0;parts=[base64.b64decode(data['pngHead'])]
 for enc,ad,n in entries:
  parts.append(base64.b64decode(enc))
  a2,b2=ad&65535,ad>>16
  b=(b+b2+n*(a-1))%65521
  a=(a+a2-1)%65521
 parts+=[chunk(b'IDAT',b'\x03\x00'+struct.pack('>I',(b<<16)|a)),base64.b64decode(data['pngEnd'])]
 p=ROOT/name;p.write_bytes(b''.join(parts));img=Image.open(p);img.load();assert img.size==(W,H)
 return p
make([('fortune',fnv('多摩吉')),('city',fnv('あきる野市')),('action',fnv('座談会テーマ出し')),('value',fnv('尊重')),('declaration',fnv(D['DECLARATIONS'][0][0])),('event','20270115'),('community',fnv('hadanoagile'))],'sample.png')
print('generated', (ROOT/'cards.generated.mjs').stat().st_size,'bytes; sample', (ROOT/'sample.png').stat().st_size)
