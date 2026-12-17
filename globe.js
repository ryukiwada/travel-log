// A locally rendered, intentionally coarse globe illustration for Phase 1.
// These simplified coastlines are NOT country-border data or navigation geometry.
// Phase 2 replaces this with a licensed geographic dataset, real texture, and country picking.
const shapes=[
[[-168,65],[-160,71],[-143,70],[-130,58],[-125,50],[-125,40],[-117,31],[-107,24],[-99,19],[-92,18],[-88,21],[-82,25],[-80,31],[-75,36],[-66,45],[-61,51],[-72,55],[-78,62],[-95,69],[-116,71],[-135,68],[-148,61],[-158,59],[-168,65]],
[[-85,10],[-82,8],[-78,9],[-76,4],[-79,-7],[-75,-16],[-70,-27],[-72,-38],[-67,-53],[-62,-55],[-55,-46],[-50,-30],[-42,-22],[-35,-7],[-47,1],[-58,7],[-70,12]],
[[-55,60],[-44,61],[-35,68],[-21,75],[-28,82],[-48,84],[-63,78],[-68,68]],
[[-11,36],[-10,43],[-6,49],[3,50],[7,54],[11,57],[11,64],[25,72],[41,68],[53,70],[70,72],[95,76],[111,74],[130,71],[160,68],[177,65],[171,58],[155,53],[142,48],[134,45],[127,38],[122,32],[121,23],[108,19],[106,10],[103,3],[100,8],[98,16],[91,22],[88,22],[83,15],[78,7],[73,12],[68,24],[60,25],[55,28],[50,30],[47,37],[40,42],[29,40],[20,38],[13,43],[6,43],[1,39]],
[[-17,15],[-15,31],[-7,36],[9,37],[19,32],[31,31],[34,24],[41,12],[51,11],[44,1],[40,-11],[34,-22],[27,-34],[19,-35],[13,-26],[11,-15],[8,-4],[-1,4],[-11,5]],
[[43,-12],[50,-15],[49,-25],[44,-26]],
[[36,29],[43,31],[50,26],[57,25],[51,16],[45,12],[39,20]],
[[113,-22],[116,-34],[129,-34],[139,-39],[151,-35],[153,-25],[145,-15],[137,-12],[130,-19],[120,-19]],
[[166,-34],[178,-37],[176,-44],[168,-47],[166,-43]],
[[130,31],[135,33],[141,39],[145,45],[142,45],[138,39],[135,36],[130,34]],
[[95,5],[105,0],[106,-6],[103,-6],[98,-2]],[[108,7],[117,7],[119,0],[113,-4],[108,0]],[[106,-7],[114,-8],[121,-8],[117,-10],[108,-9]],[[129,-2],[141,-3],[151,-6],[147,-10],[140,-8],[132,-5]],[[120,18],[123,18],[124,10],[126,7],[121,8]],
[[-8,50],[-6,54],[-3,58],[0,55],[1,51]], [[-10,52],[-8,55],[-6,53]], [[-25,64],[-18,66],[-14,64],[-20,63]],
[[-178,-70],[-120,-72],[-65,-65],[-20,-70],[40,-69],[100,-65],[150,-68],[179,-70],[179,-90],[-178,-90]]
];
let texture;
function getTexture(){
 if(texture)return texture;
 const c=document.createElement("canvas");c.width=720;c.height=360;
 const x=c.getContext("2d",{willReadFrequently:true});x.fillStyle="#000";x.fillRect(0,0,720,360);x.fillStyle="#fff";
 for(const p of shapes){x.beginPath();p.forEach(([lon,lat],i)=>{const a=(lon+180)*2,b=(90-lat)*2;i?x.lineTo(a,b):x.moveTo(a,b);});x.closePath();x.fill();}
 texture=x.getImageData(0,0,720,360).data;return texture;
}
const rad=Math.PI/180;
export function mountGlobe(canvas,settings){
 const ctx=canvas.getContext("2d",{alpha:true});const tex=getTexture();
 const size=440,r=209,c=size/2;
 canvas.width=size;canvas.height=size;
 let lon=139,lat=19,dirty=true,frame=0,last=0,drag=null,dead=false;
 const im=ctx.createImageData(size,size);
 function render(){
   const p=im.data, phi=lat*rad, sin=Math.sin(phi),cos=Math.cos(phi),lam=lon*rad;
   const collection=settings.mapStyle==="collection", theme=settings.design;
   const ocean=theme==="C"?[143,164,155]:theme==="B"?[117,177,204]:[31,91,125];
   const land=theme==="C"?[229,218,186]:theme==="B"?[242,244,239]:[195,214,215];
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const i=(y*size+x)*4,px=(x-c)/r,py=(c-y)/r,q=px*px+py*py;
     if(q>1){p[i+3]=0;continue;}
     const z=Math.sqrt(1-q);
     const la=Math.asin(Math.max(-1,Math.min(1,py*cos+z*sin)));
     const lo=lam+Math.atan2(px,z*cos-py*sin);
     const ld=(((lo/rad+180)%360+360)%360)-180,ad=la/rad;
     const tx=Math.max(0,Math.min(719,Math.floor((ld+180)*2))),ty=Math.max(0,Math.min(359,Math.floor((90-ad)*2)));
     const coverage=tex[(ty*720+tx)*4]/255;
     const grid=collection&&(Math.abs((ld+180)%30-15)>14.2||Math.abs((ad+90)%30-15)>14.2)?0.88:1;
     const light=Math.max(.4,.74+.23*z-.20*px+.16*py);
     const noise=collection?0:(Math.sin(ld*1.1+Math.sin(ad*.3)*5)*Math.sin(ad*.9)+Math.sin(ld*4+ad*2))*.035;
     const realLand=[77+Math.abs(ad)*.8,114-Math.abs(ad)*.2,76+Math.abs(ad)*.7];
     const realOcean=[20,65,105];
     const l=collection?land:realLand,o=collection?ocean:realOcean;
     const rim=Math.pow(1-z,6)*.15; const factor=light*grid*(1+noise);
     for(let j=0;j<3;j++)p[i+j]=Math.round(Math.min(255,((o[j]*(1-coverage)+l[j]*coverage)*factor)+rim*(j===2?160:95)));
     p[i+3]=Math.round(Math.min(1,(1-Math.sqrt(q))*r)*255);
   }
   ctx.putImageData(im,0,0);
   const gloss=ctx.createRadialGradient(c-70,c-95,15,c-35,c-35,r*1.1);
   gloss.addColorStop(0,"rgba(255,255,255,.13)");gloss.addColorStop(1,"rgba(255,255,255,0)");
   ctx.beginPath();ctx.arc(c,c,r-1,0,Math.PI*2);ctx.fillStyle=gloss;ctx.fill();
   ctx.strokeStyle=theme==="A"?"rgba(144,207,239,.4)":"rgba(56,97,103,.23)";ctx.lineWidth=1;ctx.stroke();
   dirty=false;
 }
 function tick(t){
  if(dead)return;
  if(settings.autoRotate&&settings.animations&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!drag&&t-last>65){lon+=.65;dirty=true;}
  if(dirty&&(t-last>30||!last)){render();last=t;}
  frame=requestAnimationFrame(tick);
 }
 const onDown=e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);};
 const onMove=e=>{if(!drag)return;lon-=(e.clientX-drag.x)*.62;lat=Math.max(-75,Math.min(75,lat+(e.clientY-drag.y)*.5));drag={x:e.clientX,y:e.clientY};dirty=true;};
 const onUp=()=>{drag=null;};
 const onKey=e=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(e.key)){e.preventDefault();if(e.key==="Home"){lon=139;lat=19;}else if(e.key==="ArrowLeft")lon-=12;else if(e.key==="ArrowRight")lon+=12;else if(e.key==="ArrowUp")lat=Math.max(-75,lat-10);else lat=Math.min(75,lat+10);dirty=true;}};
 canvas.addEventListener("pointerdown",onDown);canvas.addEventListener("pointermove",onMove);canvas.addEventListener("pointerup",onUp);canvas.addEventListener("pointercancel",onUp);canvas.addEventListener("lostpointercapture",onUp);canvas.addEventListener("keydown",onKey);
 render();frame=requestAnimationFrame(tick);
 return {reset(){lon=139;lat=19;dirty=true;},destroy(){dead=true;cancelAnimationFrame(frame);}};
}
