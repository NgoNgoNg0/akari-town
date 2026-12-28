// 灯里町から隣の川添までの、線路の位置と地面の高さ。形を作る側と、歩く側と、電車の3つが同じ式を使う
export const KX=1180; // 川添駅で電車が止まる真ん中
const cl=(v,a,b)=>v<a?a:v>b?b:v; export const ss=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
export const vn=(x,y)=>{ const h=(i,j)=>{ const s=Math.sin(i*127.1+j*311.7)*43758.5453; return s-Math.floor(s); }; const i=Math.floor(x),j=Math.floor(y); let u=x-i,v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v; };
// 線路の z。k: 0 = 大央行き (西へ)、1 = 水乃原行き (東へ)。灯里駅では、どちらも同じホームにつく
export function trackZ(k,x){ if(k===0) return -96.6; const a=ss(48,92,Math.min(Math.abs(x),Math.abs(x+KX))); return -96.6-3.3*a-5.4*(ss(1050,1136,x)-ss(1224,1310,x)); }
// 川の真ん中の x (z によって少し曲がる)、水面の高さ、川原の高さ
export const rivX=z=>1002+7*Math.sin((z+100)*.012)+3*Math.sin((z+100)*.031); export const DEP=-5.35,KAWARA=-5.0;
// トンネル: [入口の x, 出口の x]。2つ目は村の先で、この先は町の外
export const TUN=[[723,922],[1674,1900]];
const bump=(x,z,cx,cz,rx,rz,H)=>{ const u=(x-cx)/rx,v=(z-cz)/rz,r=u*u+v*v; return r>3.2?0:H*Math.exp(-r*r*1.1); };
export function hill(x,z){ if(x<330||x>1960) return 0; let h=bump(x,z,818,-130,104,190,34)+bump(x,z,1800,-120,120,260,38); const e=ss(330,430,x);
  h=Math.max(h,e*(z<-215?34*ss(-225,-340,z)*(.62+.55*vn(x*.009,3.)):z>95?30*ss(100,215,z)*(.55+.6*vn(x*.011,9.)):0)); h*=ss(33,120,Math.abs(x-rivX(z))); if(h<.02) return 0; h+=((vn(x*.021,z*.021)-.5)*11+(vn(x*.06+9,z*.06)-.5)*3.5)*ss(2,12,h); h=Math.max(0,h-1);
  let k=1; for(const [a,b] of TUN) if((x<a&&x>a-90)||(x>b&&x<b+90)) k=ss(5.6,17,Math.abs(z+98.25)); return h*k; }
export function hgt(x,z){ if(x<320||x>1960) return 0; let y=hill(x,z); const d=x-rivX(z),a=Math.abs(d);
  if(a<37){ const bed=-6.3+.5*vn(x*.2,z*.2),kw=KAWARA+.14*vn(x*.4,z*.4); let r; if(a<13) r=bed; else if(a<16.5) r=bed+(kw-bed)*ss(13,16.5,a); else if(a<24) r=kw; else r=kw*(1-ss(24,34.5,a)); y=Math.min(y,r); } return y; }
// 線路ぎわの掘り下げ (底は -1.15、両わきは草の斜面)
export function cut(x,z){ if(x<300) return 0; const s=-94.6,n=trackZ(1,x)-1.9; if(z>s+1.6||z<n-1.6) return 0; return z>s?-1.15*(1-(z-s)/1.6):z<n?-1.15*(1-(n-z)/1.6):-1.15; }
// 歩く人の足もと (川添のあたり)。構内踏切とホームへの坂も入る
export function foot(x,z){ if(x<1000||x>1400) return 0; if(z<-92.9){ if(x>1127&&x<1139&&z>-104.2){ if(z>-94.5) return -.86*Math.min(1,Math.max(0,(-92.95-z)/1.5)); if(x>1132&&z<-98.1) return -.86*(1-Math.min(1,(x-1132)/6.3)); return -.86; } if(x>=1138&&x<1222.5&&z<-98.1&&z>-103.8) return .015; return 0; } return Math.min(0,hgt(x,z)); }
