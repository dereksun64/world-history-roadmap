// 16-bit pixel-art event sprites. Hand-authored grids + pixel primitives, auto 1-px outline,
// prerendered per frame, drawn at integer scale with dithered fades. Drop-in for WHIcons.
(function(){
'use strict';
// ---------- shared 16-bit palette (each sprite uses a subset of 12–20) ----------
const PAL={
 k:'#1b1424',K:'#3a2e48',d:'#0d0a12',
 s:'#f4c49a',S:'#c98a62',a:'#8a5638',          // skin light/shade/dark
 h:'#4a2f22',H:'#d9a441',                       // hair dark / blond
 w:'#f6f7f2',l:'#c6ccd6',m:'#8a93a4',M:'#555d70', // steel ramp
 r:'#e0483e',R:'#9c2433',p:'#ff8f6e',           // red ramp
 b:'#4f86e0',B:'#2c4a98',c:'#9fd3ff',           // blue ramp
 y:'#ffd75a',Y:'#e09a2a',o:'#a8601c',           // gold ramp
 n:'#b0773f',N:'#6e4423',u:'#d49a5c',           // wood ramp
 g:'#72c84d',G:'#3a7d34',j:'#a6ec73',J:'#2c5e2e',// green ramp
 t:'#f6e7bd',T:'#d2b679',                       // paper
 e:'#c2bcae',E:'#8d8678',f:'#5f594f',           // stone
 F:'#ff5a1f',i:'#ffb12b',I:'#fff6b0',           // fire
 z:'#e2ded6',Z:'#a39e95',                       // smoke
 q:'#3fa6dc',Q:'#1f5fa6',v:'#d9f4ff',           // water / foam
 x:'#a874e0',X:'#5e3a8c',W:'#ffffff'
};
const NOOUT='zZvIcW'; // soft/glowing pixels don't get an outline
// ---------- pixel buffer helpers ----------
function Buf(w,h){this.w=w;this.h=h;this.a=new Array(w*h).fill('.')}
Buf.prototype.px=function(x,y,c){x|=0;y|=0;if(x>=0&&y>=0&&x<this.w&&y<this.h&&c!=='.')this.a[y*this.w+x]=c};
Buf.prototype.get=function(x,y){return x<0||y<0||x>=this.w||y>=this.h?'.':this.a[y*this.w+x]};
Buf.prototype.put=function(g,x,y,o){o=o||{};const H=g.length,Wd=g[0].length;
 for(let j=0;j<H;j++)for(let i=0;i<Wd;i++){let c=g[j][o.flip?Wd-1-i:i];if(c==='.')continue;if(o.map&&o.map[c])c=o.map[c];this.px(x+i,y+j,c)}};
Buf.prototype.rect=function(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.px(x+i,y+j,c)};
Buf.prototype.disc=function(cx,cy,r,c){for(let j=-Math.ceil(r);j<=Math.ceil(r);j++)for(let i=-Math.ceil(r);i<=Math.ceil(r);i++)if(i*i+j*j<=r*r+r*0.8)this.px(cx+i,cy+j,c)};
Buf.prototype.ring=function(cx,cy,r,c){for(let t=0;t<64;t++){const a=t/64*Math.PI*2;this.px(Math.round(cx+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r),c)}};
Buf.prototype.line=function(x0,y0,x1,y1,c){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))||1;for(let t=0;t<=n;t++)this.px(Math.round(x0+(x1-x0)*t/n),Math.round(y0+(y1-y0)*t/n),c)};
Buf.prototype.outline=function(col){const add=[];for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){if(this.get(x,y)!=='.')continue;
  for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const c=this.get(x+dx,y+dy);if(c!=='.'&&NOOUT.indexOf(c)<0&&c!==col){add.push(x,y);break}}}
 for(let i=0;i<add.length;i+=2)this.px(add[i],add[i+1],col||'k');return this};
function rnd(seed){let s=seed>>>0||1;return()=>((s=Math.imul(s^s>>>15,2246822507)^Math.imul(s^s>>>13,3266489909),s^=s>>>16)>>>0)/4294967296}

// ---------- reusable hand-drawn parts ----------
// soldier facing right, 8x13 (body + legs separate so legs can walk)
const SOLD=[
"..mmm...",
".mlwlm..",
".mlllmm.",
"..sks...",
"..sSs...",
".rrrrr..",
"rRrrrRs.",
"rRrrrR..",
".rRrRr..",
".yYyYy.."];
const LEGS=[[".BB.BB..",".B...B..","NN...NN."],["..BBB...","..B.B...",".NN.NN.."],["..BB.B..","..B..B..",".NN..NN."]];
const SW_UP=[".w.",".l.",".l.",".l.",".l.",".l.","yYy",".n."];
const SW_DG=["......w","....wl.","...ll..","..ll...",".yl....","Yy.....","n......"];
const SHIELD=["bb","bc","bb","Bb"];
const SPEAR=["l","w","n","n","n","n","n","n","n","n","n","N"];
// two-mast galleon 22x18
const GALLEON=[
"......r.......r.......",
"......rr......rr......",
"......N.......N.......",
"...ttttTt..ttttTt.....",
"..tttttTtt.tttttTt....",
"..tttttTtt.tttttTtt...",
"..ttttTTt..ttttTTt....",
"...tttTt....tttTt.....",
"......N.......N.......",
"......N.......N.......",
"N.....N.......N.....nN",
"Nn....N.......N....nnN",
"NnnnnnnnnnnnnnnnnnnnnN",
"Nuuuuuuuuuuuuuuuuuuuu.",
".NnyynnyynnyynnyynnN..",
"..NnnnnnnnnnnnnnnnN...",
"...NNNNNNNNNNNNNNN....",
"......................"];
// caravel with red-cross sails 20x17
const CARAVEL=[
".........y..........",
".........N..........",
"......WWWNWWW.......",
".....WWWrNrWWW......",
".....WrrrNrrrW......",
".....WWWrNrWWW......",
"......WWrNrWW.......",
"..t......N......t...",
"..Nt.....N.....tN...",
"..N......N......N...",
"NnnnnnnnnnnnnnnnnnnN",
".NuuuuuuuuuuuuuuuuN.",
"..NnnyNnnnnnyNnnnN..",
"...NnnnnnnnnnnnnN...",
"....NNNNNNNNNNNN....",
"...................."];
const SKULL=[
"....wwwwww....",
"...wwwwwwwww..",
"..wwwwwwwwwlw.",
"..wwwwwwwwwll.",
".wwddwwwddwwl.",
".wdddwwwdddwl.",
".wdddwwwdddll.",
".lwddwdwddwll.",
"..lwwwdwwwll..",
"...lwwwwwll...",
"...lwlwlwl....",
"...lmlmlml....",
"....l.l.l....."];
const CROWN=[
"..y......y......y..",
".yIy....yIy....yIy.",
"..y......y......y..",
"..yy....yyy....yy..",
"..yyy..yyyyy..yyy..",
"..yyyyyyyyyyyyyyy..",
"..yYyyrYyybYyyrYy..",
"..yYyrrRyybbyrrRy..",
"..yYyyRyyyBYyyRYy..",
"..YYYYYYYYYYYYYYY..",
"..oyoyoyoyoyoyoyo..",
"..ooooooooooooooo.."];
const FACTORY=[
"......................",
".EE.......EE..........",
".Ef.......Ef..........",
".Ef.......Ef..........",
".Ef.......Ef..........",
".Ef...r...Ef...r...r..",
".Ef..rr...Ef..rr..rr..",
".Ef.rrr...Ef.rrr.rrr..",
"rrrrrrr.rrrrrrrrrrrr..",
"rRrrRrrrrRrrRrrrRrrr..",
"rryyrrryyrrryyrrryyr..",
"rrYyrrrYyrrrYyrrrYyr..",
"rRrrRrrrRrrrRrrrRrrR..",
"rrrrrrrrrrNNNrrrrrrr..",
"RrrRrrRrrrNnNrrRrrRr..",
"RRRRRRRRRRNnNRRRRRRR.."];
const CASTLE=[
"e.e.e....e.e.e",
"eeeee....eeeee",
"eEeEe....eEeEe",
"eeeeeeeeeeeeee",
"eEeeEeeeeEeeEe",
"eeeeeeffeeeeee",
"eEeeeffffeeeEe",
"eeeeeffffeeeee",
"eeEeeffffeeEee",
"EEEEEffffEEEEE"];
const PLANE=[
".........ll.........",
"........mllm........",
"........mccm........",
"........mcBm........",
"........mllm........",
"..MMMMMMmllmMMMMMM..",
".MlllllllllllllllllM",
".MlrrllllllllllrrlM.",
"..MMMMMMmllmMMMMMM..",
"........mllm........",
"........mllm........",
"........mllm........",
"........mllm........",
"......MmmllmmM......",
".....MlllllllllM....",
"......MMMMMMMMM.....",
"........mMMm........"];

// ---------- sprite definitions: each returns {w,h,frames:[Buf...]} ----------
const DEF={};
function S(name,w,h,n,fn){DEF[name]={w,h,n,fn}}

S('swords',30,22,6,(f,b)=>{
 const step=[0,1,2,2,1,0][f],clash=f===2||f===3;
 const lx=3+step*2,rx=19-step*2,y=6;
 // ground shadow
 for(let i=2;i<28;i++)if((i+f)%3)b.px(i,21,'K');
 // left (red) soldier
 b.put(SOLD,lx,y);b.put(LEGS[f%2?1:0],lx,y+10);
 // right (blue) soldier, mirrored + recoloured
 const blue={r:'b',R:'B',y:'l',Y:'m',B:'R'};b.put(SOLD,rx,y,{flip:1,map:blue});b.put(LEGS[f%2?0:1],rx,y+10,{flip:1,map:{B:'N',N:'K'}});
 b.put(SHIELD,rx+6,y+6);
 if(clash){b.put(SW_DG,lx+6,y-2);b.put(SW_DG,rx-5,y-2,{flip:1});
   const sx=lx+12,sy=y-1;b.px(sx,sy,'W');b.px(sx-1,sy,'I');b.px(sx+1,sy,'I');b.px(sx,sy-1,'I');b.px(sx,sy+1,'I');
   if(f===3){b.px(sx-2,sy-2,'i');b.px(sx+2,sy-2,'i');b.px(sx-2,sy+2,'i');b.px(sx+2,sy+2,'i');b.px(sx,sy-3,'y');b.px(sx-3,sy,'y');b.px(sx+3,sy,'y')}}
 else{b.put(SW_UP,lx+6,y-1);b.put(SW_UP,rx-1,y-1)}
});
S('ships',24,22,6,(f,b)=>{
 const bob=[0,0,1,1,1,0][f];b.put(GALLEON,1,1+bob);
 // waves + foam
 for(let x=0;x<24;x++){const yy=18+((x+f*2)%6<3?0:1);b.px(x,yy,'q');b.px(x,yy+1,'Q');if((x+f*2)%6===0)b.px(x,yy-1,'v');}
 for(let x=0;x<24;x++)b.px(x,21,'Q');
 b.px(1+(f%3),17+bob,'v');b.px(21-(f%3),17+bob,'v');
});
S('march',26,18,4,(f,b)=>{
 for(let k=0;k<3;k++){const x=1+k*8,bob=(f+k)%2;b.put(SOLD,x,2+bob,{map:k===1?{r:'G',R:'J'}:{r:'G',R:'J'}});b.put(LEGS[(f+k)%3],x,12+bob,{map:{B:'N'}});b.put(SPEAR,x+6,bob)}
 for(let x=0;x<26;x++)if((x+f*2)%4<2)b.px(x,17,'K');
});
S('siege',32,26,6,(f,b)=>{
 b.put(CASTLE,15,10);b.put(CASTLE,15+0,10);
 // tower flag
 b.rect(17,4,1,6,'N');b.put([f%2?"rrr.":"rrrr",f%2?"rRrr":"rRr."],18,4);
 // fire on right tower
 const fl=[["..i.",".iIi","iIFi","FiFF"],[".i..","iIi.","iFIi","FFiF"],["...i",".iIi","iIii","FFFi"]][f%3];
 b.put(fl,24,6);
 // smoke
 b.px(25,4-(f%3),'Z');b.px(26,3-(f%3),'z');b.px(24,2-(f%2),'z');
 // catapult (wood) on the left
 b.rect(2,22,10,2,'N');b.rect(3,21,8,1,'n');b.px(3,24,'K');b.px(10,24,'K');
 const ang=[0,0,1,2,2,1][f];
 if(ang===0){b.line(4,20,11,17,'u');b.px(11,16,'f');b.px(12,16,'E')}
 else if(ang===1){b.line(6,20,9,13,'u');b.px(9,12,'E')}
 else{b.line(6,20,6,12,'u');}
 b.rect(5,19,3,2,'N');
 // stone in flight
 const sx=[0,0,10,14,18,0][f],sy=[0,0,9,5,6,0][f];if(sx){b.disc(sx,sy,1,'E');b.px(sx,sy,'e')}
 for(let x=0;x<32;x++)b.px(x,25,'f');
});
S('bomb',24,24,7,(f,b)=>{
 const R=[1,3,5,7,8,8,8][f],cx=12,cy=13;
 if(f<5){b.disc(cx,cy,R,f<2?'i':'F');if(R>2)b.disc(cx,cy,R-2,'i');if(R>4)b.disc(cx,cy-1,R-4,'I');if(f<2)b.disc(cx,cy,1,'W')}
 if(f>=3){const g=rnd(7+f);for(let i=0;i<10;i++){const a=g()*6.28,r=R*(0.6+g()*0.5);b.disc(Math.round(cx+Math.cos(a)*r),Math.round(cy-2-(f-3)*2+Math.sin(a)*r*0.6),1+(g()*1.5|0),g()<0.5?'z':'Z')}}
 if(f>=1&&f<5)for(let i=0;i<8;i++){const a=i/8*6.28,r=R+2;b.px(Math.round(cx+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r),'y')}
 for(let x=3;x<21;x++)b.px(x,22,'f');b.rect(9,21,6,1,'K');
});
S('plane',24,24,4,(f,b)=>{
 const bob=[0,1,1,0][f];
 // ground shadow (offset, dark) shows altitude
 for(let j=0;j<PLANE.length;j++)for(let i=0;i<20;i++)if(PLANE[j][i]!=='.'&&(i+j)%2===0)b.px(i+4,j+6-bob,'K');
 b.put(PLANE,2,1+bob);
 // spinning propeller at the nose
 const pr=[["MMMMMMM"],["..MMM.."],["M.....M"],["...M..."]][f][0];for(let i=0;i<7;i++)if(pr[i]!=='.')b.px(9+i,bob,'M');
 // contrail puffs from wingtips
 b.px(3,9+bob+(f%2),'z');b.px(19,9+bob+(f%2),'z');b.px(3,11+bob,'Z');b.px(19,11+bob,'Z');
});
S('missile',20,28,6,(f,b)=>{
 const y=[16,15,12,8,4,1][f];
 // launch rail
 b.rect(4,24,12,2,'M');b.rect(5,23,10,1,'l');b.line(7,22,9,16,'m');
 // missile
 b.put(["..r..",".rRr.",".www.",".wlw.",".wlw.",".wlw.",".wlw.",".wlw.","rwlwr","R.l.R"],7,y);
 if(f>0){const fl=f%2?["..I..",".iIi.","..F.."]:[".iIi.","..i..","..F.."];b.put(fl,7,y+10)}
 if(f>=1){const g=rnd(f+3);for(let i=0;i<6;i++)b.disc(4+(g()*12|0),21+(g()*3|0),1,g()<0.5?'z':'Z')}
});
S('fist',24,24,6,(f,b)=>{
 const up=[0,1,2,2,1,0][f];
 // placard on a stick (bobs)
 const py=[1,0,0,1,2,2][f];b.rect(15,4+py,1,9,'N');b.rect(11,py,9,6,'t');b.rect(11,5+py,9,1,'T');b.rect(13,2+py,5,1,'r');b.rect(13,3+py,3,1,'R');
 // raised fist
 const fy=9-up*2;b.rect(6,fy+3,2,6,'r');b.put(["sss","sSs","sss"],5,fy);
 // crowd heads/shoulders
 const heads=[[1,'h','B'],[7,'H','r'],[13,'d','G'],[19,'h','x']];
 for(const[x,hc,cc]of heads){const bb=(x+f)%3===0?1:0;b.disc(x+1,16+bb,2,hc);b.rect(x,17+bb,3,2,'s');b.px(x+2,18+bb,'S');b.rect(x-1,20+bb,5,4,cc)}
});
S('flag',20,24,6,(f,b)=>{
 b.rect(2,1,1,22,'m');b.px(2,0,'y');b.px(1,0,'Y');b.rect(1,23,3,1,'f');b.px(3,1,'l');
 for(let i=0;i<14;i++){const off=Math.round(Math.sin((i*0.6)-f*1.05)*1.3*(i/14));
  for(let j=0;j<9;j++){const em=Math.abs(i-6)+Math.abs(j-4)<=2;const c=em?'w':(j===0||j===8?'y':'b');const sh=(Math.sin((i*0.6)-f*1.05+0.8)>0.3)?(c==='y'?'Y':c==='w'?'l':'B'):c;b.px(3+i,2+j+off,sh)}}
});
S('scroll',24,20,6,(f,b)=>{
 const wdt=[6,10,14,16,16,16][f],x0=12-(wdt>>1);
 b.rect(x0,4,wdt,11,'t');b.rect(x0,13,wdt,1,'T');for(let x=x0;x<x0+wdt;x+=3)b.px(x,4,'T');
 // rolled ends
 for(const ex of[x0-2,x0+wdt]){b.rect(ex,2,2,15,'n');b.rect(ex,2,1,15,'u');b.px(ex,1,'N');b.px(ex+1,17,'N')}
 // writing appears
 const lines=Math.max(0,f-2);for(let l=0;l<Math.min(3,lines+ (f>=5?1:0));l++)for(let x=x0+2;x<x0+wdt-2-(l===2?4:0);x++)if((x*7+l)%5)b.px(x,6+l*3,'K');
 // quill
 if(f>=3){const qx=x0+4+(f-3)*4,qy=4+(f-3)*3;b.line(qx,qy,qx+5,qy-5,'w');b.line(qx+1,qy-1,qx+5,qy-4,'l');b.px(qx,qy+1,'d')}
 // wax seal
 b.disc(x0+wdt-3,13,1.5,'r');b.px(x0+wdt-3,13,'R');
});
S('candle',14,24,4,(f,b)=>{
 // soft glow (dithered, no outline)
 for(let j=0;j<14;j++)for(let i=0;i<14;i++){const d=Math.hypot(i-7,j-6);if(d<6.5&&((i+j+f)%2===0)&&d>2.5)b.px(i,j,'I')}
 const fl=[["..I..",".iIi.",".iWi.","..y.."],["...I.","..iI.",".iWi.","..y.."],["..I..",".iIi.",".iWi.",".iyi."],[".I...",".Ii..",".iWi.","..y.."]][f];
 b.put(fl,5,3);b.px(7,7,'d');
 b.rect(5,8,5,12,'t');b.rect(5,8,1,12,'W');b.rect(9,8,1,12,'T');b.px(6,10,'W');b.px(6,11,'W');b.px(8,9,'t');
 b.rect(3,20,9,2,'y');b.rect(3,21,9,1,'Y');b.rect(4,22,7,1,'o');
});
S('split',24,22,6,(f,b)=>{
 const d=[0,0,1,2,3,2][f];
 // round seal/map disc split in two halves with a zig-zag crack
 const crack=[0,1,0,-1,0,1,0,-1,0,1,0,-1,0,1,0,-1,0];
 for(let half=0;half<2;half++){const ox=half?d:-d;
  for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++){if(i*i+j*j>64+6)continue;const cx=crack[j+8];if(half?i<=cx:i>cx)continue;
   const land=((i*3+j*5+40)%11)<5;let c=land?(j<0?'g':'G'):(j<0?'q':'Q');if(i*i+j*j>48)c=half?'Y':'y';b.px(12+i+ox,11+j,c)}}
 if(f>=2){const g=rnd(f);for(let i=0;i<3;i++)b.px(12+(g()*3|0)-1,3+(g()*16|0),'W')}
 if(f===1)for(let j=3;j<20;j++)b.px(12+crack[j-3],j,'W');
});
S('quake',24,18,6,(f,b)=>{
 const sh=[0,1,-1,1,0,-1][f];
 // ground layers
 for(let x=0;x<24;x++){b.px(x+sh,8,'g');b.px(x+sh,9,'G');for(let y=10;y<14;y++)b.px(x+sh,y,'n');for(let y=14;y<17;y++)b.px(x+sh,y,'N')}
 // spreading crack
 const len=[3,6,9,11,12,12][f];const path=[[12,8],[11,10],[13,11],[11,13],[12,15],[10,16]];for(let i=0;i<Math.min(path.length,Math.ceil(len/2));i++){const p=path[i];b.px(p[0]+sh,p[1],'d');b.px(p[0]+sh+1,p[1],'K')}
 for(let i=0;i<Math.min(6,len>>1);i++){b.px(12-i*2+sh,8+(i%2),'d');b.px(13+i*2+sh,8+(i%2),'d')}
 // little house tilting
 const hx=3+sh;b.rect(hx,4,5,4,'e');b.rect(hx-1,3,7,1,'R');b.rect(hx,2,5,1,'r');b.px(hx+2,6,'N');b.px(hx+2,7,'N');
 // dust
 const g=rnd(f+11);for(let i=0;i<5;i++)b.px((g()*24|0),(g()*6|0)+1,g()<0.5?'z':'Z');
});
S('wave',24,22,6,(f,b)=>{
 const sh=f;// curling crest drifts right
 const body=[
 "..........vvvv....",
 "........vvWWWWv...",
 ".......vWqqqqWWv..",
 "......vqqQQQQqWv..",
 ".....vqQQQQQQqqv..",
 "....vqQQQ..QQQq...",
 "...vqQQQ....QQ....",
 "..vqQQQQ..........",
 ".vqQQQQQ..........",
 "vqQQQQQQQ.........",
 "qQQQQQQQQQ........"];
 b.put(body,sh-2,4);
 for(let x=0;x<24;x++){b.px(x,15,'q');b.px(x,16,'Q');b.px(x,17,'Q');b.px(x,18,'B');if((x+f*3)%5===0)b.px(x,14,'v')}
 for(let x=0;x<24;x++)if(x<sh+8)for(let y=13;y<15;y++)b.px(x,y,'Q');
 // spray
 const g=rnd(f+21);for(let i=0;i<4;i++)b.px(sh+12+(g()*6|0),2+(g()*4|0),'v');
});
S('radiation',22,20,4,(f,b)=>{
 // triangular hazard sign
 for(let j=0;j<17;j++){const half=Math.round(j*0.62);for(let i=-half;i<=half;i++)b.px(11+i,1+j,j>15||Math.abs(i)>=half-0?'Y':'y')}
 b.put([
 "...dd...",
 "..dddd..",
 "..dddd..",
 "...dd...",
 "..y..y..",
 ".dd.ydd.",
 "ddd..ddd",
 "dd....dd"],7,7);b.px(10,11,'d');b.px(11,11,'d');
 // pulse
 if(f%2===0)for(let j=0;j<17;j+=2)b.px(11-Math.round(j*0.62)-2,1+j,'I'),b.px(11+Math.round(j*0.62)+2,1+j,'I');
 b.rect(10,19,3,1,'M');
});
S('virus',22,22,6,(f,b)=>{
 // green miasma wisps
 const g=rnd(3);for(let i=0;i<9;i++){const x=(g()*22|0),y=(g()*22+22-f*3)%22|0;b.px(x,y,'j');if(y>0)b.px(x,y-1,'J')}
 b.put(SKULL,4,5+(f%3===0?1:0));
 if(f%2){b.px(7,10,'j');b.px(13,10,'j');}
 for(let i=0;i<4;i++){const a=f*0.5+i*1.57;b.px(Math.round(11+Math.cos(a)*10),Math.round(11+Math.sin(a)*9),'J');b.px(Math.round(11+Math.cos(a)*9),Math.round(11+Math.sin(a)*8),'j')}
});
DEF.plague=DEF.virus;
S('chart',22,18,6,(f,b)=>{
 b.rect(0,0,22,17,'K');b.rect(1,1,20,15,'d');
 for(let x=2;x<21;x+=4)for(let y=2;y<15;y+=2)b.px(x,y,'k');
 const P=[[2,4],[5,6],[7,4],[10,8],[12,7],[15,11],[17,10],[20,14]];
 const n=Math.min(P.length-1,1+f+1);for(let i=0;i<n;i++){const c=i<2?'g':i<4?'y':'r';b.line(P[i][0],P[i][1],P[i+1][0],P[i+1][1],c);b.line(P[i][0],P[i][1]+1,P[i+1][0],P[i+1][1]+1,c==='r'?'R':c==='y'?'Y':'G')}
 if(f>=4){b.put(["rrrrr",".rrr.","..r.."],16,1+ (f-4));}
 b.rect(0,17,22,1,'M');
});
S('rocket',20,32,6,(f,b)=>{
 const y=[16,15,12,8,4,1][f];
 b.rect(2,30,16,2,'M');b.rect(4,26,2,4,'m');b.rect(14,26,2,4,'m');b.rect(3,26,14,1,'l');
 b.put([
 "...r...",
 "..rRr..",
 "..wwl..",
 ".wwwll.",
 ".wcwll.",
 ".wwwll.",
 ".wwwll.",
 ".wwwll.",
 ".wrwll.",
 "Rwwwllr",
 "RR.l.rR"],7,y);
 if(f>=1){const fl=f%2?["..I..",".iIi.","iFiFi",".F.F."]:[".iIi.","iIWIi",".FiF.","..F.."];b.put(fl,8,y+11)}
 const g=rnd(f+5);for(let i=0;i<(f?9:3);i++)b.disc(2+(g()*16|0),26+(g()*4|0),1+(g()<0.3?1:0),g()<0.5?'z':'Z');
});
S('fire',20,22,6,(f,b)=>{
 const T=[[4,9,1.3],[10,14,0],[16,8,2.1]];
 for(let x=0;x<20;x++){let h=2;for(const[cx,hh,ph]of T){const d=Math.abs(x-cx+Math.sin(f*1.05+ph)*1.2);h=Math.max(h,Math.round(hh*(1-d*d/16)+Math.sin(f*1.7+ph+x)*1.1))}
  for(let j=0;j<h;j++){const y=20-j,t=j/h,core=Math.abs(x-10)<5&&j<h*0.7;b.px(x,y,t<0.3?'R':t<0.55?'F':(core&&t<0.85)?'I':t<0.8?'i':'F')}}
 const g=rnd(f+31);for(let i=0;i<4;i++){const ex=3+(g()*14|0),ey=(g()*7|0)+((f*2)%4);b.px(ex,ey,g()<0.5?'y':'i')}
 b.rect(2,20,16,2,'N');b.rect(3,20,5,1,'n');b.rect(11,21,6,1,'n');b.line(4,21,9,19,'u');b.line(15,21,11,19,'n');
});
S('mic',22,24,6,(f,b)=>{
 // speaker behind the podium
 b.disc(11,6,3,'h');b.rect(9,7,5,3,'s');b.px(10,8,'k');b.px(12,8,'k');b.px(11,9,'S');b.rect(8,10,7,3,'B');b.px(11,10,'w');
 // podium
 b.rect(5,13,13,10,'n');b.rect(5,13,13,1,'u');b.rect(16,14,2,9,'N');b.disc(11,17,2,'y');b.px(11,17,'Y');b.rect(4,22,15,2,'N');
 // microphone
 b.line(14,12,15,9,'M');b.rect(15,7,2,2,'d');
 // sound arcs
 for(let k=0;k<2;k++){const r=3+((f+k*3)%6);if(r<8){for(let t=-3;t<=3;t++){const a=t*0.18-0.6;b.px(Math.round(16+Math.cos(a)*r),Math.round(8+Math.sin(a)*r),'c')}}}
});
S('cross',18,24,4,(f,b)=>{
 const rays=[5,7,9,7][f];
 for(let k=0;k<8;k++){const a=k/8*6.283+0.39;for(let r=6;r<rays+3;r+=2)b.px(Math.round(9+Math.cos(a)*r),Math.round(7+Math.sin(a)*r),'I')}
 b.rect(8,2,3,17,'n');b.rect(8,2,1,17,'u');b.rect(4,6,11,3,'n');b.rect(4,6,11,1,'u');b.rect(10,9,1,10,'N');b.rect(4,8,11,1,'N');
 b.rect(4,19,11,2,'G');b.rect(2,21,15,2,'g');b.rect(3,22,13,1,'G');
});
S('pick',24,22,6,(f,b)=>{
 // rock with gold
 b.disc(17,17,5,'E');b.disc(17,16,4,'e');b.rect(11,20,13,2,'f');b.px(15,15,'y');b.px(16,15,'Y');b.px(19,17,'y');b.px(18,14,'I');
 // miner
 b.rect(4,4,5,2,'y');b.rect(3,6,7,1,'Y');b.px(8,4,'I');b.rect(5,7,4,3,'s');b.px(7,8,'k');b.rect(4,10,6,5,'b');b.rect(4,10,6,1,'c');b.rect(5,15,2,4,'B');b.rect(8,15,2,4,'B');b.rect(4,19,3,1,'N');b.rect(8,19,3,1,'N');
 // pickaxe swing (angle by frame)
 const A=[-2.2,-1.6,-0.9,-0.3,-0.9,-1.6][f],hx=9,hy=11;const ex=Math.round(hx+Math.cos(A)*7),ey=Math.round(hy+Math.sin(A)*7);
 b.line(hx,hy,ex,ey,'n');const nx=Math.round(Math.cos(A+1.57)*2),ny=Math.round(Math.sin(A+1.57)*2);b.line(ex-nx,ey-ny,ex+nx,ey+ny,'m');b.px(ex+nx,ey+ny,'l');
 if(f===3){b.px(14,13,'I');b.px(15,12,'W');b.px(13,12,'y');b.px(15,14,'y')}
});
S('crown',20,16,6,(f,b)=>{
 b.put(CROWN,0,2);
 // glint travels across
 const gx=2+f*3;b.px(gx,8,'W');b.px(gx,7,'I');b.px(gx+1,8,'I');b.px(gx-1,8,'I');b.px(gx,9,'I');
 if(f===2||f===5){b.px(9,0,'W');b.px(9,1,'I')}
});
S('voyage',26,24,6,(f,b)=>{
 const bob=[0,0,1,1,1,0][f];b.put(CARAVEL,0,1+bob);
 for(let x=0;x<26;x++){const yy=17+((x+f*2)%6<3?0:1);b.px(x,yy,'q');b.px(x,yy+1,'Q');if((x+f*2)%6===0)b.px(x,yy-1,'v')}
 // compass rose bottom-right
 b.disc(21,20,3,'t');b.ring(21,20,3,'T');const na=f*0.35-0.5;b.line(21,20,Math.round(21+Math.cos(na-1.57)*3),Math.round(20+Math.sin(na-1.57)*3),'r');b.px(21,20,'d');
 // dotted route
 for(let x=0;x<16;x+=3)b.px(x,22+(x%2),'y');
});
S('factory',24,22,6,(f,b)=>{
 b.put(FACTORY,1,6);
 for(const sx of[2,11]){for(let k=0;k<3;k++){const t=(f+k*2)%6,y=6-t*1.2,x=sx+Math.round(t*0.7);b.disc(x,Math.round(y),1+(t>2?1:0),t>3?'Z':'z')}}
 if(f%3===0){b.px(4,17,'I');b.px(13,17,'I')}
 b.rect(0,21,24,1,'f');
});
S('globe',20,20,8,(f,b)=>{
 const R=8,cx=10,cy=10;
 for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){if(i*i+j*j>R*R+3)continue;const z=Math.sqrt(Math.max(0,R*R-i*i-j*j));
  const lon=Math.atan2(i,z)+f*0.785,lat=Math.asin(j/R);
  const land=(Math.sin(lon*2.0+Math.sin(lat*3.0)*1.2)+Math.cos(lat*4.0+lon)*0.6)>0.55;
  const lit=(-i-j)/R>0.2;let c=land?(lit?'g':'G'):(lit?'q':'Q');if(Math.abs(lat)>1.15)c='w';if(i*i+j*j>R*R-6&&!lit)c=land?'J':'B';b.px(cx+i,cy+j,c)}
 b.px(6,6,'c');b.px(7,5,'c');b.px(5,7,'v');
});

// ---------- era-specific war sprites ----------
function rows(bb){const r=[];for(let y=0;y<bb.h;y++){let s='';for(let x=0;x<bb.w;x++)s+=bb.a[y*bb.w+x];r.push(s)}return r}
// hoplite facing right, 15x15 local
function hoplite(legf,thrust,tun,tunD){const b=new Buf(15,15);
 b.rect(4,0,5,1,'r');b.px(3,1,'r');b.px(9,1,'R');            // horsehair crest
 b.rect(4,1,4,4,'Y');b.rect(5,1,3,1,'y');b.px(7,2,'s');b.px(7,3,'a');b.px(4,4,'o');   // bronze helmet, face slot
 b.rect(4,5,4,4,tun);b.rect(4,5,1,4,tunD);b.rect(4,8,4,1,'N');                       // tunic + belt
 if(legf){b.rect(4,9,1,3,'s');b.rect(7,9,1,3,'s');b.rect(4,11,1,2,'Y');b.rect(7,11,1,2,'Y');b.px(3,13,'N');b.px(8,13,'N')}
 else{b.rect(5,9,1,3,'s');b.rect(6,9,1,3,'s');b.rect(5,11,1,2,'Y');b.rect(6,11,1,2,'Y');b.px(5,13,'N');b.px(6,13,'N')}
 // round bronze shield in front
 b.disc(9,7,2.4,'Y');b.ring(9,7,2.6,'o');b.px(8,6,'y');b.px(9,6,'y');b.px(8,7,'y');b.px(9,7,'H');
 // spear held overhand
 const sx=thrust;b.line(1+sx,3,10+sx,1,'n');b.px(11+sx,1,'l');b.px(12+sx,0,'w');
 return rows(b)}
S('hoplite',32,22,6,(f,b)=>{
 const step=[0,1,2,2,1,0][f],th=f===2||f===3?1:0,lx=1+step,rx=16-step;
 for(let i=2;i<28;i++)if((i+f)%3)b.px(i,21,'K');
 b.put(hoplite(f%2,th,'r','R'),lx,6);
 b.put(hoplite((f+1)%2,th,'b','B'),rx,6,{flip:1});
 if(f===2||f===3){const sx=16,sy=6;b.px(sx,sy,'W');b.px(sx-1,sy,'I');b.px(sx+1,sy,'I');b.px(sx,sy-1,'I');if(f===3){b.px(sx-2,sy-2,'i');b.px(sx+2,sy-2,'i');b.px(sx,sy+2,'i')}}
 // dust puff at their feet
 const dz=[[],[[13,19]],[[12,19],[16,19],[14,18]],[[11,18],[17,18],[14,17],[13,19],[15,19]],[[10,17],[18,17],[14,16]],[]][f];
 for(const[x,y]of dz)b.px(x,y,f>=4?'Z':'z');
});
// musketeer facing right, 16x15 local
function musketeer(legf,coat,coatD,aimUp){const b=new Buf(16,15);
 b.rect(1,1,7,1,'K');b.rect(2,0,5,1,'K');b.px(1,1,'y');b.px(7,1,'y');b.rect(3,2,3,1,'K');   // tricorne with gold lace
 b.rect(3,3,3,2,'s');b.px(5,3,'k');b.px(3,4,'S');b.px(2,3,'h');                           // face + queue
 b.rect(2,5,5,5,coat);b.rect(2,5,1,5,coatD);b.line(2,5,6,9,'w');b.line(6,5,2,9,'w');b.px(4,7,'y');  // coat + crossbelts
 b.rect(3,10,3,2,'w');                                                                     // breeches
 if(legf){b.rect(2,12,1,2,'K');b.rect(6,12,1,2,'K');b.px(1,14,'K');b.px(7,14,'K')}else{b.rect(3,12,1,2,'K');b.rect(5,12,1,2,'K');b.px(3,14,'K');b.px(5,14,'K')}
 // musket at the shoulder, pointing right
 const y=aimUp?5:6;b.line(4,y+1,12,y,'m');b.line(4,y+2,8,y+1,'n');b.px(3,y+2,'N');b.px(12,y,'M');b.px(11,y-1,'l');
 return rows(b)}
S('musket',32,22,6,(f,b)=>{
 for(let i=1;i<31;i++)if((i+f)%3)b.px(i,21,'K');
 const lf=f<3,fireL=f===1,fireR=f===4;
 b.put(musketeer(f%2,'r','R',0),0,6);
 b.put(musketeer((f+1)%2,'b','B',0),17,6,{flip:1});
 const flash=(x,y,d)=>{b.px(x,y,'W');b.px(x+d,y,'I');b.px(x+2*d,y,'i');b.px(x+d,y-1,'i');b.px(x+d,y+1,'i');b.px(x+3*d,y,'F')};
 if(fireL)flash(13,12,1);if(fireR)flash(18,12,-1);
 // white powder smoke drifting up from whoever fired last
 const sm=(cx,cy,age)=>{const R=[2,3,3,4][age]||4;for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++)if(i*i+j*j<=R*R&&((i+j+age)&1||age<2))b.px(cx+i,cy-age+j,age<2?'z':'Z')};
 if(f>=1&&f<=3)sm(15,10,f-1);if(f>=4)sm(16,10,f-4);if(f===0)sm(16,8,3);
});
// field cannon (1800-1914) with a shako gunner
S('cannon',32,22,6,(f,b)=>{
 for(let i=1;i<31;i++)if((i+f)%3)b.px(i,21,'K');
 const rc=f===1?-1:0;                     // recoil frame
 // trail + carriage
 b.line(4+rc,20,13+rc,15,'N');b.line(4+rc,19,13+rc,14,'n');
 // barrel
 for(let t=0;t<3;t++)b.line(11+rc,13+t-1,22+rc,10+t-1,t===0?'l':t===1?'m':'M');b.rect(22+rc,9,2,3,'M');b.px(23+rc,9,'m');
 // wheel
 b.ring(14+rc,16,4,'N');b.ring(14+rc,16,3,'n');for(let k=0;k<4;k++){const a=k*Math.PI/4+f*0.4;b.line(14+rc,16,Math.round(14+rc+Math.cos(a)*3),Math.round(16+Math.sin(a)*3),'u')}b.px(14+rc,16,'y');
 // gunner in shako, blue coat, holding a rammer
 const gx=1;b.rect(gx+2,2,3,3,'K');b.px(gx+3,1,'r');b.px(gx+3,0,'r');b.rect(gx+2,4,3,1,'y');
 b.rect(gx+2,5,3,2,'s');b.px(gx+4,5,'k');b.rect(gx+1,7,5,5,'b');b.rect(gx+1,7,1,5,'B');b.line(gx+1,7,gx+5,11,'w');
 b.rect(gx+2,12,3,3,'w');b.rect(gx+2,15,1,4,'K');b.rect(gx+4,15,1,4,'K');
 b.line(gx+6,4,gx+6,18,'n');b.rect(gx+5,3,3,1,'N');
 // muzzle flash + rolling smoke
 if(f===1){b.px(25,10,'W');b.px(26,10,'I');b.px(26,9,'I');b.px(26,11,'I');b.px(27,10,'i');b.px(28,10,'F');b.px(27,8,'i');b.px(27,12,'i')}
 const S0=[[],[],[[26,9,1]],[[27,8,2]],[[28,7,2],[25,8,1]],[[29,6,1],[26,6,2]]][f];
 for(const[x,y,r]of S0)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r+1)b.px(x+i,y+j,(i+j)&1?'Z':'z');
});
// WWI/WWII tank
S('tank',32,22,6,(f,b)=>{
 for(let i=0;i<32;i++)if((i+f*2)%4<2)b.px(i,21,'N');
 const x=3+(f%2);
 // tracks
 b.rect(x,16,24,4,'K');b.rect(x+1,15,22,1,'K');b.rect(x+1,20,22,1,'K');
 for(let i=0;i<24;i++)if((i+f)%3===0){b.px(x+i,16,'M');b.px(x+i,19,'M')}
 for(let k=0;k<5;k++){b.disc(x+3+k*4.5,18,1.4,'m');b.px(Math.round(x+3+k*4.5),18,'M')}
 // hull
 b.rect(x+1,12,23,4,'G');b.rect(x+1,12,23,1,'g');b.rect(x+1,15,23,1,'J');b.px(x+23,13,'J');b.px(x+24,14,'J');
 // turret + barrel
 b.rect(x+8,8,9,4,'G');b.rect(x+9,7,7,1,'g');b.rect(x+8,11,9,1,'J');b.px(x+10,9,'J');b.px(x+12,9,'J');
 const rc=f===2?-1:0;b.rect(x+17+rc,9,9,2,'J');b.rect(x+17+rc,9,9,1,'G');b.px(x+26+rc,9,'K');b.px(x+26+rc,10,'K');
 b.rect(x+11,6,3,1,'K');                                    // hatch
 b.px(x+5,13,'y');b.px(x+6,13,'y');b.px(x+5,14,'y');         // insignia
 // muzzle flash + smoke
 if(f===2){b.px(x+28,9,'W');b.px(x+28,10,'I');b.px(x+29,9,'I');b.px(x+29,10,'i');b.px(x+28,8,'i');b.px(x+28,11,'i');b.px(x+30,9,'F')}
 if(f===3||f===4){const r=f-2;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r)b.px(29+i,8-(f-3)+j,(i+j)&1?'Z':'z')}
 // dirt kicked up behind
 const dirt=[[0,17],[1,15],[2,18]];for(const[dx,dy]of dirt)if((dx+f)%2===0)b.px(x-2-dx,dy-(f%2),'n');
});
// helicopter over a jeep (after 1945)
S('heli',32,24,6,(f,b)=>{
 const bob=[0,0,1,1,1,0][f],y=3+bob;
 // main rotor: long blade / short blade alternate
 if(f%2===0){b.rect(3,y,26,1,'m');b.px(2,y,'M');b.px(29,y,'M')}else{b.rect(10,y,12,1,'l');b.px(9,y,'m');b.px(22,y,'m');b.px(5,y,'Z');b.px(26,y,'Z')}
 b.rect(15,y+1,2,2,'K');
 // body
 b.rect(11,y+3,12,5,'G');b.rect(12,y+2,9,1,'G');b.rect(11,y+3,12,1,'g');b.rect(11,y+7,12,1,'J');
 b.rect(20,y+4,4,3,'c');b.px(23,y+5,'q');b.px(20,y+6,'q');b.px(21,y+4,'v');                   // cockpit glass
 b.rect(2,y+4,10,2,'G');b.rect(2,y+4,10,1,'g');                                                // tail boom
 const tr=f%3;b.px(1,y+3+tr,'l');b.px(2,y+5-tr,'l');b.px(1,y+4,'M');                          // tail rotor
 b.rect(12,y+9,10,1,'K');b.px(13,y+8,'K');b.px(20,y+8,'K');                                    // skids
 b.px(14,y+5,'y');b.px(15,y+5,'y');
 // jeep on the ground
 b.rect(8,18,14,3,'J');b.rect(10,16,8,2,'G');b.rect(11,16,3,1,'c');b.rect(8,18,14,1,'G');
 b.disc(11,21,1.3,'K');b.disc(19,21,1.3,'K');b.px(11,21,'m');b.px(19,21,'m');
 b.rect(15,14,2,2,'J');b.px(15,13,'s');b.px(16,13,'J');                                       // soldier in jeep
 // rotor downwash dust
 for(let i=0;i<6;i++){const x=(i*5+f*3)%30+1;b.px(x,23,i%2?'Z':'z');if((i+f)%2)b.px(x+1,22,'z')}
});
// howitzer shelling a ruined city (sieges after 1800)
S('artillery',32,26,6,(f,b)=>{
 for(let i=0;i<32;i++)b.px(i,25,'K');
 // ruined skyline on the right
 const B=[[18,14,4,11],[23,10,4,15],[28,16,4,9]];
 for(const[x,y,w,h]of B){b.rect(x,y,w,h,'f');b.rect(x,y,1,h,'E');for(let j=y+2;j<y+h-1;j+=3)for(let i=x+1;i<x+w;i+=2)b.px(i,j,'K')}
 b.px(19,13,'f');b.px(21,13,'f');b.px(24,9,'f');b.px(26,8,'f');b.px(29,15,'f');b.px(31,14,'f');  // broken tops
 // howitzer on the left, barrel up
 b.rect(1,20,9,3,'J');b.rect(1,20,9,1,'G');b.disc(4,23,1.6,'K');b.disc(8,23,1.6,'K');
 const rc=f===0?1:0;for(let t=0;t<4;t++)b.line(3+rc+(t>>1),21-t,10+rc+(t>>1),14-t,t===0?'g':t<3?'G':'J');b.rect(2,18,5,2,'G');
 if(f===0){b.px(11,11,'W');b.px(12,10,'I');b.px(11,10,'i');b.px(12,11,'i');b.px(13,9,'F')}
 // shell arc
 const P=[[12,10],[15,6],[18,5],[21,6]][f-1];if(f>=1&&f<=4&&P){b.px(P[0],P[1],'K');b.px(P[0]-1,P[1]+1,'Z')}
 // explosion on the city
 if(f===4||f===5){const r=f===4?2:3,cx=24,cy=11;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(i*i+j*j<=r*r)b.px(cx+i,cy+j,i*i+j*j<=1?'W':((i+j)&1?'F':'i'))}
 if(f===0||f===1){b.disc(25,7,2,'Z');b.px(24,6,'z');b.px(26,8,'z')}                          // smoke from last hit
 if(f===5){b.px(22,7,'Z');b.px(27,6,'z')}
});

// ---------- arc tokens ----------
const TOK={};
TOK.ship=[0,1].map(f=>{const b=new Buf(14,11);b.put([
"......N.......",
"....ttNtt.....",
"...tttNTtt....",
"...ttTNTtt....",
"....ttNtt.....",
"N.....N.....nN",
"NnnnnnnnnnnnnN",
".NuuuuuuuuuuN.",
"..NnnyNnyNnN..",
"...NNNNNNNN..."],0,f);b.px(0,9+(f?0:1),'v');b.px(1,10,'v');return b.outline()});
TOK.march=[0,1,2].map(f=>{const b=new Buf(22,13);for(let k=0;k<3;k++){const x=k*7,bob=(f+k)%2;
 b.put([".mm...",".mlm..",".sk...","GGGs..","GJG...","GGG..."],x,3+bob);for(let y=0;y<9;y++)b.px(x+4,y+bob,y===0?'w':'n');
 const lg=(f+k)%3===0?["B.B...","N..N.."]:(f+k)%3===1?[".BB...",".NN..."]:["B..B..","N...N."];b.put(lg,x,9+bob)}return b.outline()});
function tokTroop(f,kind){const b=new Buf(22,14);for(let k=0;k<3;k++){const x=k*7,bob=(f+k)%2,y=3+bob;
  if(kind==='ancient'){b.rect(x+1,y,3,2,'Y');b.px(x+2,y-1,'r');b.rect(x+1,y+2,3,3,'r');b.disc(x+4,y+3,1.6,'Y');b.px(x+4,y+3,'o');for(let t=0;t<9;t++)b.px(x+2,y-3+t,t===0?'w':'n')}
  else if(kind==='musket'){b.rect(x,y,5,1,'K');b.rect(x+1,y-1,3,1,'K');b.rect(x+1,y+1,3,1,'s');b.rect(x+1,y+2,3,3,'r');b.line(x+1,y+2,x+3,y+4,'w');for(let t=0;t<8;t++)b.px(x+4,y-3+t,t<2?'m':'n')}
  else{b.rect(x+1,y,3,2,'J');b.px(x,y+1,'J');b.px(x+4,y+1,'J');b.rect(x+1,y+2,3,1,'s');b.rect(x+1,y+3,3,3,'G');b.px(x+2,y+4,'J');b.line(x+3,y+3,x+6,y+1,'K')}
  const lg=(f+k)%3===0?["B.B..","N..N."]:(f+k)%3===1?[".BB..",".NN.."]:["B..B.","N...N"];b.put(lg,x+1,y+6,{map:kind==='modern'?{B:'J',N:'K'}:kind==='musket'?{B:'w',N:'K'}:{B:'s',N:'N'}})}
 return b.outline()}
TOK.march_ancient=[0,1,2].map(f=>tokTroop(f,'ancient'));
TOK.march_musket=[0,1,2].map(f=>tokTroop(f,'musket'));
TOK.march_modern=[0,1,2].map(f=>tokTroop(f,'modern'));
TOK.ships_modern=[0,1].map(f=>{const b=new Buf(16,11);
 b.rect(6,2,2,3,'K');b.px(6,2,'r');                                 // smokestack
 b.rect(4,5,8,2,'l');b.rect(5,4,3,1,'m');b.px(9,4,'m');b.line(9,4,12,3,'M'); // superstructure + gun
 b.rect(0,7,16,2,'m');b.rect(1,9,14,1,'M');b.rect(0,7,16,1,'l');b.px(15,7,'M');b.px(0,8,'M');
 b.px(7,1-f+1,'Z');b.px(8,0,'z');if(f)b.px(9,0,'Z');
 b.px(f?1:2,10,'v');b.px(f?14:13,10,'v');
 return b.outline()});
// ---------- subcategory sprites (21) ----------
// tiny walking person, 5x9: hair, face, shirt, legs
function person(b,x,y,sh,shD,hair,f){
 b.rect(x+1,y,3,1,hair);b.rect(x+1,y+1,3,2,'s');b.px(x+3,y+2,'S');
 b.rect(x,y+3,5,3,sh);b.px(x,y+5,shD);b.px(x+4,y+5,shD);b.rect(x+1,y+6,3,1,shD);
 const l=f%2;b.px(x+1,y+7,'N');b.px(x+3,y+7,'N');b.px(x+1-l,y+8,'K');b.px(x+3+l,y+8,'K')}
function smallShip(b,x,y,flip,flag){
 const hull=["nnnnnnnnnnnn","NnnnknnknnnN",".NNNNNNNNNN."];b.put(hull,x,y+9,{flip});
 const mx=x+(flip?6:5);b.rect(mx,y,1,9,'N');b.rect(mx-3,y+1,7,3,'t');b.rect(mx-3,y+3,7,1,'T');b.rect(mx-2,y+5,5,3,'t');b.rect(mx-2,y+7,5,1,'T');
 b.rect(mx,y-2,2,2,flag)}
function waves(b,w,y,f){for(let x=0;x<w;x++){const yy=y+((x+f*2)%6<3?0:1);b.px(x,yy,'q');b.px(x,yy+1,'Q');if((x+f*2)%6===0)b.px(x,yy-1,'v')}for(let x=0;x<w;x++)b.px(x,y+2,'Q')}
function smoke(b,x,y,r){b.disc(x,y,r,'z');b.px(x-1,y-1,'Z');b.px(x+r-1,y,'Z')}
function flame(b,x,y,f){const fl=[[".i.","iIi","FiF"],["i..","iIi","FFi"],["..i","iIi","iFF"]][f%3];b.put(fl,x-1,y)}

S('civilwar',30,24,6,(f,b)=>{
 const step=[0,1,2,2,1,0][f],clash=f===2||f===3,lx=3+step*2,rx=19-step*2,y=8;
 for(let i=2;i<28;i++)if((i+f)%3)b.px(i,23,'K');
 // split banner above
 b.rect(14,0,1,8,'N');const wv=f%2;for(let i=0;i<7;i++)for(let j=0;j<4;j++)b.px(15+i,1+j+(i>3?wv:0),j<2?'r':'b');
 const uni={r:'n',R:'N'};
 b.put(SOLD,lx,y,{map:uni});b.put(LEGS[f%2?1:0],lx,y+10);b.px(lx,y+6,'r');b.px(lx+1,y+6,'r');
 b.put(SOLD,rx,y,{flip:1,map:uni});b.put(LEGS[f%2?0:1],rx,y+10,{flip:1});b.px(rx+7,y+6,'b');b.px(rx+6,y+6,'b');
 if(clash){b.put(SW_DG,lx+6,y-2);b.put(SW_DG,rx-5,y-2,{flip:1});const sx=lx+12,sy=y-1;b.px(sx,sy,'W');b.px(sx-1,sy,'I');b.px(sx+1,sy,'I');b.px(sx,sy-1,'I');b.px(sx,sy+1,'I')}
 else{b.put(SW_UP,lx+6,y-1);b.put(SW_UP,rx-1,y-1)}
});
S('naval',32,22,6,(f,b)=>{
 const bobL=f%2,bobR=(f+1)%2;smallShip(b,1,4+bobL,0,'r');smallShip(b,19,5+bobR,1,'b');
 if(f===1||f===2){smoke(b,13,13+bobL,f===1?1:2);b.px(13,13+bobL,'I');}
 if(f===4||f===5){smoke(b,18,14+bobR,f===4?1:2);b.px(18,14+bobR,'I');}
 const bx=[14,16,18,0,16,14][f];if(f<3&&f>0)b.px(bx+1,10,'K');if(f>3)b.px(bx-1,10,'K');
 waves(b,32,18,f);
});
S('guerrilla',26,22,6,(f,b)=>{
 // tree trunks and hanging fronds (canopy)
 b.rect(2,0,2,16,'N');b.px(3,0,'n');b.rect(21,0,2,16,'N');b.px(22,2,'n');
 const sw=[0,1,0,-1,0,1][f];
 const frond=(x,y,d)=>{for(let i=0;i<6;i++){b.px(x+i*d,y+Math.floor(i*i/8),i%2?'G':'g');b.px(x+i*d,y+1+Math.floor(i*i/8),'J')}};
 frond(4,1+Math.max(0,sw),1);frond(20,0+Math.max(0,-sw),-1);frond(9,3,1);frond(15,2+(f%2),-1);b.rect(0,0,26,1,'J');b.rect(4,0,18,1,'G');
 // fighter: green cap, face, olive shirt, rifle to the right
 b.rect(8,8,5,1,'J');b.rect(7,9,1,1,'J');b.rect(8,9,4,3,'s');b.px(11,10,'S');b.px(10,10,'k');
 b.rect(7,12,6,5,'G');b.px(7,16,'J');b.rect(11,13,10,1,'M');b.rect(10,14,4,1,'N');b.px(20,12,'m');b.px(12,13,'s');
 if(f===1||f===2){b.put(f===1?[".I.","IWI",".I."]:["i.i",".I.","i.i"],21,12)}
 // foreground bush that rustles
 const sh=[0,1,0,-1,0,1][f];
 const bush=["..gg....gg....gg....gg....",".gjgg..gjgg..gjgg..gjgg..g","gGgjgggGgjgggGgjgggGgjgggG","GGgGgGGGgGgGGGgGgGGGgGgGGG","JGGJGGJGGJGGJGGJGGJGGJGGJG","JJGJJJGJJJGJJJGJJJGJJJGJJJ"];
 b.put(bush,sh,16);
});
S('crusade',28,24,6,(f,b)=>{
 const tr=[0,1,0,1,0,1][f];
 // horse
 b.rect(6,13+tr,13,5,'w');b.rect(6,17+tr,13,1,'l');b.rect(18,10+tr,3,5,'w');b.rect(19,8+tr,5,3,'w');b.px(23,10+tr,'l');b.px(22,9+tr,'k');b.px(19,7+tr,'l');
 b.rect(5,13+tr,2,4,'l');// tail
 const lg=f%2?[[7,0],[9,1],[15,1],[17,0]]:[[7,1],[9,0],[15,0],[17,1]];
 for(const[x,o]of lg){b.rect(x,18+tr,1,4-o,'l');b.px(x+o,22,'K')}
 // caparison with cross
 b.rect(8,13+tr,9,4,'t');b.rect(12,13+tr,1,4,'r');b.rect(10,14+tr,5,1,'r');
 // knight
 b.rect(10,6+tr,5,7,'t');b.rect(12,7+tr,1,4,'r');b.rect(11,8+tr,3,1,'r');b.rect(10,2+tr,5,4,'l');b.rect(11,4+tr,3,1,'k');b.px(14,2+tr,'m');
 // banner lance
 b.rect(16,0,1,12+tr,'N');const wv=f%3;for(let i=0;i<7;i++)for(let j=0;j<5;j++){const c=(i===3||j===2)?'r':'w';b.px(17+i,1+j+(i>3&&wv?1:0),c)}
});
S('colonial',30,24,4,(f,b)=>{
 // palisade of pointed stakes
 for(let x=2;x<28;x+=2){const h=[1,0][x%4?1:0];b.rect(x,10+h,2,10,'n');b.px(x+1,10+h,'N');b.rect(x,19,2,1,'N');b.px(x,9+h,'u')}
 b.rect(12,14,6,6,'K');b.rect(13,15,4,5,'N');// gate
 // watch tower
 b.rect(22,4,6,6,'n');b.rect(22,4,6,1,'N');b.rect(23,6,1,2,'k');b.rect(26,6,1,2,'k');
 // flag raised (waves)
 b.rect(25,0,1,4,'m');for(let i=0;i<4;i++)for(let j=0;j<3;j++)b.px(26+i,0+j+(i>1&&f%2?1:0),j===1?'w':'b');
 // cannon in front
 b.rect(3,19,8,2,'M');b.rect(9,18,3,1,'M');b.ring(5,22,1.4,'N');b.px(5,22,'n');
 if(f===2){smoke(b,14,18,2);b.px(13,18,'I')}if(f===3)smoke(b,16,16,2);
 for(let x=0;x<30;x++)b.px(x,23,(x+f)%3?'o':'u');
});
S('barricade',28,26,6,(f,b)=>{
 // cobbles
 for(let x=0;x<28;x++)b.px(x,25,(x%3)?'E':'f');
 // crates and a cart
 b.rect(2,17,8,8,'n');b.rect(2,17,8,1,'u');b.line(2,17,9,24,'N');b.rect(10,14,7,11,'n');b.rect(10,14,7,1,'u');b.line(10,24,16,14,'N');
 b.rect(17,19,9,4,'N');b.rect(17,19,9,1,'n');b.ring(20,23,1.6,'K');b.px(20,23,'n');b.rect(25,17,1,3,'N');
 // person on top waving a big red flag
 person(b,11,5,'b','B','h',0);
 const wv=[0,1,2,1,0,-1][f];b.rect(15,0,1,12,'N');
 for(let i=0;i<9;i++)for(let j=0;j<5;j++)b.px(16+i,0+j+Math.round(Math.sin(i*0.7-f)*wv*0.6),j===4?'R':'r');
 b.px(15,7,'s');
});
S('coup',32,24,6,(f,b)=>{
 // palace: pediment, columns, steps
 for(let y=4;y<9;y++)for(let x=9;x<30;x++)if(Math.abs(x-19)<=(y-3)*2)b.px(x,y,y===8?'E':'e');
 b.rect(9,9,21,1,'E');for(let x=10;x<30;x+=4){b.rect(x,10,2,8,'e');b.px(x+1,10,'w')}b.rect(8,18,23,1,'E');b.rect(7,19,25,1,'e');
 // roof flag changes
 const col=f<2?'b':f<3?'m':'r';b.rect(19,0,1,4,'m');b.rect(20,0,4,2,col);if(f===2)b.px(21,1,'w');
 // tank in front
 const tx=f%2;b.rect(1,19,14,3,'G');b.rect(0,22,16,2,'K');for(let x=1;x<15;x+=2)b.px(x+tx,23,'f');b.rect(4,16,6,3,'J');b.rect(10,17,8,1,'M');b.px(6,16,'j');
 b.rect(0,24,32,0,'K');
});
S('uprising',28,24,6,(f,b)=>{
 const ppl=[[1,'n','N','h'],[8,'u','o','d'],[15,'n','N','H'],[22,'u','o','h']];
 ppl.forEach(([x,c,cd,h],k)=>{const bob=(f+k)%2;person(b,x,13+bob,c,cd,h,f+k);
   if(k%2===0){b.rect(x+4,4+bob,1,11,'N');flame(b,x+4,1+bob,f+k)}else{b.rect(x+4,3+bob,1,12,'N');b.px(x+3,2+bob,'m');b.px(x+5,2+bob,'m');b.px(x+4,1+bob,'m');b.px(x+3,1+bob,'l');b.px(x+5,1+bob,'l')}});
 for(let x=0;x<28;x++)b.px(x,23,(x+f)%3?'K':'N');
});
S('assassination',24,24,6,(f,b)=>{
 // spotlight cone
 for(let y=0;y<22;y++){const hw=Math.floor(y*0.45);for(let x=12-hw;x<=12+hw;x++)if((x+y+f)%2===0)b.px(x,y,'z')}
 b.rect(5,22,15,1,'Z');
 // silhouette in a coat, one hand raised to the head
 b.rect(10,8,4,4,'K');b.rect(9,12,6,7,'K');b.rect(8,13,1,5,'K');b.rect(15,10,1,4,'K');b.px(15,9,'K');b.rect(10,19,2,3,'K');b.rect(13,19,2,3,'K');
 b.px(10,13,'M');b.px(10,14,'M');
 // top hat (red band) falling and tipping
 const hy=[1,4,8,12,16,19][f];
 const hats=[["..KKK..","..KMK..","..KKK..","..RRR..","KKKKKKK"],[".KKK...","..KMK..","..KKK..","...RRR.","...KKKK"],["KKKKKKK","..RRR..","..KKK..","..KMK..","..KKK.."]];
 b.put(hats[f%3],15,Math.min(18,hy));
});
S('handshake',26,24,6,(f,b)=>{
 b.rect(3,14,20,9,'t');b.rect(3,22,20,1,'T');for(let y=16;y<21;y+=2)b.rect(5,y,12,1,'T');b.disc(19,19,2,'r');b.px(19,19,'R');b.px(18,18,'p');
 const sh=[0,1,2,1,0,1][f];
 // sleeves with cuffs
 b.rect(0,3+sh,7,6,'b');b.rect(0,8+sh,7,1,'B');b.rect(6,3+sh,1,6,'w');
 b.rect(19,3+sh,7,6,'R');b.rect(19,3+sh,7,1,'r');b.rect(19,3+sh,1,6,'w');
 // clasped hands
 b.rect(7,4+sh,12,4,'s');b.rect(7,7+sh,12,1,'S');for(let x=9;x<17;x+=2)b.px(x,3+sh,'s');b.px(12,5+sh,'S');b.px(14,5+sh,'S');b.px(10,6+sh,'S');b.px(16,4+sh,'a');
 if(f===2){b.px(4,1,'I');b.px(21,0,'I')}
});
S('alliance',30,22,6,(f,b)=>{
 const sh=[[1,'r','R','y'],[11,'b','B','w'],[21,'g','G','y']];
 sh.forEach(([x,c,cd,em],k)=>{const y=3+(k===1?-1:1);
  for(let j=0;j<14;j++){const hw=j<9?4:Math.max(0,4-(j-8));for(let i=-hw;i<=hw;i++)b.px(x+4+i,y+j,i<0?c:cd)}
  b.rect(x+3,y+3,3,5,em);b.rect(x+2,y+5,5,1,em);b.rect(x,y,9,1,'y')});
 // chain links between shields
 for(const cxp of[10,20]){b.ring(cxp,11,1.4,'l');b.px(cxp,11,'.');b.px(cxp-1,10,'m');b.px(cxp+1,12,'m')}
 // glint sweeping across
 const gx=[3,9,14,19,24,-9][f];if(gx>0){b.px(gx,5,'W');b.px(gx+1,4,'W');b.px(gx-1,6,'I')}
});
S('summit',28,24,6,(f,b)=>{
 // round table (oval)
 for(let y=0;y<6;y++){const hw=Math.round(11*Math.sqrt(1-((y-2.5)/3.2)**2));for(let x=14-hw;x<=14+hw;x++)b.px(x,15+y,y<2?'u':y<5?'n':'N')}
 b.rect(13,21,2,3,'N');
 // three leaders
 const L=[[3,10,'K'],[12,8,'B'],[21,10,'R']];
 L.forEach(([x,y,c])=>{b.rect(x+1,y,3,1,'h');b.rect(x+1,y+1,3,2,'s');b.rect(x,y+3,5,4,c);b.px(x+2,y+3,'w');b.px(x+2,y+4,'r')});
 // speech bubble pops above one leader per pair of frames
 const k=Math.floor(f/2),[sx,sy]=[[1,1],[10,0],[19,1]][k];const pop=f%2;
 b.rect(sx,sy,7,4+pop,'w');b.rect(sx,sy+3+pop,7,1,'l');b.px(sx+2,sy+4+pop,'w');b.px(sx+2,sy+2,'k');b.px(sx+4,sy+2,'k');if(pop)b.px(sx+3,sy+1,'k');
});
S('unify',26,24,6,(f,b)=>{
 const d=[5,3,1,0,0,0][f];
 const P=[[-1,-1,'g','G'],[1,-1,'b','B'],[-1,1,'y','Y'],[1,1,'r','R']];
 P.forEach(([sx,sy,c,cd])=>{const x0=sx<0?6-d:13+d,y0=sy<0?7-d:13+d;b.rect(x0,y0,7,6,c);b.rect(x0,y0+5,7,1,cd);
   if(sx<0)b.disc(x0+7,y0+3,1,c);if(sy<0)b.disc(x0+3,y0+6,1,c)});
 if(f>=3){const h=[0,0,0,3,5,7][f];b.rect(13,13-h,1,h,'N');b.rect(14,13-h,6,3,'w');b.rect(16,13-h,2,3,'y');b.rect(14,15-h,6,1,'l')}
});
S('temple',28,24,6,(f,b)=>{
 // glow rays pulse
 const rl=[3,4,5,4,3,2][f];for(let k=0;k<8;k++){const a=k/8*Math.PI*2;for(let t=7;t<7+rl;t++)b.px(Math.round(14+Math.cos(a)*t*1.4),Math.round(9+Math.sin(a)*t),k%2?'I':'y')}
 // roof
 for(let y=0;y<4;y++)for(let x=14-(4+y*3);x<=14+(4+y*3);x++)b.px(x,4+y,y===3?'o':'Y');b.px(14,3,'y');b.px(1,7,'Y');b.px(27,7,'Y');
 // columns + base
 b.rect(5,8,18,1,'e');for(let x=6;x<23;x+=4){b.rect(x,9,2,9,'e');b.px(x+1,9,'w')}b.rect(13,12,3,6,'y');b.rect(4,18,21,1,'E');b.rect(3,19,23,2,'e');b.rect(2,21,25,1,'E');
 // doves
 const dx=[0,2,4,6,8,10][f];b.put(["w.w",".w."],3+dx,1);b.put(["w.w",".w."],20-dx,2+(f%2));
});
S('science',26,22,6,(f,b)=>{
 // gear turning
 const gr=f%2;b.disc(6,13,4,'m');b.disc(6,13,1.5,'M');for(let k=0;k<8;k++){const a=k/8*Math.PI*2+gr*0.4;b.px(Math.round(6+Math.cos(a)*5),Math.round(13+Math.sin(a)*5),'m')}
 // flask with bubbling liquid
 b.rect(15,4,3,6,'c');b.rect(15,3,3,1,'l');for(let y=10;y<19;y++){const hw=Math.min(5,y-9);for(let x=16-hw;x<=16+hw;x++)b.px(x,y,y<13?'c':'g')}b.rect(11,19,11,1,'G');
 const by=[16,14,12,10,8,6][f];b.px(16,by,'j');b.px(15,Math.min(17,by+4),'j');if(f>2)b.px(17,by+6>17?17:by+6,'j');
 // light bulb flashes
 const on=f===2||f===3;b.disc(22,4,2.5,on?'y':'t');b.rect(21,7,3,2,'M');if(on){b.px(22,0,'I');b.px(18,3,'I');b.px(26,3,'I');b.px(19,0,'I');b.px(25,0,'I')}
 for(let x=0;x<26;x++)b.px(x,21,'K');
});
S('press',28,22,6,(f,b)=>{
 // wooden frame
 b.rect(3,2,2,18,'N');b.rect(15,2,2,18,'N');b.rect(3,2,14,2,'n');b.rect(2,19,16,2,'n');
 // screw and platen moving down then up
 const p=[0,2,4,4,2,0][f];b.rect(9,4,2,3+p,'m');b.rect(6,7+p,8,2,'M');b.rect(6,7+p,8,1,'l');b.rect(7,3,6,1,'u');
 // bed with paper
 b.rect(5,16,10,2,'f');b.rect(6,15,8,1,'t');
 // pages fly out
 const pg=[[17,10],[20,7],[23,4]];pg.forEach(([x,y],k)=>{if(f>=k+1||f===0&&k===2){const o=(f+k)%3;b.rect(x+o,y-o,4,3,'t');b.px(x+o+1,y-o+1,'k');b.px(x+o+2,y-o+1,'k')}});
});
S('famine',26,22,6,(f,b)=>{
 // pale sun
 b.disc(21,4,3,'y');b.disc(21,4,1.5,'I');
 // cracked dry field
 b.rect(0,14,26,8,'u');b.rect(0,14,26,1,'T');b.line(2,16,6,20,'N');b.line(6,20,10,17,'N');b.line(14,15,16,21,'N');b.line(16,21,21,18,'N');b.line(20,15,24,17,'o');
 // big wilting plant, droops further each frame
 const w=[0,1,2,3,3,2][f];b.rect(7,6+w,1,8-w,'G');
 for(let i=0;i<5;i++)b.px(7+i,6+w-(i<2?i:2)+ (i>=2?(i-2)*(1+Math.floor(w/2)):0),i<3?'g':'Y');
 b.line(7,10,4,11+Math.floor(w/2),'Y');b.px(3,12+Math.floor(w/2),'o');b.line(7,9,10,10+w,'Y');
 // empty bowl with spoon
 for(let x=0;x<10;x++)b.px(13+x,11,'u');b.rect(14,12,8,2,'n');b.rect(15,14,6,1,'N');b.rect(14,11,8,1,'N');b.line(21,8,19,11,'l');
 b.px((f*4)%26,2,'Z');
});
S('volcano',28,26,6,(f,b)=>{
 // cone
 for(let y=10;y<26;y++){const hw=Math.floor((y-8)*0.85)+2;for(let x=14-hw;x<=14+hw;x++)b.px(x,y,x<14?'E':'f')}
 b.rect(11,10,7,1,'F');b.rect(12,9,5,1,'i');
 // lava streaks down the slope
 const ls=[0,1,2,3,4,5][f];b.line(13,11,9,13+ls,'F');b.line(16,11,19,14+Math.floor(ls*0.7),'F');b.px(9,13+ls,'i');
 // smoke column
 for(let k=0;k<4;k++){const y=7-k*2-(f%2),x=14+((k+f)%3)-1;smoke(b,x,y,1+(k>1?1:0))}
 // flying lava blobs
 const bl=[[11,6],[18,5],[8,3],[20,2],[10,1],[17,0]];for(let k=0;k<2;k++){const[x,y]=bl[(f+k*3)%6];b.px(x,y+(k?2:0),'F');b.px(x+1,y+(k?2:0),'i')}
});
S('flood',26,22,6,(f,b)=>{
 // houses
 for(const x of[3,14]){b.rect(x,9,9,8,'t');b.rect(x,16,9,1,'T');for(let y=0;y<4;y++)b.rect(x-1+y,8-y,11-y*2,1,y%2?'R':'r');b.rect(x+2,11,2,2,'c');b.rect(x+6,12,2,5,'N')}
 // rising water
 const lv=[19,18,17,16,15,14][f];for(let y=lv;y<22;y++)for(let x=0;x<26;x++)b.px(x,y,y===lv?((x+f)%4===0?'v':'q'):(y-lv>2?'Q':'q'));
 // rain
 for(let k=0;k<9;k++){const x=(k*7+f*2)%26,y=(k*5+f*3)%lv;b.px(x,y,'c');b.px(x-1,y+1,'c')}
});
S('migration',30,20,6,(f,b)=>{
 // cart pulled at the front
 b.rect(20,9,8,5,'n');b.rect(20,9,8,1,'u');b.rect(21,7,6,2,'t');b.ring(22,15,1.5,'N');b.ring(26,15,1.5,'N');b.line(18,11,20,11,'N');
 // walkers with bundles
 const ppl=[[1,'b','B','h'],[7,'x','X','H'],[13,'r','R','d']];
 ppl.forEach(([x,c,cd,h],k)=>{const bob=(f+k)%2;const xx=x+(f%3===2?1:0);person(b,xx,8+bob,c,cd,h,f+k);b.rect(xx-2,8+bob,3,4,'u');b.px(xx-2,8+bob,'o');b.rect(xx+4,6+bob,1,6,'N')});
 for(let x=0;x<30;x++)if((x+f*2)%4<2)b.px(x,19,'K');
});
S('trade',30,22,6,(f,b)=>{
 // two camels walking
 for(const[x,k]of[[1,0],[15,1]]){const bob=(f+k)%2;
  b.rect(x+2,9+bob,10,4,'u');b.disc(x+5,8+bob,2,'u');b.disc(x+9,8+bob,2,'u');b.rect(x+11,5+bob,2,6,'u');b.rect(x+12,4+bob,3,2,'u');b.px(x+14,4+bob,'k');
  b.rect(x+3,12+bob,8,1,'n');b.rect(x+4,7+bob,3,3,k?'b':'r');b.rect(x+8,7+bob,3,3,'y');
  const lg=(f+k)%2?[[3,0],[5,1],[9,1],[11,0]]:[[3,1],[5,0],[9,0],[11,1]];for(const[lx,o]of lg){b.rect(x+lx,13+bob,1,5-o-bob,'n');b.px(x+lx+o,18,'N')}}
 b.line(13,10,16,10,'N');
 // coin / goods sparkles
 const sp=[[6,1],[20,0],[12,2],[26,1],[3,0],[17,2]];for(let k=0;k<2;k++){const[x,y]=sp[(f+k*2)%6];b.disc(x,y+1,1,'y');b.px(x,y+1,'I')}
 for(let x=0;x<30;x++)b.px(x,19,(x+f)%3?'T':'u');
});
// ---------- prerender ----------
const cache={};
function toCanvas(buf){const c=document.createElement('canvas');c.width=buf.w;c.height=buf.h;const g=c.getContext('2d');const id=g.createImageData(buf.w,buf.h);
 for(let i=0;i<buf.a.length;i++){const ch=buf.a[i];if(ch==='.')continue;const hex=PAL[ch]||'#ff00ff';const v=parseInt(hex.slice(1),16);id.data[i*4]=v>>16;id.data[i*4+1]=v>>8&255;id.data[i*4+2]=v&255;id.data[i*4+3]=255}
 g.putImageData(id,0,0);return c}
function frames(type){if(cache[type])return cache[type];const d=DEF[type]||DEF.globe;
 const out=[];for(let f=0;f<d.n;f++){const b=new Buf(d.w,d.h);d.fn(f,b);b.outline('k');out.push({c:toCanvas(b),lv:{}})}
 cache[type]=out;return out}
const tokC={};function tokFrames(k){return tokC[k]||(tokC[k]=TOK[k].map(b=>({c:toCanvas(b),lv:{}})))}
// dithered alpha: ordered 4x4 Bayer mask applied per art pixel
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function dithered(fr,level){if(level>=4)return fr.c;if(fr.lv[level])return fr.lv[level];
 const c=document.createElement('canvas');c.width=fr.c.width;c.height=fr.c.height;const g=c.getContext('2d');g.drawImage(fr.c,0,0);
 const id=g.getImageData(0,0,c.width,c.height),th=level*4;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(BAYER[(y&3)*4+(x&3)]>=th)id.data[(y*c.width+x)*4+3]=0;
 g.putImageData(id,0,0);fr.lv[level]=c;return c}
const lvOf=a=>a<0.08?0:a<0.2?1:a<0.33?2:a<0.85?3:4; // echoes (~0.38) sit at 75% so they don't read as noise
function pixBase(){return Math.max(1,Math.round(window.WH_PIX||2))}
function scaleFor(size){return pixBase()} // one art-pixel unit everywhere: the globe's pixel size

// selection brackets, start puff, shadow, category tag
function brackets(ctx,x,y,w,h,s,T){if(Math.floor(T*1.6)%3===2)return;const L=4*s,t=s;ctx.fillStyle='#1b1424';
 for(const[cx,cy,dx,dy]of[[x-2*s,y-2*s,1,1],[x+w+s,y-2*s,-1,1],[x-2*s,y+h+s,1,-1],[x+w+s,y+h+s,-1,-1]]){
  ctx.fillRect(dx>0?cx-s:cx-L+s+s,cy-s,L+s,t*3);ctx.fillRect(cx-s,dy>0?cy-s:cy-L+s+s,t*3,L+s)}
 ctx.fillStyle='#fff6b0';for(const[cx,cy,dx,dy]of[[x-2*s,y-2*s,1,1],[x+w+s,y-2*s,-1,1],[x-2*s,y+h+s,1,-1],[x+w+s,y+h+s,-1,-1]]){
  ctx.fillRect(dx>0?cx:cx-L+s+s,cy,L,t);ctx.fillRect(cx,dy>0?cy:cy-L+s+s,t,L)}}
function puff(ctx,cx,cy,s,age){const f=Math.min(2,Math.floor(age/0.12));const R=[3,6,8][f];ctx.fillStyle=f<2?'#fff6b0':'#e2ded6';
 for(let k=0;k<8;k++){const a=k/8*Math.PI*2;const px=Math.round(cx/s+Math.cos(a)*R)*s,py=Math.round(cy/s+Math.sin(a)*R)*s;ctx.fillRect(px,py,s*(f===0?2:1),s*(f===0?2:1))}}
function hexA(h,a){return h}
function draw(ctx,type,x,y,size,color,T,phase,alpha,selected,ageSec){
 const lv=lvOf(alpha);if(lv===0)return;const fr=frames(type),d=DEF[type]||DEF.globe;
 const fi=Math.floor(T*7+phase*fr.length*3)%fr.length,base=fr[(fi+fr.length)%fr.length];
 const s=scaleFor(size)*(selected&&size<30?1:1),w=d.w*s,h=d.h*s;
 // placement is continuous (snapped to whole DEVICE pixels only, never to the art grid, so motion is smooth);
 // everything inside the sprite is drawn in sprite-local art-pixel coordinates, so the art stays crisp
 const dpr=Math.min(window.devicePixelRatio||1,2),x0=Math.round((x-w/2)*dpr)/dpr,y0=Math.round((y-h/2)*dpr)/dpr;
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(x0,y0);
 // pixel drop shadow (dithered ellipse under the sprite)
 if(lv>=2){ctx.fillStyle='rgba(13,10,18,.55)';const sw=Math.round(d.w*0.38),cx=Math.floor(d.w/2);for(let i=-sw;i<=sw;i++)if((i&1)===0||lv===4)ctx.fillRect((cx+i)*s,h,s,s);}
 ctx.drawImage(dithered(base,lv),0,0,w,h);
 // category tag: 1-art-px underline with outline
 if(lv>=3){const imp=Math.max(0,Math.min(1,size/(17*s)-1)),tw=(3+Math.round(imp*7)),tx=Math.floor((d.w-tw)/2)*s,ty=h+2*s;ctx.fillStyle='#1b1424';ctx.fillRect(tx-s,ty-s,tw*s+2*s,3*s);ctx.fillStyle=color;ctx.fillRect(tx,ty,tw*s,s)}
 if(selected)brackets(ctx,0,0,w,h,s,T);
 if(ageSec!=null&&ageSec>=0&&ageSec<0.36&&lv>=2)puff(ctx,Math.floor(d.w/2)*s,Math.floor(d.h/2)*s,s,ageSec);
 ctx.restore()}
function token(ctx,type,x,y,angle,size,color,T,alpha){const lv=lvOf(alpha);if(lv===0)return;
 const k=TOK[type]?type:(type==='ships'||type==='voyage'||type==='ship-voyage')?'ship':'march',isShip=k==='ship'||k==='ships_modern',fr=tokFrames(k),fi=Math.floor(T*(isShip?3:6))%fr.length;
 const c=dithered(fr[fi],lv),s=pixBase();const w=c.width*s,h=c.height*s;
 ctx.save();ctx.imageSmoothingEnabled=false;{const dpr=Math.min(window.devicePixelRatio||1,2);ctx.translate(Math.round(x*dpr)/dpr,Math.round(y*dpr)/dpr)}if(Math.cos(angle)<0)ctx.scale(-1,1);ctx.drawImage(c,Math.round(-w/2),Math.round(-h/2),w,h);
 // wake / dust trail
 ctx.fillStyle=isShip?'#d9f4ff':'#a39e95';for(let i=1;i<=3;i++)if((Math.floor(T*6)+i)%2)ctx.fillRect(Math.round(-w/2-i*2*s),Math.round(h/2-s*(isShip?2:1)),s,s);
 ctx.restore()}
function extent(size){return 24*pixBase()}
const types=Object.keys(DEF).concat(['ship-voyage']);DEF['ship-voyage']=DEF.voyage;
window.WHIcons={draw,token,types,extent,_frames:frames,_tok:tokFrames,_DEF:DEF,_TOK:TOK};
})();
