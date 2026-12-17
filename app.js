import {SettingsRepository} from "./core/repository.js";
import {DEFAULTS,DESIGN,clone,normalizeSettings,validateImport,exportSettings} from "./core/settings.js";
import {icon,escapeHTML as esc} from "./core/icons.js";
import {layout} from "./views/render.js";
import {mountGlobe} from "./views/globe.js";

const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)};
const repository=new SettingsRepository(storage);
let settings=repository.load(),active="globe",sub={trips:"memories",records:"stats"},globe=null;
let toastTimer,confirmAction=null;
const root=document.documentElement,app=document.getElementById("app"),dialog=document.getElementById("notice");
const navs=["globe","trips","add","records","settings"];
const subtabs={trips:["memories","plans","wishes"],records:["stats","achievements","goals","recap"]};
function toast(message){const t=document.getElementById("toast");t.textContent=message;t.classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("visible"),2800);}
function parseHash(){
 const [route,tab]=location.hash.slice(1).split("/");
 active=navs.includes(route)?route:"globe";
 if(subtabs[active] && subtabs[active].includes(tab))sub[active]=tab;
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
 app.innerHTML=layout(settings,active,sub,repository.persisted);
 const canvas=document.getElementById("globe-canvas");
 if(canvas)try{globe=mountGlobe(canvas,settings);}catch(error){canvas.replaceWith(Object.assign(document.createElement("p"),{textContent:"地球儀プレビューを表示できません。"}));console.warn(error);}
 if(resetScroll){window.scrollTo(0,0);document.getElementById("main").focus({preventScroll:true});}else window.scrollTo(0,y);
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
 switch(type){
 case "go":navigate(v,rest[0]);break;
 case "design":update(s=>s.design=v,DESIGN[v].name+"に切り替えました");break;
 case "accent":update(s=>s.accents[s.design]=v);break;
 case "reset-accent":update(s=>s.accents[s.design]=DEFAULTS.accents[s.design]);break;
 case "reset-map":update(s=>s.mapColors=clone(DEFAULTS.mapColors));break;
 case "globe":update(s=>s.mapStyle=v,"地球儀プレビューを切り替えました");break;
 case "reset-globe":globe?.reset();break;
 case "feature":modal(rest.join(":"),`この機能は Phase ${v} で実装予定です。現在は画面構成・外観設定を確認できる Phase 1 です。実際のデータ登録はまだ行いません。`);break;
 case "export-settings":{
   const url=URL.createObjectURL(new Blob([JSON.stringify(exportSettings(settings),null,2)],{type:"application/json"}));
   const a=document.createElement("a");a.href=url;a.download="tabinokiroku-settings.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast("設定バックアップのダウンロードを開始しました");break;}
 case "import-settings":document.getElementById("import-file")?.click();break;
 case "reset-settings":modal("設定を初期化しますか？","外観、地図色、ニックネームなど、この端末のアプリ設定を初期値に戻します。",()=>update(s=>Object.assign(s,clone(DEFAULTS)),"設定を初期化しました"),"初期化");break;
 }
});
app.addEventListener("change",async e=>{
 const t=e.target;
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
 if(e.target.dataset.field==="nickname"){
  settings.nickname=e.target.value.slice(0,40);
  const ok=repository.save(settings);
  const name=document.querySelector(".sidebar-foot strong");if(name)name.textContent=settings.nickname||"マイプロフィール";
  if(!ok){document.querySelector(".sync-status span").textContent="保存不可";toast("ニックネームを保存できませんでした");}
 }
});
window.addEventListener("hashchange",()=>{parseHash();render(true);});
parseHash();render();
if("serviceWorker" in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("PWA offline cache unavailable:",error));
