import {goalMetrics,yearNow} from "./collection-model.js";
export const GOALS_KEY="tabinokiroku:v1:goals";
const validYear=k=>/^\d{4}$/.test(String(k))&&Number(k)>=1900&&Number(k)<=9999;
export function validateTargets(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("目標の内容が不正です。");
 const targets={};
 for(const m of goalMetrics){const v=raw[m.id];if(v===undefined||v===null||v==="")continue;const n=Number(v);if(!Number.isInteger(n)||n<1||n>m.max)throw Error(m.label+"は1〜"+m.max+"の整数で入力してください。");targets[m.id]=n;}
 return targets;
}
export function normalizeGoalRecords(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("目標バックアップが不正です。");
 const result=Object.create(null);
 for(const [year,v] of Object.entries(raw)){
  if(!validYear(year)||!v||!Number.isSafeInteger(v.revision)||v.revision<1||typeof v.updatedAt!=="string")throw Error("目標の年または更新情報が不正です。");
  result[year]={revision:v.revision,updatedAt:v.updatedAt.slice(0,40),targets:validateTargets(v.targets)};
 }
 return result;
}
export const exportGoals=records=>({app:"tabinokiroku",kind:"goals",schemaVersion:1,exportedAt:new Date().toISOString(),records:normalizeGoalRecords(records)});
export function importGoals(data){
 if(data?.app!=="tabinokiroku"||data.kind!=="goals"||data.schemaVersion!==1)throw Error("旅行目標のバックアップではありません。");
 return normalizeGoalRecords(data.records);
}
export class GoalRepository{
 constructor(storage){this.storage=storage;this.records=Object.create(null);this.persisted=true;this.error="";this.load();}
 load(){
  try{const raw=this.storage.getItem(GOALS_KEY);if(raw){const value=JSON.parse(raw);if(value.schemaVersion!==1)throw Error("未対応の旅行目標データ");this.records=normalizeGoalRecords(value.records);}else this.records=Object.create(null);this.persisted=true;this.error="";}
  catch(e){this.persisted=false;this.error=e.message||"旅行目標を読み込めません。";}
  return this.records;
 }
 write(next){
  try{this.storage.setItem(GOALS_KEY,JSON.stringify({schemaVersion:1,records:next}));this.records=next;this.persisted=true;this.error="";return true;}
  catch(e){this.persisted=false;this.error=e.message||"旅行目標を保存できません。";return false;}
 }
 save(year,targets,expectedRevision=0){
  if(!validYear(year)||Number(year)>yearNow()+1)throw Error("目標の年が不正です。");
  const validated=validateTargets(targets);this.load();
  if(!this.persisted)throw Error(this.error);
  if((this.records[year]?.revision||0)!==expectedRevision)throw Error("別のタブで目標が更新されました。保存済みの値を確認してください。");
  const next={...this.records,[year]:{targets:validated,revision:expectedRevision+1,updatedAt:new Date().toISOString()}};
  if(!this.write(next))throw Error(this.error);
 }
 merge(records){
  this.load();if(!this.persisted)throw Error(this.error);
  const next={...this.records};let count=0;
  for(const [year,v] of Object.entries(normalizeGoalRecords(records)))if(!Object.hasOwn(next,year)){next[year]=v;count++;}
  if(!this.write(next))throw Error(this.error);return count;
 }
}
