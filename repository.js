import {normalizeSettings,DEFAULTS,clone} from "./settings.js";
// Replace this adapter with IndexedDB + an authenticated sync repository in later phases.
// Namespace includes app name; does not read or overwrite any other app.
const KEY="tabinokiroku:v1:settings";
export class SettingsRepository {
  constructor(storage){this.storage=storage;this.persisted=true;this.problem=null;}
  load(){
    try{
      const raw=this.storage.getItem(KEY);
      if (!raw) return clone(DEFAULTS);
      const parsed=JSON.parse(raw);
      if(parsed.schemaVersion!==1) throw new Error("未対応の設定バージョン");
      return normalizeSettings(parsed);
    }catch(error){this.persisted=false;this.problem=error;return clone(DEFAULTS);}
  }
  save(value){
    try{this.storage.setItem(KEY,JSON.stringify(normalizeSettings(value)));this.persisted=true;this.problem=null;return true;}
    catch(error){this.persisted=false;this.problem=error;return false;}
  }
}
// A deliberate seam for Phase 6: no external requests or fake login in Phase 1.
export const cloudStatus=Object.freeze({configured:false,phase:6,message:"端末内のみ · クラウド未接続"});
