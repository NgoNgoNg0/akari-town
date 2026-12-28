// コントローラー。どの機種でも、ボタンを「場所」で扱う: e 右、s 下、w 左、n 上。画面に出す名前だけ機種に合わせる
import {hid} from './pro2.js';
const NAMES={nin:{e:'A',s:'B',w:'Y',n:'X',l:'L',r:'R',zl:'ZL',zr:'ZR',mi:'−',pl:'＋',ls:'左スティック押しこみ',rs:'右スティック押しこみ',up:'↑',dn:'↓',lt:'←',rt:'→'},xb:{e:'B',s:'A',w:'X',n:'Y',l:'LB',r:'RB',zl:'LT',zr:'RT',mi:'View',pl:'Menu',ls:'L3',rs:'R3',up:'↑',dn:'↓',lt:'←',rt:'→'},ps:{e:'○',s:'×',w:'□',n:'△',l:'L1',r:'R1',zl:'L2',zr:'R2',mi:'Create',pl:'Options',ls:'L3',rs:'R3',up:'↑',dn:'↓',lt:'←',rt:'→'}};
const STD={s:0,e:1,w:2,n:3,l:4,r:5,zl:6,zr:7,mi:8,pl:9,ls:10,rs:11,up:12,dn:13,lt:14,rt:15,ax:[0,1,2,3],sg:[1,1,1,1]};
const PRO2={s:0,e:1,w:2,n:3,r:4,zr:5,pl:6,rs:7,dn:8,rt:9,lt:10,up:11,l:12,zl:13,mi:14,ls:15,ax:[0,1,3,5],sg:[1,-1,1,-1],rg:.8}; // 起こした後の並び (上が＋)
export const KEYS=['s','e','w','n','l','r','zl','zr','mi','pl','ls','rs','up','dn','lt','rt'];
export const STEPS=[['e','右の丸ボタン (A)'],['s','下の丸ボタン (B)'],['n','上の丸ボタン (X)'],['w','左の丸ボタン (Y)'],['l','L'],['r','R'],['zl','ZL'],['zr','ZR'],['mi','−'],['pl','＋'],['up','十字の上'],['dn','十字の下'],['lt','十字の左'],['rt','十字の右'],['ax0','左スティックを右いっぱい'],['ax1','左スティックを下いっぱい'],['ax2','右スティックを右いっぱい'],['ax3','右スティックを下いっぱい']];
const store={get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch{ return null; } },set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} }};
export class Pad{
  constructor(){ this.on=false; this.used=false; this.kind='nin'; this.now={}; this.was={}; this.hold={}; this.lx=this.ly=this.rx=this.ry=0; this.cen={}; this.err=''; this.ext=null; this.at=-1e9; for(const e of ['keydown','pointerdown']) addEventListener(e,()=>{ if(this.used){ this.used=false; this.onmode?.(false); } },true); addEventListener('gamepadconnected',()=>this.onlink?.(true)); addEventListener('gamepaddisconnected',()=>{ this.cen={}; this.onlink?.(false); }); }
  list(){ let L=[]; const pp=document.permissionsPolicy??document.featurePolicy; if(pp?.features?.().includes('gamepad')&&!pp.allowsFeature('gamepad')) this.err='この枠の中では、コントローラーを読む許しが出ていない'; try{ L=[...(navigator.getGamepads?.()??[])].filter(g=>g?.connected); }catch(e){ this.err=e?.name==='SecurityError'?'このページにはコントローラーを読む許しがない':String(e?.message??e); } if(this.ext) L.push(this.ext); return L; }
  async direct(ask){ try{ this.ext=await hid(ask); return !!this.ext; }catch(e){ this.err=String(e?.message??e); return false; } }
  static kindOf(id){ return /045e|xbox|xinput/i.test(id)?'xb':/057e|57e-|nintendo|joy-?con|pro controller/i.test(id)?'nin':/054c|dualsense|dualshock|sony|wireless controller/i.test(id)?'ps':'xb'; }
  static pro2(id){ return /0?57e[^0-9a-f]*(product: ?)?2069|2069/i.test(id); }
  map(g){ const u=store.get('akari-town-pad:'+g.id); if(u) return u; return g.mapping==='standard'?STD:Pad.pro2(g.id)?PRO2:g.axes.length>=6&&g.buttons.length===21?PRO2:STD; }
  save(g,m){ store.set('akari-town-pad:'+g.id,m); }
  forget(g){ try{ localStorage.removeItem('akari-town-pad:'+g.id); }catch{} }
  name(k){ return NAMES[this.kind][k]??k; }
  get okK(){ return this.kind==='nin'?'e':'s'; } get noK(){ return this.kind==='nin'?'s':'e'; }
  poll(t){ this.was=this.now; const n=this.now={}; this.lx=this.ly=this.rx=this.ry=0; let act=false; const L=this.list(); this.g=null; let best=null; for(const g of L){ const busy=g.buttons.some(b=>b.pressed)||g.axes.some((a,i)=>Math.abs(a)>.5&&Math.abs(a)<=1&&i<6); if(!best||busy&&g!==this.last){ best=g; } if(g.index===this.last?.index&&!busy) best=best??g; } const g=best; if(!g){ this.on=false; return this; } this.on=true; this.g=g; this.last=g; this.kind=Pad.kindOf(g.id); const m=this.map(g),B=k=>{ const i=m[k]; if(i===undefined) return false; const b=g.buttons[i]; return !!b&&(b.pressed||b.value>.45); };
    for(const k of KEYS){ n[k]=B(k); if(n[k]) act=true; }
    const raw=m.ax.map(i=>g.axes[i]??0); let c=this.cen[g.index]; if(m!==STD){ if(!c){ const p=this.prev; if(p&&raw.every((v,i)=>Math.abs(v)<.16&&Math.abs(v-p[i])<.02)&&raw.some(v=>v!==0)) c=this.cen[g.index]=raw.slice(); this.prev=raw; } } c??=[0,0,0,0];
    const v=raw.map((x,i)=>Math.max(-1,Math.min(1,(x-c[i])*m.sg[i]/(m.rg??1)))); const dz=(x,y,o)=>{ const l=Math.hypot(x,y); if(l<=o) return [0,0]; const k=Math.min(1,(l-o)/(.95-o))/l; return [x*k,y*k]; }; [this.lx,this.ly]=dz(v[0],v[1],.16); [this.rx,this.ry]=dz(v[2],v[3],.14); if(this.lx||this.ly||this.rx||this.ry) act=true;
    for(const k of KEYS) this.hold[k]=n[k]?(this.was[k]?this.hold[k]??t:t):undefined; if(act&&!this.used){ this.used=true; this.onmode?.(true); } return this; }
  hit(k){ return !!this.now[k]&&!this.was[k]; } up(k){ return !this.now[k]&&!!this.was[k]; }
  // 十字と左スティックを、おしっぱなしで繰り返す向きにする
  dir(t){ const x=(this.now.rt?1:0)-(this.now.lt?1:0)||(Math.abs(this.lx)>.55&&Math.abs(this.lx)>Math.abs(this.ly)?Math.sign(this.lx):0),y=(this.now.dn?1:0)-(this.now.up?1:0)||(Math.abs(this.ly)>.55&&Math.abs(this.ly)>=Math.abs(this.lx)?Math.sign(this.ly):0); const k=x+','+y; if(k==='0,0'){ this.dk=k; return null; } if(k!==this.dk){ this.dk=k; this.dt=t+.34; return [x,y]; } if(t>this.dt){ this.dt=t+.085; return [x,y]; } return null; }
  buzz(a=.4,ms=60){ try{ this.g?.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:a,weakMagnitude:a})?.catch?.(()=>{}); }catch{} }
}
// ---- 画面の中を、ボタンだけで動きまわる
const vis=e=>{ const r=e.getBoundingClientRect(); return r.width>0&&r.height>0&&!e.disabled&&getComputedStyle(e).visibility!=='hidden'; };
export class Focus{ constructor(){ this.el=null; } clear(){ this.el?.classList.remove('pf'); this.el=null; }
  items(root){ return [...root.querySelectorAll('button,input')].filter(vis); }
  set(e,scroll=true){ if(this.el===e) return; this.el?.classList.remove('pf'); this.el=e; e?.classList.add('pf'); if(scroll) e?.scrollIntoView({block:'nearest',inline:'nearest'}); }
  // 中身が作り直された時は、同じ文字のボタンか近い順番の物に戻す
  sync(root){ if(this.root!==root){ this.clear(); this.root=root; this.ix=0; this.tx=null; } const L=this.items(root).filter(e=>e.id!=='shut'); if(!L.length){ this.clear(); return L; } if(this.el&&L.includes(this.el)){ this.ix=L.indexOf(this.el); this.tx=this.el.textContent; return L; } const s=this.tx!==null?L.filter(e=>e.textContent===this.tx&&this.tx):[]; this.set(s[0]??L[Math.min(this.ix??0,L.length-1)]); this.tx=this.el.textContent; return L; }
  move(root,x,y){ const L=this.sync(root); if(!this.el) return; const a=this.el.getBoundingClientRect(),ax=(a.left+a.right)/2,ay=(a.top+a.bottom)/2; let b=null,bd=1e9; for(const e of L){ if(e===this.el) continue; const r=e.getBoundingClientRect(),ex=(r.left+r.right)/2,ey=(r.top+r.bottom)/2; let f,s; if(x){ if((ex-ax)*x<4||Math.min(a.bottom,r.bottom)-Math.max(a.top,r.top)<4) continue; f=Math.abs(ex-ax); s=Math.abs(ey-ay); } else { if((ey-ay)*y<4||(y>0?r.top<a.bottom-6:r.bottom>a.top+6)) continue; f=Math.abs(y>0?r.top-a.bottom:a.top-r.bottom); s=Math.max(0,Math.max(a.left,r.left)-Math.min(a.right,r.right))+Math.abs(ex-ax)*.15; } const d=f+s*2; if(d<bd){ bd=d; b=e; } } if(b){ this.set(b); this.ix=L.indexOf(b); this.tx=b.textContent; } }
  press(){ this.el?.click(); }
  slide(x){ const e=this.el; if(e?.type!=='range') return false; const s=+e.step||1,k=Math.max(s,Math.round((e.max-e.min)/24/s)*s); e.value=+e.value+x*k; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); return true; } }
