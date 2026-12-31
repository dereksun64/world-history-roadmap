// World history roadmap — expanded timeline sheet + scrubber decoration.
// window.WHTimeline(ctx) -> {layout, draw, toggle, isOpen, ticks}
window.WHTimeline=function(C){
const $=C.$,dpr=()=>Math.min(devicePixelRatio,2);
const Y0=-3150,Y1=2026,lin=y=>(Math.max(Y0,Math.min(Y1,y))-Y0)/(Y1-Y0),linInv=p=>Y0+p*(Y1-Y0);
const ERAS=[['Ancient',-3150,-500,'Anc.'],['Classical',-500,500,'Class.'],['Middle Ages',500,1500,'Medieval'],['Early modern',1500,1800,'Early mod.'],
  ['19th century',1800,1914,'19th c.'],['World wars',1914,1945,'Wars'],['Cold War',1945,1991,'Cold War'],['Contemporary',1991,2027,'Today']];
// tick candidates, most "round" first; greedy pick keeps labels apart (astronomical years: N BC = 1-N)
const TICKS=[2000,1900,1800,1500,1000,1,-999,-1999,-2999,1950,1700,1600,500,-499,1850,1925,1975,1400,1200,1300,1100,750,250,-249,-1499,-2499,2025,
  1990,1980,1970,1960,1940,1930,1920,1910,1890,1880,1870,1860,1840,1830,1820,1810,1775,1750,1725,1650,1550,1450,1350,1250,1150,1050,900,800,700,600,400,300,200,100,
  -99,-199,-299,-399,-599,-699,-799,-899,-1199,-1799,-2199,-2799,2010,2020,2005,1995,1985,1965,1955,1945,1935,1915,1905];
const tickLabel=y=>y<=0?(1-y)+' BC':y===1?'AD 1':''+y;
const isOn=e=>C.getShown()[e.c]&&e.rk<=C.getTopN();
const CAT=i=>C.CATS[i][1];
const firstSentence=s=>{if(!s)return'';const m=s.match(/^.*?[.!?](\s|$)/);return(m?m[0]:s).trim()};
// pixel style: every shape is an integer-snapped rectangle (no radii, no arcs)
function rr(g,x,y,w,h){const X0=Math.round(x),Y0=Math.round(y);g.beginPath();g.rect(X0,Y0,Math.max(1,Math.round(x+w)-X0),Math.max(1,Math.round(y+h)-Y0))}
function sq(g,cx,cy,s){const h=s/2;rr(g,cx-h,cy-h,s,s)}
// pixel diamond of radius r (rows 2,4,..,2r,2r,..,4,2 px wide)
function gem(g,cx,cy,r){for(let k=0;k<r;k++){const w=2*(k+1);g.fillRect(cx-k-1,cy-r+k,w,1);g.fillRect(cx-k-1,cy+r-1-k,w,1)}}
const FONT='400 16px "Departure Mono",ui-monospace,monospace',HFONT='400 16px "Departure Mono",ui-monospace,monospace',TFONT='400 16px "VT323",ui-monospace,monospace';
const PX={k0:'#090b14',k1:'#121627',k2:'#1b2036',k3:'#2b3354',k4:'#414b78',ink:'#f3ecd9',mute:'#9aa3c7',acc:'#ffd166',acc2:'#f4a03a'};

let eraHits=[];
let open=false,lay=null,hover=null,pinned=null,densKey='',animUntil=0,lastBarH=0,lastPT='mouse';
let mode='w';               // 'w' weighted (same as the scrubber) or 'l' linear
let v0=0,v1=1,tv0=0,tv1=1;  // visible window in scale units (current + target, eased)
let sheetFrac=null;         // phone sheet height (fraction of viewport), set by the grab handle
const TL=$('tl'),TS=$('tlScroll'),GC=$('gantt'),gg=GC.getContext('2d'),HC=$('tlHead'),hg=HC.getContext('2d');
const tip=document.createElement('div');tip.id='tlTip';tip.setAttribute('role','tooltip');document.body.appendChild(tip);

// ---------- scrubber: ticks + density area ----------
function pickTicks(W,minGap,toX,lo,hi,mg){const picked=[];
  const _fy=firstYear();for(const y of (_fy!=null&&!TICKS.includes(_fy)?[_fy,...TICKS]:TICKS)){if(lo!=null&&(y<lo||y>hi))continue;const x=toX(y),w=mg?mg.measureText(tickLabel(y)).width+2:tickLabel(y).length*6.3+4;if(x<-2||x>W+2)continue;
    const l=x-w/2<0?Math.max(0,x):x+w/2>W?Math.min(W,x)-w:x-w/2,r=l+w;
    if(picked.every(p=>r+minGap<=p.l||l>=p.r+minGap))picked.push({y,x,w,l,r})}
  return picked.sort((a,b)=>a.x-b.x)}
const mctx=document.createElement('canvas').getContext('2d');
function firstYear(){const EV=C.getEV();let m=1e9;for(const e of EV)if(e.s<m)m=e.s;if(m>1e8)return null;
  const r=Math.floor(m);if(r>0)return Math.floor(r/100)*100||1;const bc=1-r;return 1-Math.max(100,Math.round(bc/100)*100)}
function ticks(){const el=$('ticks'),W=$('track').clientWidth;if(!W)return;el.textContent='';const cs=getComputedStyle(el);mctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  const phone=innerWidth<760,minC=phone?36:44,toX=y=>C.uOf(y)*W,fy=firstYear();
  // forced anchors: earliest event (rounded) and the last round year
  const lab=y=>tickLabel(y),wOf=y=>mctx.measureText(lab(y)).width+2;
  const cand=[];if(fy!=null)cand.push(fy);cand.push(2000);for(const y of TICKS)if(y!==2000&&(fy==null||y>fy))cand.push(y);
  let picked=[];for(const y of cand){const x=toX(y),w=wOf(y);if(x<-2||x>W+2)continue;
    const l=Math.max(0,Math.min(W-w,x-w/2)),r=l+w;
    if(picked.every(p=>Math.abs(p.x-x)>=minC&&(r+8<=p.l||l>=p.r+8)))picked.push({y,x,w,l,r})}
  picked.sort((a,b)=>a.x-b.x);
  if(phone&&picked.length>6){const keep=[picked[0]];const rest=picked.slice(1);const pri=y=>{const i=TICKS.indexOf(y);return i<0?999:i};
    rest.sort((a,b)=>pri(a.y)-pri(b.y));for(const p of rest){if(keep.length>=6)break;keep.push(p)}picked=keep.sort((a,b)=>a.x-b.x)}
  picked.forEach((p,i)=>{const s=document.createElement('span');s.textContent=lab(p.y);s.style.left=p.x+'px';
    if(p.x-p.w/2<0)s.className='l';else if(p.x+p.w/2>W)s.className='r';el.append(s);
    // axis break where the scale squeezes many years into few pixels
    const n=picked[i+1];if(n){const ypp=(n.y-p.y)/Math.max(1,n.x-p.x),avg=(2026-(fy||-3000))/W;
      if(ypp>avg*3&&n.x-p.x>30){const b=document.createElement('i');b.className='brk';b.style.left=((p.r+n.l)/2)+'px';b.title='Scale compressed: about '+Math.round(ypp)+' years per pixel here';el.append(b)}}});
  densKey='';density();if(open)layout()}
function density(){const key=C.getTopN()+'|'+C.getShown().join();if(key===densKey)return;densKey=key;
  const cv=$('dens'),W=$('track').clientWidth,H=16,d=dpr();if(!W)return;cv.width=W*d;cv.height=H*d;cv.style.height=H+'px';
  const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
  const N=Math.max(60,Math.round(W/3)),bins=new Float32Array(N);
  for(const e of C.getEV()){if(!isOn(e))continue;const a=Math.floor(e.u0*N),b=Math.min(N-1,Math.floor(e.u1*N));const w=0.35+0.65*(e.imp||0.5);for(let i=a;i<=b;i++)bins[i]+=w}
  const sm=new Float32Array(N),R=3,sg=1.6,ks=[];for(let k=-R;k<=R;k++)ks.push(Math.exp(-k*k/(2*sg*sg)));
  for(let i=0;i<N;i++){let a=0,s=0;for(let k=-R;k<=R;k++){const j=i+k;if(j<0||j>=N)continue;a+=bins[j]*ks[k+R];s+=ks[k+R]}sm[i]=a/s}
  let mx=0;for(const v of sm)mx=Math.max(mx,v);if(!mx)return;
  // pixel bars: 2px wide on a 3px pitch, whole-pixel heights, a bright cap pixel
  g.imageSmoothingEnabled=false;const step=3,nb=Math.floor(W/step);
  for(let i=0;i<nb;i++){const t=sm[Math.min(N-1,Math.floor((i+0.5)*step/W*N))]/mx;if(t<0.02)continue;const h=Math.max(1,Math.round(Math.pow(t,0.7)*(H-2)));
    g.fillStyle='rgba(255,209,102,.34)';g.fillRect(i*step,H-h,2,h);g.fillStyle='rgba(255,226,150,.95)';g.fillRect(i*step,H-h,2,1)}}

// ---------- scale ----------
const pOfYear=y=>mode==='w'?C.uOf(y):lin(y);
const pOfU=u=>mode==='w'?u:lin(C.yOf(u));
const uOfP=p=>mode==='w'?p:C.uOf(linInv(p));
const yearOfP=p=>mode==='w'?C.yOf(p):linInv(p);
function geom(){const sr=TS.getBoundingClientRect(),tr=$('track').getBoundingClientRect(),W=TS.clientWidth,narrow=innerWidth<760;
  const ox=narrow?14:Math.max(14,tr.left-sr.left),tw=narrow?W-28:Math.min(W-ox-14,tr.width);return{W,ox,tw,narrow}}
const X=p=>lay.ox+(p-v0)/(v1-v0)*lay.tw;
const P=x=>v0+(x-lay.ox)/lay.tw*(v1-v0);

// ---------- layout (lanes packed once per scale/width at full zoom; zoom only spreads them) ----------
const LH=21,BH=15,PADT=8,MINW=7;
function layout(){if(!open)return;const EV=C.getEV();if(!EV.length)return;const G=geom();if(!G.W)return;
  const lanes=[],items=[],sx=p=>p*G.tw;
  for(const e of EV.slice().sort((a,b)=>a.rk-b.rk)){
    const p0=mode==='w'?e.u0:lin(e.s),p1=mode==='w'?e.u1:lin(e.e!=null?e.e:e.s);
    const x0=sx(p0),x1=Math.max(x0+MINW,sx(p1));let L=0;
    for(;L<lanes.length;L++){if(lanes[L].every(([a,b])=>x1+4<a||x0-4>b))break}
    if(L===lanes.length)lanes.push([]);lanes[L].push([x0,x1]);items.push({e,p0,p1,L,lab:null,labW:-1})}
  const byLane=lanes.map(()=>[]);for(const it of items)byLane[it.L].push(it);
  const H=lanes.length*LH+PADT*2,d=dpr(),HH=G.narrow?70:62;
  GC.width=G.W*d;GC.height=H*d;GC.style.width=G.W+'px';GC.style.height=H+'px';
  HC.width=G.W*d;HC.height=HH*d;HC.style.width=G.W+'px';HC.style.height=HH+'px';
  // the sheet: ~48% of the viewport on desktop, adjustable on phone
  const top=$('tlTop').offsetHeight||30,frac=G.narrow?(sheetFrac||0.44):0.47;
  const want=Math.max(140,Math.round(innerHeight*frac)-HH-top-12);
  TS.style.height=Math.min(H,want)+'px';
  lay={...G,items,byLane,H,HH};hover=pinned=null;hideTip();
  $('tlN').textContent=EV.length+' events'}
function eraAt(y){return ERAS.find(r=>y>=r[1]&&y<r[2])||ERAS[ERAS.length-1]}

// ---------- header: era bands with collision-free labels + ticks ----------
function drawHead(){const{W,HH,ox,tw}=lay,d=dpr();hg.setTransform(d,0,0,d,0,0);hg.clearRect(0,0,W,HH);
  const cur=eraAt(C.yOf(C.getU())),BY=lay.HH-30,BHh=6;hg.textBaseline='middle';hg.font=HFONT;
  const bands=[];
  ERAS.forEach((r,i)=>{const a=Math.max(ox,X(pOfYear(r[1]))),b=Math.min(ox+tw,X(pOfYear(Math.min(r[2],Y1))));if(b-a<0.5)return;
    const on=r===cur;hg.fillStyle=on?PX.acc:(i%2?PX.k4:PX.k3);
    rr(hg,a+1,BY,Math.max(1,b-a-2),BHh);hg.fill();if(on){hg.fillStyle='#fff3c4';hg.fillRect(Math.round(a+1),BY,Math.max(1,Math.round(b-a-2)),1)}
    let t=r[0].toUpperCase(),w=hg.measureText(t).width;if(w>b-a-6){const s=r[3].toUpperCase(),sw=hg.measureText(s).width;if(sw<w){t=s;w=sw}}
    bands.push({r,a,b,c:(a+b)/2,t,w,on})});
  // one row; each label uses the longest tier that fits its band and its neighbours, else hides (tooltip on hover)
  const TIER={'Ancient':'A','Classical':'C','Middle Ages':'Med.','Early modern':'E.mod','19th century':'19c','World wars':'WW','Cold War':'CW','Contemporary':'Now'};
  let lastR=-1e9;const ly=BY-12;hg.font=HFONT;eraHits=[];
  for(const l of bands){eraHits.push([l.a,l.b,l.r[0]]);const opts=[l.r[0].toUpperCase(),l.r[3].toUpperCase(),TIER[l.r[0]].toUpperCase()];let placed=null;
    for(const t of opts){const w=hg.measureText(t).width;if(w>l.b-l.a+18)continue;let x=Math.max(ox,Math.min(ox+tw-w,l.c-w/2));
      if(x<lastR+8){x=lastR+8;if(x+w>Math.min(ox+tw,l.b+9))continue}placed={t,w,x};break}
    if(!placed)continue;lastR=placed.x+placed.w;
    hg.fillStyle=l.on?PX.acc:PX.mute;hg.textAlign='left';hg.fillText(placed.t,Math.round(placed.x),Math.round(ly))}
  // ticks for the visible window
  const ylo=yearOfP(Math.max(0,v0)),yhi=yearOfP(Math.min(1,v1));hg.font=TFONT;
  const tcx=y=>{const x=X(pOfYear(y)),w=hg.measureText(tickLabel(y)).width;return x<ox-1||x>ox+tw+1?-999:Math.max(ox+w/2,Math.min(ox+tw-w/2,x))};
  const px=X(pOfU(C.getU()));if(px>=ox-1&&px<=ox+tw+1){const q=Math.round(px);hg.fillStyle=PX.k0;hg.fillRect(q-6,HH-8,12,2);hg.fillStyle=PX.acc;hg.fillRect(q-5,HH-8,10,2);hg.fillRect(q-3,HH-6,6,2);hg.fillRect(q-1,HH-4,2,2)}
  for(const p of pickTicks(W,14,tcx,ylo,yhi,hg)){const x=X(pOfYear(p.y)),t=tickLabel(p.y),tw2=Math.ceil(hg.measureText(t).width);
    hg.fillStyle=PX.k4;hg.fillRect(Math.round(x)-1,BY+BHh+2,2,3);
    const lx=Math.round(p.x-tw2/2);hg.fillStyle=PX.k1||PX.k0;hg.fillRect(lx-2,BY+BHh+6,tw2+4,13);
    hg.fillStyle=PX.mute;hg.textAlign='center';hg.fillText(t,Math.round(p.x),BY+BHh+13)}
  hg.textAlign='left'}

// ---------- main draw ----------
function trunc(it,w){if(it.labW===Math.round(w))return it.lab;it.labW=Math.round(w);const t=it.e.t;
  if(w<34){it.lab=null;return null}
  if(gg.measureText(t).width<=w){it.lab=t;return t}
  it.lab=null;return null}
function draw(){density();
  const now=performance.now();if(now<animUntil){const h=$('bar').offsetHeight;if(h!==lastBarH){lastBarH=h;document.documentElement.style.setProperty('--barH',h+'px')}}
  if(!open||!lay)return;
  // ease the zoom window
  if(Math.abs(v0-tv0)>1e-5||Math.abs(v1-tv1)>1e-5){v0+=(tv0-v0)*0.25;v1+=(tv1-v1)*0.25;if(Math.abs(v0-tv0)<1e-5)v0=tv0;if(Math.abs(v1-tv1)<1e-5)v1=tv1}
  const{W,H,items,ox,tw}=lay,d=dpr(),u=C.getU(),sel=C.getSel(),focus=hover||pinned;
  drawHead();gg.setTransform(d,0,0,d,0,0);gg.clearRect(0,0,W,H);
  gg.save();gg.beginPath();gg.rect(ox-6,0,tw+12,H);gg.clip();
  // era columns: very faint alternating bands + boundaries
  ERAS.forEach((r,i)=>{const a=X(pOfYear(r[1])),b=X(pOfYear(Math.min(r[2],Y1)));if(b<ox||a>ox+tw)return;
    if(i%2){gg.fillStyle='rgba(255,255,255,.018)';gg.fillRect(a,0,b-a,H)}
    if(i){gg.fillStyle='rgba(255,255,255,.06)';gg.fillRect(Math.round(a),0,1,H)}});
  // live glow pass
  for(const it of items){const e=it.e;if(!(isOn(e)&&e.a>0))continue;const x0=X(it.p0),x1=Math.max(x0+MINW,X(it.p1));if(x1<ox-8||x0>ox+tw+8)continue;
    const y=PADT+it.L*LH+(LH-BH)/2;gg.globalAlpha=0.22*Math.min(1,e.a*1.5)*(focus&&focus!==it?0.5:1);gg.fillStyle=CAT(e.c);
    if(x1-x0<13){sq(gg,(x0+x1)/2,y+BH/2,16);gg.fill()}else{rr(gg,x0-3,y-3,x1-x0+6,BH+6);gg.fill()}}
  gg.font=FONT;gg.textBaseline='middle';gg.imageSmoothingEnabled=false;
  for(const it of items){const e=it.e,x0=X(it.p0),x1=Math.max(x0+MINW,X(it.p1));if(x1<ox-8||x0>ox+tw+8)continue;
    const on=isOn(e),live=on&&e.a>0,isF=focus===it,y=PADT+it.L*LH+(LH-BH)/2,w=x1-x0;
    let fa=!on?0.07:live?0.62:0.26,sa=!on?0.18:live?1:0.6;if(focus&&!isF){fa*=0.6;sa*=0.6}if(isF){fa=Math.max(fa,0.72);sa=1}
    gg.fillStyle=CAT(e.c);
    if(w<13){const cx=Math.round((x0+x1)/2),cy=Math.round(y+BH/2);
      // pixel diamond pip: dark outline, colour fill, light top pixel
      gg.globalAlpha=Math.min(1,fa*1.35+0.15);gg.fillStyle=PX.k0;gem(gg,cx,cy,5);gg.fillStyle=CAT(e.c);gg.globalAlpha=Math.min(1,fa*1.35);gem(gg,cx,cy,4);
      if(live||isF){gg.globalAlpha=1;gg.fillStyle='#fff7df';gg.fillRect(cx-1,cy-3,2,2)}
      if(isF||e.i===sel){gg.globalAlpha=1;gg.strokeStyle=isF?'#ffffff':PX.acc;gg.lineWidth=2;gg.strokeRect(cx-7,cy-7,14,14)}continue}
    gg.globalAlpha=fa;rr(gg,x0,y,w,BH);gg.fill();
    gg.globalAlpha=sa;rr(gg,x0,y,Math.min(w,3),BH);gg.fill();if(live){gg.globalAlpha=0.55;gg.fillStyle='#fff3d0';rr(gg,x0+3,y,Math.max(1,w-3),1);gg.fill();gg.fillStyle=CAT(e.c)}
    if(on&&w>=34){const lab=trunc(it,w-12);if(lab){gg.globalAlpha=isF?1:live?0.95:(focus?0.45:0.72);gg.fillStyle=live||isF?'#f4f6f8':'#d5dde3';gg.fillText(lab,Math.round(x0+7),Math.round(y+BH/2)+1)}}
    if(isF||e.i===sel){gg.globalAlpha=1;gg.strokeStyle=isF?'#ffffff':PX.acc;gg.lineWidth=2;rr(gg,x0-2,y-2,w+4,BH+4);gg.stroke()}}
  gg.globalAlpha=1;
  // playhead
  const px=Math.round(X(pOfU(u)));if(px>=ox-2&&px<=ox+tw+2){gg.fillStyle='rgba(255,209,102,.08)';gg.fillRect(px-6,0,12,H);
    gg.fillStyle=PX.k0;gg.fillRect(px-2,0,4,H);gg.fillStyle=PX.acc;gg.fillRect(px-1,0,2,H)}
  gg.restore();
  // edge fades when zoomed in
  if(v0>0.001||v1<0.999){for(const[sx,dir]of[[ox-6,1],[ox+tw+6,-1]]){const gr=gg.createLinearGradient(sx,0,sx+dir*22,0);gr.addColorStop(0,'rgba(9,13,18,1)');gr.addColorStop(1,'rgba(9,13,18,0)');gg.fillStyle=gr;gg.fillRect(dir>0?sx:sx-22,0,22,H)}}
  $('tlZ').textContent=(1/(v1-v0)).toFixed(1).replace(/\.0$/,'')+'×';
  if(focus)placeTip(focus)}

HC.addEventListener('mousemove',ev=>{const r=HC.getBoundingClientRect(),x=ev.clientX-r.left,h=eraHits.find(o=>x>=o[0]&&x<=o[1]);const t=h?h[2]:'';if(HC.title!==t)HC.title=t});
// ---------- tooltip ----------
let tipFor=null,tipX=null;
function fmtRange(e){return e.e!=null&&e.e-e.s>1/12?C.fmtD(e.s,1)+' – '+C.fmtD(e.e,1):C.fmtD(e.s,1)}
function showTip(it,x){if(tipFor!==it){tipFor=it;tip.textContent='';const e=it.e;
    const h=document.createElement('div');h.className='tth';const dot=document.createElement('i');dot.style.background=CAT(e.c);const c=document.createElement('span');c.textContent=C.CATS[e.c][0];c.style.color=CAT(e.c);h.append(dot,c);
    const t=document.createElement('div');t.className='ttt';t.textContent=e.t;
    const m=document.createElement('div');m.className='ttm';m.textContent=fmtRange(e)+' · '+C.dur(e);
    const s=document.createElement('div');s.className='tts';s.textContent=firstSentence(e.sum);
    tip.append(h,t,m);if(s.textContent)tip.append(s);
    const o=document.createElement('div');o.className='tto';o.textContent=pinned===it?'Tap to open →':'Click to open →';tip.append(o)}
  tipX=x;tip.classList.add('on');tip.classList.toggle('pin',pinned===it);placeTip(it)}
function placeTip(it){if(!tip.classList.contains('on'))return;const r=GC.getBoundingClientRect(),y=r.top+PADT+it.L*LH+(LH-BH)/2;
  const sr=TS.getBoundingClientRect();if(y<sr.top-6||y>sr.bottom){tip.style.opacity=0;return}tip.style.opacity='';
  const x0=X(it.p0),x1=Math.max(x0+MINW,X(it.p1)),cx=tipX!=null?Math.max(x0,Math.min(x1,tipX)):(Math.max(x0,lay.ox)+Math.min(x1,lay.ox+lay.tw))/2;
  const x=r.left+cx,w=tip.offsetWidth,hh=tip.offsetHeight;
  tip.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+'px';tip.style.top=Math.max(8,y-hh-10)+'px'}
function hideTip(){tip.classList.remove('on','pin');tipFor=null}
function hit(ev){if(!lay)return null;const r=GC.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top,L=Math.floor((y-PADT)/LH);
  if(x<lay.ox-6||x>lay.ox+lay.tw+6)return{it:null,x};
  let best=null,bd=8;for(const dl of[0,-1,1]){const row=lay.byLane[L+dl];if(!row)continue;const cy=PADT+(L+dl)*LH+LH/2,vy=Math.abs(y-cy);if(dl&&vy>LH*0.7)continue;
    for(const it of row){const x0=X(it.p0),x1=Math.max(x0+MINW,X(it.p1)),dx=x<x0?x0-x:x>x1?x-x1:0,dd=dx+vy*0.5;if(dd<bd){bd=dd;best=it}}if(best&&!dl)break}
  return{it:best,x}}

// ---------- zoom / pan ----------
function setWin(a,b,instant){let span=Math.max(0.015,Math.min(1,b-a));let c=(a+b)/2;a=c-span/2;b=c+span/2;
  if(a<0){b-=a;a=0}if(b>1){a-=b-1;b=1}a=Math.max(0,a);tv0=a;tv1=b;if(instant){v0=a;v1=b}hover=null;if(!pinned)hideTip()}
function zoomAt(f,cx){const p=cx==null?(tv0+tv1)/2:P(cx),a=p-(p-tv0)/f,b=p+(tv1-p)/f;setWin(a,b)}
function zoomToNow(f){const p=pOfU(C.getU());const span=(tv1-tv0)/f;setWin(p-span/2,p+span/2)}
$('tlInZ').onclick=()=>zoomToNow(1.8);$('tlOut').onclick=()=>zoomAt(1/1.8);$('tlFit').onclick=()=>setWin(0,1);
function setMode(m){if(m===mode)return;const cy=yearOfP((tv0+tv1)/2),spanY=yearOfP(tv1)-yearOfP(tv0),full=tv1-tv0>0.999;mode=m;
  $('tlW').setAttribute('aria-pressed',m==='w');$('tlL').setAttribute('aria-pressed',m==='l');layout();
  if(full)setWin(0,1,true);else{const a=pOfYear(cy-spanY/2),b=pOfYear(cy+spanY/2);setWin(a,b,true)}}
$('tlW').onclick=()=>setMode('w');$('tlL').onclick=()=>setMode('l');
GC.addEventListener('wheel',ev=>{if(!lay)return;const r=GC.getBoundingClientRect();
  if(ev.ctrlKey||ev.metaKey){ev.preventDefault();zoomAt(Math.exp(-ev.deltaY*0.01),ev.clientX-r.left)}
  else if(Math.abs(ev.deltaX)>Math.abs(ev.deltaY)||ev.shiftKey){ev.preventDefault();const dx=ev.shiftKey&&!ev.deltaX?ev.deltaY:ev.deltaX;const dp=dx/lay.tw*(tv1-tv0);setWin(tv0+dp,tv1+dp,true)}},{passive:false});
// pointer: drag = pan, two fingers = pinch, tap/click = pick
const ptr=new Map();let drag=null,moved=false;
GC.addEventListener('pointerdown',ev=>{lastPT=ev.pointerType;ptr.set(ev.pointerId,[ev.clientX,ev.clientY]);moved=false;
  if(ptr.size===1)drag={x:ev.clientX,y:ev.clientY,a:tv0,b:tv1};else if(ptr.size===2){const p=[...ptr.values()];drag={pinch:Math.abs(p[0][0]-p[1][0])||1,a:tv0,b:tv1,cx:(p[0][0]+p[1][0])/2}}});
GC.addEventListener('pointermove',ev=>{if(ptr.has(ev.pointerId))ptr.set(ev.pointerId,[ev.clientX,ev.clientY]);
  if(drag&&ptr.size>=1){const r=GC.getBoundingClientRect();
    if(drag.pinch&&ptr.size===2){const p=[...ptr.values()],dd=Math.abs(p[0][0]-p[1][0])||1,f=dd/drag.pinch,cx=drag.cx-r.left,pc=drag.a+(cx-lay.ox)/lay.tw*(drag.b-drag.a);
      setWin(pc-(pc-drag.a)/f,pc+(drag.b-pc)/f,true);moved=true;return}
    if(!drag.pinch){const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
      if(!moved&&Math.abs(dx)>5&&Math.abs(dx)>Math.abs(dy)&&(drag.b-drag.a<0.999))moved=true;
      if(moved){const dp=-dx/lay.tw*(drag.b-drag.a);setWin(drag.a+dp,drag.b+dp,true);GC.style.cursor='grabbing';return}
      if(Math.abs(dx)>5||Math.abs(dy)>5)moved=moved||ev.pointerType!=='mouse'}}
  if(ev.pointerType!=='mouse')return;const h=hit(ev);if(!h)return;hover=h.it;GC.style.cursor=hover?'pointer':(tv1-tv0<0.999?'grab':'crosshair');
  if(hover)showTip(hover,h.x);else if(!pinned)hideTip()});
const endPtr=ev=>{ptr.delete(ev.pointerId);if(ptr.size===0){drag=null;GC.style.cursor=''}else if(ptr.size===1){const p=[...ptr.values()][0];drag={x:p[0],y:p[1],a:tv0,b:tv1}}};
GC.addEventListener('pointerup',endPtr);GC.addEventListener('pointercancel',endPtr);
GC.addEventListener('pointerleave',ev=>{if(ev.pointerType==='mouse'){hover=null;if(!pinned)hideTip()}});
GC.addEventListener('click',ev=>{if(moved){moved=false;return}const h=hit(ev);if(!h)return;
  if(h.it){if(lastPT==='mouse'||pinned===h.it){pinned=null;hideTip();C.select(h.it.e.i)}else{pinned=h.it;tipFor=null;showTip(h.it,null)}}
  else{pinned=null;hideTip();const p=Math.max(0,Math.min(1,P(h.x)));C.setU(uOfP(p))}});
tip.addEventListener('click',()=>{if(pinned){const i=pinned.e.i;pinned=null;hideTip();C.select(i)}});
TS.addEventListener('scroll',()=>{if(tipFor)placeTip(tipFor)},{passive:true});
document.addEventListener('pointerdown',ev=>{if(pinned&&!tip.contains(ev.target)&&ev.target!==GC){pinned=null;hideTip()}});

// ---------- phone: grab handle resizes / closes the sheet ----------
{const gb=$('tlGrab');let g0=null;
  gb.addEventListener('pointerdown',ev=>{g0={y:ev.clientY,h:TS.offsetHeight};gb.setPointerCapture(ev.pointerId)});
  gb.addEventListener('pointermove',ev=>{if(!g0)return;const h=Math.max(60,Math.min(innerHeight*0.62,g0.h-(ev.clientY-g0.y)));TS.style.height=h+'px';document.documentElement.style.setProperty('--barH',$('bar').offsetHeight+'px')});
  const up=ev=>{if(!g0)return;const dy=ev.clientY-g0.y;if(dy>90&&g0.h-dy<120){g0=null;toggle(false);return}
    sheetFrac=Math.max(0.25,Math.min(0.75,(TS.offsetHeight+(lay?lay.HH:44)+60)/innerHeight));g0=null;layout()};
  gb.addEventListener('pointerup',up);gb.addEventListener('pointercancel',up)}

function toggle(o){open=o;TL.classList.toggle('open',o);$('bar').classList.toggle('tlo',o);TL.setAttribute('aria-hidden',!o);$('exp').setAttribute('aria-expanded',o);
  animUntil=performance.now()+650;
  if(o){layout();if(lay){const live=lay.items.filter(i=>i.e.a>0&&isOn(i.e)).sort((a,b)=>a.L-b.L)[0];TS.scrollTop=live?Math.max(0,PADT+live.L*LH-30):0}}
  else{hover=pinned=null;hideTip()}}
$('exp').onclick=()=>toggle(!open);
addEventListener('keydown',ev=>{if(!open||ev.target.tagName==='INPUT')return;if(ev.key==='+'||ev.key==='=')zoomToNow(1.8);if(ev.key==='-')zoomAt(1/1.8);if(ev.key==='0')setWin(0,1)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{densKey='';try{ticks()}catch(e){}if(open)layout()});
return{layout,draw,toggle,ticks,isOpen:()=>open}};
