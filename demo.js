// Fictional samples; never persisted as actual trip or visit records.
export const DEMO=Object.freeze({
 countries:3, prefectures:12, trips:18, days:45, nights:27,
 memories:[{title:"沖縄の海を巡る旅",date:"2026.10.22 – 10.24",region:"沖縄県",style:"coast"},{title:"冬の街を歩く",date:"2025.12.03 – 12.06",region:"東京都・神奈川県",style:"city"}],
 plans:[{title:"北海道のドライブ",date:"日程未定",region:"北海道",style:"coast"}],
 wishes:[{title:"スイスの山を訪ねる",date:"いつか行きたい",region:"スイス",style:"mountain"}]
});
export function stats(demo){return demo?DEMO:{countries:0,prefectures:0,trips:0,days:0,nights:0,memories:[],plans:[],wishes:[]};}
