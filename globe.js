import {effective} from "./visits.js";
import {loadPixels} from "./geodata.js";
const RAD=Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rgb=(v)=>[parseInt(v.slice(1,3),16),parseInt(v.slice(3,5),16),parseInt(v.slice(5,7),16)];
const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
export function statusColor(e,settings){
 const v=e.visited?"visited":e.plan?"plan":e.wish?"wish":null;if(!v)return null;
 const to=rgb(settings.mapColors[v]);
 if(v==="visited"&&settings.mapShade==="count"){const n=e.count;const level=n===null?.38:n===1?.52:n<=3?.67:n<=9?.84:1;return mix([225,237,229],to,level);}
 return to;
}
export function invertSphere(px,py,lon,lat){
 const q=px*px+py*py;if(q>1)return null;
 const z=Math.sqrt(1-q),phi=lat*RAD,sin=Math.sin(phi),cos=Math.cos(phi);
 const la=Math.asin(clamp(py*cos+z*sin,-1,1))/RAD;
 const lo=lon+Math.atan2(px,z*cos-py*sin)/RAD;
 return [((lo+180)%360+360)%360-180,la,z];
}
const maskAt=(m,lo,la)=>{const x=clamp(Math.round((lo+180)/360*(m.width-1)),0,m.width-1),y=clamp(Math.round((90-la)/180*(m.height-1)),0,m.height-1),i=(y*m.width+x)*4;return m.data[i]+256*m.data[i+1];};
export function mountGlobe(canvas,settings,index,entries,options={}){
 const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)throw Error("Canvasが利用できません");
 const size=480,c=size/2,base=226;canvas.width=size;canvas.height=size;
 const im=ctx.createImageData(size,size);let mask,earth,dead=false,frame=0,timer=0,dirty=true,lon=139,lat=21,zoom=1;
 if(options.camera){lon=options.camera.lon;lat=options.camera.lat;zoom=options.camera.zoom;}
 const touches=new Map();let drag=null,pinch=null,hasMoved=false,start=null;
 const theme=settings.design,collection=settings.mapStyle==="collection";
 const ocean=theme==="C"?[143,164,155]:theme==="B"?[115,174,199]:[31,91,125];
 const land=theme==="C"?[239,230,207]:[230,237,236];
 const colors=new Array(300).fill(null);for(const country of index.countries) colors[country.mask]=statusColor(effective(entries,country.id),settings);
 const reduce=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
 const auto=()=>settings.autoRotate&&settings.animations&&!reduce&&touches.size===0;
 function state(){options.onCamera?.({lon,lat,zoom});options.onZoom?.(zoom);}
 function setZoom(v){zoom=clamp(v,1,5);dirty=true;state();schedule();}
 function render(){
  if(!mask||dead)return;
  const p=im.data,r=base*zoom,phi=lat*RAD,sin=Math.sin(phi),cos=Math.cos(phi),lam=lon*RAD,md=mask.data,mw=mask.width,mh=mask.height;
  const grid=collection;
  const borderStep=Math.max(1,Math.min(5,Math.round(4/zoom)));
  for(let y=0;y<size;y++){
   const py=(c-y)/r;
   for(let x=0;x<size;x++){
    const i=(y*size+x)*4,px=(x-c)/r,q=px*px+py*py;if(q>1){p[i+3]=0;continue;}
    const z=Math.sqrt(1-q),la=Math.asin(clamp(py*cos+z*sin,-1,1)),lo=lam+Math.atan2(px,z*cos-py*sin);
    const ld=((lo/RAD+180)%360+360)%360-180,ad=la/RAD;
    const tx=clamp(Math.round((ld+180)/360*(mw-1)),0,mw-1),ty=clamp(Math.round((90-ad)/180*(mh-1)),0,mh-1);
    const mi=(ty*mw+tx)*4,id=md[mi]+256*md[mi+1],mark=colors[id];
    let b0,b1,b2;
    if(!collection&&earth){const ex=clamp(Math.round((ld+180)/360*(earth.width-1)),0,earth.width-1),ey=clamp(Math.round((90-ad)/180*(earth.height-1)),0,earth.height-1),ei=(ey*earth.width+ex)*4;b0=earth.data[ei];b1=earth.data[ei+1];b2=earth.data[ei+2];
      if(mark){b0=b0*.48+mark[0]*.52;b1=b1*.48+mark[1]*.52;b2=b2*.48+mark[2]*.52;}
    }else{const b=mark||(id?land:ocean);b0=b[0];b1=b[1];b2=b[2];}
    let factor=clamp(.70+.30*z-.12*px+.07*py,.48,1.1);
    if(grid&&(Math.abs(((ld+360)%30)-15)>14.7||Math.abs(((ad+90)%30)-15)>14.7))factor*=.91;
    if(id){
      const right=(ty*mw+Math.min(mw-1,tx+borderStep))*4,down=(Math.min(mh-1,ty+borderStep)*mw+tx)*4;
      if(md[right]+256*md[right+1]!==id||md[down]+256*md[down+1]!==id)factor*=collection?.66:.75;
    }
    const rim=Math.pow(1-z,6)*.12;
    p[i]=Math.min(255,b0*factor+rim*90);p[i+1]=Math.min(255,b1*factor+rim*140);p[i+2]=Math.min(255,b2*factor+rim*200);p[i+3]=Math.round(Math.min(1,(1-Math.sqrt(q))*r)*255);
   }
  }
  ctx.putImageData(im,0,0);dirty=false;
 }
 function tick(){
  frame=0;if(dead||!mask)return; if(auto()){lon=(lon+.4)%360;dirty=true;state();}
  if(dirty)render();
  if(auto())timer=setTimeout(()=>{timer=0;schedule()},45);
 }
 function schedule(){if(!dead&&!frame&&mask)frame=requestAnimationFrame(tick);}
 function pt(e){const r=canvas.getBoundingClientRect();return {x:e.clientX,y:e.clientY,cx:(e.clientX-r.left)/r.width*size,cy:(e.clientY-r.top)/r.height*size};}
 function pointerDown(e){if(e.button!==undefined&&e.button!==0)return;const p=pt(e);touches.set(e.pointerId,p);canvas.setPointerCapture?.(e.pointerId);
  if(touches.size===1){drag=p;start=p;hasMoved=false;pinch=null;}else if(touches.size===2){const [a,b]=[...touches.values()];pinch={dist:Math.hypot(a.x-b.x,a.y-b.y),zoom};hasMoved=true;drag=null;}
 }
 function move(e){if(!touches.has(e.pointerId))return;const p=pt(e);touches.set(e.pointerId,p);
  if(touches.size===2&&pinch){const [a,b]=[...touches.values()];if(pinch.dist>3)setZoom(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.dist);return;}
  if(drag&&touches.size===1){if(Math.hypot(p.x-start.x,p.y-start.y)>5)hasMoved=true;lon-=(p.cx-drag.cx)*.50/zoom;lat=clamp(lat+(p.cy-drag.cy)*.48/zoom,-85,85);drag=p;dirty=true;state();schedule();}
 }
 function up(e){const p=pt(e),tap=e.type==="pointerup"&&touches.size===1&&!hasMoved;
  touches.delete(e.pointerId);if(tap&&mask){const pos=invertSphere((p.cx-c)/(base*zoom),(c-p.cy)/(base*zoom),lon,lat);if(pos){const country=index.byMask.get(maskAt(mask,pos[0],pos[1]));if(country)options.onCountry?.(country.id);else options.onOcean?.();}}
  if(touches.size===1){drag=[...touches.values()][0];hasMoved=true;}else{drag=null;pinch=null;}schedule();
 }
 function key(e){let ok=true;switch(e.key){case"ArrowLeft":lon-=9/zoom;break;case"ArrowRight":lon+=9/zoom;break;case"ArrowUp":lat=clamp(lat-9/zoom,-85,85);break;case"ArrowDown":lat=clamp(lat+9/zoom,-85,85);break;case"+":case"=":setZoom(zoom*1.25);break;case"-":setZoom(zoom/1.25);break;case"Home":lon=139;lat=21;zoom=1;break;default:ok=false;}if(ok){e.preventDefault();dirty=true;state();schedule();}}
 const wheel=e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0018));};
 const events=[["pointerdown",pointerDown],["pointermove",move],["pointerup",up],["pointercancel",up],["lostpointercapture",up],["keydown",key],["wheel",wheel]];
 for(const [name,fn] of events)canvas.addEventListener(name,fn,{passive:false});
 options.onLoading?.(true);
 Promise.all([loadPixels("world-mask.png"),collection?Promise.resolve(null):loadPixels("earth.jpg").catch(()=>{if(!dead)options.onTextureError?.();return null;})]).then(([m,e])=>{if(dead)return;mask=m;earth=e;options.onLoading?.(false);render();schedule();state();}).catch(e=>{if(!dead)options.onError?.(e);});
 return {zoomIn(){setZoom(zoom*1.3)},zoomOut(){setZoom(zoom/1.3)},reset(){lon=139;lat=21;zoom=1;dirty=true;state();schedule();},destroy(){dead=true;cancelAnimationFrame(frame);clearTimeout(timer);for(const [name,fn] of events)canvas.removeEventListener(name,fn);}};
}
