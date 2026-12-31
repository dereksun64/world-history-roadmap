// Empires by era: tints voxel top faces with the polity that held each area at the current year.
// Data: aourednik/historical-basemaps (GPL-3.0), rasterized by emp_build.py into empires/e_*.png
// (equirect 1024x512, polity id = R + G*256) plus empires/index.json (names, colour groups, label anchors).
window.WHEmp=(function(){
  let cx=null,on=true,idx=null,loadingIdx=false,shownY=null,wantY=null,mix=1,onA=0,lastLbl=0;
  const cache={};let A=null,B=null; // snapshot records {y,tx,pal,data,rec}
  const LBL=document.createElement('div');LBL.id='empLbl';
  const TIP=document.createElement('div');TIP.id='empTip';
  const st=document.createElement('style');
  st.textContent=`#empLbl{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2}
#empLbl b{position:absolute;left:0;top:0;will-change:transform;color:#ece4cf;font:600 16px 'Departure Mono',ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;
 text-shadow:2px 0 0 #0b0d18,-2px 0 0 #0b0d18,0 2px 0 #0b0d18,0 -2px 0 #0b0d18,2px 2px 0 #0b0d18;opacity:0;transition:opacity .3s}
#empLbl b.on{opacity:calc(var(--f,1)*.9)}
#empTip{position:fixed;z-index:30;pointer-events:none;display:none;padding:6px 10px;background:#141a2e;border:2px solid #2c3556;box-shadow:4px 4px 0 #05060d;
 font:400 16px 'Departure Mono',ui-monospace,monospace;color:#f4efe2;white-space:nowrap}
#empTip small{display:block;font:400 16px VT323,ui-monospace,monospace;color:#9aa3c7}
#empTip i{display:inline-block;width:10px;height:10px;margin-right:8px;vertical-align:0}
#empCap{font:400 16px VT323,ui-monospace,monospace;color:#9aa3c7;letter-spacing:.04em;text-align:right;min-height:16px}
#empCredit{position:fixed;right:12px;bottom:6px;z-index:3;font:400 16px VT323,ui-monospace,monospace;color:#5d6488}
#empCredit a{color:#7c84a8}
@media(max-width:760px){#empCredit{display:none}#empLbl b{font-size:16px}}`;
  document.head.appendChild(st);
  const hue=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)};
  function colOf(name){// stable pastel per polity name (HSL -> RGB)
    const h0=hue(name),H=(h0%360)/360,S=0.46+((h0>>9)%14)/100,L=0.58+((h0>>14)%10)/100;
    const q=L<.5?L*(1+S):L+S-L*S,p=2*L-q,f=t=>{t=(t%1+1)%1;return t<1/6?p+(q-p)*6*t:t<.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p};
    return [f(H+1/3),f(H),f(H-1/3)].map(v=>Math.round(v*255))}
  const LOW=/hunter|gatherer|culture|tribe|peoples|nomad|herder|farmer|aborigin|forager/i;
  function init(o){cx=o;const T=o.THREE;
    Object.assign(o.U,{tEA:{value:o.BLANK},tEB:{value:o.BLANK},tPA:{value:o.BLANK},tPB:{value:o.BLANK},uEMix:{value:0},uEOn:{value:0}});
    document.body.appendChild(LBL);document.body.appendChild(TIP);
    const cr=document.createElement('div');cr.id='empCredit';cr.innerHTML='Historical borders: <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener">historical-basemaps</a> (A. Ourednik, GPL-3.0)';document.body.appendChild(cr);
    try{const v=localStorage.getItem('whr-emp');if(v==='0')on=false}catch(e){}
    addEventListener('pointermove',ev=>{const t=ev.target;if(t&&t.closest&&t.closest('header,footer,.panel,#card,button,input,select,#tl,#fxTip'))return void(TIP.style.display='none');hover(ev)},{passive:true});addEventListener('pointerleave',()=>{TIP.style.display='none'});
    sync()}
  function sync(){const b=document.getElementById('tEmp');if(b)b.setAttribute('aria-pressed',String(on));
    const cr=document.getElementById('empCredit');if(cr)cr.style.display=on?'':'none';
    if(!on){LBL.textContent='';TIP.style.display='none';const c=document.getElementById('empCap');if(c)c.textContent=''}}
  function set(v){on=!!v;try{localStorage.setItem('whr-emp',on?'1':'0')}catch(e){}sync()}
  function loadIdx(){if(idx||loadingIdx)return;loadingIdx=true;fetch('empires/index.json').then(r=>r.json()).then(j=>{idx=j}).catch(()=>{loadingIdx=false})}
  function nearest(y){// latest snapshot at or before the year, so the map never shows borders from the future
    let best=idx[0];for(const s of idx)if(s.y<=y+0.5)best=s;return best}
  function load(rec){if(cache[rec.y])return cache[rec.y];const T=cx.THREE,o={y:rec.y,rec,ready:false};cache[rec.y]=o;
    const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
      o.data=g.getImageData(0,0,c.width,c.height).data;o.W=c.width;o.H=c.height;
      const tx=new T.Texture(im);tx.magFilter=T.NearestFilter;tx.minFilter=T.NearestFilter;tx.generateMipmaps=false;tx.wrapS=T.RepeatWrapping;tx.needsUpdate=true;o.tx=tx;
      // palette: id -> colour of its group (SUBJECTO, e.g. a colonial empire shares one colour)
      const P=new Uint8Array(2048*4);rec.n.forEach((nm,i)=>{const gname=rec.G[rec.g[i]][0],c3=colOf(gname),k=(i+1)*4;P[k]=c3[0];P[k+1]=c3[1];P[k+2]=c3[2];P[k+3]=255});
      const pt=new T.DataTexture(P,2048,1,T.RGBAFormat);pt.magFilter=T.NearestFilter;pt.minFilter=T.NearestFilter;pt.needsUpdate=true;o.pal=pt;
      o.groups=rec.G.map((g,i)=>({name:g[0],lat:g[1],lon:g[2],area:g[3],col:colOf(g[0])})).filter(g=>g.lat!=null).sort((a,b)=>(b.area*(LOW.test(b.name)?0.06:1))-(a.area*(LOW.test(a.name)?0.06:1)));
      o.ready=true};
    im.src='empires/'+rec.f;return o}
  const fmt=y=>y<0?(-y)+' BC':''+y;
  function step(dt){if(!cx)return;const U=cx.U;
    onA+=((on?1:0)-onA)*Math.min(1,dt/0.15);if(Math.abs(onA-(on?1:0))<0.01)onA=on?1:0;U.uEOn.value=onA;
    if(!on&&onA===0)return;
    if(!idx){loadIdx();return}
    const y=cx.getYear(),rec=nearest(y),want=load(rec);
    // preload the next snapshot in the play direction
    const i=idx.indexOf(rec);if(i>=0&&i<idx.length-1)load(idx[i+1]);
    if(!A&&want.ready){A=want;U.tEA.value=A.tx;U.tPA.value=A.pal;mix=0;U.uEMix.value=0}
    else if(A&&want!==A&&want.ready&&B!==want){B=want;U.tEB.value=B.tx;U.tPB.value=B.pal;mix=0}
    if(B){mix=Math.min(1,mix+dt/0.3);U.uEMix.value=mix;if(mix>=1){A=B;B=null;U.tEA.value=A.tx;U.tPA.value=A.pal;mix=0;U.uEMix.value=0}}
    const cap=document.getElementById('empCap');if(cap&&A){const t=on?'Borders: c. '+fmt(A.y):'';if(cap.textContent!==t)cap.textContent=t}
    lastLbl+=dt;if(lastLbl>0.25){lastLbl=0;labels()}placeLabels()}
  // which names to show: decided 4x per second, with hysteresis so labels don't blink
  const live=new Map();// name -> {el,g,keep}
  function labels(){const S=B&&mix>0.5?B:A;if(!S||!on){for(const v of live.values())v.el.remove();live.clear();return}
    const W=innerWidth,H=innerHeight,narrow=W<760,max=narrow?5:9,placed=[];const want=new Set();
    const obs=[...document.querySelectorAll('#over>*,.panel,#card,#yr,#empCap,#glob,.plLbl,header .seg,header button,#nowStrip')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0).concat(window.WH_sprBoxes||[]);
    const fits=(g,p,w,h,pad)=>!(p[0]<w/2+8||p[0]>W-w/2-8||p[1]<70||p[1]>H-140)&&!obs.some(r=>p[0]+w/2>r.left-pad&&p[0]-w/2<r.right+pad&&p[1]+h/2>r.top-pad&&p[1]-h/2<r.bottom+pad)&&!placed.some(q=>Math.abs(q[0]-p[0])<(q[2]+w)/2+pad&&Math.abs(q[1]-p[1])<h+pad);
    // keep the ones already shown first (looser test), then add new ones (stricter test)
    const order=[...S.groups].sort((x,y)=>(live.has(y.name)?1:0)-(live.has(x.name)?1:0));
    for(const g of order){if(want.size>=max)break;const p=cx.scr(g.lat,g.lon,0.012);const had=live.has(g.name);
      if(!p||p[2]<(had?0.25:0.6))continue;const w=Math.min(420,g.name.length*13+14),h=22;
      if(!fits(g,p,w,h,had?-2:6))continue;placed.push([p[0],p[1],w]);want.add(g.name);
      if(!had){const el=document.createElement('b');el.dataset.n=g.name;el.textContent=g.name;LBL.appendChild(el);live.set(g.name,{el,g});requestAnimationFrame(()=>el.classList.add('on'))}}
    for(const [n,v] of [...live])if(!want.has(n)){v.el.classList.remove('on');live.delete(n);setTimeout(()=>v.el.remove(),300)}}
  // positions: every frame, sub-pixel, fading smoothly toward the globe's edge
  function placeLabels(){for(const v of live.values()){const p=cx.scr(v.g.lat,v.g.lon,0.012);if(!p){v.el.style.setProperty('--f','0');continue}
      v.el.style.transform='translate3d('+p[0].toFixed(1)+'px,'+p[1].toFixed(1)+'px,0) translate(-50%,-50%)';
      v.el.style.setProperty('--f',Math.max(0,Math.min(1,(p[2]-0.2)/0.4)).toFixed(2))}}
  // ---- hover: which polity is under the cursor
  const A1=1.340264,A2=-0.081106,A3=0.000893,A4=0.003796,M=Math.sqrt(3)/2,DEGR=180/Math.PI;
  function invEE(x,y){x/=0.62;y/=0.62;let th=y;for(let n=0;n<12;n++){const t2=th*th,t6=t2*t2*t2,fy=th*(A1+A2*t2+t6*(A3+A4*t2))-y,fp=A1+3*A2*t2+t6*(7*A3+9*A4*t2);const dl=fy/fp;th-=dl;if(Math.abs(dl)<1e-9)break}
    const t2=th*th,t6=t2*t2*t2,lon=M*x*(A1+3*A2*t2+t6*(7*A3+9*A4*t2))/Math.cos(th),s=Math.sin(th)/M;if(Math.abs(s)>1||Math.abs(lon)>Math.PI)return null;return[Math.asin(s)*DEGR,lon*DEGR]}
  let rc=null,ndc=null;
  function llAt(ev){const T=cx.THREE;rc=rc||new T.Raycaster();ndc=ndc||new T.Vector2();const r=cx.dom.getBoundingClientRect();
    ndc.set((ev.clientX-r.left)/r.width*2-1,-((ev.clientY-r.top)/r.height)*2+1);rc.setFromCamera(ndc,cx.cam);const o=rc.ray.origin,d=rc.ray.direction;
    if(cx.getMorph()>0.5){if(Math.abs(d.z)<1e-6)return null;const t=-o.z/d.z;if(t<0)return null;return invEE(o.x+d.x*t,o.y+d.y*t)}
    const R=1.02,b=o.dot(d),c=o.lengthSq()-R*R,disc=b*b-c;if(disc<0)return null;const t=-b-Math.sqrt(disc);if(t<0)return null;
    const p=o.clone().addScaledVector(d,t).normalize();return[Math.asin(p.y)*DEGR,Math.atan2(p.x,p.z)*DEGR]}
  function hover(ev){if(!on||ev.pointerType==='touch'||ev.buttons){TIP.style.display='none';return}const S=B&&mix>0.5?B:A;if(!S||!S.data){TIP.style.display='none';return}
    const ll=llAt(ev);if(!ll){TIP.style.display='none';return}
    const x=Math.min(S.W-1,Math.max(0,Math.floor((ll[1]+180)/360*S.W))),y=Math.min(S.H-1,Math.max(0,Math.floor((90-ll[0])/180*S.H))),k=(y*S.W+x)*4,id=S.data[k]+S.data[k+1]*256;
    if(!id){TIP.style.display='none';return}const rec=S.rec,nm=rec.n[id-1],gn=rec.G[rec.g[id-1]][0],c=colOf(gn);
    TIP.innerHTML='';const i=document.createElement('i');i.style.background='rgb('+c+')';TIP.append(i,document.createTextNode(nm));
    if(gn!==nm){const s=document.createElement('small');s.textContent='under '+gn;TIP.append(s)}
    const s2=document.createElement('small');s2.textContent='c. '+fmt(S.y);TIP.append(s2);
    TIP.style.display='block';const w=TIP.offsetWidth;TIP.style.left=Math.min(innerWidth-w-8,ev.clientX+14)+'px';TIP.style.top=(ev.clientY+16)+'px'}
  return{init,step,set,get on(){return on}};
})();
