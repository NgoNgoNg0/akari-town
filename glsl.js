// 全部の材質で共通に使う GLSL
export const HEAD=`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;
#define PI 3.14159265
uniform vec3 uSun,uSunE,uSkyE,uCam; uniform float uTime,uRef;
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
// 空: 2枚の写真を時刻で混ぜる。uSkyA: 太陽の方位、混ぜる割合、細かさの幅 x2
export const SKY=`uniform sampler2D uSkyB,uSkyD0,uSkyD1; uniform vec4 uSkyA; uniform vec3 uSkyI; // 段 a, 段 b, 太陽の方位
uniform float uSkyL;
vec3 skyBaseI(vec2 u,float i){ return textureLod(uSkyB,vec2(u.x,(clamp(u.y,.5/64.,63.5/64.)+i)/6.),0.).rgb; }
vec2 skyUV(vec3 d){ return vec2(fract((atan(d.z,d.x)-uSkyA.x)/(2.*PI)),acos(clamp(d.y,0.,1.))/(PI*.5)); }
vec3 skyBase(vec3 d){ vec2 u=skyUV(d); return mix(skyBaseI(u,uSkyI.x),skyBaseI(u,uSkyI.y),uSkyA.y)*uSkyL; }
vec3 skyCol(vec3 d){ vec2 u=skyUV(d); vec2 dx=vec2(.00025,0.),dy=vec2(0.,.0008); vec3 a=skyBaseI(u,uSkyI.x)*exp2((textureGrad(uSkyD0,u,dx,dy).rgb-.5)*uSkyA.z),b=skyBaseI(u,uSkyI.y)*exp2((textureGrad(uSkyD1,u,dx,dy).rgb-.5)*uSkyA.w); float nf=smoothstep(.03,.004,uSkyL); return mix(a,b,uSkyA.y)*uSkyL*mix(vec3(1.),vec3(.62,.80,1.25),nf)+nf*vec3(.0011,.0019,.0044)*(.8+2.2*exp(-max(d.y,0.)*4.5)); }
`;
export const LIGHT=SKY+`
uniform vec4 uFog; uniform vec3 uBW; // もや、朝昼夕の照り返しの割合
uniform sampler2DShadow uS0,uS1,uS2,uS3; uniform mat4 uM0,uM1,uM2,uM3; uniform vec4 uSh; uniform vec2 uSh3; // uS3: 動く物だけの影
float pcf(sampler2DShadow s,vec3 p,float r,int n,float rot){ float a=0.; for(int i=0;i<n;i++){ float q=sqrt((float(i)+.5)/float(n)),t=float(i)*2.39996+rot; a+=texture(s,vec3(p.xy+vec2(cos(t),sin(t))*q*r,p.z)); } return a/float(n); }
float edge(vec3 p){ vec2 e=abs(p.xy-.5); return 1.-smoothstep(.46,.495,max(e.x,e.y)); }
float sunShadow(vec3 w,vec3 N,float rot){
  float nl=clamp(dot(N,uSun),0.,1.); vec3 b=N*(.03+.05*(1.-nl)); float s=1.;
  vec3 p1=(uM1*vec4(w+b*1.6,1.)).xyz; float e1=edge(p1); float far=1.;
  if(e1<.999){ vec3 p2=(uM2*vec4(w+N*.3,1.)).xyz; if(edge(p2)>0.) far=mix(1.,pcf(uS2,p2-vec3(0,0,.0004),uSh.z*1.6,TAPS2,rot),edge(p2)); }
  float m=e1>0.?pcf(uS1,p1-vec3(0,0,.00025),uSh.y*(TAPS1<8?1.35:1.8),TAPS1,rot):1.; s=mix(far,m,e1);
  if(uSh.w>0.&&s>0.){ vec3 p0=(uM0*vec4(w+b*.6,1.)).xyz; float e0=edge(p0); if(e0>0.) s=min(s,mix(1.,pcf(uS0,p0-vec3(0,0,.0002),uSh.x*2.6,TAPS1,rot),e0)); }
  if(uSh3.y>0.&&s>0.){ vec3 p3=(uM3*vec4(w+b*.7,1.)).xyz; float e3=edge(p3); if(e3>0.) s=min(s,mix(1.,pcf(uS3,p3-vec3(0,0,.0003),uSh3.x*1.6,4,rot),e3)); }
  return s; }
float D_ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-6); }
float V_sm(float nl,float nv,float a){ float a2=a*a; return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5); }
vec3 envBRDF(vec3 f0,float r,float nv){ vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y; vec2 ab=vec2(-1.04,1.04)*a+c.zw; return f0*ab.x+ab.y; }
uniform samplerCube uEnv; uniform float uEnvK;
// まわりの映り込み。上は空、横と下は近くの景色を小さく描いた立方体
vec3 envCol(vec3 R,float rough,float vis,vec3 amb){ vec3 s=skyBase(normalize(vec3(R.x,max(R.y,.03),R.z))); vec3 e=textureLod(uEnv,R,rough*5.+.0).rgb; vec3 o=mix(mix(amb,s,smoothstep(-.1,.35,R.y)),e,uEnvK); return mix(amb,o,clamp(vis,0.,1.)); }
// 建物の並びと地面も映る映り込み。空は上のほうにだけ見える
vec3 cityCol(vec3 R,float rg,float sk,vec3 amb,vec3 w){ vec3 e=envCol(R,rg,sk,amb); if(rg<.1&&R.y>.02) e=mix(e,skyCol(R),smoothstep(.02,.14,R.y)*(.35+.65*sk)); float a=atan(R.x,R.z); vec2 g=floor(w.xz*.12); float h=mix(.62,.14,clamp(sk*1.25-.1,0.,1.))+.26*vnoise(vec2(a*2.6+g.x*.31,g.y*.27))+.14*step(.5,vnoise(vec2(a*7.+3.,1.7+g.x*.2))); float b=smoothstep(h+.012+rg*.3,h-.012-rg*.3,R.y); float win=step(.38,fract(a*21.))*step(.42,fract(R.y*13.)); float id=vnoise(vec2(floor(a*7.)*3.1,g.y)); vec2 rh=normalize(R.xz+1e-5); float lt=clamp(dot(-rh,uSun.xz),0.,1.)*smoothstep(h-.42,h-.2,R.y);
  vec3 bl=(amb*(.24+.40*id)+uSunE*lt*(.05+.10*id))*mix(vec3(1.,.95,.87),vec3(.92,.97,1.),id)*(1.-.62*win*step(R.y,h-.04)); vec3 gd=amb*.20+uSunE*max(uSun.y,0.)*.028; e=mix(e,bl,b); return mix(e,gd,smoothstep(.015,-.05,R.y)); }
// 板ガラス: 裏と表の2枚分。1枚ごとにわずかに傾き、面はゆるく波打つ
float glassF(float nv){ return .08+.92*pow(1.-nv,5.); }
vec3 paneN(vec3 N,vec3 w,float id){ vec3 T=normalize(cross(vec3(0,1,0),N)+1e-5); float u=dot(w,T); vec2 t=(hash22(vec2(floor(u*1.18+id),floor(w.y*.8)+id))-.5)*.030; float wv=(vnoise(vec2(u*2.3+id,w.y*1.4))-.5)*.034; return normalize(N+T*(t.x+wv)+vec3(0,1,0)*(t.y+wv*.7)); }
struct L{ vec3 amb; float sky; }; // amb: 放射照度/PI
vec3 shade(vec3 w,vec3 V,vec3 N,vec3 alb,float rough,float metal,float ao,float sh,L l){
  float nl=dot(N,uSun),nv=clamp(abs(dot(N,V)),.02,1.); vec3 H=normalize(V+uSun); float a=max(rough*rough,.02); vec3 f0=mix(vec3(.04),alb,metal); vec3 da=alb*(1.-metal);
  float ln=max(nl,0.); vec3 F=f0+(1.-f0)*pow(1.-clamp(dot(V,H),0.,1.),5.);
  vec3 c=(da/PI*ln+F*min(D_ggx(clamp(dot(N,H),0.,1.),a),60.)*V_sm(ln,nv,a)*ln)*uSunE*sh;
  vec3 occ=vec3(ao); c+=da*l.amb*mix(occ,1.-(1.-occ)*(1.-alb),.5);
  vec3 R=reflect(-V,N); c+=envCol(R,rough,clamp(l.sky*1.5+.15,0.,1.),l.amb)*envBRDF(f0,rough,nv)*ao; return c; }
vec3 applyFog(vec3 c,vec3 w){ c=min(c,vec3(uEnvK<.5?5.:40.)); vec3 r=w-uCam; float d=length(r); vec3 v=r/max(d,1e-4);
  float hm=uFog.z,y0=max(uCam.y,0.),y1=w.y,k=(y1-y0); float od=uFog.y*exp(-y0/hm)*(abs(k)>.02?(1.-exp(-k/hm))*hm/k:1.)*d;
  vec3 ext=vec3(.62,.85,1.35)*uFog.x*d*exp(-max(y0+k*.5,0.)/900.); float mu=dot(v,uSun);
  vec3 sb=skyBase(normalize(vec3(v.x,max(v.y,0.)+.05,v.z))); float hg=.0597*(1.+mu*mu)+.28*.0796*(1.-.49)/pow(1.49-1.4*mu,1.5);
  vec3 sun=uSunE*hg*smoothstep(uFog.w*.4,uFog.w*2.2,d)*.7; vec3 t=exp(-ext-od); return c*t+(sb*.85+sun)*(1.-t); }
// 焼いた光をほどく
uniform sampler2D uLit; // 建物ごとの明かり
uniform vec4 uGlow; // 都会の夜の、空気ごと明るい感じ
float lit(float g){ return texelFetch(uLit,ivec2(int(g+.5),0),0).r; }
L bake(vec4 a,vec4 b,float lamp,float spill){ L l; a*=a; b*=b; l.sky=a.r; l.amb=(vec3(.011,.013,.019)*smoothstep(.12,.012,uSkyE.g)+uSkyE*a.r+uSunE*(dot(uBW,a.gba)*1.05)+b.rgb*2.*lamp+vec3(1.15,1.,.78)*b.a*spill)/PI+uGlow.rgb*(.25+.75*a.r); return l; }
`;
// 窓の奥に部屋があるように見せる
export const ROOM=`uniform vec4 uWin; // 家の明かりの割合、会社の明かりの割合、昼の明るさ
float gDay=1.; // その窓に届く昼の光
vec3 room(vec2 uv,vec3 d,float seed,float grp,bool cur){ float h=hash12(vec2(seed*.37,grp)),h2=fract(h*17.3),h3=fract(h*91.7); float off=grp>251.5&&grp<252.5?1.:0.; float hw=off>.5?3.2:1.45+h2*.9; float cell=floor((uv.x+hw)/(2.*hw)); if(abs(uv.x)>hw){ uv.x=mod(uv.x+hw,2.*hw)-hw; h=fract(h+cell*.37); h3=fract(h3+cell*.61); }
  float on; if(grp>250.5&&grp<251.5) on=step(h3,uWin.x); else if(off>.5) on=step(h3,uWin.y); else on=lit(grp); float tw=off>.5?0.:h2; vec3 lc=mix(vec3(1.,.97,.9),vec3(1.,.72,.42),tw)*(off>.5?.85:.62+.5*h)*on; lc*=mix(.30,1.,smoothstep(.0,.35,uWin.z))*mix(1.,off>.5?.75:.42,smoothstep(1.2,2.6,uWin.z))*(.55+.9*fract(h*7.3)); // 夜は目が慣れるぶん、部屋の明かりを抑えて中が見えるようにする
 
  float D=off>.5?6.:2.8+h*1.6,Hc=off>.5?2.7:2.4; vec3 o=vec3(uv,0.); vec3 iv=1./(d+sign(d)*1e-5+vec3(1e-6)); float tx=((d.x>0.?hw:-hw)-o.x)*iv.x,ty=((d.y>0.?Hc:0.)-o.y)*iv.y,tz=D*iv.z; float t=min(tx,min(ty,tz)); vec3 p=o+d*t; vec3 wc=mix(vec3(.78,.74,.66),mix(vec3(.72,.76,.74),vec3(.8,.7,.6),h2),.6); vec3 c; float dl=exp(-p.z*.55);
  if(t==ty&&d.y>0.){ c=vec3(.8); vec2 q=abs(vec2(off>.5?mod(p.x+1.2,2.4)-1.2:p.x,off>.5?mod(p.z,2.2)-1.1:p.z-D*.5)); float lp=off>.5?step(q.x,.62)*step(q.y,.1):1.-smoothstep(.24,.27,length(q)); c=c*(lc*.5+uWin.z*gDay*dl*.13)+lp*lc*4.; return c; }
  else if(t==ty) c=off>.5?vec3(.3,.31,.33):mix(vec3(.42,.3,.2),vec3(.55,.52,.36),step(.6,h3)); else { c=wc; if(t==tz){ vec2 q=vec2(p.x/hw,p.y); float b=step(abs(q.x-(h-.5)),.28)*step(q.y,.9+h2*.95); vec3 fc=mix(vec3(.3,.2,.13),vec3(.55,.5,.45),h3); c=mix(c,fc*(.7+.3*step(.5,fract(q.y*3.1))),b); float pic=step(abs(q.x+(h-.5)*1.1),.14)*step(abs(q.y-1.55),.2); c=mix(c,vec3(.35,.42,.5),pic*(1.-b)); } }
  // 途中の家具
  float zf=D*(.45+.25*h2),tf=zf*iv.z; if(tf<t&&tf>0.){ vec3 f=o+d*tf; float fx=(h3-.5)*hw; float s=step(abs(f.x-fx),.55+.3*h)*step(f.y,.72+.06*h)*step(.05,f.y); if(off>.5) s=step(f.y,.74)*step(.22,fract(f.x*.62+h))+step(abs(fract(f.x*.62+h)-.6),.16)*step(f.y,1.12)*step(.7,f.y); if(s>.5){ c=off>.5?vec3(.5,.51,.52):mix(vec3(.32,.22,.15),vec3(.36,.36,.38),h2); p=f; dl=exp(-p.z*.55); } }
  c*=lc*(.55+.45*smoothstep(0.,2.4,p.y))+uWin.z*gDay*dl*.07;
  if(cur){ float open=h<.35?0.:h2*.75; float x=uv.x; float side=smoothstep(open*hw*.8,open*hw*.8+.03,abs(x)); float fold=.76+.24*sin(x*38.+sin(x*9.)*2.); vec3 cc=mix(vec3(.80,.78,.72),mix(vec3(.50,.39,.28),vec3(.27,.36,.40),step(.5,h3)),step(.42,h2)); float op=h3<.5?.96:.72; // カーテン、レース、ブラインド
    if(h3>.62){ float q=uv.y*21.,w=fwidth(q); float sl=mix(smoothstep(.10,.22,abs(fract(q)-.5)*2.),.8,clamp(w*1.4-.2,0.,1.)); float len=.9+.9*h; side=step(len-.6*h2,uv.y)*.97; cc=mix(vec3(.72,.71,.67),vec3(.40,.41,.42),step(.5,fract(h*13.)))*(.55+.45*sl); fold=1.; op=1.; }
    vec3 cl=cc*fold*(lc*.42+uWin.z*gDay*.070); c=mix(c,cl,side*op); }
  return c; }
`;
