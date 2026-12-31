// Voxel Earth: a hex-tiled (Goldberg) planet; each cell is a radial column extruded to its elevation level
// (top radius 1+level*S, ocean flat at radius 1), with side walls only toward lower neighbours.
// The flat map is a separate mesh of square columns on the Equal Earth plane.
// surface.png (equirect, built by vx/build_surface.py): R = level*10 (level = 1 + floor(metres/275)), G = top palette index, B = side palette index.
window.WHTerrain=(function(){
  const PHONE=Math.min(innerWidth,innerHeight)<760;
  const S=PHONE?1/110:1/200;                 // height of one level (globe radius = 1); ~0.64x the tile edge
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
  // ---- globe: a Goldberg-style hex grid (dual of an icosahedron subdivided at frequency F): 10F^2+2 cells, 12 of them
  // pentagons (rotated to sit over ocean). Each cell is a radial column whose top sits at radius 1+level*S (ocean: radius 1).
  // Cell corners are the (normalised) centroids of the subdivided triangles, so neighbours share exact edge vertices.
  // Side walls are emitted only toward a lower neighbour; each wall side is split at every column radius meeting at that
  // corner (3 cells per corner), so the surface is closed with no T-junctions.
  const HF=PHONE?68:120;
  let ROT=null;
  function rotFor(){if(ROT)return ROT;let seed=1234567;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
    const t=(1+Math.sqrt(5))/2,IV=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v=>{const r=Math.hypot(...v);return v.map(x=>x/r)});
    const lv=(x,y,z)=>{const la=Math.asin(Math.max(-1,Math.min(1,y)))*DEGR,lo=Math.atan2(x,z)*DEGR;return st.lev[idx(la,lo)]};
    const OFF=[];for(const d of [0.03,0.06])for(const a of [-1,1])for(const b of [-1,1]){OFF.push([a*d,b*d,0],[a*d,0,b*d],[0,a*d,b*d])}
    let best=null,bs=-1;
    for(let it=0;it<1500;it++){// random rotation from a random unit quaternion
      const u1=rnd(),u2=rnd(),u3=rnd(),qa=Math.sqrt(1-u1)*Math.sin(2*Math.PI*u2),qb=Math.sqrt(1-u1)*Math.cos(2*Math.PI*u2),qc=Math.sqrt(u1)*Math.sin(2*Math.PI*u3),qd=Math.sqrt(u1)*Math.cos(2*Math.PI*u3);
      const M=[1-2*(qc*qc+qd*qd),2*(qb*qc-qa*qd),2*(qb*qd+qa*qc),2*(qb*qc+qa*qd),1-2*(qb*qb+qd*qd),2*(qc*qd-qa*qb),2*(qb*qd-qa*qc),2*(qc*qd+qa*qb),1-2*(qb*qb+qc*qc)];
      let s=0;for(const v of IV){const x=M[0]*v[0]+M[1]*v[1]+M[2]*v[2],y=M[3]*v[0]+M[4]*v[1]+M[5]*v[2],z=M[6]*v[0]+M[7]*v[1]+M[8]*v[2];
        if(lv(x,y,z))continue;s+=100;// ocean centre; bonus for open water around it (~3 deg ring)
        for(const [ox,oy,oz] of OFF){if(!lv(x+ox,y+oy,z+oz))s+=1}}
      if(s>bs){bs=s;best=M}}
    ROT={M:best,score:bs,pent:IV.map(v=>{const M=best,x=M[0]*v[0]+M[1]*v[1]+M[2]*v[2],y=M[3]*v[0]+M[4]*v[1]+M[5]*v[2],z=M[6]*v[0]+M[7]*v[1]+M[8]*v[2];
      return [+(Math.asin(y)*DEGR).toFixed(1),+(Math.atan2(x,z)*DEGR).toFixed(1),lv(x,y,z)]}),IV};return ROT}
  function buildGlobe(rel){const T=cx.THREE,F=HF,{M,IV}=rotFor();
    const IVr=IV.map(v=>[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[3]*v[0]+M[4]*v[1]+M[5]*v[2],M[6]*v[0]+M[7]*v[1]+M[8]*v[2]]);
    const IF=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
    // cells = deduped subdivision vertices
    const NCe=10*F*F+2,CEN=new Float64Array(NCe*3),km=new Map(),Q=1<<20;let nc=0;const fv=new Int32Array(20*(F+1)*(F+2)/2);
    const fid=(i,j)=>{return j*(F+1)-((j*(j-1))>>1)+i};// i+j<=F, row j has F+1-j entries
    for(let f=0;f<20;f++){const [A,B,C]=IF[f].map(k=>IVr[k]),base=f*(F+1)*(F+2)/2;
      for(let j=0;j<=F;j++)for(let i=0;i+j<=F;i++){let x=A[0]+(B[0]-A[0])*i/F+(C[0]-A[0])*j/F,y=A[1]+(B[1]-A[1])*i/F+(C[1]-A[1])*j/F,z=A[2]+(B[2]-A[2])*i/F+(C[2]-A[2])*j/F;const r=Math.hypot(x,y,z);x/=r;y/=r;z/=r;
        const k=(Math.round((x+1)*0.5*Q)*(Q+1)+Math.round((y+1)*0.5*Q))*(Q+1)+Math.round((z+1)*0.5*Q);let id=km.get(k);
        if(id===undefined){id=nc++;km.set(k,id);CEN[id*3]=x;CEN[id*3+1]=y;CEN[id*3+2]=z}fv[base+fid(i,j)]=id}}
    const NC=nc,NTR=20*F*F,TV=new Int32Array(NTR*3),CP=new Float64Array(NTR*3);let nt=0;
    for(let f=0;f<20;f++){const base=f*(F+1)*(F+2)/2,g=(i,j)=>fv[base+fid(i,j)];
      for(let j=0;j<F;j++)for(let i=0;i+j<F;i++){const add=(a,b,c)=>{TV[nt*3]=a;TV[nt*3+1]=b;TV[nt*3+2]=c;let x=CEN[a*3]+CEN[b*3]+CEN[c*3],y=CEN[a*3+1]+CEN[b*3+1]+CEN[c*3+1],z=CEN[a*3+2]+CEN[b*3+2]+CEN[c*3+2];const r=Math.hypot(x,y,z);CP[nt*3]=x/r;CP[nt*3+1]=y/r;CP[nt*3+2]=z/r;nt++};
        add(g(i,j),g(i+1,j),g(i,j+1));if(i+j<F-1)add(g(i+1,j),g(i+1,j+1),g(i,j+1))}}
    // incidence (CSR) and ring order around each cell
    const cnt=new Int32Array(NC+1);for(let t=0;t<nt*3;t++)cnt[TV[t]+1]++;for(let c=0;c<NC;c++)cnt[c+1]+=cnt[c];
    const RING=new Int32Array(nt*3),fill=cnt.slice(0,NC);for(let t=0;t<nt;t++)for(let q=0;q<3;q++){const c=TV[t*3+q];RING[fill[c]++]=t}
    const ang=new Float64Array(8);
    for(let c=0;c<NC;c++){const s=cnt[c],e=cnt[c+1],nx=CEN[c*3],ny=CEN[c*3+1],nz=CEN[c*3+2];let ax=Math.abs(nx)<0.9?1:0,ay=ax?0:1;// tangent basis
      let ux=ay*nz-0*ny,uy=0*nx-ax*nz,uz=ax*ny-ay*nx;const ul=Math.hypot(ux,uy,uz);ux/=ul;uy/=ul;uz/=ul;const vx=ny*uz-nz*uy,vy=nz*ux-nx*uz,vz=nx*uy-ny*ux;
      for(let k=s;k<e;k++){const t=RING[k];ang[k-s]=Math.atan2(CP[t*3]*vx+CP[t*3+1]*vy+CP[t*3+2]*vz,CP[t*3]*ux+CP[t*3+1]*uy+CP[t*3+2]*uz)}
      for(let a=s+1;a<e;a++){const ta=RING[a],va=ang[a-s];let b=a-1;while(b>=s&&ang[b-s]>va){RING[b+1]=RING[b];ang[b+1-s]=ang[b-s];b--}RING[b+1]=ta;ang[b+1-s]=va}}
    // per-cell level / colour
    const L=new Uint8Array(NC),R=new Float64Array(NC),CLL=new Float32Array(NC*2),PI=new Int32Array(NC);
    const lvDir=(x,y,z)=>{const r=Math.hypot(x,y,z);return levAt(Math.asin(y/r)*DEGR,Math.atan2(x,z)*DEGR,rel)};
    for(let c=0;c<NC;c++){const x=CEN[c*3],y=CEN[c*3+1],z=CEN[c*3+2],lat=Math.asin(y)*DEGR,lon=Math.atan2(x,z)*DEGR;let lv=levAt(lat,lon,rel);
      if(lv>0&&rel){let sm=lv*2,w=2;for(let k=cnt[c];k<cnt[c+1];k++){const t=RING[k],l2=lvDir(x*0.4+CP[t*3]*0.6,y*0.4+CP[t*3+1]*0.6,z*0.4+CP[t*3+2]*0.6);if(l2>0){sm+=l2;w++}}lv=Math.max(1,Math.round(sm/w))}// land: weighted mean of centre + inner corner samples (smooth plateaus, no lone spikes)
      L[c]=lv;R[c]=1+lv*S;PI[c]=idx(lat,lon);CLL[c*2]=lon/DEGR;CLL[c*2+1]=lat/DEGR}
    const cr=new Float64Array(nt*3);for(let t=0;t<nt;t++)for(let q=0;q<3;q++)cr[t*3+q]=R[TV[t*3+q]];
    let qc=1<<20,nv=0,ni=0,pos=new Float32Array(qc*3),nor=new Float32Array(qc*3),col=new Uint8Array(qc*3),cll=new Float32Array(qc*2),up=new Float32Array(qc),ix=new Uint32Array(qc*2);
    function grow(){qc*=2;const g=(x,m)=>{const y=new x.constructor(qc*m);y.set(x);return y};pos=g(pos,3);nor=g(nor,3);col=g(col,3);cll=g(cll,2);up=g(up,1);ix=g(ix,2)}
    function vert(t,r,n,cc,c,fl){if(nv>=qc-8||ni>=qc*2-24)grow();const v=nv++;pos[v*3]=CP[t*3]*r;pos[v*3+1]=CP[t*3+1]*r;pos[v*3+2]=CP[t*3+2]*r;nor[v*3]=n[0];nor[v*3+1]=n[1];nor[v*3+2]=n[2];
      col[v*3]=cc[0];col[v*3+1]=cc[1];col[v*3+2]=cc[2];cll[v*2]=CLL[c*2];cll[v*2+1]=CLL[c*2+1];up[v]=fl;return v}
    function tri(a,b,c,n){const ax=pos[b*3]-pos[a*3],ay=pos[b*3+1]-pos[a*3+1],az=pos[b*3+2]-pos[a*3+2],bx=pos[c*3]-pos[a*3],by=pos[c*3+1]-pos[a*3+1],bz=pos[c*3+2]-pos[a*3+2];
      const d=(ay*bz-az*by)*n[0]+(az*bx-ax*bz)*n[1]+(ax*by-ay*bx)*n[2];if(d>=0){ix[ni++]=a;ix[ni++]=b;ix[ni++]=c}else{ix[ni++]=a;ix[ni++]=c;ix[ni++]=b}}
    const jbOf=c=>L[c]===0?1:((Math.abs(Math.sin(c*12.9898)*43758.5453)%1)*3|0);
    let tops=0,walls=0,pents=0;const em=new Map();const vv=[0,0,0,0,0,0,0];
    for(let c=0;c<NC;c++){const s=cnt[c],m=cnt[c+1]-s,p=PI[c],n=[CEN[c*3],CEN[c*3+1],CEN[c*3+2]];if(m===5)pents++;
      const bd=L[c]>0?isB(CLL[c*2+1]*DEGR,CLL[c*2]*DEGR):0,fl=1+(L[c]===0?2:0)+(bd?4:0),cc=colOf(st.top[p],jbOf(c));
      for(let k=0;k<m;k++)vv[k]=vert(RING[s+k],R[c],n,cc,c,fl);for(let k=1;k<m-1;k++)tri(vv[0],vv[k],vv[k+1],n);tops++;
      for(let k=0;k<m;k++){const a=RING[s+k],b=RING[s+(k+1)%m],key=a<b?a*NTR+b:b*NTR+a,u=em.get(key);if(u===undefined){em.set(key,c);continue}em.delete(key);
        if(R[u]===R[c])continue;const hi=R[c]>R[u]?c:u,lo=hi===c?u:c,Rh=R[hi],Rl=R[lo];
        const mx=CP[a*3]+CP[b*3],my=CP[a*3+1]+CP[b*3+1],mz=CP[a*3+2]+CP[b*3+2],ex=CP[b*3]-CP[a*3],ey=CP[b*3+1]-CP[a*3+1],ez=CP[b*3+2]-CP[a*3+2];
        let nx=ey*mz-ez*my,ny=ez*mx-ex*mz,nz=ex*my-ey*mx;const nl=Math.hypot(nx,ny,nz);nx/=nl;ny/=nl;nz/=nl;
        if(nx*(CEN[lo*3]-CEN[hi*3])+ny*(CEN[lo*3+1]-CEN[hi*3+1])+nz*(CEN[lo*3+2]-CEN[hi*3+2])<0){nx=-nx;ny=-ny;nz=-nz}const wn=[nx,ny,nz];
        const ph=PI[hi],drop=L[hi]-L[lo],wc=colOf(drop<=2?st.side[ph]:255,jbOf(hi)),wf=L[hi]===0?2:0;
        const side=t=>{const rs=[Rl];for(let q=0;q<3;q++){const r=cr[t*3+q];if(r>Rl&&r<Rh&&rs.indexOf(r)<0)rs.push(r)}rs.sort((x,y)=>x-y);rs.push(Rh);return rs.map(r=>vert(t,r,wn,wc,hi,wf))};
        const A=side(a),B=side(b),ra=x=>Math.hypot(pos[x*3],pos[x*3+1],pos[x*3+2]);let ia=0,ib=0;
        while(ia<A.length-1||ib<B.length-1){if(ib>=B.length-1||(ia<A.length-1&&ra(A[ia+1])<=ra(B[ib+1]))){tri(A[ia],B[ib],A[ia+1],wn);ia++}else{tri(A[ia],B[ib],B[ib+1],wn);ib++}}walls++}}
    // debug: nearest cell centre by 3D bucket grid (for the ray verifier)
    let BK=null;const H3=0.012,bk=(x,y,z)=>(Math.floor((x+1.01)/H3)*200+Math.floor((y+1.01)/H3))*200+Math.floor((z+1.01)/H3);
    const near=(x,y,z,k2)=>{if(!BK){BK=new Map();for(let c=0;c<NC;c++){const k=bk(CEN[c*3],CEN[c*3+1],CEN[c*3+2]);let a=BK.get(k);if(!a)BK.set(k,a=[]);a.push(c)}}
      const r=Math.hypot(x,y,z);x/=r;y/=r;z/=r;const o=[];const gx=Math.floor((x+1.01)/H3),gy=Math.floor((y+1.01)/H3),gz=Math.floor((z+1.01)/H3);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let d=-1;d<=1;d++){const l=BK.get(((gx+a)*200+gy+b)*200+gz+d);if(l)for(const c of l)o.push([(CEN[c*3]-x)**2+(CEN[c*3+1]-y)**2+(CEN[c*3+2]-z)**2,c])}
      o.sort((p,q)=>p[0]-q[0]);return o.slice(0,k2).map(q=>q[1])};
    st.dbg={mode:'hex',S,H:S,F,cells:NC,pents,open:em.size,tops,walls,pent:ROT.pent,rotScore:ROT.score,lvTile:(x,y,z)=>L[near(x,y,z,1)[0]],lvNear:(x,y,z)=>near(x,y,z,2).map(c=>L[c])};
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
