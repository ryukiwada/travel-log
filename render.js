import {icon,escapeHTML as esc} from "./icons.js";
import {DESIGN} from "./settings.js";
import {stats} from "./demo.js";
import {geographyCard} from "./geo-ui.js";
import {visitSummary} from "./visits.js";
import {tripSummary,liveTrips} from "./trips-model.js";
import {tripCards,tripContent} from "./trip-ui.js";
import {planningContent,planningHome} from "./planning-ui.js";
import {liveEntries} from "./planning-model.js";

const navItems=[["globe","globe","地球儀"],["trips","luggage","旅行"],["add","plus","登録"],["records","chart","記録"],["settings","settings","設定"]];
export function nav(active){return navItems.map(([id,ic,label])=>`<button class="nav-item ${active===id?"active":""} ${id==="add"?"nav-add":""}" data-nav="${id}" ${active===id?'aria-current="page"':""}>${icon(ic,22)}<span>${label}</span></button>`).join("");}
const pill=(text,cls="")=>`<span class="pill ${cls}">${text}</span>`;
const button=(label,action,ic="chevron",extra="")=>`<button class="button ${extra}" data-action="${action}">${icon(ic)}${label}</button>`;
const section=(name,content,extra="")=>`<section class="panel ${extra}"><h2>${name}</h2>${content}</section>`;
const empty=(ic,title,description,action="",label="")=>`<div class="empty"><div class="empty-icon">${icon(ic,30)}</div><h3>${title}</h3><p>${description}</p>${action?button(label,action,"plus","primary"):""}</div>`;
const meter=(label,val,max,unit)=>`<div class="meter"><div class="meter-label"><span>${label}</span><strong>${val}<small> / ${max} ${unit}</small></strong></div><div class="track"><i style="width:${Math.min(100,val/max*100)}%"></i></div><div class="meter-foot"><span>${(val/max*100).toFixed(1)}%</span><span>あと ${max-val} ${unit}</span></div></div>`;
const stat=(ic,label,val,unit)=>`<div class="stat"><span class="stat-label">${icon(ic,17)}${label}</span><div class="stat-value">${val}<small>${unit}</small></div></div>`;
const upcoming=(title,phase,ic,desc)=>`<button class="feature" data-action="feature:${phase}:${title}"><span class="feature-icon">${icon(ic,24)}</span><span><strong>${title}</strong><small>${desc}</small></span><span class="feature-tail">Phase ${phase} ${icon("chevron",16)}</span></button>`;
const rows=(arr)=>arr.map(x=>`<article class="sample-trip"><div class="trip-art ${x.style}">${icon(x.style==="city"?"calendar":"map",25)}</div><div><strong>${esc(x.title)}</strong><p>${esc(x.date)}</p><small>${esc(x.region)}</small></div>${pill("サンプル")}</article>`).join("");
const tabs=(items,active,key)=>`<div class="tabs" role="group" aria-label="表示切り替え">${items.map(([v,l])=>`<button aria-pressed="${v===active}" class="${v===active?"active":""}" data-sub="${key}:${v}">${l}</button>`).join("")}</div>`;
const title=(h,lead,extra="")=>`<div class="page-title"><div><h1>${h}</h1><p>${lead}</p></div>${extra}</div>`;
export function home(s,g,t){
 const d={...stats(s.demo),...tripSummary(t.items),...visitSummary(g.index,g.entries)};
 return `${title("自分だけの世界","旅するたびに、世界が広がっていく。",'<button class="button subtle" data-action="go:settings">'+icon("palette",18)+'外観設定</button>')}
 <div class="home-grid"><section class="globe-panel panel">
  ${geographyCard(s,g)}
 </section><div class="home-side"><section class="panel overview">
 <div class="section-head"><h2>旅のコレクション</h2>${pill("累計")}</div>
 <div class="stats-grid">${stat("globe","訪問国",d.countries,"カ国")}${stat("map","都道府県",d.prefectures,"/ 47")}${stat("luggage","旅行回数",d.trips,"回")}${stat("calendar","旅行日数",d.days,"日")}</div>
 <div class="meters">${meter("世界制覇率",d.countries,195,"カ国")}${meter("日本全国制覇率",d.prefectures,47,"都道府県")}</div>
 <p class="muted small">195カ国基準 · その他の地域 ${d.territories} · 訪問行政区分 ${d.regions}</p><button class="text-button full" data-nav="records">すべての記録を見る ${icon("chevron",16)}</button></section>
 ${s.showCollection?section("旅人の称号",`<div class="rank-card"><div class="rank-emblem">${icon("trophy",32)}</div><div><strong>${s.demo?"日本探検家":"旅のはじまり"}</strong><p>${s.demo?"Lv. 5 · サンプル":"実績・称号・レベルは Phase 5"}</p></div></div>`,"rank-panel"):""}
 </div></div>
 <div class="below-grid">${section("最近の旅行",t.loading?'<p class="muted">旅行を読み込み中…</p>':t.error?'<p class="trip-error">'+esc(t.error)+'</p>':d.memories.length?tripCards(d.memories.slice(0,3),t.urlFor,true):empty("luggage","まだ旅行記録がありません","訪れた地域や写真、思い出を残す。","trip-new","旅行を登録"))}
 ${section("次の旅行",planningHome(g.planningState,t.items))}</div>`;
}
export function trips(s,sub,g,t){
 if(sub==="memories"){
  if(t.route!=="list")return tripContent(t,g.index);
  return title("旅行","これまでの思い出と、これからの行き先。")+tabs([["memories","思い出"],["plans","旅行予定"],["wishes","行きたい場所"]],sub,"trips")+(t.draft&&t.dirty?'<div class="trip-draft-banner"><span>未保存の旅行があります。</span>'+button("編集を再開","trip-resume","luggage")+'</div>':"")+tripContent(t,g.index)+(s.demo&&!liveTrips(t.items).length?section("サンプル（保存されません）",rows(stats(true).memories),"trip-samples"):"");
 }
 
 const p=g.planningState,kind=sub==="wishes"?"wish":"plan",groups=[["memories","思い出"],["plans","旅行予定"],["wishes","行きたい場所"]];
 if(p?.route!=="list")return planningContent(kind,p,g.index,t.items);
 return title("旅行","これまでの思い出と、これからの行き先。")+tabs(groups,sub,"trips")+planningContent(kind,p,g.index,t.items)+(s.demo&&!liveEntries(p?.items||[]).some(x=>x.kind===kind)?section("サンプル（保存されません）",rows(stats(true)[sub]),"trip-samples"):"");
}
export function add(){
 return `${title("新しく登録","残したい旅の記録を選択。")}<section class="panel register-panel">
 <button class="feature" data-action="geo-register"><span class="feature-icon">${icon("map",24)}</span><span><strong>訪問地域の簡易登録</strong><small>国・州・都道府県を選択して登録する</small></span><span class="feature-tail">${icon("chevron",16)}</span></button>
 <button class="feature" data-action="trip-new"><span class="feature-icon">${icon("luggage",24)}</span><span><strong>旅行記録</strong><small>日程・訪問地域・同行者・写真・感想を残す</small></span><span class="feature-tail">${icon("chevron",16)}</span></button>
 <button class="feature" data-action="planning-new:plan"><span class="feature-icon">${icon("calendar",24)}</span><span><strong>旅行予定</strong><small>日程・予約・予算・準備を計画する</small></span><span class="feature-tail">${icon("chevron",16)}</span></button>
 <button class="feature" data-action="planning-new:wish"><span class="feature-icon">${icon("bookmark",24)}</span><span><strong>行きたい場所</strong><small>いつか行きたい場所をリストにする</small></span><span class="feature-tail">${icon("chevron",16)}</span></button>
 </section>`;
}
export function records(s,sub,g,t){
 const d={...stats(s.demo),...tripSummary(t.items),...visitSummary(g.index,g.entries)},items=[["stats","統計"]];
 if(s.showCollection)items.push(["achievements","実績・称号"],["goals","目標"]);
 items.push(["recap","年間振り返り"]);
 let body="";
 if(sub==="stats"){
 body=`<div class="stats-grid record-stats">${stat("globe","訪問国",d.countries,"カ国")}${stat("map","都道府県",d.prefectures,"/ 47")}${stat("luggage","旅行回数",d.trips,"回")}${stat("calendar","旅行日数",d.days,"日")}${stat("book","宿泊数",d.nights,"泊")}</div><div class="meters">${meter("世界制覇率",d.countries,195,"カ国")}${meter("日本全国制覇率",d.prefectures,47,"都道府県")}</div><p class="phase-note">簡易訪問登録は旅行回数に加算しません。日付不明・年月/年のみの旅行は日数集計から除外（${d.unknownDays}件）。旅行日数は各旅行の合計です。詳細分析は Phase 5 で追加予定。</p>`;
 }else if(sub==="achievements"){
 body=`<div class="rank-card"><div class="rank-emblem">${icon("trophy",34)}</div><div><strong>${s.demo?"日本探検家":"旅のはじまり"}</strong><p>${s.demo?"Lv. 5 · 1,200 XP（サンプル）":"称号・経験値は Phase 5 から"}</p></div></div><div class="badges">${[["flag","最初の一歩","旅行を1回"],["globe","世界への扉","初めての海外"],["map","日本探検家","10都道府県"],["trophy","全国制覇","47都道府県"],["compass","世界旅行者","10カ国"],["luggage","旅の達人","旅行100回"]].map(([ic,n,l],i)=>`<div class="achievement ${s.demo&&i<3?"earned":""}"><div class="achievement-mark">${icon(ic,28)}</div><strong>${n}</strong><small>${l}</small></div>`).join("")}</div>`;
 }else if(sub==="goals"){body=empty("target","自分だけの旅の目標","年間旅行回数・訪問地域数などの目標管理は Phase 5 で追加します。");}
 else {body=empty("book","1年の旅を振り返る","旅行回数・新規訪問地域・代表写真をまとめる機能は Phase 5 で追加します。");}
 return `${title("旅の記録・統計","世界を巡った足跡を、ひと目で。")}${tabs(items,sub,"records")}<section class="panel content-panel"><div class="section-head"><h2>${items.find(x=>x[0]===sub)?.[1]||"統計"}</h2>${pill(s.demo&&sub!=="stats"?"サンプル":"全期間")}</div>${body}</section>`;
}
const colorOptions=["#55d6a0","#26a875","#16845d","#52785c","#3484d9","#e98a38","#d96c91","#9470cf","#c5a04e","#82664c"];
const swatches=(s)=>`<div class="swatches">${[...new Set([DESIGN[s.design].accent,...colorOptions])].map(c=>`<button class="swatch ${s.accents[s.design]===c?"selected":""}" style="--swatch:${c}" aria-label="カラー ${c}" aria-pressed="${s.accents[s.design]===c}" data-action="accent:${c}">${s.accents[s.design]===c?icon("check",17):""}</button>`).join("")}<label class="color-custom"><input type="color" data-color="accent" value="${s.accents[s.design]}" aria-label="自由なテーマカラーを選ぶ"><span>自由設定</span></label></div>`;
const toggle=(label,desc,key,value)=>`<label class="setting-row"><span><strong>${label}</strong><small>${desc}</small></span><input type="checkbox" class="toggle" data-toggle="${key}" ${value?"checked":""}></label>`;
const designCards=(s)=>`<div class="design-grid">${Object.entries(DESIGN).map(([key,o])=>`<button class="design-card ${s.design===key?"selected":""}" data-action="design:${key}" aria-pressed="${s.design===key}"><div class="mini-theme mini-${key}"><div class="mini-line"></div><div class="mini-globe"></div><div class="mini-cards"><i></i><i></i><i></i></div></div><div class="design-label"><span><strong>${key} · ${o.name}</strong><small>${o.description}</small></span><span class="design-check">${s.design===key?icon("check",16):""}</span></div></button>`).join("")}</div>`;
export function settings(s,persisted,t,p){
 return `${title("設定","自分らしい旅の記録に。")}
 <div class="settings-grid">
 <section class="panel settings-panel wide"><div class="section-head"><h2>${icon("palette")} 外観・デザイン</h2>${pill(persisted?"端末内":"保存不可")}</div>
 <h3>アプリデザイン</h3>${designCards(s)}
 <div class="setting-block"><div class="section-head"><div><h3>テーマカラー</h3><p class="muted">${DESIGN[s.design].name}専用のカラー · デザインごとに保持</p></div><button class="text-button" data-action="reset-accent">${icon("reset",16)} 初期値</button></div>${swatches(s)}</div>
 ${toggle("アニメーション","画面遷移・地球儀の自動回転", "animations",s.animations)}
 </section>
 <section class="panel settings-panel"><h2>${icon("globe")} 地球儀の表示</h2>
 <div class="setting-row"><span><strong>地球儀スタイル</strong><small>国境のあるコレクション・衛星画像のリアル表示</small></span><select data-select="mapStyle" aria-label="地球儀スタイル"><option value="collection" ${s.mapStyle==="collection"?"selected":""}>コレクション</option><option value="real" ${s.mapStyle==="real"?"selected":""}>リアル</option></select></div>
 <div class="setting-row"><span><strong>訪問回数の色分け</strong><small>単色または登録した訪問回数の濃淡</small></span><select data-select="mapShade" aria-label="訪問回数の色分け"><option value="single" ${s.mapShade==="single"?"selected":""}>単色</option><option value="count" ${s.mapShade==="count"?"selected":""}>回数別</option></select></div>
 ${toggle("地球儀の自動回転","アニメーションON時に自動回転","autoRotate",s.autoRotate)}
 ${[["visited","訪問済み"],["wish","行きたい場所"],["plan","旅行予定"]].map(([k,l])=>`<label class="setting-row color-row"><span><strong>${l}</strong><small>${s.mapColors[k].toUpperCase()}</small></span><input type="color" data-color="${k}" value="${s.mapColors[k]}" aria-label="${l}の地図色"></label>`).join("")}
 <button class="text-button" data-action="reset-map">${icon("reset",16)} 地図カラーを初期値に戻す</button></section>
 <section class="panel settings-panel"><h2>${icon("person")} プロフィール・表示</h2>
 <label class="field-label">ニックネーム<input class="text-input" data-field="nickname" type="text" maxlength="40" value="${esc(s.nickname)}" placeholder="任意入力"></label>
 ${toggle("コレクション機能の表示","実績・称号・レベル・旅行目標の表示","showCollection",s.showCollection)}
 ${toggle("サンプル表示","見た目確認用の架空データ。実際の記録には保存されません。","demo",s.demo)}
 <div class="setting-row"><span><strong>アカウント</strong><small>Phase 6でメール認証・同期を追加</small></span>${pill("未接続")}</div>
 </section>
 <section class="panel settings-panel"><h2>${icon("cloud")} クラウド・データ</h2>
 <div class="local-state">${icon("local",22)}<div><strong>${persisted?"端末内に保存":"設定を保存できません"}</strong><p>Supabaseへの通信はまだ行いません。</p></div></div>
 <div class="setting-row"><span><strong>クラウド同期</strong><small>自動同期・競合対策・写真保存</small></span>${pill("Phase 6")}</div>
 <div class="setting-row"><span><strong>容量管理・ゴミ箱</strong><small>完全バックアップ・復元</small></span>${pill("Phase 6")}</div>
 <div class="button-row">${button("設定を書き出す","export-settings","download")}${button("設定を読み込む","import-settings","upload")}</div>
 <input type="file" id="import-file" accept=".json,application/json" hidden>
 <div class="button-row">${button("訪問地域を書き出す","export-visits","download")}${button("訪問地域を読み込む","import-visits","upload")}</div><input type="file" id="import-visits-file" accept=".json,application/json" hidden>
 <div class="setting-row"><span><strong>旅行記録・圧縮写真</strong><small>${t.loading?"読み込み中…":t.error?esc(t.error):liveTrips(t.items).length+" 件 · IndexedDBに保存"}</small></span>${pill(t.error?"要確認":"端末内")}</div>
 <div class="button-row">${button("旅行を書き出す","trip-export","download")}${button("旅行を読み込む","trip-import","upload")}</div><input type="file" id="import-trips-file" accept=".json,application/json" hidden>
 <div class="setting-row"><span><strong>行きたい場所・旅行予定</strong><small>${p?.loading?"読み込み中…":p?.error?esc(p.error):liveEntries(p?.items||[]).length+" 件 · IndexedDBに保存"}</small></span>${pill(p?.error?"要確認":"端末内")}</div>
 <div class="button-row">${button("旅行計画を書き出す","planning-export","download")}${button("旅行計画を読み込む","planning-import","upload")}</div><input type="file" id="import-planning-file" accept=".json,application/json" hidden>
 <p class="muted small">設定、簡易訪問地域、旅行記録、旅行計画は別々のバックアップです。旅行計画のバックアップには予約番号などが含まれるので保管場所に注意してください。旅行のJSONには圧縮写真が含まれます。機種変更やブラウザデータ削除に備え、定期的に書き出してください。</p></section>
 <section class="panel settings-panel"><h2>${icon("info")} アプリ情報</h2><div class="setting-row"><span><strong>旅の記録</strong><small>Ver.1.0開発版 · Phase 4</small></span>${pill("ローカル版")}</div>
 <p class="muted small">PWA対応。ブラウザの共有メニューからホーム画面に追加できます。</p><button class="text-button" data-action="reset-settings">${icon("reset",16)} すべての設定を初期化</button></section>
 </div>`;
}
export function layout(s,active,sub,persisted,g,t={items:[],loading:false,error:"",route:"list",filters:{query:"",year:"",tag:"",place:"",order:"recent"},urlFor:()=>""}){
 const body={globe:()=>home(s,g,t),trips:()=>trips(s,sub.trips,g,t),add,records:()=>records(s,sub.records,g,t),settings:()=>settings(s,persisted,t,g.planningState)}[active]();
 return `<div class="shell"><aside class="sidebar"><a class="brand" href="#globe"><img src="./icon-192.png" alt=""><span><strong>旅の記録</strong><small>TRAVEL LOG</small></span></a><nav aria-label="メインメニュー">${nav(active)}</nav><div class="sidebar-foot"><div class="profile-circle">${icon("person",20)}</div><div><strong>${esc(s.nickname)||"マイプロフィール"}</strong><small>${persisted?"端末内保存":"保存不可"}</small></div></div></aside>
 <div class="workspace"><header class="topbar"><a class="mobile-brand" href="#globe"><img src="./icon-192.png" alt="">旅の記録</a><div class="breadcrumb"><span>旅の記録</span>${icon("chevron",14)}<strong>${navItems.find(x=>x[0]===active)[2]}</strong></div><div class="top-status">${s.demo?'<span class="demo-dot">サンプル表示中</span>':""}<button class="sync-status" data-action="go:settings" title="クラウドは未接続">${icon("local",17)}<span>${persisted?"端末内保存":"保存不可"}</span></button></div></header>
 <main id="main" tabindex="-1">${body}</main><footer class="footer">旅の記録 · Phase 4 <span>Ver.1.0 開発版</span></footer></div>
 <nav class="bottom-nav" aria-label="メインメニュー（モバイル）">${nav(active)}</nav></div>`;
}
