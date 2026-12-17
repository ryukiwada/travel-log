// All geographic assets are included in the deployment; no third-party requests at runtime.
let indexPromise, imagePromises=new Map(), shardPromises=new Map();
async function jsonFile(path){const r=await fetch(path);if(!r.ok)throw Error("地図ファイルを読み込めません ("+r.status+")");return r.json();}
export function hydrateIndex(data){
 if(!data||!Array.isArray(data.countries))throw Error("国・地域データが無効です");
 const byId=new Map(), byMask=new Map(), regionById=new Map(), searches=[];
 const normalize=q=>String(q??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).toLowerCase().replace(/\s+/g,"");
 for(const c of data.countries){
  byId.set(c.id,c);byMask.set(c.mask,c);
  c.text=normalize([c.name,c.en,c.iso2,c.id,...c.aliases].join(" "));
  searches.push({country:c,region:null,label:c.name,search:c.text,name:normalize(c.name),en:normalize(c.en)});
  for(const r of c.regions){regionById.set(c.id+"/"+r.id,r);searches.push({country:c,region:r,label:c.name+" · "+r.name,search:normalize([r.name,r.en,r.local,r.iso,...r.aliases].join(" ")),name:normalize(r.name),en:normalize(r.en)});}
 }
 return {...data,byId,byMask,regionById,search(q,limit=18){
  const key=normalize(q);if(!key)return [];
  const results=[];
  for(const x of searches){if(!x.search.includes(key))continue;
   const score=(x.name===key||x.en===key?0:x.name.startsWith(key)||x.en.startsWith(key)?2:4)+(x.region?1:0);
   results.push([score,x]);
  }return results.sort((a,b)=>a[0]-b[0]||a[1].label.localeCompare(b[1].label,"ja")).slice(0,limit).map(x=>x[1]);
 }};
}
export function loadIndex(){if(!indexPromise)indexPromise=jsonFile("./geo-index.json").then(hydrateIndex).catch(e=>{indexPromise=null;throw e});return indexPromise;}
export async function loadCountryGeometry(country){
 const shard=country.shard;if(!["africa","asia","europe","namerica","samerica","oceania","other"].includes(shard))throw Error("地図が未対応です");
 if(!shardPromises.has(shard))shardPromises.set(shard,jsonFile("./regions-"+shard+".json").catch(e=>{shardPromises.delete(shard);throw e;}));
 const source=await shardPromises.get(shard);if(!source[country.id])throw Error("地域の境界データがありません");return source[country.id];
}
export function loadPixels(file){
 if(!imagePromises.has(file))imagePromises.set(file,new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>{try{const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(img,0,0);resolve({width:c.width,height:c.height,data:g.getImageData(0,0,c.width,c.height).data});}catch(e){reject(e);}};
  img.onerror=()=>reject(Error(file+" を読み込めません"));img.src="./"+file;
 }).catch(e=>{imagePromises.delete(file);throw e}));
 return imagePromises.get(file);
}
