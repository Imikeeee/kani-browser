// Wild: an optional ground for home (Look > Material > Wild). Scenes of light points drawn with WebGL behind home:
// a night garden, a deep sea, a coral reef, a night desert and northern lights. One is kept, or Always changing
// flows from one into the next. 120,000 points; it only runs while home shows.
// Two slots of points live on the graphics card: the scene showing and the one it flows into. A new scene is
// written into the free slot just before it is flowed into, so any number of scenes cost the same to draw.
const Wild = (() => {
  let tx = 9, ty = 9, mx = 9, my = 9;
  let canvas = null, gl = null, prog = null, U = null, on = false, raf = 0, t0 = 0, scale = 1;
  const N = 120000, NF = 1500;
  const ORDER = ['garden', 'sea', 'reef', 'desert', 'aurora'];
  const WATER = { sea: 1, reef: 1 };
  let seed = 5;
  const R=()=>(seed=(seed*16807)%2147483647)/2147483647;const G=()=>(R()+R()+R()+R()-2)/2;
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);const pick=a=>a[Math.floor(R()*a.length)];
  const gh=(x,z)=>-1.2+.15*Math.sin(x*1.3)*Math.cos(z*1.1);
  const spot=()=>{const z=-3+Math.pow(R(),.85)*8.5;return[(R()-.5)*8.6*(z+7)/7,z]};
  // somewhere in the sky: far back and high, wide enough to fill the top of the window
  const sky=(y0,y1)=>{const z=2+R()*3.5;return[(R()-.5)*1.6*(z+7)*.75,y0+R()*(y1-y0),z]};
  // Each scene: (point share 0..1) -> [position, colour, kind, s, [centre xyz, phase]]. Kinds tell the shader how
  // a point moves: 0 still, 1 sways (wind on land, current in water), 2 kelp, 3 jellyfish, 4 petal, 5 firefly,
  // 6 breathing light, 7 fish, 8 aurora, 9 star, 10 shooting star, 11 blown sand, 12 snow, 14 light shaft,
  // 15 chain creature (drawn along a moving curve), 16 anglerfish.
  const SCENES = {
    garden() {
      const FERN=[...Array(26)].map(()=>{const[x,z]=spot();return{x,z,a:R()*6.28,L:1.2+R()*.8}});
      const MUSH=[...Array(22)].map(()=>{const[x,z]=spot();return{x,z,H:.35+R()*.6,Rc:.2+R()*.25,c:pick([[.3,1.1,1.5],[.95,.4,1.6],[1.6,.65,.2],[.5,1.4,.7]])}});
      const FLOW=[...Array(32)].map(()=>{const[x,z]=spot();return{x,z,H:.5+R()*.8,lean:(R()-.5)*.5,c:pick([[1.5,.4,.85],[1.4,1.3,1.4],[1.6,.7,.25],[.8,.5,1.6]])}});
      return {fly:()=>{const pz=-3+R()*8.5;return[[(R()-.5)*8.6*(pz+7)/7,-1+R()*2.8,pz],[1.5,1.4,.35],5,R()]}, at(f){let u;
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
       const[x,z]=spot(),h=.15+R()*.5,t=R();return[[x+t*t*.1,gh(x,z)+t*h,z],mix([.05,.3,.15],[.3,.9,.45],t),1,t]}};
    },
    // the deep sea at night, lit only by what lives there: big see-through jellyfish with glowing rims and long
    // threads, sea pens on the floor with light running up them, a long chain creature curling across the back,
    // an anglerfish's lure bobbing low in the dark, small fish, and marine snow drifting down through it all
    sea() {
      const PEN=[...Array(22)].map(()=>{const[x,z]=spot();return{x,z,H:.35+Math.pow(R(),1.6)*1.1,c:pick([[.3,1.1,1.6],[.5,.7,1.7],[.9,.5,1.7],[.3,1.5,1.2],[1.6,.7,.25]])}});
      // floor life: glowing clumps of mixed size, some warm amber (sea urchins, brittle stars, little corals)
      const CLUMP=[...Array(34)].map(()=>{const[x,z]=spot();return{x,z,r:.08+Math.pow(R(),1.5)*.34,c:pick([[.4,1.4,1.7],[1.2,.5,1.7],[.5,1.6,1.],[1.7,.75,.25],[1.6,.5,.3],[.6,.9,1.8]]),spiky:R()<.5}});
      const SCH=[[.1,.6,1],[.9,2.,-1],[-.5,.2,1],[.6,3.2,-1],[1.4,1.2,1]].map(([y,z,d])=>({y,z,d}));
      // jellyfish: x, y, z, bell size, colour; one big and near (soft, out of focus), the rest kept off the headline
      const JEL=[[-3.4,.5,-.4,.6,[.45,.9,1.8]],[3.5,.6,.6,.68,[.9,.55,1.8]],[-4.4,1.6,3.4,.48,[.4,1.3,1.7]],[5.,1.4,3.9,.52,[.45,.9,1.8]],[-6.,.9,3.6,.44,[1.2,.5,1.6]],[2.3,-.75,-2.6,.42,[.5,1.4,1.6]]];
      const AN=[-2.3,-.55,.4,4.1];
      return {fly:()=>{const pz=-3+R()*8.5;return[[(R()-.5)*8.6*(pz+7)/7,-1+R()*2.8,pz],mix([.3,.8,1.5],[.6,1.2,1.6],R()),5,R()]}, at(f){let u;
       // floor: dark silt with glowing specks
       if(f<.17){const[x,z]=spot();return[[x,gh(x,z)+Math.abs(G())*.05,z],R()<.08?pick([[.4,1.2,1.6],[1.5,.7,.3],[.9,.5,1.5]]):mix([.05,.14,.22],[.16,.34,.48],R()),0,0]}
       // far haze: a faint blue glow low in the back, so the scene has depth behind the creatures
       if(f<.2){const x=(R()-.5)*18,z=5+R()*2.5;return[[x,-1.1+Math.pow(R(),2)*1.6,z],[.08,.2,.4],0,0]}
       // marine snow, falling slowly through everything, some of it in little clumps
       if(f<.26){const[x,z]=spot(),cl=R()<.3;return[[x+(cl?G()*.03:0),0,z],[.45,.55,.75].map(v=>v*(.6+R()*.9)),12,cl?Math.floor(R()*40)/40:R()]}
       // small fish: silver-blue glints in loose schools
       if(f<.31){const si=Math.floor(R()*SCH.length),S=SCH[si],fi=Math.floor(R()*22),hs=(fi*.618)%1,hs2=(fi*.377)%1;
        const fx=(hs-.5)*.9,fy=(hs2-.5)*.28+Math.sin(fi)*.04,fz=(((fi*.29)%1)-.5)*.5,l=R(),w=.018*Math.sin(l*3.14)*(1.2-l);const a=R()*6.28;
        return[[fx+S.d*(l-.5)*.09,S.y+fy+Math.sin(a)*w,S.z+fz+Math.cos(a)*w],l>.75?[1.6,1.8,1.9]:mix([.3,1.,1.6],[.7,1.4,1.8],l),7,l,[0,S.y,S.z,(si+1)*S.d]]}
       // sea pens: thin stalk, feathery branches angled up, see-through
       if(f<.42){const pi=Math.floor(R()*PEN.length),P=PEN[pi],t=R(),base=gh(P.x,P.z),O=[P.x,0,P.z,pi*1.9];
        const cx=P.x+t*t*.15,y=base+t*P.H;u=R();
        if(u<.35||t<.3)return[[cx+G()*.006,y,P.z],mix([.1,.2,.35],P.c.map(v=>v*.7),t),2,t*.7,O];
        const side=R()<.5?-1:1,br=Math.floor(t*14)/14,q=R(),L=.16*Math.sin(br*3.14)*P.H;
        return[[cx+side*q*L,base+br*P.H+q*L*.9,P.z+G()*.01],q>.92?[1.6,1.6,1.7]:mix(P.c.map(v=>v*.25),P.c,q*.6+t*.4),2,t*.7,O]}
       // floor clumps
       if(f<.52){const C=CLUMP[Math.floor(R()*CLUMP.length)],base=gh(C.x,C.z),a=R()*6.28,v=Math.acos(R());
        if(C.spiky&&R()<.6){const t=R(),b=Math.floor(R()*9)*.698;return[[C.x+Math.cos(b)*t*C.r*1.4,base+.02+t*C.r*.25,C.z+Math.sin(b)*t*C.r*1.4],mix(C.c,C.c.map(x=>x*.3),t),1,t*.2]}
        return[[C.x+Math.cos(a)*Math.sin(v)*C.r,base+Math.cos(v)*C.r*.7,C.z+Math.sin(a)*Math.sin(v)*C.r],Math.sin(a*7+v*9)>.4?C.c:C.c.map(x=>x*.35),6,.2,[C.x,base,C.z,C.x*2.3]]}
       // jellyfish: see-through bell with a bright rim, a soft ring inside, frilly arms, long threads that stop at the floor
       if(f<.77){const ji=Math.floor(R()*JEL.length),J=JEL[ji],B=J[3],C=J[4],O=[J[0],J[1],J[2],ji*2.1],floor=J[1]-gh(J[0],J[2])-.15;u=R();
        if(u<.45){const a=R()*6.28,v=Math.pow(R(),.5)*1.45,rim=v>1.33,rib=Math.abs(Math.sin(a*8))>.95;
         const col=rim?[1.7,1.8,1.9]:rib?C.map(q=>q*.7):C.map(q=>q*.22);return[[J[0]+Math.cos(a)*Math.sin(v)*B,J[1]+Math.cos(v)*B*.62,J[2]+Math.sin(a)*Math.sin(v)*B],col,3,0,O]}
        if(u<.5){const a=R()*6.28,r=B*(.3+G()*.03);return[[J[0]+Math.cos(a)*r,J[1]+B*.3,J[2]+Math.sin(a)*r],C.map(q=>q*.6),3,0,O]}
        if(u<.66){const k=Math.floor(R()*4),a=k*1.571+G()*.1,t=R(),L=Math.min(B*2.,floor),r=B*.1+Math.sin(t*9+k)*B*.14;return[[J[0]+Math.cos(a+t*2)*r,J[1]-t*L,J[2]+Math.sin(a+t*2)*r],mix(C,C.map(q=>q*.3),t),3,t*.8,O]}
        const k=Math.floor(R()*16),a=k*.3927,L=Math.min(B*(2.2+((k*7)%5)*.6),floor),t=Math.pow(R(),.9),tip=t>.95;
        return[[J[0]+Math.cos(a)*B*.92,J[1]-t*L,J[2]+Math.sin(a)*B*.92],tip?[1.4,1.5,1.7]:mix(C.map(q=>q*.8),C.map(q=>q*.08),t),3,t*1.4,O]}
       // the chain creature: a string of separate glowing bells, smaller toward the tail, each with short threads
       if(f<.9){u=R();if(u<.22){const s=R();return[[G()*.008,G()*.008,0],mix([1.2,1.6,1.9],[.5,.7,1.6],s),15,s,[0,0,0,1.3]]}
        if(u<.27){const a=R()*6.28,v=Math.acos(2*R()-1),r=Math.pow(R(),.5)*.11;return[[Math.cos(a)*Math.sin(v)*r-.06,Math.cos(v)*r,Math.sin(a)*Math.sin(v)*r],[1.9,1.8,1.6],15,0,[0,0,0,1.3]]}
        const b=1+Math.floor(R()*30),s=b/31,size=.15*(1-s*.6),a=R()*6.28,v=Math.acos(2*R()-1);u=R();
        const col=mix([.3,1.1,1.8],[1.1,.6,1.8],s);
        if(u<.7)return[[Math.cos(a)*Math.sin(v)*size,Math.cos(v)*size*.8,Math.sin(a)*Math.sin(v)*size],Math.abs(Math.cos(v))>.7?col:col.map(q=>q*.35),15,s,[0,0,0,1.3]];
        if(u<.92){const t=R();return[[Math.cos(a)*size*.4,-size-t*.3*(1-s*.5),0],col.map(q=>q*(.5-t*.4)),15,s,[0,0,0,1.3]]}
        const t=R();return[[0,0,0].map((_,i)=>i===0?(t-.5)*.6/36*13:0),[.15,.3,.6],15,s+(t-.5)/36,[0,0,0,1.3]]}
       // the anglerfish: a dark heavy body with a big jaw and tail, teeth and belly lit warm by its lure
       if(R()<.06){const a=R()*6.28,b=Math.acos(2*R()-1),r=.06+Math.pow(R(),2)*.35;return[[.42+Math.cos(a)*Math.sin(b)*r,.36+Math.cos(b)*r,Math.sin(a)*Math.sin(b)*r],[.5,.28,.08].map(v=>v*(1-r*2.4)),16,1,AN]}
       if(R()<.18){const a=R()*6.28,r=Math.pow(R(),.5)*.05;return[[.42+Math.cos(a)*r,.36+Math.sin(a)*r,Math.sin(a*2)*r],[2.4,1.3,.4],16,1,AN]}
       u=R();if(u<.08){const t=R();return[[.1+t*.32,.2+Math.sin(t*2.6)*.18,0],[.35,.25,.2],16,0,AN]}
       if(u<.18){const t=R(),up=R()<.5;const x=.28+t*.12,y=up?.02-t*.02:-.12+t*.04;return[[x,y+(Math.floor(t*8)%2?.035:0)*(up?-1:1),G()*.08],[1.6,1.2,.8],16,0,AN]}
       if(u<.32){const t=R(),w=t*.22*(R()-.5);return[[-.42-t*.22,w+Math.sin(t*3)*.03,G()*.03],[.12,.14,.25],16,0,AN]}
       const x=(R()-.5)*.84,hh=.22*Math.sqrt(Math.max(0,1-Math.pow(x/.42,2)))*(x>0?1.2:.8),a=R()*6.28,y=Math.sin(a)*hh-(x>.15?.06:0),z=Math.cos(a)*hh*.6;
       const warm=Math.max(0,(x-.05)/.37)*(y>0?1:.5),rim=Math.abs(Math.cos(a))<.25;return[[x,y,z],rim?mix([.55,.35,1.],[1.4,.8,.4],warm):mix([.12,.07,.22],[.9,.5,.2],warm*warm*.8),16,0,AN]}};
    },
    // a shallow reef at night: branching coral, round brain coral, anemones, fans, bright fish, light from above
    reef() {
      const COR=[...Array(20)].map(()=>{const[x,z]=spot();return{x,z,H:.5+R()*.7,n:4+Math.floor(R()*4),a0:R()*6.28,c:pick([[1.6,.45,.3],[1.5,.3,.9],[.35,1.2,1.6],[1.6,1.15,.3],[.7,1.5,.5]])}});
      const DOME=[...Array(14)].map(()=>{const[x,z]=spot();return{x,z,r:.18+R()*.3,c:pick([[1.4,.9,.4],[.6,1.3,1.],[1.2,.5,1.2]])}});
      const ANEM=[...Array(12)].map(()=>{const[x,z]=spot();return{x,z,c:pick([[1.6,.6,.2],[1.5,.3,.7],[.5,1.4,.8]])}});
      const FAN=[...Array(7)].map(()=>{const[x,z]=spot();return{x,z,a:R()*3.14,S:.6+R()*.6,c:pick([[1.5,.4,.8],[1.6,.7,.25]])}});
      const SCH=[[-.3,.8,1],[.6,2.2,-1],[1.4,3.8,1],[-.6,-.6,-1],[2.2,2.8,1],[.2,4.6,-1]].map(([y,z,d])=>({y,z,d,c:pick([[1.6,.9,.2],[.3,1.,1.7],[1.6,.4,.5],[.9,1.6,.6]])}));
      const SH=[...Array(8)].map(()=>({x:(R()-.5)*9,z:-1+R()*6}));
      return {fly:()=>{const pz=-3+R()*8.5;return[[(R()-.5)*8.6*(pz+7)/7,-1+R()*3.2,pz],[1.,.9,1.5],5,R()]}, at(f){
       if(f<.2){const[x,z]=spot();return[[x,gh(x,z)+Math.abs(G())*.04,z],R()<.05?[1.2,1.1,.9]:mix([.12,.1,.16],[.3,.26,.34],R()),0,0]}
       if(f<.26){const si=Math.floor(R()*SH.length),S=SH[si],t=R();return[[S.x+t*1.6+G()*.12,6-t*7.2,S.z+G()*.12],[.3,.45,.65],14,t,[0,0,0,si*1.3]]}
       if(f<.5){const C=COR[Math.floor(R()*COR.length)],base=gh(C.x,C.z),b=Math.floor(R()*C.n),a=C.a0+b*6.28/C.n,t=Math.pow(R(),.8);
        const sp=.35*(1-Math.exp(-t*1.6)),fork=t>.55&&R()<.5?(R()<.5?-.35:.35):0;
        const x=C.x+Math.cos(a+fork*t)*sp*C.H,z=C.z+Math.sin(a+fork*t)*sp*C.H,y=base+t*C.H;
        return[[x+G()*.012,y,z+G()*.012],mix(C.c.map(v=>v*.35),t>.9?[1.6,1.5,1.4]:C.c,t),1,t*.6]}
       if(f<.62){const di=Math.floor(R()*DOME.length),D=DOME[di],base=gh(D.x,D.z),a=R()*6.28,v=Math.acos(R());
        const groove=Math.sin(a*9+v*14)>.55;return[[D.x+Math.cos(a)*Math.sin(v)*D.r,base+Math.cos(v)*D.r*.8,D.z+Math.sin(a)*Math.sin(v)*D.r],groove?D.c:D.c.map(x=>x*.3),6,.2,[D.x,base,D.z,di*1.9]]}
       if(f<.74){const A=ANEM[Math.floor(R()*ANEM.length)],base=gh(A.x,A.z),a=R()*6.28,t=R(),L=.4;
        const out=.12+t*L*.7;return[[A.x+Math.cos(a)*out,base+.1+Math.sin(t*1.6)*L,A.z+Math.sin(a)*out],mix([.6,.25,.4],A.c,t),1,t+.3]}
       if(f<.88){const si=Math.floor(R()*SCH.length),S=SCH[si],b=R(),fx=G()*.55,fy=G()*.18,fz=G()*.35;return[[fx+S.d*b*.07,S.y+fy,S.z+fz],mix(S.c.map(v=>v*.5),S.c,b),7,b,[0,S.y,S.z,(si+1)*S.d]]}
       const Fa=FAN[Math.floor(R()*FAN.length)],base=gh(Fa.x,Fa.z);const ang=(R()-.5)*2.4,r=Math.pow(R(),.6)*Fa.S;
       const br=Math.abs(Math.sin(ang*14+r*9))<.25||R()<.3;const lx=Math.sin(ang)*r,ly=Math.cos(ang)*r;
       return[[Fa.x+Math.cos(Fa.a)*lx,base+ly,Fa.z+Math.sin(Fa.a)*lx],br?Fa.c:Fa.c.map(v=>v*.2),1,r*.5]}};
    },
    // moonlit dunes: cacti, sand blowing off the crests, a big moon, a sky of stars and the odd shooting star
    desert() {
      const dh=(x,z)=>-1.3+.3*Math.sin(x*.55+z*.35+1)+.14*Math.sin(x*1.4-z*.8);
      const CAC=[...Array(13)].map(()=>{const[x,z]=spot();return{x,z,H:.6+R()*.8,arms:[...Array(1+Math.floor(R()*2.2))].map(()=>({h:.3+R()*.35,s:R()<.5?-1:1,L:.25+R()*.25})),bloom:R()<.5}});
      const MOON=[3.3,4.7,2];
      return {fly:()=>{const p=sky(1.8,7.5);return[p,mix([1.6,1.6,2.1],[2.1,1.8,1.4],R()),9,R()]}, at(f){
       if(f<.42){const[x,z]=spot(),y=dh(x,z);const lit=.5+.5*Math.cos(x*.55+z*.35+1),rip=Math.sin(x*9+z*3+Math.sin(z*2)*2)>.8;
        return[[x,y+Math.abs(G())*.02,z],mix([.12,.1,.2],rip?[.75,.62,.7]:[.5,.4,.5],lit*.8+R()*.2),0,0]}
       if(f<.56){const C=CAC[Math.floor(R()*CAC.length)],base=dh(C.x,C.z),a=R()*6.28;let x,y,z=C.z+Math.sin(a)*.06;
        if(R()<.62){x=C.x+Math.cos(a)*.07;y=base+R()*C.H}
        else{const A=pick(C.arms),t=R();const out=Math.min(t*2,1)*A.L,up=Math.max(0,t*2-1)*A.L*1.2;x=C.x+A.s*out+Math.cos(a)*.05;y=base+A.h*C.H+up;z=C.z+Math.sin(a)*.05}
        if(C.bloom&&y>base+C.H-.03)return[[x,y+.03,z],[1.6,.5,.9],6,.5,[C.x,base+C.H,C.z,C.x*3]];
        return[[x,y,z],mix([.06,.2,.14],[.25,.6,.4],Math.cos(a)*.5+.5),0,0]}
       if(f<.64){const r=Math.sqrt(R()),a=R()*6.28;if(r<.82){const dx=Math.cos(a)*r,dy=Math.sin(a)*r,cr=Math.sin(dx*7+1)*Math.sin(dy*6)>.45;
         return[[MOON[0]+dx*.9,MOON[1]+dy*.9,MOON[2]],cr?[2.6,2.6,2.8]:[4.,3.8,3.4],0,0]}
        const rr=.75+Math.pow(R(),2)*1.1;return[[MOON[0]+Math.cos(a)*rr,MOON[1]+Math.sin(a)*rr,MOON[2]+.1],[.5,.5,.65].map(v=>v*(1.9-rr)),0,0]}
       if(f<.86){const p=sky(1.8,7.5);return[p,mix([1.4,1.5,2.2],[2.2,1.9,1.5],R()),9,R()]}
       if(f<.88){const si=Math.floor(R()*4),t=R();return[[0,0,0],[1.6,1.5,1.4],10,t,[3+si*1.7,8+si*.4,4+si*.6,si]]}
       const[x,z]=spot();return[[x,dh(x,z)+R()*.12,z],[.55,.45,.45],11,R()]}};
    },
    // snowy pines under the northern lights, stars behind and snow falling
    aurora() {
      const PINE=[...Array(30)].map(()=>{const[x,z]=spot();return{x,z,H:1+R()*1.3}});
      const CUR=[[1.5,0],[2.6,2.1],[3.8,4.3]];
      return {fly:()=>{const[x,z]=spot();return[[x,0,z],[.85,.9,1.1],12,R()]}, at(f){
       if(f<.32){const[x,z]=spot();return[[x,gh(x,z)+Math.abs(G())*.03,z],R()<.04?[1.4,1.5,1.7]:mix([.18,.22,.36],[.45,.52,.72],R()),0,0]}
       if(f<.62){const P=PINE[Math.floor(R()*PINE.length)],base=gh(P.x,P.z),t=R(),a=R()*6.28;
        if(t<.06)return[[P.x+Math.cos(a)*.04,base+t*P.H,P.z+Math.sin(a)*.04],[.2,.12,.1],0,0];
        const tier=(t*6)%1,r=(1-t)*.42*(.45+.55*tier),snow=tier>.82&&R()<.7;
        return[[P.x+Math.cos(a)*r,base+t*P.H-tier*.08,P.z+Math.sin(a)*r],snow?[1.1,1.25,1.6]:mix([.06,.3,.26],[.18,.65,.52],R()),1,t*.35]}
       if(f<.88){const[cz,ci]=pick(CUR),uu=R(),x=(uu-.5)*16,z=cz+Math.sin(uu*5+ci)*1.2,base=4.2+.4*Math.sin(uu*4+ci*2),v=Math.pow(R(),1.6),hh=2.2+Math.sin(uu*7+ci)*.6;
        const c=mix([.4,2.4,1.],v>.5?[1.7,.45,2.]:[.45,2.,1.5],Math.min(1,v*1.6)).map(q=>q*(1-v*.7));
        return[[x,base+v*hh,z],c,8,uu,[0,0,0,ci]]}
       const p=sky(1.8,7.5);return[p,mix([1.3,1.4,2.1],[2.1,2.1,2.2],R()),9,R()]}};
    },
  };
  const built = {};
  function build(name) {
    if (built[name]) return built[name];
    seed = 5 + ORDER.indexOf(name) * 7919;
    const sc = SCENES[name]();
    const p = new Float32Array(N * 3), c = new Float32Array(N * 3), k = new Float32Array(N), s = new Float32Array(N), o = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const A = i >= N - NF ? sc.fly() : sc.at(i / (N - NF));
      p.set(A[0], i * 3); c.set(A[1], i * 3); k[i] = A[2]; s[i] = A[3]; if (A[4]) o.set(A[4], i * 4);
    }
    return (built[name] = { p, c, k, s, o });
  }
  let BUF = null; // per slot: the buffers its scene is written into
  const slotScene = ['', ''];
  function load(slot, name) {
    const d = build(name);
    for (const [key, arr] of [['p', d.p], ['c', d.c], ['k', d.k], ['s', d.s], ['o', d.o]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, BUF[slot][key]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr);
    }
    slotScene[slot] = name;
  }
  function init() {
    canvas = document.createElement('canvas');
    canvas.id = 'wild';
    document.body.prepend(canvas);
    gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return false;
    const vs=`attribute vec3 a,b,qa,qb;attribute float ka,kb,sa,sb,d;attribute vec4 oa,ob;uniform float T,U,Sz,Gl,Fr,WA,WB;uniform vec2 Rz,Ms;varying vec3 vc;varying float va,vb;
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
      else{float c=pow(.5+.5*sin(td*1.3+o.w),3.);r.xz*=1.-.18*c;r.x+=sin(T*1.5-s*5.+o.w+r.z*9.)*.14*s;r.z+=cos(T*1.2-s*4.+o.w+r.x*9.)*.1*s;p=o.xyz+r+jswim(o,td);}}
     else if(k==7.){float sx=fishX(o),dir=sign(o.w);p.x+=dir*sx;p.y+=sin(T*.45+sx*.7+o.w)*.35;p.z+=cos(T*.3+o.w)*.5+sin(T*7.+s*5.+ph)*.015;p.y+=sin(T*1.1+ph)*.04;}
     else if(k==5.){float sp=.5+s;p+=vec3(sin(T*.23*sp+ph)*1.4,sin(T*.41*sp+ph*2.)*.5+mix(0.,mod(T*.12*sp+s*5.,3.)-1.5,sea),cos(T*.19*sp+ph)*1.);}
     else if(k==8.){p.x+=sin(T*.25+p.y*.6+o.w)*.35;p.z+=sin(T*.18+p.x*.4+o.w)*.6;p.y+=sin(T*.5+p.x*1.2)*.1;}
     else if(k==10.){float q=fract(T/11.+o.w*.29);p=o.xyz+vec3(-1.,-.45,0.)*(q*10.-s*.9);}
     else if(k==11.){p.x=mod(p.x+T*.35*(.4+s)+8.,16.)-8.;p.y+=abs(sin(T*1.5+ph))*.05;}
     else if(k==12.){p.y=6.5-mod(T*.16*(.6+s)+s*37.,8.);p.x+=sin(T*.6+ph)*.2;}
     else if(k==14.){p.x+=sin(T*.2+o.w)*.4*s;}
     else if(k==15.){float u=s,w=T*.05+o.w;vec3 c=vec3(-7.+u*13.+sin(w)*1.2,.15+sin(u*7.+T*.25+o.w)*.55+u*.2,4.4+sin(u*5.-T*.12)*1.5);p=c+p;}
     else if(k==16.){p=o.xyz+p+vec3(sin(T*.06+o.w)*1.6,sin(T*.5)*.06,cos(T*.05+o.w)*.5);if(s>.5)p.y+=sin(T*1.7)*.035;}
     return p;}
    float glow(float k,float s,vec4 o){
     if(k==6.)return .55+.8*pow(.5+.5*sin(T*.6+o.w),3.);
     if(k==2.)return 1.+2.*pow(max(0.,sin(s*5.-T*1.3+o.w*3.)),14.)*smoothstep(.1,.9,sin(T*.17+o.w*2.));
     if(k==3.)return .75+.6*pow(.5+.5*sin(T*1.3+o.w),3.);
     if(k==7.)return smoothstep(8.,6.,abs(fishX(o)))*(.8+.4*sin(T*2.+s*3.));
     if(k==8.)return .55+1.3*pow(.5+.5*sin(s*22.-T*.6+o.w),3.)*(.6+.4*sin(T*.21+s*7.+o.w));
     if(k==9.)return .5+1.3*pow(.5+.5*sin(T*(.7+s*1.6)+s*60.),5.);
     if(k==10.){float q=fract(T/11.+o.w*.29);return (1.-s)*smoothstep(0.,.01,q)*smoothstep(.12,.06,q)*3.;}
     if(k==14.)return (.25+.75*pow(.5+.5*sin(T*.35+o.w*2.),2.))*(1.-s*.6);
     if(k==15.)return .5+2.2*pow(max(0.,sin(s*14.-T*1.4)),8.);
     if(k==16.)return s>.5?1.+1.2*pow(.5+.5*sin(T*.9),4.)*(.7+.3*sin(T*7.3)):.7;
     return 1.;}
    void main(){float ph=d*40.;float m=smoothstep(0.,1.,clamp((U-d)/.5,0.,1.));
     float wf=Fr<.5?WA:WB,wt=Fr<.5?WB:WA;float seaW=mix(wf,wt,m);
     vec3 pA=anim(a,ka,sa,oa,ph,WA),pB=anim(b,kb,sb,ob,ph,WB);
     vec3 pf=Fr<.5?pA:pB,pt=Fr<.5?pB:pA;
     vec3 gA=qa*glow(ka,sa,oa),gB=qb*glow(kb,sb,ob);
     vec3 cf=Fr<.5?gA:gB,ct=Fr<.5?gB:gA;
     vec3 p=mix(pf,pt,m);p+=vec3(sin(ph+T),cos(ph*1.3+T),sin(ph*.7))*.5*sin(m*3.1416);
     p.x+=sin(T*.045)*.8;p.z+=sin(T*.031)*.6;float ry=sin(T*.06)*.4,cy=cos(ry),sy=sin(ry);p=vec3(p.x*cy-p.z*sy,p.y,p.x*sy+p.z*cy);float rx=.3,cx=cos(rx),sx=sin(rx);p=vec3(p.x,p.y*cx-p.z*sx,p.y*sx+p.z*cx);
     float z=p.z+7.;vec2 sc=(p.xy-vec2(0.,.75))/z*2.5;sc.x*=Rz.y/Rz.x;
     vec2 dm=(sc-Ms)*vec2(Rz.x/Rz.y,1.);float near=exp(-dot(dm,dm)*14.);sc+=normalize(dm+1e-4)*near*.035*vec2(Rz.y/Rz.x,1.);
     gl_Position=vec4(sc,0.,1.);
     vec3 col=mix(cf,ct,m)*(1.+near*.9);float fly=(Fr<.5?ka:kb)==5.?1.:0.;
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
    const at = (n, size) => { const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, N * size * 4, gl.DYNAMIC_DRAW); const l = gl.getAttribLocation(prog, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); } return bf; };
    BUF = [
      { p: at('a', 3), c: at('qa', 3), k: at('ka', 1), s: at('sa', 1), o: at('oa', 4) },
      { p: at('b', 3), c: at('qb', 3), k: at('kb', 1), s: at('sb', 1), o: at('ob', 4) },
    ];
    seed = 99;
    const dl = new Float32Array(N);
    for (let i = 0; i < N; i++) dl[i] = R() * .5;
    gl.bindBuffer(gl.ARRAY_BUFFER, at('d', 1));
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dl);
    const first = mode === 'cycle' ? ORDER[0] : mode;
    load(0, first);
    load(1, next(first));
    const u = (n) => gl.getUniformLocation(prog, n);
    U = { T: u('T'), U: u('U'), Sz: u('Sz'), Gl: u('Gl'), Rz: u('Rz'), Fr: u('Fr'), Ms: u('Ms'), WA: u('WA'), WB: u('WB') };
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
    // Off home the scene is hidden, so no frozen frame of it shows around a website or behind the tabs.
    if (canvas) canvas.hidden = !on || document.getElementById('home').hidden;
    if (seen()) { if (!raf) raf = requestAnimationFrame(frame); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  const HOLD = 16, MORPH = 4.5;
  const next = (name) => ORDER[(ORDER.indexOf(name) + 1) % ORDER.length];
  // mode: 'cycle' flows through every scene in turn; a scene name holds that one (picking it flows into it once).
  // cur is the slot on screen; mFrom the time a flow began, -1 when none.
  let mode = 'cycle', cur = 0, mFrom = -1, holdFrom = 0, lastT = 0;
  function flowTo(name) {
    if (name === slotScene[cur]) return;
    if (slotScene[1 - cur] !== name) load(1 - cur, name);
    mFrom = lastT;
  }
  function scene(m) {
    if (!SCENES[m] && m !== 'cycle') m = 'cycle';
    mode = m;
    if (!gl || !BUF) return; // init picks the first scene from mode
    if (!lastT && m !== 'cycle' && mFrom < 0) load(cur, m); // before the first frame: no flow
    holdFrom = lastT;
  }
  function frame(now) {
    raf = 0;
    if (!seen()) return;
    const T = (now - t0) / 1000;
    if (!lastT) holdFrom = T;
    lastT = T;
    let u = 0;
    if (mFrom >= 0) {
      const k = (T - mFrom) / MORPH;
      if (k >= 1) (cur = 1 - cur), (mFrom = -1), (holdFrom = T);
      else u = k * 1.5;
    }
    if (mFrom < 0) {
      if (mode === 'cycle') { if (T - holdFrom > HOLD) flowTo(next(slotScene[cur])); }
      else if (mode !== slotScene[cur]) flowTo(mode);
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
    gl.uniform1f(U.Fr, cur);
    gl.uniform1f(U.WA, WATER[slotScene[0]] || 0);
    gl.uniform1f(U.WB, WATER[slotScene[1]] || 0);
    gl.uniform1f(U.Sz, (1.5 * h) / 700);
    gl.uniform1f(U.Gl, 1);
    gl.drawArrays(gl.POINTS, 0, N);
    gl.uniform1f(U.Gl, 0);
    gl.drawArrays(gl.POINTS, 0, N);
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
