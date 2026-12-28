// ファイルの読み込みと、圧縮テクスチャの GPU への送り込み
import * as THREE from './three.module.js'; import {unpack} from './unpack.js';
const GLF={bc1:[0x83F0,0x8C4C,4,8],bc7:[0x8E8C,0x8E8D,4,16],astc5:[0x93B2,0x93D2,5,16],astc6:[0x93B4,0x93D4,6,16],astc4:[0x93B0,0x93D0,4,16]};
export const load={total:0,got:0,on:()=>{}};
export async function raw(url,count=true){
  const r=await fetch(url); if(!r.ok) throw new Error(url+' '+r.status); const rd=r.body.getReader(); const ch=[]; let n=0;
  for(;;){ const {done,value}=await rd.read(); if(done) break; ch.push(value); n+=value.length; if(count){ load.got+=value.length; load.on(); } }
  const o=new Uint8Array(n); let p=0; for(const c of ch){ o.set(c,p); p+=c.length; } return o; }
// 中身は PNG の入れ物。ひらくのは unpack.js の別スレッド
export async function inflate(url,count=true){ return unpack(await raw(url.replace('.bin','.png'),count)); }
export const json=u=>fetch(u).then(r=>r.json());
export function family(gl){ if(globalThis.FLFAM){ gl.getExtension('WEBGL_compressed_texture_astc'); return globalThis.FLFAM; } if(gl.getExtension('EXT_texture_compression_bptc')&&gl.getExtension('WEBGL_compressed_texture_s3tc')&&gl.getExtension('WEBGL_compressed_texture_s3tc_srgb')) return 'bc'; if(gl.getExtension('WEBGL_compressed_texture_astc')) return 'astc'; return null; }
const mipBytes=(f,s)=>{ const b=Math.ceil(s/f[2]); return b*b*f[3]; };
function wrap(renderer,tex){ const t=new THREE.DataArrayTexture(null,1,1,1); const p=renderer.properties.get(t); p.__webglTexture=tex; p.__webglInit=true; t.version=0; return t; }
// 1 枚の配列テクスチャ。hi があれば後から一番細かい段を足す
export async function texArray(renderer,dir,name,fam,wantHi,aniso){
  const gl=renderer.getContext(), meta=await json(`${dir}/${name}_${fam}.json`), out={};
  for(const k of Object.keys(meta)){ const m=meta[k], f=GLF[m.fmt], hi=wantHi&&m.hi, fmt=f[k==='c'?1:0]; const data=await inflate(`${dir}/${name}_${k}_lo_${fam}.bin`);
    const base=hi?0:m.first, size=m.size>>base, tex=gl.createTexture(); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    const hh=m.h?m.h/m.size:1; gl.texStorage3D(gl.TEXTURE_2D_ARRAY,m.mips-base,fmt,size,size*hh,m.layers);
    for(let q=m.first;q<m.mips;q++){ const s=m.size>>q; gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY,q-base,0,0,0,s,s*hh,m.layers,fmt,data.subarray(m.off[q-m.first],m.off[q-m.first+1])); }
    const P=(a,b)=>gl.texParameteri(gl.TEXTURE_2D_ARRAY,a,b); P(gl.TEXTURE_BASE_LEVEL,hi?1:0); P(gl.TEXTURE_MAX_LEVEL,m.mips-base-1); P(gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); P(gl.TEXTURE_MAG_FILTER,gl.LINEAR); P(gl.TEXTURE_WRAP_S,gl.REPEAT); P(gl.TEXTURE_WRAP_T,gl.REPEAT);
    const ax=gl.getExtension('EXT_texture_filter_anisotropic'); if(ax) gl.texParameterf(gl.TEXTURE_2D_ARRAY,ax.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(aniso,gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    renderer.state.unbindTexture(); out[k]=wrap(renderer,tex);
    if(hi) (out.later??=[]).push(async()=>{ const n=mipBytes(f,m.size), bind=()=>{ renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY,tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); };
      for(let g=0;g*m.part<m.layers;g++){ const d=await inflate(`${dir}/${name}_${k}_hi${g}_${fam}.bin`,false); for(let i=0;i<m.part&&g*m.part+i<m.layers;i++){ await new Promise(requestAnimationFrame); bind(); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,g*m.part+i,m.size,m.size,1,fmt,d.subarray(i*n,(i+1)*n)); renderer.state.unbindTexture(); } }
      bind(); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_BASE_LEVEL,0); renderer.state.unbindTexture(); }); }
  return out; }
// 光の絵 (2層、段なし)
export function lightTex(renderer,data,S,fam){ const gl=renderer.getContext(),f=GLF[fam==='bc'?'bc7':'astc6'],tex=gl.createTexture(); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY,tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,f[0],S,S,2); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,0,S,S,2,f[0],data.subarray(0,Math.ceil(S/f[2])**2*32)); const P=(a,b)=>gl.texParameteri(gl.TEXTURE_2D_ARRAY,a,b); P(gl.TEXTURE_MIN_FILTER,gl.LINEAR); P(gl.TEXTURE_MAG_FILTER,gl.LINEAR); P(gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); P(gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); renderer.state.unbindTexture(); const t=wrap(renderer,tex); t.dispose=()=>gl.deleteTexture(tex); return t; }
export function dataTex(data,w,h,fmt,type,filter=THREE.LinearFilter,wrap=THREE.ClampToEdgeWrapping,mip=false){ const t=new THREE.DataTexture(data,w,h,fmt,type); t.magFilter=filter; t.minFilter=mip?THREE.LinearMipmapLinearFilter:filter; t.generateMipmaps=mip; t.wrapS=t.wrapT=wrap; t.needsUpdate=true; return t; }
export async function image(url,o={}){ const b=await raw(url); const bm=await createImageBitmap(new Blob([b],{type:'image/jpeg'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'}); const t=new THREE.Texture(bm); t.flipY=false; t.colorSpace=THREE.NoColorSpace; t.wrapS=THREE.RepeatWrapping; t.wrapT=o.wrapT??THREE.ClampToEdgeWrapping; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=o.aniso??1; t.needsUpdate=true; return t; }
// 差分で詰めた 16bit の高さ
export function heights(b,n,lo,hi){ const o=new Float32Array(n*n), N=n*n; for(let j=0;j<n;j++){ let v=0; for(let i=0;i<n;i++){ const k=j*n+i; v=(v+(b[k]|(b[N+k]<<8)))&65535; o[k]=lo+(hi-lo)*v/65535; } } return o; }
