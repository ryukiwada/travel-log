import {icon,escapeHTML as esc} from "./icons.js";
import {pickerResults} from "./trip-ui.js";
import {types,transports,localToday} from "./trips-model.js";
import {priorities,planStatuses,reservationTypes,reservationStatuses,budgetCategories,checklistCategories,liveEntries,effectiveStatus,convertedTrip,wishStatus,linkedPlan,countdown,daysUntil,dateRange,sortedItinerary,budgetSummary,filteredEntries,planningFor,safeUrl} from "./planning-model.js";
const btn=(label,action,ic="",cls="")=>`<button type="button" class="button ${cls}" data-action="${esc(action)}">${ic?icon(ic,17):""}${esc(label)}</button>`;
const panel=(heading,body,extra="")=>`<section class="panel trip-panel ${extra}"><h2>${esc(heading)}</h2>${body}</section>`;
const title=(h,p="",extra="")=>`<div class="page-title trip-page-title"><div><h1>${esc(h)}</h1>${p?`<p>${esc(p)}</p>`:""}</div>${extra}</div>`;
const chip=(s,cls="")=>`<span class="trip-chip ${cls}">${esc(s)}</span>`;
const money=v=>v===null||v===undefined?"未設定":"¥"+v.toLocaleString("ja-JP");
const placeLabel=p=>p.id.includes("/")&&p.countryName&&p.countryName!==p.name?p.countryName+" · "+p.name:p.name;
const placesText=x=>x.places.map(placeLabel).join("、")||"地域未設定";
const safeLink=(url,label)=>safeUrl(url)?`<a class="text-button plan-url" href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:"";
const attr=(field,row)=>row?`data-pl-row="${row[0]}" data-pl-id="${esc(row[1])}" data-pl-key="${field}"`:`data-pl-field="${field}"`;
function field(l,k,v,o={},row=null){return `<label class="trip-field"><span>${esc(l)}${o.required?' <b class="trip-required">必須</b>':""}</span><input ${attr(k,row)} type="${o.type||"text"}" value="${esc(v??"")}" ${o.maxlength?`maxlength="${o.maxlength}"`:""} ${o.type==="number"?'min="0" max="1000000000" step="1" inputmode="numeric"':""} ${o.required?"required":""} ${o.placeholder?`placeholder="${esc(o.placeholder)}"`:""}></label>`;}
const area=(l,k,v,row=null,max=20000)=>`<label class="trip-field"><span>${esc(l)}</span><textarea ${attr(k,row)} rows="3" maxlength="${max}">${esc(v)}</textarea></label>`;
const select=(l,k,v,opts,row=null)=>`<label class="trip-field"><span>${esc(l)}</span><select ${attr(k,row)}>${opts.map(x=>{const [a,b]=Array.isArray(x)?x:[x,x];return `<option value="${esc(a)}" ${a===v?"selected":""}>${esc(b)}</option>`;}).join("")}</select></label>`;
const grid=(...f)=>`<div class="trip-field-grid">${f.join("")}</div>`;
const pairs=a=>`<dl class="plan-pairs">${a.filter(([,v])=>v!==""&&v!==null&&v!==undefined).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const note=v=>v?`<p class="trip-body-text plan-note">${esc(v)}</p>`:"";
const noItems=t=>`<p class="muted small">${esc(t)}</p>`;
export const planPickerResults=(index,state)=>pickerResults(index,state).replaceAll('data-action="trip-','data-action="planning-');
function picker(d,s,index){return `<div class="trip-place-chips">${d.places.map(p=>`<button class="trip-chip" type="button" data-action="planning-remove-place:${esc(p.id)}">${esc(placeLabel(p))} ×</button>`).join("")}</div><div class="trip-picker"><label class="trip-field"><span>国・州・都道府県（複数選択可）</span><input type="search" id="planning-place-search" value="${esc(s.pickerQuery)}" placeholder="例：ハワイ、沖縄" autocomplete="off"></label>${btn(s.pickerOpen?"候補を閉じる":"国・地域一覧","planning-picker","map")}<div class="trip-picker-results" id="planning-picker-results" ${s.pickerOpen?"":"hidden"}>${s.pickerOpen?planPickerResults(index,s):""}</div></div><p class="small muted">地域を選ぶと地球儀にも反映されます。スポット名のみの登録もできます。</p>`;}
const mapLinks=x=>x.places.length?`<div class="trip-place-chips">${x.places.map(p=>btn(placeLabel(p),"planning-map:"+p.id,"map")).join("")}</div>`:noItems("地図の地域は未設定です。");
function statusBadge(x,state,trips){
 const status=x.kind==="wish"?wishStatus(x,state.items,trips):effectiveStatus(x,trips);
 const labels={active:x.kind==="wish"?"行きたい":"計画中",planned:"予定化済み",completed:"旅行完了",postponed:"延期",cancelled:"中止"};
 return chip(labels[status]||status,"plan-status plan-"+(x.kind==="wish"&&status==="active"?"wish":status));
}
function card(x,state,trips,compact=false){
 const status=x.kind==="plan"?effectiveStatus(x,trips):wishStatus(x,state.items,trips);
 return `<button type="button" class="plan-card ${compact?"compact":""}" data-action="planning-detail:${esc(x.id)}"><span class="plan-card-icon ${x.kind}">${icon(x.kind==="wish"?"bookmark":"calendar",24)}</span><span class="plan-card-content"><strong>${esc(x.title)}</strong><small>${esc(placesText(x))}</small><small>${esc(x.kind==="wish"?(x.timing||x.spot||"希望時期未定"):dateRange(x))}</small>${x.kind==="plan"&&status==="active"?`<span class="plan-countdown">${esc(countdown(x))}</span>`:""}</span><span class="plan-card-tail">${statusBadge(x,state,trips)}${x.kind==="wish"?chip("優先度 "+priorities.find(a=>a[0]===x.priority)[1]):""}${icon("chevron",16)}</span></button>`;
}
export function planningListResults(s,trips,kind){
 const list=filteredEntries(s.items,kind,s.filters[kind],trips);
 return `<div class="section-head plan-list-head"><strong>${list.length} 件</strong></div>${list.length?`<div class="plan-cards">${list.map(x=>card(x,s,trips)).join("")}</div>`:noItems("一致する登録はありません。")}`;
}
function listView(kind,s,trips){
 const wish=kind==="wish",label=wish?"行きたい場所":"旅行予定",items=liveEntries(s.items).filter(x=>x.kind===kind),f=s.filters[kind];
 return `<section class="panel trip-panel"><div class="section-head"><h2>${label}</h2>${btn("登録","planning-new:"+kind,"plus","primary")}</div>${s.draft&&s.dirty&&s.draft.kind===kind?`<div class="trip-draft-banner"><span>未保存の編集があります。</span>${btn("編集を再開","planning-resume")}</div>`:""}${s.loading?noItems("読み込み中…"):s.error?`<p class="trip-error">${esc(s.error)}</p>${btn("再読み込み","planning-retry")}`:items.length?`<div class="plan-filters"><input type="search" id="planning-query" placeholder="名前・地域などで検索" aria-label="検索" value="${esc(f.query)}"><select id="planning-status-filter" aria-label="状態で絞り込み">${[["all","すべて"],...(wish?[["active","行きたい"],["planned","予定化済み"],["completed","完了"]]:[...planStatuses,["completed","完了"]])].map(([v,l])=>`<option value="${v}" ${f.status===v?"selected":""}>${l}</option>`).join("")}</select></div><div id="planning-list-results">${planningListResults(s,trips,kind)}</div>`:`<div class="empty"><div class="empty-icon">${icon(wish?"bookmark":"calendar",30)}</div><h3>${wish?"行きたい場所を集めよう":"次の旅を計画しよう"}</h3><p>${wish?"いつか訪れたい地域やスポットを保存。":"日程・予約・予算・準備をひとつに。"}</p>${btn(label+"を登録","planning-new:"+kind,"plus","primary")}</div>`}</section>`;
}
const rowTitles={itinerary:"予定",reservations:"予約",budgetItems:"内訳",checklist:"項目"};
function rowEditor(k,r,i){
 const row=[k,r.id],f=(l,n,o={})=>field(l,n,r[n],o,row),sel=(l,n,a)=>select(l,n,r[n],a,row);
 let body="";
 if(k==="itinerary")body=grid(f("日付","date",{type:"date"}),f("時刻","time",{type:"time"}))+f("内容","title",{required:true,maxlength:200,placeholder:"例：ホテルにチェックイン"})+f("場所","place",{maxlength:300})+area("メモ","notes",r.notes,row,4000);
 if(k==="reservations")body=grid(sel("種類","category",reservationTypes),sel("状態","status",reservationStatuses))+f("予約名","title",{required:true,maxlength:200})+grid(f("利用日","date",{type:"date"}),f("時刻","time",{type:"time"}))+grid(f("予約先・連絡先","provider",{maxlength:300}),f("予約番号","code",{maxlength:300}))+f("金額（円）","amount",{type:"number"})+f("予約URL","url",{type:"url"})+area("メモ","notes",r.notes,row,4000);
 if(k==="budgetItems")body=grid(sel("分類","category",budgetCategories),f("内訳名","title",{required:true,maxlength:200}))+f("金額（円）","amount",{type:"number",required:true});
 if(k==="checklist")body=grid(sel("分類","category",checklistCategories),f("項目名","title",{required:true,maxlength:200}))+ `<label class="plan-check-label"><input type="checkbox" ${attr("done",row)} ${r.done?"checked":""}> 完了</label>`;
 return `<div class="trip-note-editor"><div class="trip-note-editor-head"><strong>${rowTitles[k]} ${i+1}</strong>${btn("削除","planning-remove-row:"+k+":"+r.id,"close")}</div>${body}</div>`;
}
function rowSection(k,d,label,lead=""){return panel(label,`${lead?noItems(lead):""}<div class="plan-editor-rows">${d[k].map((r,i)=>rowEditor(k,r,i)).join("")}</div>${btn(rowTitles[k]+"を追加","planning-add-row:"+k,"plus")}${k==="checklist"?btn("定番の準備を追加","planning-check-template","check"):""}`);}
function editor(s,index){
 const d=s.draft;if(!d)return noItems("読み込み中…");const wish=d.kind==="wish";
 return title((d.revision?"編集":"新規登録")+" · "+(wish?"行きたい場所":"旅行予定"),"保存するまで地図や登録データには反映されません。",btn("戻る","planning-cancel"))+
 `<form id="planning-form">${panel("基本情報",field(wish?"場所・旅行の名前":"旅行名","title",d.title,{required:true,maxlength:160,placeholder:wish?"例：ハワイ・ワイキキ":"例：沖縄3日間"})+picker(d,s,index)+(wish?field("スポット名（任意）","spot",d.spot,{maxlength:300})+grid(select("優先度","priority",d.priority,priorities),field("希望時期","timing",d.timing,{maxlength:160,placeholder:"例：来年の夏"}))+area("行きたい理由","reason",d.reason,null,2000)+field("参考URL","url",d.url,{type:"url"})+field("希望予算（円）","budget",d.budget,{type:"number"}) :grid(field("出発日（任意）","start",d.start,{type:"date"}),field("帰着日（任意）","end",d.end,{type:"date"}))+grid(select("旅行の種類","type",d.type,types),select("状態","status",d.status,planStatuses))+grid(field("同行者","companions",d.companions,{maxlength:300}),field("目的","purpose",d.purpose,{maxlength:300}))+ `<div class="trip-field"><span>交通手段</span><div class="plan-transport">${transports.map(v=>`<label class="plan-check-label"><input type="checkbox" data-pl-transport="${esc(v)}" ${d.transports.includes(v)?"checked":""}>${esc(v)}</label>`).join("")}</div></div>`+field("宿泊先","lodging",d.lodging,{maxlength:500}))+area("メモ","notes",d.notes))}
 ${wish?"":rowSection("itinerary",d,"日別スケジュール","日付・時刻未定でも登録できます。日付順に表示します。")+rowSection("reservations",d,"予約情報","予約番号などは端末内に保存します。")+panel("予算",field("合計予算（円）","budget",d.budget,{type:"number"})+noItems("内訳は計画上の費用。予約金額は別集計です。")+d.budgetItems.map((r,i)=>rowEditor("budgetItems",r,i)).join("")+btn("内訳を追加","planning-add-row:budgetItems","plus"))+rowSection("checklist",d,"準備チェックリスト")}
 <div class="trip-savebar"><p>${s.dirty?"未保存の変更があります。":"入力内容を確認して保存してください。"}</p><button type="submit" class="button primary" ${s.busy||s.loading||s.error?"disabled":""}>${icon("check",18)}${s.busy?"保存中…":"保存する"}</button></div></form>`;
}
function itineraryView(p){
 if(!p.itinerary.length)return noItems("スケジュールは未登録です。");
 const groups=new Map();for(const r of sortedItinerary(p.itinerary)){const k=r.date||"日付未定";if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 return [...groups].map(([d,rows])=>`<div class="plan-day"><h3>${esc(d)}${p.start&&daysUntil(d,p.start)!==null&&daysUntil(d,p.start)>=0?` <span class="muted small">${daysUntil(d,p.start)+1}日目</span>`:""}</h3>${rows.map(r=>`<div class="plan-agenda"><div class="plan-time">${esc(r.time||"時刻未定")}</div><div><strong>${esc(r.title)}</strong>${r.place?`<p class="muted small">${esc(r.place)}</p>`:""}${note(r.notes)}</div></div>`).join("")}</div>`).join("");
}
function reservationsView(p){return p.reservations.length?p.reservations.map(r=>`<div class="plan-detail-row"><div class="section-head"><strong>${esc(r.title)}</strong>${chip(r.status,r.status==="予約済"?"plan-status plan-active":"")}</div>${pairs([["種類",r.category],["利用日時",[r.date,r.time].filter(Boolean).join(" ")],["予約先",r.provider],["予約番号",r.code],["金額",r.amount===null?"":money(r.amount)]])}${safeLink(r.url,"予約ページ")}${note(r.notes)}</div>`).join(""):noItems("予約は未登録です。");}
function budgetView(p){const b=budgetSummary(p);return `<div class="plan-money-grid"><div><small>合計予算</small><strong>${money(p.budget)}</strong></div><div><small>内訳合計</small><strong>${money(b.allocated)}</strong></div><div><small>${b.remaining!==null&&b.remaining<0?"予算超過":"残り予算"}</small><strong class="${b.remaining<0?"plan-over":""}">${money(b.remaining===null?null:Math.abs(b.remaining))}</strong></div></div>${p.budgetItems.length?`<div class="plan-budget-list">${p.budgetItems.map(r=>`<div><span><small>${esc(r.category)}</small>${esc(r.title)}</span><strong>${money(r.amount)}</strong></div>`).join("")}</div>`:""}${pairs([["予約済み金額（別集計）",money(b.booked)]])}<p class="muted small">予約済み金額は内訳合計には加算しません。</p>`;}
function checklistView(p,s,completed){
 const done=p.checklist.filter(r=>r.done).length;
 return p.checklist.length?`<div class="section-head"><strong>${done} / ${p.checklist.length} 完了</strong><span class="muted">${Math.round(done/p.checklist.length*100)}%</span></div><div class="track"><i style="width:${done/p.checklist.length*100}%"></i></div><div class="plan-checklist">${checklistCategories.map(cat=>{const rows=p.checklist.filter(r=>r.category===cat);return rows.length?`<h3>${esc(cat)}</h3>`+rows.map(r=>`<label class="plan-check-item ${r.done?"done":""}"><input type="checkbox" data-pl-check="${esc(r.id)}" ${r.done?"checked":""} ${s.busy||completed?"disabled":""}><span>${esc(r.title)}</span></label>`).join(""):"";}).join("")}</div>`:noItems("準備・持ち物は未登録です。");
}
function detail(x,s,trips){
 const wish=x.kind==="wish",status=wish?wishStatus(x,s.items,trips):effectiveStatus(x,trips),linked=wish?linkedPlan(x,s.items,trips):null,converted=wish?null:convertedTrip(x,trips),completed=!!converted;
 return title(x.title,wish?"行きたい場所":dateRange(x),btn("一覧へ","planning-list:"+x.kind))+
 panel("概要",`<div class="section-head">${statusBadge(x,s,trips)}${!wish&&status==="active"?`<strong class="plan-countdown">${esc(countdown(x))}</strong>`:""}</div>${mapLinks(x)}${wish?pairs([["スポット",x.spot],["優先度",priorities.find(a=>a[0]===x.priority)[1]],["希望時期",x.timing],["希望予算",money(x.budget)]])+note(x.reason)+safeLink(x.url,"参考ページ"):pairs([["日程",dateRange(x)],["旅行の種類",x.type],["同行者",x.companions],["目的",x.purpose],["交通手段",x.transports.join("、")],["宿泊先",x.lodging]])}${note(x.notes)}`)+
 (wish?"":panel("日別スケジュール",itineraryView(x))+panel("予約情報",reservationsView(x))+panel("予算",budgetView(x))+panel("準備チェックリスト",checklistView(x,s,completed)))+
 panel("管理",`${wish?(linked?btn("関連する旅行予定を見る","planning-detail:"+linked.id,"calendar","primary"):btn("旅行予定にする","planning-to-plan:"+x.id,"calendar","primary")):completed?(converted.deletedAt?noItems("移行した旅行記録は削除済みです。重複移行は行いません。"):btn("旅行記録を見る","planning-view-trip:"+converted.id,"luggage","primary")):status==="cancelled"?noItems("中止済みです。編集から計画中に戻せます。"):btn("旅行記録へ移行","planning-to-trip:"+x.id,"luggage","primary")}${!wish&&!completed&&status!=="cancelled"?noItems("移行先で実際の日程・訪問先を確認して保存すると完了になります。予定は履歴として残ります。"):""}<div class="button-row">${!completed?btn("編集","planning-edit:"+x.id,"edit"):""}${!wish&&!completed&&status==="active"?btn("延期","planning-state:"+x.id+":postponed"):!wish&&!completed&&status!=="active"?btn("計画中に戻す","planning-state:"+x.id+":active"):""}${!wish&&!completed&&status!=="cancelled"?btn("中止","planning-state:"+x.id+":cancelled"):""}${btn("削除","planning-delete:"+x.id,"close","plan-delete")}</div>`);
}
export function planningContent(kind,s,index,trips){
 if(!s)return noItems("旅行計画を読み込み中…");
 if(s.route==="list")return listView(kind,s,trips);
 if(s.loading)return noItems("旅行計画を読み込み中…");
 if(s.error)return `<p class="trip-error">${esc(s.error)}</p>${btn("再読み込み","planning-retry")}`;
 if(s.route==="new"||s.route==="edit")return editor(s,index);
 const x=liveEntries(s.items).find(x=>x.id===s.id&&x.kind===kind);
 return x?`<div class="planning-detail">${detail(x,s,trips)}</div>`:panel("登録が見つかりません",btn("一覧へ","planning-list:"+kind));
}
export function planningHome(s,trips){
 if(!s||s.loading)return noItems("旅行予定を読み込み中…");
 if(s.error)return noItems(s.error);
 const plans=liveEntries(s.items).filter(p=>p.kind==="plan"&&effectiveStatus(p,trips)==="active").sort((a,b)=>{const today=localToday(),rank=p=>!p.start?1:(p.end||p.start)<today?2:0;return rank(a)-rank(b)||(rank(a)===2?b.start.localeCompare(a.start):(a.start||"9999").localeCompare(b.start||"9999"));});
 return plans.length?`<div class="plan-cards">${plans.slice(0,3).map(x=>card(x,s,trips,true)).join("")}</div>${btn("旅行予定一覧","planning-list:plan","calendar")}`:`<div class="empty"><div class="empty-icon">${icon("calendar",30)}</div><h3>次の行き先はどこへ？</h3><p>日程や準備をまとめて、次の旅へ。</p>${btn("旅行予定を登録","planning-new:plan","plus","primary")}</div>`;
}
export function linkedPlanningList(s,trips,key){if(!s)return "";const list=planningFor(s.items,key).filter(p=>p.kind==="plan"?effectiveStatus(p,trips)!=="completed"&&effectiveStatus(p,trips)!=="cancelled":wishStatus(p,s.items,trips)!=="completed");
 return list.length?`<div class="geo-linked-trips"><h3>関連する行きたい場所・旅行予定</h3><div class="plan-cards">${list.map(x=>card(x,s,trips,true)).join("")}</div></div>`:"";
}
