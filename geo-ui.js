import {escapeHTML as esc,icon} from "./icons.js";
import {direct,effective,visitId} from "./visits.js";
import {statusColor} from "./globe.js";
import {linkedTripList} from "./trip-ui.js";
import {linkedPlanningList} from "./planning-ui.js";
const nameFlag=c=>c.iso2&&/^[A-Z]{2}$/.test(c.iso2)?String.fromCodePoint(...c.iso2.split("").map(x=>x.charCodeAt(0)-65+0x1F1E6)):"🌐";
const cstyle=(e,s)=>{const c=statusColor(e,s);return c?`--geo-dot:rgb(${c.map(Math.round).join(",")})`:""};
const mark=(e,s)=>`<i class="geo-dot" style="${cstyle(e,s)}"></i>`;
const statusText=e=>[e.visited?"訪問済み":"",e.wish?"行きたい":"",e.plan?"予定":""].filter(Boolean).join(" · ")||"未訪問";
const legend=s=>`<div class="legend">${[["visited","訪問済み"],["wish","行きたい"],["plan","旅行予定"]].map(([k,t])=>`<span><i style="--swatch:${s.mapColors[k]}"></i>${t}</span>`).join("")}<span><i class="unvisited"></i>未訪問</span></div>`;
const zoomControls=()=>`<div class="geo-zoom" role="group" aria-label="地図の拡大縮小"><button data-action="geo-zoom-out" aria-label="縮小">−</button><output id="zoom-value">100%</output><button data-action="geo-zoom-in" aria-label="拡大">＋</button><button data-action="reset-globe" aria-label="地図位置をリセット">${icon("reset",18)}</button></div>`;
const searchBox=()=>`<div class="geo-search-block"><label class="geo-search"><span aria-hidden="true">⌕</span><input id="geo-search" type="search" autocomplete="off" placeholder="国・州・都道府県を検索" aria-label="国・州・都道府県を検索"><button data-action="geo-browse" aria-label="国・地域一覧">一覧</button></label><div id="geo-results" hidden></div></div>`;
function pickCountry(c,e,s){return `<button class="geo-result" data-action="geo-open" data-country="${esc(c.id)}"><span class="geo-flag">${nameFlag(c)}</span><span class="geo-row-copy"><strong>${esc(c.name)}</strong><small>${esc(c.en)} · ${c.regions.length} 地域</small></span>${mark(e,s)}${icon("chevron",16)}</button>`;}
export function searchResults(index,q,entries,s,browse=false,filter="all"){
 if(!index)return "<p class='geo-empty'>地図データを読み込み中…</p>";
 if(q.trim()){
  const hits=index.search(q,22);
  if(!hits.length)return "<p class='geo-empty'>一致する国・地域がありません。</p>";
  return hits.map(({country:c,region:r})=>r?
    `<button class="geo-result" data-action="geo-open" data-country="${esc(c.id)}" data-region="${esc(r.id)}"><span class="geo-flag">${nameFlag(c)}</span><span class="geo-row-copy"><strong>${esc(r.name)}</strong><small>${esc(c.name)} · ${esc(r.en)}</small></span>${mark(direct(entries,visitId(c.id,r.id)),s)}${icon("chevron",16)}</button>`:pickCountry(c,effective(entries,c.id),s)).join("");
 }
 if(!browse)return "";
 let list=index.countries.filter(c=>filter==="all"||effective(entries,c.id).visited);
 list=list.sort((a,b)=>{const priority=x=>x.id==="JPN"?0:x.id==="USA"?1:2;return priority(a)-priority(b)||a.name.localeCompare(b.name,"ja")});
 return `<div class="geo-picker-head"><strong>国・地域一覧</strong><button class="text-button" data-action="geo-browse-filter">${filter==="visited"?"すべて表示":"訪問済みのみ"}</button></div>`+(list.length?list.map(c=>pickCountry(c,effective(entries,c.id),s)).join(""):"<p class='geo-empty'>まだ訪問済みの国はありません。</p>");
}
export function regionRows(country,entries,s,selected="",filter="all",query="",manual=entries){
 const n=q=>String(q??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).toLowerCase().replace(/\s+/g,"");
 const q=n(query);
 const rows=country.regions.filter(r=>{
   const e=direct(entries,visitId(country.id,r.id));
   return (filter==="all"||filter==="unvisited"&&!e.visited||filter!=="unvisited"&&e[filter])&&(!q||n([r.name,r.en,r.iso,r.local,...r.aliases].join(" ")).includes(q));
 });
 if(!rows.length)return "<p class='geo-empty'>該当する地域はありません。</p>";
 return rows.map(r=>{const key=visitId(country.id,r.id),e=direct(entries,key),m=direct(manual,key),tripOnly=e.visited&&!m.visited;return `<div class="geo-region-row ${selected===r.id?"selected":""}"><button class="geo-region-name" data-action="geo-region-select" data-region="${esc(r.id)}">${mark(e,s)}<span><strong>${esc(r.name)}</strong><small>${esc(r.en)}${e.visited&&e.count?" · "+e.count+"回":""}</small></span></button><button class="geo-quick ${e.visited?"visited":""}" data-action="${tripOnly?"geo-trip-info":"geo-quick"}" data-key="${esc(key)}" data-region="${esc(r.id)}" aria-label="${esc(r.name)}${tripOnly?"の旅行を見る":m.visited?"の簡易訪問を解除":"を訪問済みにする"}" aria-pressed="${e.visited}">${e.visited?icon("check",17):icon("plus",17)}</button></div>`;}).join("");
}
const stateButtons=(key,e)=>`<div class="geo-status-buttons">${[["visited","訪問済み"],["wish","行きたい"],["plan","予定マーク"]].map(([status,label])=>`<button data-action="geo-status" data-key="${esc(key)}" data-status="${status}" class="geo-status ${status} ${e[status]?"marked":""}" aria-pressed="${e[status]}"><span>${e[status]?icon("check",15):icon("plus",15)}</span>${label}</button>`).join("")}</div>`;
function registration(country,region,entries,s,manual=entries){
 const key=visitId(country.id,region?.id||""),e=direct(manual,key),derived=direct(entries,key),agg=effective(entries,country.id);
 const label=region?region.name:country.name+"（国単位）";
 const local=new Date();const today=[local.getFullYear(),String(local.getMonth()+1).padStart(2,"0"),String(local.getDate()).padStart(2,"0")].join("-");
 return `<div class="geo-registration"><div class="section-head"><div><h3>${esc(label)}</h3><p class="muted">${region?"地域の簡易訪問登録":"国の簡易訪問登録（地域には自動で色を付けません）"}</p></div><span class="pill ${(region?derived:agg).visited?"accent-pill":""}">${esc(statusText(region?derived:agg))}</span></div>
 ${derived.tripCount?`<p class="geo-note">旅行記録 ${derived.tripCount}件から訪問済み。下のボタンは別管理の簡易訪問登録です。旅行を編集すると自動で反映されます。</p>`:!region&&agg.visited&&!e.visited?`<p class="geo-note">訪問済み地域からこの国は訪問済みとして集計されています。国の直接登録は不要です。</p>`:""}
 ${stateButtons(key,e)}
 <button class="button geo-new-trip" data-action="trip-new-place:${esc(key)}">${icon("luggage",17)} この地域の旅行を登録</button>
 <div class="button-row"><button class="button" data-action="planning-new-place:wish:${esc(key)}">${icon("bookmark",17)} 行きたい場所に追加</button><button class="button" data-action="planning-new-place:plan:${esc(key)}">${icon("calendar",17)} 旅行予定を作成</button></div>
 ${(derived.plan&&!e.plan||derived.wish&&!e.wish||!region&&(agg.plan&&!e.plan||agg.wish&&!e.wish))?"<p class='geo-note'>関連する旅行計画・行きたい場所からも地図マークが反映されています。</p>":""}
 ${e.visited?`<div class="geo-visit-fields"><label>訪問回数（任意）<input data-visit-field="count" data-key="${esc(key)}" type="number" inputmode="numeric" min="1" max="100000" placeholder="不明" value="${e.count??""}"></label><label>訪問日（任意）<input data-visit-field="date" data-key="${esc(key)}" type="date" max="${today}" value="${esc(e.date)}"></label></div>`:""}
 ${e.plan||e.wish?"<p class='geo-note'>地図のマークのみ。簡易マークは旅行予定・行きたい場所とは別管理です。</p>":""}</div>`;
}
function worldCard(s,g){
 const err=g.error;
 return `<div class="globe-head"><div><h2>マイ地球儀</h2><p>国をタップして地域の詳細へ</p></div><span class="pill accent-pill">世界</span></div>
 ${searchBox()}
 ${err?`<div class="geo-error">${esc(err)} <button class="button" data-action="geo-retry">再読み込み</button></div>`:""}
 <div class="globe-stage globe-stage-v2"><div class="orbit orbit-1"></div><div class="orbit orbit-2"></div><div class="globe-halo"></div><canvas id="globe-canvas" role="img" aria-label="3D地球儀。ドラッグで回転、ピンチで拡大、国をタップして詳細へ。国の検索もできます。" tabindex="0"></canvas><div class="geo-map-message" id="geo-map-message">${g.index?"地球儀を読み込み中…":"地図データを読み込み中…"}</div></div>
 <div class="geo-globe-tools"><span class="geo-gesture">ドラッグで回転 · ピンチで拡大</span>${zoomControls()}</div>
 <div class="globe-controls"><div class="segment"><button data-action="globe:collection" aria-pressed="${s.mapStyle==="collection"}">コレクション</button><button data-action="globe:real" aria-pressed="${s.mapStyle==="real"}">リアル</button></div><button class="text-button" data-action="geo-browse">${icon("map",17)} 国・地域一覧 ${icon("chevron",14)}</button></div>
 ${legend(s)}<p class="geo-source">境界：Natural Earth（概略・係争地域を含む）${s.mapStyle==="real"?' · 画像：NASA GSFC（Reto Stöckli、Robert Simmon）/ <a href="https://commons.wikimedia.org/wiki/File:Land_ocean_ice_2048.jpg" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>':""}</p>`;
}
export function geographyCard(s,g){
 const c=g.index?.byId.get(g.country);if(!c)return worldCard(s,g);
 const entries=g.entries,r=c.regions.find(x=>x.id===g.region),visited=c.regions.filter(x=>direct(entries,visitId(c.id,x.id)).visited).length;
 const agg=effective(entries,c.id);
 const count=c.id==="USA"?`${visited-(direct(entries,visitId(c.id,"US-DC")).visited?1:0)} / 50 州 · D.C. ${direct(entries,visitId(c.id,"US-DC")).visited?"訪問済み":"未訪問"}`:`${visited} / ${c.regions.length} ${c.id==="JPN"?"都道府県":"地域"}`;
 return `<button class="text-button geo-back" data-action="geo-world">‹ 地球儀に戻る</button><div class="globe-head geo-detail-head"><div><h2><span class="geo-flag">${nameFlag(c)}</span> ${esc(c.name)}</h2><p>${esc(c.en)} · ${c.regions.length?count:"地域境界データなし"}</p></div><span class="pill ${agg.visited?"accent-pill":""}">${esc(statusText(agg))}</span></div>
 ${searchBox()}<div class="region-stage"><canvas id="region-canvas" role="img" tabindex="0" aria-label="${esc(c.name)}の行政区分地図。地域をタップして選択、ピンチで拡大できます。"></canvas><div class="geo-map-message" id="geo-map-message">地域地図を読み込み中…</div></div>
 <div class="geo-globe-tools"><span class="geo-gesture">タップで選択 · ピンチで拡大</span>${zoomControls()}</div>${legend(s)}
 ${c.regions.length?'<p class="geo-note">国を訪問済みにしても、各地域は未訪問のままです。</p>':"<p class='geo-note'>この国・地域は行政区分データがないため、国単位で登録できます。</p>"}
 ${registration(c,r,entries,s,g.manualEntries||entries)}
 ${g.tripState?linkedTripList(g.tripState,visitId(c.id,r?.id||"")):""}
 ${linkedPlanningList(g.planningState,g.tripState?.items||[],visitId(c.id,r?.id||""))}
 ${r?`<button class="text-button" data-action="geo-country-select">${icon("globe",16)} 国単位の登録に切り替える</button>`:""}
 ${c.regions.length?`<div class="geo-region-list"><div class="section-head"><h3>${c.id==="JPN"?"都道府県":c.id==="USA"?"州・ワシントンD.C.":"地域"}一覧</h3><span class="pill">${visited} 訪問済み</span></div>
 <div class="geo-local-filter"><input id="region-search" type="search" placeholder="地域名で絞り込み" aria-label="地域名で絞り込み"><select id="region-filter" aria-label="地域の訪問状況で絞り込み">${[["all","すべて"],["visited","訪問済み"],["unvisited","未訪問"],["wish","行きたい"],["plan","予定"]].map(([v,l])=>`<option value="${v}" ${g.filter===v?"selected":""}>${l}</option>`).join("")}</select></div>
 <div id="region-rows" role="list" class="geo-region-rows">${regionRows(c,entries,s,r?.id||"",g.filter,g.regionQuery,g.manualEntries||entries)}</div></div>`:""}
 <p class="geo-source">境界：Natural Earth。行政区分の粒度や名称は国・地域によって異なります。</p>`;
}
