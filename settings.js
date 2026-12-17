// Phase 1: versioned local appearance preferences. No personal travel data in demo fixtures.
export const DESIGN = {
  A: {name:"ダークモダン", description:"深いネイビー・光のある地球儀", accent:"#55d6a0", background:"#101b29"},
  B: {name:"シンプル", description:"白とライトグレー・すっきりした余白", accent:"#16845d", background:"#f5f6f8"},
  C: {name:"旅行雑誌・パスポート", description:"紙の質感・落ち着いた色・旅の手帳", accent:"#52785c", background:"#f3ecdd"}
};
export const DEFAULTS = {
  schemaVersion:1, design:"A",
  accents:{A:"#55d6a0", B:"#16845d", C:"#52785c"},
  mapColors:{visited:"#26a875",wish:"#d5a52b",plan:"#3484d9"},
  mapStyle:"collection", mapShade:"single", autoRotate:false,
  animations:true, showCollection:true, demo:false, nickname:""
};
export const clone = value => JSON.parse(JSON.stringify(value));
const hex = (v,f) => typeof v==="string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : f;
const choice=(v,options,f)=>options.includes(v)?v:f;
const bool=(v,f)=>typeof v==="boolean"?v:f;
export function normalizeSettings(input={}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) input={};
  const d=clone(DEFAULTS);
  d.design=choice(input.design,Object.keys(DESIGN),d.design);
  for(const k of Object.keys(d.accents)) d.accents[k]=hex(input.accents?.[k],d.accents[k]);
  for(const k of Object.keys(d.mapColors)) d.mapColors[k]=hex(input.mapColors?.[k],d.mapColors[k]);
  d.mapStyle=choice(input.mapStyle,["collection","real"],d.mapStyle);
  d.mapShade=choice(input.mapShade,["single","count"],d.mapShade);
  for(const k of ["autoRotate","animations","showCollection","demo"]) d[k]=bool(input[k],d[k]);
  d.nickname=typeof input.nickname==="string"?input.nickname.slice(0,40):"";
  return d;
}
export function validateImport(data) {
  if (!data || data.app !== "tabinokiroku" || data.kind !== "settings" ||
      data.schemaVersion !== 1 || data.settings?.schemaVersion!==1 ||
      !Object.keys(DESIGN).includes(data.settings?.design)) throw new Error("このバージョンの設定バックアップではありません。");
  return normalizeSettings(data.settings);
}
export const exportSettings = settings => ({app:"tabinokiroku",kind:"settings",schemaVersion:1,exportedAt:new Date().toISOString(),settings:clone(settings)});
