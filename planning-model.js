import {uid,localToday,validDay,isTripId,PLACE_ID,text,emptyTrip,types,transports,tripKeys} from "./trips-model.js";
import {blankEntry} from "./visits.js";
export const priorities=[["high","高"],["normal","普通"],["low","低"]];
export const planStatuses=[["active","計画中"],["postponed","延期"],["cancelled","中止"]];
export const reservationTypes=["航空券","宿泊","交通","体験","食事","その他"];
export const reservationStatuses=["未予約","予約済","取消"];
export const budgetCategories=["交通","宿泊","食事","観光・体験","買い物","その他"];
export const checklistCategories=["準備","持ち物","その他"];
const arr=v=>Array.isArray(v)?v:[];
const opt=(v,a,f)=>a.includes(v)?v:f;
const date=v=>validDay(v)?v:"";
const time=v=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?v:"";
const yen=v=>v===""||v===null||v===undefined?null:Number.isSafeInteger(Number(v))&&Number(v)>=0&&Number(v)<=1000000000?Number(v):null;
export function safeUrl(v){if(!v||typeof v!=="string"||v.length>2000)return "";try{const u=new URL(v);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password?u.href:"";}catch{return "";}}
const unique=(a,fn)=>{const seen=new Set();return arr(a).map(fn).filter(v=>v&&!seen.has(v.id)&&seen.add(v.id));};
function places(a){return unique(a,p=>p&&typeof p.id==="string"&&PLACE_ID.test(p.id)?{id:p.id,name:text(p.name,200)||p.id,countryName:text(p.countryName,100)}:null);}
export function emptyEntry(kind){
 const common={id:uid(),kind,revision:0,createdAt:"",updatedAt:"",deletedAt:"",title:"",places:[],notes:"",budget:null};
 return kind==="wish"?{...common,spot:"",reason:"",priority:"normal",timing:"",url:""}:{...common,status:"active",sourceWishId:"",start:"",end:"",companions:"",type:"観光",purpose:"",transports:[],lodging:"",itinerary:[],reservations:[],budgetItems:[],checklist:[]};
}
export function emptyRow(kind,start=""){
 const id=uid();
 return {itinerary:{id,date:start,time:"",title:"",place:"",notes:""},reservations:{id,category:"その他",title:"",date:"",time:"",status:"未予約",provider:"",code:"",amount:null,url:"",notes:""},budgetItems:{id,category:"その他",title:"",amount:null},checklist:{id,category:"準備",title:"",done:false}}[kind];
}
export function normalizeEntry(v){
 if(!v||!isTripId(v.id)||!["wish","plan"].includes(v.kind)||v.kind==="plan"&&v.id.length>95)throw Error("旅行計画データのIDまたは種類が不正です。");
 const base={id:v.id,kind:v.kind,revision:Number.isSafeInteger(v.revision)&&v.revision>=0?v.revision:0,createdAt:text(v.createdAt,40),updatedAt:text(v.updatedAt,40),deletedAt:text(v.deletedAt,40)};
 if(base.deletedAt)return base;
 Object.assign(base,{title:text(v.title,160),places:places(v.places),notes:text(v.notes,20000),budget:yen(v.budget)});
 if(v.kind==="wish")return {...base,spot:text(v.spot,300),reason:text(v.reason,2000),priority:opt(v.priority,priorities.map(x=>x[0]),"normal"),timing:text(v.timing,160),url:safeUrl(v.url)};
 const rows=(k,f)=>unique(v[k],r=>r&&isTripId(r.id)?{id:r.id,...f(r)}:null);
 return {...base,status:opt(v.status,planStatuses.map(x=>x[0]),"active"),sourceWishId:isTripId(v.sourceWishId)?v.sourceWishId:"",start:date(v.start),end:date(v.end),companions:text(v.companions,300),type:opt(v.type,types,"その他"),purpose:text(v.purpose,300),transports:[...new Set(arr(v.transports).filter(x=>transports.includes(x)))],lodging:text(v.lodging,500),
 itinerary:rows("itinerary",r=>({date:date(r.date),time:time(r.time),title:text(r.title,200),place:text(r.place,300),notes:text(r.notes,4000)})),
 reservations:rows("reservations",r=>({category:opt(r.category,reservationTypes,"その他"),title:text(r.title,200),date:date(r.date),time:time(r.time),status:opt(r.status,reservationStatuses,"未予約"),provider:text(r.provider,300),code:text(r.code,300),amount:yen(r.amount),url:safeUrl(r.url),notes:text(r.notes,4000)})),
 budgetItems:rows("budgetItems",r=>({category:opt(r.category,budgetCategories,"その他"),title:text(r.title,200),amount:yen(r.amount)})),
 checklist:rows("checklist",r=>({category:opt(r.category,checklistCategories,"その他"),title:text(r.title,200),done:r.done===true}))};
}
export function validateEntry(d){
 if(!text(d.title,160))throw Error("名前を入力してください。");
 const checkMoney=(v,l)=>{if(v!==null&&v!==""&&v!==undefined&&yen(v)===null)throw Error(l+"は0〜10億円の整数で入力してください。");};
 const checkDate=(v,l)=>{if(v&&!validDay(v))throw Error(l+"の日付が正しくありません。");};
 const checkTime=(v,l)=>{if(v&&!time(v))throw Error(l+"の時刻が正しくありません。");};
 const checkURL=(v,l)=>{if(v&&!safeUrl(v))throw Error(l+"は http:// または https:// から始まるURLを入力してください。");};
 checkMoney(d.budget,"予算");
 if(d.kind==="wish"){checkURL(d.url,"参考URL");}
 else if(d.kind==="plan"){
  checkDate(d.start,"出発");checkDate(d.end,"帰着");
  if(d.end&&(!d.start||d.end<d.start))throw Error("帰着日は出発日以降にしてください。日程未定の場合は両方空欄にできます。");
  for(const r of arr(d.itinerary)){if(!text(r.title,200))throw Error("日別スケジュールの内容を入力してください。");checkDate(r.date,"スケジュール");checkTime(r.time,"スケジュール");if(r.date&&((d.start&&r.date<d.start)||(d.end&&r.date>d.end)))throw Error("スケジュールの日付は旅行期間内にしてください（未定の場合は空欄）。");}
  for(const r of arr(d.reservations)){if(!text(r.title,200))throw Error("予約名を入力してください。");checkDate(r.date,"予約");checkTime(r.time,"予約");checkURL(r.url,"予約URL");checkMoney(r.amount,"予約金額");}
  for(const r of arr(d.budgetItems)){if(!text(r.title,200))throw Error("予算の内訳名を入力してください。");if(yen(r.amount)===null)throw Error("予算の内訳金額は0〜10億円の整数で入力してください。");}
  for(const r of arr(d.checklist))if(!text(r.title,200))throw Error("チェックリストの項目名を入力してください。");
 }else throw Error("種類が不正です。");
 return normalizeEntry(d);
}
export const liveEntries=items=>items.filter(x=>!x.deletedAt);
export const planTripId=id=>"plan-"+id;
// A conversion is a single durable commit in the existing trip DB. A deleted
// trip remains a tombstone and still identifies the original completed plan.
export const convertedTrip=(p,trips)=>trips.find(t=>t.id===planTripId(p.id));
export const effectiveStatus=(p,trips)=>convertedTrip(p,trips)?"completed":p.status;
export const linkedPlan=(w,items,trips)=>liveEntries(items).find(p=>p.kind==="plan"&&p.sourceWishId===w.id&&effectiveStatus(p,trips)!=="cancelled");
export const wishStatus=(w,items,trips)=>{const p=linkedPlan(w,items,trips);return p?effectiveStatus(p,trips)==="completed"?"completed":effectiveStatus(p,trips)==="postponed"?"active":"planned":"active";};
export function derivePlanningEntries(base,items,trips){
 const entries={...base};
 for(const v of liveEntries(items)){
  const status=v.kind==="plan"?effectiveStatus(v,trips):wishStatus(v,items,trips);
  if(status!=="active"&&!(v.kind==="wish"&&status==="planned"))continue;
  for(const key of tripKeys(v)){entries[key]={...(entries[key]||blankEntry()),[v.kind==="plan"?"plan":"wish"]:true};}
 }
 return entries;
}
export const planningFor=(items,key)=>liveEntries(items).filter(p=>tripKeys(p).has(key));
export const daysUntil=(v,today=localToday())=>validDay(v)?Math.round((Date.parse(v)-Date.parse(today))/86400000):null;
export function countdown(p,today=localToday()){
 if(!p.start)return "日程未定";
 const n=daysUntil(p.start,today),end=p.end||p.start;
 if(n>0)return "出発まであと "+n+" 日";
 if(n===0)return "今日出発";
 if(end>=today)return "旅行中";
 return "旅行日程終了";
}
export const dateRange=p=>p.start?p.start+(p.end&&p.end!==p.start?" 〜 "+p.end:""):"日程未定";
export const sortedItinerary=a=>[...a].sort((x,y)=>(x.date||"9999").localeCompare(y.date||"9999")||(x.time||"99").localeCompare(y.time||"99"));
export function budgetSummary(p){const allocated=p.budgetItems.reduce((a,r)=>a+(r.amount||0),0),booked=p.reservations.filter(r=>r.status==="予約済").reduce((a,r)=>a+(r.amount||0),0);return {allocated,remaining:p.budget===null?null:p.budget-allocated,booked};}
export function wishToPlan(w){return {...emptyEntry("plan"),sourceWishId:w.id,title:w.title,places:w.places.map(x=>({...x})),budget:w.budget,notes:[w.spot&&"行きたいスポット："+w.spot,w.reason&&"行きたい理由："+w.reason,w.timing&&"希望時期："+w.timing,w.url,w.notes].filter(Boolean).join("\n")};}
export function planToTrip(p){
 return {...emptyTrip(),id:planTripId(p.id),title:p.title,precision:p.start?"day":"unknown",start:p.start,end:p.end||p.start,places:p.places.map(x=>({...x})),companions:p.companions,type:p.type,purpose:p.purpose,transports:[...p.transports],lodging:p.lodging||p.reservations.filter(r=>r.category==="宿泊"&&r.status==="予約済").map(r=>r.title).join("、").slice(0,500),notes:p.notes,cost:null,timeline:sortedItinerary(p.itinerary).map(r=>({id:uid(),date:r.date,title:r.title,body:[r.time,r.place,r.notes].filter(Boolean).join("\n")}))};
}
export function filteredEntries(items,kind,filters,trips){
 const q=filters.query.normalize("NFKC").toLowerCase();
 return liveEntries(items).filter(x=>x.kind===kind&&(filters.status==="all"||filters.status===(kind==="wish"?wishStatus(x,items,trips):effectiveStatus(x,trips)))&&(!q||[x.title,x.spot,x.reason,x.timing,x.notes,...x.places.map(p=>p.name+" "+p.countryName)].join(" ").normalize("NFKC").toLowerCase().includes(q))).sort((a,b)=>kind==="wish"?priorities.findIndex(x=>x[0]===a.priority)-priorities.findIndex(x=>x[0]===b.priority)||b.updatedAt.localeCompare(a.updatedAt):(a.start||"9999").localeCompare(b.start||"9999")||b.updatedAt.localeCompare(a.updatedAt));
}
export function exportPlanning(items){return {format:"tabinokiroku-planning",version:1,exportedAt:new Date().toISOString(),items};}
export function importPlanning(data){
 if(data?.format!=="tabinokiroku-planning"||data.version!==1||!Array.isArray(data.items)||data.items.length>10000)throw Error("旅行計画のバックアップ形式が正しくありません。");
 const seen=new Set();return data.items.map(x=>{if(!x||!isTripId(x.id)||!["wish","plan"].includes(x.kind)||seen.has(x.id)||!Number.isSafeInteger(x.revision)||x.revision<1)throw Error("バックアップに不正なID・重複・更新番号があります。");seen.add(x.id);return x.deletedAt?normalizeEntry(x):validateEntry(x);});
}
