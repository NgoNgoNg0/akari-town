// 降ってくる雨。カメラのまわりの箱の中で、同じ粒を上から下へくり返し落とす。建物の中には降らない (地面の「建物までの距離」の絵で見分ける)
import * as THREE from './three.module.js'; import {HEAD} from './glsl.js';
const VS=HEAD+`uniform mat4 uVP; uniform sampler2D uF1; uniform vec4 uFR,uLamp; in vec2 aQ; out vec2 vQ; out float vA;
void main(){ float i=float(gl_InstanceID); vec3 h=vec3(hash12(vec2(i,1.3)),hash12(vec2(i*.71,7.1)),hash12(vec2(i*1.37,13.7))),S=vec3(24.,11.,24.); vec3 p=h*S; p.y-=uTime*(8.5+floor(h.z*3.)); p.x+=uTime*.55; p=mod(p-uCam+S*.5,S)-S*.5+uCam;
  float b=(texture(uF1,(p.xz-uFR.xy)/uFR.zw).a*255.-127.5)/31.8; vec3 v=uCam-p; float d=length(v); vA=smoothstep(.7,1.8,d)*smoothstep(12.,7.,d)*uLamp.w*step(.12,b)*step(.05,p.y);
  if(vA<.01){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 dir=normalize(vec3(.065,-1.,0.)),sd=normalize(cross(dir,v)); vQ=aQ; gl_Position=uVP*vec4(p+dir*aQ.y*(.30+.12*h.y)+sd*aQ.x*(.0022+d*.00055),1.); }`;
const FS=HEAD+`in vec2 vQ; in float vA; out vec4 o; uniform vec4 uLamp; void main(){ float a=(1.-abs(vQ.x))*smoothstep(0.,.25,vQ.y)*smoothstep(1.,.6,vQ.y)*vA*.30; vec3 c=uSkyE*.42+vec3(.10,.085,.06)*uLamp.x; o=vec4(c*a,a*.55); }`;
export class Rain{
  constructor(w,n=2600){ this.w=w; this.group=new THREE.Group(); const g=new THREE.InstancedBufferGeometry(); g.setAttribute('aQ',new THREE.Float32BufferAttribute([-1,0,1,0,1,1,-1,1],2)); g.setIndex([0,1,2,0,2,3]); g.instanceCount=n;
    this.m=new THREE.Mesh(g,w.mk(VS,FS,{transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})); this.m.frustumCulled=false; this.m.renderOrder=12; this.m.visible=false; this.group.add(this.m); w.scene.add(this.group); w.hooks.push(this); }
  update(){ this.m.visible=this.w.rain>.5; }
}
