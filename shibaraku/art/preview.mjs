// 試作の一覧（preview.svg）を作る：node shibaraku/art/preview.mjs
import { writeFileSync } from 'node:fs';
import { SPRITES as S, toSvg } from './sprites.mjs';
const u=5, cells=[['はじめる前',['sleep']],['レベル3  バンダナ',['bandana']],['レベル5  リュック',['pack']],['レベル10  山頂',['strong']],['レベル11  子犬が生まれる',['strong','pup']]];
let o='',x=30,i=0;
for(const [t,ks] of cells){ if(i===3){x=110} const y=i<3?30:240; let w=0; for(const k of ks){o+=toSvg(S[k],x+w,y,u); w+=S[k][0].length*u+5;}
 o+=`<rect x="${x}" y="${y+150}" width="${w-5}" height="3" fill="#8a9a78"/><text x="${x}" y="${y+175}" font-size="14" fill="#3b2a20" font-family="Hiragino Sans,Noto Sans CJK JP,sans-serif">${t}</text>`; x+=w+30; i++; }
writeFileSync(new URL('preview.svg',import.meta.url),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 610 435" shape-rendering="crispEdges"><rect width="610" height="435" fill="#ece8d9"/>${o}</svg>\n`);
