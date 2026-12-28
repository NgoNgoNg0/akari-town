// 画面の仕上げ: すき間の影、光の筋、にじみ、自動露出、色づくり
import * as THREE from './three.module.js';
import {HEAD,LIGHT} from './glsl.js';
const VS=`in vec3 position; out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const DEP=`uniform sampler2D uD; uniform vec4 uP; uniform mat4 uIV; // uP: tan(x), tan(y), near, far
float lin(float z){ return uP.z*uP.w/(uP.w-z*(uP.w-uP.z)); }
vec3 vpos(vec2 u){ float d=lin(textureLod(uD,u,0.).r); return vec3((u*2.-1.)*uP.xy*d,-d); }
`;
const AO=HEAD+DEP+`in vec2 vU; out vec4 o; uniform vec2 uPx;
void main(){ float z0=textureLod(uD,vU,0.).r; if(z0>=.99999){ o=vec4(1.,1.,0,0); return; } vec3 p=vpos(vU); 
  vec3 r1=vpos(vU+vec2(uPx.x,0.))-p,l1=p-vpos(vU-vec2(uPx.x,0.)),u1=vpos(vU+vec2(0.,uPx.y))-p,d1=p-vpos(vU-vec2(0.,uPx.y)); vec3 N=normalize(cross(abs(r1.z)<abs(l1.z)?r1:l1,abs(u1.z)<abs(d1.z)?u1:d1));
  float R=mix(.55,2.2,smoothstep(3.,40.,-p.z)), rs=clamp(R/(-p.z*uP.y)*.5,.004,.16); float rot=ign(gl_FragCoord.xy)*6.28, a=0.; const int n=AOTAPS; 
  for(int i=0;i<n;i++){ float t=(float(i)+.5+fract(rot*3.7)*.5)/float(n); float an=float(i)*2.39996+rot; vec2 u=vU+vec2(cos(an)*uPx.x/uPx.y,sin(an))*rs*t*vec2(1.); vec3 v=vpos(u)-p; float d2=dot(v,v), vn=dot(v,N); a+=max(0.,vn-.015*-p.z*.12-.01)/(d2+.02*R)*smoothstep(R*R*1.6,0.,d2); }
  o=vec4(clamp(1.-a*2.3*R/float(n),0.,1.),clamp(-p.z/200.,0.,1.),0.,1.); }`;
const BLUR=HEAD+`in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec2 c=textureLod(uT,vU,0.).rg; float s=0.,w=0.; for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ vec2 q=textureLod(uT,vU+(vec2(x,y)+.5)*uPx,0.).rg; float k=exp(-abs(q.g-c.g)/(c.g*.04+.0004)); s+=q.r*k; w+=k; } o=vec4(s/max(w,1e-4),c.g,0.,1.); }`;
const VOL=HEAD+LIGHT+DEP+`in vec2 vU; out vec4 o;
void main(){ vec3 p=vpos(vU); float d=length(p); vec3 v=mat3(uIV)*(p/d); float D=min(d,uFog.w*1.6); float j=ign(gl_FragCoord.xy+floor(mod(uTime*60.,8.))*5.588); float mu=dot(v,uSun); float hg=.28*.0796*(1.-.49)/pow(1.49-1.4*mu,1.5)+.0597*(1.+mu*mu)*.6; float s=0.; const int n=VOLN; float tp=0.;
  for(int i=0;i<n;i++){ float t=(float(i)+j)/float(n); t=t*t*D+.15; vec3 w=uCam+v*t; float dt=max(t-tp,0.); tp=t; float f=(uFog.y*3.2*exp(-max(w.y,0.)/uFog.z)*(.45+1.1*vnoise(w.xz*.05+w.y*.13+uTime*.03))+.0021); vec3 p1=(uM1*vec4(w,1.)).xyz; float e=edge(p1); float sh=e>0.?texture(uS1,p1):texture(uS2,(uM2*vec4(w,1.)).xyz); s+=f*sh*dt*(1.-smoothstep(uFog.w*.9,uFog.w*1.6,t)); }
  o=vec4(vec3(s*hg),clamp(d/200.,0.,1.)); }`;
const DOWN=HEAD+`in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
vec3 g(vec2 d){ vec3 c=min(textureLod(uT,vU+d*uPx,0.).rgb,vec3(60.)); return c; } float kw(vec3 c){ return uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*.6):1.; }
void main(){ vec3 a=g(vec2(-1,-1)),b=g(vec2(1,-1)),c=g(vec2(-1,1)),d=g(vec2(1,1)),e=g(vec2(0)),f=g(vec2(-2,0)),h=g(vec2(2,0)),i=g(vec2(0,-2)),j=g(vec2(0,2)); float w=0.; vec3 s=vec3(0.);
 vec3 q[9]=vec3[9](a,b,c,d,e,f,h,i,j); float z[9]=float[9](.16,.16,.16,.16,.12,.06,.06,.06,.06); for(int k=0;k<9;k++){ float m=z[k]*kw(q[k]); s+=q[k]*m; w+=m; } o=vec4(max(s/w,0.),1.); }`;
const UP=HEAD+`in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec3 s=textureLod(uT,vU,0.).rgb*.25; vec2 e=uPx; s+=(textureLod(uT,vU+vec2(e.x,0),0.).rgb+textureLod(uT,vU-vec2(e.x,0),0.).rgb+textureLod(uT,vU+vec2(0,e.y),0.).rgb+textureLod(uT,vU-vec2(0,e.y),0.).rgb)*.125; s+=(textureLod(uT,vU+e,0.).rgb+textureLod(uT,vU-e,0.).rgb+textureLod(uT,vU+vec2(e.x,-e.y),0.).rgb+textureLod(uT,vU+vec2(-e.x,e.y),0.).rgb)*.0625; o=vec4(s,1.); }`;
const EXPO=HEAD+`out vec4 o; uniform sampler2D uT,uPrev; uniform float uK; void main(){ float s=0.,w=0.; for(int y=0;y<6;y++)for(int x=0;x<8;x++){ vec2 u=(vec2(x,y)+.5)/vec2(8.,6.); vec2 q=u-vec2(.5,.45); float k=exp(-dot(q,q)*3.); vec3 c=textureLod(uT,u,0.).rgb; s+=log(max(dot(c,vec3(.2126,.7152,.0722)),1e-4))*k; w+=k; } float l=exp(s/w); float p=texelFetch(uPrev,ivec2(0),0).r; o=vec4(p>0.?exp(mix(log(p),log(l),uK)):l,0,0,1); }`;
const FIN=HEAD+DEP+`in vec2 vU; out vec4 o; uniform sampler2D uT,uAOt,uVol,uBl,uEx; uniform vec2 uPx,uPx2,uPx4; uniform vec4 uGrade; uniform vec3 uTint; uniform float uOver;
float aoUp(float z){ float s=0.,w=0.; vec2 b=(floor(vU/uPx2-.5)+.5)*uPx2; vec2 f=fract(vU/uPx2-.5); for(int i=0;i<4;i++){ vec2 q=vec2(i&1,i>>1); vec2 t=textureLod(uAOt,b+q*uPx2,0.).rg; vec2 g=mix(1.-f,f,q); float k=g.x*g.y*exp(-abs(t.g-z)/(z*.05+.0006))+1e-5; s+=t.r*k; w+=k; } return s/w; }
vec3 volUp(float z){ vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec4 t=textureLod(uVol,vU+(vec2(x,y)-.5)*uPx4,0.); float k=exp(-abs(t.a-z)/(z*.12+.006))+1e-4; s+=t.rgb*k; w+=k; } return s/w; }
vec3 agx(vec3 v){ const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); v=m*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
  float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(uGrade.y)); l=dot(v,vec3(.2126,.7152,.0722)); v=l+uGrade.z*(v-l);
  const mat3 i=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); v=i*v; return pow(max(v,0.),vec3(2.2)); }
void main(){ vec3 c=textureLod(uT,vU,0.).rgb; float zr=textureLod(uD,vU,0.).r; float dl=lin(zr); float z=clamp(dl/200.,0.,1.);
  // ほんの少しだけ輪郭を立てる
  vec3 n=textureLod(uT,vU+vec2(uPx.x,0),0.).rgb+textureLod(uT,vU-vec2(uPx.x,0),0.).rgb+textureLod(uT,vU+vec2(0,uPx.y),0.).rgb+textureLod(uT,vU-vec2(0,uPx.y),0.).rgb; vec3 sh=c-n*.25; float lm=dot(c,vec3(.33))+.02; c+=clamp(sh,-lm*.35,lm*.35)*.30;
  c=max(c,0.); if(zr<.99999){ float a=aoUp(z); a=pow(a,1.45); float k=mix(1.,smoothstep(.2,3.,lm),.35); c*=mix(1.,a,(1.-smoothstep(60.,180.,dl)*.7)*(1.-.35*k)); }
  c+=volUp(length(vec3((vU*2.-1.)*uP.xy*dl,dl))/200.)*uSunE*.55; vec3 bl=textureLod(uBl,vU,0.).rgb*(1./6.); c=mix(c,bl,.030)+max(bl-c*1.2,0.)*.035;
  float ex=texelFetch(uEx,ivec2(0),0).r; ex=uGrade.x*.19/max(pow(ex,.80)*pow(.5,.20),.02); c*=ex*uTint; vec2 q=vU-.5; c*=1.-dot(q,q)*.55;
  c=agx(c); { float l=dot(c,vec3(.2126,.7152,.0722)); float w=smoothstep(.02,.55,l); c*=mix(vec3(.985,.99,1.025),vec3(1.05,1.004,.93),mix(.5,w,uGrade.w)); }
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); 
  float g=hash12(gl_FragCoord.xy+fract(uTime)*317.)+hash12(gl_FragCoord.yx+fract(uTime)*131.)-1.; c+=g*(.012*(1.-.6*dot(c,vec3(.33)))+.002); o=vec4(c,1.); }`;
export class Post{
  constructor(R,U,defs,Q){ this.R=R; this.U=U; this.cam=new THREE.Camera(); this.scene=new THREE.Scene(); const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)); this.tri=new THREE.Mesh(g); this.tri.frustumCulled=false; this.scene.add(this.tri);
    const d=defs+`#define AOTAPS ${Q.ao}\n#define VOLN ${Q.vol}\n`; this.V=(x)=>({value:x}); this.u={uD:this.V(null),uP:this.V(new THREE.Vector4()),uIV:this.V(new THREE.Matrix4()),uT:this.V(null),uPx:this.V(new THREE.Vector2()),uPx2:this.V(new THREE.Vector2()),uPx4:this.V(new THREE.Vector2()),uFirst:this.V(0),uPrev:this.V(null),uK:this.V(1),uAOt:this.V(null),uVol:this.V(null),uBl:this.V(null),uEx:this.V(null),uGrade:this.V(new THREE.Vector4(1,1.18,1.12,0)),uTint:this.V(new THREE.Vector3(1,1,1)),uOver:this.V(0)};
    Object.assign(this.u,U); const mk=(f,o={})=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VS,fragmentShader:d+f,uniforms:this.u,depthTest:false,depthWrite:false,...o}); this.m={ao:mk(AO),blur:mk(BLUR),vol:mk(VOL),down:mk(DOWN),up:mk(UP,{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor}),ex:mk(EXPO),fin:mk(FIN)};
    const e=()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); this.exA=e(); this.exB=e(); this.snap=2; }
  rt(w,h,type=THREE.HalfFloatType,o={}){ return new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o}); }
  size(w,h,samples){ for(const t of this.all??[]) t.dispose(); this.w=w; this.h=h; const dt=new THREE.DepthTexture(w,h,THREE.UnsignedIntType); this.main=this.rt(w,h,THREE.HalfFloatType,{depthBuffer:true,samples,depthTexture:dt}); const w2=w>>1,h2=h>>1; this.ao=this.rt(w2,h2,THREE.HalfFloatType,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); this.ao2=this.rt(w2,h2,THREE.HalfFloatType,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); this.vol=this.rt(w>>2,h>>2); this.b=[]; for(let i=1;i<=6;i++) this.b.push(this.rt(w>>i,h>>i)); this.all=[this.main,this.ao,this.ao2,this.vol,...this.b]; }
  draw(m,t,clear=false){ this.tri.material=m; this.R.setRenderTarget(t); this.R.autoClear=clear; this.R.render(this.scene,this.cam); }
  run(camera,dt,on=true){ const u=this.u,s=(t)=>u.uPx.value.set(1/t.width,1/t.height); u.uD.value=this.main.depthTexture; const ty=Math.tan(camera.fov*Math.PI/360); u.uP.value.set(ty*camera.aspect,ty,camera.near,camera.far); u.uIV.value.copy(camera.matrixWorld);
    s(this.ao); this.draw(this.m.ao,this.ao); u.uT.value=this.ao.texture; this.draw(this.m.blur,this.ao2); this.draw(this.m.vol,this.vol);
    let src=this.main; this.b.forEach((t,i)=>{ u.uT.value=src.texture; s(src); u.uFirst.value=i===0?1:0; this.draw(this.m.down,t); src=t; });
    u.uT.value=this.b[4].texture; u.uPrev.value=this.exA.texture; u.uK.value=this.snap>0?1:1-Math.exp(-dt*1.3); if(this.snap>0){ this.snap--; } this.draw(this.m.ex,this.exB); [this.exA,this.exB]=[this.exB,this.exA];
    for(let i=5;i>0;i--){ u.uT.value=this.b[i].texture; s(this.b[i]); this.draw(this.m.up,this.b[i-1]); }
    // 足し合わせた段の数で割る代わりに係数でならす
    u.uT.value=this.main.texture; s(this.main); u.uPx2.value.set(1/this.ao2.width,1/this.ao2.height); u.uPx4.value.set(1/this.vol.width,1/this.vol.height); u.uAOt.value=this.ao2.texture; u.uVol.value=this.vol.texture; u.uBl.value=this.b[0].texture; u.uEx.value=this.exA.texture; this.draw(this.m.fin,null); }
}
