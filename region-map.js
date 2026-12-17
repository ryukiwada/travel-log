import {direct,effective,visitId} from "./visits.js";
import {statusColor} from "./globe.js";
import {loadCountryGeometry} from "./geodata.js";
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const wrap=(x,center)=>center+(((x-center+180)%360+360)%360)-180;
const width=900,height=610;
function prepare(records,center){
 const all=[];for(const record of records){
  const polygons=[];
  for(const p of record.polys){
   const loops=p.map(ring=>ring.map(([x,y])=>[wrap(x,center),y]));
   if(loops.length)polygons.push(loops);
  }
  all.push({...record,polygons});
 }
 return all;
}
function fit(records,rect){
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(const r of records)for(const p of r.polygons)for(const [x,y] of p[0]||[]){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}
 if(!Number.isFinite(xmin))return null;
 const lonFactor=Math.max(.25,Math.cos((ymin+ymax)/2*Math.PI/180));
 const sx=Math.max(.06,(xmax-xmin)*lonFactor),sy=Math.max(.06,ymax-ymin);
 const scale=Math.min((rect.w-16)/sx,(rect.h-16)/sy),ox=rect.x+rect.w/2,oy=rect.y+rect.h/2;
 return ([x,y])=>[ox+(x-(xmin+xmax)/2)*lonFactor*scale,oy-(y-(ymin+ymax)/2)*scale];
}
function trace(ctx,polygons,project){
 ctx.beginPath();
 for(const poly of polygons)for(const ring of poly){
  if(ring.length<3)continue;
  ring.forEach((point,i)=>{const [x,y]=project(point);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)});
  ctx.closePath();
 }
}
function rgbToCss(rgb){return "rgb("+rgb.map(Math.round).join(",")+")";}
export function mountRegionMap(canvas,country,index,entries,settings,selected,options={}){
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext("2d"),hitCanvas=document.createElement("canvas");hitCanvas.width=width;hitCanvas.height=height;const hit=hitCanvas.getContext("2d",{willReadFrequently:true});
 if(!ctx||!hit)throw Error("地域地図の描画に対応していません。");
 const dark=settings.design==="A",paper=settings.design==="C";
 const palette={ocean:dark?"#152b40":paper?"#e6e0ce":"#e4eef2",land:dark?"#dae5e9":paper?"#f9f3e4":"#f8fbfc",line:dark?"#647b8a":"#97aab1",label:dark?"#d8e6ee":"#4b666c",box:dark?"#1d3549":paper?"#f2ead6":"#edf5f7"};
 let dead=false,groups=[],ids=new Map(),zoom=options.camera?.zoom||1,panX=options.camera?.panX||0,panY=options.camera?.panY||0,frame=0,drag=null,pinch=null,moved=false,start=null;const touches=new Map();
 function camera(){options.onCamera?.({zoom,panX,panY});options.onZoom?.(zoom);}
 function configure(geometry){
  const records=country.regions.filter(r=>geometry.regions[r.id]?.length).map((r,i)=>({id:r.id,meta:r,polys:geometry.regions[r.id],mask:i+1}));
  if(!records.length)records.push({id:"",meta:country,polys:geometry.outline,mask:1});
  for(const r of records)ids.set(r.mask,r.id);
  // An inset for each non-contiguous state gives Hawaii and Alaska sensible tap targets.
  if(country.id==="USA"){
   groups=[
    {records:prepare(records.filter(r=>!["US-AK","US-HI"].includes(r.id)),-98),rect:{x:12,y:12,w:876,h:415},label:"アメリカ本土"},
    {records:prepare(records.filter(r=>r.id==="US-AK"),-154),rect:{x:20,y:433,w:420,h:165},label:"アラスカ州"},
    {records:prepare(records.filter(r=>r.id==="US-HI"),-157),rect:{x:460,y:433,w:420,h:165},label:"ハワイ州（主要島）"}
   ];
  }else groups=[{records:prepare(records,Number.isFinite(country.lon)?country.lon:0),rect:{x:14,y:14,w:872,h:582},label:""}];
  for(const g of groups){
   // At the state-map scale the main Hawaiian islands need a larger inset.
   // The complete archipelago is still present in the bundled geographic dataset.
   if(country.id==="USA"&&g.records[0]?.id==="US-HI"){
    g.records=g.records.map(r=>({...r,polygons:r.polygons.filter(p=>p[0]?.some(([lon])=>lon>=-161.2&&lon<=-154))}));
   }
   g.project=fit(g.records,{...g.rect,y:g.rect.y+(g.label?26:0),h:g.rect.h-(g.label?26:0)});
  }
 }
 function draw(){
  if(dead)return;ctx.setTransform(1,0,0,1,0,0);hit.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);hit.clearRect(0,0,width,height);
  ctx.fillStyle=palette.ocean;ctx.fillRect(0,0,width,height);
  const x0=width/2*(1-zoom)+panX,y0=height/2*(1-zoom)+panY;
  for(const g of [ctx,hit])g.setTransform(zoom,0,0,zoom,x0,y0);
  for(const group of groups){
   if(!group.project)continue;
   if(group.label){ctx.fillStyle=palette.box;ctx.fillRect(group.rect.x,group.rect.y,group.rect.w,group.rect.h);ctx.strokeStyle=palette.line;ctx.lineWidth=.8;ctx.strokeRect(group.rect.x,group.rect.y,group.rect.w,group.rect.h);ctx.fillStyle=palette.label;ctx.font="16px sans-serif";ctx.fillText(group.label,group.rect.x+12,group.rect.y+20);}
   // Draw selected polygon last for clarity, but keep the same hit ID.
   const rs=group.records.slice().sort((a,b)=>Number(a.id===selected)-Number(b.id===selected));
   for(const r of rs){
    const info=r.id?direct(entries,visitId(country.id,r.id)):effective(entries,country.id);
    const color=statusColor(info,settings);
    trace(ctx,r.polygons,group.project);ctx.fillStyle=color?rgbToCss(color):palette.land;ctx.fill("evenodd");
    ctx.strokeStyle=r.id===selected&&selected?(dark?"#f5c65e":"#805a06"):palette.line;ctx.lineWidth=(r.id===selected&&selected?3:1.2)/Math.max(1,zoom*.65);ctx.stroke();
    trace(hit,r.polygons,group.project);hit.fillStyle="rgb("+(r.mask%256)+","+Math.floor(r.mask/256)+",0)";hit.fill("evenodd");
   }
  }
  ctx.setTransform(1,0,0,1,0,0);hit.setTransform(1,0,0,1,0,0);
 }
 const schedule=()=>{if(!frame&&!dead)frame=requestAnimationFrame(()=>{frame=0;draw()});};
 function setZoom(n){zoom=clamp(n,1,8);if(zoom===1){panX=0;panY=0;}camera();schedule();}
 function point(e){const r=canvas.getBoundingClientRect();return {x:e.clientX,y:e.clientY,cx:(e.clientX-r.left)/r.width*width,cy:(e.clientY-r.top)/r.height*height};}
 function down(e){if(e.button!==undefined&&e.button!==0)return;const p=point(e);touches.set(e.pointerId,p);canvas.setPointerCapture?.(e.pointerId);
  if(touches.size===1){drag=p;start=p;moved=false;pinch=null;}else if(touches.size===2){const [a,b]=[...touches.values()];pinch={dist:Math.hypot(a.x-b.x,a.y-b.y),zoom};drag=null;moved=true;}}
 function move(e){if(!touches.has(e.pointerId))return;const p=point(e);touches.set(e.pointerId,p);
  if(touches.size===2&&pinch){const [a,b]=[...touches.values()];if(pinch.dist>2)setZoom(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.dist);return;}
  if(touches.size===1&&drag){if(Math.hypot(p.x-start.x,p.y-start.y)>5)moved=true;if(zoom>1){panX=clamp(panX+p.cx-drag.cx,-width*zoom/2,width*zoom/2);panY=clamp(panY+p.cy-drag.cy,-height*zoom/2,height*zoom/2);camera();schedule();}drag=p;}}
 function up(e){const p=point(e);if(e.type==="pointerup"&&touches.size===1&&!moved&&p.cx>=0&&p.cx<width&&p.cy>=0&&p.cy<height&&groups.length){
   const d=hit.getImageData(Math.floor(p.cx),Math.floor(p.cy),1,1).data,id=d[0]+d[1]*256;if(d[3]&&ids.has(id))options.onSelect?.(ids.get(id));
   else if(country.id==="USA"){
    const x=(p.cx-width/2-panX)/zoom+width/2,y=(p.cy-height/2-panY)/zoom+height/2;
    const inset=groups.slice(1).find(g=>x>=g.rect.x&&x<=g.rect.x+g.rect.w&&y>=g.rect.y&&y<=g.rect.y+g.rect.h);
    if(inset?.records[0])options.onSelect?.(inset.records[0].id);
   }
  }
  touches.delete(e.pointerId);if(touches.size===1){drag=[...touches.values()][0];moved=true;}else{drag=null;pinch=null;}
 }
 const wheel=e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0018));};
 const key=e=>{if(e.key==="+"||e.key==="="){e.preventDefault();setZoom(zoom*1.3)}else if(e.key==="-"){e.preventDefault();setZoom(zoom/1.3)}else if(e.key==="Home"){e.preventDefault();reset()}else if(zoom>1&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();if(e.key==="ArrowLeft")panX+=45;else if(e.key==="ArrowRight")panX-=45;else if(e.key==="ArrowUp")panY+=45;else panY-=45;camera();schedule();}};
 const events=[["pointerdown",down],["pointermove",move],["pointerup",up],["pointercancel",up],["lostpointercapture",up],["wheel",wheel],["keydown",key]];
 for(const [event,fn] of events)canvas.addEventListener(event,fn,{passive:false});
 options.onLoading?.(true);
 loadCountryGeometry(country).then(geo=>{if(dead)return;configure(geo);options.onLoading?.(false);draw();camera();}).catch(e=>{if(!dead)options.onError?.(e);});
 function reset(){zoom=1;panX=panY=0;camera();schedule();}
 return {zoomIn(){setZoom(zoom*1.3)},zoomOut(){setZoom(zoom/1.3)},reset,destroy(){dead=true;cancelAnimationFrame(frame);for(const [event,fn] of events)canvas.removeEventListener(event,fn);}};
}
