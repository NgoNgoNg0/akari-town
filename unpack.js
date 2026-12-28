// つめたデータをひらく。別スレッドでひらくので絵は止まらない。作れない時はその場でひらく
import {LZ} from './lz.wasm.js';
// PNG の入れ物 -> 中身。印が付いていれば LZMA (core/lz) か、並べかえ (古い形)
const make=function(LZ){ let X=null; const wasm=()=>X??=(async()=>{ const s=atob(LZ),b=new Uint8Array(s.length); for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i); return (await WebAssembly.instantiate(b,{})).instance.exports; })();
  const one=async(z,N)=>{ let k=z[0]|z[1]<<8; const lc=k%9; k=(k-lc)/9; const lp=k%5,pb=(k-lp)/5,m=z.length-4; const e=await wasm(),B=e.base()+15&~15,O=B+m+15&~15,need=O+N+16; if(e.memory.buffer.byteLength<need) e.memory.grow(Math.ceil((need-e.memory.buffer.byteLength)/65536)); new Uint8Array(e.memory.buffer).set(z.subarray(4),B); const c=e.lz(B,m,O,N,lc,lp,pb); if(c) throw new Error('lz '+c); const o=new Uint8Array(e.memory.buffer).slice(O,O+N); if(e.memory.buffer.byteLength>48e6) X=null; return o; };
  return async function(b,raw){ if(raw) return one(b,raw); const v=new DataView(b.buffer,b.byteOffset),parts=[]; let p=8; while(p<b.length){ const n=v.getUint32(p); if(b[p+4]===73&&b[p+5]===68) parts.push(b.subarray(p+8,p+8+n)); p+=n+12; }
    const s=new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate')); const r=new Uint8Array(await new Response(s).arrayBuffer()),W=4096,h=r.length/(W+1); for(let i=0;i<h;i++) r.copyWithin(i*W,i*(W+1)+1,(i+1)*(W+1)); const q=new DataView(r.buffer); let n=q.getUint32(0,true); const f=n>>>30; n&=0x3fffffff; if(!f) return r.slice(4,4+n);
    const N=q.getUint32(4,true); if(f===1) return one(r.subarray(8,4+n),N);
    const c=q.getUint32(8,true),L=[]; let o=12+4*c; for(let i=0;i<c;i++){ const l=q.getUint32(12+4*i,true); L.push(r.slice(o,o+l)); o+=l; } return {N,L}; }; };
const BLK=1<<22; // 大きい物は 4MB ごとに分けてつめてある。空いているスレッドで同時にひらく
let pool=null,id=0,here=null; const wait=new Map(),later=[];
const url=()=>URL.createObjectURL(new Blob([`const U=(${make})(${JSON.stringify(LZ)}); let q=Promise.resolve(); onmessage=e=>{ q=q.then(()=>U(e.data.b,e.data.raw)).then(o=>postMessage({i:e.data.i,o},o.L?o.L.map(x=>x.buffer):[o.buffer]),x=>postMessage({i:e.data.i,x:String(x)})); };`],{type:'text/javascript'}));
function start(){ pool=[]; if(globalThis.NOWORKER) return; try{ const n=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||4)-1,/iPhone|iPad|Android/.test(navigator.userAgent)?2:4)),u=url(); for(let i=0;i<n;i++) spawn(u); }catch(e){ pool=[]; } }
function spawn(u){ const w=new Worker(u); w.n=0; w.onmessage=e=>{ const d=e.data,p=wait.get(d.i); wait.delete(d.i); w.n--; w.ok=true; if(d.x) p.bad(new Error(d.x)); else p.ok(d.o); next(); }; w.onerror=()=>{ /* 動かないスレッド: 持っていた仕事はその場でひらく */ pool=pool.filter(x=>x!==w); for(const [i,p] of [...wait]) if(p.w===w){ wait.delete(i); local(p).then(p.ok,p.bad); } next(); }; pool.push(w); }
const local=async j=>(here??=make(LZ))(await j.u(),j.raw);
// 1つのスレッドに持たせる仕事は1つずつ。大きいファイルのメモリーが重ならない
function next(){ while(later.length){ if(!pool.length){ const j=later.shift(); local(j).then(j.ok,j.bad); continue; } const w=pool.find(x=>x.n===0); if(!w) return; const j=later.shift(); w.n++; j.w=w; const i=++id; wait.set(i,j); j.u().then(b=>w.ok?w.postMessage({i,b,raw:j.raw},[b.buffer]):w.postMessage({i,b,raw:j.raw}),e=>{ wait.delete(i); w.n--; j.bad(e); next(); }); } }
const job=(b,raw)=>new Promise((ok,bad)=>{ later.push({u:async()=>b,raw,ok,bad}); next(); });
export async function unpack(b){ if(!pool) start(); const r=await job(b); if(!r.L) return r; const o=new Uint8Array(r.N); await Promise.all(r.L.map((z,i)=>job(z,Math.min(BLK,r.N-i*BLK)).then(x=>o.set(x,i*BLK)))); return o; }
