// Voxel Earth: a cubed-sphere planet of square tiles; each tile is a radial column extruded to its elevation level
// (top radius 1+level*S, ocean flat at radius 1), with side walls only toward lower neighbours.
// The flat map is a separate mesh of square columns on the Equal Earth plane.
// surface.png (equirect, built by vx/build_surface.py): R = level*10 (level = 1 + floor(metres/275)), G = top palette index, B = side palette index.
window.WHTerrain=(function(){
  const PHONE=Math.min(innerWidth,innerHeight)<760;
  const S=PHONE?1/110:1/200;                 // height of one level (globe radius = 1); ~0.64x the tile edge
  const NT=PHONE?110:200;                     // globe tiles per cube-face edge
  const MZ=0.45,STEP_M=275;               // STEP_M: metres per level (matches build_surface2.py)                           // map column height = MZ * globe height (matches proj() in index.html)
  const MCOLS=PHONE?600:1100;               // map grid columns across the map width
  const PAL=[[38,104,186],[44,124,204],[54,146,216],[70,172,226],[94,198,224],[136,222,218],[27,121,45],[53,148,47],[89,180,51],[131,202,65],[170,208,98],[169,179,59],[188,178,82],[49,112,72],[200,182,113],[180,173,113],[245,230,183],[232,206,146],[232,174,111],[209,123,79],[184,126,75],[148,106,68],[164,156,137],[141,136,127],[115,106,115],[182,179,161],[149,160,139],[195,192,183],[235,245,252],[212,226,242],[192,210,232],[255,255,255],[140,93,53],[118,77,45],[175,132,77],[97,73,55]];
  const STONE=[128,120,124];
  const st={on:true,ready:false,loading:false,lev:null,top:null,side:null,W:0,H:0,meshes:{},rel:1,view:'globe'};
  let cx=null;
  function init(o){cx=o}
  // ---- surface lookups
  function isB(lat,lon){if(!st.bd)return 0;const p=idx(lat,lon);if(!st.bd[p]||!st.lev[p])return 0;const W=st.W,x=p%W,y=(p-x)/W;
    for(const [dx,dy] of [[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,-2],[2,-2],[-2,2]]){const yy=Math.min(st.H-1,Math.max(0,y+dy)),xx=((x+dx)%W+W)%W;if(!st.lev[yy*W+xx])return 0}return 1}
  function idx(lat,lon){const W=st.W,H=st.H;let x=Math.floor((lon/360+0.5)*W);x=((x%W)+W)%W;const y=Math.min(H-1,Math.max(0,Math.floor((0.5-lat/180)*H)));return y*W+x}
  function levAt(lat,lon,rel){const L=st.lev[idx(lat,lon)];return L>0?(rel?L:1):0}
  const DEGR=180/Math.PI;
  // ---- globe: a cubed-sphere grid of square tiles (equi-angular, NT per cube face). Each tile is a radial column whose
  // top sits at radius 1+level*S (ocean: radius 1). Side walls are emitted only toward a lower neighbour, from the
  // neighbour's top up to this top; tiles and seams share exact corner vertices, and every wall side is split at all
  // column radii meeting at that corner, so the surface is closed with no T-junctions.
  function buildGlobe(rel){const T=cx.THREE,N=NT,N1=N+1;
    const xi=new Float64Array(N1);for(let i=0;2*i<=N;i++){const v=i===0?-1:Math.tan(Math.PI/4*(-1+2*i/N));xi[i]=v;xi[N-i]=-v}if(!(N&1))xi[N/2]=0;
    const dir=(f,u,v,o)=>{const a=f>>1;o[a]=f&1?-1:1;o[(a+1)%3]=u;o[(a+2)%3]=v;const r=Math.sqrt(o[0]*o[0]+o[1]*o[1]+o[2]*o[2]);o[0]/=r;o[1]/=r;o[2]/=r;return o};
    // corner ids (shared across cube-face seams via quantized position)
    const cid=new Int32Array(6*N1*N1),cp=[],km=new Map(),o=[0,0,0],Q=262144;
    for(let f=0;f<6;f++)for(let j=0;j<N1;j++)for(let i=0;i<N1;i++){dir(f,xi[i],xi[j],o);const k=(Math.round((o[0]+1)*0.5*(Q-1))*Q+Math.round((o[1]+1)*0.5*(Q-1)))*Q+Math.round((o[2]+1)*0.5*(Q-1));
      let id=km.get(k);if(id===undefined){id=cp.length/3;km.set(k,id);cp.push(o[0],o[1],o[2])}cid[(f*N1+j)*N1+i]=id}
    const NC=cp.length/3,NTI=6*N*N,L=new Uint8Array(NTI),R=new Float64Array(NTI),CLL=new Float32Array(NTI*2),PI=new Int32Array(NTI),CEN=new Float64Array(NTI*3);
    const cr=new Float64Array(NC*4),cn=new Uint8Array(NC);
    for(let f=0;f<6;f++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){const t=(f*N+j)*N+i;
      dir(f,Math.tan(Math.PI/4*(-1+(2*i+1)/N)),Math.tan(Math.PI/4*(-1+(2*j+1)/N)),o);CEN[t*3]=o[0];CEN[t*3+1]=o[1];CEN[t*3+2]=o[2];
      const lat=Math.asin(o[1])*DEGR,lon=Math.atan2(o[0],o[2])*DEGR,lv=levAt(lat,lon,rel);L[t]=lv;R[t]=1+lv*S;PI[t]=idx(lat,lon);CLL[t*2]=lon/DEGR;CLL[t*2+1]=lat/DEGR;
      for(const [di,dj] of [[0,0],[1,0],[0,1],[1,1]]){const c=cid[(f*N1+j+dj)*N1+i+di];cr[c*4+cn[c]++]=R[t]}}
    let qc=1<<20,nv=0,ni=0,pos=new Float32Array(qc*3),nor=new Float32Array(qc*3),col=new Uint8Array(qc*3),cll=new Float32Array(qc*2),up=new Float32Array(qc),ix=new Uint32Array(qc*2);
    function grow(){qc*=2;const g=(x,m)=>{const y=new x.constructor(qc*m);y.set(x);return y};pos=g(pos,3);nor=g(nor,3);col=g(col,3);cll=g(cll,2);up=g(up,1);ix=g(ix,2)}
    function vert(c,r,n,cc,t,fl){if(nv>=qc-8||ni>=qc*2-24)grow();const v=nv++;pos[v*3]=cp[c*3]*r;pos[v*3+1]=cp[c*3+1]*r;pos[v*3+2]=cp[c*3+2]*r;nor[v*3]=n[0];nor[v*3+1]=n[1];nor[v*3+2]=n[2];
      col[v*3]=cc[0];col[v*3+1]=cc[1];col[v*3+2]=cc[2];cll[v*2]=CLL[t*2];cll[v*2+1]=CLL[t*2+1];up[v]=fl;return v}
    function tri(a,b,c,n){const ax=pos[b*3]-pos[a*3],ay=pos[b*3+1]-pos[a*3+1],az=pos[b*3+2]-pos[a*3+2],bx=pos[c*3]-pos[a*3],by=pos[c*3+1]-pos[a*3+1],bz=pos[c*3+2]-pos[a*3+2];
      const d=(ay*bz-az*by)*n[0]+(az*bx-ax*bz)*n[1]+(ax*by-ay*bx)*n[2];if(d>=0){ix[ni++]=a;ix[ni++]=b;ix[ni++]=c}else{ix[ni++]=a;ix[ni++]=c;ix[ni++]=b}}
    const jbOf=t=>L[t]===0?1:((Math.abs(Math.sin(t*12.9898)*43758.5453)%1)*3|0);
    let tops=0,walls=0;const em=new Map();
    for(let f=0;f<6;f++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){const t=(f*N+j)*N+i,p=PI[t],n=[CEN[t*3],CEN[t*3+1],CEN[t*3+2]];
      const c4=[cid[(f*N1+j)*N1+i],cid[(f*N1+j)*N1+i+1],cid[(f*N1+j+1)*N1+i+1],cid[(f*N1+j+1)*N1+i]];
      const bd=L[t]>0?isB(CLL[t*2+1]*DEGR,CLL[t*2]*DEGR):0,fl=1+(L[t]===0?2:0)+(bd?4:0),cc=colOf(st.top[p],jbOf(t));
      const v=c4.map(c=>vert(c,R[t],n,cc,t,fl));tri(v[0],v[1],v[2],n);tri(v[0],v[2],v[3],n);tops++;
      for(let e=0;e<4;e++){const a=c4[e],b=c4[(e+1)&3],k=a<b?a*NC+b:b*NC+a,u=em.get(k);if(u===undefined){em.set(k,t);continue}em.delete(k);
        if(R[u]===R[t])continue;const hi=R[t]>R[u]?t:u,lo=hi===t?u:t,Rh=R[hi],Rl=R[lo];
        // outward wall normal: perpendicular to the edge, tangent to the sphere, pointing from the high tile to the low one
        const mx=cp[a*3]+cp[b*3],my=cp[a*3+1]+cp[b*3+1],mz=cp[a*3+2]+cp[b*3+2],ex=cp[b*3]-cp[a*3],ey=cp[b*3+1]-cp[a*3+1],ez=cp[b*3+2]-cp[a*3+2];
        let nx=ey*mz-ez*my,ny=ez*mx-ex*mz,nz=ex*my-ey*mx;const nl=Math.hypot(nx,ny,nz);nx/=nl;ny/=nl;nz/=nl;
        if(nx*(CEN[lo*3]-CEN[hi*3])+ny*(CEN[lo*3+1]-CEN[hi*3+1])+nz*(CEN[lo*3+2]-CEN[hi*3+2])<0){nx=-nx;ny=-ny;nz=-nz}const wn=[nx,ny,nz];
        const ph=PI[hi],drop=L[hi]-L[lo],wc=colOf(drop<=2?st.side[ph]:255,jbOf(hi)),wf=L[hi]===0?2:0;
        const side=c=>{const rs=[Rl];for(let q=0;q<cn[c];q++){const r=cr[c*4+q];if(r>Rl&&r<Rh&&rs.indexOf(r)<0)rs.push(r)}rs.sort((x,y)=>x-y);rs.push(Rh);return rs.map(r=>vert(c,r,wn,wc,hi,wf))};
        const A=side(a),B=side(b),ra=x=>Math.hypot(pos[x*3],pos[x*3+1],pos[x*3+2]);let ia=0,ib=0;
        while(ia<A.length-1||ib<B.length-1){if(ib>=B.length-1||(ia<A.length-1&&ra(A[ia+1])<=ra(B[ib+1]))){tri(A[ia],B[ib],A[ia+1],wn);ia++}else{tri(A[ia],B[ib],B[ib+1],wn);ib++}}walls++}}
    st.dbg={mode:'radial',S,H:S,N,open:em.size,tops,walls,lvTile:(x,y,z)=>{const ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z),a=ax>=ay&&ax>=az?0:ay>=az?1:2,d=[x,y,z],f=a*2+(d[a]<0?1:0),m=Math.abs(d[a]);
      const g=w=>Math.min(N-1,Math.max(0,Math.floor((Math.atan(w/m)*4/Math.PI+1)/2*N)));return L[(f*N+g(d[(a+2)%3]))*N+g(d[(a+1)%3])]}};
    const m=geo(T,pos.slice(0,nv*3),nor.slice(0,nv*3),col.slice(0,nv*3),cll.slice(0,nv*2),up.slice(0,nv),ix.slice(0,ni),ni/6);m.userData.raw=tops+walls;m.userData.tris=ni/3;return m}
  const JIT=[0.965,1.0,1.035];
  function colOf(ci,jb){const c=ci===255?STONE:PAL[ci],j=JIT[jb];return[Math.min(255,c[0]*j),Math.min(255,c[1]*j),Math.min(255,c[2]*j)]}
  // ---- Equal Earth inverse (scaled 0.62, like flatP)
  const A1=1.340264,A2=-0.081106,A3=0.000893,A4=0.003796,M=Math.sqrt(3)/2;
  function invEE(x,y){x/=0.62;y/=0.62;let th=y;for(let n=0;n<12;n++){const t2=th*th,t6=t2*t2*t2,fy=th*(A1+A2*t2+t6*(A3+A4*t2))-y,fp=A1+3*A2*t2+t6*(7*A3+9*A4*t2);const dl=fy/fp;th-=dl;if(Math.abs(dl)<1e-9)break}
    const t2=th*th,t6=t2*t2*t2,lon=M*x*(A1+3*A2*t2+t6*(7*A3+9*A4*t2))/Math.cos(th),s=Math.sin(th)/M;if(Math.abs(s)>1)return null;return[Math.asin(s)*DEGR,lon*DEGR]}
  const MAPW=2*2.70664*0.62,MAPH=2*1.31731*0.62;
  function buildMap(rel){const T=cx.THREE,m=MAPW/MCOLS,cols=MCOLS,rows=Math.ceil(MAPH/m),x0=-cols*m/2,y0=-rows*m/2;
    const L=new Int16Array(cols*rows).fill(-1),P=new Int32Array(cols*rows),LL=new Float32Array(cols*rows*2);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const ll=invEE(x0+(c+.5)*m,y0+(r+.5)*m);if(!ll||Math.abs(ll[1])>180)continue;const p=idx(ll[0],ll[1]),i=r*cols+c;P[i]=p;LL[i*2]=ll[0];LL[i*2+1]=ll[1];L[i]=st.lev[p]>0?(rel?st.lev[p]:1):0}
    const zt=l=>MZ*((l>0?l:0)*S+S*0.5),at=(c,r)=>c<0||r<0||c>=cols||r>=rows?-1:L[r*cols+c];
    // top attributes: level | colour | shade bucket | jitter | flags  (equal attr => mergeable)
    const TA=new Float64Array(cols*rows).fill(-1);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const i=r*cols+c,l=L[i];if(l<0)continue;const p=P[i];
      const nl=Math.max(at(c-1,r),at(c,r+1),at(c-1,r+1)),sh=l>0&&nl>l?Math.min(3,nl-l):0,jb=l>0?((Math.abs(Math.sin(c*12.9898+r*78.233)*43758.5453)%1)*3|0):1;
      const fl=l>0?(isB(LL[i*2],LL[i*2+1])?5:1):3;TA[i]=(((l*64+st.top[p])*4+sh)*3+jb)*8+fl}
    let qc=1<<17,q=0,pos=new Float32Array(qc*12),nor=new Float32Array(qc*12),col=new Uint8Array(qc*12),cll=new Float32Array(qc*8),up=new Float32Array(qc*4);
    function grow(){qc*=2;const g=(x,C,k)=>{const y=new C(qc*k);y.set(x);return y};pos=g(pos,Float32Array,12);nor=g(nor,Float32Array,12);col=g(col,Uint8Array,12);cll=g(cll,Float32Array,8);up=g(up,Float32Array,4)}
    function llAt(x,y,fb){const ll=invEE(x,y);return ll&&Math.abs(ll[1])<=180?ll:fb}
    function quad(V,nx,ny,nz,c,fl,fb){if(q===qc)grow();let lon0=null;
      for(let v=0;v<4;v++){const o=(q*4+v)*3;pos[o]=V[v][0];pos[o+1]=V[v][1];pos[o+2]=V[v][2];nor[o]=nx;nor[o+1]=ny;nor[o+2]=nz;col[o]=c[0];col[o+1]=c[1];col[o+2]=c[2];
        const ll=llAt(V[v][0],V[v][1],fb);let lo=ll[1]/DEGR;if(lon0===null)lon0=lo;else{while(lo-lon0>Math.PI)lo-=2*Math.PI;while(lo-lon0<-Math.PI)lo+=2*Math.PI}
        cll[(q*4+v)*2]=lo;cll[(q*4+v)*2+1]=ll[0]/DEGR;up[q*4+v]=fl}q++}
    // greedy-merged tops
    const used=new Uint8Array(cols*rows);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const i=r*cols+c;if(TA[i]<0||used[i])continue;const a=TA[i];let w=1;while(c+w<cols&&TA[i+w]===a&&!used[i+w])w++;
      let h=1;gr:for(;r+h<rows;h++){for(let x=0;x<w;x++){const j=(r+h)*cols+c+x;if(TA[j]!==a||used[j])break gr}}
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)used[(r+y)*cols+c+x]=1;
      const l=L[i],p=P[i],sh=Math.floor(a/8/3)%4,jb=Math.floor(a/8)%3,fl=a%8,f=JIT[jb]*(1-0.10*sh),pc=PAL[st.top[p]],tc=[Math.min(255,pc[0]*f),Math.min(255,pc[1]*f),Math.min(255,pc[2]*f)];
      const xa=x0+c*m,xb=x0+(c+w)*m,ya=y0+r*m,yb=y0+(r+h)*m,z=zt(l);quad([[xa,ya,z],[xb,ya,z],[xb,yb,z],[xa,yb,z]],0,0,1,tc,fl,[LL[i*2],LL[i*2+1]])}
    // run-merged sides: east/west edges merge down a column, north/south edges merge along a row
    const sideC=i=>L[i]>0?PAL[st.side[P[i]]]:PAL[st.top[P[i]]];
    for(const [dc,dr,nx,ny] of [[1,0,1,0],[-1,0,-1,0],[0,1,0,1],[0,-1,0,-1]]){const vert=dc!==0;
      const outer=vert?cols:rows,inner=vert?rows:cols;
      for(let o=0;o<outer;o++){let run=null;
        const flush=()=>{if(!run)return;const {s0,s1,l,zb,ci,fb}=run;const z=zt(l),zb2=zb<0?0:zt(zb);let V;
          if(vert){const x=x0+(o+(dc>0?1:0))*m,ya=y0+s0*m,yb=y0+(s1+1)*m;V=dc>0?[[x,ya,zb2],[x,yb,zb2],[x,yb,z],[x,ya,z]]:[[x,yb,zb2],[x,ya,zb2],[x,ya,z],[x,yb,z]]}
          else{const y=y0+(o+(dr>0?1:0))*m,xa=x0+s0*m,xb=x0+(s1+1)*m;V=dr>0?[[xb,y,zb2],[xa,y,zb2],[xa,y,z],[xb,y,z]]:[[xa,y,zb2],[xb,y,zb2],[xb,y,z],[xa,y,z]]}
          quad(V,nx,ny,0,ci,0,fb);run=null};
        for(let t=0;t<inner;t++){const c=vert?o:t,r=vert?t:o,i=r*cols+c,l=L[i];let ok=false;
          if(l>=0){const nl=at(c+dc,r+dr);if(nl<l||nl<0){ok=true;const zb=nl,ci=sideC(i);
            if(run&&run.l===l&&run.zb===zb&&run.ci===ci&&run.s1===t-1){run.s1=t}else{flush();run={s0:t,s1:t,l,zb,ci,fb:[LL[i*2],LL[i*2+1]]}}}}
          if(!ok)flush()}
        flush()}}
    const ix=new Uint32Array(q*6);for(let i=0;i<q;i++){const b=i*4,o=i*6;ix[o]=b;ix[o+1]=b+1;ix[o+2]=b+2;ix[o+3]=b;ix[o+4]=b+2;ix[o+5]=b+3}
    return geo(T,pos.subarray(0,q*12),nor.subarray(0,q*12),col.subarray(0,q*12),cll.subarray(0,q*8),up.subarray(0,q*4),ix,q)}
  function geo(T,pos,nor,col,cll,up,ix,faces){const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('aC',new T.BufferAttribute(col,3,true));
    g.setAttribute('aCLL',new T.BufferAttribute(cll,2));g.setAttribute('aUp',new T.BufferAttribute(up,1));g.setIndex(new T.BufferAttribute(ix,1));
    const mesh=new T.Mesh(g,cx.mat);mesh.frustumCulled=false;mesh.userData.faces=faces;return mesh}
  function meshes(rel){const key=rel?'r':'f';let e=st.meshes[key];if(!e){const t0=performance.now(),gm=buildGlobe(rel);
      console.log('voxel planet',rel?'relief':'flat','globe raw faces',gm.userData.raw,'merged',gm.userData.faces,'tris',gm.userData.faces*2,(performance.now()-t0).toFixed(0)+'ms');e=st.meshes[key]={globe:gm,map:null}}
    return e}
  function needMap(e,rel){if(e.map)return e.map;const t0=performance.now();e.map=buildMap(rel);
    console.log('voxel map',rel?'relief':'flat','faces',e.map.userData.faces,'tris',e.map.userData.faces*2,(performance.now()-t0).toFixed(0)+'ms');if(shown===e)cx.scene.add(e.map);return e.map}
  let shown=null;
  function apply(){if(!st.ready)return;const rel=st.on,m=meshes(rel);if(st.view==='map')needMap(m,rel);
    if(shown&&shown!==m){cx.scene.remove(shown.globe);if(shown.map)cx.scene.remove(shown.map)}
    if(shown!==m){cx.scene.add(m.globe);if(m.map)cx.scene.add(m.map);shown=m}
    m.globe.visible=st.view!=='map';if(m.map)m.map.visible=st.view==='map';cx.U.uRelief.value=rel?1:0;
    if(!m.map)setTimeout(()=>{if(!m.map){needMap(m,rel);m.map.visible=st.view==='map'}},1200)}
  function load(){if(st.ready||st.loading||!cx)return;st.loading=true;const t0=performance.now(),im=new Image();
    im.onload=()=>{const W=im.width,H=im.height,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,W,H).data;
      st.W=W;st.H=H;st.lev=new Uint8Array(W*H);st.top=new Uint8Array(W*H);st.side=new Uint8Array(W*H);
      for(let i=0,o=0;i<W*H;i++,o+=4){st.lev[i]=Math.round(d[o]/10);st.top[i]=Math.min(PAL.length-1,d[o+1]);st.side[i]=Math.min(PAL.length-1,d[o+2])}
      {let mx=1;for(let i=0;i<W*H;i++)if(st.lev[i]>mx)mx=st.lev[i];st.maxL=mx}
      // country-border raster (same equirect grid): inland borders only, coastlines removed
      {const bc=document.createElement('canvas');bc.width=W;bc.height=H;const bg=bc.getContext('2d');bg.fillStyle='#000';bg.fillRect(0,0,W,H);bg.strokeStyle='#fff';bg.lineWidth=1.6;bg.lineJoin='round';
       for(const k of cx.C()){cx.tracePolys(bg,k[2],W,H);bg.stroke()}const bd=bg.getImageData(0,0,W,H).data;st.bd=new Uint8Array(W*H);
       for(let i=0,o=0;i<W*H;i++,o+=4)st.bd[i]=bd[o]>110?1:0}
      const T=cx.THREE,tx=new T.Texture(im);tx.magFilter=T.NearestFilter;tx.minFilter=T.NearestFilter;tx.generateMipmaps=false;tx.wrapS=T.RepeatWrapping;tx.needsUpdate=true;
      cx.U.tHgt.value=tx;cx.U.uHasH.value=1;cx.U.uVS.value=S;
      // build in the next idle slots so the first frame paints first
      setTimeout(()=>{st.ready=true;apply();legend();cx.U.uTer.value=1;console.log('voxel ready ms',(performance.now()-t0).toFixed(0))},30)};
    im.onerror=()=>{st.loading=false;console.error('surface.png failed')};im.src='surface.png'}
  function step(dt){if(!cx)return;if(!st.ready&&!st.loading)load()}
  function set(on){st.on=!!on;if(st.ready)apply();else load();legend()}
  // vertical exaggeration: one level is one cube edge tall but stands for STEP_M metres
  const EXG=Math.round(S*6371/(STEP_M/1000)),EXM=Math.round(MZ*S*(40075/(2*2.70664*0.62))/(STEP_M/1000));
  function legend(){const el=document.getElementById('vScale');if(!el)return;const map=st.view==='map';
    el.innerHTML=st.on?'1 block = <b>'+STEP_M+' m</b> tall · heights to scale, vertical <b>×'+(map?EXM:EXG)+'</b>':'Terrain off · land shown flat'}
  function setView(v){st.view=v;apply();legend()}
  // visible top (globe radius units) at lat/lon; the map uses MZ times this
  function heightAt(lat,lon){if(!st.lev)return 0;return levAt(lat,lon,st.on)*S+S*0.5}
  function _debug(){return Object.assign({},st.dbg||{},{W:st.W,H:st.H,lev:st.lev,levAt,idx,meshes:st.meshes})}
  return{_debug,init,set,step,setView,heightAt,S,MZ,get N(){return Math.round(Math.PI/2/S)},get on(){return st.on}};
})();
