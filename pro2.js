// Switch 2 の Proコントローラーを USB-C でつないだ時に起こす。つないだだけでは黙っているので、最初の合図を送る。
// 合図の中身と左右スティックの読み方は SDL (libsdl-org/SDL, SDL_hidapi_switch2.c, zlib ライセンス, sdl.LICENSE.txt) に書かれた物をもとに、この町用に書き直した。
export const VID=0x057e,PID=0x2069;
const M=[
  [0x07,0x91,0,0x01,0,0,0,0],
  [0x0c,0x91,0,0x02,0,4,0,0,0x27,0,0,0],
  [0x11,0x91,0,0x01,0,0,0,0],
  [0x0c,0x91,0,0x04,0,4,0,0,0x27,0,0,0],
  [0x01,0x91,0,0x0c,0,0,0,0],
  [0x03,0x91,0,0x0a,0,4,0,0,0x09,0,0,0],                         // 送り方を Proコン用の形 (9番) にする
  [0x03,0x91,0,0x0d,0,8,0,0,0x01,0,0xff,0xff,0xff,0xff,0xff,0xff], // 送り始める
  [0x09,0x91,0,0x07,0,8,0,0,0x01,0,0,0,0,0,0,0]];                  // 1番のランプをつける
// このページで起こせるか。だめなら理由を返す
export function usable(){ if(!isSecureContext) return {ok:false,why:'このページは安全なつなぎ方で開かれていないので、USBを使えない'}; const p=document.permissionsPolicy??document.featurePolicy; if(p?.allowsFeature&&p.features?.().includes('usb')&&!p.allowsFeature('usb')) return {ok:false,frame:true,why:'このページは枠の中で開いていて、USBを使う許しが出ていない'}; if(!navigator.usb) return {ok:false,why:'このブラウザはUSBを使えない。Mac か PC の Chrome で開いてね'}; return {ok:true}; }
export async function known(){ try{ return (await navigator.usb.getDevices()).find(d=>d.vendorId===VID&&d.productId===PID)??null; }catch{ return null; } }
const wait=(p,ms)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(Object.assign(new Error('返事がない'),{late:true})),ms))]);
export async function wake(dev,log=()=>{}){ let step='見つける'; try{
    dev??=await known(); if(!dev){ step='えらぶ'; dev=await navigator.usb.requestDevice({filters:[{vendorId:VID,productId:PID}]}); } log('見つけた: '+(dev.productName||'Proコントローラー'));
    step='開く'; if(!dev.opened) await dev.open(); if(!dev.configuration) await dev.selectConfiguration(1); let I=null,out,inn; for(const f of dev.configuration.interfaces) for(const a of f.alternates){ const o=a.endpoints.find(e=>e.type==='bulk'&&e.direction==='out'),i=a.endpoints.find(e=>e.type==='bulk'&&e.direction==='in'); if(o&&i&&!I){ I=f; out=o.endpointNumber; inn=i.endpointNumber; } } if(!I) throw new Error('合図の送り先が見つからない'); step='つかむ'; await dev.claimInterface(I.interfaceNumber); log('つながった');
    let n=0; for(const m of M){ step=`合図 ${++n}/${M.length}`; const r=await wait(dev.transferOut(out,new Uint8Array(m)),1500); if(r.status!=='ok'){ await dev.clearHalt('out',out).catch(()=>{}); throw new Error('送れなかった ('+r.status+')'); } try{ await wait(dev.transferIn(inn,64),400); }catch(e){ if(!e.late) throw e; } }
    step='はなす'; await dev.close().catch(()=>{}); log('起きた。1番のランプがつく'); return {ok:true};
  }catch(e){ try{ await dev?.close(); }catch{} const c=e?.name==='NotFoundError'?'一覧で選ばれなかった。何も出ない時は、ケーブルが充電だけの物かもしれない':e?.name==='SecurityError'?'このページにはUSBを使う許しがない':e?.name==='NetworkError'&&step==='つかむ'?'ほかのアプリ (Steam など) かタブが使っている。閉じてからもう一度':e?.message??String(e); return {ok:false,step,why:c}; } }
// ---- 予備の道: Gamepad に出てこない時、直接読む (WebHID)。9番の形をほどく
const st=(d,o)=>[(d.getUint8(o)|((d.getUint8(o+1)&15)<<8)),(d.getUint8(o+1)>>4)|(d.getUint8(o+2)<<4)];
export function decode(d){ if(d.byteLength<11) return null; const a=d.getUint8(2),b=d.getUint8(3),c=d.getUint8(4),[lx,ly]=st(d,5),[rx,ry]=st(d,8); const n=[]; for(const v of [a,b,c]) for(let i=0;i<8;i++) n.push((v>>i)&1); return {b:n.slice(0,21),ax:[lx/2048-1,ly/2048-1,0,rx/2048-1,0,ry/2048-1]}; }
export async function hid(ask){ if(!navigator.hid) return null; let L=(await navigator.hid.getDevices()).filter(d=>d.vendorId===VID&&d.productId===PID); if(!L.length&&ask) L=await navigator.hid.requestDevice({filters:[{vendorId:VID,productId:PID}]}); const d=L[0]; if(!d) return null; if(!d.opened) await d.open(); const o={id:'Pro Controller 2 (Vendor: 057e Product: 2069)',mapping:'',connected:true,index:99,buttons:[],axes:[0,0,0,0,0,0],timestamp:0,direct:true}; d.addEventListener('inputreport',e=>{ if(e.reportId!==9) return; const s=decode(e.data); if(s){ o.buttons=s.b.map(v=>({pressed:!!v,value:v})); o.axes=s.ax; o.timestamp=e.timeStamp; } }); return o; }
