import * as THREE from 'three';
import './style.css';
var POL=null,JAIL=null,HUG=null,KIDS=[];
{
const $=id=>document.getElementById(id);
const PI=Math.PI;
THREE.ColorManagement.legacyMode=false;
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const SKY=0xcfe6f7,INDOOR=0x1e1d22;
scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,60,170);
const camera=new THREE.PerspectiveCamera(58,1,0.1,700);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

/* ciel dégradé + environnement pour les reflets */
function skyMesh(){
  const g=new THREE.SphereGeometry(320,32,16),p=g.attributes.position,col=[];
  const top=new THREE.Color(0x3d86d8),hor=new THREE.Color(0xd8ecfb),gnd=new THREE.Color(0x8ea27a),c=new THREE.Color();
  for(let i=0;i<p.count;i++){const y=p.getY(i)/320;if(y>0)c.copy(hor).lerp(top,Math.pow(y,0.6));else c.copy(hor).lerp(gnd,Math.min(1,-y*6));col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  return new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));
}
const sky=skyMesh();sky.renderOrder=-1;scene.add(sky);
{
  const es=new THREE.Scene();es.add(skyMesh());
  const s=new THREE.Mesh(new THREE.SphereGeometry(18,16,8),new THREE.MeshBasicMaterial({color:0xfff2d0}));s.material.color.multiplyScalar(6);s.position.set(150,220,100);es.add(s);
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,0.03).texture;
}
scene.add(new THREE.HemisphereLight(0xdfefff,0x5d6b48,0.35));
const sun=new THREE.DirectionalLight(0xfff0d8,2.4);
sun.position.set(30,50,20);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,far:160});
scene.add(sun,sun.target);

/* ---------- textures procédurales ---------- */
const rgb=(c,f=1)=>`rgb(${Math.min(255,((c>>16)&255)*f)|0},${Math.min(255,((c>>8)&255)*f)|0},${Math.min(255,(c&255)*f)|0})`;
function tex(draw,S=256){const cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d');draw(g,S);const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t}
function speck(g,S,n,a,light){for(let i=0;i<n;i++){g.fillStyle=light?`rgba(255,255,255,${Math.random()*a})`:`rgba(0,0,0,${Math.random()*a})`;g.fillRect(Math.random()*S,Math.random()*S,1+Math.random()*2,1+Math.random()*2)}}
const TX={},MT={};
const once=(k,f)=>TX[k]||(TX[k]=f());
const T={
  siding:c=>once('sd'+c,()=>tex((g,S)=>{for(let y=0;y<S;y+=32){const gr=g.createLinearGradient(0,y,0,y+32);gr.addColorStop(0,rgb(c,1.1));gr.addColorStop(1,rgb(c,0.85));g.fillStyle=gr;g.fillRect(0,y,S,32);g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,y+30,S,2)}speck(g,S,1800,0.06)})),
  brick:c=>once('bk'+c,()=>tex((g,S)=>{g.fillStyle='#b9b2a6';g.fillRect(0,0,S,S);for(let r=0;r<16;r++)for(let k=-1;k<6;k++){const f=0.8+Math.random()*0.35;g.fillStyle=rgb(c,f);g.fillRect(k*48+(r%2)*24+2,r*16+2,44,12)}speck(g,S,2500,0.12)})),
  shingle:c=>once('sh'+c,()=>tex((g,S)=>{for(let r=0;r<8;r++)for(let k=-1;k<9;k++){g.fillStyle=rgb(c,0.75+Math.random()*0.45);g.fillRect(k*32+(r%2)*16,r*32,31,30);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(k*32+(r%2)*16,r*32+28,32,4)}speck(g,S,3000,0.15,true)})),
  stone:()=>once('st',()=>tex((g,S)=>{g.fillStyle='#d8d4cb';g.fillRect(0,0,S,S);for(let r=0;r<4;r++)for(let k=-1;k<3;k++){g.fillStyle=rgb(0xd8d4cb,0.9+Math.random()*0.15);g.fillRect(k*128+(r%2)*64+2,r*64+2,124,60)}speck(g,S,4000,0.08)})),
  asphalt:()=>once('as',()=>{const t=tex((g,S)=>{g.fillStyle='#41444a';g.fillRect(0,0,S,S);speck(g,S,9000,0.25);speck(g,S,5000,0.08,true)});t.repeat.set(2,40);return t}),
  concrete:()=>once('cc',()=>tex((g,S)=>{g.fillStyle='#cbc7bf';g.fillRect(0,0,S,S);speck(g,S,6000,0.08);speck(g,S,3000,0.1,true);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,0,S,3);g.fillRect(0,0,3,S)})),
  grass:()=>once('gr',()=>{const t=tex((g,S)=>{g.fillStyle='#5d9a3c';g.fillRect(0,0,S,S);for(let i=0;i<5000;i++){g.fillStyle=`hsl(${85+Math.random()*30},${40+Math.random()*25}%,${25+Math.random()*25}%)`;g.fillRect(Math.random()*S,Math.random()*S,1.5,3+Math.random()*3)}});t.repeat.set(60,60);return t}),
  wood:c=>once('wd'+c,()=>tex((g,S)=>{for(let y=0;y<S;y+=32){g.fillStyle=rgb(c,0.8+Math.random()*0.35);g.fillRect(0,y,S,32);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,y+31,S,1);g.fillRect(Math.random()*S,y,1,32);for(let k=0;k<6;k++){g.fillStyle='rgba(60,30,10,.12)';g.fillRect(0,y+Math.random()*32,S,1)}}})),
  paint:c=>once('pt'+c,()=>tex((g,S)=>{g.fillStyle=rgb(c);g.fillRect(0,0,S,S);speck(g,S,2000,0.04)})),
  tile:(a,b)=>once('tl'+a+b,()=>tex((g,S)=>{g.fillStyle=a;g.fillRect(0,0,S,S);g.fillStyle=b;g.fillRect(0,0,S/2,S/2);g.fillRect(S/2,S/2,S/2,S/2);g.fillStyle='rgba(0,0,0,.15)';g.fillRect(0,0,S,2);g.fillRect(0,0,2,S);g.fillRect(0,S/2,S,2);g.fillRect(S/2,0,2,S)})),
  stripes:(a,b)=>once('sp'+a+b,()=>tex((g,S)=>{for(let x=0;x<S;x+=64){g.fillStyle=a;g.fillRect(x,0,32,S);g.fillStyle=b;g.fillRect(x+32,0,32,S)}})),
  rolldoor:()=>once('rd',()=>tex((g,S)=>{for(let y=0;y<S;y+=16){const gr=g.createLinearGradient(0,y,0,y+16);gr.addColorStop(0,'#e3e6e8');gr.addColorStop(1,'#9aa1a6');g.fillStyle=gr;g.fillRect(0,y,S,16)}})),
};
function M(c,r=0.85,m=0){const k='m'+c+'_'+r+'_'+m;return MT[k]||(MT[k]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m}))}
const mat=c=>M(c);
function TM(t,k,o={}){return MT[k]||(MT[k]=new THREE.MeshStandardMaterial(Object.assign({map:t,roughness:0.9},o)))}
const glassMat=new THREE.MeshStandardMaterial({color:0x2b3d4f,roughness:0.05,metalness:0.9,envMapIntensity:1.6});
const chrome=M(0xd9dde2,0.2,1);
const emit=c=>MT['e'+c]||(MT['e'+c]=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.2}));

function uvScale(g,w,h,d,ts){const uv=g.attributes.uv,dm=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let k=0;k<4;k++){const i=f*4+k;uv.setXY(i,uv.getX(i)*dm[f][0]/ts,uv.getY(i)*dm[f][1]/ts)}uv.needsUpdate=true}
const colliders=[];
function box(w,h,d,c,x,y,z,o={}){
  const g=new THREE.BoxGeometry(w,h,d),m0=o.mat||mat(c);
  if(m0.map&&o.ts!==0)uvScale(g,w,h,d,o.ts||2);
  const m=new THREE.Mesh(g,m0);m.position.set(x,y+h/2,z);m.castShadow=o.shadow!==false;m.receiveShadow=true;(o.parent||scene).add(m);
  if(o.col)colliders.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,h:y+h});
  return m;
}
function label(text,bg,fg,w,h,parent=scene){
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;const g=cv.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,bg);gr.addColorStop(1,'rgba(0,0,0,.35)');
  g.fillStyle=bg;g.fillRect(0,0,512,128);g.fillStyle=gr;g.globalAlpha=0.35;g.fillRect(0,0,512,128);g.globalAlpha=1;
  g.strokeStyle=fg;g.lineWidth=6;g.strokeRect(10,10,492,108);
  g.fillStyle=fg;g.font='72px "Lilita One", sans-serif';{const w=g.measureText(text).width;if(w>460)g.font=Math.floor(72*460/w)+'px "Lilita One", sans-serif'}g.textAlign='center';g.textBaseline='middle';g.shadowColor='rgba(0,0,0,.4)';g.shadowBlur=6;g.fillText(text,256,70);
  const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,roughness:0.5,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.35}));
  parent.add(m);return m;
}
const checker=(a,b,rep)=>TM(T.tile(a,b),'ck'+a+b,{roughness:0.35});
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

/* fusion de géométries (arbres, buissons) pour la performance */
function merged(list){
  let n=0;const geos=list.map(({g,m,c})=>{const q=g.index?g.toNonIndexed():g.clone();q.applyMatrix4(m);n+=q.attributes.position.count;return [q,c]});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);let o=0;
  for(const [q,c] of geos){const p=q.attributes.position,nn=q.attributes.normal;for(let i=0;i<p.count;i++){pos.set([p.getX(i),p.getY(i),p.getZ(i)],(o+i)*3);nor.set([nn.getX(i),nn.getY(i),nn.getZ(i)],(o+i)*3);col.set([c.r,c.g,c.b],(o+i)*3)}o+=p.count}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9}));m.castShadow=m.receiveShadow=true;scene.add(m);return m;
}
function blob(r,detail=1){const g=new THREE.IcosahedronGeometry(r,detail),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+0.16*Math.sin(x*7.1+y*13.7+z*5.3)+0.08*Math.sin(x*19.3-z*11.1);p.setXYZ(i,x*k,y*k*0.85,z*k)}g.computeVertexNormals();return g}

/* ---------- personnages ---------- */
const GC={};const gc=(k,f)=>GC[k]||(GC[k]=f());
const PM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.62});
const lathe=(k,pts,seg=18)=>gc('L'+k,()=>new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),seg));
const mx=(x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz));
function partsMesh(parts){
  let n=0;const qs=parts.map(p=>{const q=(p.g.index?p.g.toNonIndexed():p.g.clone()).applyMatrix4(p.m);n+=q.attributes.position.count;return q});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),ranges=[];let o=0;
  parts.forEach((p,i)=>{const q=qs[i],P=q.attributes.position,N=q.attributes.normal,c=new THREE.Color(p.c);pos.set(P.array,o*3);nor.set(N.array,o*3);for(let k=0;k<P.count;k++)col.set([c.r,c.g,c.b],(o+k)*3);ranges.push({role:p.role,s:o,n:P.count});o+=P.count});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.userData.ranges=ranges;
  const m=new THREE.Mesh(g,PM);m.castShadow=true;return m;
}
const SKINS=[0xf1d2b6,0xe8bf9c,0xdeaa80,0xcd9466,0xbb7d52];
function person(shirt,pants,skin=0xe8bf9c,hair=0x3b2a1a,fem=false,o={}){
  const g=new THREE.Group(),R=Math.random;
  const S=(r,w=16,h=12)=>gc('S'+r+w,()=>new THREE.SphereGeometry(r,w,h));
  const pick=a=>a[Math.floor(R()*a.length)];
  if(o.uniform==='police'){shirt=0x1d2b4a;pants=0x1a1f2b}else if(o.uniform==='waiter'){shirt=0xf4f4f4;pants=0x15151a}
  const build=o.build||(fem?pick(['fit','avg','thin']):pick(['fit','avg','big','thin','muscle','muscle']));
  const swim=!!o.swim;
  const top=o.greek?'dress':swim?(fem?'swimsuit':'shirtless'):o.uniform?'long':o.top||pick(fem?['t','long','tank','dress','jacket','t']:['t','long','tank','hoodie','jacket','t']);
  const skirt=!swim&&(top==='dress'||(o.skirt!==undefined?!!o.skirt&&!o.uniform:fem&&!o.uniform&&R()<0.4)),style=o.style||(fem?pick(['long','pony','bun']):pick(['short','buzz','slick']));
  let beard=!fem&&R()<0.35,hat=!fem&&R()<0.3,shades=R()<(swim?0.5:0.15),chain=!fem&&R()<0.22;
  if(o.plain||o.uniform){hat=shades=chain=false}if(o.plain)beard=false;if(o.uniform==='police')hat=true;if(o.beard!==undefined)beard=o.beard;if(o.hat!==undefined)hat=o.hat;if(o.shades!==undefined)shades=o.shades;if(o.chain!==undefined)chain=o.chain;
  const shoe=swim?skin:o.shoe!=null?o.shoe:pick([0x2b2b2b,0x6b4a33,0xf2f2f2,0x1f3a5f,0xb3261e]);
  const bx={fit:1.08,big:1.15,muscle:1.25,thin:0.88,avg:1}[build]*1.2,bel=build==='big'?0.05:build==='thin'?-0.015:0;
  let hp=fem?0.2:0.19,wa=(fem?0.15:0.162)+bel,ch=fem?(build==='thin'?0.16:0.172):{fit:0.205,muscle:0.238,thin:0.175}[build]||0.19,sh=fem?(build==='thin'?0.185:0.198):{fit:0.25,muscle:0.278,thin:0.21}[build]||0.228,H=1.6;
  hp*=1.16;wa*=1.2;ch*=1.17;sh*=1.13;
  const longS=top==='long'||top==='hoodie'||top==='jacket',armSkin=top==='tank'||top==='dress'||swim;
  const legs=[],arms=[];
  for(const sx of [-1,1]){
    const p=new THREE.Group();p.position.set(sx*0.1*bx,0.82,0);
    p.add(partsMesh([
      {g:lathe('leg3',[[0,-0.8],[0.05,-0.795],[0.055,-0.73],[0.066,-0.58],[0.072,-0.5],[0.064,-0.42],[0.068,-0.38],[0.09,-0.22],[0.1,-0.07],[0.096,0],[0,0.02]]),m:mx(0,0,0,bx,1,bx*0.95),c:skirt||swim?skin:pants,role:skirt||swim?'skin':'pants'},
      ...(swim&&!fem?[{g:lathe('shorts',[[0.104,-0.34],[0.112,-0.22],[0.112,-0.06],[0.103,0.02],[0,0.03]]),m:mx(0,0,0,bx,1,bx*0.95),c:pants,role:'pants'}]:[]),
      {g:S(0.066),m:mx(0,-0.785,0.05,1,0.6,1.9),c:shoe,role:'shoe'},
      {g:gc('sole3',()=>new THREE.BoxGeometry(0.115,0.03,0.28)),m:mx(0,-0.82,0.05),c:swim?skin:0x1a1a1a,role:'sole'},
    ]));g.add(p);legs.push(p);
  }
  const bracelet=o.bracelet!==undefined?o.bracelet:!o.uniform&&!o.plain&&R()<0.45,hoops=o.hoops!==undefined?o.hoops:fem&&!o.uniform&&R()<0.55;
  for(const sx of [-1,1]){
    const p=new THREE.Group();p.position.set(sx*(sh+0.008),1.33,0);p.rotation.z=sx*0.08;
    const ac=armSkin?skin:shirt,ar=armSkin?'skin':'shirt';
    const ps=[
      {g:S(0.068),m:mx(0,0,0,bx,bx,bx),c:ac,role:ar},
      {g:lathe('uarm3',[[0,-0.31],[0.042,-0.3],[0.048,-0.2],[0.057,-0.12],[0.06,-0.04],[0.045,0.03],[0,0.04]]),m:mx(0,0,0,bx,1,bx),c:longS?shirt:skin,role:longS?'shirt':'skin'},
    ];const fps=[
      {g:lathe('farm3',[[0,-0.58],[0.032,-0.575],[0.035,-0.46],[0.045,-0.36],[0.044,-0.3],[0,-0.29]]),m:mx(0,0,0,bx,1,bx),c:longS?shirt:skin,role:longS?'shirt':'skin'},
      {g:S(0.045,12,8),m:mx(0,-0.63,0.005,0.75,1.25,0.5),c:skin,role:'skin'},
      {g:S(0.018,8,6),m:mx(-sx*0.024,-0.605,0.022,1,1.5,1,0.3),c:skin,role:'skin'},
    ];
    if(bracelet&&sx<0)fps.push({g:gc('brace',()=>new THREE.TorusGeometry(0.044,0.009,6,16)),m:mx(0,-0.575,0,bx,1,bx,PI/2),c:0xd4af37,role:'brace'});
    if(top==='t')ps.push({g:lathe('slv3',[[0.055,-0.15],[0.06,-0.08],[0.064,0],[0.05,0.035],[0,0.045]]),m:mx(0,0,0,bx,1,bx),c:shirt,role:'shirt'});
    p.add(partsMesh(ps));{const fo=new THREE.Group();fo.position.y=-0.3;const fm=partsMesh(fps);fm.position.y=0.3;fo.add(fm);p.add(fo);p.userData.fore=fo}g.add(p);arms.push(p);
  }
  const hd=(x,y,z)=>[x,H+y,z];
  const at=(geo,[x,y,z],sx,sy,sz,c,role,rx=0,rz=0)=>({g:geo,m:mx(x,y,z,sx,sy,sz,rx,0,rz),c,role});
  const tk=`${hp}${wa}${ch}${sh}`;
  const body=[
    {g:lathe('pel3'+hp,[[0,0.74],[0.13,0.755],[hp-0.005,0.8],[hp,0.85],[hp-0.01,0.9],[0,0.91]]),m:mx(0,0,0,bx*0.98,1,0.68),c:top==='dress'||top==='swimsuit'?shirt:pants,role:top==='dress'||top==='swimsuit'?'shirt':'pants'},
    {g:lathe('tor3'+tk,[[0,0.8],[hp+0.012,0.815],[hp+0.004,0.87],[wa,0.97],[wa+0.006,1.06],[ch,1.22],[sh,1.32],[sh-0.04,1.39],[0.1,1.44],[0,1.45]]),m:mx(0,0,0,1,1,0.7),c:top==='shirtless'?skin:shirt,role:top==='shirtless'?'skin':'shirt'},
    {g:gc('neck3',()=>new THREE.CylinderGeometry(0.053,0.062,0.13,12)),m:mx(0,1.47,0,bx,1,bx),c:skin,role:'skin'},
    at(S(0.118,22,18),hd(0,0,0),0.9,1.08,0.98,skin,'skin'),
    at(S(0.028,8,6),hd(-0.106,-0.01,-0.005),0.45,1,0.8,skin,'skin'),
    at(S(0.028,8,6),hd(0.106,-0.01,-0.005),0.45,1,0.8,skin,'skin'),
    at(S(0.018,8,6),hd(0,-0.022,0.112),0.85,1.1,1.35,skin,'skin'),
    at(S(0.017,10,8),hd(-0.04,0.012,0.1),1.1,0.7,0.55,0xf4f1ec,'eyew'),
    at(S(0.017,10,8),hd(0.04,0.012,0.1),1.1,0.7,0.55,0xf4f1ec,'eyew'),
    at(S(0.0105,8,6),hd(-0.04,0.011,0.108),1,1,0.5,0x2e2016,'eye'),
    at(S(0.0105,8,6),hd(0.04,0.011,0.108),1,1,0.5,0x2e2016,'eye'),
    at(gc('brow3',()=>new THREE.BoxGeometry(0.046,0.012,0.014)),hd(-0.041,0.036,0.106),1,1,1,hair,'hair',0,0.12),
    at(gc('brow3',()=>new THREE.BoxGeometry(0.046,0.012,0.014)),hd(0.041,0.036,0.106),1,1,1,hair,'hair',0,-0.12),
    at(gc('mouth3',()=>new THREE.BoxGeometry(0.04,0.008,0.01)),hd(0,-0.058,0.098),1,1,1,0x9a5048,'mouth'),
  ];
  {const capK={buzz:0.5,mohawk:0.45,spiky:0.5}[style]||0.56;
  if(style!=='bald'&&style!=='afro')body.push(at(gc('cap3'+capK,()=>new THREE.SphereGeometry(0.127,22,14,0,PI*2,0,PI*capK)),hd(0,style==='slick'?0.02:0.012,-0.01),0.96,1.06,1.06,hair,'hair',-0.62));
  const hsh=(th,yo,sy)=>at(gc('hsh'+th,()=>new THREE.SphereGeometry(0.135,22,14,PI/2+0.85,PI*2-1.7,0,PI*th)),hd(0,yo,-0.012),1,sy,1.05,hair,'hair');
  if(style==='slick')body.push(at(S(0.05),hd(0,0.1,0.06),1.6,0.6,1.1,hair,'hair'));
  if(style==='long')body.push(hsh(0.66,0.005,1.05),at(gc('hl3',()=>new THREE.CapsuleGeometry(0.08,0.2,4,12)),hd(0,-0.11,-0.062),1.5,1,0.7,hair,'hair'));
  if(style==='bob')body.push(hsh(0.68,0.0,1.0));
  if(style==='pony')body.push(at(S(0.045),hd(0,0.01,-0.125),1,1,1,hair,'hair'),at(gc('hp3',()=>new THREE.CapsuleGeometry(0.04,0.18,4,10)),hd(0,-0.105,-0.16),1,1,1,hair,'hair',0.35));
  if(style==='bun')body.push(at(S(0.058),hd(0,0.13,-0.055),1,1,1,hair,'hair'));
  if(style==='manbun')body.push(at(S(0.045),hd(0,0.095,-0.115),1,1,1,hair,'hair'));
  if(style==='mohawk')body.push(at(S(0.05),hd(0,0.12,-0.005),0.42,1.15,2.5,hair,'hair',-0.25));
  if(style==='spiky')for(let k=0;k<8;k++){const a=k/7*PI*2,r=k?0.075:0;body.push(at(gc('spk',()=>new THREE.ConeGeometry(0.03,0.1,6)),hd(Math.cos(a)*r,0.128-(r?0.02:0),Math.sin(a)*r-0.01),1,1,1,hair,'hair',r?Math.sin(a)*0.7:0,r?-Math.cos(a)*0.7:0))}
  if(style==='curly')for(let k=0;k<16;k++){const a=k/16*PI*2,up=k%2,r=up?0.085:0.118;if(!up&&Math.sin(a)>0.6)continue;body.push(at(S(0.043,10,8),hd(Math.cos(a)*r,up?0.105:0.05,Math.sin(a)*r-0.012),1,1,1,hair,'hair'))}
  if(style==='afro')body.push(at(gc('afro2',()=>new THREE.SphereGeometry(0.165,22,16,PI/2+1.05,PI*2-2.1,0,PI*0.62)),hd(0,0.04,-0.035),1,1,1,hair,'hair'),at(S(0.17,22,16),hd(0,0.115,-0.04),1,0.72,1,hair,'hair'));
  if(style==='mullet')body.push(at(gc('mul',()=>new THREE.CapsuleGeometry(0.065,0.1,4,10)),hd(0,-0.1,-0.085),1.6,1,0.7,hair,'hair'));
  if(style==='sidepart')body.push(at(S(0.05),hd(0.035,0.105,0.045),1.9,0.55,1.3,hair,'hair',0,-0.3));
  if(style==='pigtails')for(const sx of [-1,1])body.push(at(S(0.04),hd(sx*0.125,0.0,-0.04),1,1,1,hair,'hair'),at(gc('pgt',()=>new THREE.CapsuleGeometry(0.035,0.16,4,8)),hd(sx*0.15,-0.11,-0.045),1,1,1,hair,'hair',0,sx*0.25));
  if(style==='braids')for(const sx of [-1,1])for(let k=0;k<5;k++)body.push(at(S(0.03,8,6),hd(sx*0.06,-0.06-k*0.055,-0.115+k*0.004),1,1.25,1,hair,'hair'));}
  if(hoops)for(const sx of [-1,1])body.push(at(gc('hoop',()=>new THREE.TorusGeometry(0.02,0.004,6,14)),hd(sx*0.108,-0.045,0),1,1,1,0xd4af37,'hoop',0,PI/2));
  if(o.greek){body.push(at(gc('crown',()=>new THREE.TorusGeometry(0.128,0.012,6,28)),hd(0,0.07,-0.01),1,1,1.05,0x4f8a3a,'crown',PI/2+0.25));
    for(let k=0;k<7;k++){const a=k/7*PI*2;body.push(at(S(0.018,8,6),hd(Math.cos(a)*0.128,0.07+Math.sin(a)*0.03,-0.01+Math.sin(a)*0.128),1,1,1,[0xf48fb1,0xffffff,0xffd54f][k%3],'crown'))}
    body.push(at(gc('sash',()=>new THREE.TorusGeometry(0.17,0.012,6,24)),[0,0.98,0],1.08,1,0.75,0xd4af37,'sash',PI/2));
    body.push(at(gc('drape',()=>new THREE.BoxGeometry(0.045,0.5,0.03)),[0.08,1.2,ch*0.7+0.004],1,1,1,shirt,'shirt',0,-0.45))}
  if(beard){const bc=beard==='stubble'?new THREE.Color(skin).lerp(new THREE.Color(hair),0.4).getHex():hair,br=beard==='stubble'?'stub':'hair';
    if(beard===true||beard==='full'||beard==='stubble')body.push(at(gc('beard',()=>new THREE.SphereGeometry(0.121,20,10,0,PI*2,PI*0.56,PI*0.3)),hd(0,0.004,0.004),0.92,1.08,1.0,bc,br));
    if(beard!=='stubble')body.push(at(gc('stache',()=>new THREE.BoxGeometry(0.05,0.012,0.012)),hd(0,-0.042,0.104),beard==='stache'?1.3:1,beard==='stache'?1.5:1,1,hair,'hair'));
    if(beard==='goatee')body.push(at(S(0.03),hd(0,-0.088,0.088),1.1,1.3,0.8,hair,'hair'))}
  if(hat){const hc=o.hatC!=null?o.hatC:o.uniform==='police'?0x1d2b4a:pick([0x1b1b1b,0xb3261e,0x1f3a5f,0xffffff,0x2e7d32]),ht=hat===true?'cap':hat,cyl=(a,b,h,n=20)=>gc('cyl'+a+b+h,()=>new THREE.CylinderGeometry(a,b,h,n));
    if(o.uniform==='police')body.push(at(gc('hbadge',()=>new THREE.BoxGeometry(0.035,0.035,0.01)),hd(0,0.08,0.128),1,1,1,0xe0b23a,'badge',-0.3));
    if(ht==='cap')body.push(at(gc('hat',()=>new THREE.SphereGeometry(0.132,20,10,0,PI*2,0,PI*0.5)),hd(0,0.035,-0.005),0.97,0.95,1.04,hc,'hat'),at(gc('brim',()=>new THREE.BoxGeometry(0.15,0.014,0.12)),hd(0,0.04,0.135),1,1,1,hc,'hat',-0.12));
    if(ht==='tuque'||ht==='beanie')body.push(at(gc('tuq',()=>new THREE.SphereGeometry(0.134,20,10,0,PI*2,0,PI*0.55)),hd(0,0.03,-0.008),0.97,ht==='tuque'?1.2:1.02,1.04,hc,'hat'),at(gc('tqb',()=>new THREE.TorusGeometry(0.124,0.022,8,24)),hd(0,0.035,-0.008),0.97,1.04,1,hc,'hat',PI/2+0.05));
    if(ht==='tuque')body.push(at(S(0.042,10,8),hd(0,0.2,-0.02),1,1,1,0xffffff,'pom'));
    if(ht==='cowboy')body.push(at(cyl(0.095,0.115,0.13),hd(0,0.135,-0.005),1,1,1.05,hc,'hat'),at(cyl(0.25,0.25,0.014,28),hd(0,0.072,-0.005),1,1,0.85,hc,'hat'),at(cyl(0.117,0.117,0.025),hd(0,0.09,-0.005),1,1,1.05,0x3e2723,'band'));
    if(ht==='fedora')body.push(at(cyl(0.1,0.118,0.12),hd(0,0.13,-0.005),1,1,1.05,hc,'hat'),at(cyl(0.18,0.18,0.012,24),hd(0,0.075,-0.005),1,1,1,hc,'hat'),at(cyl(0.12,0.12,0.03),hd(0,0.09,-0.005),1,1,1.05,0x111111,'band'));
    if(ht==='tophat')body.push(at(cyl(0.105,0.105,0.24),hd(0,0.19,-0.005),1,1,1.05,hc,'hat'),at(cyl(0.165,0.165,0.012,24),hd(0,0.075,-0.005),1,1,1,hc,'hat'),at(cyl(0.107,0.107,0.035),hd(0,0.1,-0.005),1,1,1.05,0xc62828,'band'))}
  if(shades)body.push(at(gc('shades',()=>new THREE.BoxGeometry(0.135,0.032,0.02)),hd(0,0.014,0.11),1,1,1,0x0c0c0c,'shades'));
  if(chain)body.push(at(gc('chain',()=>new THREE.TorusGeometry(0.085,0.007,6,24)),[0,1.4,0.035],1,1,0.75,0xe0b23a,'chain',PI/2+0.35));
  if(top==='hoodie')body.push(at(S(0.1),[0,1.445,-0.1],1.35,0.6,0.85,shirt,'shirt'));
  if(skirt)body.push({g:o.greek?lathe('robe',[[0,0.1],[0.27,0.11],[0.26,0.35],[0.235,0.62],[0.215,0.82],[0.21,0.9],[0,0.91]]):lathe('skirt3',[[0,0.52],[0.27,0.535],[0.25,0.64],[0.215,0.8],[0.21,0.9],[0,0.91]]),m:mx(0,0,0,1,1,0.8),c:top==='dress'?shirt:pants,role:top==='dress'?'shirt':'pants'});
  const cz=((wa+ch)/2)*0.7+0.006,crx=-Math.atan(((ch-wa)*0.7)/0.25);
  if(top==='jacket')body.push(at(gc('panel',()=>new THREE.BoxGeometry(0.1,0.44,0.012)),[0,1.1,cz],1,1,1,pick([0xf4f4f4,0xb0b7bd,0x222222,0xc0392b]),'inner',crx));
  if(!skirt&&!swim&&(o.uniform||(o.belt!==undefined?o.belt:R()<0.6))){body.push(at(gc('belt'+hp,()=>new THREE.TorusGeometry(hp*0.99,0.014,6,28)),[0,0.86,0],bx*0.98,1,0.68,0x1c1c1c,'belt',PI/2),at(gc('buckle',()=>new THREE.BoxGeometry(0.05,0.035,0.012)),[0,0.86,hp*0.68+0.008],1,1,1,0xc9a54a,'buckle'))}
  if(o.uniform==='police')body.push(at(gc('cbadge',()=>new THREE.BoxGeometry(0.04,0.05,0.01)),[0.085,1.25,ch*0.7+0.004],1,1,1,0xe0b23a,'badge',crx),at(gc('radio',()=>new THREE.BoxGeometry(0.04,0.07,0.03)),[-0.09,1.27,ch*0.7+0.01],1,1,1,0x111111,'radio'));
  if(o.uniform==='waiter')body.push({g:lathe('vest'+tk,[[0,0.85],[wa+0.012,0.86],[wa+0.018,1.06],[ch+0.01,1.22],[sh-0.03,1.31],[0.115,1.37],[0,1.375]]),m:mx(0,0,0,1,1,0.72),c:0x15151a,role:'vest'},at(gc('bow',()=>new THREE.BoxGeometry(0.035,0.025,0.012)),[-0.022,1.45,0.062],1,1,1,0x111111,'bow',0,0.3),at(gc('bow',()=>new THREE.BoxGeometry(0.035,0.025,0.012)),[0.022,1.45,0.062],1,1,1,0x111111,'bow',0,-0.3));
  g.add(partsMesh(body));
  const hs=o.h||(o.plain?1:fem?0.9+R()*0.08:0.93+R()*0.13);g.scale.setScalar(hs);
  g.userData={legs,arms,hs,recolor(role,c){const col=new THREE.Color(c);g.traverse(o=>{const Rg=o.geometry&&o.geometry.userData.ranges;if(!Rg)return;const a=o.geometry.attributes.color;for(const r of Rg)if(r.role===role)for(let k=r.s;k<r.s+r.n;k++)a.setXYZ(k,col.r,col.g,col.b);a.needsUpdate=true})}};
  if(curWhere>=0)indoorPeople.push({g,where:curWhere});
  scene.add(g);return g;
}
function walkAnim(g,t,a){const s=Math.sin(t)*a,{legs,arms}=g.userData;legs[0].rotation.x=s;legs[1].rotation.x=-s;arms[0].rotation.x=-s*0.8;arms[1].rotation.x=s*0.8}

/* ---------- autos (carrosserie extrudée et arrondie) ---------- */
const CARS={
  berline:{n:'Berline',max:22,acc:11,L:4.4,W:1.9,wr:0.37,wz:1.4,
    top:[[2.2,0.5],[2.27,0.78],[2.05,0.98],[0.95,1.06],[-1.7,1.08],[-2.17,1.0],[-2.27,0.75],[-2.2,0.5]],
    cab:[[0.98,1.02],[0.2,1.56],[-1.2,1.59],[-1.78,1.04]]},
  sport:{n:'Sport',max:34,acc:17,L:4.5,W:1.98,wr:0.36,wz:1.45,
    top:[[2.25,0.42],[2.32,0.62],[1.05,0.84],[-1.6,0.9],[-2.22,0.96],[-2.32,0.7],[-2.25,0.42]],
    cab:[[0.7,0.84],[-0.25,1.24],[-1.05,1.24],[-1.75,0.9]]},
  pickup:{n:'Pick-up',max:18,acc:9,L:5.3,W:2.06,wr:0.47,wz:1.78,
    top:[[2.65,0.6],[2.7,1.0],[2.45,1.3],[-2.65,1.32],[-2.68,0.6]],
    cab:[[1.25,1.28],[0.7,2.02],[-0.7,2.04],[-0.75,1.28]],bed:true},
  jeep:{n:'Jeep',max:22,acc:12,L:4.0,W:1.96,wr:0.46,wz:1.3,
    top:[[2.0,0.62],[2.06,1.15],[1.0,1.25],[-2.0,1.26],[-2.03,0.62]],
    cab:[[0.95,1.22],[0.62,1.98],[-1.9,1.98],[-1.96,1.22]],spare:true},
  police:{n:'Police',max:28,acc:14,L:4.4,W:1.9,wr:0.37,wz:1.4},
};
CARS.moto={n:'Moto',max:32,acc:18,L:2.1,W:0.6,wr:0.33,wz:0.72,tw:0.08,bike:true};CARS.velo={n:'Vélo',max:10,acc:6,L:1.8,W:0.5,wr:0.34,wz:0.55,tw:0.025,bike:true};CARS.scooter={n:'Scooter',max:16,acc:9,L:1.8,W:0.6,wr:0.2,wz:0.62,tw:0.07,bike:true};
CARS.camion={n:'Camion',max:17,acc:7,L:6.2,W:2.2,wr:0.5,wz:2.1,top:[[3.1,0.62],[3.15,1.5],[2.85,1.75],[2.3,1.8],[2.25,3.0],[-3.1,3.05],[-3.12,0.62]],cab:[[2.85,1.7],[2.55,2.45],[1.7,2.5],[1.65,1.7]]};
CARS.tracteur={n:'Tracteur',max:9,acc:5,L:3.6,W:2,wr:0.6,wz:1.15,top:[[1.8,0.62],[1.85,1.25],[0.4,1.35],[-1.6,1.4],[-1.75,0.62]],cab:[[0.25,1.32],[0.15,2.45],[-1.35,2.45],[-1.45,1.32]]};
CARS.pompier={n:'Camion de pompiers',max:20,acc:8,L:7,W:2.3,wr:0.55,wz:2.4,top:[[3.5,0.62],[3.55,1.6],[3.2,1.9],[2.2,1.95],[2.15,2.6],[-3.5,2.6],[-3.52,0.62]],cab:[[3.2,1.85],[2.9,2.55],[2.25,2.55],[2.2,1.85]]};
CARS.police.top=CARS.berline.top;CARS.police.cab=CARS.berline.cab;
function profile(pts,spec,arches){
  const s=new THREE.Shape(),y0=spec.wr*0.98,ar=spec.wr*1.2+0.14,last=pts[pts.length-1];
  s.moveTo(last[0],y0);
  if(arches){s.lineTo(-spec.wz-ar,y0);s.absarc(-spec.wz,y0,ar,PI,0,true);s.lineTo(spec.wz-ar,y0);s.absarc(spec.wz,y0,ar,PI,0,true)}
  s.lineTo(pts[0][0],y0);for(const p of pts)s.lineTo(p[0],p[1]);s.closePath();return s;
}
function extrude(shape,W,bev){const g=new THREE.ExtrudeGeometry(shape,{depth:W-2*bev,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:3,curveSegments:12});g.translate(0,0,-(W-2*bev)/2);g.rotateY(-PI/2);return g}
function makeCar(color,type='berline'){
  if(CARS[type].bike)return makeBike(color,type);
  const S=CARS[type],g=new THREE.Group();
  const bodyMat=new THREE.MeshStandardMaterial({color,roughness:0.28,metalness:0.55,envMapIntensity:1.2});
  const add=(geo,m,x=0,y=0,z=0,cast=true)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;g.add(o);return o};
  const bx=(w,h,d,m,x,y,z)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z);
  add(gc('car_b_'+type,()=>extrude(profile(S.top,S,true),S.W,0.12)),bodyMat);
  const cabTop=Math.max(...S.cab.map(p=>p[1]));
  add(gc('car_c_'+type,()=>extrude(profile(S.cab.map(p=>[p[0],p[1]]),{wr:S.cab[0][1]/0.98},false),S.W-0.28,0.06)),glassMat);
  const cx=S.cab.filter(p=>p[1]===cabTop||p[1]>cabTop-0.05).map(p=>p[0]);
  bx(Math.max(...cx)-Math.min(...cx)+0.16,0.07,S.W-0.3,bodyMat,0,cabTop+0.07,(Math.max(...cx)+Math.min(...cx))/2).rotation.y=PI/2;
  const fz=Math.max(...S.top.map(p=>p[0]))+0.1,rz=Math.min(...S.top.map(p=>p[0]))-0.1,ly=S.top[1][1]-0.06;
  for(const sx of [-1,1]){bx(0.42,0.14,0.06,emit(0xfff6d5),sx*0.6,ly,fz);bx(0.42,0.14,0.06,emit(0xd8121a),sx*0.64,ly,rz)}
  bx(0.8,0.16,0.05,M(0x111111,0.5),0,ly-0.12,fz);
  for(const sx of [-1,1])bx(0.08,0.12,0.18,bodyMat,sx*(S.W/2+0.06),S.cab[0][1]+0.05,S.cab[0][0]-0.2);
  if(S.bed)bx(S.W-0.3,0.04,2.6,M(0x1c1c1c,0.9),0,1.455,-1.3);
  if(S.spare){const st=new THREE.Mesh(gc('spare',()=>new THREE.TorusGeometry(0.34,0.14,8,18)),M(0x161616,0.9));st.position.set(0,1.05,-S.L/2-0.32);g.add(st)}
  if(type==='pompier'){g.userData.flash=[];for(let k=0;k<2;k++){g.userData.flash.push(bx(0.5,0.16,0.3,emit(k?0xff2030:0xffffff),k?-0.4:0.4,2.68,2.4))}for(const s2 of [-0.7,0.7])bx(0.08,0.08,5,chrome,s2,2.85,-0.6);for(let k=0;k<10;k++)bx(1.4,0.05,0.06,chrome,0,2.85,-3+k*0.5);bx(2.3,0.08,0.1,M(0xffffff,0.5),0,1.25,0);for(let k=0;k<3;k++)bx(0.04,0.6,0.5,M(0xbdbdbd,0.4,0.7),1.17,1,-2.2+k*1.3)}
  if(type==='police'){
    for(const sx of [-1,1])bx(0.02,0.42,1.9,M(0xf4f4f4,0.35),sx*(S.W/2+0.03),0.72,-0.05);
    g.userData.flash=[bx(0.5,0.16,0.3,emit(0xff2030),-0.28,cabTop+0.15,-0.5),bx(0.5,0.16,0.3,emit(0x2050ff),0.28,cabTop+0.15,-0.5)];
  }
  if(type==='sport'){bx(1.9,0.06,0.42,bodyMat,0,1.12,-2.05);for(const sx of [-0.7,0.7])bx(0.06,0.22,0.12,M(0x111111),sx,0.98,-2.05)}
  const tg=gc('tire'+S.wr,()=>{const q=new THREE.CylinderGeometry(S.wr,S.wr,0.3,22);q.rotateZ(PI/2);return q});
  const rg=gc('rim'+S.wr,()=>{const q=new THREE.CylinderGeometry(S.wr*0.6,S.wr*0.6,0.32,12);q.rotateZ(PI/2);return q});
  const wheels=[];
  for(const [x,z] of [[-1,1],[1,1],[-1,-1],[1,-1]]){
    const w=new THREE.Group();w.rotation.order='YXZ';w.position.set(x*(S.W/2-0.12),S.wr,z*S.wz);
    const t=new THREE.Mesh(tg,M(0x141414,0.95));t.castShadow=true;w.add(t);
    const r=new THREE.Mesh(rg,chrome);w.add(r);
    const sp=new THREE.Mesh(gc('spoke',()=>new THREE.BoxGeometry(0.33,0.06,0.5)),M(0x9aa0a6,0.4,0.8));w.add(sp);
    g.add(w);wheels.push(w);
  }
  const flash0=g.userData.flash;  g.userData=Object.assign({bodyMat,wheels,type,h:0,vx:0,vz:0,w:0,vf:0,len:S.L,rad:type==='pompier'||type==='camion'?1.2:type==='pickup'?1.12:1.02,mass:type==='pickup'?1.5:type==='sport'?0.9:1},S);if(flash0)g.userData.flash=flash0;
  g.rotation.order='YXZ';scene.add(g);return g;
}

/* ---------- La ville ---------- */
const B=[
 {n:'Ta maison',k:'maison',x:-36,s:-1,c:0xf0d58a,roof:0x6b3a2e,door:0x8e2b23,wall:0xfdf2d0,rug:0x3d7ea6},
 {n:'Maison bleue',k:'maison',x:-18,s:-1,c:0x86a9c9,roof:0x3a3d46,door:0xf4f1e8,wall:0xe3eef8,rug:0xc0392b},
 {n:'Dépanneur',k:'depanneur',x:18,s:-1,c:0xa8553a,sign:['DÉPANNEUR','#c81e1e','#fff'],wall:0xf4f4f4},
 {n:'Banque',k:'banque',x:36,s:-1,c:0xd8d4cb,sign:['BANQUE','#1d3c6e','#f3e7c3'],wall:0xdfe4ea},
 {n:'Pizzeria',k:'pizzeria',x:-36,s:1,c:0x9b4a32,sign:['PIZZERIA','#1e6b34','#fff'],wall:0xf6e7c8,awn:['#1e6b34','#f4f1e8']},
 {n:'Café',k:'cafe',x:-18,s:1,c:0x6e5a4c,sign:['CAFÉ','#2b1d16','#f2c27b'],wall:0xefe0cf,awn:['#2b1d16','#d9b48a']},
 {n:'Maison rouge',k:'maison',x:18,s:1,c:0xb5503f,roof:0x2f2f33,door:0x2f4f3a,wall:0xfbe9e7,rug:0x2e7d32},
 {n:'Garage',k:'garage',x:36,s:1,c:0x8b8f93,sign:['GARAGE','#e98b0c','#1b1b1b'],wall:0xb0bec5},
];
B[2].awn=['#c81e1e','#f4f1e8'];
const spots=[],coins=[],npcs=[];
let car,cars=[],poles=[],shake=0,player;

function makeWindow(w,h,shutter){
  const g=new THREE.Group(),fr=M(0xf5f3ee,0.6);
  const b=(ww,hh,dd,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(ww,hh,dd),m);o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o};
  b(w,h,0.04,glassMat,0,0,0.02);
  b(w+0.2,0.12,0.16,fr,0,h/2,0.06);b(w+0.3,0.1,0.3,fr,0,-h/2-0.04,0.12);
  b(0.12,h,0.16,fr,-w/2,0,0.06);b(0.12,h,0.16,fr,w/2,0,0.06);
  b(0.06,h,0.1,fr,0,0,0.06);b(w,0.06,0.1,fr,0,0,0.06);
  if(shutter)for(const sx of [-1,1])b(w*0.42,h+0.1,0.05,M(shutter,0.7),sx*(w/2+w*0.25),0,0.05);
  return g;
}
function gableRoof(W,D,rh,wallMat,roofMat){
  const g=new THREE.Group();
  const sh=new THREE.Shape();sh.moveTo(-D/2,0);sh.lineTo(D/2,0);sh.lineTo(0,rh);sh.closePath();
  const pg=new THREE.ExtrudeGeometry(sh,{depth:W,bevelEnabled:false});pg.rotateY(PI/2);pg.translate(-W/2,0,0);
  const pm=new THREE.Mesh(pg,[wallMat,wallMat]);pm.castShadow=pm.receiveShadow=true;g.add(pm);
  const a=Math.atan2(rh,D/2),len=Math.hypot(D/2,rh)+0.7;
  for(const s of [-1,1]){
    const geo=new THREE.BoxGeometry(W+0.9,0.16,len);uvScale(geo,W+0.9,0.16,len,2.2);
    const m=new THREE.Mesh(geo,roofMat);m.rotation.x=s*a;
    m.position.set(0,rh/2+0.08*Math.cos(a),s*(D/4+0.08*Math.sin(a)));
    m.castShadow=m.receiveShadow=true;g.add(m);
  }
  const ridge=new THREE.Mesh(new THREE.BoxGeometry(W+0.95,0.14,0.3),M(0x2a2a2a,0.8));ridge.position.y=rh+0.05;g.add(ridge);
  return g;
}

function buildBuilding(b,i){
  curWhere=-1;
  const s=b.s,g=new THREE.Group();g.position.set(b.x,0,s*15);g.rotation.y=s<0?0:PI;scene.add(g);
  const P={parent:g};const W=12,D=10,F=D/2;
  colliders.push({x0:b.x-W/2,x1:b.x+W/2,z0:s*15-D/2,z1:s*15+D/2});
  const put=(o,x,y,z,ry=0)=>{o.position.set(x,y,z);o.rotation.y=ry;g.add(o);return o};
  if(b.k==='maison'){
    const h=4.2,wm=TM(T.siding(b.c),'ws'+b.c);
    box(W,h,D,0,0,0,0,{...P,mat:wm,ts:1.8});
    box(W+0.3,0.5,D+0.3,0,0,0,0,{...P,mat:TM(T.concrete(),'cc'),ts:3});
    for(const [x,z] of [[-W/2,-F],[W/2,-F],[-W/2,F],[W/2,F]])box(0.28,h,0.28,0xf5f3ee,x,0,z,P);
    put(gableRoof(W,D,3,wm,TM(T.shingle(b.roof),'sh'+b.roof)),0,h,0);
    box(1,3.2,1,0,3.4,h+0.4,-1.4,{...P,mat:TM(T.brick(0x8a3b2b),'bkc'),ts:1.5});
    for(const x of [-3.7,3.7])put(makeWindow(1.8,1.5,b.roof),x,2.1,F+0.01);
    for(const sx of [-1,1])for(const z of [-2.4,2.4])put(makeWindow(1.4,1.3,null),sx*(W/2+0.01),2.2,z,sx*PI/2);
    box(1.4,2.5,0.12,b.door,0,0.35,F+0.06,P);box(1.7,2.75,0.1,0xf5f3ee,0,0.35,F+0.03,P);
    const kn=new THREE.Mesh(new THREE.SphereGeometry(0.06,8,6),chrome);kn.position.set(0.5,1.55,F+0.16);g.add(kn);
    box(4.2,0.3,2.2,0,0,0,F+1.1,{...P,mat:TM(T.wood(0x9c7a55),'wdp'),ts:2,shadow:false});
    for(const x of [-1.9,1.9])box(0.16,2.7,0.16,0xf5f3ee,x,0.3,F+2,P);
    const pr=box(4.6,0.14,2.5,0,0,3.05,F+1.15,{...P,mat:TM(T.shingle(b.roof),'sh'+b.roof)});pr.rotation.x=0.18;
    box(1.6,0.15,0.6,0,0,0,F+2.5,{...P,mat:TM(T.concrete(),'cc'),ts:3,shadow:false});
    for(const x of [-4.9,4.9]){const bush=new THREE.Mesh(blob(0.9),M(0x3f7a33,0.9));bush.position.set(x,0.6,F+0.9);bush.castShadow=true;g.add(bush)}
    const mb=box(0.35,0.35,0.5,0x26323a,3.2,1.0,F+4.6,P);box(0.08,1.0,0.08,0x5d4037,3.2,0,F+4.6,P);
  }else{
    const shop=b.k,h=shop==='banque'?7:5.6;
    const wm=shop==='banque'?TM(T.stone(),'stone'):TM(T.brick(b.c),'bk'+b.c);
    box(W,h,D,0,0,0,0,{...P,mat:wm,ts:shop==='banque'?3:2});
    box(W+0.4,0.45,D+0.4,0x3a3d42,0,h,0,P);box(W+0.2,0.25,D+0.2,0xece8df,0,h-0.4,0,P);
    if(shop==='banque'){
      box(W+1,0.4,3,0,0,0,F+1.3,{...P,mat:TM(T.stone(),'stone'),ts:3,shadow:false});
      for(const x of [-4.2,-2.3,2.3,4.2]){const c=new THREE.Mesh(gc('col',()=>new THREE.CylinderGeometry(0.32,0.38,4.6,16)),M(0xf0ece3,0.5));c.position.set(x,2.7,F+2.2);c.castShadow=true;g.add(c)}
      box(W,0.6,3.2,0xece8df,0,5,F+1.4,P);
      const sh=new THREE.Shape();sh.moveTo(-6,0);sh.lineTo(6,0);sh.lineTo(0,1.6);sh.closePath();
      const pd=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:0.5,bevelEnabled:false}),M(0xf0ece3,0.5));pd.position.set(0,5.6,F+2.6);pd.castShadow=true;g.add(pd);
      box(2.2,3.2,0.12,0x5b4636,0,0.4,F+0.06,P);box(2.6,3.5,0.1,0xcfc8b8,0,0.4,F+0.03,P);
      for(const x of [-3.8,3.8])put(makeWindow(1.6,2.4,null),x,2.4,F+0.01);
      const l=label(b.sign[0],b.sign[1],b.sign[2],5,0.9,g);l.position.set(0,4.4,F+0.06);
    }else if(shop==='garage'){
      box(5.6,3.6,0.1,0,-2.6,0,F+0.05,{...P,mat:TM(T.rolldoor(),'rd',{roughness:0.5,metalness:0.4}),ts:4});
      box(6,3.9,0.08,0x2a2d31,-2.6,0,F+0.02,P);
      box(1.3,2.5,0.1,0x2a2d31,3.2,0,F+0.05,P);put(makeWindow(1.6,1.4,null),3.2,3.6,F+0.01);
      put(makeWindow(1.2,1.6,null),5,1.6,F+0.01);
      const l=label(b.sign[0],b.sign[1],b.sign[2],6,1.2,g);l.position.set(0,4.55,F+0.06);
      for(let k=0;k<3;k++){const tr=new THREE.Mesh(gc('tireS',()=>new THREE.TorusGeometry(0.36,0.16,8,16)),M(0x161616,0.95));tr.rotation.x=PI/2;tr.position.set(5.2,0.17+k*0.32,F+1.2);g.add(tr)}
    }else{
      box(2,2.9,0.08,0x22272b,0,0,F+0.05,P);
      const dg=box(1.6,2.5,0.04,0,0,0.1,F+0.1,{...P,mat:glassMat});
      for(const x of [-3.6,3.6]){box(3.7,2.6,0.08,0x22272b,x,0.4,F+0.03,P);box(3.4,2.3,0.04,0,x,0.55,F+0.08,{...P,mat:glassMat})}
      box(W,0.5,0.12,0x22272b,0,0,F+0.07,P);
      const aw=box(W+0.2,0.08,2,0,0,3.6,F+0.95,{...P,mat:TM(T.stripes(...b.awn),'aw'+b.awn,{roughness:0.8,side:THREE.DoubleSide}),ts:2});aw.rotation.x=0.32;
      const l=label(b.sign[0],b.sign[1],b.sign[2],7.5,1.4,g);l.position.set(0,4.75,F+0.06);
      const bench=box(1.8,0.12,0.55,0x7a5236,-4.6,0.45,F+1.6,P);box(0.1,0.45,0.5,0x2a2a2a,-5.35,0,F+1.6,P);box(0.1,0.45,0.5,0x2a2a2a,-3.85,0,F+1.6,P);
    }
  }
}

function buildCity(){
  const gm=TM(T.grass(),'grass',{roughness:1});
  gm.map.repeat.set(360,360);const ground=new THREE.Mesh(new THREE.PlaneGeometry(900,900),gm);ground.rotation.x=-PI/2;ground.receiveShadow=true;scene.add(ground);
  const am=TM(T.asphalt(),'asph',{roughness:0.95});
  const rx=new THREE.Mesh(new THREE.PlaneGeometry(150,8),am);rx.rotation.x=-PI/2;rx.position.y=0.02;rx.receiveShadow=true;scene.add(rx);
  const amz=am.clone();amz.map=am.map.clone();amz.map.needsUpdate=true;amz.map.repeat.set(2,40);
  const rz=new THREE.Mesh(new THREE.PlaneGeometry(8,112),amz);rz.rotation.x=-PI/2;rz.position.set(0,0.021,-19);amz.map.repeat.set(2,30);
  {const cm2=am.clone();cm2.map=am.map.clone();cm2.map.repeat.set(4,4);cm2.map.needsUpdate=true;const cds=new THREE.Mesh(new THREE.CircleGeometry(7,40),cm2);cds.rotation.x=-PI/2;cds.position.set(0,0.024,37);cds.receiveShadow=true;scene.add(cds);
   const rg=new THREE.Mesh(new THREE.RingGeometry(7,8.6,48),TM(T.concrete(),'cc'));rg.rotation.x=-PI/2;rg.position.set(0,0.1,37);rg.receiveShadow=true;scene.add(rg);
   const ci=new THREE.Mesh(new THREE.CircleGeometry(2.2,32),M(0x4f8f3a,1));ci.rotation.x=-PI/2;ci.position.set(0,0.12,37);scene.add(ci);const tr=new THREE.Mesh(blob(1.1),M(0x3f7a33,0.9));tr.position.set(0,1.2,37);tr.castShadow=true;scene.add(tr);colliders.push({x0:-1.2,x1:1.2,z0:35.8,z1:38.2})}rz.receiveShadow=true;scene.add(rz);
  am.map.repeat.set(40,2);
  const line=M(0xf2cc3a,0.6),white=M(0xf0f0f0,0.6);
  for(let x=-72;x<72;x+=6) if(Math.abs(x)>6) box(2.4,0.01,0.2,0,x,0.03,0,{mat:line,shadow:false});
  for(let z=-72;z<28;z+=6) if(Math.abs(z)>6) box(0.2,0.01,2.4,0,0,0.03,z,{mat:line,shadow:false});
  for(let i=-3;i<=3;i++)for(const z of [-5.5,5.5])box(0.6,0.01,2.6,0,i*1.1,0.03,z,{mat:white,shadow:false});
  for(let i=-3;i<=3;i++)for(const x of [-5.5,5.5])box(2.6,0.01,0.6,0,x,0.03,i*1.1,{mat:white,shadow:false});
  const cm=TM(T.concrete(),'cc');const curb=M(0x9d9a94,0.9);
  for(const s of [-1,1]){
    box(66,0.15,3,0,s*39,0,-5.5,{mat:cm,ts:3,shadow:false});box(66,0.15,3,0,s*39,0,5.5,{mat:cm,ts:3,shadow:false});
    const sl=s<0?66:24.5,sc=s<0?-39:18.25;box(3,0.15,sl,0,-5.5,0,sc,{mat:cm,ts:3,shadow:false});box(3,0.15,sl,0,5.5,0,sc,{mat:cm,ts:3,shadow:false});
    for(const z of [-4.05,4.05])box(66,0.17,0.12,0,s*39,0,z,{mat:curb,shadow:false});
    for(const x of [-4.05,4.05])box(0.12,0.17,sl,0,x,0,sc,{mat:curb,shadow:false});
  }
  for(const x of [-60,-27,-9,9,27,60]) for(const z of [-6.6,6.6]){
    const g=new THREE.Group();g.position.set(x,0,z);const pm=M(0x2f3a44,0.5,0.6);
    const post=new THREE.Mesh(gc('post',()=>new THREE.CylinderGeometry(0.07,0.12,4.4,10)),pm);post.position.y=2.2;post.castShadow=true;g.add(post);
    const arm=new THREE.Mesh(gc('arm',()=>new THREE.BoxGeometry(0.06,0.06,1.1)),pm);arm.position.set(0,4.35,-Math.sign(z)*0.5);g.add(arm);
    const head=new THREE.Mesh(gc('lamp',()=>new THREE.CylinderGeometry(0.12,0.3,0.22,12)),pm);head.position.set(0,4.25,-Math.sign(z)*1.0);g.add(head);
    const bulb=new THREE.Mesh(gc('bulb',()=>new THREE.SphereGeometry(0.13,10,6)),emit(0xfff1c4));bulb.position.set(0,4.12,-Math.sign(z)*1.0);g.add(bulb);
    scene.add(g);const c={x0:x-0.15,x1:x+0.15,z0:z-0.15,z1:z+0.15};const Pl={g,c,down:0,ang:0,va:0};c.pole=Pl;colliders.push(c);poles.push(Pl);
  }
  for(const [x,z] of [[-12,-6.4],[12,6.4],[-45,6.4],[45,-6.4],[-24,-6.4],[30,6.4],[-6.4,-20],[6.4,-48],[-6.4,16]]){
    const g=new THREE.Group();g.position.set(x,0,z);const hm=M(0xc4161c,0.5);
    const h=new THREE.Mesh(gc('hyd',()=>new THREE.CylinderGeometry(0.16,0.2,0.7,12)),hm);h.position.y=0.5;h.castShadow=true;g.add(h);
    const tp=new THREE.Mesh(gc('hydt',()=>new THREE.SphereGeometry(0.17,10,6,0,PI*2,0,PI/2)),hm);tp.position.y=0.85;g.add(tp);
    for(const s2 of [-1,1]){const nz=new THREE.Mesh(gc('hydn',()=>new THREE.CylinderGeometry(0.06,0.06,0.14,8).rotateZ(PI/2)),M(0xd4af37,0.4,0.6));nz.position.set(s2*0.2,0.6,0);g.add(nz)}
    const base=new THREE.Mesh(gc('hydb',()=>new THREE.CylinderGeometry(0.24,0.24,0.12,12)),hm);base.position.y=0.2;g.add(base);scene.add(g);
    const c={x0:x-0.22,x1:x+0.22,z0:z-0.22,z1:z+0.22};const P={g,c,down:0,ang:0,va:0,hyd:true,home:[x,z]};c.pole=P;colliders.push(c);poles.push(P);
  }
  B.forEach((b,i)=>{buildBuilding(b,i);buildInterior(i,b)});
  buildCasinoOutside();CASI=B.length;B.push({n:'Casino Royal',k:'casino',x:34,s:0});buildCasinoInside(CASI);buildPlaces();curWhere=-1;
  const trunks=[],leaves=[],tc=new THREE.Color(),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),sc=new THREE.Vector3();
  const tg=new THREE.CylinderGeometry(0.16,0.28,1,7),cones=[new THREE.ConeGeometry(1,1,9)],bl=[blob(1,1),blob(1,1)];
  let n=0;
  while(n<80){
    const x=(rnd()-0.5)*136,z=(rnd()-0.5)*136;
    if(Math.abs(x)<8||Math.abs(z)<8||(Math.abs(z)<23&&Math.abs(x)<45)||(x>43&&x<61&&z>6&&z<22)||z>33||(x>22&&x<70&&z>16)||(x>-66&&x<60&&z<-23&&z>-66)||(z<-58&&Math.abs(x)<62)||(x>56&&z<-3))continue;
    n++;const sz=0.8+rnd()*0.6,pine=rnd()<0.5;
    const th=pine?1.6*sz:2.2*sz;
    trunks.push({g:tg,m:m4.clone().compose(v.set(x,th/2,z),q.identity(),sc.set(sz,th,sz)),c:new THREE.Color(0x5a3e2b)});
    colliders.push({x0:x-0.3,x1:x+0.3,z0:z-0.3,z1:z+0.3});
    if(pine){for(let k=0;k<4;k++){const r=(1.9-k*0.4)*sz,hh=2*sz;tc.setHSL(0.33+rnd()*0.04,0.45,0.18+rnd()*0.06);leaves.push({g:cones[0],m:m4.clone().compose(v.set(x,th+k*1.05*sz+hh/2-0.3,z),q.setFromAxisAngle(sc.set(0,1,0),rnd()*3),sc.set(r,hh,r)),c:tc.clone()})}}
    else{for(let k=0;k<5;k++){const r=(1.1+rnd()*0.6)*sz,a=rnd()*PI*2,d=k?0.9*sz:0;tc.setHSL(0.24+rnd()*0.07,0.5,0.27+rnd()*0.1);leaves.push({g:bl[k%2],m:m4.clone().compose(v.set(x+Math.cos(a)*d,th+1.1*sz+(k?rnd()*0.8:0.6)*sz,z+Math.sin(a)*d),q.setFromAxisAngle(sc.set(0,1,0),rnd()*6),sc.set(r,r,r)),c:tc.clone()})}}
  }
  merged(trunks);merged(leaves);
  const cl=[];for(let k=0;k<14;k++){const x=(rnd()-0.5)*400,z=(rnd()-0.5)*400,y=70+rnd()*30;for(let j=0;j<5;j++){const r=6+rnd()*6;cl.push({g:bl[0],m:m4.clone().compose(v.set(x+(rnd()-0.5)*20,y+rnd()*3,z+(rnd()-0.5)*10),q.identity(),sc.set(r*1.6,r*0.6,r)),c:new THREE.Color(0xffffff)})}}
  const clouds=merged(cl);clouds.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,emissive:0xffffff,emissiveIntensity:0.55,fog:false});clouds.castShadow=false;
  colliders.push({x0:-360,x1:500,z0:-178,z1:-165},{x0:-500,x1:-360,z0:-178,z1:59.5},{x0:-360,x1:-69,z0:52,z1:62},{x0:181,x1:500,z0:-6,z1:59.5},{x0:176.5,x1:500,z0:-178,z1:-6},{x0:69,x1:176.5,z0:-178,z1:-160.5},{x0:-500,x1:500,z0:405,z1:420},{x0:-420,x1:-400,z0:-80,z1:420},{x0:400,x1:420,z0:-80,z1:420});
  const cpos=[[-28,5.5],[-8,-5.5],[8,5.5],[28,-5.5],[52,0],[-52,0],[0,30],[0,-30],[0,58],[-55,-35],[45,40],[-42,48],[60,-50],[25,-60],[-10,40]];
  cpos.forEach(([x,z])=>addCoin(x,z,-1));
  const shirts=[0x3b6ea5,0x8e5aa8,0x2f8f7a,0xd2793a,0xd9b43c,0xb83b4a];
  for(let i=0;i<10;i++){
    const g=person(shirts[i%6],[0x2c3e50,0x5d4a3a,0x8a2a4a,0x2a4d7a][i%4],SKINS[(i*3)%5],[0x3b2a1a,0x111111,0x8a5a2b,0x222222,0xc9a55a][(i*2)%5],i%2===0);
    const alongX=i%3!==2,side=i%2?1:-1;
    npcs.push({g,mode:'walk',alongX,fix:side*5.5,p:(rnd()-0.5)*120,dir:rnd()<0.5?1:-1,sp:1.4+rnd()*0.8});
  }
  for(let i=0;i<14;i++){const fem=i%2===1,g=person([0xe53935,0x43a047,0xfdd835,0x1e88e5,0x8e24aa,0xff7043,0x00897b,0xf06292][i%8],[0x2c3e50,0x5b7fa6,0x1b1b1b,0xd2b48c,0x5d4037][i%5],SKINS[(i*2+1)%5],[0x3b2a1a,0x111111,0x8a5a2b,0xc9a55a,0x6b4423][i%5],fem);
    if(i<6){npcs.push({g,mode:'walk',alongX:true,fix:(i%2?1:-1)*5.5,p:(rnd()-0.5)*110,dir:rnd()<0.5?1:-1,sp:1.2+rnd()*0.9})}
    else if(i<11){npcs.push({g,mode:'walk',alongX:false,fix:(i%2?1:-1)*5.5,c:-39,lim:31,p:-39+(rnd()-0.5)*60,dir:rnd()<0.5?1:-1,sp:1.2+rnd()*0.8})}
    else{npcs.push({g,mode:'walk',alongX:false,fix:(i%2?1:-1)*5.5,c:18,lim:11,p:18+(rnd()-0.5)*20,dir:rnd()<0.5?1:-1,sp:1.1+rnd()*0.6})}}
  const still=(g,mode,x,z,rot,extra={})=>{const by=extra.baseY||0;g.position.set(x,by,z);g.rotation.y=rot;npcs.push(Object.assign({g,mode,home:[x,z,rot,by],ph:rnd()*6,gy:extra.baseY},extra))};
  [[12.95,-8.4,0],[-30.95,8.4,PI],[-12.95,8.4,PI]].forEach(([x,z,r],k)=>{const g=person(shirts[(k+2)%6],[0x2a4d7a,0x5d4a3a,0x222222][k],SKINS[(k*2+1)%5],[0x111111,0x8a5a2b,0x3b2a1a][k],k===1);still(g,'sit',x,z,r);npcs[npcs.length-1].home[3]=0.6-0.82*g.userData.hs});
  for(const [x,z,r] of [[13.95,-8.4,0],[-31.95,8.4,PI],[-13.95,8.4,PI],[14.85,-8.4,0],[-31.05+0.0,8.4,PI]].slice(0,3)){const fz=Math.cos(r);spots.push({x,z,r:1.4,where:-1,label:'S\'asseoir',act:()=>setPose('sit',x,z,r,'bench',[x,z+fz*0.95],0.57)})}
  [[-9.6,-10.6,PI*0.8],[-8.2,-12.2,PI*1.2],[-10.4,-12.6,PI*0.3]].forEach(([x,z,r],k)=>{const g=person([0xd2793a,0x8e5aa8,0x2f8f7a][k],[0x2a4d7a,0x8a2a4a,0x222222][k],SKINS[(k*3+2)%5],[0x222222,0xc9a55a,0x5a3a1a][k],k===1);still(g,'dance',x,z,r)});
  box(0.7,0.4,0.28,0x1b1b1b,-9.2,0,-11.6,{col:true});for(const dx of [-0.2,0.2]){const sp=new THREE.Mesh(gc('spk',()=>new THREE.CylinderGeometry(0.1,0.1,0.03,16)),M(0x444444,0.4));sp.rotation.x=PI/2;sp.position.set(-9.2+dx,0.2,-11.45);scene.add(sp)}
  still(person(0,0,SKINS[1],0x3b2a1a,false,{uniform:'police',build:'fit'}),'idle',40,-5.8,0);npcs[npcs.length-1].uniform=true;
  buildBeach(still);
  for(const [x,z,h,c,ty] of [[-28,2,PI/2,0xb3121b,'berline'],[10,-2,-PI/2,0xf2b705,'sport'],[59.3,-60.5,0,0x1d4f8c,'pickup'],[62.9,-60.5,0,0x4b5a35,'jeep'],[42,-2,-PI/2,0x15171a,'police'],[-46,2.2,PI/2,0xd32f2f,'moto'],[20,5.2,PI/2,0x00897b,'velo'],[-14,-5.3,-PI/2,0x7cb342,'scooter'],[66.5,-60.5,0,0xf5f5f5,'camion'],[-6.2,-40,PI,0x111111,'moto'],[32,-38,0,0xfdd835,'velo'],[-282,6,-PI/2,0x2e7d32,'tracteur'],[6.6,-86,PI,0xc62828,'pompier'],[-6.6,-82,0,0x15171a,'police'],[-286,-6,PI/2,0x6d4c41,'pickup']]){
    const k=makeCar(c,ty);k.position.set(x,0,z);k.rotation.y=k.userData.h=h;k.userData.spawn=[x,z,h];cars.push(k);
  }
  car=cars[0];
}

/* ---------- la plage ---------- */
let water=null,foam=null,ball=null,vbN=null;const carCol=[];const buoys=[];const TOWER={x0:48,x1:64,z0:22,z1:34,h:18},ROOF={y:18.2,x0:48.7,x1:63.3,z0:22.7,z1:33.3,pool:{x0:49.6,x1:57.4,z0:26,z1:30}};let roof=false,drunkUntil=0,beatT=0,beatI=0,pdive=null,djOn=false,spaT=0;const SPA={x:0,z:0,y:0},fireRockets=[],sparks=[];
const ISL={x:30,z:150,r:11.6,R:16,cy:-0.6,n:'l\'île du phare'},APH={x:-80,z:235,r:22,R:26,cy:-0.8,n:'l\'île d\'Aphrodite'},ISLES=[ISL,APH],ROCKS=[],doves=[],LH={x:30,z:150,top:9.4};let lh=false,beam=null;
const vb={on:false,sc:[0,0],f:null,wait:0,next:0},volleyT=-9;let vHitT=-9;
const hpos=(g,side)=>new THREE.Vector3(g.position.x,2.2,g.position.z+(side?-0.35:0.35));
function vbFlight(from,to,tg){vb.f={from:from.clone(),to:to.clone(),t0:t,dur:1.45+Math.random()*0.35,tg}}
function vbSpot(side){if(side===0&&vb.on&&Math.random()<0.6)return {tg:'p',pos:new THREE.Vector3(28.6+Math.random()*4.8,2.2,41.6+Math.random()*2.4)};return {tg:'n'+side,pos:hpos(vbN[side],side)}}
function vbServe(side){const s=vbSpot(1-side);vbFlight(hpos(vbN[side],side),s.pos,s.tg)}
function joinVolley(){if(vb.on)return;vb.on=true;vb.sc=[0,0];vb.f=null;vb.wait=t+1.5;vb.next=1;player.position.set(32.6,0,42.6);face=0;camYaw=0;snap=true;hud();toast('Tu joues! Va sous le ballon et appuie sur Smash')}
function volleyHit(){
  vHitT=t;noise(0.08,500,0.2);const f=vb.f;if(!f||f.tg!=='p')return;
  const k=(t-f.t0)/f.dur,bp=ball.position,d=Math.hypot(player.position.x-bp.x,player.position.z-bp.z);
  if((k>0.72||f.drop)&&bp.y>0.55&&d<1.7){const s=vbSpot(1);vbFlight(new THREE.Vector3(bp.x,Math.max(bp.y,1.9),bp.z),s.pos,s.tg);toast(['Beau smash!','Bien joué!','Bang!'][Math.floor(Math.random()*3)])}
}
function updateVolley(dt){
  if(!ball)return;
  if(!vb.f){if(t>vb.wait)vbServe(vb.next);return}
  const f=vb.f,bp=ball.position;
  if(!f.drop){
    const k=Math.min(1,(t-f.t0)/f.dur);bp.lerpVectors(f.from,f.to,k);bp.y+=2.6*Math.sin(k*PI);
    if(k>=1){
      if(f.tg==='p'){f.drop=true;f.vy=-2;f.loser=0}
      else{const side=+f.tg[1];if(vb.on&&Math.random()<0.13){f.drop=true;f.vy=-1;f.loser=side}else{{const dv=Math.hypot(player.position.x-bp.x,player.position.z-bp.z);};const s=vbSpot(1-side);vbFlight(bp.clone(),s.pos,s.tg)}}
    }
  }else{
    f.vy-=12*dt;bp.y+=f.vy*dt;
    if(bp.y<=0.17){bp.y=0.17;const w=1-f.loser;vb.f=null;vb.wait=t+1.6;vb.next=w;dust(bp,2);
      if(vb.on){vb.sc[w]++;hud();toast((w===0?'Point pour ton équipe! ':'Point pour eux! ')+vb.sc[0]+' - '+vb.sc[1])}}
  }
}
function buildBeach(still){
  const sandT=tex((g,S)=>{g.fillStyle='#e6d3a3';g.fillRect(0,0,S,S);speck(g,S,9000,0.12);speck(g,S,4000,0.25,true)});sandT.repeat.set(40,6);
  const sand=new THREE.Mesh(new THREE.PlaneGeometry(160,22),new THREE.MeshStandardMaterial({map:sandT,roughness:1}));sand.rotation.x=-PI/2;sand.position.set(0,0.015,51);
  {const gt=tex((g,S)=>{const gr=g.createLinearGradient(0,0,0,S);gr.addColorStop(0,'rgba(230,211,163,0)');gr.addColorStop(0.6,'rgba(230,211,163,0.75)');gr.addColorStop(1,'rgba(230,211,163,1)');g.fillStyle=gr;g.fillRect(0,0,S,S);for(let i=0;i<1400;i++){const y=Math.random()*S;g.fillStyle=`rgba(120,100,60,${0.15*y/S})`;g.fillRect(Math.random()*S,y,2,2)}});gt.wrapS=THREE.RepeatWrapping;gt.repeat.set(30,1);
   const gs=new THREE.Mesh(new THREE.PlaneGeometry(160,7),new THREE.MeshStandardMaterial({map:gt,transparent:true,depthWrite:false,roughness:1}));gs.rotation.x=-PI/2;gs.position.set(0,0.017,36.5);gs.receiveShadow=true;scene.add(gs);
   const tc=new THREE.Color();const tufts=[];for(let i=0;i<90;i++){const x=(rnd()-0.5)*136,z=35+rnd()*6;if(Math.abs(x)<9)continue;tc.setHSL(0.2+rnd()*0.06,0.45,0.3+rnd()*0.1);tufts.push({g:null,m:new THREE.Matrix4().compose(new THREE.Vector3(x,0.25,z),new THREE.Quaternion(),new THREE.Vector3(0.25,0.55,0.25)),c:tc.clone()})}
   const tg=new THREE.ConeGeometry(1,1,5);tufts.forEach(o=>o.g=tg);merged(tufts)}sand.receiveShadow=true;scene.add(sand);
  const wg=new THREE.PlaneGeometry(800,380,200,95);wg.rotateX(-PI/2);
  const wm=new THREE.MeshStandardMaterial({color:0x1f7fa8,roughness:0.08,metalness:0.35,envMapIntensity:1.4});
  wm.onBeforeCompile=sh=>{sh.uniforms.uT={value:0};wm.userData.sh=sh;
    sh.vertexShader='uniform float uT;\n'+sh.vertexShader
      .replace('#include <beginnormal_vertex>','vec4 wq=modelMatrix*vec4(position,1.0);float ax=wq.x-66.0,az=wq.z-129.0;float ddx=0.0245*cos(ax*0.35+uT*1.6)+0.027*cos((ax+az)*0.9+uT*2.3);float ddz=0.0275*cos(az*0.55-uT*1.2)+0.027*cos((ax+az)*0.9+uT*2.3);vec3 objectNormal=normalize(vec3(-ddx,1.0,-ddz));')
      .replace('#include <begin_vertex>','vec3 transformed=vec3(position);transformed.y+=0.07*sin(ax*0.35+uT*1.6)+0.05*sin(az*0.55-uT*1.2)+0.03*sin((ax+az)*0.9+uT*2.3);')};
  water=new THREE.Mesh(wg,wm);water.position.set(0,0.17,250);water.receiveShadow=true;scene.add(water);
  foam=new THREE.Mesh(new THREE.PlaneGeometry(160,1.2),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.7,roughness:0.6}));foam.rotation.x=-PI/2;foam.position.set(0,0.2,59.4);scene.add(foam);
  const stripes=[['#e53935','#ffffff'],['#1e88e5','#ffffff'],['#fdd835','#ff7043'],['#43a047','#ffffff']];
  const parasol=(x,z,k)=>{const g=new THREE.Group();g.position.set(x,0,z);const pole=new THREE.Mesh(gc('ppole',()=>new THREE.CylinderGeometry(0.04,0.04,2.5,8)),M(0xeeeeee,0.4));pole.position.y=1.25;pole.castShadow=true;g.add(pole);
    const can=new THREE.Mesh(gc('canopy',()=>new THREE.ConeGeometry(1.5,0.55,16,1,true)),TM(T.stripes(...stripes[k]),'can'+k,{side:THREE.DoubleSide,roughness:0.8}));can.position.y=2.55;can.castShadow=true;g.add(can);scene.add(g);
    const c={x0:x-0.12,x1:x+0.12,z0:z-0.12,z1:z+0.12};const P={g,c,down:0,ang:0,va:0,soft:true};c.pole=P;colliders.push(c);poles.push(P)};
  [[20,50],[34,52],[50,49],[62,51]].forEach(([x,z],k)=>{
    parasol(x,z,k);
    box(1.1,0.02,2.1,[0xff7043,0x26c6da,0xab47bc,0xffca28][k],x+1.3,0.03,z+0.4,{shadow:false});
    box(0.9,0.02,1.9,[0xffffff,0x1565c0,0xfff59d,0x2e7d32][k],x-1.4,0.03,z-0.2,{shadow:false});
  });
  const wd=TM(T.wood(0x8a6a48),'dock');box(2.6,0.15,18.5,0,55.2,0.4,65.05,{mat:wd,ts:2});
  for(let z=58;z<=74;z+=4)for(const x of [54.05,56.35]){const pl=new THREE.Mesh(gc('dpost',()=>new THREE.CylinderGeometry(0.1,0.1,2,8)),M(0x5d4632,0.9));pl.position.set(x,-0.4,z);scene.add(pl)}
  for(const x of [54,56.4])box(0.08,0.9,0.08,0xffffff,x,0.55,74.1);
  spots.push({x:55.2,z:73.4,r:1.2,where:-1,label:'Plonger',act:startDive});
  {const b1=makeBoat('boat');b1.position.set(58.3,0,67);b1.userData.h=0;boats.push(b1);const b2=makeBoat('jet');b2.position.set(52.1,0,66);b2.userData.h=0;boats.push(b2);moor(b1);moor(b2)}
  box(3,2.4,2,0,12,0,44.5,{col:true,mat:TM(T.stripes('#f8bbd0','#ffffff'),'kiosk',{roughness:0.7}),ts:2});
  const kr=box(3.6,0.15,2.8,0xd81b60,12,2.4,44.9);kr.rotation.x=0.12;
  box(2.8,1.0,0.5,0xffffff,12,0,46.3,{col:true});
  const kl=label('CRÈMERIE','#d81b60','#fff',2.6,0.6);kl.position.set(12,2.05,45.52);
  still(person(0xffffff,0x263238,SKINS[0],0x8a5a2b,true,{top:'t'}),'idle',12,45.85,0);
  spots.push({x:12,z:47.3,r:1.5,where:-1,label:'Commander',act:()=>openMenu('creme')});
  for(const [x,z] of [[18.6,49.8],[32.6,51.8],[63.3,51.4],[60.6,50.8]])spots.push({x,z:z+0.6,r:1.3,where:-1,label:'Bronzer',act:()=>{setPose('lie',x,z+0.9,0,'tan',[x+1,z+0.6],0.17);toast('Ahhh, le soleil...')}});
  const lg=0xf5f5f5;for(const [dx,dz] of [[-0.6,-0.6],[0.6,-0.6],[-0.6,0.6],[0.6,0.6]])box(0.12,2.2,0.12,lg,42+dx,0,45.5+dz);
  carCol.push({x0:41.3,x1:42.7,z0:44.8,z1:46.2});colliders.push({x0:41.35,x1:42.65,z0:44.85,z1:45.0});
  box(1.6,0.15,1.6,0xd32f2f,42,2.2,45.5);box(1.2,0.6,0.15,0xd32f2f,42,2.35,44.9);
  for(let k=0;k<5;k++)box(0.7,0.05,0.12,0xf5f5f5,42,0.35+k*0.42,46.35+k*0.0);
  spots.push({x:42,z:47,r:1.4,where:-1,label:'Monter dans la chaise',act:()=>{setPose('sit',42,45.4,0,'chair',[42,47.2],2.37);toast('Tu surveilles la plage!')}});
  const ls=label('SAUVETEUR','#d32f2f','#fff',1.4,0.35);ls.position.set(42,2.05,46.32);
  for(const x of [27.5,34.5])box(0.1,2.4,0.1,0xffffff,x,0,45,{col:true});
  const net=new THREE.Mesh(new THREE.PlaneGeometry(7,0.8),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.55,side:THREE.DoubleSide}));net.position.set(31,1.95,45);scene.add(net);
  ball=new THREE.Mesh(new THREE.SphereGeometry(0.16,14,10),M(0xfff176,0.5));ball.castShadow=true;scene.add(ball);
  {const wdb=TM(T.wood(0x9c7a55),'bw');box(3.4,0.12,8,0,0,0,47.5,{mat:wdb,ts:2,shadow:false});for(const x of [-1.9,1.9])box(0.22,3.4,0.22,0x6d4c41,x,0,44.2);box(4.2,0.25,0.3,0x6d4c41,0,3.3,44.2);
   const sg=label('PLAGE','#0277bd','#fff',3.4,0.9);sg.position.set(0,3.95,44.05);sg.rotation.y=PI;const sg2=label('PLAGE','#0277bd','#fff',3.4,0.9);sg2.position.set(0,3.95,44.36);
   for(const x of [-12,-30,-48]){box(1.8,0.12,0.55,0x7a5236,x,0.45,42.5);carCol.push({x0:x-0.9,x1:x+0.9,z0:42.2,z1:42.8})}
   carCol.push({x0:53.9,x1:56.5,z0:55.8,z1:74.3},{x0:-1.9,x1:-1.6,z0:44,z1:44.4},{x0:1.6,x1:1.9,z0:44,z1:44.4});}
  [[-20,50,0],[-44,52,2],[-60,49,1]].forEach(([x,z,k])=>{parasol(x,z,k);box(1.1,0.02,2.1,[0xef5350,0x29b6f6,0x9ccc65][k],x+1.3,0.03,z+0.4,{shadow:false})});
  /* île, phare et bouées */
  {const isl=new THREE.Mesh(new THREE.SphereGeometry(16,32,16),new THREE.MeshStandardMaterial({map:sandT,roughness:1}));isl.scale.set(1,0.07,1);isl.position.set(30,-0.6,150);isl.receiveShadow=true;scene.add(isl);
   const gr=new THREE.Mesh(new THREE.SphereGeometry(11,28,12),M(0x5d9a3c,1));gr.scale.set(1,0.06,1);gr.position.set(30,-0.2,150);gr.receiveShadow=true;scene.add(gr);
   const segs=6;for(let k=0;k<segs;k++){const r0=1.3-k*0.07,r1=1.3-(k+1)*0.07;const c=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,1.5,20),M(k%2?0xffffff:0xc62828,0.5));c.position.set(30,0.4+k*1.5+0.75,150);c.castShadow=true;scene.add(c)}
   const top=0.4+segs*1.5;{const gal=new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.1,0.2,28),M(0x333333,0.6));gal.position.set(30,top+0.1,150);gal.castShadow=true;scene.add(gal);
     const rail=new THREE.Mesh(new THREE.TorusGeometry(2.02,0.04,6,40),M(0x222222,0.4,0.6));rail.rotation.x=PI/2;rail.position.set(30,top+1.15,150);scene.add(rail);
     for(let k=0;k<16;k++){const a=k/16*PI*2,po=new THREE.Mesh(gc('rpost',()=>new THREE.CylinderGeometry(0.025,0.025,1,6)),M(0x222222,0.4,0.6));po.position.set(30+Math.cos(a)*2.02,top+0.7,150+Math.sin(a)*2.02);scene.add(po)}
     box(0.9,1.9,0.1,0x3e2723,30,0.4,148.68);
     beam=new THREE.Mesh(new THREE.ConeGeometry(2.2,16,20,1,true).rotateZ(PI/2).translate(8,0,0),new THREE.MeshBasicMaterial({color:0xfff6c8,transparent:true,opacity:0.12,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));beam.position.set(30,top+0.7,150);scene.add(beam);
     spots.push({x:30,z:148.1,r:1.3,where:-1,lh:false,label:'Monter au sommet du phare',act:()=>fade(()=>{lh=true;player.position.set(30,top+0.2,148.3);face=PI;camYaw=PI;hud();toast('Quelle vue!')})});
     spots.push({x:30,z:148.3,r:0.9,where:-1,lh:true,label:'Redescendre',act:()=>fade(()=>{lh=false;player.position.set(30,0.4,147.6);face=PI;hud()})});}const lamp=new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.6,1,16),emit(0xfff3b0));lamp.position.set(30,top+0.7,150);scene.add(lamp);
   const rf=new THREE.Mesh(new THREE.ConeGeometry(0.9,0.8,16),M(0xc62828,0.5));rf.position.set(30,top+1.6,150);scene.add(rf);colliders.push({x0:28.7,x1:31.3,z0:148.7,z1:151.3});
   for(const [dx,dz] of [[-6,4],[5,-5],[7,5],[-4,-7]]){const tr=new THREE.Mesh(gc('icone',()=>new THREE.ConeGeometry(1.4,3.4,8)),M(0x2f6b3a,0.9));tr.position.set(30+dx,2.1,150+dz);tr.castShadow=true;scene.add(tr);colliders.push({x0:30+dx-0.4,x1:30+dx+0.4,z0:150+dz-0.4,z1:150+dz+0.4})}
   buildAphrodite(sandT,still);buildPartyIsland(sandT,still);buildParty(still);buildMiniPutt(still);
   for(const [x,z,c] of [[-10,95,0xd32f2f],[10,95,0x2e7d32],[-12,120,0xd32f2f],[14,122,0x2e7d32],[60,100,0xd32f2f],[-40,110,0x2e7d32]]){const b=new THREE.Group();const c1=new THREE.Mesh(gc('buoy',()=>new THREE.CylinderGeometry(0.35,0.45,0.9,12)),M(c,0.5));c1.position.y=0.3;b.add(c1);const c2=new THREE.Mesh(gc('buoyt',()=>new THREE.ConeGeometry(0.3,0.6,12)),M(c,0.5));c2.position.y=1.05;b.add(c2);b.position.set(x,0,z);scene.add(b);buoys.push(b)}}
  const cols=[0xe53935,0x1e88e5,0x8e24aa,0x00897b,0xfdd835,0xff7043,0x3949ab];const hairs=[0x2a1a10,0x111111,0x8a5a2b,0xc9a55a,0x5a3a1a];let ci=0;
  const P=(fem,pants)=>person(cols[ci%7],pants||cols[(ci+3)%7],SKINS[(ci++)%5],hairs[ci%5],fem,{swim:true});
  [[21.3,51.3],[35.4,53.3],[48.6,48.9]].forEach(([x,z],k)=>{const g=P(k!==1);still(g,'lie',x,z+0.9,0)});
  const a=P(true),b=P(false);still(a,'idle',39.4,54,PI/2);still(b,'idle',40.6,54,-PI/2);
  for(const [fem,x,dir] of [[true,30,1],[false,48,-1]]){const g=P(fem);npcs.push({g,mode:'walk',beach:true,alongX:true,fix:56.2,p:x,c:40,lim:24,dir,sp:1.2+rnd()*0.4})}
  [[30,63.5,PI*0.2],[48,65,PI*1.3],[58,62.5,PI]].forEach(([x,z,r],k)=>{const g=P(k===1);still(g,'swim',x,z,r)});
  const v1=P(false),v2=P(true);still(v1,'volley',29.8,42.2,0);still(v2,'volley',31,47.8,PI);vbN=[v1,v2];
  colliders.push({x0:27.5,x1:34.5,z0:44.92,z1:45.08});
  spots.push({x:31,z:40.2,r:1.6,where:-1,label:'Jouer au volley',act:joinVolley});
}
function chatGroup(still,cx,cz,n,by,mk){for(let k=0;k<n;k++){const a=k/n*PI*2,x=cx+Math.cos(a)*0.95,z=cz+Math.sin(a)*0.95;still(mk(k),'chat',x,z,Math.atan2(cx-x,cz-z),{baseY:by})}}
function buildParty(still){
  const cols=[0x222222,0xffffff,0x1e88e5,0xe53935,0xf4b400,0x8e24aa,0x00897b,0xff7043],hairs=[0x2a1a10,0x111111,0x8a5a2b,0xc9a55a,0x5a3a1a,0xe0c27a];let pi=0;
  const P=(fem,o={})=>{const i=pi++;return person(cols[i%8],cols[(i+3)%8],SKINS[i%5],hairs[i%6],fem,o)};
  /* palmiers */
  const parts=[],d=new THREE.Object3D(),add=(g,c)=>{d.updateMatrix();parts.push({g,m:d.matrix.clone(),c:new THREE.Color(c)})};
  const seg=new THREE.CylinderGeometry(0.17,0.22,0.95,8),frond=new THREE.BoxGeometry(2.8,0.03,0.6).translate(1.4,0,0),nut=new THREE.SphereGeometry(0.16,8,6);
  for(const [px,pz] of [[-64,42],[-54,43],[-38,41.5],[-25,43],[-16,42],[-8,41.6],[8,42],[20,42.5],[46,42],[58,41.5],[66,42.5],[46,36.5],[66,36.5]]){
    const dir=rnd()<0.5?-1:1;let x=px,y=0;
    for(let i=0;i<8;i++){d.position.set(x,y+0.45,pz);d.rotation.set(0,0,-dir*0.05*i);d.scale.set(1-i*0.04,1,1-i*0.04);add(seg,i%2?0x8b6b4a:0x7a5c3e);x+=dir*0.07*i;y+=0.9}
    for(let k=0;k<8;k++){d.position.set(x,y+0.1,pz);d.rotation.set(0,k/8*PI*2+rnd()*0.3,-0.35-rnd()*0.3);d.scale.set(1,1,1);add(frond,new THREE.Color().setHSL(0.27+rnd()*0.05,0.5,0.28+rnd()*0.08).getHex())}
    for(let k=0;k<3;k++){d.position.set(x+Math.cos(k*2)*0.25,y-0.1,pz+Math.sin(k*2)*0.25);d.rotation.set(0,0,0);add(nut,0x5d3a1a)}
    colliders.push({x0:px-0.25,x1:px+0.25,z0:pz-0.25,z1:pz+0.25});
  }
  merged(parts);
  /* bar de plage */
  {const X=-32,Z=45;box(4.4,2.5,0.3,0x8d6e4a,X,0,44,{col:true});for(const dx of [-2.1,2.1])box(0.18,2.6,0.18,0x6d4c41,X+dx,0,46.7);
   const roof=new THREE.Mesh(new THREE.ConeGeometry(3.6,1.5,10),M(0xc9a35a,1));roof.scale.set(1,1,0.85);roof.position.set(X,3.25,45.4);roof.castShadow=true;scene.add(roof);
   box(4.2,1.05,0.7,0xb08850,X,0,46.5,{col:true});box(4.4,0.08,0.9,0x5d4037,X,1.05,46.5);
   for(let k=0;k<9;k++){const b=new THREE.Mesh(gc('bottle',()=>new THREE.CylinderGeometry(0.05,0.06,0.32,8)),M([0x2e7d32,0x8d6e63,0x1565c0,0xc62828,0xf9a825][k%5],0.2));b.position.set(X-1.6+k*0.4,1.7,44.25);scene.add(b)}
   box(3.8,0.06,0.3,0x5d4037,X,1.52,44.25);
   const lb=label('BAR DE PLAGE','#00838f','#fff',3,0.6);lb.position.set(X,2.35,46.85);
   still(P(false,{top:'tank'}),'idle',X,45.3,0);
   for(const dx of [-1.4,1.4]){const st=new THREE.Mesh(gc('stool',()=>new THREE.CylinderGeometry(0.25,0.2,0.72,12)),M(0x6d4c41,0.7));st.position.set(X+dx,0.36,47.4);scene.add(st);
     spots.push({x:X+dx,z:47.4,r:1.1,where:-1,label:'S\'asseoir au bar',act:()=>setPose('sit',X+dx,47.4,PI,'chair',[X+dx,48.4],0.72)})}
   spots.push({x:X,z:47.6,r:1.3,where:-1,label:'Commander',act:()=>openMenu('bar')});}
  /* groupes qui jasent sur la plage */
  chatGroup(still,-8,51,3,0,k=>P(k!==1,{swim:true}));
  chatGroup(still,-40,48.6,3,0,k=>P(k===0,{top:k?'t':'tank'}));
  for(const [x,z,r] of [[2.5,47,PI*0.3],[-24,51,PI]]){still(P(true,{swim:true}),'chill',x,z,r)}
  /* hôtel avec party sur le toit */
  const TW=TOWER,fac=tex((g,S)=>{const gr=g.createLinearGradient(0,0,S,S);gr.addColorStop(0,'#3d6e8f');gr.addColorStop(1,'#1d3a52');g.fillStyle=gr;g.fillRect(0,0,S,S);for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=`rgba(255,255,255,${0.05+Math.random()*0.15})`;g.fillRect(i*64+6,j*64+6,52,52)}g.fillStyle='#d9dde2';for(let i=0;i<=4;i++){g.fillRect(i*64-3,0,6,S);g.fillRect(0,i*64-3,S,6)}});
  box(TW.x1-TW.x0,TW.h,TW.z1-TW.z0,0,(TW.x0+TW.x1)/2,0,(TW.z0+TW.z1)/2,{mat:TM(fac,'fac',{roughness:0.15,metalness:0.5,envMapIntensity:1.3}),ts:6});
  colliders.push({x0:TW.x0,x1:TW.x1,z0:TW.z0,z1:TW.z1,tower:true});
  box(TW.x1-TW.x0+0.4,0.6,TW.z1-TW.z0+0.4,0xe8e6e1,(TW.x0+TW.x1)/2,TW.h-0.4,(TW.z0+TW.z1)/2);
  box(4,3,0.2,0x222222,56,0,TW.z1+0.05);box(3.4,2.7,0.05,0,56,0,TW.z1+0.17,{mat:glassMat});box(0.06,2.7,0.07,0x222222,56,0,TW.z1+0.2);for(const dx of [-0.25,0.25])box(0.05,0.6,0.08,0xd4af37,56+dx,0.9,TW.z1+0.24);box(6,0.25,2,0xe8e6e1,56,3,TW.z1+1);for(const dx of [-2.8,2.8])box(0.15,3,0.15,0xd4af37,56+dx,0,TW.z1+1.9);{const e=label('ENTRÉE','#d4af37','#111111',1.8,0.4);e.position.set(56,2.75,TW.z1+2.02)}box(1.6,0.02,5,0x8e2430,56,0.03,TW.z1+2.6,{shadow:false});
  {const l=label('HÔTEL PETITEVILLE','#111111','#f2c27b',6,0.9);l.position.set(56,4.2,TW.z1+0.12)}
  box(4,0.05,6,0,56,0,TW.z1+3,{mat:TM(T.concrete(),'cc'),ts:3,shadow:false});
  const Y=ROOF.y,deck=TM(T.wood(0x9c7552),'roofdeck',{roughness:0.6});
  box(ROOF.x1-ROOF.x0+0.6,0.12,ROOF.z1-ROOF.z0+0.6,0,(TW.x0+TW.x1)/2,Y-0.105,(TW.z0+TW.z1)/2,{mat:deck,ts:2.5,shadow:false});
  const pl=ROOF.pool,pw=new THREE.MeshStandardMaterial({color:0x29b6f6,roughness:0.05,metalness:0.2,emissive:0x0b4f78,emissiveIntensity:0.35});
  box(pl.x1-pl.x0,0.03,pl.z1-pl.z0,0,(pl.x0+pl.x1)/2,Y+0.0,(pl.z0+pl.z1)/2,{mat:pw,shadow:false});
  for(const [w,dd,x,z] of [[pl.x1-pl.x0+0.5,0.25,(pl.x0+pl.x1)/2,pl.z0-0.12],[pl.x1-pl.x0+0.5,0.25,(pl.x0+pl.x1)/2,pl.z1+0.12],[0.25,pl.z1-pl.z0,pl.x0-0.12,(pl.z0+pl.z1)/2],[0.25,pl.z1-pl.z0,pl.x1+0.12,(pl.z0+pl.z1)/2]])box(w,0.1,dd,0xf2f2f2,x,Y,z,{shadow:false});
  const glassR=new THREE.MeshStandardMaterial({color:0xbfe6ff,transparent:true,opacity:0.3,roughness:0.05});
  for(const [w,dd,x,z] of [[TW.x1-TW.x0,0.06,(TW.x0+TW.x1)/2,TW.z0+0.1],[TW.x1-TW.x0,0.06,(TW.x0+TW.x1)/2,TW.z1-0.1],[0.06,TW.z1-TW.z0,TW.x0+0.1,(TW.z0+TW.z1)/2],[0.06,TW.z1-TW.z0,TW.x1-0.1,(TW.z0+TW.z1)/2]]){const g=new THREE.Mesh(new THREE.BoxGeometry(w,1.1,dd),glassR);g.position.set(x,Y+0.55,z);scene.add(g)}
  box(1.6,2.5,1.4,0xe8e6e1,50,Y,23.5,{col:true});box(1,2.1,0.05,0x444444,50,Y,24.22);
  spots.push({x:50,z:24.9,r:0.9,where:-1,roof:true,label:'Prendre l\'ascenseur',act:()=>hotelLift()});
  for(const x of [50.2,52.2,54.2,56.2]){box(0.75,0.35,2,0xffffff,x,Y,31.6);box(0.7,0.12,1.9,0xf06292,x,Y+0.35,31.6);
    spots.push({x,z:30.4,r:0.9,where:-1,roof:true,label:'S\'allonger',act:()=>setPose('lie',x,32.5,0,'lounge',[x,30.2],Y+0.47)})}
  for(const [x,z] of [[51.2,32.9],[55.2,32.9]]){const pole=new THREE.Mesh(gc('ppole',()=>new THREE.CylinderGeometry(0.04,0.04,2.5,8)),M(0xeeeeee,0.4));pole.position.set(x,Y+1.25,z);scene.add(pole);const can=new THREE.Mesh(gc('canopy',()=>new THREE.ConeGeometry(1.5,0.55,16,1,true)),TM(T.stripes('#111111','#ffffff'),'canbw',{side:THREE.DoubleSide,roughness:0.8}));can.position.set(x,Y+2.55,z);scene.add(can)}
  box(3,1.1,0.8,0x111111,61,Y,31.4,{col:true});box(3.2,0.08,1,0xd4af37,61,Y+1.1,31.4);
  spots.push({x:61,z:30.4,r:1.3,where:-1,roof:true,label:'Commander',act:()=>openMenu('bar')});
  /* tremplin */
  box(2.2,0.08,0.5,0xffffff,58.5,Y+0.55,28);box(0.4,0.55,0.4,0xb0bec5,59.3,Y,28);
  spots.push({x:59.9,z:28,r:0.9,where:-1,roof:true,label:'Plonger dans la piscine',act:()=>{endEmote();pdive={t0:t};face=-PI/2;toast('Plouf!')}});
  /* platines */
  spots.push({x:62.2,z:24.9,r:1,where:-1,roof:true,label:'Prendre les platines',act:()=>{player.position.set(60.15,Y,23.4);face=0;startEmote('dj');djOn=true;toast('Le party lève! Tout le monde danse!')}});
  /* spa */
  {const sx=56,sz=24.1;const tub=new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.2,0.6,28),M(0xf5f5f5,0.4));tub.position.set(sx,Y+0.3,sz);tub.castShadow=true;scene.add(tub);
   const wt=new THREE.Mesh(new THREE.CircleGeometry(1.08,28),new THREE.MeshStandardMaterial({color:0x4dd0e1,emissive:0x00838f,emissiveIntensity:0.5,roughness:0.1}));wt.rotation.x=-PI/2;wt.position.set(sx,Y+0.56,sz);scene.add(wt);
   colliders.push({x0:sx-1.2,x1:sx+1.2,z0:sz-1.2,z1:sz+1.2,roofOnly:true});SPA.x=sx;SPA.z=sz;SPA.y=Y+0.57;
   spots.push({x:sx,z:sz+1.6,r:1.1,where:-1,roof:true,label:'Relaxer dans le spa',act:()=>{setPose('sit',sx,sz+0.3,PI,'spa',[sx,sz+1.8],Y+0.15);toast('Ahhh... les bulles!')}})}
  /* feux d'artifice */
  spots.push({x:56,z:32.6,r:1.2,where:-1,roof:true,label:'Feux d\'artifice (10 $)',act:()=>{if(money<10)return toast('Il te faut 10 $.');money-=10;hud();launchFireworks();toast('Regarde le ciel!')}});
  box(2.2,0.95,0.8,0x222222,61,Y,24.4,{col:true});for(const dx of [-0.5,0.5]){const tt=new THREE.Mesh(gc('tt',()=>new THREE.CylinderGeometry(0.28,0.28,0.04,20)),M(0x111111,0.3));tt.position.set(61+dx,Y+0.98,24.4);scene.add(tt)}
  for(const dx of [-1.6,1.6]){box(0.7,1.6,0.6,0x1a1a1a,61+dx,Y,23.6);const cone=new THREE.Mesh(gc('spkc',()=>new THREE.CircleGeometry(0.22,16)),M(0x444444,0.4));cone.position.set(61+dx,Y+1.05,23.92);scene.add(cone)}
  for(const [x0,z0,x1,z1] of [[48.6,22.9,63.4,22.9],[48.6,33.1,63.4,33.1],[48.6,22.9,48.6,33.1],[63.4,22.9,63.4,33.1]])for(let k=0;k<=12;k++){const f=k/12,b=new THREE.Mesh(gc('bulb2',()=>new THREE.SphereGeometry(0.06,6,4)),emit([0xfff3b0,0xff80ab,0x80d8ff][k%3]));b.position.set(x0+(x1-x0)*f,Y+2.3-Math.sin(f*PI)*0.4,z0+(z1-z0)*f);scene.add(b)}
  for(const [x,z] of [[48.7,23],[63.3,23],[48.7,33],[63.3,33]])box(0.08,2.4,0.08,0x333333,x,Y,z);
  still(P(false,{top:'t',build:'fit'}),'dance',61,23.75,0,{baseY:Y});
  still(P(true,{top:'tank'}),'idle',61,32.2,PI,{baseY:Y});
  for(let k=0;k<5;k++){const a=k/5*PI*2,x=60.4+Math.cos(a)*1.8,z=27.6+Math.sin(a)*1.6;still(P(k%2===0,{swim:k===2}),'dance',x,z,Math.atan2(60.4-x,27.6-z),{baseY:Y})}
  chatGroup(still,58.5,30.6,3,Y,k=>P(k===1));
  for(const x of [52,55.5]){still(P(x>53,{swim:true}),'swim',x,28,rnd()*6,{baseY:Y-0.05})}
  for(const x of [51,54]){const g=P(x>52,{swim:true});still(g,'sit',x,25.7,PI,{baseY:Y});npcs[npcs.length-1].home[3]=Y-0.8*g.userData.hs+0.02}
  {const g=P(true,{swim:true});still(g,'lie',56.2,32.5,0,{baseY:Y+0.3})}
}
/* ---------- PARTY ISLAND ---------- */
const PRT={x:140,z:330,r:28,R:32,cy:-0.9,n:'Party Island'};ISLES.push(PRT);
const PIS={conf:[],style:'house',dropT:0,hypeT:0,tiles:null,spk:[],lights:[],lasers:[],screen:null,beat:0,beatT:0,foam:[],foamT:-99,fire:[]};
function buildPartyIsland(sandT,still){const X=PRT.x,Z=PRT.z,H=(x,z)=>landH(PRT,x,z);
  const isl=new THREE.Mesh(new THREE.SphereGeometry(PRT.R,44,18),new THREE.MeshStandardMaterial({map:sandT,roughness:1}));isl.scale.set(1,0.07,1);isl.position.set(X,PRT.cy,Z);isl.receiveShadow=true;scene.add(isl);
  mapLabels.push({n:'Party Island',door:{x:X,z:Z}});
  const cols=[0xe53935,0x1e88e5,0x8e24aa,0x00897b,0xfdd835,0xff7043,0x3949ab,0xec407a,0x26c6da],hairs=[0x2a1a10,0x111111,0x8a5a2b,0xc9a55a,0x5a3a1a,0xe0c27a];let ci=0;
  const P=(fem)=>{const i=ci++;return person(cols[i%9],cols[(i+4)%9],SKINS[i%5],hairs[i%6],fem,{swim:true})};
  const bottle=g=>{const b=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.04,0.22,8),M(0x6d4c1a,0.3));b.position.set(0,-0.31,0.06);g.userData.bottle=b;g.userData.arms[1].userData.fore.add(b)};
  /* palmiers */
  for(let k=0;k<12;k++){const a=k/12*PI*2+0.2,r=PRT.r-4-(k%3),x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r,y=H(x,z);const tr=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.26,6,8),M(0x8b6b4a,0.9));tr.position.set(x,y+3,z);tr.rotation.z=0.08;tr.castShadow=true;scene.add(tr);colliders.push({x0:x-0.3,x1:x+0.3,z0:z-0.3,z1:z+0.3});
    for(let f=0;f<7;f++){const fr=new THREE.Mesh(new THREE.BoxGeometry(2.8,0.04,0.6),M(0x388e3c,0.8));const fa=f/7*PI*2;fr.position.set(x+Math.cos(fa)*1.3,y+6,z+Math.sin(fa)*1.3);fr.rotation.y=-fa;fr.rotation.z=-0.4;fr.castShadow=true;scene.add(fr)}}
  /* scène du DJ */
  const SZ=Z+10,sy=Math.max(0.35,PRT.cy+0.07*PRT.R*Math.sqrt(Math.max(0,1-(10/PRT.R)**2)));PRT.stage=sy+1.02;box(12,1.2,6,0x212121,X,sy-0.2,SZ);box(12.2,0.1,6.2,0x7c4dff,X,sy+1,SZ);
  for(const x of [-5.8,5.8])for(const z of [-2.8,2.8])box(0.25,7,0.25,0x9e9e9e,X+x,sy+1,SZ+z,{shadow:false});box(12,0.35,0.35,0x9e9e9e,X,sy+8,SZ-2.8,{shadow:false});box(12,0.35,0.35,0x9e9e9e,X,sy+8,SZ+2.8,{shadow:false});
  for(let k=0;k<6;k++){const sp=new THREE.Mesh(new THREE.ConeGeometry(0.25,0.5,10),emit(cols[k]));sp.position.set(X-5+k*2,sy+7.6,SZ-2.8);sp.rotation.x=PI*0.75;scene.add(sp);PIS.lights.push(sp);
    const lz=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,22,4),new THREE.MeshBasicMaterial({color:[0x00ff6a,0xff00e6,0x00e5ff][k%3],transparent:true,opacity:0.55,blending:THREE.AdditiveBlending,depthWrite:false}));lz.geometry.translate(0,-11,0);lz.position.copy(sp.position);scene.add(lz);PIS.lasers.push({m:lz,ph:k})}
  {const cv=document.createElement('canvas');cv.width=512;cv.height=192;const tx=new THREE.CanvasTexture(cv);const sc=new THREE.Mesh(new THREE.PlaneGeometry(10,3.75),new THREE.MeshBasicMaterial({map:tx}));sc.position.set(X,sy+4.3,SZ+2.75);sc.rotation.y=PI;scene.add(sc);PIS.screen={cv,g:cv.getContext('2d'),tx}}
  box(3,1,1,0x111111,X,sy+1,SZ-0.8);for(const s of [-0.8,0.8]){const pl=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,0.05,20),M(0x424242,0.3,0.6));pl.position.set(X+s,sy+2.03,SZ-0.8);scene.add(pl);PIS.spk.push({m:pl,deck:true})}
  for(const x of [-7.6,7.6]){for(let k=0;k<3;k++){const sp=new THREE.Group();const bx2=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.6,1.4),M(0x111111,0.6));sp.add(bx2);for(const [cy,r] of [[0.35,0.5],[-0.4,0.3]]){const cn=new THREE.Mesh(new THREE.CircleGeometry(r,20),M(0x424242,0.4,0.4));cn.position.set(0,cy,-0.71);cn.rotation.y=PI;sp.add(cn);const cc=new THREE.Mesh(new THREE.CircleGeometry(r*0.35,16),M(0x9e9e9e,0.3,0.7));cc.position.set(0,cy,-0.72);cc.rotation.y=PI;sp.add(cc)}
      sp.position.set(X+x,sy+0.8+k*1.6,SZ-1);sp.castShadow=true;scene.add(sp);PIS.spk.push({m:sp})}colliders.push({x0:X+x-0.9,x1:X+x+0.9,z0:SZ-1.7,z1:SZ-0.3,h:99})}
  {const l=label('PARTY ISLAND','#ff00e6','#ffffff',8,1.2);l.position.set(X,sy+8.9,SZ-2.9);l.rotation.y=PI}
  const dj=person(0x111111,0x1e88e5,SKINS[2],0x111111,false,{swim:true});dj.position.set(X,sy+1.05,SZ+0.2);dj.rotation.y=PI;const hp=new THREE.Mesh(new THREE.TorusGeometry(0.17,0.04,6,14,PI),M(0x212121,0.4));hp.position.set(0,1.75,0);dj.add(hp);PIS.dj=dj;
  spots.push({x:X,z:SZ-3.6,r:1.6,where:-1,label:'Monter sur scène et prendre les platines',act:()=>{player.position.set(X+1.8,PRT.stage,SZ-0.2);face=PI;startEmote('dj');if(emote){emote.by=PRT.stage;emote.pisdj=1}PIS.boost=t+30;PIS.hypeT=t+20;toast('C\'est TOI le DJ! Appuie sur « Console DJ » pour mixer.');djConsole()}});
  /* piste de danse lumineuse */
  const FZ=Z-1,fy=H(X,FZ)+0.06,NX=12,NZ=10,tiles=new THREE.InstancedMesh(new THREE.BoxGeometry(0.95,0.08,0.95),new THREE.MeshStandardMaterial({roughness:0.3,emissive:0xffffff,emissiveIntensity:0.4}),NX*NZ),mt=new THREE.Matrix4();
  for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){mt.makeTranslation(X-NX/2+0.5+i,fy,FZ-NZ/2+0.5+j);tiles.setMatrixAt(i*NZ+j,mt);tiles.setColorAt(i*NZ+j,new THREE.Color(cols[(i+j)%9]))}scene.add(tiles);PIS.tiles=tiles;
  for(let k=0;k<34;k++){const x=X-5.5+Math.random()*11,z=FZ-4.5+Math.random()*9.5,g=P(k%2===0);if(k%3===0)bottle(g);still(g,'dance',x,z,Math.atan2(X-x,SZ-z)+(Math.random()-0.5)*0.8,{baseY:fy,pis:true})}
  /* bars tiki (tournés vers la piste de danse) */
  for(const s of [-1,1]){const bx=X+s*13,bz=Z-1,by=H(bx,bz),ry=s<0?PI/2:-PI/2,c=Math.cos(ry),sn=Math.sin(ry);const W=(lx,lz)=>[bx+lx*c+lz*sn,bz-lx*sn+lz*c];
    const g=new THREE.Group();g.position.set(bx,by,bz);g.rotation.y=ry;scene.add(g);const Pp={parent:g};
    box(4.4,1.1,1.4,0x8d6e63,0,0,0,Pp);box(4.6,0.1,1.6,0xd7ccc8,0,1.1,0,Pp);const rf=new THREE.Mesh(new THREE.ConeGeometry(4,1.6,10),M(0xc8a165,1));rf.position.set(0,3.6,-0.6);rf.castShadow=true;g.add(rf);for(const dx of [-2,2])box(0.2,2.9,0.2,0x6d4c41,dx,0,0.3,{...Pp,shadow:false});
    for(let k=0;k<3;k++){const kg=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,0.7,14),M(0xb0bec5,0.3,0.8));kg.position.set(-1.4+k*1.4,0.35,-1.4);g.add(kg)}
    for(let k=0;k<3;k++){const tp=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,0.4,6),M(0xd4af37,0.2,0.9));tp.position.set(-0.6+k*0.6,1.35,-0.3);g.add(tp)}
    const l=label(s<0?'TIKI BAR':'BAR DE LA PLAGE','#ff6f00','#ffffff',3.4,0.6,g);l.position.set(0,2.5,0.35);
    colliders.push({x0:bx-0.75,x1:bx+0.75,z0:bz-2.25,z1:bz+2.25});
    const [tx,tz]=W(0,-1);const bt=person(0xffffff,0x263238,SKINS[(s+2)%5],0x3b2a1a,s>0,{});bt.position.set(tx,by,tz);bt.rotation.y=ry;
    const [sx,sz]=W(0,1.6);spots.push({x:sx,z:sz,r:1.6,where:-1,label:'Commander au bar',act:()=>openMenu('bar')});
    for(let k=0;k<4;k++){const g2=P(k%2===1);bottle(g2);const [x,z]=W(-1.6+k*1.1,1.4+(k%2)*0.6);still(g2,'chat',x,z,ry+PI+(Math.random()-0.5)*0.6,{baseY:H(x,z)})}}
  /* glacières à bière */
  for(const [dx,dz] of [[-8,-8],[8,-8],[0,-12]]){const x=X+dx,z=Z+dz,y=H(x,z);box(1.2,0.6,0.7,0x1565c0,x,y,z,{col:true});box(1.25,0.1,0.75,0xffffff,x,y+0.6,z);spots.push({x,z:z+1.1,r:1.2,where:-1,label:'Prendre une bière dans la glacière',act:()=>{hold('beer');toast('Une bière froide de la glacière!')}})}
  /* beer pong (jouable) */
  {const x=X-9,z=Z-15,y=H(x,z);box(1.2,0.75,2.6,0xf5f5f5,x,y,z,{col:true});box(1.22,0.02,0.04,0x1e88e5,x,y+0.76,z,{shadow:false});const BP={on:false,turn:'me',me:[],them:[],ball:null,x,z,y,score:[0,0]};PIS.bp=BP;
   for(const s of [-1,1])for(let r=0;r<3;r++)for(let c=0;c<=r;c++){const cp=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.045,0.13,10),M(0xe53935,0.4));cp.position.set(x-r*0.07+c*0.14,y+0.82,z+s*(1.1-r*0.12));scene.add(cp);(s>0?BP.me:BP.them).push(cp)}
   const opp=P(false);still(opp,'idle',x,z-1.85,0,{baseY:H(x,z-1.85)});BP.opp=opp;const fan=P(true);bottle(fan);still(fan,'idle',x+1.6,z+0.4,-PI/2,{baseY:H(x+1.6,z+0.4)});
   const bl=new THREE.Mesh(new THREE.SphereGeometry(0.035,10,8),M(0xffffff,0.3));bl.visible=false;scene.add(bl);BP.bm=bl;
   spots.push({x,z:z+2.5,r:1.5,where:-1,label:'Jouer au beer pong',act:()=>{if(BP.on)return;BP.on=true;BP.turn='me';BP.me.concat(BP.them).forEach(c=>c.visible=true);player.position.set(x,H(x,z+1.8),z+1.8);face=PI;camYaw=PI;$('bpm').style.display='block';CAMFN=()=>({p:new THREE.Vector3(x+0.9,y+3.9,z+3.9),l:new THREE.Vector3(x,y+0.6,z-0.7)});toast('Beer pong! Appuie sur LANCER quand le curseur est dans le vert.')}})}
  /* feu de camp */
  {const x=X+9,z=Z-15,y=H(x,z);for(let k=0;k<4;k++){const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,1.4,8),M(0x5d4037,0.9));lg.rotation.z=PI/2;lg.rotation.y=k*PI/4;lg.position.set(x,y+0.15,z);scene.add(lg)}
   for(let k=0;k<3;k++){const fl=new THREE.Mesh(new THREE.ConeGeometry(0.4-k*0.1,1.2-k*0.2,8),emit([0xff6f00,0xffa000,0xffeb3b][k]));fl.position.set(x,y+0.6,z);scene.add(fl);PIS.fire.push(fl)}colliders.push({x0:x-0.7,x1:x+0.7,z0:z-0.7,z1:z+0.7});
   chatGroup(still,x,z,6,y,k=>{const g=P(k%2===0);if(k%2)bottle(g);return g});npcs.slice(-6).forEach(n=>{const a=Math.atan2(n.home[0]-x,n.home[1]-z);n.g.position.x=x+Math.sin(a)*2.2;n.g.position.z=z+Math.cos(a)*2.2;n.home[0]=n.g.position.x;n.home[1]=n.g.position.z})}
  /* canon à mousse */
  {const x=X+6.8,z=SZ-3.2,y=H(x,z);const cn=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.45,1.4,12),M(0x00bcd4,0.3,0.5));cn.position.set(x,y+1,z);cn.rotation.x=-0.9;scene.add(cn);box(0.8,0.6,0.8,0x37474f,x,y,z,{col:true});
   spots.push({x:x+1.2,z:z-0.6,r:1.3,where:-1,label:'Lancer le canon à mousse',act:()=>{PIS.foamT=t;toast('FOAM PARTY! De la mousse partout!');noise(1.5,1200,0.25)}})}
  /* serviettes, gens couchés, baigneurs, bouées */
  for(let k=0;k<6;k++){const a=-0.4-k*0.42,r=PRT.r-7,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r,y=H(x,z);box(1,0.02,2,cols[k],x,y+0.02,z,{shadow:false});const g=P(k%2===0);still(g,'lie',x,z+0.8,0,{baseY:y+0.04})}
  for(let k=0;k<7;k++){const a=k/7*PI*2+0.5,r=PRT.r+3,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r;const g=P(k%2===1);still(g,'swim',x,z,a+PI/2);if(k%2===0){const fl=new THREE.Mesh(new THREE.TorusGeometry(0.7,0.25,10,20),M([0xff4081,0xffeb3b,0x40c4ff][k%3],0.4));fl.rotation.x=PI/2;fl.position.set(x+1.4,0.15,z);scene.add(fl)}}
  for(let k=0;k<2;k++){const a=1.8+k*0.6,r=PRT.r+5,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r;const fm=new THREE.Group();const b=new THREE.Mesh(new THREE.TorusGeometry(0.8,0.3,10,20),M(0xf48fb1,0.4));b.rotation.x=PI/2;fm.add(b);const nk=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.18,1.4,8),M(0xf48fb1,0.4));nk.position.set(0.7,0.7,0);nk.rotation.z=-0.3;fm.add(nk);const hd=new THREE.Mesh(new THREE.SphereGeometry(0.25,10,8),M(0xf48fb1,0.4));hd.position.set(0.85,1.45,0.1);fm.add(hd);fm.position.set(x,0.1,z);scene.add(fm)}
  /* quai + bateau-taxi */
  const dz0=Z-PRT.r+1;box(3,0.3,8,0x8d6e4a,X,0.3,dz0-3,{shadow:false});for(const s of [-1,1])for(let k=0;k<4;k++)box(0.25,1.4,0.25,0x6d4c41,X+s*1.4,-0.8,dz0-6.5+k*2.2,{shadow:false});
  const taxi=(x,z,ry)=>{const g=new THREE.Group();const h=new THREE.Mesh(new THREE.BoxGeometry(2,0.8,4.5),M(0xffeb3b,0.4));g.add(h);const c=new THREE.Mesh(new THREE.BoxGeometry(1.6,1,1.6),M(0xffffff,0.4));c.position.set(0,0.9,-0.6);g.add(c);const sg=label('TAXI',  '#111111','#ffeb3b',1.2,0.35,g);sg.position.set(0,1.55,-0.6);sg.rotation.y=ry>0?PI:0;g.position.set(x,0.2,z);g.rotation.y=ry;scene.add(g);return g};
  taxi(X+2.8,dz0-4,0);
  spots.push({x:X,z:Z-PRT.r+3,r:1.6,where:-1,label:'Bateau-taxi : retour en ville',act:()=>fade(()=>{player.position.set(55.2,0.5,72.5);face=PI;camYaw=PI;hud();toast('De retour en ville!')})});
  spots.push({x:55.2,z:73.2,r:1.5,where:-1,label:'Bateau-taxi vers Party Island',act:()=>fade(()=>{player.position.set(X,H(X,Z-PRT.r+4),Z-PRT.r+4);face=0;camYaw=0;hud();toast('Bienvenue sur Party Island! 🎉')})});
}
/* beer pong : lancer */
function bpThrow(){const BP=PIS.bp;if(!BP||!BP.on||BP.turn!=='me'||BP.ball)return;const v=Math.sin(t*2.6),acc=Math.abs(v),hit=acc<0.2||(acc<0.38&&Math.random()<0.4);const left=BP.them.filter(c=>c.visible);if(!left.length)return;const cup=left[Math.floor(Math.random()*left.length)];
  const p0=new THREE.Vector3(BP.x,BP.y+1.45,BP.z+1.6),p1=hit?cup.position.clone().add(new THREE.Vector3(0,0.05,0)):cup.position.clone().add(new THREE.Vector3(v*0.5+(v>0?0.15:-0.15),0.02,-0.25));BP.turn='flying';tone(700,0.08,0,'triangle',0.06);
  BP.ball={p0,p1,t0:t,dur:0.9,cb:()=>{if(hit){cup.visible=false;tone(880,0.12,0,'triangle',0.1);tone(1320,0.2,0.12,'triangle',0.1);toast(['Dans le verre!','SPLASH! Ton adversaire boit!','Quel lancer!'][Math.floor(Math.random()*3)])}else toast(acc<0.38?'Ça a rebondi sur le bord!':'Raté!');
    if(!BP.them.some(c=>c.visible)){BP.on=false;$('bpm').style.display='none';CAMFN=null;camYaw=face;kaching();hold('beer');toast('VICTOIRE au beer pong! 🏆 Une bière pour le champion!');return}BP.turn='them';setTimeout(bpOpp,1300)}}}
function bpOpp(){const BP=PIS.bp;if(!BP.on)return;const left=BP.me.filter(c=>c.visible);const cup=left[Math.floor(Math.random()*left.length)],hit=Math.random()<0.42;const p0=new THREE.Vector3(BP.x,BP.y+1.45,BP.z-1.6),p1=hit?cup.position.clone().add(new THREE.Vector3(0,0.05,0)):cup.position.clone().add(new THREE.Vector3((Math.random()-0.5)*0.8,0.02,0.3));BP.opp.userData.arms[1].rotation.x=-2.4;
  BP.ball={p0,p1,t0:t,dur:0.9,cb:()=>{BP.opp.userData.arms[1].rotation.x=0;if(hit){cup.visible=false;toast('L\'adversaire marque! Cul sec!');noise(0.3,800,0.15)}else toast('L\'adversaire a raté! À toi!');
    if(!BP.me.some(c=>c.visible)){BP.on=false;$('bpm').style.display='none';CAMFN=null;camYaw=face;toast('Défaite… ton adversaire a gagné! Revanche?');return}BP.turn='me'}}}
/* console DJ */
const DJB=[['🎵 Musique',[['house','House'],['techno','Techno'],['reggaeton','Reggaeton'],['hiphop','Hip-hop']]],['🎛️ Effets',[['drop','💥 DROP','big'],['scratch','💿 Scratch'],['horn','📯 Klaxon']]],['✨ Show',[['fire','🎆 Feux d\'artifice','fw'],['foam','🫧 Mousse']]]];
function djConsole(){const bar=$('djbar');if(!bar.dataset.ok){bar.dataset.ok=1;bar.innerHTML=DJB.map(([l,bs])=>`<div class="dr"><span class="dl">${l}</span>${bs.map(([k,n,c])=>`<button data-a="${k}" class="${c||''}">${n}</button>`).join('')}</div>`).join('');bar.addEventListener('click',e=>{const b=e.target.closest('button');if(b){e.stopPropagation();djAct(b.dataset.a)}});['pointerdown','touchstart'].forEach(ev=>bar.addEventListener(ev,e=>e.stopPropagation()))}
  bar.style.display='flex';bar.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.a===PIS.style));const st=PRT.stage,X=PRT.x,SZ=PRT.z+10;CAMFN=()=>({p:new THREE.Vector3(X+1.2,st+5.6,SZ+2.2),l:new THREE.Vector3(X,st-1.2+(FW.lift||0)*13,PRT.z-3)})}
function djAct(a){
  PIS.hypeT=t+25;const a2=ac();
  if(['house','techno','reggaeton','hiphop'].includes(a)){PIS.style=a;PIS.beat=0;$('djbar').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.a===a));toast('Style : '+{house:'House',techno:'Techno',reggaeton:'Reggaeton',hiphop:'Hip-hop'}[a]+'! La foule adore!')}
  else if(a==='drop'){for(let k=0;k<10;k++)tone(200+k*90,0.12,k*0.09,'sawtooth',0.05);setTimeout(()=>{PIS.dropT=t+6;noise(1.2,120,0.6);shake=0.35;toast('💥 DROP!!! Tout le monde saute!');for(let k=0;k<60;k++){const m=new THREE.Mesh(new THREE.PlaneGeometry(0.15,0.25),new THREE.MeshBasicMaterial({color:[0xff4081,0xffeb3b,0x40c4ff,0x69f0ae,0xe040fb][k%5],side:THREE.DoubleSide}));m.position.set(PRT.x+(Math.random()-0.5)*14,PRT.stage+5+Math.random()*4,PRT.z-1+(Math.random()-0.5)*12);scene.add(m);PIS.conf.push({m,vy:-0.5-Math.random(),sp:Math.random()*6})}},950)}
  else if(a==='scratch'){if(a2)for(let k=0;k<6;k++){const o=a2.createOscillator(),g=a2.createGain(),t0=a2.currentTime+k*0.11;o.type='sawtooth';o.frequency.setValueAtTime(k%2?900:300,t0);o.frequency.exponentialRampToValueAtTime(k%2?250:1100,t0+0.1);g.gain.setValueAtTime(0.06,t0);g.gain.exponentialRampToValueAtTime(0.001,t0+0.11);o.connect(g).connect(MASTER||a2.destination);o.start(t0);o.stop(t0+0.12)}toast('Wikki-wikki! 💿')}
  else if(a==='horn'){[0,0.32,0.64].forEach((d,k)=>{tone(466,k===2?0.5:0.22,d,'sawtooth',0.08);tone(587,k===2?0.5:0.22,d,'sawtooth',0.06)});toast('📯 BWAAAH!')}
  else if(a==='fire'){islandFireworks(12);toast('🎆 Feux d\'artifice!')}
  else if(a==='foam'){PIS.foamT=t;toast('🫧 FOAM PARTY!');noise(1.5,1200,0.25)}
  else if(a==='quit'){endEmote()}}

/* feux d'artifice spectaculaires de l'île */
const FW={rk:[],bursts:[],light:null};
function islandFireworks(n=10){for(let i=0;i<n;i++)setTimeout(()=>{const x=PRT.x+(Math.random()-0.5)*20,dj=!!(emote&&emote.pisdj),z=dj?PRT.z-14+(Math.random()-0.5)*10:PRT.z+8+(Math.random()-0.5)*8,y=(PRT.stage||2)+1,vk=dj?0.62:1;const col=new THREE.Color().setHSL([0,0.08,0.15,0.33,0.55,0.75,0.85,0.92][Math.floor(Math.random()*8)],1,0.5);
  const m=new THREE.Mesh(gc('fwr',()=>new THREE.SphereGeometry(0.14,6,4)),new THREE.MeshBasicMaterial({color:0xfff3b0}));m.position.set(x,y,z);scene.add(m);FW.rk.push({m,v:new THREE.Vector3((Math.random()-0.5)*3,(24+Math.random()*8)*vk,(Math.random()-0.5)*3),life:1+Math.random()*0.45,col,type:['sphere','ring','willow','double','palm'][Math.floor(Math.random()*5)],tr:0});tone(300,0.6,0,'sawtooth',0.02);noise(0.5,3000,0.06)},i*320+Math.random()*120)}
function fwBurst(p,col,type){const N=type==='double'?220:type==='willow'?150:130,pos=new Float32Array(N*3),cols=new Float32Array(N*3),vel=[];const c2=new THREE.Color().setHSL((col.getHSL({}).h+0.5)%1,1,0.5);
  for(let i=0;i<N;i++){let d;if(type==='ring'){const a=i/N*PI*2;d=new THREE.Vector3(Math.cos(a),Math.sin(a)*0.25,Math.sin(a)).normalize()}else{d=new THREE.Vector3(Math.random()*2-1,Math.random()*2-1,Math.random()*2-1).normalize()}
    const sp=type==='willow'?7+Math.random()*2:type==='palm'?11+Math.random()*3:13+Math.random()*4;const v=d.multiplyScalar(type==='double'&&i%2?sp*0.55:sp);if(type==='palm')v.y=Math.abs(v.y)*0.5+3;vel.push(v);pos.set([p.x,p.y,p.z],i*3);const cc=type==='double'&&i%2?c2:type==='willow'?new THREE.Color(0xffb300):col;cols.set([cc.r,cc.g,cc.b],i*3)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(cols,3));
  if(!FW.tex){const cv=document.createElement('canvas');cv.width=cv.height=64;const g=cv.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.25,'rgba(255,255,255,0.95)');gr.addColorStop(0.55,'rgba(255,255,255,0.35)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);FW.tex=new THREE.CanvasTexture(cv)}
  const mat=new THREE.PointsMaterial({size:type==='willow'?1.5:1.9,map:FW.tex,vertexColors:true,transparent:true,opacity:1,depthWrite:false,sizeAttenuation:true});const pts=new THREE.Points(geo,mat);scene.add(pts);
  FW.bursts.push({pts,vel,life:0,max:type==='willow'?3.2:2.2,drag:type==='willow'?1.6:2.4,g:type==='willow'?3.5:6});
  if(!FW.light){FW.light=new THREE.PointLight(0xffffff,0,140);scene.add(FW.light)}FW.light.position.copy(p);FW.light.color.copy(col);FW.light.intensity=6;
  const d=player.position.distanceTo(p),dl=Math.min(1.2,d/340);setTimeout(()=>{noise(0.9,120,0.5);noise(0.4,500,0.25)},dl*1000);setTimeout(()=>{for(let k=0;k<8;k++)noise(0.05,6000+Math.random()*3000,0.05,k*0.07+Math.random()*0.05)},dl*1000+350)}
function updateIslandFW(dt){FW.lift=(FW.lift||0)+(((FW.rk.length||FW.bursts.length)?1:0)-(FW.lift||0))*Math.min(1,dt*3);for(let i=FW.rk.length-1;i>=0;i--){const r=FW.rk[i];r.life-=dt;r.v.y-=9*dt;r.m.position.addScaledVector(r.v,dt);r.tr-=dt;if(r.tr<=0){r.tr=0.03;const s=new THREE.Mesh(gc('fwt',()=>new THREE.SphereGeometry(0.07,4,3)),new THREE.MeshBasicMaterial({color:0xffcc80,transparent:true,opacity:0.9}));s.position.copy(r.m.position);scene.add(s);FW.bursts.push({trail:s,life:0,max:0.5})}
    if(r.life<=0){scene.remove(r.m);fwBurst(r.m.position.clone(),r.col,r.type);FW.rk.splice(i,1)}}
  for(let i=FW.bursts.length-1;i>=0;i--){const b=FW.bursts[i];b.life+=dt;const u=b.life/b.max;
    if(b.trail){b.trail.material.opacity=0.9*(1-u);b.trail.scale.setScalar(1-u*0.7);if(u>=1){scene.remove(b.trail);b.trail.material.dispose();FW.bursts.splice(i,1)}continue}
    const pa=b.pts.geometry.attributes.position,k=Math.exp(-b.drag*dt);for(let j=0;j<b.vel.length;j++){const v=b.vel[j];v.multiplyScalar(k);v.y-=b.g*dt;pa.array[j*3]+=v.x*dt;pa.array[j*3+1]+=v.y*dt;pa.array[j*3+2]+=v.z*dt}pa.needsUpdate=true;
    b.pts.material.opacity=u<0.6?1:Math.max(0,1-(u-0.6)/0.4)*(0.7+Math.random()*0.3);if(u>=1){scene.remove(b.pts);b.pts.geometry.dispose();b.pts.material.dispose();FW.bursts.splice(i,1)}}
  if(FW.light&&FW.light.intensity>0)FW.light.intensity=Math.max(0,FW.light.intensity-dt*14)}

function updatePartyIsland(dt){updateIslandFW(dt);const P=player.position,d=Math.hypot(P.x-PRT.x,P.z-PRT.z);
  const BP=PIS.bp;if(BP){if(BP.on&&(inside>=0||Math.hypot(P.x-BP.x,P.z-(BP.z+1.8))>2.5)){BP.on=false;$('bpm').style.display='none';CAMFN=null;camYaw=face;toast('Partie de beer pong abandonnée.')}
    if(BP.on){$('bpmk').style.left=(50+Math.sin(t*2.6)*46)+'%';$('bpm').style.opacity=BP.turn==='me'?1:0.4}
    if(BP.ball){const B=BP.ball,u=Math.min(1,(t-B.t0)/B.dur);BP.bm.visible=true;BP.bm.position.lerpVectors(B.p0,B.p1,u);BP.bm.position.y+=Math.sin(u*PI)*0.9;if(u>=1){BP.bm.visible=false;BP.ball=null;B.cb()}}}
  for(let k=PIS.conf.length-1;k>=0;k--){const c=PIS.conf[k];c.m.position.y+=c.vy*dt;c.m.rotation.x+=c.sp*dt;c.m.rotation.z+=c.sp*0.7*dt;c.m.position.x+=Math.sin(t*2+k)*dt*0.5;if(c.m.position.y<landH(PRT,c.m.position.x,c.m.position.z)+0.05){scene.remove(c.m);PIS.conf.splice(k,1)}}
  if(CAMFN&&!HUG&&!(BP&&BP.on)&&!(emote&&emote.pisdj)){CAMFN=null;camYaw=face}
  if(inside>=0||d>90)return;const near=d<70;
  const boost=PIS.boost&&t<PIS.boost,drop=PIS.dropT>t,ST={house:{iv:0.47,bass:[55,55,65.4,49]},techno:{iv:0.4,bass:[41.2,41.2,49,36.7]},reggaeton:{iv:0.5,bass:[49,49,55,43.7]},hiphop:{iv:0.62,bass:[41.2,49,36.7,43.7]}}[PIS.style||'house'];
  const md=55;if(d<md&&t>PIS.beatT){PIS.beatT=t+ST.iv*(drop?0.5:1);PIS.beat++;const b=PIS.beat,v=Math.max(0,1-d/md)*(boost?1.15:1),a=ac(),sty=PIS.style||'house';
    const kick=(dl,vol)=>{if(!a)return;const o=a.createOscillator(),g=a.createGain(),t0=a.currentTime+dl;o.frequency.setValueAtTime(130,t0);o.frequency.exponentialRampToValueAtTime(42,t0+0.16);g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(0.001,t0+0.22);o.connect(g).connect(MASTER||a.destination);o.start(t0);o.stop(t0+0.24)};
    if(v>0){const kv=0.22*v;if(sty==='hiphop'){if(b%4===0||b%4===2)kick(0,kv);if(b%4===1||b%4===3)noise(0.15,1800,0.12*v);noise(0.03,9000,0.05*v)}
      else if(sty==='reggaeton'){kick(0,kv);noise(0.07,2200,0.08*v,ST.iv*0.375);noise(0.06,2200,0.07*v,ST.iv*0.75)}
      else{kick(0,kv);if(sty==='techno'){noise(0.03,10000,0.05*v);noise(0.04,9000,0.06*v,ST.iv*0.5)}else{noise(0.05,8000,0.06*v,ST.iv*0.5);if(b%2)noise(0.1,2500,0.05*v)}}
      tone(ST.bass[(b>>2)%4],ST.iv*0.8,ST.iv*0.5,'sawtooth',0.06*v);
      if(b%4===0)[[262,330,392],[220,262,330],[294,349,440],[247,294,370]][(b>>2)%4].forEach(n=>tone(sty==='techno'?n*0.5:n,ST.iv*0.5,0,sty==='reggaeton'?'triangle':'square',0.022*v));
      if(sty!=='techno'&&b%2===0)tone([784,880,988,1047,880,784,659,698][(b>>1)%8]*(sty==='hiphop'?0.5:1),ST.iv*0.4,ST.iv*0.25,'triangle',0.035*v);if(drop&&b%2===0)noise(0.3,300,0.15*v)}
    if(PIS.tiles){const c=new THREE.Color();for(let i=0;i<PIS.tiles.count;i++){c.setHSL(((i*0.13+b*0.17)%1),0.9,(i+b)%3===0?0.6:0.25);PIS.tiles.setColorAt(i,c)}PIS.tiles.instanceColor.needsUpdate=true}
    PIS.spk.forEach(s=>{if(!s.deck)s.m.scale.set(1.06,1.06,1.06)})}
  PIS.spk.forEach(s=>{if(s.deck)s.m.rotation.y+=dt*6;else s.m.scale.lerp(new THREE.Vector3(1,1,1),Math.min(1,dt*10))});
  const ls=drop?3.5:1;PIS.lasers.forEach((L,k)=>{L.m.rotation.x=Math.sin(t*1.3*ls+L.ph)*0.7;L.m.rotation.z=Math.cos(t*0.9*ls+L.ph*1.7)*0.7;L.m.visible=Math.sin(t*2+L.ph)>-0.3});PIS.lights.forEach((l,k)=>l.material.emissiveIntensity=0.5+Math.abs(Math.sin(t*4+k)));
  PIS.fire.forEach((f,k)=>{f.scale.y=0.8+Math.random()*0.5;f.scale.x=f.scale.z=0.9+Math.random()*0.2});
  if(PIS.dj){const A=PIS.dj.userData.arms;A[0].rotation.x=-1.2+Math.sin(t*7)*0.3;A[1].rotation.x=boost?-2.9:-1.2+Math.cos(t*7)*0.3;PIS.dj.position.y+=Math.sin(t*14.6)*0.004}
  if(PIS.screen&&near){const {g,tx}=PIS.screen,W=512,Hh=192;g.fillStyle=`hsl(${(t*60)%360},80%,15%)`;g.fillRect(0,0,W,Hh);for(let k=0;k<16;k++){const h=(Math.abs(Math.sin(t*6+k*0.7))*0.8+0.2)*Hh*0.8;g.fillStyle=`hsl(${(k*22+t*90)%360},90%,55%)`;g.fillRect(k*32+4,Hh-h,24,h)}g.fillStyle='#fff';g.font='bold 40px sans-serif';g.textAlign='center';g.fillText(boost?'DJ '+'INVITÉ!':'PARTY ISLAND',W/2,60);tx.needsUpdate=true}
  if(t-PIS.foamT<15){if(PIS.foam.length<140&&Math.random()<0.6){const m=new THREE.Mesh(new THREE.SphereGeometry(0.25+Math.random()*0.35,8,6),M(0xffffff,0.9));m.position.set(PRT.x+(Math.random()-0.5)*11,landH(PRT,PRT.x,PRT.z-1)+3+Math.random()*2,PRT.z-1+(Math.random()-0.5)*9);m.userData.vy=0;scene.add(m);PIS.foam.push(m)}}
  for(let k=PIS.foam.length-1;k>=0;k--){const m=PIS.foam[k];if(m.position.y>landH(PRT,PRT.x,PRT.z-1)+0.4){m.userData.vy-=1.5*dt;m.position.y+=m.userData.vy*dt}else if(t-PIS.foamT>20){m.scale.multiplyScalar(1-dt*0.5);if(m.scale.x<0.1){scene.remove(m);PIS.foam.splice(k,1)}}}
}

function buildAphrodite(sandT,still){
  const A=APH,X=A.x,Z=A.z,marble=M(0xf4f1ea,0.45),marbleD=M(0xe3ded2,0.5);
  const isl=new THREE.Mesh(new THREE.SphereGeometry(A.R,40,18),new THREE.MeshStandardMaterial({map:sandT,roughness:1}));isl.scale.set(1,0.07,1);isl.position.set(X,A.cy,Z);isl.receiveShadow=true;scene.add(isl);
  const gr=new THREE.Mesh(new THREE.SphereGeometry(18,36,14),M(0x7fa65a,1));gr.scale.set(1,0.06,1);gr.position.set(X,-0.12,Z);gr.receiveShadow=true;scene.add(gr);
  /* temple grec */
  [[14,10,0.9],[13,9,1.2],[12,8,1.5]].forEach(([w,d,y])=>box(w,0.3,d,0,X,y,Z,{mat:marbleD}));
  const colG=gc('dcol',()=>new THREE.CylinderGeometry(0.3,0.34,1,18)),capG=gc('dcap',()=>new THREE.BoxGeometry(0.8,0.22,0.8));
  const cols=[];for(let k=0;k<6;k++){const x=-5.2+k*2.08;cols.push([x,-3.3],[x,3.3])}cols.push([-5.2,-1.1],[-5.2,1.1],[5.2,-1.1],[5.2,1.1]);
  cols.forEach(([dx,dz],k)=>{const broken=k===3||k===8,h=broken?(k===3?1.7:2.6):4.2;const c=new THREE.Mesh(colG,marble);c.scale.y=h;c.position.set(X+dx,1.8+h/2,Z+dz);c.castShadow=true;scene.add(c);
    if(!broken){const cp=new THREE.Mesh(capG,marble);cp.position.set(X+dx,1.8+h+0.11,Z+dz);scene.add(cp)}colliders.push({x0:X+dx-0.35,x1:X+dx+0.35,z0:Z+dz-0.35,z1:Z+dz+0.35})});
  for(const [dx,dz,r] of [[3.2,6.2,0.4],[4.4,6.6,1.2]]){const d=new THREE.Mesh(colG,marble);d.scale.y=1.1;d.rotation.z=PI/2;d.rotation.y=r;d.position.set(X+dx,0.75,Z+dz);d.castShadow=true;scene.add(d)}
  box(11.6,0.55,7.6,0,X,6.1,Z,{mat:marble});box(12,0.25,8,0,X,6.65,Z,{mat:marbleD});
  {const sh=new THREE.Shape();sh.moveTo(-6,0);sh.lineTo(6,0);sh.lineTo(0,1.5);sh.closePath();for(const zz of [-4,3.6]){const pd=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:0.4,bevelEnabled:false}),marble);pd.position.set(X,6.9,Z+zz);pd.castShadow=true;scene.add(pd)}
   const rg=new THREE.BoxGeometry(12.6,0.12,4.4);for(const s2 of [-1,1]){const r=new THREE.Mesh(rg,M(0xb5542f,0.8));r.rotation.x=s2*0.24;r.position.set(X,7.55,Z+s2*2);r.castShadow=true;scene.add(r)}}
  box(1.1,1.2,1.1,0,X,1.8,Z,{mat:marbleD,col:true});
  const st=person(0xf4f1ea,0xf4f1ea,0xf4f1ea,0xe9e4d8,true,{top:'dress',plain:true,style:'bun',h:1.25});st.position.set(X,3.0,Z);st.rotation.y=PI;
  st.userData.arms[1].rotation.set(-2.6,0,0.25);st.userData.arms[0].rotation.set(-0.5,0,-0.35);
  const lab=label('ÎLE D\'APHRODITE','#1f5f99','#fff',4.2,0.85);lab.position.set(X,2.6,Z-21.2);lab.rotation.y=PI;
  for(const dx of [-2,2])box(0.15,2.6,0.15,0x8d6e63,X+dx,0.2,Z-21.1);
  /* rocher d'Aphrodite */
  const rockM=M(0xcdbfa8,0.95);
  for(const [x,z,sx,sy,sz] of [[X+30,Z-6,5,9,4.2],[X+34,Z-2,2.4,3.6,2.2],[X+27,Z-11,2,2.4,1.8],[X-24,Z+8,3,2.6,2.6],[X+8,Z+23,2.6,2,2.2]]){const r=new THREE.Mesh(gc('rock',()=>new THREE.DodecahedronGeometry(1,1)),rockM);r.scale.set(sx,sy,sz);r.position.set(x,sy*0.35-0.4,z);r.rotation.y=x;r.castShadow=r.receiveShadow=true;scene.add(r);ROCKS.push({x,z,r:Math.max(sx,sz)+0.8})}
  /* oliviers et rosiers */
  for(const [dx,dz] of [[-12,-8],[11,-10],[-14,6],[13,7],[-6,13],[7,14],[-16,-1]]){const x=X+dx,z=Z+dz,y=landH(A,x,z);
    const tr=new THREE.Mesh(gc('olt',()=>new THREE.CylinderGeometry(0.18,0.38,2.4,7)),M(0x6b5a48,0.95));tr.position.set(x,y+1.1,z);tr.rotation.z=0.15;tr.castShadow=true;scene.add(tr);
    for(let k=0;k<4;k++){const f=new THREE.Mesh(blob(1),M(0x8a9a5b,0.9));const a=k*1.7;f.scale.setScalar(1.1+0.3*Math.sin(k*3));f.position.set(x+Math.cos(a)*0.9,y+2.5+(k%2)*0.5,z+Math.sin(a)*0.9);f.castShadow=true;scene.add(f)}
    colliders.push({x0:x-0.4,x1:x+0.4,z0:z-0.4,z1:z+0.4})}
  for(const [dx,dz] of [[-3.5,-6.4],[3.5,-6.4],[-8.5,-3],[8.5,-3],[-8.5,3],[8.5,3]]){const x=X+dx,z=Z+dz,y=landH(A,x,z);const b=new THREE.Mesh(blob(0.7),M(0x3f7a33,0.9));b.position.set(x,y+0.5,z);b.castShadow=true;scene.add(b);
    for(let k=0;k<7;k++){const f=new THREE.Mesh(gc('rose',()=>new THREE.SphereGeometry(0.11,8,6)),M(k%2?0xe91e63:0xc2185b,0.5));const a=k*0.9;f.position.set(x+Math.cos(a)*0.55,y+0.55+Math.sin(k*2)*0.25,z+Math.sin(a)*0.55);scene.add(f)}}
  /* coquillage géant (naissance de Vénus) */
  {const sx=X+6,sz=Z-18.5,y=landH(A,sx,sz);const g=new THREE.Group();
   for(let k=0;k<11;k++){const a=-PI/2+(k/10)*PI;const rib=new THREE.Mesh(gc('rib',()=>new THREE.ConeGeometry(0.32,2.6,8).translate(0,1.3,0)),M(k%2?0xf8d7d0:0xfbe9e4,0.5));rib.rotation.z=a;rib.rotation.x=-0.25;g.add(rib)}
   const base=new THREE.Mesh(new THREE.SphereGeometry(0.4,10,8),M(0xf4c6bd,0.5));g.add(base);g.position.set(sx,y+0.2,sz);g.rotation.y=PI*0.9;scene.add(g);colliders.push({x0:sx-1.6,x1:sx+1.6,z0:sz-1,z1:sz+1})}
  /* colombes */
  for(let k=0;k<6;k++){const d=new THREE.Group();const body=new THREE.Mesh(gc('dove',()=>new THREE.SphereGeometry(0.16,10,8)),M(0xffffff,0.6));body.scale.set(0.8,0.8,1.5);d.add(body);
    const wg=gc('dwing',()=>new THREE.BoxGeometry(0.42,0.02,0.18));const w1=new THREE.Mesh(wg,M(0xffffff,0.6));w1.position.x=-0.24;const w2=w1.clone();w2.position.x=0.24;d.add(w1,w2);scene.add(d);doves.push({d,w1,w2,a:k/6*PI*2,r:6+k%3*2.5,h:8.5+k%2*1.5})}
  for(const [dx,dz] of [[-8,-14],[9,12],[0,-10]])addCoin(X+dx,Z+dz,-1);
  for(const c of coins.slice(-3))c.by=landH(A,c.x,c.z)+0.9;
  /* les habitantes de l'île */
  const robes=[0xffffff,0xf6ecd9,0xcfe3f5,0xe2d4f0,0xf8d9c9,0xd8efd9],hairs=[0x2a1a10,0x8a5a2b,0xc9a55a,0x111111,0x6b3a1a,0xe0c27a];let hi=0;
  const W=(o={})=>person(robes[hi%6],robes[(hi+2)%6],SKINS[hi%5],hairs[(hi++)%6],true,Object.assign({greek:true,plain:true,style:['long','pony','bun','long'][hi%4]},o));
  for(let k=0;k<5;k++){const a=k/5*PI*2,x=X+Math.cos(a)*2.3,z=Z-15+Math.sin(a)*2.3,y=landH(A,x,z);still(W(),'dance',x,z,Math.atan2(X-x,Z-15-z),{baseY:y})}
  for(const dx of [-4.6,-3.4,3.4,4.6]){const g=W(),x=X+dx,z=Z-4.72;still(g,'sit',x,z,PI,{baseY:1.2});npcs[npcs.length-1].home[3]=1.2-0.8*g.userData.hs+0.04}
  for(const dx of [-3,3]){const x=X+dx,z=Z-20,y=landH(A,x,z);still(W(),'idle',x,z,PI,{baseY:y})}
  for(let k=0;k<4;k++){const g=W();npcs.push({g,mode:'orbit',a:k/4*PI*2,r:15+k%2*2,sp:(k%2?-1:1)*0.06,ph:rnd()*6,gy:0.9})}
  {const tx=X-11,tz=Z-6,y=landH(A,tx,tz);box(4.2,0.12,1.4,0,tx,y+0.8,tz,{mat:marbleD});for(const [dx,dz] of [[-1.8,-0.5],[1.8,-0.5],[-1.8,0.5],[1.8,0.5]])box(0.14,0.8,0.14,0xe3ded2,tx+dx,y,tz+dz);
   colliders.push({x0:tx-2.1,x1:tx+2.1,z0:tz-0.7,z1:tz+0.7});
   for(let k=0;k<4;k++){const bw=new THREE.Mesh(gc('bowl',()=>new THREE.SphereGeometry(0.28,14,8,0,PI*2,PI/2,PI/2)),M(0xc08a3e,0.5));bw.position.set(tx-1.5+k,y+1.2,tz);scene.add(bw);
     for(let j=0;j<6;j++){const f=new THREE.Mesh(gc('fruit',()=>new THREE.SphereGeometry(0.07,8,6)),M([0x6a1b9a,0xc62828,0xf9a825,0x7cb342][k],0.4));f.position.set(tx-1.5+k+Math.cos(j)*0.13,y+1.2+(j%2)*0.06,tz+Math.sin(j)*0.13);scene.add(f)}}
   for(const dx of [-2.6,2.6]){const am=new THREE.Mesh(gc('amph',()=>new THREE.LatheGeometry([[0,0],[0.18,0.02],[0.3,0.35],[0.25,0.7],[0.1,0.85],[0.12,1.0],[0,1.01]].map(([r,yy])=>new THREE.Vector2(r,yy)),16)),M(0xb5542f,0.7));am.position.set(tx+dx,y,tz);am.castShadow=true;scene.add(am)}
   still(W(),'idle',tx,tz-1.2,PI,{baseY:y});
   spots.push({x:tx,z:tz-1.6,r:1.6,where:-1,label:'Goûter au festin',act:()=>{hold('grapes');toast('Une grappe de raisins sucrés...')}});}
}
function updateBeach(){
  if(!water)return;const sh=water.material.userData.sh;if(sh)sh.uniforms.uT.value=t;
  for(const v of doves){v.a+=0.012*(8/v.r);v.d.position.set(APH.x+Math.cos(v.a)*v.r,v.h+Math.sin(t*2+v.r)*0.3,APH.z+Math.sin(v.a)*v.r);v.d.rotation.y=-v.a;const f=Math.sin(t*14+v.r)*0.6;v.w1.rotation.z=f;v.w2.rotation.z=-f}
  for(const b of buoys){b.position.y=waveY(b.position.x,b.position.z)-0.35;b.rotation.z=Math.sin(t*1.3+b.position.x)*0.12;b.rotation.x=Math.cos(t*1.1+b.position.z)*0.1}
  foam.material.opacity=0.45+0.3*Math.sin(t*1.3);foam.position.z=59.4+Math.sin(t*1.3)*0.35;
}
function addCoin(x,z,where){
  const g=gc('coin',()=>{const q=new THREE.CylinderGeometry(0.42,0.42,0.1,24);q.rotateX(PI/2);return q});
  const m=new THREE.Mesh(g,MT.coin||(MT.coin=new THREE.MeshStandardMaterial({color:0xffc83a,metalness:1,roughness:0.25,emissive:0x5a3a00,emissiveIntensity:0.4})));
  m.position.set(x,1,z);m.castShadow=true;scene.add(m);coins.push({m,x,z,where,taken:0});
}

/* ---------- maisons à plusieurs pièces ---------- */
const fires=[],fishes=[],slotScreens=[];let roulWheel=null,roulSpinUntil=0;
function buildHouse(i,b,ox,oz){
  const V=i===0?0:i===1?1:b.k==='ferme'?0:2;b.spawnZ=6.6;b.exitZ=7.65;
  const f=(w,h,d,c,dx,dz,y=0,col=true,o={})=>box(w,h,d,c,ox+dx,y,oz+dz,Object.assign({col},o));
  const spot=(dx,dz,label,act,r=1.4)=>spots.push({x:ox+dx,z:oz+dz,r,where:i,label,act});
  const seat=(dx,dz,rot,h,back)=>spots.push({x:ox+dx,z:oz+dz,r:1.1,where:i,label:'S\'asseoir',act:()=>setPose('sit',ox+dx,oz+dz,rot,'chair',[ox+back[0],oz+back[1]],h)});
  const plant=(dx,dz,s=1)=>{f(0.5*s,0.5*s,0.5*s,0x8d6e63,dx,dz);const m=new THREE.Mesh(blob(0.5*s),M(0x3f7a33,0.9));m.position.set(ox+dx,0.5*s+0.4*s,oz+dz);m.castShadow=true;scene.add(m)};
  const T3=[
    {wall:0xfdf2d0,live:TM(T.wood(0xb88a5a),'hw0',{roughness:0.55}),kit:checker('#f4efe4','#c9b99a'),bath:checker('#ffffff','#9ad0e0'),bed:TM(T.paint(0xd9c7a7),'hc0'),bed2:TM(T.paint(0xa7c7e7),'hc0b'),sofa:0x7b8d6b,accent:0xc0392b},
    {wall:0xeef2f5,live:TM(T.wood(0xd9d4cc),'hw1',{roughness:0.4}),kit:checker('#2b2f33','#3a3f44'),bath:checker('#e9eef2','#cfd8dc'),bed:TM(T.paint(0xb0bec5),'hc1'),bed2:TM(T.wood(0xc8b89a),'hc1b'),sofa:0xf2f2f2,accent:0x1e88e5},
    {wall:0xf3e1d6,live:TM(T.wood(0x7a5638),'hw2',{roughness:0.6}),kit:checker('#b5542f','#e9d7c3'),bath:checker('#f6f0e6','#2e4a3a'),bed:TM(T.paint(0x8e5b4a),'hc2'),bed2:TM(T.paint(0x37474f),'hc2b'),sofa:0x5d3a1a,accent:0x2e7d32},
  ][V];
  const wm=TM(T.paint(T3.wall),'hwall'+V);
  const floor=(x0,x1,z0,z1,m)=>f(x1-x0,0.1,z1-z0,0,(x0+x1)/2,(z0+z1)/2,-0.1,false,{mat:m,shadow:false});
  floor(-10,-3.5,-8,-1,T3.bed);floor(-3.5,2,-8,-1,T3.bath);floor(2,10,-8,-1,T3.bed2);floor(-10,-2,-1,8,T3.kit);floor(-2,10,-1,8,T3.live);
  const wall=(x0,z0,x1,z1,h=2.5)=>{const w=Math.max(0.2,Math.abs(x1-x0)),d=Math.max(0.2,Math.abs(z1-z0));f(w,h,d,0,(x0+x1)/2,(z0+z1)/2,0,true,{mat:wm})};
  wall(-10.3,-8.2,10.3,-8.2);wall(-10.2,-8.2,-10.2,8.2);wall(10.2,-8.2,10.2,8.2);wall(-10.3,8.2,-1,8.2,0.6);wall(1,8.2,10.3,8.2,0.6);
  for(const [a,c] of [[-10,-7.45],[-6.05,-1.45],[-0.05,5.3],[6.7,10]])wall(a,-1,c,-1);
  wall(-3.5,-8,-3.5,-1);wall(2,-8,2,-1);wall(-2,-1,-2,2);wall(-2,4,-2,8);
  f(2,0.03,1.2,0x795548,0,7.4,0,false,{shadow:false});
  /* ---- salon ---- */
  f(5,0.02,3.6,b.rug,4,3.4,0,false,{shadow:false});
  b.tv=new THREE.MeshStandardMaterial({color:0x050505,roughness:0.15,metalness:0.3});
  f(3,0.6,0.6,0x3e2723,4,-0.55);f(2.8,1.6,0.12,0x111111,4,-0.6,0.6,false);{const sc=new THREE.Mesh(new THREE.PlaneGeometry(2.55,1.38),b.tv);sc.position.set(ox+4,1.4,oz-0.53);scene.add(sc)}
  if(V===1){f(4.2,0.55,1.2,T3.sofa,4,5.6);f(4.2,0.9,0.3,T3.sofa,4,6.3);f(1.2,0.55,2.2,T3.sofa,1.4,4.4);f(1.6,0.4,0.9,0,4,3.6,0,true,{mat:glassMat});}
  else{f(4,0.55,1.3,T3.sofa,4,5.4);f(4,1,0.35,T3.sofa,4,6.1);for(const x of [1.85,6.15])f(0.3,0.8,1.3,T3.sofa,x,5.4);f(1.4,0.45,0.8,0x6d4c41,4,3.6)}
  spot(4,3.9,'Regarder la télé',()=>{setPose('sit',ox+4,oz+5.3,PI,'tv',[ox+4,oz+3.6]);tvOn=b});
  if(V===0||V===2){f(0.8,1.6,2.2,0x8a3b2b,9.7,3,0,true,{mat:TM(T.brick(0x8a3b2b),'bkc'),ts:1.5});f(0.1,0.7,0.9,0x111111,9.28,3,0.2,false);
    const fire=new THREE.Mesh(new THREE.ConeGeometry(0.28,0.6,8),new THREE.MeshBasicMaterial({color:0xff8a1a}));fire.position.set(ox+9.15,0.5,oz+3);fire.rotation.y=PI/2;scene.add(fire);fires.push(fire);
    spot(8,3,'Se réchauffer au foyer',()=>{toast('Ça fait du bien, une bonne chaleur...');setFx(1.1,15,'Au chaud')})}
  if(V===1){f(0.4,2.2,2.4,0x5d4037,9.75,2.5);for(let k=0;k<12;k++)f(0.25,0.4,0.15,[0xc0392b,0x2980b9,0xf1c40f,0x27ae60][k%4],9.5,1.6+(k%6)*0.32,0.25+Math.floor(k/6)*0.8,false,{shadow:false});plant(9.4,6.8,1.3);plant(-1.4,7,1)}
  if(V===2){f(2.4,1.3,0.7,0x222222,7.5,7.3);const aq=new THREE.Mesh(new THREE.BoxGeometry(2.2,1,0.6),new THREE.MeshStandardMaterial({color:0x4fc3f7,transparent:true,opacity:0.55,emissive:0x0277bd,emissiveIntensity:0.4}));aq.position.set(ox+7.5,1.8,oz+7.3);scene.add(aq);
    for(let k=0;k<5;k++){const fi=new THREE.Mesh(gc('fish',()=>new THREE.ConeGeometry(0.06,0.18,6).rotateZ(PI/2)),M([0xff7043,0xffeb3b,0xe91e63][k%3],0.4));scene.add(fi);fishes.push({m:fi,cx:ox+7.5,cz:oz+7.3,ph:k*1.3,sp:1})}
    spot(7.5,6.3,'Nourrir les poissons',()=>{fishes.forEach(o=>o.sp=3);setTimeout(()=>fishes.forEach(o=>o.sp=1),4000);toast('Les poissons se régalent!')})}
  if(i===0)f(2.3,1.15,0.7,0x141414,8.6,-0.4);
  if(i===0){spot(8.6,1.4,'Jouer du piano',()=>{setPose('sit',ox+8.6,oz+0.7,PI,'piano',[ox+8.6,oz+1.7]);pose.inst='piano';songMenu('piano')});f(2.1,0.06,0.4,0xf4f4f4,8.6,0,0.78,false,{shadow:false});f(1.1,0.45,0.4,0x141414,8.6,0.75,0,false)}
  if(V!==1)plant(-1.4,7,0.9);addCoin(ox+2.2,oz+7.2,i);
  /* ---- cuisine : frigo, four, comptoir, évier, table ---- */
  const cab=[0xf5f0e1,0x263238,0x6d4c41][V],top=[0x9e9e9e,0xeceff1,0x3e2723][V];
  f(0.7,0.95,4.4,cab,-9.55,3.8);f(0.75,0.06,4.5,top,-9.55,3.8,0.95,false);
  f(0.45,0.04,0.6,0xb0bec5,-9.5,4.4,0.97,false);{const tap=new THREE.Mesh(gc('tap',()=>new THREE.CylinderGeometry(0.02,0.02,0.3,6)),chrome);tap.position.set(ox-9.75,1.15,oz+4.4);scene.add(tap)}
  f(0.85,0.95,0.9,0x2b2b2b,-9.5,1.0);f(0.03,0.45,0.6,0,-9.06,1.0,0.25,false,{mat:glassMat});f(0.04,0.04,0.5,0xcfd8dc,-9.05,1.0,0.78,false);
  for(const [a,c] of [[-0.2,-0.2],[0.2,-0.2],[-0.2,0.2],[0.2,0.2]]){const bu=new THREE.Mesh(gc('burner',()=>new THREE.CylinderGeometry(0.11,0.11,0.02,14)),M(0x111111,0.5));bu.position.set(ox-9.5+a,0.96,oz+1+c);scene.add(bu)}
  f(0.6,0.5,0.9,0x3a3a3a,-9.7,1.0,1.75,false);
  const frC=[0xf2f2f2,0xb0bec5,0xe8dcc8][V];f(0.9,2.1,1,frC,-9.5,7.0);f(0.03,0.02,0.95,0x9e9e9e,-9.04,7.0,1.3,false);for(const y of [0.9,1.7])f(0.05,0.35,0.05,0x9e9e9e,-9.02,7.38,y,false);
  spot(-8.3,7.0,'Ouvrir le frigo',fridgeMenu,1.2);
  spot(-8.3,1.0,'Cuisiner au four',ovenMenu,1.2);
  if(V===1){f(2.8,0.95,1,0x263238,-5.4,3.8);f(2.9,0.06,1.1,0xeceff1,-5.4,3.8,0.95,false);for(const x of [-6.3,-4.5]){f(0.4,0.75,0.4,0x111111,x,4.8,0,false);seat(x,4.8,PI,0.75,[x,5.8])}}
  else{const tx=-5.4,tz=4.4;f(2.4,0.8,1.3,V===0?0xa0522d:0x5d4037,tx,tz);
    if(V===2){f(2.4,0.45,0.4,0x5d4037,tx,tz+1.05);seat(tx,tz+1.05,PI,0.45,[tx,tz+2.1]);f(2.4,0.45,0.4,0x5d4037,tx,tz-1.05);seat(tx,tz-1.05,0,0.45,[tx,tz-2.1])}
    else for(const [x,z,r] of [[tx-0.6,tz+1.05,PI],[tx+0.6,tz+1.05,PI],[tx-0.6,tz-1.05,0],[tx+0.6,tz-1.05,0]]){f(0.5,0.48,0.5,0x6d4c41,x,z);seat(x,z,r,0.48,[x,z+(r?1:-1)])}}
  /* ---- chambre 1 (lit double, armoire) ---- */
  const bed=(dx,dz,w,l,frame,sheet,canopy)=>{f(w,0.5,l,frame,dx,dz);f(w+0.02,0.14,l*0.62,sheet,dx,dz+l*0.19,0.5,false);for(const s of (w>1.3?[-1,1]:[0]))f(w>1.3?w*0.4:w*0.7,0.18,0.45,0xfafafa,dx+s*w*0.24,dz-l/2+0.4,0.5,false);f(w,1.1,0.12,frame,dx,dz-l/2-0.06);
    if(canopy){for(const [a,c] of [[-1,-1],[1,-1],[-1,1],[1,1]])f(0.08,2.2,0.08,frame,dx+a*w/2,dz+c*l/2,0,false);f(w+0.1,0.05,l+0.1,0xf8f1e5,dx,dz,2.2,false)}};
  bed(-6.8,-6.6,2,2.6,V===1?0xeceff1:V===2?0x4e342e:0x8d6e63,[0x5c6bc0,0xeeeeee,0xa1887f][V],V===2);
  for(const x of [-8.3,-5.3]){f(0.5,0.55,0.5,0x6d4c41,x,-7.6);const lp=new THREE.Mesh(gc('lampb',()=>new THREE.SphereGeometry(0.12,8,6)),emit(0xfff1c4));lp.position.set(ox+x,0.75,oz-7.6);scene.add(lp)}
  spot(-6.8,-4.4,'Dormir',()=>fade(()=>{setPose('lie',ox-6.8,oz-5.6,0,'sleep',[ox-6.8,oz-4.2]);toast('Zzz...')}),1.2);
  f(0.7,2.2,1.6,0x7a5236,-9.6,-2.6);spot(-8.6,-2.6,'Changer de vêtements',()=>fade(outfit),1.1);
  if(V!==1){f(1.2,0.75,0.6,0x8d6e63,-4.3,-7.4)}
  /* ---- salle de bain ---- */
  if(V===1){const sh=new THREE.Mesh(new THREE.BoxGeometry(1.6,2.2,1.6),new THREE.MeshStandardMaterial({color:0xcfefff,transparent:true,opacity:0.25,roughness:0.05}));sh.position.set(ox+0.9,1.1,oz-7);scene.add(sh);f(1.6,0.08,1.6,0xffffff,0.9,-7,0,false);colliders.push({x0:ox+0.1,x1:ox+1.7,z0:oz-7.8,z1:oz-6.2});
    spot(0.9,-5.6,'Prendre une douche',()=>wash2('douche',ox+0.9,oz-7),1.1)}
  else{f(1.1,0.6,2.2,0xffffff,-2.85,-6.7);f(0.85,0.03,1.9,V===2?0xb3e5fc:0x81d4fa,-2.85,-6.7,0.58,false);if(V===2)for(const [a,c] of [[-0.45,-0.9],[0.45,-0.9],[-0.45,0.9],[0.45,0.9]])f(0.1,0.12,0.1,0xd4af37,-2.85+a,-6.7+c,0,false);
    spot(-1.8,-6.5,'Prendre un bain',()=>wash2('bain',ox-2.85,oz-6.7),1.1)}
  f(0.5,0.45,0.65,0xffffff,1.4,-3.2);f(0.5,0.6,0.22,0xffffff,1.6,-3.2,0.45,false);
  f(1.2,0.85,0.55,V===2?0x5d4037:0xffffff,-0.6,-7.6);f(0.9,0.9,0.03,0,-0.6,-7.88,1.2,false,{mat:glassMat});
  spot(-0.6,-6.6,'Se laver les mains',()=>{noise(1,3000,0.12);toast('Mains propres!')},1);
  /* ---- chambre 2 (différente selon la maison) ---- */
  if(V===0){for(const y of [0,1.3]){f(1.1,0.35,2.2,0x1976d2,8.9,-5.5,y+0.2,y===0);f(1.12,0.12,1.4,[0xffca28,0x66bb6a][y?1:0],8.9,-5.2,y+0.55,false)}for(const [a,c] of [[-0.55,-1.1],[0.55,-1.1],[-0.55,1.1],[0.55,1.1]])f(0.08,2.3,0.08,0x0d47a1,8.9+a,-5.5+c,0,false);
    f(3,0.02,2,0xf48fb1,4.6,-5,0,false,{shadow:false});for(let k=0;k<4;k++)f(0.35,0.35,0.35,[0xe53935,0xfdd835,0x43a047,0x1e88e5][k],2.8+k*0.7,-7.5,0,false);
    spot(8.9,-3.6,'Faire une sieste (lits superposés)',()=>fade(()=>{setPose('lie',ox+8.9,oz-4.5,0,'sleep',[ox+8.9,oz-3.2],0.72);toast('Zzz...')}),1.1)}
  else if(V===1){bed(8.9,-5.4,1.2,2.2,0xeceff1,0x90a4ae);f(2.2,0.75,0.8,0xfafafa,4.6,-7.4);const scr=new THREE.MeshStandardMaterial({color:0x050505,emissive:0x000000});f(0.9,0.55,0.05,0x111111,4.6,-7.6,0.95,false);
    {const s2=new THREE.Mesh(new THREE.PlaneGeometry(0.82,0.48),scr);s2.position.set(ox+4.6,1.22,oz-7.57);scene.add(s2)}f(0.55,0.5,0.55,0x212121,4.6,-6.6,0,false);
    spot(4.6,-5.6,'Jouer à l\'ordinateur',()=>{setPose('sit',ox+4.6,oz-6.6,PI,'pc',[ox+4.6,oz-5.4],0.5);pose.scr=scr;toast('Partie en ligne...')},1.1)}
  else{bed(8.9,-5.4,1.3,2.2,0x263238,0xd32f2f);for(const [x,c] of [[3.2,0xe53935],[4.6,0xfdd835],[6,0x29b6f6]]){const pz=new THREE.Mesh(new THREE.PlaneGeometry(0.9,1.2),M(c,0.7));pz.position.set(ox+x,1.6,oz-7.88);scene.add(pz)}
    const scr=new THREE.MeshStandardMaterial({color:0x050505,emissive:0x000000});f(2,0.5,0.5,0x111111,4.6,-7.5);f(1.8,1,0.08,0x111111,4.6,-7.6,0.5,false);{const s2=new THREE.Mesh(new THREE.PlaneGeometry(1.65,0.88),scr);s2.position.set(ox+4.6,1,oz-7.55);scene.add(s2)}
    f(0.7,0.5,0.7,0xd32f2f,4.6,-5.6,0,false);f(0.7,0.9,0.15,0x111111,4.6,-5.25,0.5,false);
    0;spot(4.6,-4.6,'Jouer aux jeux vidéo',()=>{setPose('sit',ox+4.6,oz-5.6,PI,'game',[ox+4.6,oz-4.4],0.5);pose.scr=scr;toast('Manette en main!')},1.1)}
  housePeople(i,b,ox,oz);
}
function wash2(k,x,z){fade(()=>{noise(2.2,3500,0.18);for(let i=0;i<18;i++){const m=new THREE.Mesh(gc('steam',()=>new THREE.SphereGeometry(0.12,6,4)),M(0xf5f5f5,1));m.position.set(x+(Math.random()-0.5),1+Math.random(),z+(Math.random()-0.5));scene.add(m);crumbs.push({m,v:new THREE.Vector3(0,0.6,0),life:1.6,bubble:true,grow:true})}
  setFx(1.15,20,'Tout propre');toast(k==='bain'?'Un bon bain chaud!':'Une douche rafraîchissante!')})}

/* ---------- casino ---------- */
const CAS={x0:26,x1:42,z0:22,z1:34,door:34};let CASI=-1,customFn=null;
/* ---------- mini-putt 9 trous ---------- */
const rectP=(x0,z0,x1,z1)=>[[x0,z1],[x1,z1],[x1,z0],[x0,z0]];
const HOLES=[
  {c:[-36,-34],par:2,poly:rectP(-1.2,-4,1.2,4),tee:[0,3.2],cup:[0,-3.1]},
  {c:[-46,-34],par:2,poly:rectP(-1.3,-4,1.3,4),tee:[0,3.2],cup:[0,-3.2],bump:[[-0.6,0.6,0.25],[0.6,0.6,0.25],[0,-1.2,0.25]]},
  {c:[-56,-34],par:3,poly:[[-3,4],[-0.6,4],[-0.6,-1.6],[3,-1.6],[3,-4],[-3,-4]],tee:[-1.8,3.2],cup:[2.2,-2.8]},
  {c:[-56,-46],par:3,poly:rectP(-1.3,-4.5,1.3,4.5),tee:[0,3.7],cup:[0,-3.6],segs:[[-1.3,0,-0.35,0,0.3],[0.35,0,1.3,0,0.3]],mill:true},
  {c:[-46,-46],par:3,poly:rectP(-1.5,-5,1.5,5),tee:[-0.8,4.2],cup:[0.8,-4.2],segs:[[-1.5,1.5,0.5,1.5,0.08],[1.5,-1.5,-0.5,-1.5,0.08]]},
  {c:[-36,-46],par:2,poly:rectP(-1.3,-4.5,1.3,4.5),tee:[0,3.7],cup:[0,-3.7],mover:true},
  {c:[-36,-58],par:2,poly:[[-1.2,4.5],[1.2,4.5],[2.6,0.5],[0.6,-4.5],[-0.6,-4.5],[-2.6,0.5]],tee:[0,3.8],cup:[0,-3.9],bump:[[0,0.3,0.35]]},
  {c:[-46,-58],par:3,poly:rectP(-2,-4.5,2,4.5),tee:[0,3.8],cup:[0.6,-3.6],bump:[[-1,2,0.22],[1,2,0.22],[0,1,0.22],[-1,0,0.22],[1,0,0.22],[0,-1,0.22],[-0.9,-2.3,0.22],[1.3,-2.2,0.22]]},
  {c:[-56,-58],par:3,poly:[[-3,4.5],[-0.8,4.5],[-0.8,-2],[0.8,-2],[0.8,4.5],[3,4.5],[3,-4.5],[-3,-4.5]],tee:[-1.9,3.8],cup:[1.9,3.8]},
];
const golf={on:false,h:0,sc:[],st:0,ball:null,bm:null,arrow:null,putter:null,aim:PI,mov:false,sunk:0,swing:-9,mill:null,moverM:null};
function buildMiniPutt(still){
  const turf=TM(tex((g,S)=>{g.fillStyle='#2e9d48';g.fillRect(0,0,S,S);speck(g,S,6000,0.12);speck(g,S,2500,0.08,true)}),'turf',{roughness:0.95});
  const area=new THREE.Mesh(new THREE.PlaneGeometry(34,38),M(0x8bc34a,1));area.rotation.x=-PI/2;area.position.set(-46,0.011,-46);area.receiveShadow=true;scene.add(area);
  for(const [w,d,x,z] of [[34,1.6,-46,-40],[34,1.6,-46,-52],[2,38,-41,-46],[2,38,-51,-46]])box(w,0.03,d,0,x,0,z,{mat:TM(T.concrete(),'cc'),ts:3,shadow:false});
  box(23,0.05,2.4,0,-18.5,0,-43.5,{mat:TM(T.concrete(),'cc'),ts:3,shadow:false});
  HOLES.forEach((H,k)=>{
    const [cx,cz]=H.c;H.segs2=[];
    const sh=new THREE.Shape();H.poly.forEach(([x,z],i)=>i?sh.lineTo(x,-z):sh.moveTo(x,-z));sh.closePath();
    const gm=new THREE.Mesh(new THREE.ShapeGeometry(sh),turf);gm.rotation.x=-PI/2;gm.position.set(cx,0.03,cz);gm.receiveShadow=true;scene.add(gm);
    const wallM=M([0xd32f2f,0x1565c0,0xf9a825][k%3],0.5);
    const addSeg=(x0,z0,x1,z1,th=0.08,vis=true)=>{H.segs2.push([x0,z0,x1,z1,th]);if(!vis)return;const L=Math.hypot(x1-x0,z1-z0),w=box(L+th*2,0.2,th*2,0,cx+(x0+x1)/2,0.03,cz+(z0+z1)/2,{mat:wallM});w.rotation.y=-Math.atan2(z1-z0,x1-x0)};
    for(let i=0;i<H.poly.length;i++){const a=H.poly[i],b=H.poly[(i+1)%H.poly.length];addSeg(a[0],a[1],b[0],b[1])}
    (H.segs||[]).forEach(s=>addSeg(...s));
    (H.bump||[]).forEach(([x,z,r])=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,0.25,20),M(0xffffff,0.3));m.position.set(cx+x,0.15,cz+z);m.castShadow=true;scene.add(m);const rg=new THREE.Mesh(new THREE.TorusGeometry(r,0.04,6,20),M(0xe53935,0.4));rg.rotation.x=PI/2;rg.position.set(cx+x,0.2,cz+z);scene.add(rg)});
    const cup=new THREE.Mesh(new THREE.CircleGeometry(0.17,20),M(0x0b0b0b,0.9));cup.rotation.x=-PI/2;cup.position.set(cx+H.cup[0],0.035,cz+H.cup[1]);scene.add(cup);
    const pole=new THREE.Mesh(gc('fpole',()=>new THREE.CylinderGeometry(0.015,0.015,1.2,6)),M(0xeeeeee,0.4));pole.position.set(cx+H.cup[0],0.63,cz+H.cup[1]);scene.add(pole);
    const fl=label(String(k+1),'#e53935','#fff',0.4,0.28);fl.position.set(cx+H.cup[0]+0.21,1.06,cz+H.cup[1]);
    box(0.6,0.01,0.5,0xa5d6a7,cx+H.tee[0],0.03,cz+H.tee[1],{shadow:false});
    const ex=Math.max(...H.poly.map(p=>p[0]))+0.9;const sg=label('TROU '+(k+1)+' · PAR '+H.par,'#1b5e20','#fff',1.6,0.35);sg.position.set(cx+ex,0.75,cz+H.tee[1]);sg.rotation.y=-0.6;box(0.06,0.6,0.06,0x5d4037,cx+ex,0,cz+H.tee[1]-0.05);
    if(H.mill){const g=new THREE.Group();g.position.set(cx,0,cz-0.25);scene.add(g);box(2.6,1.6,0.5,0xfff8e1,0,0.03,0,{parent:g});box(0.7,0.5,0.52,0x111111,0,0.03,0,{parent:g});
      const rf=new THREE.Mesh(new THREE.ConeGeometry(1.4,1,4),M(0x8d3b2b,0.7));rf.rotation.y=PI/4;rf.position.y=2.1;g.add(rf);
      const bl=new THREE.Group();bl.position.set(0,1.1,0.32);for(let i=0;i<4;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(0.18,1.05,0.04),M(0x6d4c41,0.6));b.position.y=0.55;const p=new THREE.Group();p.rotation.z=i*PI/2;p.add(b);bl.add(p)}g.add(bl);golf.mill=bl;H.gate=[-0.35,0.35,0.35,0.35,0.08]}
    if(H.mover){golf.moverM=box(0.9,0.25,0.3,0xff7043,cx,0.03,cz)}
  });
  {const kx=-31.5,kz=-41.2;box(3,2.4,2,0xfff3e0,kx,0,kz,{col:true});const rf=box(3.6,0.15,2.6,0x2e7d32,kx,2.4,kz);rf.rotation.z=0.08;
   const l=label('MINI-PUTT 9 TROUS','#2e7d32','#fff',3.2,0.6);l.position.set(kx+1.52,1.9,kz);l.rotation.y=PI/2;
   still(person(0x2e7d32,0x263238,SKINS[2],0x5a3a1a,true,{top:'t'}),'idle',kx+1.6,kz-0.3,PI/2);
   spots.push({x:kx+2.4,z:kz,r:1.4,where:-1,label:'Jouer au mini-putt (5 $)',act:startGolf})}
}
function startGolf(){if(money<5)return toast('Il te faut 5 $.');money-=5;hud();endEmote();golf.on=true;golf.h=0;golf.sc=[];
  if(!golf.bm){golf.bm=new THREE.Mesh(new THREE.SphereGeometry(0.09,16,12),M(0xffffff,0.3));golf.bm.castShadow=true;scene.add(golf.bm);
    golf.arrow=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.01,1).translate(0,0,0.5),new THREE.MeshBasicMaterial({color:0xffeb3b,transparent:true,opacity:0.8}));scene.add(golf.arrow);
    golf.putter=new THREE.Group();const sh=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.85,6),M(0x9e9e9e,0.3,0.9));sh.position.y=-0.42;golf.putter.add(sh);const hd=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.05,0.16),M(0x333333,0.3,0.8));hd.position.set(0,-0.86,0.04);golf.putter.add(hd)}
  golf.bm.visible=golf.arrow.visible=true;player.userData.arms[1].add(golf.putter);golf.putter.position.set(0,-0.6,0.05);golf.putter.rotation.x=0.5;
  golfHole(0);$('gbar').hidden=false;toast('Vise avec le joystick, frappe avec le bouton orange!')}
function golfHole(h){const H=HOLES[h];golf.h=h;golf.st=0;golf.sunk=0;golf.mov=false;golf.ball={x:H.tee[0],z:H.tee[1],vx:0,vz:0};golf.aim=Math.atan2(H.cup[0]-H.tee[0],H.cup[1]-H.tee[1]);camYaw=golf.aim;hud()}
function endGolf(final){golf.on=false;$('gbar').hidden=true;golf.bm.visible=golf.arrow.visible=false;if(golf.putter.parent)golf.putter.parent.remove(golf.putter);
  const {arms}=player.userData;arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);player.position.set(-28.6,0,-41.2);player.position.y=0;face=-PI/2;hud();
  if(final){const tot=golf.sc.reduce((a,b)=>a+b,0),par=HOLES.reduce((a,b)=>a+b.par,0),d=tot-par,rew=d<0?25:d===0?12:d<=3?5:0;money+=rew;hud();if(rew)kaching();
    panel('Carte de pointage','<div class="bj" style="background:#1b5e20">'+HOLES.map((H,k)=>`<div><small>Trou ${k+1} · par ${H.par}</small><b>${golf.sc[k]} coup${golf.sc[k]>1?'s':''}</b></div>`).join('')+'</div><p class="gres">Total : '+tot+' (par '+par+') · '+(d<0?d+' sous la normale!':d===0?'à la normale':'+'+d)+(rew?' · prix '+rew+' $':'')+'</p>',()=>{});menuPos=[player.position.x,player.position.z]}}
function golfShoot(){if(!golf.on||golf.mov||golf.sunk)return;const pw=0.5-0.5*Math.cos(t*2.6);golf.ball.vx=Math.sin(golf.aim)*pw*7.5;golf.ball.vz=Math.cos(golf.aim)*pw*7.5;golf.mov=true;golf.st++;golf.swing=t;noise(0.05,1800,0.4);hud()}
function golfCol(b,s,r,e){const ex=s[2]-s[0],ez=s[3]-s[1],l2=ex*ex+ez*ez||1e-6;let u=((b.x-s[0])*ex+(b.z-s[1])*ez)/l2;u=Math.max(0,Math.min(1,u));const px=s[0]+ex*u,pz=s[1]+ez*u;let dx=b.x-px,dz=b.z-pz;const d=Math.hypot(dx,dz),rr=r+s[4];
  if(d<rr){if(d<1e-6){dx=-b.vx;dz=-b.vz;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l}else{dx/=d;dz/=d}b.x=px+dx*rr;b.z=pz+dz*rr;const vn=b.vx*dx+b.vz*dz;if(vn<0){b.vx-=e*vn*dx;b.vz-=e*vn*dz;if(-vn>0.6)tone(900+Math.random()*300,0.05,0,'square',0.03)}}}
function updateGolf(dt){
  if(golf.mill)golf.mill.rotation.z+=dt*1.3;
  const mx=Math.sin(t*1.6)*0.8;if(golf.moverM)golf.moverM.position.x=HOLES[5].c[0]+mx;
  if(!golf.on)return;
  const H=HOLES[golf.h],[cx,cz]=H.c,b=golf.ball,{arms}=player.userData;
  if(golf.mov){
    const n=5;for(let i=0;i<n;i++){const h=dt/n;b.x+=b.vx*h;b.z+=b.vz*h;
      const segs=H.segs2.slice();if(H.gate){const a=((golf.mill.rotation.z%(PI/2))+PI/2)%(PI/2);if(a<0.35||a>PI/2-0.35)segs.push(H.gate)}
      if(H.mover)segs.push([mx-0.45,0,mx+0.45,0,0.15]);
      for(const s of segs)golfCol(b,s,0.09,1.75);
      for(const [x,z,r] of H.bump||[])golfCol(b,[x,z,x,z,r],0.09,1.95);
      const dc=Math.hypot(b.x-H.cup[0],b.z-H.cup[1]),sp=Math.hypot(b.vx,b.vz);
      if(dc<0.16&&sp<4.2){golf.mov=false;golf.sunk=t;b.x=H.cup[0];b.z=H.cup[1];b.vx=b.vz=0;tone(660,0.15,0,'triangle',0.08);tone(990,0.25,0.12,'triangle',0.08);break}
      else if(dc<0.4&&sp<2.5){b.vx+=(H.cup[0]-b.x)*h*4;b.vz+=(H.cup[1]-b.z)*h*4}}
    const sp=Math.hypot(b.vx,b.vz);if(golf.mov){const k=Math.max(0,sp-dt*0.55)*Math.exp(-dt*1.1);if(sp>0){b.vx*=k/sp;b.vz*=k/sp}if(k<0.05){golf.mov=false;b.vx=b.vz=0;if(golf.st>=7){golf.sc[golf.h]=7;toast('Maximum de 7 coups atteint');nextHole()}}}
  }
  if(golf.sunk){golf.bm.position.set(cx+b.x,0.12-Math.min(0.2,(t-golf.sunk)*0.6),cz+b.z);if(t-golf.sunk>1.6&&golf.sc[golf.h]==null){golf.sc[golf.h]=golf.st;const d=golf.st-H.par;toast(golf.st===1?'TROU D\'UN COUP!':d<0?'Birdie! '+golf.st+' coups':d===0?'Par! '+golf.st+' coups':golf.st+' coups (+'+d+')');setTimeout(nextHole,1200)}}
  else golf.bm.position.set(cx+b.x,0.12,cz+b.z);
  if(!golf.mov&&!golf.sunk){golf.aim-=(jx+((keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)))*dt*1.6}
  const pw=0.5-0.5*Math.cos(t*2.6);$('gfill').style.width=(pw*100).toFixed(0)+'%';
  golf.arrow.visible=!golf.mov&&!golf.sunk;golf.arrow.position.set(cx+b.x,0.06,cz+b.z);golf.arrow.rotation.y=golf.aim;golf.arrow.scale.z=0.4+pw*1.6;golf.arrow.material.color.setHSL(0.33-pw*0.33,1,0.5);
  if(!golf.mov){const g=golf.aim-PI/2;player.position.set(cx+b.x-Math.sin(g)*0.55,0.03,cz+b.z-Math.cos(g)*0.55);face=g}
  player.rotation.y=face;walkAnim(player,0,0);
  const sw=t-golf.swing,s=sw<0.45?Math.sin(sw/0.45*PI*2)*(sw<0.225?1:-0.6):0;arms[1].rotation.set(-0.45+s*0.6,0,0.08);arms[0].rotation.set(-0.45+s*0.6,0,-0.08);
  camYaw+=angDiff(camYaw,golf.aim)*Math.min(1,dt*5);
}
function nextHole(){if(!golf.on)return;if(golf.h<8)golfHole(golf.h+1);else endGolf(true)}

/* ---------- chansons pour les instruments ---------- */
let libGlobeSpin=0;
const SONGS={
 piano:[
  ['Ode à la joie','E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2'],
  ['Frère Jacques','C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2'],
  ['Au clair de la lune','C4 C4 C4 D4 E4:2 D4:2 C4 E4 D4 D4 C4:4 C4 C4 C4 D4 E4:2 D4:2 C4 E4 D4 D4 C4:4 D4 D4 D4 D4 A3:2 A3:2 D4 C4 B3 A3 G3:4'],
  ['Ah! vous dirai-je, maman','C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2'],
  ['Vive le vent','E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4 F4 F4 E4 E4 E4:0.5 E4:0.5 G4 G4 F4 D4 C4:4'],
  ['Lettre à Élise','E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 G#4:0.5 B4:0.5 C5:1.5 E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 C5:0.5 B4:0.5 A4:2'],
 ],
 organ:[
  ['Amazing Grace','D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:2 E4 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4:0.5 B4:0.5 D5:5 B4 D5:1.5 B4:0.5 D5:0.5 B4:0.5 G4:2 D4 E4:1.5 G4:0.5 G4:0.5 E4:0.5 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:5'],
  ['Douce nuit','G4:1.5 A4:0.5 G4 E4:3 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 F5:1.5 D5:0.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:0.5 D4 C4:4'],
  ['Peuple fidèle (Adeste fideles)','G4 G4:2 D4 G4 A4:2 D4:2 B4 A4 B4 C5 B4:2 A4 G4 G4:2 F#4 E4 F#4 G4 A4 B4 F#4:1.5 E4:0.5 D4:3 D5:2 C5 B4 C5:2 B4:2 A4 B4 G4 A4 F#4:1.5 E4:0.5 D4 G4 G4 F#4 G4 A4 G4:2 D4 B4 B4 A4 B4 C5 B4:2 A4 B4 C5 B4 A4 G4 F#4:2 G4 C5 B4:2 A4:1.5 G4:0.5 G4:4'],
  ['Les anges dans nos campagnes','B4 B4 B4 D5 D5:1.5 C5:0.5 B4:2 B4 A4 B4 D5 B4:1.5 A4:0.5 G4:2 B4 B4 B4 D5 D5:1.5 C5:0.5 B4:2 B4 A4 B4 D5 B4:1.5 A4:0.5 G4:2 D5:2 E5:0.5 D5:0.5 C5:0.5 B4:0.5 C5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4:2 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4:1.5 D4:0.5 G4 A4 B4 C5 B4:2 A4:2 D5:2 E5:0.5 D5:0.5 C5:0.5 B4:0.5 C5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4:2 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4:1.5 D4:0.5 G4 A4 B4 A4 G4:4'],
  ['Ave Maria de Lourdes','G4 C5 C5 E5 C5 C5 E5 D5 D5 C5 B4:2 G4 B4 B4 D5 B4 B4 D5 C5 C5 B4 C5:3 G4 C5:2 G4 C5:2 G4 C5 D5 B4 C5:3 F5 E5:2 D5 E5:2 G4 C5 D5 B4 C5:4'],
 ],
 juke:[
  ['Route 73 (pop)','E4:0.5 G4:0.5 C5 C5:0.5 B4:0.5 C5 D5 E5:2 D5:0.5 C5:0.5 B4 G4 A4:2 G4 E4:0.5 G4:0.5 A4 A4:0.5 G4:0.5 A4 C5 B4:2 G4:0.5 A4:0.5 B4 D5 C5:3 E5:0.5 E5:0.5 E5 D5 C5 D5:0.5 E5:0.5 G5:2 E5:0.5 D5:0.5 C5 A4 C5:2 D5 E5:0.5 D5:0.5 C5 B4 A4 G4 A4:0.5 B4:0.5 C5:4','pop'],
  ['Nuit à Petiteville (pop)','A4:0.5 A4:0.5 C5 E5 D5:0.5 C5:0.5 D5 E5:2 C5:0.5 B4:0.5 A4 G4 A4:3 A4:0.5 C5:0.5 F5 E5 D5:0.5 C5:0.5 D5 E5:2 G5:0.5 E5:0.5 D5 C5 D5:3 E5:0.5 E5:0.5 F5 E5 D5 C5:0.5 D5:0.5 E5:2 C5:0.5 B4:0.5 A4 B4 C5:2 B4:0.5 A4:0.5 G4 B4 A4:4','pop'],
  ['Oh! Susanna (country)','C4:0.5 D4:0.5 E4 G4 G4:1.5 A4:0.5 G4 E4 C4:1.5 D4:0.5 E4 E4 D4 C4 D4:3 C4:0.5 D4:0.5 E4 G4 G4:1.5 A4:0.5 G4 E4 C4:1.5 D4:0.5 E4 E4 D4 D4 C4:3 F4:2 A4:2 A4 A4 G4 G4 E4 C4 D4:3 C4:0.5 D4:0.5 E4 G4 G4:1.5 A4:0.5 G4 E4 C4:1.5 D4:0.5 E4 E4 D4 D4 C4:3','country'],
  ['Camptown Races (country)','G4:0.5 G4:0.5 E4:0.5 G4:0.5 A4:0.5 G4:0.5 E4 E4:0.5 D4:1.5 E4:0.5 D4:1.5 G4:0.5 G4:0.5 E4:0.5 G4:0.5 A4:0.5 G4:0.5 E4 D4:0.5 D4:0.5 E4:0.5 D4:0.5 C4:2 C4:1.5 C4:0.5 E4:0.5 G4:0.5 C5:2 A4:1.5 A4:0.5 C5:0.5 A4:0.5 G4:2 G4:0.5 G4:0.5 E4:0.5 E4:0.5 G4:0.5 G4:0.5 E4:0.5 E4:0.5 D4:0.5 E4:0.5 D4:0.5 C4:2.5','country'],
  ['Red River Valley (country)','G4:0.5 C5:0.5 E5 E5 E5:1.5 D5:0.5 E5 D5 C5:3 G4:0.5 C5:0.5 E5 C5 E5 G5 F5:3 A5:0.5 G5:0.5 F5 F5 E5 E5 D5 E5 F5:3 G4:0.5 B4:0.5 D5 C5 B4 A4 B4 C5:3','country'],
  ['She\'ll Be Comin\' Round the Mountain (country)','G4:0.5 A4:0.5 C5 C5 C5 A4 G4 E4 G4 C5:3 C5:0.5 D5:0.5 E5 E5 E5 G5 E5 D5 C5 D5:3 G5:0.5 F5:0.5 E5 E5 E5 D5 C5 C5 C5 A4 A4 A4:0.5 C5:0.5 G4 F4 E4:0.5 F4:0.5 G4 F4 E4 D4 C4:3','country'],
 ],
 disco:[
  ['Boule disco','A4:0.5 A4:0.5 C5:0.5 A4:0.5 E5 D5:0.5 C5:0.5 A4 G4:0.5 A4:0.5 C5 A4:2 A4:0.5 A4:0.5 C5:0.5 E5:0.5 G5 E5:0.5 D5:0.5 E5:2 D5:0.5 C5:0.5 A4:0.5 G4:0.5 A4:3','disco'],
  ['Plancher lumineux','E5:0.5 E5:0.5 D5:0.5 E5:0.5 G5 E5 D5:0.5 C5:0.5 D5 E5:2 C5:0.5 C5:0.5 B4:0.5 C5:0.5 E5 C5 B4:0.5 A4:0.5 B4 C5:2 E5:0.5 G5:0.5 A5 G5:0.5 E5:0.5 D5 C5:0.5 D5:0.5 E5:3','disco'],
  ['Néon 1979','D5:0.5 F5:0.5 A5:0.5 F5:0.5 D5 C5 D5:0.5 F5:0.5 G5 F5:2 D5:0.5 F5:0.5 A5:0.5 C6:0.5 A5 G5 F5:0.5 G5:0.5 A5 D5:2 C5:0.5 D5:0.5 F5 E5:0.5 D5:0.5 C5 D5:3','disco'],
  ['Nuit étoilée','G4:0.5 B4:0.5 D5:0.5 G5:0.5 F#5 D5 E5:0.5 D5:0.5 B4 G4:2 G4:0.5 B4:0.5 D5:0.5 G5:0.5 A5 G5 F#5:0.5 E5:0.5 D5 B4:2 C5:0.5 D5:0.5 E5 D5:0.5 C5:0.5 B4 A4:0.5 B4:0.5 G4:3','disco'],
  ['Danse en Beauce','C5:0.5 C5:0.5 E5:0.5 G5:0.5 A5 G5 E5:0.5 C5:0.5 D5 E5:2 F5:0.5 F5:0.5 E5:0.5 D5:0.5 C5 D5 E5:0.5 G5:0.5 E5 C5:2 A4:0.5 C5:0.5 D5 E5:0.5 D5:0.5 C5 B4:0.5 G4:0.5 C5:3','disco'],
 ],
 dance:[['Nuit blanche à Montréal','A4:0.5 A4:0.5 E5:0.5 A4:0.5 D5:0.5 A4:0.5 C5:0.5 B4:0.5 A4:0.5 A4:0.5 E5:0.5 A4:0.5 G5:0.5 E5:0.5 D5 F4:0.5 F4:0.5 C5:0.5 F4:0.5 A4:0.5 C5:0.5 E5:0.5 D5:0.5 G4:0.5 G4:0.5 D5:0.5 G4:0.5 B4:0.5 D5:0.5 E5 A4:0.5 A4:0.5 E5:0.5 A4:0.5 D5:0.5 A4:0.5 C5:0.5 B4:0.5 A4:0.5 A4:0.5 E5:0.5 A4:0.5 G5:0.5 E5:0.5 D5 F4:0.5 F4:0.5 C5:0.5 F4:0.5 A4:0.5 C5:0.5 E5:0.5 D5:0.5 G4:0.5 G4:0.5 D5:0.5 G4:0.5 B4:0.5 D5:0.5 E5','dance'],['Pulsation','E5:0.5 B4:0.5 G4:0.5 B4:0.5 E5:0.5 B4:0.5 G5:0.5 F#5:0.5 E5:0.5 B4:0.5 G4:0.5 B4:0.5 D5 C5 C5:0.5 G4:0.5 E4:0.5 G4:0.5 C5:0.5 G4:0.5 E5:0.5 D5:0.5 D5:0.5 A4:0.5 F#4:0.5 A4:0.5 B4 B4 E5:0.5 B4:0.5 G4:0.5 B4:0.5 E5:0.5 B4:0.5 G5:0.5 F#5:0.5 E5:0.5 B4:0.5 G4:0.5 B4:0.5 D5 C5 C5:0.5 G4:0.5 E4:0.5 G4:0.5 C5:0.5 G4:0.5 E5:0.5 D5:0.5 D5:0.5 A4:0.5 F#4:0.5 A4:0.5 B4 B4','dance'],['Laser','C5:0.5 C5:0.5 C6:0.5 C5:0.5 A#4:0.5 C5:0.5 G5:0.5 C5:0.5 D#5:0.5 C5:0.5 F5:0.5 D#5:0.5 D5:0.5 A#4:0.5 C5 G#4:0.5 G#4:0.5 G#5:0.5 G#4:0.5 G4:0.5 G#4:0.5 D#5:0.5 G#4:0.5 A#4:0.5 A#4:0.5 F5:0.5 A#4:0.5 D5 C5 C5:0.5 C5:0.5 C6:0.5 C5:0.5 A#4:0.5 C5:0.5 G5:0.5 C5:0.5 D#5:0.5 C5:0.5 F5:0.5 D#5:0.5 D5:0.5 A#4:0.5 C5 G#4:0.5 G#4:0.5 G#5:0.5 G#4:0.5 G4:0.5 G#4:0.5 D#5:0.5 G#4:0.5 A#4:0.5 A#4:0.5 F5:0.5 A#4:0.5 D5 C5','dance']],
 rap:[['Rue Principale','A3 C4:0.5 A3:0.5 E4 D4:0.5 C4:0.5 A3 C4:0.5 A3:0.5 G3 A3 A3 C4:0.5 A3:0.5 E4 G4:0.5 E4:0.5 D4 C4:0.5 D4:0.5 E4 A3 A3 C4:0.5 A3:0.5 E4 D4:0.5 C4:0.5 A3 C4:0.5 A3:0.5 G3 A3 A3 C4:0.5 A3:0.5 E4 G4:0.5 E4:0.5 D4 C4:0.5 D4:0.5 E4 A3','rap'],['Flow du Nord','D4:0.5 D4:0.5 F4 D4:0.5 C4:0.5 A3 D4:0.5 F4:0.5 G4 F4:0.5 D4:0.5 C4 D4 D4:0.5 D4:0.5 F4 A4:0.5 G4:0.5 F4 D4:0.5 C4:0.5 A3:0.5 C4:0.5 D4 D4 D4:0.5 D4:0.5 F4 D4:0.5 C4:0.5 A3 D4:0.5 F4:0.5 G4 F4:0.5 D4:0.5 C4 D4 D4:0.5 D4:0.5 F4 A4:0.5 G4:0.5 F4 D4:0.5 C4:0.5 A3:0.5 C4:0.5 D4 D4','rap'],['Beauce Boom Bap','E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 G4 A4:0.5 G4:0.5 E4 D4 E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 B4 A4:0.5 G4:0.5 E4 E4 E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 G4 A4:0.5 G4:0.5 E4 D4 E4 G4:0.5 E4:0.5 B3 D4:0.5 E4:0.5 B4 A4:0.5 G4:0.5 E4 E4','rap']],
 popr:[['Été sans fin','G4:0.5 A4:0.5 B4 B4 B4:0.5 A4:0.5 B4 D5 B4:2 A4:0.5 G4:0.5 E4 G4 A4:2 G4:0.5 A4:0.5 B4 B4 B4:0.5 C5:0.5 D5 E5 D5:2 B4:0.5 A4:0.5 G4 A4 G4:2 G4:0.5 A4:0.5 B4 B4 B4:0.5 A4:0.5 B4 D5 B4:2 A4:0.5 G4:0.5 E4 G4 A4:2 G4:0.5 A4:0.5 B4 B4 B4:0.5 C5:0.5 D5 E5 D5:2 B4:0.5 A4:0.5 G4 A4 G4:2','pop'],['Cœur néon','E5:0.5 D5:0.5 C5 C5 E5 G5 A5:2 G5:0.5 E5:0.5 D5 C5 D5:2 E5:0.5 D5:0.5 C5 C5 E5 G5 C6:2 B5:0.5 A5:0.5 G5 E5 C5:2 E5:0.5 D5:0.5 C5 C5 E5 G5 A5:2 G5:0.5 E5:0.5 D5 C5 D5:2 E5:0.5 D5:0.5 C5 C5 E5 G5 C6:2 B5:0.5 A5:0.5 G5 E5 C5:2','pop'],['Ciel orange','C5 D5 E5:0.5 G5:0.5 E5 D5 C5:0.5 A4:0.5 C5 D5:2 C5 D5 E5:0.5 G5:0.5 A5 G5 E5:0.5 D5:0.5 C5 C5:2 C5 D5 E5:0.5 G5:0.5 E5 D5 C5:0.5 A4:0.5 C5 D5:2 C5 D5 E5:0.5 G5:0.5 A5 G5 E5:0.5 D5:0.5 C5 C5:2','pop']],
 latino:[['Calor de verano','E5:0.5 E5:0.5 D5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 D5 E5:2 D5:0.5 D5:0.5 C5:0.5 D5:0.5 E5 D5:0.5 C5:0.5 B4 G4:0.5 B4:0.5 C5 D5:2 E5:0.5 E5:0.5 D5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 D5 E5:2 D5:0.5 D5:0.5 C5:0.5 D5:0.5 E5 D5:0.5 C5:0.5 B4 G4:0.5 B4:0.5 C5 D5:2','latino'],['Playa Petiteville','A4:0.5 C5:0.5 E5:0.5 A5:0.5 G5 E5 F5:0.5 E5:0.5 D5 C5 D5:0.5 E5:0.5 A4 G4:0.5 A4:0.5 C5 E5 D5 C5:0.5 B4:0.5 A4:2 A4:0.5 C5:0.5 E5:0.5 A5:0.5 G5 E5 F5:0.5 E5:0.5 D5 C5 D5:0.5 E5:0.5 A4 G4:0.5 A4:0.5 C5 E5 D5 C5:0.5 B4:0.5 A4:2','latino'],['Ritmo caliente','D5:0.5 F5:0.5 A5:0.5 F5:0.5 G5 F5:0.5 E5:0.5 D5 A4:0.5 D5:0.5 F5 E5:2 C5:0.5 E5:0.5 G5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 E5 D5:2 D5:0.5 F5:0.5 A5:0.5 F5:0.5 G5 F5:0.5 E5:0.5 D5 A4:0.5 D5:0.5 F5 E5:2 C5:0.5 E5:0.5 G5:0.5 E5:0.5 F5 E5:0.5 D5:0.5 C5 A4:0.5 C5:0.5 E5 D5:2','latino']]};
const NOTE={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
const NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function transp(txt,st){return txt.split(' ').map(tok=>{const m=tok.match(/^([A-G]#?)(\d)(:.*)?$/);if(!m)return tok;const mi=NOTE[m[1]]+(+m[2]+1)*12+st;return NN[mi%12]+(Math.floor(mi/12)-1)+(m[3]||'')}).join(' ')}
for(const st of ['dance','rap','popr','latino'])SONGS[st]=SONGS[st].map(([n,m,sty])=>{const A=m,B=transp(m,5),C=transp(m,-3);return [n,[A,A,B,B,A,C,A,B,B,A].join(' '),sty]});
const nfreq=n=>{const m=n.match(/^([A-G]#?)(\d)$/);return 440*Math.pow(2,(NOTE[m[1]]+(+m[2]+1)*12-69)/12)};
let NB=null;
function drum(when,kind){const a=ac();if(!a)return;const t0=a.currentTime+when;
  if(kind==='kick'){const o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(130,t0);o.frequency.exponentialRampToValueAtTime(42,t0+0.14);g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(0.22,t0+0.005);g.gain.exponentialRampToValueAtTime(0.0001,t0+0.2);o.connect(g).connect(MASTER||a.destination);o.start(t0);o.stop(t0+0.25);o._g=g;o._t0=t0;melody.push(o);return}
  if(!NB){const n=a.sampleRate*0.3|0;NB=a.createBuffer(1,n,a.sampleRate);const c=NB.getChannelData(0);for(let i=0;i<n;i++)c[i]=Math.random()*2-1}
  const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),d=kind==='hat'?0.04:0.12;s.buffer=NB;f.type=kind==='hat'?'highpass':'bandpass';f.frequency.value=kind==='hat'?7000:1800;
  g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(kind==='hat'?0.05:0.14,t0+0.003);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);s.connect(f).connect(g).connect(MASTER||a.destination);s.start(t0);s.stop(t0+d+0.03);s._g=g;s._t0=t0;melody.push(s)}
function playSong(k,inst){
  stopMelody();const [name,txt,style]=SONGS[inst][k],q=inst==='organ'?0.55:style==='dance'?0.24:style==='rap'?0.36:style==='latino'?0.29:style==='disco'?0.27:style==='pop'?0.34:style==='country'?0.3:0.4;let w=0.08;const seq=[];
  for(const tok of txt.split(' ')){const [n,d]=tok.split(':'),dur=(+d||1)*q,f=nfreq(n);seq.push([w,dur,f]);
    if(inst==='organ'){melody.push(tone(f,dur*1.02,w,'sawtooth',0.025),tone(f*2,dur,w,'sine',0.02),tone(f/2,dur,w,'sine',0.035),tone(f*1.5,dur,w,'sine',0.008))}
    else if(style==='dance'){melody.push(tone(f,dur*0.8,w,'sawtooth',0.028),tone(f*1.005,dur*0.8,w,'sawtooth',0.02))}
    else if(style==='rap'){melody.push(tone(f,dur*0.6,w,'triangle',0.06))}
    else if(style==='latino'){melody.push(tone(f,Math.min(dur,0.22),w,'square',0.03),tone(f*2,Math.min(dur,0.12),w,'triangle',0.02))}
    else if(inst==='juke'||inst==='disco'||inst==='popr'){melody.push(tone(f,dur*0.9,w,style==='country'?'sawtooth':'square',style==='country'?0.03:0.03))}
    else melody.push(tone(f,dur*1.6,w,'triangle',0.15),tone(f*2,dur*0.6,w,'sine',0.03));
    w+=dur}
  if(['juke','disco','dance','rap','popr','latino'].includes(inst)){const at=x=>{let r=seq[0];for(const s of seq)if(s[0]<=x+0.01)r=s;return r[2]};
    for(let b=0,x=0.08;x<w-0.05;b++,x+=q/2){const beat=b%2===0,i=(b/2|0)%4,f=at(x);
      if(style==='dance'){if(beat)drum(x,'kick');else{drum(x,'hat');melody.push(tone(f/4,q*0.4,x,'sawtooth',0.05))}if(beat&&(i===1||i===3))drum(x,'snare')}
      else if(style==='rap'){const st=b%8;if(st===0||st===5){drum(x,'kick');melody.push(tone(f/4,q*1.6,x,'sine',0.16))}if(st===2||st===6)drum(x,'snare');drum(x,'hat')}
      else if(style==='latino'){const st=b%8;if(beat){drum(x,'kick');melody.push(tone(f/4,q*0.5,x,'triangle',0.1))}if(st===3||st===6)drum(x,'snare');else if(!beat)drum(x,'hat')}
      else if(style==='disco'){if(beat)drum(x,'kick');else drum(x,'hat');if(beat&&(i===1||i===3))drum(x,'snare');melody.push(tone((b%2?f/2:f/4),q*0.42,x,'sawtooth',0.05))}
      else if(style==='pop'){drum(x,'hat');if(beat&&(i===0||i===2))drum(x,'kick');if(beat&&(i===1||i===3))drum(x,'snare');melody.push(tone(f/4,q*0.45,x,'triangle',0.09))}
      else{if(beat){if(i%2===0){drum(x,'kick');melody.push(tone((i===0?f:f*0.75)/4,q*0.8,x,'triangle',0.1))}else drum(x,'snare')}else drum(x,'hat')}}}
  toast('♪ '+name);songEnd=t+w;
}
let songEnd=0;
function songMenu(inst){const nm={piano:'Piano',organ:'Orgue',juke:'Juke-box',disco:'DJ'}[inst];panel(nm+' · choisis une chanson','<div class="gbtns">'+SONGS[inst].map((s,k)=>`<button data-a="${k}"><b>${s[0]}</b></button>`).join('')+'</div><button data-a="stop"><b>Arrêter la musique</b></button>',a=>{if(a==='stop'){stopMelody();songEnd=0;return}playSong(+a,inst);closeMenu()})}

/* ---------- personnes à l'intérieur : solides et bousculables ---------- */
const indoorPeople=[];let curWhere=-1;
function indoorAt(x,z){for(const o of indoorPeople){if(o.where!==inside)continue;const g=o.g;if(Math.abs(g.position.y-player.position.y)>1.3)continue;if(Math.hypot(g.position.x-x,g.position.z-z)<0.7)return o}return null}
function indoorShove(o,dx,dz,mag){if(t-(o.shT||0)<0.45)return;o.shT=t;const fixed=Math.abs(o.g.userData.legs[0].rotation.x)>0.5||o.g.position.y>0.15||o.g.rotation.x!==0;noise(0.08,260,0.25);
  if(t-lastShoveMsg>1.6){lastShoveMsg=t;toast(['Hé!','Attention!','Pardon?','Tasse-toi!','Oups...'][Math.floor(Math.random()*5)])}
  if(!fixed){const f=1.4+3.2*mag;o.sh={vx:dx*f,vz:dz*f,age:0}}}
function updateIndoorPeople(dt){for(const o of indoorPeople){if(!o.sh||o.where!==inside)continue;const g=o.g,s=o.sh;s.age+=dt;const mx2=s.vx*dt,mz2=s.vz*dt;
  if(!blocked(g.position.x+mx2,g.position.z+mz2,0.3,null)&&Math.hypot(g.position.x+mx2-player.position.x,g.position.z+mz2-player.position.z)>0.65){g.position.x+=mx2;g.position.z+=mz2}
  const fr=Math.exp(-dt*4.5);s.vx*=fr;s.vz*=fr;const k=Math.max(0,1-s.age/0.75),A=g.userData.arms;g.rotation.y=Math.atan2(player.position.x-g.position.x,player.position.z-g.position.z);
  A[0].rotation.set(-0.6*k,0,-0.9*k-0.08);A[1].rotation.set(-0.6*k,0,0.9*k+0.08);if(s.age>0.75){o.sh=null;A[0].rotation.set(0,0,-0.08);A[1].rotation.set(0,0,0.08)}}}

/* ---------- mini-jeux du bar : fléchettes et billard ---------- */
const DART={bx:0,by:0,bz:0},POOL={cx:0,cz:0,y:0.86,pockets:[[-1.4,-0.7],[0,-0.72],[1.4,-0.7],[-1.4,0.7],[0,0.72],[1.4,0.7]]};
let mg=null;
const DSEC=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
function dartTex(){return tex((g,S)=>{const c=S/2,R=S/2-4;g.fillStyle='#111';g.fillRect(0,0,S,S);
  const ring=(r0,r1,cols)=>{for(let k=0;k<20;k++){const a0=(-90-9+k*18)*PI/180,a1=a0+18*PI/180;g.beginPath();g.moveTo(c,c);g.arc(c,c,r1*R,a0,a1);g.closePath();g.fillStyle=cols[k%2];g.fill()}};
  ring(0,1,['#d32f2f','#2e7d32']);ring(0,0.94,['#111111','#f3e5c0']);ring(0,0.53,['#d32f2f','#2e7d32']);ring(0,0.47,['#111111','#f3e5c0']);
  g.beginPath();g.arc(c,c,0.08*R,0,PI*2);g.fillStyle='#2e7d32';g.fill();g.beginPath();g.arc(c,c,0.035*R,0,PI*2);g.fillStyle='#d32f2f';g.fill();
  g.fillStyle='#fff';g.font=`bold ${S*0.045}px sans-serif`;g.textAlign='center';g.textBaseline='middle'},512)}
function dartScore(u,v){const R=0.43,r=Math.hypot(u,v)/R;if(r<0.035)return [50,'Dans le mille!'];if(r<0.08)return [25,'Bull!'];if(r>1)return [0,'Raté!'];
  const a=((Math.atan2(u,v)*180/PI)+9+360)%360,base=DSEC[Math.floor(a/18)];if(r>0.94)return [base*2,'Double '+base];if(r>0.47&&r<0.53)return [base*3,'Triple '+base];return [base,String(base)]}
function startDarts(){endEmote();mg={k:'darts',left:3,score:0,flying:null,darts:[],cross:null};
  mg.cross=new THREE.Mesh(new THREE.TorusGeometry(0.03,0.008,6,16),new THREE.MeshBasicMaterial({color:0x00e5ff}));mg.cross.rotation.y=PI/2;scene.add(mg.cross);
  player.position.set(DART.bx+2.4,0,DART.bz-0.25);face=-PI/2;camYaw=-PI/2;hud();toast('Lance quand le viseur est sur la cible!')}
function startPool(){endEmote();const balls=[{x:-0.75,z:0,c:0xffffff,cue:true}];const cols=[0xfdd835,0x1e88e5,0xe53935,0x8e24aa,0xff9800,0x2e7d32,0x111111,0x880e4f,0x00acc1,0x6d4c41];let k=0;
  for(let r=0;r<4;r++)for(let i=0;i<=r;i++)balls.push({x:0.5+r*0.088,z:(i-r/2)*0.1,c:cols[k++]});
  balls.forEach(b=>{b.vx=b.vz=0;b.m=new THREE.Mesh(gc('pball2',()=>new THREE.SphereGeometry(0.05,14,10)),M(b.c,0.2));b.m.castShadow=true;scene.add(b.m)});
  mg={k:'pool',balls,aim:0,mov:false,shots:0,sunk:0,cueStick:null};
  mg.cueStick=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.014,1.4,8).rotateX(PI/2).translate(0,0,-0.78),M(0xc8a165,0.5));scene.add(mg.cueStick);
  player.userData.arms[1].rotation.set(-0.9,0,0.08);hud();toast('Vise la boule blanche avec le joystick!')}
function endMg(){if(!mg)return;if(mg.k==='darts'){scene.remove(mg.cross);mg.darts.forEach(d=>scene.remove(d))}else{mg.balls.forEach(b=>scene.remove(b.m));scene.remove(mg.cueStick)}
  mg=null;const {arms}=player.userData;arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);$('gbar').hidden=true;hud()}
function mgShoot(){if(!mg)return;
  if(mg.k==='darts'){if(mg.flying||mg.left<=0)return;const c=mg.cu,v=mg.cv,u2=c+(Math.random()-0.5)*0.04,v2=v+(Math.random()-0.5)*0.04;punchT=t;
    const d=new THREE.Group();const sh=new THREE.Mesh(gc('dshaft',()=>new THREE.CylinderGeometry(0.008,0.008,0.18,6).rotateZ(PI/2)),M(0xb0bec5,0.3,0.9));d.add(sh);const fl=new THREE.Mesh(gc('dfl',()=>new THREE.BoxGeometry(0.06,0.06,0.005)),M(0xe53935,0.5));fl.position.x=0.1;d.add(fl);scene.add(d);mg.darts.push(d);
    mg.flying={d,t0:t,from:new THREE.Vector3(player.position.x-0.2,1.6,player.position.z+0.2),to:new THREE.Vector3(DART.bx+0.08,DART.by+v2,DART.bz-u2),u:u2,v:v2};return}
  if(mg.k==='pool'){if(mg.mov)return;const cue=mg.balls.find(b=>b.cue);const pw=0.5-0.5*Math.cos(t*2.6);cue.vx=Math.sin(mg.aim)*pw*4.2;cue.vz=Math.cos(mg.aim)*pw*4.2;mg.mov=true;mg.shots++;mg.strike=t;noise(0.04,2200,0.4);hud()}}
function updateMg(dt){
  if(!mg)return;const {arms}=player.userData;
  if(mg.k==='darts'){
    const dr=t<drunkUntil?1.8:1;mg.cu=0.34*Math.sin(t*1.5*dr)+0.05*Math.sin(t*5.3);mg.cv=0.3*Math.sin(t*2.1*dr+1)+0.05*Math.cos(t*4.1);
    mg.cross.position.set(DART.bx+0.03,DART.by+mg.cv,DART.bz-mg.cu);mg.cross.visible=!mg.flying&&mg.left>0;
    player.position.set(DART.bx+2.4,0,DART.bz-0.25);player.rotation.y=face=-PI/2;walkAnim(player,0,0);
    const ps=t-punchT;arms[1].rotation.set(ps<0.3?-2.2+ps*6:-1.4,0,0.08);
    if(mg.flying){const f=mg.flying,k=Math.min(1,(t-f.t0)/0.32);f.d.position.lerpVectors(f.from,f.to,k);f.d.position.y+=Math.sin(k*PI)*0.15;
      if(k>=1){mg.flying=null;mg.left--;const [p,txt]=dartScore(f.u,f.v);mg.score+=p;noise(0.04,900,0.4);toast(txt+(p?' (+'+p+')':''));hud();
        if(mg.left===0){setTimeout(()=>{if(!mg||mg.k!=='darts')return;const s=mg.score,rew=s>=100?10:s>=60?3:0;money+=rew;hud();if(rew)kaching();toast('Total : '+s+' points'+(rew?' · +'+rew+' $':'')+' · Nouvelle ronde!');mg.darts.forEach(d=>scene.remove(d));mg.darts=[];mg.left=3;mg.score=0;hud()},1400)}}}
    return}
  if(mg.k==='pool'){
    const B=mg.balls,cue=B.find(b=>b.cue),R=0.05;
    if(mg.mov){const n=8,h=dt/n;for(let s=0;s<n;s++){
        for(const b of B){if(b.in)continue;b.x+=b.vx*h;b.z+=b.vz*h;if(b.x<-1.4+R){b.x=-1.4+R;b.vx=Math.abs(b.vx)*0.85}if(b.x>1.4-R){b.x=1.4-R;b.vx=-Math.abs(b.vx)*0.85}if(b.z<-0.7+R){b.z=-0.7+R;b.vz=Math.abs(b.vz)*0.85}if(b.z>0.7-R){b.z=0.7-R;b.vz=-Math.abs(b.vz)*0.85}
          for(const [px,pz] of POOL.pockets)if(Math.hypot(b.x-px,b.z-pz)<0.085){b.in=true;b.vx=b.vz=0;b.m.visible=false;noise(0.15,300,0.5);if(b.cue){toast('Faute! La blanche est tombée.')}else{mg.sunk++;money+=1;hud();toast('Boule rentrée! +1 $')}break}}
        for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],c=B[j];if(a.in||c.in)continue;let dx=c.x-a.x,dz=c.z-a.z;const d=Math.hypot(dx,dz);if(d<2*R&&d>1e-6){dx/=d;dz/=d;const ov=(2*R-d)/2;a.x-=dx*ov;a.z-=dz*ov;c.x+=dx*ov;c.z+=dz*ov;const vn=(a.vx-c.vx)*dx+(a.vz-c.vz)*dz;if(vn>0){a.vx-=vn*dx*0.97;a.vz-=vn*dz*0.97;c.vx+=vn*dx*0.97;c.vz+=vn*dz*0.97;if(vn>0.3)tone(1500+Math.random()*500,0.03,0,'square',0.03)}}}}
      let any=false;for(const b of B){if(b.in)continue;const sp=Math.hypot(b.vx,b.vz);if(sp>0){const k=Math.max(0,sp-dt*0.35)*Math.exp(-dt*0.6);b.vx*=k/sp;b.vz*=k/sp;if(k>0.02)any=true;else b.vx=b.vz=0}}
      if(!any){mg.mov=false;if(cue.in){cue.in=false;cue.x=-0.75;cue.z=0;cue.m.visible=true}
        if(mg.sunk>=10){const rew=mg.shots<=20?15:8;money+=rew;hud();kaching();toast('Table nettoyée en '+mg.shots+' coups! +'+rew+' $');setTimeout(()=>{endMg();startPool()},1800)}}}
    else mg.aim-=(jx+((keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)))*dt*1.3;
    for(const b of B)b.m.position.set(POOL.cx+b.x,POOL.y+R,POOL.cz+b.z);
    const fx=Math.sin(mg.aim),fz=Math.cos(mg.aim),pw=0.5-0.5*Math.cos(t*2.6);$('gfill').style.width=(pw*100).toFixed(0)+'%';$('gbar').hidden=mg.mov;
    const st=t-(mg.strike||-9),pull=mg.mov?(st<0.15?-0.1+st:0.05):0.08+pw*0.25;
    mg.cueStick.visible=!mg.mov||st<0.3;mg.cueStick.position.set(POOL.cx+cue.x-fx*pull,POOL.y+R+0.02,POOL.cz+cue.z-fz*pull);mg.cueStick.rotation.y=mg.aim;mg.cueStick.rotation.x=0.06;
    let px=POOL.cx+cue.x-fx*1.1-fz*0.55,pz=POOL.cz+cue.z-fz*1.1+fx*0.55;const ex=1.95,ez=1.25;const lx=px-POOL.cx,lz=pz-POOL.cz;if(Math.abs(lx)<ex&&Math.abs(lz)<ez){if(ex-Math.abs(lx)<ez-Math.abs(lz))px=POOL.cx+Math.sign(lx||1)*ex;else pz=POOL.cz+Math.sign(lz||1)*ez}
    player.position.set(px,0,pz);player.rotation.y=face=mg.aim;walkAnim(player,0,0);arms[1].rotation.set(-1.1,0,0.08);arms[0].rotation.set(-0.9,0,-0.25);
    camYaw+=angDiff(camYaw,mg.aim)*Math.min(1,dt*5);
  }
}

/* ---------- nouveaux lieux : bibliothèque, bar, gym, église, parc ---------- */
const insideAnims={};let strongUntil=0;const parkFx={ducks:[],swings:[],fountain:null,feedT:0};
function placeBld(i,cx,cz,rot,w,d,build){
  const g=new THREE.Group();g.position.set(cx,0,cz);g.rotation.y=rot;scene.add(g);
  const sr=Math.round(Math.sin(rot)),cr=Math.round(Math.cos(rot)),hx=Math.abs(cr)*w/2+Math.abs(sr)*d/2,hz=Math.abs(sr)*w/2+Math.abs(cr)*d/2;
  colliders.push({x0:cx-hx,x1:cx+hx,z0:cz-hz,z1:cz+hz});
  const dx=cx+sr*d/2,dz=cz+cr*d/2;B[i].door={x:dx,z:dz,nx:sr,nz:cr};B[i].exit=[dx+sr*1.7,dz+cr*1.7,Math.atan2(sr,cr),Math.atan2(-sr,-cr)];
  box(2.4,0.05,3,0,dx+sr*1.6,0,dz+cr*1.6,{mat:TM(T.concrete(),'cc'),ts:3,shadow:false}).rotation.y=rot;
  build(g,w,d);return g;
}
function shell(i,W,D,wallC,floorMat,h=3){
  curWhere=i;
  const ox=1000+i*50,oz=0,b=B[i];b.ox=ox;b.W=W;b.D=D;b.spawnZ=D/2-1.4;b.exitZ=D/2-0.35;
  const f=(w,hh,d,c,dx,dz,y=0,col=true,o={})=>box(w,hh,d,c,ox+dx,y,oz+dz,Object.assign({col},o));
  const wm=TM(T.paint(wallC),'pw'+wallC);
  f(W,0.1,D,0,0,0,-0.1,false,{mat:floorMat,ts:2,shadow:false});
  f(W+0.6,h,0.3,0,0,-D/2-0.15,0,true,{mat:wm});f(0.3,h,D,0,-W/2-0.15,0,0,true,{mat:wm});f(0.3,h,D,0,W/2+0.15,0,0,true,{mat:wm});
  f(W/2-1,0.6,0.3,0,-(W/4+0.5),D/2+0.15,0,true,{mat:wm});f(W/2-1,0.6,0.3,0,W/4+0.5,D/2+0.15,0,true,{mat:wm});for(let k=colliders.length-5;k<colliders.length;k++)colliders[k].h=99;f(2,0.03,1.2,0x795548,0,D/2-0.6,0,false,{shadow:false});
  const spot=(dx,dz,label,act,r=1.2)=>spots.push({x:ox+dx,z:oz+dz,r,where:i,label,act});
  const seat=(dx,dz,rot,hh,back,label='S\'asseoir',extra='chair')=>spots.push({x:ox+dx,z:oz+dz,r:1,where:i,label,act:()=>setPose('sit',ox+dx,oz+dz,rot,extra,[ox+back[0],oz+back[1]],hh)});
  const npc=(dx,dz,rot,o={},fem=false,shirt=0x3b6ea5,pants=0x2c3e50)=>{const p=person(shirt,pants,SKINS[Math.abs(i+Math.round(dx*3))%5],[0x2a1a10,0x8a5a2b,0x111111][Math.abs(Math.round(dx))%3],fem,o);p.position.set(ox+dx,0,oz+dz);p.rotation.y=rot;return p};
  insideAnims[i]=[];return {ox,oz,f,spot,seat,npc,anim:fn=>insideAnims[i].push(fn)};
}
const FACTS=['Le Québec compte plus de 500 000 lacs.','Le sirop d\'érable du Québec représente environ 70 % de la production mondiale.','La Beauce est surnommée la « Beauce-Pays ».','Le pont de Québec a longtemps été le plus long pont cantilever au monde.','La poutine serait née dans le Centre-du-Québec dans les années 1950.','Le château Frontenac est l\'hôtel le plus photographié au monde.'];
function buildPlaces(){
  const i0=B.length;B.push({n:'Bibliothèque',k:'biblio'},{n:'Bar Le Tonneau',k:'pub'},{n:'Gym Force',k:'gym'},{n:'Église Saint-Joseph',k:'eglise'});
  const [IL,IB,IG,IE]=[i0,i0+1,i0+2,i0+3];
  /* ----- extérieurs ----- */
  placeBld(IL,-15,-32,PI/2,12,10,(g,w,d)=>{const P={parent:g};box(w,6,d,0,0,0,0,{...P,mat:TM(T.stone(),'stone'),ts:3});box(w+0.4,0.5,d+0.4,0xece8df,0,6,0,P);
    for(const x of [-3.6,-1.2,1.2,3.6]){const c=new THREE.Mesh(gc('col',()=>new THREE.CylinderGeometry(0.32,0.38,4.6,16)),M(0xf0ece3,0.5));c.scale.set(0.7,1,0.7);c.position.set(x,2.3,d/2+0.6);g.add(c)}
    box(w,0.4,1.6,0xece8df,0,4.6,d/2+0.6,P);box(2,3,0.12,0x4e342e,0,0,d/2+0.06,P);for(const x of [-4.2,4.2]){const wn=makeWindow(1.6,2.2,null);wn.position.set(x,2.3,d/2+0.01);g.add(wn)}
    const l=label('BIBLIOTHÈQUE','#2e3b4e','#f3e7c3',6,0.9,g);l.position.set(0,5.4,d/2+0.06)});
  placeBld(IB,15,-32,-PI/2,10,9,(g,w,d)=>{const P={parent:g};box(w,5,d,0,0,0,0,{...P,mat:TM(T.brick(0x5d2e1f),'bk5d'),ts:2});box(w+0.4,0.4,d+0.4,0x222222,0,5,0,P);
    box(1.8,2.7,0.12,0x2b1a0f,0,0,d/2+0.06,P);for(const x of [-3,3]){const wn=makeWindow(1.6,1.2,null);wn.position.set(x,2,d/2+0.01);g.add(wn)}
    const l=label('BAR LE TONNEAU','#1b1b1b','#ffb300',5.5,1,g);l.position.set(0,3.6,d/2+0.08);l.material.emissiveIntensity=0.9;
    for(const x of [-2,2]){const br=new THREE.Mesh(gc('barrel',()=>new THREE.CylinderGeometry(0.42,0.42,0.9,14)),TM(T.wood(0x8a5a2b),'barrelw'));br.position.set(x,0.45,d/2+0.6);g.add(br)}});
  placeBld(IG,15,-50,-PI/2,12,10,(g,w,d)=>{const P={parent:g};box(w,6,d,0,0,0,0,{...P,mat:TM(T.paint(0x5f6b73),'gymw')});box(w+0.3,0.4,d+0.3,0xe53935,0,6,0,P);
    box(w-1,3.2,0.08,0,0,0.6,d/2+0.02,{...P,mat:glassMat});box(2,2.9,0.1,0x111111,0,0,d/2+0.08,P);
    const l=label('GYM FORCE','#e53935','#ffffff',5,1,g);l.position.set(0,4.8,d/2+0.06)});
  placeBld(IE,-15,-54,PI/2,10,16,(g,w,d)=>{const P={parent:g},sm=TM(T.stone(),'stone');box(w,7,d,0,0,0,0,{...P,mat:sm,ts:3});
    const rf=gableRoof(d,w,4,sm,TM(T.shingle(0x37474f),'sh37'));rf.rotation.y=PI/2;rf.position.y=7;g.add(rf);
    box(3.4,15,3.4,0,0,0,d/2-1.6,{...P,mat:sm,ts:3});const sp=new THREE.Mesh(new THREE.ConeGeometry(2.4,7,4),M(0x546e7a,0.6));sp.rotation.y=PI/4;sp.position.set(0,18.5,d/2-1.6);sp.castShadow=true;g.add(sp);
    box(0.15,1.6,0.15,0xd4af37,0,22,d/2-1.6,P);box(0.9,0.15,0.15,0xd4af37,0,22.9,d/2-1.6,P);
    const bell=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.6,0.8,14,1,true),M(0xc9a54a,0.3,0.9));bell.position.set(0,12.6,d/2-1.6);g.add(bell);for(const s of [-1,1])box(0.06,1.6,1.6,0x111111,s*1.72,11.8,d/2-1.6,P);box(1.6,1.6,0.06,0x111111,0,11.8,d/2+0.12,P);
    box(2.2,3.4,0.12,0x5d4037,0,0,d/2+0.06,P);
    const gl=new THREE.MeshStandardMaterial({color:0x7e57c2,emissive:0x5e35b1,emissiveIntensity:0.4,roughness:0.2});
    for(const z of [-4,0,4])for(const s of [-1,1]){const wn=new THREE.Mesh(new THREE.PlaneGeometry(1,2.6),gl);wn.position.set(s*(w/2+0.01),3.4,z);wn.rotation.y=s*PI/2;g.add(wn)}
    const ro=new THREE.Mesh(new THREE.CircleGeometry(0.9,20),new THREE.MeshStandardMaterial({color:0xe53935,emissive:0xb71c1c,emissiveIntensity:0.4}));ro.position.set(0,5.2,d/2+0.02);g.add(ro)});
  box(19,0.05,2.6,0,16.5,0,-40.5,{mat:TM(T.concrete(),'cc'),ts:3,shadow:false});
  buildPark();
  /* ----- intérieurs ----- */
  /* ===== bibliothèque (refaite) ===== */
  {const S=shell(IL,20,16,0xe8dcc5,TM(T.wood(0x8d6e4a),'libf',{roughness:0.6}),3.2);const {f,spot,seat,npc}=S,ox=S.ox,oz=S.oz;
   const books=[],bg=new THREE.BoxGeometry(1,1,1),bc=[0xc0392b,0x2980b9,0xf1c40f,0x27ae60,0x8e44ad,0xe67e22,0x6d4c41,0x1abc9c,0x34495e,0xd35400,0x7f8c8d,0xffffff],m4=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),sc=new THREE.Vector3();
   const shelf=(cx,cz,len,alongX,h,two)=>{const W2=alongX?len:0.6,D2=alongX?0.6:len;f(W2,h,D2,0x5d4037,cx,cz);const lv=Math.floor(h/0.5);
     for(const side of two?[-1,1]:[1])for(let L=0;L<lv;L++){let a=-len/2+0.08;while(a<len/2-0.1){const w=0.05+Math.random()*0.05,hh=0.28+Math.random()*0.14;const off=side*0.31;
       const px=alongX?cx+a+w/2:cx+off,pz=alongX?cz+off:cz+a+w/2;books.push({g:bg,m:m4.clone().compose(v.set(ox+px,0.08+L*0.5+hh/2,oz+pz),q.identity(),sc.set(alongX?w:0.16,hh,alongX?0.16:w)),c:new THREE.Color(bc[Math.floor(Math.random()*bc.length)])});a+=w+0.005}}};
   shelf(0,-7.55,19.4,true,2.6,false);
   shelf(-9.55,-3,6,false,2.6,false);shelf(9.55,-3,6,false,2.6,false);
   for(const z of [-4.8,-2.2])for(const x of [-5.6,5.6])shelf(x,z,4.4,true,2,true);
   merged(books);
   const gl=new THREE.Group();gl.position.set(ox,0,oz-3.5);scene.add(gl);const gs=new THREE.Mesh(new THREE.SphereGeometry(0.42,24,16),new THREE.MeshStandardMaterial({map:tex((g,S2)=>{g.fillStyle='#2b6cb0';g.fillRect(0,0,S2,S2);g.fillStyle='#4caf50';for(let k=0;k<14;k++){g.beginPath();g.ellipse(Math.random()*S2,30+Math.random()*(S2-60),20+Math.random()*30,12+Math.random()*25,Math.random()*3,0,PI*2);g.fill()}}),roughness:0.5}));gs.position.y=1.15;gl.add(gs);
   const gst=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.25,0.75,10),M(0x5d4037,0.6));gst.position.y=0.38;gl.add(gst);colliders.push({x0:ox-0.45,x1:ox+0.45,z0:oz-3.95,z1:oz-3.05});
   insideAnims[IL]=insideAnims[IL]||[];insideAnims[IL].push(dt=>gs.rotation.y+=dt*(libGlobeSpin>t?4:0.2));
   spot(0,-2.6,'Faire tourner le globe',()=>{libGlobeSpin=t+2.5;setTimeout(()=>toast(['Le Canada est le 2e plus grand pays au monde.','L\'Islande n\'a presque pas de moustiques.','Le Nil traverse 11 pays.','L\'Australie est plus large que la Lune.','Le lac Baïkal contient 20 % de l\'eau douce du monde.'][Math.floor(Math.random()*5)]),2500)},1.1);
   f(3.4,0.78,1.6,0x795548,0,1.6);for(const x of [-0.9,0.9]){const lp=new THREE.Mesh(gc('lampb',()=>new THREE.SphereGeometry(0.12,8,6)),emit(0xfff1c4));lp.position.set(ox+x,0.98,oz+1.6);scene.add(lp)}
   for(const [x,z,r] of [[-0.9,2.75,PI],[0.9,2.75,PI],[-0.9,0.45,0],[0.9,0.45,0]]){f(0.45,0.48,0.45,0x5d4037,x,z,0,false);seat(x,z,r,0.48,[x,z+(r?1:-1)],'Lire un livre','read')}
   for(const x of [-8,-5.8]){f(1.6,0.75,0.8,0xf5f5f5,x,5.2);f(0.7,0.45,0.05,0x111111,x,4.95,0.85,false);const scr=new THREE.MeshStandardMaterial({color:0x050505,emissive:0x000000});const s2=new THREE.Mesh(new THREE.PlaneGeometry(0.64,0.38),scr);s2.position.set(ox+x,1.08,oz+4.98);s2.rotation.y=PI;scene.add(s2);
     f(0.45,0.48,0.45,0x212121,x,4.3,0,false);spots.push({x:ox+x,z:oz+3.6,r:1,where:IL,label:'Utiliser l\'ordinateur',act:()=>{setPose('sit',ox+x,oz+4.3,0,'pc',[ox+x,oz+3.4],0.48);pose.scr=scr;setTimeout(()=>toast(['Tu cherches des recettes de pouding chômeur.','Tu regardes la météo de la Beauce.','Tu lis les nouvelles du jour.'][Math.floor(Math.random()*3)]),1500)}})}
   for(const [x,z,r] of [[5.6,1.6,-PI/2],[7.6,2.6,PI]]){f(0.9,0.45,0.9,0x8e2b23,x,z);f(r===PI?0.9:0.2,0.6,r===PI?0.2:0.9,0x7b1f1f,x+(r===PI?0:0.35),z+(r===PI?0.35:0),0.45,false);seat(x,z,r,0.45,[x+(r===PI?0:-1),z+(r===PI?-1:0)],'Lire le journal','news')}
   f(0.5,0.6,0.5,0x5d4037,6.5,1.2);
   f(0.6,1.5,1.4,0xc0392b,-9.6,1.6);for(let k=0;k<6;k++)f(0.04,0.3,0.22,[0xffeb3b,0x29b6f6,0xff7043,0x66bb6a,0xab47bc,0xef5350][k],-9.28,1.0+0.15+Math.floor(k/3)*0.4,1.2+(k%3)*0.3,false,{shadow:false});
   spot(-8.5,1.6,'Lire une bande dessinée',()=>{hold('comic');setTimeout(()=>toast(['« Ils sont fous ces Romains! »','Le chat a encore mangé la lasagne...','Tintin part en Amérique!'][Math.floor(Math.random()*3)]),900)},1.2);
   f(3,1,0.8,0x4e342e,6.5,5.8);npc(6.5,6.6,PI,{top:'long'},true,0x6d4c41);
   spot(6.5,4.8,'Emprunter un livre',()=>{toast('Tu empruntes « '+['Les Belles-sœurs','Maria Chapdelaine','Le Survenant','Bonheur d\'occasion','Les Anciens Canadiens'][Math.floor(Math.random()*5)]+' »');hold('book')},1.2);
   npc(-5.6,-1.4,PI,{top:'jacket'},false,0x2f8f7a);npc(5.6,-3.5,0,{},true,0xb83b4a);
   {const p=npc(0.9,0.45,0,{},true,0x8e5aa8);p.position.y=0.48-0.8*p.userData.hs;p.userData.legs.forEach(l=>l.rotation.x=-PI/2);p.userData.arms[1].rotation.x=-1}}
  /* ===== bar (vrais jeux) ===== */
  {const S=shell(IB,16,14,0x3e2a1e,TM(T.wood(0x5d3a1a),'pubf',{roughness:0.7}));const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
   f(8,1.1,0.9,0x3e2723,-1,-4.6);f(8.2,0.08,1.1,0xb08850,-1,-4.6,1.1,false);f(8,2.2,0.3,0x2b1a0f,-1,-6.75);
   for(let k=0;k<16;k++){const bt=new THREE.Mesh(gc('bottle',()=>new THREE.CylinderGeometry(0.05,0.06,0.32,8)),M([0x2e7d32,0x8d6e63,0x1565c0,0xc62828,0xf9a825][k%5],0.2));bt.position.set(ox-4.6+k*0.48,1.5,oz-6.5);scene.add(bt)}
   npc(-1,-5.6,0,{top:'t'},false,0x111111);spot(-1,-3.2,'Commander',()=>openMenu('bar'),1.4);
   for(const x of [-4,-2.5,1,2.5]){const st=new THREE.Mesh(gc('stool',()=>new THREE.CylinderGeometry(0.25,0.2,0.72,12)),M(0x6d4c41,0.7));st.position.set(ox+x,0.36,oz-3.7);scene.add(st);if(x!==-2.5&&x!==2.5)seat(x,-3.7,PI,0.72,[x,-2.7])}
   {const p=npc(-2.5,-3.7,PI,{top:'jacket'},false,0x8d6e63);p.position.y=0.72-0.8*p.userData.hs;p.userData.legs.forEach(l=>l.rotation.x=-PI/2);const q2=npc(2.5,-3.7,PI,{},true,0x8e5aa8);q2.position.y=0.72-0.8*q2.userData.hs;q2.userData.legs.forEach(l=>l.rotation.x=-PI/2)}
   POOL.cx=ox+4.3;POOL.cz=oz+1.6;POOL.y=0.86;f(3.4,0.86,1.9,0x5d4037,4.3,1.6);
   const felt=new THREE.Mesh(new THREE.PlaneGeometry(2.8,1.4),M(0x1b5e20,0.95));felt.rotation.x=-PI/2;felt.position.set(POOL.cx,0.865,POOL.cz);scene.add(felt);
   for(const [px,pz] of POOL.pockets){const pk=new THREE.Mesh(gc('pocket',()=>new THREE.CircleGeometry(0.085,16)),M(0x050505,1));pk.rotation.x=-PI/2;pk.position.set(POOL.cx+px,0.868,POOL.cz+pz);scene.add(pk)}
   spot(4.3,3.3,'Jouer au billard',()=>startPool(),1.4);
   DART.bx=ox-7.82;DART.by=1.73;DART.bz=oz+2;
   {const db=new THREE.Mesh(new THREE.CircleGeometry(0.47,40),new THREE.MeshStandardMaterial({map:dartTex(),roughness:0.8}));db.rotation.y=PI/2;db.position.set(DART.bx,DART.by,DART.bz);scene.add(db);const rim=new THREE.Mesh(new THREE.TorusGeometry(0.48,0.03,8,40),M(0x111111,0.5));rim.rotation.y=PI/2;rim.position.copy(db.position);scene.add(rim)}
   f(0.05,0.02,0.6,0xffffff,-5.4,2,0,false,{shadow:false});
   spot(-5.2,2,'Jouer aux fléchettes',()=>startDarts(),1.3);
   f(1.1,1.3,0.6,0x4a148c,6.6,-6.65);{const rg=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.04,8,28,PI),M(0xffc107,0.3));rg.position.set(ox+6.6,1.3,oz-6.34);scene.add(rg)}{const top=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,0.6,28),M(0x6a1b9a,0.4));top.rotation.x=PI/2;top.position.set(ox+6.6,1.3,oz-6.65);scene.add(top);const jl=new THREE.Mesh(new THREE.PlaneGeometry(0.8,0.45),emit(0xff9800));jl.position.set(ox+6.6,0.95,oz-6.34);scene.add(jl);const gr=new THREE.Mesh(new THREE.PlaneGeometry(0.8,0.35),M(0x222222,0.9));gr.position.set(ox+6.6,0.4,oz-6.34);scene.add(gr);anim(()=>jl.material.color.setHSL((t*0.2)%1,1,0.5))}
   spot(6.6,-5.4,'Juke-box : choisir une chanson',()=>songMenu('juke'),1.3);
   for(const z of [3.5,5.6]){f(1.2,0.5,0.6,0x7b1f1f,-4,z);f(1.2,1.1,0.15,0x7b1f1f,-4,z+0.38,0,false);f(1.2,0.75,0.8,0x3e2723,-4,z-0.75)}}
  /* ===== gym (refait, plus de machines) ===== */
  {const S=shell(IG,22,16,0xeceff1,checker('#2b2b2b','#333333'),3.2);const {f,spot,npc,anim}=S,ox=S.ox,oz=S.oz;
   f(10,2.2,0.05,0,2,-7.75,0.4,false,{mat:glassMat});
   const tread=x=>{f(0.9,0.25,2,0x263238,x,-6.2);f(0.9,1.3,0.12,0x111111,x,-7.25,0.25,false);f(0.8,0.02,1.8,0x111111,x,-6.2,0.25,false,{shadow:false});for(const s2 of [-1,1])f(0.05,1.1,0.05,0x9e9e9e,x+s2*0.42,-7.05,0.25,false)};
   tread(-9.5);tread(-8);
   spot(-9.5,-4.7,'Courir sur le tapis',()=>{player.position.set(ox-9.5,0.25,oz-6.2);face=PI;startEmote('run');toast('C\'est parti!')},1);
   {const rn=npc(-8,-6.2,PI,{top:'tank',build:'fit'},true,0xe53935);rn.position.y=0.25;anim(()=>walkAnim(rn,t*12,0.9))}
   const bike=x=>{f(0.25,0.5,1.1,0x37474f,x,-6.3);f(0.35,0.08,0.45,0x111111,x,-6.0,0.85,false);f(0.08,0.6,0.08,0x37474f,x,-6.75,0.5,false);f(0.6,0.05,0.05,0x111111,x,-6.75,1.1,false);const fw=new THREE.Mesh(gc('fly',()=>new THREE.CylinderGeometry(0.28,0.28,0.06,18).rotateZ(PI/2)),M(0x9e9e9e,0.3,0.8));fw.position.set(ox+x,0.35,oz-6.8);scene.add(fw);return fw};
   const fw1=bike(-6),fw2=bike(-4.5);
   spot(-6,-4.9,'Vélo stationnaire',()=>{setPose('sit',ox-6,oz-6,PI,'bike',[ox-6,oz-4.8],0.88);pose.fw=fw1;toast('Pédale!')},0.9);
   {const bk=npc(-4.5,-6,PI,{top:'t',build:'avg'},false,0x1e88e5);bk.position.y=0.88-0.8*bk.userData.hs;anim(()=>{const a=t*6;bk.userData.legs[0].rotation.x=-1.2+Math.sin(a)*0.5;bk.userData.legs[1].rotation.x=-1.2-Math.sin(a)*0.5;bk.userData.arms.forEach(r=>r.rotation.x=-1);fw2.rotation.x+=0.15})}
   f(0.35,0.18,2.4,0x263238,-2,-6);f(0.5,0.12,0.45,0x111111,-2,-5.6,0.18,false);f(0.6,0.5,0.3,0x37474f,-2,-7.1);
   spot(-2,-4.3,'Rameur',()=>{setPose('sit',ox-2,oz-5.6,PI,'row',[ox-2,oz-4.2],0.3);toast('Rame!')},0.9);
   f(0.5,0.45,1.8,0x263238,1.5,-5.2);for(const s2 of [-1,1])f(0.08,1.4,0.08,0x9e9e9e,1.5+s2*0.55,-6.0,0,false);
   const bar=new THREE.Group();const rod=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,1.6,8).rotateZ(PI/2),chrome);bar.add(rod);for(const s2 of [-1,1]){const pl=new THREE.Mesh(gc('plate',()=>new THREE.CylinderGeometry(0.22,0.22,0.06,16).rotateZ(PI/2)),M(0x111111,0.5));pl.position.x=s2*0.65;bar.add(pl)}bar.position.set(ox+1.5,1.4,oz-6.0);scene.add(bar);gymFx.bar=bar;
   spot(1.5,-3.9,'Développé couché',()=>{setPose('lie',ox+1.5,oz-4.4,0,'gymbench',[ox+1.5,oz-3.6],0.47);toast('Pousse!')},1);
   for(const [a,c] of [[-1,-1],[1,-1],[-1,1],[1,1]])f(0.1,2.4,0.1,0x424242,5+a*0.7,-5.5+c*0.6,0,false);f(1.6,0.06,0.06,0x424242,5,-6.1,2.4,false);colliders.push({x0:ox+4.2,x1:ox+5.8,z0:oz-6.2,z1:oz-4.8});
   {const sq=npc(5,-5.5,0,{top:'tank',build:'muscle'},false,0x111111);const sb=bar.clone();scene.add(sb);sq.userData.arms.forEach(r=>r.rotation.set(-2.6,0,0));
    anim(()=>{const q2=0.5+0.5*Math.sin(t*2.2);sq.position.y=-0.32*q2;sq.userData.legs.forEach(l=>l.rotation.x=-0.9*q2);sb.position.set(ox+5,1.68-0.32*q2,oz-5.5-0.05)})}
   const bag=new THREE.Mesh(new THREE.CapsuleGeometry(0.3,0.9,4,12),M(0xb71c1c,0.6));bag.position.set(ox+9,1.5,oz-5);scene.add(bag);gymFx.bag=bag;f(0.06,1,0.06,0x9e9e9e,9,-5,2.2,false);f(1.2,0.06,0.06,0x9e9e9e,9.5,-5,3.1,false);
   spot(9,-3.6,'Frapper le sac',()=>{player.position.set(ox+9,0,oz-4.25);face=PI;startEmote('bag')},1);
   f(0.6,0.8,4,0x37474f,-10.4,1.5);for(let k=0;k<6;k++){const db=new THREE.Mesh(gc('dumb',()=>new THREE.CapsuleGeometry(0.07,0.25,4,8).rotateZ(PI/2)),M(0x212121,0.4));db.position.set(ox-10.4,0.88,oz-0.2+k*0.65);db.rotation.y=PI/2;scene.add(db)}
   spot(-8.8,3.2,'Faire des haltères',()=>{player.position.set(ox-9.3,0,oz+3.3);face=-PI/2;startEmote('curl')},1);
   {const b1=npc(-9.2,0.3,-PI/2,{top:'tank',build:'muscle'},false,0x1e88e5);const dbs=[0,1].map(k=>{const d=new THREE.Mesh(gc('dumb',()=>new THREE.CapsuleGeometry(0.07,0.25,4,8).rotateZ(PI/2)),M(0x212121,0.4));d.position.set(0,-0.64,0.03);b1.userData.arms[k].add(d);return d});
    anim(()=>{const q2=0.5+0.5*Math.sin(t*3);b1.userData.arms.forEach(a=>a.rotation.x=-1.6*q2)})}
   for(const s2 of [-1,1])f(0.12,2.6,0.12,0x424242,-3.5+s2*0.8,2.5,0,true);f(1.8,0.06,0.06,0x9e9e9e,-3.5,2.5,2.4,false);
   spot(-3.5,3.8,'Faire des tractions',()=>{player.position.set(ox-3.5,0,oz+2.5);face=PI;startEmote('pull')},1);
   f(1,0.5,1.8,0x263238,1.5,3);f(0.9,0.9,0.15,0x111111,1.5,3.95,0.5,false);f(1,0.8,0.1,0x37474f,1.5,1.95,0.3,false);
   spot(1.5,5,'Presse à jambes',()=>{setPose('sit',ox+1.5,oz+3.3,PI,'legpress',[ox+1.5,oz+5],0.5);toast('Pousse avec les jambes!')},1);
   for(const [x,z] of [[6,3],[8.2,3]]){f(0.8,0.02,2,0x7e57c2,x,z,0,false,{shadow:false})}
   {const y1=npc(6,3.8,0,{top:'tank'},true,0x26a69a);y1.rotation.x=-PI/2;y1.position.y=0.17;anim(()=>{const q2=Math.sin(t*1.2);y1.userData.arms[0].rotation.set(-2.8,0,-0.3+q2*0.2);y1.userData.arms[1].rotation.set(-2.8,0,0.3-q2*0.2)})}
   {const y2=npc(8.2,3,PI,{top:'t'},false,0xef6c00);anim(()=>{const q2=0.5+0.5*Math.sin(t*1.5);y2.userData.arms.forEach((a,k)=>a.rotation.set(0,0,(k?1:-1)*(0.2+q2*2.6)))})}
   for(let k=0;k<6;k++)f(0.6,2,0.5,[0x1565c0,0x1976d2][k%2],10.7,-1.5+k*0.62);}
  {const S=shell(IE,14,22,0xf3ede0,TM(T.stone(),'stone'),4);const {f,spot,seat,anim}=S;
   f(1.8,0.02,18,0xb71c1c,0,0,0,false,{shadow:false});
   for(let r=0;r<6;r++){const z=-3+r*1.9;for(const s of [-1,1]){const x=s*3.4;f(4.2,0.45,0.55,0x6d4c41,x,z);f(4.2,0.9,0.1,0x5d4037,x,z+0.3,0,false);seat(x,z,PI,0.45,[x+(s<0?2.2:-2.2),z])}}
   f(6,0.4,3,0xe8e0cc,0,-9.2);f(2.6,1,1,0xffffff,0,-9.4,0.4);f(0.15,1.6,0.15,0xd4af37,0,-10.6,1.4,false);f(0.8,0.15,0.15,0xd4af37,0,-10.6,2.5,false);
   const gl=[0xe53935,0x1e88e5,0xfdd835,0x43a047,0x8e24aa];for(let k=0;k<4;k++)for(const s of [-1,1]){const wn=new THREE.Mesh(new THREE.PlaneGeometry(1,2.4),new THREE.MeshBasicMaterial({color:gl[(k+(s>0?2:0))%5]}));wn.position.set(S.ox+s*6.98,2.4,S.oz-7+k*4);wn.rotation.y=-s*PI/2;scene.add(wn)}
   const cand=[];f(1.6,0.9,0.5,0x5d4037,5.4,-7);for(let k=0;k<8;k++){const c=new THREE.Mesh(gc('cand',()=>new THREE.CylinderGeometry(0.035,0.035,0.18,8)),M(0xfff8e1,0.5));c.position.set(S.ox+4.8+(k%4)*0.4,0.99,S.oz-7+(k>3?0.15:-0.1));scene.add(c);const fl=new THREE.Mesh(gc('flame',()=>new THREE.ConeGeometry(0.025,0.07,6)),new THREE.MeshBasicMaterial({color:0xffb300}));fl.position.set(c.position.x,1.13,c.position.z);fl.visible=k<3;scene.add(fl);cand.push(fl)}
   anim(()=>cand.forEach((fl,k)=>fl.scale.y=1+Math.sin(t*15+k)*0.25));
   spot(5.4,-5.9,'Allumer un lampion (1 $)',()=>{if(money<1)return toast('Il te faut 1 $.');const off=cand.find(c=>!c.visible);if(!off)return toast('Tous les lampions sont allumés.');money-=1;hud();off.visible=true;toast('Tu allumes un lampion et fais un vœu.')});
   f(2,1.6,1,0x4e342e,-5.4,-8.8);for(let k=0;k<7;k++)f(0.12,1.2+k*0.12,0.12,0xd4af37,-6.2+k*0.27,-9.4,1.6,false);
   f(1.4,0.45,0.4,0x4e342e,-5.4,-7.9,0,false);spot(-5.4,-7.2,'Jouer de l\'orgue',()=>{setPose('sit',S.ox-5.4,S.oz-7.9,PI,'piano',[S.ox-5.4,S.oz-6.9],0.45);pose.inst='organ';songMenu('organ')});
   spot(-4.4,9.2,'Sonner les cloches',()=>{[392,330,262,392,330,262].forEach((n,k)=>{tone(n,2.4,k*0.7,'sine',0.12);tone(n*2.01,1.6,k*0.7,'sine',0.04)});toast('Ding, dong! Les cloches sonnent sur toute la ville.')});
   const pr=person(0x111111,0x111111,SKINS[0],0xd8d8d8,false,{top:'long',plain:true});pr.position.set(S.ox,0.4,S.oz-8.4);
   for(const [x,z,fe] of [[-3.4,-1.1,true],[3.4,0.8,false],[-3.4,2.7,false]]){const p=person(fe?0x8e5aa8:0x2c3e50,0x263238,SKINS[(x>0?3:1)],0x3b2a1a,fe,{top:fe?'dress':'jacket'});p.position.set(S.ox+x,0.45-0.8*p.userData.hs,S.oz+z);p.rotation.y=PI;p.userData.legs.forEach(l=>l.rotation.x=-PI/2)}}
  buildShops();buildCourt();buildOuest();buildServices();buildIndustrie();buildIndusInteriors();buildZoo();buildZooInteriors();buildChoco();buildMall();buildHotelFloors();buildFantasia();buildSimulator();buildFantasia2();for(const k in insideAnims){try{(insideAnims[k]||[]).forEach(fn=>fn(0))}catch(e){}}
}
const gymFx={bar:null,bag:null};/* ---------- boutique de vêtements & salon de coiffure ---------- */
let plook={fem:false,build:'fit',top:'t',shirt:0xff7a1a,pants:0x34495e,skirt:false,shoe:0x2b2b2b,style:'short',hair:0x3b2a1a,beard:false,hat:false,hatC:0x1b1b1b,shades:false,chain:false,hoops:false,belt:false,bracelet:false,skin:0xe8bf9c,uniform:null};
try{const sv=JSON.parse(localStorage.getItem('pv_look')||'null');if(sv)Object.assign(plook,sv)}catch(e){}
let dressCam=null;
function makePlayer(){const L=plook,p=person(L.shirt,L.pants,L.skin,L.hair,L.fem,{plain:true,build:L.build,top:L.top,style:L.style,beard:L.beard,hat:L.hat,hatC:L.hatC,shades:L.shades,chain:L.chain,shoe:L.shoe,skirt:L.skirt,hoops:L.hoops,belt:L.belt,bracelet:L.bracelet,uniform:L.uniform});p.userData.skinC=new THREE.Color(L.skin);p.rotation.order='YXZ';return p}
function rebuildPlayer(){const old=player,np=makePlayer(),cw=curWhere;np.position.copy(old.position);np.rotation.copy(old.rotation);np.visible=old.visible;
  ['legs','arms'].forEach(k=>old.userData[k].forEach((l,j)=>{const nl=np.userData[k][j];nl.rotation.copy(l.rotation);nl.position.copy(l.position);[...l.children].slice(1).forEach(c=>nl.add(c))}));
  [...old.children].slice(5).forEach(c=>np.add(c));np.userData.rowZ=old.userData.rowZ;scene.remove(old);player=np;
  const ix=indoorPeople.findIndex(q=>q.g===np);if(ix>=0)indoorPeople.splice(ix,1);
  try{localStorage.setItem('pv_look',JSON.stringify(plook))}catch(e){}}
const hx=c=>'#'+c.toString(16).padStart(6,'0');
const CLOTH_C=[0xffffff,0xd9d9d9,0x7a7a7a,0x1b1b1b,0xc62828,0xff7a1a,0xfdd835,0x9ccc65,0x2e7d32,0x26a69a,0x4fc3f7,0x1565c0,0x1d2b4a,0x7e57c2,0xec407a,0xf8bbd0,0x8d6e63,0x5d4037,0xd7ccc8,0x556b2f];
const PANTS_C=[0x34495e,0x1f3a5f,0x5b7fa6,0x1b1b1b,0x7a7a7a,0xd2b48c,0x8d6e63,0x556b2f,0xffffff,0xc62828,0x7e57c2,0xec407a,0x2e7d32,0xfdd835];
const SHOE_C=[0x2b2b2b,0xf2f2f2,0x6b4a33,0x3e2723,0x1f3a5f,0xb3261e,0xfdd835,0x43a047,0xec407a,0x9e9e9e];
const HAIR_C=[['Noir',0x111111],['Brun foncé',0x3b2a1a],['Brun',0x6b4423],['Châtain',0x8a5a2b],['Blond foncé',0xb08850],['Blond',0xe0c070],['Platine',0xf0e6c8],['Roux',0xb5502a],['Auburn',0x7a2e1e],['Gris',0x9e9e9e],['Blanc',0xeeeeee],['Rose',0xf06292],['Bleu',0x3f7fe0],['Vert',0x43a047],['Violet',0x8e44ad],['Turquoise',0x26c6da]];
const SKIN_C=[['Très pâle',0xf6dcc8],['Pâle',0xf0cfb4],['Beige',0xe8bf9c],['Doré',0xd9a77f],['Latino',0xc68e63],['Bronzé',0xa86f48]];
const STYLES=[['bald','Rasé (chauve)'],['buzz','Coupe militaire'],['short','Courte classique'],['slick','Gominée vers l\'arrière'],['sidepart','Raie de côté'],['spiky','En pics'],['mohawk','Mohawk'],['mullet','Mulet (Longueuil)'],['manbun','Chignon homme'],['curly','Bouclée'],['afro','Afro'],['bob','Carré (bob)'],['long','Longue'],['pony','Queue de cheval'],['bun','Chignon haut'],['pigtails','Couettes'],['braids','Tresses']];
const BEARDS=[[false,'Aucune'],['stubble','Barbe de 3 jours'],['full','Barbe complète'],['stache','Moustache'],['goatee','Bouc']];
const TOPS=[['t','T-shirt'],['long','Chandail'],['tank','Camisole'],['hoodie','Coton ouaté'],['jacket','Veston'],['dress','Robe'],['shirtless','Torse nu']];
const HATS=[[false,'Aucun'],['cap','Casquette'],['tuque','Tuque à pompon'],['beanie','Bonnet'],['cowboy','Chapeau de cowboy'],['fedora','Fedora'],['tophat','Haut-de-forme']];
const BUILDS=[['thin','Mince'],['avg','Moyen'],['fit','En forme'],['big','Costaud'],['muscle','Musclé']];
const PRESETS=[['Décontracté',{top:'t',shirt:0xffffff,pants:0x5b7fa6,shoe:0xf2f2f2,hat:false,skirt:false,uniform:null}],['Chic',{top:'jacket',shirt:0x1b1b1b,pants:0x1b1b1b,shoe:0x3e2723,hat:false,skirt:false,uniform:null,chain:false}],['Sportif',{top:'tank',shirt:0xc62828,pants:0x7a7a7a,shoe:0xf2f2f2,hat:'cap',hatC:0xc62828,uniform:null,skirt:false}],['Hiver québécois',{top:'hoodie',shirt:0xc62828,pants:0x1b1b1b,shoe:0x3e2723,hat:'tuque',hatC:0x1565c0,uniform:null,skirt:false}],['Cowboy',{top:'long',shirt:0x8d6e63,pants:0x1f3a5f,shoe:0x6b4a33,hat:'cowboy',hatC:0x6b4a33,uniform:null,skirt:false,belt:true}],['Rappeur',{top:'hoodie',shirt:0x1b1b1b,pants:0x1b1b1b,shoe:0xf2f2f2,hat:'cap',hatC:0x1b1b1b,chain:true,shades:true,uniform:null,skirt:false}],['Soirée',{top:'dress',shirt:0xc62828,shoe:0x1b1b1b,hat:false,uniform:null,hoops:true}],['Gentleman',{top:'jacket',shirt:0x5d4037,pants:0x5d4037,shoe:0x3e2723,hat:'tophat',hatC:0x1b1b1b,uniform:null,skirt:false}],['Policier',{uniform:'police',top:'long',hat:'cap',hatC:0x1d2b4a,skirt:false}],['Serveur',{uniform:'waiter',top:'long',hat:false,skirt:false}]];
const WARD=[['Tenues','tenues'],['Hauts','top'],['Couleur du haut','shirt'],['Bas','pants'],['Souliers','shoe'],['Chapeaux','hat'],['Accessoires','acc'],['Silhouette','body']];
const SALON=[['Coupes','style'],['Couleur','hair'],['Barbe','beard'],['Teint','skin']];
function lookPanel(kind,tab){
  const T=kind==='salon'?SALON:WARD;tab=tab||T[0][1];const L=plook,sc=$('menu').querySelector('.mcard').scrollTop;
  const opt=(a,lbl,on)=>`<button data-a="${a}" class="${on?'on':''}"><b>${lbl}</b>${on?'<span>✓</span>':''}</button>`;
  const sw=(k,c,lbl='')=>`<button data-a="${k}=${c}" class="sw${plook[k]===c?' on':''}" style="background:${hx(c)}" title="${lbl}"></button>`;
  let h='<div class="tabs">'+T.map(([n,k])=>`<button data-a="tab:${k}" class="${k===tab?'on':''}">${n}</button>`).join('')+'</div>';
  const grid=a=>'<div class="gbtns">'+a.join('')+'</div>',sws=a=>'<div class="sws">'+a.join('')+'</div>';
  if(tab==='style')h+=grid(STYLES.map(([k,n])=>opt('style='+k,n,L.style===k)));
  if(tab==='hair')h+=grid(HAIR_C.map(([n,c])=>`<button data-a="hair=${c}" class="${L.hair===c?'on':''}"><b><i class="dot" style="background:${hx(c)}"></i>${n}</b></button>`));
  if(tab==='beard')h+=grid(BEARDS.map(([k,n])=>opt('beard='+k,n,L.beard===k||(L.beard===true&&k==='full'))));
  if(tab==='skin')h+=grid(SKIN_C.map(([n,c])=>`<button data-a="skin=${c}" class="${L.skin===c?'on':''}"><b><i class="dot" style="background:${hx(c)}"></i>${n}</b></button>`));
  if(tab==='tenues')h+=grid(PRESETS.map(([n],i)=>opt('preset='+i,n,false)));
  if(tab==='top')h+=grid(TOPS.map(([k,n])=>opt('top='+k,n,L.top===k&&!L.uniform)));
  if(tab==='shirt')h+=sws(CLOTH_C.map(c=>sw('shirt',c)));
  if(tab==='pants')h+=grid([opt('skirt=false','Pantalon',!L.skirt),opt('skirt=true','Jupe',L.skirt)])+sws(PANTS_C.map(c=>sw('pants',c)));
  if(tab==='shoe')h+=sws(SHOE_C.map(c=>sw('shoe',c)));
  if(tab==='hat')h+=grid(HATS.map(([k,n])=>opt('hat='+k,n,L.hat===k||(L.hat===true&&k==='cap'))))+'<small>Couleur du chapeau</small>'+sws(CLOTH_C.map(c=>sw('hatC',c)));
  if(tab==='acc')h+=grid([opt('shades=!','Lunettes de soleil',L.shades),opt('chain=!','Chaîne en or',L.chain),opt('hoops=!','Boucles d\'oreilles',L.hoops),opt('bracelet=!','Bracelet',L.bracelet),opt('belt=!','Ceinture',L.belt)]);
  if(tab==='body')h+=grid([opt('fem=false','Homme',!L.fem),opt('fem=true','Femme',L.fem)])+grid(BUILDS.map(([k,n])=>opt('build='+k,n,L.build===k)));
  $('menu').classList.add('dress');panel(kind==='salon'?'Salon de coiffure':'Boutique de vêtements',h,a=>{
    if(a.startsWith('tab:'))return lookPanel(kind,a.slice(4));
    let [k,v]=a.split('=');
    if(k==='preset'){Object.assign(plook,PRESETS[+v][1]);toast('Tenue : '+PRESETS[+v][0])}
    else{v=v==='!'?!plook[k]:v==='false'?false:v==='true'?true:/^\d+$/.test(v)?+v:v;plook[k]=v;if(['top','shirt','pants','skirt'].includes(k))plook.uniform=null}
    rebuildPlayer();kaching();lookPanel(kind,tab)});
  $('menu').querySelector('.mcard').scrollTop=sc;
}
function openLook(kind,tab){if(driving)return;const b=B[inside];if(pose)standUp();const x=b.ox+4.5,z=0.5;player.position.set(x,0,z);player.rotation.y=face=PI/2;dressCam={d:4.4,h:1.3,ly:-0.1};lookPanel(kind,tab);menuPos=[x,z]}
function buildShops(){
  const i0=B.length;B.push({n:'Boutique Style Beauce',k:'linge'},{n:'Salon Coupe Chic',k:'coiffure'});const [IC,IH]=[i0,i0+1];
  placeBld(IC,-15,-70,PI/2,12,10,(g,w,d)=>{const P={parent:g};box(w,5,d,0,0,0,0,{...P,mat:TM(T.paint(0xf3e5f5),'pwshop')});box(w+0.4,0.4,d+0.4,0x6a1b9a,0,5,0,P);
    box(w-2,3,0.08,0,0,0.5,d/2+0.02,{...P,mat:glassMat});box(1.8,2.8,0.1,0x4a148c,0,0,d/2+0.08,P);
    for(const x of [-3.5,3.5]){const mq=person(0xec407a,0x1b1b1b,0xf2f2f2,0xf2f2f2,x<0,{plain:true,style:'bald',top:x<0?'dress':'jacket'});mq.position.set(0,0,0);g.add(mq);mq.position.set(x,0,d/2-0.6)}
    const l=label('BOUTIQUE STYLE','#6a1b9a','#ffffff',5.5,0.9,g);l.position.set(0,4.2,d/2+0.06)});
  placeBld(IH,15,-68,-PI/2,10,9,(g,w,d)=>{const P={parent:g};box(w,4.6,d,0,0,0,0,{...P,mat:TM(T.paint(0xe0f7fa),'pwsal')});box(w+0.4,0.4,d+0.4,0x00838f,0,4.6,0,P);
    box(w-2,2.6,0.08,0,0,0.6,d/2+0.02,{...P,mat:glassMat});box(1.8,2.7,0.1,0x006064,0,0,d/2+0.08,P);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.15,1.2,16),new THREE.MeshStandardMaterial({map:T.stripes?T.stripes('#c62828','#ffffff'):null,color:T.stripes?0xffffff:0xc62828,roughness:0.4}));pole.position.set(1.6,1.8,d/2+0.25);g.add(pole);
    const l=label('SALON COUPE CHIC','#00838f','#ffffff',5,0.9,g);l.position.set(0,3.8,d/2+0.06)});
  /* ===== intérieur boutique ===== */
  {const S=shell(IC,20,14,0xfaf3fb,TM(T.wood(0xd7b98e),'shopf',{roughness:0.5}),3.2);const {f,spot,npc,anim}=S,ox=S.ox,oz=S.oz;
   f(4,1.05,0.8,0xf5f5f5,6.5,-4.8);f(4.2,0.06,1,0x6a1b9a,6.5,-4.8,1.05,false);npc(6.5,-5.8,0,{top:'jacket'},true,0x6a1b9a,0x1b1b1b);
   spot(6.5,-3.6,'Caisse : tenues complètes',()=>openLook('ward','tenues'),1.3);
   const rack=(x,z,cols,long)=>{f(0.05,1.6,0.05,0x9e9e9e,x-1.1,z,0,false);f(0.05,1.6,0.05,0x9e9e9e,x+1.1,z,0,false);f(2.3,0.04,0.04,0xbdbdbd,x,z,1.55,false);for(let k=0;k<9;k++){const c=cols[k%cols.length];f(0.06,long?1.1:0.7,0.5,c,x-0.95+k*0.24,z,long?0.42:0.82,false);f(0.06,0.25,0.1,0x9e9e9e,x-0.95+k*0.24,z,long?1.5:1.48,false,{shadow:false})}};
   rack(-6,-3,[0xc62828,0x1565c0,0xffffff,0x2e7d32,0xfdd835]);spot(-6,-1.8,'Rayon t-shirts et chandails',()=>openLook('ward','top'),1.2);
   rack(-6,1,[0xec407a,0x7e57c2,0x1b1b1b,0xf8bbd0],true);spot(-6,2.2,'Rayon robes et jupes',()=>openLook('ward','pants'),1.2);
   rack(-1.5,-3,[0x1b1b1b,0x5d4037,0x7a7a7a,0x1d2b4a],true);spot(-1.5,-1.8,'Rayon vestons et couleurs',()=>openLook('ward','shirt'),1.2);
   for(let k=0;k<4;k++){f(2.2,0.04,0.5,0xffffff,2.5,-6.7,0.4+k*0.6,false);for(let j=0;j<5;j++)f(0.28,0.12,0.3,SHOE_C[(j+k*3)%SHOE_C.length],1.7+j*0.4,-6.7,0.48+k*0.6,false,{shadow:false})}
   spot(2.5,-5.4,'Rayon souliers',()=>openLook('ward','shoe'),1.2);
   for(let k=0;k<3;k++)for(let j=0;j<4;j++){const ht=new THREE.Mesh(gc('hatd',()=>new THREE.SphereGeometry(0.15,12,8,0,PI*2,0,PI/2)),M(CLOTH_C[(k*4+j*3)%CLOTH_C.length],0.6));ht.position.set(ox-9.6,0.9+k*0.6,oz-4.5+j*0.55);scene.add(ht)}f(0.3,0.04,2.4,0xffffff,-9.7,-3.7,0.85,false);f(0.3,0.04,2.4,0xffffff,-9.7,-3.7,1.45,false);f(0.3,0.04,2.4,0xffffff,-9.7,-3.7,2.05,false);
   spot(-8.6,-3.7,'Rayon chapeaux',()=>openLook('ward','hat'),1.2);
   f(1.6,1,0.6,0x212121,-9.2,2.6);{const g2=new THREE.Mesh(new THREE.BoxGeometry(1.4,0.3,0.5),glassMat);g2.position.set(ox-9.2,1.15,oz+2.6);scene.add(g2);for(let k=0;k<4;k++){const j=new THREE.Mesh(gc('jw',()=>new THREE.TorusGeometry(0.06,0.012,6,14)),M(0xd4af37,0.3,0.9));j.position.set(ox-9.7+k*0.33,1.05,oz+2.6);scene.add(j)}}
   spot(-8.2,2.6,'Bijoux et accessoires',()=>openLook('ward','acc'),1.2);
   for(const z of [-1,2]){f(1.6,2.4,0.2,0x6a1b9a,9.5,z,0);f(0.04,2.6,1.4,0,9.85,z+0.9,0,true,{mat:glassMat})}
   f(0.1,2.4,1.6,0xd81b60,8.4,4.6,0.05);{const cur=new THREE.Mesh(new THREE.BoxGeometry(0.05,2.2,1.5),M(0xad1457,0.9));cur.position.set(ox+7.2,1.25,oz+4.6);scene.add(cur);f(1.3,0.06,0.06,0xbdbdbd,7.8,4.6,2.45,false)}
   spot(8.3,4.2,'Cabine d\'essayage : changer de look',()=>openLook('ward','tenues'),1.2);
   spot(9,0.2,'Se regarder dans le miroir',()=>openLook('ward','body'),1.1);
   for(const [x,z,fe,c] of [[2,1.5,true,0xec407a],[-3.5,4,false,0x26a69a],[3.5,3.5,false,0x1b1b1b]]){const mq=person(c,0x1b1b1b,0xf2f2f2,0xf2f2f2,fe,{plain:true,style:'bald',top:fe?'dress':'jacket'});mq.position.set(ox+x,0.15,oz+z);mq.rotation.y=PI/4;f(0.6,0.15,0.6,0xeeeeee,x,z,0,true)}
   const sh1=npc(-4,-0.6,PI/2,{top:'long'},true,0x7e57c2);const sh2=npc(0.5,4.8,PI,{top:'t'},false,0x43a047);anim(()=>{sh1.rotation.y=PI/2+Math.sin(t*0.6)*0.6;sh2.userData.arms[0].rotation.x=-0.6+Math.sin(t*1.5)*0.2})}
  /* ===== intérieur salon de coiffure ===== */
  {const S=shell(IH,16,12,0xf1fbfc,checker('#f5f5f5','#1b1b1b'),3);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
   const chairs=[-4.5,-1.5,1.5];
   for(const x of chairs){f(1.4,1.8,0.06,0,x,-5.85,0.9,false,{mat:glassMat});f(1.6,0.08,0.4,0xffffff,x,-5.7,0.85,false);f(1.6,0.9,0.4,0x37474f,x,-5.7,0);
     const base=new THREE.Mesh(gc('bchb',()=>new THREE.CylinderGeometry(0.3,0.35,0.1,16)),chrome);base.position.set(ox+x,0.05,oz-4.3);scene.add(base);const st=new THREE.Mesh(gc('bchs',()=>new THREE.CylinderGeometry(0.06,0.06,0.4,8)),chrome);st.position.set(ox+x,0.25,oz-4.3);scene.add(st);
     f(0.7,0.15,0.6,0x111111,x,-4.3,0.45,false);f(0.7,0.7,0.12,0x111111,x,-3.98,0.6,false);f(0.3,0.25,0.06,0x111111,x,-3.94,1.35,false)}
   const hc=(x,label)=>spot(x,-3.3,label,()=>{setPose('sit',ox+x,oz-4.3,PI,'chair',[ox+x,oz-3.2],0.55);dressCam={d:1.5,h:1.65,ly:1.2};lookPanel('salon','style')},1.1);
   hc(-1.5,'S\'asseoir : nouvelle coupe');hc(1.5,'S\'asseoir : couleur et barbe');
   {const cl=npc(-4.5,-4.3,PI,{},true,0x90a4ae);cl.position.y=0.55-0.8*cl.userData.hs;cl.userData.legs.forEach(l=>l.rotation.x=-PI/2);const cape=new THREE.Mesh(new THREE.ConeGeometry(0.42,0.9,16,1,true),M(0x00838f,0.8));cape.position.set(ox-4.5,0.95,oz-4.3);scene.add(cape);
    const hd2=npc(-3.6,-4.6,PI/2+0.4,{top:'t'},true,0x00838f,0x1b1b1b);const sc=new THREE.Mesh(gc('scis',()=>new THREE.BoxGeometry(0.02,0.02,0.14)),chrome);sc.position.set(0,-0.64,0.08);hd2.userData.arms[1].add(sc);anim(()=>{hd2.userData.arms[1].rotation.x=-1.4+Math.sin(t*9)*0.12;hd2.userData.arms[0].rotation.x=-1.1+Math.sin(t*2)*0.1})}
   {const b2=npc(0,-3.6,PI*0.85,{top:'long'},false,0x37474f,0x1b1b1b);anim(()=>{b2.userData.arms[1].rotation.x=-0.9+Math.sin(t*3)*0.3})}
   for(const x of [4.5,6.2]){f(1.2,0.9,0.7,0x263238,x,-5.6);const bw=new THREE.Mesh(gc('bowl',()=>new THREE.SphereGeometry(0.3,16,8,0,PI*2,PI/2,PI/2)),M(0x111111,0.3));bw.position.set(ox+x,1.15,oz-5.6);scene.add(bw);f(0.6,0.5,0.7,0x111111,x,-4.4,0.2)}
   spot(5.3,-3.6,'Lavage de cheveux (2 $)',()=>{if(money<2)return toast('Il te faut 2 $.');money-=2;hud();kaching();setPose('sit',ox+4.5,oz-4.4,PI,'chair',[ox+4.5,oz-3.4],0.5);sizzle();toast('Ahhh… un bon shampoing!')},1.1);
   for(let k=0;k<3;k++){const dr=new THREE.Mesh(gc('dryer',()=>new THREE.SphereGeometry(0.32,16,10,0,PI*2,0,PI*0.6)),M(0xf06292,0.4));dr.position.set(ox+6.8,1.45,oz-0.5+k*1.4);dr.rotation.z=0.5;scene.add(dr);f(0.12,1.2,0.12,0xbdbdbd,7.3,-0.5+k*1.4,0,false);seat(6.9,-0.5+k*1.4,-PI/2,0.5,[5.9,-0.5+k*1.4],'S\'asseoir sous le séchoir')}
   {const w1=npc(6.9,0.9,-PI/2,{top:'long'},true,0xba68c8);w1.position.y=0.5-0.8*w1.userData.hs;w1.userData.legs.forEach(l=>l.rotation.x=-PI/2)}
   for(let k=0;k<3;k++)f(0.9,0.45,0.7,0xd81b60,-7.3,1+k*1.1);for(const z of [1,3.2]){const wt=npc(-7.2,z,PI/2,{},z>2,0x5c6bc0);wt.position.y=0.45-0.8*wt.userData.hs;wt.userData.legs.forEach(l=>l.rotation.x=-PI/2)}
   f(0.8,0.45,0.8,0x8d6e63,-6.6,2.1);f(0.4,0.03,0.3,0xffffff,-6.6,2.1,0.46,false);
   f(3,2,0.3,0xffffff,-5,5.6-0.2);for(let k=0;k<12;k++){const bt=new THREE.Mesh(gc('prod',()=>new THREE.CylinderGeometry(0.06,0.06,0.25,10)),M([0xf06292,0x4fc3f7,0xffd54f,0x81c784][k%4],0.3));bt.position.set(ox-6.2+(k%6)*0.48,0.8+Math.floor(k/6)*0.6,oz+5.2);scene.add(bt)}
   f(1.8,1,0.6,0xffffff,4.5,3.6);npc(4.5,4.5,PI,{top:'t'},false,0x00838f,0x1b1b1b);spot(4.5,2.6,'Comptoir : produits capillaires',()=>openMenu('salonp'),1.2)}
}
/* ---------- terrain de basket ---------- */
const BB={cx:42,cz:-78,L:26,W:14,rimY:3.05,rimR:0.23,R:0.12};BB.hoops=[{x:BB.cx-BB.L/2+1.6,dir:1},{x:BB.cx+BB.L/2-1.6,dir:-1}];
const bb={on:false,ball:null,held:false,v:new THREE.Vector3(),made:0,shots:0,streak:0,jumpT:-9,shotFrom:0,scored:false,freeT:0,dunk:null,nets:[],npcBalls:[]};
function buildCourt(){
  const cw=curWhere;curWhere=-1;const {cx,cz,L,W}=BB;
  box(L+4,0.04,W+4,0,cx,0,cz,{mat:TM(T.asphalt(),'asph'),ts:4,shadow:false});
  box(L,0.045,W,0x1e6fa8,cx,0,cz,{shadow:false});
  const ln=(w,d,x,z)=>box(w,0.05,d,0xffffff,x,0,z,{shadow:false});
  ln(L,0.08,cx,cz-W/2);ln(L,0.08,cx,cz+W/2);ln(0.08,W,cx-L/2,cz);ln(0.08,W,cx+L/2,cz);ln(0.08,W,cx,cz);
  const ring=(r,x,z,a0,al,c=0xffffff)=>{const m=new THREE.Mesh(new THREE.RingGeometry(r-0.05,r+0.05,48,1,a0,al),new THREE.MeshStandardMaterial({color:c,roughness:0.8}));m.rotation.x=-PI/2;m.position.set(x,0.052,z);m.receiveShadow=true;scene.add(m)};
  ring(1.8,cx,cz,0,PI*2);
  for(const h of BB.hoops){const ex=cx+(h.dir>0?-L/2:L/2);box(5.8,0.048,4.9,0xd84315,ex+h.dir*2.9,0,cz,{shadow:false});ln(0.08,4.9,ex+h.dir*5.8,cz);ring(1.8,ex+h.dir*5.8,cz,h.dir>0?-PI/2:PI/2,PI);
    ring(6.75,h.x,cz,h.dir>0?-PI/2+0.25:PI/2+0.25,PI-0.5);for(const s of [-1,1])ln(1.5,0.08,ex+h.dir*0.75,cz+s*6.6);
    const px=h.x-h.dir*1.6;const pole=new THREE.Mesh(gc('bbpole',()=>new THREE.CylinderGeometry(0.1,0.12,3.4,12)),M(0x37474f,0.4,0.6));pole.position.set(px-h.dir*0.3,1.7,cz);pole.castShadow=true;scene.add(pole);colliders.push({x0:px-h.dir*0.3-0.15,x1:px-h.dir*0.3+0.15,z0:cz-0.15,z1:cz+0.15});
    box(1.2,0.1,0.1,0x37474f,px+h.dir*0.3,3.3,cz,{shadow:false});
    const bd=new THREE.Mesh(new THREE.BoxGeometry(0.05,1.05,1.8),new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.3,transparent:true,opacity:0.85}));bd.position.set(h.x-h.dir*0.38,3.4,cz);scene.add(bd);h.bx=h.x-h.dir*0.38;
    const sq=new THREE.Mesh(new THREE.PlaneGeometry(0.59,0.45),M(0xd32f2f,0.6));sq.position.set(h.x-h.dir*0.35,3.3,cz);sq.rotation.y=h.dir*PI/2;scene.add(sq);
    const rim=new THREE.Mesh(gc('rim',()=>new THREE.TorusGeometry(BB.rimR,0.018,8,28)),M(0xff6d00,0.4,0.5));rim.rotation.x=PI/2;rim.position.set(h.x,BB.rimY,cz);scene.add(rim);
    const net=new THREE.Mesh(gc('net',()=>new THREE.CylinderGeometry(BB.rimR,0.14,0.42,14,3,true)),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true}));net.position.set(h.x,BB.rimY-0.21,cz);scene.add(net);bb.nets.push(net);h.net=net}
  for(const s of [-1,1])for(const x of [-8,0,8]){box(0.08,3,0.08,0x9e9e9e,cx+x,0,cz+s*(W/2+2),{shadow:false})}
  for(const s of [-1,1]){const f=new THREE.Mesh(new THREE.PlaneGeometry(L+4,3),new THREE.MeshBasicMaterial({color:0x777777,wireframe:true,transparent:true,opacity:0.35}));f.position.set(cx,1.5,cz+s*(W/2+2));scene.add(f)}
  box(4,0.45,0.6,0x8d6e63,cx-4,0,cz+W/2+1.2,{col:true});box(4,0.45,0.6,0x8d6e63,cx+4,0,cz+W/2+1.2,{col:true});
  for(let k=0;k<4;k++)spots.push({x:cx-5.5+k*1,z:cz+W/2+0.6,r:0.6,where:-1,label:'S\'asseoir sur le banc',act:()=>setPose('sit',cx-5.5+k*1,cz+W/2+1.2,PI,'bench',[cx-5.5+k*1,cz+W/2+0.2],0.45)});
  box(1.4,0.9,0.5,0xff6d00,cx,0,cz+W/2+1.3);spawnLoose();
  spots.push({x:cx,z:cz+W/2+0.4,r:1.6,where:-1,label:'Jouer au basket',act:startBB});
  const l=label('TERRAIN DE BASKET','#e65100','#ffffff',5,0.8);l.position.set(cx,3.4,cz+W/2+2.05);l.rotation.y=PI;
  for(const s of [-1,1]){const lp=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.1,7,8),M(0x455a64,0.5));lp.position.set(cx+s*(L/2+1.5),3.5,cz-W/2-1.5);scene.add(lp)}
  /* joueurs NPC sur le panier de droite */
  const hr=BB.hoops[0];for(const [dx,dz,c] of [[4.5,-2,0xc62828],[3,3.2,0xfdd835]]){const p=person(c,0x1b1b1b,SKINS[(dx<4?2:4)],0x111111,false,{top:'tank',plain:true,build:'fit'});p.position.set(hr.x+dx,0,cz+dz);p.rotation.y=Math.atan2(hr.x-p.position.x,cz-p.position.z);const ne={g:p,mode:'bball',hx:hr.x};npcs.push(ne);
    const b=new THREE.Mesh(gc('bbball',()=>new THREE.SphereGeometry(BB.R,16,12)),bbMat());scene.add(b);bb.npcBalls.push({p,b,t0:Math.random()*3,from:p.position.clone(),hx:hr.x,ne})}
  for(const [x,fe] of [[-3,true],[3.5,false]]){const p=person(fe?0x7e57c2:0x26a69a,0x34495e,SKINS[fe?1:3],0x3b2a1a,fe,{});p.position.set(cx+x,0.45-0.8*p.userData.hs,cz+W/2+1.2);p.rotation.y=PI;p.userData.legs.forEach(l=>l.rotation.x=-PI/2)}
  curWhere=cw;
}
let BBMAT=null;function bbMat(){if(BBMAT)return BBMAT;const cv=document.createElement('canvas');cv.width=128;cv.height=64;const g=cv.getContext('2d');g.fillStyle='#e8661a';g.fillRect(0,0,128,64);g.strokeStyle='#2a1208';g.lineWidth=3;g.beginPath();g.moveTo(0,32);g.lineTo(128,32);g.moveTo(32,0);g.lineTo(32,64);g.moveTo(96,0);g.lineTo(96,64);g.stroke();g.beginPath();g.arc(64,32,26,0,PI*2);g.stroke();const tx=new THREE.CanvasTexture(cv);tx.encoding=THREE.sRGBEncoding;BBMAT=new THREE.MeshStandardMaterial({map:tx,roughness:0.75});return BBMAT}
function startBB(){if(bb.on)return;endEmote();bb.on=true;bb.made=bb.shots=bb.streak=0;bb.ball=new THREE.Mesh(gc('bbball',()=>new THREE.SphereGeometry(BB.R,16,12)),bbMat());bb.ball.castShadow=true;scene.add(bb.ball);bb.held=true;$('gbar').hidden=false;hud();toast('Approche-toi d\'un panier et lance! Plus près = smash!')}
function endBB(){if(!bb.on)return;bb.on=false;scene.remove(bb.ball);bb.ball=null;bb.dunk=null;player.position.y=0;$('gbar').hidden=true;$('gzone')&&($('gzone').style.display='none');const {arms}=player.userData;arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);hud();toast('Partie terminée : '+bb.made+' paniers sur '+bb.shots)}
function bbHoop(){const p=player.position;let best=BB.hoops[0];for(const h of BB.hoops)if(Math.abs(p.x-h.x)<Math.abs(p.x-best.x))best=h;return best}
function bbIdeal(d){return Math.min(0.92,0.32+d*0.065)}
function bbShoot(){if(!bb.on||!bb.held||bb.dunk)return;const h=bbHoop(),p=player.position,dx=h.x-p.x,dz=BB.cz-p.z,d=Math.hypot(dx,dz);
  player.rotation.y=face=Math.atan2(dx,dz);
  if(d<1.7){bb.dunk={h,t0:t,from:p.clone()};bb.held=false;bb.shots++;return}
  const pw=0.5-0.5*Math.cos(t*2.6),err=pw-bbIdeal(d);
  const sx=p.x+Math.sin(face)*0.3,sz=p.z+Math.cos(face)*0.3,sy=2.3,ang=(52+Math.min(8,d))*PI/180;
  const hd=Math.hypot(h.x-sx,BB.cz-sz),hy=BB.rimY-sy,v=Math.sqrt(9.8*hd*hd/(2*Math.cos(ang)**2*(hd*Math.tan(ang)-hy)));
  const vs=v*(1+err*0.32),aimErr=(Math.random()-0.5)*0.04*(1+Math.abs(err)*6),a2=Math.atan2(h.x-sx,BB.cz-sz)+aimErr;
  bb.ball.position.set(sx,sy,sz);bb.v.set(Math.sin(a2)*Math.cos(ang)*vs,Math.sin(ang)*vs,Math.cos(a2)*Math.cos(ang)*vs);
  bb.held=false;bb.shots++;bb.jumpT=t;bb.shotFrom=d;bb.scored=false;bb.freeT=t;bb.target=h;hud()}
function bbScore(h,dunk){bb.scored=true;bb.made++;bb.streak++;const three=!dunk&&bb.shotFrom>6.75,gain=dunk?2:three?2:1;money+=gain;hud();kaching();h.net.userData.sw=t;
  toast((dunk?'SMASH!':three?'Panier à 3 points!':'Panier!')+' +'+gain+' $'+(bb.streak>=3?' · '+bb.streak+' de suite, en feu! 🔥':''));
  if(bb.streak===5){money+=5;hud();toast('5 paniers de suite! Bonus +5 $')}}
function updateBB(dt){
  for(const n of bb.npcBalls){const k=((t+n.t0)%3.2)/3.2,p=n.p,b=n.b;if(n.ne.hit||n.ne.shove){b.visible=false;continue}b.visible=true;if(k<0.05){n.from.set(p.position.x,0,p.position.z);p.rotation.y=Math.atan2(n.hx-p.position.x,BB.cz-p.position.z)}const from=n.from;
    if(k<0.55){const q=k/0.55;b.position.set(from.x+Math.sin(p.rotation.y)*0.35+0.15,0.15+Math.abs(Math.sin(q*PI*6))*0.85,from.z+Math.cos(p.rotation.y)*0.35);p.userData.arms[1].rotation.x=-0.5;p.position.y=0}
    else{const q=(k-0.55)/0.45,j=q<0.25?Math.sin(q/0.25*PI)*0.4:0;p.position.y=j;p.userData.arms.forEach(a=>a.rotation.x=q<0.25?-2.8:-0.3);
      const s=new THREE.Vector3(from.x,2.4,from.z),e=new THREE.Vector3(n.hx,BB.rimY,BB.cz);b.position.lerpVectors(s,e,Math.min(1,q*1.6));b.position.y+=Math.sin(Math.min(1,q*1.6)*PI)*2.2;if(q*1.6>1){b.position.y=BB.rimY-(q*1.6-1)*5}}}
  for(const h of BB.hoops){const sw=t-(h.net.userData.sw||-9);h.net.scale.y=sw<0.5?1+Math.sin(sw*PI*2)*0.35*(1-sw*2):1;h.net.position.y=BB.rimY-0.21*h.net.scale.y}
  if(!bb.on)return;
  const p=player.position,{arms}=player.userData;
  if(driving||boating||inside>=0||Math.abs(p.x-BB.cx)>BB.L/2+6||Math.abs(p.z-BB.cz)>BB.W/2+5){endBB();return}
  const b=bb.ball;
  if(bb.dunk){const D=bb.dunk,k=(t-D.t0)/0.9,h=D.h,tx=h.x-h.dir*0.55;
    if(k<0.5){const q=k/0.5;p.x=D.from.x+(tx-D.from.x)*q;p.z=D.from.z+(BB.cz-D.from.z)*q;p.y=Math.sin(q*PI/2)*1.55;arms.forEach(a=>a.rotation.set(-2.9,0,0));b.position.set(p.x+Math.sin(face)*0.35,p.y+2.35,p.z+Math.cos(face)*0.35)}
    else if(k<1.2){p.y=1.55-Math.max(0,k-0.8)*3;b.position.set(h.x,BB.rimY-(k-0.5)*4,BB.cz);if(!D.done){D.done=1;bb.shotFrom=0;bbScore(h,true);shake=0.15}}
    else{p.y=0;bb.dunk=null;bb.held=true}
    return}
  if(bb.held){const mv=Math.hypot(jx,jy)>0.12||keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD;const fx=Math.sin(player.rotation.y),fz=Math.cos(player.rotation.y);
    const js=t-bb.jumpT;p.y=0;
    if(mv){b.position.set(p.x+fx*0.35-fz*0.25,0.13+Math.abs(Math.sin(t*(running?10:7)))*0.85,p.z+fz*0.35+fx*0.25);arms[1].rotation.set(-0.5-Math.abs(Math.sin(t*(running?10:7)))*0.3,0,0.08)}
    else{b.position.set(p.x+fx*0.38,1.15,p.z+fz*0.38);arms.forEach((a,i)=>a.rotation.set(-1.1,0,i?0.3:-0.3))}
    const h=bbHoop(),d=Math.hypot(h.x-p.x,BB.cz-p.z),id=bbIdeal(d),pw=0.5-0.5*Math.cos(t*2.6);$('gfill').style.width=(pw*100).toFixed(0)+'%';
    let z=$('gzone');if(!z){z=document.createElement('div');z.id='gzone';z.style.cssText='position:absolute;top:0;bottom:0;background:rgba(76,175,80,.55);border-left:2px solid #fff;border-right:2px solid #fff';$('gbar').appendChild(z)}
    z.style.display=d<1.7?'none':'block';z.style.left=((id-0.07)*100)+'%';z.style.width='14%';$('gbar').hidden=false;
    return}
  $('gbar').hidden=true;
  const js=t-bb.jumpT;p.y=js<0.45?Math.sin(js/0.45*PI)*0.35:0;if(js<0.5)arms.forEach(a=>a.rotation.set(-2.9+js*2,0,0));
  const n=6,hs=dt/n,R=BB.R;
  for(let s=0;s<n;s++){bb.v.y-=9.8*hs;b.position.addScaledVector(bb.v,hs);const P=b.position;
    if(P.y<R){P.y=R;if(bb.v.y<-0.5)noise(0.05,180,Math.min(0.5,-bb.v.y*0.08));bb.v.y=-bb.v.y*0.72;bb.v.x*=0.9;bb.v.z*=0.9;if(Math.abs(bb.v.y)<0.4)bb.v.y=0}
    for(const h of BB.hoops){
      const rx=P.x-h.x,rz=P.z-BB.cz,rd=Math.hypot(rx,rz),ry=P.y-BB.rimY;
      const cx2=rd>1e-4?rx/rd*BB.rimR:BB.rimR,cz2=rd>1e-4?rz/rd*BB.rimR:0,dx=rx-cx2,dz=rz-cz2,dist=Math.hypot(dx,ry,dz);
      if(dist<R+0.02){const nx=dx/dist,ny=ry/dist,nz=dz/dist,vn=bb.v.x*nx+bb.v.y*ny+bb.v.z*nz;if(vn<0){bb.v.x-=1.6*vn*nx;bb.v.y-=1.6*vn*ny;bb.v.z-=1.6*vn*nz;if(vn<-1)tone(320,0.08,0,'square',0.04)}const pen=R+0.02-dist;P.x+=nx*pen;P.y+=ny*pen;P.z+=nz*pen}
      if(Math.abs(P.x-h.bx)<R+0.03&&P.y>BB.rimY-0.18&&P.y<BB.rimY+0.9&&Math.abs(P.z-BB.cz)<0.9){const side=Math.sign(h.x-h.bx);if((P.x-h.bx)*side<R+0.03&&bb.v.x*side<0){bb.v.x=-bb.v.x*0.6;P.x=h.bx+side*(R+0.03);noise(0.06,500,0.3)}}
      if(!bb.scored&&bb.v.y<0&&ry<0&&ry>-0.12&&rd<BB.rimR-0.06&&P.y-bb.v.y*hs>=BB.rimY-0.001)bbScore(h,false)}}
  if(!bb.scored&&b.position.y<0.5&&t-bb.freeT>0.6&&bb.streak&&!bb.missed){bb.streak=0}
  const dd=Math.hypot(b.position.x-p.x,b.position.z-p.z);
  if((dd<0.9&&b.position.y<1.8&&t-bb.freeT>0.5)||t-bb.freeT>5){if(!bb.scored)bb.streak=0;bb.held=true;if(dd>=0.9)toast('Le ballon te revient.')}
}
/* ---------- ballons qui traînent : ramasser, transporter, lancer ---------- */
const looseBalls=[];let carry=null,throwT=-9,lastBallMsg=0,lastOut=new THREE.Vector3();
const BALLK={basket:{r:0.12,e:0.75,drag:0.05,g:9.8},soccer:{r:0.11,e:0.6,drag:0.08,g:9.8},beach:{r:0.26,e:0.55,drag:0.9,g:6},pumpkin:{r:0.28,e:0.25,drag:0.06,g:9.8}};
let SOCM=null,BEACHM=null;
function socMat(){if(SOCM)return SOCM;const cv=document.createElement('canvas');cv.width=128;cv.height=64;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,128,64);g.fillStyle='#111';for(let i=0;i<10;i++){const x=(i%5)*26+(i>4?13:0),y=i>4?44:16;g.beginPath();for(let k=0;k<5;k++){const a=k/5*PI*2;g.lineTo(x+Math.cos(a)*7,y+Math.sin(a)*7)}g.fill()}const tx=new THREE.CanvasTexture(cv);tx.encoding=THREE.sRGBEncoding;return SOCM=new THREE.MeshStandardMaterial({map:tx,roughness:0.6})}
function beachMat(){if(BEACHM)return BEACHM;const cv=document.createElement('canvas');cv.width=128;cv.height=16;const g=cv.getContext('2d');['#e53935','#ffffff','#1e88e5','#fdd835','#ffffff','#43a047'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(i*21.4,0,22,16)});const tx=new THREE.CanvasTexture(cv);tx.encoding=THREE.sRGBEncoding;return BEACHM=new THREE.MeshStandardMaterial({map:tx,roughness:0.45})}
function addLoose(kind,x,z,y){const K=BALLK[kind],m=new THREE.Mesh(new THREE.SphereGeometry(K.r,18,14),kind==='basket'?bbMat():kind==='soccer'?socMat():kind==='pumpkin'?M(0xef6c00,0.7):beachMat());if(kind==='pumpkin')m.scale.y=0.82;m.castShadow=true;m.position.set(x,y??K.r,z);scene.add(m);const b={m,kind,K,v:new THREE.Vector3(),hitT:0,hitN:null};looseBalls.push(b);return b}
function spawnLoose(){for(const [k,x,z,y] of [['basket',BB.cx-0.4,BB.cz+BB.W/2+1.3,1.02],['basket',BB.cx,BB.cz+BB.W/2+1.3,1.02],['basket',BB.cx+0.4,BB.cz+BB.W/2+1.3,1.02],['basket',BB.cx+6,BB.cz-3],['soccer',36,-40],['soccer',48,-52],['soccer',-38,-9.5],['beach',30,50],['beach',47,54],['beach',60,48]])addLoose(k,x,z,y)}
function nearLoose(){if(carry||bb.on||inside>=0||driving||boating||swimming)return null;const p=player.position;let best=null;for(const b of looseBalls){const d=Math.hypot(b.m.position.x-p.x,b.m.position.z-p.z);if(d<1.2&&b.m.position.y<1.4&&(!best||d<best.d))best={b,d}}return best}
function pickBall(b){if(eat&&eat.m.parent){eat.m.parent.remove(eat.m);eat=null}endEmote();carry=b;b.v.set(0,0,0);toast(b.kind==='beach'?'Ballon de plage ramassé!':'Ballon ramassé! Lance-le avec le bouton orange.')}
function dropBall(){if(!carry)return;const b=carry;carry=null;{const {arms}=player.userData;arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08)}const p=inside>=0?lastOut:player.position;b.m.position.set(p.x+Math.sin(face)*0.6,0.8,p.z+Math.cos(face)*0.6);b.v.set(Math.sin(face)*1.2,0,Math.cos(face)*1.2)}
function throwBall(){if(!carry)return;const b=carry,p=player.position,fx=Math.sin(face),fz=Math.cos(face);carry=null;throwT=t;
  const s=new THREE.Vector3(p.x+fx*0.4,p.y+1.75,p.z+fz*0.4);b.m.position.copy(s);
  let tgt=null,bd=1e9;for(const n of npcs){if(n.hit)continue;const g=n.g,dx=g.position.x-p.x,dz=g.position.z-p.z,d=Math.hypot(dx,dz);if(d<16&&d>0.6&&(dx*fx+dz*fz)/d>0.82&&Math.abs(g.position.y-p.y)<3&&d<bd){bd=d;tgt=n}}
  const S=b.kind==='beach'?9:19;
  if(tgt){const g=tgt.g,hs=g.userData.hs||1,h=new THREE.Vector3(g.position.x,g.position.y+1.6*hs,g.position.z);if(tgt.mode==='walk'&&tgt.sp){}let T0=Math.hypot(h.x-s.x,h.z-s.z)/S;if(!tgt.hit&&!tgt.shove){h.x+=(tgt._vx||0)*T0;h.z+=(tgt._vz||0)*T0}const dx=h.x-s.x,dz=h.z-s.z,dh=Math.hypot(dx,dz),T=dh/S,gg=b.K.g;b.v.set(dx/T,(h.y-s.y+0.5*gg*T*T)/T,dz/T);
    const sp=b.v.length();if(b.kind==='beach')b.v.multiplyScalar(1.12)}
  else b.v.set(fx*S*0.8,4.2,fz*S*0.8);
  noise(0.06,500,0.2)}
function ballHitNpc(b,n,rel,head,sp){const g=n.g,hd=Math.hypot(rel.x,rel.z)||1,nx=rel.x/hd,nz=rel.z/hd;
  const vn=b.v.x*nx+b.v.z*nz;if(vn>0)return;b.v.x-=(1+0.3)*vn*nx;b.v.z-=(1+0.3)*vn*nz;b.v.x*=0.12;b.v.z*=0.12;b.v.y=head?1.2:0.5;b.hitT=t;b.hitN=n;
  const heavy=b.kind!=='beach',dir=new THREE.Vector3(-nx,0,-nz),pos=b.m.position.clone();
  if(heavy&&((head&&sp>6)||sp>10)){const k=head?1:0.75;n.hit=t;const hv=Math.min(4.2,sp*0.22)*k;g.rotation.order='YXZ';g.rotation.set(0,Math.atan2(-dir.x,-dir.z),0);n.v=new THREE.Vector3(dir.x*hv,head?2.8:2.2,dir.z*hv);n.spin=-((head?7:5)+Math.random()*3);
    impactFx(pos,dir,true);msgB(n.uniform?'Hé! Pas le policier!':head?['En plein visage!','Dans la face!','BONK!','K.O. au ballon!','Direct sur le nez!'][Math.floor(Math.random()*5)]:['Strike!','En plein ventre!','Renversé!'][Math.floor(Math.random()*3)])}
  else if(sp>2.5){const f=heavy?Math.min(7,sp*0.55):1.6;n.shove={vx:dir.x*f,vz:dir.z*f,age:0,fx:g.position.x+nx*3,fz:g.position.z+nz*3};impactFx(pos,dir,false);msgB(head?(heavy?['Aïe! Mon nez!','Ayoye!','Hé! Dans la face!'][Math.floor(Math.random()*3)]:'Pouf! Ha ha!'):(heavy?['Ouch!','Hé, fais attention!','Aïe!'][Math.floor(Math.random()*3)]:'Hé! Ha ha!'))}}
let hitStop=0;const impFx=[];let POWT=null;
function powTex(){if(POWT)return POWT;POWT=['BONK!','POW!','BAM!','PAF!'].map(w=>{const cv=document.createElement('canvas');cv.width=256;cv.height=128;const g=cv.getContext('2d');g.translate(128,64);g.fillStyle='#ffeb3b';g.beginPath();for(let k=0;k<18;k++){const a=k/18*PI*2,r=k%2?40:62;g.lineTo(Math.cos(a)*r*1.8,Math.sin(a)*r)}g.closePath();g.fill();g.lineWidth=5;g.strokeStyle='#d32f2f';g.stroke();g.font='bold 52px Lilita One, Arial Black, sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=8;g.strokeStyle='#fff';g.strokeText(w,0,2);g.fillStyle='#c62828';g.fillText(w,0,2);const tx=new THREE.CanvasTexture(cv);tx.encoding=THREE.sRGBEncoding;return tx});return POWT}
function impactFx(pos,dir,big){
  hitStop=performance.now()+(big?140:60);shake=Math.max(shake,big?0.45:0.18);
  noise(0.18,big?140:220,big?1:0.6);tone(big?90:140,0.18,0,'sine',big?0.35:0.2);if(big)setTimeout(()=>tone(1400,0.25,0,'triangle',0.08),80);}
function dizzyFx(g){const grp=new THREE.Group();for(let k=0;k<4;k++){const s=new THREE.Mesh(gc('star',()=>new THREE.OctahedronGeometry(0.06)),new THREE.MeshBasicMaterial({color:0xffeb3b}));const a=k/4*PI*2;s.position.set(Math.cos(a)*0.25,0,Math.sin(a)*0.25);grp.add(s)}scene.add(grp);impFx.push({o:grp,t0:t,k:'dizzy',g})}
function updateImpFx(dt){for(let i=impFx.length-1;i>=0;i--){const f=impFx[i],a=t-f.t0,o=f.o;let dead=false;
  if(f.k==='pow'){const S2=f.big?1.9:1,s=a<0.1?a/0.1*S2*1.2:a<0.2?S2*(1.2-(a-0.1)*2):S2;o.scale.set(s,s*0.5,1);o.position.y+=dt*0.5;o.material.opacity=a<0.8?1:Math.max(0,1-(a-0.8)*4);dead=a>1.1}
  else if(f.k==='p'){o.userData.v.y-=9.8*dt;o.position.addScaledVector(o.userData.v,dt);o.material.opacity=Math.max(0,1-a*2);dead=a>0.5}
  else if(f.k==='ring'){const s=1+a*14;o.scale.set(s,s,s);o.material.opacity=Math.max(0,1-a*4);dead=a>0.25}
  else if(f.k==='dizzy'){const g=f.g,hs=g.userData.hs||1;o.position.set(g.position.x,g.position.y+(g.rotation.x||g.rotation.z?0.4:1.95*hs),g.position.z);o.rotation.y+=dt*6;dead=a>3.5}
  if(dead){scene.remove(o);if(o.material&&o.material.map&&f.k!=='pow')o.material.dispose&&o.material.dispose();impFx.splice(i,1)}}}

function msgB(s){if(t-lastBallMsg>0.8){lastBallMsg=t;toast(s)}}
function updateLoose(dt){
  const p=player.position;if(inside<0)lastOut.copy(p);
  if(carry){if(driving||boating||pose||bb.on||inside>=0||swimming){dropBall()}else{const fx=Math.sin(face),fz=Math.cos(face),{arms}=player.userData,moving=Math.hypot(mvx,mvz)>0.01;
      if(carry.kind!=='beach'&&moving&&carry.kind==='basket'){carry.m.position.set(p.x+fx*0.35-fz*0.25,p.y+0.13+Math.abs(Math.sin(t*(running?10:7)))*0.85,p.z+fz*0.35+fx*0.25);arms[1].rotation.set(-0.5-Math.abs(Math.sin(t*(running?10:7)))*0.3,0,0.08)}
      else{const fr=carry.K.r+0.22;carry.m.position.set(p.x+fx*fr,p.y+1.1,p.z+fz*fr);if(!emote&&!eat)arms.forEach((a,i)=>a.rotation.set(-1.05,0,i?0.3+carry.K.r:-0.3-carry.K.r))}}}
  else if(t-throwT<0.35){const k=(t-throwT)/0.35,{arms}=player.userData;arms[1].rotation.set(-2.8+k*2.8,0,0.08);arms[0].rotation.set(-1.4+k*1.4,0,-0.08)}
  else if(throwT>0){throwT=-9;const {arms}=player.userData;arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08)}
  if(dt>0)for(const n of npcs){const g=n.g.position;if(n._lp){n._vx=(g.x-n._lp.x)/dt;n._vz=(g.z-n._lp.z)/dt}else n._lp=new THREE.Vector3();n._lp.copy(g)}
  if(inside>=0)return;
  for(const b of looseBalls){if(b===carry)continue;const P=b.m.position,K=b.K,v=b.v;
    const ground=P.y<=K.r+0.02&&Math.abs(v.y)<0.5;
    if(!ground||v.lengthSq()>1e-4){
      const n=Math.min(40,Math.max(4,Math.ceil(v.length()*dt/0.06))),h=dt/n;for(let s=0;s<n;s++){
        v.y-=K.g*h;v.multiplyScalar(Math.exp(-K.drag*h));
        const nx=P.x+v.x*h,nz=P.z+v.z*h;
        if(P.y<2.5&&blocked(nx,P.z,K.r,null)){v.x=-v.x*0.6;noise(0.04,400,Math.min(0.3,Math.abs(v.x)*0.05))}else P.x=nx;
        if(P.y<2.5&&blocked(P.x,nz,K.r,null)){v.z=-v.z*0.6;noise(0.04,400,Math.min(0.3,Math.abs(v.z)*0.05))}else P.z=nz;
        P.y+=v.y*h;
        if(P.z>59.3){const sy=waveY(P.x,P.z)+0.12;if(P.y<sy){v.y+=(sy-P.y)*40*h;v.multiplyScalar(Math.exp(-2.5*h))}}
        else if(P.y<K.r){P.y=K.r;if(v.y<-1.2){const d=Math.hypot(P.x-p.x,P.z-p.z);if(d<25)noise(0.05,b.kind==='beach'?500:180,Math.min(0.45,-v.y*0.06)*(1-d/25))}v.y=-v.y*K.e;if(Math.abs(v.y)<0.6)v.y=0;v.x*=Math.exp(-h*2.2);v.z*=Math.exp(-h*2.2)}
        const spd=v.length();if(spd>2.2)for(const nn of npcs){if(nn.hit||(b.hitN===nn&&t-b.hitT<0.4))continue;const g=nn.g,hs=g.userData.hs||1,rel=new THREE.Vector3(P.x-g.position.x,P.y-g.position.y,P.z-g.position.z);if(Math.abs(rel.x)>1.5||Math.abs(rel.z)>1.5)continue;
          if(rel.y<-K.r||rel.y>1.85*hs+K.r)continue;const head=rel.y>1.4*hs,rad=(head?0.17:0.3)*hs+K.r;if(Math.hypot(rel.x,rel.z)<rad){ballHitNpc(b,nn,rel,head,spd);break}}}
      if(P.y<=K.r+0.02){const sp=Math.hypot(v.x,v.z);if(sp>0){const k=Math.max(0,sp-dt*(b.kind==='beach'?2:2.6))/sp;v.x*=k;v.z*=k}}
      const sp=Math.hypot(v.x,v.z);if(sp>0.01){const ax=new THREE.Vector3(v.z,0,-v.x).normalize();b.m.rotateOnWorldAxis(ax,sp*dt/K.r)}}
    if(!driving&&!boating){const dx=P.x-p.x,dz=P.z-p.z,d=Math.hypot(dx,dz);if(d<0.38+K.r&&P.y<1&&Math.hypot(mvx,mvz)>0.01){const f=(running?7.5:4.5)*(b.kind==='beach'?1.3:1);v.set(mvx*f,b.kind==='beach'?3:1.6,mvz*f);P.x=p.x+dx/(d||1)*(0.4+K.r);P.z=p.z+dz/(d||1)*(0.4+K.r);noise(0.05,b.kind==='beach'?600:250,0.3)}}
    for(const k of cars){const u=k.userData,cs=Math.hypot(u.vx,u.vz);if(cs<1)continue;for(const [cx,cz] of carCircles(k)){const dx=P.x-cx,dz=P.z-cz,d=Math.hypot(dx,dz);if(d<u.rad+K.r&&P.y<1.6){v.set(u.vx*1.3+dx/d*2,2+cs*0.25,u.vz*1.3+dz/d*2);P.x=cx+dx/d*(u.rad+K.r+0.05);P.z=cz+dz/d*(u.rad+K.r+0.05);noise(0.08,220,0.5);break}}}
  }
}
/* ---------- atelier du garage (modifier son auto) ---------- */
let wk=null;
const WK_COL=[0xe74c3c,0xc0392b,0xff7a1a,0xf1c40f,0x27ae60,0x1abc9c,0x2980b9,0x1d2b4a,0x8e44ad,0xff6fa8,0x111111,0x555b61,0xbdc3c7,0xffffff,0x8d6e63,0xd4af37];
const WK_RIM=[['Chrome',0xd9dde2,1,0.2],['Noir mat',0x1b1b1b,0.3,0.7],['Or',0xd4af37,1,0.25],['Blanc',0xf4f4f4,0.4,0.4],['Rouge',0xc62828,0.6,0.3],['Bleu',0x1e88e5,0.6,0.3],['Bronze',0x8d6e3c,0.9,0.35],['Vert lime',0x76ff03,0.5,0.35]];
const WK_GLASS=[['Claires',0xbfe3f5,0.35],['Teintées',0x2a2f35,0.8],['Noires',0x020202,1],['Bleutées',0x2f7fd8,0.6],['Miroir doré',0xd4af37,1]];
const WK_NEON=[['Aucun',null],['Bleu',0x2979ff],['Rose',0xff4081],['Vert',0x00e676],['Violet',0xaa00ff],['Rouge',0xff1744],['Blanc',0xffffff]];
const WK_SPOIL=[['Aucun',0],['Petit aileron',1],['Gros aileron de course',2]];
const WK_SUSP=[['Normale',0],['Abaissée',-0.12],['Très basse',-0.22],['Surélevée (4x4)',0.32]];
function carMods(k){const u=k.userData;if(!u.mods)u.mods={rim:0,glass:0,neon:0,spoil:0,susp:0};return u.mods}
function applyMods(k){const u=k.userData,m=carMods(k);
  if(!u.rimMat){u.rimMat=M(0xd9dde2,0.2,1);u.wheels.forEach(w=>{if(w.children[1])w.children[1].material=u.rimMat;if(w.children[2])w.children[2].material=u.rimMat})}
  const R=WK_RIM[m.rim];u.rimMat.color.set(R[1]);u.rimMat.metalness=R[2];u.rimMat.roughness=R[3];
  if(!u.glass){u.glass=glassMat.clone();k.children.forEach(c=>{if(c.material===glassMat)c.material=u.glass})}const G=WK_GLASS[m.glass];u.glass.color.set(G[1]);u.glass.transparent=G[2]<1;u.glass.opacity=G[2];u.glass.metalness=m.glass===4?1:0.3;u.glass.roughness=m.glass===4?0.1:0.05;u.glass.needsUpdate=true;
  if(u.neonM){k.remove(u.neonM);u.neonM=null}const nc=WK_NEON[m.neon][1];if(nc!=null){const nm=new THREE.Group();const gl=new THREE.Mesh(new THREE.PlaneGeometry(u.W+1.6,u.L+1.4),new THREE.MeshBasicMaterial({color:nc,transparent:true,opacity:0.85,depthWrite:false}));gl.rotation.x=-PI/2;gl.position.y=0.03;nm.add(gl);const tm=new THREE.MeshBasicMaterial({color:nc});for(const sx of [-1,1]){const tb=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.06,u.L*0.8),tm);tb.position.set(sx*(u.W/2-0.05),0.28,0);nm.add(tb)}for(const sz of [-1,1]){const tb=new THREE.Mesh(new THREE.BoxGeometry(u.W*0.8,0.06,0.06),tm);tb.position.set(0,0.28,sz*(u.L/2-0.2));nm.add(tb)}const pl=new THREE.PointLight(nc,2.5,5);pl.position.y=0.3;nm.add(pl);k.add(nm);u.neonM=nm}
  if(u.spoilM){k.remove(u.spoilM);u.spoilM=null}if(m.spoil&&!u.bike){const g=new THREE.Group(),rz=Math.min(...u.top.map(p=>p[0])),ry=Math.max(...u.top.filter(p=>p[0]<rz+0.8).map(p=>p[1]));const big=m.spoil===2;const wing=new THREE.Mesh(new THREE.BoxGeometry(u.W-0.1,0.05,big?0.5:0.32),u.bodyMat);wing.position.set(0,ry+(big?0.42:0.22),rz+0.3);g.add(wing);for(const s of [-1,1]){const st=new THREE.Mesh(new THREE.BoxGeometry(0.06,big?0.42:0.22,0.1),M(0x111111,0.5));st.position.set(s*(u.W/2-0.35),ry+(big?0.21:0.11),rz+0.32);g.add(st)}k.add(g);u.spoilM=g}
  const dy=WK_SUSP[m.susp][1]-(u.suspDy||0);if(dy){k.children.forEach(c=>{if(!u.wheels.includes(c)&&c!==u.neonM)c.position.y+=dy});u.suspDy=WK_SUSP[m.susp][1]}}
function wkPanel(tab){tab=tab||'paint';const k=wk.car,u=k.userData,m=carMods(k),sc=$('menu').querySelector('.mcard').scrollTop;
  const T=[['Peinture','paint'],['Jantes','rim'],['Vitres','glass'],['Néons','neon'],['Aileron','spoil'],['Suspension','susp'],['Moteur','perf']].filter(x=>!u.bike||!['glass','spoil'].includes(x[1]));
  const opt=(a,lbl,on,sub)=>`<button data-a="${a}" class="${on?'on':''}"><b>${lbl}</b>${on?'<span>✓</span>':''}${sub?`<small>${sub}</small>`:''}</button>`;
  let h='<div class="tabs">'+T.map(([n,kk])=>`<button data-a="tab:${kk}" class="${kk===tab?'on':''}">${n}</button>`).join('')+'</div>';const grid=a=>'<div class="gbtns">'+a.join('')+'</div>';
  if(tab==='paint')h+='<div class="sws">'+WK_COL.map(c=>`<button data-a="paint=${c}" class="sw${u.bodyMat.color.getHex()===c?' on':''}" style="background:${hx(c)}"></button>`).join('')+'</div>'+grid([opt('shine=1','Fini miroir',u.bodyMat.roughness<0.15),opt('shine=0','Fini mat',u.bodyMat.roughness>0.5),opt('shine=2','Fini normal',u.bodyMat.roughness>=0.15&&u.bodyMat.roughness<=0.5)]);
  if(tab==='rim')h+=grid(WK_RIM.map((r,i)=>opt('rim='+i,`<i class="dot" style="background:${hx(r[1])}"></i>${r[0]}`,m.rim===i)));
  if(tab==='glass')h+=grid(WK_GLASS.map((r,i)=>opt('glass='+i,r[0],m.glass===i)));
  if(tab==='neon')h+=grid(WK_NEON.map((r,i)=>opt('neon='+i,(r[1]!=null?`<i class="dot" style="background:${hx(r[1])}"></i>`:'')+r[0],m.neon===i)));
  if(tab==='spoil')h+=grid(WK_SPOIL.map((r,i)=>opt('spoil='+i,r[0],m.spoil===i)));
  if(tab==='susp')h+=grid(WK_SUSP.map((r,i)=>opt('susp='+i,r[0],m.susp===i)));
  if(tab==='perf')h+=grid([opt('turbo','Turbo · 50 $',false,'Niveau '+(u.turbo||0)+'/3 · vitesse max '+u.max*5+' km/h'),opt('wash','Lave-auto · 5 $',false,'Carrosserie brillante')]);
  h+='<small style="display:block;margin:2px 0 6px;color:#5b6675">Glisse ton doigt sur l\'écran pour tourner autour de l\'auto</small><button data-a="exit" style="background:#10223a;color:#fff"><b>Sortir du garage avec mon auto</b></button>';
  $('menu').classList.add('dress','wkm');
  panel('Garage · '+u.n,h,a=>{if(a==='exit')return exitWk();if(a.startsWith('tab:'))return wkPanel(a.slice(4));const [kk,v]=a.split('=');
    if(kk==='paint')u.bodyMat.color.set(+v);else if(kk==='shine'){u.bodyMat.roughness=v==='1'?0.06:v==='0'?0.7:0.28;u.bodyMat.metalness=v==='0'?0.1:0.55}
    else if(kk==='turbo'){if(money<50)return toast('Il te faut 50 $.');if(u.turbo>=3)return toast('Turbo déjà au maximum!');money-=50;hud();u.turbo=(u.turbo||0)+1;u.max+=6;u.acc+=4;toast('Turbo '+u.turbo+'/3 : '+u.max*5+' km/h')}
    else if(kk==='wash'){if(money<5)return toast('Il te faut 5 $.');money-=5;hud();u.bodyMat.roughness=0.06;u.bodyMat.envMapIntensity=1.8;noise(1.2,3000,0.2);toast('Elle brille comme neuve!')}
    else{m[kk]=+v;applyMods(k)}
    kaching();wkPanel(tab)});
  menuPos=null;$('menu').querySelector('.mcard').scrollTop=sc}
function enterWk(i){const b=B[i],k=car,u=k.userData;doorCd=t+2;fade(()=>{wk={car:k,i};camYaw=PI/2+0.75;inside=i;setIndoor(true);k.position.set(b.ox,0,0);u.h=PI/2-0.55;k.rotation.set(0,PI/2-0.55,0);u.vx=u.vz=u.w=0;applyMods(k);hud();wkPanel('paint');toast('Bienvenue au garage! Modifie ta '+u.n.toLowerCase()+'.')})}
function exitWk(){if(!wk)return;const b=B[wk.i],k=wk.car,u=k.userData;closeMenu();fade(()=>{const x=b.x+(b.s<0?-2.6:2.6),h=PI/2;inside=-1;setIndoor(false);k.position.set(x,0,b.s*4.6);u.h=h;k.rotation.set(0,h,0);u.vx=u.vz=u.w=0;camYaw=h;wk=null;doorCd=t+2;hud();toast('Ta '+u.n.toLowerCase()+' est prête!')})}
function checkWkDoor(){if(!driving||wk||inside>=0||t<doorCd)return;const b=B.find(b=>b.k==='garage');if(!b)return;const u=car.userData,rx=b.x+(b.s<0?-2.6:2.6),fz=Math.cos(u.h)*b.s;
  if(Math.abs(car.position.x-rx)<2.6&&car.position.z*b.s>6.3&&car.position.z*b.s<10.5&&fz>0.6&&(u.vf>0.5||jy<-0.3||keys.KeyW||keys.ArrowUp))enterWk(B.indexOf(b))}
/* ---------- motos, vélos, scooters ---------- */
function makeBike(color,type){
  const S=CARS[type],g=new THREE.Group();
  const bodyMat=new THREE.MeshStandardMaterial({color,roughness:0.3,metalness:0.5});
  const dark=M(0x1b1b1b,0.6),add=(geo,m,x,y,z,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;g.add(o);return o};
  const tube=(a,b,r,m)=>{const A=new THREE.Vector3(...a),Bv=new THREE.Vector3(...b),L=A.distanceTo(Bv),o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,L,8),m);o.position.copy(A).add(Bv).multiplyScalar(0.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),Bv.clone().sub(A).normalize());o.castShadow=true;g.add(o);return o};
  const wr=S.wr,wz=S.wz,wheels=[];
  for(const z of [wz,-wz]){const w=new THREE.Group();w.rotation.order='YXZ';w.position.set(0,wr,z);
    const tire=new THREE.Mesh(new THREE.TorusGeometry(wr-S.tw,S.tw,10,28).rotateY(PI/2),M(0x141414,0.9));tire.castShadow=true;w.add(tire);
    const rim=new THREE.Mesh(new THREE.CylinderGeometry(wr-S.tw*1.6,wr-S.tw*1.6,0.04,type==='velo'?24:12,1,type==='velo').rotateZ(PI/2),type==='velo'?new THREE.MeshStandardMaterial({color:0xcfd8dc,wireframe:true}):chrome);w.add(rim);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.12,10).rotateZ(PI/2),chrome);w.add(hub);g.add(w);wheels.push(w)}
  if(type==='moto'){
    add(new THREE.BoxGeometry(0.34,0.32,0.62),bodyMat,0,0.92,0.25);
    add(new THREE.BoxGeometry(0.3,0.1,0.7),dark,0,0.88,-0.35);
    add(new THREE.BoxGeometry(0.36,0.4,0.55),M(0x333333,0.4,0.6),0,0.55,0.0);
    add(new THREE.BoxGeometry(0.3,0.28,0.5),bodyMat,0,0.72,-0.72,0.35);
    add(new THREE.BoxGeometry(0.42,0.36,0.3),bodyMat,0,1.0,0.72,-0.5);
    for(const s of [-1,1])tube([s*0.1,wr,wz],[s*0.1,1.1,wz-0.28],0.03,chrome);
    tube([-0.36,1.13,wz-0.3],[0.36,1.13,wz-0.3],0.022,dark);
    add(new THREE.CylinderGeometry(0.08,0.08,0.06,14).rotateX(PI/2),emit(0xfff6d5),0,1.0,wz-0.05);
    add(new THREE.BoxGeometry(0.16,0.07,0.04),emit(0xd8121a),0,0.88,-1.0);
    tube([0.18,0.4,-0.1],[0.2,0.55,-0.95],0.05,chrome);
  }else if(type==='scooter'){
    add(new THREE.BoxGeometry(0.4,0.1,0.8),bodyMat,0,0.32,0.05);
    add(new THREE.BoxGeometry(0.42,0.42,0.75),bodyMat,0,0.55,-0.45);
    add(new THREE.BoxGeometry(0.36,0.1,0.6),dark,0,0.8,-0.4);
    add(new THREE.BoxGeometry(0.44,0.75,0.14),bodyMat,0,0.72,0.5,-0.25);
    tube([0,wr,wz],[0,1.12,wz-0.2],0.035,chrome);tube([-0.3,1.12,wz-0.2],[0.3,1.12,wz-0.2],0.02,dark);
    add(new THREE.CylinderGeometry(0.07,0.07,0.05,12).rotateX(PI/2),emit(0xfff6d5),0,0.95,wz-0.1);
  }else{
    const fr=bodyMat;const B0=[0,wr,-wz],C=[0,0.62,0.06],H=[0,0.98,wz-0.3],Sx=[0,0.98,-0.32];
    tube(B0,C,0.022,fr);tube(C,Sx,0.024,fr);tube(Sx,H,0.024,fr);tube(C,H,0.026,fr);tube(B0,Sx,0.018,fr);tube(H,[0,wr,wz],0.02,fr);
    add(new THREE.BoxGeometry(0.14,0.05,0.26),dark,0,1.02,-0.36);tube([-0.28,1.06,wz-0.28],[0.28,1.06,wz-0.28],0.016,dark);tube([0,0.98,wz-0.3],[0,1.06,wz-0.28],0.016,fr);
    const crank=new THREE.Group();crank.position.set(0,0.62,0.06);for(const s of [-1,1]){const arm=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.2,0.03),dark);arm.position.set(s*0.1,s*0.08,0);crank.add(arm);const ped=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.02,0.06),dark);ped.position.set(s*0.14,s*0.17,0);crank.add(ped)}g.add(crank);g.userData.crank=crank;
  }
  const dummy1=new THREE.Group(),dummy2=new THREE.Group();g.add(dummy1,dummy2);
  g.userData=Object.assign({bodyMat,wheels:[wheels[0],dummy1,wheels[1],dummy2],type,h:0,vx:0,vz:0,w:0,vf:0,len:S.L,rad:0.45,mass:0.35,bike:true,crank:g.userData.crank},S);
  g.rotation.order='YXZ';scene.add(g);return g;
}
function riderUpdate(dt){
  const u=car.userData,{legs,arms}=player.userData;
  if(!u.bike){if(player.visible&&!wk)player.visible=false;return}
  player.visible=!wk;const lean=-steer*0.32*Math.min(1,Math.abs(u.vf)/7);car.rotation.z=lean;
  const seatH=u.type==='moto'?0.95:u.type==='scooter'?0.85:1.05,back=u.type==='moto'?-0.3:u.type==='scooter'?-0.35:-0.36;
  player.position.set(car.position.x+Math.sin(u.h)*back,car.position.y+seatH-0.8,car.position.z+Math.cos(u.h)*back);player.rotation.set(0,u.h,lean);
  if(u.type==='velo'){u.ph=(u.ph||0)+u.vf*dt*2.2;if(u.crank)u.crank.rotation.x=u.ph;legs[0].rotation.set(-1.0+Math.sin(u.ph)*0.55,0,0);legs[1].rotation.set(-1.0-Math.sin(u.ph)*0.55,0,0);arms.forEach((a,i)=>a.rotation.set(-1.05,0,i?0.12:-0.12))}
  else{legs.forEach((l,i)=>l.rotation.set(u.type==='scooter'?-1.45:-1.2,0,i?0.12:-0.12));arms.forEach((a,i)=>a.rotation.set(-1.15,0,i?0.18:-0.18))}}
/* ---------- bornes-fontaines arrachées ---------- */
const geysers=[];
function hydrantHit(P,vx,vz){const sp=Math.hypot(vx,vz);P.fly={v:new THREE.Vector3(vx*0.7,7+sp*0.35,vz*0.7),spin:new THREE.Vector3((Math.random()-0.5)*14,(Math.random()-0.5)*8,(Math.random()-0.5)*14)};
  toast('Borne-fontaine arrachée!');
  const N=360,geo=new THREE.BufferGeometry(),pos=new Float32Array(N*3),vel=new Float32Array(N*3),life=new Float32Array(N);for(let i=0;i<N;i++){life[i]=-Math.random()*1.6;pos[i*3+1]=-50}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));const pts=new THREE.Points(geo,new THREE.PointsMaterial({color:0xcfeeff,size:0.24,transparent:true,opacity:0.85,depthWrite:false}));pts.frustumCulled=false;scene.add(pts);
  const col=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.32,1,12,1,true),new THREE.MeshStandardMaterial({color:0xdff4ff,transparent:true,opacity:0.6,roughness:0.1,depthWrite:false}));col.position.set(P.home[0],0,P.home[1]);scene.add(col);
  geysers.push({x:P.home[0],z:P.home[1],t0:t,pts,vel,life,col,P,snd:0})}
function updateGeysers(dt){for(let gi=geysers.length-1;gi>=0;gi--){const G=geysers[gi],a=t-G.t0,on=a<22,str=on?Math.min(1,a*3)*(a>18?(22-a)/4:1):0;
  const pa=G.pts.geometry.attributes.position.array;let alive=0;
  for(let i=0;i<G.life.length;i++){G.life[i]+=dt;const j=i*3;if(G.life[i]>=0&&(pa[j+1]<=0.02||pa[j+1]<-40)){if(str>0){pa[j]=G.x+(Math.random()-0.5)*0.15;pa[j+1]=0.5;pa[j+2]=G.z+(Math.random()-0.5)*0.15;const s=(9+Math.random()*3)*str,an=Math.random()*PI*2,r=Math.random()*2.2;G.vel[j]=Math.cos(an)*r;G.vel[j+1]=s;G.vel[j+2]=Math.sin(an)*r}else{pa[j+1]=-50;continue}}
    if(G.life[i]<0)continue;G.vel[j+1]-=9.8*dt;pa[j]+=G.vel[j]*dt;pa[j+1]+=G.vel[j+1]*dt;pa[j+2]+=G.vel[j+2]*dt;if(pa[j+1]>-1)alive++}
  G.pts.geometry.attributes.position.needsUpdate=true;
  const h=Math.max(0.01,5.5*str);G.col.scale.set(1,h,1);G.col.position.y=h/2+0.3;G.col.visible=str>0.05;
  
  if(inside<0&&!driving&&str>0.2&&Math.hypot(player.position.x-G.x,player.position.z-G.z)<0.9&&!roof&&!lh){if(t-(G.wet||0)>2){G.wet=t;toast('Tout trempé!')}}
  for(const k of cars){if(str>0.3&&Math.hypot(k.position.x-G.x,k.position.z-G.z)<1.2&&k.position.y<0.6){k.userData.vx*=0.98;k.userData.vz*=0.98}}
  if(a>24&&!alive){scene.remove(G.pts);scene.remove(G.col);G.pts.geometry.dispose();geysers.splice(gi,1)}}}
function updateHydrants(dt){for(const P of poles){if(!P.hyd)continue;
  if(P.fly){const f=P.fly,g=P.g;f.v.y-=18*dt;g.position.addScaledVector(f.v,dt);g.rotation.x+=f.spin.x*dt;g.rotation.y+=f.spin.y*dt;g.rotation.z+=f.spin.z*dt;
    if(g.position.y<0.15&&f.v.y<0){g.position.y=0.15;if(f.v.y<-3){f.v.y*=-0.35;f.v.x*=0.6;f.v.z*=0.6;f.spin.multiplyScalar(0.5)}else{f.v.set(0,0,0);P.fly=null;g.rotation.set(PI/2,g.rotation.y,0)}}}
  else if(P.down&&t-P.down>45&&!cars.some(k=>Math.hypot(k.position.x-P.home[0],k.position.z-P.home[1])<3)){P.down=0;P.c.dead=false;colliders.push(P.c);P.g.position.set(P.home[0],0,P.home[1]);P.g.rotation.set(0,0,0)}}}
/* ---------- plus de monde dans les maisons ---------- */
function housePeople(i,b,ox,oz){
  const V=i===0?0:i===1?1:b.k==='ferme'?0:2;insideAnims[i]=insideAnims[i]||[];
  const pp=(x,z,rot,sh,pa,fem,o={})=>{const p=person(sh,pa,SKINS[(i*2+Math.round(x))%5&4?1:(i+Math.abs(Math.round(z)))%5],[0x3b2a1a,0x111111,0x8a5a2b,0xc9a55a][(i+Math.abs(Math.round(x)))%4],fem,o);p.position.set(ox+x,0,oz+z);p.rotation.y=rot;return p};
  const cook=pp(-8.55,1.0,-PI/2,[0xffffff,0xef6c00,0x5e35b1][V],0x37474f,V!==1,{top:'t'});insideAnims[i].push(()=>{cook.userData.arms[1].rotation.x=-1.1+Math.sin(t*5)*0.25;cook.userData.arms[0].rotation.x=-0.9});
  const st=pp(7.6,1.9,-PI*0.75,[0x2e7d32,0xc62828,0x1565c0][V],0x2c3e50,V===1,{top:V===2?'hoodie':'long'});insideAnims[i].push(()=>{st.userData.arms[0].rotation.x=-0.3+Math.sin(t*1.7)*0.3});
  if(V===1){const s=pp(-6.3,4.8,PI,0x8e24aa,0x263238,true);s.position.y=0.75-0.8*s.userData.hs;s.userData.legs.forEach(l=>l.rotation.x=-PI/2)}
  else{const s=pp(-5.4-0.6,4.4-1.05,0,0xf9a825,0x3e2723,V===0);s.position.y=0.48-0.8*s.userData.hs;s.userData.legs.forEach(l=>l.rotation.x=-PI/2);s.userData.arms.forEach(a=>a.rotation.x=-0.7)}
  const kid=pp(V===0?4.6:3,V===0?-5:-3.2,V===0?0.4:PI*0.3,[0xff7043,0x26c6da,0xfdd835][V],0x1565c0,V===2,{top:'t',h:0.98});insideAnims[i].push(()=>{const q=Math.sin(t*2.2+i);kid.userData.arms[0].rotation.x=-0.4*q;kid.userData.arms[1].rotation.x=0.4*q})}

/* ---------- radio des véhicules ---------- */
const RADIO=[['dance','Dance'],['rap','Rap'],['popr','Pop'],['latino','Latino']];const radio={st:null,i:0};let radioMenu=false;
function radioPlay(){if(!radio.st)return;const L=SONGS[radio.st];radio.i=radio.i%L.length;playSong(radio.i,radio.st);toast('📻 '+RADIO.find(r=>r[0]===radio.st)[1]+' · '+L[radio.i][0]);$('radio').classList.add('on')}
function radioOff(){radio.st=null;stopMelody();songEnd=0;$('radio').classList.remove('on')}
function radioPanel(){radioMenu=true;const cur=radio.st?SONGS[radio.st][radio.i%SONGS[radio.st].length][0]:'';panel('📻 Radio'+(cur?' · '+cur:''),'<div class="gbtns">'+RADIO.map(([k,n])=>`<button data-a="${k}" class="${radio.st===k?'on':''}"><b>${n}</b>${radio.st===k?'<span>♪</span>':''}<small>${SONGS[k].length} chansons</small></button>`).join('')+'</div><div class="gbtns"><button data-a="next"><b>⏭ Chanson suivante</b></button><button data-a="off"><b>Éteindre</b></button></div>',a=>{
  if(a==='off'){radioOff();toast('Radio éteinte')}else if(a==='next'){if(!radio.st)return;radio.i++;radioPlay()}else{radio.st=a;radio.i=Math.floor(Math.random()*SONGS[a].length);radioPlay()}radioPanel()})}
let cmotor=null;
function updateEngine(){const on=driving&&!wk&&car&&!car.userData.bike&&!car.userData.sink;
  if(on&&!cmotor){try{const a=ac();if(a){const o=a.createOscillator(),o2=a.createOscillator(),f=a.createBiquadFilter(),g=a.createGain();o.type='sawtooth';o2.type='triangle';o.frequency.value=36;o2.frequency.value=72;f.type='lowpass';f.frequency.value=220;f.Q.value=0.7;g.gain.value=0;o.connect(f);o2.connect(f);f.connect(g).connect(MASTER||a.destination);o.start();o2.start();g.gain.setTargetAtTime(0.022,a.currentTime,0.3);cmotor={o,o2,f,g,a}}}catch(e){}}
  else if(!on&&cmotor){const m=cmotor;cmotor=null;try{m.g.gain.setTargetAtTime(0,m.a.currentTime,0.08);m.o.stop(m.a.currentTime+0.4);m.o2.stop(m.a.currentTime+0.4)}catch(e){}}
  if(cmotor){const u=car.userData,sp=Math.min(1,Math.hypot(u.vx||0,u.vz||0)/(u.max||15)),r=cmotor.a.currentTime,lv=radio.st?0.6:1;cmotor.o.frequency.setTargetAtTime(34+sp*62,r,0.15);cmotor.o2.frequency.setTargetAtTime(68+sp*124,r,0.15);cmotor.f.frequency.setTargetAtTime(200+sp*420,r,0.2);cmotor.g.gain.setTargetAtTime((0.018+sp*0.022)*lv,r,0.2)}}
function updateKids(dt,force){if(!KIDS.length)return;const P=force||typeof player==='undefined'||!player?new THREE.Vector3(1e4,0,1e4):player.position,k0=KIDS[0];if(!force&&Math.hypot(P.x-k0.cx,P.z-k0.cz)>70)return;
  for(const K of KIDS){const g=K.g,u=g.userData,A=u.arms,L=u.legs;let x=K.x,z=K.z,ry=K.ry||0,y=0;
    if(K.kind==='tag'){K.a+=dt*K.sp*(1+0.25*Math.sin(t*0.7+K.ph))/K.r*2.2;x=K.cx+Math.cos(K.a)*K.r;z=K.cz+Math.sin(K.a)*K.r*0.8;ry=Math.atan2(-Math.sin(K.a),Math.cos(K.a)*0.8);walkAnim(g,t*11+K.ph,0.9);A[0].rotation.x=-0.6+Math.sin(t*11+K.ph)*0.6}
    else if(K.kind==='kick'){if(K.pair){const c=K.pair,T=1.6,ph=(t%(2*T))/T,dir=ph<1?1:-1,f=ph<1?ph:ph-1;const bx=dir>0?K.x0+0.5+(K.x1-K.x0-1)*f:K.x1-0.5-(K.x1-K.x0-1)*f;K.ball.position.set(bx,0.11+Math.sin(f*PI)*0.25,K.z+Math.sin(f*PI*2)*0.2);
        for(const [Q,me] of [[K,0],[c,1]]){const kicking=(me===0&&dir<0&&f>0.8)||(me===1&&dir>0&&f>0.8);Q.x=me?K.x1:K.x0;Q.z=K.zb+Math.sin(t*0.9+me)*0.4;Q.ry=me?-PI/2:PI/2;const kl=Q.g.userData.legs;const kk=(me===0&&dir>0&&f<0.12)||(me===1&&dir<0&&f<0.12);kl[1].rotation.x=kk?-1.1:kicking?0.4:0;kl[0].rotation.x=0;Q.g.userData.arms.forEach((a,j)=>a.rotation.set(0,0,(j?1:-1)*-0.35))}}
      x=K.x;z=K.z;ry=K.ry}
    else if(K.kind==='rope'){const a=t*5;A[1].rotation.set(-0.6+Math.cos(a)*0.4,0,0.3+Math.sin(a)*0.3);A[0].rotation.x=0;if(K.rope){K.rope.position.set(K.x+1.35,0.8,K.z);K.rope.scale.set(1,0.62,1);K.rope.rotation.set(a,0,0)}}
    else if(K.kind==='jump'){const a=t*5-PI/2-(K.wait?0.15:0),j=Math.max(0,Math.sin(a));y=j*0.32;L.forEach(l=>l.rotation.x=-j*0.5);A.forEach((ar,i)=>ar.rotation.set(-0.3,0,(i?1:-1)*0.5))}
    else if(K.kind==='sit'){y=K.seatY-0.8*u.hs*0+0.0;L.forEach(l=>l.rotation.x=-PI/2);A[0].rotation.x=-0.4;A[1].rotation.x=-0.4+Math.max(0,Math.sin(t*1.5+K.ph))*-0.8;ry=K.ry+Math.sin(t*0.6+K.ph)*0.25;y=K.seatY-0.8*u.hs+0.04}
    else if(K.kind==='hop'){if(hopT>0&&t-hopT<12){x=K.x+2;z=K.z-1.5;ry=0;walkAnim(g,0,0)}else{const c=K.cells,i=Math.floor(t*1.6)%(c.length+3),f=(t*1.6)%1;if(i<c.length){x=K.x+c[i][0];z=K.z+c[i][1];y=Math.sin(f*PI)*0.22;ry=0;L[0].rotation.x=-0.7;L[1].rotation.x=c[i][0]===0?-0.1:0}else{x=K.x;z=K.z-1;ry=0;walkAnim(g,0,0)}}}
    else if(K.kind==='cheer'){const j=Math.max(0,Math.sin(t*4+K.ph));y=j*0.12;A.forEach((a,i)=>a.rotation.set(-2.6+j*0.4,0,(i?1:-1)*0.3))}
    // esquive : les enfants s'écartent du joueur et des véhicules
    const cx=x+K.off.x,cz=z+K.off.z;
    if(force){}else if(driving){const dx=cx-car.position.x,dz=cz-car.position.z,d=Math.hypot(dx,dz),r=(car.userData.rad||1.6)+1.2;if(d<r){K.off.x+=dx/(d||1)*(r-d)*0.9;K.off.z+=dz/(d||1)*(r-d)*0.9;if(t-(K.dT||0)>2){K.dT=t;toast('Attention aux enfants! 🚸')}}}
    else{const dx=P.x-cx,dz=P.z-cz,d=Math.hypot(dx,dz),r=0.5;if(d<r&&d>0.001){P.x=cx+dx/d*r;P.z=cz+dz/d*r}}
    K.off.multiplyScalar(Math.exp(-dt*0.8));g.position.set(x+K.off.x,y,z+K.off.z);g.rotation.y=ry}}
function updateRadio(){updateEngine();updateJail();const show=driving&&!wk;$('radio').style.display=show?'block':'none';const em=driving&&!wk&&['police','pompier'].includes(car.userData.type);$('siren').style.display=em?'block':'none';if(!em&&siren){siren=false;$('siren').classList.remove('on')}
  if(siren&&t>sirenT){sirenT=t+0.5;const hi=Math.floor(t*2)%2;tone(hi?960:700,0.45,0,'sawtooth',0.035)}
  {const on=Math.floor(t*3)%2;polLights.forEach((m,i)=>m.visible=(i%2)===on);for(const k of cars){const fl=k.userData.flash;if(fl)fl.forEach((m,i)=>m.visible=!(siren&&k===car)||((i+Math.floor(t*6))%2===0))}}
  if(t-polSlide<1.1&&inside>=0){const k=Math.min(1,(t-polSlide)/1),p=player.position;p.y=3.2*(1-k*k);player.userData.arms.forEach(a=>a.rotation.x=-2.8);if(k>=1){p.y=0;polSlide=-9;player.userData.arms.forEach((a,j)=>a.rotation.set(0,0,j?0.08:-0.08));toast('Wouuush! Prêt pour l\'appel!')}}if(!driving&&radio.st){radioOff();if(radioMenu)closeMenu()}
  if(driving&&radio.st&&t>songEnd+0.4){radio.i++;radioPlay()}}
$('jump').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();doJump()});
$('siren').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();siren=!siren;$('siren').classList.toggle('on',siren)});
$('radio').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();radioPanel()});
/* ---------- télé : chaînes animées ---------- */
const TVC=[['Nouvelles','news'],['Météo','meteo'],['Hockey','hockey'],['Dessins animés','cartoon'],['Cuisine','cuisine'],['Nature','nature'],['Jeu télévisé','jeu'],['Musique','musique']];
const tvs={ch:0,cv:null,tx:null,t0:0};
function tvInit(){if(tvs.cv)return;tvs.cv=document.createElement('canvas');tvs.cv.width=512;tvs.cv.height=288;tvs.tx=new THREE.CanvasTexture(tvs.cv);tvs.tx.encoding=THREE.sRGBEncoding}
const NEWS=['Un orignal aperçu au dépanneur ce matin','La poutine nommée plat officiel de Petiteville','Record de chaleur : 31 °C à la plage','Le maire promet une deuxième crèmerie','Une citrouille géante de 400 kg à la ferme','Le Néon fête ses 10 ans ce samedi','Bouchon de circulation… de tracteurs','Les Castors de Petiteville en finale!'];
function tvDraw(){const g=tvs.cv.getContext('2d'),W=512,H=288,T=t-tvs.t0,k=TVC[tvs.ch][1];g.save();
  if(k==='news'){g.fillStyle='#0d2b5e';g.fillRect(0,0,W,H);g.fillStyle='#163f8a';for(let i=0;i<8;i++)g.fillRect(i*70-((T*20)%70),20,40,140);g.fillStyle='#5d4037';g.fillRect(120,170,280,60);
    const bob=Math.sin(T*2)*2;g.fillStyle='#1d3c6e';g.fillRect(205,118+bob,100,60);g.fillStyle='#e8bf9c';g.beginPath();g.arc(255,95+bob,28,0,7);g.fill();g.fillStyle='#3b2a1a';g.beginPath();g.arc(255,86+bob,29,3.3,6.1);g.fill();
    g.fillStyle='#222';g.fillRect(244,98+bob,5,4);g.fillRect(261,98+bob,5,4);g.fillStyle='#a0522d';g.fillRect(248,110+bob,14,Math.abs(Math.sin(T*9))*5+2);
    g.fillStyle='#c62828';g.fillRect(0,232,W,26);g.fillStyle='#fff';g.font='bold 18px sans-serif';const tk=NEWS.join('   •   ');const x=W-((T*90)%(g.measureText(tk).width+W));g.fillText(tk,x,251);
    g.fillStyle='#fff';g.fillRect(0,258,W,30);g.fillStyle='#0d2b5e';g.font='bold 18px sans-serif';g.fillText('PETITEVILLE NOUVELLES · '+NEWS[Math.floor(T/5)%NEWS.length],10,279)}
  else if(k==='meteo'){g.fillStyle='#4fc3f7';g.fillRect(0,0,W,H);g.fillStyle='#7cb342';g.beginPath();g.moveTo(60,280);g.bezierCurveTo(40,120,180,40,300,60);g.bezierCurveTo(420,80,470,200,440,280);g.fill();g.fillStyle='#fff';g.font='bold 22px sans-serif';g.fillText('MÉTÉO',20,32);
    const C=[['Petiteville',150,200,24,'sun'],['Québec',300,120,19,'cloud'],['Montréal',210,250,22,'sun'],['Beauce',360,210,18,'rain'],['Saguenay',260,80,14,'snow']];
    for(const [n,x,y,tp,ic] of C){if(ic==='sun'){g.fillStyle='#ffd600';g.beginPath();g.arc(x,y-28,14+Math.sin(T*3)*2,0,7);g.fill()}else{g.fillStyle='#eceff1';g.beginPath();g.arc(x+Math.sin(T)*4,y-28,14,0,7);g.arc(x+14+Math.sin(T)*4,y-26,11,0,7);g.fill();if(ic!=='cloud'){g.fillStyle=ic==='rain'?'#1e88e5':'#fff';for(let i=0;i<4;i++)g.fillRect(x-8+i*7,y-12+((T*40+i*9)%18),3,6)}}
      g.fillStyle='#fff';g.font='bold 16px sans-serif';g.fillText(n+' '+tp+'°',x-30,y)}}
  else if(k==='hockey'){g.fillStyle='#e8f4fb';g.fillRect(0,0,W,H);g.strokeStyle='#c62828';g.lineWidth=4;g.beginPath();g.moveTo(W/2,20);g.lineTo(W/2,268);g.stroke();g.strokeStyle='#1565c0';for(const x of [170,342]){g.beginPath();g.moveTo(x,20);g.lineTo(x,268);g.stroke()}g.strokeStyle='#c62828';g.beginPath();g.arc(W/2,144,40,0,7);g.stroke();g.strokeStyle='#333';g.strokeRect(10,20,W-20,248);
    const px=W/2+Math.sin(T*1.3)*190,py=144+Math.sin(T*2.1)*90;for(let i=0;i<5;i++){for(const [c,s] of [['#c62828',1],['#1565c0',-1]]){const x=px+Math.sin(T*1.7+i+s)*60*s-s*20,y=py+Math.cos(T*1.4+i*1.3)*70;g.fillStyle=c;g.beginPath();g.arc(x,y,9,0,7);g.fill()}}g.fillStyle='#111';g.beginPath();g.arc(px,py,4,0,7);g.fill();
    const sc=[Math.floor(T/9)%5,Math.floor(T/13)%4];g.fillStyle='rgba(0,0,0,0.75)';g.fillRect(150,0,212,26);g.fillStyle='#fff';g.font='bold 18px sans-serif';g.fillText('CASTORS '+sc[0]+' - '+sc[1]+' HARFANGS',158,19)}
  else if(k==='cartoon'){g.fillStyle='#81d4fa';g.fillRect(0,0,W,H);g.fillStyle='#ffee58';g.beginPath();g.arc(440,50,30,0,7);g.fill();g.fillStyle='#66bb6a';g.fillRect(0,220,W,68);for(let i=0;i<5;i++){const x=((i*140-T*120)%700+700)%700-60;g.fillStyle='#8d6e63';g.fillRect(x,190,30,30)}
    const j=Math.abs(Math.sin(T*3.2))*80;g.fillStyle='#ff7043';g.beginPath();g.ellipse(150,195-j,32,32-Math.max(0,8-j)*0.6,0,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(140,185-j,8,0,7);g.arc(162,185-j,8,0,7);g.fill();g.fillStyle='#000';g.beginPath();g.arc(143,186-j,4,0,7);g.arc(165,186-j,4,0,7);g.fill();g.beginPath();g.arc(152,200-j,10,0.2,2.9);g.stroke();
    g.fillStyle='#fff';g.font='bold 24px sans-serif';g.fillText('Les aventures de Boulette',110,40)}
  else if(k==='cuisine'){g.fillStyle='#fff3e0';g.fillRect(0,0,W,H);g.fillStyle='#8d6e63';g.fillRect(0,200,W,88);g.fillStyle='#424242';g.fillRect(170,150,170,60);g.fillStyle='#616161';g.beginPath();g.ellipse(255,150,90,18,0,0,7);g.fill();
    for(let i=0;i<5;i++){const y=130-((T*40+i*25)%90);g.fillStyle=`rgba(255,255,255,${0.5-(130-y)/200})`;g.beginPath();g.arc(220+i*18+Math.sin(T*2+i)*6,y,10,0,7);g.fill()}
    const ing=['🥕','🧅','🥔','🍅','🧄'];g.font='28px sans-serif';const fi=Math.floor(T/1.2)%ing.length,fy=((T%1.2)/1.2)*120;g.fillText(ing[fi],240,20+fy);
    const steps=['Faire revenir les oignons','Ajouter les patates','Brasser avec amour','Un soupçon de sirop d\'érable','Servir bien chaud!'];g.fillStyle='#e65100';g.font='bold 20px sans-serif';g.fillText('Cuisine avec Ginette',14,30);g.fillStyle='#4e342e';g.font='18px sans-serif';g.fillText('Étape '+(Math.floor(T/4)%5+1)+' : '+steps[Math.floor(T/4)%5],14,265)}
  else if(k==='nature'){const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#0288d1');gr.addColorStop(1,'#01335e');g.fillStyle=gr;g.fillRect(0,0,W,H);for(let i=0;i<7;i++){const x=((i*90+T*(30+i*8))%620)-60,y=40+i*32+Math.sin(T+i)*10;g.fillStyle=['#ff7043','#ffeb3b','#e91e63','#80deea'][i%4];g.beginPath();g.ellipse(x,y,18,9,0,0,7);g.fill();g.beginPath();g.moveTo(x-16,y);g.lineTo(x-30,y-9);g.lineTo(x-30,y+9);g.fill()}
    g.fillStyle='#2e7d32';for(let i=0;i<9;i++){g.beginPath();g.moveTo(i*60,H);g.quadraticCurveTo(i*60+Math.sin(T+i)*15,H-80,i*60+10,H-120);g.lineTo(i*60+16,H);g.fill()}for(let i=0;i<8;i++){g.fillStyle='rgba(255,255,255,0.5)';g.beginPath();g.arc(100+i*40,H-((T*30+i*40)%H),3,0,7);g.fill()}g.fillStyle='#fff';g.font='bold 18px sans-serif';g.fillText('Le monde sous-marin',14,26)}
  else if(k==='jeu'){g.fillStyle='#4a148c';g.fillRect(0,0,W,H);const cx=180,cy=150,r=110,a0=T*(1.5+Math.max(0,3-(T%8))*1.5);const cols=['#f44336','#ffeb3b','#4caf50','#2196f3','#ff9800','#e91e63','#00bcd4','#8bc34a'];
    for(let i=0;i<8;i++){g.fillStyle=cols[i];g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,r,a0+i*PI/4,a0+(i+1)*PI/4);g.fill();g.save();g.translate(cx,cy);g.rotate(a0+i*PI/4+PI/8);g.fillStyle='#000';g.font='bold 16px sans-serif';g.fillText((i+1)*100+' $',50,6);g.restore()}
    g.fillStyle='#fff';g.beginPath();g.moveTo(cx+r+4,cy);g.lineTo(cx+r+24,cy-10);g.lineTo(cx+r+24,cy+10);g.fill();g.fillStyle='#ffd600';g.font='bold 24px sans-serif';g.fillText('LA ROUE',330,60);g.fillText('CHANCEUSE',315,90);
    for(let i=0;i<3;i++){g.fillStyle=['#e91e63','#2196f3','#4caf50'][i];g.fillRect(320+i*55,190,40,60);g.fillStyle='#e8bf9c';g.beginPath();g.arc(340+i*55,178,14,0,7);g.fill()}}
  else{g.fillStyle='#120018';g.fillRect(0,0,W,H);for(let i=0;i<24;i++){const h=40+Math.abs(Math.sin(T*(3+i*0.3)+i))*170;g.fillStyle=`hsl(${(i*15+T*60)%360},90%,55%)`;g.fillRect(10+i*21,H-30-h,16,h)}g.fillStyle='#fff';g.font='bold 20px sans-serif';g.fillText('♪ Palmarès Petiteville',14,28)}
  g.restore();g.fillStyle='rgba(0,0,0,0.5)';g.fillRect(W-80,6,72,26);g.fillStyle='#7CFC00';g.font='bold 18px monospace';g.fillText('CH '+(tvs.ch+1),W-74,25);
  if(T<0.35){for(let i=0;i<2500;i++){g.fillStyle=Math.random()<0.5?'#fff':'#000';g.fillRect(Math.random()*W,Math.random()*H,3,3)}}
  tvs.tx.needsUpdate=true}
function tvOnSet(b){tvInit();const m=b.tv;m.map=tvs.tx;m.emissiveMap=tvs.tx;m.color.set(0xffffff);m.emissive.set(0xffffff);m.emissiveIntensity=0.85;m.needsUpdate=true;tvs.t0=t}
function tvOffSet(b){const m=b.tv;m.map=null;m.emissiveMap=null;m.color.set(0x050505);m.emissive.set(0);m.needsUpdate=true}
function tvMenu(){panel('Télé · choisis un poste','<div class="gbtns">'+TVC.map(([n],i)=>`<button data-a="${i}" class="${tvs.ch===i?'on':''}"><b>${i+1}. ${n}</b></button>`).join('')+'</div><button data-a="off"><b>Éteindre la télé</b></button>',a=>{if(a==='off'){closeMenu();standUp();return}tvs.ch=+a;tvs.t0=t;noise(0.15,4000,0.08);tvMenu()})}
/* ---------- trottoirs ouest, poste de police, caserne ---------- */
function buildServices(){
  const cw=curWhere;curWhere=-1;const cm=TM(T.concrete(),'cc');
  box(70,0.15,2.6,0,-107,0,5.3,{mat:cm,ts:3,shadow:false});
  box(3,0.15,8.2,0,-100,0,10.2,{mat:cm,ts:3,shadow:false});box(2.6,0.15,6,0,-122,0,8.5,{mat:cm,ts:3,shadow:false});
  const i0=B.length;B.push({n:'Poste de police',k:'police'},{n:'Caserne de pompiers',k:'caserne'});const [IP,IC]=[i0,i0+1];
  placeBld(IP,-15,-84,PI/2,8,10,(g,w,d)=>{const P={parent:g};box(w,5,d,0,0,0,0,{...P,mat:TM(T.brick(0x8d8d8d),'bkpol'),ts:2});box(w+0.4,0.4,d+0.4,0x1d2b4a,0,5,0,P);box(2,2.7,0.1,0x1d2b4a,0,0,d/2+0.06,P);
    for(const x of [-2.6,2.6]){const wn=makeWindow(1.4,1.3,null);wn.position.set(x,2.2,d/2+0.01);g.add(wn)}const l=label('POLICE','#1d2b4a','#ffffff',4,0.9,g);l.position.set(0,3.8,d/2+0.06);
    for(const [x,c] of [[-1.3,0xff1744],[1.3,0x2979ff]]){const lb=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.3,0.15),emit(c));lb.position.set(x,3.1,d/2+0.08);g.add(lb);polLights.push(lb)}});
  placeBld(IC,15,-84,-PI/2,9,12,(g,w,d)=>{const P={parent:g};box(w,6,d,0,0,0,0,{...P,mat:TM(T.brick(0xb71c1c),'bkfire'),ts:2});box(w+0.4,0.4,d+0.4,0xeeeeee,0,6,0,P);
    box(4.4,4,0.1,0,-1.6,0,d/2+0.05,{...P,mat:TM(T.rolldoor(),'rd',{roughness:0.5,metalness:0.4}),ts:4});box(1.2,2.5,0.1,0xeeeeee,3.2,0,d/2+0.06,P);
    const l=label('CASERNE 7','#b71c1c','#ffffff',5,0.9,g);l.position.set(0,5,d/2+0.06);const bell=new THREE.Mesh(new THREE.SphereGeometry(0.3,12,8,0,PI*2,0,PI/2),M(0xd4af37,0.3,0.8));bell.rotation.x=PI;bell.position.set(3.2,3.6,d/2+0.3);g.add(bell)});
  {const am=TM(T.asphalt(),'asph3',{roughness:0.95});am.map=am.map.clone();am.map.repeat.set(2,8);am.map.needsUpdate=true;const rd=new THREE.Mesh(new THREE.PlaneGeometry(8,20),am);rd.rotation.x=-PI/2;rd.position.set(0,0.021,-85);rd.receiveShadow=true;scene.add(rd);
   for(let z=-78;z>-94;z-=6)box(0.2,0.01,2.4,0xf2cc3a,0,0.03,z,{shadow:false});for(const x of [-5.5,5.5])box(3,0.15,20,0,x,0,-85,{mat:cm,ts:3,shadow:false})}
  box(22,0.15,2.4,0,-18,0,-41.2,{mat:cm,ts:3,shadow:false});
  {const l=label('MINI-PUTT →','#2e7d32','#ffffff',2.4,0.6);l.position.set(-7.6,2.2,-39.6);l.rotation.y=PI/2;box(0.1,2,0.1,0x5d4037,-7.6,0,-38.6);box(0.1,2,0.1,0x5d4037,-7.6,0,-40.6)}
  /* intérieur police */
  {const S=shell(IP,18,14,0xe3e8ee,checker('#d5dbe1','#b9c3cc'),3.2);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
   f(5,1.15,1,0x37474f,0,-1.5);f(5.2,0.08,1.2,0x90a4ae,0,-1.5,1.15,false);npc(0,-2.6,0,{uniform:'police'},true);spot(0,-0.3,'Parler au sergent',()=>toast(['Tout est calme à Petiteville aujourd\'hui.','Quelqu\'un a vu un orignal au dépanneur?','Pas de ballons dans la face, OK?','Bonne journée, citoyen!'][Math.floor(Math.random()*4)]),1.3);
   {const st=0x2f3a40,BZ=-4.8;f(6.8,0.02,2.2,0x868c90,-5.6,-5.9,0.005,false);
    for(const x of [-5.6,-2.25])f(0.22,3.2,2.2,0x8d9396,x,-5.9,0,true);f(6.8,3.2,0.1,0x9aa0a3,-5.6,-6.95,0,false);
    for(let x=-8.9;x<=-2.4;x+=0.16)f(0.05,3.2,0.05,st,x,BZ,0,false);
    for(const y of [0.02,1.0,2.15,3.1])f(6.7,0.09,0.11,st,-5.6,BZ,y,false);
    for(const [cx,n] of [[-7.3,1],[-3.9,2]]){for(const dx of [-0.65,0.65])f(0.13,3.2,0.16,0x263238,cx+dx,BZ,0,false);f(1.43,0.13,0.16,0x263238,cx,BZ,2.25,false);
     f(0.2,0.3,0.18,0x546e7a,cx+0.5,BZ,1.05,false);f(0.04,0.1,0.02,0x111111,cx+0.5,BZ+0.1,1.15,false);
     const gq=new THREE.Group();scene.add(gq);const lb=label('CELLULE '+n,'#b71c1c','#ffffff',1.3,0.32,gq);lb.position.set(ox+cx,2.75,oz+BZ+0.12);
     f(1.9,0.08,0.75,0x607d8b,cx-0.35,-6.5,0.42,false);for(const ex of [-1.2,0.5])f(0.06,0.42,0.7,0x607d8b,cx+ex,-6.5,0,false);f(1.8,0.12,0.68,0xcfd8dc,cx-0.35,-6.5,0.5,false);f(1.1,0.13,0.7,0xe65100,cx-0.05,-6.5,0.53,false);
     f(0.42,0.42,0.48,0xb0bec5,cx+1.05,-5.4,0,false,{metal:true});f(0.44,0.06,0.5,0x90a4ae,cx+1.05,-5.4,0.42,false)}
    colliders.push({x0:ox-9,x1:ox-2.15,z0:oz+BZ-0.1,z1:oz+BZ+0.1,h:99})}
   POL={ip:IP,ox,oz};
   spot(-3.9,-4,'Visiter la cellule',()=>jailPlayer('Clac! 🔒 La porte se referme… tu es pris pour 20 secondes!'),1.2);
   for(const [x,z] of [[5,-4.5],[5,-1.5]]){f(1.6,0.75,0.9,0x5d4037,x,z);f(0.5,0.35,0.05,0x111111,x,z-0.3,0.75,false);seat(x+1.1,z,-PI/2,0.48,[x+2,z])}
   {const o2=npc(6.1,-1.5,-PI/2,{uniform:'police'},false);o2.position.y=0.48-0.8*o2.userData.hs;o2.userData.legs.forEach(l=>l.rotation.x=-PI/2);anim(()=>o2.userData.arms.forEach(a=>a.rotation.x=-0.9+Math.sin(t*6)*0.08))}
   f(1.2,0.9,0.6,0x8d6e63,7.8,4.5);{const bx2=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.12,0.4),M(0xf48fb1,0.6));bx2.position.set(ox+7.8,0.96,oz+4.5);scene.add(bx2)}
   spot(6.6,4.5,'Prendre un beigne',()=>{hold('donut');toast('Un classique du poste!')},1.2);spot(6.6,3,'Prendre un café',()=>{hold('cafe');toast('Café de poste… bien noir.')},1);
   f(3,1.8,0.05,0xfafafa,-4,6.85,0.6,false);for(let k=0;k<4;k++){const pp=new THREE.Mesh(new THREE.PlaneGeometry(0.6,0.8),M([0xffe082,0xfff59d,0xffcc80,0xffe0b2][k],0.9));pp.position.set(ox-5.2+k*0.8,1.5,oz+6.8);pp.rotation.y=PI;scene.add(pp)}
   spot(-4,5.6,'Lire les avis de recherche',()=>toast(['RECHERCHÉ : le voleur de tartes de la ferme','RECHERCHÉ : celui qui arrache les bornes-fontaines','RECHERCHÉ : lanceur de ballons dans la face'][Math.floor(Math.random()*3)]),1.3);
   spot(-7.5,0.5,'Enfiler l\'uniforme de policier',()=>{Object.assign(plook,{uniform:'police',top:'long',hat:'cap',hatC:0x1d2b4a,skirt:false});rebuildPlayer();kaching();toast('Agent '+['Tremblay','Gagnon','Roy','Côté'][Math.floor(Math.random()*4)]+', au rapport!')},1.2);f(0.6,2,1.4,0x546e7a,-8.6,0.5)}
  /* intérieur caserne */
  {const S=shell(IC,20,16,0xf5f5f5,checker('#c62828','#b71c1c'),4);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
   const tr=makeCar(0xc62828,'pompier');tr.position.set(ox-4,0,oz-1);tr.rotation.y=0;colliders.push({x0:ox-5.3,x1:ox-2.7,z0:oz-4.6,z1:oz+2.6});
   for(let k=0;k<5;k++){f(0.9,2,0.5,0x9e9e9e,4+k*1,-7.5);const coat=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.9,0.15),M(0xd4a017,0.8));coat.position.set(ox+4+k,1.3,oz-7.2);scene.add(coat);const hm=new THREE.Mesh(new THREE.SphereGeometry(0.18,12,8,0,PI*2,0,PI/2),M(0xc62828,0.4));hm.position.set(ox+4+k,2.05,oz-7.2);scene.add(hm)}
   spot(6,-6.2,'Enfiler l\'habit de pompier',()=>{Object.assign(plook,{uniform:null,top:'jacket',shirt:0xd4a017,pants:0x263238,hat:'cap',hatC:0xc62828,skirt:false,shoe:0x1b1b1b});rebuildPlayer();kaching();toast('Pompier prêt à l\'action!')},1.3);
   {const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,4,10),chrome);pole.position.set(ox+7,2,oz+2);scene.add(pole);f(1.6,0.05,1.6,0x424242,7,2,3.95,false)}
   spot(7,3.2,'Glisser sur le poteau',()=>{fade(()=>{player.position.set(ox+7.4,3.2,oz+2);face=PI;polSlide=t})},1.1);
   f(3,0.8,1.4,0x8d6e63,4,3.5);for(const [x,z,r] of [[2.7,3.5,PI/2],[5.3,3.5,-PI/2]])seat(x,z,r,0.48,[x+Math.sin(r)*-1,z]);
   for(const [x,z,r] of [[2.7,2.4,PI/2],[5.3,2.4,-PI/2]]){const ff=person(0xd4a017,0x263238,SKINS[(x>4?1:3)],0x3b2a1a,x>4,{top:'t',plain:true,hat:'cap',hatC:0xc62828});ff.position.set(ox+x,0.48-0.8*ff.userData.hs,oz+z+1.1);ff.rotation.y=r;ff.userData.legs.forEach(l=>l.rotation.x=-PI/2);const ph=x;anim(()=>{ff.userData.arms[1].rotation.x=-0.6-Math.max(0,Math.sin(t*1.4+ph))*1})}
   {const al=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.25,0.1,16).rotateX(PI/2),M(0xc62828,0.3));al.position.set(ox+8,2,oz-7.85);scene.add(al)}
   spot(8,-6.6,'Sonner l\'alarme',()=>{for(let k=0;k<6;k++)tone(k%2?700:950,0.28,k*0.3,'square',0.06);toast('ALERTE! Tout le monde au camion!')},1.2);
   {const cp=npc(-1,4,PI*0.8,{top:'t',hat:'cap',hatC:0xc62828},false,0xd4a017,0x263238);anim(()=>{cp.userData.arms[0].rotation.x=-0.4+Math.sin(t*1.5)*0.3})}}
  curWhere=cw}
/* ---------- château d'eau destructible ---------- */
const WT={g:null,piv:null,legs:[],tank:null,c:null,st:0,ang:0,va:0,ax:null,dir:null,t0:0,debris:[],flood:null,spray:null,home:null};
function buildWaterTower(){const g=new THREE.Group();g.position.set(45,0,-140);const lm=M(0x90a4ae,0.5,0.6);
  for(const [a,c] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.15,12,8),lm);lg.position.set(a*2,6,c*2);lg.castShadow=true;g.add(lg);WT.legs.push(lg)}
  for(const y of [4,8])for(const [a,c,r] of [[0,-2,0],[0,2,0],[-2,0,PI/2],[2,0,PI/2]]){const br=new THREE.Mesh(new THREE.BoxGeometry(4,0.1,0.1),lm);br.position.set(a,y,c);br.rotation.y=r;g.add(br);WT.legs.push(br)}
  const tk=new THREE.Group();tk.position.y=14;const body=new THREE.Mesh(new THREE.CylinderGeometry(3.5,3.5,4,20),M(0x90caf9,0.4,0.5));body.castShadow=true;tk.add(body);const cp=new THREE.Mesh(new THREE.ConeGeometry(3.6,1.5,20),M(0x607d8b,0.5));cp.position.y=2.7;tk.add(cp);
  const tl=label('PETITEVILLE','#90caf9','#0d47a1',6,1,tk);tl.position.set(0,0,3.56);g.add(tk);WT.tank=tk;scene.add(g);WT.g=g;
  WT.c={x0:42.5,x1:47.5,z0:-142.5,z1:-137.5,wt:true};colliders.push(WT.c);WT.home=true}
function wtCollapse(vx,vz){if(WT.st)return;const d=Math.hypot(vx,vz)||1;WT.dir=new THREE.Vector3(vx/d,0,vz/d);WT.st=1;WT.t0=t;WT.c.dead=true;WT.ang=0;WT.va=0.15;
  const pv=new THREE.Group();pv.position.set(45+WT.dir.x*2,0,-140+WT.dir.z*2);scene.add(pv);pv.attach(WT.g);WT.piv=pv;WT.ax=new THREE.Vector3(WT.dir.z,0,-WT.dir.x);
  shake=Math.max(shake,0.6);noise(0.5,200,1);toast('CRAC! Le château d\'eau va tomber!');
  const a=ac();if(a){const o=a.createOscillator(),g2=a.createGain(),t0=a.currentTime;o.type='sawtooth';o.frequency.setValueAtTime(90,t0);o.frequency.linearRampToValueAtTime(45,t0+2.2);g2.gain.setValueAtTime(0.0001,t0);g2.gain.linearRampToValueAtTime(0.12,t0+0.3);g2.gain.linearRampToValueAtTime(0.0001,t0+2.4);const f=a.createBiquadFilter();f.type='lowpass';f.frequency.value=400;o.connect(f).connect(g2).connect(MASTER||a.destination);o.start(t0);o.stop(t0+2.5)}
  WT.legs.slice(0,4).forEach((lg,i)=>{const front=(lg.position.x*WT.dir.x+lg.position.z*WT.dir.z)<0;lg.userData.bend=front?0.35:0.1})}
function wtImpact(){WT.st=2;WT.t0=t;const tk=WT.tank,wp=new THREE.Vector3();tk.getWorldPosition(wp);shake=1;noise(0.8,120,1);noise(2.5,700,0.6);noise(3,2500,0.25);toast('SPLASH! Le château d\'eau s\'écroule!');
  tk.visible=false;
  for(let k=0;k<14;k++){const sh=new THREE.Mesh(new THREE.CylinderGeometry(3.5,3.5,1.2+Math.random(),5,1,true,Math.random()*6,0.6+Math.random()*0.5),new THREE.MeshStandardMaterial({color:k%4?0x90caf9:0x607d8b,roughness:0.5,metalness:0.4,side:THREE.DoubleSide}));sh.position.copy(wp).add(new THREE.Vector3((Math.random()-0.5)*3,1+Math.random()*2,(Math.random()-0.5)*3));sh.scale.setScalar(0.5);scene.add(sh);
    WT.debris.push({m:sh,v:new THREE.Vector3((Math.random()-0.5)*14+WT.dir.x*6,4+Math.random()*7,(Math.random()-0.5)*14+WT.dir.z*6),w:new THREE.Vector3(Math.random()*6,Math.random()*6,Math.random()*6)})}
  WT.legs.forEach(lg=>{const wpos=new THREE.Vector3(),q=new THREE.Quaternion();lg.getWorldPosition(wpos);lg.getWorldQuaternion(q);scene.attach(lg);WT.debris.push({m:lg,v:new THREE.Vector3((Math.random()-0.5)*4,Math.random()*3,(Math.random()-0.5)*4),w:new THREE.Vector3((Math.random()-0.5)*3,(Math.random()-0.5)*2,(Math.random()-0.5)*3),leg:true})});
  const fm=new THREE.Mesh(new THREE.CircleGeometry(1,48),new THREE.MeshStandardMaterial({color:0x4fc3f7,transparent:true,opacity:0.7,roughness:0.05,metalness:0.2,depthWrite:false}));fm.rotation.x=-PI/2;fm.position.set(wp.x,0.06,wp.z);scene.add(fm);WT.flood={m:fm,x:wp.x,z:wp.z};
  const N=900,geo=new THREE.BufferGeometry(),pos=new Float32Array(N*3),vel=new Float32Array(N*3);for(let i=0;i<N;i++){pos[i*3]=wp.x+(Math.random()-0.5)*4;pos[i*3+1]=wp.y+(Math.random()-0.5)*2;pos[i*3+2]=wp.z+(Math.random()-0.5)*4;const a2=Math.random()*PI*2,sp=3+Math.random()*12;vel[i*3]=Math.cos(a2)*sp+WT.dir.x*4;vel[i*3+1]=2+Math.random()*9;vel[i*3+2]=Math.sin(a2)*sp+WT.dir.z*4}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));const pts=new THREE.Points(geo,new THREE.PointsMaterial({color:0xd6f2ff,size:0.35,transparent:true,opacity:0.9,depthWrite:false}));pts.frustumCulled=false;scene.add(pts);WT.spray={pts,vel}}
function updateWaterTower(dt){if(!WT.g)return;
  if(WT.st===1){const k=t-WT.t0;WT.legs.slice(0,4).forEach(lg=>{if(lg.userData.bend)lg.rotation.z=Math.min(lg.userData.bend,k*0.5)*(lg.position.x>0?1:-1)});
    if(k>0.4){WT.va+=dt*(1.2+Math.sin(WT.ang)*6);WT.ang+=WT.va*dt;WT.piv.quaternion.setFromAxisAngle(WT.ax,WT.ang);if(WT.ang>=1.42)wtImpact()}}
  if(WT.st>=2){const k=t-WT.t0;
    for(const d of WT.debris){if(d.rest)continue;d.v.y-=9.8*dt;d.m.position.addScaledVector(d.v,dt);d.m.rotation.x+=d.w.x*dt;d.m.rotation.y+=d.w.y*dt;d.m.rotation.z+=d.w.z*dt;
      _bx.setFromObject(d.m);if(_bx.min.y<0){d.m.position.y-=_bx.min.y;if(d.v.y<-2){d.v.y*=-0.25;d.v.x*=0.5;d.v.z*=0.5;d.w.multiplyScalar(0.5);noise(0.1,d.leg?400:900,0.25)}else{d.v.set(0,0,0);d.w.multiplyScalar(0.6);if(d.w.length()<0.2)d.rest=true}}}
    if(WT.spray){const pa=WT.spray.pts.geometry.attributes.position.array,v=WT.spray.vel;for(let i=0;i<v.length;i+=3){v[i+1]-=9.8*dt;pa[i]+=v[i]*dt;pa[i+1]+=v[i+1]*dt;pa[i+2]+=v[i+2]*dt;if(pa[i+1]<0.05){pa[i+1]=0.05;v[i]*=0.9;v[i+2]*=0.9;v[i+1]=0}}WT.spray.pts.geometry.attributes.position.needsUpdate=true;WT.spray.pts.material.opacity=Math.max(0,0.9-k*0.2);if(k>5){scene.remove(WT.spray.pts);WT.spray=null}}
    if(WT.flood){const F=WT.flood,r=Math.min(18,1+k*6*Math.exp(-k*0.15));F.m.scale.setScalar(r);F.m.material.opacity=k<15?0.7:Math.max(0,0.7-(k-15)*0.05);
      const front=r;for(const c2 of cars){const dx=c2.position.x-F.x,dz=c2.position.z-F.z,dd=Math.hypot(dx,dz);if(dd<front&&dd>front-3&&k<4){c2.userData.vx+=dx/dd*dt*12;c2.userData.vz+=dz/dd*dt*12}}
      const pdx=player.position.x-F.x,pdz=player.position.z-F.z,pd=Math.hypot(pdx,pdz);if(inside<0&&pd<r&&k<12&&t-(WT.wet||0)>3){WT.wet=t;toast(driving?'Ton auto patauge dans l\'eau!':'Tout trempé! L\'eau t\'arrive aux chevilles.');if(!driving&&k<4){player.position.x+=pdx/pd*0.6;player.position.z+=pdz/pd*0.6}}
      if(k>30){scene.remove(F.m);WT.flood=null}}
    if(k>90&&Math.hypot(player.position.x-45,player.position.z+140)>45){wtReset()}}}
function wtReset(){WT.debris.forEach(d=>scene.remove(d.m));WT.debris=[];if(WT.piv){scene.remove(WT.piv)}if(WT.g)scene.remove(WT.g);WT.legs=[];WT.st=0;WT.piv=null;const i=colliders.indexOf(WT.c);if(i>=0)colliders.splice(i,1);buildWaterTower()}
/* ---------- zone industrielle + Boulangerie St-Méthode ---------- */
const usine={on:true,speed:1.2,count:0,loaves:[],path:[],len:0,belts:[],board:null,boardCv:null,fork:null,arm:null,last:-1};
function stripeTex(c1,c2){const cv=document.createElement('canvas');cv.width=64;cv.height=64;const g=cv.getContext('2d');g.fillStyle=c1;g.fillRect(0,0,64,64);g.fillStyle=c2;for(let i=0;i<4;i++)g.fillRect(0,i*16,64,5);const tx=new THREE.CanvasTexture(cv);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.encoding=THREE.sRGBEncoding;return tx}
function bagTex(){const cv=document.createElement('canvas');cv.width=128;cv.height=64;const g=cv.getContext('2d');g.fillStyle='#f4f8ff';g.fillRect(0,0,128,64);g.fillStyle='#1565c0';g.fillRect(0,0,128,14);g.fillRect(0,50,128,14);g.fillStyle='#c62828';g.font='bold 15px sans-serif';g.fillText('St-Méthode',22,38);const tx=new THREE.CanvasTexture(cv);tx.encoding=THREE.sRGBEncoding;return tx}
function drawUsineBoard(){const c=usine.boardCv,g=c.getContext('2d');g.fillStyle='#0b1a2e';g.fillRect(0,0,512,160);g.fillStyle='#4fc3f7';g.font='bold 28px sans-serif';g.fillText('BOULANGERIE ST-MÉTHODE',20,40);g.fillStyle='#fff';g.font='bold 34px monospace';g.fillText('Pains produits : '+usine.count,20,92);g.fillStyle=usine.on?'#76ff03':'#ff5252';g.font='bold 24px sans-serif';g.fillText(usine.on?'● LIGNE EN MARCHE · cadence x'+usine.speed.toFixed(1):'● LIGNE ARRÊTÉE',20,138);usine.board.needsUpdate=true}
function buildIndustrie(){
  const cw=curWhere;curWhere=-1;const cm=TM(T.concrete(),'cc');
  {const am=TM(T.asphalt(),'asph4',{roughness:0.95});am.map=am.map.clone();am.map.repeat.set(2,20);am.map.needsUpdate=true;const rd=new THREE.Mesh(new THREE.PlaneGeometry(8,60),am);rd.rotation.x=-PI/2;rd.position.set(0,0.021,-125);rd.receiveShadow=true;scene.add(rd);
   for(let z=-98;z>-154;z-=6)box(0.2,0.01,2.4,0xf2cc3a,0,0.03,z,{shadow:false});for(const x of [-5.5,5.5])box(3,0.15,58,0,x,0,-124,{mat:cm,ts:3,shadow:false});
   const l=label('ZONE INDUSTRIELLE','#455a64','#ffeb3b',4.4,0.8);l.position.set(7.4,2.6,-97);l.rotation.y=-PI/2;box(0.12,2.2,0.12,0x5d4037,7.4,0,-95.6);box(0.12,2.2,0.12,0x5d4037,7.4,0,-98.4);
   const lot=new THREE.Mesh(new THREE.PlaneGeometry(40,58),am.clone());lot.material.map=am.map.clone();lot.material.map.repeat.set(8,12);lot.material.map.needsUpdate=true;lot.rotation.x=-PI/2;lot.position.set(-27,0.015,-125);lot.receiveShadow=true;scene.add(lot);
   const lot2=lot.clone();lot2.position.x=27;scene.add(lot2)}
  const IU=B.length;B.push({n:'Boulangerie St-Méthode',k:'usine'});
  placeBld(IU,-27,-125,PI/2,26,30,(g,w,d)=>{const P={parent:g};box(w,8,d,0,0,0,0,{...P,mat:TM(T.paint(0xeceff1),'pwusine')});box(w+0.5,0.5,d+0.5,0x1565c0,0,8,0,P);
    for(let k=0;k<5;k++)box(w-0.2,0.06,0.15,0xb0bec5,0,1.5+k*1.4,d/2+0.02,P);box(3,3.2,0.1,0x1565c0,0,0,d/2+0.06,P);box(2.4,2.6,0.05,0,0,0,d/2+0.13,{...P,mat:glassMat});box(0.06,2.6,0.07,0x1565c0,0,0,d/2+0.16,P);box(4.4,0.25,2.4,0x1565c0,0,3.3,d/2+1.2,P);for(const x of [-2,2])box(0.15,3.3,0.15,0x1565c0,x,0,d/2+2.3,P);{const e=label('ENTRÉE','#ffffff','#1565c0',2,0.45,g);e.position.set(0,3.05,d/2+2.42)}
    const l=label('BOULANGERIE ST-MÉTHODE','#1565c0','#ffffff',12,1.6,g);l.position.set(0,6.4,d/2+0.08);
    const wheat=label('🌾 Pain de chez nous depuis 1947','#ffffff','#c62828',7,0.8,g);wheat.position.set(0,4.5,d/2+0.08);
    for(const x of [-9,9]){box(5,4,0.2,0x78909c,x,0,d/2+0.08,P);for(let k=0;k<8;k++)box(4.8,0.05,0.06,0x546e7a,x,0.25+k*0.48,d/2+0.2,P);box(5.4,1,1.2,0x9e9e9e,x,0,d/2+0.7,P);for(const dx of [-2.2,2.2])box(0.3,0.35,0.15,0xfdd835,x+dx,0.6,d/2+1.33,P);const q=label('QUAI DE CHARGEMENT','#37474f','#fdd835',4.2,0.5,g);q.position.set(x,4.4,d/2+0.12)}
    for(const z of [-8,0,8]){const ch=new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.7,4,12),M(0x9e9e9e,0.4,0.6));ch.position.set(z,10,-6);g.add(ch)}});
  buildWaterTower();
  for(let k=0;k<6;k++){const pl=box(1.2,0.15,1.2,0x8d6e4a,14+k*1.5,0,-118);for(let j=0;j<2;j++)box(1,0.4,1,0xd7b98e,14+k*1.5,0.15+j*0.4,-118)}
  /* intérieur de l'usine */
  {const S=shell(IU,40,24,0xeef2f5,checker('#cfd8dc','#b0bec5'),6);const {f,spot,npc,anim}=S,ox=S.ox,oz=S.oz;
   const P0=[[-15,-8],[14,-8],[14,-2],[-14,-2],[-14,4],[15,4]].map(([x,z])=>new THREE.Vector3(ox+x,1.05,oz+z));usine.path=P0;let L=0;for(let i=1;i<P0.length;i++)L+=P0[i].distanceTo(P0[i-1]);usine.len=L;
   const beltTex=stripeTex('#263238','#37474f');beltTex.repeat.set(1,8);
   for(let i=1;i<P0.length;i++){const a=P0[i-1],b=P0[i],len=a.distanceTo(b),mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,alongX=Math.abs(b.x-a.x)>0.1;const m=new THREE.MeshStandardMaterial({map:beltTex.clone(),roughness:0.6});m.map.needsUpdate=true;m.map.repeat.set(alongX?len:1,alongX?1:len);usine.belts.push({m,dir:alongX?Math.sign(b.x-a.x):Math.sign(b.z-a.z),alongX});
     const belt=new THREE.Mesh(new THREE.BoxGeometry(alongX?len+1:1.1,0.12,alongX?1.1:len+1),m);belt.position.set(mx,0.95,mz);belt.receiveShadow=true;scene.add(belt);
     for(const s2 of [-1,1]){const rail=new THREE.Mesh(new THREE.BoxGeometry(alongX?len+1:0.06,0.12,alongX?0.06:len+1),M(0xb0bec5,0.3,0.8));rail.position.set(mx+(alongX?0:s2*0.58),1.05,mz+(alongX?s2*0.58:0));scene.add(rail)}
     const nl=Math.floor(len/2.5);for(let k=0;k<=nl;k++){const t2=k/Math.max(1,nl),lx=a.x+(b.x-a.x)*t2,lz=a.z+(b.z-a.z)*t2;for(const s2 of [-1,1]){const lg=new THREE.Mesh(gc('beltleg',()=>new THREE.BoxGeometry(0.08,0.9,0.08)),M(0x78909c,0.4,0.6));lg.position.set(lx+(alongX?0:s2*0.5),0.45,lz+(alongX?s2*0.5:0));scene.add(lg)}}
     colliders.push({x0:Math.min(a.x,b.x)-0.6,x1:Math.max(a.x,b.x)+0.6,z0:Math.min(a.z,b.z)-0.6,z1:Math.max(a.z,b.z)+0.6})}
   /* machines */
   f(2.6,1.4,2.6,0xb0bec5,-17.6,-8);{const bowl=new THREE.Mesh(new THREE.CylinderGeometry(1.1,0.9,1,20,1,true),new THREE.MeshStandardMaterial({color:0xcfd8dc,metalness:0.8,roughness:0.25,side:THREE.DoubleSide}));bowl.position.set(ox-17.6,1.9,oz-8);scene.add(bowl);const dough=new THREE.Mesh(new THREE.SphereGeometry(0.85,16,10),M(0xf3e0b5,0.9));dough.scale.y=0.45;dough.position.set(ox-17.6,1.75,oz-8);scene.add(dough);
     const hook=new THREE.Mesh(new THREE.TorusGeometry(0.4,0.06,8,16,PI*1.4),chrome);hook.position.set(ox-17.6,2.1,oz-8);scene.add(hook);f(0.3,3,0.3,0x90a4ae,-18.9,-8);f(1.6,0.3,0.3,0x90a4ae,-18.1,-8,3);anim(()=>{if(usine.on){hook.rotation.y+=0.12*usine.speed;dough.rotation.y+=0.05*usine.speed;dough.scale.x=1+Math.sin(t*4)*0.05}})}
   {const l=label('PÉTRIN','#37474f','#fff',2,0.45);l.position.set(ox-17.6,3.4,oz-6.7)}
   f(2,1.9,1.6,0x90a4ae,-11,-8,0.9,false);{const lt=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,6),emit(0x76ff03));lt.position.set(ox-11,2.95,oz-7.2);scene.add(lt);anim(()=>lt.visible=usine.on&&Math.sin(t*6)>0);const l=label('DIVISEUSE','#37474f','#fff',2,0.45);l.position.set(ox-11,3.4,oz-7.1)}
   f(5,2.6,1.8,0xffe0b2,-1,-8,0.9,false);{const win=new THREE.Mesh(new THREE.PlaneGeometry(4.4,1.4),new THREE.MeshStandardMaterial({color:0xffcc80,emissive:0xff9800,emissiveIntensity:0.5,transparent:true,opacity:0.6}));win.position.set(ox-1,2.3,oz-7.08);scene.add(win);const l=label('ÉTUVE (levée)','#37474f','#fff',2.6,0.45);l.position.set(ox-1,3.85,oz-7.05)}
   f(12,2.4,2,0x5d4037,1,-2,0.9,false);for(const x of [-5,7]){const gl=new THREE.Mesh(new THREE.PlaneGeometry(0.1,1.2),emit(0xff6d00));gl.position.set(ox+x,1.5,oz-0.98);scene.add(gl)}{const glow=new THREE.Mesh(new THREE.PlaneGeometry(10,0.5),new THREE.MeshBasicMaterial({color:0xff6d00,transparent:true,opacity:0.7}));glow.position.set(ox+1,1.35,oz-0.98);scene.add(glow);anim(()=>glow.material.opacity=0.5+Math.sin(t*7)*0.2);const l=label('FOUR TUNNEL 230 °C','#b71c1c','#fff',3.6,0.55);l.position.set(ox+1,3.6,oz-0.97);const ol=new THREE.PointLight(0xff8a3d,1.2,8);ol.position.set(ox+1,1.6,oz);scene.add(ol)}
   {const sp=new THREE.Group();sp.position.set(ox-14,0,oz+1);for(let k=0;k<5;k++){const ring=new THREE.Mesh(new THREE.TorusGeometry(1.3,0.06,6,24),M(0xb0bec5,0.3,0.8));ring.rotation.x=PI/2;ring.position.y=0.8+k*0.5;sp.add(ring)}const col=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.15,3.5,10),M(0x78909c,0.4,0.6));col.position.y=1.75;sp.add(col);scene.add(sp);anim(()=>{if(usine.on)sp.rotation.y+=0.01*usine.speed});const l=label('REFROIDISSEUR','#37474f','#fff',2.6,0.45);l.position.set(ox-16.2,3.6,oz+1)}
   f(1.8,1.8,1.6,0xeceff1,2,4,0.9,false);{const bl=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,0.03,24).rotateX(PI/2),chrome);bl.position.set(ox+2,1.5,oz+3.15);scene.add(bl);anim(()=>{if(usine.on)bl.rotation.z+=0.4});const l=label('TRANCHEUSE','#37474f','#fff',2.2,0.45);l.position.set(ox+2,3.2,oz+3.15)}
   f(2.2,2,1.8,0x1565c0,9,4,0.9,false);{const l=label('ENSACHEUSE','#1565c0','#fff',2.2,0.45);l.position.set(ox+9,3.4,oz+3.08)}
   f(2.4,0.15,2.4,0x8d6e4a,17,4);const crate=[];for(let k=0;k<6;k++){const cr=new THREE.Mesh(new THREE.BoxGeometry(1,0.4,0.7),M(0x1565c0,0.6));cr.position.set(ox+16.5+(k%2)*1.05,0.35+Math.floor(k/2)*0.42,oz+4);cr.visible=false;scene.add(cr);crate.push(cr)}usine.crate=crate;
   {const arm=new THREE.Group();arm.position.set(ox+15.5,0,oz+6.2);const base=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.5,0.6,12),M(0xff6f00,0.4));base.position.y=0.3;arm.add(base);const a1=new THREE.Group();a1.position.y=0.6;const s1=new THREE.Mesh(new THREE.BoxGeometry(0.2,1.6,0.2),M(0xff8f00,0.4));s1.position.y=0.8;a1.add(s1);const a2=new THREE.Group();a2.position.y=1.6;const s2=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.16,1.4),M(0xff8f00,0.4));s2.position.z=-0.7;a2.add(s2);a1.add(a2);arm.add(a1);scene.add(arm);usine.arm={a1,a2,arm};const l=label('ROBOT PALETTISEUR','#e65100','#fff',2.6,0.45);l.position.set(ox+15.5,3,oz+7)}
   /* tableau de production */
   usine.boardCv=document.createElement('canvas');usine.boardCv.width=512;usine.boardCv.height=160;usine.board=new THREE.CanvasTexture(usine.boardCv);usine.board.encoding=THREE.sRGBEncoding;{const bd=new THREE.Mesh(new THREE.PlaneGeometry(6,1.9),new THREE.MeshBasicMaterial({map:usine.board}));bd.position.set(ox,4.4,oz-11.85);scene.add(bd)}drawUsineBoard();
   f(2.4,1.1,0.8,0x37474f,-6,9.5);{const sc=new THREE.Mesh(new THREE.PlaneGeometry(1.8,0.7),emit(0x4fc3f7));sc.position.set(ox-6,1.5,oz+9.08);sc.rotation.x=-0.4;scene.add(sc)}
   spot(-6,8.4,'Panneau de contrôle : démarrer / arrêter la ligne',()=>{usine.on=!usine.on;drawUsineBoard();tone(usine.on?880:330,0.2,0,'square',0.06);toast(usine.on?'La ligne de production redémarre!':'Ligne de production arrêtée.')},1.4);
   spot(-3.4,8.4,'Changer la cadence',()=>{usine.speed=usine.speed>=2.4?0.6:+(usine.speed+0.6).toFixed(1);drawUsineBoard();toast('Cadence de la ligne : x'+usine.speed.toFixed(1))},1.2);
   spot(12,5.6,'Goûter un pain tout chaud',()=>{hold('painfrais');toast('Pain blanc St-Méthode tout chaud… miam!')},1.3);
   spot(-1,-5.6,'Inspecter la qualité',()=>toast(['Croûte parfaite, mie moelleuse : conforme!','Pâte bien levée, température idéale.','Poids vérifié : 675 g, parfait!','Un pain un peu pâle… on monte le four de 2 °C.'][Math.floor(Math.random()*4)]),1.4);
   spot(17,9,'Mettre une palette de pains dans un camion (+5 $)',()=>{if(usine.count-usine.last<12)return toast('Pas assez de pains : attends que la ligne en produise plus.');usine.last=usine.count;money+=5;hud();kaching();usine.crate.forEach(c=>c.visible=false);toast('Palette chargée pour l\'épicerie! +5 $')},1.4);
   for(let k=0;k<4;k++)f(0.8,2,0.5,0x90a4ae,-18+k*0.9,10.9);{const hn=npc(-15.5,9.5,PI,{top:'long',hat:'beanie',hatC:0xffffff},true,0xffffff,0x37474f)}
   for(const [x,z,r,fe] of [[-9,-6.4,PI,false],[3.5,-0.6,PI,true],[2,5.6,0,true],[9,5.6,0,false],[-17.6,-6,PI,false]]){const w=npc(x,z,r,{top:'long',hat:'beanie',hatC:0xffffff},fe,0xffffff,0x455a64);const ph=x;anim(()=>{w.userData.arms[1].rotation.x=-0.9+Math.sin(t*2+ph)*0.35;w.userData.arms[0].rotation.x=-0.7})}
   {const sup=npc(5,9,PI*1.1,{top:'jacket'},false,0x1565c0,0x263238);anim(()=>{sup.rotation.y=PI+Math.sin(t*0.4)*0.8})}
   {const fk=new THREE.Group();const bd=new THREE.Mesh(new THREE.BoxGeometry(1.2,1,1.8),M(0xfdd835,0.5));bd.position.y=0.7;fk.add(bd);const mast=new THREE.Mesh(new THREE.BoxGeometry(1,2.4,0.12),M(0x424242,0.6));mast.position.set(0,1.4,1);fk.add(mast);const fork=new THREE.Group();for(const s2 of [-0.3,0.3]){const t2=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.06,1.1),M(0x9e9e9e,0.4,0.7));t2.position.set(s2,0,1.6);fork.add(t2)}const pal=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.6,1),M(0x1565c0,0.6));pal.position.set(0,0.33,1.6);fork.add(pal);fork.position.y=0.25;fk.add(fork);fk.position.set(ox-6,0,oz+8);for(const [a,c] of [[-0.6,-0.6],[0.6,-0.6],[-0.6,0.6],[0.6,0.6]]){const wh=new THREE.Mesh(gc('fkw',()=>new THREE.CylinderGeometry(0.25,0.25,0.2,12).rotateZ(PI/2)),M(0x111111,0.8));wh.position.set(a,0.25,c);fk.add(wh)}scene.add(fk);usine.fork={g:fk,fork,ox,oz}}}
  /* camions de livraison */
  for(const [x,z,h] of [[-14,-143,PI/2],[-14,-147,PI/2]]){const k=makeCar(0xffffff,'camion');k.position.set(x,0,z);k.rotation.y=k.userData.h=h;k.userData.spawn=[x,z,h];cars.push(k);for(const s2 of [-1,1]){const l=label('ST-MÉTHODE','#ffffff','#1565c0',3.6,0.8,k);l.position.set(s2*1.12,1.9,-0.6);l.rotation.y=s2*PI/2}}
  curWhere=cw}
function updateUsine(dt){if(inside<0||!usine.path.length||B[inside].k!=='usine')return;const U=usine,v=U.on?1.4*U.speed:0;
  for(const b of U.belts){if(b.alongX)b.m.map.offset.x-=b.dir*v*dt*0.5;else b.m.map.offset.y+=b.dir*v*dt*0.5}
  if(!U.geo){U.geo={dough:new THREE.SphereGeometry(0.22,12,8),loaf:new THREE.BoxGeometry(0.5,0.28,0.3)};U.mat={dough:M(0xf3e0b5,0.9),raw:M(0xefd9a8,0.9),baked:M(0xb5651d,0.6),sliced:new THREE.MeshStandardMaterial({map:stripeTex('#c4762a','#f5deb3'),roughness:0.7}),bag:new THREE.MeshStandardMaterial({map:bagTex(),roughness:0.4})};U.mat.sliced.map.repeat.set(4,1);U.mat.sliced.map.rotation=PI/2}
  const gap=1.6,n=Math.floor(U.len/gap);while(U.loaves.length<n){const m=new THREE.Mesh(U.geo.dough,U.mat.dough);m.castShadow=true;scene.add(m);U.loaves.push({m,s:U.loaves.length*gap})}
  const seg=[];let acc=0;for(let i=1;i<U.path.length;i++){const l=U.path[i].distanceTo(U.path[i-1]);seg.push([acc,l]);acc+=l}
  for(const L of U.loaves){L.s+=v*dt;if(L.s>U.len){L.s-=U.len;U.count++;if(U.count%3===0)drawUsineBoard();const vis=U.crate.filter(c=>c.visible).length;if(U.count%2===0&&vis<6)U.crate[vis].visible=true}
    let i=0;while(i<seg.length-1&&L.s>seg[i][0]+seg[i][1])i++;const k=(L.s-seg[i][0])/seg[i][1],a=U.path[i],b=U.path[i+1];L.m.position.set(a.x+(b.x-a.x)*k,1.18,a.z+(b.z-a.z)*k);L.m.rotation.y=Math.abs(b.x-a.x)>0.1?0:PI/2;
    const lx=L.m.position.x-B[inside].ox;let st;if(i===0)st=lx<-11?'dough':lx<1.5?'dough2':'raw';else if(i===1)st='raw';else if(i===2)st=lx>1?'raw':'baked';else if(i===3)st='baked';else st=lx<2?'baked':lx<9?'sliced':'bag';
    if(st==='dough'||st==='dough2'){L.m.geometry=U.geo.dough;L.m.material=U.mat.dough;L.m.scale.set(st==='dough2'?1.1:0.8,st==='dough2'?0.7:0.8,1)}else{L.m.geometry=U.geo.loaf;L.m.material=U.mat[st];L.m.scale.set(st==='bag'?1.15:1,st==='bag'?1.15:1,st==='bag'?1.1:1)}}
  if(U.arm){const q=t*1.2*(U.on?U.speed:0);U.arm.a1.rotation.y=Math.sin(q)*1.2;U.arm.a2.rotation.x=Math.sin(q*2)*0.3}
  if(U.fork){const q=(t*0.08)%1,F=U.fork,ox=F.ox;const x=ox+(q<0.5?-6+q*2*20:14-(q-0.5)*2*20),z=F.oz+8;F.g.position.set(x,0,z);F.g.rotation.y=q<0.5?PI/2:-PI/2;F.fork.position.y=0.25+Math.max(0,Math.sin(q*PI*4))*0.6}}
function buildIndusInteriors(){
  const cw=curWhere;curWhere=-1;
  const defs=[[25,-110,14,10,0x8d6e63,'SCIERIE BEAUCE','Scierie Beauce','scierie']];
  for(const [x,z,w,d,c,sign,n,k] of defs){const i=B.length;B.push({n,k});
    placeBld(i,x,z,-PI/2,d,w,(g,W,D)=>{const P={parent:g};box(W,6,D,c,0,0,0,P);box(W+0.3,0.3,D+0.3,0x37474f,0,6,0,P);box(2.2,2.8,0.1,0x37474f,0,0,D/2+0.06,P);box(4,3.8,0.08,0x546e7a,W/2-3,0,D/2+0.05,P);const l=label(sign,'#37474f','#ffffff',Math.min(W-1,8),1,g);l.position.set(0,4.6,D/2+0.06)});
    const S=shell(i,20,14,0xeceff1,TM(T.concrete(),'cc'),5);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
    if(k==='scierie'){f(14,0.9,1.2,0x546e7a,-1,-3);const blade=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.9,0.04,28).rotateX(PI/2),chrome);blade.position.set(ox+1,1.3,oz-3);scene.add(blade);f(0.8,1.6,1.6,0xffa000,1,-3,0.9,false);
      const logs=[];for(let k2=0;k2<3;k2++){const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,2.4,12).rotateZ(PI/2),M(0x8d6e4a,0.9));lg.position.set(ox-7+k2*5,1.2,oz-3);scene.add(lg);logs.push(lg)}
      anim(()=>{blade.rotation.z+=0.5;logs.forEach(lg=>{lg.position.x+=0.03;if(lg.position.x>ox+6)lg.position.x=ox-8;lg.material.color.setHex(lg.position.x>ox+1?0xd7b98e:0x8d6e4a)})});
      for(let k2=0;k2<4;k2++)for(let j=0;j<5;j++)f(3,0.12,0.25,0xd7b98e,6,2.5+j*0.3,0.1+k2*0.13,false);for(let k2=0;k2<5;k2++){const lg=new THREE.Mesh(gc('logp',()=>new THREE.CylinderGeometry(0.32,0.32,3,12).rotateZ(PI/2)),M(0x795548,0.9));lg.position.set(ox-6,0.32+(k2>2?0.55:0),oz+3+(k2%3)*0.65);scene.add(lg)}colliders.push({x0:ox-7.6,x1:ox-4.4,z0:oz+2.6,z1:oz+5});
      spot(1,-1.6,'Scier une bille de bois',()=>{noise(1.2,1800,0.3);noise(1.2,600,0.2);toast('Bzzzz! De belles planches d\'épinette.')},1.4);
      spot(6,1.4,'Sentir le bran de scie',()=>toast('Ça sent bon le bois frais de la Beauce!'),1.2);
      for(const [px,pz,r] of [[-3,-4.6,0],[4,0.5,PI]]){const wk=npc(px,pz,r,{top:'long',hat:'cap',hatC:0xff6f00},false,0xff7043,0x37474f);anim(()=>wk.userData.arms.forEach(a=>a.rotation.x=-0.8+Math.sin(t*3+px)*0.2))}}
    else if(k==='entrepot'){for(const xr of [-6,-2,2,6]){for(const y of [0,1.4,2.8])f(1.2,0.08,10,0xff6f00,xr,-0.5,y+0.1,false);for(const zz of [-5.4,4.4])f(0.1,4,0.1,0x1565c0,xr,zz);colliders.push({x0:ox+xr-0.65,x1:ox+xr+0.65,z0:oz-5.5,z1:oz+4.5});for(let j=0;j<12;j++){const y=[0,1.4,2.8][j%3];f(0.9,0.8,0.9,[0xd7b98e,0xbcaaa4,0xc8a97e][j%3],xr,-4.6+Math.floor(j/3)*2.6,y+0.18,false)}}
      {const fk=new THREE.Group();const bd=new THREE.Mesh(new THREE.BoxGeometry(1.1,1,1.7),M(0xfdd835,0.5));bd.position.y=0.7;fk.add(bd);const ms=new THREE.Mesh(new THREE.BoxGeometry(0.9,2.4,0.1),M(0x424242,0.6));ms.position.set(0,1.4,0.95);fk.add(ms);const bxx=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.8,0.9),M(0xd7b98e,0.9));bxx.position.set(0,0.7,1.5);fk.add(bxx);fk.position.set(ox-4,0,oz-4);scene.add(fk);anim(()=>{const q=(t*0.06)%1;fk.position.set(ox+(q<0.5?-4:4)+0,0,oz-4+((q*2)%1)*8);fk.rotation.y=q<0.5?0:PI;bxx.position.y=0.5+Math.max(0,Math.sin(t*1.5))*0.8})}
      spot(-4,5.6,'Faire l\'inventaire',()=>toast('Inventaire : '+(800+Math.floor(Math.random()*400))+' boîtes en stock.'),1.4);
      spot(0,5.6,'Prendre une boîte vide',()=>{toast('Pratique pour déménager!')},1.2);
      {const wk=npc(4,5.2,PI,{top:'t',hat:'cap',hatC:0x1565c0},true,0x1565c0,0x263238)}}
    else{for(const [sx,sz,sc] of [[-6,-3,0x6d4c41],[-6,1,0x37474f]]){f(3,0.5,1.1,sc,sx,sz);f(3,0.9,0.3,sc,sx,sz-0.6);seat(sx,sz,0,0.5,[sx,sz+1],'Essayer le sofa')}
      f(2,0.5,2.6,0xeceff1,-1.5,-3.6);f(2,1,0.12,0x8d6e4a,-1.5,-4.95);spot(-1.5,-1.8,'Essayer le lit',()=>fade(()=>{setPose('lie',ox-1.5,oz-3.8,0,'sleep',[ox-1.5,oz-1.8],0.5);toast('Matelas très confortable!')}),1.2);
      f(2,0.8,1.2,0xa1887f,2.5,-3);for(const s2 of [-1,1]){f(0.5,0.48,0.5,0x8d6e63,2.5+s2*1.4,-3);seat(2.5+s2*1.4,-3,-s2*PI/2,0.48,[2.5+s2*2.3,-3],'Essayer la chaise')}
      f(4,0.9,1.2,0x8d6e4a,6,3);for(let k2=0;k2<4;k2++)f(0.12,0.3,0.6,0x9e9e9e,4.5+k2*1,3,0.95,false);spot(6,1.8,'Fabriquer une chaise à l\'atelier',()=>{for(let k2=0;k2<5;k2++)noise(0.08,900,0.3);setTimeout(()=>toast('Une belle chaise en érable, faite à la main!'),600)},1.3);
      f(1.6,1,0.8,0xf5f5f5,-6,5);npc(-6,5.9,PI,{top:'jacket'},true,0x8e24aa);spot(-6,4,'Parler à la vendeuse',()=>toast(['Ce sofa est en solde cette semaine!','Fabriqué en Beauce depuis 1962.','Livraison gratuite à Petiteville!'][Math.floor(Math.random()*3)]),1.3);
      {const wk=npc(6,4.4,PI,{top:'long'},false,0x6d4c41,0x37474f);anim(()=>wk.userData.arms[1].rotation.x=-1+Math.abs(Math.sin(t*5))*0.6)}}}
  /* hall de l'hôtel */
  {const i=B.length;B.push({n:'Hôtel Petiteville',k:'hotel'});const T0=TOWER;B[i].door={x:56,z:T0.z1,nx:0,nz:1};B[i].exit=[56,T0.z1+1.9,0,PI];
   
   const S=shell(i,20,14,0xf3e5d0,checker('#efe6d8','#cbb994'),4);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
   f(5,1.15,1,0x5d4037,-4,-4);f(5.2,0.08,1.2,0xd4af37,-4,-4,1.15,false);npc(-4,-5,0,{uniform:'waiter'},true);
   spot(-4,-2.8,'Louer une chambre (10 $)',()=>{if(money<10)return toast('Il te faut 10 $.');money-=10;hud();kaching();fade(()=>{setFx(1.3,30,'Bien reposé');toast('Une bonne nuit à l\'hôtel… tu es en pleine forme!')})},1.4);
   for(const x of [3,6.5]){f(2.6,0.5,1,0x1565c0,x,1.5);f(2.6,0.9,0.3,0x1565c0,x,2.1);seat(x,1.4,PI,0.5,[x,0.4])}f(1.2,0.45,0.8,0x8d6e4a,4.75,0);
   for(const x of [-8.8,8.8]){const pl=new THREE.Mesh(blob(0.6),M(0x3f7a33,0.9));pl.position.set(ox+x,0.9,oz-5.6);scene.add(pl);f(0.6,0.5,0.6,0xd4af37,x,-5.6)}
   f(2.2,3,0.2,0xb0bec5,7,-6.85);{const l=label('ASCENSEUR','#111111','#f2c27b',2,0.4);l.position.set(ox+7,3.3,oz-6.7)}
   spot(7,-5.6,'Prendre l\'ascenseur',()=>hotelLift(),1.3);
   {const g2=npc(-8,3,PI/2,{top:'jacket'},false,0x263238);anim(()=>g2.rotation.y=PI/2+Math.sin(t*0.5)*0.4)}}
  /* silo */
  {const i=B.length;B.push({n:'Silo à grains',k:'silo'});const sx=-303,sz=24;B[i].door={x:sx,z:sz-2.45,nx:0,nz:-1};B[i].exit=[sx,sz-4.2,PI,0];box(1.2,2.2,0.1,0x37474f,sx,0,sz-2.45);
   const S=shell(i,10,10,0xb0bec5,TM(T.concrete(),'cc'),6);const {f,spot,anim}=S,ox=S.ox,oz=S.oz;
   const pile=new THREE.Mesh(new THREE.ConeGeometry(3.2,2.4,24),M(0xe0b84a,1));pile.position.set(ox,1.2,oz-1);scene.add(pile);colliders.push({x0:ox-2,x1:ox+2,z0:oz-3,z1:oz+1});
   for(let k=0;k<12;k++)f(0.6,0.05,0.08,0x5d4037,4.6,-2,0.3+k*0.45,false);for(const z of [-2.3,-1.7])f(0.08,5.6,0.08,0x5d4037,4.6,z,0,false);
   {const au=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.25,6,10),M(0x90a4ae,0.4,0.6));au.rotation.z=0.9;au.position.set(ox-2.5,3,oz+2);scene.add(au);anim(()=>au.rotation.x+=0.02)}
   spot(0,2,'Plonger les mains dans le grain',()=>{noise(0.8,2500,0.15);toast('Du bon blé doré… ça chatouille!')},1.4);
   spot(4,-0.8,'Grimper l\'échelle',()=>toast('De là-haut, on voit toute la ferme!'),1.2)}
  curWhere=cw}
/* ---------- maïs qui se couche + saut ---------- */
const corn={im:null,st:[],x0:-345,x1:-319,z0:1,z1:37,dm:new THREE.Object3D()};let jumpY=0,jumpVY=0,jumping=false;
function buildCorn(){const geo=new THREE.BoxGeometry(0.22,1.8,0.22);geo.translate(0,0.9,0);const lf=new THREE.BoxGeometry(0.7,0.04,0.12);lf.translate(0.3,1.1,0);lf.rotateY(0.8);const lf2=lf.clone();lf2.rotateY(PI*0.9);lf2.translate(0,0.25,0);
  const g=mergeGeos([geo,lf,lf2]);const m=new THREE.InstancedMesh(g,M(0xffffff,0.8),168);m.castShadow=true;m.receiveShadow=true;const col=new THREE.Color();let i=0;
  for(let r=0;r<12;r++)for(let k=0;k<14;k++){const S={x:-344+r*2.2+(Math.random()-0.5)*0.3,z:2+k*2.6+(Math.random()-0.5)*0.3,ry:Math.random()*6,ang:0,tg:0,ax:new THREE.Vector3(1,0,0),down:0,sc:0.85+Math.random()*0.3};corn.st.push(S);col.setHSL(0.22+Math.random()*0.05,0.55,0.3+Math.random()*0.08);m.setColorAt(i,col);i++}
  corn.im=m;scene.add(m);cornApply(true)}
function mergeGeos(list){const pos=[],nor=[],idx=[];let off=0;for(const g0 of list){const g=g0.index?g0.toNonIndexed():g0;const p=g.attributes.position.array,n=g.attributes.normal.array;for(let j=0;j<p.length;j++){pos.push(p[j]);nor.push(n[j])}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g}
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_up=new THREE.Vector3(0,1,0);
function cornApply(all){const d=corn.dm;corn.st.forEach((S,i)=>{if(!all&&!S.dirty)return;S.dirty=false;_q.setFromAxisAngle(S.ax,S.ang);_q2.setFromAxisAngle(_up,S.ry);d.quaternion.copy(_q).multiply(_q2);d.position.set(S.x,0,S.z);d.scale.set(1,S.sc,1);d.updateMatrix();corn.im.setMatrixAt(i,d.matrix)});corn.im.instanceMatrix.needsUpdate=true}
function updateCorn(dt){if(!corn.im||inside>=0)return;const P=player.position;let any=false;
  const near=(x,z)=>x>corn.x0-3&&x<corn.x1+3&&z>corn.z0-3&&z<corn.z1+3;
  for(const k of cars){if(!near(k.position.x,k.position.z))continue;const u=k.userData,sp=Math.hypot(u.vx,u.vz);if(sp<0.8)continue;const cc=carCircles(k);
    for(const S of corn.st){if(S.tg>1)continue;for(const [cx,cz] of cc){const dx=S.x-cx,dz=S.z-cz;if(dx*dx+dz*dz<(u.rad+0.35)**2){S.tg=1.45+Math.random()*0.1;S.down=t;S.ax.set(u.vz/sp,0,-u.vx/sp);u.vx*=0.985;u.vz*=0.985;if(sp>5&&Math.random()<0.6)cornLeaf(S.x,S.z,u.vx,u.vz);if(Math.random()<0.3)noise(0.08,1800,0.12);break}}}}
  if(!driving&&near(P.x,P.z))for(const S of corn.st){if(S.tg>1)continue;const dx=S.x-P.x,dz=S.z-P.z,d=Math.hypot(dx,dz);if(d<0.7){S.tg=0.45;S.ax.set(dz/(d||1),0,-dx/(d||1));S.down=t;if(Math.random()<0.05)noise(0.1,2500,0.06)}}
  for(const S of corn.st){if(S.tg<=1&&S.tg>0&&t-S.down>0.8)S.tg=0;if(S.tg>1&&t-S.down>70&&Math.hypot(P.x-S.x,P.z-S.z)>25&&!cars.some(k=>Math.hypot(k.position.x-S.x,k.position.z-S.z)<4))S.tg=0;
    if(Math.abs(S.ang-S.tg)>0.002){S.ang+=(S.tg-S.ang)*Math.min(1,dt*(S.tg>S.ang?(S.tg>1?9:6):(S.tg===0&&S.ang>1?0.6:5)));S.dirty=true;any=true}}
  if(any)cornApply(false)}
function cornLeaf(x,z,vx,vz){for(let i=0;i<3;i++){const fe=new THREE.Mesh(gc('cleaf',()=>new THREE.PlaneGeometry(0.12,0.35)),new THREE.MeshBasicMaterial({color:0x8bc34a,side:THREE.DoubleSide,transparent:true}));fe.position.set(x,0.8+Math.random(),z);fe.rotation.set(Math.random()*3,Math.random()*3,0);fe.userData.v=new THREE.Vector3(vx*0.4+(Math.random()-0.5)*3,2+Math.random()*3,vz*0.4+(Math.random()-0.5)*3);scene.add(fe);impFx.push({o:fe,t0:t,k:'p'})}}
let floorY=0;
function groundAt(x,z){let g=0;for(const c of colliders){if(c.dead||c.h===undefined||c.h>1.35||c.h<0.2)continue;if(x>c.x0-0.05&&x<c.x1+0.05&&z>c.z0-0.05&&z<c.z1+0.05&&c.h>g)g=c.h}return g}
function doJump(){if(jumping||driving||boating||pose||swimming||mg||golf.on||(inside<0&&waterState(player.position)&&waterState(player.position).depth>0.4))return;endEmote();jumping=true;jumpVY=7.4;jumpY=floorY;noise(0.06,300,0.12)}
function updateJump(dt){const {legs,arms}=player.userData,P=player.position;
  if(!jumping){if(floorY>0){const g=groundAt(P.x,P.z);if(g<floorY-0.05||driving||pose||inside<0&&false){if(driving||pose){floorY=0;return}jumping=true;jumpVY=0;jumpY=floorY}else{P.y=baseY()+floorY}}return}
  jumpVY-=22*dt;jumpY+=jumpVY*dt;const g=groundAt(P.x,P.z);
  if(jumpVY<0&&jumpY<=g){jumpY=g;jumping=false;floorY=g;legs.forEach(l=>l.rotation.x=0);noise(0.05,200,0.15);if(g>0)toast('Hop! Sur le dessus!')}
  else if(jumpY<=0){jumpY=0;jumping=false;floorY=0;legs.forEach(l=>l.rotation.x=0);noise(0.05,200,0.15)}
  else{legs[0].rotation.x=-0.7;legs[1].rotation.x=-0.3;arms[0].rotation.x=-2.2;arms[1].rotation.x=-2.2}P.y=baseY()+jumpY}
/* ---------- discothèque, école, ferme ---------- */
/* ---------- objets physiques de la ferme (réagissent aux autos) ---------- */
const props=[];const _bx=new THREE.Box3();
function propPole(x,z,h,c=0x546e7a,head=null,r=0.09){const g=new THREE.Group();const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r*1.2,h,8),M(c,0.5,0.4));m.position.y=h/2;m.castShadow=true;g.add(m);if(head){g.add(head)}g.position.set(x,0,z);scene.add(g);return addProp(g,0.12,{snd:520,bounce:0.35})}
function addProp(obj,mass,opt={}){obj.updateMatrixWorld(true);_bx.setFromObject(obj);const c={x0:_bx.min.x,x1:_bx.max.x,z0:_bx.min.z,z1:_bx.max.z,prop:null,h:_bx.max.y};const P={o:obj,mass,v:new THREE.Vector3(),w:new THREE.Vector3(),moving:false,c,home:{p:obj.position.clone(),q:obj.quaternion.clone(),c:{...c}},hitT:0,bounce:opt.bounce??0.3,snd:opt.snd??220};c.prop=P;colliders.push(c);props.push(P);return P}
function propHit(P,k,nx,nz){const u=k.userData,sp=Math.hypot(u.vx,u.vz);if(sp<0.6)return;const mc=u.mass||1,mr=P.mass/(P.mass+mc);
  const push=(1-mr)*1.35;P.v.set(u.vx*push-nx*sp*0.25,0.6+sp*0.22*(1-mr)*(P.mass<0.05?1.4:1),u.vz*push-nz*sp*0.25);
  P.w.set((Math.random()-0.5),(Math.random()-0.5)*0.5,(Math.random()-0.5)).normalize().multiplyScalar(sp*(1-mr)*(P.mass<0.1?1.2:0.6));
  u.vx*=1-mr*0.9;u.vz*=1-mr*0.9;P.moving=true;P.hitT=t;P.c.dead=true;const d=Math.hypot(player.position.x-P.o.position.x,player.position.z-P.o.position.z);noise(0.12,P.snd,Math.min(0.8,sp*0.05));if(k===car&&driving&&sp>6)shake=Math.max(shake,0.15+mr*0.6)}
function updateProps(dt){for(const P of props){if(!P.moving&&P.hitT&&t-P.hitT>75&&(inside>=0||Math.hypot(player.position.x-P.home.p.x,player.position.z-P.home.p.z)>30)){P.o.position.copy(P.home.p);P.o.quaternion.copy(P.home.q);Object.assign(P.c,P.home.c,{prop:P,dead:false});P.hitT=0}}
  if(inside>=0)return;for(const P of props){if(!P.moving)continue;const o=P.o,v=P.v;
  v.y-=9.8*dt;o.position.addScaledVector(v,dt);const wl=P.w.length();if(wl>1e-3){o.rotateOnWorldAxis(P.w.clone().divideScalar(wl),wl*dt)}
  o.updateMatrixWorld(true);_bx.setFromObject(o);{const r=Math.min(1.2,Math.max(0.2,Math.min(_bx.max.x-_bx.min.x,_bx.max.z-_bx.min.z)/2)),px=o.position.x,pz=o.position.z;for(const c of colliders){if(c.dead||c.prop)continue;if(px<c.x0-r-1||px>c.x1+r+1||pz<c.z0-r-1||pz>c.z1+r+1)continue;const qx=Math.max(c.x0,Math.min(px,c.x1)),qz=Math.max(c.z0,Math.min(pz,c.z1));let dx=px-qx,dz=pz-qz,d=Math.hypot(dx,dz);if(d>=r)continue;if(d<1e-4){const ex=[px-c.x0,c.x1-px,pz-c.z0,c.z1-pz],m=Math.min(...ex),k2=ex.indexOf(m);dx=[-1,1,0,0][k2];dz=[0,0,-1,1][k2];d=0}else{dx/=d;dz/=d}o.position.x+=dx*(r-d+(d===0?Math.min(...[px-c.x0,c.x1-px,pz-c.z0,c.z1-pz]):0));o.position.z+=dz*(r-d+(d===0?Math.min(...[px-c.x0,c.x1-px,pz-c.z0,c.z1-pz]):0));const vn=v.x*dx+v.z*dz;if(vn<0){v.x-=1.4*vn*dx;v.z-=1.4*vn*dz;P.w.multiplyScalar(0.7);if(vn<-2)noise(0.08,P.snd,0.3)}}o.updateMatrixWorld(true);_bx.setFromObject(o)}
  if(_bx.min.y<0){o.position.y-=_bx.min.y;if(v.y<-1.5){v.y=-v.y*P.bounce;noise(0.08,P.snd*0.8,Math.min(0.5,-v.y*0.06))}else v.y=0;v.x*=0.82;v.z*=0.82;P.w.multiplyScalar(0.8)}
  let aligned=true;if(_bx.min.y<0.06&&Math.hypot(v.x,v.z)<1.5){const up=new THREE.Vector3(0,1,0);let best=null,bd=-2;for(const ax of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const wv=new THREE.Vector3(...ax).applyQuaternion(o.quaternion);const d=wv.dot(up);if(d>bd){bd=d;best=wv}}
    if(bd<0.999){aligned=false;const qa=new THREE.Quaternion().setFromUnitVectors(best,up),qi=new THREE.Quaternion();qi.slerp(qa,Math.min(1,dt*5));o.quaternion.premultiply(qi);P.w.multiplyScalar(0.9);o.updateMatrixWorld(true);_bx.setFromObject(o);if(_bx.min.y<0)o.position.y-=_bx.min.y;else if(_bx.min.y>0.001)o.position.y-=Math.min(_bx.min.y,dt*2)}}
  if(aligned&&_bx.min.y<0.03&&Math.hypot(v.x,v.z)<0.25&&Math.abs(v.y)<0.3&&P.w.length()<0.3){P.moving=false;v.set(0,0,0);P.w.set(0,0,0);o.updateMatrixWorld(true);_bx.setFromObject(o);const c=P.c;c.x0=_bx.min.x;c.x1=_bx.max.x;c.z0=_bx.min.z;c.z1=_bx.max.z;c.dead=false;if(!colliders.includes(c))colliders.push(c)}}}
function fenceProps(x0,z0,x1,z1,c=0xf4f1ea){const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/2.5)),a=Math.atan2(x1-x0,z1-z0),seg=L/n,m=M(c,0.8);
  for(let k=0;k<n;k++){const g=new THREE.Group();g.position.set(x0+(x1-x0)*(k+0.5)/n,0,z0+(z1-z0)*(k+0.5)/n);g.rotation.y=a;
    for(const s of [-1,1]){const p=new THREE.Mesh(gc('fpost',()=>new THREE.BoxGeometry(0.12,1.1,0.12)),m);p.position.set(0,0.55,s*seg/2*0.96);p.castShadow=true;g.add(p)}
    for(const y of [0.45,0.9]){const r=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.1,seg),m);r.position.y=y;r.castShadow=true;g.add(r)}scene.add(g);addProp(g,0.04,{bounce:0.25,snd:500})}}
function animalCar(dt){for(const a of animals){const g=a.g;if(a.fly){const f=a.fly;f.v.y-=12*dt;g.position.addScaledVector(f.v,dt);g.rotation.x+=f.sx*dt;g.rotation.z+=f.sz*dt;
      if(g.position.y<=0&&f.v.y<0){g.position.y=0;if(f.v.y<-3){f.v.y*=-0.3;f.v.x*=0.5;f.v.z*=0.5;f.sx*=0.5;f.sz*=0.5}else{a.fly=null;a.down=t;g.rotation.x=0;g.rotation.z=a.kind==='chicken'?0:PI/2;animalSound(a.kind,2)}}continue}
    if(a.down){if(t-a.down>3){g.rotation.z*=0.9;if(Math.abs(g.rotation.z)<0.02){g.rotation.z=0;a.down=0}}continue}
    for(const k of cars){const u=k.userData,cs=Math.hypot(u.vx,u.vz);if(cs<2)continue;const R={cow:0.9,horse:0.9,pig:0.6,chicken:0.3}[a.kind];
      for(const [cx,cz] of carCircles(k)){const dx=g.position.x-cx,dz=g.position.z-cz,d=Math.hypot(dx,dz);if(d<u.rad+R){const am={cow:0.7,horse:0.6,pig:0.15,chicken:0.01}[a.kind],mr=am/(am+(u.mass||1));
        a.fly={v:new THREE.Vector3(u.vx*(1-mr)*1.2+dx/d*2,2+cs*0.3*(1-mr),u.vz*(1-mr)*1.2+dz/d*2),sx:(Math.random()-0.5)*8*(1-mr),sz:(Math.random()<0.5?-1:1)*(4+Math.random()*4)*(1-mr)};u.vx*=1-mr*0.85;u.vz*=1-mr*0.85;
        noise(0.15,a.kind==='chicken'?800:180,0.7);animalSound(a.kind,1);if(k===car&&driving){shake=Math.max(shake,0.1+mr*0.7);toast({cow:'Meuh! Pauvre vache!',horse:'Le cheval s\'envole!',pig:'Groin! Le cochon roule!',chicken:'Cot cot! Plumes partout!'}[a.kind])}
        if(a.kind==='chicken')for(let i=0;i<10;i++){const fe=new THREE.Mesh(gc('feath',()=>new THREE.PlaneGeometry(0.06,0.12)),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,transparent:true}));fe.position.copy(g.position).add(new THREE.Vector3(0,0.4,0));fe.userData.v=new THREE.Vector3((Math.random()-0.5)*3,2+Math.random()*2,(Math.random()-0.5)*3);scene.add(fe);impFx.push({o:fe,t0:t,k:'p'})}
        break}}if(a.fly)break}}}

const chalk={cv:null,tx:null,lines:['Bonjour la classe!']};
function drawBoard(){const c=chalk.cv,g=c.getContext('2d');g.fillStyle='#1b4d2b';g.fillRect(0,0,c.width,c.height);g.strokeStyle='#6d4c41';g.lineWidth=10;g.strokeRect(0,0,c.width,c.height);
  g.fillStyle='#f5f5f0';g.textAlign='left';g.textBaseline='top';const L=chalk.lines.slice(-5),fs=L.length>3?46:60;g.font=`${fs}px "Comic Sans MS","Chalkboard SE","Marker Felt",cursive`;
  L.forEach((s,i)=>{let txt=s;while(g.measureText(txt).width>c.width-50&&txt.length>1)txt=txt.slice(0,-1);g.fillText(txt,25,20+i*(fs+12))});chalk.tx.needsUpdate=true}
function makeBoard(x,y,z){chalk.cv=document.createElement('canvas');chalk.cv.width=1024;chalk.cv.height=256;chalk.tx=new THREE.CanvasTexture(chalk.cv);chalk.tx.encoding=THREE.sRGBEncoding;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(8,2),new THREE.MeshStandardMaterial({map:chalk.tx,roughness:0.9}));m.position.set(x,y,z);scene.add(m);drawBoard()}
function boardPanel(){panel('Écrire au tableau','<input id="bdin" maxlength="40" placeholder="Écris quelque chose…" style="width:100%;box-sizing:border-box;font:18px Nunito,sans-serif;padding:12px;border-radius:12px;border:2px solid #ccd;margin-bottom:10px"><div class="gbtns"><button data-a="w"><b>Écrire</b></button><button data-a="c"><b>Effacer le tableau</b></button></div>',a=>{
  if(a==='c'){chalk.lines=[];drawBoard();noise(0.6,2500,0.1);toast('Tableau effacé!');return}const v=($('bdin').value||'').trim();if(!v)return toast('Écris quelque chose d\'abord!');chalk.lines.push(v);drawBoard();for(let k=0;k<6;k++)noise(0.05,3200,0.08);$('bdin').value='';toast('C\'est écrit au tableau!')});
  setTimeout(()=>{const e=$('bdin');e&&e.focus()},100)}

const tether={ang:0,va:0,wraps:0,ball:null,rope:null,cx:0,cz:0,len:1.6};
const animals=[];let hopT=-9,hopP=null;
function animal(kind,x,z,area){const g=new THREE.Group(),col={cow:0xf5f5f5,horse:0x7b4a2a,pig:0xf4a6b8,chicken:0xffffff}[kind],m=M(col,0.8),dk=M(kind==='cow'?0x222222:kind==='horse'?0x3e2412:kind==='pig'?0xe08aa0:0xf9a825,0.8);
  const S={cow:1,horse:1.05,pig:0.6,chicken:0.28}[kind],legs=[];
  const body=new THREE.Mesh(new THREE.BoxGeometry(0.7*S,0.6*S,1.4*S),m);body.position.y=0.95*S;body.castShadow=true;g.add(body);
  if(kind==='cow'){for(let k=0;k<4;k++){const sp=new THREE.Mesh(gc('cowsp'+k,()=>new THREE.BoxGeometry(0.716,0.24+(k%2)*0.06,0.26+(k%3)*0.06)),dk);sp.position.set(0,0.82+(k%2)*0.16,-0.48+k*0.33);g.add(sp)}const top=new THREE.Mesh(gc('cowtp',()=>new THREE.BoxGeometry(0.34,0.012,0.4)),dk);top.position.set(0.12,1.256,0.2);g.add(top)}
  const neckLen=kind==='horse'?0.7:0.25,head=new THREE.Mesh(new THREE.BoxGeometry(0.42*S,0.42*S,(kind==='horse'?0.7:0.5)*S),kind==='chicken'?m:m);head.position.set(0,(1.15+(kind==='horse'?0.45:0))*S,(0.85+(kind==='horse'?0.2:0))*S);head.castShadow=true;g.add(head);
  if(kind==='horse'){const nk=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.8,0.35),m);nk.position.set(0,1.45,0.75);nk.rotation.x=0.5;g.add(nk);const mane=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.8,0.4),dk);mane.position.set(0,1.55,0.62);mane.rotation.x=0.5;g.add(mane)}
  if(kind==='pig'){const sn=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,0.08,10).rotateX(PI/2),dk);sn.position.set(0,0.68,0.78);g.add(sn)}
  if(kind==='chicken'){const cb=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.08,0.1),M(0xd32f2f,0.6));cb.position.set(0,0.48,0.3);g.add(cb);const bk=new THREE.Mesh(new THREE.ConeGeometry(0.03,0.08,4).rotateX(PI/2),dk);bk.position.set(0,0.38,0.38);g.add(bk)}
  if(kind==='cow'){for(const s of [-1,1]){const hn=new THREE.Mesh(new THREE.ConeGeometry(0.04,0.18,6),M(0xeeeeee,0.4));hn.position.set(s*0.16,1.45,0.9);hn.rotation.z=-s*0.5;g.add(hn)}}
  if(kind!=='chicken')for(const [a,c] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const lp=new THREE.Group();lp.position.set(a*0.25*S,0.7*S,c*0.5*S);const lg=new THREE.Mesh(new THREE.BoxGeometry(0.14*S,0.7*S,0.14*S),kind==='horse'||kind==='cow'?dk:m);lg.position.y=-0.35*S;lp.add(lg);g.add(lp);legs.push(lp)}
  else for(const a of [-1,1]){const lp=new THREE.Group();lp.position.set(a*0.06,0.2,0);const lg=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.2,0.03),dk);lg.position.y=-0.1;lp.add(lg);g.add(lp);legs.push(lp)}
  g.position.set(x,0,z);g.rotation.y=Math.random()*6;scene.add(g);animals.push({g,kind,area,legs,tx:x,tz:z,wait:Math.random()*3,sp:{cow:0.7,horse:1.4,pig:0.8,chicken:1.2}[kind],snd:0})}
function updateAnimals(dt){const P=player.position;for(const a of animals){const g=a.g;if(a.fly||a.down)continue;if(a.static)continue;if((inside>=0)!==(Math.abs(g.position.x)>900))continue;
  if(a.wait>0){a.wait-=dt;a.legs.forEach(l=>l.rotation.x*=0.8);if(a.wait<=0){const A=a.area;a.tx=A[0]+Math.random()*(A[1]-A[0]);a.tz=A[2]+Math.random()*(A[3]-A[2])}continue}
  const dx=a.tx-g.position.x,dz=a.tz-g.position.z,d=Math.hypot(dx,dz);if(d<0.3){a.wait=1+Math.random()*(a.kind==='chicken'?2:6);continue}
  g.rotation.y+=angDiff(g.rotation.y,Math.atan2(dx,dz))*Math.min(1,dt*3);g.position.x+=Math.sin(g.rotation.y)*a.sp*dt;g.position.z+=Math.cos(g.rotation.y)*a.sp*dt;
  a.legs.forEach((l,i)=>l.rotation.x=Math.sin(t*a.sp*7+i*PI*(i%3?1:0))*0.5*(i%2?1:-1));
  const pd=Math.hypot(P.x-g.position.x,P.z-g.position.z);if(pd<6&&t-a.snd>8+Math.random()*10){a.snd=t;animalSound(a.kind,pd)}}}
function animalSound(k,d){const v=Math.max(0,1-d/8);if(!v)return;if(k==='cow'){const a=ac();if(!a)return;const o=a.createOscillator(),g=a.createGain(),t0=a.currentTime;o.type='sawtooth';o.frequency.setValueAtTime(140,t0);o.frequency.linearRampToValueAtTime(95,t0+1);g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(0.08*v,t0+0.15);g.gain.linearRampToValueAtTime(0.0001,t0+1.1);const f=a.createBiquadFilter();f.type='lowpass';f.frequency.value=600;o.connect(f).connect(g).connect(MASTER||a.destination);o.start(t0);o.stop(t0+1.2)}
  else if(k==='pig'){for(let i=0;i<2;i++)noise(0.12,350+i*80,0.3*v)}else if(k==='chicken'){for(let i=0;i<3;i++)tone(900+Math.random()*300,0.06,i*0.09,'square',0.03*v)}else{tone(500,0.3,0,'sawtooth',0.03*v);tone(700,0.2,0.25,'sawtooth',0.03*v)}}
function fenceLine(x0,z0,x1,z1,c=0xf4f1ea){const L=Math.hypot(x1-x0,z1-z0),n=Math.ceil(L/2.5),a=Math.atan2(x1-x0,z1-z0);for(let k=0;k<=n;k++){const x=x0+(x1-x0)*k/n,z=z0+(z1-z0)*k/n;box(0.12,1.1,0.12,c,x,0,z,{shadow:false})}
  for(const y of [0.45,0.9]){const r=box(0.06,0.1,L,c,(x0+x1)/2,y,(z0+z1)/2,{shadow:false});r.rotation.y=a}colliders.push({x0:Math.min(x0,x1)-0.1,x1:Math.max(x0,x1)+0.1,z0:Math.min(z0,z1)-0.1,z1:Math.max(z0,z1)+0.1,h:1.1})}
/* ---------- ZOO ---------- */
const zoo={an:[],dol:[],seal:null,show:{t:-1,next:20,seated:false},spl:[],roarT:0,fish:[],trainer:null,fans:[],ball:null,hoop:null};
const mapLabels=[];
function zTexSpots(){return once('zgir',()=>tex((g,S)=>{g.fillStyle='#f3cf7a';g.fillRect(0,0,S,S);g.fillStyle='#9c5a26';for(let i=0;i<70;i++){const x=Math.random()*S,y=Math.random()*S,r=10+Math.random()*16;g.beginPath();for(let k=0;k<6;k++){const a=k/6*6.283,rr=r*(0.75+Math.random()*0.4);g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.fill()}}))}
function zTexStripes(){return once('zzeb',()=>tex((g,S)=>{g.fillStyle='#f5f5f5';g.fillRect(0,0,S,S);g.fillStyle='#161616';for(let x=0;x<S;x+=22){g.beginPath();g.moveTo(x,0);for(let y=0;y<=S;y+=16)g.lineTo(x+Math.sin(y*0.05+x)*5,y);for(let y=S;y>=0;y-=16)g.lineTo(x+9+Math.sin(y*0.05+x)*5,y);g.fill()}}))}
function zTexTiger(){return once('ztig',()=>tex((g,S)=>{g.fillStyle='#e8892a';g.fillRect(0,0,S,S);g.fillStyle='#1a1a1a';for(let x=0;x<S;x+=26){g.beginPath();g.moveTo(x,0);for(let y=0;y<=S;y+=16)g.lineTo(x+Math.sin(y*0.06+x)*6,y);for(let y=S;y>=0;y-=16)g.lineTo(x+6+Math.sin(y*0.06+x)*4,y);g.fill()}}))}
function zEll(m,sx,sy,sz,p,x=0,y=0,z=0){const e=new THREE.Mesh(new THREE.SphereGeometry(0.5,16,12),m);e.scale.set(sx,sy,sz);e.position.set(x,y,z);e.castShadow=true;p.add(e);return e}
function zCyl(m,r0,r1,h,p,x=0,y=0,z=0){const c=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,h,10),m);c.position.set(x,y,z);c.castShadow=true;p.add(c);return c}
function zQuad(o){const g=new THREE.Group(),m=o.m,by=o.legH+o.H*0.42,legs=[];
  zEll(m,o.W,o.H,o.L,g,0,by,0);
  for(const [sx,sz] of [[-1,1],[1,1],[-1,-1],[1,-1]]){const pv=new THREE.Group();pv.position.set(sx*o.W*0.28,o.legH+0.1,sz*o.L*0.3);g.add(pv);const lm=o.legM||m;zCyl(lm,o.legR,o.legR*0.8,o.legH+0.1,pv,0,-(o.legH+0.1)/2,0);zCyl(M(0x2a2a2a,0.8),o.legR*0.85,o.legR*0.9,0.08,pv,0,-(o.legH+0.06),0);legs.push(pv)}
  const nk=new THREE.Group();nk.position.set(0,by+o.H*0.15,o.L*0.38);nk.rotation.x=o.neckA;g.add(nk);if(o.neckL>0.25)zCyl(o.neckM||m,o.neckR*0.8,o.neckR,o.neckL,nk,0,o.neckL/2,0);
  const hd=new THREE.Group();hd.position.y=o.neckL;hd.rotation.x=-o.neckA+(o.headTilt||0.25);nk.add(hd);const [hl,hh,hw]=o.head;zEll(o.headM||m,hw,hh,hl,hd,0,0,hl*0.25);
  for(const s of [-1,1])zEll(M(0x111111,0.3),0.07,0.07,0.07,hd,s*hw*0.38,hh*0.15,hl*0.45);
  let tail=null;if(o.tailL){tail=new THREE.Group();tail.position.set(0,by+o.H*0.2,-o.L*0.48);tail.rotation.x=-2.6;g.add(tail);zCyl(m,0.03,0.04,o.tailL,tail,0,o.tailL/2,0)}
  g.userData={legs,neck:nk,head:hd,tail};return g}
function zMake(kind){let g,o={};const P=(c,r=0.85)=>M(c,r);
  if(kind==='giraffe'){const gm=new THREE.MeshStandardMaterial({map:zTexSpots(),roughness:0.85});g=zQuad({m:gm,L:1.9,H:1.15,W:0.85,legH:1.9,legR:0.08,neckL:2.3,neckR:0.15,neckA:0.32,head:[0.7,0.34,0.32],tailL:0.9});
    for(const s of [-1,1]){zCyl(P(0x7a4a22),0.03,0.03,0.25,g.userData.head,s*0.08,0.25,0);zEll(P(0x3e2412),0.07,0.07,0.07,g.userData.head,s*0.08,0.38,0)}o.sp=0.9}
  else if(kind==='zebra'){const zm=new THREE.MeshStandardMaterial({map:zTexStripes(),roughness:0.85});g=zQuad({m:zm,L:1.8,H:1,W:0.72,legH:0.95,legR:0.08,neckL:0.85,neckR:0.18,neckA:0.75,head:[0.75,0.34,0.3],tailL:0.7});
    const mn=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.9,0.2),P(0x111111));mn.position.set(0,0.45,-0.12);g.userData.neck.add(mn);o.sp=1.4}
  else if(kind==='elephant'){const em=P(0x8f8a86,0.95);g=zQuad({m:em,L:3,H:2.1,W:1.9,legH:1.3,legR:0.33,neckL:0.3,neckR:0.5,neckA:1.0,head:[1.1,1.2,1.15],headTilt:0.1,tailL:0.9});const hd=g.userData.head;
    for(const s of [-1,1]){const ear=new THREE.Mesh(new THREE.CircleGeometry(0.75,16),new THREE.MeshStandardMaterial({color:0x7f7a76,side:THREE.DoubleSide,roughness:0.95}));ear.position.set(s*0.6,0.1,0);ear.rotation.y=s*1.2;hd.add(ear);
      const tk=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.7,8),P(0xfff8e1,0.4));tk.position.set(s*0.3,-0.45,0.6);tk.rotation.x=2.1;hd.add(tk)}
    const tr=[];let par=hd,len=0.45;for(let k=0;k<6;k++){const j=new THREE.Group();j.position.set(0,k?-len:-0.25,k?0:0.65);j.rotation.x=k?0.12:0.25;par.add(j);zCyl(em,0.17-k*0.022,0.19-k*0.022,len,j,0,-len/2,0);tr.push(j);par=j}g.userData.trunk=tr;o.sp=0.7}
  else if(kind==='lion'||kind==='lioness'){const lm=P(0xc89b5a);g=zQuad({m:lm,L:1.8,H:0.9,W:0.75,legH:0.72,legR:0.1,neckL:0.35,neckR:0.25,neckA:0.9,head:[0.55,0.5,0.5],headTilt:0.6,tailL:1});
    if(kind==='lion'){const mn=new THREE.Mesh(blob(0.48),P(0x7a4a1c));mn.position.set(0,0.02,-0.05);mn.scale.set(1.2,1.25,0.8);g.userData.head.add(mn)}
    zEll(P(0x4e2a10),0.14,0.14,0.18,g.userData.tail,0,1,0);zEll(P(0x2b1a10),0.12,0.08,0.08,g.userData.head,0,0,0.38);o.sp=1.1}
  else if(kind==='bear'){const bm=P(0x5d4037,0.95);g=zQuad({m:bm,L:1.8,H:1.25,W:1.1,legH:0.62,legR:0.17,neckL:0.3,neckR:0.35,neckA:1.1,head:[0.65,0.55,0.6],headTilt:0.85});
    for(const s of [-1,1])zEll(bm,0.18,0.18,0.1,g.userData.head,s*0.22,0.28,0);zEll(P(0x3e2723),0.18,0.14,0.2,g.userData.head,0,-0.05,0.38);o.sp=0.9}
  else if(kind==='hippo'){const hm=P(0x8d7b86,0.7);g=zQuad({m:hm,L:2.6,H:1.35,W:1.5,legH:0.45,legR:0.24,neckL:0.2,neckR:0.5,neckA:1.3,head:[1.1,0.8,0.95],headTilt:1.2});
    for(const s of [-1,1])zEll(hm,0.14,0.12,0.1,g.userData.head,s*0.3,0.38,-0.1);o.sp=0.6;o.water=true}
  else if(kind==='penguin'){g=new THREE.Group();const b=new THREE.Group();g.add(b);zEll(P(0x1b1b1b,0.5),0.42,0.7,0.38,b,0,0.42,0);zEll(P(0xffffff,0.5),0.32,0.56,0.12,b,0,0.4,0.15);zEll(P(0x1b1b1b,0.5),0.3,0.28,0.3,b,0,0.86,0.02);
    const bk=new THREE.Mesh(new THREE.ConeGeometry(0.05,0.18,8),P(0xff9800,0.5));bk.rotation.x=PI/2;bk.position.set(0,0.84,0.2);b.add(bk);for(const s of [-1,1]){zEll(P(0xffffff,0.3),0.05,0.05,0.04,b,s*0.08,0.9,0.14);const fl=zEll(P(0x1b1b1b,0.5),0.06,0.4,0.16,b,s*0.22,0.45,0);fl.rotation.z=s*0.25;zEll(P(0xff9800,0.6),0.1,0.04,0.16,b,s*0.1,0.02,0.06)}
    g.userData={body:b};o.sp=0.6;o.water=true}
  else if(kind==='flamingo'){g=new THREE.Group();const pm=P(0xf48fb1,0.6),lm=P(0xec7aa3,0.6);zEll(pm,0.36,0.3,0.6,g,0,1.15,0);for(const s of [-1,1])zCyl(lm,0.025,0.025,1.05,g,s*0.07,0.52,0);
    const n1=zCyl(pm,0.04,0.05,0.5,g,0,1.4,0.2);n1.rotation.x=-0.5;const n2=zCyl(pm,0.04,0.04,0.45,g,0,1.75,0.24);n2.rotation.x=0.5;zEll(pm,0.14,0.13,0.18,g,0,1.98,0.18);const bk=new THREE.Mesh(new THREE.ConeGeometry(0.035,0.16,6),P(0x222222));bk.rotation.x=2.4;bk.position.set(0,1.93,0.3);g.add(bk);
    g.userData={};o.sp=0.4;o.water=true}
  else if(kind==='monkey'){g=new THREE.Group();const mm=P(0x6d4c41),fm=P(0xe0c19a);zEll(mm,0.34,0.44,0.3,g,0,0.55,0);zEll(mm,0.28,0.28,0.28,g,0,0.92,0.03);zEll(fm,0.18,0.15,0.08,g,0,0.9,0.15);for(const s of [-1,1]){zEll(fm,0.1,0.12,0.05,g,s*0.16,0.95,0);zEll(P(0x111111,0.3),0.04,0.04,0.04,g,s*0.05,0.95,0.17)}
    const arms=[];for(const s of [-1,1]){const pv=new THREE.Group();pv.position.set(s*0.17,0.72,0);g.add(pv);zCyl(mm,0.045,0.04,0.55,pv,0,-0.27,0);arms.push(pv);zCyl(mm,0.05,0.045,0.35,g,s*0.1,0.2,0)}
    const tl=zCyl(mm,0.025,0.03,0.7,g,0,0.55,-0.3);tl.rotation.x=-0.9;g.userData={arms};o.sp=1.6}
  else if(kind==='tiger'){const tm=new THREE.MeshStandardMaterial({map:zTexTiger(),roughness:0.85});g=zQuad({m:tm,L:2,H:0.95,W:0.8,legH:0.72,legR:0.11,neckL:0.35,neckR:0.26,neckA:0.9,head:[0.55,0.5,0.52],headTilt:0.6,tailL:1.1});
    zEll(P(0xffffff),0.3,0.18,0.2,g.userData.head,0,-0.1,0.3);zEll(P(0x2b1a10),0.12,0.08,0.08,g.userData.head,0,0,0.4);for(const s of [-1,1])zEll(tm,0.12,0.12,0.06,g.userData.head,s*0.2,0.26,0);o.sp=1.2}
  else if(kind==='panda'){const wm=P(0xf5f5f5,0.95),bk=P(0x1b1b1b,0.95);g=zQuad({m:wm,legM:bk,L:1.6,H:1.15,W:1.05,legH:0.55,legR:0.18,neckL:0.3,neckR:0.35,neckA:1.1,head:[0.62,0.58,0.62],headTilt:0.85});
    const hd=g.userData.head;for(const s of [-1,1]){zEll(bk,0.2,0.2,0.1,hd,s*0.24,0.3,0);const ep=zEll(bk,0.16,0.12,0.06,hd,s*0.13,0.08,0.4);ep.rotation.z=s*0.5}zEll(bk,0.12,0.08,0.08,hd,0,-0.06,0.45);zEll(bk,1.06,0.45,0.5,g,0,1.05,0.45);
    const bb=zCyl(P(0x7cb342),0.04,0.04,0.9,hd,0.15,-0.2,0.45);bb.rotation.z=1.2;o.sp=0.5}
  else if(kind==='rhino'){const rm2=P(0x8e8a84,0.95);g=zQuad({m:rm2,L:2.7,H:1.5,W:1.3,legH:0.62,legR:0.22,neckL:0.3,neckR:0.45,neckA:1.2,head:[1,0.6,0.6],headTilt:1.3,tailL:0.5});const hd=g.userData.head;
    const h1=new THREE.Mesh(new THREE.ConeGeometry(0.13,0.6,8),P(0xd7ccc8,0.5));h1.position.set(0,0.35,0.62);h1.rotation.x=-0.3;hd.add(h1);const h2=new THREE.Mesh(new THREE.ConeGeometry(0.08,0.3,8),P(0xd7ccc8,0.5));h2.position.set(0,0.32,0.28);hd.add(h2);for(const s of [-1,1])zEll(rm2,0.1,0.18,0.08,hd,s*0.2,0.35,-0.1);o.sp=0.7}
  else if(kind==='kangaroo'){g=new THREE.Group();const km=P(0xb07a50,0.9),lm=P(0xd7a77a,0.9);const b=new THREE.Group();g.add(b);const bd=zEll(km,0.6,1,0.7,b,0,1.1,0);bd.rotation.x=0.35;zEll(lm,0.4,0.6,0.2,b,0,1.05,0.28);zEll(km,0.3,0.32,0.45,b,0,1.75,0.35);
    for(const s of [-1,1]){const e=zEll(km,0.08,0.28,0.12,b,s*0.1,2.0,0.25);e.rotation.z=s*0.2;zEll(P(0x111111,0.3),0.06,0.06,0.06,b,s*0.1,1.8,0.55);const th=zEll(km,0.22,0.5,0.45,b,s*0.24,0.55,0);const ft=zEll(km,0.14,0.08,0.55,b,s*0.24,0.05,0.15);const ar=zCyl(km,0.04,0.035,0.4,b,s*0.18,1.25,0.4);ar.rotation.x=-0.8}
    const tl=zCyl(km,0.06,0.16,1.2,b,0,0.45,-0.6);tl.rotation.x=-1.1;g.userData={body:b};o.sp=1.8}
  else if(kind==='ostrich'){g=new THREE.Group();const bm2=P(0x212121,0.9),lm=P(0xe0a899,0.8);zEll(bm2,0.8,0.6,1,g,0,1.35,0);zEll(P(0xf5f5f5,0.9),0.5,0.35,0.35,g,0,1.45,-0.45);
    const nk=zCyl(lm,0.06,0.08,1,g,0,2.05,0.35);nk.rotation.x=0.2;zEll(lm,0.16,0.14,0.24,g,0,2.6,0.48);const bk=new THREE.Mesh(new THREE.ConeGeometry(0.05,0.18,6),P(0xffcc80));bk.rotation.x=PI/2;bk.position.set(0,2.58,0.66);g.add(bk);
    const legs=[];for(const s of [-1,1]){const pv=new THREE.Group();pv.position.set(s*0.18,1.1,0);g.add(pv);zCyl(lm,0.06,0.045,1.1,pv,0,-0.55,0);zEll(lm,0.12,0.06,0.25,pv,0,-1.08,0.08);legs.push(pv)}g.userData={legs};o.sp=1.6}
  g.traverse(c=>{if(c.isMesh)c.castShadow=true});return {g,o}}
function zAnimal(kind,area,x,z){const {g,o}=zMake(kind);g.position.set(x??(area.x0+area.x1)/2,0,z??(area.z0+area.z1)/2);g.rotation.y=Math.random()*6.28;scene.add(g);
  const a={g,kind,area,sp:o.sp,water:o.water,tx:g.position.x,tz:g.position.z,wait:Math.random()*3,ph:Math.random()*6};zoo.an.push(a);return a}
function zPen(x0,x1,z0,z1,c=0x33402f,gate){const pm=M(c,0.7);const side=(ax,az,bx,bz)=>{const L=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(L/2.5));for(let k=0;k<=n;k++){const x=ax+(bx-ax)*k/n,z=az+(bz-az)*k/n;box(0.14,1.6,0.14,c,x,0,z,{shadow:false})}
    for(const y of [0.55,1.15,1.55]){const r=box(L,0.07,0.07,0,(ax+bx)/2,y,(az+bz)/2,{mat:pm,shadow:false});r.rotation.y=-Math.atan2(bz-az,bx-ax)}
    colliders.push({x0:Math.min(ax,bx)-0.15,x1:Math.max(ax,bx)+0.15,z0:Math.min(az,bz)-0.15,z1:Math.max(az,bz)+0.15,h:4})};
  side(x0,z0,x1,z0);side(x0,z1,x1,z1);side(x0,z0,x0,z1);side(x1,z0,x1,z1)}
function zGround(x0,x1,z0,z1,c,y=0.015){const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),M(c,1));m.rotation.x=-PI/2;m.position.set((x0+x1)/2,y,(z0+z1)/2);m.receiveShadow=true;scene.add(m);return m}
function zWater(x0,x1,z0,z1,y=0.04){const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),new THREE.MeshStandardMaterial({color:0x4fb3e8,roughness:0.08,metalness:0.2,transparent:true,opacity:0.82,emissive:0x01579b,emissiveIntensity:0.18}));m.rotation.x=-PI/2;m.position.set((x0+x1)/2,y,(z0+z1)/2);scene.add(m);return m}
function zRock(x,z,s,c=0x9e9e9e){const r=new THREE.Mesh(blob(s),M(c,0.95));r.position.set(x,s*0.45,z);r.castShadow=true;r.receiveShadow=true;scene.add(r)}
function zTree(x,z,acacia){box(0.3,acacia?3.2:2.4,0.3,0x5a3e2b,x,0,z,{col:true,shadow:false});const l=new THREE.Mesh(blob(acacia?2.2:1.5),M(acacia?0x6b8e23:0x3f7a33,0.9));l.position.set(x,acacia?3.6:3.2,z);if(acacia)l.scale.set(1.3,0.35,1.3);l.castShadow=true;scene.add(l)}
function zSign(t,x,z,ry,bg='#33402f'){const l=label(t,bg,'#fff',3.2,0.6);l.position.set(x,1.9,z);l.rotation.y=ry;box(0.1,1.6,0.1,0x5d4037,x,0,z,{shadow:false})}
function zSplash(x,y,z,n=26){for(let k=0;k<n;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(0.07+Math.random()*0.06,6,5),M(0x4fc3f7,0.2));m.position.set(x,y,z);scene.add(m);const a=Math.random()*6.28,s=1.5+Math.random()*3;zoo.spl.push({m,v:new THREE.Vector3(Math.cos(a)*s,4+Math.random()*4,Math.sin(a)*s),t:0})}}
function zooSnd(k,d){const v=Math.max(0,1-d/30);if(v<=0)return;
  if(k==='elephant'){const a=ac();if(!a)return;const o=a.createOscillator(),g=a.createGain(),t0=a.currentTime;o.type='sawtooth';o.frequency.setValueAtTime(300,t0);o.frequency.linearRampToValueAtTime(720,t0+0.25);o.frequency.linearRampToValueAtTime(520,t0+0.9);g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(0.07*v,t0+0.05);g.gain.linearRampToValueAtTime(0.0001,t0+1);o.connect(g).connect(MASTER||a.destination);o.start(t0);o.stop(t0+1.05)}
  else if(k==='lion'){noise(1.4,140,0.5*v);noise(1.1,90,0.4*v);tone(85,1.2,0,'sawtooth',0.05*v)}
  else if(k==='monkey'){for(let i=0;i<4;i++)tone(900+Math.random()*500,0.12,i*0.13,'square',0.03*v)}
  else if(k==='bear'){noise(0.9,180,0.35*v)}
  else if(k==='penguin'){for(let i=0;i<3;i++)tone(500+i*80,0.15,i*0.17,'sawtooth',0.03*v)}}
function buildZoo(){const cw=curWhere;curWhere=-1;const cm=TM(T.concrete(),'cc');
  /* rue d'accès en face de la discothèque */
  {const am=TM(T.asphalt(),'asph5',{roughness:0.95});am.map=am.map.clone();am.map.repeat.set(2,12);am.map.needsUpdate=true;const rd=new THREE.Mesh(new THREE.PlaneGeometry(7,50),am);rd.rotation.x=-PI/2;rd.position.set(63,0.022,-29);rd.receiveShadow=true;scene.add(rd);
   const am2=am.clone();am2.map=am.map.clone();am2.map.repeat.set(2,1);am2.map.needsUpdate=true;const r2=new THREE.Mesh(new THREE.PlaneGeometry(7,3.4),am2);r2.rotation.x=-PI/2;r2.position.set(63,0.18,-5.6);scene.add(r2);
   for(let z=-12;z>-52;z-=6)box(0.2,0.01,2.4,0xf2cc3a,63,0.03,z,{shadow:false});
   const pk=new THREE.Mesh(new THREE.PlaneGeometry(14,12),am2);pk.rotation.x=-PI/2;pk.position.set(63,0.023,-58);scene.add(pk);
   for(let k=0;k<4;k++)box(0.15,0.01,4,0xf0f0f0,57.5+k*3.6,0.03,-61.5,{shadow:false});
   box(3.6,0.04,10,0,68.2,0,-46,{mat:cm,ts:3,shadow:false});
   const sg=new THREE.Group();const l=label('ZOO →','#2e7d32','#fff',2,0.6,sg);l.position.set(0,2.2,0);l.rotation.y=PI/2;sg.add(l);for(const dz of [0.6,-0.6]){const p2=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,2,6),M(0x5d4037,0.8));p2.position.set(0,1,dz);sg.add(p2)}sg.position.set(58.6,0,-8.2);scene.add(sg);addProp(sg,0.1,{snd:400})}
  /* mur d'enceinte */
  const WX0=70,WX1=176,WZ0=-160,WZ1=-6,wm=M(0x8d6e4a,0.9);
  const wall=(x0,z0,x1,z1)=>{const w=Math.abs(x1-x0)+0.4,d=Math.abs(z1-z0)+0.4;box(w,2.4,d,0,(x0+x1)/2,0,(z0+z1)/2,{mat:wm,col:true,shadow:false})};
  wall(WX0,WZ0,WX1,WZ0);wall(WX0,WZ1,WX1,WZ1);wall(WX1,WZ0,WX1,WZ1);wall(WX0,WZ0,WX0,-49.5);wall(WX0,-42.5,WX0,WZ1);
  zGround(WX0,WX1,WZ0,WZ1,0x7cb35a,0.008);
  /* portail */
  for(const z of [-50,-42]){box(1.2,6,1.2,0,WX0,0,z,{mat:TM(T.stone(),'st'),col:true});const top=new THREE.Mesh(new THREE.ConeGeometry(0.9,1.2,4),M(0x2e7d32,0.8));top.position.set(WX0,6.6,z);top.rotation.y=PI/4;scene.add(top)}
  box(0.8,1.2,9.2,0x2e7d32,WX0,5,-46);{const l=label('ZOO DE PETITEVILLE','#2e7d32','#ffeb3b',7.6,1);l.position.set(WX0-0.42,5.6,-46);l.rotation.y=-PI/2;const l2=label('ZOO DE PETITEVILLE','#2e7d32','#ffeb3b',7.6,1);l2.position.set(WX0+0.42,5.6,-46);l2.rotation.y=PI/2}
  for(const z of [-48.6,-47.2,-45.8,-44.4,-43.4])box(0.26,0.9,0.26,0xffc107,WX0+0.2,0,z,{col:true});
  mapLabels.push({n:'Zoo de Petiteville',door:{x:WX0-1,z:-46}});
  /* allées */
  box(WX1-WX0-2,0.04,4,0,(WX0+WX1)/2,0,-46,{mat:cm,ts:3,shadow:false});box(4,0.04,WZ1-WZ0-2,0,122,0,(WZ0+WZ1)/2,{mat:cm,ts:3,shadow:false});box(94,0.04,4,0,122,0,-128,{mat:cm,ts:3,shadow:false});
  box(12,0.04,12,0,77,0,-46,{mat:cm,ts:3,shadow:false});
  /* billetterie */
  box(3,1.1,1.6,0x2e7d32,76,0,-52,{col:true});box(3.6,0.15,2.2,0xffeb3b,76,2.6,-52);for(const x of [74.5,77.5])box(0.12,1.5,0.12,0xeeeeee,x,1.1,-52);{const tk=person(0x2e7d32,0x5d4037,SKINS[2],0x3b2a1a,true,{});tk.position.set(76,0,-53.3);}
  spots.push({x:76,z:-50.6,r:1.4,where:-1,label:'Billetterie',act:()=>toast(['Entrée gratuite aujourd\'hui! Bonne visite au zoo!','Le spectacle des dauphins est au sud-est!','N\'oublie pas de nourrir les girafes!','L\'aquarium et le vivarium sont au fond du zoo.'][Math.floor(Math.random()*4)])});
  zSign('← Savane · Lions → ',82,-43.6,PI,'#5d4037');
  /* SAVANE */
  {const A={x0:76,x1:118,z0:-122,z1:-86};zGround(A.x0,A.x1,A.z0,A.z1,0xd9b77a);zPen(A.x0,A.x1,A.z0,A.z1);zWater(84,94,-118,-108);
   for(const [x,z] of [[100,-94],[110,-112]])zTree(x,z,true);zRock(112,-92,1,0xb0a080);
   const ar={x0:78,x1:116,z0:-120,z1:-88};for(let k=0;k<3;k++)zAnimal('giraffe',ar,95+k*5,-92-k*8);for(let k=0;k<4;k++)zAnimal('zebra',ar,85+k*6,-100+k*2);for(let k=0;k<2;k++)zAnimal('elephant',{x0:80,x1:114,z0:-118,z1:-90},90+k*12,-112+k*10);
   zSign('SAVANE',120,-89,PI/2);mapLabels.push({n:'Savane',door:{x:97,z:-104}});
   box(2,0.5,4,0x8d6e4a,119.3,0,-104,{col:true});
   spots.push({x:121,z:-104,r:1.5,where:-1,label:'Nourrir les girafes (2 $)',act:()=>{if(money<2)return toast('Il te faut 2 $.');money-=2;hud();const gs=zoo.an.filter(a=>a.kind==='giraffe');const g0=gs.reduce((b,a)=>Math.hypot(a.g.position.x-118,a.g.position.z+104)<Math.hypot(b.g.position.x-118,b.g.position.z+104)?a:b);g0.tx=116.6;g0.tz=-104;g0.wait=0;g0.feed=t+12;toast('Une girafe s\'approche pour manger ta laitue!');tone(660,0.15,0,'triangle',0.1);tone(880,0.2,0.15,'triangle',0.1)}})}
  /* RHINOCÉROS */
  {const A={x0:76,x1:96,z0:-82,z1:-50};zGround(A.x0,A.x1,A.z0,A.z1,0xa1887f);zPen(A.x0,A.x1,A.z0,A.z1);zRock(80,-72,1.3,0xb0a080);zWater(84,92,-62,-54);
   const ar={x0:78,x1:94,z0:-80,z1:-52};zAnimal('rhino',ar,84,-74);zAnimal('rhino',ar,90,-66);zSign('RHINOCÉROS',86,-48.4,PI);mapLabels.push({n:'Rhinocéros',door:{x:86,z:-66}})}
  /* AUTRUCHES */
  {const A={x0:100,x1:118,z0:-82,z1:-50};zGround(A.x0,A.x1,A.z0,A.z1,0xd7c08a);zPen(A.x0,A.x1,A.z0,A.z1);zTree(112,-74,true);
   const ar={x0:102,x1:116,z0:-80,z1:-52};for(let k=0;k<4;k++)zAnimal('ostrich',ar,104+k*3,-60-k*4);zSign('AUTRUCHES',109,-48.4,PI);mapLabels.push({n:'Autruches',door:{x:109,z:-66}})}
  box(42,0.04,4,0,97,0,-84,{mat:cm,ts:3,shadow:false});box(4,0.04,32,0,98,0,-66,{mat:cm,ts:3,shadow:false});
  /* allées est */
  box(4,0.04,72,0,148,0,-86,{mat:cm,ts:3,shadow:false});box(48,0.04,4,0,148,0,-98,{mat:cm,ts:3,shadow:false});box(48,0.04,4,0,148,0,-72,{mat:cm,ts:3,shadow:false});
  /* LIONS */
  {const A={x0:126,x1:146,z0:-122,z1:-100};zGround(A.x0,A.x1,A.z0,A.z1,0xc9a86a);zPen(A.x0,A.x1,A.z0,A.z1,0x263238);zRock(138,-112,2,0xa1887f);zTree(131,-117,true);
   const ar={x0:128,x1:144,z0:-120,z1:-102};zAnimal('lion',ar,134,-108);zAnimal('lioness',ar,140,-104);zAnimal('lioness',ar,142,-116);zSign('LIONS',124,-104,-PI/2);mapLabels.push({n:'Lions',door:{x:136,z:-111}})}
  /* TIGRES */
  {const A={x0:150,x1:170,z0:-122,z1:-100};zGround(A.x0,A.x1,A.z0,A.z1,0x7a8f4a);zPen(A.x0,A.x1,A.z0,A.z1,0x263238);zWater(160,168,-119,-111);zRock(154,-104,1.5,0x8a8a8a);zTree(156,-116,false);
   const ar={x0:152,x1:168,z0:-120,z1:-102};zAnimal('tiger',ar,158,-108);zAnimal('tiger',ar,164,-104);zSign('TIGRES',149.6,-104,-PI/2);mapLabels.push({n:'Tigres',door:{x:160,z:-111}})}
  /* OURS */
  {const A={x0:126,x1:146,z0:-96,z1:-74};zGround(A.x0,A.x1,A.z0,A.z1,0x8d7b5a);zPen(A.x0,A.x1,A.z0,A.z1,0x263238);zWater(136,144,-92,-84);zRock(130,-90,1.6,0x8a8a8a);zTree(130,-78,false);
   const ar={x0:128,x1:144,z0:-94,z1:-76};zAnimal('bear',ar,134,-82);zAnimal('bear',ar,140,-80);zSign('OURS NOIRS',124,-78,-PI/2);mapLabels.push({n:'Ours',door:{x:136,z:-85}})}
  /* PANDAS */
  {const A={x0:150,x1:170,z0:-96,z1:-74};zGround(A.x0,A.x1,A.z0,A.z1,0x7cb342);zPen(A.x0,A.x1,A.z0,A.z1,0x263238);
   for(const [x,z] of [[153,-93],[167,-93],[167,-77],[160,-94]])for(let k=0;k<6;k++){const h=3+Math.random()*2;box(0.12,h,0.12,0x689f38,x+(Math.random()-0.5)*1.4,0,z+(Math.random()-0.5)*1.4,{shadow:false})}
   const ar={x0:152,x1:168,z0:-92,z1:-76};zAnimal('panda',ar,157,-84);zAnimal('panda',ar,163,-80);zSign('PANDAS',149.6,-78,-PI/2);mapLabels.push({n:'Pandas',door:{x:160,z:-85}})}
  /* SINGES */
  {const A={x0:126,x1:146,z0:-70,z1:-52};zGround(A.x0,A.x1,A.z0,A.z1,0x6b8f3a);zPen(A.x0,A.x1,A.z0,A.z1,0x263238);const wd=0x8d6e4a;zoo.perch=[];
   for(const [x,z,h] of [[130,-63,2.5],[136,-57,3.5],[142,-63,2.8],[138,-67,1.6],[130,-56,1.4]]){for(const [dx,dz] of [[-0.9,-0.9],[0.9,-0.9],[-0.9,0.9],[0.9,0.9]])box(0.18,h,0.18,wd,x+dx,0,z+dz,{shadow:false});box(2.2,0.15,2.2,0xa1887f,x,h,z,{shadow:false});zoo.perch.push([x,h+0.15,z])}
   for(let k=0;k<4;k++){const r=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,1,6),M(0xc8a165,0.9));scene.add(r);zoo.perch[k].rope=r;const A=zoo.perch[k],Bp=zoo.perch[(k+1)%5],a=new THREE.Vector3(A[0],A[1]+1,A[2]),b=new THREE.Vector3(Bp[0],Bp[1]+1,Bp[2]);r.position.copy(a).add(b).multiplyScalar(0.5);r.scale.y=a.distanceTo(b);r.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());r.done=1}
   for(let k=0;k<6;k++){const p=zoo.perch[k%5];const a=zAnimal('monkey',{x0:128,x1:144,z0:-68,z1:-54},p[0],p[2]);a.g.position.y=p[1];a.mk={from:k%5,to:k%5,t0:-9,y:p[1]}}
   zSign('SINGES',124,-56,-PI/2);mapLabels.push({n:'Singes',door:{x:136,z:-61}})}
  /* KANGOUROUS */
  {const A={x0:150,x1:170,z0:-70,z1:-52};zGround(A.x0,A.x1,A.z0,A.z1,0xc8a26a);zPen(A.x0,A.x1,A.z0,A.z1,0x263238);zTree(166,-56,true);zRock(154,-66,0.9,0xb07a50);
   const ar={x0:152,x1:168,z0:-68,z1:-54};for(let k=0;k<4;k++)zAnimal('kangaroo',ar,154+k*4,-62+(k%2)*4);zSign('KANGOUROUS',149.6,-56,-PI/2);mapLabels.push({n:'Kangourous',door:{x:160,z:-61}})}
  /* PINGOUINS */
  {const A={x0:76,x1:96,z0:-40,z1:-12};zGround(A.x0,A.x1,A.z0,A.z1,0xe3f2fd);zPen(A.x0,A.x1,A.z0,A.z1,0x546e7a);zWater(80,92,-34,-22,0.05);zoo.pp={x0:80,x1:92,z0:-34,z1:-22};zRock(78.5,-16,1,0xffffff);zRock(93,-37,1.2,0xeceff1);
   for(let k=0;k<8;k++)zAnimal('penguin',{x0:77.5,x1:94.5,z0:-38.5,z1:-13.5},79+(k%4)*4,-15-Math.floor(k/4)*20);zSign('PINGOUINS',86,-42.4,PI);mapLabels.push({n:'Pingouins',door:{x:86,z:-26}})}
  /* HIPPOS & FLAMANTS */
  {const A={x0:100,x1:118,z0:-40,z1:-12};zGround(A.x0,A.x1,A.z0,A.z1,0x7a9a4a);zPen(A.x0,A.x1,A.z0,A.z1);zWater(102,116,-36,-20,0.05);zoo.hp={x0:102,x1:116,z0:-36,z1:-20};
   zAnimal('hippo',{x0:103,x1:115,z0:-35,z1:-21},108,-30);zAnimal('hippo',{x0:103,x1:115,z0:-35,z1:-21},112,-24);for(let k=0;k<6;k++)zAnimal('flamingo',{x0:101.5,x1:116.5,z0:-18,z1:-13.5},103+k*2.2,-15.5);
   zSign('HIPPOS · FLAMANTS',109,-42.4,PI);mapLabels.push({n:'Hippos',door:{x:109,z:-28}})}
  /* SPECTACLE */
  {const pm=M(0xeceff1,0.6);box(37,0.6,0.5,0,148,0,-22.25,{mat:pm,shadow:false});box(37,0.6,0.5,0,148,0,-37.75,{mat:pm,shadow:false});box(0.5,0.6,16,0,129.75,0,-30,{mat:pm,shadow:false});box(0.5,0.6,16,0,166.25,0,-30,{mat:pm,shadow:false});
   colliders.push({x0:129.5,x1:166.5,z0:-38,z1:-22,h:4});zoo.water=zWater(130,166,-37.5,-22.5,0.45);zGround(130,166,-37.5,-22.5,0x0d47a1,0.02);
   box(16,0.9,3.2,0x0288d1,148,0,-39.6,{col:true});{const l=label('SPECTACLE MARIN','#0277bd','#fff',8,1.1);l.position.set(148,4.4,-41.3);for(const x of [140.6,155.4])box(0.25,4.6,0.25,0x01579b,x,0,-41.3)}
   const hp=new THREE.Mesh(new THREE.TorusGeometry(1.1,0.08,8,28),M(0xff5722,0.5));hp.position.set(148,3.8,-30);hp.rotation.y=PI/2;scene.add(hp);zoo.hoop=hp;box(0.12,3.6,0.12,0x9e9e9e,148,0,-37.4);box(0.12,0.12,7.4,0x9e9e9e,148,4.9,-33.8);box(0.05,1.1,0.05,0x9e9e9e,148,3.8+1.1,-30);
   for(let k=0;k<4;k++)box(36,0.45*(k+1),1.2,0x90a4ae,148,0,-19.4+k*1.2,{col:true,shadow:false});
   for(let k=0;k<2;k++){const d=new THREE.Group();zEll(M(0x78909c,0.35),0.5,0.5,1.9,d,0,0,0);zEll(M(0xcfd8dc,0.35),0.36,0.3,1.4,d,0,-0.16,0.1);const fn=new THREE.Mesh(new THREE.ConeGeometry(0.18,0.5,6),M(0x607d8b,0.4));fn.position.set(0,0.35,-0.1);fn.rotation.x=-0.4;d.add(fn);
     const tl=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.06,0.3),M(0x607d8b,0.4));tl.position.z=-1;d.add(tl);const nz=new THREE.Mesh(new THREE.ConeGeometry(0.1,0.4,8),M(0x78909c,0.35));nz.rotation.x=PI/2;nz.position.z=1.1;d.add(nz);for(const s of [-1,1])zEll(M(0x111111,0.3),0.06,0.06,0.06,d,s*0.2,0.1,0.65);
     d.traverse(c=>{if(c.isMesh)c.castShadow=true});d.position.set(148+Math.cos(k*PI)*14,0.2,-30);scene.add(d);zoo.dol.push({g:d,a:k*PI,j:null})}
   {const s=new THREE.Group();const sm=M(0x4e342e,0.4);zEll(sm,0.7,1.3,0.7,s,0,0.65,0);zEll(sm,0.42,0.4,0.5,s,0,1.4,0.12);zEll(M(0x111111,0.3),0.1,0.08,0.08,s,0,1.38,0.38);for(const sx of [-1,1]){const f=zEll(sm,0.12,0.45,0.25,s,sx*0.38,0.55,0.15);f.rotation.z=sx*0.6}
     s.position.set(152,0.9,-39.2);scene.add(s);zoo.seal=s;const bl=new THREE.Mesh(new THREE.SphereGeometry(0.28,14,10),new THREE.MeshStandardMaterial({map:T.stripes('#e53935','#ffeb3b'),roughness:0.4}));bl.visible=false;scene.add(bl);zoo.ball=bl}
   zoo.trainer=person(0x0288d1,0x263238,SKINS[1],0x3b2a1a,true,{});zoo.trainer.position.set(144,0.9,-39.2);
   for(let k=0;k<10;k++){const fe=k%2===0,row=k%3,x=134+k*2.9+(row?0.6:0);const p=person([0xe53935,0x43a047,0xfdd835,0x1e88e5,0x8e24aa][k%5],[0x2c3e50,0x5b7fa6,0x1b1b1b][k%3],SKINS[k%5],[0x3b2a1a,0x111111,0x8a5a2b][k%3],fe);const sh=0.45*(row+1);p.position.set(x,sh-0.8*p.userData.hs,-19.4+row*1.2);p.rotation.y=PI;p.userData.legs.forEach(l=>l.rotation.x=-PI/2);zoo.fans.push(p)}
   for(let k=0;k<6;k++){const x=133+k*5.4;spots.push({x,z:-20.6,r:1.2,where:-1,label:'Regarder le spectacle',act:()=>{setPose('sit',x,-19.4,PI,'bench',[x,-20.8],0.45);zoo.show.seated=true;if(zoo.show.t<0){zoo.show.next=0}else toast('Le spectacle est déjà commencé!')}})}
   zSign('SPECTACLE →',124,-28,-PI/2,'#0277bd');mapLabels.push({n:'Spectacle marin',door:{x:148,z:-28}})}
  /* kiosque & pique-nique */
  {box(4,1.1,2,0xff7043,122,0,-152,{col:true});box(4.6,0.15,2.6,0xffffff,122,2.7,-152);for(const x of [120.2,123.8])box(0.12,1.6,0.12,0xeeeeee,x,1.1,-152);const v=person(0xff7043,0x263238,SKINS[3],0x111111,false,{});v.position.set(122,0,-153.3);
   spots.push({x:122,z:-150.3,r:1.5,where:-1,label:'Collations (3 $)',act:()=>panel('Kiosque du zoo','<div class="gbtns">'+[['hotdog','Hot-dog'],['icecream','Crème glacée'],['popsicle','Popsicle'],['slush','Slush'],['chips','Chips'],['lemonade','Limonade']].map(([k,n])=>`<button data-a="${k}"><b>${n}</b> · 3 $</button>`).join('')+'</div>',a=>{closeMenu();if(money<3)return toast('Il te faut 3 $.');money-=3;hud();hold(a);toast('Miam!')})});
   for(const [x,z] of [[110,-136],[134,-136],[110,-142],[134,-142]]){box(2.2,0.08,1,0x8d6e4a,x,0.75,z,{col:true});for(const dz of [-0.85,0.85])box(2.2,0.06,0.35,0x8d6e4a,x,0.45,z+dz,{shadow:false})}}
  /* visiteurs */
  for(let k=0;k<10;k++){const fe=k%2===1,g=person([0xe53935,0x43a047,0xfdd835,0x1e88e5,0x8e24aa,0xff7043][k%6],[0x2c3e50,0x5b7fa6,0x1b1b1b,0xd2b48c][k%4],SKINS[(k*3)%5],[0x3b2a1a,0x111111,0x8a5a2b,0xc9a55a][k%4],fe);
    if(k<5)npcs.push({g,mode:'walk',beach:true,alongX:true,fix:-46+(k%2?1.2:-1.2),c:122,lim:44,p:80+k*16,dir:k%2?1:-1,sp:1+Math.random()*0.5});
    else npcs.push({g,mode:'walk',beach:true,alongX:false,fix:122+(k%2?1.2:-1.2),c:-80,lim:55,p:-20-(k-5)*24,dir:k%2?1:-1,sp:1+Math.random()*0.5})}
  for(const [x,z] of [[100,-46],[140,-46],[122,-70],[122,-110]])zTree(x+3,z+3.5,false);
  curWhere=cw}
function buildZooInteriors(){curWhere=-1;
  const i0=B.length;B.push({n:'Aquarium',k:'aquarium'},{n:'Vivarium',k:'vivarium'});const [IA,IV]=[i0,i0+1];
  placeBld(IA,98,-142,0,16,12,(g,w,d)=>{const P={parent:g};box(w,5,d,0x0277bd,0,0,0,P);box(w+0.4,0.4,d+0.4,0x01579b,0,5,0,P);box(1.8,2.5,0.1,0x263238,0,0,d/2+0.05,P);const l=label('AQUARIUM','#01579b','#ffffff',6,1,g);l.position.set(0,3.6,d/2+0.06);
    for(const [x,c] of [[-5,0xff9800],[5,0xffeb3b]]){const f=zEll(M(c,0.5),0.3,0.9,1.6,g,x,2.4,d/2+0.2);f.rotation.y=PI/2}});
  box(2.4,0.04,9,0,98,0,-132,{mat:TM(T.concrete(),'cc'),ts:3,shadow:false});
  placeBld(IV,150,-142,0,16,12,(g,w,d)=>{const P={parent:g};box(w,5,d,0x558b2f,0,0,0,P);box(w+0.4,0.4,d+0.4,0x33691e,0,5,0,P);box(1.8,2.5,0.1,0x263238,0,0,d/2+0.05,P);const l=label('VIVARIUM','#33691e','#ffffff',6,1,g);l.position.set(0,3.6,d/2+0.06);
    const sn=new THREE.Mesh(new THREE.TorusGeometry(0.9,0.14,8,24,PI*1.6),M(0xfdd835,0.5));sn.position.set(-5,2.6,d/2+0.2);g.add(sn)});
  box(2.4,0.04,9,0,150,0,-132,{mat:TM(T.concrete(),'cc'),ts:3,shadow:false});
  /* intérieur aquarium */
  {const S=shell(IA,22,18,0x0d2a45,checker('#16324f','#0f2740'),3.6);const {f,spot,seat,anim}=S,ox=S.ox,oz=S.oz;
   const gm=new THREE.MeshStandardMaterial({color:0x4fc3f7,transparent:true,opacity:0.38,emissive:0x0288d1,emissiveIntensity:0.45,roughness:0.05});
   const tanks=[[0,-8.2,18,1.6],[-10.2,-1,1.6,10],[10.2,-1,1.6,10]];const fishes=[];
   for(const [x,z,w,d] of tanks){f(w,0.5,d,0x263238,x,z,0);f(w,2.6,d,0,x,z,0.5,true,{mat:gm,shadow:false});f(w,0.2,d,0x263238,x,z,3.1,false);
     for(let k=0;k<Math.round((w+d)*1.4);k++){const c=[0xff9800,0xffeb3b,0xe91e63,0x00e5ff,0x76ff03,0xffffff][k%6],fm=new THREE.Group();zEll(M(c,0.4),0.12,0.22,0.36,fm,0,0,0);const tl=new THREE.Mesh(new THREE.ConeGeometry(0.12,0.2,4),M(c,0.4));tl.rotation.x=-PI/2;tl.position.z=-0.25;fm.add(tl);scene.add(fm);
       fishes.push({m:fm,cx:ox+x,cz:oz+z,w:w/2-0.25,d:d/2-0.25,y:1+Math.random()*1.8,ph:Math.random()*6,sp:0.3+Math.random()*0.5})}}
   /* grand bassin requin */
   const cyl=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,3.2,32,1,true),new THREE.MeshStandardMaterial({color:0x4fc3f7,transparent:true,opacity:0.3,emissive:0x0277bd,emissiveIntensity:0.4,side:THREE.DoubleSide}));cyl.position.set(ox,1.9,oz);scene.add(cyl);f(6.6,0.3,6.6,0x263238,0,0,0,true);colliders.push({x0:ox-3.3,x1:ox+3.3,z0:oz-3.3,z1:oz+3.3,h:4});
   const sh=new THREE.Group();zEll(M(0x78909c,0.4),0.6,0.6,2.4,sh,0,0,0);zEll(M(0xeceff1,0.4),0.45,0.3,1.8,sh,0,-0.2,0.1);const fn=new THREE.Mesh(new THREE.ConeGeometry(0.25,0.7,4),M(0x607d8b,0.4));fn.position.set(0,0.5,0);sh.add(fn);const tl=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.8,4),M(0x607d8b,0.4));tl.rotation.z=PI/2;tl.position.z=-1.3;sh.add(tl);
   for(const s of [-1,1])zEll(M(0x111111,0.3),0.08,0.08,0.08,sh,s*0.25,0.1,0.95);scene.add(sh);
   const jel=[];for(let k=0;k<5;k++){const j=new THREE.Mesh(new THREE.SphereGeometry(0.3,12,8,0,PI*2,0,PI/2),new THREE.MeshStandardMaterial({color:0xf48fb1,transparent:true,opacity:0.6,emissive:0xf06292,emissiveIntensity:0.6}));scene.add(j);jel.push(j)}
   anim(dt=>{for(const F of fishes){F.ph+=dt*F.sp;const x=F.cx+Math.sin(F.ph)*F.w,z=F.cz+Math.sin(F.ph*0.7+1)*F.d;const dx=Math.cos(F.ph)*F.w,dz=Math.cos(F.ph*0.7+1)*0.7*F.d;F.m.position.set(x,F.y+Math.sin(F.ph*2)*0.15,z);F.m.rotation.y=Math.atan2(dx,dz)}
     const a=t*0.5;sh.position.set(ox+Math.cos(a)*2,1.9+Math.sin(t*0.8)*0.4,oz+Math.sin(a)*2);sh.rotation.y=-a;
     jel.forEach((j,k)=>{j.position.set(ox-2+k,1.2+((t*0.3+k*0.37)%1)*2,oz-1+Math.sin(k*2)*1.5);j.scale.y=0.8+Math.sin(t*3+k)*0.25})});
   for(const x of [-6,6])seat(x,4,PI,0.45,[x,5],'S\'asseoir et admirer','bench');for(const x of [-6,6])f(3,0.45,0.6,0x455a64,x,4,0,false);
   spot(0,-6.6,'Toucher la vitre',()=>toast(['Un poisson-clown te regarde!','Les poissons se rassemblent devant toi.','Shhh! Ne cogne pas la vitre.'][Math.floor(Math.random()*3)]));
   spot(5,6.5,'Lire le panneau',()=>toast(['Le requin-nourrice peut vivre plus de 25 ans.','Les méduses n\'ont ni cerveau ni cœur!','Le poisson-clown vit dans les anémones.'][Math.floor(Math.random()*3)]));
   const gd=S.npc(-4,6,PI,{},true,0x0277bd);insideAnims[IA].forEach(fn=>fn(0));}
  /* intérieur vivarium */
  {const S=shell(IV,22,18,0x33402f,checker('#5d6b3a','#4e5a30'),3.6);const {f,spot,seat,anim}=S,ox=S.ox,oz=S.oz;
   const gm=new THREE.MeshStandardMaterial({color:0xc5e1a5,transparent:true,opacity:0.25,emissive:0x33691e,emissiveIntensity:0.3,roughness:0.05});
   const ter=(x,z,w,d)=>{f(w,0.9,d,0x4e342e,x,z,0);f(w,1.6,d,0,x,z,0.9,true,{mat:gm,shadow:false});f(w,0.12,d,0x8d6e63,x,z,0.92,false)};
   const snakes=[];const mkSnake=(cx,cz,c)=>{const seg=[];for(let k=0;k<14;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(0.09-k*0.004,8,6),M(c,0.5));scene.add(m);seg.push(m)}snakes.push({seg,cx,cz,ph:Math.random()*6})};
   ter(-7,-8.2,5,1.6);mkSnake(ox-7,oz-8.2,0xfdd835);ter(0,-8.2,5,1.6);mkSnake(ox,oz-8.2,0x43a047);ter(7,-8.2,5,1.6);
   const liz=new THREE.Group();zEll(M(0x8bc34a,0.5),0.18,0.12,0.5,liz,0,0,0);zEll(M(0x8bc34a,0.5),0.12,0.1,0.16,liz,0,0.02,0.32);const lt=zCyl(M(0x8bc34a,0.5),0.01,0.06,0.5,liz,0,0,-0.45);lt.rotation.x=PI/2;liz.position.set(ox+7,1.16,oz-8.2);scene.add(liz);
   ter(-10.2,-1,1.6,6);const tur=[];for(let k=0;k<2;k++){const tu=new THREE.Group();const sh=new THREE.Mesh(new THREE.SphereGeometry(0.3,12,8,0,PI*2,0,PI/2),M(0x6d4c41,0.6));tu.add(sh);zEll(M(0x9e9d24,0.6),0.12,0.12,0.16,tu,0,0.05,0.32);tu.position.set(ox-10.2,1.05,oz-2+k*2);scene.add(tu);tur.push(tu)}
   /* bassin des crocodiles */
   f(8,0.6,6,0x455a64,6,0,0);colliders.push({x0:ox+2,x1:ox+10,z0:oz-3,z1:oz+3,h:4});const wt=new THREE.Mesh(new THREE.PlaneGeometry(7.4,5.4),new THREE.MeshStandardMaterial({color:0x558b2f,transparent:true,opacity:0.8,roughness:0.1}));wt.rotation.x=-PI/2;wt.position.set(ox+6,0.62,oz);scene.add(wt);
   const cr=new THREE.Group();const cm=M(0x33691e,0.7);zEll(cm,0.8,0.4,2.4,cr,0,0,0);const jaw=new THREE.Group();jaw.position.z=1.1;cr.add(jaw);zEll(cm,0.5,0.18,1.1,jaw,0,0.05,0.5);const lj=new THREE.Group();jaw.add(lj);zEll(cm,0.46,0.12,1,lj,0,-0.1,0.45);
   for(const s of [-1,1])zEll(M(0xffeb3b,0.3),0.1,0.1,0.1,jaw,s*0.18,0.18,0.15);const ct=zCyl(cm,0.05,0.3,1.6,cr,0,0,-1.8);ct.rotation.x=PI/2;cr.position.set(ox+6,0.64,oz);scene.add(cr);
   spot(1.4,0,'Regarder le crocodile',()=>{snap=t;toast('CLAC! Le crocodile ouvre grand la gueule!');noise(0.25,300,0.4)});let snap=-9;
   anim(dt=>{for(const S2 of snakes){S2.ph+=dt*0.8;S2.seg.forEach((m,k)=>{const u=S2.ph-k*0.25;m.position.set(S2.cx+Math.sin(u)*2,1.13+(k===0?0.04:0),S2.cz+Math.sin(u*2.3)*0.5)})}
     liz.position.x=ox+7+Math.sin(t*0.4)*1.8;liz.rotation.y=Math.cos(t*0.4)>0?PI/2:-PI/2;tur.forEach((tu,k)=>{tu.position.z=oz-2+k*2+Math.sin(t*0.15+k)*0.8});
     cr.rotation.y=Math.sin(t*0.12)*0.5;cr.position.x=ox+6+Math.sin(t*0.12)*1;const op=t-snap<1.2?Math.sin((t-snap)/1.2*PI)*0.8:0.05+Math.max(0,Math.sin(t*0.5))*0.05;lj.rotation.x=op;jaw.rotation.x=-op*0.3});
   spot(-6,6.5,'Lire le panneau',()=>toast(['Le crocodile peut retenir son souffle plus d\'une heure.','Les tortues existent depuis plus de 200 millions d\'années.','Le serpent sent avec sa langue!'][Math.floor(Math.random()*3)]));
   S.npc(4,6,PI,{},false,0x558b2f);insideAnims[IV].forEach(fn=>fn(0));}
  buildZooRestos();
}
function buildZooRestos(){curWhere=-1;const cm=TM(T.concrete(),'cc');
  const defs=[{n:'Safari Grill',x:79,wall:0x8d6e4a,roof:0x2e7d32,sign:['SAFARI GRILL','#2e7d32','#ffeb3b'],floor:['#d7b98e','#c8a97e'],iw:0xf3e5ab,menu:[['hotdog','Hot-dog du ranger',4],['poutine','Poutine de la savane',6],['chips','Chips',2],['soda','Boisson gazeuse',2],['icecream','Crème glacée',3]]},
    {n:'Resto de la Jungle',x:166,wall:0x388e3c,roof:0x795548,sign:['RESTO DE LA JUNGLE','#795548','#c5e1a5'],floor:['#a5d6a7','#81c784'],iw:0xe8f5e9,menu:[['pizza','Pointe de pizza',4],['muffin','Muffin aux bananes',3],['apple','Pomme',1],['lemonade','Limonade tropicale',2],['popsicle','Sucette glacée aux fruits',2]]}];
  for(const D of defs){const i=B.length;B.push({n:D.n,k:'zresto'});
    placeBld(i,D.x,-142,0,12,10,(g,w,d)=>{const P={parent:g};box(w,4.2,d,D.wall,0,0,0,{...P,mat:TM(T.wood(D.wall),'wdz'+D.wall),ts:2});const rf=new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w,d)/2+0.6,2.4,4),M(D.roof,0.9));rf.position.y=5.4;rf.rotation.y=PI/4;rf.scale.z=d/w;g.add(rf);
      box(1.8,2.5,0.1,0x3e2723,0,0,d/2+0.05,P);for(const x of [-3.6,3.6])box(2,1.3,0.08,0x81d4fa,x,1.1,d/2+0.05,P);const l=label(D.sign[0],D.sign[1],D.sign[2],7,0.9,g);l.position.set(0,3.4,d/2+0.08);
      box(w+1,0.12,2.2,D.roof,0,2.75,d/2+1.1,P);for(const x of [-w/2,w/2])box(0.15,2.75,0.15,0x5d4037,x,0,d/2+2.1,P)});
    box(2.4,0.04,9,0,D.x,0,-132,{mat:cm,ts:3,shadow:false});
    for(const dx of [-4.5,4.5]){box(1.6,0.08,1.6,0xffffff,D.x+dx,0.75,-134.2,{col:true});const um=new THREE.Mesh(new THREE.ConeGeometry(1.4,0.6,10),M(D.roof,0.7));um.position.set(D.x+dx,2.5,-134.2);scene.add(um);box(0.06,2.2,0.06,0xeeeeee,D.x+dx,0,-134.2)}
    const S=shell(i,18,14,D.iw,checker(D.floor[0],D.floor[1]),3.4);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
    f(8,1.1,1,0x5d4037,0,-5.2);f(8.2,0.08,1.2,0xd7ccc8,0,-5.2,1.1,false);f(8,2,0.4,0x8d6e63,0,-6.8);f(2.4,0.9,0.6,0x9e9e9e,-2.5,-6.6,0.9,false);
    const cook=npc(-2.5,-6.1,0,{top:'long',hat:'beanie',hatC:0xffffff},false,0xffffff,0x37474f);anim(()=>cook.userData.arms[1].rotation.x=-1+Math.sin(t*4)*0.4);
    const cash=npc(2,-6,0,{top:'t'},true,parseInt(D.sign[1].slice(1),16),0x263238);
    spot(1,-3.8,'Commander',()=>panel(D.n+' · menu','<div class="gbtns">'+D.menu.map(([k,n,p])=>`<button data-a="${k}"><b>${n}</b> · ${p} $</button>`).join('')+'</div>',a=>{const it=D.menu.find(m=>m[0]===a);closeMenu();if(!it)return;if(money<it[2])return toast('Il te faut '+it[2]+' $.');money-=it[2];hud();kaching();hold(a);toast('Bon appétit!')}),1.4);
    const custs=[];
    for(const [tx,tz] of [[-5.5,-1],[0,0.5],[5.5,-1],[-5.5,3.6],[5.5,3.6]]){f(1.6,0.08,1.1,0xfafafa,tx,tz,0.75,true);f(0.12,0.75,0.12,0x5d4037,tx,tz,0,false);
      for(const s of [-1,1]){f(0.5,0.45,0.5,0x8d6e4a,tx+s*1.15,tz,0,false);seat(tx+s*1.15,tz,-s*PI/2,0.45,[tx+s*1.9,tz])}}
    for(const [x,z,r,fe] of [[-6.65,-1,PI/2,true],[1.15,0.5,-PI/2,false],[4.35,3.6,PI/2,true]]){const p=person([0xe53935,0x1e88e5,0xfdd835][custs.length],0x2c3e50,SKINS[(custs.length*2)%5],0x3b2a1a,fe);p.position.set(ox+x,0.45-0.8*p.userData.hs,oz+z);p.rotation.y=r;p.userData.legs.forEach(l=>l.rotation.x=-PI/2);custs.push(p);const ph=x;anim(()=>{p.userData.arms[1].rotation.x=-1.1+Math.max(0,Math.sin(t*1.5+ph))*0.6})}
    const wt=npc(0,2,0,{uniform:'waiter'},true);anim(()=>{const q=t*0.25;wt.position.x=ox+Math.sin(q)*6;wt.position.z=oz+1.9;wt.rotation.y=Math.cos(q)>0?PI/2:-PI/2;walkAnim(wt,t*6,0.4)});
    if(D.x<100){for(const x of [-8.6,8.6])for(const z of [-3,2]){f(0.15,3.4,0.15,0xc5e1a5,x,z,0,false);const pl=new THREE.Mesh(blob(0.6),M(0x558b2f,0.9));pl.position.set(ox+x,0.6,oz+z+1);scene.add(pl)}
      for(const [x,tx2] of [[-4,'LIONS'],[4,'GIRAFES']]){const l=label(tx2,'#5d4037','#ffeb3b',2.4,0.6);l.position.set(ox+x,2.3,oz-6.98)}}
    else{for(let k=0;k<10;k++){const v=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,1.6+Math.random(),6),M(0x33691e,0.9));v.position.set(ox-8+k*1.8,2.6,oz+(k%2?-6.8:6.8));scene.add(v);const lf=new THREE.Mesh(blob(0.3),M(0x689f38,0.9));lf.position.set(v.position.x,1.9,v.position.z);scene.add(lf)}
      const l=label('BANANES FRAÎCHES','#33691e','#fff59d',3.4,0.6);l.position.set(ox+4,2.3,oz-6.98)}
  }
}

function updateZoo(dt){if(inside>=0)return;const P=player.position;if(Math.abs(P.x-122)>90||P.z>40||P.z<-200)return;
  for(const a of zoo.an){const g=a.g;if(a.mk){const m=a.mk,pc=zoo.perch;if(t-m.t0>2.6+Math.random()*0.02&&Math.random()<dt*0.7){m.from=m.to;m.to=Math.floor(Math.random()*pc.length);m.t0=t;if(Math.random()<0.2)zooSnd('monkey',Math.hypot(P.x-g.position.x,P.z-g.position.z))}
      const u=Math.min(1,(t-m.t0)/0.9),A=pc[m.from],Bp=pc[m.to];g.position.set(A[0]+(Bp[0]-A[0])*u+Math.sin(a.ph)*0.3,A[1]+(Bp[1]-A[1])*u+Math.sin(u*PI)*2.2,A[2]+(Bp[2]-A[2])*u);if(u<1&&m.from!==m.to)g.rotation.y=Math.atan2(Bp[0]-A[0],Bp[2]-A[2]);
      g.userData.arms.forEach((ar,k)=>ar.rotation.x=u<1?-2.6:-0.3+Math.sin(t*3+k+a.ph)*0.3);continue}
    const dx=a.tx-g.position.x,dz=a.tz-g.position.z,d=Math.hypot(dx,dz);let mv=false;
    if(a.feed&&t<a.feed&&d<0.3){g.rotation.y+=(Math.atan2(119-g.position.x,-104-g.position.z)-g.rotation.y)*Math.min(1,dt*3);const nk=g.userData.neck;nk.rotation.x=0.32+Math.sin(t*2)*0.08;}
    else if(a.wait>0){a.wait-=dt;if(a.wait<=0){const A=a.area;a.tx=A.x0+Math.random()*(A.x1-A.x0);a.tz=A.z0+Math.random()*(A.z1-A.z0)}}
    else if(d<0.3){a.wait=2+Math.random()*6;if(Math.random()<0.25)zooSnd(a.kind==='lioness'?'lion':a.kind,Math.hypot(P.x-g.position.x,P.z-g.position.z))}
    else{const ty=Math.atan2(dx,dz);let df=ty-g.rotation.y;while(df>PI)df-=PI*2;while(df<-PI)df+=PI*2;g.rotation.y+=df*Math.min(1,dt*2.5);const s=a.sp*(a.feed&&t<a.feed?1.6:1);g.position.x+=Math.sin(g.rotation.y)*s*dt;g.position.z+=Math.cos(g.rotation.y)*s*dt;mv=true}
    a.ph+=dt*(mv?a.sp*5:1);const L=g.userData.legs;if(L){const s=mv?Math.sin(a.ph)*0.45:0;if(L.length===2){L[0].rotation.x=s*1.3;L[1].rotation.x=-s*1.3}else{L[0].rotation.x=s;L[3].rotation.x=s;L[1].rotation.x=-s;L[2].rotation.x=-s}}if(a.kind==='kangaroo'){g.position.y=mv?Math.abs(Math.sin(a.ph*0.5))*0.7:0;g.userData.body.rotation.x=mv?0.25:0}
    if(g.userData.tail)g.userData.tail.rotation.z=Math.sin(t*2+a.ph)*0.3;if(g.userData.trunk)g.userData.trunk.forEach((j,k)=>j.rotation.x=(k?0.12:0.25)+Math.sin(t*1.3+a.ph)*0.12*(k+1)*0.4);
    if(a.kind==='giraffe'&&!(a.feed&&t<a.feed))g.userData.neck.rotation.x=0.32+Math.sin(t*0.7+a.ph)*0.06;
    if(a.kind==='penguin'){const b=g.userData.body;b.rotation.z=mv?Math.sin(a.ph*1.5)*0.18:0;const pp=zoo.pp,inw=g.position.x>pp.x0&&g.position.x<pp.x1&&g.position.z>pp.z0&&g.position.z<pp.z1;g.position.y+=((inw?-0.45:0)-g.position.y)*Math.min(1,dt*4);b.rotation.x+=((inw?1.2:0)-b.rotation.x)*Math.min(1,dt*4)}
    if(a.kind==='hippo'){const hp=zoo.hp,inw=g.position.x>hp.x0&&g.position.x<hp.x1&&g.position.z>hp.z0&&g.position.z<hp.z1;g.position.y+=((inw?-0.8+Math.sin(t*0.6+a.ph)*0.15:0)-g.position.y)*Math.min(1,dt*2)}
    if(a.kind==='flamingo'&&!mv)g.rotation.z=Math.sin(t*0.5+a.ph)*0.03}
  /* spectacle */
  const S=zoo.show,dP=Math.hypot(P.x-148,P.z+30);S.next-=dt;
  if(S.t<0&&S.next<=0&&dP<45){S.t=0;if(dP<35)toast('Mesdames et messieurs, bienvenue au Spectacle marin!');[523,659,784,1047].forEach((n,k)=>tone(n,0.3,k*0.18,'triangle',0.1))}
  const tr=zoo.trainer,sl=zoo.seal;
  zoo.dol.forEach((D,k)=>{const g=D.g;if(D.j){const u=(t-D.j.t0)/D.j.dur;if(u>=1){g.position.set(D.j.x1,0.2,D.j.z1);if(dP<45){zSplash(D.j.x1,0.5,D.j.z1);noise(0.5,600,0.35)}D.j=null}else{const x=D.j.x0+(D.j.x1-D.j.x0)*u,z=D.j.z0+(D.j.z1-D.j.z0)*u,y=0.2+Math.sin(u*PI)*D.j.h;g.position.set(x,y,z);g.rotation.y=Math.atan2(D.j.x1-D.j.x0,D.j.z1-D.j.z0);g.rotation.x=-Math.cos(u*PI)*1.1;if(u<0.05&&!D.j.sp){D.j.sp=1;if(dP<45)zSplash(D.j.x0,0.5,D.j.z0,12)}}}
    else{D.a+=dt*(0.55+k*0.1);const x=148+Math.cos(D.a)*14*(k?0.8:1),z=-30+Math.sin(D.a)*5.5*(k?0.7:1);g.rotation.y=Math.atan2(-Math.sin(D.a)*14,Math.cos(D.a)*5.5);g.rotation.x=0;g.position.set(x,0.2+Math.sin(t*2+k)*0.08,z)}});
  const jump=(k,x0,x1,h=3.8,dur=1.7)=>{const D=zoo.dol[k];if(D.j)return;D.j={t0:t,dur,x0,x1,z0:-30,z1:-30,h}};
  if(S.t>=0){const p=S.t;S.t+=dt;const at=v=>p<v&&S.t>=v;
    if(at(3))jump(0,139,157);if(at(6.5))jump(1,157,139);if(at(10))jump(0,157,139,4.2);if(at(13))jump(1,139,157,4.2);
    if(at(15)){if(dP<35)toast('Et voici Gaston l\'otarie!');zoo.ball.visible=true}
    if(S.t>15&&S.t<26){sl.position.x=148+Math.sin((S.t-15)*0.6)*2;sl.rotation.z=Math.sin(S.t*4)*0.08;zoo.ball.position.set(sl.position.x,sl.position.y+2.05+Math.abs(Math.sin(S.t*3))*0.9,sl.position.z+0.3);if(at(20)&&dP<35){toast('Bravo Gaston!');for(let k=0;k<6;k++)noise(0.08,1500,0.08)}}
    if(at(26)){zoo.ball.visible=false;sl.rotation.z=0;if(dP<35)toast('Le grand final!')}
    if(at(28)){jump(0,139,157,5,2);jump(1,157,139,5,2)}
    if(at(30.2)&&dP<35&&P.z>-22&&P.z<-17){toast('SPLASH! La première rangée est toute mouillée!')}
    if(at(31.5)){if(dP<40){toast('Merci d\'être venus! Prochain spectacle dans une minute.');for(let k=0;k<14;k++)noise(0.12,1200+Math.random()*1500,0.06+Math.random()*0.05)}}
    if(S.t>34){S.t=-1;S.next=60;S.seated=false}
    tr.userData.arms[0].rotation.x=-2.2+Math.sin(t*3)*0.4;tr.userData.arms[1].rotation.x=S.t>15&&S.t<26?-1.2:-0.2+Math.sin(t*2)*0.2;
    const ch=S.t>31&&S.t<34||S.t>20&&S.t<21.5;zoo.fans.forEach((f,k)=>{f.userData.arms.forEach(a=>a.rotation.x=ch?-2.8+Math.sin(t*12+k)*0.3:-0.4)})}
  else{tr.userData.arms.forEach(a=>a.rotation.x=0);sl.position.x=152;zoo.fans.forEach(f=>f.userData.arms.forEach(a=>a.rotation.x=-0.4))}
  if(zoo.hoop)zoo.hoop.rotation.x=Math.sin(t)*0.05;
  for(let k=zoo.spl.length-1;k>=0;k--){const s=zoo.spl[k];s.t+=dt;s.v.y-=14*dt;s.m.position.addScaledVector(s.v,dt);if(s.m.position.y<0.4||s.t>2){scene.remove(s.m);zoo.spl.splice(k,1)}}
  if(zoo.water)zoo.water.position.y=0.45+Math.sin(t*1.5)*0.02;
  for(let k=0;k<4;k++){const r=zoo.perch[k].rope,A=zoo.perch[k],Bp=zoo.perch[(k+1)%5];const a=new THREE.Vector3(A[0],A[1]+1,A[2]),b=new THREE.Vector3(Bp[0],Bp[1]+1,Bp[2]);if(!r.done){r.position.copy(a).add(b).multiplyScalar(0.5);r.scale.y=a.distanceTo(b);r.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());r.done=1}}
}

/* ---------- CHOCOLATERIE FANTASTIQUE ---------- */
const choco={smoke:[],chim:[],ride:null,bars:[],count:0,last:0,boat:null};
function chocTex(){return once('choctex',()=>{const t2=tex((g,S)=>{g.fillStyle='#5d3418';g.fillRect(0,0,S,S);for(let i=0;i<60;i++){g.strokeStyle=['#7b4a26','#4a2810','#8d5a32'][i%3];g.lineWidth=4+Math.random()*8;g.beginPath();const y=Math.random()*S;g.moveTo(0,y);for(let x=0;x<=S;x+=32)g.lineTo(x,y+Math.sin(x*0.03+i)*10);g.stroke()}});t2.wrapS=t2.wrapT=THREE.RepeatWrapping;return t2})}
function spiralTex(a,b){return once('spi'+a+b,()=>tex((g,S)=>{g.fillStyle=a;g.fillRect(0,0,S,S);g.strokeStyle=b;g.lineWidth=S/14;g.beginPath();for(let k=0;k<600;k++){const u=k/600*PI*8,r=u/(PI*8)*S/2;g.lineTo(S/2+Math.cos(u)*r,S/2+Math.sin(u)*r)}g.stroke()}))}
function lolli(x,y,z,r,c1,c2,p=scene,stick=true){const d=new THREE.Mesh(new THREE.CylinderGeometry(r,r,r*0.25,28),new THREE.MeshStandardMaterial({map:spiralTex(c1,c2),roughness:0.3}));d.rotation.x=PI/2;d.position.set(x,y,z);d.castShadow=true;p.add(d);
  if(stick){const s=new THREE.Mesh(new THREE.CylinderGeometry(r*0.08,r*0.08,y,8),M(0xffffff,0.4));s.position.set(x,y/2,z);p.add(s)}return d}
function caneMat(){const m=new THREE.MeshStandardMaterial({map:stripeTex('#ffffff','#e53935'),roughness:0.35});m.map=m.map.clone();m.map.needsUpdate=true;m.map.repeat.set(1,6);m.map.rotation=0.5;return m}
function buildChoco(){
  const i=B.length;B.push({n:'Chocolaterie Fantastique',k:'choco',big:true});const IC=i;
  placeBld(IC,27,-138,-PI/2,24,18,(g,W,D)=>{const P={parent:g};box(W,7,D,0xb388ff,0,0,0,P);box(W+0.4,0.4,D+0.4,0x5d3418,0,7,0,P);
    for(let k=0;k<26;k++){const x=-W/2+k*W/25;const dr=new THREE.Mesh(new THREE.SphereGeometry(0.35+Math.random()*0.2,10,8),M(0x5d3418,0.3));dr.scale.set(0.8,1.2+Math.random()*0.9,0.6);dr.position.set(x,6.95-Math.random()*0.25,D/2+0.12);g.add(dr)}
    for(let k=0;k<5;k++){const r=new THREE.Mesh(new THREE.ConeGeometry(2.6,2.2,4),M([0xff80ab,0xffd54f,0x80deea,0xa5d6a7,0xff8a65][k],0.5));r.position.set(-W/2+2.6+k*4.7,8.3,0);r.rotation.y=PI/4;g.add(r)}
    for(const [x,c] of [[-7,0xff4081],[0,0x00e5ff],[7,0x76ff03]]){const ch=new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.7,4,12),caneMat());ch.position.set(x,9,-3);g.add(ch);choco.chim.push({g,x,y:11,z:-3,c})}
    for(const x of [-W/2+0.6,W/2-0.6,-3.2,3.2]){const cn=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,6.6,12),caneMat());cn.position.set(x,3.3,D/2+0.5);g.add(cn)}
    box(4.6,3.6,0.15,0x4e2a10,0,0,D/2+0.08,P);for(let r=0;r<3;r++)for(let c=0;c<2;c++)box(2,1,0.1,0x6d3c1c,-1.05+c*2.1,0.2+r*1.15,D/2+0.18,P);
    const l=label('CHOCOLATERIE FANTASTIQUE','#ff4081','#fff59d',10,1.3,g);l.position.set(0,4.9,D/2+0.12);
    for(const s of [-1,1]){lolli(s*(W/2+1.6),4.5,D/2-2,1.4,s<0?'#ff4081':'#ffeb3b',s<0?'#ffffff':'#e91e63',g);for(let k=0;k<3;k++){const gd=new THREE.Mesh(new THREE.SphereGeometry(0.5,12,10),M([0xff5252,0x69f0ae,0x40c4ff][k],0.2));gd.position.set(s*(W/2-2-k*1.8),0.5,D/2+2.2);gd.castShadow=true;g.add(gd)}}
    for(let k=0;k<8;k++){const p=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.04,1.2),M([0xff80ab,0xfff59d,0x80deea,0xa5d6a7][k%4],0.6));p.position.set(0,0.075,D/2+1.2+k*1.25);g.add(p)}});
  /* intérieur */
  const S=shell(IC,32,26,0xf8bbd0,checker('#fce4ec','#f8bbd0'),7);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
  const ct=chocTex(),rm=new THREE.MeshStandardMaterial({map:ct,roughness:0.15,metalness:0.1});rm.map.repeat.set(6,1);
  const RZ=-4,riv=new THREE.Mesh(new THREE.PlaneGeometry(32,4.4),rm);riv.rotation.x=-PI/2;riv.position.set(ox,0.08,oz+RZ);scene.add(riv);
  for(const s of [-1,1])f(32,0.25,0.3,0x4e2a10,0,RZ+s*2.35,0,false);
  colliders.push({x0:ox-16,x1:ox+2.8,z0:oz+RZ-2.3,z1:oz+RZ+2.3,h:4},{x0:ox+5.2,x1:ox+16,z0:oz+RZ-2.3,z1:oz+RZ+2.3,h:4});
  /* cascade */
  const wm=new THREE.MeshStandardMaterial({map:ct.clone(),roughness:0.15,transparent:true,opacity:0.95});wm.map.needsUpdate=true;wm.map.repeat.set(1,2);const wf=new THREE.Mesh(new THREE.PlaneGeometry(4,6.6),wm);wf.rotation.y=PI/2;wf.position.set(ox-15.75,3.4,oz+RZ);scene.add(wf);
  f(0.6,6.8,6,0xe1bee7,-15.7,RZ,0,false);for(let k=0;k<6;k++){const fo=new THREE.Mesh(new THREE.SphereGeometry(0.4+Math.random()*0.3,10,8),M(0x8d5a32,0.2));fo.position.set(ox-15+Math.random(),0.2,oz+RZ-1.5+Math.random()*3);scene.add(fo)}
  /* pont en bonbon */
  {const br=new THREE.Group();for(let k=0;k<9;k++){const p=new THREE.Mesh(new THREE.BoxGeometry(2.6,0.15,0.6),M([0xff80ab,0xffffff][k%2],0.4));const u=(k-4)/4;p.position.set(0,0.35+(1-u*u)*0.5,u*2.7);p.rotation.x=-u*0.35;br.add(p)}for(const s of [-1,1]){const rl=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,5.6,8),caneMat());rl.rotation.x=PI/2;rl.position.set(s*1.25,1.3,0);br.add(rl);for(const z of [-2.6,0,2.6])zCyl(caneMat(),0.08,0.08,1.2,br,s*1.25,0.7,z)}br.position.set(ox+4,0,oz+RZ);scene.add(br)}
  /* jardin de bonbons (nord) */
  for(const [x,z,r,a,b] of [[-11,-10,1.2,'#ff4081','#ffffff'],[-6,-11.5,0.9,'#ffeb3b','#ff5722'],[9,-10.5,1.3,'#00e5ff','#ffffff'],[13,-8.6,0.8,'#76ff03','#ffffff']]){lolli(ox+x,2.6+r,oz+z,r,a,b);colliders.push({x0:ox+x-0.3,x1:ox+x+0.3,z0:oz+z-0.3,z1:oz+z+0.3})}
  for(const [x,z,s] of [[-13.5,-11.5,1.3],[5,-11.5,1],[14,-12,1.1],[-8,-8.4,0.7]]){f(0.5*s,1.4*s,0.5*s,0xfff8e1,x,z,0,true);const cap=new THREE.Mesh(new THREE.SphereGeometry(1.1*s,16,10,0,PI*2,0,PI/2),M([0xff5252,0xff80ab,0xb388ff,0xffd54f][Math.round(x)&3],0.4));cap.position.set(ox+x,1.4*s,oz+z);cap.castShadow=true;scene.add(cap);
    for(let k=0;k<6;k++){const d=new THREE.Mesh(new THREE.SphereGeometry(0.14*s,8,6),M(0xffffff,0.3));const a=k/6*6.28;d.position.set(ox+x+Math.cos(a)*0.65*s,1.4*s+0.55*s,oz+z+Math.sin(a)*0.65*s);scene.add(d)}}
  {const gr=new THREE.Mesh(new THREE.PlaneGeometry(31,6.4),M(0x9ccc65,1));gr.rotation.x=-PI/2;gr.position.set(ox,0.02,oz-9.6);scene.add(gr)}
  /* fontaine de chocolat */
  {f(3,0.5,3,0xd7ccc8,6.5,-9,0,true);const tiers=[];for(let k=0;k<3;k++){const ti=new THREE.Mesh(new THREE.CylinderGeometry(1.2-k*0.35,1.3-k*0.35,0.15,24),M(0xcfd8dc,0.2,0.8));ti.position.set(ox+6.5,0.9+k*0.6,oz-9);scene.add(ti);const cv=new THREE.Mesh(new THREE.CylinderGeometry(1.15-k*0.35,1.3-k*0.35,0.6,24,1,true),new THREE.MeshStandardMaterial({map:ct.clone(),roughness:0.15,side:THREE.DoubleSide}));cv.material.map.needsUpdate=true;cv.position.set(ox+6.5,0.6+k*0.6,oz-9);scene.add(cv);tiers.push(cv)}
   anim(dt=>tiers.forEach(c=>c.material.map.offset.y-=dt*0.6));spot(6.5,-7,'Tremper une fraise dans le chocolat',()=>{hold('choco');toast('Une fraise toute enrobée de chocolat… miam!')},1.4)}
  /* mur de bonbons */
  {for(let r=0;r<5;r++)for(let c=0;c<14;c++){const m=new THREE.Mesh(new THREE.SphereGeometry(0.22,10,8),M([0xff5252,0x69f0ae,0x40c4ff,0xffeb3b,0xe040fb,0xff9100][(r*3+c)%6],0.15));m.position.set(ox-7+c*1,1+r*0.7,oz-12.75);scene.add(m)}f(15,4.4,0.2,0xfce4ec,0,-12.95,0.4,false);
   spot(-0.5,-11.6,'Goûter un bonbon magique',()=>{const r=Math.floor(Math.random()*4);if(r===0){setFx(1.3,20,'Bonbon turbo');toast('Bonbon turbo! Tu cours super vite pendant 20 secondes!')}else if(r===1){toast('Bonbon pétillant! Ça explose de saveurs dans ta bouche!');for(let k=0;k<8;k++)noise(0.05,3000,0.05)}else if(r===2){hold('popsicle');toast('Un bonbon glacé à la framboise!')}else toast('Saveur mystère : tarte au sucre de la Beauce!')},1.6)}
  /* barbe à papa */
  {f(1.4,1,1.4,0xff80ab,-4,-8.4);const cc=new THREE.Mesh(blob(0.6),M(0xf8bbd0,1));cc.position.set(ox-4,1.6,oz-8.4);scene.add(cc);anim(()=>{cc.rotation.y+=0.08;cc.scale.setScalar(1+Math.sin(t*2)*0.1)});spot(-4,-7,'Barbe à papa géante',()=>toast('Une barbe à papa grosse comme ta tête!'),1.3)}
  /* bateau sur la rivière */
  {const bt=new THREE.Group();const hull=new THREE.Mesh(new THREE.BoxGeometry(1.6,0.6,3),M(0xff4081,0.4));hull.position.y=0.25;bt.add(hull);const prow=new THREE.Mesh(new THREE.ConeGeometry(0.8,1.4,4),M(0xff4081,0.4));prow.rotation.x=PI/2;prow.rotation.y=PI/4;prow.position.set(0,0.25,2.1);bt.add(prow);
   box(1.5,0.12,0.6,0xfff59d,0,0.55,-0.6,{parent:bt});lolli(0,1.8,-1.3,0.4,'#ffeb3b','#e91e63',bt);bt.position.set(ox-12,0,oz+RZ);bt.rotation.y=PI/2;scene.add(bt);choco.boat=bt;
   f(3,0.3,1.6,0x8d6e4a,-12,RZ+3,0,false);
   spot(-12,RZ+3.4,'Faire un tour de bateau sur la rivière',()=>{const bx=bt.position.x,bz=bt.position.z;setPose('sit',bx,bz,PI/2,'chair',[ox-12,oz+RZ+3.6],0.62);choco.ride={t0:t};toast('Tout le monde à bord! On descend la rivière de chocolat!');[523,659,784].forEach((n,k)=>tone(n,0.25,k*0.15,'triangle',0.1))},1.4);
   anim(dt=>{rm.map.offset.x-=dt*0.25;wm.map.offset.y+=dt*0.8;const R=choco.ride;let x;
     if(R){const u=(t-R.t0)/16;if(u>=1||!pose){choco.ride=null;if(pose){standUp();player.position.set(ox-12,0,oz+RZ+3.6)}x=ox-12}else{const v=u<0.5?u*2:2-u*2;x=ox-12.5+(Math.sin((v-0.5)*PI)*0.5+0.5)*12.5;bt.rotation.y=u<0.5?PI/2:-PI/2;player.position.set(x,-0.18+Math.sin(t*2)*0.05,oz+RZ);face=bt.rotation.y;player.rotation.y=face}}
     else{x=ox-12;bt.rotation.y=PI/2}bt.position.set(x,Math.sin(t*2)*0.05,oz+RZ)})}
  /* ligne de production (sud) */
  {const LZ=4,bm=new THREE.MeshStandardMaterial({map:stripeTex('#455a64','#37474f'),roughness:0.6});bm.map.repeat.set(10,1);f(20,0.9,1,0x9e9e9e,-3,LZ,0,true);const belt=box(20,0.04,0.9,0,ox-3,0.9,oz+LZ,{mat:bm,shadow:false});
   f(2.4,2.6,1.8,0x7b4a26,-12,LZ,0,true);{const pot=new THREE.Mesh(new THREE.CylinderGeometry(1.2,0.9,1.2,20),M(0xcfd8dc,0.2,0.8));pot.position.set(ox-12,3.2,oz+LZ);scene.add(pot);const sp=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.05,0.05,20),rm);sp.position.set(ox-12,3.78,oz+LZ);scene.add(sp);const st=new THREE.Mesh(new THREE.BoxGeometry(0.1,1.4,0.1),M(0x8d6e4a,0.6));st.position.set(ox-12,4,oz+LZ);scene.add(st);anim(()=>{st.rotation.z=Math.sin(t*2)*0.4;st.position.x=ox-12+Math.sin(t*2)*0.3})}
   {const wr=new THREE.Group();box(2.2,2.4,1.6,0xff4081,0,0,0,{parent:wr});box(2.3,0.5,1.7,0xffeb3b,0,2.4,0,{parent:wr});const lt=new THREE.Mesh(new THREE.SphereGeometry(0.2,10,8),emit(0x76ff03));lt.position.set(0,3.1,0);wr.add(lt);wr.position.set(ox,0,oz+LZ);scene.add(wr);colliders.push({x0:ox-1.1,x1:ox+1.1,z0:oz+LZ-0.8,z1:oz+LZ+0.8});anim(()=>lt.material.emissiveIntensity=0.6+Math.abs(Math.sin(t*5)))}
   {const l=label('EMBALLEUSE','#ff4081','#fff',2,0.4);l.position.set(ox,2,oz+LZ+0.82)}
   const geoL=new THREE.SphereGeometry(0.2,10,8),geoB=new THREE.BoxGeometry(0.6,0.12,0.3),mL=M(0x5d3418,0.2),wrapC=[0xe53935,0x1e88e5,0x8e24aa,0x43a047,0xff9100].map(c=>M(c,0.4));
   for(let k=0;k<14;k++){const m=new THREE.Mesh(geoL,mL);m.castShadow=true;scene.add(m);choco.bars.push({m,s:k*1.3,c:k%5})}
   anim(dt=>{bm.map.offset.x-=dt*0.4;for(const b of choco.bars){b.s+=dt*0.8;if(b.s>18.2){b.s-=18.2;choco.count++;b.c=(b.c+1)%5}const x=ox-11+b.s;b.m.position.set(x,1.02,oz+LZ);if(x<ox-9.5){b.m.geometry=geoL;b.m.material=mL;b.m.scale.set(1,0.6,1)}else if(x<ox){b.m.geometry=geoB;b.m.material=mL;b.m.scale.set(1,1,1)}else{b.m.geometry=geoB;b.m.material=wrapC[b.c];b.m.scale.set(1.08,1.3,1.1)}}});
   f(3,0.9,1.4,0xd7ccc8,9,LZ,0,true);for(let k=0;k<6;k++)f(0.5,0.3,0.4,[0xe53935,0x1e88e5,0xffeb3b][k%3],8+k%3*0.6,LZ-0.3+Math.floor(k/3)*0.6,0.9,false);
   spot(9,LZ+1.4,'Remplir une boîte de chocolats (+5 $)',()=>{if(choco.count-choco.last<10)return toast('Pas assez de tablettes emballées : attends la machine.');choco.last=choco.count;money+=5;hud();kaching();toast('Une belle boîte de chocolats prête à vendre! +5 $')},1.4);
   spot(-12,LZ+1.6,'Brasser le chocolat',()=>{toast('Le chocolat fondu est lisse et brillant!');noise(0.6,250,0.2)},1.4);
   spot(0,LZ+1.6,'Goûter une tablette',()=>{hold('choco');toast(['Chocolat au lait et érable!','Chocolat noir 70 %, intense!','Chocolat blanc aux framboises!','Chocolat aux noisettes croquantes!'][Math.floor(Math.random()*4)])},1.3)}
  /* boutique près de la porte */
  {f(4,1.1,1,0x6d3c1c,9,9.5);f(4.2,0.08,1.2,0xff80ab,9,9.5,1.1,false);npc(9,8.4,0,{top:'long',hat:'beanie',hatC:0xffffff},true,0xff80ab,0x4e2a10);
   spot(9,10.8,'Acheter des friandises (2 $)',()=>panel('Boutique de la chocolaterie','<div class="gbtns">'+[['choco','Tablette de chocolat'],['icecream','Crème glacée au chocolat'],['popsicle','Sucette glacée'],['donut','Beigne au chocolat']].map(([k,n])=>`<button data-a="${k}"><b>${n}</b> · 2 $</button>`).join('')+'</div>',a=>{closeMenu();if(money<2)return toast('Il te faut 2 $.');money-=2;hud();hold(a);toast('Miam!')}),1.4);
   for(let k=0;k<5;k++)lolli(ox-13+k*1.4,1.6,oz+11.6,0.45,['#ff4081','#ffeb3b','#00e5ff','#76ff03','#e040fb'][k],'#ffffff')}
  /* chocolatiers */
  for(const [x,z,r,fe] of [[-12,2.6,0,false],[-3,2.6,0,true],[3,5.4,PI,false],[9,2.4,0,true],[-9,-7.2,PI,true],[11,-6.8,PI/2,false]]){const w=npc(x,z,r,{top:'long',hat:'beanie',hatC:0xffffff},fe,0xffffff,0x6d3c1c);const ph=x;anim(()=>{w.userData.arms[1].rotation.x=-0.9+Math.sin(t*2+ph)*0.4;w.userData.arms[0].rotation.x=-0.6+Math.sin(t*1.5+ph)*0.2})}
  insideAnims[IC].forEach(fn=>fn(0));
}
function updateChocoOut(dt){if(inside>=0)return;const P=player.position;if(Math.hypot(P.x-27,P.z+138)>80)return;
  if(Math.random()<dt*6){const c=choco.chim[Math.floor(Math.random()*choco.chim.length)];if(c){const v=new THREE.Vector3(c.x,c.y,c.z);c.g.localToWorld(v);const m=new THREE.Mesh(new THREE.SphereGeometry(0.5,10,8),new THREE.MeshStandardMaterial({color:c.c,transparent:true,opacity:0.7,roughness:1}));m.position.copy(v);scene.add(m);choco.smoke.push({m,t:0})}}
  for(let k=choco.smoke.length-1;k>=0;k--){const s=choco.smoke[k];s.t+=dt;s.m.position.y+=dt*1.6;s.m.position.x+=dt*0.4;s.m.scale.setScalar(1+s.t*0.8);s.m.material.opacity=Math.max(0,0.7-s.t*0.18);if(s.t>4){scene.remove(s.m);s.m.material.dispose();choco.smoke.splice(k,1)}}}

/* ---------- CENTRE COMMERCIAL ---------- */
const mall={jets:[],shop:[],film:null};
function buildMall(){const cw=curWhere;curWhere=-1;const cm=TM(T.concrete(),'cc');
  /* prolongement de la rue principale + stationnement */
  {const am=TM(T.asphalt(),'asph6',{roughness:0.95});am.map=am.map.clone();am.map.repeat.set(30,2);am.map.needsUpdate=true;const rd=new THREE.Mesh(new THREE.PlaneGeometry(106,8),am);rd.rotation.x=-PI/2;rd.position.set(128,0.021,0);rd.receiveShadow=true;scene.add(rd);
   for(let x=78;x<180;x+=6)box(2.4,0.01,0.2,0xf2cc3a,x,0.03,0,{shadow:false});box(43,0.15,3,0,96.5,0,5.5,{mat:cm,ts:3,shadow:false});box(49,0.15,3,0,156.5,0,5.5,{mat:cm,ts:3,shadow:false});
   const pk=am.clone();pk.map=am.map.clone();pk.map.repeat.set(20,3);pk.map.needsUpdate=true;const lot=new THREE.Mesh(new THREE.PlaneGeometry(76,9.6),pk);lot.rotation.x=-PI/2;lot.position.set(125,0.022,11.8);lot.receiveShadow=true;scene.add(lot);const gp=new THREE.Mesh(new THREE.PlaneGeometry(14,3.2),am);gp.rotation.x=-PI/2;gp.position.set(125,0.021,5.5);scene.add(gp);
   for(let k=0;k<=18;k++)box(0.15,0.01,4,0xf0f0f0,89+k*4,0.03,12.6,{shadow:false});
   for(const [x,c,ty] of [[95,0xc62828,'berline'],[111,0x1565c0,'sport'],[143,0xf5f5f5,'pickup'],[155,0x2e7d32,'jeep']]){const k=makeCar(c,ty);k.position.set(x,0,12.6);k.rotation.y=k.userData.h=0;k.userData.spawn=[x,12.6,0];cars.push(k)}
   for(const x of [84,104,112,146,166]){const lp=new THREE.Mesh(new THREE.BoxGeometry(1.2,0.18,0.4),emit(0xfff3c4));lp.position.set(0,5,0.4);propPole(x,4.2,5,0x546e7a,lp)}}
  /* plage allongée */
  {const sandT=tex((g,S)=>{g.fillStyle='#e6d3a3';g.fillRect(0,0,S,S);speck(g,S,9000,0.12);speck(g,S,4000,0.25,true)});sandT.repeat.set(26,6);const sd=new THREE.Mesh(new THREE.PlaneGeometry(104,22),new THREE.MeshStandardMaterial({map:sandT,roughness:1}));sd.rotation.x=-PI/2;sd.position.set(132,0.015,51);sd.receiveShadow=true;scene.add(sd);
   const fo=new THREE.Mesh(new THREE.PlaneGeometry(104,1.2),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.7,roughness:0.6}));fo.rotation.x=-PI/2;fo.position.set(132,0.2,59.4);scene.add(fo);
   for(const [x,z] of [[84,46],[98,52],[150,51],[166,47],[176,53],[110,55]]){box(0.35,5.5,0.35,0x8d6e4a,x,0,z,{col:true,shadow:false});for(let k=0;k<6;k++){const lf=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.06,2.6),M(0x43a047,0.8));const a=k/6*6.283;lf.position.set(x+Math.sin(a)*1.1,5.4,z+Math.cos(a)*1.1);lf.rotation.y=a;lf.rotation.x=0.45;lf.castShadow=true;scene.add(lf)}}
   const stp=[['#e53935','#ffffff'],['#1e88e5','#ffffff'],['#fdd835','#ff7043']];[[104,50],[118,52],[134,49],[160,52]].forEach(([x,z],k)=>{const pole=box(0.08,2.5,0.08,0xeeeeee,x,0,z,{shadow:false});const can=new THREE.Mesh(new THREE.ConeGeometry(1.5,0.55,16,1,true),TM(T.stripes(...stp[k%3]),'can'+(k%3),{side:THREE.DoubleSide,roughness:0.8}));can.position.set(x,2.55,z);scene.add(can);box(1.1,0.02,2.1,[0xff7043,0x26c6da,0xab47bc,0xffca28][k],x+1.3,0.03,z+0.4,{shadow:false})});
   for(let k=0;k<6;k++){const g=person([0xe53935,0x1e88e5,0xfdd835,0x43a047,0x8e24aa,0xff7043][k],[0x2c3e50,0x5b7fa6,0xd2b48c][k%3],SKINS[(k*2)%5],[0x3b2a1a,0x111111,0x8a5a2b][k%3],k%2===1);npcs.push({g,mode:'walk',beach:true,alongX:true,fix:47+(k%3)*3.5,c:128,lim:44,p:90+k*14,dir:k%2?1:-1,sp:0.9+Math.random()*0.4})}}
  /* bâtiment */
  const i=B.length;B.push({n:'Galeries de la Plage',k:'mall',big:true});const IM=i;
  placeBld(IM,125,30,PI,70,26,(g,W,D)=>{const P={parent:g};box(W,9,D,0xeceff1,0,0,0,P);box(W+0.6,0.6,D+0.6,0x37474f,0,9,0,P);
    const gl=new THREE.MeshStandardMaterial({color:0x4fc3f7,roughness:0.05,metalness:0.6,emissive:0x0277bd,emissiveIntensity:0.15});
    for(const s of [1,-1])for(let k=0;k<7;k++){if(s===1&&k===3)continue;const x=-W/2+5+k*10;box(8,5.5,0.12,0,x,1.6,s*(D/2+0.07),{...P,mat:gl,shadow:false})}
    box(12,6.2,0.12,0,0,0,D/2+0.07,{...P,mat:gl,shadow:false});box(3,3,0.14,0x263238,0,0,D/2+0.12,P);
    box(16,0.4,5,0xff7043,0,6.6,D/2+2.5,P);for(const x of [-7.6,7.6])box(0.3,6.6,0.3,0x546e7a,x,0,D/2+4.8,P);
    const l=label('LES GALERIES DE LA PLAGE','#0277bd','#ffffff',16,1.8,g);l.position.set(0,7.6,D/2+0.12);
    const l2=label('CENTRE COMMERCIAL','#ff7043','#ffffff',8,1,g);l2.position.set(0,6.9,D/2+5.02);
    const pyr=new THREE.Mesh(new THREE.ConeGeometry(9,5,4),new THREE.MeshStandardMaterial({color:0x81d4fa,roughness:0.05,metalness:0.5,transparent:true,opacity:0.85}));pyr.position.y=11.9;pyr.rotation.y=PI/4;g.add(pyr);
    for(const x of [-26,26]){const dm=new THREE.Mesh(new THREE.SphereGeometry(4,20,12,0,PI*2,0,PI/2),new THREE.MeshStandardMaterial({color:0x4dd0e1,roughness:0.1,metalness:0.4}));dm.position.set(x,9.6,0);g.add(dm)}
    const l3=label('LES GALERIES DE LA PLAGE','#ff7043','#ffffff',14,1.6,g);l3.position.set(0,7.6,-D/2-0.12);l3.rotation.y=PI;
    for(let k=0;k<7;k++)box(9,0.15,4,0x8d6e4a,-W/2+5+k*10,0,-D/2-2.2,{...P,shadow:false});
    for(const x of [-22,-8,8,22]){box(1.4,0.08,1.4,0xffffff,x,0.75,-D/2-2.6,P);box(0.06,2.4,0.06,0xeeeeee,x,0,-D/2-2.6,P);const um=new THREE.Mesh(new THREE.ConeGeometry(1.6,0.6,10),M(0xff7043,0.7));um.position.set(x,2.5,-D/2-2.6);g.add(um)}});
  box(12,0.04,4,0,125,0,15,{mat:cm,ts:3,shadow:false});
  /* ---------- intérieur ---------- */
  const S=shell(IM,58,34,0xf5f5f5,checker('#fafafa','#e6e6e6'),6);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
  const glass=new THREE.MeshStandardMaterial({color:0xb3e5fc,transparent:true,opacity:0.28,roughness:0.05,metalness:0.4,depthWrite:false});
  const WH=3.4,wallC=0xeceff1;
  /* mur de façade avec porte : de x0 à x1 à la profondeur z, porte centrée en dx */
  const front=(x0,x1,z,door,col)=>{const dl=door-1.3,dr=door+1.3;for(const [a,b] of [[x0,dl],[dr,x1]]){if(b-a<0.05)continue;const w=b-a,c=(a+b)/2;f(w,0.5,0.25,col,c,z,0,true);f(w,2.3,0.12,0,c,z,0.5,true,{mat:glass,shadow:false});f(w,0.6,0.3,col,c,z,2.8,false)}f(2.6,0.6,0.3,col,door,z,2.8,false)};
  const side=(x,z0,z1,c=wallC)=>f(0.25,WH,z1-z0,c,x,(z0+z1)/2,0,true);
  /* allée centrale : sol, fontaine, bancs */
  const FZ=-1.1;
  f(58,0.02,10.8,0,0,-1.1,0,false,{mat:checker('#e3f2fd','#bbdefb'),ts:2,shadow:false});
  {const rim=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.6,0.6,32),M(0xeceff1,0.3));rim.position.set(ox,0.3,oz+FZ);scene.add(rim);const wa=new THREE.Mesh(new THREE.CircleGeometry(2.25,32),new THREE.MeshStandardMaterial({color:0x4fc3f7,roughness:0.05,metalness:0.3,emissive:0x0288d1,emissiveIntensity:0.25}));wa.rotation.x=-PI/2;wa.position.set(ox,0.56,oz+FZ);scene.add(wa);
   colliders.push({x0:ox-2.4,x1:ox+2.4,z0:oz+FZ-2.4,z1:oz+FZ+2.4,h:5});const col=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.4,1.6,12),M(0xeceff1,0.3));col.position.set(ox,1.1,oz+FZ);scene.add(col);
   for(let k=0;k<40;k++){const d=new THREE.Mesh(new THREE.SphereGeometry(0.07,6,5),M(0x81d4fa,0.1));scene.add(d);mall.jets.push({m:d,ph:Math.random(),a:k/40*6.283})}
   spot(0,FZ+3.3,'Fontaine : faire un vœu (1 $)',()=>{if(money<1)return toast('Il te faut 1 $.');money-=1;hud();tone(1200,0.1,0,'sine',0.1);tone(800,0.2,0.1,'sine',0.08);toast(['Fais un vœu… il va se réaliser!','Plouf! Bonne chance!','Ton vœu est bien reçu!'][Math.floor(Math.random()*3)])},1.2)}
  for(const x of [-18,-9,9,18]){f(2.4,0.45,0.6,0x8d6e4a,x,FZ,0,true);seat(x,FZ,0,0.45,[x,FZ+1.2],'Banc');f(1,0.8,1,0xff7043,x+2.4,FZ,0,true);const pl=new THREE.Mesh(blob(0.8),M(0x43a047,0.9));pl.position.set(ox+x+2.4,1.5,oz+FZ);scene.add(pl)}
  /* rangée de boutiques (nord) : 5 boutiques profondes */
  const shops=[
    {n:'JOUETS MÉGA-FUN',c:'#e53935',k:'toy',items:[['Toutou panda',8,'Un toutou panda tout doux!'],['Robot télécommandé',15,'Bip bip! Ton robot est prêt!'],['Casse-tête 1000 morceaux',6,'Bonne chance pour le finir!'],['Ballon de plage',3,'Prêt pour la plage!'],['Voiture téléguidée',20,'Vroum vroum!'],['Jeu de société',12,'Parfait pour une soirée en famille!']]},
    {n:'ÉLECTRO PLUS',c:'#1e88e5',k:'elec',items:[['Écouteurs sans fil',25,'Le son est incroyable!'],['Console de jeu',60,'Des heures de jeux en vue!'],['Tablette',45,'Toute neuve, avec plein d\'applis!'],['Téléphone',70,'Le dernier modèle!'],['Haut-parleur portable',30,'Parfait pour la plage!'],['Clé USB',5,'Pour tes fichiers importants.']]},
    {n:'SPORTS EXTRÊME',c:'#43a047',k:'sport',items:[['Bâton de hockey',30,'Prêt pour la game!'],['Patins',50,'Les meilleurs patins en ville!'],['Ballon de soccer',12,'Allez, on joue!'],['Casquette',10,'Elle te fait bien!'],['Planche à roulettes',40,'Attention aux pentes!'],['Maillot du Canadien',60,'Go Habs Go!']]},
    {n:'BIJOUTERIE DIAMANT',c:'#8e24aa',k:'bijou',items:[['Bague brillante',80,'Elle brille de mille feux!'],['Montre dorée',55,'Toujours à l\'heure!'],['Bracelet',20,'Très chic!'],['Boucles d\'oreilles',30,'Magnifiques!'],['Collier de perles',45,'Élégant!']]},
    {n:'LIBRAIRIE LA PAGE',c:'#6d4c41',k:'livre',items:[['Roman d\'aventure',12,'book'],['Bande dessinée',8,'comic'],['Journal du jour',2,'newspaper'],['Livre de recettes',15,'book']]}];
  const SW=58/5,ZF=-6.5,buyMenu=sh=>panel(sh.n,'<div class="gbtns">'+sh.items.map(([n,p],j)=>`<button data-a="${j}"><b>${n}</b> · ${p} $</button>`).join('')+'</div>',a=>{const it=sh.items[+a];closeMenu();if(!it)return;if(money<it[1])return toast('Il te faut '+it[1]+' $.');money-=it[1];hud();kaching();if(['book','comic','newspaper'].includes(it[2])){hold(it[2]);toast('Bonne lecture!')}else toast('Acheté : '+it[0]+'! '+it[2])});
  const rcol=()=>[0xe53935,0x1e88e5,0xfdd835,0x43a047,0x8e24aa,0xff7043][Math.floor(Math.random()*6)];
  const mannequin=(x,z,r,shirt,pants)=>{const p=person(shirt,pants,0xeeeeee,0xeeeeee,false,{});p.position.set(ox+x,0.15,oz+z);p.rotation.y=r;f(0.6,0.15,0.6,0x9e9e9e,x,z,0,true);return p};
  shops.forEach((sh,k)=>{const x0=-29+k*SW,x1=x0+SW,cx=(x0+x1)/2,cc=parseInt(sh.c.slice(1),16);
    if(k>0)side(x0,-17,ZF);front(x0+0.12,x1-0.12,ZF,cx,cc);const lb=label(sh.n,sh.c,'#ffffff',Math.min(SW-1.4,8.6),0.62);lb.position.set(ox+cx,2.92,oz+ZF+0.17);
    f(SW-0.3,0.02,10.3,0,cx,-11.75,0.01,false,{mat:M(cc,0.85),shadow:false});f(SW-0.3,0.4,0.1,cc,cx,-16.9,3,false);
    /* comptoir */
    f(3.2,1,0.9,cc,cx,-15.4,0,true);f(3.3,0.06,1,0xfafafa,cx,-15.4,1,false);f(0.4,0.3,0.3,0x263238,cx+1,-15.4,1.06,false);npc(cx,-16.4,0,{top:'t'},k%2===0,cc,0x263238);
    spot(cx,-14,'Acheter',()=>buyMenu(sh),1.2);
    /* étagères murales */
    for(const s of [-1,1]){const sx=cx+s*(SW/2-0.65);const hh=sh.k==='livre'?2.8:2.2;f(0.9,hh,8,0xeceff1,sx,-12.6,0,true);for(let j=0;j<(sh.k==='livre'?4:3);j++)f(0.95,0.06,8,0xbdbdbd,sx,-12.6,0.4+j*0.7,false);
      for(let j=0;j<(sh.k==='livre'?24:18);j++){const rows=sh.k==='livre'?4:3,y=0.46+(j%rows)*0.7,z=-16.1+Math.floor(j/rows)*1.2;
        if(sh.k==='livre'){for(let b=0;b<5;b++)f(0.5,0.38+((b*7+j)%3)*0.06,0.14,[0xc62828,0x1565c0,0x2e7d32,0xf9a825,0x6a1b9a,0x00838f][(b+j)%6],sx,z-0.4+b*0.2,y,false,{shadow:false})}
        else if(sh.k==='elec'){f(0.5,0.35,0.6,j%2?0x212121:0xeceff1,sx,z,y,false,{shadow:false});if(j%3===0){const sc=new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.28),emit([0x29b6f6,0xab47bc,0x66bb6a][j%3]));sc.position.set(ox+sx-s*0.26,y+0.18,oz+z);sc.rotation.y=-s*PI/2;scene.add(sc)}}
        else if(sh.k==='sport'){if(j%3===0){const bl=new THREE.Mesh(new THREE.SphereGeometry(0.17,12,10),M([0xffffff,0xff7043,0x8d6e63][j%3],0.5));bl.position.set(ox+sx,y+0.17,oz+z);scene.add(bl)}else if(j%3===1)f(0.5,0.3,0.4,rcol(),sx,z,y,false,{shadow:false});else{f(0.4,0.2,0.6,0x212121,sx,z,y,false,{shadow:false});f(0.05,0.02,0.6,0xb0bec5,sx,z,y+0.2,false,{shadow:false})}}
        else if(sh.k==='bijou'){f(0.6,0.2,0.6,0x263238,sx,z,y,false,{shadow:false});const r=new THREE.Mesh(new THREE.TorusGeometry(0.08,0.025,8,16),M(j%2?0xffd54f:0xe0e0e0,0.2,1));r.position.set(ox+sx,y+0.3,oz+z);scene.add(r)}
        else{const ty=j%3;if(ty===0){const b=new THREE.Mesh(new THREE.SphereGeometry(0.2,12,10),M([0x8d6e63,0xf5f5f5,0xffcc80][j%3],0.9));b.position.set(ox+sx,y+0.2,oz+z);scene.add(b)}else if(ty===1)f(0.35,0.35,0.35,rcol(),sx,z,y,false,{shadow:false});else{f(0.45,0.28,0.3,rcol(),sx,z,y,false,{shadow:false})}}}}
    /* aménagement propre à chaque boutique */
    if(sh.k==='toy'){
      {const tb=new THREE.Group();const bm=M(0x8d6e63,0.95);zEll(bm,1.2,1.3,1,tb,0,0.75,0);zEll(bm,0.9,0.85,0.8,tb,0,1.85,0.05);for(const s2 of [-1,1]){zEll(bm,0.35,0.35,0.2,tb,s2*0.38,2.2,0);zEll(bm,0.35,0.6,0.35,tb,s2*0.55,0.9,0.25);zEll(bm,0.4,0.3,0.5,tb,s2*0.35,0.18,0.35);zEll(M(0x111111,0.3),0.1,0.1,0.1,tb,s2*0.15,1.95,0.42)}zEll(M(0xd7b98e,0.9),0.38,0.28,0.3,tb,0,1.75,0.4);zEll(M(0xe53935,0.4),0.5,0.18,0.2,tb,0,1.45,0.35);tb.position.set(ox+cx-3.2,0,oz-14.6);tb.rotation.y=0.5;scene.add(tb);colliders.push({x0:ox+cx-3.9,x1:ox+cx-2.5,z0:oz-15.2,z1:oz-14})}
      spot(cx-3.2,-13.3,'Câlin au toutou géant',()=>toast('Un gros câlin tout doux! ❤'),1.1);
      f(2.4,0.7,1.4,0xffeb3b,cx+2.4,-9.6,0,true);const blocks=[];for(let j=0;j<12;j++){const b=box(0.3,0.3,0.3,rcol(),ox+cx+1.5+(j%4)*0.6,0.7+Math.floor(j/4)*0.3,oz-9.6+(j%2)*0.3-0.15,{shadow:false});blocks.push(b)}
      spot(cx+2.4,-8.2,'Construire une tour de blocs',()=>{blocks.forEach((b,j)=>{b.position.set(ox+cx+2.4+(Math.random()-0.5)*0.1,0.85+j*0.3,oz-9.6);b.rotation.y=Math.random()})
        ;toast('Une tour de 12 blocs!');setTimeout(()=>{blocks.forEach((b,j)=>{b.position.set(ox+cx+1.5+(j%4)*0.6+Math.random()*0.2,0.85+Math.floor(j/4)*0.3,oz-9.6+Math.random()*0.4-0.2)});noise(0.4,500,0.25);toast('Oups! La tour s\'est écroulée!')},3500)},1.2);
      const tr=new THREE.Mesh(new THREE.TorusGeometry(1.3,0.06,6,36),M(0x9e9e9e,0.5));tr.rotation.x=PI/2;tr.position.set(ox+cx-1,0.1,oz-10.5);scene.add(tr);let tsp=1,ta=0;
      const loco=new THREE.Group();box(0.35,0.3,0.55,0xe53935,0,0,0,{parent:loco});box(0.16,0.25,0.16,0x212121,0,0.3,0.12,{parent:loco});scene.add(loco);const wags=[0x1e88e5,0xfdd835,0x43a047].map(c=>box(0.32,0.25,0.45,c,0,0,0,{shadow:false}));
      anim(dt=>{ta+=dt*0.9*tsp;[loco,...wags].forEach((m,j)=>{const aa=ta-j*0.45;m.position.set(ox+cx-1+Math.cos(aa)*1.3,0.25,oz-10.5+Math.sin(aa)*1.3);m.rotation.y=-aa})});
      spot(cx-1,-8.6,'Faire accélérer le train',()=>{tsp=tsp>1?1:3;toast(tsp>1?'Tchou tchou! Pleine vitesse!':'Le train ralentit.');tone(700,0.3,0,'square',0.06);tone(560,0.4,0.3,'square',0.06)},1.1);
      const bb=new THREE.Mesh(new THREE.SphereGeometry(0.25,14,10),M(0xff4081,0.3));scene.add(bb);anim(()=>bb.position.set(ox+cx+3.4,0.25+Math.abs(Math.sin(t*3))*1.4,oz-13.2));}
    else if(sh.k==='elec'){
      const tvs=[];for(let j=0;j<6;j++){const tv=new THREE.Mesh(new THREE.PlaneGeometry(1.3,0.75),emit(0x1565c0));tv.position.set(ox+cx-2.9+(j%3)*1.45*2/1.45*1.45,1.9+Math.floor(j/3)*0.9,oz-16.84);tv.position.x=ox+cx-1.6+(j%3)*1.6;scene.add(tv);tvs.push(tv)}
      anim(()=>tvs.forEach((tv,j)=>tv.material.emissive.setHSL((t*0.08+j*0.17)%1,0.75,0.4+Math.sin(t*2+j)*0.08)));
      f(1.6,0.9,0.8,0x37474f,cx-2.2,-10.4,0,true);const gs=new THREE.Mesh(new THREE.PlaneGeometry(1.4,0.8),emit(0x7c4dff));gs.position.set(ox+cx-2.2,1.6,oz-10.79);gs.rotation.y=PI;f(1.5,0.9,0.06,0x212121,cx-2.2,-10.83,1.15,false);gs.position.z=oz-10.86;gs.rotation.y=0;gs.position.z=oz-10.76;scene.add(gs);
      anim(()=>gs.material.emissive.setHSL((t*0.3)%1,0.8,0.45));f(0.5,0.45,0.5,0xe53935,cx-2.2,-9,0,false);seat(cx-2.2,-9,PI,0.45,[cx-2.2,-8.1],'Essayer la console');
      spot(cx-2.2,-8.2,'Jouer à la console',()=>{const sc=Math.floor(Math.random()*50)+1;for(let j=0;j<5;j++)tone(500+j*120,0.1,j*0.1,'square',0.05);setTimeout(()=>toast('Niveau '+sc+' atteint! Tu es un pro!'),700)},1);
      f(2.2,0.9,1,0xeceff1,cx+2.2,-10.4,0,true);for(let j=0;j<6;j++){f(0.18,0.03,0.34,0x212121,cx+1.5+(j%3)*0.7,-10.6+Math.floor(j/3)*0.45,0.9,false,{shadow:false});const ph=new THREE.Mesh(new THREE.PlaneGeometry(0.15,0.3),emit([0x40c4ff,0xff4081,0x69f0ae][j%3]));ph.rotation.x=-PI/2;ph.position.set(ox+cx+1.5+(j%3)*0.7,0.94,oz-10.6+Math.floor(j/3)*0.45);scene.add(ph)}
      spot(cx+2.2,-9.2,'Essayer un téléphone',()=>toast(['Belle caméra! Tu prends un égoportrait.','L\'écran est super clair!','Tu essaies un jeu sur le téléphone.'][Math.floor(Math.random()*3)]),1);
      for(const s2 of [-1,1]){f(0.6,1.4,0.5,0x212121,cx+s2*1.6,-13.4,0,true);const cone=new THREE.Mesh(new THREE.CircleGeometry(0.2,16),M(0x616161,0.5));cone.position.set(ox+cx+s2*1.6,0.9,oz-13.14);scene.add(cone)}
      spot(cx,-12.8,'Tester les haut-parleurs',()=>{const n=[392,440,523,587,659,587,523,440];n.forEach((q,j)=>{tone(q,0.18,j*0.2,'square',0.07);if(j%2===0)noise(0.05,80,0.25)});toast('BOUM BOUM! Quel son!')},1.1)}
    else if(sh.k==='sport'){
      const mq1=mannequin(cx-3.4,-14.5,0.4,0xc62828,0x1565c0),mq2=mannequin(cx+3.4,-14.5,-0.4,0x1565c0,0x212121);
      {const bk=new THREE.Group();for(const z of [-0.55,0.55]){const w=new THREE.Mesh(new THREE.TorusGeometry(0.35,0.05,8,20),M(0x212121,0.6));w.position.set(0,0.4,z);w.rotation.y=PI/2;bk.add(w)}const fr=box(0.06,0.06,1.1,0xe53935,0,0.65,0,{parent:bk});box(0.06,0.5,0.06,0xe53935,0,0.65,-0.3,{parent:bk});box(0.06,0.06,0.5,0x212121,0,1.15,-0.3,{parent:bk});box(0.5,0.05,0.06,0x9e9e9e,0,1.05,0.5,{parent:bk});bk.position.set(ox+cx-2.4,0,oz-9.6);scene.add(bk);colliders.push({x0:ox+cx-2.7,x1:ox+cx-2.1,z0:oz-10.4,z1:oz-8.8,h:1.2})}
      spot(cx-2.4,-8.3,'Regarder le vélo de montagne',()=>toast('Vélo de montagne 21 vitesses : 450 $. Wow!'),1);
      f(1.2,0.25,2.4,0x37474f,cx+1.6,-11.2,0,true);const belt=new THREE.Mesh(new THREE.PlaneGeometry(0.9,2.2),new THREE.MeshStandardMaterial({map:stripeTex('#212121','#424242'),roughness:0.8}));belt.material.map.repeat.set(1,4);belt.rotation.x=-PI/2;belt.position.set(ox+cx+1.6,0.27,oz-11.2);scene.add(belt);f(1.2,1.3,0.12,0x37474f,cx+1.6,-12.35,0.25,false);let tm=0;
      anim(dt=>{belt.material.map.offset.y+=dt*(tm>t?2.5:0.2)});spot(cx+1.6,-9.6,'Courir sur le tapis roulant',()=>{tm=t+6;setFx(1.2,25,'Bien réchauffé');toast('Tu cours 5 km… tu te sens en forme!');for(let j=0;j<10;j++)noise(0.04,200,0.15)},1.1);
      const hp=new THREE.Mesh(new THREE.TorusGeometry(0.3,0.03,8,20),M(0xff5722,0.4));hp.rotation.x=PI/2;hp.position.set(ox+cx-1,2.6,oz-16.45);scene.add(hp);f(1.2,0.8,0.05,0xffffff,cx-1,-16.85,2.4,false);const bl=new THREE.Mesh(new THREE.SphereGeometry(0.15,12,10),M(0xff7043,0.5));bl.position.set(ox+cx-1,0.15,oz-14.6);scene.add(bl);let sh0=-9,ok=false;
      anim(()=>{const u=(t-sh0)/1.2;if(u>=0&&u<1){bl.position.set(ox+cx-1,0.9+Math.sin(u*PI)*2.4*(ok?1:1.15)+u*1.6*(ok?1:0.8),oz-13.4-u*3*(ok?1:0.9))}else if(u>=1&&u<2){bl.position.y=Math.max(0.15,bl.position.y-0.08)}});
      spot(cx-1,-12.6,'Lancer au panier',()=>{sh0=t;ok=Math.random()<0.55;setTimeout(()=>{toast(ok?'PANIER! Deux points!':'Raté! Presque!');if(ok)tone(880,0.2,0,'triangle',0.1)},1100)},1.1)}
    else if(sh.k==='bijou'){
      for(const [dx,dz] of [[-2.6,-10],[2.6,-10],[-2.6,-12.8],[2.6,-12.8]]){f(1.6,0.9,1,0x37474f,cx+dx,dz,0,true);f(1.6,0.5,1,0,cx+dx,dz,0.9,false,{mat:glass,shadow:false});for(let j=0;j<3;j++){const r=new THREE.Mesh(j===1?new THREE.TorusGeometry(0.16,0.02,8,24):new THREE.TorusGeometry(0.09,0.025,8,16),M(j===1?0xfafafa:0xffd54f,0.2,1));r.position.set(ox+cx+dx-0.5+j*0.5,1.05,oz+dz);if(j===1)r.rotation.x=PI/2;scene.add(r);anim(()=>r.rotation.y+=0.02)}}
      f(0.8,1,0.8,0xfafafa,cx,-11.4,0,true);const dm=new THREE.Mesh(new THREE.OctahedronGeometry(0.35),new THREE.MeshStandardMaterial({color:0xe1f5fe,emissive:0x81d4fa,emissiveIntensity:0.6,metalness:0.9,roughness:0.05}));dm.position.set(ox+cx,1.5,oz-11.4);scene.add(dm);anim(()=>{dm.rotation.y+=0.02;dm.position.y=1.5+Math.sin(t*1.5)*0.08;dm.material.emissiveIntensity=0.5+Math.abs(Math.sin(t*3))*0.6});
      spot(cx,-9.4,'Admirer le gros diamant',()=>toast('Le Diamant de la Beauce : 1 000 000 $… pas en solde!'),1.1);
      f(0.1,2,1.2,0xb0bec5,cx+SW/2-1.25,-15.6,0.4,false,{mat:M(0xe1f5fe,0.05,1)});spot(cx+3.6,-15.4,'Essayer un collier devant le miroir',()=>toast(['Ce collier te va à merveille!','Très élégant!','Tu brilles de mille feux!'][Math.floor(Math.random()*3)]),1);
      const ch=new THREE.Group();for(let j=0;j<8;j++){const c2=new THREE.Mesh(new THREE.OctahedronGeometry(0.08),emit(0xe1f5fe));const a=j/8*6.28;c2.position.set(Math.cos(a)*0.6,-0.3-(j%2)*0.2,Math.sin(a)*0.6);ch.add(c2)}const ring=new THREE.Mesh(new THREE.TorusGeometry(0.6,0.03,8,24),M(0xffd54f,0.2,1));ring.rotation.x=PI/2;ch.add(ring);ch.position.set(ox+cx,3,oz-11.4);scene.add(ch);anim(()=>ch.rotation.y+=0.005)}
    else{
      f(1,2.2,4,0xa1887f,cx,-10.8,0,true);for(const s2 of [-1,1])for(let j=0;j<9;j++){const y=0.3+(j%3)*0.7,z=-12.4+Math.floor(j/3)*1.1;for(let b=0;b<4;b++)f(0.12,0.38,0.5,[0xc62828,0x1565c0,0x2e7d32,0xf9a825,0x6a1b9a][(b+j)%5],cx+s2*0.57,z-0.3+b*0.2,y,false,{shadow:false})}
      for(let j=0;j<3;j++)f(SW-1.6,0.06,0.1,0,cx,-16.95,0.6+j*0.7,false);
      f(2.6,0.02,2.2,0x81d4fa,cx-2.8,-14.2,0.015,false,{shadow:false});for(const [dx,dz,c2] of [[-3.4,-14.6,0xff7043],[-2.2,-13.8,0x7e57c2]]){const bb=new THREE.Mesh(new THREE.SphereGeometry(0.45,12,10),M(c2,0.8));bb.scale.y=0.6;bb.position.set(ox+cx+dx,0.28,oz+dz);scene.add(bb);seat(cx+dx,dz,PI/2,0.35,[cx+dx+0.8,dz],'Pouf de lecture')}
      f(1,0.5,0.9,0x6d4c41,cx+2.9,-13.4,0,true);f(1,0.8,0.2,0x6d4c41,cx+2.9,-13.9,0.5,false);seat(cx+2.9,-13.4,0,0.5,[cx+2.9,-12.5],'Fauteuil de lecture');
      spot(cx+2.6,-9.4,'Lire un extrait',()=>toast(['« Il était une fois, en Beauce, un dragon qui adorait le sirop d\'érable… »','« Le capitaine cria : Terre en vue! »','« Dans la forêt enchantée, un orignal parlait aux étoiles… »','« Mystère au centre commercial : qui a mangé le dernier beigne? »'][Math.floor(Math.random()*4)]),1.1);
      spot(cx-2.6,-9.4,'Feuilleter une bande dessinée',()=>{hold('comic');toast('Ha ha! Cette BD est trop drôle!')},1.1)}
  });
  /* aire de restauration (sud-ouest, ouverte sur l'allée) */
  f(23,0.02,12.6,0,-17.5,10.6,0.01,false,{mat:checker('#fff3e0','#ffe0b2'),ts:2,shadow:false});side(-6,4.3,17,0xffe0b2);
  {const fc=[['SOUS-MARINS','#2e7d32',[['sandwich','Sous-marin',6],['chips','Chips',2],['soda','Boisson',2]]],['POULET FRIT','#c62828',[['poulet','Poulet frit',8],['poutine','Poutine',7],['soda','Boisson',2]]],['PASTA EXPRESS','#ef6c00',[['spaghetti','Spaghetti',8],['macaroni','Macaroni',6],['jus','Jus',2]]],['SMOOTHIES','#d81b60',[['slush','Slush',3],['icecream','Crème glacée',3],['laitchoco','Lait au chocolat',2]]]];
   fc.forEach(([n,c,menu],k)=>{const cx=-25.2+k*5.2,cc=parseInt(c.slice(1),16);f(4.8,1.1,1,cc,cx,14.4,0,true);f(4.9,0.06,1.1,0xfafafa,cx,14.4,1.1,false);if(k<3)f(0.2,WH,2.6,wallC,cx+2.6,15.7,0,true);f(4.8,0.7,0.2,cc,cx,16.75,2.4,false);
     const lb=label(n,c,'#ffffff',4.4,0.6);lb.position.set(ox+cx,2.75,oz+16.6);lb.rotation.y=PI;npc(cx,15.6,PI,{top:'long',hat:'cap',hatC:cc},k%2===1,cc,0x263238);
     spot(cx,13,'Commander : '+n.charAt(0)+n.slice(1).toLowerCase(),()=>panel(n,'<div class="gbtns">'+menu.map(([kk,nm,p])=>`<button data-a="${kk}"><b>${nm}</b> · ${p} $</button>`).join('')+'</div>',a=>{const it=menu.find(m=>m[0]===a);closeMenu();if(!it)return;if(money<it[2])return toast('Il te faut '+it[2]+' $.');money-=it[2];hud();kaching();hold(a);toast('Bon appétit!')}),1.3)});
   f(1.4,1.1,1,0x9e9e9e,-28.3,14.4,0,true);f(1.2,1.1,1,0x9e9e9e,-6.7,14.4,0,true);
   for(const [tx,tz] of [[-24,7],[-18,7],[-12,7],[-21,10.4],[-15,10.4],[-9.5,10.4]]){f(1.3,0.08,1.3,0xffffff,tx,tz,0.75,true);f(0.12,0.75,0.12,0x9e9e9e,tx,tz,0,false);for(const s of [-1,1]){f(0.5,0.45,0.5,0xff7043,tx+s*1.05,tz,0,false);seat(tx+s*1.05,tz,-s*PI/2,0.45,[tx+s*1.05,tz+1])}}
   for(const [x,z,r,fe] of [[-25.05,7,PI/2,true],[-13.95,10.4,-PI/2,false],[-16.05,10.4,PI/2,false]]){const p=person([0x1e88e5,0xfdd835,0x8e24aa][Math.round(Math.abs(x))%3],0x2c3e50,SKINS[Math.round(Math.abs(x))%5],0x3b2a1a,fe);p.position.set(ox+x,0.45-0.8*p.userData.hs,oz+z);p.rotation.y=r;p.userData.legs.forEach(l=>l.rotation.x=-PI/2);const ph=x;anim(()=>p.userData.arms[1].rotation.x=-1.1+Math.max(0,Math.sin(t*1.5+ph))*0.6)}
   const lb=label('AIRE DE RESTAURATION','#ef6c00','#ffffff',7,0.8);lb.position.set(ox-17,3.2,oz+4.4)}
  /* hall d'entrée */
  f(12,0.02,12.6,0,0,10.6,0.01,false,{mat:checker('#eceff1','#cfd8dc'),ts:2,shadow:false});
  {f(2.6,1.1,1.2,0x0277bd,-3.6,10);npc(-3.6,9,0,{top:'jacket'},true,0x0277bd,0x263238);spot(-3.6,11.6,'Comptoir d\'information',()=>toast(['Bienvenue aux Galeries de la Plage!','La bouffe est à gauche, l\'arcade et le cinéma à droite!','Les boutiques sont au fond de l\'allée.','Lance une pièce dans la fontaine pour faire un vœu.'][Math.floor(Math.random()*4)]),1.3);
   for(const x of [-5.2,5.2]){f(1,0.8,1,0xff7043,x,15.6,0,true);const pl=new THREE.Mesh(blob(0.8),M(0x43a047,0.9));pl.position.set(ox+x,1.5,oz+15.6);scene.add(pl)}
   const dir=label('← RESTAURATION    BOUTIQUES ↑    ARCADE · CINÉMA →','#263238','#ffffff',9,0.5);dir.position.set(ox,3,oz+4.6);dir.rotation.y=PI}
  /* arcade (sud-est) */
  side(6,4.3,17);side(17,4.3,17);front(6.12,16.88,4.3,11.5,0x6a1b9a);{const lb=label('ARCADE','#6a1b9a','#ffeb3b',4,0.62);lb.position.set(ox+11.5,2.92,oz+4.13);lb.rotation.y=PI}
  f(10.8,0.02,12.6,0,11.5,10.6,0.01,false,{mat:checker('#311b92','#4527a0'),ts:2,shadow:false});
  {const ac2=[0xe91e63,0x00e5ff,0xffeb3b,0x76ff03,0xff9100],games=['Course de bolides','Danse rythmée','Pac-glouton','Tir au panier','Robot-combat'];const scr=[];
   games.forEach((gm,k)=>{const x=7.4+k*2.1;f(1.5,2.2,1,0x212121,x,16.2);const sc=new THREE.Mesh(new THREE.PlaneGeometry(1.1,0.8),emit(ac2[k]));sc.position.set(ox+x,1.55,oz+15.68);sc.rotation.y=PI;scene.add(sc);scr.push(sc);
     spot(x,14.6,'Jouer : '+gm+' (1 $)',()=>{if(money<1)return toast('Il te faut 1 $.');money-=1;hud();for(let j=0;j<6;j++)tone(400+Math.random()*900,0.08,j*0.09,'square',0.05);const sc2=Math.floor(Math.random()*90000)+1000;setTimeout(()=>toast(gm+' : '+sc2+' points!'+(sc2>80000?' NOUVEAU RECORD!':'')),600)},0.9)});
   anim(()=>scr.forEach((s,k)=>s.material.emissiveIntensity=0.6+Math.abs(Math.sin(t*3+k))*0.8));
   f(2.4,0.9,1.4,0x1b5e20,11.5,9.6,0,true);const pk=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,0.04,16),M(0xe53935,0.4));scene.add(pk);anim(()=>pk.position.set(ox+11.5+Math.sin(t*3.1)*0.95,0.93,oz+9.6+Math.sin(t*2.3)*0.5));
   spot(11.5,7.9,'Hockey sur coussin d\'air (1 $)',()=>{if(money<1)return toast('Il te faut 1 $.');money-=1;hud();const a=Math.floor(Math.random()*8),b=Math.floor(Math.random()*8);toast(a>b?'Tu gagnes '+a+' à '+b+'!':a<b?'Tu perds '+a+' à '+b+'…':'Égalité '+a+' à '+b+'!')},1.2)}
  /* cinéma (sud-est) */
  front(17.12,28.88,4.3,22.5,0xb71c1c);{const lb=label('CINÉMA','#b71c1c','#ffeb3b',4,0.62);lb.position.set(ox+22.5,2.92,oz+4.13);lb.rotation.y=PI}
  f(11.8,0.02,12.6,0,23,10.6,0.01,false,{mat:M(0x4a1010,0.9),shadow:false});
  {const cv=document.createElement('canvas');cv.width=256;cv.height=144;const cg=cv.getContext('2d'),ctx2=new THREE.CanvasTexture(cv);const scrn=new THREE.Mesh(new THREE.PlaneGeometry(8,3.2),new THREE.MeshBasicMaterial({map:ctx2}));scrn.position.set(ox+22.5,1.9,oz+16.8);scrn.rotation.y=PI;scene.add(scrn);
   for(let r=0;r<3;r++)for(let c=0;c<4;c++){const x=19.5+c*2,z=8+r*1.9;f(0.8,0.45,0.7,0xb71c1c,x,z,0,true);f(0.8,0.8,0.15,0xb71c1c,x,z-0.42,0,true);seat(x,z,0,0.45,[x,z-1.2],'S\'asseoir au cinéma')}
   let fx=0;anim(dt=>{fx+=dt;const g2=cg;g2.fillStyle='#87ceeb';g2.fillRect(0,0,256,144);g2.fillStyle='#4caf50';g2.fillRect(0,100,256,44);const bx=(fx*40)%300-30;g2.fillStyle='#ffeb3b';g2.beginPath();g2.arc(220,25,14,0,7);g2.fill();g2.fillStyle='#ff7043';g2.fillRect(bx,78,40,22);g2.fillStyle='#212121';g2.beginPath();g2.arc(bx+8,102,6,0,7);g2.arc(bx+32,102,6,0,7);g2.fill();
     g2.fillStyle='#795548';const jx=300-(fx*25)%300;g2.fillRect(jx,70-Math.abs(Math.sin(fx*5))*20,16,30);g2.fillStyle='#fff';g2.font='bold 14px sans-serif';g2.fillText('LA GRANDE COURSE',70,20);ctx2.needsUpdate=true});
   f(1.4,1,0.8,0xffeb3b,26.6,5.6,0,true);spot(25.2,5.6,'Acheter du popcorn (3 $)',()=>{if(money<3)return toast('Il te faut 3 $.');money-=3;hud();hold('chips');toast('Du popcorn pour le film!')},1.1)}
  /* magasineurs qui marchent dans l'allée */
  for(let k=0;k<8;k++){const fe=k%2===0;const p=npc(0,0,0,{top:['t','jacket','long'][k%3]},fe,[0xe53935,0x43a047,0xfdd835,0x1e88e5,0x8e24aa,0xff7043][k%6],[0x2c3e50,0x5b7fa6,0x1b1b1b][k%3]);
    const bag=new THREE.Mesh(new THREE.BoxGeometry(0.35,0.4,0.15),M([0xff4081,0x40c4ff,0xffeb3b][k%3],0.5));bag.position.set(0,-0.75,0);p.userData.arms[k%2].add(bag);
    const lane=[-5.4,2.6,-4.6,3.3][k%4],ph=k*0.9,sp=0.05+Math.random()*0.03;
    anim(()=>{const q=ph+t*sp,x=Math.sin(q)*25;p.position.set(ox+x,0,oz+lane);p.rotation.y=Math.cos(q)>0?PI/2:-PI/2;walkAnim(p,t*6+k,0.45)})}
  anim(dt=>{for(const J of mall.jets){J.ph+=dt*0.7;if(J.ph>1)J.ph-=1;const u=J.ph,r=u*1.9;J.m.position.set(ox+Math.cos(J.a)*r,1.9+u*2.6-u*u*4.3,oz-1.1+Math.sin(J.a)*r)}});
  insideAnims[IM].forEach(fn=>fn(0));
  mapLabels.push({n:'Plage',door:{x:128,z:52}});
  curWhere=cw}

/* ---------- HÔTEL : étages et chambres ---------- */
const HOTEL={lobby:-1,floors:[]};let hShId=0;
function hotelGo(i,x,z,yaw){fade(()=>{standUp();roof=false;inside=i;setIndoor(true);player.position.set(B[i].ox+x,0,z);face=yaw;camYaw=yaw;hud()})}
function hotelLift(){panel('Ascenseur de l\'hôtel','<div class="gbtns">'+[['h','Hall d\'entrée'],['1','1er étage · chambres 101-104'],['2','2e étage · chambres 201-204'],['3','3e étage · 2 suites de luxe'],['r','Toit-terrasse · piscine']].map(([k,n])=>`<button data-a="${k}"><b>${n}</b></button>`).join('')+'</div>',a=>{closeMenu();tone(988,0.15,0,'sine',0.1);tone(784,0.3,0.18,'sine',0.1);
  if(a==='h')hotelGo(HOTEL.lobby,7,-5,0);else if(a==='r')fade(()=>{standUp();inside=-1;setIndoor(false);roof=true;player.position.set(52.4,ROOF.y,25.1);face=0;camYaw=0;hud();toast('Bienvenue au party sur le toit!')});
  else{const fi=HOTEL.floors[+a-1];hotelGo(fi,0,B[fi].D/2-2,PI);toast((a==='1'?'1er':a+'e')+' étage')}})}
const hGlass=new THREE.MeshStandardMaterial({color:0xe1f5fe,transparent:true,opacity:0.3,roughness:0.05,depthWrite:false});
/* douche : cabine centrée en (x,z), ouverte du côté openDir (+1 = vers +z, -1 = vers -z) ; on y entre et l'eau coule */
function hShower(S,x,z,openDir){const {f,spot,anim}=S,ox=S.ox,oz=S.oz,id=++hShId;
  f(1.15,0.1,1.15,0xeceff1,x,z,0,false);f(1.15,2.2,0.04,0,x,z+0.56*openDir,0.1,false,{mat:hGlass,shadow:false});f(0.04,2.2,1.15,0,x+0.56,z,0.1,false,{mat:hGlass,shadow:false});
  f(0.06,2.3,0.06,0xb0bec5,x-0.5,z-0.5*openDir,0,false);const hd=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.1,0.06,14),M(0xcfd8dc,0.2,0.8));hd.position.set(ox+x-0.3,2.3,oz+z-0.3*openDir);scene.add(hd);
  const drops=[];for(let k=0;k<36;k++){const d=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,0.18,4),M(0x81d4fa,0.1));d.visible=false;scene.add(d);drops.push({m:d,ph:Math.random()})}
  let snd=0;
  spot(x,z+1*openDir,'Prendre une douche',()=>{standUp();endEmote();pose={kind:'stand',extra:'shower',sh:id,back:[ox+x,oz+z+1.1*openDir],t:0};face=openDir>0?0:PI;player.position.set(ox+x,0,oz+z);player.rotation.set(0,face,0);toast('Ahhh… une bonne douche chaude!')},0.9);
  anim(dt=>{const on=pose&&pose.sh===id;drops.forEach(D=>{D.m.visible=on;if(on){D.ph+=dt*1.6;if(D.ph>1)D.ph-=1;const a=D.ph*37+D.m.id,r=0.05+((D.m.id*7)%10)/30;D.m.position.set(ox+x-0.3+Math.cos(a)*r+(0.3)*D.ph,2.25-D.ph*2.15,oz+z-0.3*openDir+Math.sin(a)*r+0.3*openDir*D.ph)}});
    if(on){const A=player.userData.arms;A[0].rotation.x=-2.4+Math.sin(t*8)*0.4;A[1].rotation.x=-2.2+Math.cos(t*8)*0.4;if(t>snd){snd=t+0.9;noise(1,3500,0.08)}if(pose.t>8){standUp();toast('Tout propre! Ça sent bon le savon.')}}})}
function hToilet(S,x,z,rot){const {f,spot}=S,ox=S.ox,oz=S.oz,fx=Math.sin(rot),fz=Math.cos(rot);
  f(0.45,0.42,0.55,0xffffff,x,z,0,true);f(Math.abs(fz)>0.5?0.45:0.2,0.5,Math.abs(fz)>0.5?0.2:0.45,0xffffff,x-fx*0.3,z-fz*0.3,0.42,false);f(0.42,0.04,0.5,0xeceff1,x,z,0.42,false);
  spot(x+fx*0.9,z+fz*0.9,'S\'asseoir sur la toilette',()=>{setPose('sit',ox+x,oz+z,rot,'toilet',[ox+x+fx*0.9,oz+z+fz*0.9],0.47);toast('Un petit moment de tranquillité…');setTimeout(()=>{if(pose&&pose.extra==='toilet'){noise(1.4,700,0.25);toast('FLOUSH! N\'oublie pas de te laver les mains.')}},4000)},0.9)}
function hTv(S,x,z,ry,w=1.3,h=0.75){const m=new THREE.MeshStandardMaterial({color:0x050505,roughness:0.3});const sc=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);sc.position.set(S.ox+x,0,S.oz+z);sc.rotation.y=ry;scene.add(sc);return {tv:m,mesh:sc}}
function buildHotelFloors(){HOTEL.lobby=B.findIndex(b=>b.k==='hotel');
  const pal=[{car:['#8e2430','#7a1e29'],wall:0xf3e5d0},{car:['#1f4e79','#1a4268'],wall:0xe8eef5},{car:['#b8860b','#a4770a'],wall:0xfaf3e0}];
  for(let fl=1;fl<=3;fl++){const P=pal[fl-1],i=B.length;B.push({n:'Hôtel · '+(fl===1?'1er':fl+'e')+' étage',k:'hotelfl'});HOTEL.floors.push(i);
    if(fl===3){buildSuites(i,P);continue}
    const S=shell(i,30,18,P.wall,checker('#d7ccc8','#cfc3bd'),3);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;B[i].exitZ=99;
    f(30,0.02,6.6,0,0,5.3,0.005,false,{mat:checker(P.car[0],P.car[1]),ts:2,shadow:false});
    f(2.6,3,0.4,0xb0bec5,0,8.9,0,true);f(1,2.3,0.05,0x90a4ae,-0.52,8.68,0,false);f(1,2.3,0.05,0x90a4ae,0.52,8.68,0,false);{const l=label('ASCENSEUR · '+(fl===1?'1ER':fl+'E')+' ÉTAGE','#263238','#f2c27b',3.6,0.45);l.position.set(ox,2.65,oz+8.66);l.rotation.y=PI}
    spot(0,7.2,'Prendre l\'ascenseur',hotelLift,1.3);
    for(const x of [-13.8,13.8]){f(0.8,0.6,0.8,0xd4af37,x,8,0,true);const pl=new THREE.Mesh(blob(0.6),M(0x3f7a33,0.9));pl.position.set(ox+x,1.1,oz+8);scene.add(pl)}
    f(1,1.4,0.8,0xcfd8dc,-6,8.4,0,true);spot(-6,7.2,'Machine à glace',()=>{noise(0.6,2500,0.15);toast('Clac clac… un seau de glaçons!')},1);
    for(let r=0;r<4;r++){const cx=-11.25+r*7.5,num=fl*100+r+1;
      if(r>0)f(0.2,3,11,P.wall,cx-3.75,-3.5,0,true);
      const dx=cx-2;f(dx-0.7-(cx-3.75),3,0.2,P.wall,(cx-3.75+dx-0.7)/2,2,0,true);f(cx+3.75-(dx+0.7),3,0.2,P.wall,(dx+0.7+cx+3.75)/2,2,0,true);f(1.4,0.6,0.2,P.wall,dx,2,2.4,false);
      {const l=label('CHAMBRE '+num,'#3e2723','#f2c27b',2.4,0.42);l.position.set(ox+cx+1.4,2.3,oz+2.12)}
      f(7.3,0.02,10.8,0,cx,-3.5,0.006,false,{mat:M([0xd7ccc8,0xbcaaa4,0xcfd8dc,0xe0d6c8][r],0.95),shadow:false});
      const bx=cx+1,bc=[0x5c6bc0,0x26a69a,0xef5350,0x8d6e63][r];f(2.4,0.4,2.7,0x6d4c41,bx,-7.4,0,true);f(2.2,0.25,2.5,0xffffff,bx,-7.4,0.4,false);f(2.25,0.08,1.7,bc,bx,-6.9,0.65,false);
      for(const s of [-0.55,0.55])f(0.8,0.16,0.45,0xffffff,bx+s,-8.35,0.65,false);f(2.6,1.3,0.15,0x5d4037,bx,-8.85,0,false);
      for(const s of [-1.6,1.6]){f(0.5,0.55,0.5,0x6d4c41,bx+s,-8.5,0,true);const lp=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.16,0.25,12),emit(0xfff3c4));lp.position.set(ox+bx+s,0.75,oz-8.5);scene.add(lp)}
      {const w=new THREE.Mesh(new THREE.PlaneGeometry(2,1),new THREE.MeshBasicMaterial({color:0x81d4fa}));w.position.set(ox+bx,2.05,oz-8.88);scene.add(w);f(2.2,0.08,0.1,0xffffff,bx,-8.88,1.5,false);f(2.2,0.08,0.1,0xffffff,bx,-8.88,2.55,false)}
      spot(bx+0.8,-5.5,'Dormir dans le lit',()=>fade(()=>{setPose('lie',ox+bx,oz-6.25,0,'sleep',[ox+bx+0.8,oz-5.3],0.66);setFx(1.25,30,'Bien reposé');toast('Zzz… une bonne nuit dans la chambre '+num+'!')}),1);
      f(1.6,0.6,0.45,0x3e2723,bx,-3.4,0,true);f(1.4,0.85,0.06,0x111111,bx,-3.6,0.62,false);const TV=hTv(S,bx,-3.65,PI);TV.mesh.position.y=1.05;
      spot(bx-0.8,-5.5,'Regarder la télé',()=>{setPose('sit',ox+bx-0.4,oz-6.15,0,'tv',[ox+bx-0.8,oz-5.2],0.66);tvOn=TV},1);
      /* salle de bain */
      f(0.15,2.6,3.2,0xffffff,cx-1.4,-7.4,0,true);f(0.95,2.6,0.15,0xffffff,cx-3.27,-5.8,0,true);f(2.3,0.02,3.1,0,cx-2.55,-7.4,0.008,false,{mat:checker('#ffffff','#b3e5fc'),ts:1,shadow:false});
      hShower(S,cx-3.15,-8.4,1);hToilet(S,cx-1.95,-8.55,0);
      f(0.45,0.15,0.6,0xffffff,cx-3.5,-6.55,0.8,false);f(0.08,0.8,0.08,0xeeeeee,cx-3.5,-6.55,0,false);f(0.04,0.5,0.6,0xb3e5fc,cx-3.73,-6.55,1.2,false);
      spot(cx-2.7,-6.5,'Se laver les mains',()=>{noise(1,3000,0.1);toast('Les mains bien propres!')},0.7);
      f(0.9,0.45,0.9,bc,cx+2.7,-0.4,0,false);f(0.9,0.8,0.2,bc,cx+2.7,0.05,0.45,false);seat(cx+2.7,-0.4,PI,0.45,[cx+2.7,-1.5],'Fauteuil');f(0.6,0.5,0.6,0x6d4c41,cx+1.5,-0.4,0,true)}
    if(fl===1){const m=npc(0,4.5,PI/2,{top:'long'},true,0x37474f,0x263238);const cart=box(0.9,0.9,0.6,0x90a4ae,0,0,0,{shadow:false});const tw=box(0.7,0.25,0.4,0xffffff,0,0,0,{shadow:false});
      anim(()=>{const u=Math.sin(t*0.12),x=u*11;m.position.set(ox+x,0,oz+4.5);m.rotation.y=Math.cos(t*0.12)>0?PI/2:-PI/2;walkAnim(m,t*6,0.4);const dir=Math.cos(t*0.12)>0?1:-1;cart.position.set(ox+x+dir*0.9,0.45,oz+4.5);tw.position.set(ox+x+dir*0.9,1.02,oz+4.5)})}
    else npc(9,4,0,{top:'jacket'},false,0x8e2430,0x1b1b1b);
  }
}
/* 3e étage : deux suites immenses */
function buildSuites(i,P){const S=shell(i,40,26,P.wall,checker('#efe6d8','#e3d6c2'),3.4);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;B[i].exitZ=99;
  f(40,0.02,6,0,0,10,0.005,false,{mat:checker(P.car[0],P.car[1]),ts:2,shadow:false});
  f(2.6,3.2,0.4,0xd4af37,0,12.9,0,true);f(1,2.4,0.05,0xb8860b,-0.52,12.68,0,false);f(1,2.4,0.05,0xb8860b,0.52,12.68,0,false);{const l=label('ASCENSEUR · ÉTAGE DES SUITES','#3e2723','#f2c27b',4.2,0.45);l.position.set(ox,2.85,oz+12.66);l.rotation.y=PI}
  spot(0,11,'Prendre l\'ascenseur',hotelLift,1.3);
  for(const x of [-18.6,18.6,-5,5]){f(0.8,0.6,0.8,0xd4af37,x,12,0,true);const pl=new THREE.Mesh(blob(0.6),M(0x3f7a33,0.9));pl.position.set(ox+x,1.1,oz+12);scene.add(pl)}
  f(0.3,3.4,20,P.wall,0,-3,0,true);
  for(const sgn of [-1,1]){const cx=sgn*10,dx=cx,name=sgn<0?'SUITE ROYALE 301':'SUITE PRÉSIDENTIELLE 302',bc=sgn<0?0x8e24aa:0x1565c0;
    /* mur du corridor avec porte double */
    f(9.1,3.4,0.3,P.wall,cx-5.45,7,0,true);f(9.1,3.4,0.3,P.wall,cx+5.45,7,0,true);f(1.8,0.8,0.3,P.wall,cx,7,2.6,false);{const l=label(name,'#3e2723','#f2c27b',4.4,0.5);l.position.set(ox+cx,3.05,oz+7.17)}
    f(19.6,0.02,19.6,0,cx,-3,0.006,false,{mat:checker(sgn<0?'#f3e5f5':'#e3f2fd',sgn<0?'#ead6ee':'#d4e8fa'),ts:2,shadow:false});
    /* grande baie vitrée au fond */
    {const w=new THREE.Mesh(new THREE.PlaneGeometry(18,2.4),new THREE.MeshBasicMaterial({color:0x4fc3f7}));w.position.set(ox+cx,1.8,oz-12.83);scene.add(w);for(let k=0;k<=6;k++)f(0.1,2.4,0.1,0xffffff,cx-9+k*3,-12.8,0.6,false);f(18,0.1,0.1,0xffffff,cx,-12.8,3,false);f(18,0.1,0.1,0xffffff,cx,-12.8,0.6,false)}
    /* lustre */
    {const ch=new THREE.Group();for(let k=0;k<10;k++){const c=new THREE.Mesh(new THREE.OctahedronGeometry(0.1),emit(0xfff8e1));const a=k/10*6.28;c.position.set(Math.cos(a)*0.7,-0.2-(k%2)*0.25,Math.sin(a)*0.7);ch.add(c)}const rg=new THREE.Mesh(new THREE.TorusGeometry(0.7,0.04,8,24),M(0xd4af37,0.2,1));rg.rotation.x=PI/2;ch.add(rg);ch.position.set(ox+cx,3.2,oz-3);scene.add(ch);anim(()=>ch.rotation.y+=0.004)}
    /* chambre : lit king */
    const bx=cx-5;f(3.4,0.45,3.2,0x4e342e,bx,-10.6,0,true);f(3.2,0.3,3,0xffffff,bx,-10.6,0.45,false);f(3.25,0.1,2,bc,bx,-10,0.75,false);for(const s of [-0.8,0,0.8])f(0.85,0.2,0.5,0xffffff,bx+s,-11.75,0.75,false);f(3.8,1.6,0.2,0x3e2723,bx,-12.3,0,false);
    for(const s of [-2.2,2.2]){f(0.6,0.6,0.6,0x4e342e,bx+s,-11.7,0,true);const lp=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.2,0.3,12),emit(0xfff3c4));lp.position.set(ox+bx+s,0.8,oz-11.7);scene.add(lp)}
    spot(bx+1,-8.4,'Dormir dans le lit king',()=>fade(()=>{setPose('lie',ox+bx,oz-9.9,0,'sleep',[ox+bx+1,oz-8.2],0.76);setFx(1.35,40,'Repos de luxe');toast('Zzz… une nuit de rêve dans la '+name.toLowerCase()+'!')}),1.1);
    /* salon : sofa + grande télé */
    const tx=cx+4.5;f(4.6,2.6,0.2,0x212121,tx,-12.6,0.5,false);const TV=hTv(S,tx,-12.48,0,4.2,2.3);TV.mesh.position.y=1.8;
    f(4.2,0.5,1.2,0xeceff1,tx,-5.8,0,false);f(4.2,0.9,0.35,0xeceff1,tx,-5.25,0.5,false);for(const s of [-2.25,2.25])f(0.35,0.75,1.2,0xeceff1,tx+s,-5.8,0,true);
    for(const s of [-1.2,0,1.2])f(0.9,0.2,0.9,bc,tx+s,-5.9,0.5,false);f(1.8,0.4,0.9,0x6d4c41,tx,-8,0,true);
    spot(tx,-7,'Regarder la grande télé',()=>{setPose('sit',ox+tx,oz-5.9,PI,'tv',[ox+tx,oz-7.1],0.6);tvOn=TV},1.1);
    for(const s of [-1.4,1.4])seat(tx+s,-5.9,PI,0.6,[tx+s,-7.1],'Sofa');
    /* spa */
    const spx=cx+5,spz=1.2;{const rim=new THREE.Mesh(new THREE.CylinderGeometry(2,2.1,0.7,32,1,true),new THREE.MeshStandardMaterial({color:0xfafafa,roughness:0.3,side:THREE.DoubleSide}));rim.position.set(ox+spx,0.35,oz+spz);scene.add(rim);const rt=new THREE.Mesh(new THREE.RingGeometry(1.85,2.02,32),M(0xfafafa,0.3));rt.rotation.x=-PI/2;rt.position.set(ox+spx,0.701,oz+spz);scene.add(rt);const fl2=new THREE.Mesh(new THREE.CircleGeometry(1.95,32),M(0x80deea,0.3));fl2.rotation.x=-PI/2;fl2.position.set(ox+spx,0.02,oz+spz);scene.add(fl2);const wt=new THREE.Mesh(new THREE.CircleGeometry(1.85,32),new THREE.MeshStandardMaterial({color:0x4dd0e1,emissive:0x00838f,emissiveIntensity:0.35,roughness:0.05,transparent:true,opacity:0.85}));wt.rotation.x=-PI/2;wt.position.set(ox+spx,0.62,oz+spz);scene.add(wt);
      colliders.push({x0:ox+spx-2,x1:ox+spx+2,z0:oz+spz-2,z1:oz+spz+2,h:0.7});const bub=[];for(let k=0;k<26;k++){const b=new THREE.Mesh(new THREE.SphereGeometry(0.06,6,5),M(0xffffff,0.2));scene.add(b);bub.push(b)}
      anim(()=>{wt.position.y=0.62+Math.sin(t*6)*0.01;bub.forEach((b,k)=>{const u=(t*0.7+k*0.13)%1,a=k*2.4;b.position.set(ox+spx+Math.cos(a)*1.5*u,0.6+u*0.15,oz+spz+Math.sin(a)*1.5*u)})});
      const lb=label('SPA PRIVÉ','#00838f','#ffffff',1.8,0.4);lb.position.set(ox+spx,1.3,oz+spz+2.15);
      for(const [a,lab] of [[PI/2,'côté droit'],[-PI/2,'côté gauche'],[0,'côté avant']]){const sx=spx+Math.sin(a)*1.25,sz=spz+Math.cos(a)*1.25,ex=spx+Math.sin(a)*2.7,ez=spz+Math.cos(a)*2.7;
        spot(ex,ez,'Entrer dans le spa',()=>{setPose('sit',ox+sx,oz+sz,a+PI,'spa',[ox+ex,oz+ez],0.25);setFx(1.2,40,'Détendu');toast('Les bulles chaudes… le grand luxe!');noise(2,500,0.2)},1)}}
    anim(()=>{if(pose&&pose.extra==='spa'){const A=player.userData.arms;A[0].rotation.x=-0.3;A[0].rotation.z=-0.9;A[1].rotation.z=0.9;if(Math.random()<0.01)noise(1.5,500,0.12)}});
    /* salle de bain avec douche, toilette, bain */
    const W0=cx-9.8;f(5.6,2.8,0.2,0xffffff,cx-7.3,0.8,0,true);f(0.2,2.8,1.4,0xffffff,cx-4.4,1.5,0,true);f(0.2,2.8,2.6,0xffffff,cx-4.4,5.5,0,true);
    f(5.4,0.02,6,0,cx-7.1,3.9,0.008,false,{mat:checker('#ffffff','#b2dfdb'),ts:1,shadow:false});
    hShower(S,cx-9.1,6.1,-1);hToilet(S,cx-7.4,6.4,PI);
    {const X=cx-9.2,Z=3.4;f(1.1,0.12,2.6,0xffffff,X,Z,0,false);for(const s2 of [-1,1]){f(0.1,0.62,2.6,0xffffff,X+s2*0.5,Z,0,false);f(1.1,0.62,0.1,0xffffff,X,Z+s2*1.25,0,false)}colliders.push({x0:ox+X-0.55,x1:ox+X+0.55,z0:oz+Z-1.3,z1:oz+Z+1.3,h:0.62});
      const bw=new THREE.Mesh(new THREE.PlaneGeometry(0.9,2.4),new THREE.MeshStandardMaterial({color:0x80deea,roughness:0.05,transparent:true,opacity:0.55}));bw.rotation.x=-PI/2;bw.position.set(ox+X,0.46,oz+Z);scene.add(bw);
      const foam=[];for(let k=0;k<22;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(0.09+Math.random()*0.07,8,6),M(0xffffff,0.6));m.position.set(ox+X+(Math.random()-0.5)*0.75,0.47,oz+Z+(Math.random()-0.5)*2.2);scene.add(m);foam.push(m)}
      const fa=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.35,8),M(0xcfd8dc,0.2,0.8));fa.position.set(ox+X,0.8,oz+Z-1.2);scene.add(fa);
      anim(()=>{const on=pose&&pose.extra==='bath';bw.position.y=0.46+Math.sin(t*3)*0.005;foam.forEach((m,k)=>{m.scale.setScalar(on?1.2+Math.sin(t*2+k)*0.15:0.8)})});
      spot(cx-8.2,3.4,'Prendre un bain moussant',()=>{setPose('lie',ox+X,oz+Z+1.05,0,'bath',[ox+cx-8,oz+Z],0.2);setFx(1.25,40,'Bain de luxe');noise(2,3000,0.12);toast('Tu te glisses dans le bain moussant… quelle détente!');setTimeout(()=>{if(pose&&pose.extra==='bath')toast('Blub blub… tu fais des bulles avec la mousse!')},5000)},0.9)}
    f(0.6,0.15,0.7,0xffffff,cx-5.2,6.4,0.8,false);f(0.1,0.8,0.1,0xeeeeee,cx-5.2,6.4,0,false);spot(cx-5.2,5.4,'Se laver les mains',()=>{noise(1,3000,0.1);toast('Les mains bien propres!')},0.7);
    /* salle à manger + piano */
    f(2.4,0.08,1.2,0x5d4037,cx-3,-3,0.75,true);f(0.15,0.75,0.15,0x3e2723,cx-3,-3,0,false);for(const [sx,sz,r] of [[-1.5,0,PI/2],[1.5,0,-PI/2],[-0.6,-1,0],[0.6,-1,0],[-0.6,1,PI],[0.6,1,PI]]){f(0.45,0.45,0.45,0x8d6e63,cx-3+sx,-3+sz,0,false);seat(cx-3+sx,-3+sz,r,0.45,[cx-3+sx*1.6,-3+sz*1.8],'S\'asseoir à table')}
    {const fr=new THREE.Mesh(new THREE.SphereGeometry(0.25,12,10),M(0xef5350,0.5));fr.position.set(ox+cx-3,0.95,oz-3);scene.add(fr)}
    f(1.6,1,2,0x111111,cx-7.6,-5.2,0,true);{const lid=box(1.6,0.06,2,0x111111,ox+cx-7.6,1.4,oz-5.6,{shadow:false});lid.rotation.x=-0.5;f(1.5,0.05,0.25,0xffffff,cx-7.6,-4.1,0.95,false)}f(0.9,0.45,0.4,0x111111,cx-7.6,-3.5,0,false);
    spot(cx-7.6,-2.9,'Jouer du piano à queue',()=>{setPose('sit',ox+cx-7.6,oz-3.5,PI,'piano',[ox+cx-7.6,oz-2.6]);pose.inst='piano';songMenu('piano')},1);
    /* bar */
    f(0.8,1.1,3.2,0x3e2723,cx+9,-1,0,true);f(1,0.06,3.4,0xd4af37,cx+9,-1,1.1,false);for(let k=0;k<6;k++)f(0.12,0.35,0.12,[0x2e7d32,0xc62828,0xfdd835][k%3],cx+9.6,-2.2+k*0.45,1.2,false);
    for(const z of [-2,-0.6]){f(0.4,0.75,0.4,0xd4af37,cx+7.9,z,0,false);seat(cx+7.9,z,PI/2,0.75,[cx+7,z],'Tabouret du bar')}
    spot(cx+7.6,0.6,'Commander au minibar',()=>panel('Minibar de la suite','<div class="gbtns">'+[['soda','Boisson gazeuse'],['jus','Jus d\'orange frais'],['laitchoco','Lait au chocolat'],['choco','Chocolat fin'],['grapes','Raisins']].map(([k2,n])=>`<button data-a="${k2}"><b>${n}</b> · gratuit</button>`).join('')+'</div>',a=>{closeMenu();hold(a);toast('Offert par l\'hôtel!')}),1);
    /* plantes */
    for(const [x,z] of [[cx-9.2,-12],[cx+9.2,-12],[cx+9.2,5.8]]){f(0.7,0.6,0.7,0xd4af37,x,z,0,true);const pl=new THREE.Mesh(blob(0.7),M(0x3f7a33,0.9));pl.position.set(ox+x,1.2,oz+z);scene.add(pl)}
  }
  npc(-12,10.5,0,{uniform:'waiter'},true);npc(12,10.5,0,{top:'jacket'},false,0x3e2723,0x1b1b1b);
}

/* ---------- PARC D'ATTRACTIONS FANTASIA ---------- */
let CYS=0,JOYX=0,JOYY=0,CAMFN=null,CAMLOOK=null;const PARK={coaster:null,wheel:null,caro:null,towers:[],swing:null,parade:[],paradeS:0,toutous:0,musT:0,mascSpots:[]};let RIDE=null;
const _rv=new THREE.Vector3(),_rq=new THREE.Quaternion(),_ro=new THREE.Vector3();
function rideBoard(kind,seat,back,yawFn){standUp();endEmote();seat.updateWorldMatrix(true,false);seat.getWorldPosition(_rv);setPose('sit',_rv.x,_rv.z,face,'ride',back,0.5);RIDE={kind,seat,yawFn,yaw:null,t0:t}}
function rideEnd(msg){if(!RIDE)return;RIDE=null;standUp();if(msg)toast(msg)}
addEventListener('DOMContentLoaded',()=>{});setTimeout(()=>{const b=document.getElementById('rideExit');if(b)b.onclick=e=>{e.stopPropagation();if(RIDE){const k=RIDE.kind;rideEnd('Tu as quitté le manège.');if(k==='dark'&&PARK.dark){const D=PARK.dark;if(D.state==='run'){D.state='dwell';D.s=0;D.dw=5}}}}},0);
function updateRide(){if(!RIDE)return;if(!pose||pose.extra!=='ride'){RIDE=null;return}
  RIDE.seat.updateWorldMatrix(true,false);RIDE.seat.getWorldPosition(_rv);RIDE.seat.getWorldQuaternion(_rq);_ro.set(0,-0.75,0).applyQuaternion(_rq);player.position.copy(_rv).add(_ro);player.quaternion.copy(_rq);RIDE.yaw=RIDE.yawFn?RIDE.yawFn():null}
function rider(seat,k){const p=person([0xe53935,0x1e88e5,0xfdd835,0x43a047,0x8e24aa,0xff7043][k%6],[0x2c3e50,0x5b7fa6,0x1b1b1b][k%3],SKINS[k%5],[0x3b2a1a,0x111111,0x8a5a2b][k%3],k%2===0);seat.add(p);p.position.set(0,-0.75,0);p.rotation.set(0,0,0);p.userData.legs.forEach(l=>l.rotation.x=-PI/2);return p}
function scream(){for(let k=0;k<3;k++){tone(900+Math.random()*300,0.5,k*0.15,'sawtooth',0.025)}}
function toutouItem(k){const g=new THREE.Group(),c={panda:[0xffffff,0x111111],ours:[0x8d6e63,0x5d4037],lapin:[0xf8bbd0,0xffffff],licorne:[0xe1bee7,0xffeb3b],chat:[0xffb74d,0xffffff]}[k]||[0x8d6e63,0x5d4037];
  const a=(geo,col,x,y,z)=>{const m=new THREE.Mesh(geo,M(col,0.9));m.position.set(x,y,z);g.add(m);return m};const sp=r=>new THREE.SphereGeometry(r,10,8);
  a(sp(0.07),c[0],0,0,0);a(sp(0.055),c[0],0,0.1,0);for(const s of [-1,1]){a(sp(0.025),c[1],s*0.045,0.15,0);a(sp(0.025),c[1],s*0.06,-0.01,0.03);a(sp(0.012),0x111111,s*0.02,0.11,0.05)}
  if(k==='lapin')for(const s of [-1,1]){const e=a(sp(0.02),c[0],s*0.025,0.18,0);e.scale.y=2.5}
  if(k==='licorne'){const h=new THREE.Mesh(new THREE.ConeGeometry(0.012,0.06,6),M(c[1],0.5));h.position.set(0,0.17,0.02);g.add(h)}
  if(k==='panda')for(const s of [-1,1])a(sp(0.016),0x111111,s*0.022,0.115,0.04);return g}
function horse(c){const g=new THREE.Group(),m=M(c,0.4),d=M(0x5d4037,0.6);const b=new THREE.Mesh(new THREE.SphereGeometry(0.5,12,10),m);b.scale.set(0.5,0.55,1.2);g.add(b);
  const n=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.16,0.6,8),m);n.position.set(0,0.35,0.5);n.rotation.x=0.6;g.add(n);const h=new THREE.Mesh(new THREE.SphereGeometry(0.2,10,8),m);h.scale.set(0.8,0.8,1.4);h.position.set(0,0.6,0.72);g.add(h);
  for(const [x,z] of [[-0.15,0.35],[0.15,0.35],[-0.15,-0.4],[0.15,-0.4]]){const l=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.04,0.55,6),m);l.position.set(x,-0.4,z);l.rotation.x=z>0?-0.5:0.5;g.add(l)}
  const mn=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.35,0.5),M(0xffd54f,0.5));mn.position.set(0,0.55,0.45);mn.rotation.x=0.6;g.add(mn);const sd=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.08,0.45),M(0xc62828,0.5));sd.position.set(0,0.28,-0.05);g.add(sd);
  const tl=new THREE.Mesh(new THREE.ConeGeometry(0.08,0.5,6),M(0xffd54f,0.5));tl.position.set(0,0.05,-0.65);tl.rotation.x=-2.2;g.add(tl);return g}
function mascBump(g,x,z){const P=player.position;if(driving){const u=car.userData,dx=car.position.x-x,dz=car.position.z-z,d=Math.hypot(dx,dz),r=(u.rad||1.6)+0.6;if(d<r&&d>0.01){car.position.x=x+dx/d*r;car.position.z=z+dz/d*r;u.vx*=-0.2;u.vz*=-0.2;if(u.vf)u.vf*=-0.2;if(t-(g.userData.bT||0)>1){g.userData.bT=t;noise(0.15,180,0.5);toast(g.userData.name+' : Hé! Attention! 😮')}}return}
  const dx=P.x-x,dz=P.z-z,d=Math.hypot(dx,dz),r=0.95;if(d<r&&d>0.001){P.x=x+dx/d*r;P.z=z+dz/d*r;if(t-(g.userData.bT||0)>1.2){g.userData.bT=t;noise(0.08,260,0.3);g.position.x-=dx/d*0.05;g.position.z-=dz/d*0.05}}}
function mascHug(g,x,z,dt){const H=HUG,P=player.position,e=t-H.t0,u=g.userData,A=player.userData.arms;
  if(e>H.dur){HUG=null;u.arms.forEach(a=>a.scale.y=1);CAMFN=null;camYaw=face;A[0].rotation.set(0,0,-0.08);A[1].rotation.set(0,0,0.08);A.forEach(a=>a.userData.fore&&(a.userData.fore.rotation.x=0));player.rotation.set(0,face,0);const dx=P.x-x,dz=P.z-z,d=Math.hypot(dx,dz)||1;P.x=x+dx/d*1.15;P.z=z+dz/d*1.15;return}
  const k=e<0.6?ease(e/0.6):e>H.dur-0.6?ease((H.dur-e)/0.6):1;
  const dx0=H.p0.x-x,dz0=H.p0.z-z,d0=Math.hypot(dx0,dz0)||1,ux=dx0/d0,uz=dz0/d0,dist=1.4-0.67*k;
  P.x=x+ux*dist;P.z=z+uz*dist;P.y=baseY();face=Math.atan2(-ux,-uz);
  const sway=Math.sin(e*3.2)*0.07*k;g.rotation.y=Math.atan2(ux,uz);g.rotation.z=sway;g.rotation.x=0.12*k;g.position.y=0;player.rotation.set(0.05*k,face,-sway);
  u.legs[0].rotation.x=u.legs[1].rotation.x=0;u.arms[0].rotation.set(-1.2*k,0,0.58*k);u.arms[1].rotation.set(-1.2*k,0,-0.58*k);u.arms.forEach(a=>a.scale.y=1+0.2*k);u.head.rotation.set(0.25*k,0,0.18*k);
  for(let j=0;j<2;j++){const sx=j?1:-1;A[j].rotation.set(-1.45*k,0,-sx*0.55*k);if(A[j].userData.fore)A[j].userData.fore.rotation.x=-0.7*k}
  const mx=(x+P.x)/2,mz=(z+P.z)/2;CAMFN=()=>({p:new THREE.Vector3(mx-uz*4.2+ux*1.2,2.2,mz+ux*4.2+uz*1.2),l:new THREE.Vector3(mx,1.5,mz)})}
function mascot(kind){const g=new THREE.Group();const C={panda:[0xffffff,0x111111,'Panou le panda'],licorne:[0xf8bbd0,0xba68c8,'Lili la licorne'],raton:[0x9e9e9e,0x424242,'Rocco le raton'],grenouille:[0x7cb342,0xc5e1a5,'Fifi la grenouille']}[kind];
  const b=new THREE.Mesh(new THREE.SphereGeometry(0.75,16,12),M(C[0],0.9));b.scale.set(1,1.15,0.9);b.position.y=1.1;g.add(b);const bl=new THREE.Mesh(new THREE.SphereGeometry(0.5,14,10),M(C[1],0.9));bl.scale.set(1,1.2,0.5);bl.position.set(0,1,0.45);g.add(bl);
  const hd=new THREE.Group();hd.position.y=2.35;g.add(hd);const hm=new THREE.Mesh(new THREE.SphereGeometry(0.62,16,12),M(C[0],0.9));hd.add(hm);
  for(const s of [-1,1]){const ey=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),M(0xffffff,0.3));ey.position.set(s*0.22,0.1,0.52);hd.add(ey);const pu=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,6),M(0x111111,0.3));pu.position.set(s*0.22,0.1,0.63);hd.add(pu)}
  const mo=new THREE.Mesh(new THREE.TorusGeometry(0.15,0.035,6,12,PI),M(0x8b0000,0.5));mo.position.set(0,-0.18,0.56);mo.rotation.z=PI;hd.add(mo);
  if(kind==='panda')for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.2,10,8),M(0x111111,0.9));e.position.set(s*0.42,0.48,0);hd.add(e);const p=new THREE.Mesh(new THREE.SphereGeometry(0.17,10,8),M(0x111111,0.9));p.scale.z=0.4;p.position.set(s*0.22,0.1,0.47);hd.add(p)}
  if(kind==='licorne'){const h=new THREE.Mesh(new THREE.ConeGeometry(0.1,0.6,10),M(0xffd54f,0.4));h.position.set(0,0.7,0.25);h.rotation.x=0.3;hd.add(h);for(let k=0;k<5;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,6),M([0xff4081,0x40c4ff,0xffeb3b,0x69f0ae,0xb388ff][k],0.6));m.position.set(0,0.45-k*0.2,-0.45-k*0.05);hd.add(m)}}
  if(kind==='raton'){const mk=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.22,0.1),M(0x212121,0.8));mk.position.set(0,0.1,0.55);hd.add(mk);for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.ConeGeometry(0.15,0.3,8),M(C[0],0.9));e.position.set(s*0.38,0.55,0);hd.add(e)}for(let k=0;k<5;k++){const tl=new THREE.Mesh(new THREE.SphereGeometry(0.22-k*0.02,10,8),M(k%2?0x212121:0x9e9e9e,0.9));tl.position.set(0,0.8+k*0.22,-0.75-k*0.12);g.add(tl)}}
  if(kind==='grenouille'){for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.22,12,10),M(C[0],0.9));e.position.set(s*0.28,0.5,0.2);hd.add(e)}hm.scale.set(1.15,0.85,1)}
  const arms=[];for(const s of [-1,1]){const pv=new THREE.Group();pv.position.set(s*0.75,1.5,0);g.add(pv);const a=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.13,0.8,8),M(C[0],0.9));a.position.y=-0.4;pv.add(a);const hnd=new THREE.Mesh(new THREE.SphereGeometry(0.17,8,6),M(0xffffff,0.8));hnd.position.y=-0.85;pv.add(hnd);arms.push(pv)}
  const legs=[];for(const s of [-1,1]){const pv=new THREE.Group();pv.position.set(s*0.3,0.5,0);g.add(pv);const l=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.2,0.5,8),M(C[1],0.9));l.position.y=-0.25;pv.add(l);const ft=new THREE.Mesh(new THREE.SphereGeometry(0.22,8,6),M(C[1],0.9));ft.scale.set(1,0.5,1.4);ft.position.set(0,-0.48,0.08);pv.add(ft);legs.push(pv)}
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});g.userData={arms,legs,head:hd,name:C[2]};scene.add(g);return g}
function buildFantasia(){const cw=curWhere;curWhere=-1;const X0=-212,X1=-80,Z0=-152,Z1=-12,cm=TM(T.concrete(),'cc');
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(X1-X0,Z1-Z0),M(0x81c784,1));ground.rotation.x=-PI/2;ground.position.set((X0+X1)/2,0.006,(Z0+Z1)/2);ground.receiveShadow=true;scene.add(ground);
  /* clôture colorée */
  {const posts=[];const side=(ax,az,bx,bz)=>{const L=Math.hypot(bx-ax,bz-az),n=Math.round(L/3);for(let k=0;k<=n;k++)posts.push([ax+(bx-ax)*k/n,az+(bz-az)*k/n]);const r=box(L,0.12,0.12,0xffffff,(ax+bx)/2,1.9,(az+bz)/2,{shadow:false});r.rotation.y=-Math.atan2(bz-az,bx-ax);const r2=box(L,0.12,0.12,0xffffff,(ax+bx)/2,0.9,(az+bz)/2,{shadow:false});r2.rotation.y=r.rotation.y;colliders.push({x0:Math.min(ax,bx)-0.2,x1:Math.max(ax,bx)+0.2,z0:Math.min(az,bz)-0.2,z1:Math.max(az,bz)+0.2,h:99})};
   side(X0,Z0,X1,Z0);side(X0,Z0,X0,Z1);side(X1,Z0,X1,Z1);side(X0,Z1,-104,Z1);side(-96,Z1,X1,Z1);
   const im=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15,0.15,2.4,8),new THREE.MeshStandardMaterial({roughness:0.5}),posts.length),mt=new THREE.Matrix4(),cl=new THREE.Color();posts.forEach(([x,z],k)=>{mt.makeTranslation(x,1.2,z);im.setMatrixAt(k,mt);im.setColorAt(k,cl.setHex([0xe53935,0xfdd835,0x1e88e5,0x43a047][k%4]))});scene.add(im)}
  /* portail d'entrée */
  for(const x of [-104.5,-95.5]){const p=new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.7,7,16),new THREE.MeshStandardMaterial({map:stripeTex('#e53935','#ffffff'),roughness:0.4}));p.position.set(x,3.5,Z1);p.castShadow=true;scene.add(p);colliders.push({x0:x-0.7,x1:x+0.7,z0:Z1-0.7,z1:Z1+0.7,h:99});const bl=new THREE.Mesh(new THREE.SphereGeometry(0.9,16,12),M(0xfdd835,0.3));bl.position.set(x,7.6,Z1);scene.add(bl)}
  {const arc=new THREE.Mesh(new THREE.TorusGeometry(4.5,0.35,10,30,PI),M(0x8e24aa,0.4));arc.position.set(-100,6.4,Z1);scene.add(arc);const l=label('PARC FANTASIA','#8e24aa','#ffeb3b',8,1.3);l.position.set(-100,8.4,Z1+0.4);const l2=label('PARC FANTASIA','#8e24aa','#ffeb3b',8,1.3);l2.position.set(-100,8.4,Z1-0.4);l2.rotation.y=PI;
   for(let k=0;k<14;k++){const b=new THREE.Mesh(new THREE.SphereGeometry(0.25,10,8),emit([0xff4081,0x40c4ff,0xffeb3b,0x69f0ae][k%4]));const a=k/13*PI;b.position.set(-100+Math.cos(a)*4.5,6.4+Math.sin(a)*4.5,Z1+0.4);scene.add(b)}}
  box(8,0.04,10,0,-100,0,-7,{mat:cm,ts:3,shadow:false});mapLabels.push({n:'Parc Fantasia',door:{x:-100,z:-14}});
  /* allées (parcours de la parade) */
  const R=[[-100,-14],[-100,-22],[-104,-22],[-104,-95],[-162,-95],[-162,-22],[-104,-22]];PARK.route=[[-104,-22],[-104,-95],[-162,-95],[-162,-22]];
  const pm=M(0xffe0b2,0.95);const seg=(ax,az,bx,bz,w=5)=>{const L=Math.hypot(bx-ax,bz-az)+w;const s=new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bx-ax)>0.1?L:w,0.05,Math.abs(bx-ax)>0.1?w:L),pm);s.position.set((ax+bx)/2,0.02,(az+bz)/2);s.receiveShadow=true;scene.add(s)};
  for(let k=1;k<R.length;k++)seg(R[k-1][0],R[k-1][1],R[k][0],R[k][1]);seg(-104,-95,-104,-128);seg(-104,-128,-118,-128);seg(-162,-95,-185,-95);seg(-185,-95,-185,-102);seg(-162,-60,-180,-60);seg(-104,-85,-97,-85,4);
  for(const [x,z] of [[-104,-40],[-104,-70],[-162,-40],[-162,-75],[-130,-95],[-130,-22]]){const lp=new THREE.Mesh(new THREE.SphereGeometry(0.3,10,8),emit(0xfff3c4));lp.position.set(0,4.6,0);propPole(x+2.8,z,4.5,0x37474f,lp)}
  for(const [x,z] of [[-90,-30],[-88,-60],[-200,-30],[-205,-80],[-120,-145],[-150,-90],[-95,-120]]){box(0.35,2.6,0.35,0x5a3e2b,x,0,z,{col:true,shadow:false});const tr=new THREE.Mesh(blob(1.6),M(0x3f7a33,0.9));tr.position.set(x,3.4,z);tr.castShadow=true;scene.add(tr)}
  /* ===== MONTAGNE RUSSE « LE DRAGON ROUGE » ===== */
  {const O=new THREE.Vector3(-168,0,-124),LC={x:34,cy:8.6,cz:-1,R:6.8};const raw=[[-26,1.2,18],[-10,1.2,18],[2,3,18],[10,11,18],[16,19,18],[21,19.5,18],[27,8,16],[31,2.2,12],[34,1.6,6]];
   for(let k=0;k<=8;k++){const ph=k*PI/4;raw.push([LC.x+2.5*ph/(2*PI),LC.cy-LC.R*Math.cos(ph),LC.cz-LC.R*Math.sin(ph)])}
   raw.push([36.5,1.8,-9],[34,2.5,-17],[24,5,-21],[12,7,-21],[0,3,-19],[-12,1.5,-15],[-24,1.2,-8],[-31,1.2,2],[-31,1.2,12]);
   const curve=new THREE.CatmullRomCurve3(raw.map(([x,y,z])=>new THREE.Vector3(O.x+x,y,O.z+z)),true,'centripetal'),L=curve.getLength(),N=1000;
   const P=[],Tn=[],U=[],S=[];const lc=new THREE.Vector3();
   for(let i=0;i<N;i++){const u=i/N,p=curve.getPointAt(u),tg=curve.getTangentAt(u);P.push(p);Tn.push(tg);let up;const lx=p.x-O.x,ly=p.y,lz=p.z-O.z;
     if(lx>33&&lx<37.5&&ly>2.4&&Math.hypot(ly-LC.cy,lz-LC.cz)<LC.R+1.5){up=new THREE.Vector3(0,LC.cy-ly,LC.cz-lz).normalize()}else up=new THREE.Vector3(0,1,0);U.push(up)}
   for(let pass=0;pass<6;pass++){const nu=U.map((u,i)=>u.clone().add(U[(i+1)%N]).add(U[(i-1+N)%N]).normalize());nu.forEach((u,i)=>U[i]=u)}
   for(let i=0;i<N;i++){const u=U[i];u.sub(Tn[i].clone().multiplyScalar(u.dot(Tn[i]))).normalize();S.push(new THREE.Vector3().crossVectors(u,Tn[i]).normalize())}
   const off=(a,b)=>new THREE.CatmullRomCurve3(P.map((p,i)=>p.clone().addScaledVector(S[i],a).addScaledVector(U[i],b)),true);
   const rm=M(0xc62828,0.35,0.4);for(const [a,b,r] of [[0.55,0,0.08],[-0.55,0,0.08]])scene.add(new THREE.Mesh(new THREE.TubeGeometry(off(a,b),1400,r,6,true),rm));
   {const sp=new THREE.Mesh(new THREE.TubeGeometry(off(0,-0.35),1000,0.16,6,true),M(0xfdd835,0.4,0.3));sp.castShadow=true;scene.add(sp)}
   const tieN=Math.floor(N/4),ties=new THREE.InstancedMesh(new THREE.BoxGeometry(1.3,0.08,0.18),M(0x424242,0.6),tieN),mt=new THREE.Matrix4(),q=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1),bm=new THREE.Matrix4();
   for(let k=0;k<tieN;k++){const i=k*4;bm.makeBasis(S[i],U[i],Tn[i]);q.setFromRotationMatrix(bm);mt.compose(P[i].clone().addScaledVector(U[i],-0.12),q,one);ties.setMatrixAt(k,mt)}scene.add(ties);
   const sup=[];for(let i=0;i<N;i+=14){if(U[i].y>0.8&&P[i].y>1.6)sup.push(i)}const supM=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16,0.2,1,8),M(0x1565c0,0.5),sup.length);sup.forEach((i,k)=>{const h=P[i].y-0.4;mt.compose(new THREE.Vector3(P[i].x,h/2,P[i].z),new THREE.Quaternion(),new THREE.Vector3(1,h,1));supM.setMatrixAt(k,mt)});supM.castShadow=true;scene.add(supM);
   for(const [x,z] of [[-5.6,0],[5.6,0]]){const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.28,LC.cy,8),M(0x1565c0,0.5));lg.position.set(O.x+LC.x+1.2+x*0.25,LC.cy/2-2,O.z+LC.cz+x);lg.rotation.x=x>0?0.55:-0.55;scene.add(lg)}
   /* station */
   const sx=O.x-18,sz=O.z+18;box(18,0.35,3.2,0x8d6e63,sx,0,sz+2.6,{shadow:false});box(18,0.2,6,0xc62828,sx,4.2,sz+1);for(const x of [-8.5,8.5])for(const z of [-1.5,3.6])box(0.2,4.2,0.2,0x5d4037,sx+x,0,sz+z,{shadow:false});
   {const l=label('LE DRAGON ROUGE','#c62828','#ffeb3b',7,1.1);l.position.set(sx,5.3,sz+4.1)}
   mapLabels.push({n:'Montagne russe',door:{x:sx,z:sz+3}});
   /* train */
   const cars=[];for(let k=0;k<3;k++){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(1.3,0.6,1.9),M([0xc62828,0xfdd835,0x1565c0][k],0.35));body.position.y=0.35;g.add(body);const bk=new THREE.Mesh(new THREE.BoxGeometry(1.3,0.6,0.15),M(0x212121,0.6));bk.position.set(0,0.85,-0.7);g.add(bk);
     if(k===0){const nose=new THREE.Mesh(new THREE.ConeGeometry(0.6,1,4),M(0xc62828,0.35));nose.rotation.x=PI/2;nose.rotation.y=PI/4;nose.position.set(0,0.35,1.35);g.add(nose);for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,6),emit(0xffeb3b));e.position.set(s*0.3,0.6,1.1);g.add(e)}}
     const lb=new THREE.Mesh(new THREE.TorusGeometry(0.35,0.04,6,12,PI),M(0x9e9e9e,0.3,0.8));lb.position.set(0,0.9,0.1);lb.rotation.y=PI/2;g.add(lb);
     const seat=new THREE.Object3D();seat.position.set(0,0.55,-0.15);g.add(seat);g.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(g);cars.push({g,seat});if(k>0){const p=rider(seat,k+3);p.userData.arms.forEach(a=>a.rotation.x=-2.8)}}
   const C={cars,P,Tn,U,S,L,N,s:10,v:0,state:'dwell',dw:3,O};PARK.coaster=C;const sm=new THREE.Matrix4();
   C.place=()=>{cars.forEach((c,k)=>{let s=C.s-k*2.3;s=((s%L)+L)%L;const i=Math.floor(s/L*N)%N;sm.makeBasis(S[i],U[i],Tn[i]);c.g.quaternion.setFromRotationMatrix(sm);c.g.position.copy(P[i])})};C.place();
   spots.push({x:sx+8,z:sz+2.8,r:2.4,where:-1,label:'Monter dans le Dragon Rouge',act:()=>{if(C.state!=='dwell')return toast('Attends que le train revienne à la station!');rideBoard('coaster',cars[0].seat,[sx+8,sz+3],()=>{const i=Math.floor(((C.s%L)+L)%L/L*N)%N;return Math.atan2(Tn[i].x,Tn[i].z)});C.dw=Math.min(C.dw,1.5);toast('Attache ta ceinture… c\'est parti!')}})}
  /* ===== GRANDE ROUE ===== */
  {const C={x:-115,y:14.4,z:-131},Rr=12,n=12,wheel=new THREE.Group();wheel.position.set(C.x,C.y,C.z);scene.add(wheel);const wm=M(0xeceff1,0.3,0.6);
   for(const z of [-1,1]){const rim=new THREE.Mesh(new THREE.TorusGeometry(Rr,0.14,8,64),wm);rim.position.z=z;wheel.add(rim);for(let k=0;k<n;k++){const a=k/n*PI*2,sp=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,Rr,6),wm);sp.position.set(Math.cos(a)*Rr/2,Math.sin(a)*Rr/2,z);sp.rotation.z=a-PI/2;wheel.add(sp)}}
   const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.8,0.8,2.6,16),M(0xd32f2f,0.4));hub.rotation.x=PI/2;wheel.add(hub);
   const lights=[];for(let k=0;k<36;k++){const a=k/36*PI*2,b=new THREE.Mesh(new THREE.SphereGeometry(0.16,6,5),emit(0xffffff));b.position.set(Math.cos(a)*Rr,Math.sin(a)*Rr,1.15);wheel.add(b);lights.push(b)}
   for(const z of [-2.6,2.6])for(const s of [-1,1]){const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.35,C.y/Math.cos(0.32),8),M(0x1565c0,0.5));lg.position.set(C.x+s*Math.tan(0.32)*C.y/2,C.y/2,C.z+z);lg.rotation.z=s*0.32;lg.castShadow=true;scene.add(lg);colliders.push({x0:C.x+s*Math.tan(0.32)*C.y-0.5,x1:C.x+s*Math.tan(0.32)*C.y+0.5,z0:C.z+z-0.5,z1:C.z+z+0.5,h:99})}
   const gons=[];for(let k=0;k<n;k++){const g=new THREE.Group();const cab=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.2,1.5),M([0xe53935,0xfdd835,0x1e88e5,0x43a047,0x8e24aa,0xff7043][k%6],0.4));cab.position.y=-0.15;g.add(cab);const rf=new THREE.Mesh(new THREE.ConeGeometry(1.2,0.6,4),M(0xffffff,0.4));rf.position.y=0.75;rf.rotation.y=PI/4;g.add(rf);const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,1,6),wm);bar.position.y=1.3;g.add(bar);
     const seat=new THREE.Object3D();seat.position.set(0,0.0,0.1);g.add(seat);g.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(g);gons.push({g,seat,a0:k/n*PI*2});if(k%3===1)rider(seat,k)}
   box(4,0.35,3.4,0x8d6e63,C.x,0,C.z+2.4,{shadow:false});{const l=label('GRANDE ROUE','#1565c0','#ffffff',4.4,0.8);l.position.set(C.x+7.5,3,C.z+2);box(0.12,2.6,0.12,0x5d4037,C.x+7.5,0,C.z+1.9)}
   const W={wheel,gons,a:0,R:Rr,C,lights};PARK.wheel=W;mapLabels.push({n:'Grande roue',door:{x:C.x,z:C.z+3}});
   W.place=()=>{wheel.rotation.z=W.a;gons.forEach(G=>{const a=G.a0+W.a;G.g.position.set(C.x+Math.cos(a)*Rr,C.y+Math.sin(a)*Rr-1.3,C.z)})};W.place();
   spots.push({x:C.x,z:C.z+3.3,r:2.2,where:-1,label:'Monter dans la grande roue',act:()=>{let best=null,bd=9;gons.forEach(G=>{const a=((G.a0+W.a)%(PI*2)+PI*2)%(PI*2),d=Math.abs(a-1.5*PI)+(G.seat.children.length?5:0);if(d<bd){bd=d;best=G}});W.rideA=W.a;rideBoard('wheel',best.seat,[C.x,C.z+3.6],()=>PI);toast('Quelle vue sur Petiteville!')}})}
  /* ===== CARROUSEL ===== */
  {const C={x:-118,z:-42},top=new THREE.Group();top.position.set(C.x,0,C.z);scene.add(top);const pl=new THREE.Mesh(new THREE.CylinderGeometry(6,6,0.45,40),M(0xfff8e1,0.5));pl.position.y=0.22;top.add(pl);const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.7,0.7,5,16),new THREE.MeshStandardMaterial({map:stripeTex('#ffd54f','#e53935'),roughness:0.4}));pole.position.y=2.6;top.add(pole);
   const roof=new THREE.Mesh(new THREE.ConeGeometry(6.6,2.4,24),new THREE.MeshStandardMaterial({map:stripeTex('#e53935','#ffffff'),roughness:0.5}));roof.position.y=6.3;top.add(roof);const tp=new THREE.Mesh(new THREE.SphereGeometry(0.4,12,10),M(0xffd54f,0.3,0.6));tp.position.y=7.7;top.add(tp);
   const disc=new THREE.Mesh(new THREE.CylinderGeometry(6.6,6.6,0.4,40),M(0xffd54f,0.4));disc.position.y=5;top.add(disc);for(let k=0;k<24;k++){const b=new THREE.Mesh(new THREE.SphereGeometry(0.12,6,5),emit(0xfff59d));const a=k/24*PI*2;b.position.set(Math.cos(a)*6.62,5,Math.sin(a)*6.62);top.add(b)}
   const horses=[];for(let k=0;k<12;k++){const a=k/12*PI*2,r=k%2?3.2:4.8,h=horse([0xffffff,0x8d6e63,0xf8bbd0,0x90caf9][k%4]);const piv=new THREE.Group();piv.position.set(Math.cos(a)*r,1.4,Math.sin(a)*r);piv.rotation.y=-a;top.add(piv);h.rotation.y=0;piv.add(h);
     const pl2=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,4.6,6),M(0xffd54f,0.3,0.8));pl2.position.set(Math.cos(a)*r,2.7,Math.sin(a)*r);top.add(pl2);const seat=new THREE.Object3D();seat.position.set(0,0.4,-0.05);h.add(seat);horses.push({h,piv,seat,ph:k*0.9});if(k%4===2)rider(seat,k)}
   colliders.push({x0:C.x-5.2,x1:C.x+5.2,z0:C.z-5.2,z1:C.z+5.2,h:0.45});const Cr={top,horses,C,a:0};PARK.caro=Cr;mapLabels.push({n:'Carrousel',door:C});
   spots.push({x:C.x,z:C.z+6.9,r:2.6,where:-1,label:'Monter sur un cheval du carrousel',act:()=>{let best=null,bd=1e9;horses.forEach(H=>{H.seat.getWorldPosition(_rv);const d=_rv.distanceTo(player.position);if(d<bd&&!H.seat.children.length){bd=d;best=H}});Cr.rideT=t;rideBoard('caro',best.seat,[player.position.x,player.position.z],()=>{best.seat.getWorldPosition(_rv);return Math.atan2(_rv.x-C.x,_rv.z-C.z)+PI});toast('Hue, petit cheval!')}})}
  /* ===== TOURS QUI MONTENT ET DESCENDENT ===== */
  const tower=(x,z,H,nSeats,name,cyc,prof,col)=>{const tw=box(1.8,H,1.8,0,x,0,z,{mat:new THREE.MeshStandardMaterial({map:stripeTex('#eceff1','#'+col.toString(16).padStart(6,'0')),roughness:0.4}),col:true});tw.material.map.repeat.set(1,H/2);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(1.8,2.4,8),M(col,0.4));cap.position.set(x,H+1.2,z);scene.add(cap);const lt=new THREE.Mesh(new THREE.SphereGeometry(0.4,10,8),emit(0xff1744));lt.position.set(x,H+2.6,z);scene.add(lt);
    const car=new THREE.Group();car.position.set(x,1,z);scene.add(car);const ring=new THREE.Mesh(new THREE.TorusGeometry(1.9,0.35,8,24),M(col,0.4));ring.rotation.x=PI/2;car.add(ring);const seats=[];
    for(let k=0;k<nSeats;k++){const a=k/nSeats*PI*2,sg=new THREE.Group();sg.position.set(Math.cos(a)*2.3,0,Math.sin(a)*2.3);sg.rotation.y=PI/2-a;car.add(sg);const sb=new THREE.Mesh(new THREE.BoxGeometry(0.8,1.3,0.25),M(0x212121,0.5));sb.position.set(0,0.4,-0.25);sg.add(sb);const seat=new THREE.Object3D();seat.position.set(0,0.3,0.05);sg.add(seat);seats.push(seat);if(k%3===1)rider(seat,k+2)}
    box(7,0.3,7,0x8d6e63,x,0,z,{shadow:false});{const l=label(name,'#'+col.toString(16).padStart(6,'0'),'#ffffff',5,0.8);l.position.set(x,2.6,z+4.2);box(0.12,2.2,0.12,0x5d4037,x,0,z+4.1)}
    const Tw={car,seats,ph:0,cyc,prof,x,z,H,name,last:0};PARK.towers.push(Tw);mapLabels.push({n:name,door:{x,z}});
    spots.push({x,z:z+3.4,r:2.2,where:-1,label:'Embarquer : '+name,act:()=>{if(Tw.ph>cyc.board)return toast('Le manège est en marche, attends le prochain tour!');const free=seats.find(s=>!s.children.length);Tw.ph=Math.min(Tw.ph,cyc.board-1.5);rideBoard('tower',free,[x,z+3.6],()=>{free.getWorldPosition(_rv);return Math.atan2(_rv.x-x,_rv.z-z)+PI});RIDE.tw=Tw;toast('Tiens-toi bien!')}})};
  tower(-186,-62,36,8,'LA CHUTE LIBRE',{board:6,len:27},(p,H)=>p<6?1:p<16?1+(p-6)/10*(H-4):p<19?H-3:p<20.4?Math.max(5,H-3-0.5*19.6*(p-19)*(p-19)):p<22.5?5-(p-20.4)/2.1*4+Math.sin((p-20.4)*7)*0.6*(22.5-p):1,0xd32f2f);
  tower(-150,-52,9,6,'SAUTE-GRENOUILLE',{board:5,len:22},(p,H)=>p<5?1:p<19?1+Math.abs(Math.sin((p-5)*1.6))*(H-4)*Math.min(1,(p-5)/2):1,0x43a047);
  /* ===== CHAISES VOLANTES ===== */
  {const C={x:-134,z:-74},pole=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.7,9,16),M(0x1565c0,0.4));pole.position.set(C.x,4.5,C.z);pole.castShadow=true;scene.add(pole);colliders.push({x0:C.x-0.7,x1:C.x+0.7,z0:C.z-0.7,z1:C.z+0.7,h:99});
   const crown=new THREE.Group();crown.position.set(C.x,8,C.z);scene.add(crown);const cr=new THREE.Mesh(new THREE.ConeGeometry(4.2,1.6,24),new THREE.MeshStandardMaterial({map:stripeTex('#1565c0','#ffeb3b'),roughness:0.5}));cr.position.y=0.8;crown.add(cr);
   const sw=[];for(let k=0;k<16;k++){const a=k/16*PI*2,p1=new THREE.Group();p1.position.set(Math.cos(a)*3.6,0,Math.sin(a)*3.6);p1.rotation.y=-a;crown.add(p1);const p2=new THREE.Group();p1.add(p2);
     for(const dz of [-0.25,0.25]){const ch=new THREE.Mesh(new THREE.CylinderGeometry(0.015,0.015,4.4,4),M(0x9e9e9e,0.3,0.8));ch.position.set(0,-2.2,dz);p2.add(ch)}const st=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.1,0.6),M([0xe53935,0xfdd835,0x43a047,0x8e24aa][k%4],0.4));st.position.y=-4.45;p2.add(st);
     const seat=new THREE.Object3D();seat.position.set(0,-4.2,0);seat.rotation.y=PI/2;p2.add(seat);sw.push({p2,seat});if(k%4===1)rider(seat,k)}
   box(11,0.2,11,0x8d6e63,C.x,0,C.z,{shadow:false});const SW={crown,sw,ph:0,C,om:0};PARK.swing=SW;mapLabels.push({n:'Chaises volantes',door:C});{const l=label('CHAISES VOLANTES','#1565c0','#ffeb3b',5,0.8);l.position.set(C.x,2.6,C.z+6.6);box(0.12,2.2,0.12,0x5d4037,C.x,0,C.z+6.5)}
   spots.push({x:C.x,z:C.z+5.8,r:2.4,where:-1,label:'Monter dans les chaises volantes',act:()=>{if(SW.ph>5)return toast('Le manège tourne! Attends le prochain tour.');const free=sw.find(s=>!s.seat.children.length);SW.ph=Math.min(SW.ph,3.5);rideBoard('swing',free.seat,[C.x,C.z+6],()=>{free.seat.getWorldPosition(_rv);return Math.atan2(_rv.x-C.x,_rv.z-C.z)+PI});toast('On s\'envole!')}})}
  /* ===== JEUX : GAGNER DES TOUTOUS ===== */
  const kinds=['panda','ours','lapin','licorne','chat'],kN={panda:'panda',ours:'ourson',lapin:'lapin',licorne:'licorne',chat:'chat'};
  const win=()=>{const k=kinds[Math.floor(Math.random()*kinds.length)];PARK.toutous++;hold('toutou_'+k);kaching();toast('BRAVO! Tu gagnes un toutou '+kN[k]+'! ('+PARK.toutous+' toutou'+(PARK.toutous>1?'s':'')+' gagnés)')};
  const booth=(x,z,name,col,fn)=>{box(5,1.1,1.2,col,x,0,z,{col:true});box(5.4,0.2,3.2,0xffffff,x,3.2,z-1);for(const dx of [-2.6,2.6])box(0.15,3.2,0.15,0xffffff,x+dx,0,z+0.5,{shadow:false});box(5,3,0.15,col,x,0,z-2.4,{col:true});
    const l=label(name,'#'+col.toString(16).padStart(6,'0'),'#ffffff',4.8,0.6);l.position.set(x,3.6,z+0.62);for(let k=0;k<6;k++){const tt=toutouItem(kinds[k%5]);tt.scale.setScalar(3.2);tt.position.set(x-2.1+k*0.84,2.75,z+0.45);scene.add(tt)}
    spots.push({x,z:z+1.6,r:1.8,where:-1,label:name+' (1 $)',act:()=>{if(money<1)return toast('Il te faut 1 $.');money-=1;hud();fn()}})};
  {const bt=[];for(let k=0;k<5;k++)bt.push(box(0.25,0.5,0.25,[0x43a047,0x1e88e5,0xe53935][k%3],-158.8+k*0.7,1.1,-30,{shadow:false}));
   booth(-158,-28,'LANCER D\'ANNEAUX',0xe53935,()=>{const r=new THREE.Mesh(new THREE.TorusGeometry(0.2,0.04,6,14),M(0xffeb3b,0.4));r.rotation.x=PI/2;scene.add(r);const p0=player.position.clone(),tgt=bt[Math.floor(Math.random()*5)].position,ok=Math.random()<0.45,t0=t;
     const step=()=>{const u=Math.min(1,(t-t0)/0.9);r.position.lerpVectors(p0.clone().setY(1.5),tgt.clone().add(new THREE.Vector3(ok?0:0.5,ok?0.3:0.6,0)),u);r.position.y+=Math.sin(u*PI)*1.2;if(u<1)requestAnimationFrame(step);else{setTimeout(()=>scene.remove(r),1500);ok?win():toast('L\'anneau a rebondi… presque!')}};step()})}
  {const cans=[];[[0,0],[0.5,0],[1,0],[0.25,0.5],[0.75,0.5],[0.5,1]].forEach(([dx,dy])=>cans.push(box(0.4,0.48,0.4,0xb0bec5,-150.5+dx,1.1+dy,-29.8,{shadow:false})));const home=cans.map(c=>c.position.clone());
   booth(-150,-28,'FAIS TOMBER LES CANNES',0x1e88e5,()=>{const ok=Math.random()<0.4;tone(300,0.1,0,'square',0.06);setTimeout(()=>{if(ok){cans.forEach((c,k)=>{c.position.y=1.3;c.position.x+=Math.random()*1.6-0.8;c.position.z-=0.5;c.rotation.z=Math.random()*2});noise(0.5,600,0.4);win();setTimeout(()=>cans.forEach((c,k)=>{c.position.copy(home[k]);c.rotation.set(0,0,0)}),3000)}else{cans[5].rotation.z=0.4;toast('Il en reste debout… essaie encore!');setTimeout(()=>cans[5].rotation.z=0,1500)}},500)})}
  {const cx=-142,cz=-29;box(2.4,0.9,2.4,0x8e24aa,cx,0,cz,{col:true});const gl=new THREE.Mesh(new THREE.BoxGeometry(2.3,2,2.3),new THREE.MeshStandardMaterial({color:0xe1f5fe,transparent:true,opacity:0.25,depthWrite:false}));gl.position.set(cx,1.9,cz);scene.add(gl);box(2.5,0.4,2.5,0x8e24aa,cx,2.9,cz);
   for(let k=0;k<14;k++){const tt=toutouItem(kinds[k%5]);tt.scale.setScalar(3);tt.position.set(cx-0.8+(k%4)*0.5,1.05+Math.floor(k/4)*0.15,cz-0.7+((k*7)%5)*0.35);tt.rotation.y=k;scene.add(tt)}
   const claw=new THREE.Group();const cb=new THREE.Mesh(new THREE.CylinderGeometry(0.01,0.01,1,4),M(0x9e9e9e,0.3,0.8));cb.position.y=0.5;claw.add(cb);for(let k=0;k<3;k++){const f2=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.25,0.04),M(0xb0bec5,0.3,0.8));const a=k/3*PI*2;f2.position.set(Math.cos(a)*0.08,-0.1,Math.sin(a)*0.08);f2.rotation.z=0.4*Math.cos(a);f2.rotation.x=-0.4*Math.sin(a);claw.add(f2)}claw.position.set(cx,2.6,cz);scene.add(claw);
   {const l=label('PINCE À TOUTOUS (1 $)','#8e24aa','#ffffff',2.6,0.45);l.position.set(cx,3.4,cz+1.27)}
   spots.push({x:cx,z:cz+1.9,r:1.5,where:-1,label:'Pince à toutous (1 $)',act:()=>{if(money<1)return toast('Il te faut 1 $.');money-=1;hud();const ok=Math.random()<0.35,t0=t,tx=cx-0.6+Math.random()*1.2,tz=cz-0.5+Math.random()*1;tone(500,0.4,0,'square',0.04);
     const step=()=>{const u=(t-t0)/3;if(u<0.33){claw.position.x=cx+(tx-cx)*u*3;claw.position.z=cz+(tz-cz)*u*3}else if(u<0.6)claw.position.y=2.6-(u-0.33)/0.27*1.3;else if(u<1)claw.position.y=1.3+(u-0.6)/0.4*1.3;if(u<1)requestAnimationFrame(step);else{claw.position.set(cx,2.6,cz);ok?win():toast('La pince a lâché le toutou… zut!')}};step()}})}
  {const l=label('JEUX D\'ADRESSE · GAGNE DES TOUTOUS!','#ff6f00','#ffffff',8,0.8);l.position.set(-150,4.6,-24.4)}mapLabels.push({n:'Jeux de toutous',door:{x:-150,z:-26}});
  /* ===== KIOSQUES À BOUFFE ===== */
  for(const [x,z,n,col,menu] of [[-112,-17,'BARBE À PAPA','#ec407a',[['icecream','Barbe à papa (crème glacée)',2],['popsicle','Sucette géante',2]]],[-88,-17,'POPCORN & SLUSH','#ffa000',[['chips','Popcorn',2],['slush','Slush',2],['soda','Boisson',2]]],[-120,-90,'HOT-DOGS DU PARC','#c62828',[['hotdog','Hot-dog',4],['poutine','Poutine',5],['lemonade','Limonade',2]]]]){
    const cc=parseInt(col.slice(1),16);box(3,1.1,1.6,cc,x,0,z,{col:true});box(3.6,0.15,2.4,0xffffff,x,2.6,z);for(const dx of [-1.5,1.5])box(0.12,1.5,0.12,0xeeeeee,x+dx,1.1,z);const l=label(n,col,'#ffffff',3.4,0.5);l.position.set(x,3.05,z+1.21);
    const v=person(cc,0x263238,SKINS[Math.abs(x)%5],0x3b2a1a,x<-100,{});v.position.set(x,0,z-1.3);
    spots.push({x,z:z+1.8,r:1.5,where:-1,label:n.charAt(0)+n.slice(1).toLowerCase(),act:()=>panel(n,'<div class="gbtns">'+menu.map(([k,nm,p])=>`<button data-a="${k}"><b>${nm}</b> · ${p} $</button>`).join('')+'</div>',a=>{const it=menu.find(m=>m[0]===a);closeMenu();if(!it)return;if(money<it[2])return toast('Il te faut '+it[2]+' $.');money-=it[2];hud();hold(a);toast('Miam!')})})}
  for(let k=0;k<4;k++){const x=-130+k*7;box(2.2,0.45,0.6,0x8d6e4a,x,0,-19,{col:true});spots.push({x,z:-18,r:1,where:-1,label:'S\'asseoir sur le banc',act:()=>setPose('sit',x,-19,0,'chair',[x,-17.8],0.45)})}
  /* ===== PARADE DES MASCOTTES ===== */
  {const ms=['panda','licorne','raton','grenouille'].map(k=>mascot(k));ms.forEach((m,k)=>{PARK.parade.push({g:m,d:k*4.5});const sp={x:0,z:0,r:2.2,where:-1,label:'Câlin à '+m.userData.name,act:()=>{if(HUG||driving)return;try{endEmote();standUp()}catch(e){}HUG={m,t0:t,dur:3.6,p0:player.position.clone()};toast(m.userData.name+' te fait un gros câlin! 🤗');tone(660,0.15,0,'triangle',0.1);tone(880,0.2,0.15,'triangle',0.1);tone(523,0.5,0.6,'sine',0.06);tone(659,0.6,1.1,'sine',0.05)}};spots.push(sp);PARK.mascSpots.push(sp)});
   const fl=new THREE.Group();const base=new THREE.Mesh(new THREE.BoxGeometry(2.6,1,5),M(0x8e24aa,0.4));base.position.y=0.8;fl.add(base);for(const z of [-1.7,1.7])for(const x of [-1.3,1.3]){const w=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.4,0.25,12),M(0x212121,0.6));w.rotation.z=PI/2;w.position.set(x,0.4,z);fl.add(w)}
   const cake=new THREE.Mesh(new THREE.CylinderGeometry(1,1.1,1,20),M(0xf8bbd0,0.5));cake.position.set(0,1.8,-0.8);fl.add(cake);const star=new THREE.Mesh(new THREE.OctahedronGeometry(0.7),emit(0xffeb3b));star.position.set(0,3.4,-0.8);fl.add(star);
   for(let k=0;k<8;k++){const b=new THREE.Mesh(new THREE.SphereGeometry(0.3,10,8),M([0xff4081,0x40c4ff,0xffeb3b,0x69f0ae][k%4],0.3));b.position.set((k%2?1:-1)*1.1,2.6+Math.floor(k/2)*0.3,1.6-Math.floor(k/2)*0.9);fl.add(b);const st=new THREE.Mesh(new THREE.CylinderGeometry(0.005,0.005,1.2,3),M(0xffffff,0.5));st.position.set(b.position.x,1.9+Math.floor(k/2)*0.3,b.position.z);fl.add(st)}
   {const l=label('PARADE FANTASIA','#8e24aa','#ffffff',2.4,0.45,fl);l.position.set(1.32,0.8,0);l.rotation.y=PI/2;const l2=label('PARADE FANTASIA','#8e24aa','#ffffff',2.4,0.45,fl);l2.position.set(-1.32,0.8,0);l2.rotation.y=-PI/2}
   fl.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(fl);PARK.parade.push({g:fl,d:-7,float:true,star});
   for(let k=0;k<3;k++){const p=person([0xff4081,0x40c4ff,0xffeb3b][k],0xffffff,SKINS[k+1],0x3b2a1a,k!==1);PARK.parade.push({g:p,d:20+k*1.6,dancer:true,lat:(k-1)*1.4})}
   mapLabels.push({n:'Parade',door:{x:-104,z:-60}});PARK.parade.forEach(m=>{m.g.position.set(-104,0,-40-m.d*0.5)})}
  /* visiteurs */
  for(let k=0;k<10;k++){const g=person([0xe53935,0x43a047,0xfdd835,0x1e88e5,0x8e24aa,0xff7043][k%6],[0x2c3e50,0x5b7fa6,0x1b1b1b,0xd2b48c][k%4],SKINS[(k*3)%5],[0x3b2a1a,0x111111,0x8a5a2b,0xc9a55a][k%4],k%2===1);
    const L=[[false,-104+(k%2?1.5:-1.5),-58,34],[true,-95+(k%2?1.2:-1.2),-133,28],[false,-162+(k%2?1.5:-1.5),-58,34],[true,-22+(k%2?1.2:-1.2),-133,28]][k%4];
    npcs.push({g,mode:'walk',beach:true,alongX:L[0],fix:L[1],c:L[2],lim:L[3],p:L[2]+(Math.random()-0.5)*L[3],dir:k%2?1:-1,sp:0.9+Math.random()*0.5})}
  curWhere=cw}
/* simulateur : bâtiment avec intérieur */
function buildSimulator(){const i=B.length;B.push({n:'Simulateur 4D',k:'simu'});
  placeBld(i,-92,-85,-PI/2,14,10,(g,w,d)=>{const P={parent:g};box(w,6,d,0x263238,0,0,0,P);box(w+0.4,0.4,d+0.4,0x00e5ff,0,6,0,P);box(2.2,2.8,0.1,0x111111,0,0,d/2+0.06,P);
    const dm=new THREE.Mesh(new THREE.SphereGeometry(4,20,12,0,PI*2,0,PI/2),new THREE.MeshStandardMaterial({color:0x37474f,metalness:0.6,roughness:0.3}));dm.position.y=6;g.add(dm);
    const l=label('SIMULATEUR 4D','#000000','#00e5ff',7,1.1,g);l.position.set(0,4.4,d/2+0.08);for(const x of [-4.5,4.5]){const st=new THREE.Mesh(new THREE.BoxGeometry(0.2,4,0.1),emit(0x00e5ff));st.position.set(x,2.2,d/2+0.06);g.add(st)}});
  const S=shell(i,20,16,0x101418,checker('#1a1f26','#141920'),5);const {f,spot,anim}=S,ox=S.ox,oz=S.oz;
  const cv=document.createElement('canvas');cv.width=512;cv.height=256;const g2=cv.getContext('2d'),tx=new THREE.CanvasTexture(cv);const scr=new THREE.Mesh(new THREE.PlaneGeometry(16,6),new THREE.MeshBasicMaterial({map:tx}));scr.position.set(ox,3,oz-7.85);scene.add(scr);
  const plat=new THREE.Group();plat.position.set(ox,0.6,oz-0.5);scene.add(plat);f(9,0.6,4.5,0x37474f,0,-0.5,0,true);const seats=[];
  for(let r=0;r<2;r++)for(let c=0;c<4;c++){const sg=new THREE.Group();sg.position.set(-3.3+c*2.2,0.3+r*0.35,-1+r*1.8);plat.add(sg);const b=new THREE.Mesh(new THREE.BoxGeometry(1,0.3,0.9),M(0xc62828,0.5));sg.add(b);const bk=new THREE.Mesh(new THREE.BoxGeometry(1,1,0.2),M(0xc62828,0.5));bk.position.set(0,0.55,0.4);sg.add(bk);const seat=new THREE.Object3D();seat.position.set(0,0.3,0);seat.rotation.y=PI;sg.add(seat);seats.push(seat);if((r+c)%3===1)rider(seat,r*4+c)}
  const SM={on:false,t0:0,mode:'espace',stars:Array.from({length:120},()=>({x:(Math.random()-0.5)*2,y:(Math.random()-0.5)*2,z:Math.random()}))};
  const draw=dt=>{const g=g2,W=512,H=256,run=SM.on?t-SM.t0:0;g.fillStyle=SM.mode==='espace'?'#02030a':'#7ec8ff';g.fillRect(0,0,W,H);
    if(!SM.on){g.fillStyle='#00e5ff';g.font='bold 34px sans-serif';g.textAlign='center';g.fillText('SIMULATEUR 4D',W/2,110);g.font='20px sans-serif';g.fillStyle='#ffffff';g.fillText('Assieds-toi et choisis ton aventure!',W/2,150);tx.needsUpdate=true;return}
    if(SM.mode==='espace'){SM.stars.forEach(s=>{s.z-=dt*0.6;if(s.z<0.02){s.z=1;s.x=(Math.random()-0.5)*2;s.y=(Math.random()-0.5)*2}const px=W/2+s.x/s.z*60,py=H/2+s.y/s.z*60;g.fillStyle='#fff';g.fillRect(px,py,2/s.z,2/s.z)});
      for(let k=0;k<6;k++){const z=((k/6-run*0.4)%1+1)%1,r=20/(z+0.05);g.strokeStyle=`hsl(${(k*60+run*80)%360},90%,60%)`;g.lineWidth=3;g.beginPath();g.ellipse(W/2+Math.sin(run+k)*20,H/2+Math.cos(run*0.7)*15,r,r*0.6,0,0,7);g.stroke()}}
    else{g.fillStyle='#4caf50';g.fillRect(0,H/2,W,H/2);for(let k=0;k<5;k++){g.fillStyle='#8d6e63';g.beginPath();const bx=((k*140-run*60)%700+700)%700-100;g.moveTo(bx,H/2);g.lineTo(bx+70,H/2-80-k*10);g.lineTo(bx+140,H/2);g.fill()}
      const cv2=Math.sin(run*0.8)*120;g.strokeStyle='#5d4037';g.lineWidth=6;for(const s of [-1,1]){g.beginPath();g.moveTo(W/2+s*200,H);g.quadraticCurveTo(W/2+cv2+s*40,H*0.7,W/2+cv2*0.6+s*6,H/2+4);g.stroke()}
      for(let k=0;k<10;k++){const z=((k/10-run*0.8)%1+1)%1,y=H/2+4+(H/2)*z*z,w=12+z*z*400;g.fillStyle='#795548';g.fillRect(W/2+cv2*(0.6+0.4*z*z)*(1-z*0.3)-w/2,y,w,3+z*6)}}
    g.fillStyle='rgba(0,0,0,0.4)';g.fillRect(0,0,W,24);g.fillStyle='#00e5ff';g.font='16px sans-serif';g.textAlign='left';g.fillText((SM.mode==='espace'?'VOYAGE SPATIAL':'MONTAGNES EXTRÊMES')+'  ·  '+Math.max(0,Math.ceil(22-run))+' s',10,17);tx.needsUpdate=true};
  anim(dt=>{draw(dt);if(SM.on){const r=t-SM.t0;plat.rotation.x=Math.sin(r*1.3)*0.12+(SM.mode==='montagne'?Math.sin(r*3.1)*0.05:0);plat.rotation.z=Math.sin(r*0.9)*0.1;plat.position.y=0.6+Math.abs(Math.sin(r*2.3))*0.15;if(Math.random()<0.08)noise(0.15,120+Math.random()*200,0.2);if(r>22){SM.on=false;plat.rotation.set(0,0,0);plat.position.y=0.6;if(RIDE&&RIDE.kind==='simu')rideEnd('Wow! Quelle aventure!')}}});
  spot(0,2.8,'Lancer le simulateur',()=>{if(SM.on)return toast('La simulation est déjà commencée!');panel('Simulateur 4D','<div class="gbtns"><button data-a="espace"><b>Voyage spatial</b></button><button data-a="montagne"><b>Montagnes extrêmes</b></button></div>',a=>{closeMenu();SM.mode=a;const free=seats.find(s=>!s.children.length);rideBoard('simu',free,[ox,oz+2.8],()=>PI);RIDE.cam={d:2.6,h:0.9};SM.on=true;SM.t0=t;toast('Attache ta ceinture! La simulation commence.');noise(1,200,0.3)})},1.4);
  insideAnims[i].forEach(fn=>fn(0.016));mapLabels.push({n:'Simulateur 4D',door:{x:-98,z:-85}});
}
function updatePark(dt){const P=player.position;const near=inside<0&&P.x<-60&&P.x>-230&&P.z<10&&P.z>-170;
  /* montagne russe */
  const C=PARK.coaster;if(C&&(near||RIDE&&RIDE.kind==='coaster')){if(C.state==='dwell'){C.dw-=dt;if(C.dw<=0){C.state='run';C.v=2;C.lap=C.s}}
    else{const s=((C.s%C.L)+C.L)%C.L,i=Math.floor(s/C.L*C.N)%C.N,p=C.P[i],lx=p.x-C.O.x,lz=p.z-C.O.z,lift=lx>-4&&lx<21.5&&lz>14;
      const stn=(lz>14&&lx<-4)||(lx<-28&&lz>8);const fr=Math.max(0.4,1-(C.s-C.lap)/C.L*0.6);let v=lift?4:stn?4:Math.max(5,(Math.sqrt(2*9.81*Math.max(0,20.6-p.y))*0.92+2)*fr);const rem=C.lap+C.L-C.s;if(rem<10)v=Math.min(v,1+rem*0.7);C.v+=(v-C.v)*Math.min(1,dt*3);C.s+=C.v*dt;
      if(lift&&Math.random()<dt*6&&RIDE&&RIDE.kind==='coaster')noise(0.04,900,0.12);if(!lift&&p.y>17.5&&!C.scr&&RIDE&&RIDE.kind==='coaster'){C.scr=1;scream()}
      if(rem<=0.05){C.s=C.lap+C.L;C.s=((C.s%C.L)+C.L)%C.L;C.state='dwell';C.dw=7;C.scr=0;if(RIDE&&RIDE.kind==='coaster')rideEnd('Quelle descente! On recommence?')}}
    C.place();if(RIDE&&RIDE.kind==='coaster'){const A=player.userData.arms;A[0].rotation.x=-2.8;A[1].rotation.x=-2.8}}
  /* grande roue */
  const W=PARK.wheel;if(W&&(near||RIDE)){W.a+=dt*(PI*2/50);W.place();W.lights.forEach((b,k)=>b.material.emissive.setHSL((k/36+t*0.2)%1,1,0.5));if(RIDE&&RIDE.kind==='wheel'&&W.a-W.rideA>PI*2-0.02)rideEnd('Quelle belle vue! Bravo.')}
  /* carrousel */
  const Cr=PARK.caro;if(Cr&&near){Cr.a+=dt*0.55;Cr.top.rotation.y=Cr.a;Cr.horses.forEach(H=>{H.piv.position.y=1.4+Math.sin(t*2+H.ph)*0.35});if(RIDE&&RIDE.kind==='caro'&&t-Cr.rideT>30)rideEnd('Merci d\'avoir fait un tour de carrousel!');
    const dc=Math.hypot(P.x-Cr.C.x,P.z-Cr.C.z);if(dc<22&&t>PARK.musT){PARK.musT=t+3.4;const v=0.05*(1-dc/22);[523,659,784,659,587,698,880,698].forEach((n,k)=>tone(n,0.32,k*0.42,'triangle',v))}}
  /* tours */
  for(const Tw of PARK.towers){if(!near&&!(RIDE&&RIDE.tw===Tw))continue;Tw.ph+=dt;if(Tw.ph>Tw.cyc.len){Tw.ph=0;Tw.sc=0}Tw.car.position.y=Tw.prof(Tw.ph,Tw.H);
    if(RIDE&&RIDE.tw===Tw){if(Tw.name==='LA CHUTE LIBRE'&&Tw.ph>19&&!Tw.sc){Tw.sc=1;scream();noise(1.2,300,0.4)}if(Tw.ph>Tw.cyc.len-2.5)rideEnd(Tw.name==='LA CHUTE LIBRE'?'AAAAH! Ton cœur bat encore?':'Hop hop hop! Trop drôle!')}}
  /* chaises volantes */
  const SW=PARK.swing;if(SW&&(near||RIDE&&RIDE.kind==='swing')){SW.ph+=dt;if(SW.ph>32)SW.ph=0;const p=SW.ph,om=p<6?0:p<12?(p-6)/6*1.5:p<24?1.5:p<30?(30-p)/6*1.5:0;SW.om=om;SW.crown.rotation.y+=om*dt;SW.crown.position.y=8+Math.min(1,om/1.5)*2;SW.crown.rotation.x=Math.sin(t*0.7)*0.08*om/1.5;
    const th=Math.min(1.05,Math.atan(om*om*5.5/9.81));SW.sw.forEach(s=>s.p2.rotation.z=th);if(RIDE&&RIDE.kind==='swing'&&p>30.5)rideEnd('Quel vol! Wiii!')}
  /* parade */
  if(near&&PARK.route){if(!HUG)PARK.paradeS+=dt*1.2;const Rt=PARK.route,segs=[];let tot=0;for(let k=0;k<Rt.length;k++){const a=Rt[k],b=Rt[(k+1)%Rt.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);segs.push([a,b,l,tot]);tot+=l}
    const at=d=>{d=((d%tot)+tot)%tot;for(const [a,b,l,s0] of segs)if(d<=s0+l){const u=(d-s0)/l;return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,Math.atan2(b[0]-a[0],b[1]-a[1])]}return [Rt[0][0],Rt[0][1],0]};
    PARK.parade.forEach((m,k)=>{const [x,z,h]=at(PARK.paradeS-m.d);const lx=Math.cos(h)*(m.lat||0),lz=-Math.sin(h)*(m.lat||0);m.g.position.set(x+lx,0,z+lz);m.g.rotation.y=h;
      if(m.float){m.star.rotation.y+=dt*2}else if(m.dancer){walkAnim(m.g,t*7+k,0.5);m.g.userData.arms.forEach((a,j)=>a.rotation.x=-2.6+Math.sin(t*6+j*PI)*0.5)}
      else{const u=m.g.userData;u.legs[0].rotation.x=Math.sin(t*5+k)*0.5;u.legs[1].rotation.x=-Math.sin(t*5+k)*0.5;u.arms[0].rotation.z=-2.4+Math.sin(t*4+k)*0.4;u.arms[1].rotation.z=0.3+Math.sin(t*2+k)*0.2;u.head.rotation.z=Math.sin(t*2+k)*0.12;m.g.position.y=Math.abs(Math.sin(t*5+k))*0.08;const sp=PARK.mascSpots[k];if(sp){sp.x=x;sp.z=z}
        if(HUG&&HUG.m===m.g)mascHug(m.g,x,z,dt);else mascBump(m.g,x,z)}});
    const [px,pz]=at(PARK.paradeS);const dp=Math.hypot(P.x-px,P.z-pz);if(dp<25&&t>(PARK.parT||0)){PARK.parT=t+2.6;const v=0.06*(1-dp/25);[392,392,523,659,523,659,784,659].forEach((n,k)=>tone(n,0.25,k*0.3,'square',v*0.6));for(let k=0;k<4;k++)noise(0.05,90,0.25*v*10*0.3)}}
}

/* ---------- PARC FANTASIA : files d'attente, nouveaux manèges, manège intérieur ---------- */
/* file d'attente en zigzag : (bx,bz) = point d'embarquement, ang = direction vers l'entrée de la file */
function queueLine(bx,bz,ang,name,spotRef,lat=1){const fx=Math.sin(ang),fz=Math.cos(ang),rx=Math.cos(ang)*lat,rz=-Math.sin(ang)*lat,L=6,lanes=3,W=1.15;const pm=M(0xb0bec5,0.3,0.8),rm=M(0xc62828,0.5);
  const P=(a,b)=>[bx+fx*a+rx*b,bz+fz*a+rz*b];const post=(a,b)=>{const [x,z]=P(a,b);const m=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.07,1,8),pm);m.position.set(x,0.5,z);scene.add(m)};
  const rope=(a0,b0,a1,b1)=>{const [x0,z0]=P(a0,b0),[x1,z1]=P(a1,b1),len=Math.hypot(x1-x0,z1-z0);const r=new THREE.Mesh(new THREE.BoxGeometry(len,0.05,0.05),rm);r.position.set((x0+x1)/2,0.85,(z0+z1)/2);r.rotation.y=-Math.atan2(z1-z0,x1-x0);scene.add(r);colliders.push({x0:Math.min(x0,x1)-0.06,x1:Math.max(x0,x1)+0.06,z0:Math.min(z0,z1)-0.06,z1:Math.max(z0,z1)+0.06,h:99})};
  for(let l=0;l<=lanes;l++){const b=-0.6+l*W;for(let a=1;a<=L;a+=1.25)post(a,b);if(l===0||l===lanes)rope(1,b,L,b);else if(l%2)rope(1,b,L-1.2,b);else rope(2.2,b,L,b)}
  rope(1,-0.6+W,1,-0.6+W*lanes);rope(L,-0.6,L,-0.6+W*lanes-W);
  const fl=new THREE.Mesh(new THREE.BoxGeometry(W*lanes,0.02,L),M(0x90a4ae,0.95));fl.rotation.y=ang;const [cx,cz]=P(0.5+L/2,-0.6+W*lanes/2);fl.position.set(cx,0.03,cz);scene.add(fl);
  const [ex,ez]=P(L+0.6,-0.6+W*(lanes-0.5));const sg=label('FILE D\'ATTENTE','#2e7d32','#ffffff',2.4,0.5);sg.position.set(ex,2.2,ez);sg.rotation.y=ang;const sg2=label('FILE D\'ATTENTE','#2e7d32','#ffffff',2.4,0.5);sg2.position.set(ex,2.2,ez);sg2.rotation.y=ang+PI;
  {const m=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2,8),pm);m.position.set(ex,1,ez);scene.add(m)}const ar=label('▼ ENTRÉE ▼','#ffeb3b','#1b1b1b',1.6,0.4);ar.position.set(ex,1.6,ez);ar.rotation.y=ang;
  const [ox2,oz2]=P(0.2,0);const sg3=label('EMBARQUEMENT','#c62828','#ffffff',2.2,0.45);sg3.position.set(ox2,2.4,oz2);sg3.rotation.y=ang;
  for(let k=0;k<3;k++){const a=1.8+k*1.4,b=-0.6+W*(k%lanes)+W/2,[x,z]=P(a,b);const p=person([0xe53935,0x43a047,0xfdd835,0x1e88e5][k%4],[0x2c3e50,0x5b7fa6][k%2],SKINS[(k*2+1)%5],[0x3b2a1a,0x111111][k%2],k%2===0);p.position.set(x,0,z);p.rotation.y=ang+PI+(k%2?0.3:-0.2)}
  if(spotRef){const [sx,sz]=P(L+0.4,-0.6+W*(lanes-0.5));spots.push({x:sx,z:sz,r:1.6,where:-1,label:spotRef.label,act:spotRef.act})}}
function buildFantasia2(){const cw=curWhere;curWhere=-1;const pm=M(0xffe0b2,0.95);const seg=(ax,az,bx,bz,w=4)=>{const L=Math.hypot(bx-ax,bz-az)+w;const s=new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bx-ax)>0.1?L:w,0.05,Math.abs(bx-ax)>0.1?w:L),pm);s.position.set((ax+bx)/2,0.021,(az+bz)/2);s.receiveShadow=true;scene.add(s)};
  const sp=l=>spots.find(s=>s.where===-1&&s.label===l);
  /* files d'attente des manèges existants */
  queueLine(-178,-101.8,0,'',sp('Monter dans le Dragon Rouge'));
  queueLine(-113.6,-127.7,PI/2,'',sp('Monter dans la grande roue'),-1);
  queueLine(-118,-34,0,'',sp('Monter sur un cheval du carrousel'));
  queueLine(-186,-57.4,0,'',sp('Embarquer : LA CHUTE LIBRE'));
  queueLine(-150,-47.6,0,'',sp('Embarquer : SAUTE-GRENOUILLE'),-1);
  queueLine(-134,-67,0,'',sp('Monter dans les chaises volantes'));
  /* ===== BATEAU PIRATE ===== */
  {const C={x:-92,y:9,z:-118},piv=new THREE.Group();piv.position.set(C.x,C.y,C.z);scene.add(piv);const wd=M(0x6d4c41,0.8),dk=M(0x4e342e,0.8);
   for(const s of [-1,1]){for(const dz of [-3.2,3.2]){const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.35,Math.hypot(C.y,3.2),8),M(0x37474f,0.5));lg.position.set(C.x+s*3.4,C.y/2,C.z+dz/2);lg.rotation.x=-Math.atan2(dz,C.y);lg.castShadow=true;scene.add(lg)}colliders.push({x0:C.x+s*3.4-0.5,x1:C.x+s*3.4+0.5,z0:C.z-3.7,z1:C.z+3.7,h:99})}
   const ax=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,7.2,10),M(0x37474f,0.5));ax.rotation.z=PI/2;ax.position.set(C.x,C.y,C.z);scene.add(ax);
   for(const s of [-1,1]){const arm=new THREE.Mesh(new THREE.BoxGeometry(0.3,7,0.3),M(0x37474f,0.5));arm.position.set(s*1.4,-3.5,0);piv.add(arm)}
   const ship=new THREE.Group();ship.position.y=-7.6;piv.add(ship);const hull=new THREE.Mesh(new THREE.BoxGeometry(3,1.4,10),wd);ship.add(hull);for(const s of [-1,1]){const bow=new THREE.Mesh(new THREE.ConeGeometry(1.5,2.4,4),wd);bow.rotation.x=s*PI/2;bow.rotation.y=PI/4;bow.position.z=s*6.1;bow.scale.set(1,1,0.45);ship.add(bow)}
   const rail=new THREE.Mesh(new THREE.BoxGeometry(3.1,0.15,10),M(0xffd54f,0.5));rail.position.y=0.75;ship.add(rail);const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.15,6,8),dk);mast.position.set(0,3.5,0);ship.add(mast);
   const sail=new THREE.Mesh(new THREE.PlaneGeometry(3.4,2.6),new THREE.MeshStandardMaterial({color:0xfafafa,side:THREE.DoubleSide,roughness:0.9}));sail.position.set(0,4,0.1);sail.rotation.y=PI/2;ship.add(sail);
   const flag=new THREE.Mesh(new THREE.PlaneGeometry(1,0.6),new THREE.MeshStandardMaterial({color:0x111111,side:THREE.DoubleSide}));flag.position.set(0,6.3,0.5);flag.rotation.y=PI/2;ship.add(flag);const sk=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,6),M(0xffffff,0.5));sk.position.set(0.02,6.3,0.5);ship.add(sk);
   const seats=[];for(let r=0;r<5;r++)for(const sx of [-0.8,0.8]){const z=-4+r*2;const bn=new THREE.Mesh(new THREE.BoxGeometry(1.2,0.15,0.5),dk);bn.position.set(sx,0.75,z);ship.add(bn);const seat=new THREE.Object3D();seat.position.set(sx,1,z);seat.rotation.y=sx<0?PI/2:-PI/2;ship.add(seat);seats.push(seat);if((r+(sx>0?1:0))%3===0)rider(seat,r*2+(sx>0?1:0))}
   ship.traverse(o=>{if(o.isMesh)o.castShadow=true});{const l=label('LE BATEAU PIRATE','#4e342e','#ffd54f',5,0.8);l.position.set(C.x+6.5,3,C.z+5.2);box(0.12,2.6,0.12,0x5d4037,C.x+6.5,0,C.z+5.1)}
   box(2,0.35,8,0x8d6e63,C.x+2.6,0,C.z,{shadow:false});const PS={piv,seats,ph:0};PARK.pirate=PS;mapLabels.push({n:'Bateau pirate',door:{x:C.x,z:C.z}});
   const act=()=>{if(PS.ph>5)return toast('Le bateau est en mer! Attends le prochain départ.');const free=seats.find(s=>!s.children.length);PS.ph=Math.min(PS.ph,3.5);rideBoard('pirate',free,[C.x+3.6,C.z],()=>-PI/2);toast('À l\'abordage, moussaillon!')};
   const s0={x:C.x+3.6,z:C.z,r:2.2,where:-1,label:'Monter dans le bateau pirate',act};spots.push(s0);queueLine(C.x+3.9,C.z,PI/2,'',s0);seg(-104,-118,-84,-118,3)}
  /* ===== TASSES TOURNANTES ===== */
  {const C={x:-92,z:-50},top=new THREE.Group();top.position.set(C.x,0,C.z);scene.add(top);const pl=new THREE.Mesh(new THREE.CylinderGeometry(6.5,6.5,0.35,40),new THREE.MeshStandardMaterial({map:stripeTex('#ce93d8','#f3e5f5'),roughness:0.5}));pl.position.y=0.18;top.add(pl);
   const tp=new THREE.Mesh(new THREE.SphereGeometry(1.1,16,10,0,PI*2,0,PI/2),M(0xffd54f,0.4));tp.position.y=0.35;top.add(tp);colliders.push({x0:C.x-6,x1:C.x+6,z0:C.z-6,z1:C.z+6,h:0.35});
   const cups=[];for(let k=0;k<5;k++){const a=k/5*PI*2,tt=new THREE.Group();tt.position.set(Math.cos(a)*4,0.35,Math.sin(a)*4);top.add(tt);const cm=M([0xe53935,0x1e88e5,0x43a047,0xfdd835,0x8e24aa][k],0.35);
     const cup=new THREE.Mesh(new THREE.CylinderGeometry(1.1,0.8,1.1,20,1,true),new THREE.MeshStandardMaterial({color:cm.color,roughness:0.35,side:THREE.DoubleSide}));cup.position.y=0.6;tt.add(cup);const bt=new THREE.Mesh(new THREE.CircleGeometry(0.8,20),cm);bt.rotation.x=-PI/2;bt.position.y=0.06;tt.add(bt);
     const hd=new THREE.Mesh(new THREE.TorusGeometry(0.35,0.08,8,16,PI),cm);hd.position.set(1.05,0.6,0);hd.rotation.z=-PI/2;tt.add(hd);const wh=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.25,0.5,10),M(0xffffff,0.4));wh.position.y=0.3;tt.add(wh);
     const seats=[];for(const sa of [0,PI]){const seat=new THREE.Object3D();seat.position.set(Math.cos(sa)*0.55,0.45,Math.sin(sa)*0.55);seat.rotation.y=-sa-PI/2;tt.add(seat);seats.push(seat)}if(k%2)rider(seats[1],k);cups.push({tt,seats,sp:0.8+k*0.3})}
   {const l=label('TASSES TOURNANTES','#8e24aa','#ffffff',5,0.8);l.position.set(C.x-7.5,2.6,C.z+5);box(0.12,2.2,0.12,0x5d4037,C.x-7.5,0,C.z+4.9)}
   const TC={top,cups,ph:0,C};PARK.cups=TC;mapLabels.push({n:'Tasses tournantes',door:C});
   const act=()=>{if(TC.ph>5)return toast('Les tasses tournent! Attends le prochain tour.');let best=null,bd=1e9;cups.forEach(c=>c.seats.forEach(s=>{if(s.children.length)return;s.getWorldPosition(_rv);const d=_rv.distanceTo(player.position);if(d<bd){bd=d;best=s}}));TC.ph=Math.min(TC.ph,3.5);rideBoard('cups',best,[C.x,C.z+7.4],()=>{best.getWorldPosition(_rv);return Math.atan2(_rv.x-C.x,_rv.z-C.z)+PI});toast('Ça va tourner!')};
   const s0={x:C.x,z:C.z+7.2,r:2.2,where:-1,label:'Monter dans une tasse',act};spots.push(s0);queueLine(C.x,C.z+7.5,0,'',s0);seg(-104,-40,-92,-40,3)}
  /* ===== AUTOS TAMPONNEUSES ===== */
  {const C={x:-120,z:-108},AW=14,AD=10;const fl=new THREE.Mesh(new THREE.PlaneGeometry(AW,AD),M(0x90a4ae,0.3,0.7));fl.rotation.x=-PI/2;fl.position.set(C.x,0.05,C.z);scene.add(fl);
   for(const [w,d,x,z] of [[AW+0.6,0.3,0,-AD/2],[AW+0.6,0.3,0,AD/2],[0.3,AD,-AW/2,0],[0.3,AD,AW/2,0]]){if(z===AD/2){box(AW/2-1.5,0.6,0.3,0xfdd835,C.x-AW/4-0.75,0,C.z+z,{col:true});box(AW/2-1.5,0.6,0.3,0xfdd835,C.x+AW/4+0.75,0,C.z+z,{col:true})}else box(w,0.6,d,0xfdd835,C.x+x,0,C.z+z,{col:true})}
   for(const [x,z] of [[-AW/2,-AD/2],[AW/2,-AD/2],[-AW/2,AD/2],[AW/2,AD/2]])box(0.25,4.5,0.25,0x37474f,C.x+x,0,C.z+z,{shadow:false});const rf=new THREE.Mesh(new THREE.BoxGeometry(AW+1,0.3,AD+1),new THREE.MeshStandardMaterial({map:stripeTex('#e53935','#ffffff'),roughness:0.5}));rf.position.set(C.x,4.6,C.z);scene.add(rf);
   {const l=label('AUTOS TAMPONNEUSES','#e53935','#ffffff',6,0.8);l.position.set(C.x,5.2,C.z+AD/2+0.6)}
   const cars=[];for(let k=0;k<6;k++){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(1.3,0.5,1.8),M([0xe53935,0x1e88e5,0x43a047,0xfdd835,0x8e24aa,0xff7043][k],0.3));b.position.y=0.35;g.add(b);const bm=new THREE.Mesh(new THREE.TorusGeometry(0.95,0.12,8,20),M(0x212121,0.6));bm.rotation.x=PI/2;bm.scale.set(0.8,1.05,1);bm.position.y=0.25;g.add(bm);
     const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,3.6,4),M(0x9e9e9e,0.3,0.8));pole.position.set(0,2.2,-0.7);g.add(pole);const seat=new THREE.Object3D();seat.position.set(0,0.55,-0.2);g.add(seat);g.position.set(C.x-5+k*2,0.05,C.z+(k%2?2:-2));g.rotation.y=Math.random()*6;scene.add(g);if(k>0)rider(seat,k);cars.push({g,seat,h:g.rotation.y,v:2,steer:0})}
   const BC={cars,C,AW,AD,rideT:0};PARK.bumper=BC;mapLabels.push({n:'Autos tamponneuses',door:C});
   const act=()=>{BC.rideT=t;cars[0].v=0;rideBoard('bumper',cars[0].seat,[C.x,C.z+AD/2+1.6],()=>cars[0].h);toast('Conduis avec le joystick et fonce dans les autres autos!')};
   const s0={x:C.x,z:C.z+AD/2+1.4,r:2,where:-1,label:'Conduire une auto tamponneuse',act};spots.push(s0);queueLine(C.x,C.z+AD/2+1.5,0,'',s0)}
  /* ===== MANÈGE INTÉRIEUR : MISSION GALACTIQUE ===== */
  {const i=B.length;B.push({n:'Mission Galactique',k:'darkride',big:true});
   placeBld(i,-190,-35,PI/2,22,18,(g,w,d)=>{const P={parent:g};box(w,8,d,0x1a1040,0,0,0,P);box(w+0.4,0.4,d+0.4,0x7c4dff,0,8,0,P);box(3,3.2,0.12,0x111111,0,0,d/2+0.07,P);
     const pl=new THREE.Mesh(new THREE.SphereGeometry(3.4,24,16),M(0xff7043,0.5));pl.position.set(-4,10,0);g.add(pl);const rg=new THREE.Mesh(new THREE.TorusGeometry(5,0.35,8,40),M(0xffd54f,0.4));rg.position.copy(pl.position);rg.rotation.x=1.2;g.add(rg);
     const rk=new THREE.Group();const rb=new THREE.Mesh(new THREE.CylinderGeometry(0.8,0.8,5,16),M(0xeceff1,0.3,0.4));rk.add(rb);const rn=new THREE.Mesh(new THREE.ConeGeometry(0.8,1.6,16),M(0xe53935,0.4));rn.position.y=3.3;rk.add(rn);for(let k=0;k<3;k++){const fn=new THREE.Mesh(new THREE.BoxGeometry(0.1,1.4,1),M(0xe53935,0.4));const a=k/3*PI*2;fn.position.set(Math.cos(a)*0.85,-2,Math.sin(a)*0.85);fn.rotation.y=-a;rk.add(fn)}rk.position.set(6,10.5,2);g.add(rk);
     const l=label('MISSION GALACTIQUE','#1a1040','#00e5ff',11,1.6,g);l.position.set(0,6.2,d/2+0.08);for(let k=0;k<20;k++){const st=new THREE.Mesh(new THREE.SphereGeometry(0.1,6,5),emit(0xffffff));st.position.set(-w/2+Math.random()*w,0.5+Math.random()*7,d/2+0.08);g.add(st)}
     const l2=label('MANÈGE INTÉRIEUR · TIRE SUR LES CIBLES!','#7c4dff','#ffffff',8,0.6,g);l2.position.set(0,4.2,d/2+0.09)});
   const pth=new THREE.Mesh(new THREE.BoxGeometry(17,0.05,4),pm);pth.position.set(-170.5,0.021,-35);scene.add(pth);
   const S=shell(i,40,50,0x0b0820,checker('#120c2a','#0d0820'),6);const {f,spot,npc,anim}=S,ox=S.ox,oz=S.oz;
   const V=(x,z)=>new THREE.Vector3(ox+x,0,oz+z);
   /* parcours en serpentin : 8 rangées + corridor d'hyperespace */
   const tp=[[0,21],[14,21],[17.5,17.5],[14,14],[-10,14],[-13,11],[-10,8],[14,8],[17.5,4.5],[14,1],[-10,1],[-13,-2],[-10,-5],[14,-5],[17.5,-8.5],[14,-12],[-10,-12],[-13,-15],[-10,-18],[14,-18],[17.5,-21],[14,-23.2],[-16,-23.2],[-18.6,-19],[-18.6,16],[-17,20],[-10,21]];
   const tc=new THREE.CatmullRomCurve3(tp.map(([x,z])=>V(x,z)),true,'centripetal'),TL=tc.getLength();
   {const tm=new THREE.Mesh(new THREE.TubeGeometry(tc,900,0.12,6,true),emit(0x00e5ff));tm.position.y=0.05;scene.add(tm)}
   /* murs sombres entre les rangées (les virages passent par les ouvertures) */
   const wc=0x1a1238;for(const [z,x0,x1] of [[17.5,-16,13],[11,-9,20],[4.5,-16,13],[-2,-9,20],[-8.5,-16,13],[-15,-9,20],[-20.6,-16,13]])f(x1-x0,4.5,0.4,wc,(x0+x1)/2,z,0,true);
   f(0.4,4.5,39,wc,-16,-1,0,true);
   for(let k=0;k<220;k++){const st=new THREE.Mesh(new THREE.SphereGeometry(0.04+Math.random()*0.05,5,4),emit([0xffffff,0xb3e5fc,0xfff59d][k%3]));const side=k%2;st.position.set(side?ox+19.8:ox-19.8,0.5+Math.random()*5,oz-24+Math.random()*48);scene.add(st)}
   /* quai + file d'attente */
   f(10,0.3,1.4,0x37474f,0,23,0,false);{const qp=(x0,z0,x1,z1)=>{const L2=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L2/1.2));for(let k=0;k<=n;k++){const u=k/n,m=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.06,1,8),M(0xb0bec5,0.3,0.8));m.position.set(ox+x0+(x1-x0)*u,0.5,oz+z0+(z1-z0)*u);scene.add(m)}const r=new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.05,Math.abs(x1-x0)),0.05,Math.max(0.05,Math.abs(z1-z0))),emit(0x7c4dff));r.position.set(ox+(x0+x1)/2,0.85,oz+(z0+z1)/2);scene.add(r);colliders.push({x0:ox+Math.min(x0,x1)-0.06,x1:ox+Math.max(x0,x1)+0.06,z0:oz+Math.min(z0,z1)-0.06,z1:oz+Math.max(z0,z1)+0.06,h:99})};
     qp(-7,22.6,4.4,22.6);qp(-7,22.6,-7,25);qp(6.4,22.2,6.4,25)}
   {const l=label('FILE D\'ATTENTE → EMBARQUEMENT','#7c4dff','#ffffff',4.4,0.5);l.position.set(ox,2.6,oz+24.8);l.rotation.y=PI}
   /* décors par rangée */
   const spin=[],ast=[],robots=[],aliens=[],crystals=[],lava=[],rings=[],targets=[];
   const tgt=(obj,pts,pos)=>{const ring=new THREE.Mesh(new THREE.TorusGeometry(0.38,0.08,8,20),emit(0xffeb3b));ring.position.copy(pos);scene.add(ring);targets.push({obj,ring,pts,hit:0})};
   /* rangée 1 (z 21) : planètes */
   for(const [x,y,z,r,c] of [[4,3.4,18.6,1.2,0xff7043],[10,2.4,18.4,0.8,0x4fc3f7],[-12,3.6,24.2,0.9,0x9ccc65],[12,4,24.5,1,0xba68c8]]){const p=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0.35}));p.position.set(ox+x,y,oz+z);scene.add(p);spin.push(p);tgt(p,100,p.position.clone().add(new THREE.Vector3(0,0,z>21?-r-0.3:r+0.3)))}
   /* rangée 2 (z 14) : astéroïdes */
   for(let k=0;k<10;k++){const a=new THREE.Mesh(blob(0.4+Math.random()*0.5),M(0x8d6e63,0.9));a.position.set(ox-8+k*2.4,1.4+Math.random()*2.6,oz+(k%2?16.6:11.6));scene.add(a);ast.push(a);if(k%2===0)tgt(a,100,a.position.clone().add(new THREE.Vector3(0,0,k%2?-0.8:0.8)))}
   /* rangée 3 (z 8) : usine à robots */
   for(let k=0;k<6;k++){const g=new THREE.Group();const bd=new THREE.Mesh(new THREE.BoxGeometry(0.9,1.1,0.6),M(0x90a4ae,0.3,0.7));bd.position.y=1.3;g.add(bd);const hd=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.5,0.5),M(0xb0bec5,0.3,0.7));hd.position.y=2.15;g.add(hd);for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.08,6,5),emit(0xff1744));e.position.set(s*0.14,2.2,0.26);g.add(e)}
     const arms=[];for(const s of [-1,1]){const a=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.8,0.18),M(0x78909c,0.3,0.7));a.position.set(s*0.6,1.3,0);g.add(a);arms.push(a)}const zz=k%2?10.2:5.6;g.position.set(ox-6+k*3.6,0,oz+zz);g.rotation.y=k%2?PI:0;scene.add(g);robots.push({g,arms});tgt(g,150,g.position.clone().add(new THREE.Vector3(0,2.15,k%2?-0.5:0.5)))}
   f(26,0.5,0.6,0x37474f,2,10.4,0,false);
   /* rangée 4 (z 1) : planète extraterrestre */
   for(let k=0;k<6;k++){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.SphereGeometry(0.45,14,10),new THREE.MeshStandardMaterial({color:0x76ff03,emissive:0x33691e,emissiveIntensity:0.6}));b.position.y=1.2;g.add(b);const ey=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),M(0xffffff,0.3));ey.position.set(0,1.35,0.42);g.add(ey);const pu=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,6),M(0x111111,0.3));pu.position.set(0,1.35,0.56);g.add(pu);
     const an=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.5,4),M(0x76ff03,0.5));an.position.y=1.8;g.add(an);const ab=new THREE.Mesh(new THREE.SphereGeometry(0.08,6,5),emit(0xffeb3b));ab.position.y=2.05;g.add(ab);const zz=k%2?3.4:-1.2;g.position.set(ox-7+k*3.8,0,oz+zz);g.rotation.y=k%2?PI:0;scene.add(g);aliens.push(g);tgt(g,200,g.position.clone().add(new THREE.Vector3(0,1.25,k%2?-0.6:0.6)))}
   for(let k=0;k<8;k++){const sh=new THREE.Mesh(new THREE.SphereGeometry(0.6,14,8,0,PI*2,0,PI/2),new THREE.MeshStandardMaterial({color:0xe040fb,emissive:0xaa00ff,emissiveIntensity:0.7}));const zz=k%2?3.8:-1.6,x=-9+k*3.1;sh.position.set(ox+x,1+(k%3)*0.3,oz+zz);scene.add(sh);f(0.15,1+(k%3)*0.3,0.15,0xfff59d,x,zz,0,false)}
   /* rangée 5 (z -5) : volcans de lave */
   for(let k=0;k<5;k++){const x=-8+k*5,zz=k%2?-2.9:-7.3;const v=new THREE.Mesh(new THREE.ConeGeometry(1.2,2.2,10),M(0x4e342e,0.9));v.position.set(ox+x,1.1,oz+zz);scene.add(v);const lv=new THREE.Mesh(new THREE.SphereGeometry(0.45,12,8),emit(0xff3d00));lv.position.set(ox+x,2.3,oz+zz);scene.add(lv);lava.push(lv);tgt(lv,150,lv.position.clone().add(new THREE.Vector3(0,0.5,0)))}
   /* rangée 6 (z -12) : planète de glace */
   for(let k=0;k<7;k++){const x=-8+k*3.6,zz=k%2?-9.6:-14.4;const c=new THREE.Mesh(new THREE.OctahedronGeometry(0.7),new THREE.MeshStandardMaterial({color:0x80deea,emissive:0x00acc1,emissiveIntensity:0.5,roughness:0.1}));c.scale.y=1.8;c.position.set(ox+x,1.3,oz+zz);scene.add(c);crystals.push(c);if(k%2===0)tgt(c,150,c.position.clone().add(new THREE.Vector3(0,0.6,zz>-12?-0.7:0.7)))}
   /* rangée 7 (z -18) : le Capitaine Nébulor */
   const mkBoss=(x,z,ry)=>{const boss=new THREE.Group();const bh=new THREE.Mesh(new THREE.BoxGeometry(3,2.4,0.8),M(0x4527a0,0.3,0.6));bh.position.y=2.6;boss.add(bh);const be=[];for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.35,12,10),emit(0xff1744));e.position.set(s*0.7,2.9,0.45);boss.add(e);be.push(e)}const mo=new THREE.Mesh(new THREE.BoxGeometry(1.6,0.2,0.1),emit(0x00e5ff));mo.position.set(0,2,0.42);boss.add(mo);for(const s of [-1,1]){const h=new THREE.Mesh(new THREE.ConeGeometry(0.25,1,8),M(0xffd54f,0.4));h.position.set(s*1.2,4.2,0);h.rotation.z=-s*0.4;boss.add(h)}
     boss.position.set(ox+x,0,oz+z);boss.rotation.y=ry;scene.add(boss);const l=label('CAPITAINE NÉBULOR','#4527a0','#ffeb3b',3.4,0.45,boss);l.position.set(0,1.2,0.42);tgt(boss,500,boss.position.clone().add(new THREE.Vector3(0,2.9,ry?-0.6:0.6)));return be};
   const be=[...mkBoss(2,-20.2,0),...mkBoss(-4,-15.6,PI),...mkBoss(9,-15.6,PI)];
   /* corridor d'hyperespace */
   for(let k=0;k<14;k++){const r=new THREE.Mesh(new THREE.TorusGeometry(2.1,0.08,6,30),emit([0x00e5ff,0xff4081,0x76ff03][k%3]));r.position.set(ox-18.6,2,oz-17+k*2.6);scene.add(r);rings.push(r)}
   /* véhicules */
   const cars=[];for(let k=0;k<3;k++){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.CylinderGeometry(0.9,1,0.7,16),M([0x7c4dff,0x00bcd4,0xff4081][k],0.3,0.5));b.position.y=0.45;g.add(b);
     const gun=new THREE.Group();gun.position.set(0.45,1.05,0.3);g.add(gun);const gm=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.08,0.7,8),emit(0x76ff03));gm.rotation.x=PI/2;gm.position.z=0.3;gun.add(gm);const seat=new THREE.Object3D();seat.position.set(0,0.8,-0.1);g.add(seat);g.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(g);if(k)rider(seat,k+5);cars.push({g,seat,gun})}
   const DR={cars,tc,TL,s:0,state:'dwell',dw:4,score:0,targets,laser:null,aimY:0,aimP:0.08,lastCam:null};PARK.dark=DR;
   const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,1,6),new THREE.MeshBasicMaterial({color:0x76ff03}));beam.visible=false;scene.add(beam);
   const trackYaw=()=>{const u=((DR.s%TL)+TL)%TL/TL,tg=tc.getTangentAt(u);return Math.atan2(tg.x,tg.z)};
   const aimDir=()=>{const y=trackYaw()+DR.aimY,p=DR.aimP;return new THREE.Vector3(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p))};
   const placeCars=()=>cars.forEach((c,k)=>{const u=(((DR.s-k*4)%TL)+TL)%TL/TL,p=tc.getPointAt(u),tg=tc.getTangentAt(u);c.g.position.set(p.x,0,p.z);c.g.rotation.y=Math.atan2(tg.x,tg.z);if(k===0)c.gun.rotation.set(-DR.aimP,DR.aimY,0)});placeCars();
   const shoot=()=>{const o=camera.position.clone(),d=new THREE.Vector3();camera.getWorldDirection(d);let best=null,bt=99;
     for(const T2 of targets){if(T2.hit>t)continue;const v=T2.ring.position.clone().sub(o),along=v.dot(d);if(along<0.5||along>30)continue;const perp=v.clone().addScaledVector(d,-along).length();if(perp<1.1+along*0.045&&along<bt){bt=along;best=T2}}
     const gp=new THREE.Vector3();cars[0].gun.children[0].getWorldPosition(gp);const end=best?best.ring.position.clone():o.clone().addScaledVector(d,20);tone(1400,0.08,0,'square',0.05);tone(700,0.1,0.05,'square',0.04);
     beam.position.copy(gp).add(end).multiplyScalar(0.5);beam.scale.y=gp.distanceTo(end);beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(gp).normalize());beam.visible=true;DR.laser=t+0.15;
     if(best){best.hit=t+10;DR.score+=best.pts;best.ring.material=emit(0xff1744);best.obj.userData.spinT=t;tone(500,0.2,0.1,'sawtooth',0.06);toast('Touché! +'+best.pts+' · Score : '+DR.score)}};
   anim(dt=>{spin.forEach((p,k)=>p.rotation.y+=dt*(0.3+k*0.1));ast.forEach((a,k)=>{a.rotation.x+=dt*0.4;a.rotation.y+=dt*0.3});robots.forEach((r,k)=>{r.arms[0].rotation.x=Math.sin(t*3+k)*0.8;r.arms[1].rotation.x=-Math.sin(t*3+k)*0.8});
     aliens.forEach((a,k)=>{a.position.y=Math.abs(Math.sin(t*2+k))*0.6});be.forEach(e=>e.material.emissiveIntensity=0.6+Math.abs(Math.sin(t*4)));lava.forEach((l,k)=>{l.position.y=2.3+Math.abs(Math.sin(t*1.5+k))*0.8});crystals.forEach((c,k)=>c.rotation.y+=dt*0.5);rings.forEach((r,k)=>{r.material.emissiveIntensity=0.5+Math.abs(Math.sin(t*6-k*0.6))});
     targets.forEach(T2=>{T2.ring.rotation.y+=dt*2;T2.ring.scale.setScalar(T2.hit>t?0.6:1+Math.sin(t*5)*0.1);if(T2.hit<=t&&T2.ring.material.emissive.getHex()!==0xffeb3b)T2.ring.material=emit(0xffeb3b);if(T2.obj.userData.spinT&&t-T2.obj.userData.spinT<0.8)T2.obj.rotation.z=Math.sin((t-T2.obj.userData.spinT)*25)*0.3;else T2.obj.rotation.z=0});
     if(DR.laser&&t>DR.laser){beam.visible=false;DR.laser=null}
     const on=RIDE&&RIDE.kind==='dark';
     if(on){if(DR.lastCam!==null){const dd=angDiff(DR.lastCam,camYaw);DR.aimY-=dd}DR.aimY+=-JOYX*1.7*dt;DR.aimP=Math.max(-0.35,Math.min(0.7,DR.aimP-JOYY*1.1*dt));DR.aimY=Math.max(-1.5,Math.min(1.5,DR.aimY));camYaw=trackYaw()+DR.aimY;DR.lastCam=camYaw}else{DR.lastCam=null;DR.aimY=0;DR.aimP=0.08}
     if(DR.state==='dwell'){if(on){DR.dw-=dt;if(DR.dw<=0){DR.state='run';DR.lap=DR.s;toast('Décollage! Vise avec le joystick ou en glissant le doigt.')}}}else{const rem=DR.lap+TL-DR.s;DR.s+=Math.min(2.4,0.4+rem*0.5)*dt;
       if(rem<=0.02){DR.s=((DR.lap+TL)%TL+TL)%TL;DR.state='dwell';DR.dw=5;if(on){const sc=DR.score,rank=sc>=6000?'Commandant de la galaxie':sc>=3500?'Pilote d\'élite':sc>=1500?'Cadet de l\'espace':'Recrue';rideEnd('Mission terminée! Score : '+sc+' · Rang : '+rank)}}}
     placeCars();if(on){RIDE.score=DR.score;const A=player.userData.arms;A[1].rotation.x=-1.4-DR.aimP;A[1].rotation.z=-DR.aimY*0.5}});
   const act=()=>{if(DR.state!=='dwell')return toast('Le vaisseau est parti! Attends le prochain au quai.');if(RIDE)return;DR.score=0;DR.dw=2.5;DR.aimY=0;DR.aimP=0.08;
     rideBoard('dark',cars[0].seat,[ox,oz+23.6],null);RIDE.shoot=shoot;RIDE.score=0;RIDE.camFn=()=>{const c=cars[0].g.position,d=aimDir(),fl=new THREE.Vector3(d.x,0,d.z).normalize();return {p:c.clone().add(new THREE.Vector3(0,2.9,0)).addScaledVector(fl,-3.1),l:c.clone().add(new THREE.Vector3(0,1.9,0)).addScaledVector(d,12)}};toast('Mission Galactique! Vise avec le joystick, puis appuie sur TIRER.')};
   spot(0,23.6,'Embarquer : Mission Galactique',act,1.6);spot(5.4,22.4,'Embarquer : Mission Galactique',act,1.2);
   insideAnims[i].forEach(fn=>fn(0.016));mapLabels.push({n:'Mission Galactique',door:{x:-180,z:-35}})}
  curWhere=cw}
function updateFantasia2(dt){const P=player.position;const near=inside<0&&P.x<-60&&P.x>-230&&P.z<10&&P.z>-170;
  const PS=PARK.pirate;if(PS&&(near||RIDE&&RIDE.kind==='pirate')){PS.ph+=dt;if(PS.ph>30)PS.ph=0;const p=PS.ph,amp=p<6?0:p<16?(p-6)/10*1.05:p<20?1.05:p<28?(28-p)/8*1.05:0;PS.piv.rotation.x=amp*Math.sin((p-6)*1.25);if(RIDE&&RIDE.kind==='pirate'){if(amp>0.9&&Math.abs(PS.piv.rotation.x)>0.95&&!PS.sc){PS.sc=1;scream()}if(Math.abs(PS.piv.rotation.x)<0.3)PS.sc=0;if(p>28.5)rideEnd('Terre en vue! Quel voyage, matelot!')}}
  const TC=PARK.cups;if(TC&&(near||RIDE&&RIDE.kind==='cups')){TC.ph+=dt;if(TC.ph>28)TC.ph=0;const p=TC.ph,f=p<5?0:p<8?(p-5)/3:p<23?1:p<26?(26-p)/3:0;TC.top.rotation.y+=dt*0.5*f;TC.cups.forEach(c=>c.tt.rotation.y+=dt*c.sp*2.2*f);if(RIDE&&RIDE.kind==='cups'&&p>26.5)rideEnd('Ouf! La tête me tourne!')}
  const BC=PARK.bumper;if(BC&&(near||RIDE&&RIDE.kind==='bumper')){const C=BC.C,hx=BC.AW/2-1,hz=BC.AD/2-1;BC.cars.forEach((c,k)=>{if(k===0&&RIDE&&RIDE.kind==='bumper'){const thr=-JOYY;c.v+=(thr*4.5-c.v)*Math.min(1,dt*2.5);c.h-=JOYX*2.4*dt*(c.v<-0.2?-1:1)}else{c.steer+=(Math.random()-0.5)*dt*3;c.steer=Math.max(-1.2,Math.min(1.2,c.steer));c.h+=c.steer*dt;c.v+=(2.6-c.v)*dt}
      let x=c.g.position.x+Math.sin(c.h)*c.v*dt,z=c.g.position.z+Math.cos(c.h)*c.v*dt;if(x<C.x-hx||x>C.x+hx){c.h=-c.h;x=Math.max(C.x-hx,Math.min(C.x+hx,x));c.v=0.5}if(z<C.z-hz||z>C.z+hz){c.h=PI-c.h;z=Math.max(C.z-hz,Math.min(C.z+hz,z));c.v=0.5}
      for(const o of BC.cars){if(o===c)continue;const dx=x-o.g.position.x,dz=z-o.g.position.z,d=Math.hypot(dx,dz);if(d<1.7&&d>0.01){x+=dx/d*(1.7-d)/2;z+=dz/d*(1.7-d)/2;if(Math.abs(c.v)>1.2){c.v=k===0&&RIDE&&RIDE.kind==='bumper'?-c.v*0.4:0.3;if(!(k===0&&RIDE&&RIDE.kind==='bumper'))c.h+=PI*0.6;o.v=Math.max(o.v,2);if(k===0&&RIDE&&RIDE.kind==='bumper'){noise(0.25,160,0.4);shake=0.25;toast(['BOUM!','PAF!','BANG!','Bing!'][Math.floor(Math.random()*4)])}}}}
      c.g.position.x=x;c.g.position.z=z;c.g.rotation.y=c.h});if(RIDE&&RIDE.kind==='bumper'&&t-BC.rideT>30)rideEnd('Fin du tour! Bonne conduite!')}
}

function buildOuest(){
  const cw=curWhere;curWhere=-1;
  const i0=B.length;B.push({n:'Discothèque Le Néon',k:'disco'},{n:'École Saint-Joseph',k:'ecole'},{n:'Maison de la ferme',k:'ferme'});const [ID,IS,IF]=[i0,i0+1,i0+2];
  /* route de campagne */
  const am=TM(T.asphalt(),'asph2',{roughness:0.95});am.map=am.map.clone();am.map.repeat.set(40,2);am.map.needsUpdate=true;
  const rd=new THREE.Mesh(new THREE.PlaneGeometry(205,7.5),am);rd.rotation.x=-PI/2;rd.position.set(-176,0.02,0);rd.receiveShadow=true;scene.add(rd);
  for(let x=-80;x>-274;x-=8)box(2.6,0.01,0.2,0xf2cc3a,x,0.03,0,{shadow:false});
  {const l=label('FERME ← 2 km · ÉCOLE','#2e7d32','#ffffff',5,0.8);l.position.set(-74,2.6,-6.5);l.rotation.y=PI/2;box(0.12,2.2,0.12,0x5d4037,-74,0,-7.6);box(0.12,2.2,0.12,0x5d4037,-74,0,-5.4)}
  fenceLine(-140,-4.6,-266,-4.6,0x8d6e4a);fenceLine(-140,4.6,-266,4.6,0x8d6e4a);
  for(let k=0;k<34;k++){const x=-118-k*4.6-Math.random()*2,z=(k%2?1:-1)*(10+Math.random()*30);if(x<-262||(z<0&&x>-216))continue;const tr=new THREE.Mesh(blob(1.4+Math.random()*0.6),M([0x3f7a33,0x4f8a3a,0x2f6a2b][k%3],0.9));tr.position.set(x,3+Math.random(),z);tr.castShadow=true;scene.add(tr);box(0.35,2.6,0.35,0x5a3e2b,x,0,z,{col:true,shadow:false})}
  /* discothèque */
  placeBld(ID,52,15,PI,14,10,(g,w,d)=>{const P={parent:g};box(w,5.5,d,0x1a1426,0,0,0,P);box(w+0.4,0.4,d+0.4,0xff00aa,0,5.5,0,P);box(2.2,3,0.1,0x111111,0,0,d/2+0.06,P);
    const l=label('LE NÉON','#120018','#ff4fd8',6,1.3,g);l.position.set(0,4.1,d/2+0.08);l.material.emissiveIntensity=1.2;
    for(const [x,c] of [[-5,0x00e5ff],[-3.2,0xff4081],[3.2,0xffeb3b],[5,0x76ff03]]){const st=new THREE.Mesh(new THREE.BoxGeometry(0.15,3.6,0.1),emit(c));st.position.set(x,2.2,d/2+0.06);g.add(st)}
    for(const x of [-1.6,1.6]){const ro=box(0.08,1,0.08,0xd4af37,x,0,d/2+1.3,P)}const rope=box(3.2,0.06,0.06,0xc62828,0,0.85,d/2+1.3,P)});
  {const S=shell(ID,22,18,0x14101e,checker('#1d1530','#120c20'),4);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
    const tiles=[];for(let a=0;a<6;a++)for(let c=0;c<6;c++){const m=new THREE.MeshStandardMaterial({color:0x111111,emissive:0xff00aa,emissiveIntensity:1});const tl=new THREE.Mesh(new THREE.BoxGeometry(1.15,0.05,1.15),m);tl.position.set(ox-3+a*1.2+0.6-0.6,0.03,oz-3+c*1.2);scene.add(tl);tiles.push({m,a,c})}
    anim(()=>tiles.forEach(T2=>T2.m.emissive.setHSL(((T2.a+T2.c)*0.08+t*0.35)%1,1,(Math.sin(t*4+T2.a*1.3+T2.c)>0.2?0.45:0.12))));
    const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(0.55,1),new THREE.MeshStandardMaterial({color:0xffffff,metalness:1,roughness:0.15,flatShading:true}));ball.position.set(ox,3.3,oz);scene.add(ball);f(0.03,0.4,0.03,0xaaaaaa,0,0,3.8,false);anim(()=>ball.rotation.y+=0.02);
    const beams=[];for(const [x,z,c] of [[-9,-7,0xff00ff],[9,-7,0x00ffff],[-9,7,0xffff00],[9,7,0x00ff66]]){const bm=new THREE.Mesh(new THREE.ConeGeometry(1.2,7,16,1,true),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0.18,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));bm.geometry.translate(0,-3.5,0);const piv=new THREE.Group();piv.position.set(ox+x,3.9,oz+z);piv.add(bm);scene.add(piv);beams.push(piv)}
    anim(()=>beams.forEach((b,k)=>{b.rotation.x=Math.sin(t*0.9+k)*0.6;b.rotation.z=Math.cos(t*0.7+k*1.7)*0.6}));
    f(6,1.1,1.4,0x222222,0,-7.4);f(6.2,0.08,1.6,0xff00aa,0,-7.4,1.1,false);for(const x of [-1.2,1.2]){const tt=new THREE.Mesh(gc('ttd',()=>new THREE.CylinderGeometry(0.4,0.4,0.05,24)),M(0x111111,0.3));tt.position.set(ox+x,1.16,oz-7.4);scene.add(tt);anim(()=>tt.rotation.y+=0.1)}
    for(const x of [-3.6,3.6]){f(1,2.6,1,0x111111,x,-7.8);const sp=new THREE.Mesh(gc('spkb',()=>new THREE.CylinderGeometry(0.35,0.35,0.05,20).rotateX(PI/2)),M(0x333333,0.4));sp.position.set(ox+x,1.6,oz-7.28);scene.add(sp);anim(()=>sp.scale.setScalar(1+Math.max(0,Math.sin(t*12))*0.08))}
    {const dj=npc(0,-8.3,0,{top:'t'},false,0x111111,0x111111);anim(()=>{dj.userData.arms[1].rotation.x=-1.2+Math.sin(t*6)*0.2;dj.userData.arms[0].rotation.x=-1.0;dj.rotation.y=Math.sin(t*2)*0.2})}
    spot(0,-5.8,'Demander une chanson au DJ',()=>songMenu('disco'),1.4);
    spot(0,0,'Danser sur la piste',danceMenu,2.5);
    const dancers=[[-2.2,-1.5],[1.8,-2],[-1.2,1.6],[2.4,1.2],[0.3,-0.4],[-2.8,0.4],[1,2.6]];
    dancers.forEach(([x,z],k)=>{const p=npc(x,z,Math.random()*6,{top:['tank','t','dress','jacket','long'][k%5]},k%2===0,[0xff4081,0x00e5ff,0xffeb3b,0x76ff03,0xaa00ff,0xffffff,0xff6d00][k],0x111111);const ph=k*1.3;anim(()=>{const q=Math.sin(t*7+ph);p.position.y=Math.abs(q)*0.08;p.rotation.y+=0.01*(k%2?1:-1);p.userData.arms[0].rotation.set(-1.5-q*0.8,0,-0.3);p.userData.arms[1].rotation.set(-0.6+q*0.8,0,0.3);p.userData.legs[0].rotation.x=q*0.25;p.userData.legs[1].rotation.x=-q*0.25})});
    f(1.2,1.1,7,0x2a0a3a,8.6,-1);f(1.4,0.08,7.2,0x00e5ff,8.6,-1,1.1,false);npc(9.9,-1,-PI/2,{top:'t'},true,0x111111,0x111111);spot(7.4,-1,'Commander au bar',()=>openMenu('bar'),1.4);
    for(const z of [-3,-1,1]){const st=new THREE.Mesh(gc('stoolD',()=>new THREE.CylinderGeometry(0.22,0.2,0.75,12)),M(0xff00aa,0.4));st.position.set(ox+7.5,0.375,oz+z);scene.add(st)}
    for(const z of [-5,-1,3]){f(1,0.45,3,0x4a148c,-10,z);f(0.4,1,3,0x4a148c,-10.6,z);seat(-9.8,z,PI/2,0.45,[-8.8,z])}
    for(const z of [-5.6,3.6]){const p=npc(-9.8,z,PI/2,{},z>0,0x26a69a,0x1b1b1b);p.position.y=0.45-0.8*p.userData.hs;p.userData.legs.forEach(l=>l.rotation.x=-PI/2)}
    anim(()=>{if(inside===ID&&t>songEnd+0.8)playSong(Math.floor(Math.random()*SONGS.disco.length),'disco')});}
  /* école + cour de récré */
  placeBld(IS,-100,20,PI,18,12,(g,w,d)=>{const P={parent:g};box(w,6,d,0,0,0,0,{...P,mat:TM(T.brick(0xb5651d),'bkecole'),ts:2});box(w+0.4,0.4,d+0.4,0xf5f5f5,0,6,0,P);box(2.4,3,0.12,0x1565c0,0,0,d/2+0.06,P);
    for(const x of [-6.5,-3.5,3.5,6.5])for(const y of [1.5,4.2]){const wn=makeWindow(1.8,1.6,null);wn.position.set(x,y,d/2+0.01);g.add(wn)}
    const l=label('ÉCOLE SAINT-JOSEPH','#1565c0','#ffffff',7,1,g);l.position.set(0,4.9,d/2+0.06);const fl=box(0.08,7,0.08,0xbdbdbd,w/2+1,0,d/2+1,P);const fg=new THREE.Mesh(new THREE.PlaneGeometry(1.4,0.9),M(0x1565c0,0.8));fg.position.set(w/2+1.7,6.3,d/2+1);fg.material.side=THREE.DoubleSide;g.add(fg)});
  {const S=shell(IS,22,16,0xfff8e1,TM(T.wood(0xc8a070),'ecolef',{roughness:0.55}),3.4);const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
    f(8,1.8,0.08,0x1b5e20,0,-7.85,0.9,false);f(8.3,0.1,0.25,0x8d6e63,0,-7.75,0.85,false);makeBoard(ox,1.8,oz-7.8);
    spot(0,-6.3,'Écrire au tableau',boardPanel,1.5);
    f(2.4,0.8,1.1,0x6d4c41,-6,-5.6);npc(-6,-6.6,0,{top:'jacket'},true,0x7b1fa2);
    for(let r=0;r<3;r++)for(let c=0;c<4;c++){const x=-4.5+c*3,z=-2.5+r*2.6;f(1.1,0.72,0.7,0xd7b98e,x,z);f(0.45,0.45,0.45,0x1565c0,x,z+0.75,0,false);if((r===2&&c===1)||(r===1&&c===3)){seat(x,z+0.75,PI,0.45,[x,z+1.6],'S\'asseoir à un pupitre');continue}
      {const k=r*4+c,st=person([0xe53935,0x43a047,0x1e88e5,0xfdd835,0x8e24aa,0xff7043,0x00897b,0xf06292][k%8],[0x1f3a5f,0x5b7fa6,0x2c3e50,0x5d4037][k%4],SKINS[(k*2+1)%5],[0x3b2a1a,0x111111,0x8a5a2b,0xc9a55a,0x6b4423][k%5],k%2===0,{plain:true,h:0.82,style:k%2===0?['pony','long','bun','pigtails'][k%4]:['short','buzz','curly','sidepart'][k%4],top:['t','hoodie','long','t'][k%4]});st.position.set(ox+x,0.45-0.8*0.82,oz+z+0.75);st.rotation.y=PI;st.userData.legs.forEach(l=>l.rotation.x=-PI/2);st.userData.arms.forEach(a=>a.rotation.x=-0.9);const ph=k*0.7;anim(()=>{st.userData.arms[1].rotation.x=-0.9+Math.max(0,Math.sin(t*0.6+ph)-0.7)*-4})}}
    for(let k=0;k<10;k++)f(0.8,2,0.5,[0xe53935,0x1e88e5,0xfdd835,0x43a047][k%4],-9+k*0.85,7.4);
    f(0.4,2.2,4,0x8d6e63,10.6,-2);for(let k=0;k<14;k++)f(0.25,0.4,0.15,[0xc0392b,0x2980b9,0xf1c40f,0x27ae60][k%4],10.35,-3.6+(k%7)*0.45,0.3+Math.floor(k/7)*0.9,false,{shadow:false});
    spot(9.4,-2,'Lire un livre de la classe',()=>{hold('book');toast('Les Belles Histoires…')},1.3);
    {const cl=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.4,0.05,24).rotateX(PI/2),M(0xffffff,0.4));cl.position.set(ox+6,2.8,oz-7.9);scene.add(cl)}
    spot(6,-6.6,'Sonner la cloche',()=>{[880,660,880,660].forEach((n,k)=>tone(n,0.5,k*0.25,'triangle',0.08));toast('Dring! C\'est la récré!')},1.3);
    {const p=npc(7,4,-PI/2,{top:'long'},false,0x37474f);anim(()=>{p.userData.arms[1].rotation.x=-0.4+Math.sin(t)*0.2})}}
  /* cour de récré (à l'ouest de l'école) */
  {const X=-122,Z=20;box(18,0.03,20,0,X,0,Z,{mat:TM(T.asphalt(),'asph'),ts:4,shadow:false});
   fenceLine(X-9,Z-10,X-9,Z+10,0x9e9e9e);fenceLine(X-9,Z+10,X+9,Z+10,0x9e9e9e);fenceLine(X+9,Z+10,X+9,Z+2,0x9e9e9e);fenceLine(X-9,Z-10,X-2,Z-10,0x9e9e9e);
   {const l=label('COUR DE RÉCRÉ','#e65100','#ffffff',3.6,0.7);l.position.set(X+3,2.4,Z-10.2);l.rotation.y=PI;box(0.1,2,0.1,0x5d4037,X+1.4,0,Z-10.2);box(0.1,2,0.1,0x5d4037,X+4.6,0,Z-10.2)}
   const sx=X-5,sz=Z+6;for(const s of [-1,1]){box(0.12,2.8,0.12,0x1e88e5,sx+s*2,0,sz-0.6);box(0.12,2.8,0.12,0x1e88e5,sx+s*2,0,sz+0.6)}box(4.2,0.12,0.12,0x1e88e5,sx,2.75,sz);
   for(const dx of [-1,1]){const sw=new THREE.Group();sw.position.set(sx+dx,2.75,sz);const seatM=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.06,0.3),M(0xfdd835,0.5));seatM.position.y=-2.1;sw.add(seatM);for(const s of [-1,1]){const ch=new THREE.Mesh(new THREE.CylinderGeometry(0.01,0.01,2.1,4),chrome);ch.position.set(s*0.27,-1.05,0);sw.add(ch)}scene.add(sw);parkFx.swings.push(sw);
     spots.push({x:sx+dx,z:sz-1.2,r:0.9,where:-1,label:'Se balancer',act:()=>{setPose('sit',sx+dx,sz,0,'swing',[sx+dx,sz-1.6],0.65);pose.sw=sw}})}
   const lx=X+5,lz=Z+1;box(1.4,2,1.4,0xe53935,lx,0,lz,{col:true});const sl=box(0.9,0.1,4,0xfdd835,lx,1,lz+2.6);sl.rotation.x=0.5;for(const s of [-1,1])box(0.06,2,0.06,0x9e9e9e,lx+s*0.5,0,lz-0.9);
   spots.push({x:lx,z:lz-1.4,r:1.1,where:-1,label:'Glisser',act:()=>{player.position.set(lx,0,lz-1.1);face=0;startEmote('slide');slideP={x:lx,z:lz}}});
   /* marelle */
   const hx0=X-5,hz0=Z-7,cells=[[0,0],[0,1],[-0.5,2],[0.5,2],[0,3],[-0.5,4],[0.5,4],[0,5]];cells.forEach(([a,c],k)=>{box(0.9,0.01,0.9,0xffffff,hx0+a*1.0,0.035,hz0+c*1.0,{shadow:false});box(0.8,0.012,0.8,[0xef5350,0x42a5f5,0x66bb6a,0xffca28][k%4],hx0+a*1.0,0.037,hz0+c*1.0,{shadow:false})});
   hopP={x:hx0,z:hz0,cells};spots.push({x:hx0,z:hz0-1.2,r:1,where:-1,label:'Jouer à la marelle',act:()=>{if(driving||pose)return;endEmote();hopT=t;player.position.set(hx0,0,hz0-0.8);face=0;toast('Saute de case en case!')}});
   /* ballon-poire */
   const tx=X+3,tz=Z-4;tether.cx=tx;tether.cz=tz;box(0.1,3,0.1,0xbdbdbd,tx,0,tz,{col:true});
   tether.ball=new THREE.Mesh(new THREE.SphereGeometry(0.16,14,10),M(0xfdd835,0.5));scene.add(tether.ball);tether.rope=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,1,4),M(0xffffff,0.6));scene.add(tether.rope);
   spots.push({x:tx,z:tz+1.4,r:1.6,where:-1,label:'Frapper le ballon-poire',act:()=>{punchT=t;const bp=tether.ball.position,dx=bp.x-player.position.x,dz=bp.z-player.position.z;if(Math.hypot(dx,dz)>2.2)return toast('Approche-toi du ballon!');const rx=bp.x-tether.cx,rz=bp.z-tether.cz,cr=Math.sin(face)*rz-Math.cos(face)*rx;tether.va+=(cr>=0?-1:1)*4.2;tether.va=Math.max(-14,Math.min(14,tether.va));noise(0.08,450,0.5)}});
   /* buts de soccer + ballon */
   for(const s of [-1,1]){const gx=X+s*0.0,gz=Z+(s<0?-1:9.3);}
   box(3,0.08,0.08,0xffffff,X+4,2,Z+9.3);box(0.08,2,0.08,0xffffff,X+2.5,0,Z+9.3);box(0.08,2,0.08,0xffffff,X+5.5,0,Z+9.3);
   addLoose('soccer',X+4,Z+6);addLoose('soccer',X-2,Z);
   for(const z of [Z-2,Z+2]){box(1.8,0.45,0.5,0x6d4c41,X-8.2,0,z,{col:true})}
   {const sv=person(0x2e7d32,0x34495e,SKINS[2],0x3b2a1a,true,{top:'jacket'});sv.position.set(X-7,0,Z-3);sv.rotation.y=PI/2;npcs.push({g:sv,mode:'idle',home:[X-7,Z-3,PI/2,0],ph:1})}
   {let ki=0;const SH=[0xef5350,0x42a5f5,0x66bb6a,0xffca28,0xab47bc,0xff7043,0x26c6da,0xec407a],PA=[0x1e3a5f,0x5d4037,0x37474f,0x8e24aa,0x2e7d32],HA=[0x3b2a1a,0x111111,0x8a5a2b,0xd4a24c,0x5a3825];
    const kid=(o={})=>{const fem=ki%2===1,g=person(SH[ki%8],PA[ki%5],SKINS[ki%5],HA[(ki*3)%5],fem,{build:'thin',h:0.56+(ki%3)*0.04,top:fem?'t':(ki%3?'t':'hoodie')});ki++;const K={g,off:new THREE.Vector3(),ph:ki*1.7,...o};KIDS.push(K);return K};
    for(let k=0;k<5;k++)kid({kind:'tag',cx:X-0.5,cz:Z+1.5,r:2.2+(k%2)*0.6,a:k*1.25,sp:1.15+k*0.06});
    {const b=new THREE.Mesh(new THREE.SphereGeometry(0.11,12,8),M(0xffffff,0.5));scene.add(b);const a=kid({kind:'kick',x0:X+2.6,x1:X+5.6,z:Z+6.2,zb:Z+6.2,ball:b,side:0}),c=kid({kind:'kick',x0:X+2.6,x1:X+5.6,z:Z+6.2,ball:b,side:1});a.pair=c}
    {const rope=new THREE.Mesh(new THREE.TorusGeometry(1.2,0.012,4,24,PI),M(0xff4081,0.6));scene.add(rope);kid({kind:'rope',x:X-1.35,z:Z-7,ry:PI/2,rope});kid({kind:'rope',x:X+1.35,z:Z-7,ry:-PI/2});kid({kind:'jump',x:X,z:Z-7,ry:PI});kid({kind:'jump',x:X+0.5,z:Z-6.6,ry:PI,wait:1})}
    for(const [x,z] of [[X-8.65,Z-2],[X-7.75,Z-2],[X-8.2,Z+2]])kid({kind:'sit',x,z:z-0.05,ry:0,seatY:0.45});
    kid({kind:'hop',x:hx0,z:hz0,cells});kid({kind:'cheer',x:X+6.5,z:Z+8,ry:-0.6});kid({kind:'cheer',x:X+1.8,z:Z+7.5,ry:0.8});updateKids(0,true);updateKids(0,true)}}
  /* ferme */
  const FX=-292;
  box(42,0.03,46,0xb8a27a,FX,0,0,{shadow:false});
  {const l=label('FERME LES CHAMPS D\'OR','#795548','#fff8e1',6,1);l.position.set(-268,3,-6.2);l.rotation.y=PI/2;box(0.15,2.6,0.15,0x5d4037,-268,0,-8.8);box(0.15,2.6,0.15,0x5d4037,-268,0,-3.6)}
  placeBld(IF,FX,-22,0,12,10,(g,w,d)=>{const P={parent:g};const wm=TM(T.siding(0xfafafa),'wsfarm');box(w,4.2,d,0,0,0,0,{...P,mat:wm,ts:1.8});const rf=gableRoof(w,d,3,wm,TM(T.shingle(0x3e2723),'shfarm'));rf.position.y=4.2;g.add(rf);
    box(2,2.6,0.12,0xc62828,0,0,d/2+0.06,P);for(const x of [-3.8,3.8]){const wn=makeWindow(1.4,1.6,0x2e7d32);wn.position.set(x,2.2,d/2+0.01);g.add(wn)}box(w,0.15,2.2,0x8d6e4a,0,0.4,d/2+1.1,P);for(const x of [-5.8,5.8])box(0.18,2.8,0.18,0xffffff,x,0.4,d/2+2.1,P);box(w,0.12,2.4,0x6d4c41,0,3.2,d/2+1.1,P)});
  {curWhere=IF;const ox=1000+IF*50;B[IF].ox=ox;B[IF].rug=0x8d6e63;buildHouse(IF,B[IF],ox,0);curWhere=-1}
  /* grange et silo */
  {const gx=FX,gz=24,g=new THREE.Group();g.position.set(gx,0,gz);scene.add(g);const rm=M(0xb71c1c,0.8),wt=M(0xffffff,0.6);
   const bd=new THREE.Mesh(new THREE.BoxGeometry(14,6,12),rm);bd.position.y=3;bd.castShadow=bd.receiveShadow=true;g.add(bd);
   const sh=new THREE.Shape();sh.moveTo(-7,0);sh.lineTo(-5.5,2.4);sh.lineTo(0,4);sh.lineTo(5.5,2.4);sh.lineTo(7,0);sh.closePath();const rg=new THREE.ExtrudeGeometry(sh,{depth:12,bevelEnabled:false});rg.translate(0,0,-6);
   const rf=new THREE.Mesh(rg,M(0x5d4037,0.8));rf.position.y=6;rf.castShadow=true;g.add(rf);const rf2=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:0.2,bevelEnabled:false}),rm);rf2.position.set(0,6,-6.1);g.add(rf2);
   const dr=new THREE.Mesh(new THREE.BoxGeometry(4.5,4.5,0.1),M(0x8e1414,0.8));dr.position.set(0,2.25,-6.05);g.add(dr);for(const [a,b2] of [[1,1],[1,-1]]){const x2=new THREE.Mesh(new THREE.BoxGeometry(6.2,0.2,0.05),wt);x2.position.set(0,2.25,-6.12);x2.rotation.z=a*b2*0.785;g.add(x2)}
   const tr=new THREE.Mesh(new THREE.BoxGeometry(4.7,4.7,0.04),new THREE.MeshStandardMaterial({color:0xffffff,wireframe:true}));tr.position.set(0,2.25,-6.1);g.add(tr);
   colliders.push({x0:gx-7,x1:gx+7,z0:gz-6,z1:gz+6});
   const si=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.4,12,20),M(0xb0bec5,0.4,0.6));si.position.set(gx-11,6,gz);si.castShadow=true;scene.add(si);const dm=new THREE.Mesh(new THREE.SphereGeometry(2.4,20,10,0,PI*2,0,PI/2),M(0x90a4ae,0.4,0.6));dm.position.set(gx-11,12,gz);scene.add(dm);colliders.push({x0:gx-13.4,x1:gx-8.6,z0:gz-2.4,z1:gz+2.4});
   for(const [x,z] of [[gx+5,gz-8],[gx+6.4,gz-8.2],[gx+5.6,gz-8],[gx-4,gz-7.6]]){const hb=new THREE.Mesh(gc('hay',()=>new THREE.CylinderGeometry(0.7,0.7,1.2,16).rotateZ(PI/2)),M(0xe0b84a,1));hb.position.set(x,0.7,z);hb.castShadow=true;scene.add(hb);addProp(hb,0.25,{bounce:0.35,snd:160})}
   for(const [x,z] of [[gx+9,gz-4],[gx+9,gz+1],[gx-8,gz-9],[gx+2,gz-11]]){const sq=new THREE.Mesh(gc('hays',()=>new THREE.BoxGeometry(1.1,0.55,0.6)),M(0xd9b24a,1));sq.position.set(x,0.275,z);sq.rotation.y=Math.random();sq.castShadow=true;scene.add(sq);addProp(sq,0.06,{bounce:0.3,snd:200})}}
  /* intérieur de la grange */
  {const IGR=B.length;B.push({n:'Grange',k:'grange'});const gx=FX,gz=24,dz=gz-6.1;B[IGR].door={x:gx,z:dz,nx:0,nz:-1};B[IGR].exit=[gx,dz-1.7,PI,0];
   const S=shell(IGR,20,16,0x8e3a2a,TM(T.wood(0x8d6e4a),'barnf',{roughness:0.9}),3.6);BARN.i=IGR;BARN.ox=S.ox;const {f,spot,seat,npc,anim}=S,ox=S.ox,oz=S.oz;
   for(const s2 of [-1,1])for(let k=0;k<3;k++){const z=-6+k*3.2;f(0.08,0.9,2.8,0x8d6e4a,s2*5.5,z+1.6,0.15);f(4,1.4,0.12,0x6d4c41,s2*7.5,z,0,true)}
   f(4,1.4,0.12,0x6d4c41,7.5,3.6,0,true);f(4,1.4,0.12,0x6d4c41,-7.5,3.6,0,true);
   for(const [x,z,k] of [[-7.6,-4.4,'cow'],[-7.6,-1.2,'horse'],[7.6,-4.4,'cow'],[7.6,-1.2,'horse'],[7.6,2,'pig']]){animal(k,ox+x,oz+z,[ox+x,ox+x,oz+z,oz+z]);const an=animals[animals.length-1];an.static=true;an.g.rotation.y=x<0?PI/2:-PI/2}
   for(const z of [-4.4,-1.2,2])for(const s2 of [-1,1])f(0.6,0.4,1.2,0x795548,s2*9.4,z);
   f(8,0.15,3.4,0x6d4c41,0,-6.3,2.6,false);for(const x of [-3.9,3.9])f(0.15,2.6,0.15,0x5d4037,x,-4.7,0,true);f(8,0.5,0.08,0x5d4037,0,-4.6,2.75,false);for(let k=0;k<4;k++){const hb=new THREE.Mesh(gc('hays',()=>new THREE.BoxGeometry(1.1,0.55,0.6)),M(0xd9b24a,1));hb.position.set(ox-3+k*1.6+(k>1?0.8:0),3.03,oz-7.3);scene.add(hb)}
   for(let k=0;k<6;k++)f(0.6,0.06,0.08,0x5d4037,0,-4.45,0.3+k*0.42,false);for(const x of [-0.3,0.3])f(0.08,2.8,0.08,0x5d4037,x,-4.45,0,false);
   spots.push({x:ox,z:oz-3.6,r:1,where:IGR,loft:false,label:'Monter au grenier',act:()=>fade(()=>{loftOn=true;player.position.set(ox,2.75,oz-5.6);face=PI;camYaw=PI;toast('Bienvenue au grenier!')})});
   spots.push({x:ox,z:oz-5,r:1,where:IGR,loft:true,label:'Descendre l\'échelle',act:()=>fade(()=>{loftOn=false;player.position.set(ox,0,oz-3.4);face=0})});
   spots.push({x:ox+2.6,z:oz-5.2,r:1.1,where:IGR,loft:true,label:'Sauter dans le foin en bas',act:()=>{loftOn=false;emote=null;bjump={t0:t,x0:player.position.x,z0:player.position.z};toast('Wiiiii!')}});
   for(let k=0;k<8;k++){const hb=new THREE.Mesh(gc('hays',()=>new THREE.BoxGeometry(1.1,0.55,0.6)),M(0xd9b24a,1));hb.position.set(ox+2+(k%4)*1.15,0.275+Math.floor(k/4)*0.55,oz+5.6);scene.add(hb)}colliders.push({x0:ox+1.4,x1:ox+6.6,z0:oz+5.2,z1:oz+6});
   const pile=new THREE.Mesh(new THREE.SphereGeometry(1.6,16,10,0,PI*2,0,PI/2),M(0xe0c060,1));pile.scale.y=0.6;pile.position.set(ox+2.6,0,oz-2.2);scene.add(pile);
   spot(2.6,-0.2,'Sauter dans le tas de foin',()=>{player.position.set(ox+2.6,0,oz-1.2);face=0;startEmote('dance');noise(0.4,900,0.3);toast('Pouf! Du foin partout!')},1.4);
   spot(-5.2,-4.4,'Traire la vache (+2 $)',()=>{if(t-(window.__milkT||-9)<4)return toast('La vache a besoin d\'une pause...');window.__milkT=t;animalSound('cow',1);money+=2;hud();kaching();toast('Un seau de lait frais! +2 $')},1.2);
   spot(-5.2,-1.2,'Donner du foin au cheval',()=>{animalSound('horse',1);toast('Le cheval croque son foin.')},1.2);
   spot(5.2,2,'Gratter le cochon',()=>{animalSound('pig',1);toast('Il grogne de plaisir!')},1.2);
   for(const [x,z] of [[-2,6.6],[1,-1]]){}
   f(3,0.06,1,0x9e9e9e,0,-7.85,1.6,false);for(let k=0;k<5;k++)f(0.06,0.9,0.06,[0x8d6e63,0x9e9e9e][k%2],-1.2+k*0.6,-7.8,1.2,false);
   {const wb=new THREE.Group();wb.position.set(ox+1.5,0,oz+2.5);const tb=new THREE.Mesh(new THREE.BoxGeometry(0.7,0.35,1),M(0x2e7d32,0.6));tb.position.y=0.55;wb.add(tb);const wh=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.2,0.08,12).rotateZ(PI/2),M(0x111111,0.8));wh.position.set(0,0.2,0.6);wb.add(wh);scene.add(wb)}
   for(const [x,z] of [[-6,6.5],[6,-7]]){const l=new THREE.PointLight(0xffc870,0.6,10);l.position.set(ox+x,3.6,oz+z);scene.add(l);const lb=new THREE.Mesh(gc('lant',()=>new THREE.SphereGeometry(0.12,8,6)),emit(0xffc870));lb.position.copy(l.position);scene.add(lb)}
   for(let k=0;k<4;k++){const c=new THREE.Group();animal('chicken',ox-1+k*0.7,oz+4.4,[ox-2,ox+1.5,oz+3.5,oz+5])}
   {const fm=npc(-2.5,4.5,0.6,{top:'long',hat:'cap',hatC:0x2e7d32},false,0x5d4037,0x1f3a5f);anim(()=>{fm.userData.arms.forEach(a=>a.rotation.x=-0.7+Math.sin(t*3)*0.3)})}}
  /* pâturage : vaches et chevaux */
  fenceProps(-308,-42,-308,-8);fenceProps(-308,-8,-334,-8);fenceProps(-334,-8,-334,-42);fenceProps(-334,-42,-308,-42);
  for(let k=0;k<4;k++)animal('cow',-318-k*3,-20-k*4,[-331,-311,-39,-11]);for(let k=0;k<2;k++)animal('horse',-325+k*4,-34,[-331,-311,-39,-11]);
  spots.push({x:-306.8,z:-22,r:1.4,where:-1,label:'Traire une vache (+2 $)',act:()=>{if(t-(window.__milkT||-9)<4)return toast('La vache a besoin d\'une pause...');window.__milkT=t;animalSound('cow',1);money+=2;hud();kaching();toast('Du bon lait frais! +2 $')}});
  spots.push({x:-306.8,z:-34,r:1.4,where:-1,label:'Brosser un cheval',act:()=>{animalSound('horse',1);toast('Le cheval hennit de bonheur!')}});
  /* porcherie */
  fenceProps(-279,14,-271,14);fenceProps(-271,14,-271,22);fenceProps(-271,22,-279,22);fenceProps(-279,22,-279,14);box(6,0.02,6,0x5d4037,-275,0,18,{shadow:false});
  for(let k=0;k<3;k++)animal('pig',-276+k,17+k,[-278,-272,15,21]);
  spots.push({x:-275,z:12.8,r:1.4,where:-1,label:'Nourrir les cochons',act:()=>{animalSound('pig',1);toast('Groin groin! Ils adorent les épluchures.')}});
  /* poulailler */
  {const cx=-276,cz=-10;{const cg=new THREE.Group();cg.position.set(cx,0,cz);const bx=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.6,1.8),M(0xc62828,0.8));bx.position.y=1.1;bx.castShadow=true;cg.add(bx);for(let k=0;k<4;k++){const lg=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.3,0.12),M(0x5d4037,0.8));lg.position.set((k%2?1:-1),0.15,(k<2?0.8:-0.8));cg.add(lg)}const rf=new THREE.Mesh(new THREE.ConeGeometry(1.8,0.9,4),M(0x5d4037,0.8));rf.rotation.y=PI/4;rf.position.y=2.35;cg.add(rf);const dr=new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.6),M(0x3e2723,0.9));dr.position.set(0,0.9,0.91);cg.add(dr);scene.add(cg);addProp(cg,0.35,{bounce:0.2,snd:300})}
   for(let k=0;k<7;k++)animal('chicken',cx-3+Math.random()*6,cz+2+Math.random()*4,[-284,-268,-8,6]);
   spots.push({x:cx,z:cz+1.6,r:1.4,where:-1,label:'Ramasser des œufs (+1 $)',act:()=>{if(t-(window.__eggT||-9)<3)return toast('Les poules pondent encore...');window.__eggT=t;animalSound('chicken',1);money+=1;hud();kaching();toast('Trois beaux œufs frais! +1 $')}})}
  /* champs */
  {buildCorn();box(28,0.02,38,0x6d4c2e,-332,0,19,{shadow:false});
   {const l=label('MAÏS','#33691e','#fff',2,0.6);l.position.set(-318,1.6,0.4);box(0.1,1.4,0.1,0x5d4037,-318,0,0.4)}
   for(let k=0;k<10;k++)addLoose('pumpkin',-312+(k%5)*1.2,4+Math.floor(k/5)*1.6);
   box(7,0.02,4,0x5d4037,-309.6,0,4.8,{shadow:false});
   spots.push({x:-309.6,z:2.4,r:1.6,where:-1,label:'Cueillir une citrouille',act:()=>{if(carry)return;const b=addLoose('pumpkin',player.position.x,player.position.z);pickBall(b);toast('Une belle citrouille! Lance-la si tu veux…')}})}
  {const fm=person(0x1565c0,0x1f3a5f,SKINS[3],0x9e9e9e,false,{top:'long',hat:'cowboy',hatC:0xd7b98e,plain:true});fm.position.set(FX+6,0,4);fm.rotation.y=-PI/2;npcs.push({g:fm,mode:'idle',home:[FX+6,4,-PI/2,0],ph:2})}
  curWhere=cw;
}
function updateOuest(dt){
  if(tether.ball){const T2=tether;T2.ang+=T2.va*dt;T2.va*=Math.exp(-dt*0.35);T2.wraps+=T2.va*dt/(PI*2);if(Math.abs(T2.va)<0.8&&Math.abs(T2.wraps)>0.01)T2.wraps*=Math.exp(-dt*0.5);
    const L=Math.max(0.3,T2.len-Math.abs(T2.wraps)*0.15),w2=T2.va*T2.va*L,tgt=w2>9.8?Math.acos(Math.min(1,9.8/w2)):0;T2.th=(T2.th||0)+(tgt-(T2.th||0))*Math.min(1,dt*4);
    const top=2.95,hr=Math.max(0.24,Math.sin(T2.th)*L),bx=T2.cx+Math.cos(T2.ang)*hr,by=top-Math.cos(T2.th)*L,bz=T2.cz+Math.sin(T2.ang)*hr;T2.ball.position.set(bx,by,bz);
    const ax=T2.cx+Math.cos(T2.ang)*0.06,az=T2.cz+Math.sin(T2.ang)*0.06,ay=top-Math.abs(T2.wraps)*0.15*0.3;const mid=new THREE.Vector3((bx+ax)/2,(by+ay)/2,(bz+az)/2);T2.rope.position.copy(mid);T2.rope.scale.y=Math.hypot(bx-ax,by-ay,bz-az);T2.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(bx-ax,by-ay,bz-az).normalize());
    if(!T2.coil){T2.coil=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,1,10),M(0xffffff,0.6));scene.add(T2.coil)}const cl=Math.min(1.2,Math.abs(T2.wraps)*0.15*0.3+0.02);T2.coil.scale.y=cl;T2.coil.position.set(T2.cx,top-cl/2,T2.cz);
    if(L<=0.32&&!T2.done){T2.done=1;toast('Le ballon-poire s\'est enroulé au complet! Bravo!');noise(0.3,600,0.3)}if(T2.done&&Math.abs(T2.wraps)<1)T2.done=0}
  if(t-hopT<4.2&&hopP){const k=(t-hopT)/0.5,i=Math.min(hopP.cells.length-1,Math.floor(k)),fr=k-Math.floor(k),c=hopP.cells[i],n=hopP.cells[Math.min(hopP.cells.length-1,i+1)];const p=player.position;
    p.x=hopP.x+(c[0]+(n[0]-c[0])*fr);p.z=hopP.z+(c[1]+(n[1]-c[1])*fr);p.y=Math.sin(fr*PI)*0.35;face=0;player.rotation.y=0;const {legs,arms}=player.userData;legs[0].rotation.x=-0.6*Math.sin(fr*PI);legs[1].rotation.x=c[0]===0?0.2:-0.6*Math.sin(fr*PI);arms.forEach((a,j)=>a.rotation.set(-0.3,0,j?0.6:-0.6));
    if(t-hopT>4.0&&!hopP.done){hopP.done=1;p.y=0;toast('Marelle réussie! Bravo!');arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);legs.forEach(l=>l.rotation.x=0)}}
  else if(hopP&&hopP.done){hopP.done=0;player.position.y=0}
  updateAnimals(dt)}

function buildPark(){
  const cw=curWhere;curWhere=-1;
  const X=42,Z=-46,W=32,D=34;
  const gr=new THREE.Mesh(new THREE.PlaneGeometry(W,D),M(0x6fb24a,1));gr.rotation.x=-PI/2;gr.position.set(X,0.012,Z);gr.receiveShadow=true;scene.add(gr);
  const cm=TM(T.concrete(),'cc');for(const [w,d,x,z] of [[W,2.2,X,Z],[2.2,D,X,Z],[W*0.62,1.8,X-6,Z-9]])box(w,0.04,d,0,x,0,z,{mat:cm,ts:3,shadow:false});
  {const l=label('PARC DES ÉRABLES','#2e7d32','#fff',4.4,0.8);l.position.set(X-W/2-0.2,2.3,Z-6);l.rotation.y=-PI/2;for(const dz of [-2,2])box(0.15,1.9,0.15,0x5d4037,X-W/2-0.25,0,Z-6+dz)}
  /* fontaine */
  {const bs=new THREE.Mesh(new THREE.CylinderGeometry(3,3.2,0.6,32),M(0xd8d4cb,0.6));bs.position.set(X,0.3,Z);bs.castShadow=true;scene.add(bs);
   const w=new THREE.Mesh(new THREE.CylinderGeometry(2.7,2.7,0.05,32),new THREE.MeshStandardMaterial({color:0x4fc3f7,roughness:0.05,metalness:0.2,emissive:0x01579b,emissiveIntensity:0.3}));w.position.set(X,0.56,Z);scene.add(w);
   const col=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.5,1.8,16),M(0xd8d4cb,0.6));col.position.set(X,1.2,Z);scene.add(col);const bw=new THREE.Mesh(new THREE.CylinderGeometry(1,0.6,0.3,20),M(0xd8d4cb,0.6));bw.position.set(X,2.1,Z);scene.add(bw);
   colliders.push({x0:X-2.8,x1:X+2.8,z0:Z-2.8,z1:Z+2.8});parkFx.fountain={x:X,z:Z};
   spots.push({x:X,z:Z+3.6,r:1.3,where:-1,label:'Lancer une pièce (1 $)',act:()=>{if(money<1)return toast('Il te faut 1 $.');money-=1;hud();noise(0.2,1800,0.2);if(Math.random()<0.12){money+=20;hud();kaching();toast('Ton vœu est exaucé! +20 $')}else toast('Plouf! Fais un vœu...')}})}
  /* bancs */
  for(const [x,z,r] of [[X-8,Z+1.9,PI],[X+8,Z+1.9,PI],[X-8,Z-1.9,0],[X+8,Z-1.9,0]]){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=r;scene.add(g);box(1.8,0.12,0.55,0x7a5236,0,0.45,0,{parent:g});box(1.8,0.5,0.08,0x7a5236,0,0.6,-0.28,{parent:g});box(0.1,0.45,0.5,0x2a2a2a,-0.8,0,0,{parent:g});box(0.1,0.45,0.5,0x2a2a2a,0.8,0,0,{parent:g});
    const fz=Math.cos(r);colliders.push({x0:x-0.9,x1:x+0.9,z0:z-0.3,z1:z+0.3});spots.push({x,z:z+fz*0.9,r:1,where:-1,label:'S\'asseoir sur le banc',act:()=>setPose('sit',x,z,r,'bench',[x,z+fz*1.1],0.57)})}
  /* étang et canards */
  {const px=X+9,pz=Z+10;const pond=new THREE.Mesh(new THREE.CircleGeometry(4.2,36),new THREE.MeshStandardMaterial({color:0x2e7d9a,roughness:0.05,metalness:0.3}));pond.rotation.x=-PI/2;pond.position.set(px,0.04,pz);scene.add(pond);
   for(let k=0;k<22;k++){const a=k/22*PI*2,r=new THREE.Mesh(gc('pstone',()=>new THREE.DodecahedronGeometry(0.35,0)),M(0x9e9e9e,0.9));r.position.set(px+Math.cos(a)*4.4,0.12,pz+Math.sin(a)*4.4);r.scale.y=0.6;scene.add(r)}
   colliders.push({x0:px-3.3,x1:px+3.3,z0:pz-3.3,z1:pz+3.3});
   for(let k=0;k<4;k++){const d=new THREE.Group();const b=new THREE.Mesh(gc('duckb',()=>new THREE.SphereGeometry(0.22,10,8)),M(k?0xffffff:0x6d4c41,0.6));b.scale.set(1,0.75,1.4);d.add(b);const h=new THREE.Mesh(gc('duckh',()=>new THREE.SphereGeometry(0.12,10,8)),M(k?0xffffff:0x2e7d32,0.6));h.position.set(0,0.2,0.24);d.add(h);const bk=new THREE.Mesh(gc('beak',()=>new THREE.ConeGeometry(0.05,0.14,6).rotateX(PI/2)),M(0xff9800,0.5));bk.position.set(0,0.18,0.38);d.add(bk);scene.add(d);parkFx.ducks.push({d,a:k*1.6,r:1.5+k*0.6,cx:px,cz:pz})}
   spots.push({x:px-5,z:pz,r:1.4,where:-1,label:'Nourrir les canards',act:()=>{parkFx.feedT=t+6;toast('Coin coin! Les canards arrivent.')}})}
  /* balançoires et glissoire */
  {const sx=X-9,sz=Z+10;for(const s of [-1,1]){box(0.12,2.8,0.12,0xe53935,sx+s*2,0,sz-0.6);box(0.12,2.8,0.12,0xe53935,sx+s*2,0,sz+0.6)}box(4.2,0.12,0.12,0xe53935,sx,2.75,sz);
   for(const dx of [-1,1]){const sw=new THREE.Group();sw.position.set(sx+dx,2.75,sz);const seatM=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.06,0.3),M(0x1e88e5,0.5));seatM.position.y=-2.1;sw.add(seatM);for(const s of [-1,1]){const ch=new THREE.Mesh(new THREE.CylinderGeometry(0.01,0.01,2.1,4),chrome);ch.position.set(s*0.27,-1.05,0);sw.add(ch)}scene.add(sw);parkFx.swings.push(sw);
     spots.push({x:sx+dx,z:sz+1.2,r:0.9,where:-1,label:'Se balancer',act:()=>{setPose('sit',sx+dx,sz,0,'swing',[sx+dx,sz+1.6],0.65);pose.sw=sw}})}
   const lx=X-15,lz=Z+2;box(1.4,2,1.4,0xfdd835,lx,0,lz,{col:true});const sl=box(0.9,0.1,4,0x43a047,lx,1,lz+2.6);sl.rotation.x=0.5;for(const s of [-1,1])box(0.06,2,0.06,0x9e9e9e,lx+s*0.5,0,lz-0.9);
   spots.push({x:lx,z:lz-1.4,r:1.1,where:-1,label:'Glisser',act:()=>{player.position.set(lx,0,lz-1.1);face=0;startEmote('slide');slideP={x:lx,z:lz}}})}
  /* tables à pique-nique */
  for(const [x,z] of [[X+10,Z-10],[X+4,Z-12]]){box(2,0.08,0.9,0x8d6e4a,x,0.75,z);box(2,0.06,0.3,0x8d6e4a,x,0.45,z+0.7);box(2,0.06,0.3,0x8d6e4a,x,0.45,z-0.7);box(0.1,0.75,0.8,0x5d4037,x-0.8,0,z,{col:true});box(0.1,0.75,0.8,0x5d4037,x+0.8,0,z,{col:true});
    spots.push({x,z:z+1.3,r:1,where:-1,label:'S\'asseoir à la table',act:()=>setPose('sit',x,z+0.7,PI,'chair',[x,z+1.5],0.5)})}
  /* arbres, fleurs */
  const tc=new THREE.Color();for(const [dx,dz] of [[-13,-13],[13,-14],[-12,14],[14,15],[0,-15],[-4,15],[15,0],[-15,-5]]){const x=X+dx,z=Z+dz;box(0.4,2.2,0.4,0x5a3e2b,x,0,z,{col:true});for(let k=0;k<4;k++){tc.setHSL(0.24+Math.random()*0.08,0.5,0.3+Math.random()*0.1);const m=new THREE.Mesh(blob(1.3),M(tc.getHex(),0.9));const a=k*1.6;m.position.set(x+Math.cos(a)*0.8,3+(k%2)*0.6,z+Math.sin(a)*0.8);m.castShadow=true;scene.add(m)}}
  curWhere=cw;
  for(let k=0;k<30;k++){const a=k/30*PI*2,f2=new THREE.Mesh(gc('flower',()=>new THREE.SphereGeometry(0.12,6,4)),M([0xe91e63,0xffeb3b,0xffffff,0xab47bc][k%4],0.5));f2.position.set(X+Math.cos(a)*4,0.15,Z+Math.sin(a)*4);scene.add(f2)}
}
let slideP=null;
function updatePlaces(dt){
  if(insideAnims[inside])insideAnims[inside].forEach(fn=>fn(dt));
  for(const s of parkFx.swings)if(!(pose&&pose.sw===s))s.rotation.x*=Math.exp(-dt*0.8);
  for(const d of parkFx.ducks){if(t<parkFx.feedT){const tx=d.cx-3.4,tz=d.cz+(d.a%1.5)-0.7;d.d.position.x+=(tx-d.d.position.x)*dt*0.8;d.d.position.z+=(tz-d.d.position.z)*dt*0.8;d.d.rotation.y=Math.atan2(tx-d.d.position.x,tz-d.d.position.z)}else{d.a+=dt*0.25*(3/d.r);d.d.position.set(d.cx+Math.cos(d.a)*d.r,0.08,d.cz+Math.sin(d.a)*d.r);d.d.rotation.y=-d.a}d.d.position.y=0.1+Math.sin(t*2+d.r)*0.02}
  const fo=parkFx.fountain;if(fo&&Math.hypot(player.position.x-fo.x,player.position.z-fo.z)<45&&Math.random()<0.6){const m=new THREE.Mesh(gc('drop',()=>new THREE.SphereGeometry(0.04,6,4)),M(0xbfe9ff,0.2));const a=Math.random()*PI*2;m.position.set(fo.x,2.4,fo.z);scene.add(m);crumbs.push({m,v:new THREE.Vector3(Math.cos(a)*1.1,2.2+Math.random(),Math.sin(a)*1.1),life:1})}
  if(gymFx.bag)gymFx.bag.rotation.x*=Math.exp(-dt*2);
}

function buildCasinoOutside(){
  const X=(CAS.x0+CAS.x1)/2,W=CAS.x1-CAS.x0,D=CAS.z1-CAS.z0;
  const fac=tex((g,S)=>{g.fillStyle='#14110c';g.fillRect(0,0,S,S);for(let i=0;i<4;i++){g.fillStyle='#d4af37';g.fillRect(i*64,0,4,S)}g.fillStyle='rgba(212,175,55,.5)';g.fillRect(0,S-6,S,6)});
  box(W,9,D,0,X,0,(CAS.z0+CAS.z1)/2,{mat:TM(fac,'casfac',{roughness:0.3,metalness:0.6}),ts:4});
  colliders.push({x0:CAS.x0,x1:CAS.x1,z0:CAS.z0,z1:CAS.z1});
  box(W+0.6,0.5,D+0.6,0xd4af37,X,9,(CAS.z0+CAS.z1)/2);
  const sg=label('CASINO ROYAL','#8b0000','#ffd54f',10,1.8);sg.position.set(X,7.2,CAS.z1+0.06);
  box(8,0.3,3,0x8b0000,X,4,CAS.z1+1.5);
  for(let k=0;k<=16;k++){const b=new THREE.Mesh(gc('mbulb',()=>new THREE.SphereGeometry(0.09,8,6)),emit(0xfff3b0));b.position.set(X-4+k*0.5,3.95,CAS.z1+3.02);scene.add(b);bulbs.push(b)}
  for(const dx of [-3.6,3.6]){const c=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.35,4,16),M(0xd4af37,0.3,0.9));c.position.set(X+dx,2,CAS.z1+2.7);c.castShadow=true;scene.add(c);colliders.push({x0:X+dx-0.35,x1:X+dx+0.35,z0:CAS.z1+2.35,z1:CAS.z1+3.05})}
  box(2.6,3,0.12,0x2b0000,X,0,CAS.z1+0.05);box(2.2,2.7,0.05,0,X,0,CAS.z1+0.12,{mat:glassMat});
  box(2.4,0.03,6,0xb71c1c,X,0,CAS.z1+3.1,{shadow:false});
}
const bulbs=[];
function buildCasinoInside(i){
  curWhere=i;
  const ox=1000+i*50,oz=0,b=B[i];b.ox=ox;b.spawnZ=8.4;b.exitZ=9.6;b.exit=[(CAS.x0+CAS.x1)/2,CAS.z1+1.6,0,PI];
  const f=(w,h,d,c,dx,dz,y=0,col=true,o={})=>box(w,h,d,c,ox+dx,y,oz+dz,Object.assign({col},o));
  const spot=(dx,dz,label,act,r=1.2)=>spots.push({x:ox+dx,z:oz+dz,r,where:i,label,act});
  const carpet=TM(tex((g,S)=>{g.fillStyle='#6d0f1a';g.fillRect(0,0,S,S);g.strokeStyle='#c9a54a';g.lineWidth=3;for(let k=0;k<4;k++){g.beginPath();g.arc(64+(k%2)*128,64+Math.floor(k/2)*128,40,0,PI*2);g.stroke();g.beginPath();g.moveTo(64+(k%2)*128,24+Math.floor(k/2)*128);g.lineTo(104+(k%2)*128,64+Math.floor(k/2)*128);g.lineTo(64+(k%2)*128,104+Math.floor(k/2)*128);g.lineTo(24+(k%2)*128,64+Math.floor(k/2)*128);g.closePath();g.stroke()}}),'carpet',{roughness:1});
  f(26,0.1,20,0,0,0,-0.1,false,{mat:carpet,ts:3,shadow:false});
  const wm=TM(T.paint(0x3b0d14),'caswall');
  f(26.6,3.2,0.3,0,0,-10.15,0,true,{mat:wm});f(0.3,3.2,20,0,-13.15,0,0,true,{mat:wm});f(0.3,3.2,20,0,13.15,0,0,true,{mat:wm});f(12,0.6,0.3,0,-7,10.15,0,true,{mat:wm});f(12,0.6,0.3,0,7,10.15,0,true,{mat:wm});
  for(const [w,d,x,z] of [[26.6,0.34,0,-10.15],[0.34,20,-13.15,0],[0.34,20,13.15,0]])f(w,0.15,d,0xd4af37,x,z,0,false);
  f(2,0.03,1.2,0xd4af37,0,9.4,0,false,{shadow:false});
  {const l=label('CASINO ROYAL PETITEVILLE','#2b0000','#ffd54f',8,1.1);l.position.set(ox,2.4,oz-9.98)}
  for(const [x,z] of [[-6,-2],[6,-2],[0,4],[-6,6],[8,4]]){const sp=new THREE.Mesh(gc('flspot',()=>new THREE.CircleGeometry(1.6,24)),new THREE.MeshBasicMaterial({color:0xffe9a8,transparent:true,opacity:0.12,blending:THREE.AdditiveBlending,depthWrite:false}));sp.rotation.x=-PI/2;sp.position.set(ox+x,0.02,oz+z);scene.add(sp)}
  /* machines à sous */
  for(let k=0;k<9;k++){const z=-8+k*1.7;f(0.9,1.9,0.9,0x8b0000,-12.4,z);f(0.95,0.25,0.95,0xd4af37,-12.4,z,1.9,false);
    const sm=new THREE.MeshStandardMaterial({color:0x111111,emissive:0x000000});const sc=new THREE.Mesh(new THREE.PlaneGeometry(0.7,0.5),sm);sc.rotation.y=PI/2;sc.position.set(ox-11.94,1.3,oz+z);scene.add(sc);slotScreens.push(sm);
    const lv=new THREE.Mesh(gc('lever',()=>new THREE.CylinderGeometry(0.03,0.03,0.6,6)),chrome);lv.position.set(ox-11.95,1.25,oz+z+0.55);scene.add(lv);
    f(0.45,0.7,0.45,0x2b2b2b,-11.3,z,0,false);
    spot(-10.6,z,'Machine à sous',()=>openSlots(),0.85);
    if(k%3===1){const g=person([0x3b6ea5,0xd2793a,0x8e5aa8][k%3],0x2c3e50,SKINS[k%5],0x3b2a1a,k%2===0);g.position.set(ox-11.3,0.7-0.8*g.userData.hs,oz+z);g.rotation.y=-PI/2;g.userData.legs.forEach(l=>l.rotation.x=-PI/2);g.userData.arms[1].rotation.x=-1.1}}
  /* roulette */
  {const rx=-3,rz=-4;f(4,0.85,2,0x5d2e0f,rx,rz);f(3.7,0.03,1.7,0x0b6623,rx,rz,0.85,false);
   roulWheel=new THREE.Group();const wb=new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.7,0.18,37),M(0x3e2723,0.4));roulWheel.add(wb);
   for(let k=0;k<37;k++){const s=new THREE.Mesh(gc('rslot',()=>new THREE.BoxGeometry(0.09,0.02,0.18)),M(k===0?0x0b8a3a:k%2?0xc62828:0x111111,0.4));const a=k/37*PI*2;s.position.set(Math.cos(a)*0.5,0.1,Math.sin(a)*0.5);s.rotation.y=-a;roulWheel.add(s)}
   const cone=new THREE.Mesh(new THREE.ConeGeometry(0.18,0.25,12),M(0xd4af37,0.3,0.9));cone.position.y=0.18;roulWheel.add(cone);roulWheel.position.set(ox+rx-1.3,0.95,oz+rz);scene.add(roulWheel);
   const cr=person(0xf4f4f4,0x15151a,SKINS[2],0x111111,true,{uniform:'waiter'});cr.position.set(ox+rx,0,oz+rz-1.6);
   spot(rx,rz+1.6,'Roulette',()=>openRoulette(),1.4);
   for(const [x,fe] of [[rx-1.2,true],[rx+1.4,false]]){const g=person(fe?0xb83b4a:0x222222,0x2c3e50,SKINS[fe?1:3],fe?0xc9a55a:0x2a1a10,fe,{top:fe?'dress':'jacket'});g.position.set(ox+x,0,oz+rz+1.4);g.rotation.y=PI}}
  /* blackjack */
  for(const [bx2,bz] of [[5.5,-4.5],[5.5,3]]){const tb=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,0.85,28,1,false,PI/2,PI),M(0x5d2e0f,0.5));tb.position.set(ox+bx2,0.425,oz+bz);scene.add(tb);
    const fl=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,0.03,28,1,false,PI/2,PI),M(0x0b6623,0.9));fl.position.set(ox+bx2,0.86,oz+bz);scene.add(fl);colliders.push({x0:ox+bx2-1.6,x1:ox+bx2+1.6,z0:oz+bz-0.1,z1:oz+bz+1.6});
    const dl=person(0xf4f4f4,0x15151a,SKINS[0],0x5a3a1a,bz>0,{uniform:'waiter'});dl.position.set(ox+bx2,0,oz+bz-0.6);
    spot(bx2,bz+2.4,'Blackjack',()=>openBlackjack(),1.2)}
  /* bar et sécurité */
  f(6,1.1,0.9,0x1a1a1a,8,8.6-17);f(6.2,0.08,1.1,0xd4af37,8,-8.4,1.1,false);
  for(let k=0;k<10;k++){const bt=new THREE.Mesh(gc('bottle',()=>new THREE.CylinderGeometry(0.05,0.06,0.32,8)),M([0x2e7d32,0x8d6e63,0x1565c0,0xc62828,0xf9a825][k%5],0.2));bt.position.set(ox+5.5+k*0.5,1.5,oz-9.85);scene.add(bt)}
  const bt=person(0xf4f4f4,0x15151a,SKINS[4],0x111111,false,{uniform:'waiter'});bt.position.set(ox+8,0,oz-9.3);
  spot(8,-7.3,'Commander',()=>openMenu('bar'),1.4);
  const gd=person(0,0,SKINS[1],0x111111,false,{uniform:'police',build:'muscle'});gd.position.set(ox+3,0,oz+8.6);gd.rotation.y=PI;
  for(let k=0;k<4;k++){const g=person([0x8e5aa8,0x2f8f7a,0xd2793a,0x111111][k],[0x2c3e50,0x222222][k%2],SKINS[(k+2)%5],[0x111111,0x8a5a2b][k%2],k%2===1,{top:k%2?'dress':'jacket'});g.position.set(ox+(k<2?-2:1.2)+(k%2)*0.9,0,oz+5.2+(k%2)*0.6);g.rotation.y=k%2?-PI*0.7:PI*0.3}
}
/* ---------- jeux du casino ---------- */
function panel(title,html,fn){menuK='custom';customFn=fn;$('mtitle').textContent=title;$('mlist').innerHTML=html;$('menu').hidden=false;menuPos=[player.position.x,player.position.z]}
const SYM=['7','★','♥','♣','♦','BAR'];let spinning=false;
function openSlots(){panel('Machine à sous · '+money+' $','<div class="reels"><span id="r0">7</span><span id="r1">★</span><span id="r2">♥</span></div><p class="gres" id="sres">Trois pareils : jusqu\'à 100 $</p><button data-a="spin"><b>Tourner</b><span>2 $</span></button>',a=>{if(a==='spin')spinSlots()})}
function spinSlots(){
  if(spinning)return;if(money<2){$('sres').textContent='Il te faut 2 $.';return}money-=2;hud();spinning=true;tone(660,0.08,0,'square',0.04);
  const res=[0,1,2].map(()=>Math.random()<0.25?SYM[Math.floor(Math.random()*2)]:SYM[Math.floor(Math.random()*6)]);
  const iv=setInterval(()=>{for(let k=0;k<3;k++){const el=$('r'+k);if(el&&!el.dataset.stop)el.textContent=SYM[Math.floor(Math.random()*6)]}tone(1200+Math.random()*400,0.03,0,'square',0.015)},70);
  [900,1300,1700].forEach((d,k)=>setTimeout(()=>{const el=$('r'+k);if(el){el.dataset.stop=1;el.textContent=res[k]}tone(300,0.08,0,'square',0.05);
    if(k===2){clearInterval(iv);spinning=false;let w=0;if(res[0]===res[1]&&res[1]===res[2])w={'7':100,'BAR':50,'★':30}[res[0]]||20;else if(res[0]===res[1]||res[1]===res[2]||res[0]===res[2])w=4;
      money+=w;hud();const s=$('sres');if(s)s.textContent=w?(w>=20?'JACKPOT! ':'Gagné! ')+'+'+w+' $':'Perdu... Réessaie!';$('mtitle').textContent='Machine à sous · '+money+' $';if(w){kaching();if(w>=20)for(let j=0;j<6;j++)tone(800+j*120,0.12,j*0.09,'square',0.05)}
      for(let j=0;j<3;j++){const el=$('r'+j);if(el)delete el.dataset.stop}}},d));
}
const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
function openRoulette(){panel('Roulette · '+money+' $','<p class="gres" id="rres">Mise 5 $ sur un choix</p><div class="gbtns"><button data-a="red"><b>Rouge</b><span>x2</span></button><button data-a="black"><b>Noir</b><span>x2</span></button><button data-a="even"><b>Pair</b><span>x2</span></button><button data-a="odd"><b>Impair</b><span>x2</span></button><button data-a="low"><b>1 à 18</b><span>x2</span></button><button data-a="n7"><b>Le 7 chanceux</b><span>x36</span></button></div>',spinRoulette)}
function spinRoulette(a){
  if(t<roulSpinUntil)return;const r=$('rres');if(money<5){r.textContent='Il te faut 5 $.';return}money-=5;hud();roulSpinUntil=t+2.6;r.textContent='La roue tourne...';noise(2.4,2000,0.08);
  setTimeout(()=>{const n=Math.floor(Math.random()*37),red=REDS.has(n),win={red:n&&red,black:n&&!red,even:n&&n%2===0,odd:n%2===1,low:n>=1&&n<=18,n7:n===7}[a],pay=win?(a==='n7'?180:10):0;money+=pay;hud();
    const el=$('rres');if(el)el.textContent=`${n} ${n===0?'vert':red?'rouge':'noir'} : `+(pay?'gagné +'+pay+' $!':'perdu.');if(pay)kaching();$('mtitle').textContent='Roulette · '+money+' $'},2600);
}
let bj=null;const CARDS=['A','2','3','4','5','6','7','8','9','10','V','D','R'],SUITS=['♠','♥','♦','♣'];
const cval=h=>{let s=0,a=0;for(const c of h){const v=c.v==='A'?11:['V','D','R'].includes(c.v)?10:+c.v;s+=v;if(c.v==='A')a++}while(s>21&&a){s-=10;a--}return s};
const ctxt=h=>h.map(c=>c.v+c.s).join(' ');
function draw(){return {v:CARDS[Math.floor(Math.random()*13)],s:SUITS[Math.floor(Math.random()*4)]}}
function openBlackjack(){bj={p:[],d:[],over:true,msg:'Mise 10 $ et bats le croupier sans dépasser 21.'};renderBJ()}
function renderBJ(){
  const hideD=!bj.over&&bj.d.length;const dTxt=bj.d.length?(hideD?bj.d[0].v+bj.d[0].s+' ?':ctxt(bj.d)+' ('+cval(bj.d)+')'):'—';
  panel('Blackjack · '+money+' $',`<div class="bj"><div><small>Croupier</small><b>${dTxt}</b></div><div><small>Toi</small><b>${bj.p.length?ctxt(bj.p)+' ('+cval(bj.p)+')':'—'}</b></div></div><p class="gres">${bj.msg}</p>`+(bj.over?'<button data-a="deal"><b>Distribuer</b><span>10 $</span></button>':'<div class="gbtns"><button data-a="hit"><b>Tirer</b></button><button data-a="stand"><b>Rester</b></button></div>'),bjAct);
}
function bjEnd(msg,pay){bj.over=true;money+=pay;hud();bj.msg=msg+(pay?' +'+pay+' $':'');if(pay)kaching();renderBJ()}
function bjAct(a){
  if(a==='deal'){if(money<10){bj.msg='Il te faut 10 $.';return renderBJ()}money-=10;hud();bj={p:[draw(),draw()],d:[draw(),draw()],over:false,msg:'Tirer ou rester?'};tone(500,0.05,0,'square',0.03);
    if(cval(bj.p)===21)return bjEnd('Blackjack!',25);return renderBJ()}
  if(bj.over)return;
  if(a==='hit'){bj.p.push(draw());tone(500,0.05,0,'square',0.03);if(cval(bj.p)>21)return bjEnd('Tu dépasses 21... perdu.',0);return renderBJ()}
  if(a==='stand'){while(cval(bj.d)<17)bj.d.push(draw());const p=cval(bj.p),d=cval(bj.d);
    if(d>21||p>d)return bjEnd('Tu gagnes!',20);if(p===d)return bjEnd('Égalité.',10);return bjEnd('Le croupier gagne.',0)}
}
function updateCasino(dt){
  if(roulWheel)roulWheel.rotation.y+=dt*(t<roulSpinUntil?9*(roulSpinUntil-t)/2.6+0.3:0.15);
  if(inside===CASI){slotScreens.forEach((m,k)=>m.emissive.setHSL((t*0.3+k*0.13)%1,0.9,0.35+0.15*Math.sin(t*5+k)));
    if(Math.random()<dt*0.6)tone([1046,1318,1568,2093][Math.floor(Math.random()*4)],0.12,0,'square',0.012)}
  bulbs.forEach((b,k)=>b.visible=((Math.floor(t*4)+k)%3)!==0);
  for(const fr of fires){fr.scale.set(1+Math.sin(t*13+fr.position.x)*0.12,1+Math.sin(t*9)*0.18,1);fr.material.color.setHSL(0.07+Math.sin(t*7)*0.02,1,0.55)}
  for(const fi of fishes){fi.ph+=dt*0.8*fi.sp;fi.m.position.set(fi.cx+Math.cos(fi.ph)*0.8,1.7+Math.sin(fi.ph*1.7)*0.25,fi.cz+Math.sin(fi.ph*2)*0.15);fi.m.rotation.y=-fi.ph+(Math.cos(fi.ph)>0?0:PI)}
}

function buildInterior(i,b){
  curWhere=i;const ox=1000+i*50,oz=0;b.ox=ox;
  if(b.k==='maison')return buildHouse(i,b,ox,oz);
  const f=(w,h,d,c,dx,dz,y=0,col=true,o={})=>box(w,h,d,c,ox+dx,y,oz+dz,Object.assign({col},o));
  const floors={maison:TM(T.wood(0xb88a5a),'wf1',{roughness:0.55}),depanneur:checker('#f4f4f4','#c9d1d6'),pizzeria:checker('#ffffff','#b0302a'),cafe:TM(T.wood(0x7a5638),'wf2',{roughness:0.55}),banque:checker('#eceff1','#b9c3c9'),garage:TM(T.concrete(),'cc')};
  const wmat=TM(T.paint(b.wall),'pw'+b.wall);
  f(14,0.1,12,0,0,0,-0.1,false,{mat:floors[b.k],shadow:false});
  f(14.6,2.6,0.3,0,0,-6.15,0,true,{mat:wmat});f(0.3,2.6,12,0,-7.15,0,0,true,{mat:wmat});f(0.3,2.6,12,0,7.15,0,0,true,{mat:wmat});
  f(6,0.6,0.3,0,-4,6.15,0,true,{mat:wmat});f(6,0.6,0.3,0,4,6.15,0,true,{mat:wmat});
  f(14.6,0.12,0.34,0x6b4f3a,0,-6.15,0,false);f(0.34,0.12,12,0x6b4f3a,-7.15,0,0,false);f(0.34,0.12,12,0x6b4f3a,7.15,0,0,false);
  f(2,0.03,1.2,0x795548,0,5.2,0,false,{shadow:false});
  const plant=(dx,dz,y)=>{const m=new THREE.Mesh(blob(0.55),M(0x3f7a33,0.9));m.position.set(ox+dx,y+0.45,oz+dz);m.castShadow=true;scene.add(m)};
  const spot=(dx,dz,label,act)=>spots.push({x:ox+dx,z:oz+dz,r:1.8,where:i,label,act});
  const seat=(dx,dz,rot,h,c,front)=>{const fx=Math.sin(rot),fz=Math.cos(rot),d=front?0.95:-0.72;
    if(c!=null){const bk=box(0.6,0.6,0.08,c,ox+dx-fx*0.27,h,oz+dz-fz*0.27);bk.rotation.y=rot}
    spots.push({x:ox+dx,z:oz+dz,r:1.25,where:i,label:'S\'asseoir',act:()=>setPose('sit',ox+dx,oz+dz,rot,'chair',[ox+dx+fx*d,oz+dz+fz*d],h)})};
  const npc=(dx,dz,rot,shirt,fem,o={})=>{const p=person(shirt,0x263238,SKINS[(i+2)%5],0x3b2a1a,fem,o);p.position.set(ox+dx,0,oz+dz);p.rotation.y=rot};
  insideAnims[i]=insideAnims[i]||[];let ci=0;
  const cust=(dx,dz,rot,o={})=>{ci++;const fem=(ci+i)%2===0,p=person([0xe53935,0x43a047,0x1e88e5,0x8e24aa,0xff7043,0x00897b,0xfdd835,0xf06292,0x5d4037][(ci*3+i)%9],[0x2c3e50,0x5b7fa6,0x1b1b1b,0xd2b48c,0x5d4037][(ci+i)%5],SKINS[(ci*2+i)%5],[0x3b2a1a,0x111111,0x8a5a2b,0xc9a55a,0x6b4423][(ci+i*2)%5],fem,o);p.position.set(ox+dx,0,oz+dz);p.rotation.y=rot;const ph=ci*1.7;
    if(o.sit!=null){p.position.y=o.sit-0.8*p.userData.hs;p.userData.legs.forEach(l=>l.rotation.x=-PI/2);if(o.eat)insideAnims[i].push(()=>{p.userData.arms[1].rotation.x=-0.6-Math.max(0,Math.sin(t*1.6+ph))*1.1;p.userData.arms[0].rotation.x=-0.5});else p.userData.arms.forEach(a=>a.rotation.x=-0.5)}
    else if(o.browse)insideAnims[i].push(()=>{p.rotation.y=rot+Math.sin(t*0.5+ph)*0.6;p.userData.arms[1].rotation.x=-0.3-Math.max(0,Math.sin(t*0.9+ph))*0.9});
    else insideAnims[i].push(()=>{p.userData.arms[0].rotation.x=Math.sin(t*0.8+ph)*0.15;p.userData.arms[1].rotation.x=-Math.sin(t*0.8+ph)*0.15});return p};
  if(b.k==='maison'){
    f(5,0.02,4,b.rug,-3,-2,0,false,{shadow:false});
    f(3,0.7,0.8,0x6d4c41,-3,-5.4);f(2.8,1.6,0.15,0x111111,-3,-5.5,0.7,false);
    b.tv=new THREE.MeshStandardMaterial({color:0x050505,roughness:0.15,metalness:0.3});
    {const sc=new THREE.Mesh(new THREE.PlaneGeometry(2.55,1.38),b.tv);sc.position.set(ox-3,1.5,oz-5.42);scene.add(sc)}
    f(4,0.6,1.4,0x607d8b,-3,-0.5);f(4,1.3,0.4,0x546e7a,-3,0.4);
    f(3,0.6,4.4,0xffffff,5,-3.6);f(3.05,0.15,2.8,b.c,5,-2.8,0.6,false);f(2.2,0.25,0.8,0xf5f5f5,5,-5.2,0.6,false);
    f(1.2,2.2,1.2,0xdfe6e9,-6.2,1.6);f(1,1,3,0xecf0f1,-6.3,3.8);f(0.9,0.05,0.9,0x222222,-6.3,4.4,1,false);
    f(2,0.85,1.4,0xa0522d,2.5,2.5);f(0.6,0.5,0.6,0x6d4c41,1,2.5);f(0.6,0.5,0.6,0x6d4c41,4,2.5);seat(1,2.5,PI/2,0.5,0x6d4c41);seat(4,2.5,-PI/2,0.5,0x6d4c41);
    f(0.6,0.6,0.6,0x8d6e63,6.3,0.5);plant(6.3,0.5,0.6);
    f(1,2.3,1.7,0x7a5236,6.5,3.4);f(0.03,2.1,0.04,0x3e2a1a,5.99,3.4,0.1,false);
    for(const z of [3.25,3.55]){const k=new THREE.Mesh(new THREE.SphereGeometry(0.04,8,6),chrome);k.position.set(ox+5.97,1.2,oz+z);scene.add(k)}
    if(i===0){
      f(2.3,1.15,0.7,0x141414,2.6,-5.65);f(2.1,0.06,0.4,0xf4f4f4,2.6,-5.15,0.78,false,{shadow:false});
      for(let k=0;k<7;k++)if(k!==2&&k!==6)f(0.09,0.05,0.22,0x111111,1.79+k*0.27,-5.22,0.82,false,{shadow:false});
      f(1.2,0.48,0.45,0x141414,2.6,-4.35,0,false);
      spot(2.6,-3.4,'Jouer du piano',()=>{setPose('sit',ox+2.6,oz-4.35,PI,'piano',[ox+2.6,oz-3.3]);pose.inst='piano';songMenu('piano')});
    }
    spot(5,-0.8,'Dormir',()=>fade(()=>{setPose('lie',ox+5,oz-3.0,0,'sleep',[ox+5,oz-0.8]);toast('Zzz...')}));
    spot(-3,-2.3,'Regarder la télé',()=>{setPose('sit',ox-3,oz-0.6,PI,'tv',[ox-3,oz-2.2]);tvOn=b});
    spot(-5,1.6,'Ouvrir le frigo',fridgeMenu);
    spot(-5.2,4.0,'Faire des crêpes',()=>{toast('Ça grésille dans le poêlon...');sizzle();setTimeout(()=>{hold('crepes');toast('Crêpes au sirop d\'érable!')},1800)});
    spot(5.3,3.4,'Changer de vêtements',()=>fade(outfit));
  }else if(b.k==='depanneur'){
    f(12,2.4,0.8,0xdfe6e9,0,-5.5);f(11.6,1.8,0.05,0x7fc8f8,0,-5.08,0.4,false);
    const cols=[0xe74c3c,0xf1c40f,0x3498db,0x2ecc71,0x9b59b6,0xe67e22];
    for(const dz of [-2.6,0.6]){f(6,1.6,0.9,0xb0bec5,-2,dz);for(let k=0;k<6;k++){f(0.8,0.35,0.96,cols[k],-4.5+k,dz,1.6,false);f(0.8,0.35,0.96,cols[(k+3)%6],-4.5+k,dz,0.7,false)}}
    f(1.2,1.1,4,0xd7261e,4.8,1.5);f(0.6,0.4,0.5,0x333333,4.8,0.5,1.1,false);
    npc(6.2,1.5,-PI/2,0xd7261e);
    cust(-3.2,-1.45,PI,{browse:1});cust(-0.6,1.75,0,{browse:1});cust(-4.6,1.75,0,{browse:1});cust(3.4,3.2,PI/2);cust(3.4,4.3,PI*0.6);
    spot(3.4,1.5,'Commander',()=>openMenu('depanneur'));
  }else if(b.k==='pizzeria'){
    f(3,2.6,1.6,0xb5651d,0,-5.1);f(1.4,0.8,0.05,0x1a0a00,0,-4.28,0.9,false);f(1,0.3,0.06,0xff7a1a,0,-4.26,0.95,false);
    f(7,1.1,1,0x1e7b3a,0,-2.6);f(0.9,0.05,0.9,0xf4c542,-2,-2.6,1.1,false);
    npc(1.6,-3.8,0,0xffffff,false,{uniform:'waiter'});
    for(const [x,z] of [[-4.5,1],[-4.5,3.8],[4.5,1],[4.5,3.8]]){f(1.6,0.85,1.6,0xffffff,x,z);f(0.6,0.5,0.6,0x6d4c41,x-1.3,z);f(0.6,0.5,0.6,0x6d4c41,x+1.3,z);seat(x-1.3,z,PI/2,0.5,0x6d4c41);seat(x+1.3,z,-PI/2,0.5,0x6d4c41)}
    cust(-5.8,1,PI/2,{sit:0.5,eat:1});cust(-3.2,1,-PI/2,{sit:0.5,eat:1});cust(5.8,3.8,-PI/2,{sit:0.5,eat:1});cust(3.2,3.8,PI/2,{sit:0.5,eat:1});cust(-5.8,3.8,PI/2,{sit:0.5,eat:1});cust(-1.6,-1.3,PI);cust(-1.6,-0.2,PI);
    spot(0,-1.4,'Commander',()=>openMenu('pizzeria'));
  }else if(b.k==='cafe'){
    f(6,1.1,1,0x3e2723,2,-3);f(1,0.8,0.6,0xb0bec5,3.4,-3,1.1,false);
    npc(2,-4.6,0,0x2e7d32,true,{uniform:'waiter'});
    for(const [x,z] of [[-4,-1],[-4,2.5],[-0.5,2]]){f(1.2,0.85,1.2,0x5d4037,x,z);f(0.6,0.5,0.6,0xff8a65,x-1.1,z);f(0.6,0.5,0.6,0xff8a65,x+1.1,z);seat(x-1.1,z,PI/2,0.5,0xff8a65);seat(x+1.1,z,-PI/2,0.5,0xff8a65)}
    f(1.2,0.6,4,0x6d4c41,-6.3,-3.5);f(0.4,1.2,4,0x5d4037,-6.8,-3.5);seat(-6.1,-4.6,PI/2,0.6,null,true);seat(-6.1,-2.4,PI/2,0.6,null,true);
    cust(-5.1,-1,PI/2,{sit:0.5,eat:1});cust(-2.9,-1,-PI/2,{sit:0.5,eat:1});cust(0.6,2,-PI/2,{sit:0.5,eat:1});cust(-6.1,-4.6,PI/2,{sit:0.6,eat:1});cust(0.6,-1.7,PI);cust(4.5,-1.6,PI*1.1);
    spot(2,-1.8,'Commander',()=>openMenu('cafe'));
  }else if(b.k==='banque'){
    f(10,1.2,1,0x5d4037,0,-2);f(10,1,0.06,0xaed6f1,0,-2,1.2,false);
    npc(-2,-3.2,0,0x1d3c6e,true,{top:'jacket'});
    const v=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,0.3,24),mat(0x95a5a6));v.rotation.x=PI/2;v.position.set(ox+4.5,1.6,oz-5.85);scene.add(v);
    f(0.2,0.2,0.4,0x444444,4.5,-5.6,1.5,false);
    for(const dx of [-6.2,6.2]){f(0.6,0.6,0.6,0x8d6e63,dx,4.8);plant(dx,4.8,0.6)}
    npc(2.5,-3.2,0,0x1d3c6e,false,{top:'jacket'});cust(2.5,-0.9,PI);cust(2.5,0.3,PI);cust(2.6,1.5,PI*0.95);cust(-5,1.8,PI*0.7,{browse:1});{const g=cust(5.8,3.6,-PI/2*1.3,{uniform:'police'});}
    spot(-2,-0.8,'Guichet',()=>openMenu('banque'));
  }else{
    f(5,0.02,3.2,0xf39c12,0,0,0,false,{shadow:false});f(4.8,0.025,3,0x444444,0,0,0,false,{shadow:false});
    f(6,2,0.2,0xc0392b,-3.5,-5.85,0.4,false);
    for(let k=0;k<5;k++) f(0.2,0.8,0.1,0xcfd8dc,-5.5+k,-5.7,1.1,false);
    for(const [x,z] of [[5.8,-5],[5.8,-3.8]]){const d=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,1.2,12),mat(0x2471a3));d.position.set(ox+x,0.6,oz+z);scene.add(d);colliders.push({x0:ox+x-.5,x1:ox+x+.5,z0:oz+z-.5,z1:oz+z+.5})}
    npc(3.5,-1,-PI/2,0xf39c12);npc(-4.5,-4.9,PI,0xf39c12,false,{top:'long'});cust(5.6,2.6,-PI/2);cust(-5.6,3.6,PI/2,{browse:1});
    spot(2,0,'Services',()=>openMenu('garage'));
  }
  addCoin(ox+5.5,oz+4.5,i);
}

/* ---------- État du jeu ---------- */
let money=0,bank=0,inside=-1,driving=false,camYaw=PI/2,face=0,lastDrag=-9,snap=true,t=0,cur=null,toastT,mvx=0,mvz=0,doorCd=0;
function hud(){$('money').textContent=money+' $';$('bank').textContent='Banque : '+bank+' $';$('place').textContent=bb.on?'Basket · '+bb.made+' panier'+(bb.made>1?'s':'')+' / '+bb.shots+' tirs':mg?(mg.k==='darts'?'Fléchettes · '+mg.left+' dard'+(mg.left>1?'s':'')+' · '+mg.score+' pts':'Billard · '+mg.sunk+'/10 · '+mg.shots+' coups'):inside<0?(golf.on?'Mini-putt · Trou '+(golf.h+1)+'/9 · '+golf.st+' coup'+(golf.st>1?'s':''):lh?'Sommet du phare':roof?'Party sur le toit':boating?'En '+boat.userData.n.toLowerCase():vb.on?'Volley · Toi '+vb.sc[0]+' - '+vb.sc[1]+' Eux':driving?'Petiteville, en '+car.userData.n.toLowerCase():'Petiteville'):B[inside].n}
function toast(s){const e=$('toast');e.textContent=s;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2200)}
function buy(c,msg,item){if(money<c)return toast('Pas assez d\'argent. Ramasse des pièces!');money-=c;hud();toast(msg);kaching();if(item)hold(item)}
/* ---------- sons ---------- */
let AC=null,MASTER=null,NBUF=null,VOICES=0;const ac=()=>{try{if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();const cp=AC.createDynamicsCompressor();cp.threshold.value=-8;cp.knee.value=6;cp.ratio.value=4;cp.attack.value=0.002;cp.release.value=0.15;MASTER=AC.createGain();MASTER.gain.value=1;MASTER.connect(cp);cp.connect(AC.destination)}if(AC.state!=='running')AC.resume()}catch(e){}return AC};
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}let _unl=false;const unlockAudio=()=>{const a=ac();if(!a)return;if(a.state!=='running')a.resume();if(!_unl){_unl=true;try{const b=a.createBuffer(1,1,22050),src=a.createBufferSource();src.buffer=b;src.connect(a.destination);src.start(0)}catch(e){}try{const el=document.createElement('audio');el.setAttribute('playsinline','');el.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=';el.loop=true;el.volume=0.01;el.play().catch(()=>{})}catch(e){}}};['pointerdown','touchend','click','keydown'].forEach(ev=>addEventListener(ev,unlockAudio,{passive:true}));document.addEventListener('visibilitychange',()=>{if(!document.hidden&&AC&&AC.state!=='running')AC.resume()});
function tone(f,d,when=0,type='triangle',v=0.14){const a=ac();if(!a)return null;if(when<0.05){if(VOICES>64)return null;VOICES++;setTimeout(()=>VOICES--,(d+0.1)*1000)}const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.value=f;const t0=a.currentTime+when;g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(v,t0+0.015);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);o.connect(g).connect(MASTER||a.destination);o.start(t0);o.stop(t0+d+0.05);o._g=g;o._t0=t0;return o}
function noise(d,freq,v,when=0){const a=ac();if(!a)return;if(VOICES>64)return;VOICES++;setTimeout(()=>VOICES--,(d+0.1)*1000);if(!NBUF){const n=Math.floor(a.sampleRate*3);NBUF=a.createBuffer(1,n,a.sampleRate);const c=NBUF.getChannelData(0);for(let i=0;i<n;i++)c[i]=Math.random()*2-1}const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t0=a.currentTime+when;f.type='bandpass';f.frequency.value=freq;g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(0.0005,t0+Math.max(0.03,d));s.buffer=NBUF;s.connect(f).connect(g).connect(MASTER||a.destination);s.start(t0,Math.random()*Math.max(0,3-d-0.05),Math.min(d+0.02,3));}
const crunch=()=>noise(0.13,1900,0.6),sizzle=()=>noise(1.7,5200,0.25),kaching=()=>{tone(1318,0.12,0,'square',0.06);tone(1760,0.3,0.09,'square',0.06)};
let melody=[];
function stopMelody(){const a=AC,now=a?a.currentTime:0;melody.forEach(o=>{if(!o)return;try{const g=o._g;if(g&&a){g.gain.cancelScheduledValues(now);g.gain.setValueAtTime(o._t0!=null&&o._t0>now?0:Math.max(g.gain.value,0.0001),now);g.gain.linearRampToValueAtTime(0,now+0.06);o.stop(now+0.08)}else o.stop()}catch(e){}});melody=[]}
function playMelody(){
  stopMelody();const N={G3:196,C:261.6,D:293.7,E:329.6,F:349.2,G:392};
  const q=0.42,song=[['E',1],['E',1],['F',1],['G',1],['G',1],['F',1],['E',1],['D',1],['C',1],['C',1],['D',1],['E',1],['E',1.5],['D',0.5],['D',2],
    ['E',1],['E',1],['F',1],['G',1],['G',1],['F',1],['E',1],['D',1],['C',1],['C',1],['D',1],['E',1],['D',1.5],['C',0.5],['C',2]];
  let w=0.05;for(const [n,d] of song){melody.push(tone(N[n],d*q*1.4,w,'triangle',0.16));w+=d*q}
  for(let k=0;k<8;k++)melody.push(tone([130.8,98,130.8,98,130.8,98,98,130.8][k],q*3.6,0.05+k*q*4,'sine',0.08));
}
/* ---------- objets tenus et manger ---------- */
let polLights=[],polSlide=-9,siren=false,sirenT=0;let pose=null,eat=null,tvOn=null,fxs={speed:1,until:0,label:''},outfitI=0;const crumbs=[];
function makeItem(k){
  if(typeof DISH!=='undefined'&&DISH[k])return makeDish(k);
  if(k.startsWith('toutou_'))return toutouItem(k.slice(7));
  const g=new THREE.Group();const add=(geo,c,x,y,z,r=0.6)=>{const m=new THREE.Mesh(geo,typeof c==='number'?M(c,r):c);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m};
  if(k==='pizza'){
    const sh=new THREE.Shape();sh.moveTo(-0.15,0);sh.lineTo(0.15,0);sh.lineTo(0,0.34);sh.closePath();
    add(new THREE.ExtrudeGeometry(sh,{depth:0.025,bevelEnabled:false}),0xe3b05c,0,0,0);
    add(new THREE.ExtrudeGeometry(sh,{depth:0.012,bevelEnabled:false}),0xffcf3f,0,0.02,0.022).scale.set(0.88,0.9,1);
    add(new THREE.BoxGeometry(0.32,0.05,0.045),0xc98a3a,0,0,0.015);
    for(const [x,y] of [[-0.05,0.08],[0.05,0.11],[0,0.2]])add(new THREE.CylinderGeometry(0.032,0.032,0.012,12).rotateX(PI/2),0xb3261e,x,y,0.038);
    g.rotation.x=-PI/2.4;
  }else if(k==='slush'){
    add(new THREE.CylinderGeometry(0.075,0.055,0.22,16),new THREE.MeshStandardMaterial({color:0x2f7bff,roughness:0.25,emissive:0x0a2a66}),0,0.1,0);
    add(new THREE.SphereGeometry(0.076,16,8,0,PI*2,0,PI/2),0xdbeeff,0,0.21,0);
    add(new THREE.CylinderGeometry(0.01,0.01,0.22,6),0xe0242c,0.02,0.3,0).rotation.z=-0.2;
  }else if(k==='cafe'){
    add(new THREE.CylinderGeometry(0.06,0.047,0.17,16),0xffffff,0,0.08,0);
    add(new THREE.CylinderGeometry(0.0625,0.055,0.07,16),0x8b5a2b,0,0.07,0,0.9);
    add(new THREE.CylinderGeometry(0.064,0.064,0.025,16),0x2b2b2b,0,0.175,0);
  }else if(k==='apple'){
    add(new THREE.SphereGeometry(0.075,16,12),M(0xc8102e,0.35),0,0.07,0).scale.set(1,0.92,1);
    add(new THREE.CylinderGeometry(0.006,0.008,0.05,6),0x5a3a1a,0,0.15,0);
    add(new THREE.SphereGeometry(0.025,8,6),0x3c8d2f,0.025,0.15,0).scale.set(1.4,0.4,0.8);
  }else if(k==='chips'){
    add(new THREE.BoxGeometry(0.17,0.22,0.05),M(0xf2c22e,0.4),0,0.11,0);add(new THREE.BoxGeometry(0.172,0.06,0.052),0xc81e1e,0,0.12,0);
  }else if(k==='energy'){
    add(new THREE.CylinderGeometry(0.036,0.036,0.14,16),M(0x1db954,0.25,0.7),0,0.07,0);add(new THREE.CylinderGeometry(0.037,0.037,0.04,16),M(0x111111,0.3,0.6),0,0.07,0);add(new THREE.CylinderGeometry(0.03,0.034,0.012,16),chrome,0,0.146,0);
  }else if(k==='soda'){
    add(new THREE.CylinderGeometry(0.07,0.052,0.2,16),M(0xd7261e,0.4),0,0.1,0);add(new THREE.CylinderGeometry(0.071,0.071,0.02,16),0xffffff,0,0.205,0);add(new THREE.CylinderGeometry(0.009,0.009,0.18,6),0xffffff,0.02,0.28,0).rotation.z=-0.2;
  }else if(k==='poutine'){
    add(new THREE.CylinderGeometry(0.12,0.085,0.08,18),M(0xf4f1e8,0.5),0,0.04,0.04);
    for(let i=0;i<10;i++){const f=add(new THREE.BoxGeometry(0.018,0.018,0.11),0xf2c14e,(Math.random()-0.5)*0.15,0.085,0.04+(Math.random()-0.5)*0.12);f.rotation.y=Math.random()*3}
    add(new THREE.SphereGeometry(0.09,14,8),M(0x6b3a17,0.2),0,0.08,0.04).scale.set(1,0.3,1);
    for(let i=0;i<6;i++)add(new THREE.SphereGeometry(0.016,6,5),0xf7f3e3,(Math.random()-0.5)*0.12,0.105,0.04+(Math.random()-0.5)*0.1);
  }else if(k==='donut'){
    add(new THREE.TorusGeometry(0.065,0.032,10,20),0xc58a45,0,0.06,0).rotation.x=PI/2;
    const ic=add(new THREE.TorusGeometry(0.065,0.026,10,20),M(0xf48fb1,0.3),0,0.075,0);ic.rotation.x=PI/2;
  }else if(k==='muffin'){
    add(new THREE.CylinderGeometry(0.055,0.042,0.065,14),0xd8cfc0,0,0.033,0);add(new THREE.SphereGeometry(0.062,14,8),0xa36a33,0,0.075,0).scale.set(1,0.7,1);
    for(let i=0;i<5;i++)add(new THREE.SphereGeometry(0.01,6,4),0x2b2a6b,Math.cos(i*1.3)*0.035,0.105,Math.sin(i*1.3)*0.035);
  }else if(k==='choco'){
    add(new THREE.CylinderGeometry(0.06,0.047,0.16,16),0xffffff,0,0.08,0);add(new THREE.CylinderGeometry(0.0625,0.055,0.07,16),0x8e1e2a,0,0.07,0);add(new THREE.SphereGeometry(0.055,12,8),0xffffff,0,0.17,0).scale.set(1,0.6,1);
  }else if(k==='icecream'){
    add(new THREE.ConeGeometry(0.05,0.16,14).rotateX(PI),0xd9a35a,0,0.08,0);add(new THREE.SphereGeometry(0.055,14,10),0xfff3d6,0,0.18,0);add(new THREE.SphereGeometry(0.05,14,10),0xf48fb1,0,0.26,0);
  }else if(k==='popsicle'){
    add(new THREE.BoxGeometry(0.07,0.14,0.035),M(0xc2185b,0.3),0,0.15,0);add(new THREE.BoxGeometry(0.015,0.09,0.008),0xe0c08a,0,0.05,0);
  }else if(k==='hotdog'){
    add(new THREE.CapsuleGeometry(0.035,0.16,4,10).rotateZ(PI/2),0xe0a960,0,0.05,0.06);add(new THREE.CapsuleGeometry(0.022,0.2,4,10).rotateZ(PI/2),0xa8432a,0,0.08,0.06);add(new THREE.BoxGeometry(0.17,0.008,0.012),0xf2c200,0,0.1,0.06);
  }else if(k==='lemonade'){
    add(new THREE.CylinderGeometry(0.065,0.05,0.19,16),new THREE.MeshStandardMaterial({color:0xfff176,roughness:0.15,transparent:true,opacity:0.85}),0,0.095,0);add(new THREE.CylinderGeometry(0.008,0.008,0.18,6),0x43a047,0.02,0.24,0).rotation.z=-0.2;
  }else if(['pina','mojito','daiquiri','water'].includes(k)){
    const lc={pina:0xfff3c4,mojito:0xc5e8a7,daiquiri:0xf06292,water:0xe3f2fd}[k];
    add(new THREE.CylinderGeometry(0.065,0.04,0.2,16),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.35,roughness:0.05}),0,0.1,0);
    add(new THREE.CylinderGeometry(0.058,0.038,0.16,16),M(lc,0.3),0,0.09,0);
    if(k!=='water'){add(new THREE.ConeGeometry(0.08,0.04,10),M([0xe91e63,0x00bcd4,0xffeb3b][k.length%3],0.5),0.03,0.27,0);add(new THREE.CylinderGeometry(0.004,0.004,0.12,4),0x8d6e63,0.03,0.22,0);
      add(new THREE.CylinderGeometry(0.035,0.035,0.01,12).rotateZ(PI/2),M(k==='mojito'?0x7cb342:0xffc107,0.4),0.06,0.19,0)}
    add(new THREE.CylinderGeometry(0.006,0.006,0.2,5),0xffffff,-0.02,0.2,0).rotation.z=0.2;
  }else if(k==='beer'){
    add(new THREE.LatheGeometry([[0,0],[0.035,0],[0.037,0.12],[0.03,0.16],[0.013,0.2],[0.013,0.24],[0,0.24]].map(([r,y])=>new THREE.Vector2(r,y)),14),M(0x6d3b0b,0.15),0,0,0);
    add(new THREE.CylinderGeometry(0.038,0.038,0.05,14),0xf5f0e1,0,0.07,0);
  }else if(k==='newspaper'){
    add(new THREE.BoxGeometry(0.34,0.24,0.01),M(0xeeeeee,0.9),0,0.13,0.04);for(let i=0;i<5;i++)add(new THREE.BoxGeometry(0.28,0.012,0.012),M(0x444444,0.9),0,0.04+i*0.04,0.047);
  }else if(k==='comic'){
    add(new THREE.BoxGeometry(0.2,0.27,0.015),M(0xffeb3b,0.6),0,0.14,0.04);add(new THREE.BoxGeometry(0.17,0.08,0.017),M(0xe53935,0.6),0,0.22,0.04);
  }else if(k==='book'){
    for(const s2 of [-1,1]){const pg=add(new THREE.BoxGeometry(0.15,0.2,0.02),M(0xfaf6ea,0.8),s2*0.075,0.12,0.05);pg.rotation.y=-s2*0.35}add(new THREE.BoxGeometry(0.32,0.21,0.015),M(0x8e2b23,0.6),0,0.12,0.03);
  }else if(k==='grapes'){
    for(let i=0;i<14;i++){const row=Math.floor(Math.sqrt(i*2)),a=i*2.4;add(new THREE.SphereGeometry(0.03,8,6),M(0x5e2a84,0.3),Math.cos(a)*0.012*(5-row),0.2-row*0.04,Math.sin(a)*0.012*(5-row))}
    add(new THREE.CylinderGeometry(0.006,0.006,0.06,5),0x5a3a1a,0,0.24,0);
  }else if(k==='pizzabox'){
    add(new THREE.BoxGeometry(0.42,0.05,0.42),M(0xc9a26b,0.9),0,0.025,0.1);add(new THREE.CylinderGeometry(0.19,0.19,0.012,24),0xffcf3f,0,0.056,0.1);
    for(let i=0;i<6;i++)add(new THREE.CylinderGeometry(0.03,0.03,0.01,10),0xb3261e,Math.cos(i)*0.11,0.064,0.1+Math.sin(i)*0.11);
  }else{
    add(new THREE.CylinderGeometry(0.17,0.15,0.02,24),0xffffff,0,0.01,0.05,0.3);
    for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.12,0.12,0.026,20),0xd9a35a,0,0.035+i*0.027,0.05,0.8);
    add(new THREE.CylinderGeometry(0.1,0.11,0.008,20),M(0x8a3f0a,0.15),0,0.12,0.05);
    add(new THREE.BoxGeometry(0.04,0.02,0.04),0xfff2a8,0,0.13,0.05);
  }
  return g;
}
const DRINK=new Set(['pina','mojito','daiquiri','beer','water','soda','slush','cafe','choco','lemonade','energy']);
const CRUMB={pina:0xfff3c4,mojito:0xc5e8a7,daiquiri:0xf06292,beer:0xf5f0e1,water:0xe3f2fd,grapes:0x5e2a84,icecream:0xfff3d6,popsicle:0xc2185b,hotdog:0xe0a960,lemonade:0xfff176,pizza:0xe3b05c,slush:0x9fd0ff,cafe:0x6b4226,apple:0xf3e3b0,crepes:0xd9a35a,chips:0xf2c22e,energy:0x9be7b4,soda:0xd7261e,poutine:0xf2c14e,donut:0xc58a45,muffin:0xa36a33,choco:0x6b3a17,pizzabox:0xe3b05c};
const BITES={pizzabox:6,poutine:4};
/* ---------- frigo et four : beaucoup de choix ---------- */
const DISH={
 spaghetti:{n:'Spaghetti sauce à la viande',plate:1,food:[0xf2d27a,0xb3261e],shape:'mound',msg:'Spaghetti comme chez nonna!',fx:[1.3,25,'Plein d\'énergie']},
 pate:{n:'Pâté chinois',plate:1,food:[0xf5e6b8,0xf2c94c,0x8d5a3b],shape:'layers',msg:'Steak, blé d\'Inde, patates : le classique!',fx:[1.3,30,'Réconforté']},
 tourtiere:{n:'Tourtière du Lac',plate:1,food:[0xd9a35a,0x8d5a3b],shape:'pie',msg:'Une tourtière comme au Lac-Saint-Jean!',fx:[1.3,30,'Bien nourri']},
 soupe:{n:'Soupe aux pois',bowl:1,food:[0xd9c34a],shape:'bowl',msg:'Une bonne soupe aux pois chaude.',fx:[1.15,20,'Au chaud']},
 lasagne:{n:'Lasagne gratinée',plate:1,food:[0xe8b04a,0xb3261e,0xfff3c4],shape:'layers',msg:'Lasagne bien gratinée!',fx:[1.3,25,'Repu']},
 oeufs:{n:'Déjeuner œufs-bacon',plate:1,food:[0xffffff,0xffc107,0xb5502a],shape:'breakfast',msg:'Œufs, bacon et rôties : bon matin!',fx:[1.25,25,'Bien déjeuné']},
 pancakes:{n:'Pancakes au sirop',plate:1,food:[0xd9a35a,0x8a3f0a],shape:'stack',msg:'Pancakes au sirop d\'érable!',fx:[1.4,25,'Sirop d\'érable']},
 pain:{n:'Pain doré',plate:1,food:[0xe0b060,0xffffff],shape:'toast',msg:'Pain doré à la cannelle.',fx:[1.2,15,'Sucré']},
 gateau:{n:'Gâteau au chocolat',plate:1,food:[0x4e2a14,0xfff3e0],shape:'cake',msg:'Gâteau au chocolat fondant!',fx:[1.3,20,'Sucre']},
 biscuits:{n:'Biscuits aux pépites',plate:1,food:[0xd9a35a,0x3e2723],shape:'cookies',msg:'Biscuits tout chauds du four!',fx:[1.2,15,'Sucre']},
 pouding:{n:'Pouding chômeur',bowl:1,food:[0xe8c070,0x8a3f0a],shape:'bowl',msg:'Pouding chômeur au sirop d\'érable!',fx:[1.3,25,'Sirop d\'érable']},
 brownie:{n:'Brownies',plate:1,food:[0x3e2010],shape:'cake',msg:'Des brownies bien fudgy.',fx:[1.25,15,'Chocolat']},
 poulet:{n:'Poulet rôti et patates',plate:1,food:[0xc8812a,0xf5e6b8],shape:'roast',msg:'Poulet rôti du dimanche!',fx:[1.35,30,'Repu']},
 macaroni:{n:'Macaroni au fromage',bowl:1,food:[0xffb300],shape:'bowl',msg:'Macaroni au fromage crémeux!',fx:[1.2,20,'Fromage']},
 sandwich:{n:'Sandwich jambon-fromage',plate:1,food:[0xe8c890,0xf48fb1,0xffd54f],shape:'sandwich',msg:'Un bon sandwich!',fx:[1.2,15,'Rassasié']},
 yogourt:{n:'Yogourt aux fraises',bowl:1,food:[0xf8bbd0],shape:'bowl',msg:'Yogourt aux fraises bien frais.',fx:[1.15,12,'Léger']},
 fromage:{n:'Fromage cheddar',plate:1,food:[0xffc107],shape:'wedge',msg:'Du bon cheddar de chez nous.',fx:[1.15,12,'Fromage']},
 banane:{n:'Banane',food:[0xffeb3b],shape:'banana',msg:'Une banane bien mûre.',fx:[1.2,12,'Potassium']},
 carottes:{n:'Carottes',plate:1,food:[0xff7043],shape:'sticks',msg:'Crounch! Bon pour les yeux.',fx:[1.15,12,'Vitamines']},
 restes:{n:'Restes de pizza froide',plate:1,food:[0xffcf3f,0xb3261e],shape:'slice',msg:'La pizza froide, c\'est encore meilleur!',fx:[1.3,15,'Pizza']},
 painfrais:{n:'Pain frais St-Méthode',food:[0xc68642],shape:'loaf',msg:'Pain blanc tout chaud de l\'usine!',fx:[1.3,20,'Pain chaud']},
 lait:{n:'Verre de lait',glass:0xffffff,msg:'Un grand verre de lait frais.',fx:[1.1,12,'Os solides'],drink:1},
 jus:{n:'Jus d\'orange',glass:0xffa726,msg:'Jus d\'orange plein de vitamines!',fx:[1.2,12,'Vitamines'],drink:1},
 laitchoco:{n:'Lait au chocolat',glass:0x6d4c41,msg:'Lait au chocolat bien froid!',fx:[1.2,12,'Chocolat'],drink:1},
 the:{n:'Thé glacé',glass:0xbf6c1d,msg:'Thé glacé à la pêche.',fx:[1.15,12,'Rafraîchi'],drink:1},
};
for(const k in DISH){if(DISH[k].drink)DRINK.add(k);CRUMB[k]=DISH[k].food?DISH[k].food[0]:DISH[k].glass}
function makeDish(k){const D=DISH[k],g=new THREE.Group(),add=(geo,c,x,y,z,r=0.6)=>{const m=new THREE.Mesh(geo,typeof c==='number'?M(c,r):c);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m};const F=D.food||[];
  if(D.glass){add(new THREE.CylinderGeometry(0.055,0.045,0.17,16),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.35,roughness:0.05}),0,0.085,0);add(new THREE.CylinderGeometry(0.05,0.042,0.14,16),D.glass,0,0.072,0,0.3);return g}
  if(D.plate)add(new THREE.CylinderGeometry(0.17,0.14,0.02,24),0xffffff,0,0.01,0.05,0.3);
  if(D.bowl){add(new THREE.SphereGeometry(0.12,16,10,0,PI*2,PI/2,PI/2),0xffffff,0,0.12,0.05,0.3).scale.y=0.8;add(new THREE.CylinderGeometry(0.11,0.11,0.01,18),F[0],0,0.1,0.05,0.4);if(F[1])add(new THREE.CylinderGeometry(0.06,0.06,0.012,14),F[1],0.02,0.105,0.05,0.2);return g}
  const s=D.shape,y0=0.02,z=0.05;
  if(s==='mound'){add(new THREE.SphereGeometry(0.11,14,8,0,PI*2,0,PI/2),F[0],0,y0,z).scale.y=0.6;add(new THREE.SphereGeometry(0.07,12,6,0,PI*2,0,PI/2),F[1],0,y0+0.05,z).scale.y=0.5}
  else if(s==='layers'){F.forEach((c,i)=>add(new THREE.BoxGeometry(0.18,0.03,0.13),c,0,y0+0.015+i*0.03,z))}
  else if(s==='pie'){add(new THREE.CylinderGeometry(0.13,0.11,0.06,20),F[0],0,y0+0.03,z);for(let i=0;i<3;i++)add(new THREE.BoxGeometry(0.2,0.008,0.012),F[1],0,y0+0.062,z-0.05+i*0.05).rotation.y=0.6}
  else if(s==='breakfast'){add(new THREE.CylinderGeometry(0.05,0.05,0.01,14),F[0],-0.05,y0+0.005,z);add(new THREE.SphereGeometry(0.022,10,6),F[1],-0.05,y0+0.01,z).scale.y=0.5;for(let i=0;i<2;i++)add(new THREE.BoxGeometry(0.13,0.008,0.025),F[2],0.06,y0+0.006,z-0.02+i*0.04);add(new THREE.BoxGeometry(0.08,0.015,0.08),0xd9a35a,0.02,y0+0.008,z+0.08)}
  else if(s==='stack'){for(let i=0;i<4;i++)add(new THREE.CylinderGeometry(0.1,0.1,0.02,20),F[0],0,y0+0.012+i*0.022,z,0.8);add(new THREE.CylinderGeometry(0.085,0.095,0.006,20),M(F[1],0.15),0,y0+0.1,z)}
  else if(s==='toast'){for(let i=0;i<2;i++)add(new THREE.BoxGeometry(0.11,0.02,0.1),F[0],-0.03+i*0.06,y0+0.012+i*0.02,z);add(new THREE.SphereGeometry(0.02,8,6),F[1],0.03,y0+0.05,z)}
  else if(s==='cake'){const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(0.13,-0.06);sh.lineTo(0.13,0.06);sh.closePath();const c=add(new THREE.ExtrudeGeometry(sh,{depth:0.08,bevelEnabled:false}),F[0],-0.06,y0,z+0.04);c.rotation.x=-PI/2;if(F[1]){const c2=add(new THREE.ExtrudeGeometry(sh,{depth:0.012,bevelEnabled:false}),F[1],-0.06,y0+0.08,z+0.04);c2.rotation.x=-PI/2}}
  else if(s==='cookies'){for(let i=0;i<4;i++){add(new THREE.CylinderGeometry(0.04,0.04,0.012,14),F[0],Math.cos(i*1.6)*0.06,y0+0.008+i*0.004,z+Math.sin(i*1.6)*0.06);for(let j=0;j<3;j++)add(new THREE.SphereGeometry(0.007,5,4),F[1],Math.cos(i*1.6)*0.06+(j-1)*0.015,y0+0.016+i*0.004,z+Math.sin(i*1.6)*0.06)}}
  else if(s==='roast'){add(new THREE.SphereGeometry(0.07,12,8),F[0],-0.03,y0+0.04,z).scale.set(1.2,0.8,1);for(let i=0;i<3;i++)add(new THREE.SphereGeometry(0.025,8,6),F[1],0.08,y0+0.02,z-0.04+i*0.04)}
  else if(s==='sandwich'){F.slice().reverse().forEach((c,i)=>{});add(new THREE.BoxGeometry(0.13,0.02,0.11),F[0],0,y0+0.01,z);add(new THREE.BoxGeometry(0.135,0.012,0.115),F[1],0,y0+0.026,z);add(new THREE.BoxGeometry(0.135,0.01,0.115),F[2],0,y0+0.037,z);add(new THREE.BoxGeometry(0.13,0.02,0.11),F[0],0,y0+0.052,z)}
  else if(s==='wedge'){const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(0.12,0.05);sh.lineTo(0,0.1);sh.closePath();const w=add(new THREE.ExtrudeGeometry(sh,{depth:0.06,bevelEnabled:false}),F[0],-0.04,y0,z+0.05);w.rotation.x=-PI/2}
  else if(s==='banana'){const b=add(new THREE.TorusGeometry(0.08,0.022,8,16,PI*0.8),F[0],0,0.08,0);b.rotation.z=PI*0.1}
  else if(s==='sticks'){for(let i=0;i<5;i++){const c=add(new THREE.CylinderGeometry(0.008,0.012,0.12,6).rotateZ(PI/2),F[0],0,y0+0.012,z-0.04+i*0.02);c.rotation.y=(i-2)*0.15}}
  else if(s==='loaf'){add(new THREE.BoxGeometry(0.22,0.11,0.12),F[0],0,0.08,0);add(new THREE.CylinderGeometry(0.06,0.06,0.22,12).rotateZ(PI/2),F[0],0,0.13,0)}
  else if(s==='slice'){const sh=new THREE.Shape();sh.moveTo(-0.07,0);sh.lineTo(0.07,0);sh.lineTo(0,0.15);sh.closePath();const p=add(new THREE.ExtrudeGeometry(sh,{depth:0.015,bevelEnabled:false}),F[0],0,y0,z+0.07);p.rotation.x=-PI/2;for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.014,0.014,0.006,8),F[1],(i-1)*0.025,y0+0.018,z+0.03-i*0.025)}
  return g}
const FRIDGE=['lait','jus','laitchoco','the','water','soda','lemonade','beer','yogourt','fromage','sandwich','restes','apple','banane','grapes','carottes','icecream','popsicle','pouding','gateau'];
const OVEN=['crepes','pancakes','oeufs','pain','spaghetti','pate','tourtiere','lasagne','poulet','macaroni','soupe','pizza','biscuits','brownie','muffin','hotdog'];
const FOODN={crepes:'Crêpes au sirop d\'érable',pizza:'Pizza maison',muffin:'Muffins aux bleuets',hotdog:'Hot-dogs',water:'Eau froide',soda:'Liqueur',lemonade:'Limonade',beer:'Bière',apple:'Pomme',grapes:'Raisins',icecream:'Crème glacée',popsicle:'Popsicle'};
const foodName=k=>DISH[k]?DISH[k].n:FOODN[k]||k;
function fridgeMenu(){panel('Frigo · que veux-tu prendre?','<div class="gbtns">'+FRIDGE.map(k=>`<button data-a="${k}"><b>${foodName(k)}</b></button>`).join('')+'</div>',k=>{closeMenu();noise(0.25,600,0.08);hold(k);toast(foodName(k)+(DRINK.has(k)?' : bonne gorgée!':' : bon appétit!'))})}
function ovenMenu(){panel('Cuisinière · que veux-tu cuisiner?','<div class="gbtns">'+OVEN.map(k=>`<button data-a="${k}"><b>${foodName(k)}</b></button>`).join('')+'</div>',k=>{closeMenu();toast('Ça cuit… '+foodName(k));sizzle();setTimeout(()=>sizzle(),900);setTimeout(()=>{tone(1320,0.15,0,'sine',0.08);tone(1320,0.15,0.25,'sine',0.08);hold(k);toast(foodName(k)+' : c\'est prêt!')},2200)})}

function hold(kind){if(eat&&eat.m.parent)eat.m.parent.remove(eat.m);if(['book','newspaper','comic'].includes(kind)||kind.startsWith('toutou_')){const m=makeItem(kind);m.scale.setScalar(1.5);m.position.set(0,-0.66,0.12);player.userData.arms[1].add(m);eat={m,kind,t:0,noeat:true};return}const m=makeItem(kind);m.scale.setScalar(1.5);const bb=new THREE.Box3().setFromObject(m),dr=DRINK.has(kind),flat=!dr&&bb.min.z<-0.25,ft=flat?0:dr?-1.35:-0.45,c0=Math.cos(ft),s0=Math.sin(ft);let top;if(flat)top={py:(bb.min.y+bb.max.y)/2*c0,pz:bb.min.z};else{const Y=bb.max.y,Zb=bb.min.z;top={py:Y*c0-Zb*s0,pz:Y*s0+Zb*c0}}const fo=player.userData.arms[1].userData.fore;m.userData.q0=m.quaternion.clone();m.position.set(0,-0.35,0.07);fo.add(m);eat={m,kind,t:-0.6,bit:-1,top,ft}}
function bite(){
  if(DRINK.has(eat.kind)){noise(0.2,420,0.22);return}
  crunch();const hp=new THREE.Vector3(0,1.54,0.18).applyMatrix4(player.matrixWorld);
  for(let i=0;i<7;i++){const m=new THREE.Mesh(gc('crumb',()=>new THREE.BoxGeometry(0.04,0.04,0.04)),M(CRUMB[eat.kind]));m.position.copy(hp);scene.add(m);crumbs.push({m,v:new THREE.Vector3((Math.random()-0.5)*2,Math.random()*1.5,(Math.random()-0.5)*2),life:0.9})}
}
function dust(p,sp){const n=Math.min(16,6+sp*0.8|0);for(let i=0;i<n;i++){const m=new THREE.Mesh(gc('dust',()=>new THREE.SphereGeometry(0.055,6,4)),M(0xd6cdbd,1));m.position.set(p.x,p.y+0.1,p.z);scene.add(m);const a=Math.random()*PI*2,v=1+Math.random()*2.5;crumbs.push({m,v:new THREE.Vector3(Math.cos(a)*v,0.6+Math.random()*1.2,Math.sin(a)*v),life:0.7,grow:true})}}
function setFx(sp,sec,label){fxs={speed:sp,until:t+sec,label}}
function finishEat(){
  const k=eat.kind;if(eat.m.parent)eat.m.parent.remove(eat.m);eat=null;
  if(k==='pizza'){setFx(1.5,20,'Énergie pizza');toast('Miam! Énergie pour 20 s')}
  else if(k==='cafe'){setFx(1.9,15,'Turbo café');toast('Turbo café! Tu cours super vite')}
  else if(k==='slush'){setFx(0.55,4,'Gelé');shake=0.7;const f=$('freeze');f.style.opacity=1;setTimeout(()=>f.style.opacity=0,1600);toast('BRAIN FREEZE!');tone(180,0.6,0,'sawtooth',0.05)}
  else if(k==='apple'){setFx(1.2,15,'Vitamines');toast('Croquant et santé!')}
  else if(k==='chips'){setFx(1.15,10,'Salé');toast('Croustillant!')}
  else if(k==='energy'){setFx(2.3,10,'Énergie extrême');shake=0.4;toast('WOUH! Ça fesse!')}
  else if(k==='soda'){setFx(1.1,8,'Sucre');toast('BURP!');tone(85,0.45,0,'sawtooth',0.08)}
  else if(k==='poutine'){setFx(1.35,40,'Poutine power');toast('Frites, fromage en grains et sauce brune!')}
  else if(k==='donut'){setFx(1.25,15,'Sucre');toast('Un beigne glacé à la fraise!')}
  else if(k==='muffin'){setFx(1.2,15,'Muffin');toast('Muffin aux bleuets du Lac!')}
  else if(k==='choco'){setFx(1.2,20,'Bien au chaud');toast('Chocolat chaud avec crème fouettée')}
  else if(k==='icecream'){setFx(1.2,20,'Rafraîchi');toast('Miam, ça rafraîchit!')}
  else if(k==='popsicle'){setFx(1.15,15,'Rafraîchi');toast('Langue toute rouge!')}
  else if(k==='hotdog'){setFx(1.3,25,'Bien bourré');toast('Un vrai hot-dog de plage!')}
  else if(k==='lemonade'){setFx(1.15,15,'Désaltéré');toast('Ahhh, bien froide!')}
  else if(['pina','mojito','daiquiri','beer'].includes(k)){drunkUntil=t+18;setFx(0.9,18,'Pompette');toast(['Santé!','Ça monte à la tête...','Ouh, ça tourne un peu!'][Math.floor(Math.random()*3)])}
  else if(k==='water'){setFx(1.1,10,'Hydraté');toast('Rafraîchissant!')}
  else if(k==='grapes'){setFx(0.7,12,'Envoûté');toast('Tu n\'as plus du tout envie de partir...')}
  else if(k==='pizzabox'){setFx(1.6,45,'Festin pizza');toast('Tu as mangé la pizza au complet!')}
  else if(DISH[k]){const D=DISH[k];setFx(...D.fx);toast(D.msg)}
  else{setFx(1.4,25,'Sirop d\'érable');toast('Délicieux!')}
}
function updateParts(dt){
  for(let i=ripples.length;i--;){const r=ripples[i];r.life-=dt;r.m.scale.multiplyScalar(1+dt*1.6);r.m.material.opacity=Math.max(0,r.life*0.5);if(r.life<=0){scene.remove(r.m);r.m.material.dispose();ripples.splice(i,1)}}
  for(let i=crumbs.length;i--;){const c=crumbs[i];c.life-=dt;c.v.y-=(c.bubble?0:c.grow?2:9)*dt;if(c.grow)c.m.scale.setScalar(0.7+(0.7-c.life)*1.8);c.m.position.addScaledVector(c.v,dt);if(c.m.position.y<0.02){c.m.position.y=0.02;c.v.set(0,0,0)}if(c.life<=0){scene.remove(c.m);crumbs.splice(i,1)}}
}
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
function solveMouth(py,pz,shx){const Tx=0.01,Ty=1.545-py,Tz=0.16-pz;let best=null,bd=1e9;
  for(let ax=-2;ax<=0.01;ax+=0.05)for(let ay=-1.4;ay<=0.4;ay+=0.05){const ca=Math.cos(ax),sa=Math.sin(ax),cb=Math.cos(ay),sb=Math.sin(ay);
    // R=Rx(ax)Ry(ay); coude = S + R*(0,-0.3,0)
    const ex=shx,ey=1.33-0.3*ca,ez=-0.3*sa;if(ez<0.04)continue;
    for(let fx=-3.1;fx<=-0.8;fx+=0.05){const cf=Math.cos(fx),sf=Math.sin(fx);const ly=-0.35*cf-0.07*sf,lz=-0.35*sf+0.07*cf;
      // R*(0,ly,lz): Ry*(0,ly,lz)=(sb*lz,ly,cb*lz); Rx: (x, ca*y-sa*z, sa*y+ca*z)
      const vx=sb*lz,vy=ca*ly-sa*cb*lz,vz=sa*ly+ca*cb*lz;const d=(ex+vx-Tx)**2+(ey+vy-Ty)**2+(ez+vz-Tz)**2;if(d<bd){bd=d;best={ax,ay,fx}}}}
  return best}
const _qa=new THREE.Quaternion(),_qb=new THREE.Euler();const MPOSE={};
function armMouth(arm,k,item,tilt,sx=1,top=0.12,T0){const fo=arm.userData.fore;let py,pz;if(typeof top==='object'){py=top.py;pz=top.pz}else{const a=T0??-1.3;py=top*Math.cos(a);pz=top*Math.sin(a)}const key=py.toFixed(2)+'_'+pz.toFixed(2)+'_'+arm.position.x.toFixed(2);const ps=MPOSE[key]||(MPOSE[key]=solveMouth(py,pz,Math.abs(arm.position.x)));
  const ax=-0.25+(ps.ax+0.25)*k,fx=-1.05+(ps.fx+1.05)*k;arm.rotation.set(ax,sx*ps.ay*k,sx*0.08*(1-k));if(fo)fo.rotation.x=fx;if(item){fo.updateMatrix();arm.updateMatrix();_qa.copy(arm.quaternion).multiply(fo.quaternion).invert();_qb.set(tilt||0,0,0);item.quaternion.copy(_qa).multiply(new THREE.Quaternion().setFromEuler(_qb));if(item.userData.q0)item.quaternion.multiply(item.userData.q0)}}
function updateEat(dt){
  if(!eat){const fo=player.userData.arms[1].userData.fore;if(fo&&fo.rotation.x&&!(emote&&emote.pisdj))fo.rotation.x=0;return}eat.t+=dt;const arm=player.userData.arms[1],cyc=0.9;
  if(eat.noeat){arm.rotation.x=-1.0;if(eat.t>4&&!(pose&&pose.extra==='read')){if(eat.m.parent)eat.m.parent.remove(eat.m);eat=null;arm.rotation.set(0,0,0.08)}return}
  const dr=DRINK.has(eat.kind),C=dr?1.9:1.5;
  const T0=dr?-1.35:eat.ft;if(eat.t<0){armMouth(arm,0,eat.m,0,1,eat.top,T0);return}const sc=eat.m.scale.x/1.5,tp={py:eat.top.py*sc,pz:eat.top.pz*sc};
  const k=Math.floor(eat.t/C),f=(eat.t%C)/C,up=f<0.28?ease(f/0.28):f<0.72?1:ease((1-f)/0.28);
  const tl=dr?-1.35*ease((f-0.25)/0.2)*(f<0.72?1:up):T0*up;armMouth(arm,up,eat.m,tl,1,tp,T0);
  if(f>0.5&&eat.bit!==k){eat.bit=k;bite();if(!dr)eat.m.scale.multiplyScalar(Math.pow(0.3,1/(BITES[eat.kind]||3)))}
  if(eat.t>C*(BITES[eat.kind]||3)){finishEat();if(arm.userData.fore)arm.userData.fore.rotation.x=0;arm.rotation.set(0,0,0.08)}
}
/* ---------- menus des commerces ---------- */
let menuK=null,menuPos=null,lastInt=-99;
const food=(c,item,msg)=>()=>buy(c,msg,item);
function loto(){if(money<2)return toast('Il te faut 2 $.');money-=2;const r=Math.random(),w=r<0.02?500:r<0.08?100:r<0.3?10:0;money+=w;hud();if(w){kaching();toast(w>=100?'JACKPOT! Tu gagnes '+w+' $!':'Tu gagnes '+w+' $')}else toast('Pas chanceux cette fois...')}
function withdraw(a){const v=a==='all'?bank:a;if(!v||bank<v)return toast('Pas assez dans ton compte.');bank-=v;money+=v;hud();kaching();toast('Tu retires '+v+' $')}
function interest(){const w=60-(t-lastInt);if(w>0)return toast('Reviens dans '+Math.ceil(w)+' s');if(!bank)return toast('Ton compte est vide.');const g=Math.max(1,Math.round(bank*0.1));bank+=g;lastInt=t;hud();toast('Intérêts : +'+g+' $')}
function paint(){if(money<20)return toast('Il te faut 20 $.');money-=20;hud();const p=[0xe74c3c,0x27ae60,0x8e44ad,0xf1c40f,0x1abc9c,0x111111,0xffffff,0xff6fa8],c=car.userData.bodyMat.color;c.set(p[(Math.max(0,p.indexOf(c.getHex()))+1+Math.floor(Math.random()*6))%p.length]);toast('Nouvelle couleur pour ta '+car.userData.n.toLowerCase()+'!')}
function wash(){if(money<5)return toast('Il te faut 5 $.');money-=5;hud();const m=car.userData.bodyMat;m.roughness=0.06;m.envMapIntensity=1.8;noise(1.2,3000,0.2);toast('Ta '+car.userData.n.toLowerCase()+' brille comme neuve!')}
function turbo(){if(money<50)return toast('Il te faut 50 $.');const u=car.userData;if(u.turbo>=3)return toast('Turbo déjà au maximum!');money-=50;hud();u.turbo=(u.turbo||0)+1;u.max+=6;u.acc+=4;toast('Turbo '+u.turbo+'/3 : '+u.max*5+' km/h')}
function buyCar(){if(money<120)return toast('Il te faut 120 $.');money-=120;hud();const ty=['berline','sport','pickup','jeep'][Math.floor(Math.random()*4)],c=[0xe74c3c,0x27ae60,0x8e44ad,0xf1c40f,0x1abc9c,0x111111,0xffffff,0xff6fa8][Math.floor(Math.random()*8)];
  const k=makeCar(c,ty);let x=30;while(cars.some(o=>Math.hypot(o.position.x-x,o.position.z-2.5)<5))x-=5.5;k.position.set(x,0,2.5);k.rotation.y=k.userData.h=-PI/2;k.userData.spawn=[x,2.5,-PI/2];cars.push(k);kaching();toast('Ta nouvelle '+k.userData.n.toLowerCase()+' t\'attend devant le garage!')}
const MENUS={
  salonp:{t:'Produits capillaires',items:[['Gel coiffant',3,()=>buy(3,'Cheveux bien en place!'),'Tenue extra-forte'],['Fixatif',4,()=>buy(4,'Pschhht! Coiffure figée.'),'Résiste au vent de Beauce'],['Shampoing de luxe',6,()=>buy(6,'Tes cheveux sentent la vanille.'),'Brillance garantie'],['Coloration surprise',5,()=>{if(money<5)return toast('Pas assez d\'argent.');money-=5;hud();kaching();plook.hair=HAIR_C[Math.floor(Math.random()*HAIR_C.length)][1];rebuildPlayer();toast('Surprise! Nouvelle couleur!')},'Couleur au hasard!']]},
  depanneur:{t:'Dépanneur',items:[['Slush aux bleuets',5,food(5,'slush','Une slush!'),'Brain freeze garanti'],['Chips au ketchup',3,food(3,'chips','Un sac de chips!'),'Un petit creux'],['Boisson énergisante',4,food(4,'energy','Une canette d\'énergie!'),'Super vitesse 10 s'],['Liqueur',2,food(2,'soda','Une liqueur!'),'Attention au rot'],['Billet de loto',2,loto,'Gagne jusqu\'à 500 $',true]]},
  pizzeria:{t:'Pizzeria',items:[['Pointe de pizza',5,food(5,'pizza','Une pointe toute garnie!'),'Énergie 20 s'],['Poutine',8,food(8,'poutine','Une poutine bien chaude!'),'Le classique du Québec'],['Pizza complète',15,food(15,'pizzabox','Une pizza large!'),'Festin : vitesse 45 s'],['Liqueur',2,food(2,'soda','Une liqueur!'),'Format géant']]},
  cafe:{t:'Café',items:[['Latte',3,food(3,'cafe','Un latte bien chaud.'),'Turbo café 15 s'],['Chocolat chaud',3,food(3,'choco','Un chocolat chaud!'),'Avec crème fouettée'],['Beigne glacé',2,food(2,'donut','Un beigne!'),'Glaçage à la fraise'],['Muffin aux bleuets',3,food(3,'muffin','Un muffin!'),'Tout frais du matin']]},
  banque:{t:'Banque',items:[['Déposer tout',0,()=>{if(!money)return toast('Rien à déposer.');bank+=money;money=0;hud();kaching();toast('Argent déposé!')},'Ton argent en sécurité',true],['Retirer 20 $',0,()=>withdraw(20),'',true],['Retirer tout',0,()=>withdraw('all'),'',true],['Collecter les intérêts',0,interest,'+10 % chaque minute',true]]},
  bar:{t:'Bar',items:[['Piña colada',6,food(6,'pina','Une piña colada!'),'Ananas et noix de coco'],['Mojito',6,food(6,'mojito','Un mojito bien frais!'),'Menthe et lime'],['Daiquiri aux fraises',6,food(6,'daiquiri','Un daiquiri!'),'Rose et sucré'],['Bière froide',4,food(4,'beer','Une bière froide!'),'Locale, bien sûr'],['Eau pétillante',2,food(2,'water','De l\'eau pétillante.'),'Sans alcool']]},
  creme:{t:'Crèmerie de la plage',items:[['Cornet vanille-fraise',3,food(3,'icecream','Un gros cornet!'),'Ça rafraîchit'],['Popsicle aux cerises',2,food(2,'popsicle','Un popsicle!'),'Fond vite au soleil'],['Hot-dog moutarde',4,food(4,'hotdog','Un hot-dog!'),'Le classique du bord de l\'eau'],['Limonade',2,food(2,'lemonade','Une limonade!'),'Bien froide']]},
  garage:{t:'Garage',items:[['Acheter une auto',120,buyCar,'Un modèle surprise devant le garage',true],['Modifier ton auto',0,()=>toast('Entre au volant de ton auto par la grande porte de garage!'),'Peinture, jantes, néons, aileron, turbo…',true]]},
};
function openMenu(k){menuK=k;const Mn=MENUS[k];$('mtitle').textContent=Mn.t;$('mlist').innerHTML=Mn.items.map((it,i)=>`<button data-i="${i}"><b>${it[0]}</b><span>${it[1]?it[1]+' $':''}</span>${it[3]?`<small>${it[3]}</small>`:''}</button>`).join('');$('menu').hidden=false;menuPos=[player.position.x,player.position.z]}
function closeMenu(){$('menu').hidden=true;menuK=null;radioMenu=false;$('menu').classList.remove('dress','wkm')}
$('mlist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!menuK)return;if(menuK==='custom'){if(b.dataset.a&&customFn)customFn(b.dataset.a);return}const it=MENUS[menuK].items[+b.dataset.i];it[2]();if(!it[4])closeMenu();else $('mtitle').textContent=MENUS[menuK].t+' · '+money+' $'});
$('mclose').addEventListener('click',closeMenu);
for(const ev of ['pointerdown','touchstart'])$('menu').addEventListener(ev,e=>e.stopPropagation());
/* ---------- coups de poing et plaquages ---------- */
let punchT=-9,tackleT=-9,lastShoveMsg=-9;
function tackle(n,dx,dz){tackleT=t;n.hit=t;n.v=new THREE.Vector3(dx*7,3.2,dz*7);n.spin=7+rnd()*5;noise(0.16,200,1);shake=Math.max(shake,0.35);toast(n.uniform?'Tu as plaqué le policier!':['Plaqué!','Touché!','Quel plaquage!'][Math.floor(rnd()*3)])}
function arrest(n){if(JAIL||!POL)return;JAIL={until:1e9};tone(1800,0.15,0,'square',0.06);tone(1200,0.3,0.18,'square',0.06);noise(0.12,2500,0.3,0.5);toast('🚨 Tu es en état d\'arrestation! Les menottes…');
  const g=n.g;g.rotation.y=Math.atan2(player.position.x-g.position.x,player.position.z-g.position.z);
  setTimeout(()=>fade(()=>{try{endEmote()}catch(e){}if(RIDE)try{rideEnd()}catch(e){}if(boating&&typeof leaveBoat==='function')try{leaveBoat()}catch(e){}
    if(driving){driving=false;player.visible=true;car.rotation.z=0;const {legs,arms}=player.userData;legs.forEach(l=>l.rotation.set(0,0,0));arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08)}
    try{standUp()}catch(e){}if(eat&&eat.m.parent){eat.m.parent.remove(eat.m);eat=null}
    if(n.home){g.position.set(n.home[0],n.home[3],n.home[1]);g.rotation.y=n.home[2]}walkAnim(g,0,0);
    jailNow('Clac! 🔒 Tu passes 20 secondes en cellule.')}),900)}
function jailNow(msg){roof=false;lh=false;loftOn=false;inside=POL.ip;setIndoor(true);player.position.set(POL.ox-3.9,0,POL.oz-5.6);player.rotation.set(0,0,0);face=0;camYaw=PI;snap=true;hud();
  JAIL={until:t+20,nx:t+5};noise(0.25,300,0.6);tone(180,0.15,0.05,'square',0.08);toast(msg)}
function jailPlayer(msg){if(JAIL)return;JAIL={until:1e9};fade(()=>{try{standUp()}catch(e){}jailNow(msg)})}
function updateJail(){if(!JAIL||JAIL.until>1e8)return;const P=player.position;
  if(inside!==POL.ip||driving||boating||RIDE){if(driving){driving=false;player.visible=true}if(RIDE)try{rideEnd()}catch(e){}inside=POL.ip;setIndoor(true);roof=false;lh=false;loftOn=false;P.set(POL.ox-3.9,0,POL.oz-5.6);snap=true;hud()}
  if(t<JAIL.until){P.x=Math.max(POL.ox-5.25,Math.min(POL.ox-2.6,P.x));P.z=Math.max(POL.oz-6.75,Math.min(POL.oz-5.15,P.z));if(P.y>1.2)P.y=1.2}
  if(t>=JAIL.nx&&t<JAIL.until-1){JAIL.nx=t+5;toast('🔒 Encore '+Math.ceil(JAIL.until-t)+' secondes en cellule…')}
  if(t>=JAIL.until){JAIL=null;fade(()=>{if(inside===POL.ip){player.position.set(POL.ox-3.9,0,POL.oz-4.0);face=PI;camYaw=PI;snap=true}toast('🔓 Tu es libéré! Sois sage cette fois…')});noise(0.2,400,0.4)}}
function punch(){
  if(mg){endMg();toast('Partie terminée');return}
  if(bb.on){endBB();return}
  if(carry)return;
  if(golf.on){endGolf(false);toast('Partie de mini-putt abandonnée');return}
  if(vb.on){volleyHit();return}
  if(driving||pose||t-punchT<0.45)return;endEmote();punchT=t;noise(0.09,700,0.25);
  const fx=Math.sin(face),fz=Math.cos(face),p=player.position;let hit=false,cop=false;
  for(const n of npcs){
    if(n.hit)continue;const dx=n.g.position.x-p.x,dz=n.g.position.z-p.z,d=Math.hypot(dx,dz);
    if(d<1.7&&(dx*fx+dz*fz)/(d||1)>0.35){hit=true;n.hit=t;const pk=t<strongUntil?1.8:1;n.v=new THREE.Vector3(fx*5.5*pk,3.8*pk,fz*5.5*pk);n.spin=6+rnd()*5;
      if(n.uniform){cop=true;toast('Hé! Pas le policier!')}}
  }
  if(hit){setTimeout(()=>{noise(0.14,220,0.9);shake=Math.max(shake,0.25)},120);if(!cop)toast(['Pow!','Bam!','K.O.!','Boum!'][Math.floor(rnd()*4)])}
}
let running=false;$('run').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();running=!running;$('run').classList.toggle('on',running);$('run').textContent=running?'Marcher':'Courir'});
$('punch').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();punch()});
addEventListener('keydown',e=>{if(e.target&&e.target.tagName==='INPUT')return;if((e.code==='KeyF'||e.code==='Space')&&$('intro').style.display==='none'){e.preventDefault();punch()}});
/* ---------- bateaux ---------- */
const boats=[];let boat=null,boating=false,motor=null,lastWake=0,lastSpray=0;
function makeBoat(type){
  const g=new THREE.Group(),jet=type==='jet',L=jet?2.7:5.2,W=jet?1.05:2.1,H=jet?0.55:0.85;
  const sh=new THREE.Shape(),hw=W/2;sh.moveTo(-hw*0.9,-L/2);sh.lineTo(hw*0.9,-L/2);sh.lineTo(hw,L*0.1);sh.quadraticCurveTo(hw*0.92,L*0.4,0,L/2);sh.quadraticCurveTo(-hw*0.92,L*0.4,-hw,L*0.1);sh.closePath();
  const ex=(d,b)=>{const q=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:4,curveSegments:16});q.rotateX(PI/2);q.translate(0,d,0);return q};
  const add=(geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o};
  const c1=jet?0x111418:0x1d3557,c2=jet?0xf2b705:0xf7f7f2;
  add(ex(H*0.45,0.1),M(c1,0.35));add(ex(H*0.55,0.1),M(c2,0.3),0,H*0.45,0);
  const dk=add(ex(0.04,0.02),TM(T.wood(0x9c6b3f),'teak',{roughness:0.6}),0,H+0.08,0);dk.scale.set(0.86,1,0.88);
  if(jet){
    add(new THREE.CapsuleGeometry(0.2,0.9,4,12).rotateX(PI/2),M(0x1b1b1b,0.6),0,H+0.25,-0.25);
    add(new THREE.BoxGeometry(0.08,0.45,0.08),M(0x222222,0.5),0,H+0.35,0.5).rotation.x=-0.4;
    add(new THREE.BoxGeometry(0.7,0.05,0.05),M(0x222222,0.5),0,H+0.58,0.6);
    add(new THREE.BoxGeometry(0.5,0.2,0.5),M(0xd62828,0.4),0,H+0.12,0.85).rotation.x=0.25;
  }else{
    add(new THREE.BoxGeometry(W*0.82,0.5,0.05),glassMat,0,H+0.42,L*0.16).rotation.x=-0.55;
    add(new THREE.BoxGeometry(0.6,0.6,0.5),M(0xf7f7f2,0.35),0.38,H+0.3,-0.05);
    add(new THREE.TorusGeometry(0.16,0.022,8,20),M(0x111111,0.4),0.38,H+0.72,0.12).rotation.x=-0.9;
    for(const x of [0.38,-0.38])add(new THREE.BoxGeometry(0.55,0.4,0.55),M(0xe9e1cf,0.7),x,H+0.2,-0.85);
    add(new THREE.BoxGeometry(W*0.8,0.4,0.6),M(0xe9e1cf,0.7),0,H+0.2,-L*0.38);
    add(new THREE.BoxGeometry(0.38,0.75,0.45),M(0x141414,0.4),0,H*0.75,-L/2-0.2);
    add(new THREE.CylinderGeometry(0.06,0.06,0.7,8),M(0x2a2a2a,0.5),0,0.05,-L/2-0.25);
    for(const sx of [-1,1])add(new THREE.CylinderGeometry(0.02,0.02,L*0.5,6).rotateX(PI/2),chrome,sx*hw*0.85,H+0.4,L*0.12);
  }
  g.rotation.order='YXZ';
  g.userData={type,L,W,H,h:0,vx:0,vz:0,w:0,st:0,max:jet?22:15,acc:jet?9:6,turn:jet?2.6:1.6,n:jet?'Motomarine':'Bateau à moteur',seat:jet?new THREE.Vector3(0,H+0.3,-0.2):new THREE.Vector3(0.38,H+0.3,-0.85)};
  scene.add(g);return g;
}
function moor(b){
  const u=b.userData,side=b.position.x>55.2?1:-1,tx=55.2+side*(1.3+u.W/2+0.15),tz=Math.max(57.5+u.L/2,Math.min(73.8-u.L/2,b.position.z));
  const th=Math.cos(u.h)>=0?0:PI;u.vx=u.vz=u.w=0;u.moor={tx,tz,th,side};
  if(!u.ropes){u.ropes=[0,1].map(()=>{const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]);const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xd8c79a}));scene.add(l);return l})}
  u.ropes.forEach(r=>r.visible=true);
}
function unmoor(b){const u=b.userData;u.moor=null;if(u.ropes)u.ropes.forEach(r=>r.visible=false)}
function updateMoor(b,dt){
  const u=b.userData,m=u.moor;if(!m)return;const k=Math.min(1,dt*2);
  b.position.x+=(m.tx-b.position.x)*k;b.position.z+=(m.tz-b.position.z)*k;u.h+=angDiff(u.h,m.th)*k;
  const fx=Math.sin(u.h),fz=Math.cos(u.h);
  u.ropes.forEach((r,i)=>{const s=i?0.38:-0.38,a=b.localToWorld(new THREE.Vector3(-m.side*u.W*0.42*(Math.cos(u.h)>=0?1:-1),u.H+0.15,u.L*s)),dx=55.2+m.side*1.25,dz=b.position.z+fz*u.L*s*1.15,p=r.geometry.attributes.position;
    p.setXYZ(0,a.x,a.y,a.z);p.setXYZ(1,(a.x+dx)/2,Math.min(a.y,0.6)-0.18,(a.z+dz)/2);p.setXYZ(2,dx,0.58,dz);p.needsUpdate=true});
}
function boatGround(b){
  const u=b.userData,fx=Math.sin(u.h),fz=Math.cos(u.h),bx=b.position.x+fx*u.L*0.45,bz=b.position.z+fz*u.L*0.45,sx=b.position.x-fx*u.L*0.45,sz=b.position.z-fz*u.L*0.45;
  const pen=(x,z)=>Math.max(0,61-z,...ISLES.map(I=>I.r+0.4-Math.hypot(x-I.x,z-I.z)));
  const pb=pen(bx,bz),ps=pen(sx,sz);return pb>=ps?{pen:pb,bow:true,p:new THREE.Vector3(bx,0,bz)}:{pen:ps,bow:false,p:new THREE.Vector3(sx,0,sz)};
}
let lastSand=0,lyreT=0,lyreI=0;
function floatBoat(b){
  const u=b.userData,fx=Math.sin(u.h),fz=Math.cos(u.h),p=b.position;
  const yb=waveY(p.x+fx*u.L*0.4,p.z+fz*u.L*0.4),ys=waveY(p.x-fx*u.L*0.4,p.z-fz*u.L*0.4),yl=waveY(p.x+fz*u.W*0.5,p.z-fx*u.W*0.5),yr=waveY(p.x-fz*u.W*0.5,p.z+fx*u.W*0.5);
  const spd=b===boat&&boating?Math.hypot(u.vx,u.vz):0;
  const gr=boatGround(b),gp=Math.min(1,gr.pen/2.5);
  p.y=(yb+ys)/2-u.H*0.4+Math.min(0.15,spd*0.008)+gp*0.32;
  b.rotation.set((-Math.atan2(yb-ys,u.L*0.8))*(1-gp)-Math.min(0.16,spd*0.011)-(gr.bow?1:-1)*gp*0.09,u.h,Math.atan2(yl-yr,u.W)-u.st*Math.min(1,spd/8)*(u.type==='jet'?0.38:0.14));
}
function boatBlocked(x,z,b){
  const u=b.userData,fx=Math.sin(u.h),fz=Math.cos(u.h);
  for(const s of [-0.45,0,0.45]){const px=x+fx*u.L*s,pz=z+fz*u.L*s;if(px<-380||px>380||pz<57.6||pz>398)return true;for(const I of ISLES)if(Math.hypot(px-I.x,pz-I.z)<(I.edge?I.edge-1.2:I.r-3.6))return true;for(const R of ROCKS)if(Math.hypot(px-R.x,pz-R.z)<R.r)return true;if(px>53.3&&px<57.1&&pz<74.8)return true}
  for(const o of boats)if(o!==b&&Math.hypot(o.position.x-x,o.position.z-z)<(u.L+o.userData.L)*0.38)return true;
  return false;
}
function board(b){
  unmoor(b);
  endEmote();standUp();swimming=false;dive=null;boat=b;boating=true;b.userData.st=0;camYaw=b.userData.h;
  const {arms,legs}=player.userData,jet=b.userData.type==='jet';legs[0].rotation.set(-PI/2+(jet?0.4:0),0,jet?-0.35:0);legs[1].rotation.set(-PI/2+(jet?0.4:0),0,jet?0.35:0);arms[0].rotation.set(-1.1,0,-0.08);arms[1].rotation.set(-1.1,0,0.08);
  try{const a=ac();if(a){const o=a.createOscillator(),f=a.createBiquadFilter(),g=a.createGain();o.type='sawtooth';o.frequency.value=50;f.type='lowpass';f.frequency.value=380;g.gain.value=0.035;o.connect(f).connect(g).connect(MASTER||a.destination);o.start();motor={o,g}}}catch(e){}
  hud();toast(b.userData.n+' : vitesse max '+b.userData.max*5+' km/h');
}
function leaveBoat(){
  const b=boat,u=b.userData,p=b.position;boating=false;u.vx*=0.2;u.vz*=0.2;u.st=0;
  if(motor){try{motor.o.stop()}catch(e){}motor=null}
  const {arms,legs}=player.userData;legs.forEach(l=>l.rotation.set(0,0,0));arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);
  face=u.h;player.rotation.set(0,face,0);
  const NI=ISLES.find(I=>Math.hypot(p.x-I.x,p.z-I.z)<I.r+8);
  if(NI){const di=Math.hypot(p.x-NI.x,p.z-NI.z),k=(NI.r-2.5)/di,x=NI.x+(p.x-NI.x)*k,z=NI.z+(p.z-NI.z)*k;player.position.set(x,landH(NI,x,z),z);toast('Bienvenue sur '+NI.n+'!')}
  else if(p.x>49&&p.x<61&&p.z<79){player.position.set(55.2,0.55,Math.max(57,Math.min(73.6,p.z)));moor(b);toast('Bateau amarré au quai')}
  else if(p.z<64){player.position.set(p.x,0,61.5)}
  else{player.position.set(p.x+Math.cos(u.h)*1.8,0,p.z-Math.sin(u.h)*1.8)}
  hud();
}
function updateBoat(dt,ix,iy){
  const b=boat,u=b.userData,fx=Math.sin(u.h),fz=Math.cos(u.h);
  let vf=u.vx*fx+u.vz*fz,vl=u.vx*fz-u.vz*fx;const thr=-iy;
  if(Math.abs(thr)>0.1)vf+=thr*(thr*vf<0?10:u.acc)*dt;else vf*=Math.exp(-dt*0.6);
  vf=Math.max(-4,Math.min(u.max,vf));vl*=Math.exp(-dt*1.4);
  {const g=boatGround(b);if(g.pen>0){const fwd=vf>0===(g.bow);if(fwd||Math.abs(thr)<0.1)vf*=Math.exp(-dt*(1.5+g.pen*5));else vf*=Math.exp(-dt*0.8);vl*=Math.exp(-dt*(2+g.pen*6));
    const sp=Math.abs(vf);if(sp>1.2&&t-lastSand>0.09){lastSand=t;dust(g.p,sp*1.5);noise(0.12,350,Math.min(0.5,sp*0.06))}
    if(g.pen>0.4&&!u.beachedMsg&&sp<0.6){u.beachedMsg=true;toast('Échoué sur le sable!')}}else u.beachedMsg=false}
  u.st+=(ix-u.st)*Math.min(1,dt*4);const tf=Math.max(-1,Math.min(1,vf/5));u.w=-u.st*u.turn*(Math.abs(tf)<0.35?(Math.abs(thr)>0.1||Math.abs(ix)>0.1?0.35*(vf<0?-1:1):tf):tf);
  u.vx=vf*fx+vl*fz;u.vz=vf*fz-vl*fx;
  const nx=b.position.x+u.vx*dt,nz=b.position.z+u.vz*dt;
  if(!boatBlocked(b.position.x,b.position.z,b)&&boatBlocked(nx,nz,b)){if(Math.abs(vf)>6){toast('Boum!');shake=0.4;noise(0.2,180,0.7)}u.vx*=-0.3;u.vz*=-0.3}else{b.position.x=nx;b.position.z=nz}
  u.h+=u.w*dt;floatBoat(b);
  const sw=b.localToWorld(u.seat.clone());player.position.set(sw.x,sw.y-0.8,sw.z);player.rotation.set(b.rotation.x,u.h,b.rotation.z);
  const spd=Math.abs(vf);
  if(spd>1.5&&t-lastWake>0.07){lastWake=t;const sx=b.position.x-fx*u.L*0.5,sz=b.position.z-fz*u.L*0.5;ripple(sx,sz,0.5+spd*0.05);if(spd>5)ripple(sx+fz*0.5,sz-fx*0.5,0.4)}
  if(spd>8&&t-lastSpray>0.12){lastSpray=t;for(const sd of [-1,1])splash(new THREE.Vector3(b.position.x+fx*u.L*0.35+fz*sd*u.W*0.5,0,b.position.z+fz*u.L*0.35-fx*sd*u.W*0.5),false)}
  if(motor){motor.o.frequency.value=48+spd*7;motor.g.gain.value=0.03+spd*0.002}
  if(t-lastDrag>1.2)camYaw+=angDiff(camYaw,u.h)*Math.min(1,dt*2.5);
}
/* ---------- baignade ---------- */
let swimming=false,swimTilt=0,lastStroke=0,lastSpl=0,dive=null;const ripples=[];
function waveY(x,z){const lx=x-66,lz=z-129;return 0.17+0.07*Math.sin(lx*0.35+t*1.6)+0.05*Math.sin(lz*0.55-t*1.2)+0.03*Math.sin((lx+lz)*0.9+t*2.3)}
function landH(I,x,z){
  if(I===PRT&&Math.abs(x-PRT.x)<6&&Math.abs(z-(PRT.z+10))<3)return PRT.stage||1.5;
  if(I===APH){const ax=Math.abs(x-APH.x),az=Math.abs(z-APH.z);if(ax<6&&az<4)return 1.8;if(ax<6.5&&az<4.5)return 1.5;if(ax<7&&az<5)return 1.2}
  const d=Math.hypot(x-I.x,z-I.z);return Math.max(0.35,I.cy+0.07*I.R*Math.sqrt(Math.max(0,1-(d/I.R)**2)));
}
function waterState(p){if(inside>=0||driving)return null;if(p.x>53.8&&p.x<56.6&&p.z>55.5&&p.z<74.2)return {dock:true,depth:0};{const I=ISLES.find(I=>Math.hypot(p.x-I.x,p.z-I.z)<(I.edge||(I.edge=I.R*Math.sqrt(Math.max(0,1-(I.cy/(0.07*I.R))**2))-0.35)));if(I)return {dock:true,depth:0,y:landH(I,p.x,p.z)}}if(p.z>59.3)return {depth:Math.min(1.5,(p.z-59.3)*0.3),surf:waveY(p.x,p.z)};return null}
function ripple(x,z,s=1,yo){const m=new THREE.Mesh(gc('ring',()=>new THREE.RingGeometry(0.32,0.42,28).rotateX(-PI/2)),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.6,depthWrite:false}));m.position.set(x,(yo??waveY(x,z))+0.03,z);m.scale.setScalar(s);scene.add(m);ripples.push({m,life:1.2})}
function splash(pos,big,yo){const n=big?26:6,y=yo??waveY(pos.x,pos.z);for(let i=0;i<n;i++){const m=new THREE.Mesh(gc('drop',()=>new THREE.SphereGeometry(0.04,6,4)),M(0xeaf6ff,0.2));m.position.set(pos.x,y+0.05,pos.z);scene.add(m);const a=Math.random()*PI*2,v=(big?1.5:0.6)+Math.random()*(big?2.5:1);crumbs.push({m,v:new THREE.Vector3(Math.cos(a)*v,(big?3.5:1.6)+Math.random()*2,Math.sin(a)*v),life:big?1:0.6})}
  ripple(pos.x,pos.z,big?1.4:0.7,yo);if(big)noise(0.5,900,0.6)}
function startDive(){if(driving||pose)return;endEmote();const p=player.position;dive={t0:t,x:p.x,z:p.z};face=0;toast('Plouf!')}
function updateSwim(dt,mag,ws){
  const p=player.position,{arms,legs}=player.userData;
  if(dive){const k=Math.min(1,(t-dive.t0)/0.95);p.x=dive.x;p.z=dive.z+k*4.2;p.y=0.55+2*Math.sin(k*PI)-k*1.9;player.rotation.y=face=0;swimTilt=k*2.3;arms[0].rotation.set(-PI,0,-0.1);arms[1].rotation.set(-PI,0,0.1);legs.forEach(l=>l.rotation.x=0);
    if(k>=1){dive=null;swimming=true;swimTilt=1.25;splash(p,true)}return}
  if(!ws){if(swimming){swimming=false;arms[0].rotation.z=-0.08;arms[1].rotation.z=0.08}swimTilt*=Math.exp(-dt*8);if(p.y!==0&&!emote&&!pose)p.y=Math.abs(p.y)<0.02?0:p.y*Math.exp(-dt*12);return}
  if(ws.dock){if(swimming){swimming=false;arms[0].rotation.z=-0.08;arms[1].rotation.z=0.08;toast(ws.y?'Tu arrives sur une île':'Tu remontes sur le quai')}swimTilt*=Math.exp(-dt*8);p.y+=((ws.y??0.55)-p.y)*Math.min(1,dt*12);return}
  if(ws.depth<1){
    if(swimming){swimming=false;arms[0].rotation.z=-0.08;arms[1].rotation.z=0.08}
    swimTilt*=Math.exp(-dt*8);p.y+=(-ws.depth*0.9-p.y)*Math.min(1,dt*8);
    if(ws.depth>0.12&&mag>0.3&&t-lastSpl>0.32){lastSpl=t;splash(p,false)}
    return}
  if(!swimming){swimming=true;splash(p,true);toast('Tu nages!')}
  const mv=mag>0.15,tilt=mv?1.25:0.22;swimTilt+=(tilt-swimTilt)*Math.min(1,dt*4);
  p.y+=((ws.surf-(mv?0.45:1.28)+Math.sin(t*3)*0.04)-p.y)*Math.min(1,dt*6);
  if(mv){const w=t*5;arms[0].rotation.set(-(w%(2*PI)),0,-0.15);arms[1].rotation.set(-((w+PI)%(2*PI)),0,0.15);legs[0].rotation.x=Math.sin(t*14)*0.35;legs[1].rotation.x=-Math.sin(t*14)*0.35;
    if(t-lastStroke>PI/5){lastStroke=t;const hp=new THREE.Vector3((Math.floor(t*5/PI)%2?0.3:-0.3),1.3,0.4).applyMatrix4(player.matrixWorld);splash(hp,false)}}
  else{arms[0].rotation.set(-0.5,0,-1.1+Math.sin(t*3)*0.45);arms[1].rotation.set(-0.5,0,1.1-Math.sin(t*3)*0.45);legs[0].rotation.x=Math.sin(t*3)*0.45;legs[1].rotation.x=-Math.sin(t*3)*0.45;if(t-lastStroke>1.4){lastStroke=t;ripple(p.x,p.z,1)}}
}
/* ---------- gestes du joueur ---------- */
let emote=null;
let loftOn=false,bjump=null;const BARN={i:-1,ox:0};
const baseY=()=>{if(roof)return ROOF.y;if(lh)return LH.top+0.2;if(loftOn)return 2.75;if(inside<0&&player.position.z>59){const w=waterState(player.position);if(w&&w.dock)return w.y??0.55}return 0};
function updatePoolDive(){
  const p=player.position,{arms,legs}=player.userData,k=Math.min(1,(t-pdive.t0)/0.85);
  p.x=59.4-k*4.2;p.z=28;p.y=ROOF.y+0.6+1.6*Math.sin(k*PI)-k*1.45;player.rotation.y=face=-PI/2;swimTilt=k*2.2;
  arms[0].rotation.set(-PI,0,-0.1);arms[1].rotation.set(-PI,0,0.1);legs.forEach(l=>l.rotation.x=0);
  if(k>=1){pdive=null;swimTilt=0.6;arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);splash(new THREE.Vector3(p.x,0,p.z),true,ROOF.y);toast('Beau plongeon!')}
}
function launchFireworks(){for(let i=0;i<7;i++)setTimeout(()=>{const m=new THREE.Mesh(gc('rocket',()=>new THREE.SphereGeometry(0.12,6,4)),emit(0xfff3b0));m.position.set(56+(Math.random()-0.5)*30,ROOF.y+1,40+Math.random()*25);scene.add(m);fireRockets.push({m,vy:22+Math.random()*6,life:1.1+Math.random()*0.4});noise(0.4,2500,0.12)},i*420)}
function updateFireworks(dt){
  for(let i=fireRockets.length;i--;){const r=fireRockets[i];r.life-=dt;r.m.position.y+=r.vy*dt;r.vy-=6*dt;
    if(r.life<=0){scene.remove(r.m);fireRockets.splice(i,1);const c=[0xff1744,0x00e5ff,0xffea00,0x76ff03,0xd500f9,0xff9100][Math.floor(Math.random()*6)],mt=new THREE.MeshBasicMaterial({color:c,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
      for(let k=0;k<55;k++){const s=new THREE.Mesh(gc('spark',()=>new THREE.SphereGeometry(0.16,5,4)),mt);s.position.copy(r.m.position);const a=Math.random()*PI*2,b=Math.acos(2*Math.random()-1),v=7+Math.random()*4;scene.add(s);sparks.push({m:s,v:new THREE.Vector3(Math.sin(b)*Math.cos(a)*v,Math.cos(b)*v,Math.sin(b)*Math.sin(a)*v),life:1.6,mt})}
      noise(0.35,180,0.6);tone(90,0.3,0,'sine',0.1)}}
  for(let i=sparks.length;i--;){const s=sparks[i];s.life-=dt;s.v.y-=4*dt;s.v.multiplyScalar(Math.exp(-dt*1.2));s.m.position.addScaledVector(s.v,dt);s.m.scale.setScalar(Math.max(0.05,s.life/1.6));if(s.life<=0){scene.remove(s.m);sparks.splice(i,1)}}
  if(roof&&t>spaT){spaT=t+0.12;const a=Math.random()*PI*2,r=Math.random()*0.9,m=new THREE.Mesh(gc('bub',()=>new THREE.SphereGeometry(0.05,6,4)),M(0xe0f7fa,0.2));m.position.set(SPA.x+Math.cos(a)*r,SPA.y,SPA.z+Math.sin(a)*r);scene.add(m);crumbs.push({m,v:new THREE.Vector3(0,1.4,0),life:0.25,bubble:true})}
}
const DMOVES={disco:'Disco (pointe au ciel)',robot:'Le robot',twist:'Le twist',moonwalk:'Moonwalk',bounce:'Hip-hop bounce',macarena:'Danse des bras',spin:'Toupie',guitar:'Air guitar',wave2:'La vague',jump:'Sauts de joie',chicken:'Danse du poulet',break:'Breakdance'};
function danceMenu(){$('menu').classList.add('dress','wkm');panel('Piste de danse · choisis ton move','<div class="gbtns">'+Object.entries(DMOVES).map(([k,n])=>`<button data-a="${k}" class="${emote&&emote.k===k?'on':''}"><b>${n}</b></button>`).join('')+'<button data-a="dance"><b>Danse libre</b></button><button data-a="stop"><b>Arrêter de danser</b></button></div>',a=>{if(a==='stop'){endEmote();closeMenu();return}startEmote(a);if(a!=='dance')toast(DMOVES[a]+'!');danceMenu();menuPos=[player.position.x,player.position.z]})}
function startEmote(k){if(driving||pose)return;endEmote();emote={k,t:0}}
function endEmote(){if(!emote)return;if(emote.pisdj){const bar=document.getElementById('djbar');if(bar)bar.style.display='none';CAMFN=null;camYaw=face}if(emote.db)emote.db.forEach(d=>d.parent&&d.parent.remove(d));emote=null;const {arms,legs}=player.userData;arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);legs.forEach(l=>l.rotation.set(0,0,0));player.position.y=baseY();player.rotation.set(0,face,0);if(djOn){djOn=false;toast('Tu laisses les platines au DJ')}}
function updateEmote(dt){
  emote.t+=dt;const {arms,legs}=player.userData;
  if(DMOVES[emote.k]){const q=t,w=Math.sin(q*6),c=Math.cos(q*6),by=baseY();arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08);legs.forEach(l=>l.rotation.set(0,0,0));player.rotation.set(0,face,0);player.position.y=by;
    switch(emote.k){
     case 'disco':{const up=Math.sin(q*3)>0;arms[1].rotation.set(up?-2.9:-0.3,0,up?0.4:0.6);arms[0].rotation.set(0,0,-0.3);player.rotation.y=face+(up?0.3:-0.3);legs[0].rotation.x=Math.abs(w)*0.3;player.position.y=by+Math.abs(c)*0.05;break}
     case 'robot':{const st=Math.floor(q*3)%4;arms[0].rotation.set([-1.57,0,-1.57,-0.8][st],0,-0.1);arms[1].rotation.set([0,-1.57,-0.8,-1.57][st],0,0.1);player.rotation.y=face+[0,0.4,0,-0.4][st];break}
     case 'twist':{player.rotation.y=face+w*0.6;legs[0].rotation.z=-w*0.2;legs[1].rotation.z=-w*0.2;arms[0].rotation.set(-1,0,-0.5-w*0.3);arms[1].rotation.set(-1,0,0.5-w*0.3);player.position.y=by-0.06+Math.abs(c)*0.04;break}
     case 'moonwalk':{const k2=(q*0.8)%2,dir=k2<1?1:-1;player.position.x-=Math.sin(face)*dt*0.9*dir;player.position.z-=Math.cos(face)*dt*0.9*dir;legs[0].rotation.x=Math.max(0,w)*0.5;legs[1].rotation.x=Math.max(0,-w)*0.5;arms[0].rotation.x=-0.3;arms[1].rotation.set(-0.4,0,0.3);break}
     case 'bounce':{player.position.y=by+Math.abs(Math.sin(q*5))*0.15;arms[0].rotation.set(-0.6+Math.sin(q*5)*0.4,0,-0.4);arms[1].rotation.set(-0.6-Math.sin(q*5)*0.4,0,0.4);legs[0].rotation.x=-Math.abs(Math.sin(q*5))*0.4;legs[1].rotation.x=-Math.abs(Math.sin(q*5))*0.4;break}
     case 'macarena':{const st=Math.floor(q*2.2)%8;const A=[[-1.57,0],[-1.57,-1.57],[-1.2,-1.57],[-1.2,-1.2],[-2.6,-1.2],[-2.6,-2.6],[-0.4,-2.6],[-0.4,-0.4]][st];arms[0].rotation.set(A[0],0,-0.2);arms[1].rotation.set(A[1],0,0.2);player.rotation.y=face+(st===7?Math.sin(q*12)*0.3:0);player.position.y=by+(st===7?Math.abs(Math.sin(q*12))*0.05:0);break}
     case 'spin':{player.rotation.y=face+q*8;arms[0].rotation.set(0,0,-1.4);arms[1].rotation.set(0,0,1.4);player.position.y=by+Math.abs(Math.sin(q*4))*0.06;break}
     case 'guitar':{arms[0].rotation.set(-1.2,0,-0.6);arms[1].rotation.set(-0.7+Math.sin(q*16)*0.25,0,0.5);player.rotation.x=-0.15+Math.abs(w)*0.1;legs[1].rotation.x=-0.3;player.position.y=by+Math.abs(w)*0.04;break}
     case 'wave2':{arms[0].rotation.set(0,0,-1.4+Math.sin(q*6)*0.5);arms[1].rotation.set(0,0,1.4+Math.sin(q*6+1.5)*0.5);player.position.y=by+Math.max(0,Math.sin(q*6+0.8))*0.06;player.rotation.y=face+Math.sin(q*3)*0.2;break}
     case 'jump':{const j=Math.abs(Math.sin(q*4.5));player.position.y=by+j*0.5;arms[0].rotation.set(-2.9*j,0,-0.3);arms[1].rotation.set(-2.9*j,0,0.3);legs.forEach(l=>l.rotation.x=-j*0.5);break}
     case 'chicken':{const f2=Math.sin(q*10);arms[0].rotation.set(0.2,0,-0.6-Math.max(0,f2)*0.6);arms[1].rotation.set(0.2,0,0.6+Math.max(0,f2)*0.6);player.rotation.x=0.15;player.position.y=by+Math.abs(Math.sin(q*5))*0.06;legs[0].rotation.x=Math.max(0,f2)*0.4;break}
     case 'break':{const k3=emote.t%4;if(k3<2){player.position.y=by+0.1;player.rotation.set(Math.PI/2*0.95,face+q*6,0);arms.forEach((a,i)=>a.rotation.set(-PI/2,0,i?0.4:-0.4));legs[0].rotation.set(-1+w,0,0);legs[1].rotation.set(-1-w,0,0)}else{player.rotation.set(0,face+q*10,0);arms[0].rotation.set(-2.9,0,-0.2);arms[1].rotation.set(-2.9,0,0.2)}break}
    }return}
  if(emote.k==='wave'){walkAnim(player,0,0);arms[1].rotation.x=0;arms[1].rotation.z=2.5+Math.sin(t*12)*0.35;if(emote.t>2.2)endEmote()}
  else if(emote.k==='run'){walkAnim(player,t*15,1);player.position.y=0.25;player.rotation.y=face;if(emote.t>5&&!emote.done){emote.done=true;setFx(1.35,60,'En forme');toast('Super cardio! Tu cours plus vite')}}
  else if(emote.k==='bag'){walkAnim(player,0,0);const q=t*8;arms[1].rotation.set(-1.6*Math.max(0,Math.sin(q)),0,0.08);arms[0].rotation.set(-1.6*Math.max(0,-Math.sin(q)),0,-0.08);if(gymFx.bag&&Math.abs(Math.sin(q))>0.97){gymFx.bag.rotation.x=-0.35;if(t-(emote.lp||0)>0.3){emote.lp=t;noise(0.07,200,0.4)}}player.rotation.y=face;if(emote.t>4&&!emote.done){emote.done=true;strongUntil=t+60;setFx(1.1,60,'Force');toast('Quel entraînement! Tes coups sont plus puissants')}}
  else if(emote.k==='pull'){walkAnim(player,0,0);const q=0.5+0.5*Math.sin(t*3);player.position.y=0.35+q*0.4;arms[0].rotation.set(-PI+0.05,0,-0.15);arms[1].rotation.set(-PI+0.05,0,0.15);player.userData.legs.forEach(l=>l.rotation.x=0.4);player.rotation.y=face;if(emote.t>5&&!emote.done){emote.done=true;strongUntil=t+60;setFx(1.1,60,'Force');toast('Belles tractions! Tes coups sont plus puissants')}}
  else if(emote.k==='curl'){if(!emote.db)emote.db=[0,1].map(k=>{const d=new THREE.Mesh(gc('dumb',()=>new THREE.CapsuleGeometry(0.07,0.25,4,8).rotateZ(PI/2)),M(0x212121,0.4));d.position.set(0,-0.64,0.03);arms[k].add(d);return d});walkAnim(player,0,0);const q=0.5+0.5*Math.sin(t*3.5);arms[0].rotation.set(-1.5*q,0,-0.15);arms[1].rotation.set(-1.5*q,0,0.15);player.rotation.y=face;if(emote.t>5&&!emote.done){emote.done=true;strongUntil=t+60;setFx(1.1,60,'Force');toast('Biceps en feu! Tes coups sont plus puissants')}}
  else if(emote.k==='slide'&&slideP){const k=emote.t,p=player.position,{legs}=player.userData;player.rotation.y=face=0;
    if(k<1){p.set(slideP.x,2*k,slideP.z-1.1);walkAnim(player,t*10,0.5)}else if(k<1.3){p.set(slideP.x,2,slideP.z-1.1+(k-1)/0.3*1.1)}
    else if(k<2.3){const u=(k-1.3);p.set(slideP.x,2.05*(1-u)+0.05,slideP.z+u*4.4);legs.forEach(l=>l.rotation.x=-1.3);player.position.y-=0.45}else{endEmote();toast('Wiii!')}}
  else if(emote.k==='dj'){walkAnim(player,0,0);const q=Math.sin(t*13);arms[0].rotation.set(-1.2+q*0.15,0,-0.08);arms[1].rotation.set(-1.2-q*0.15,0,0.08);player.position.y=(emote.by??baseY())+Math.abs(Math.sin(t*6.6))*0.04;player.rotation.y=face}
  else{const w=t*6,sn=Math.sin(w);player.position.y=baseY()+Math.abs(sn)*0.08;player.rotation.y=face+Math.sin(t*2.5)*0.7;arms[0].rotation.x=-2.3+sn*0.6;arms[1].rotation.x=-2.3-sn*0.6;legs[0].rotation.x=sn*0.35;legs[1].rotation.x=-sn*0.35}
}
for(const [id,k] of [['ewave','wave'],['edance','dance']])$(id).addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();emote&&emote.k===k?endEmote():startEmote(k)});
/* ---------- poses ---------- */
function setPose(kind,x,z,a,extra,back,seatH){
  standUp();pose={kind,extra,back,t:0};const p=player.position,{legs,arms}=player.userData;p.set(x,0,z);face=a;
  if(kind==='sit'){p.y=seatH!=null?seatH-0.8:extra==='piano'?-0.34:-0.22;player.rotation.set(0,a,0);legs.forEach(l=>l.rotation.x=-PI/2);arms.forEach(l=>l.rotation.x=-0.3)}
  else{p.y=seatH!=null?seatH:0.72;player.rotation.set(-PI/2,0,0);legs.forEach(l=>l.rotation.x=0);arms.forEach(l=>l.rotation.x=0)}
}
function standUp(){if(eat&&eat.noeat){if(eat.m.parent)eat.m.parent.remove(eat.m);eat=null}
  if(!pose)return;const P=pose;pose=null;player.rotation.set(0,face,0);player.position.y=baseY();
  player.userData.legs.forEach(l=>l.rotation.x=0);player.userData.arms.forEach(l=>l.rotation.x=0);
  if(P.back)player.position.set(P.back[0],baseY(),P.back[1]);
  if(tvOn){tvOffSet(tvOn);tvOn=null}
  if(P.extra==='piano')stopMelody();
  if(P.scr)P.scr.emissive.set(0);
  if(P.extra==='gymbench'&&gymFx.bar)gymFx.bar.position.set(P.back[0],1.4,P.back[1]-2.4);
  if(P.extra==='swing')player.rotation.x=0;
}
function updatePose(dt){
  pose.t+=dt;const {arms}=player.userData;
  if(pose.extra==='piano'){arms[0].rotation.x=-1.25+Math.sin(t*13)*0.12;arms[1].rotation.x=-1.25+Math.cos(t*11)*0.12}
  if(pose.scr)pose.scr.emissive.setHSL((t*0.4)%1,0.8,0.3+0.15*Math.sin(t*11));
  if(pose.extra==='tv'&&tvOn){if(!tvs.cv||tvOn.tv.map!==tvs.tx)tvOnSet(tvOn);tvDraw()}
  if(pose.extra==='tan'&&pose.t>6&&!pose.done){pose.done=true;const c=player.userData.skinC;c.lerp(new THREE.Color(0x9c6a45),0.12);player.userData.recolor('skin',c.getHex());toast('Belle couleur! Tu es bronzé')}
  if(pose.extra==='news'&&!pose.done&&pose.t>1.2){pose.done=true;hold('newspaper');setTimeout(()=>toast(['À la une : la Beauce célèbre son festival!','Météo : soleil sur Petiteville toute la semaine.','Sports : le club local gagne en prolongation!'][Math.floor(Math.random()*3)]),1200)}
  if(pose.extra==='bike'){const {legs,arms}=player.userData,a=pose.t*7;legs[0].rotation.x=-1.2+Math.sin(a)*0.5;legs[1].rotation.x=-1.2-Math.sin(a)*0.5;arms.forEach(r=>r.rotation.x=-1);if(pose.fw)pose.fw.rotation.x+=0.18;if(pose.t>5&&!pose.done){pose.done=true;setFx(1.35,60,'En forme');toast('Super cardio! Tu cours plus vite')}}
  if(pose.extra==='row'){const {legs,arms}=player.userData,q=0.5+0.5*Math.sin(pose.t*2.6);legs.forEach(l=>l.rotation.x=-0.6-q*1.0);arms.forEach(r=>r.rotation.x=-1.6+q*0.9);player.position.z=player.userData.rowZ??player.position.z;if(pose.t>5&&!pose.done){pose.done=true;setFx(1.35,60,'En forme');toast('Bon coup de rame! Tu cours plus vite')}}
  if(pose.extra==='legpress'){const {legs}=player.userData,q=0.5+0.5*Math.sin(pose.t*2.4);legs.forEach(l=>l.rotation.x=-1.9+q*0.6);if(pose.t>5&&!pose.done){pose.done=true;strongUntil=t+60;setFx(1.1,60,'Force');toast('Jambes en acier! Tes coups sont plus puissants')}}
  if(pose.extra==='read'&&!pose.done&&pose.t>1.2){pose.done=true;hold('book');setTimeout(()=>toast('Le savais-tu? '+FACTS[Math.floor(Math.random()*FACTS.length)]),1500)}
  if(pose.extra==='gymbench'&&gymFx.bar){const q=0.5+0.5*Math.sin(pose.t*3.2),p=player.position;player.userData.arms.forEach(a=>{a.rotation.x=-PI/2;a.rotation.z=0});gymFx.bar.position.set(p.x,1.0+0.32*q,p.z-1.25);if(pose.t>5&&!pose.done){pose.done=true;strongUntil=t+60;setFx(1.1,60,'Force');toast('5 répétitions! Tes coups sont plus puissants')}}
  if(pose.extra==='swing'&&pose.sw){const a=Math.sin(pose.t*2.2)*0.6,sw=pose.sw;sw.rotation.x=a;player.position.set(sw.position.x,sw.position.y-2.1*Math.cos(a)-0.72,sw.position.z-2.1*Math.sin(a));player.rotation.x=a}
  if(pose.extra==='sleep'&&pose.t>4){standUp();setFx(1.3,30,'Reposé');toast('Bien dormi! Plein d\'énergie')}
}
const OUT=[[0xff7a1a,0x34495e],[0x2e86de,0x2d3436],[0xe84393,0xdfe6e9],[0x27ae60,0x6d4c41],[0x1b1b1b,0x1b1b1b],[0xf1c40f,0x1e3799],[0xffffff,0xc0392b],[0x8e44ad,0x2c3e50]];
function outfit(){outfitI=(outfitI+1)%OUT.length;plook.shirt=OUT[outfitI][0];plook.pants=OUT[outfitI][1];plook.uniform=null;rebuildPlayer();toast('Nouveau style!')}
function fade(fn){$('fade').style.opacity=1;setTimeout(()=>{fn();snap=true;$('fade').style.opacity=0},220)}
function setIndoor(on){const c=on?INDOOR:SKY;scene.background.set(c);scene.fog.color.set(c);sky.visible=!on}
function enter(i){standUp();endEmote();loftOn=false;bjump=null;floorY=0;jumping=false;fade(()=>{inside=i;player.position.set(B[i].ox,0,B[i].spawnZ??4);camYaw=PI;face=PI;setIndoor(true);hud()})}
function exitTo(i){endMg();loftOn=false;bjump=null;floorY=0;jumping=false;stopMelody();songEnd=0;fade(()=>{const b=B[i];inside=-1;stopMelody();songEnd=0;if(b.exit){player.position.set(b.exit[0],0,b.exit[1]);face=b.exit[2];camYaw=b.exit[3]}else{player.position.set(b.k==='garage'?b.x+(b.s<0?3.2:-3.2):b.x,0,b.s*8.2);camYaw=b.s<0?PI:0;face=b.s<0?0:PI}setIndoor(false);hud()})}
function blocked(x,z,r,skip,py){
  for(const c of colliders){if((c.tower&&roof)||(c.roofOnly&&!roof))continue;if(py!==undefined&&c.h!==undefined&&py>=c.h-0.08)continue;const cx=Math.max(c.x0,Math.min(x,c.x1)),cz=Math.max(c.z0,Math.min(z,c.z1)),dx=x-cx,dz=z-cz;if(dx*dx+dz*dz<r*r)return true}
  if(inside<0)for(const k of cars){if(k===skip)continue;for(const [cx,cz] of carCircles(k))if(Math.hypot(x-cx,z-cz)<r+k.userData.rad)return true}
  return false;
}
function curbH(x,z){const az=Math.abs(z),ax=Math.abs(x);if(az>4.05&&az<7&&ax<72)return 0.15;if(ax>4.05&&ax<7&&((z<-4&&z>-154)||(z>4&&z<30.5)))return 0.15;return 0}
function carCircles(k){const u=k.userData,fx=Math.sin(u.h),fz=Math.cos(u.h),o=u.len/2-u.rad;return [-o,0,o].map(q=>[k.position.x+fx*q,k.position.z+fz*q,fx*q,fz*q])}
function impact(sp){if(sp<3)return;shake=Math.max(shake,Math.min(1,sp/16));if(sp>9)toast(sp>16?'CRASH!':'Boum!')}
function knock(P,vx,vz){if(P.down)return;P.down=t;P.c.dead=true;if(P.hyd){hydrantHit(P,vx,vz);return}const d=Math.hypot(vx,vz)||1;P.axis=new THREE.Vector3(vz/d,0,-vx/d);P.ang=0;P.va=1.5;toast('Poteau à terre!')}
function physics(dt,ix,iy){
  for(const k of cars){
    const u=k.userData,fx=Math.sin(u.h),fz=Math.cos(u.h);
    let vf=u.vx*fx+u.vz*fz,vl=u.vx*fz-u.vz*fx;
    if(u.sink){
      const st=t-u.sink.t0;vf*=Math.exp(-dt*1.8);vl*=Math.exp(-dt*2.2);u.w*=Math.exp(-dt*2);
      const sinkD=Math.max(0,st-3.5)*0.45,wy=waveY(k.position.x,k.position.z);
      k.position.y=wy-0.62-sinkD;k.rotation.x=-Math.min(0.5,Math.max(0,st-2.5)*0.12);k.rotation.z=Math.sin(t*1.3)*0.05*(1-Math.min(1,sinkD));
      if(st>0.6&&t-(u.sink.bub||0)>0.25&&sinkD<3){u.sink.bub=t;ripple(k.position.x+(Math.random()-0.5)*1.5,k.position.z+(Math.random()-0.5)*2,0.5);if(st>3)splash(new THREE.Vector3(k.position.x,0,k.position.z),false)}
      if(driving&&k===car&&st>2.2){driving=false;player.visible=true;player.position.set(k.position.x+Math.cos(u.h)*2,0,k.position.z-Math.sin(u.h)*2);hud();toast('Tu sors par la fenêtre! Nage!')}
      if(st>12){const sp=u.spawn||[0,0,0];k.position.set(sp[0],0,sp[1]);u.h=sp[2];k.rotation.set(0,sp[2],0);u.vx=u.vz=u.w=0;vf=vl=0;u.sink=null;toast('Une '+u.n.toLowerCase()+' a été remorquée à son stationnement')}
    }else if(k.position.z>60.6&&k.position.x>-400){u.sink={t0:t};splash(new THREE.Vector3(k.position.x,0,k.position.z),true);if(driving&&k===car)toast('Ton auto prend l\'eau!');noise(0.6,500,0.7)}
    if(driving&&k===car&&!u.sink){
      const thr=-iy;
      if(Math.abs(thr)>0.1)vf+=thr*(thr*vf<0?28:u.acc)*dt;else vf*=Math.pow(0.35,dt);
      vf=Math.max(-7,Math.min(u.max,vf));vl*=Math.exp(-dt*6);
      {const dz=0.2,ax=Math.abs(ix),si=ax<dz?0:Math.sign(ix)*Math.pow((ax-dz)/(1-dz),1.7)*(1-Math.min(0.45,Math.abs(vf)/u.max*0.45));steer+=(si-steer)*Math.min(1,dt*(si===0?10:6))}
      u.w+=(-steer*2.3*Math.max(-1,Math.min(1,vf/7))-u.w)*Math.min(1,dt*5);
    }else{vf*=Math.exp(-dt*1.6);vl*=Math.exp(-dt*3.5);u.w*=Math.exp(-dt*2.5);if(Math.abs(vf)<0.05)vf=0}
    u.vx=vf*fx+vl*fz;u.vz=vf*fz-vl*fx;u.vf=vf;
    k.position.x+=u.vx*dt;k.position.z+=u.vz*dt;u.h+=u.w*dt;k.rotation.y=u.h;{const gy=u.bike?curbH(k.position.x,k.position.z):0;if(!u.sink&&k.position.y!==gy){k.position.y=gy;k.rotation.x=0;if(!u.bike)k.rotation.z=0}}
    u.wheels.forEach(o=>o.rotation.x+=vf*dt/0.45);
  }
  if(inside>=0&&!driving)return;
  for(const k of cars){
    const u=k.userData;if(u.sink||Math.abs(u.vx)+Math.abs(u.vz)+Math.abs(u.w)<0.01)continue;
    for(const [cx,cz,rx,rz] of carCircles(k)){
      for(const c of colliders.concat(carCol)){
        if(c.dead)continue;
        const px=Math.max(c.x0,Math.min(cx,c.x1)),pz=Math.max(c.z0,Math.min(cz,c.z1));let dx=cx-px,dz=cz-pz;const d=Math.hypot(dx,dz);
        if(d>=u.rad||d<1e-6)continue;
        if(c.wt&&Math.hypot(u.vx,u.vz)>5){wtCollapse(u.vx,u.vz);u.vx*=0.55;u.vz*=0.55;continue}
        if(c.prop){propHit(c.prop,k,dx/d,dz/d);if(!c.dead){const nx=dx/d,nz=dz/d,pen=u.rad-d;k.position.x+=nx*pen;k.position.z+=nz*pen}continue}
        const nx=dx/d,nz=dz/d,pen=u.rad-d;k.position.x+=nx*pen;k.position.z+=nz*pen;
        const vn=u.vx*nx+u.vz*nz;if(vn>=0)continue;
        if(c.pole&&-vn>5){knock(c.pole,u.vx,u.vz);u.vx*=0.8;u.vz*=0.8;shake=Math.max(shake,0.35);continue}
        const J=-(1+0.25)*vn,Jx=J*nx,Jz=J*nz;u.vx+=Jx;u.vz+=Jz;u.w+=(Jx*rz-Jz*rx)/(u.len*0.7);
        if(k===car&&driving)impact(-vn);
      }
    }
  }
  for(let a=0;a<cars.length;a++)for(let b=a+1;b<cars.length;b++){
    const A=cars[a],B2=cars[b],ua=A.userData,ub=B2.userData;if(ua.sink||ub.sink)continue;
    if(Math.hypot(A.position.x-B2.position.x,A.position.z-B2.position.z)>6)continue;
    let hit=null;
    for(const p of carCircles(A))for(const q of carCircles(B2)){const dx=p[0]-q[0],dz=p[1]-q[1],d=Math.hypot(dx,dz),pen=ua.rad+ub.rad-d;if(pen>0&&d>1e-6&&(!hit||pen>hit.pen))hit={pen,nx:dx/d,nz:dz/d,p,q}}
    if(!hit)continue;
    const {pen,nx,nz,p,q}=hit,ia=1/ua.mass,ib=1/ub.mass,s2=pen/(ia+ib);
    A.position.x+=nx*s2*ia;A.position.z+=nz*s2*ia;B2.position.x-=nx*s2*ib;B2.position.z-=nz*s2*ib;
    const vn=(ua.vx-ub.vx)*nx+(ua.vz-ub.vz)*nz;if(vn>=0)continue;
    const J=-(1+0.3)*vn/(ia+ib),Jx=J*nx,Jz=J*nz;
    ua.vx+=Jx*ia;ua.vz+=Jz*ia;ub.vx-=Jx*ib;ub.vz-=Jz*ib;
    ua.w+=(Jx*p[3]-Jz*p[2])*ia/(ua.len*0.7);ub.w-=(Jx*q[3]-Jz*q[2])*ib/(ub.len*0.7);
    if(driving&&(A===car||B2===car))impact(-vn);
  }
  for(let i=colliders.length;i--;)if(colliders[i].dead)colliders.splice(i,1);
  updateHydrants(dt);
  for(const P of poles){
    if(!P.down||P.hyd)continue;
    if(P.ang<PI/2-0.03){P.va+=dt*7;P.ang=Math.min(PI/2-0.03,P.ang+P.va*dt);P.g.quaternion.setFromAxisAngle(P.axis,P.ang)}
    else if(t-P.down>40&&!cars.some(k=>Math.hypot(k.position.x-P.g.position.x,k.position.z-P.g.position.z)<4)){P.down=0;P.ang=0;P.c.dead=false;colliders.push(P.c);P.g.quaternion.identity()}
  }
}
function nearCar(){let b=null,bd=3.4;for(const k of cars){if(k.userData.sink)continue;const d=Math.hypot(player.position.x-k.position.x,player.position.z-k.position.z);if(d<bd){bd=d;b=k}}return b}
function toggleCar(){endEmote();
  if(driving){
    const lx=Math.cos(car.userData.h),lz=-Math.sin(car.userData.h);let ok=false;
    for(const s of [1,-1]){const x=car.position.x+lx*2.5*s,z=car.position.z+lz*2.5*s;if(!blocked(x,z,0.5,car)){player.position.set(x,0,z);ok=true;break}}
    if(!ok)return toast('Pas de place pour sortir ici.');
    driving=false;player.visible=true;car.rotation.z=0;player.rotation.set(0,face,0);{const {legs,arms}=player.userData;legs.forEach(l=>l.rotation.set(0,0,0));arms[0].rotation.set(0,0,-0.08);arms[1].rotation.set(0,0,0.08)}
  }else{const k=nearCar();if(!k)return;car=k;driving=true;player.visible=false;camYaw=k.userData.h;toast((k.userData.bike?'En selle! ':'')+k.userData.n+' : vitesse max '+k.userData.max*5+' km/h')}
  hud();
}
const angDiff=(a,b)=>((b-a+PI)%(2*PI)+2*PI)%(2*PI)-PI;

/* ---------- Contrôles ---------- */
const keys={};let steer=0,jx=0,jy=0,joyId=null,jc=[0,0],dragId=null,lastX=0;
addEventListener('keydown',e=>{if(e.target&&e.target.tagName==='INPUT'){if(e.key==='Enter'){const b=[...document.querySelectorAll('#mlist button')].find(x=>x.dataset.a==='w');b&&b.click()}return}keys[e.code]=1;if((e.code==='KeyE'||e.code==='Enter')&&cur&&$('intro').style.display==='none'){cur.act()}});
addEventListener('keyup',e=>keys[e.code]=0);
const zl=$('zoneL'),zr=$('zoneR'),joy=$('joy'),knob=$('knob');
const JR=60;
function joyMove(x,y){
  let dx=x-jc[0],dy=y-jc[1],d=Math.hypot(dx,dy);
  if(d>JR){jc[0]+=dx*(1-JR/d);jc[1]+=dy*(1-JR/d);dx*=JR/d;dy*=JR/d;d=JR;joy.style.left=jc[0]+'px';joy.style.top=jc[1]+'px'}
  const k=d<JR*0.12?0:(d/JR-0.12)/0.88/(d/JR||1);
  jx=dx/JR*k;jy=dy/JR*k;knob.style.transform=`translate(${dx}px,${dy}px)`;
}
zl.addEventListener('pointerdown',e=>{joyId=e.pointerId;jc=[e.clientX,e.clientY];joy.style.left=jc[0]+'px';joy.style.top=jc[1]+'px';joy.classList.add('on');try{zl.setPointerCapture(e.pointerId)}catch(_){}joyMove(e.clientX,e.clientY)});
zl.addEventListener('pointermove',e=>{if(e.pointerId===joyId)joyMove(e.clientX,e.clientY)});
const endJoy=e=>{if(e.pointerId!==joyId)return;joyId=null;jx=jy=0;joy.classList.remove('on');joy.style.left='';joy.style.top='';knob.style.transform=''};
zl.addEventListener('pointerup',endJoy);zl.addEventListener('pointercancel',endJoy);zl.addEventListener('lostpointercapture',endJoy);
const resetJoy=()=>{joyId=null;jx=jy=0;joy.classList.remove('on');joy.style.left='';joy.style.top='';knob.style.transform='';dragId=null};addEventListener('pointerup',e=>{if(e.pointerId===joyId)endJoy(e);if(e.pointerId===dragId)dragId=null});addEventListener('pointercancel',e=>{if(e.pointerId===joyId)endJoy(e);if(e.pointerId===dragId)dragId=null});addEventListener('touchend',e=>{if(!e.touches||e.touches.length===0)resetJoy()},{passive:true});addEventListener('touchcancel',()=>resetJoy(),{passive:true});addEventListener('blur',resetJoy);document.addEventListener('visibilitychange',()=>{if(document.hidden)resetJoy()});
for(const z of [zl,zr])for(const ev of ['touchstart','touchmove'])z.addEventListener(ev,e=>e.preventDefault(),{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
zr.addEventListener('pointerdown',e=>{dragId=e.pointerId;lastX=e.clientX;try{zr.setPointerCapture(e.pointerId)}catch(_){}});
zr.addEventListener('pointermove',e=>{if(e.pointerId!==dragId)return;camYaw-=(e.clientX-lastX)*0.0065;lastX=e.clientX;lastDrag=t});
const endDrag=e=>{if(e.pointerId===dragId)dragId=null};
zr.addEventListener('pointerup',endDrag);zr.addEventListener('pointercancel',endDrag);zr.addEventListener('lostpointercapture',endDrag);
$('act').addEventListener('pointerdown',e=>{e.preventDefault();if(JAIL&&JAIL.until<1e8){toast('🔒 Tu es enfermé! Attends la fin de ta peine.');return}cur&&cur.act()});
$('go').addEventListener('click',()=>{$('intro').style.display='none'});

/* ---------- Boucle ---------- */
const camPos=new THREE.Vector3(),look=new THREE.Vector3();
function update(dt){
  const kx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  const ky=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
  const ix=Math.max(-1,Math.min(1,jx+kx)),iy=Math.max(-1,Math.min(1,jy+ky));
  if(wk){physics(dt,0,0);const u=wk.car.userData;u.vx=u.vz=u.w=0;wk.car.position.set(B[wk.i].ox,0,0);u.h=PI/2-0.55;wk.car.rotation.set(0,PI/2-0.55,0)}else physics(dt,ix,iy);
  checkWkDoor();
  for(const b of boats)if(!(boating&&b===boat)){updateMoor(b,dt);floatBoat(b)}
  if(beam)beam.rotation.y+=dt*0.8;
  if(boating){updateBoat(dt,ix,iy)}else if(driving){
    const w=car.userData.wheels;w[0].rotation.y=w[1].rotation.y=-steer*0.45;
    player.position.copy(car.position);riderUpdate(dt);
    if(wk)camYaw-=ix*dt*1.6;else if(t-lastDrag>1.2)camYaw+=angDiff(camYaw,car.userData.h)*Math.min(1,dt*3);
  }else{
    const mag=Math.min(1,Math.hypot(ix,iy));
    JOYX=ix;JOYY=iy;if(pose){updatePose(dt);if(pose&&mag>0.35&&pose.extra!=='ride')standUp();mvx=mvz=0}
    if(emote){updateEmote(dt);if(emote&&mag>0.35)endEmote();mvx=mvz=0}
    const ws=lh||roof?null:waterState(player.position),wf=ws&&!ws.dock?(ws.depth>=1?0.5:1-ws.depth*0.5):1;
    if(HUG){mvx=mvz=0}else if(pose||emote||dive||pdive||golf.on||mg){}else if(mag>0.12){
      const fx=Math.sin(camYaw),fz=Math.cos(camYaw),rx=-Math.cos(camYaw),rz=Math.sin(camYaw);
      let dx=fx*-iy+rx*ix,dz=fz*-iy+rz*ix;const l=Math.hypot(dx,dz);dx/=l;dz/=l;
      const sp=6.5*mag*dt*wf*(t<fxs.until?fxs.speed:1)*(running?1.75:1)*(t-tackleT<0.45?0.3:1),p=player.position;
      const nx=p.x+dx*sp,nz=p.z+dz*sp;
      const npcAt=(x,z)=>{if(inside>=0){const o=indoorAt(x,z);return o?{indoor:o}:null}for(const n of npcs){if(n.hit)continue;const g=n.g;if(Math.abs(g.position.y-p.y)>1.2)continue;if(Math.hypot(g.position.x-x,g.position.z-z)<0.7)return n}return null};
      const bumpN=(n)=>{if(n&&n.indoor){indoorShove(n.indoor,dx,dz,mag);return}if(!n||t-(n.shT||0)<0.45||['sit','lie','swim'].includes(n.mode))return;n.shT=t;const f=1.4+3.2*mag;n.shove={vx:dx*f,vz:dz*f,age:0,fx:player.position.x,fz:player.position.z};noise(0.08,260,0.25);
        if(t-lastShoveMsg>1.6){lastShoveMsg=t;toast(n.uniform?'Hé! Recule, toi!':['Hé!','Attention!','Fais attention!','Oups, pardon...','Tasse-toi!'][Math.floor(Math.random()*5)])}};
      const stkN=npcAt(p.x,p.z);
      if(loftOn){p.x=Math.max(BARN.ox-3.6,Math.min(BARN.ox+3.6,nx));p.z=Math.max(-7.6,Math.min(-4.9,nz))}
      else if(!roof&&!lh){const stk=blocked(p.x,p.z,0.45,null,p.y-baseY());let nA=npcAt(nx,p.z);if((stk||!blocked(nx,p.z,0.45,null,p.y-baseY()))&&(stkN||!nA))p.x=nx;else bumpN(nA);let nB=npcAt(p.x,nz);if((stk||!blocked(p.x,nz,0.45,null,p.y-baseY()))&&(stkN||!nB))p.z=nz;else bumpN(nB)}
      else if(roof){const cx=Math.max(ROOF.x0,Math.min(ROOF.x1,nx)),cz=Math.max(ROOF.z0,Math.min(ROOF.z1,nz)),stk=blocked(p.x,p.z,0.45,null,p.y-baseY());let nA=npcAt(cx,p.z);if((stk||!blocked(cx,p.z,0.45,null,p.y-baseY()))&&(stkN||!nA))p.x=cx;else bumpN(nA);let nB=npcAt(p.x,cz);if((stk||!blocked(p.x,cz,0.45,null,p.y-baseY()))&&(stkN||!nB))p.z=cz;else bumpN(nB)}
      else if(lh){const a=Math.atan2(nz-LH.z,nx-LH.x),r=Math.max(1.4,Math.min(1.82,Math.hypot(nx-LH.x,nz-LH.z)));p.x=LH.x+Math.cos(a)*r;p.z=LH.z+Math.sin(a)*r}
      mvx=dx;mvz=dz;face+=angDiff(face,Math.atan2(dx,dz))*Math.min(1,dt*12);
      walkAnim(player,t*11*(t<fxs.until?Math.min(1.4,fxs.speed):1)*(running?1.6:1),(running?1:0.7)*mag);
    }else{walkAnim(player,0,0);mvx=mvz=0}
    updateEat(dt);
    if(loftOn&&!bjump&&!pose)player.position.y=2.75;
    if(bjump){const k=(t-bjump.t0)/0.9,p=player.position;if(k<1){p.x=bjump.x0+(BARN.ox+2.6-bjump.x0)*k;p.z=bjump.z0+(-2.2-bjump.z0)*k;p.y=2.75+Math.sin(k*PI)*0.8-2.75*k*k;player.userData.arms.forEach(a=>a.rotation.x=-2.6)}else{p.y=0;bjump=null;player.userData.arms.forEach((a,j)=>a.rotation.set(0,0,j?0.08:-0.08));noise(0.4,900,0.35);toast('Pouf! Atterrissage dans le foin!')}}
    if(lh)player.position.y=LH.top+0.2;
    else if(roof){swimTilt*=Math.exp(-dt*5);if(pdive)updatePoolDive();else if(!pose&&!emote){const pl=ROOF.pool,q=player.position,inP=q.x>pl.x0&&q.x<pl.x1&&q.z>pl.z0&&q.z<pl.z1;q.y+=((ROOF.y-(inP?0.85:0))-q.y)*Math.min(1,dt*8);if(inP&&mag>0.3&&t-lastSpl>0.4){lastSpl=t;noise(0.15,1200,0.12)}}}
    else if(!pose&&!loftOn&&!bjump&&!jumping&&!floorY)updateSwim(dt,mag,ws);
    updateJump(dt);
    if(t-vHitT<0.4){const k=(t-vHitT)/0.4,{arms}=player.userData;arms[0].rotation.x=arms[1].rotation.x=-2.9*Math.sin(k*PI)}
    if(t-punchT<0.35){const k=(t-punchT)/0.35,a=player.userData.arms[1];a.rotation.x=-1.6*Math.sin(k*PI);a.rotation.z=0.08;player.userData.arms[0].rotation.x=-0.6*Math.sin(k*PI)}
    const pp=player.position;
    if(t>doorCd){
      if(inside<0&&!driving){B.forEach((b,i)=>{const dxx=b.k==='garage'?b.x+(b.s<0?3.2:-3.2):b.x;if(t>doorCd&&Math.abs(pp.x-dxx)<(b.k==='garage'?0.8:1.0)&&pp.z*b.s>9.15&&pp.z*b.s<10.3&&mvz*b.s>0.3){doorCd=t+1.2;enter(i)}})}
      if(inside<0&&!roof&&t>doorCd)for(let k=0;k<B.length;k++){const d=B[k].door;if(!d)continue;const rx=pp.x-d.x,rz=pp.z-d.z,al=Math.abs(rx*d.nz-rz*d.nx),ou=rx*d.nx+rz*d.nz;if(al<1.1&&ou>0.15&&ou<1.3&&mvx*d.nx+mvz*d.nz<-0.3){doorCd=t+1.2;enter(k);break}}
      if(inside<0&&!roof&&t>doorCd&&Math.abs(pp.x-34)<1.1&&pp.z>CAS.z1+0.2&&pp.z<CAS.z1+1.3&&mvz<-0.3){doorCd=t+1.2;enter(CASI)}
      else if(inside>=0&&pp.z>(B[inside].exitZ??5.55)&&Math.abs(pp.x-B[inside].ox)<1.1){doorCd=t+1.2;exitTo(inside)}
    }
    if(!pose&&!emote)player.rotation.y=face;
    if(!pose)player.rotation.x=dive||pdive||swimming||swimTilt>0.02?swimTilt:t-tackleT<0.45?0.7*Math.sin((t-tackleT)/0.45*PI):0;
  }
  updateFireworks(dt);updateCasino(dt);updatePlaces(dt);updateGolf(dt);updateMg(dt);updateBB(dt);updateLoose(dt);updateImpFx(dt);updateGeysers(dt);updateOuest(dt);updateZoo(dt);updatePark(dt);updateFantasia2(dt);updateRide();updatePartyIsland(dt);updateKids(dt);updateUsine(dt);updateChocoOut(dt);updateWaterTower(dt);updateCorn(dt);updateRadio();updateProps(dt);animalCar(dt);updateIndoorPeople(dt);
  if(roof&&t>beatT){beatT=t+(djOn?0.36:0.47);if(djOn)tone([523,659,784,659,880,784,659,587][beatI%8],0.25,0.05,'square',0.03);beatI++;const a=ac();if(a){const o=a.createOscillator(),g=a.createGain(),t0=a.currentTime;o.frequency.setValueAtTime(140,t0);o.frequency.exponentialRampToValueAtTime(42,t0+0.16);g.gain.setValueAtTime(0.28,t0);g.gain.exponentialRampToValueAtTime(0.001,t0+0.22);o.connect(g).connect(MASTER||a.destination);o.start(t0);o.stop(t0+0.25)}
    noise(0.05,8000,0.08);if(beatI%2===0)tone([55,55,65.4,49][(beatI>>1)%4],0.4,0.23,'sawtooth',0.05)}
  if(inside<0&&Math.hypot(player.position.x-APH.x,player.position.z-APH.z)<30&&t>lyreT){const sc=[440,523.3,587.3,659.3,784,880,1046.5];lyreT=t+0.34;tone(sc[(lyreI++*3+(lyreI%5))%7]*(lyreI%8<4?1:0.75),1.4,0,'triangle',0.045)}
  updateParts(dt);updateBeach();updateVolley(dt);
  if(vb.on){const q=player.position;if(driving||inside>=0||q.x<25||q.x>37||q.z<39.3||q.z>46.6){vb.on=false;hud();toast('Partie terminée : '+vb.sc[0]+' - '+vb.sc[1])}}
  const p=player.position;
  for(const c of coins){
    if(c.taken){if(c.where<0&&t-c.taken>45){c.taken=0;c.m.visible=true}continue}
    c.m.rotation.y+=dt*3;c.m.position.y=(c.by||1)+Math.sin(t*3+c.x)*0.15;
    if(c.where===inside&&Math.hypot(p.x-c.x,p.z-c.z)<(driving?2.2:1.2)){c.taken=t||0.01;c.m.visible=false;money+=10;hud();toast('+10 $');tone(1568,0.15,0,'sine',0.1);tone(2093,0.25,0.07,'sine',0.08)}
  }
  for(const n of npcs){
    const g=n.g;
    if(n.hit){
      if(g.rotation.order!=='YXZ'){const ry=g.rotation.y;g.rotation.order='YXZ';g.rotation.set(0,ry,0)}
      const A=g.userData.arms,L=g.userData.legs,gy=n.gy!=null?n.gy:(n.mode==='walk'&&!n.beach?0.15:0),hs=g.userData.hs||1;
      if(n.v){
        if(!n.grounded&&inside<0){const nx2=g.position.x+n.v.x*dt,nz2=g.position.z+n.v.z*dt;if(blocked(nx2,nz2,0.35,null,g.position.y)){n.v.x*=-0.25;n.v.z*=-0.25}}
        g.position.addScaledVector(n.v,dt);if(gy>ROOF.y-1.5){g.position.x=Math.max(ROOF.x0,Math.min(ROOF.x1,g.position.x));g.position.z=Math.max(ROOF.z0,Math.min(ROOF.z1,g.position.z))}
        if(!n.grounded){
          n.v.y-=20*dt;g.rotation.x+=n.spin*dt;g.rotation.z*=Math.exp(-dt*3);
          A[0].rotation.set(Math.sin(t*19)*2,0,-1.1);A[1].rotation.set(Math.cos(t*17)*2,0,1.1);L[0].rotation.set(Math.sin(t*15)*0.9,0,-0.15);L[1].rotation.set(-Math.sin(t*15)*0.9,0,0.15);
          const lo=Math.min(0,2*hs*Math.cos(g.rotation.x)*Math.cos(g.rotation.z));if(g.position.y+lo<gy)g.position.y=gy-lo;
          if(g.position.y+lo<=gy+0.02&&n.v.y<0){
            g.position.y=gy-lo;noise(0.15,160,0.8);
            if(n.v.y<-5&&!n.bounced){n.bounced=true;n.v.y*=-0.28;n.v.x*=0.6;n.v.z*=0.6;n.spin*=0.4}
            else{n.grounded=true;n.v.y=0;g.rotation.x=((g.rotation.x%(2*PI))+3*PI)%(2*PI)-PI;n.lieX=g.rotation.x>=0?PI/2:-PI/2}
          }
        }else{
          const f=Math.exp(-dt*5);n.v.x*=f;n.v.z*=f;const k=Math.min(1,dt*9);
          g.rotation.x+=(n.lieX-g.rotation.x)*k;g.rotation.z+=(0-g.rotation.z)*k;g.position.y+=(gy+0.2*hs-g.position.y)*k;{const lo=Math.min(0,2*hs*Math.cos(g.rotation.x));if(g.position.y+lo<gy+0.12*hs)g.position.y=gy+0.12*hs-lo}
          A[0].rotation.x+=(0-A[0].rotation.x)*k;A[0].rotation.z+=(-1.35-A[0].rotation.z)*k;A[1].rotation.x+=(0-A[1].rotation.x)*k;A[1].rotation.z+=(1.25-A[1].rotation.z)*k;A.forEach(a=>a.rotation.y+=(0-a.rotation.y)*k);L.forEach(l=>l.rotation.y+=(0-l.rotation.y)*k);
          L[0].rotation.x+=(0.1-L[0].rotation.x)*k;L[0].rotation.z+=(-0.25-L[0].rotation.z)*k;L[1].rotation.x+=(-0.15-L[1].rotation.x)*k;L[1].rotation.z+=(0.22-L[1].rotation.z)*k;
          if(Math.hypot(n.v.x,n.v.z)<0.15&&Math.abs(g.rotation.x-n.lieX)<0.05){n.v=null;g.position.y=gy+0.2*hs;g.rotation.x=n.lieX;if(Math.hypot(g.position.x-player.position.x,g.position.z-player.position.z)<30)noise(0.1,120,0.3)}
        }
      }else if(t-n.hit>4.5){
        n.upT=n.upT||t;const u=Math.min(1,(t-n.upT)/0.9),e=u*u*(3-2*u);
        g.rotation.x=n.lieX*(1-e);g.position.y=gy+0.2*hs*(1-e);
        for(const p of [...A,...L]){p.rotation.x*=0.85;p.rotation.z*=0.85}
        if(u>=1){n.hit=0;n.upT=0;n.bounced=false;n.grounded=false;g.rotation.x=g.rotation.z=0;A[0].rotation.set(0,0,-0.08);A[1].rotation.set(0,0,0.08);L.forEach(l=>l.rotation.set(0,0,0));
          if(n.uniform&&POL&&!JAIL){n.chase={t0:t,wh:0};toast('🚨 Le policier se relève… il vient t\'arrêter!')}else{if(n.home){g.position.set(n.home[0],n.home[3],n.home[1]);g.rotation.y=n.home[2]}toast('Il se relève... fâché!')}}
      }
      continue;
    }
    if(driving&&Math.abs(car.userData.vf)>3&&inside<0&&carCircles(car).some(c=>Math.hypot(g.position.x-c[0],g.position.z-c[1])<car.userData.rad+0.5)){
      n.hit=t;const cu=car.userData,sp=Math.abs(cu.vf),dir=Math.sign(cu.vf);
      n.v=new THREE.Vector3(Math.sin(cu.h)*sp*0.9*dir+(rnd()-0.5)*4,6+sp*0.5,Math.cos(cu.h)*sp*0.9*dir+(rnd()-0.5)*4);
      n.spin=8+rnd()*8;cu.vx*=0.85;cu.vz*=0.85;noise(0.16,200,Math.min(1,0.5+sp*0.04));shake=Math.max(shake,0.3);
      toast(n.uniform?'Oh non… tu as frappé le policier!':['Bang!','Strike!','Oups...','Vole, vole!'][Math.floor(rnd()*4)]);
      continue;
    }
    if(n.chase){const P=player.position,dx=P.x-g.position.x,dz=P.z-g.position.z,d=Math.hypot(dx,dz),cs=n.chase;
      if(JAIL||t-cs.t0>45||d>80||(inside>=0&&t-(cs.inT||(cs.inT=t))>8)){n.chase=null;if(n.home){g.position.set(n.home[0],n.home[3],n.home[1]);g.rotation.y=n.home[2]}walkAnim(g,0,0);if(!JAIL)toast('Le policier a perdu ta trace… ouf!');continue}
      if(inside<0)cs.inT=0;
      const slow=!driving||Math.abs(car.userData.vf)<2.5;
      if(inside<0&&slow&&d<(driving?2.4:1.15)){n.chase=null;arrest(n);continue}
      if(inside<0){const sp=6.4*dt;let a=Math.atan2(dx,dz);for(const o of [0,0.6,-0.6,1.2,-1.2,1.9,-1.9]){const x=g.position.x+Math.sin(a+o)*sp,z=g.position.z+Math.cos(a+o)*sp;if(!blocked(x,z,0.3,null)){g.position.x=x;g.position.z=z;a+=o;break}}
        if(!cs.ck||t-cs.ck>2.5){if(cs.ck&&cs.ld-d<2&&d>8){for(const r of [10,14,7]){const x=P.x-dx/d*r,z=P.z-dz/d*r;if(!blocked(x,z,0.35,null)){g.position.x=x;g.position.z=z;break}}}cs.ck=t;cs.ld=d}
        g.rotation.y=a;g.position.y=n.home?n.home[3]||0:0;walkAnim(g,t*12,0.95);if(t-cs.wh>2.6){cs.wh=t;if(d<40){tone(2600,0.12,0,'square',0.05);tone(2600,0.25,0.16,'square',0.05)}}}else walkAnim(g,0,0);
      continue}
    const A=g.userData.arms,L=g.userData.legs,dxp=player.position.x-g.position.x,dzp=player.position.z-g.position.z,dp=Math.hypot(dxp,dzp);
    if(dp>9)n.waved=false;
    if(!n.waved&&!n.waveT&&dp<4.5&&!driving&&inside<0&&!['dance','lie','swim','volley'].includes(n.mode)){n.waveT=t;n.waved=true}
    const waving=n.waveT&&t-n.waveT<2.2;
    if(n.waveT&&!waving){n.waveT=0;A[1].rotation.z=0.08}
    if(n.mode==='walk'){
      const ppx=player.position.x,ppz=player.position.z,ahead=!driving&&inside<0&&Math.hypot((n.alongX?n.p+n.dir*0.5:n.fix)-ppx,(n.alongX?n.fix:n.p+n.dir*0.5)-ppz)<0.85;
      if(!waving&&!ahead){n.p+=n.dir*n.sp*dt;const c0=n.c||0,lm=n.lim||64;if(Math.abs(n.p-c0)>lm){n.dir*=-1;n.p=c0+Math.sign(n.p-c0)*lm}
        const wy=n.beach?0:0.15,o2=n.off||{x:0,z:0};if(n.off)n.off.multiplyScalar(Math.exp(-dt*0.35));if(n.alongX){g.position.set(n.p+o2.x,wy,n.fix+o2.z);g.rotation.y=n.dir>0?PI/2:-PI/2}else{g.position.set(n.fix+o2.x,wy,n.p+o2.z);g.rotation.y=n.dir>0?0:PI}
        walkAnim(g,t*7+n.fix,0.5)}else{walkAnim(g,0,0);if(ahead&&!waving){if(n.alongX)g.rotation.y=n.dir>0?PI/2:-PI/2;else g.rotation.y=n.dir>0?0:PI}}
    }else if(n.mode==='sit'){L.forEach(l=>l.rotation.x=-PI/2);A[0].rotation.x=-0.45;if(!waving)A[1].rotation.x=-0.45;g.position.y=n.home[3]}
    else if(n.mode==='chat'&&g.userData.bottle){walkAnim(g,0,0);if(!waving){const c=(t*0.6+n.ph*5)%5.5,up=c<0.5?ease(c/0.5):c<1.6?1:c<2.1?ease((2.1-c)/0.5):0;armMouth(A[1],up,g.userData.bottle,-1.3*ease((c-0.45)/0.3)*up);A[0].rotation.x=-0.15*Math.max(0,Math.sin(t*1.3+n.ph));g.rotation.y=n.home[2]+Math.sin(t*0.6+n.ph)*0.15}}
    else if(n.mode==='chat'){walkAnim(g,0,0);if(!waving){const q=Math.max(0,Math.sin(t*1.7+n.ph*3));A[1].rotation.x=-0.25-q*0.9;A[1].rotation.z=0.25*q+0.08;A[0].rotation.x=-0.15*Math.max(0,Math.sin(t*1.3+n.ph));g.rotation.y=n.home[2]+Math.sin(t*0.6+n.ph)*0.15}}
    else if(n.mode==='chill'){walkAnim(g,0,0);A[0].rotation.set(0.2,0,-0.6);if(!waving)A[1].rotation.set(0.2,0,0.6);g.rotation.z=Math.sin(t*0.8+n.ph)*0.03}
    else if(n.mode==='lie'){g.rotation.x=-PI/2;g.position.y=(n.home[3]||0)+0.17;A[0].rotation.set(0,0,-0.5);A[1].rotation.set(0,0,0.5);L.forEach(l=>l.rotation.x=0)}
    else if(n.mode==='swim'){g.position.y=(n.home[3]||0)-1.0+Math.sin(t*2+n.ph)*0.06;g.rotation.y=n.home[2]+Math.sin(t*0.5+n.ph)*0.4;A[0].rotation.set(-PI+Math.sin(t*3+n.ph)*1.2,0,-0.3);A[1].rotation.set(-PI-Math.sin(t*3+n.ph)*1.2,0,0.3)}
    else if(n.mode==='volley'){const near=Math.hypot(ball.position.x-g.position.x,ball.position.z-g.position.z)<1.8&&ball.position.y<3.3;const up=near?-2.9:-0.3;A[0].rotation.x+=(up-A[0].rotation.x)*Math.min(1,dt*10);A[1].rotation.x=A[0].rotation.x;L.forEach(l=>l.rotation.x=0)}
    else if(n.mode==='orbit'){if(!waving)n.a+=n.sp*dt*(8/n.r);const x=APH.x+Math.cos(n.a)*n.r,z=APH.z+Math.sin(n.a)*n.r;n.gy=landH(APH,x,z);const o3=n.off||{x:0,z:0};if(n.off)n.off.multiplyScalar(Math.exp(-dt*0.35));g.position.set(x+o3.x,n.gy,z+o3.z);if(!waving){g.rotation.y=Math.atan2(-Math.sin(n.a)*Math.sign(n.sp),Math.cos(n.a)*Math.sign(n.sp));walkAnim(g,t*6+n.ph,0.45)}else walkAnim(g,0,0)}
    else if(n.mode==='dance'){const hype=n.pis?(PIS.dropT>t?5:PIS.hypeT>t?2.4:1):djOn&&(n.home[3]||0)>10?2.2:1,w=t*6*(hype>1?1.3:1)+n.ph,sn=Math.sin(w);g.position.y=(n.home[3]||0)+Math.abs(sn)*0.08*hype;g.rotation.y=n.home[2]+Math.sin(t*2.5+n.ph)*0.7;A[0].rotation.x=-2.3+sn*0.6;A[1].rotation.x=-2.3-sn*0.6;L[0].rotation.x=sn*0.35;L[1].rotation.x=-sn*0.35}
    else walkAnim(g,0,0);
    if(waving){if(n.mode!=='sit')g.rotation.y=Math.atan2(dxp,dzp);A[1].rotation.x=0;A[1].rotation.y=0;if(A[1].userData.fore)A[1].userData.fore.rotation.x=0;A[1].rotation.z=2.5+Math.sin(t*12)*0.35}
    if(n.shove){const sv=n.shove;sv.age+=dt;const mx2=sv.vx*dt,mz2=sv.vz*dt;
      if(!blocked(g.position.x+mx2,g.position.z+mz2,0.3,null)&&Math.hypot(g.position.x+mx2-player.position.x,g.position.z+mz2-player.position.z)>0.65){
        if(n.mode==='walk'||n.mode==='orbit'){n.off=n.off||new THREE.Vector3();n.off.x+=mx2;n.off.z+=mz2;g.position.x+=mx2;g.position.z+=mz2}
        else{g.position.x+=mx2;g.position.z+=mz2;if(n.home){n.home[0]+=mx2;n.home[1]+=mz2}}}
      const fr=Math.exp(-dt*4.5);sv.vx*=fr;sv.vz*=fr;const k=Math.max(0,1-sv.age/0.75);
      g.rotation.y=Math.atan2(sv.fx-g.position.x,sv.fz-g.position.z);g.rotation.x=-0.3*Math.sin(Math.min(1,sv.age/0.75)*PI);
      A[0].rotation.set(-0.6*k,0,-0.9*k-0.08);A[1].rotation.set(-0.6*k,0,0.9*k+0.08);L[0].rotation.x=-0.4*k*Math.sin(sv.age*14);L[1].rotation.x=0.4*k*Math.sin(sv.age*14);
      if(sv.age>0.75){n.shove=null;g.rotation.x=0;A[0].rotation.set(0,0,-0.08);A[1].rotation.set(0,0,0.08)}}
  }
  {const e=$('fx'),on=t<fxs.until;e.hidden=!on;if(on)e.textContent=fxs.label+' · '+Math.ceil(fxs.until-t)+' s'}
  if(menuK&&!wk&&!radioMenu&&(driving||Math.hypot(player.position.x-menuPos[0],player.position.z-menuPos[1])>2.5))closeMenu();
  cur=null;let best=1e9;
  if(mg)cur={label:mg.k==='darts'?(mg.left?'Lancer la fléchette':'...'):mg.mov?'...':'Frapper la blanche',act:mgShoot};
  else if(golf.on)cur={label:golf.mov||golf.sunk?'...':'Putter!',act:golfShoot};
  else if(bb.on&&!driving)cur={label:bb.dunk?'...':!bb.held?'...':Math.hypot(bbHoop().x-player.position.x,BB.cz-player.position.z)<1.7?'SMASH!':'Lancer le ballon',act:bbShoot};
  else if(carry&&!driving)cur={label:'Lancer le ballon',act:throwBall};
  else if(boating)cur={label:'Quitter le bateau',act:leaveBoat};
  else if(wk)cur=$('menu').hidden?{label:'Modifier mon auto',act:()=>wkPanel()}:{label:'Sortir du garage',act:exitWk};
  else if(driving)cur={label:car.userData.bike?'Descendre':car.userData.type==='camion'?'Sortir du camion':'Sortir de l\'auto',act:toggleCar};
  else if(RIDE&&RIDE.shoot)cur={label:'TIRER! · '+(RIDE.score||0),act:RIDE.shoot};
  else if(PIS.bp&&PIS.bp.on)cur={label:PIS.bp.turn==='me'?'LANCER!':'…',act:bpThrow};
  else if(emote&&emote.pisdj)cur={label:'Quitter les platines',act:()=>endEmote()};
  else if(pose)cur={label:pose.extra==='piano'?'Choisir une chanson':pose.extra==='tv'?'Changer de poste':'Se lever',act:pose.extra==='piano'?()=>songMenu(pose.inst||'piano'):pose.extra==='tv'?tvMenu:standUp};
  else{
    if(inside<0){const lb=nearLoose();if(lb){best=lb.d-0.4;cur={label:'Ramasser le ballon',act:()=>pickBall(lb.b)}}}
    for(const s of spots){if(s.where!==inside||(s.lh!==undefined&&s.lh!==lh)||(s.roof!==undefined&&s.roof!==roof)||(s.loft!==undefined&&s.loft!==loftOn)||(loftOn&&s.loft===undefined))continue;const d=Math.hypot(p.x-s.x,p.z-s.z);if(d<s.r&&d<best){best=d;cur=s}}
    if(inside<0&&!cur){for(const b of boats)if(Math.hypot(b.position.x-player.position.x,b.position.z-player.position.z)<3.4){cur={label:'Conduire : '+b.userData.n,act:()=>board(b)};break}}
    if(inside<0&&!cur){const k=nearCar();if(k)cur={label:'Conduire : '+k.userData.n,act:toggleCar}}
  }
  {const pp=player.position,near=!driving&&!boating&&!pose&&!swimming&&inside<0&&npcs.some(n=>!n.hit&&Math.hypot(n.g.position.x-pp.x,n.g.position.z-pp.z)<2.2);$('run').style.display=(driving||boating||pose||mg||golf.on||swimming)?'none':'block';$('jump').style.display=(driving||boating||pose||mg||golf.on||swimming||bb.on)?'none':'block';const pb=$('punch');pb.style.display=(near&&!carry)||vb.on||golf.on||mg||bb.on?'block':'none';const lb=golf.on||mg||bb.on?'Quitter':vb.on?'Smash':'Frapper';if(pb.textContent!==lb)pb.textContent=lb}
  $('rideExit').style.display=RIDE?'block':'none';$('reticle').style.display=RIDE&&RIDE.shoot?'block':'none';
  const a=$('act');if(cur){if(a.textContent!==cur.label){a.textContent=cur.label;a.style.fontSize=cur.label.length>24?'15px':''}a.style.display='block'}else a.style.display='none';
  if(inside>=0&&B[inside].W&&!pose){const bi=B[inside],P=player.position,lim=bi.exitZ>50?bi.D/2-0.5:bi.D/2+0.2;P.x=Math.max(bi.ox-bi.W/2+0.4,Math.min(bi.ox+bi.W/2-0.4,P.x));P.z=Math.max(-bi.D/2+0.4,Math.min(lim,P.z))}
  if(RIDE&&RIDE.yaw!=null&&t-lastDrag>1.2)camYaw+=angDiff(camYaw,RIDE.yaw)*Math.min(1,dt*(RIDE.kind==='coaster'?2:4));
  let big=inside>=0&&B[inside].big,dist=golf.on?4.2:roof?6:lh?5.5:boating?11:driving?10:big?6:inside>=0?6.5:7.5,hgt=golf.on?2.3:roof?3:lh?2.6:boating?5:driving?4.6:big?6.8:inside>=0?8:3.8;if(RIDE&&RIDE.cam){dist=RIDE.cam.d;hgt=RIDE.cam.h}
  const tx=p.x,tz=p.z;
  const gy=(inside<0&&!driving&&!boating&&!RIDE&&!lh&&!roof&&!loftOn)?Math.max(0,baseY()):0;CYS+=(gy-CYS)*Math.min(1,dt*6);const cy=RIDE?Math.max(0,p.y):lh?LH.top:roof?ROOF.y:loftOn?2.75:CYS;const want=new THREE.Vector3(tx-Math.sin(camYaw)*dist,hgt+cy,tz-Math.cos(camYaw)*dist);if(golf.on&&golf.bm){const gb=golf.bm.position,fx=Math.sin(golf.aim),fz=Math.cos(golf.aim);want.set(gb.x-fx*3.4,3.2,gb.z-fz*3.4)}{const cf=(RIDE&&RIDE.camFn)||CAMFN;CAMLOOK=null;if(cf){const r=cf();want.copy(r.p);CAMLOOK=r.l}}if(big&&B[inside].W){const bi=B[inside];want.x=Math.max(bi.ox-bi.W/2+0.4,Math.min(bi.ox+bi.W/2-0.4,want.x));want.z=Math.max(-bi.D/2+0.4,Math.min(bi.D/2-0.4,want.z))}
  if(mg&&mg.k==='darts')want.set(DART.bx+4,2.1,DART.bz-0.6);if(mg&&mg.k==='pool'){const cb=mg.balls.find(b=>b.cue),fx=Math.sin(mg.aim),fz=Math.cos(mg.aim);want.set(POOL.cx+cb.x-fx*1.9,2.7,POOL.cz+cb.z-fz*1.9)}
  if(snap){camPos.copy(want);snap=false}else camPos.lerp(want,1-Math.exp(-dt*8));
  camera.position.copy(camPos);sky.position.copy(camPos);if(shake>0.01){camera.position.x+=(Math.random()-0.5)*shake;camera.position.y+=(Math.random()-0.5)*shake;shake*=Math.exp(-dt*5)}if(mg&&mg.k==='darts')look.set(DART.bx,DART.by-0.2,DART.bz);else if(mg&&mg.k==='pool'){const cb=mg.balls.find(b=>b.cue);look.set(POOL.cx+cb.x+Math.sin(mg.aim)*0.5,POOL.y,POOL.cz+cb.z+Math.cos(mg.aim)*0.5)}else if(golf.on&&golf.bm){const gb=golf.bm.position;look.set(gb.x+Math.sin(golf.aim)*1.6,0,gb.z+Math.cos(golf.aim)*1.6)}else if(CAMLOOK)look.copy(CAMLOOK);else{const ah=RIDE&&RIDE.cam&&RIDE.cam.a||0;look.set(tx+Math.sin(camYaw)*ah,1.3+cy,tz+Math.cos(camYaw)*ah)}camera.lookAt(look);if(window.__cc)window.__cc(camera);if(wk){const c=wk.car.position;const sx=Math.sin(camYaw),sz=Math.cos(camYaw),Rw=Math.min(Math.abs(sx)>0.01?6.7/Math.abs(sx):99,Math.abs(sz)>0.01?5.7/Math.abs(sz):99),R=Math.min(8,Rw-0.2);camera.position.set(c.x+sx*R,5,c.z+sz*R);camera.lookAt(c.x-sx*1.4,-1.8,c.z-sz*1.4);if(camera.fov!==72){camera.fov=72;camera.updateProjectionMatrix()}}else if(camera.fov!==58){camera.fov=58;camera.updateProjectionMatrix()}if(0){}if(dressCam){if($('menu').hidden||menuK!=='custom'){dressCam=null;$('menu').classList.remove('dress')}else{const a=player.rotation.y,P=player.position;camera.position.set(P.x+Math.sin(a)*dressCam.d,P.y+dressCam.h,P.z+Math.cos(a)*dressCam.d);camera.lookAt(P.x,P.y+dressCam.ly,P.z)}}if(t<drunkUntil){const k=Math.min(1,(drunkUntil-t)/4);camera.rotation.z+=Math.sin(t*1.4)*0.07*k;camera.position.y+=Math.sin(t*0.9)*0.15*k}
  sun.position.set(tx+30,50,tz+20);sun.target.position.set(tx,0,tz);sun.target.updateMatrixWorld();
}
const clock=new THREE.Clock();
function loop(){requestAnimationFrame(loop);let dt=Math.min(clock.getDelta(),0.05);if(performance.now()<hitStop)dt*=0.08;t+=dt;update(dt);renderer.render(scene,camera)}

function start(d){
  buildCity();
  if(d&&d.lk)Object.assign(plook,d.lk);plook.belt=false;player=makePlayer();player.position.set(-40,0,-6.5);
  if(d&&d.x!=null){
    money=d.m|0;bank=d.bk|0;inside=d.i??-1;camYaw=d.yaw??camYaw;
    (d.cars||[]).forEach((a,j)=>{const k=cars[j];if(!k)return;k.position.set(a[0],0,a[1]);k.rotation.y=k.userData.h=a[2];k.userData.bodyMat.color.set(a[3])});
    player.position.set(d.x,0,d.z);if(inside>=0)setIndoor(true);
    if(d.di>=0&&cars[d.di]&&inside<0){car=cars[d.di];driving=true;player.visible=false}
    $('intro').style.display='none';
  }
  hud();$('load').remove();
  window.claude?.hot?.snapshot?.(()=>({x:player.position.x,z:player.position.z,m:money,bk:bank,i:inside,yaw:camYaw,lk:plook,cars:cars.map(k=>[k.position.x,k.position.z,k.userData.h,k.userData.bodyMat.color.getHex()]),di:driving?cars.indexOf(car):-1}));

  /* crochet pour les tests automatisés (inactif en jeu) */
  if(window.__PV_TEST)window.__g={scene,camera,renderer,update,spots,npcs,B,colliders,cars,keys,enter,exitTo,closeMenu,toggleCar,hud,get player(){return player},get inside(){return inside},get money(){return money},get driving(){return driving},get car(){return car},get t(){return t},get RIDE(){return RIDE},get CAMFN(){return CAMFN}};
  loop();
}
/* ---------- carte ---------- */
const mapS={z:1,px:0,py:0,W:0,H:0,b:null,sc:1};
function mapWorldPos(){if(inside>=0&&B[inside].door)return B[inside].door;const o=(typeof driving!=='undefined'&&driving&&car)?car.position:player.position;return {x:o.x,z:o.z}}
function openMap(){const ds=B.filter(b=>b.door&&b.door.x<900).concat(mapLabels);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;ds.forEach(b=>{x0=Math.min(x0,b.door.x);x1=Math.max(x1,b.door.x);z0=Math.min(z0,b.door.z);z1=Math.max(z1,b.door.z)});
  const pp=mapWorldPos();x0=Math.min(x0,pp.x);x1=Math.max(x1,pp.x);z0=Math.min(z0,pp.z);z1=Math.max(z1,pp.z);x0-=30;x1+=30;z0-=30;z1+=30;
  const sc=Math.min(5,2600/(x1-x0),2600/(z1-z0)),W=Math.round((x1-x0)*sc),H=Math.round((z1-z0)*sc);mapS.b={x0,z0};mapS.sc=sc;mapS.W=W;mapS.H=H;
  const cam=new THREE.OrthographicCamera(x0,x1,-z0,-z1,270,320);cam.position.set(0,300,0);cam.up.set(0,0,-1);cam.lookAt(0,0,0);
  const rt=new THREE.WebGLRenderTarget(W,H),fog=scene.fog;scene.fog=null;renderer.setRenderTarget(rt);renderer.render(scene,cam);renderer.setRenderTarget(null);scene.fog=fog;
  const px=new Uint8Array(W*H*4);renderer.readRenderTargetPixels(rt,0,0,W,H,px);rt.dispose();
  const cv=$('mapcv');cv.width=W;cv.height=H;const g=cv.getContext('2d'),id=g.createImageData(W,H);
  for(let y=0;y<H;y++)id.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);g.putImageData(id,0,0);
  const P=(x,z)=>[(x-x0)*sc,(z-z0)*sc];g.textAlign='center';g.textBaseline='middle';
  const fs=Math.max(11,Math.round(sc*2.6));g.font=fs+"px 'Lilita One',sans-serif";
  ds.forEach(b=>{const [a,c]=P(b.door.x,b.door.z);g.fillStyle='#ffd23f';g.beginPath();g.arc(a,c,fs*0.35,0,7);g.fill();const tw=g.measureText(b.n).width+10;g.fillStyle='rgba(16,34,58,.85)';g.fillRect(a-tw/2,c-fs*1.75,tw,fs*1.3);g.fillStyle='#fff';g.fillText(b.n,a,c-fs*1.1)});
  const [a,c]=P(pp.x,pp.z),r=fs*0.9,fa=(inside<0&&typeof driving!=='undefined'&&driving&&car)?car.rotation.y:face;
  g.save();g.translate(a,c);g.rotate(-fa+Math.PI);g.fillStyle='#e53935';g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(0,-r*1.3);g.lineTo(r*0.8,r*0.8);g.lineTo(0,r*0.35);g.lineTo(-r*0.8,r*0.8);g.closePath();g.fill();g.stroke();g.restore();
  $('mapv').classList.add('on');const w=$('mapw');mapS.z=Math.max(w.clientWidth/W,w.clientHeight/H)*1.6;mapCenter(a,c)}
function mapCenter(a,c){const w=$('mapw');mapS.px=w.clientWidth/2-a*mapS.z;mapS.py=w.clientHeight/2-c*mapS.z;mapApply()}
function mapApply(){const w=$('mapw'),mz=Math.min(w.clientWidth/mapS.W,w.clientHeight/mapS.H);mapS.z=Math.max(mz,Math.min(4,mapS.z));
  mapS.px=Math.min(0,Math.max(w.clientWidth-mapS.W*mapS.z,mapS.px));mapS.py=Math.min(0,Math.max(w.clientHeight-mapS.H*mapS.z,mapS.py));
  if(mapS.W*mapS.z<w.clientWidth)mapS.px=(w.clientWidth-mapS.W*mapS.z)/2;if(mapS.H*mapS.z<w.clientHeight)mapS.py=(w.clientHeight-mapS.H*mapS.z)/2;
  $('mapcv').style.transform=`translate(${mapS.px}px,${mapS.py}px) scale(${mapS.z})`}
function mapZoom(f,cx,cy){const w=$('mapw');cx=cx??w.clientWidth/2;cy=cy??w.clientHeight/2;const ox=(cx-mapS.px)/mapS.z,oy=(cy-mapS.py)/mapS.z;mapS.z*=f;mapApply();mapS.px=cx-ox*mapS.z;mapS.py=cy-oy*mapS.z;mapApply()}
$('emap').onclick=e=>{e.stopPropagation();openMap()};$('mcl').onclick=()=>$('mapv').classList.remove('on');$('mzi').onclick=()=>mapZoom(1.4);$('mzo').onclick=()=>mapZoom(1/1.4);
$('mme').onclick=()=>{const p=mapWorldPos();mapCenter((p.x-mapS.b.x0)*mapS.sc,(p.z-mapS.b.z0)*mapS.sc)};
{const w=$('mapw'),pts=new Map();let ld=0;w.addEventListener('pointerdown',e=>{w.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const [p1,p2]=[...pts.values()];ld=Math.hypot(p1[0]-p2[0],p1[1]-p2[1])}});
 w.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;const o=pts.get(e.pointerId);if(pts.size===1){mapS.px+=e.clientX-o[0];mapS.py+=e.clientY-o[1];mapApply()}pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size===2){const [p1,p2]=[...pts.values()],d=Math.hypot(p1[0]-p2[0],p1[1]-p2[1]),r=w.getBoundingClientRect();if(ld)mapZoom(d/ld,(p1[0]+p2[0])/2-r.left,(p1[1]+p2[1])/2-r.top);ld=d}});
 const up=e=>{pts.delete(e.pointerId);ld=0};w.addEventListener('pointerup',up);w.addEventListener('pointercancel',up);w.addEventListener('wheel',e=>{e.preventDefault();const r=w.getBoundingClientRect();mapZoom(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top)},{passive:false})}
const boot=()=>{const h=window.claude?.hot;h?.ready?h.ready(start):start(h?.data??{})};
Promise.race([document.fonts.load('76px "Lilita One"'),new Promise(r=>setTimeout(r,1500))]).catch(()=>{}).then(boot);
}
