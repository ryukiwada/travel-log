import {icon,escapeHTML as esc} from "./icons.js";
import {tripCards} from "./trip-ui.js";
import {tripDays} from "./trips-model.js";
import {buildCollection,achievements,yearOptions,yearNow,tripYear,continents,goalMetrics,goalProgress} from "./collection-model.js";
const fmt=n=>Number(n).toLocaleString("ja-JP");
const yen=n=>n===null?"未入力":"¥"+fmt(n);
const btn=(label,act,ic="chevron",cls="")=>`<button type="button" class="button ${cls}" data-action="${esc(act)}">${icon(ic,16)}${esc(label)}</button>`;
const pill=(s,cls="")=>`<span class="pill ${cls}">${esc(s)}</span>`;
const panel=(h,body,sub="")=>`<section class="panel collection-panel"><div class="section-head"><div><h2>${esc(h)}</h2>${sub?`<p class="muted small">${esc(sub)}</p>`:""}</div></div>${body}</section>`;
const grid=(body,cls="")=>`<div class="stats-grid collection-stat-grid ${cls}">${body}</div>`;
const stat=(i,l,n,u="",caption="")=>`<div class="stat collection-stat"><span class="stat-label">${icon(i,17)}${esc(l)}</span><div class="stat-value">${esc(typeof n==="number"?fmt(n):n)}<small>${esc(u)}</small></div>${caption?`<small class="muted collection-caption">${esc(caption)}</small>`:""}</div>`;
const meter=(label,v,max,unit="")=>`<div class="meter"><div class="meter-label"><span>${esc(label)}</span><strong>${fmt(v)}<small> / ${fmt(max)}${unit?" "+esc(unit):""}</small></strong></div><div class="track" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${Math.min(v,max)}" aria-valuemin="0" aria-valuemax="${max}"><i style="width:${max?Math.min(100,v/max*100):0}%"></i></div><div class="meter-foot"><span>${max?(v/max*100).toFixed(1):"0"}%</span><span>${v>=max?"達成":"あと "+fmt(max-v)+unit}</span></div></div>`;
const note=text=>`<p class="muted small collection-note">${esc(text)}</p>`;
const option=(value,label,selected)=>`<option value="${esc(value)}" ${String(value)===String(selected)?"selected":""}>${esc(label)}</option>`;
const select=(id,label,opts,selected)=>`<label class="collection-select"><span>${esc(label)}</span><select id="${id}">${opts.map(([v,l])=>option(v,l,selected)).join("")}</select></label>`;
const yearSelect=(id,label,years,selected,extra=[])=>select(id,label,[...extra,...years.map(y=>[y,y+"年"])],selected);
const empty=txt=>`<p class="muted collection-empty">${esc(txt)}</p>`;
const periodLabel=p=>p==="all"?"全期間":p==="unknown"?"年不明":p+"年";
const geoReady=(g,t)=>!!g.index&&!t.loading&&!t.error;
function allCollection(g,t){return buildCollection(g.index,t.items,g.manualEntries||{});}
function monthlyChart(d){
 const peak=Math.max(1,...d.months);
 return `<div class="collection-monthly" role="group" aria-label="月別旅行回数">${d.months.map((v,i)=>`<div class="collection-month"><span class="collection-month-value">${v}</span><div class="collection-month-track" aria-label="${i+1}月 ${v}回"><i style="height:${v/peak*100}%"></i></div><small>${i+1}月</small></div>`).join("")}</div>${d.monthUnknown?note("月が不明な旅行："+fmt(d.monthUnknown)+"件（上のグラフから除外）"):""}`;
}
function annualComparison(d){
 const byYear=new Map();for(const t of d.memories){const y=tripYear(t);if(y===null)continue;const v=byYear.get(y)||{year:y,trips:0,cost:0,costCount:0};v.trips++;if(Number.isSafeInteger(t.cost)&&t.cost>=0){v.cost+=t.cost;v.costCount++;}byYear.set(y,v);}
 const rows=[...byYear.values()].sort((a,b)=>b.year-a.year),peak=Math.max(1,...rows.map(x=>x.trips));
 return rows.length?`<div class="collection-annual-list">${rows.map(x=>`<div class="collection-annual-row"><strong>${x.year}年</strong><div><div class="track"><i style="width:${x.trips/peak*100}%"></i></div><small>${x.costCount?yen(x.cost)+"（"+x.costCount+"件入力済み）":"費用未入力"}</small></div><strong>${x.trips}回</strong></div>`).join("")}</div>`:empty("年が確認できる旅行記録はまだありません。");
}
function recapKeys(index,keys,filter){
 const list=[...keys].filter(filter).map(k=>{const [c,r]=k.split("/");return {key:k,name:r?(c==="JPN"?index.regionById.get(k)?.name:index.byId.get(c)?.name+" · "+index.regionById.get(k)?.name):index.byId.get(c)?.name};}).filter(k=>k.name).sort((a,b)=>a.name.localeCompare(b.name,"ja"));
 return list.length?`<div class="collection-place-list">${list.slice(0,12).map(x=>`<button type="button" class="trip-chip" data-action="collection-map:${esc(x.key)}">${esc(x.name)} ${icon("chevron",13)}</button>`).join("")}</div>${list.length>12?`<details><summary>残り ${list.length-12} 件</summary><div class="collection-place-list">${list.slice(12).map(x=>`<button type="button" class="trip-chip" data-action="collection-map:${esc(x.key)}">${esc(x.name)}</button>`).join("")}</div></details>`:""}`:empty("該当する地域はありません。");
}
function lifetimeVisits(d){return `<div class="meters collection-meters">${meter("世界制覇率",d.counts.countries,d.worldTotal,"カ国")}${meter("日本全国制覇率",d.counts.prefectures,d.prefectureTotal,"都道府県")}</div>`;}
function tripNumbers(d){
 return grid(stat("luggage","旅行回数",d.trips,"回")+stat("map","国内旅行",d.domestic,"回")+stat("globe","海外旅行",d.overseas,"回")+stat("calendar","旅行日数",d.daysCount||!d.trips?d.days:"—","日",d.daysCount<d.trips?"日数不明 "+(d.trips-d.daysCount)+"件":"")+stat("book","宿泊数",d.nightsCount||!d.trips?d.nights:"—","泊",d.nightsCount<d.trips?"宿泊数不明 "+(d.trips-d.nightsCount)+"件":""),"collection-trip-stats")+ (d.unknown?note("訪問地域未登録で国内外を判定できない旅行："+d.unknown+"件"):"");
}
function costPanel(d){
 return panel("旅行費用",grid(stat("chart","合計",d.costCount?yen(d.cost):"—","","入力済み "+d.costCount+"件")+stat("chart","1回あたり平均",d.average===null?"—":yen(d.average),"","費用入力済みの旅行のみ"),"collection-cost-grid")+note("未入力は0円として扱わず、入力済みの0円は平均に含めます。予約・予定の予算とは別集計です。"));
}
function countryList(d,state){
 const mode=state.countryMode||"visited",cont=state.continent||"all";
 const entries=d.countryProgress.filter(c=>(cont==="all"||c.continent===cont)&&(mode==="all"||mode==="visited"&&c.visited||mode==="unvisited"&&!c.visited));
 const pageSize=30,page=Math.max(0,Math.min(state.countryPage||0,Math.max(0,Math.ceil(entries.length/pageSize)-1)));
 return `<div class="collection-controls">${select("collection-continent","大陸",[["all","すべて"],...continents],cont)}${select("collection-country-mode","訪問状況",[["visited","訪問済み"],["unvisited","未訪問"],["all","すべて"]],mode)}</div><p class="muted small">${fmt(entries.length)}件 · 国・地域別の行政区分と旅行記録件数</p>${entries.length?`<div class="collection-country-list">${entries.slice(page*pageSize,(page+1)*pageSize).map(c=>`<button type="button" class="collection-country-row" data-action="collection-map:${esc(c.id)}"><span class="collection-country-name"><span class="collection-dot ${c.visited?"visited":""}"></span><strong>${esc(c.name)}</strong>${!c.counted?'<small class="muted">その他の地域</small>':""}</span><span class="collection-country-data"><span>${c.total?fmt(c.regions)+" / "+fmt(c.total)+" 地域 · "+(c.regions/c.total*100).toFixed(0)+"%":"行政区分なし"}</span><small>旅行 ${fmt(c.trips)}件</small></span>${icon("chevron",16)}</button>`).join("")}</div>${entries.length>pageSize?`<div class="collection-pagination"><button class="button" data-action="collection-page:prev" ${page===0?"disabled":""}>前へ</button><span>${page+1} / ${Math.ceil(entries.length/pageSize)}</span><button class="button" data-action="collection-page:next" ${(page+1)*pageSize>=entries.length?"disabled":""}>次へ</button></div>`:""}`:empty("この条件に一致する国・地域はありません。")}`;
}
function statsView(g,t,c,state){
 const period=state.period??"all",scope=state.scope||"all",geo=c.report(period),d=c.report(period,scope),years=yearOptions(t.items,g.manualEntries,state.goals);
 const control=`<div class="collection-controls">${yearSelect("collection-period","集計期間",years,period,[["all","全期間"],["unknown","年不明"]])}${select("collection-scope","旅行の種類（回数・費用など）",[["all","すべて"],["domestic","国内"],["overseas","海外"],["unknown","地域未登録"]],scope)}</div>`;
 const summary=grid(stat("globe","訪問国",geo.counts.countries,"カ国")+stat("map","都道府県",geo.counts.prefectures,"/ "+geo.prefectureTotal)+stat("map","訪問行政区分",geo.counts.regions,"地域")+stat("flag","その他の地域",geo.counts.territories,"地域"),"record-stats");
 const kind=d.types.length?`<div class="collection-type-list">${d.types.map(([k,v])=>`<div><span>${esc(k)}</span><div class="track"><i style="width:${d.trips?v/d.trips*100:0}%"></i></div><strong>${fmt(v)}回</strong></div>`).join("")}</div>`:empty("旅行の種類はまだ登録されていません。");
 const repeatTrip=grid(stat("reset","再訪国（旅行記録2件以上）",geo.repeatTripCounts.countries,"カ国")+stat("reset","再訪都道府県（同）",geo.repeatTripCounts.prefectures,"都道府県"));
 const revisit=typeof period==="number"?grid(stat("flag","初訪問国（記録上）",geo.firstCounts.countries,"カ国")+stat("reset","過去年にも訪問",geo.repeatCounts.countries,"カ国")+stat("map","初訪問都道府県",geo.firstCounts.prefectures,"都道府県")+stat("map","初訪問行政区分",geo.firstCounts.regions,"地域"))+note("年不明の訪問がある地域は初訪問と断定せず、初訪問数には含めません（初回年不明："+geo.uncertainCounts.countries+"カ国・"+geo.uncertainCounts.regions+"行政区分）。"):"";
 return `<div class="collection-stack">${panel("集計条件",control+note("日付が分かる旅行は開始年に全日数・費用を計上します。訪問地域は日付付き簡易登録も含み、国内外フィルターとは独立しています。"))}
 ${panel("訪問状況 · "+periodLabel(period),summary+lifetimeVisits(geo)+revisit+repeatTrip+note("195カ国基準。その他の地域は別集計。期間内は重複なしの訪問地域数。"))}
 ${panel("旅行記録 · "+periodLabel(period),tripNumbers(d)+note("簡易訪問・行きたい場所・旅行予定は旅行回数に含みません。年不明の旅行："+c.lifetime.unknownYear+"件。"))}
 ${costPanel(d)}
 ${period==="all"?panel("年別の旅行回数・費用",annualComparison(d)):""}
 ${panel(typeof period==="number"?"月別旅行回数":"月別旅行回数（期間内の合計）",monthlyChart(d))}
 ${panel("旅行の種類別",kind)}
 ${panel("大陸別の制覇率",`<div class="meters collection-continent-grid">${geo.continentProgress.map(x=>meter(x.label,x.visited,x.total,"カ国")).join("")}</div>`,periodLabel(period))}
 ${panel("国・州・都道府県別",countryList(geo,state))}
 ${panel("訪問地域ランキング",d.regionRank.length?`<div class="collection-country-list">${d.regionRank.slice(0,12).map((r,i)=>`<button class="collection-country-row" data-action="collection-map:${esc(r.key)}"><span class="collection-rank-number">${i+1}</span><span class="collection-country-name"><strong>${esc(r.name)}</strong></span><strong>${r.count}回</strong>${icon("chevron",15)}</button>`).join("")}</div>`:empty("地域を登録した旅行がまだありません。"),"保存済み旅行の回数・上位12地域")}
 </div>`;
}
export function rankSummary(c,compact=false){
 const a=achievements(c);
 return `<div class="collection-rank"><div class="rank-card"><div class="rank-emblem">${icon("trophy",compact?29:36)}</div><div class="collection-rank-copy"><small class="muted">LEVEL ${fmt(a.level)}</small><strong>${esc(a.title)}</strong><p>${fmt(a.xp)} XP · 実績 ${a.earned} / ${a.badges.length}</p></div></div><div class="track" role="progressbar" aria-label="次のレベルまでの経験値" aria-valuemin="0" aria-valuemax="250" aria-valuenow="${a.progress}"><i style="width:${a.progress/250*100}%"></i></div><div class="meter-foot"><span>Lv. ${a.level+1} まで</span><span>あと ${a.next} XP</span></div>${compact?btn("実績・称号を見る","go:records:achievements","trophy"):""}</div>`;
}
export function collectionHome(g,t){
 if(!geoReady(g,t))return note(t.error?"旅行を読み込めませんでした。":"記録を読み込み中…");
 const c=allCollection(g,t),year=yearNow(),progress=goalProgress(g.collectionState?.goals?.[year]?.targets,c.report(year));return rankSummary(c,true)+(progress.length?`<div class="collection-home-goals"><h3>${year}年の目標</h3><div class="meters">${progress.slice(0,3).map(m=>meter(m.label,m.actual,m.target,m.unit)).join("")}</div>${btn("年間目標を見る","go:records:goals","target")}</div>`:"");
}
function achievementView(c,state){
 const a=achievements(c),filter=state.badgeFilter||"all";
 const badges=a.badges.filter(b=>filter==="all"||filter==="earned"&&b.earned||filter==="locked"&&!b.earned);
 return `<div class="collection-stack">${panel("旅人の称号",rankSummary(c)+note("旅行1件 +100 XP、訪問国 +150 XP、その他の国・地域 +75 XP、日本の都道府県 +40 XP、海外の行政区分 +20 XP。250 XPごとに1レベル。写真・予定・手動の訪問回数は加算しません。"))}
 ${panel("実績バッジ",`<div class="section-head"><strong>${a.earned} / ${a.badges.length} 解除</strong>${select("collection-badge-filter","表示",[["all","すべて"],["earned","解除済み"],["locked","未解除"]],filter)}</div><div class="track"><i style="width:${a.earned/a.badges.length*100}%"></i></div>${["旅行","世界","日本"].map(group=>{const items=badges.filter(b=>b.group===group);return items.length?`<h3 class="collection-group-title">${group}</h3><div class="badges collection-badges">${items.map(b=>`<div class="achievement ${b.earned?"earned":"locked"}"><div class="achievement-mark">${icon(b.icon,28)}</div><strong>${esc(b.name)}</strong><small>${esc(b.desc)}</small><div class="track"><i style="width:${Math.min(100,b.value/b.target*100)}%"></i></div><span class="collection-badge-progress">${b.earned?"✓ 解除済み":fmt(Math.min(b.value,b.target))+" / "+fmt(b.target)}</span></div>`).join("")}</div>`:"";}).join("")||empty("該当するバッジはありません。")}`)}
 ${note("実績・称号・経験値は現在の登録データから自動計算されるため、編集・削除によって変動します。")}
 </div>`;
}
function goalsView(g,t,c,state){
 const year=state.goalYear||yearNow(),years=yearOptions(t.items,g.manualEntries,state.goals,yearNow(),true),record=state.goals?.[year],draft=state.goalDrafts?.[year],targets=draft?.targets||record?.targets||{},report=c.report(year),progress=goalProgress(record?.targets,report);
 return `<div class="collection-stack">${panel("年間旅行目標",yearSelect("collection-goal-year","目標年",years,year)+ (state.goalError?note("目標保存のエラー："+state.goalError):"")+ (progress.length?`<div class="section-head"><strong>${progress.filter(m=>m.achieved).length} / ${progress.length} 達成</strong>${pill(year+"年")}</div><div class="meters">${progress.map(m=>meter(m.label,m.actual,m.target,m.unit)).join("")}</div>`:empty("この年の目標は設定されていません。"))+note("目標の達成状況は保存済みの旅行・訪問データから自動更新されます。"))}
 ${panel("目標を設定・編集",`<form id="collection-goals-form" class="collection-goal-form"><p class="muted small">目標にする項目だけ数値を入力し、不要な項目は空欄にしてください。</p><div class="collection-goal-grid">${goalMetrics.map(m=>`<label class="trip-field"><span>${esc(m.label)}（${esc(m.unit)}）</span><input type="number" data-goal-metric="${m.id}" inputmode="numeric" min="1" max="${m.max}" step="1" value="${esc(targets[m.id]??"")}" placeholder="未設定"></label>`).join("")}</div><div class="button-row"><button class="button primary" type="submit">${icon("check",17)} 目標を保存</button>${btn("保存済みに戻す","collection-goal-discard","reset")}${record&&Object.keys(record.targets).length?btn("この年の目標を削除","collection-goal-delete","close"):""}</div><p id="collection-goal-status" class="muted small" role="status">${draft?"未保存の変更があります。":""}</p></form>`)}
 ${note("初訪問目標は年が確認できる記録上の初訪問だけを集計します。")}
 </div>`;
}
function recapView(g,t,c,state){
 const year=state.recapYear||yearNow(),years=yearOptions(t.items,g.manualEntries,state.goals),d=c.report(year);
 const photos=d.memories.filter(x=>x.photos.length).length,longest=[...d.memories].filter(x=>tripDays(x)!==null).sort((a,b)=>tripDays(b)-tripDays(a))[0];
 const high=[...d.memories].filter(x=>x.rating>0).sort((a,b)=>b.rating-a.rating||b.start.localeCompare(a.start))[0];
 const highlight=(label,x,v)=>x?`<button type="button" class="collection-highlight" data-action="trip-detail:${esc(x.id)}"><span class="muted small">${esc(label)}</span><strong>${esc(x.title)}</strong><span>${esc(v)} ${icon("chevron",15)}</span></button>`:"";
 return `<div class="collection-stack">${panel("振り返る年",yearSelect("collection-recap-year","年",years,year))}
 <section class="panel collection-recap-hero"><span class="muted">TRAVEL RECAP</span><h2>${year}年の旅</h2><div class="collection-recap-number">${fmt(d.trips)}<small> 回の旅行</small></div><p>${fmt(d.counts.countries)} カ国 · ${fmt(d.counts.prefectures)} 都道府県 · ${fmt(d.days)} 日間（日数判明分）</p>${d.trips?note("国内 "+d.domestic+"回 · 海外 "+d.overseas+"回"+(d.unknown?" · 地域未登録 "+d.unknown+"回":"")):note("この年に日付を指定した旅行記録はありません。")}</section>
 ${panel("年間の記録",tripNumbers(d))}${costPanel(d)}${panel("月別の旅",monthlyChart(d))}
 ${panel("初めての訪問先（記録上）",`<div class="section-head"><h3>初訪問の国</h3>${pill(d.firstCounts.countries+"カ国")}</div>${recapKeys(g.index,d.first,k=>!k.includes("/")&&g.index.byId.get(k)?.counted)}${d.firstCounts.territories?`<div class="section-head"><h3>初訪問のその他の地域</h3>${pill(d.firstCounts.territories+"地域")}</div>${recapKeys(g.index,d.first,k=>!k.includes("/")&&!g.index.byId.get(k)?.counted)}`:""}<div class="section-head"><h3>初訪問の州・都道府県など</h3>${pill(d.firstCounts.regions+"地域")}</div>${recapKeys(g.index,d.first,k=>k.includes("/"))}${note("過去の年にも訪問："+d.repeatCounts.countries+"カ国・"+d.repeatCounts.regions+"行政区分。年不明の訪問は初訪問の判定から除外。")}`)}
 ${longest||high?panel("旅のハイライト",`<div class="collection-highlights">${highlight("最長の旅行",longest,longest?tripDays(longest)+"日間":"")}${highlight("最高評価の旅行",high,high?"★ "+high.rating:"")}</div>`):""}
 ${panel("思い出・アルバム",`<div class="section-head"><span class="muted small">写真付き旅行 ${photos}件</span>${d.trips?btn(year+"年の旅行一覧","trip-filter-year:"+year,"luggage"):""}</div>${d.memories.length?tripCards(d.memories.slice(0,12),t.urlFor,true):empty("旅行を登録すると代表写真と思い出を振り返れます。")}${d.memories.length>12?note("最近の12件を表示。すべての旅行は年別旅行一覧から確認できます。"):""}`)}
 ${note("開始年で集計。年不明の旅行は年間振り返りの対象外です。写真の枚数は経験値に影響しません。")}
 </div>`;
}
export function collectionContent(sub,g,t){
 const state=g.collectionState||{},fallback=t.error||g.error;
 if(!geoReady(g,t))return panel("記録を確認中",note(fallback||"旅行・地図データを読み込み中…")+(g.error?btn("地図を再読み込み","geo-retry","reset"):t.error?btn("旅行を再読み込み","trip-retry","reset"):""));
 const c=allCollection(g,t);
 return sub==="achievements"?achievementView(c,state):sub==="goals"?goalsView(g,t,c,state):sub==="recap"?recapView(g,t,c,state):statsView(g,t,c,state);
}
