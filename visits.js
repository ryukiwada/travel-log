// Phase 2 local visit records, independent from appearance preferences and future trips.
export const VISIT_KEY="tabinokiroku:v1:visits";
export const blankEntry=()=>({visited:false,wish:false,plan:false,count:null,date:"",updatedAt:""});
export const visitId=(country,region="")=>region?country+"/"+region:country;
const safeId=/^[A-Z0-9]{3}(?:\/[A-Za-z0-9_-]{1,40})?$/;
export function cleanEntry(v){
 const a=blankEntry();if(!v||typeof v!=="object")return a;
 for(const k of ["visited","wish","plan"]) a[k]=v[k]===true;
 if(a.visited&&Number.isInteger(v.count)&&v.count>0&&v.count<=100000)a.count=v.count;
 if(a.visited&&typeof v.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)){
  const d=new Date(v.date+"T00:00:00Z");if(!isNaN(d)&&d.toISOString().slice(0,10)===v.date)a.date=v.date;
 }
 if(typeof v.updatedAt==="string")a.updatedAt=v.updatedAt.slice(0,40);
 return a;
}
export function normalizeVisits(raw){
 const entries=Object.create(null);
 if(raw&&typeof raw==="object"&&!Array.isArray(raw))for(const [key,v] of Object.entries(raw)){
  if(!safeId.test(key))continue;const e=cleanEntry(v);
  // Keep explicit deletions (tombstones) to prevent migration/import resurrection.
  if(e.visited||e.wish||e.plan||e.updatedAt)entries[key]=e;
 }
 return entries;
}
export function direct(entries,id){return entries[id]||blankEntry();}
export function effective(entries,country,region=""){
 const d=direct(entries,visitId(country,region));if(region)return d;
 const child=Object.entries(entries).filter(([k])=>k.startsWith(country+"/")).map(([,x])=>x);
 const counts=[d,...child].filter(x=>x.visited&&x.count!==null).map(x=>x.count);
 return {...d,visited:d.visited||child.some(x=>x.visited),wish:d.wish||child.some(x=>x.wish),plan:d.plan||child.some(x=>x.plan),count:counts.length?Math.max(...counts):null};
}
export function visitSummary(index,entries){
 if(!index)return {countries:0,prefectures:0,territories:0,regions:0};
 let countries=0,territories=0,regions=0,prefectures=0;
 for(const c of index.countries){
  if(effective(entries,c.id).visited){if(c.counted)countries++;else territories++;}
  for(const r of c.regions)if(direct(entries,visitId(c.id,r.id)).visited){regions++;if(c.id==="JPN")prefectures++;}
 }
 return {countries,prefectures,territories,regions};
}
export function exportVisits(entries){return {app:"tabinokiroku",kind:"visits",schemaVersion:1,exportedAt:new Date().toISOString(),entries:normalizeVisits(entries)};}
export function importVisits(data){
 if(!data||data.app!=="tabinokiroku"||data.kind!=="visits"||data.schemaVersion!==1||!data.entries||typeof data.entries!=="object"||Array.isArray(data.entries))throw Error("訪問地域のバックアップではありません。");
 return normalizeVisits(data.entries);
}
export class VisitRepository{
 constructor(storage){this.storage=storage;this.persisted=true;this.problem=null;this.entries=Object.create(null);this.load();}
 load(){
  try{const raw=this.storage.getItem(VISIT_KEY);if(raw){const p=JSON.parse(raw);if(p.schemaVersion!==1)throw Error("未対応の訪問記録形式");this.entries=normalizeVisits(p.entries);}this.persisted=true;this.problem=null;}
  catch(error){this.persisted=false;this.problem=error;}return this.entries;
 }
 save(next){
  this.entries=normalizeVisits(next);
  try{this.storage.setItem(VISIT_KEY,JSON.stringify({schemaVersion:1,entries:this.entries}));this.persisted=true;this.problem=null;}
  catch(error){this.persisted=false;this.problem=error;}return this.persisted;
 }
 // Preserve unrelated entries changed by another tab, including explicit deletions.
 latest(){if(this.persisted)this.load();return this.entries;}
 change(id,fn){const entries=Object.assign(Object.create(null),this.latest());const e=cleanEntry(entries[id]);fn(e);e.updatedAt=new Date().toISOString();entries[id]=cleanEntry(e);return this.save(entries);}
 merge(incoming){const entries=Object.assign(Object.create(null),this.latest());for(const [id,e] of Object.entries(incoming))if(!Object.hasOwn(entries,id))entries[id]=e;return this.save(entries);}
}
