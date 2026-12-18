import {liveTrips,tripKeys,tripDays,tripNights,localToday,validDay,sortTrips} from "./trips-model.js";
export const yearNow=()=>Number(localToday().slice(0,4));
export const tripYear=t=>t.precision!=="unknown"&&/^\d{4}(?:-|$)/.test(t.start||"")?Number(t.start.slice(0,4)):null;
export const yearOfManual=v=>validDay(v?.date)?Number(v.date.slice(0,4)):null;
export const continents=[["Asia","アジア"],["Europe","ヨーロッパ"],["Africa","アフリカ"],["North America","北アメリカ"],["South America","南アメリカ"],["Oceania","オセアニア"],["Antarctica","南極"],["Seven seas (open ocean)","その他の海洋地域"]];
// Natural Earth categorizes these island countries as "Seven seas". Assign
// the three counted countries to their customary geographical continents.
export const continentOf=c=>({MDV:"Asia",MUS:"Africa",SYC:"Africa"}[c.id]||c.continent);
export const japanKey=k=>k.startsWith("JPN/");
const matchesPeriod=(year,p)=>p==="all"||p==="unknown"&&year===null||typeof p==="number"&&p===year;
const emptySet=()=>new Set();
function knownKey(index,key){
 if(!index)return false;
 return key.includes("/")?index.regionById.has(key):index.byId.has(key);
}
function addKey(index,set,key){
 if(!knownKey(index,key))return;
 set.add(key);set.add(key.split("/")[0]);
}
function classify(t){
 const countries=[...tripKeys(t)].filter(k=>!k.includes("/"));
 return !countries.length?"unknown":countries.some(k=>k!=="JPN")?"overseas":"domestic";
}
const sum=(a,f)=>a.reduce((n,v)=>n+f(v),0);
export function yearOptions(trips,manual,goals={},now=yearNow(),future=false){
 const years=new Set([now,now-1,now-2,now-3,now-4,...(future?[now+1]:[])]);
 for(const t of liveTrips(trips)){const y=tripYear(t);if(y&&y>=1900&&y<=now)years.add(y);}
 for(const v of Object.values(manual||{})){const y=yearOfManual(v);if(v.visited&&y&&y>=1900&&y<=now)years.add(y);}
 for(const k of Object.keys(goals)){const y=Number(k);if(Number.isInteger(y)&&y>=1900&&y<=now+(future?1:0))years.add(y);}
 return [...years].sort((a,b)=>b-a);
}
export function buildCollection(index,items,manual={}){
 const trips=liveTrips(items),yearMap=new Map(),undated=emptySet(),allKeys=emptySet(),firstYears=new Map(),tripCounts=new Map(),tripKeyMap=new Map();
 const evidence=(key,year)=>{
  if(!knownKey(index,key))return;
  for(const k of new Set([key,key.split("/")[0]])){
   allKeys.add(k);
   if(year===null){undated.add(k);continue;}
   if(!yearMap.has(year))yearMap.set(year,emptySet());
   yearMap.get(year).add(k);
   if(!firstYears.has(k)||year<firstYears.get(k))firstYears.set(k,year);
  }
 };
 for(const t of trips){
  const keys=tripKeys(t);tripKeyMap.set(t.id,keys);
  for(const k of keys){evidence(k,tripYear(t));if(knownKey(index,k))tripCounts.set(k,(tripCounts.get(k)||0)+1);}
 }
 for(const [k,v] of Object.entries(manual))if(v.visited)evidence(k,yearOfManual(v));
 const countries=index?.countries||[],worldTotal=countries.filter(c=>c.counted).length||195;
 const prefectureTotal=index?.byId.get("JPN")?.regions.length||47;
 const classifyKeys=keys=>{
  const ks=[...keys],cs=ks.filter(k=>!k.includes("/")),rs=ks.filter(k=>k.includes("/"));
  return {countries:cs.filter(k=>index?.byId.get(k)?.counted).length,territories:cs.filter(k=>!index?.byId.get(k)?.counted).length,prefectures:rs.filter(japanKey).length,regions:rs.length,foreignRegions:rs.filter(k=>!japanKey(k)).length};
 };
 function report(period="all",scope="all"){
  const selectedTrips=trips.filter(t=>matchesPeriod(tripYear(t),period)&&(scope==="all"||classify(t)===scope));
  // A domestic/overseas filter affects trip statistics, not geographic coverage;
  // geographic period figures always include dated manual visits.
  const keys=period==="all"?new Set(allKeys):period==="unknown"?new Set(undated):new Set(yearMap.get(period)||[]);
  const first=emptySet(),repeat=emptySet(),uncertain=emptySet();
  if(typeof period==="number")for(const k of keys){
   if(firstYears.get(k)<period)repeat.add(k);
   else if(undated.has(k))uncertain.add(k);
   else if(firstYears.get(k)===period)first.add(k);
  }
  const counts=classifyKeys(keys),firstCounts=classifyKeys(first),repeatCounts=classifyKeys(repeat),uncertainCounts=classifyKeys(uncertain);
  const localCounts=new Map();
  for(const t of selectedTrips)for(const k of tripKeyMap.get(t.id)||[])if(knownKey(index,k))localCounts.set(k,(localCounts.get(k)||0)+1);
  const repeatTripCounts=classifyKeys(new Set([...localCounts].filter(([,n])=>n>=2).map(([key])=>key)));
  const daysKnown=selectedTrips.filter(t=>tripDays(t)!==null),nightsKnown=selectedTrips.filter(t=>tripNights(t)!==null),costKnown=selectedTrips.filter(t=>Number.isSafeInteger(t.cost)&&t.cost>=0);
  const domestic=selectedTrips.filter(t=>classify(t)==="domestic").length,overseas=selectedTrips.filter(t=>classify(t)==="overseas").length;
  const cost=sum(costKnown,t=>t.cost);
  const months=Array(12).fill(0);let monthUnknown=0;
  for(const t of selectedTrips){const m=t.precision==="day"||t.precision==="month"?Number(t.start.slice(5,7)):null;if(m>=1&&m<=12)months[m-1]++;else monthUnknown++;}
  const continentProgress=continents.map(([id,label])=>{const group=countries.filter(c=>c.counted&&continentOf(c)===id);return {id,label,total:group.length,visited:group.filter(c=>keys.has(c.id)).length};}).filter(c=>c.total>0);
  const countryProgress=countries.map(c=>({id:c.id,name:c.name,counted:c.counted,continent:continentOf(c),visited:keys.has(c.id),regions:c.regions.filter(r=>keys.has(c.id+"/"+r.id)).length,total:c.regions.length,trips:localCounts.get(c.id)||0})).sort((a,b)=>Number(b.visited)-Number(a.visited)||b.trips-a.trips||a.name.localeCompare(b.name,"ja"));
  const regionRank=[...localCounts].filter(([k])=>k.includes("/")).map(([key,count])=>({key,count,name:index.byId.get(key.split("/")[0]).name+" · "+index.regionById.get(key).name})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,"ja"));
  const types=new Map();for(const t of selectedTrips)types.set(t.type,(types.get(t.type)||0)+1);
  return {period,keys,first,repeat,uncertain,counts,firstCounts,repeatCounts,uncertainCounts,repeatTripCounts,worldTotal,prefectureTotal,continentProgress,countryProgress,regionRank,trips:selectedTrips.length,domestic,overseas,unknown:selectedTrips.length-domestic-overseas,days:sum(daysKnown,tripDays),daysCount:daysKnown.length,nights:sum(nightsKnown,tripNights),nightsCount:nightsKnown.length,cost,costCount:costKnown.length,average:costKnown.length?Math.round(cost/costKnown.length):null,months,monthUnknown,types:[...types].sort((a,b)=>b[1]-a[1]),memories:sortTrips(selectedTrips),unknownYear:trips.filter(t=>tripYear(t)===null).length};
 }
 const lifetime=report();
 return {report,lifetime,firstYears,undated,tripCounts,trips,knownYears:[...yearMap.keys()].sort(),worldTotal,prefectureTotal};
}
const badge=(id,group,icon,name,desc,value,target)=>({id,group,icon,name,desc,value,target,earned:value>=target});
export function achievements(collection){
 const d=collection.lifetime,c=d.counts;
 const overseasVisited=[...d.keys].some(k=>!k.includes("/")&&k!=="JPN");
 const b=[
  badge("first","旅行","flag","最初の一歩","旅行記録を1件",d.trips,1),
  badge("ten","旅行","luggage","旅慣れた人","旅行記録を10件",d.trips,10),
  badge("fifty","旅行","luggage","旅好き","旅行記録を50件",d.trips,50),
  badge("hundred","旅行","trophy","旅の達人","旅行記録を100件",d.trips,100),
  badge("days","旅行","calendar","旅する一か月","累計30日間",d.days,30),
  badge("nights","旅行","book","旅先の夜","累計10泊",d.nights,10),
  badge("abroad","世界","globe","世界への扉","海外の国・地域を初訪問",Number(overseasVisited),1),
  badge("fivecountries","世界","globe","世界を広げよう","5カ国を訪問",c.countries,5),
  badge("tenCountries","世界","compass","世界旅行者","10カ国を訪問",c.countries,10),
  badge("twentyfive","世界","globe","大陸の旅人","25カ国を訪問",c.countries,25),
  badge("fiftycountries","世界","trophy","世界の探検家","50カ国を訪問",c.countries,50),
  badge("world","世界","trophy","世界制覇","195カ国を訪問",c.countries,collection.worldTotal),
  badge("continents","世界","compass","6大陸の足跡","国のある6大陸を訪問",d.continentProgress.filter(x=>x.visited>0).length,6),
  badge("pref1","日本","map","日本の第一歩","1都道府県を訪問",c.prefectures,1),
  badge("pref10","日本","map","日本探検家","10都道府県を訪問",c.prefectures,10),
  badge("pref25","日本","flag","日本縦断","25都道府県を訪問",c.prefectures,25),
  badge("pref47","日本","trophy","全国制覇","47都道府県を訪問",c.prefectures,collection.prefectureTotal),
  badge("return","旅行","reset","お気に入りの場所","同じ国・地域への旅行記録2件以上",[...collection.tripCounts.values()].reduce((max,v)=>Math.max(max,v),0),2),
  badge("long","旅行","calendar","長い旅路","1回の旅行が7日以上",collection.trips.reduce((max,t)=>Math.max(max,tripDays(t)||0),0),7)
 ];
 const xp=d.trips*100+c.countries*150+c.territories*75+c.prefectures*40+c.foreignRegions*20,level=1+Math.floor(xp/250),next=250-(xp%250);
 const title=c.countries>=collection.worldTotal?"世界制覇の旅人":c.prefectures>=collection.prefectureTotal?"日本全国制覇":c.countries>=50?"世界の探検家":d.trips>=100?"旅の達人":c.countries>=10?"世界旅行者":c.prefectures>=25?"日本縦断の旅人":c.prefectures>=10?"日本探検家":overseasVisited?"世界への扉":d.trips>=10?"旅慣れた人":d.trips||d.keys.size?"旅の初心者":"旅のはじまり";
 return {badges:b,earned:b.filter(x=>x.earned).length,xp,level,next,progress:xp%250,title};
}
export const goalMetrics=[
 {id:"trips",label:"旅行回数",unit:"回",max:10000,value:d=>d.trips},
 {id:"domestic",label:"国内旅行",unit:"回",max:10000,value:d=>d.domestic},
 {id:"overseas",label:"海外旅行",unit:"回",max:10000,value:d=>d.overseas},
 {id:"countries",label:"訪問国数",unit:"カ国",max:195,value:d=>d.counts.countries},
 {id:"prefectures",label:"訪問都道府県数",unit:"都道府県",max:47,value:d=>d.counts.prefectures},
 {id:"newCountries",label:"初訪問国数（記録上）",unit:"カ国",max:195,value:d=>d.firstCounts.countries},
 {id:"newPrefectures",label:"初訪問都道府県数（記録上）",unit:"都道府県",max:47,value:d=>d.firstCounts.prefectures},
 {id:"days",label:"旅行日数",unit:"日",max:100000,value:d=>d.days},
 {id:"nights",label:"宿泊数",unit:"泊",max:100000,value:d=>d.nights}
];
export const goalProgress=(targets,report)=>goalMetrics.filter(m=>targets?.[m.id]).map(m=>({...m,target:targets[m.id],actual:m.value(report),achieved:m.value(report)>=targets[m.id]}));
