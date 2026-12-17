import {icon,escapeHTML as esc} from "./icons.js";
import {precisionOptions,types,transports,tripDateLabel,tripDays,tripNights,localToday,liveTrips,sortTrips,filterTrips,timelineGroups,tripsFor} from "./trips-model.js";
const btn=(label,action,ic="",cls="")=>`<button type="button" class="button ${cls}" data-action="${esc(action)}">${ic?icon(ic,17):""}${esc(label)}</button>`;
const title=(h,p="",extra="")=>`<div class="page-title trip-page-title"><div><h1>${esc(h)}</h1>${p?`<p>${esc(p)}</p>`:""}</div>${extra}</div>`;
const panel=(heading,body,extra="")=>`<section class="panel trip-panel ${extra}"><h2>${esc(heading)}</h2>${body}</section>`;
const chip=(s,cls="")=>`<span class="trip-chip ${cls}">${esc(s)}</span>`;
const photoImg=(p,src,alt="",thumb=true)=>p?`<img src="${esc(src(p,thumb))}" alt="${esc(alt||p.caption||p.name)}" loading="lazy" decoding="async">`:`<div class="trip-no-photo">${icon("image",30)}<span>写真なし</span></div>`;
const field=(label,name,value,opts={})=>`<label class="trip-field"><span>${esc(label)}${opts.required?' <b class="trip-required">必須</b>':""}</span><input data-trip-field="${name}" type="${opts.type||"text"}" value="${esc(value??"")}" ${opts.maxlength?`maxlength="${opts.maxlength}"`:""} ${opts.max!==undefined?`max="${esc(opts.max)}"`:""} ${opts.min!==undefined?`min="${opts.min}"`:""} ${opts.step?`step="${opts.step}"`:""} ${opts.placeholder?`placeholder="${esc(opts.placeholder)}"`:""} ${opts.required?"required":""}></label>`;
const area=(label,name,value,max=10000,placeholder="")=>`<label class="trip-field"><span>${esc(label)}</span><textarea data-trip-field="${name}" maxlength="${max}" rows="4" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
const select=(label,name,value,opts)=>`<label class="trip-field"><span>${esc(label)}</span><select data-trip-field="${name}">${opts.map(x=>{const [v,l]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}" ${v===value?"selected":""}>${esc(l)}</option>`;}).join("")}</select></label>`;
const placeLabel=p=>p.id.includes("/")&&p.countryName&&p.countryName!==p.name?p.countryName+" · "+p.name:p.name;
const costLabel=v=>v===null||v===undefined?"未入力":"¥"+v.toLocaleString("ja-JP");
const dateLabel=v=>v?v.replaceAll("-","."):"日付未設定";
const cover=t=>t.photos.find(p=>p.id===t.coverId)||t.photos[0];
export const placeFromHit=(country,region)=>({id:region?country.id+"/"+region.id:country.id,name:region?region.name:country.name,countryName:country.name});
function pathSelect(index,country,query,selected){
 if(!index)return '<p class="muted">地図データを読み込み中です。読み込み完了後に選択できます。</p>';
 let hits=[];
 if(country&&index.byId.has(country)){
  const c=index.byId.get(country),q=query.trim().normalize("NFKC").toLowerCase();
  hits=[{country:c,region:null},...c.regions.filter(r=>!q||[r.name,r.en,r.local,r.iso,...r.aliases].join(" ").normalize("NFKC").toLowerCase().includes(q)).map(r=>({country:c,region:r}))];
 }else if(query.trim())hits=index.search(query,35);
 else hits=[...index.countries].sort((a,b)=>{const p=x=>x.id==="JPN"?0:x.id==="USA"?1:2;return p(a)-p(b)||a.name.localeCompare(b.name,"ja");}).map(c=>({country:c,region:null}));
 return (country?`<div class="trip-picker-heading">${btn("‹ 国・地域一覧","trip-country-back")}<strong>${esc(index.byId.get(country)?.name||"")}</strong></div>`:"")+
  (hits.length?hits.map(({country:c,region:r})=>{
   const p=placeFromHit(c,r),checked=selected.some(x=>x.id===p.id);
   return `<div class="trip-picker-row"><div><strong>${esc(r?r.name:c.name)}</strong><small>${esc(r?c.name+" · "+r.en:c.en+(c.regions.length?` · ${c.regions.length} 地域`:""))}</small></div><div class="trip-picker-actions">${!r&&c.regions.length&&country!==c.id?`<button type="button" class="text-button" data-action="trip-country:${esc(c.id)}">地域一覧 ›</button>`:""}<button type="button" class="button ${checked?"trip-selected":"primary"}" data-action="trip-place:${esc(p.id)}" ${checked?"disabled":""}>${icon(checked?"check":"plus",15)} ${checked?"選択済み":!r&&c.regions.length?"国のみ":"追加"}</button></div></div>`;
  }).join(""):'<p class="geo-empty">一致する国・地域がありません。</p>');
}
export function pickerResults(index,state){return pathSelect(index,state.pickerCountry,state.pickerQuery,state.draft.places);}
export function tripCards(items,urlFor,compact=false){
 if(!items.length)return '<div class="empty"><div class="empty-icon">'+icon("luggage",30)+'</div><h3>まだ旅行記録がありません</h3><p>訪れた地域と旅の思い出を残しましょう。</p>'+btn("旅行を登録","trip-new","plus","primary")+'</div>';
 return `<div class="trip-card-grid ${compact?"compact":""}">${items.map(t=>`<button class="trip-card" type="button" data-action="trip-detail:${esc(t.id)}"><div class="trip-card-media">${photoImg(cover(t),urlFor,"旅行の代表写真")}${t.photos.length?`<span class="trip-photo-count">${icon("image",13)} ${t.photos.length}</span>`:""}</div><div class="trip-card-copy"><span class="trip-date">${esc(tripDateLabel(t))}${tripDays(t)!==null?" · "+tripDays(t)+"日間":""}</span><h3>${esc(t.title)}</h3><p>${t.places.length?esc(t.places.map(placeLabel).join("、")):"訪問地域未登録"}</p><div class="trip-card-bottom"><span>${esc(t.type)}${t.rating?" · ★ "+t.rating:""}</span>${icon("chevron",17)}</div></div></button>`).join("")}</div>`;
}
export function tripList(state,index){
 if(state.loading)return '<div class="panel"><p class="muted">旅行データを読み込み中…</p></div>';
 if(state.error)return `<div class="panel"><p class="trip-error">${esc(state.error)}</p>${btn("再読み込み","trip-retry","reset")}</div>`;
 const all=liveTrips(state.items),f=state.filters;
 const years=[...new Set(all.map(t=>t.start?.slice(0,4)).filter(Boolean))].sort((a,b)=>b.localeCompare(a)),tags=[...new Set(all.flatMap(t=>t.tags))].sort((a,b)=>a.localeCompare(b,"ja"));
 const opt=(val,label,current)=>`<option value="${esc(val)}" ${current===val?"selected":""}>${esc(label)}</option>`;
 const place=index?.regionById.get(f.place)?.name||index?.byId.get(f.place)?.name||f.place;
 return `<section class="panel trip-list-panel"><div class="section-head"><div><h2>思い出</h2><p class="muted">${all.length} 件の旅行記録</p></div>${btn("旅行を登録","trip-new","plus","primary")}</div>
 <div class="trip-filters"><label class="trip-field trip-search-field"><span>旅行を検索</span><input type="search" id="trip-query" placeholder="旅行名・地域・タグなど" value="${esc(f.query)}"></label><label class="trip-field"><span>年</span><select id="trip-year">${opt("","すべて",f.year)}${years.map(y=>opt(y,y+"年",f.year)).join("")}${opt("unknown","日付不明",f.year)}</select></label><label class="trip-field"><span>タグ</span><select id="trip-tag">${opt("","すべて",f.tag)}${tags.map(x=>opt(x,x,f.tag)).join("")}</select></label><label class="trip-field"><span>並び順</span><select id="trip-sort">${opt("recent","新しい旅行順",f.order)}${opt("oldest","古い旅行順",f.order)}${opt("updated","更新順",f.order)}</select></label></div>
 ${f.place?`<div class="trip-filter-place">${chip(place+"の旅行","accent")}${btn("解除","trip-clear-place","close")}</div>`:""}
 <div id="trip-list-results">${tripListResults(state)}</div>
 </section>`;
}
export function tripListResults(state){
 const all=liveTrips(state.items),filtered=filterTrips(all,state.filters);
 if(all.length&&!filtered.length)return '<p class="geo-empty">条件に一致する旅行がありません。</p>';
 return `<p class="muted trip-results-count">${filtered.length} 件を表示</p>`+tripCards(filtered,state.urlFor);
}
const timelineEditor=(t)=>t.timeline.length?t.timeline.map(n=>`<div class="trip-note-editor"><div class="trip-note-editor-head"><strong>思い出</strong>${btn("削除","trip-remove-note:"+n.id,"close")}</div><div class="trip-field-grid"><label class="trip-field"><span>日付（任意）</span><input type="date" data-note-id="${esc(n.id)}" data-note-field="date" value="${esc(n.date)}"></label><label class="trip-field"><span>見出し</span><input data-note-id="${esc(n.id)}" data-note-field="title" maxlength="200" value="${esc(n.title)}" placeholder="観光・食事など"></label></div><label class="trip-field"><span>内容</span><textarea data-note-id="${esc(n.id)}" data-note-field="body" maxlength="10000" rows="3" placeholder="その日の思い出">${esc(n.body)}</textarea></label></div>`).join(""):'<p class="muted">日別の思い出を追加できます。日付未定でも大丈夫です。</p>';
function photoEditor(t,state){
 return `<div class="trip-photo-upload"><input type="file" id="trip-photos-file" accept="image/*" multiple hidden><button type="button" class="button primary" data-action="trip-pick-photos" ${state.busy?"disabled":""}>${icon("image",18)} 写真を選択</button><span class="muted">${t.photos.length} 枚 · ${(t.photos.reduce((a,p)=>a+p.blob.size+p.thumb.size,0)/1000000).toFixed(2)} MB</span></div>
 <p class="muted trip-hint">5〜20枚程度がおすすめ。長辺1600px以下・1枚約300KBを目安に圧縮します。JPEGなど端末で開ける画像に対応。原本はiCloudで管理してください。</p>
 ${state.photoMessage?`<p class="trip-notice" role="status">${esc(state.photoMessage)}</p>`:""}
 <div class="trip-photo-edit-grid">${t.photos.map(p=>`<article class="trip-photo-editor"><div class="trip-photo-edit-media"><button type="button" class="trip-photo-open" data-action="trip-photo:${esc(p.id)}" aria-label="写真を拡大">${photoImg(p,state.urlFor)}</button>${t.coverId===p.id?'<span class="trip-photo-badge">代表写真</span>':""}</div><div class="trip-photo-edit-fields"><div class="trip-photo-actions">${btn(t.coverId===p.id?"代表写真":"代表にする","trip-cover:"+p.id,t.coverId===p.id?"check":"image",t.coverId===p.id?"trip-selected":"")}${btn("削除","trip-remove-photo:"+p.id,"close")}</div><label class="trip-field"><span>撮影日（任意）</span><input type="date" data-photo-id="${esc(p.id)}" data-photo-field="date" value="${esc(p.date)}"></label><label class="trip-field"><span>ひとこと</span><input data-photo-id="${esc(p.id)}" data-photo-field="caption" maxlength="1000" value="${esc(p.caption)}" placeholder="写真の思い出"></label></div></article>`).join("")}</div>`;
}
export function tripEditor(state,index){
 const t=state.draft;if(!t)return `<div class="panel"><p class="muted">${esc(state.error||"旅行を読み込み中…")}</p>${state.error?btn("再読み込み","trip-retry","reset"):""}${btn("旅行一覧","trip-list","chevron")}</div>`;
 const today=localToday(),exact=t.precision==="day",month=t.precision==="month",year=t.precision==="year";
 const dayInfo=tripDays(t);
 return `${title(t.revision?"旅行を編集":"旅行を登録","旅行の情報と、残しておきたい思い出をまとめる。",btn("旅行一覧","trip-list","chevron"))}
 <form id="trip-form" class="trip-form">${!t.revision&&t.id.startsWith("plan-")?'<div class="trip-draft-banner"><span>旅行予定からの下書きです。実際の日付・訪問地域・思い出・費用を確認して保存すると旅行完了になります。</span></div>':""}<div class="trip-edit-layout"><div class="trip-edit-column">
 ${panel("旅行情報",`${field("旅行名","title",t.title,{required:true,maxlength:160,placeholder:"例：ハワイ旅行"})}<div class="trip-field-grid">${select("日付の精度","precision",t.precision,precisionOptions)}${select("旅行の種類","type",t.type,types)}</div>
 ${exact?`<div class="trip-field-grid">${field("開始日","start",t.start,{type:"date",required:true,max:today,min:"1900-01-01"})}${field("終了日","end",t.end,{type:"date",max:today,min:"1900-01-01"})}</div><p id="trip-duration" class="muted">${dayInfo===null?"日付を入力してください。":dayInfo+"日間 · "+(dayInfo-1)+"泊（期間からの計算）"}</p>`:month?field("旅行した年月","start",t.start,{type:"month",required:true,max:today.slice(0,7),min:"1900-01"}):year?field("旅行した年","start",t.start,{type:"number",required:true,min:1900,max:today.slice(0,4),step:1}):'<p class="muted">旅行日が不明でも記録できます。日数は集計されません。</p>'}
 ${field("同行者","companions",t.companions,{maxlength:300,placeholder:"一人旅・家族・恋人など"})}${field("目的","purpose",t.purpose,{maxlength:300,placeholder:"観光、記念日、グルメなど"})}`)}
 ${panel("訪問地域",`<p class="muted">ここで選んだ国・地域を保存すると、地球儀に自動反映されます。複数選択可能。</p><div class="trip-places">${t.places.map(p=>`<span class="trip-chip trip-place-chip">${esc(placeLabel(p))}<button type="button" data-action="trip-remove-place:${esc(p.id)}" aria-label="${esc(placeLabel(p))}を外す">${icon("close",15)}</button></span>`).join("")||'<span class="muted">訪問地域未選択</span>'}</div>
 <div class="trip-picker-search"><input id="trip-place-search" type="search" placeholder="国・州・都道府県名で検索" value="${esc(state.pickerQuery)}"><button type="button" class="button" data-action="trip-picker">${state.pickerOpen?"閉じる":"一覧から選ぶ"}</button></div>
 <div id="trip-picker-results" class="trip-picker-results" ${state.pickerOpen?"":"hidden"}>${state.pickerOpen?pickerResults(index,state):""}</div>`)}
 ${panel("交通・宿泊・費用",`<div class="trip-field"><span>交通手段（複数選択）</span><div class="trip-transport">${transports.map(v=>`<label class="trip-check"><input type="checkbox" data-trip-transport="${esc(v)}" ${t.transports.includes(v)?"checked":""}><span>${esc(v)}</span></label>`).join("")}</div></div>
 ${field("宿泊先","lodging",t.lodging,{maxlength:500,placeholder:"ホテル・旅館など"})}<div class="trip-field-grid">${field("旅行費用（合計・円）","cost",t.cost,{type:"number",min:0,max:1000000000,step:1,placeholder:"任意・未入力可"})}${field("宿泊数（任意）","nights",t.nights,{type:"number",min:0,max:100000,step:1,placeholder:"空欄は期間から集計"})}</div>`)}
 </div><div class="trip-edit-column">
 ${panel("感想・評価",`<div class="trip-field"><span>旅行の評価（任意）</span><div class="trip-rating" role="group" aria-label="旅行の評価">${[1,2,3,4,5].map(i=>`<button type="button" data-action="trip-rating:${i}" aria-label="${i}つ星" aria-pressed="${t.rating===i}" class="${i<=t.rating?"rated":""}">★</button>`).join("")}<button class="text-button" type="button" data-action="trip-rating:0">未評価</button></div></div>
 ${area("旅行の感想・メモ","notes",t.notes,20000,"また行きたい場所や楽しかったことなど")}${field("タグ（読点・カンマ区切り）","tagsText",state.tagsText,{maxlength:1000,placeholder:"海, 記念日, グルメ"})}`)}
 ${panel("アルバム",field("iCloudアルバム名（任意）","album",t.album,{maxlength:300,placeholder:"例：2026 ハワイ旅行"})+photoEditor(t,state))}
 ${panel("日別の思い出",timelineEditor(t)+btn("思い出を追加","trip-add-note","plus"))}
 </div></div><div class="trip-savebar"><p class="muted">${state.dirty?"未保存の変更があります。写真も保存ボタンで確定します。":"保存すると旅行記録・地図・集計に反映されます。"}</p><div>${btn("キャンセル","trip-cancel","close")}<button type="submit" class="button primary" ${state.busy||state.loading||state.error?"disabled":""}>${icon("check",18)} ${state.busy?"処理中…":"旅行を保存"}</button></div></div></form>`;
}
const detailFields=t=>[["旅行の種類",t.type],["同行者",t.companions],["目的",t.purpose],["交通手段",t.transports.join("、")],["宿泊先",t.lodging],["iCloudアルバム",t.album]].filter(([,v])=>v);
const photoTile=(p,state)=>`<button class="trip-album-photo" type="button" data-action="trip-photo:${esc(p.id)}">${photoImg(p,state.urlFor)}<span>${esc(p.caption||dateLabel(p.date))}</span></button>`;
export function tripDetail(t,state){
 if(!t)return `<div class="panel"><p>旅行記録が見つかりません。</p>${btn("旅行一覧","trip-list","chevron")}</div>`;
 const groups=timelineGroups(t),days=tripDays(t),nights=tripNights(t);
 return `<button type="button" class="text-button trip-back" data-action="trip-list">‹ 旅行一覧に戻る</button><section class="panel trip-detail-hero ${cover(t)?"with-cover":""}">
 <div class="trip-detail-hero-media">${cover(t)?`<button type="button" data-action="trip-photo:${esc(cover(t).id)}" class="trip-cover-open">${photoImg(cover(t),state.urlFor,"代表写真",false)}</button>`:"<div class='trip-no-photo'>"+icon("luggage",42)+"</div>"}</div><div class="trip-detail-hero-copy"><p class="trip-date">${esc(tripDateLabel(t))}</p><h1>${esc(t.title)}</h1><div class="trip-places">${t.tags.map(x=>chip("#"+x)).join("")}</div><div class="trip-hero-meta">${t.rating?`<span class="trip-stars">${"★".repeat(t.rating)}${"☆".repeat(5-t.rating)}</span>`:""}<span>${esc(t.type)}</span></div><div class="trip-detail-actions">${btn("編集","trip-edit:"+t.id,"settings","primary")}${btn("書き出す","trip-export-one:"+t.id,"download")}</div></div></section>
 <div class="trip-detail-stats"><div class="stat"><span class="stat-label">旅行日数</span><div class="stat-value">${days===null?"—":days+"<small>日</small>"}</div></div><div class="stat"><span class="stat-label">宿泊数</span><div class="stat-value">${nights===null?"—":nights+"<small>泊</small>"}</div></div><div class="stat"><span class="stat-label">旅行費用</span><div class="stat-value trip-money">${esc(costLabel(t.cost))}</div></div><div class="stat"><span class="stat-label">登録写真</span><div class="stat-value">${t.photos.length}<small>枚</small></div></div></div>
 <div class="trip-detail-grid"><div class="trip-edit-column">${panel("訪問地域",t.places.length?`<div class="trip-places">${t.places.map(p=>`<button class="trip-chip trip-place-link" type="button" data-action="trip-map:${esc(p.id)}">${icon("map",15)} ${esc(placeLabel(p))} ›</button>`).join("")}</div>`:'<p class="muted">訪問地域は未登録です。</p>')}
 ${panel("旅の情報",`<dl class="trip-detail-fields">${detailFields(t).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`)}
 ${panel("感想・メモ",t.notes?`<p class="trip-prewrap">${esc(t.notes)}</p>`:'<p class="muted">まだ感想はありません。</p>')}
 </div><div class="trip-edit-column">${panel("アルバム",`${t.album?`<p class="muted">iCloud：${esc(t.album)}（アルバム名の記録）</p>`:""}${t.photos.length?`<div class="trip-album-grid">${t.photos.map(p=>photoTile(p,state)).join("")}</div>`:'<p class="muted">まだ登録した写真はありません。</p>'}`)}
 ${panel("日別の思い出",groups.length?`<div class="trip-timeline">${groups.map(g=>`<article class="trip-timeline-day"><h3><span></span>${esc(dateLabel(g.date))}</h3>${g.notes.map(n=>`<div class="trip-timeline-note">${n.title?`<strong>${esc(n.title)}</strong>`:""}${n.body?`<p class="trip-prewrap">${esc(n.body)}</p>`:""}</div>`).join("")}${g.photos.length?`<div class="trip-album-grid mini">${g.photos.map(p=>photoTile(p,state)).join("")}</div>`:""}</article>`).join("")}</div>`:'<p class="muted">日別メモや写真の撮影日で思い出を整理できます。</p>')}
 </div></div><div class="trip-delete-row">${btn("この旅行を削除","trip-delete:"+t.id,"close","danger-button")}</div>`;
}
export function tripContent(state,index){
 if(state.route==="new"||state.route==="edit")return tripEditor(state,index);
 if(state.route==="detail")return state.loading?'<p class="muted">旅行を読み込み中…</p>':state.error?`<div class="panel"><p class="trip-error">${esc(state.error)}</p>${btn("再読み込み","trip-retry","reset")}</div>`:tripDetail(liveTrips(state.items).find(t=>t.id===state.id),state);
 return tripList(state,index);
}
export function linkedTripList(state,key){
 const items=tripsFor(state.items,key);if(!items.length)return "";
 return `<div class="geo-linked-trips"><div class="section-head"><h3>この地域の旅行記録</h3><span class="pill">${items.length} 件</span></div>${sortTrips(items).slice(0,3).map(t=>`<button type="button" class="geo-linked-trip" data-action="trip-detail:${esc(t.id)}"><div><strong>${esc(t.title)}</strong><small>${esc(tripDateLabel(t))}</small></div>${icon("chevron",16)}</button>`).join("")}${btn("この地域の旅行一覧","trip-filter-place:"+key,"luggage")}</div>`;
}
