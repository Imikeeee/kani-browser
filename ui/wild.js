// Wild: an optional ground for home (Look > Material > Wild). A night garden of mushrooms, ferns and flowers with
// fireflies, which every so often comes apart into light and flows into a deep sea of kelp, anemones, coral fans,
// jellyfish and plankton, and back. About 64,000 points drawn with WebGL behind home; it only runs while home shows.
const Wild = (() => {
  let tx = 9, ty = 9, mx = 9, my = 9;
  let canvas = null, gl = null, prog = null, U = null, on = false, raf = 0, t0 = 0, scale = 1;
  function init() {
    canvas = document.createElement('canvas');
    canvas.id = 'wild';
    document.body.prepend(canvas);
    gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return false;
    const N=120000,NF=1500;let seed=5;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;const G=()=>(R()+R()+R()+R()-2)/2;
    const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);const pick=a=>a[Math.floor(R()*a.length)];
    const gh=(x,z)=>-1.2+.15*Math.sin(x*1.3)*Math.cos(z*1.1);
    const spot=()=>{const z=-3+Math.pow(R(),.85)*8.5;return[(R()-.5)*8.6*(z+7)/7,z]};
    // --- the night garden ---
    const FERN=[...Array(26)].map(()=>{const[x,z]=spot();return{x,z,a:R()*6.28,L:1.2+R()*.8}});
    const MUSH=[...Array(22)].map(()=>{const[x,z]=spot();return{x,z,H:.35+R()*.6,Rc:.2+R()*.25,c:pick([[.3,1.1,1.5],[.95,.4,1.6],[1.6,.65,.2],[.5,1.4,.7]])}});
    const FLOW=[...Array(32)].map(()=>{const[x,z]=spot();return{x,z,H:.5+R()*.8,lean:(R()-.5)*.5,c:pick([[1.5,.4,.85],[1.4,1.3,1.4],[1.6,.7,.25],[.8,.5,1.6]])}});
    function garden(i){const f=i/(N-NF);let u;
     if(f<.26){const[x,z]=spot();const y=gh(x,z)+Math.abs(G())*.04;return[[x,y,z],R()<.03?[.6,1.4,.9]:mix([.03,.18,.12],[.08,.35,.25],R()),0,0]}
     if(f<.5){const F=FERN[Math.floor(R()*FERN.length)],t=R(),dx=Math.cos(F.a),dz=Math.sin(F.a);
      const sx=F.x+dx*t*F.L,sz=F.z+dz*t*F.L,sy=gh(F.x,F.z)+Math.sin(t*2.4)*F.L*.7-(t>.8?(t-.8)*1.2:0);
      if(R()<.25)return[[sx,sy,sz],mix([.1,.45,.25],[.5,1.3,.7],t),1,t];
      const side=R()<.5?-1:1,q=R(),L=.38*(1-t*.8);return[[sx-dz*side*q*L,sy-q*q*.12,sz+dx*side*q*L],mix([.08,.5,.3],[.45,1.35,.75],t*.6+q*.4),1,t]}
     if(f<.7){const mi=Math.floor(R()*MUSH.length),M=MUSH[mi],base=gh(M.x,M.z),top=base+M.H,O=[M.x,top,M.z,mi*1.7];u=R();
      if(u<.25){const a=R()*6.28,y=base+R()*M.H;return[[M.x+Math.cos(a)*.04,y,M.z+Math.sin(a)*.04],[.5,.5,.6],1,(y-base)]}
      const a=R()*6.28;if(u<.4){const r=R()*M.Rc;return[[M.x+Math.cos(a)*r,top,M.z+Math.sin(a)*r],M.c.map(v=>v*.5),6,M.H,O]}
      const v=Math.pow(R(),.7)*1.5;const sp=R()<.08;return[[M.x+Math.cos(a)*Math.sin(v)*M.Rc,top+Math.cos(v)*M.Rc*.6,M.z+Math.sin(a)*Math.sin(v)*M.Rc],sp?[1.6,1.5,1.4]:M.c,6,M.H,O]}
     if(f<.88){const fi=Math.floor(R()*FLOW.length),Fl=FLOW[fi],base=gh(Fl.x,Fl.z);u=R();
      if(u<.3){const t=R();return[[Fl.x+Fl.lean*t*t,base+t*Fl.H,Fl.z],[.15,.6,.3],1,t]}
      const tx=Fl.x+Fl.lean,ty=base+Fl.H;if(u<.4){const a=R()*6.28,r=R()*.05;return[[tx+Math.cos(a)*r,ty+.02,Fl.z+Math.sin(a)*r],[1.6,1.4,.4],1,1]}
      const p=Math.floor(R()*6)*1.047+G()*.25,r=.05+R()*.22;return[[tx+Math.cos(p)*r,ty+r*r*.8,Fl.z+Math.sin(p)*r],Fl.c,4,1,[tx,ty,Fl.z,fi*2.3]]}
     const[x,z]=spot(),h=.15+R()*.5,t=R();return[[x+t*t*.1,gh(x,z)+t*h,z],mix([.05,.3,.15],[.3,.9,.45],t),1,t]}
    // --- the deep sea ---
    const KELP=[...Array(24)].map(()=>{const[x,z]=spot();return{x,z,H:2.4+R()*1.5}});
    const ANEM=[...Array(15)].map(()=>{const[x,z]=spot();return{x,z,c:pick([[1.5,.3,.9],[1.6,.6,.2],[.4,1.2,1.5]])}});
    const FAN=[...Array(9)].map(()=>{const[x,z]=spot();return{x,z,a:R()*3.14,S:.8+R()*.6}});
    const SCH=[[.2,1,1],[1.3,2.5,-1],[-.4,.5,1],[.9,4,-1],[2,1.5,1]].map(([y,z,d])=>({y,z,d}));
    const JEL=[[-3.3,1.,-1.2],[3.4,1.4,.2],[-1.4,2.8,3.4],[4.2,2.4,4.4],[-4.6,1.9,4.]];
    function sea(i){const f=i/(N-NF);let u;
     if(f>=.2&&f<.24){const si=Math.floor(R()*SCH.length),S=SCH[si],b=R(),fx=G()*.7,fy=G()*.22,fz=G()*.45;return[[fx+S.d*b*.08,S.y+fy,S.z+fz],mix([.35,.55,1.1],[1.3,1.45,1.7],b),7,b,[0,S.y,S.z,(si+1)*S.d]]}
     if(f<.24){const[x,z]=spot();return[[x,gh(x,z)+Math.abs(G())*.05,z],R()<.04?[.4,1.2,1.6]:mix([.05,.08,.18],[.12,.16,.32],R()),0,0]}
     if(f<.5){const ki=Math.floor(R()*KELP.length),K=KELP[ki],t=R(),y=gh(K.x,K.z)+t*K.H,O=[K.x,0,K.z,ki*1.9];u=R();
      if(u<.35)return[[K.x+G()*.02,y,K.z],mix([.15,.6,.45],[.55,1.5,1],t),2,t,O];
      const side=R()<.5?-1:1,q=R()*.35;return[[K.x+side*q,y-q*.3,K.z+Math.sin(t*20)*.05],R()<.07?[1.5,1.3,.5]:mix([.2,.75,.55],[.65,1.6,1.1],t),2,t,O]}
     if(f<.66){const A=ANEM[Math.floor(R()*ANEM.length)],base=gh(A.x,A.z),a=R()*6.28,t=R(),L=.45;
      const out=.15+t*L*.6;return[[A.x+Math.cos(a)*out,base+.15+Math.sin(t*1.6)*L,A.z+Math.sin(a)*out],mix([.6,.2,.5],A.c,t),1,t+.3]}
     if(f<.8){const Fa=FAN[Math.floor(R()*FAN.length)],base=gh(Fa.x,Fa.z);const ang=(R()-.5)*2.4,r=Math.pow(R(),.6)*Fa.S;
      const br=Math.abs(Math.sin(ang*14+r*9))<.25||R()<.3;const lx=Math.sin(ang)*r,ly=Math.cos(ang)*r;
      return[[Fa.x+Math.cos(Fa.a)*lx,base+ly,Fa.z+Math.sin(Fa.a)*lx],br?mix([1.4,.35,.2],[1.6,.8,.3],r/Fa.S):[.3,.1,.12],1,r]}
     const ji=Math.floor(R()*JEL.length),J=JEL[ji],O=[J[0],J[1],J[2],ji*2.1];u=R();
     if(u<.5){const a=R()*6.28,v=Math.pow(R(),.6)*1.4;const rib=Math.abs(Math.sin(a*8))>.9;return[[J[0]+Math.cos(a)*Math.sin(v)*.45,J[1]+Math.cos(v)*.3,J[2]+Math.sin(a)*Math.sin(v)*.45],rib?[1.2,1.3,1.6]:[.5,.6,1.5],3,0,O]}
     const a=Math.floor(R()*10)*.628,t=R();return[[J[0]+Math.cos(a)*.35,J[1]-t*1.3,J[2]+Math.sin(a)*.35],mix([.7,.5,1.5],[1.4,.4,1],t),3,t,O]}
    const pa=new Float32Array(N*3),pb=new Float32Array(N*3),ca=new Float32Array(N*3),cb=new Float32Array(N*3),kd=new Float32Array(N*2),sp=new Float32Array(N*2),dl=new Float32Array(N),oa=new Float32Array(N*4),ob=new Float32Array(N*4);const Z=[0,0,0,0];
    for(let i=0;i<N;i++){let A,B;
     if(i>=N-NF){const pz=-3+R()*8.5,p=[(R()-.5)*8.6*(pz+7)/7,-1+R()*2.8,pz];A=[p,[1.5,1.4,.35],5,R()];B=[[p[0],p[1],p[2]],[.45,1.1,1.5],5,A[3]]}
     else{A=garden(i);B=sea(i)}
     pa.set(A[0],i*3);pb.set(B[0],i*3);ca.set(A[1],i*3);cb.set(B[1],i*3);kd[i*2]=A[2];kd[i*2+1]=B[2];sp[i*2]=A[3];sp[i*2+1]=B[3];oa.set(A[4]||Z,i*4);ob.set(B[4]||Z,i*4);dl[i]=R()*.5}
    const vs=`attribute vec3 a,b,qa,qb;attribute vec2 k,s;attribute float d;attribute vec4 oa,ob;uniform float T,U,Sz,Gl,Fr;uniform vec2 Rz,Ms;varying vec3 vc;varying float va,vb;
    float fishX(vec4 o){float sp=.22+fract(abs(o.w)*.37)*.2;return mod(T*sp+abs(o.w)*5.,16.)-8.;}
    vec3 jswim(vec4 o,float t){return vec3(sin(t*.06+o.w)*1.3,sin(t*.09+o.w*1.3)*.6+.07*sin(t*1.3+o.w-1.),cos(t*.05+o.w)*.8);}
    vec3 anim(vec3 p,float k,float s,vec4 o,float ph,float sea){
     if(k==4.){float op=.45+.55*smoothstep(-.4,.7,sin(T*.22+o.w));p=o.xyz+(p-o.xyz)*op;}
     if(k==1.||k==4.||k==6.){
      if(sea<.5){float g=pow(.5+.5*sin(p.x*.45-T*.8+p.z*.15),5.);p.x+=(g*.3+sin(T*1.1+p.z*.8+p.x*.5)*.06)*s;p.z+=cos(T*.8+p.x)*.05*s;p.y-=g*.06*s*s;}
      else{p.x+=sin(T*.5-p.y*1.5+p.z)*.12*s;p.z+=cos(T*.4-p.y)*.08*s;}}
     else if(k==2.){p.x+=sin(T*.7-p.y*1.2+p.z)*.4*s+sin(T*.23+p.z*.3)*.2*s;p.z+=cos(T*.5-p.y*.8)*.22*s;}
     else if(k==3.){vec3 r=p-o.xyz;float td=T-s*1.6;
      if(s==0.){float c=pow(.5+.5*sin(T*1.3+o.w),3.);r.xz*=1.-.24*c;r.y*=1.+.18*c;p=o.xyz+r+jswim(o,T);}
      else{float c=pow(.5+.5*sin(td*1.3+o.w),3.);r.xz*=1.-.18*c;r.x+=sin(T*1.5-s*5.+o.w+r.z*9.)*.08*s;r.z+=cos(T*1.2-s*4.+o.w+r.x*9.)*.06*s;p=o.xyz+r+jswim(o,td);}}
     else if(k==7.){float sx=fishX(o),dir=sign(o.w);p.x+=dir*sx;p.y+=sin(T*.45+sx*.7+o.w)*.35;p.z+=cos(T*.3+o.w)*.5+sin(T*7.+s*5.+ph)*.015;p.y+=sin(T*1.1+ph)*.04;}
     else if(k==5.){float sp=.5+s;p+=vec3(sin(T*.23*sp+ph)*1.4,sin(T*.41*sp+ph*2.)*.5+mix(0.,mod(T*.12*sp+s*5.,3.)-1.5,sea),cos(T*.19*sp+ph)*1.);}
     return p;}
    float glow(float k,float s,vec4 o){
     if(k==6.)return .55+.8*pow(.5+.5*sin(T*.6+o.w),3.);
     if(k==2.)return 1.+2.*pow(max(0.,sin(s*5.-T*1.3+o.w*3.)),14.)*smoothstep(.1,.9,sin(T*.17+o.w*2.));
     if(k==3.)return .75+.6*pow(.5+.5*sin(T*1.3+o.w),3.);
     if(k==7.)return smoothstep(8.,6.,abs(fishX(o)))*(.8+.4*sin(T*2.+s*3.));
     return 1.;}
    void main(){float ph=d*40.;float m=smoothstep(0.,1.,clamp((U-d)/.5,0.,1.));
     float seaW=mix(Fr,1.-Fr,m);
     vec3 pA=anim(a,k.x,s.x,oa,ph,0.),pB=anim(b,k.y,s.y,ob,ph,1.);
     vec3 pf=Fr<.5?pA:pB,pt=Fr<.5?pB:pA;
     vec3 gA=qa*glow(k.x,s.x,oa),gB=qb*glow(k.y,s.y,ob);
     vec3 cf=Fr<.5?gA:gB,ct=Fr<.5?gB:gA;
     vec3 p=mix(pf,pt,m);p+=vec3(sin(ph+T),cos(ph*1.3+T),sin(ph*.7))*.5*sin(m*3.1416);
     p.x+=sin(T*.045)*.8;p.z+=sin(T*.031)*.6;float ry=sin(T*.06)*.4,cy=cos(ry),sy=sin(ry);p=vec3(p.x*cy-p.z*sy,p.y,p.x*sy+p.z*cy);float rx=.3,cx=cos(rx),sx=sin(rx);p=vec3(p.x,p.y*cx-p.z*sx,p.y*sx+p.z*cx);
     float z=p.z+7.;vec2 sc=(p.xy-vec2(0.,.75))/z*2.5;sc.x*=Rz.y/Rz.x;
     vec2 dm=(sc-Ms)*vec2(Rz.x/Rz.y,1.);float near=exp(-dot(dm,dm)*14.);sc+=normalize(dm+1e-4)*near*.035*vec2(Rz.y/Rz.x,1.);
     gl_Position=vec4(sc,0.,1.);
     vec3 col=mix(cf,ct,m)*(1.+near*.9);float fly=k.x==5.?1.:0.;
     float blink=pow(.5+.5*sin(T*1.6+ph*7.),6.)*1.6+.1;col*=mix(1.,mix(blink,.8,seaW),fly);
     float ang=atan(p.z,p.x)+p.y*.6+T*.2;vec3 ir=.5+.5*cos(6.2832*(ang*.12+vec3(0.,.33,.67)));
     float bl=max(0.,6.2-z)*.45;vb=clamp(bl,0.,1.);float far=mix(1.,.4,smoothstep(8.,13.5,z));
     float calm=mix(.22,1.,smoothstep(.12,.8,length((sc-vec2(0.,.32))*vec2(.8,1.7))));
     vc=col*(.85+.25*ir)*far*calm;va=(Gl>0.?(fly>0.?mix(.12,.05,seaW):.025):.55)/pow(1.+bl*3.,1.6);
     gl_PointSize=Sz*(fly>0.?mix(2.4,1.4,seaW):.8)*(1.+bl*3.)*(Gl>0.?6.:1.)/z*7.;}`;
    const fs=`precision mediump float;varying vec3 vc;varying float va,vb;void main(){float r=length(gl_PointCoord-.5);float a=mix(smoothstep(.5,.12,r)*.5+smoothstep(.22,0.,r)*.8,smoothstep(.5,0.,r),vb);gl_FragColor=vec4(vc*a*va,1.);}`;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    const at = (n, arr, sz) => { const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, 0, 0); };
    at('a', pa, 3); at('b', pb, 3); at('qa', ca, 3); at('qb', cb, 3); at('k', kd, 2); at('s', sp, 2); at('d', dl, 1); at('oa', oa, 4); at('ob', ob, 4);
    const u = (n) => gl.getUniformLocation(prog, n);
    U = { T: u('T'), U: u('U'), Sz: u('Sz'), Gl: u('Gl'), Rz: u('Rz'), Fr: u('Fr'), Ms: u('Ms'), N };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    t0 = performance.now() - 3000;
    // home shows and hides: the scene only draws while it can be seen
    new MutationObserver(wake).observe(document.getElementById('home'), { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', wake);
    addEventListener('resize', fit);
    // the pointer: things near it lean away and light up a little
    addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = 1 - (e.clientY / innerHeight) * 2; });
    document.addEventListener('pointerleave', () => { tx = ty = 9; });
    fit();
    return true;
  }
  // a big window draws at a lower resolution so the frame stays smooth; the points are soft, so it doesn't show
  function fit() {
    if (!canvas) return;
    const w = innerWidth, h = innerHeight;
    scale = Math.min(1, 2200 / Math.max(w, h)) * Math.min(1.5, devicePixelRatio);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  const seen = () => on && !document.hidden && !document.getElementById('home').hidden;
  function wake() {
    if (seen()) { if (!raf) raf = requestAnimationFrame(frame); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  const HOLD = 14, MORPH = 4.5;
  // Which scene shows: 'cycle' flows garden > sea > garden for ever; 'garden' or 'sea' holds one, and picking the
  // other flows into it once. cur is the scene on screen (0 garden, 1 sea), mFrom the time a picked morph began.
  let mode = 'cycle', cur = 0, mFrom = -1, cOff = 0, lastT = 0;
  function scene(m) {
    if (m === mode) return;
    if (!lastT && m !== 'cycle') return void ((mode = m), (cur = m === 'sea' ? 1 : 0)); // before the first frame: no flow
    if (mode === 'cycle') cur = cycNow().k;
    mode = m;
    if (m === 'cycle') cOff = lastT - cur * (HOLD + MORPH);
    else if ((m === 'sea' ? 1 : 0) !== cur && mFrom < 0) mFrom = lastT;
  }
  function cycNow() {
    const cyc = HOLD + MORPH, T = lastT - cOff, n = Math.floor(T / cyc), ph = T - n * cyc;
    return { fr: n % 2, u: ph < HOLD ? 0 : ((ph - HOLD) / MORPH) * 1.5, k: ph < HOLD ? n % 2 : (n + 1) % 2 };
  }
  function frame(now) {
    raf = 0;
    if (!seen()) return;
    const T = (now - t0) / 1000;
    lastT = T;
    let fr = cur, u = 0;
    if (mode === 'cycle') ({ fr, u } = cycNow());
    else if (mFrom >= 0) {
      const k = (T - mFrom) / MORPH;
      if (k >= 1) (cur = 1 - cur), (mFrom = -1), (fr = cur);
      else u = k * 1.5;
    }
    const w = canvas.width, h = canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.Rz, w, h);
    mx += (tx - mx) * .08; my += (ty - my) * .08;
    gl.uniform2f(U.Ms, mx, my);
    gl.uniform1f(U.T, T);
    gl.uniform1f(U.U, u);
    gl.uniform1f(U.Fr, fr);
    gl.uniform1f(U.Sz, (1.5 * h) / 700);
    gl.uniform1f(U.Gl, 1);
    gl.drawArrays(gl.POINTS, 0, U.N);
    gl.uniform1f(U.Gl, 0);
    gl.drawArrays(gl.POINTS, 0, U.N);
    raf = requestAnimationFrame(frame);
  }
  function set(flag) {
    flag = !!flag;
    if (flag === on) return;
    on = flag;
    document.body.classList.toggle('wild', on);
    if (on && !canvas && !init()) {
      on = false;
      document.body.classList.remove('wild');
      if (canvas) canvas.remove();
      canvas = null;
      return;
    }
    if (canvas) canvas.hidden = !on;
    wake();
  }
  return { set, scene };
})();
