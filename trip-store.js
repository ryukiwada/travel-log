import {isTripId,normalizeTrip,validateTrip} from "./trips-model.js";
export const DB_NAME="tabinokiroku:trips";
const STORE="trips";
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("旅行データへのアクセスに失敗しました。"));});
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=t.onerror=()=>reject(t.error||Error("旅行データの保存に失敗しました。"));});
export class TripRepository{
 constructor(factory=globalThis.indexedDB){this.factory=factory;this.db=null;this.opening=null;this.items=[];this.persisted=false;this.problem=null;}
 async open(){
  if(this.db)return this.db;if(this.opening)return this.opening;
  if(!this.factory)throw Error("この端末ではIndexedDBを利用できません。");
  this.opening=new Promise((resolve,reject)=>{
   const r=this.factory.open(DB_NAME,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:"id"});};
   r.onerror=()=>reject(r.error||Error("データベースを開けません。"));r.onblocked=()=>reject(Error("別のタブを閉じて再読み込みしてください。"));
   r.onsuccess=()=>{this.db=r.result;this.db.onversionchange=()=>{this.db.close();this.db=null;};resolve(this.db);};
  }).finally(()=>this.opening=null);return this.opening;
 }
 async load(){
  try{const db=await this.open(),t=db.transaction(STORE,"readonly"),complete=done(t);
   const result=await Promise.all([req(t.objectStore(STORE).getAll()),complete]);this.items=result[0].map(normalizeTrip);this.persisted=true;this.problem=null;return this.items;
  }catch(e){this.problem=e;this.persisted=false;throw e;}
 }
 // One IDB record includes all compressed photo Blobs; a transaction either
 // commits the entire trip with its photos or leaves the previous version intact.
 async write(t,expectedRevision,remove=false){
  const db=await this.open(),tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE);
  const complete=done(tx);let saved;
  try{
   await Promise.all([new Promise((resolve,reject)=>{
    const read=store.get(t.id);read.onerror=()=>reject(read.error);
    read.onsuccess=()=>{try{
     const before=read.result;
     if((before?.revision||0)!==expectedRevision||before?.deletedAt||remove&&!before)throw Error("別のタブでこの旅行が変更されています。画面を再読み込みして確認してください。");
     const now=new Date().toISOString();
     saved=remove?{id:t.id,revision:expectedRevision+1,createdAt:before?.createdAt||now,updatedAt:now,deletedAt:now}:normalizeTrip({...t,revision:expectedRevision+1,createdAt:before?.createdAt||now,updatedAt:now,deletedAt:""});
     const put=store.put(saved);put.onsuccess=()=>resolve();put.onerror=()=>reject(put.error);
    }catch(e){try{tx.abort();}catch{}reject(e);}};
   }),complete]);
  }catch(e){try{tx.abort();}catch{}await complete.catch(()=>{});throw e;}
  this.items=[...this.items.filter(x=>x.id!==saved.id),saved];this.persisted=true;this.problem=null;return saved;
 }
 async save(draft){const t=validateTrip(draft);return this.write(t,t.revision);}
 async remove(id,revision){if(!isTripId(id))throw Error("旅行IDが不正です。");return this.write({id},revision,true);}
 async merge(incoming){
  const db=await this.open(),tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),complete=done(tx);let added=0;
  try{
   await Promise.all([new Promise((resolve,reject)=>{
    const get=store.getAllKeys();get.onerror=()=>reject(get.error);
    get.onsuccess=()=>{try{const ids=new Set(get.result);
     for(const t of incoming){if(ids.has(t.id))continue;store.add(t);ids.add(t.id);added++;}
     resolve();
    }catch(e){try{tx.abort();}catch{}reject(e);}};
   }),complete]);
  }catch(e){try{tx.abort();}catch{}await complete.catch(()=>{});throw e;}
  await this.load();return added;
 }
}
const data64=async blob=>{
 const bytes=new Uint8Array(await blob.arrayBuffer());let str="";for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(str);
};
function decodeJpeg(s){
 if(typeof s!=="string"||s.length>3500000||!(/^[A-Za-z0-9+/]*={0,2}$/).test(s))throw Error("バックアップの写真が不正です。");
 const binary=atob(s),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw Error("JPEG写真が破損しています。");
 return new Blob([bytes],{type:"image/jpeg"});
}
export async function exportTrips(items){
 const trips=[];for(const t of items){if(t.deletedAt){trips.push(t);continue;}
  const photos=[];for(const p of t.photos){const {blob,thumb,...meta}=p;photos.push({...meta,jpeg:await data64(blob),thumbnail:thumb?.size<=250000?await data64(thumb):null});}
  trips.push({...t,photos});}
 return {app:"tabinokiroku",kind:"trips",schemaVersion:1,exportedAt:new Date().toISOString(),trips};
}
export function importTrips(data){
 if(!data||data.app!=="tabinokiroku"||data.kind!=="trips"||data.schemaVersion!==1||!Array.isArray(data.trips))throw Error("旅の記録の旅行バックアップではありません。");
 const ids=new Set(),items=[];for(const t of data.trips){if(!t||!isTripId(t.id)||ids.has(t.id))throw Error("旅行IDが重複または不正です。");ids.add(t.id);
  if(t.deletedAt){items.push(normalizeTrip(t));continue;}
  if(!Array.isArray(t.photos))throw Error("写真の形式が不正です。");
  const photos=t.photos.map(p=>{const blob=decodeJpeg(p.jpeg);return {...p,blob,thumb:p.thumbnail?decodeJpeg(p.thumbnail):blob};});
  items.push(validateTrip({...t,photos}));}
 return items;
}
