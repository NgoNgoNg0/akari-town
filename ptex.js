// 人の絵 (圧縮テクスチャの束) を GPU へ送る。assets.js の texArray に、人で使う形式を足した物
import * as THREE from './three.module.js'; import {inflate,json} from './assets.js';
const GLF={bc1:[0x83F0,0x8C4C,4,8],bc7:[0x8E8C,0x8E8D,4,16],astc10:[0x93BB,0x93DB,10,16],astc8:[0x93B7,0x93D7,8,16],astc6:[0x93B4,0x93D4,6,16]};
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
