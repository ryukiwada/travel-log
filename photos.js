import {uid,validDay,text} from "./trips-model.js";
// Best-effort extraction from standard JPEG EXIF. No GPS metadata is retained.
export function exifDate(buffer){
 try{
  const v=new DataView(buffer);if(v.byteLength<4||v.getUint16(0)!==0xffd8)return "";
  let p=2;
  while(p+4<v.byteLength){
   if(v.getUint8(p)!==255)break;const tag=v.getUint8(p+1);if(tag===0xda||tag===0xd9)break;
   const len=v.getUint16(p+2);if(len<2||p+2+len>v.byteLength)break;
   if(tag===0xe1&&len>=16&&v.getUint32(p+4)===0x45786966&&v.getUint16(p+8)===0){
    const base=p+10,limit=p+2+len,le=v.getUint16(base)===0x4949;
    if(!le&&v.getUint16(base)!==0x4d4d)return "";
    const u16=o=>{if(o<base||o+2>limit)throw Error();return v.getUint16(o,le);};
    const u32=o=>{if(o<base||o+4>limit)throw Error();return v.getUint32(o,le);};
    if(u16(base+2)!==42)return "";
    const read=(offset,wanted)=>{const at=base+offset,n=Math.min(256,u16(at));let result={};
     for(let i=0;i<n;i++){const e=at+2+i*12,t=u16(e);if(!wanted.includes(t))continue;const type=u16(e+2),count=u32(e+4);
      if(type===4&&count===1)result[t]=u32(e+8);
      if(type===2&&count>=10&&count<100){const loc=base+u32(e+8);if(loc<base||loc+count>limit)continue;result[t]=String.fromCharCode(...new Uint8Array(buffer,loc,count));}}
     return result;};
    const first=read(u32(base+4),[0x8769,0x0132]),extra=first[0x8769]?read(first[0x8769],[0x9003,0x9004]):{};
    const raw=extra[0x9003]||extra[0x9004]||first[0x0132]||"",date=raw.slice(0,10).replaceAll(":","-");return validDay(date)?date:"";
   }p+=2+len;
  }
 }catch{}return "";
}
async function hash(buffer){
 if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest("SHA-256",buffer);return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");}
 // Non-secure local dev fallback; exact duplicate detection still uses compressed bytes.
 let a=2166136261;for(const b of new Uint8Array(buffer))a=Math.imul(a^b,16777619);return "fnv-"+(a>>>0).toString(16)+"-"+buffer.byteLength;
}
const canvasBlob=(canvas,q)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("写真の圧縮に失敗しました。")),"image/jpeg",q));
export async function compressPhoto(file,existing=[]){
 if(!file||file.size===0||file.size>60000000)throw Error("60MB以下の画像を選択してください。");
 const bytes=await file.arrayBuffer(),originalHash=await hash(bytes);
 if(existing.some(p=>p.hash===originalHash))throw Error("この写真は登録済みです。");
 const date=exifDate(bytes);
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error("画像を開けません。HEIC等は端末の対応状況によりJPEGへの変換が必要です。"));img.src=url;});
  const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)throw Error("画像の大きさを取得できません。");
  const canvas=document.createElement("canvas"),draw=(max)=>{const scale=Math.min(1,max/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));const ctx=canvas.getContext("2d");if(!ctx)throw Error("画像圧縮機能を利用できません。");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);};
  draw(1600);let blob=await canvasBlob(canvas,.84);
  for(const [max,q] of [[1600,.68],[1400,.62],[1200,.60],[1000,.55],[800,.50]]){if(blob.size<=300000)break;draw(max);blob=await canvasBlob(canvas,q);}
  const width=canvas.width,height=canvas.height,contentHash=await hash(await blob.arrayBuffer());
  if(existing.some(p=>p.contentHash===contentHash))throw Error("同じ写真は登録済みです。");
  draw(420);const thumb=await canvasBlob(canvas,.72);canvas.width=canvas.height=1;
  return {id:uid(),name:text(file.name,200)||"写真",hash:originalHash,contentHash,date,caption:"",blob,thumb,width,height};
 }finally{URL.revokeObjectURL(url);}
}
