import {TripRepository,exportTrips,importTrips} from "./trip-store.js";
import {emptyTrip,uid,localToday,splitTags,validateTrip,liveTrips,tripDays} from "./trips-model.js";
import {compressPhoto} from "./photos.js";
import {pickerResults,tripListResults,placeFromHit} from "./trip-ui.js";
import {icon,escapeHTML as esc} from "./icons.js";
const SIGNAL="tabinokiroku:v1:trip-change";
export function createTripController({render,toast,modal,downloadJSON,getIndex,openGeo}){
 const repo=new TripRepository(),urls=new Map();
 const state={items:[],loading:true,error:"",route:"list",id:"",draft:null,dirty:false,busy:false,tagsText:"",photoMessage:"",pickerOpen:false,pickerQuery:"",pickerCountry:"",filters:{query:"",year:"",tag:"",place:"",order:"recent"},urlFor(p,thumb=true){
  const blob=thumb?p.thumb||p.blob:p.blob;if(!blob)return "";
  if(!urls.has(blob))urls.set(blob,URL.createObjectURL(blob));return urls.get(blob);
 }};
 let loadVersion=0,lightboxUrl="",lightboxPhotos=[],lightboxIndex=0;
 const byId=id=>liveTrips(state.items).find(t=>t.id===id);
 const routeTo=(route,id="")=>{const hash="#trips/"+(route==="list"?"memories":route)+(id?"/"+id:"");if(location.hash===hash){syncRoute(route,id);render(true);}else location.hash=hash;};
 const clearUrls=()=>{for(const url of urls.values())URL.revokeObjectURL(url);urls.clear();};
 function setDraft(t){
  state.draft={...t,places:t.places.map(p=>({...p})),transports:[...t.transports],tags:[...t.tags],timeline:t.timeline.map(n=>({...n})),photos:t.photos.map(p=>({...p}))};
  state.tagsText=t.tags.join(", ");state.dirty=false;state.photoMessage="";state.pickerOpen=false;state.pickerQuery="";state.pickerCountry="";
 }
 function clearDraft(){state.draft=null;state.dirty=false;state.photoMessage="";state.pickerOpen=false;state.tagsText="";}
 function dirty(){state.dirty=true;const el=document.querySelector(".trip-savebar p");if(el)el.textContent="未保存の変更があります。写真も保存ボタンで確定します。";}
 const matches=(route,id)=>state.draft&&(route==="new"?state.draft.revision===0:state.draft.id===id&&state.draft.revision>0);
 function syncRoute(route="list",id=""){
  if(!["new","edit","detail","list"].includes(route))route="list";
  if((route==="new"||route==="edit")&&!matches(route,id)&&state.draft&&state.dirty){
   // A direct address/back navigation must not silently replace an unsaved draft.
   if(!window.confirm("編集中の旅行があります。変更を破棄して別の旅行を開きますか？")){
    const keep=state.draft.revision?"edit":"new";history.replaceState(null,"","#trips/"+keep+(state.draft.revision?"/"+state.draft.id:""));state.route=keep;state.id=state.draft.id;return;
   }clearDraft();
  }
  state.route=route;state.id=id;
  if(route==="new"&&!matches(route,id))setDraft(emptyTrip());
  if(route==="edit"&&!matches(route,id)){const t=byId(id);if(t)setDraft(t);else if(!state.loading){state.route="detail";}}
 }
 async function load(){
  const version=++loadVersion;state.loading=true;state.error="";
  try{await repo.load();if(version!==loadVersion)return;state.items=[...repo.items];state.error="";}
  catch(e){if(version!==loadVersion)return;state.error="旅行データを開けませんでした。"+(e.message?" "+e.message:"");console.warn(e);}
  finally{if(version===loadVersion){state.loading=false;if(state.route==="edit"&&!matches("edit",state.id)&&!state.error)syncRoute("edit",state.id);render(false);}}
 }
 const notify=()=>{try{localStorage.setItem(SIGNAL,Date.now()+":"+uid());}catch{}};
 const signal=e=>{if(e.key===SIGNAL)load();};
 window.addEventListener("storage",signal);
 window.addEventListener("beforeunload",e=>{if(state.dirty||state.busy){e.preventDefault();e.returnValue="";}});
 function preselect(key){
  if(!key||!state.draft)return;
  const index=getIndex(),[c,r]=key.split("/"),country=index?.byId.get(c),region=r?index?.regionById.get(key):null;
  if(!country||r&&!region||state.draft.places.some(p=>p.id===key))return;
  state.draft.places.push(placeFromHit(country,region));state.dirty=true;
 }
 function begin(route,id="",initialPlace=""){
  if(state.busy){toast("写真または旅行を処理中です。完了までお待ちください。");return;}
  if(matches(route,id)){if(route==="new")preselect(initialPlace);routeTo(route,id);return;}
  const run=()=>{clearDraft();if(route==="new"){setDraft(emptyTrip());preselect(initialPlace);}else{const t=byId(id);if(!t){toast("旅行が見つかりません。");return;}setDraft(t);}routeTo(route,id);};
  if(state.draft&&state.dirty)modal("未保存の変更があります","別の旅行を開くと、編集中の内容は破棄されます。",run,"破棄して開く");else run();
 }
 function beginFromPlan(d){
  if(state.busy||state.loading||state.error){toast("旅行記録の読み込み完了後に操作してください。");return;}
  const existing=state.items.find(x=>x.id===d.id);if(existing){if(existing.deletedAt)toast("移行済みの記録は削除されています。");else routeTo("detail",existing.id);return;}
  if(state.draft?.id===d.id){routeTo("new");return;}
  const run=()=>{setDraft(d);state.dirty=true;routeTo("new");};
  if(state.draft&&state.dirty)modal("未保存の旅行があります","編集中の旅行の変更を破棄して、予定から下書きを作成しますか？",run,"破棄して開く");else run();
 }
 function refreshPicker(){const el=document.getElementById("trip-picker-results");if(el){el.hidden=!state.pickerOpen;el.innerHTML=state.pickerOpen?pickerResults(getIndex(),state):"";}}
 function refreshList(){const el=document.getElementById("trip-list-results");if(el)el.innerHTML=tripListResults(state);}
 function addPlace(key){
  const index=getIndex(),[cid,rid]=key.split("/"),c=index?.byId.get(cid),r=rid?index?.regionById.get(key):null;if(!c||rid&&!r||state.draft.places.some(p=>p.id===key))return;
  state.draft.places.push(placeFromHit(c,r));dirty();state.pickerQuery="";state.pickerCountry="";state.pickerOpen=false;render(false);
 }
 async function files(list){
  if(!state.draft||state.busy||!list.length)return;const draft=state.draft;
  state.busy=true;state.photoMessage="写真を圧縮しています…";render(false);let added=0;const errors=[];
  for(let i=0;i<list.length;i++){
   if(state.draft!==draft)break;
   try{const photo=await compressPhoto(list[i],draft.photos);draft.photos.push(photo);if(!draft.coverId)draft.coverId=photo.id;dirty();added++;}
   catch(e){errors.push(list[i].name+"： "+(e.message||"読み込み失敗"));}
   const el=document.querySelector(".trip-notice");if(el)el.textContent=`${i+1} / ${list.length} 枚処理中…`;
  }
  state.busy=false;state.photoMessage=`${added} 枚追加しました。`+(errors.length?" "+errors.slice(0,5).join(" / ")+(errors.length>5?` ほか${errors.length-5}件`:""):"");
  render(false);if(added)toast("写真を追加しました。旅行を保存すると確定します。");
 }
 async function save(){
  if(!state.draft||state.busy)return;
  if(state.error||state.loading){toast("旅行データの読み込み後に保存してください。");return;}
  let record;try{record=validateTrip({...state.draft,tags:splitTags(state.tagsText)});}
  catch(e){modal("入力内容を確認してください",e.message);return;}
  state.busy=true;render(false);
  try{const saved=await repo.save(record);state.items=[...repo.items];clearDraft();state.busy=false;notify();routeTo("detail",saved.id);toast("旅行を保存しました。地球儀に反映しました。");}
  catch(e){state.busy=false;render(false);modal("旅行を保存できませんでした",`${e.message||"端末容量やブラウザ設定を確認してください。"} 入力内容は画面内に保持しています。`);}
 }
 async function remove(t){
  if(!t||state.busy)return;state.busy=true;render(false);
  try{await repo.remove(t.id,t.revision);state.items=[...repo.items];if(state.draft?.id===t.id)clearDraft();state.busy=false;notify();routeTo("list");toast("旅行を削除しました。簡易訪問登録は保持しています。");}
  catch(e){state.busy=false;render(false);modal("削除できませんでした",e.message);}
 }
 async function exportData(id=""){
  if(state.loading||state.error||state.busy){toast("旅行データの読み込み完了後に行ってください。");return;}
  try{const items=id?[byId(id)].filter(Boolean):state.items;if(id&&!items.length)throw Error("旅行が見つかりません。");
   state.busy=true;toast("写真を含むバックアップを作成中…");const data=await exportTrips(items);if(!id&&items.reduce((n,t)=>n+(t.photos||[]).reduce((a,p)=>a+p.blob.size+p.thumb.size,0),0)>180000000){modal("容量の大きいバックアップ","写真が多いため全旅行のJSONは256MBの読み込み上限を超える可能性があります。復元用には旅行詳細の「書き出す」で旅行ごとに保存してください。");}downloadJSON(data,id?"tabinokiroku-trip-"+id+".json":"tabinokiroku-trips.json");}
  catch(e){modal("書き出せませんでした",e.message);}
  finally{state.busy=false;}
 }
 async function readBackup(file){
  if(!file||state.busy)return;
  if(state.error||state.loading){toast("旅行データの読み込み完了後に行ってください。");return;}
  state.busy=true;toast("バックアップを検査中…");
  try{
   // Large backups are read in memory; offer per-trip exports for very large albums.
   if(file.size>256000000)throw Error("256MBを超えるJSONは読み込めません。旅行単位のバックアップを利用してください。");
   const items=importTrips(JSON.parse(await file.text()));state.busy=false;
   modal("旅行バックアップを読み込みますか？",`写真を含む${items.filter(t=>!t.deletedAt).length}件の旅行記録です。同じIDの既存旅行・削除済み記録は変更せず、未登録分だけ追加します。`,async()=>{
    state.busy=true;try{const added=await repo.merge(items);state.items=[...repo.items];notify();render(false);toast(added+"件の記録を追加しました。");}
    catch(e){modal("読み込みに失敗しました",e.message);}finally{state.busy=false;}
   },"追加");
  }catch(e){state.busy=false;modal("読み込みできません",e.message);}
 }
 function photoDialog(){
  let d=document.getElementById("trip-photo-dialog");if(d)return d;
  d=document.createElement("dialog");d.id="trip-photo-dialog";d.className="trip-lightbox";d.innerHTML='<div id="trip-photo-dialog-content"></div>';document.body.append(d);
  d.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.lightbox==="close")d.close();else if(b.dataset.lightbox==="prev"){lightboxIndex=(lightboxIndex-1+lightboxPhotos.length)%lightboxPhotos.length;renderPhoto();}else if(b.dataset.lightbox==="next"){lightboxIndex=(lightboxIndex+1)%lightboxPhotos.length;renderPhoto();}});
  d.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();lightboxIndex=(lightboxIndex+(e.key==="ArrowLeft"?-1:1)+lightboxPhotos.length)%lightboxPhotos.length;renderPhoto();}});
  d.addEventListener("close",()=>{if(lightboxUrl)URL.revokeObjectURL(lightboxUrl);lightboxUrl="";lightboxPhotos=[];});return d;
 }
 function renderPhoto(){
  const p=lightboxPhotos[lightboxIndex];if(!p)return;if(lightboxUrl)URL.revokeObjectURL(lightboxUrl);lightboxUrl=URL.createObjectURL(p.blob);
  document.getElementById("trip-photo-dialog-content").innerHTML=`<div class="trip-lightbox-header"><span>${lightboxIndex+1} / ${lightboxPhotos.length}</span><button type="button" data-lightbox="close" aria-label="閉じる">${icon("close",24)}</button></div><img src="${esc(lightboxUrl)}" alt="${esc(p.caption||p.name)}"><div class="trip-lightbox-footer"><button type="button" class="button" data-lightbox="prev" ${lightboxPhotos.length<2?"disabled":""}>‹ 前へ</button><div><strong>${esc(p.caption||p.name)}</strong><small>${esc(p.date||"日付未設定")}</small><a class="text-button" href="${esc(lightboxUrl)}" download="travel-photo.jpg">写真を保存</a></div><button type="button" class="button" data-lightbox="next" ${lightboxPhotos.length<2?"disabled":""}>次へ ›</button></div>`;
 }
 function showPhoto(id){const trip=state.route==="edit"||state.route==="new"?state.draft:byId(state.id);if(!trip)return;const i=trip.photos.findIndex(p=>p.id===id);if(i<0)return;lightboxPhotos=[...trip.photos];lightboxIndex=i;const d=photoDialog();renderPhoto();if(!d.open)d.showModal();}
 function action(type,value){
  if(!type.startsWith("trip-"))return false;
  if(state.busy&&!["trip-detail","trip-list","trip-map","trip-photo"].includes(type)){toast("処理中です。少しお待ちください。");return true;}
  const draft=state.draft;
  switch(type){
   case "trip-new":begin("new");break;
   case "trip-new-place":begin("new","",value);break;
   case "trip-edit":begin("edit",value);break;
   case "trip-detail":routeTo("detail",value);break;
   case "trip-list":routeTo("list");break;
   case "trip-resume":if(draft)routeTo(draft.revision?"edit":"new",draft.revision?draft.id:"");break;
   case "trip-cancel":if(draft&&state.dirty)modal("編集をキャンセルしますか？","保存していない変更・追加写真は破棄されます。",()=>{const id=draft.revision?draft.id:"";clearDraft();routeTo(id?"detail":"list",id);},"破棄");else{const id=draft?.revision?draft.id:"";clearDraft();routeTo(id?"detail":"list",id);}break;
   case "trip-delete":{const t=byId(value);if(t)modal("旅行を削除しますか？",t.title+" と登録写真・思い出を削除します。この旅行だけに由来する訪問色は解除されます。簡易訪問登録や他の旅行は残ります。",()=>remove(t),"削除");break;}
   case "trip-picker":if(draft){state.pickerOpen=!state.pickerOpen;render(false);}break;
   case "trip-country":if(draft){state.pickerCountry=value;state.pickerQuery="";state.pickerOpen=true;render(false);}break;
   case "trip-country-back":state.pickerCountry="";state.pickerQuery="";render(false);break;
   case "trip-place":if(draft)addPlace(value);break;
   case "trip-remove-place":if(draft){draft.places=draft.places.filter(p=>p.id!==value);dirty();render(false);}break;
   case "trip-rating":if(draft){draft.rating=Number(value)||0;dirty();render(false);}break;
   case "trip-pick-photos":document.getElementById("trip-photos-file")?.click();break;
   case "trip-cover":if(draft&&draft.photos.some(p=>p.id===value)){draft.coverId=value;dirty();render(false);}break;
   case "trip-remove-photo":if(draft)modal("写真を削除しますか？","この旅行の圧縮写真を外します。iCloudの原本は削除されません。旅行を保存すると確定します。",()=>{draft.photos=draft.photos.filter(p=>p.id!==value);if(draft.coverId===value)draft.coverId=draft.photos[0]?.id||"";dirty();render(false);},"削除");break;
   case "trip-add-note":if(draft){draft.timeline.push({id:uid(),date:draft.precision==="day"?draft.start:"",title:"",body:""});dirty();render(false);}break;
   case "trip-remove-note":if(draft)modal("思い出を削除しますか？","このメモを旅行から外します。",()=>{draft.timeline=draft.timeline.filter(n=>n.id!==value);dirty();render(false);},"削除");break;
   case "trip-photo":showPhoto(value);break;
   case "trip-map":{const [c,r]=value.split("/");openGeo(c,r||"");break;}
   case "trip-filter-year":state.filters={query:"",year:value,tag:"",place:"",order:"recent"};routeTo("list");break;
   case "trip-filter-place":state.filters={query:"",year:"",tag:"",place:value,order:"recent"};routeTo("list");break;
   case "trip-clear-place":state.filters.place="";render(false);break;
   case "trip-export":exportData();break;
   case "trip-export-one":exportData(value);break;
   case "trip-import":document.getElementById("import-trips-file")?.click();break;
   case "trip-retry":load();break;
   default:return false;
  }return true;
 }
 function input(t){
  const d=state.draft;
  if(t.id==="trip-query"){state.filters.query=t.value;refreshList();return true;}
  if(t.id==="trip-place-search"&&d){state.pickerQuery=t.value;state.pickerOpen=true;refreshPicker();return true;}
  if(t.dataset.tripField&&d){
   const k=t.dataset.tripField;if(k==="precision")return true;
   if(k==="tagsText"){state.tagsText=t.value;dirty();return true;}
   if(["title","start","end","companions","type","purpose","lodging","cost","nights","notes","album"].includes(k)){const old=d[k];d[k]=t.value;if(k==="start"&&d.precision==="day"&&(d.end===old||!d.end||d.end<d.start)){d.end=d.start;const end=document.querySelector('[data-trip-field="end"]');if(end)end.value=d.end;}dirty();if(k==="start"||k==="end"){const el=document.getElementById("trip-duration"),days=tripDays(d);if(el)el.textContent=days===null?"日付を入力してください。":days+"日間 · "+(days-1)+"泊（期間からの計算）";}return true;}
  }
  if(d&&t.dataset.noteId&&["date","title","body"].includes(t.dataset.noteField)){const n=d.timeline.find(n=>n.id===t.dataset.noteId);if(n){n[t.dataset.noteField]=t.value;dirty();}return true;}
  if(d&&t.dataset.photoId&&["date","caption"].includes(t.dataset.photoField)){const p=d.photos.find(p=>p.id===t.dataset.photoId);if(p){p[t.dataset.photoField]=t.value;dirty();}return true;}
  return false;
 }
 function change(t){
  const d=state.draft;
  // Search results must not be replaced on blur before the chosen button receives its click.
  if(t.id==="trip-place-search"||t.id==="trip-query")return true;
  if(t.id==="trip-photos-file"){const list=Array.from(t.files||[]);t.value="";files(list);return true;}
  if(t.id==="import-trips-file"){const f=t.files?.[0];t.value="";readBackup(f);return true;}
  const filter={ "trip-year":"year","trip-tag":"tag","trip-sort":"order"}[t.id];if(filter){state.filters[filter]=t.value;refreshList();return true;}
  if(d&&t.dataset.tripField==="precision"){
   const old=d.start||localToday(),p=t.value;d.precision=p;
   d.start=p==="unknown"?"":p==="year"?old.slice(0,4):p==="month"?(old.length>=7?old.slice(0,7):old+"-01"):(old.length===10?old:old.length===7?old+"-01":old+"-01-01");d.end=p==="day"?d.start:"";dirty();render(false);return true;
  }
  if(d&&t.dataset.tripTransport){const v=t.dataset.tripTransport;d.transports=t.checked?[...new Set([...d.transports,v])]:d.transports.filter(x=>x!==v);dirty();return true;}
  return input(t);
 }
 return {state,load,syncRoute,action,input,change,save,clearUrls,beginFromPlan};
}
