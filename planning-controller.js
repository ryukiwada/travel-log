import {PlanningRepository} from "./planning-store.js";
import {emptyEntry,emptyRow,validateEntry,liveEntries,effectiveStatus,convertedTrip,linkedPlan,wishToPlan,planToTrip,exportPlanning,importPlanning} from "./planning-model.js";
import {placeFromHit} from "./trip-ui.js";
import {planPickerResults,planningListResults} from "./planning-ui.js";
const SIGNAL="tabinokiroku:v1:planning-change",tab=k=>k==="wish"?"wishes":"plans";
export function createPlanningController({render,toast,modal,downloadJSON,getIndex,openGeo,trip}){
 const repo=new PlanningRepository();
 const state={items:[],loading:true,error:"",kind:"plan",route:"list",id:"",draft:null,dirty:false,busy:false,pickerOpen:false,pickerQuery:"",pickerCountry:"",filters:{plan:{query:"",status:"all"},wish:{query:"",status:"all"}}};
 let generation=0;
 const byId=id=>liveEntries(state.items).find(x=>x.id===id);
 const trips=()=>trip.state.items;
 const routeTo=(kind,route="list",id="")=>{const hash="#trips/"+tab(kind)+(route==="list"?"":"/"+route)+(id?"/"+id:"");if(location.hash===hash){syncRoute(kind,route,id);render(true);}else location.hash=hash;};
 const signal=()=>{try{localStorage.setItem(SIGNAL,Date.now()+":"+Math.random());}catch{}};
 const clearDraft=()=>{state.draft=null;state.dirty=false;state.pickerOpen=false;state.pickerQuery="";state.pickerCountry="";};
 const setDraft=x=>{clearDraft();state.draft=JSON.parse(JSON.stringify(x));};
 const markDirty=()=>{state.dirty=true;const el=document.querySelector("#planning-form .trip-savebar p");if(el)el.textContent="未保存の変更があります。";};
 const matching=(kind,route,id)=>state.draft?.kind===kind&&(route==="new"?state.draft.revision===0:route==="edit"&&state.draft.id===id&&state.draft.revision>0);
 function syncRoute(kind="plan",route="list",id=""){
  if(!["new","edit","detail"].includes(route))route="list";
  if((route==="new"||route==="edit")&&!matching(kind,route,id)&&state.draft&&state.dirty){
   if(!window.confirm("未保存の旅行計画があります。変更を破棄しますか？")){
    kind=state.draft.kind;route=state.draft.revision?"edit":"new";id=state.draft.revision?state.draft.id:"";history.replaceState(null,"","#trips/"+tab(kind)+"/"+route+(id?"/"+id:""));
   }else clearDraft();
  }
  state.kind=kind;state.route=route;state.id=id;
  if(route==="new"&&!matching(kind,route,id))setDraft(emptyEntry(kind));
  if(route==="edit"&&!matching(kind,route,id)){
   const x=byId(id);if(x&&x.kind===kind&&!(kind==="plan"&&convertedTrip(x,trips())))setDraft(x);else if(!state.loading)state.route="detail";
  }
 }
 async function load(){
  const n=++generation;state.loading=true;state.error="";
  try{await repo.load();if(n!==generation)return;state.items=[...repo.items];}
  catch(e){if(n!==generation)return;state.error=e.message||"旅行計画を読み込めません。";}
  finally{if(n===generation){state.loading=false;syncRoute(state.kind,state.route,state.id);render(false);}}
 }
 window.addEventListener("storage",e=>{if(e.key===SIGNAL)load();});
 window.addEventListener("beforeunload",e=>{if(state.dirty||state.busy){e.preventDefault();e.returnValue="";}});
 function selectPlace(key){
  const d=state.draft,index=getIndex(),[c,r]=key.split("/"),country=index?.byId.get(c),region=r?index?.regionById.get(key):null;
  if(!d||!country||r&&!region||d.places.some(x=>x.id===key))return;
  d.places.push(placeFromHit(country,region));markDirty();state.pickerOpen=false;state.pickerQuery="";state.pickerCountry="";
 }
 function begin(kind,route,id="",initialPlace="",prefill=null){
  if(!["plan","wish"].includes(kind)||state.busy)return;
  if(state.loading||state.error){toast("旅行計画の読み込み完了後に操作してください。");return;}
  if(!prefill&&matching(kind,route,id)){if(initialPlace)selectPlace(initialPlace);routeTo(kind,route,id);return;}
  const run=()=>{const x=prefill||(route==="new"?emptyEntry(kind):byId(id));if(!x||x.kind!==kind){toast("登録が見つかりません。");return;}if(kind==="plan"&&convertedTrip(x,trips())){routeTo(kind,"detail",x.id);return;}setDraft(x);if(prefill)markDirty();if(initialPlace)selectPlace(initialPlace);routeTo(kind,route,id);};
  if(state.draft&&state.dirty)modal("未保存の変更があります","別の登録を開くと、編集中の内容は破棄されます。",run,"破棄して開く");else run();
 }
 function refreshPicker(){const el=document.getElementById("planning-picker-results");if(el){el.hidden=!state.pickerOpen;el.innerHTML=state.pickerOpen?planPickerResults(getIndex(),state):"";}}
 function refreshList(){const el=document.getElementById("planning-list-results");if(el)el.innerHTML=planningListResults(state,trips(),state.kind);}
 async function save(){
  if(!state.draft||state.busy)return;
  if(state.loading||state.error||trip.state.loading||trip.state.error){toast("データの読み込み完了後に保存してください。");return;}
  let x;try{x=validateEntry(state.draft);if(x.kind==="plan"&&convertedTrip(x,trips()))throw Error("この予定はすでに旅行記録へ移行されています。");if(x.kind==="plan"&&x.sourceWishId&&!x.revision){const w=byId(x.sourceWishId);if(w&&linkedPlan(w,state.items,trips()))throw Error("関連する旅行予定はすでに登録されています。");}}
  catch(e){modal("入力内容を確認してください",e.message);return;}
  state.busy=true;render(false);
  try{const saved=await repo.save(x);state.items=[...repo.items];clearDraft();state.busy=false;signal();routeTo(saved.kind,"detail",saved.id);toast("保存しました。地球儀に反映しました。");}
  catch(e){state.busy=false;render(false);modal("保存できませんでした",e.message+" 入力内容は画面内に保持しています。");}
 }
 async function updateEntry(x,patch){
  if(!x||state.busy||state.loading||state.error||convertedTrip(x,trips()))return;
  if(state.draft?.id===x.id&&state.dirty){toast("未保存の編集を保存または破棄してから変更してください。");render(false);return;}
  state.busy=true;render(false);
  try{await repo.save({...x,...patch});state.items=[...repo.items];if(state.draft?.id===x.id)clearDraft();signal();toast("更新しました。");}
  catch(e){modal("更新できませんでした",e.message);}
  finally{state.busy=false;render(false);}
 }
 async function remove(x){
  if(!x||state.busy)return;state.busy=true;render(false);
  try{await repo.remove(x.id,x.revision);state.items=[...repo.items];if(state.draft?.id===x.id)clearDraft();signal();state.busy=false;routeTo(x.kind);toast("削除しました。旅行記録・簡易訪問登録は保持しています。");}
  catch(e){state.busy=false;render(false);modal("削除できませんでした",e.message);}
 }
 async function restore(file){
  if(!file||state.busy||state.loading||state.error)return;
  try{if(file.size>20000000)throw Error("20MBを超えるファイルは読み込めません。");const items=importPlanning(JSON.parse(await file.text()));
   modal("旅行計画を復元しますか？","同じIDの既存・削除済みデータは変更せず、未登録分だけ追加します。旅行記録のバックアップも別途復元してください。",async()=>{
    if(state.busy)return;state.busy=true;try{const n=await repo.merge(items);state.items=[...repo.items];signal();toast(n+"件を追加しました。");}catch(e){modal("読み込みできませんでした",e.message);}finally{state.busy=false;render(false);}
   },"追加");
  }catch(e){modal("読み込みできませんでした",e.message);}
 }
 function action(type,v,rest=[]){
  if(!type.startsWith("planning-"))return false;
  const d=state.draft,x=byId(v);
  if(state.busy&&type!=="planning-list"){toast("保存中です。しばらくお待ちください。");return true;}
  switch(type){
   case "planning-new":begin(v,"new");break;
   case "planning-new-place":begin(v,"new","",rest[0]||"");break;
   case "planning-list":routeTo(v);break;
   case "planning-detail":if(x)routeTo(x.kind,"detail",x.id);break;
   case "planning-edit":if(x)begin(x.kind,"edit",x.id);break;
   case "planning-resume":if(d)routeTo(d.kind,d.revision?"edit":"new",d.revision?d.id:"");break;
   case "planning-cancel":if(d){const run=()=>{clearDraft();routeTo(d.kind,d.revision?"detail":"list",d.revision?d.id:"");};if(state.dirty)modal("変更を破棄しますか？","保存していない内容は失われます。",run,"破棄");else run();}break;
   case "planning-picker":state.pickerOpen=!state.pickerOpen;state.pickerCountry="";refreshPicker();{const b=document.querySelector('[data-action="planning-picker"]');if(b)b.textContent=state.pickerOpen?"候補を閉じる":"国・地域一覧";}break;
   case "planning-country":state.pickerCountry=v;state.pickerQuery="";{const el=document.getElementById("planning-place-search");if(el)el.value="";}refreshPicker();break;
   case "planning-country-back":state.pickerCountry="";state.pickerQuery="";{const el=document.getElementById("planning-place-search");if(el)el.value="";}refreshPicker();break;
   case "planning-place":selectPlace(v);render(false);break;
   case "planning-remove-place":if(d){d.places=d.places.filter(p=>p.id!==v);markDirty();render(false);}break;
   case "planning-map":{const [c,r]=v.split("/");openGeo(c,r||"");break;}
   case "planning-add-row":if(d?.kind==="plan"&&Array.isArray(d[v])){if(d[v].length>=500){toast("追加できる項目は500件までです。");break;}d[v].push(emptyRow(v,d.start));markDirty();render(false);const rows=document.querySelectorAll('[data-pl-row="'+v+'"]');rows[rows.length-1]?.scrollIntoView({block:"nearest"});}break;
   case "planning-remove-row":if(d?.kind==="plan"&&Array.isArray(d[v])){d[v]=d[v].filter(r=>r.id!==rest[0]);markDirty();render(false);}break;
   case "planning-check-template":if(d?.kind==="plan"){for(const [category,title] of [["準備","交通の予約"],["準備","宿泊の予約"],["準備","天気・交通情報の確認"],["持ち物","財布・身分証"],["持ち物","充電器"],["持ち物","着替え"],["持ち物","常備薬"]])if(!d.checklist.some(r=>r.title===title))d.checklist.push({...emptyRow("checklist"),category,title});markDirty();render(false);}break;
   case "planning-delete":if(x)modal("登録を削除しますか？","この行きたい場所・旅行予定のみ削除します。関連する旅行記録や簡易訪問登録は削除しません。",()=>remove(x),"削除");break;
   case "planning-state":if(x?.kind==="plan"&&["active","postponed","cancelled"].includes(rest[0])){const status=rest[0];modal(status==="active"?"計画中に戻しますか？":status==="postponed"?"旅行を延期しますか？":"旅行を中止しますか？","登録内容は保持されます。計画中のみ旅行予定の地図マークが付きます。",()=>updateEntry(x,{status}),"変更");}break;
   case "planning-to-plan":if(x?.kind==="wish"){const p=linkedPlan(x,state.items,trips());if(p)routeTo("plan","detail",p.id);else begin("plan","new","", "",wishToPlan(x));}break;
   case "planning-to-trip":if(x?.kind==="plan"&&effectiveStatus(x,trips())!=="cancelled"){if(trip.state.loading||trip.state.error){toast("旅行記録の読み込み完了後に操作してください。");break;}if(convertedTrip(x,trips())){toast("すでに移行済みです。");break;}modal("旅行記録へ移行しますか？","実際の日付と訪問先を確認してください。日別予定は思い出の下書きになります。予算・予約金額は実費にはコピーせず、予約番号も移行しません。旅行記録を保存した時点で完了扱いになります。",()=>trip.beginFromPlan(planToTrip(x)),"下書きを作成");}break;
   case "planning-view-trip":trip.action("trip-detail",v);break;
   case "planning-export":if(!state.loading&&!state.error)downloadJSON(exportPlanning(state.items),"tabinokiroku-planning.json");break;
   case "planning-import":document.getElementById("import-planning-file")?.click();break;
   case "planning-retry":load();break;
   default:return false;
  }return true;
 }
 const fields=["title","notes","budget","spot","reason","priority","timing","url","status","start","end","companions","type","purpose","lodging"];
 const rowFields=["date","time","title","place","notes","category","status","provider","code","amount","url","done"];
 function input(t){
  const d=state.draft;
  if(t.id==="planning-query"){state.filters[state.kind].query=t.value;refreshList();return true;}
  if(t.id==="planning-place-search"&&d){state.pickerOpen=true;state.pickerQuery=t.value;refreshPicker();return true;}
  if(d&&fields.includes(t.dataset.plField)){d[t.dataset.plField]=t.value;markDirty();return true;}
  if(d&&rowFields.includes(t.dataset.plKey)&&["itinerary","reservations","budgetItems","checklist"].includes(t.dataset.plRow)){const r=d[t.dataset.plRow]?.find(x=>x.id===t.dataset.plId);if(r){r[t.dataset.plKey]=t.type==="checkbox"?t.checked:t.value;markDirty();}return true;}
  return false;
 }
 function change(t){
  const d=state.draft;
  if(t.id==="planning-query"||t.id==="planning-place-search")return true;
  if(t.id==="planning-status-filter"){state.filters[state.kind].status=t.value;refreshList();return true;}
  if(t.id==="import-planning-file"){const f=t.files?.[0];t.value="";restore(f);return true;}
  if(d&&t.dataset.plTransport){const v=t.dataset.plTransport;d.transports=t.checked?[...new Set([...d.transports,v])]:d.transports.filter(x=>x!==v);markDirty();return true;}
  if(t.dataset.plCheck){const x=byId(state.id);if(x?.kind==="plan")updateEntry(x,{checklist:x.checklist.map(r=>r.id===t.dataset.plCheck?{...r,done:t.checked}:r)});return true;}
  return input(t);
 }
 return {state,load,syncRoute,action,input,change,save};
}
