// 相棒のドット絵。1文字が1マス（. は透明）。色は PALETTE だけを使う。
export const PALETTE = { K:'#3b2a20', O:'#d08a45', D:'#a9652c', W:'#f6e9d2', P:'#c98a78', R:'#b8402f', B:'#4c6a58', Y:'#d9b25a' };
const HEAD = `
..KK.......KK..
.KOOK.....KOOK.
.KOPOK...KOPOK.
.KOPOOKKKOOPOK.
.KOOOOOOOOOOOK.
KOOOOOOOOOOOOOK
KOOOWOOOOOWOOOK
KOOOOOOOOOOOOOK
KOOOKOOOOOKOOOK
KOWWKOWWWOKWWOK
KWWWWWKKKWWWWWK
.KWWWWWKWWWWWK.
.KWWWWKWKWWWWK.
..KKWWWWWWWKK..
....KKKKKKK....`;
const HEAD_SLEEP = HEAD.replace('KOOOKOOOOOKOOOK','KOOOOOOOOOOOOOK').replace('KOWWKOWWWOKWWOK','KOWKKKWWWKKKWOK');
const BODY = `
..............KKKK..
.............KOOOOK.
............KOOWWOOK
............KOWKKWOK
............KOWWKOOK
.............KOOOOK.
..KKKKKKKKKKKKOOKK..
.KOOOOOOOOOOOOOOK...
KWOOOOOOOOOOOOOOK...
KWWOOOOOOOOOOOOOK...
KWWOOOOOOOOOOOOOK...
KWWWOOOOOOOOOOODK...
.KWWWWWWWWWWOOODK...
.KWWKWWWWWWWKOODK...
.KOWKKKKKKKKKOWK....
.KOWKDDK..KDKOWK....
.KWWKWWK..KWKWWK....
.KKKKKKK..KKKKKK....`;
const STRONG = `
................KKKK..
...............KOOOOK.
..............KOOWWOOK
..............KOWKKWOK
..KKKKKK......KOWWKOOK
.KOOOOOOKKKKKKKOOOOOK.
KOOOOOOOOOOOOOOOOKKK..
KWOOOOOOOOOOOOOOOOK...
KWWOOOOOOOOOOOOOOOK...
KWWWOOODOOOOOOOOOOK...
KWWWOOODOOOOOOODOOK...
KWWWWOOODOOOOOODOOK...
.KWWWWWDWWWWWWOODOK...
.KWWWKWWWWWWWKOOODK...
.KOOWKKKKKKKKKOOWK....
.KOOWKDDDK.KDDKOWK....
.KOWWKDWWK.KDWKWWK....
.KWWWKWWWK.KWWKWWK....
.KKKKKKKKK.KKKKKKK....`;
const PUP = `
..KK.....KK........
.KOOKKKKKOOK.......
.KOOOOOOOOOK.......
KOOWOOOOOWOOK......
KOOOOOOOOOOOK..KK..
KOOKOOOOOKOOK.KOOK.
KWWKWKKKWKWWK.KWOK.
KWWWWWKWWWWWK.KOK..
.KWWWWWWWWWKKKOK...
..KKKKKKKKKOOOOK...
...KWWWOOOOOOOOK...
...KWWWWOOOOOODK...
...KWWKKWWWKKOWK...
...KWWKKKKKKKWWK...
...KKKK....KKKK....`;
const g = s => s.trim().split('\n');
const put = (c, s, x, y) => g(s).forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c[y+j][x+i] = ch; }));
const rect = (c,x,y,w,h,ch) => { for(let j=0;j<h;j++)for(let i=0;i<w;i++)c[y+j][x+i]=ch; };
const make = (w, h, f) => { const c = Array.from({length:h},()=>Array(w).fill('.')); f(c); return c; };
const bandana = (c,x,y) => { rect(c,x+3,y,9,1,'R'); rect(c,x+4,y+1,7,1,'R'); rect(c,x+6,y+2,3,1,'R'); c[y+3][x+7]='R'; };
const pack = (c,x,y) => { rect(c,x,y,8,7,'K'); rect(c,x+1,y+1,6,5,'B'); rect(c,x+1,y+3,6,1,'K'); rect(c,x+3,y+3,2,2,'Y'); rect(c,x+1,y-2,6,2,'K'); rect(c,x+2,y-1,4,1,'R'); };
const LIE = `
...KKKKKKKKKKK....
.KKOOOOOOOOOOOKK..
KOOOOOOOOOOOOOOOK.
KOOOOOOOOOOOOOOOOK
KWOOOOOOOOOOOKKKOK
KWWOOOOOOOOKKOOOOK
KWWWWWWWWWKOOWWWOK
.KKKKKKKKKKKKKKKK.`;
export const SPRITES = {
  sleep: make(32,30,c=>{ put(c,LIE,13,22); put(c,HEAD_SLEEP,1,15); }),
  bandana: make(32,30,c=>{ put(c,BODY,9,12); put(c,HEAD,1,3); bandana(c,1,18); }),
  pack: make(32,30,c=>{ put(c,BODY,9,12); pack(c,16,13); put(c,HEAD,1,3); bandana(c,1,18); }),
  strong: make(32,30,c=>{ put(c,STRONG,9,11); put(c,HEAD,1,1); bandana(c,1,16); }),
  pup: make(20,30,c=>put(c,PUP,0,15)),
};
export const toSvg = (s, x=0, y=0, u=1) => s.flatMap((r,j)=>r.map((ch,i)=>ch==='.'?'':`<rect x="${x+i*u}" y="${y+j*u}" width="${u}" height="${u}" fill="${PALETTE[ch]}"/>`)).join('');

/* ---- 場面（レベルごとの1枚絵） ---- */
Object.assign(PALETTE, { G:'#8a9a78', T:'#6f8563', M:'#b9b69c', S:'#a09c82' });
export const SCENE_W = 84, SCENE_H = 40;
const GROUND = 38;
const flipless = (s, map) => s.map(r => r.map(ch => map[ch] ?? ch));
/** 目を閉じた顔に置き換える */
const HEAD_BLINK = HEAD.replace('KOOOKOOOOOKOOOK','KOOOOOOOOOOOOOK');
const dog = (o = {}) => make(32,30,c=>{
  const head = o.blink ? HEAD_BLINK : HEAD;
  if (o.lie) { put(c,LIE,13,22); put(c,o.asleep||o.blink?HEAD_SLEEP:HEAD,1,15); return; }
  put(c,o.strong?STRONG:BODY,9,o.strong?11:12);
  if (o.pack) pack(c,16,o.strong?12:13);
  put(c,head,1,o.strong?1:3);
  if (o.scarf) bandana(c,1,o.strong?16:18);
});
const pup = (o = {}) => make(20,15,c=>{
  put(c,o.blink?PUP.replace('KOOKOOOOOKOOK','KOOOOOOOOOOOK'):PUP,0,0);
  if (o.bite) { rect(c,3,8,6,1,'R'); rect(c,1,9,4,2,'R'); c[11][2]='R'; }
  if (o.scarf) { rect(c,3,9,6,1,'B'); rect(c,4,10,4,1,'B'); }
  if (o.pack) { rect(c,11,7,5,4,'K'); rect(c,12,8,3,2,'Y'); }
});
const green = s => flipless(s,{R:'B'});
const white = s => flipless(s,{O:'W',D:'M'});
const blit = (c,s,x,y) => s.forEach((r,j)=>r.forEach((ch,i)=>{ if(ch!=='.'&&c[y+j]&&x+i>=0&&x+i<SCENE_W)c[y+j][x+i]=ch; }));
const stand = (c,s,x,ground=GROUND) => blit(c,s,x,ground-s.length);
const peak = (c,cx,top,ch,snow) => { for(let y=top;y<GROUND;y++)for(let x=cx-(y-top);x<=cx+(y-top);x++)if(x>=0&&x<SCENE_W)c[y][x]=snow&&y<top+5+((x*7)%3)?'W':ch; };
const tree = (c,x,top) => { rect(c,x+4,GROUND-5,2,5,'S'); for(let y=top;y<GROUND-4;y++){ const w=1+((y-top)%7)+Math.floor((y-top)/7); for(let i=x+4-w;i<=x+5+w;i++)if(i>=0&&i<SCENE_W)c[y][i]='T'; } };
const rock = (c,x,w,hh) => { for(let j=0;j<hh;j++)for(let i=Math.max(0,hh-j-3);i<w-Math.max(0,hh-j-4);i++)if(x+i<SCENE_W)c[GROUND-hh+j][x+i]=j<1||i>w-4?'M':'S'; };

/** レベル（0〜20）と、20のあとに登った山の数から1枚の絵を作る */
export function scene(level, { blink = false, mountains = 0 } = {}) {
  const c = Array.from({length:SCENE_H},()=>Array(SCENE_W).fill('.'));
  const b = { blink };
  const father = { ...b, strong:true, scarf:true };
  if (level===6) peak(c,58,6,'M',true);
  if (level===7) { peak(c,70,16,'M',false); }
  if (level===8) { tree(c,2,8); tree(c,62,4); tree(c,73,12); }
  if (level===9) { rock(c,54,30,18); rock(c,0,14,9); }
  if (level===10||level===20) { peak(c,8,22,'M',true); peak(c,76,18+(mountains%4)*2,'M',true); if(mountains%2)peak(c,42,10,'M',true); }
  if (level===15||level===4) { tree(c,level===4?64:72,10); }
  if (level===19) { peak(c,42,8,'M',true); }
  rect(c,0,GROUND,SCENE_W,2,level===9||level===10||level===20?'S':'G');
  if (level<=1) stand(c,dog({ ...b, lie:true, asleep:level===0 }),26);
  else if (level<=6) stand(c,dog({ ...b, scarf:level>=3, pack:level>=5 }),level===6||level===4?8:26);
  else if (level<=9) stand(c,dog({ ...father, pack:true }),level===8?24:level===9?16:20);
  else if (level===10) { stand(c,dog(father),6); stand(c,white(dog(b)),45); }
  else if (level===11) { stand(c,white(dog(b)),32); stand(c,dog(father),0); stand(c,pup({blink:true}),64); }
  else if (level<=16) { stand(c,dog({ ...father, scarf:level!==13 }),level===12?2:6); stand(c,pup({ ...b, bite:level===13, scarf:level>=14, pack:level===16 }),level===12?56:46); }
  else if (level===17) { stand(c,dog(father),2); stand(c,green(dog({ ...b, scarf:true })),46); }
  else if (level===19) { stand(c,green(dog({ ...father, pack:true })),2); stand(c,dog({ ...father, pack:true }),48); }
  else { stand(c,dog(father),6); stand(c,green(dog(father)),46); }
  return c;
}
