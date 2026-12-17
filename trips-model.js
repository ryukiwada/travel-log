// Phase 3: trip source records. Manual visits remain in the Phase 2 repository.
import {normalizeVisits,blankEntry,visitId} from "./visits.js";
export const TRIP_ID=/^[A-Za-z0-9_-]{8,100}$/;
export const isTripId=v=>typeof v==="string"&&TRIP_ID.test(v);
export const PLACE_ID=/^[A-Z0-9]{3}(?:\/[A-Za-z0-9_-]{1,40})?$/;
export const precisionOptions=[["day","正確な日付"],["month","年月のみ"],["year","年のみ"],["unknown","日付不明"]];
export const types=["観光","日帰り","温泉","ドライブ","社員旅行","帰省","出張","その他"];
export const transports=["飛行機","電車","新幹線","車","バス","船","徒歩","その他"];
export const uid=()=>globalThis.crypto?.randomUUID?.()||("t-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));
export const localToday=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
export const text=(v,max=500)=>typeof v==="string"?v.trim().slice(0,max):"";
export function validDay(v){
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v.slice(0,4)<"1900")return false;
 const d=new Date(v+"T00:00:00Z");return !isNaN(d)&&d.toISOString().slice(0,10)===v;
}
const monthOK=v=>typeof v==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v)&&v.slice(0,4)>="1900";
const yearOK=v=>typeof v==="string"&&/^\d{4}$/.test(v)&&v>="1900";
const uniq=a=>[...new Set(a)];
export function splitTags(v){return uniq(String(v||"").split(/[,、\n，]/).map(x=>text(x,40)).filter(Boolean)).slice(0,50);}
export function emptyTrip(now=localToday()){return {id:uid(),revision:0,title:"",precision:"day",start:now,end:now,places:[],companions:"",type:"観光",purpose:"",transports:[],lodging:"",cost:null,nights:null,rating:0,notes:"",tags:[],album:"",photos:[],coverId:"",timeline:[],createdAt:"",updatedAt:"",deletedAt:""};}
function cleanPlace(p){
 if(!p||(typeof p.id!=="string"||!PLACE_ID.test(p.id)))return null;
 return {id:p.id,name:text(p.name,200)||p.id,countryName:text(p.countryName,100)};
}
function cleanPhoto(p){
 if(!p||!isTripId(p.id)||!(p.blob instanceof Blob)||p.blob.type!=="image/jpeg"||p.blob.size<4||p.blob.size>2500000)throw Error("写真データに不正な内容があります。");
 return {id:p.id,name:text(p.name,200)||"写真",hash:text(p.hash,100),contentHash:text(p.contentHash,100),
  date:validDay(p.date)?p.date:"",caption:text(p.caption,1000),width:Math.max(1,Math.min(1600,Math.floor(Number(p.width)||1))),height:Math.max(1,Math.min(1600,Math.floor(Number(p.height)||1))),
  blob:p.blob,thumb:p.thumb instanceof Blob&&p.thumb.type==="image/jpeg"&&p.thumb.size<=250000?p.thumb:p.blob};
}
export function normalizeTrip(t){
 if(!t||!isTripId(t.id))throw Error("旅行IDが不正です。");
 const revision=Number.isSafeInteger(t.revision)&&t.revision>=0?t.revision:0;
 const base={id:t.id,revision,createdAt:text(t.createdAt,40),updatedAt:text(t.updatedAt,40),deletedAt:text(t.deletedAt,40)};
 if(base.deletedAt)return base;
 const precision=precisionOptions.some(x=>x[0]===t.precision)?t.precision:"unknown";
 const start=text(t.start,10),end=text(t.end,10);
 const places=[],placeIds=new Set();for(const p of Array.isArray(t.places)?t.places:[]){const v=cleanPlace(p);if(v&&!placeIds.has(v.id)){places.push(v);placeIds.add(v.id);}}
 const photos=[],photoIds=new Set(),hashes=new Set();for(const p of Array.isArray(t.photos)?t.photos:[]){const v=cleanPhoto(p);const hash=v.contentHash||v.hash;
  if(photoIds.has(v.id)||hash&&hashes.has(hash))throw Error("重複した写真データが含まれています。");photoIds.add(v.id);if(hash)hashes.add(hash);photos.push(v);}
 const timeline=[],noteIds=new Set();
 for(const n of Array.isArray(t.timeline)?t.timeline:[]){if(!n||!isTripId(n.id)||noteIds.has(n.id))continue;
  const body=text(n.body,10000),title=text(n.title,200);if(!body&&!title)continue;noteIds.add(n.id);
  timeline.push({id:n.id,date:validDay(n.date)?n.date:"",title,body});}
 const cost=t.cost===null||t.cost===""||t.cost===undefined?null:Number(t.cost);
 const nights=t.nights===null||t.nights===""||t.nights===undefined?null:Number(t.nights);
 return {...base,title:text(t.title,160),precision,start:precision==="unknown"?"":start,end:precision==="day"?end||start:"",
  places,companions:text(t.companions,300),type:types.includes(t.type)?t.type:"その他",purpose:text(t.purpose,300),transports:uniq(Array.isArray(t.transports)?t.transports.filter(x=>transports.includes(x)):[]),lodging:text(t.lodging,500),
  cost:Number.isSafeInteger(cost)&&cost>=0&&cost<=1000000000?cost:null,nights:Number.isSafeInteger(nights)&&nights>=0&&nights<=100000?nights:null,
  rating:Number.isInteger(Number(t.rating))&&Number(t.rating)>=0&&Number(t.rating)<=5?Number(t.rating):0,notes:text(t.notes,20000),
  tags:splitTags(Array.isArray(t.tags)?t.tags.join(","):t.tags),album:text(t.album,300),photos,coverId:photoIds.has(t.coverId)?t.coverId:photos[0]?.id||"",timeline};
}
export function validateTrip(d,now=localToday()){
 if(!text(d.title,160))throw Error("旅行名を入力してください。");
 if(d.precision==="day"){
  if(!validDay(d.start)||!validDay(d.end||d.start))throw Error("正しい旅行日を入力してください。");
  if((d.end||d.start)<d.start)throw Error("終了日は開始日以降にしてください。");
  if((d.end||d.start)>now)throw Error("未来の旅行は旅行予定として扱います。過去または今日の日付を入力してください。");
 }else if(d.precision==="month"){if(!monthOK(d.start)||d.start>now.slice(0,7))throw Error("正しい過去の年月を入力してください。");}
 else if(d.precision==="year"){if(!yearOK(d.start)||d.start>now.slice(0,4))throw Error("正しい年を入力してください。");}
 else if(d.precision!=="unknown")throw Error("日付の精度を選択してください。");
 for(const [v,label,max] of [[d.cost,"費用",1000000000],[d.nights,"宿泊数",100000]]){
  if(v!==null&&v!==""&&v!==undefined&&(!Number.isSafeInteger(Number(v))||Number(v)<0||Number(v)>max))throw Error(label+"は0以上の整数で入力してください。");
 }
 return normalizeTrip(d);
}
export function tripDays(t){if(t.precision!=="day"||!validDay(t.start)||!validDay(t.end)||t.end<t.start)return null;return Math.round((Date.parse(t.end)-Date.parse(t.start))/86400000)+1;}
export function tripNights(t){if(t.nights!==null&&t.nights!==undefined)return t.nights;const d=tripDays(t);return d===null?null:d-1;}
export function tripDateLabel(t){if(t.precision==="unknown"||!t.start)return "日付不明";if(t.precision==="year")return t.start+"年";if(t.precision==="month")return t.start.slice(0,4)+"年"+Number(t.start.slice(5))+"月";return t.start.replaceAll("-",".")+(t.end&&t.end!==t.start?" – "+t.end.replaceAll("-","."):"");}
export const liveTrips=items=>items.filter(t=>!t.deletedAt);
export function sortTrips(items,order="recent"){return [...items].sort((a,b)=>{if(order==="updated")return (b.updatedAt||"").localeCompare(a.updatedAt||"");if(!a.start||!b.start)return Number(!a.start)-Number(!b.start)||(b.updatedAt||"").localeCompare(a.updatedAt||"");return (order==="oldest"?a.start.localeCompare(b.start):b.start.localeCompare(a.start))||(b.updatedAt||"").localeCompare(a.updatedAt||"");});}
export function tripSummary(items){
 const active=liveTrips(items);let days=0,nights=0,cost=0,costCount=0,unknownDays=0;
 for(const t of active){const d=tripDays(t),n=tripNights(t);if(d===null)unknownDays++;else days+=d;if(n!==null)nights+=n;if(t.cost!==null){cost+=t.cost;costCount++;}}
 return {trips:active.length,days,nights,cost,costCount,unknownDays,memories:sortTrips(active)};
}
export function tripKeys(t){
 const keys=new Set();for(const p of t.places||[]){if((typeof p.id!=="string"||!PLACE_ID.test(p.id)))continue;keys.add(p.id);keys.add(p.id.split("/")[0]);}return keys;
}
export function tripsFor(items,key){return liveTrips(items).filter(t=>tripKeys(t).has(key));}
export function deriveVisitEntries(manual,items){
 const entries=normalizeVisits(manual),derived=new Map();
 for(const t of liveTrips(items)){
  for(const key of tripKeys(t)){
   const p=derived.get(key)||{count:0,date:""};p.count++;
   if(t.precision==="day"&&t.start>p.date)p.date=t.start;derived.set(key,p);
  }
 }
 for(const [key,p] of derived){
  const e=entries[key]||blankEntry();
  // Manual historical counts may already describe these trips; taking the
  // maximum avoids treating both representations as extra visits.
  entries[key]={...e,visited:true,count:Math.max(e.visited?e.count||1:0,p.count),date:[e.date,p.date].sort().slice(-1)[0]||"",tripCount:p.count};
 }
 return entries;
}
const norm=v=>String(v||"").normalize("NFKC").toLowerCase();
export function filterTrips(items,{query="",year="",tag="",place="",order="recent"}={}){
 const terms=norm(query).trim().split(/\s+/).filter(Boolean);
 return sortTrips(liveTrips(items).filter(t=>{
  if(year==="unknown"&&t.precision!=="unknown"||year&&year!=="unknown"&&t.start?.slice(0,4)!==year)return false;
  if(tag&&!t.tags.includes(tag)||place&&!tripKeys(t).has(place))return false;
  const hay=norm([t.title,t.start,t.end,t.type,t.purpose,t.companions,t.lodging,t.album,t.notes,...t.transports,...t.tags,...t.places.map(p=>p.name+" "+p.countryName),...t.timeline.map(n=>n.title+" "+n.body),...t.photos.map(p=>p.caption)].join(" "));
  return terms.every(v=>hay.includes(v));
 }),order);
}
export function timelineGroups(t){
 const groups=new Map(),get=date=>{const key=validDay(date)?date:"";if(!groups.has(key))groups.set(key,{date:key,notes:[],photos:[]});return groups.get(key);};
 for(const note of t.timeline)get(note.date).notes.push(note);
 for(const photo of t.photos)get(photo.date).photos.push(photo);
 return [...groups.values()].sort((a,b)=>a.date&&b.date?a.date.localeCompare(b.date):Number(!a.date)-Number(!b.date));
}
