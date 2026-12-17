import {isTripId} from "./trips-model.js";
import {normalizeEntry,validateEntry} from "./planning-model.js";
export const DB_NAME="tabinokiroku:planning";
const STORE="entries";
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("旅行計画データへのアクセスに失敗しました。"));});
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=t.onerror=()=>reject(t.error||Error("旅行計画データの保存に失敗しました。"));});
export class PlanningRepository{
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
   const result=await Promise.all([req(t.objectStore(STORE).getAll()),complete]);this.items=result[0].map(normalizeEntry);this.persisted=true;this.problem=null;return this.items;
  }catch(e){this.problem=e;this.persisted=false;throw e;}
 }
 // One complete planning entry per transaction; revision checks prevent stale writes.
 async write(t,expectedRevision,remove=false){
  const db=await this.open(),tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE);
  const complete=done(tx);let saved;
  try{
   await Promise.all([new Promise((resolve,reject)=>{
    const read=store.get(t.id);read.onerror=()=>reject(read.error);
    read.onsuccess=()=>{try{
     const before=read.result;
     if((before?.revision||0)!==expectedRevision||before?.deletedAt||remove&&!before||before&&!remove&&before.kind!==t.kind)throw Error("別のタブでこの旅行計画が変更されています。画面を再読み込みして確認してください。");
     const now=new Date().toISOString();
     saved=remove?{id:t.id,kind:before.kind,revision:expectedRevision+1,createdAt:before?.createdAt||now,updatedAt:now,deletedAt:now}:normalizeEntry({...t,revision:expectedRevision+1,createdAt:before?.createdAt||now,updatedAt:now,deletedAt:""});
     const commit=()=>{const put=store.put(saved);put.onsuccess=()=>resolve();put.onerror=()=>reject(put.error);};
     // Serialize wish -> plan links inside the same write transaction, even across tabs.
     if(!remove&&saved.kind==="plan"&&saved.sourceWishId&&saved.status!=="cancelled"){
      const all=store.getAll();all.onerror=()=>reject(all.error);all.onsuccess=()=>{try{
       if(all.result.some(x=>x.id!==saved.id&&!x.deletedAt&&x.kind==="plan"&&x.sourceWishId===saved.sourceWishId&&x.status!=="cancelled"))throw Error("この行きたい場所には別の旅行予定が登録されています。");
       commit();
      }catch(e){try{tx.abort();}catch{}reject(e);}};
     }else commit();
    }catch(e){try{tx.abort();}catch{}reject(e);}};
   }),complete]);
  }catch(e){try{tx.abort();}catch{}await complete.catch(()=>{});throw e;}
  this.items=[...this.items.filter(x=>x.id!==saved.id),saved];this.persisted=true;this.problem=null;return saved;
 }
 async save(draft){const t=validateEntry(draft);return this.write(t,t.revision);}
 async remove(id,revision){if(!isTripId(id))throw Error("旅行計画IDが不正です。");return this.write({id},revision,true);}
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
