import {SettingsRepository} from "./repository.js";
import {DEFAULTS,DESIGN,clone,normalizeSettings,validateImport,exportSettings} from "./settings.js";
import {icon,escapeHTML as esc} from "./icons.js";
import {layout} from "./render.js";
import {mountGlobe} from "./globe.js";
import {mountRegionMap} from "./region-map.js";
import {loadIndex} from "./geodata.js";
import {VisitRepository,VISIT_KEY,visitId,direct,importVisits,exportVisits} from "./visits.js";
import {searchResults,regionRows} from "./geo-ui.js";
import {deriveVisitEntries} from "./trips-model.js";
import {createTripController} from "./trip-controller.js";
import {createPlanningController} from "./planning-controller.js";
import {derivePlanningEntries} from "./planning-model.js";
import {GoalRepository,GOALS_KEY,exportGoals,importGoals} from "./collection-store.js";
import {goalMetrics,yearNow} from "./collection-model.js";

const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)};
const repository=new SettingsRepository(storage);
const visits=new VisitRepository(storage);
const goals=new GoalRepository(storage);
const collection={period:"all",scope:"all",countryMode:"visited",continent:"all",countryPage:0,badgeFilter:"all",goalYear:yearNow(),recapYear:yearNow(),goalDrafts:Object.create(null)};
const geo={index:null,entries:visits.entries,country:"",region:"",filter:"all",regionQuery:"",query:"",browse:false,browseFilter:"all",error:""};
let worldCamera=null,regionCamera=null,loadingIndex=false;
let settings=repository.load(),active="globe",sub={trips:"memories",records:"stats"},globe=null;
let toastTimer,confirmAction=null;
const root=document.documentElement,app=document.getElementById("app"),dialog=document.getElementById("notice");
const navs=["globe","trips","add","records","settings"];
const trip=createTripController({render,toast,modal,downloadJSON,getIndex:()=>geo.index,openGeo});
const planning=createPlanningController({render,toast,modal,downloadJSON,getIndex:()=>geo.index,openGeo,trip});
const subtabs={trips:["memories","plans","wishes"],records:["stats","achievements","goals","recap"]};
function toast(message){const t=document.getElementById("toast");t.textContent=message;t.classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("visible"),2800);}
function parseHash(){
 const [route,tab,region,recordId]=location.hash.slice(1).split("/");
 active=navs.includes(route)?route:"globe";
 if(active==="globe"){
  const next=tab&&/^[A-Z0-9]{3}$/.test(tab)?tab:"";
  if(next!==geo.country){regionCamera=null;geo.filter="all";geo.regionQuery="";}
  geo.country=next;geo.region=next&&region&&/^[A-Za-z0-9_-]{1,40}$/.test(region)?region:"";
 }
 if(subtabs[active] && subtabs[active].includes(tab))sub[active]=tab;
 if(active==="trips"){
  if(["new","edit","detail"].includes(tab)){sub.trips="memories";trip.syncRoute(tab,region||"");}
  else {trip.syncRoute("list");if(["plans","wishes"].includes(sub.trips)){planning.syncRoute(sub.trips==="wishes"?"wish":"plan",["plans","wishes"].includes(tab)?region||"list":"list",recordId||"");sub.trips=planning.state.kind==="wish"?"wishes":"plans";}}
 }
 if(!settings.showCollection&&["achievements","goals"].includes(sub.records))sub.records="stats";
}
function navigate(route,tab){
 if(!navs.includes(route))return;
 if(tab&&subtabs[route]?.includes(tab))sub[route]=tab;
 const hash="#"+route+(subtabs[route]?"/"+sub[route]:"");
 if(location.hash===hash){parseHash();render(true);}
 else location.hash=hash;
}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
function luminance(c){return c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);}
function contrast(a,b){let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function applyTheme(){
 root.dataset.design=settings.design;root.dataset.animations=String(settings.animations);
 const selected=rgb(settings.accents[settings.design]),bg=rgb(settings.design==="A"?"#1a2b40":settings.design==="B"?"#ffffff":"#faf5e9");
 let readable=selected.slice(),target=settings.design==="A"?255:0;
 for(let i=0;i<25&&contrast(readable,bg)<4.5;i++)readable=readable.map(x=>Math.round(x+(target-x)*.12));
 const val="#"+readable.map(x=>x.toString(16).padStart(2,"0")).join("");
 root.style.setProperty("--accent",val);
 root.style.setProperty("--accent-ink",contrast(readable,[0,0,0])>contrast(readable,[255,255,255])?"#07100d":"#ffffff");
 document.querySelector('meta[name="theme-color"]').content=DESIGN[settings.design].background;
}
function render(resetScroll=false){
 const y=window.scrollY;
 if(globe){globe.destroy();globe=null;}
 applyTheme();
 if(!settings.showCollection&&["achievements","goals"].includes(sub.records))sub.records="stats";
 trip.clearUrls();
 geo.manualEntries=visits.entries;geo.entries=derivePlanningEntries(deriveVisitEntries(visits.entries,trip.state.items),planning.state.items,trip.state.items);geo.tripState=trip.state;geo.planningState=planning.state;geo.collectionState={...collection,goals:goals.records,goalError:goals.error};
 app.innerHTML=layout(settings,active,sub,repository.persisted&&visits.persisted&&!trip.state.error&&!planning.state.error&&goals.persisted,geo,trip.state);
 const canvas=document.getElementById("globe-canvas")||document.getElementById("region-canvas"),country=geo.index?.byId.get(geo.country);
 const msg=document.getElementById("geo-map-message");
 const ops={
  onLoading:v=>{if(msg){msg.hidden=!v;msg.textContent=v?"地図を読み込み中…":"";}},
  onError:e=>{if(msg){msg.hidden=false;msg.textContent="地図を表示できません。再読み込みしてください。";}console.warn(e);},
  onTextureError:()=>toast("衛星画像を読み込めないためコレクション地図で表示します"),
  onZoom:z=>{const el=document.getElementById("zoom-value");if(el)el.textContent=Math.round(z*100)+"%";}
 };
 if(canvas&&geo.index)try{
  if(canvas.id==="region-canvas"&&country)globe=mountRegionMap(canvas,country,geo.index,geo.entries,settings,geo.region,{...ops,camera:regionCamera,onCamera:v=>regionCamera=v,onSelect:r=>selectRegion(r,true)});
  else globe=mountGlobe(canvas,settings,geo.index,geo.entries,{...ops,camera:worldCamera,onCamera:v=>worldCamera=v,onCountry:c=>openGeo(c),onOcean:()=>toast("陸地をタップするか、国名を検索してください")});
 }catch(error){if(msg){msg.hidden=false;msg.textContent="地図を表示できません。";}console.warn(error);}
 const globalInput=document.getElementById("geo-search");if(globalInput){globalInput.value=geo.query;updateSearch();}
 const regionalInput=document.getElementById("region-search");if(regionalInput)regionalInput.value=geo.regionQuery;
 if(resetScroll){window.scrollTo(0,0);document.getElementById("main").focus({preventScroll:true});}else window.scrollTo(0,y);
}

async function ensureIndex(){
 if(geo.index||loadingIndex)return;loadingIndex=true;geo.error="";
 try{geo.index=await loadIndex();if(geo.country&&!geo.index.byId.has(geo.country)){geo.country="";geo.region="";}}
 catch(e){geo.error="地図データを読み込めませんでした。";console.warn(e);}
 finally{loadingIndex=false;render(false);}
}
function updateSearch(){
 const container=document.getElementById("geo-results");if(!container)return;
 container.hidden=!geo.query.trim()&&!geo.browse;
 container.innerHTML=container.hidden?"":searchResults(geo.index,geo.query,geo.entries,settings,geo.browse,geo.browseFilter);
}
function refreshRegionRows(){
 const c=geo.index?.byId.get(geo.country),el=document.getElementById("region-rows");
 if(c&&el)el.innerHTML=regionRows(c,geo.entries,settings,geo.region,geo.filter,geo.regionQuery,visits.entries);
}
function openGeo(c,r=""){
 if(!geo.index?.byId.has(c)){toast("地図情報を読み込めません。地図データの読み込み完了後にお試しください。");return;}
 if(r&&!geo.index.regionById.has(visitId(c,r)))r="";
 geo.query="";geo.browse=false;
 if(active==="globe"&&geo.country===c){selectRegion(r,Boolean(r));return;}
 regionCamera=null;geo.filter="all";geo.regionQuery="";location.hash="#globe/"+c+(r?"/"+r:"");
 if(r)setTimeout(()=>document.querySelector(".geo-registration")?.scrollIntoView({block:"nearest",behavior:"auto"}),140);
}
function selectRegion(r,scroll=false){
 const c=geo.index?.byId.get(geo.country);if(!c||(r&&!geo.index.regionById.has(visitId(c.id,r))))return;
 geo.region=r;geo.query="";geo.browse=false;
 history.replaceState(null,"","#globe/"+c.id+(r?"/"+r:""));render(false);
 if(scroll)requestAnimationFrame(()=>document.querySelector(".geo-registration")?.scrollIntoView({block:"nearest",behavior:settings.animations?"smooth":"auto"}));
}
function openWorld(browse=false){
 geo.query="";geo.browse=browse;geo.browseFilter="all";
 if(active==="globe"&&!geo.country){render(false);if(browse)document.getElementById("geo-search")?.focus();return;}
 location.hash="#globe";
}
function validVisitKey(key){return geo.index&&(geo.index.byId.has(key)||geo.index.regionById.has(key));}
function changeVisit(key,fn,msg="訪問情報を保存しました"){
 if(!validVisitKey(key))return;const ok=visits.change(key,fn);
 render(false);toast(ok?msg:"端末への保存に失敗しました。消失防止のためバックアップしてください。");
}
function toggleVisit(key,status){
 if(!validVisitKey(key)||!["visited","wish","plan"].includes(status))return;
 const e=direct(visits.entries,key);
 if(status==="visited"&&e.visited){
  modal("訪問済みを解除しますか？","この簡易登録の訪問回数・訪問日は解除されます。他の地域や国の直接登録・旅行記録からの訪問は残ります。",()=>changeVisit(key,x=>{x.visited=false;x.count=null;x.date="";},"訪問済みを解除しました"),"解除");return;
 }
 changeVisit(key,x=>x[status]=!x[status],status==="visited"?"訪問済みに登録しました":"地図のマークを更新しました");
}
function downloadJSON(data,filename){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast("ダウンロードを開始しました");
}

function update(fn,msg="設定を保存しました"){
 let next=clone(settings);fn(next);settings=normalizeSettings(next);
 const ok=repository.save(settings);render(false);toast(ok?msg:"端末に保存できませんでした。設定はこの画面内のみ有効です。");
}
function modal(title,body,action=null,label="実行"){
 confirmAction=action;document.getElementById("notice-content").innerHTML=`<div class="dialog-head"><h2>${esc(title)}</h2><button class="dialog-close" data-dialog="close" aria-label="閉じる">${icon("close")}</button></div><p class="dialog-text">${esc(body)}</p><div class="dialog-actions"><button class="button" data-dialog="close">${action?"キャンセル":"閉じる"}</button>${action?`<button class="button primary" data-dialog="confirm">${esc(label)}</button>`:""}</div>`;
 if(!dialog.open)dialog.showModal();
}
dialog.addEventListener("click",e=>{const b=e.target.closest("[data-dialog]");if(!b)return;const f=confirmAction;confirmAction=null;dialog.close();if(b.dataset.dialog==="confirm"&&f)f();});
dialog.addEventListener("close",()=>{confirmAction=null;});
app.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.nav){navigate(b.dataset.nav);return;}
 if(b.dataset.sub){const [route,tab]=b.dataset.sub.split(":");navigate(route,tab);return;}
 const a=b.dataset.action;if(!a)return;
 const [type,v,...rest]=a.split(":");
 if(trip.action(type,v)||planning.action(type,v,rest))return;
 switch(type){
 case "go":navigate(v,rest[0]);break;
 case "collection-map":{const [c,r]=v.split("/");openGeo(c,r||"");break;}
 case "collection-page":collection.countryPage=Math.max(0,collection.countryPage+(v==="next"?1:-1));render(false);break;
 case "collection-goal-discard":delete collection.goalDrafts[collection.goalYear];goals.load();render(false);toast("保存済みの目標に戻しました");break;
 case "collection-goal-delete":{const year=collection.goalYear,revision=goals.records[year]?.revision||0;modal("この年の目標を削除しますか？","旅行記録や訪問地域には影響しません。編集中の目標も破棄します。",()=>{try{goals.save(year,{},revision);delete collection.goalDrafts[year];toast("目標を削除しました");}catch(e){modal("削除できませんでした",e.message);}render(false);},"削除");break;}
 case "collection-goal-export":if(goals.persisted)downloadJSON(exportGoals(goals.records),"tabinokiroku-goals.json");else modal("書き出せません",goals.error);break;
 case "collection-goal-import":document.getElementById("import-goals-file")?.click();break;
 case "design":update(s=>s.design=v,DESIGN[v].name+"に切り替えました");break;
 case "accent":update(s=>s.accents[s.design]=v);break;
 case "reset-accent":update(s=>s.accents[s.design]=DEFAULTS.accents[s.design]);break;
 case "reset-map":update(s=>s.mapColors=clone(DEFAULTS.mapColors));break;
 case "globe":update(s=>s.mapStyle=v,"地球儀を切り替えました");break;
 case "geo-zoom-in":globe?.zoomIn();break;
 case "geo-zoom-out":globe?.zoomOut();break;
 case "geo-register":openWorld(true);break;
 case "geo-browse":geo.browse=!geo.browse;geo.query="";if(document.getElementById("geo-search"))document.getElementById("geo-search").value="";updateSearch();break;
 case "geo-browse-filter":geo.browseFilter=geo.browseFilter==="all"?"visited":"all";updateSearch();break;
 case "geo-world":openWorld(false);break;
 case "geo-open":openGeo(b.dataset.country,b.dataset.region||"");break;
 case "geo-region-select":selectRegion(b.dataset.region||"",true);break;
 case "geo-country-select":selectRegion("");break;
 case "geo-status":toggleVisit(b.dataset.key,b.dataset.status);break;
 case "geo-quick":toggleVisit(visitId(geo.country,b.dataset.region),"visited");break;
 case "geo-trip-info":modal("旅行記録から訪問済み","この地域は旅行記録から訪問済みになっています。解除する場合は該当する旅行の訪問地域を編集してください。簡易訪問登録は別に管理できます。",()=>trip.action("trip-filter-place",b.dataset.key),"旅行を見る");break;
 case "geo-retry":ensureIndex();break;
 case "export-visits":downloadJSON(exportVisits(visits.entries),"tabinokiroku-visits.json");break;
 case "import-visits":document.getElementById("import-visits-file")?.click();break;
 case "reset-globe":globe?.reset();break;
 case "feature":modal(rest.join(":"),`この機能は Phase ${v} で実装予定です。現在は Phase 5 です。旅行の思い出・旅行予定・行きたい場所の登録が利用できます。`);break;
 case "export-settings":{
   const url=URL.createObjectURL(new Blob([JSON.stringify(exportSettings(settings),null,2)],{type:"application/json"}));
   const a=document.createElement("a");a.href=url;a.download="tabinokiroku-settings.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast("設定バックアップのダウンロードを開始しました");break;}
 case "import-settings":document.getElementById("import-file")?.click();break;
 case "reset-settings":modal("設定を初期化しますか？","外観、地図色、ニックネームなど、この端末のアプリ設定を初期値に戻します。",()=>update(s=>Object.assign(s,clone(DEFAULTS)),"設定を初期化しました"),"初期化");break;
 }
});
app.addEventListener("change",async e=>{
 const t=e.target;
 if(trip.change(t)||planning.change(t))return;
 if(t.id==="collection-period"){collection.period=["all","unknown"].includes(t.value)?t.value:Number(t.value);collection.countryPage=0;render(false);return;}
 if(t.id==="collection-scope"){collection.scope=t.value;render(false);return;}
 if(t.id==="collection-continent"){collection.continent=t.value;collection.countryPage=0;render(false);return;}
 if(t.id==="collection-country-mode"){collection.countryMode=t.value;collection.countryPage=0;render(false);return;}
 if(t.id==="collection-badge-filter"){collection.badgeFilter=t.value;render(false);return;}
 if(t.id==="collection-goal-year"){collection.goalYear=Number(t.value);render(false);return;}
 if(t.id==="collection-recap-year"){collection.recapYear=Number(t.value);render(false);return;}
 if(t.id==="import-goals-file"&&t.files?.length){
  const f=t.files[0];t.value="";try{if(f.size>1000000)throw Error("ファイルが大きすぎます。");const data=importGoals(JSON.parse(await f.text()));modal("旅行目標を読み込みますか？","既存の年を優先し、バックアップ内の未登録年だけを追加します。",()=>{try{const n=goals.merge(data);toast(n+"年分の旅行目標を復元しました");}catch(e){modal("復元できませんでした",e.message);}render(false);},"追加");}catch(e){modal("読み込みできません",e.message);}return;
 }
 if(t.id==="region-filter"){geo.filter=t.value;refreshRegionRows();return;}
 if(t.dataset.visitField&&validVisitKey(t.dataset.key)){
  const key=t.dataset.key,field=t.dataset.visitField,value=t.value;
  if(field==="count"){const n=value===""?null:Number(value);if(n!==null&&(!Number.isInteger(n)||n<1||n>100000)){toast("訪問回数は1〜100000の整数で入力してください");render(false);return;}changeVisit(key,x=>{x.count=n;});}
  else if(field==="date"){if(value&&value>t.max){toast("未来の日付は登録できません");render(false);return;}changeVisit(key,x=>{x.date=value;});}return;
 }
 if(t.id==="import-visits-file"&&t.files?.length){
  const file=t.files[0];t.value="";try{if(file.size>3000000)throw Error("ファイルが大きすぎます。");const data=importVisits(JSON.parse(await file.text()));
   modal("訪問地域を読み込みますか？","既存の登録を優先し、バックアップ内の未登録データだけを追加します。",()=>{const ok=visits.merge(data);render(false);toast(ok?"訪問地域を復元しました":"端末への保存に失敗しました。");},"追加");}catch(error){modal("読み込みできません",error.message);}return;
 }
 if(t.dataset.toggle){update(s=>s[t.dataset.toggle]=t.checked);return;}
 if(t.dataset.select){update(s=>s[t.dataset.select]=t.value);return;}
 if(t.dataset.color){update(s=>{if(t.dataset.color==="accent")s.accents[s.design]=t.value;else s.mapColors[t.dataset.color]=t.value;});return;}
 if(t.id==="import-file"&&t.files?.length){
  const file=t.files[0];t.value="";
  try{if(file.size>65536)throw new Error("設定ファイルが大きすぎます。");const imported=validateImport(JSON.parse(await file.text()));
  modal("設定を読み込みますか？","現在の外観・地図色などの設定を、バックアップで置き換えます。",()=>update(s=>Object.assign(s,imported),"設定を復元しました"),"読み込む");}
  catch(error){modal("読み込みできません",error.message||"設定ファイルを確認してください。");}
 }
});
app.addEventListener("input",e=>{
 if(trip.input(e.target)||planning.input(e.target))return;
 if(e.target.dataset.goalMetric&&goalMetrics.some(m=>m.id===e.target.dataset.goalMetric)){
  const year=collection.goalYear,base=goals.records[year],draft=collection.goalDrafts[year]||{revision:base?.revision||0,targets:{...(base?.targets||{})}};
  draft.targets[e.target.dataset.goalMetric]=e.target.value;collection.goalDrafts[year]=draft;
  const msg=document.getElementById("collection-goal-status");if(msg)msg.textContent="未保存の変更があります。";return;
 }
 if(e.target.id==="geo-search"){geo.query=e.target.value;geo.browse=false;updateSearch();return;}
 if(e.target.id==="region-search"){geo.regionQuery=e.target.value;refreshRegionRows();return;}
 if(e.target.dataset.field==="nickname"){
  settings.nickname=e.target.value.slice(0,40);
  const ok=repository.save(settings);
  const name=document.querySelector(".sidebar-foot strong");if(name)name.textContent=settings.nickname||"マイプロフィール";
  if(!ok){document.querySelector(".sync-status span").textContent="保存不可";toast("ニックネームを保存できませんでした");}
 }
});
window.addEventListener("hashchange",()=>{parseHash();render(true);});
window.addEventListener("beforeunload",e=>{if(Object.keys(collection.goalDrafts).length){e.preventDefault();e.returnValue="";}});
app.addEventListener("submit",e=>{if(e.target.id==="trip-form"){e.preventDefault();trip.save();}else if(e.target.id==="planning-form"){e.preventDefault();planning.save();}else if(e.target.id==="collection-goals-form"){e.preventDefault();const year=collection.goalYear,base=goals.records[year],draft=collection.goalDrafts[year];const values=Object.fromEntries([...e.target.querySelectorAll("[data-goal-metric]")].map(n=>[n.dataset.goalMetric,n.value]));try{goals.save(year,values,draft?.revision??base?.revision??0);delete collection.goalDrafts[year];toast("年間目標を保存しました");}catch(error){modal("目標を保存できませんでした",error.message);}render(false);}});
parseHash();render();ensureIndex();trip.load();planning.load();
window.addEventListener("storage",e=>{if(e.key===VISIT_KEY&&visits.persisted){visits.load();render(false);}else if(e.key===GOALS_KEY){goals.load();render(false);}});
if("serviceWorker" in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("PWA offline cache unavailable:",error));
