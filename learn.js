// Learning layer: guided tours, cause-and-effect links, and place names on demand.
// Talks to the page only through window.WH (a small bridge set up in index.html) and draws on the FX canvas.
window.WHLearn=(function(){
  const $=id=>document.getElementById(id);
  const W=()=>window.WH;
  let links=[],tours=[],places=null,idMap=null,placesOn=false,selT=0,lastSel=-1;
  let tour=null,step=0,auto=false,autoAt=0;
  const PHONE=()=>innerWidth<760;
  const iOf=id=>{const wh=W();if(!wh||!wh.EV.length)return -1;if(!idMap||idMap.n!==wh.EV.length){idMap=new Map();idMap.n=wh.EV.length;for(const e of wh.EV)idMap.set(e.id,e.i)}const i=idMap.get(id);return i==null?-1:i};
  const get=u=>fetch(u).then(r=>r.ok?r.json():null).catch(()=>null);
  Promise.all([get('links.json'),get('tours.json'),get('places.json')]).then(([l,t,p])=>{links=Array.isArray(l)?l:[];tours=Array.isArray(t)?t:[];places=p;renderTourList();if(W())onSelect(W().sel)});
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  // ---------- cause and effect: card section ----------
  function onSelect(i){lastSel=i;selT=performance.now()/1000;const box=$('cLinks');if(!box)return;box.textContent='';if(i<0)return;
    const wh=W(),e=wh.EV[i];if(!e)return;
    const causes=links.filter(L=>L.to===e.id&&iOf(L.from)>=0),effects=links.filter(L=>L.from===e.id&&iOf(L.to)>=0);
    if(!causes.length&&!effects.length)return;
    const why=document.createElement('div');why.className='lwhy';why.setAttribute('aria-live','polite');
    const sec=(label,list,key)=>{if(!list.length)return;const h=document.createElement('div');h.className='lh';h.textContent=label;box.append(h);const row=document.createElement('div');row.className='lrow';
      for(const L of list){const j=iOf(L[key]),o=wh.EV[j],b=document.createElement('button');b.type='button';b.className='lchip';
        const d=document.createElement('i');d.style.background=wh.CATS[o.c][1];b.append(d,document.createTextNode(o.t));b.title=L.why||'';
        const show=()=>{why.textContent=L.why||'';why.style.display=L.why?'block':'none'};
        b.addEventListener('mouseenter',show);b.addEventListener('focus',show);
        b.addEventListener('click',()=>{if(matchMedia('(pointer:coarse)').matches&&!b.dataset.armed){for(const x of box.querySelectorAll('.lchip'))delete x.dataset.armed;b.dataset.armed='1';show();return}delete b.dataset.armed;wh.select(j,true,true)});
        row.append(b)}box.append(row)};
    sec('Caused by',causes,'from');sec('Led to',effects,'to');box.append(why);why.style.display='none'}

  // ---------- drawing (called right after the sprites are drawn) ----------
  const ll=e=>e.g===3&&e.tlat!=null?[e.tlat,e.tlon]:(e.lat!=null?[e.lat,e.lon]:null);
  function pxDots(g,x0,y0,x1,y1,S,col,alpha,bend){const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy);if(L<8)return;
    const mx=(x0+x1)/2-dy*bend,my=(y0+y1)/2+dx*bend-L*0.12;const n=Math.max(6,Math.floor(L/(S*3)));
    g.globalAlpha=alpha;let px=x0,py=y0;
    for(let k=1;k<n;k++){const t=k/n,a=(1-t)*(1-t),b=2*(1-t)*t,c=t*t,x=a*x0+b*mx+c*x1,y=a*y0+b*my+c*y1;
      if(k%2===0){const X=Math.round(x-S/2),Y=Math.round(y-S/2);g.fillStyle='#090b14';g.fillRect(X-S,Y-S,3*S,3*S);g.fillStyle=col;g.fillRect(X,Y,S,S)}px=x;py=y}
    // arrowhead at the end, pointing along the last segment
    const t=0.92,a=(1-t)*(1-t),b=2*(1-t)*t,c=t*t,hx=a*x0+b*mx+c*x1,hy=a*y0+b*my+c*y1,ang=Math.atan2(y1-hy,x1-hx);
    const tip=[x1-Math.cos(ang)*S*5,y1-Math.sin(ang)*S*5];
    for(let r=0;r<4;r++)for(let s=-r;s<=r;s++){const X=tip[0]-Math.cos(ang)*r*S+Math.cos(ang+Math.PI/2)*s*S,Y=tip[1]-Math.sin(ang)*r*S+Math.sin(ang+Math.PI/2)*s*S;g.fillStyle=(Math.abs(s)===r||r===3)?'#090b14':col;g.fillRect(Math.round(X/S)*S,Math.round(Y/S)*S,S,S)}
    g.globalAlpha=1}
  function drawLinks(g,T){const wh=W();if(wh.sel<0||!links.length)return;const e=wh.EV[wh.sel],me=ll(e);if(!me)return;
    const S=Math.max(1,Math.round(window.WH_PIX||2)),fade=Math.min(1,(performance.now()/1000-selT)/0.3);if(fade<=0)return;
    const at=(ev,l)=>{const q=wh.scr(l[0],l[1],0.01);if(q&&ev.fxA>0.5&&ev.fxP)return[ev.fxP[0],ev.fxP[1],q[2]];return q};// follow the sprite's eased position when it is drawn
    const pe=at(e,me);if(!pe||pe[2]<0.5)return;
    for(const L of links){let other,inbound;if(L.to===e.id){other=L.from;inbound=true}else if(L.from===e.id){other=L.to;inbound=false}else continue;
      const j=iOf(other);if(j<0)continue;const o=wh.EV[j],ol=ll(o);if(!ol)continue;const po=at(o,ol);if(!po||po[2]<0.5)continue;
      const a=inbound?po:pe,b=inbound?pe:po;pxDots(g,a[0],a[1],b[0],b[1],S,inbound?'#ffd166':'#7fe3ff',0.9*fade,inbound?0.12:-0.12)
      // small name tag at the far end
      g.save();g.globalAlpha=0.85*fade;g.font='400 16px VT323,ui-monospace,monospace';g.textBaseline='middle';const t=(inbound?'← ':'→ ')+o.t,w=Math.ceil(g.measureText(t).width)+8,X=Math.round(po[0]-w/2),Y=Math.round(po[1]+S*10);
      g.fillStyle='#090b14';g.fillRect(X-1,Y-9,w+2,18);g.fillStyle='#1a2038';g.fillRect(X,Y-8,w,16);g.fillStyle=inbound?'#ffd166':'#7fe3ff';g.fillText(t,X+4,Y);g.restore()}}

  // ---------- place names ----------
  let placeRects=[],plShown=new Set(),plT=0;
  function rectsHit(r,list){for(const q of list)if(r[0]<q[0]+q[2]&&r[0]+r[2]>q[0]&&r[1]<q[1]+q[3]&&r[1]+r[3]>q[1])return true;return false}
  function drawPlaces(g){if(!placesOn||!places)return;const wh=W(),cam=wh.cam,S=Math.max(1,Math.round(window.WH_PIX||2));
    const busy=[];for(const el of document.querySelectorAll('#over .lb,#over .edge,.edge,#empLbl b.on')){const r=el.getBoundingClientRect();if(r.width)busy.push([r.left-4,r.top-4,r.width+8,r.height+8])}
    for(const e of wh.EV)if(e.fxA>0&&e.fxP){const s=e.fxP[3]||48;busy.push([e.fxP[0]-s/2,e.fxP[1]-s/2,s,s])}
    for(const id of ['now','card','bar','tourCap','tourList','glob','nowStrip'])if($(id)){const el=$(id);if(el.hidden||getComputedStyle(el).display==='none')continue;const r=el.getBoundingClientRect();if(r.width>0&&r.height>0)busy.push([r.left-6,r.top-6,r.width+12,r.height+12])}
    const hdr=document.querySelector('header');if(hdr){const r=hdr.getBoundingClientRect();busy.push([0,0,innerWidth,r.bottom])}
    const dist=wh.morph>0.5?3:cam.position.length(),zoom=Math.max(0,Math.min(1,(4.2-dist)/2.6));
    const nC=Math.round(22+zoom*42),nCap=Math.round(zoom*zoom*54);
    const items=[];
    // with Empires on, the historical state names replace present-day country names (no double labels)
    const empOn=!!(document.getElementById('tEmp')&&document.getElementById('tEmp').getAttribute('aria-pressed')==='true');
    if(!empOn)places.countries.slice(0,nC).forEach((c,k)=>items.push({k:'c',t:c[0].toUpperCase(),lat:c[1],lon:c[2],pr:k}));
    places.ranges.forEach(c=>items.push({k:'m',t:'▲ '+c[0],lat:c[1],lon:c[2],pr:20}));
    places.rivers.forEach(c=>items.push({k:'r',t:'~ '+c[0],lat:c[1],lon:c[2],pr:30}));
    if(!empOn)places.capitals.slice(0,nCap).forEach(c=>items.push({k:'p',t:c[0],lat:c[1],lon:c[2],pr:40}));
    items.sort((a,b)=>a.pr-b.pr);
    // stable selection: decide which names show ~4x/s; names already shown keep priority and tolerate small overlaps
    const now=performance.now(),tick=now-(plT||0)>250;if(tick)plT=now;
    if(!tick){const keep=new Set(plShown);for(let i=items.length-1;i>=0;i--)if(!keep.has(items[i].k+items[i].t))items.splice(i,1)}
    else items.sort((a,b)=>(plShown.has(b.k+b.t)?1:0)-(plShown.has(a.k+a.t)?1:0)||a.pr-b.pr);
    const nextShown=new Set();
    const STY={c:['400 16px "Departure Mono",ui-monospace,monospace','rgba(255,248,232,.86)'],m:['400 16px VT323,ui-monospace,monospace','#f0d9b0'],r:['400 16px VT323,ui-monospace,monospace','#a9e4ff'],p:['400 16px VT323,ui-monospace,monospace','#ffffff']};
    g.save();g.textBaseline='middle';placeRects=[];
    for(const it of items){const had=plShown.has(it.k+it.t),p=wh.scr(it.lat,it.lon,0.004);if(!p||p[2]<(had?0.45:0.6))continue;if(p[0]<0||p[1]<0||p[0]>innerWidth||p[1]>innerHeight)continue;
      g.font=STY[it.k][0];const w=Math.ceil(g.measureText(it.t).width)+(it.k==='c'?it.t.length:0),h=14,dot=it.k==='p'?S*2+4:0;
      const x=Math.round((p[0]-(it.k==='p'?-dot:w/2))),y=Math.round(p[1]),r=[x-3-(it.k==='p'?dot:0),y-h/2-2,w+6+dot,h+4];
      if(tick){const sh=had?[r[0]+r[2]*0.2,r[1]+r[3]*0.2,r[2]*0.6,r[3]*0.6]:r;if(rectsHit(sh,busy)||rectsHit(sh,placeRects))continue}placeRects.push(r);nextShown.add(it.k+it.t);
      if(it.k==='p'){const X=Math.round(p[0]-S),Y=Math.round(p[1]-S);g.fillStyle='#090b14';g.fillRect(X-S,Y-S,S*4,S*4);g.fillStyle='#fff3c4';g.fillRect(X,Y,S*2,S*2)}
      const outl=(t,X,Y,col)=>{g.fillStyle='rgba(9,11,20,.95)';for(const [ox,oy] of [[-1,0],[1,0],[0,-1],[0,1],[1,1]])g.fillText(t,X+ox,Y+oy);g.fillStyle=col;g.fillText(t,X,Y)};
      if(it.k==='c'){let cx=x;for(const ch of it.t){outl(ch,cx,y,STY.c[1]);cx+=g.measureText(ch).width+1}}
      else outl(it.t,x,y,STY[it.k][1])}
    g.restore();if(tick)plShown=nextShown;else for(const k of nextShown)plShown.add(k)}

  // ---------- hover: present-day country under the cursor ----------
  let raster=null,RW=1024,RH=512,tip=null,hoverAt=0;
  function buildRaster(){const wh=W();if(!wh.C.length)return;const c=document.createElement('canvas');c.width=RW;c.height=RH;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,RW,RH);
    wh.C.forEach((k,n)=>{const id=n+1;g.fillStyle='rgb('+(id&255)+','+(id>>8)+',255)';wh.tracePolys(g,k[2],RW,RH);g.fill('evenodd')});raster=g.getImageData(0,0,RW,RH).data}
  const A1=1.340264,A2=-0.081106,A3=0.000893,A4=0.003796,M=Math.sqrt(3)/2;
  function invEE(x,y){x/=0.62;y/=0.62;let th=y;for(let n=0;n<12;n++){const t2=th*th,t6=t2*t2*t2,fy=th*(A1+A2*t2+t6*(A3+A4*t2))-y,fp=A1+3*A2*t2+t6*(7*A3+9*A4*t2);const dl=fy/fp;th-=dl;if(Math.abs(dl)<1e-9)break}
    const t2=th*th,t6=t2*t2*t2,lon=M*x*(A1+3*A2*t2+t6*(7*A3+9*A4*t2))/Math.cos(th),s=Math.sin(th)/M;if(Math.abs(s)>1||Math.abs(lon)>Math.PI)return null;return[Math.asin(s)*180/Math.PI,lon*180/Math.PI]}
  function latLonAt(cx,cy){const wh=W(),T=window.THREE,rc=new T.Raycaster();rc.setFromCamera(new T.Vector2(cx/innerWidth*2-1,-(cy/innerHeight)*2+1),wh.cam);const o=rc.ray.origin,d=rc.ray.direction;
    if(wh.morph>0.5){if(Math.abs(d.z)<1e-6)return null;const t=-o.z/d.z;if(t<0)return null;return invEE(o.x+d.x*t,o.y+d.y*t)}
    const b=o.dot(d),c=o.lengthSq()-1.02*1.02,disc=b*b-c;if(disc<0)return null;const t=-b-Math.sqrt(disc);if(t<0)return null;const p=o.clone().add(d.clone().multiplyScalar(t)).normalize();
    return[Math.asin(p.y)*180/Math.PI,Math.atan2(p.x,p.z)*180/Math.PI]}
  function countryAt(lat,lon){if(!raster)buildRaster();if(!raster)return null;const x=Math.floor((lon+180)/360*RW)%RW,y=Math.min(RH-1,Math.max(0,Math.floor((90-lat)/180*RH))),o=(y*RW+x)*4;
    if(raster[o+2]!==255)return null;const id=raster[o]+raster[o+1]*256;const k=W().C[id-1];return k?k[1]:null}
  function onMove(ev){if(!placesOn||ev.pointerType==='touch'||!W())return;const now=performance.now();if(now-hoverAt<60)return;hoverAt=now;
    if(ev.target&&ev.target.closest&&ev.target.closest('.panel,header,button,#fxTip,#res')){hideTip();return}
    const g=latLonAt(ev.clientX,ev.clientY);const name=g?countryAt(g[0],g[1]):null;if(!name){hideTip();return}
    if(!tip){tip=document.createElement('div');tip.id='placeTip';document.body.append(tip)}
    tip.innerHTML='<b>'+esc(name)+'</b><small>present-day country</small>';tip.style.display='block';
    tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,ev.clientX+14)+'px';tip.style.top=Math.max(8,ev.clientY-tip.offsetHeight-10)+'px'}
  function hideTip(){if(tip)tip.style.display='none'}
  addEventListener('pointermove',onMove,{passive:true});addEventListener('pointerleave',hideTip);

  function setPlaces(on){placesOn=on;const b=$('tPla');if(b)b.setAttribute('aria-pressed',String(on));if(!on)hideTip();try{localStorage.setItem('whr-places',on?'1':'0')}catch(e){}}

  // ---------- guided tours ----------
  function renderTourList(){const box=$('tourItems');if(!box)return;box.textContent='';
    if(!tours.length){box.innerHTML='<p class="tmuted">No tours yet.</p>';return}
    tours.forEach((t,k)=>{const b=document.createElement('button');b.type='button';b.className='titem';b.innerHTML='<b>'+esc(t.title)+'</b><span>'+esc(t.blurb||'')+'</span><small>'+t.steps.length+' stops</small>';b.onclick=()=>startTour(k);box.append(b)})}
  function openList(on){const p=$('tourList');if(!p)return;p.hidden=!on;$('tTour').setAttribute('aria-pressed',String(on||!!tour));if(on){renderTourList();const f=p.querySelector('.titem');if(f)f.focus()}}
  function startTour(k){tour=tours[k];step=0;auto=false;openList(false);document.body.classList.add('touring');W().setPlay(false);go()}
  function go(){if(!tour)return;step=Math.max(0,Math.min(tour.steps.length-1,step));const s=tour.steps[step],j=iOf(s.event);
    if(j>=0)W().select(j,true,true);autoAt=performance.now()+6000;
    const cap=$('tourCap');cap.hidden=false;$('tcT').textContent=tour.title;$('tcN').textContent=(step+1)+' / '+tour.steps.length;
    $('tcE').textContent=j>=0?W().EV[j].t:'';$('tcC').textContent=s.caption||'';$('tcPrev').disabled=step===0;$('tcNext').textContent=step===tour.steps.length-1?'Finish':'Next →';
    $('tcAuto').setAttribute('aria-pressed',String(auto));$('tTour').setAttribute('aria-pressed','true')}
  function next(){if(!tour)return;if(step>=tour.steps.length-1){endTour();return}step++;go()}
  function prev(){if(!tour)return;step--;go()}
  function endTour(){tour=null;auto=false;$('tourCap').hidden=true;document.body.classList.remove('touring');$('tTour').setAttribute('aria-pressed','false')}
  setInterval(()=>{if(tour&&auto&&performance.now()>autoAt)next()},250);
  addEventListener('keydown',ev=>{if(!tour)return;const t=ev.target;if(t&&(t.tagName==='INPUT'||t.tagName==='SELECT'))return;
    if(ev.key==='ArrowRight'){ev.preventDefault();ev.stopImmediatePropagation();next()}else if(ev.key==='ArrowLeft'){ev.preventDefault();ev.stopImmediatePropagation();prev()}else if(ev.key==='Escape'){ev.stopImmediatePropagation();endTour()}},true);

  function wire(){const b=$('tPla');if(b)b.onclick=()=>setPlaces(!placesOn);
    try{if(localStorage.getItem('whr-places')==='1')setPlaces(true)}catch(e){}
    $('tTour').onclick=()=>{if(tour){endTour();return}openList($('tourList').hidden)};
    $('tourX').onclick=()=>openList(false);$('tcPrev').onclick=prev;$('tcNext').onclick=next;$('tcExit').onclick=endTour;
    $('tcAuto').onclick=()=>{auto=!auto;autoAt=performance.now()+6000;$('tcAuto').setAttribute('aria-pressed',String(auto))};
    $('tourList').addEventListener('keydown',ev=>{if(ev.key==='Escape')openList(false)})}
  if(document.readyState==='loading')addEventListener('DOMContentLoaded',wire);else wire();

  function draw(g,T){if(!W())return;if(W().sel!==lastSel)onSelect(W().sel);drawLinks(g,T);drawPlaces(g)}
  return{draw,onSelect,setPlaces,startTour,endTour,get links(){return links},get tours(){return tours},get placesOn(){return placesOn}};
})();
