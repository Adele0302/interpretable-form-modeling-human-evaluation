import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import pack from './data.json';
import {createEngine} from './engine.js';
const data=pack.study, samples=pack.samples, $=id=>document.getElementById(id), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const host=$('view3d'), renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;host.append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,.01,40);camera.position.set(1.45,1.03,3.05);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(0,.5,0);orbit.enableDamping=true;orbit.enablePan=false;orbit.minDistance=1.5;orbit.maxDistance=6;
const pm=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();scene.environment=pm.fromScene(room,.04).texture;pm.dispose();room.dispose();
scene.add(new THREE.HemisphereLight(0xf6f3e7,0x657462,2));for(const [pos,color,power] of [[[-3,4,3],0xfff4d8,3],[[3,2,2],0xd1e4df,1.5],[[1,3,-3],0xe8efd9,2]]){let l=new THREE.DirectionalLight(color,power);l.position.set(...pos);scene.add(l);}
const mat=new THREE.MeshPhysicalMaterial({color:0xe3d8c8,roughness:.28,metalness:0,clearcoat:.5,clearcoatRoughness:.4,envMapIntensity:.7}),inner=new THREE.MeshStandardMaterial({color:0x718779,roughness:.7,side:THREE.DoubleSide});
const engine=createEngine(THREE,data,scene,mat,inner),ys=data.y240;
new ResizeObserver(()=>{renderer.setSize(host.clientWidth,host.clientHeight);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix()}).observe(host);
const ns='http://www.w3.org/2000/svg',node=(name,attrs,parent)=>{let n=document.createElementNS(ns,name);for(let k in attrs)n.setAttribute(k,attrs[k]);parent?.append(n);return n;};
const svg=$('profile');node('line',{x1:180,x2:180,y1:15,y2:425,stroke:'#7688a4',opacity:.25,'stroke-dasharray':'3 7'},svg);
const ghost=node('path',{fill:'none',stroke:'#7688a4','stroke-width':1,'stroke-dasharray':'4 5',opacity:.4},svg);
const path=node('path',{fill:'#415d8310',stroke:'#415d83','stroke-width':1.7},svg);
const scan=node('line',{stroke:'#b17f52','stroke-width':2},svg),knots=node('g',{},svg);
const pathOf=w=>{let a=w.map((x,i)=>[180+x*140,15+i/239*410]);a.push(...w.map((x,i)=>[180-x*140,15+i/239*410]).reverse());return 'M'+a.map(p=>p.join(',')).join('L')+'Z'};
const points=samples.map(s=>engine.shapeSpace(s.w).scores), bounds=data.shape_space.pc_bounds;
const xmin=bounds.pc1_min-.5,xmax=bounds.pc1_max+.5,ymin=bounds.pc2_min-.5,ymax=bounds.pc2_max+.5;
const sx=x=>20+(x-xmin)/(xmax-xmin)*400,sy=y=>218-(y-ymin)/(ymax-ymin)*198;
const space=$('space');node('line',{x1:20,x2:420,y1:sy(0),y2:sy(0),stroke:'#91a496',opacity:.25},space);node('line',{x1:sx(0),x2:sx(0),y1:20,y2:218,stroke:'#91a496',opacity:.25},space);
node('text',{x:402,y:238,fill:'#738074','font-size':10},space).textContent='PC1';node('text',{x:0,y:14,fill:'#738074','font-size':10},space).textContent='PC2';
points.forEach((p,i)=>{let n=node('circle',{cx:sx(p[0]),cy:sy(p[1]),r:3,fill:samples[i].group==='Ancient'?'#8b9fbb':'#bd9274',opacity:.65},space);node('title',{},n).textContent=samples[i].id;n.onclick=()=>{enterEdit();choose(i)}});
const trail=node('path',{fill:'none',stroke:'#455e80','stroke-width':1,opacity:.28},space),halo=node('circle',{r:9,fill:'#455e8020'},space),dot=node('circle',{r:4,fill:'#253f65',stroke:'#fff','stroke-width':1.3},space);
$('variance').textContent=(data.shape_space.cumulative_7D*100).toFixed(2)+'%';
let current=0,target=1,blend=0,width=1,offsets=Array(8).fill(0),shown=[...samples[0].w],desired=[...shown],playing=true,time=0,editing=false,dirty=true,undo=[],saved=[],trace=[];
const knotYs=data.handle_defaults.y;
const interp=(arr,y)=>{let f=clamp((y-ys[0])/(ys[239]-ys[0])*239,0,239),i=Math.floor(f);return arr[i]*(1-f+i)+arr[Math.min(239,i+1)]*(f-i)};
function compute(){let w=samples[current].w.map((x,i)=>x*(1-blend)+samples[target].w[i]*blend);let baseline=knotYs.map(y=>({y,w:interp(w,y)})),changed=baseline.map((h,i)=>({...h,w:h.w+offsets[i]}));let a=engine.splineSample(baseline,ys),b=engine.splineSample(changed,ys);return w.map((x,i)=>Math.max(.025,(x+b[i]-a[i])*width));}
function snapshot(){return {current,target,blend,width,offsets:[...offsets]}}
function remember(){undo.push(snapshot());if(undo.length>50)undo.shift()}
function restore(s){({current,target,blend,width}=s);offsets=[...s.offsets];sync();desired=compute();dirty=true;trace=[]}
function choose(i){remember();current=i;blend=0;width=1;offsets.fill(0);trace=[];sync();desired=compute();dirty=true;}
for(const id of ['sample','target']) samples.forEach((s,i)=>{let op=document.createElement('option');op.value=i;op.textContent=s.id.replace('.png','');$(id).append(op)});
$('sample').onchange=e=>{enterEdit();choose(+e.target.value)};$('target').onchange=e=>{remember();target=+e.target.value;desired=compute();dirty=true};
for(const id of ['blend','width']){$(id).onpointerdown=remember;$(id).oninput=e=>{enterEdit();if(id==='blend')blend=+e.target.value;else width=+e.target.value;desired=compute();sync();dirty=true}}
let inputs=[];data.handle_defaults.meta.forEach((m,i)=>{let label=document.createElement('label');label.textContent=m.label;let output=document.createElement('output'),input=document.createElement('input');input.type='range';input.min=-.25;input.max=.25;input.step=.001;input.value=0;input.setAttribute('aria-label',m.label);input.onpointerdown=remember;input.oninput=()=>{enterEdit();offsets[i]=+input.value;desired=compute();sync();dirty=true};label.append(output,input);$('sliders').append(label);inputs.push([input,output]);let c=node('circle',{r:4,fill:'#e9eff7',stroke:'#506a90','stroke-width':1.3,class:'node'},knots);c.onpointerdown=e=>{enterEdit();remember();c.setPointerCapture(e.pointerId);let base=offsets[i],start=e.clientX;c.onpointermove=ev=>{offsets[i]=clamp(base+(ev.clientX-start)/svg.getBoundingClientRect().width*360/140,-.25,.25);desired=compute();sync();dirty=true};c.onpointerup=()=>c.onpointermove=null;c.onpointercancel=()=>c.onpointermove=null;};});
function sync(){$('sample').value=current;$('target').value=target;$('blend').value=blend;$('blendVal').textContent=Math.round(blend*100)+'%';$('width').value=width;inputs.forEach(([input,out],i)=>{input.value=offsets[i];out.textContent=(offsets[i]>=0?'+':'')+offsets[i].toFixed(3)});}
function enterEdit(){playing=false;editing=true;$('editor').hidden=false;$('intro').style.opacity=0;$('profilePanel').style.opacity=1;$('play').textContent='Play film';$('phaseIndex').textContent='EXPLORE / DIRECT CONTROL';$('phaseTitle').textContent='Change a proportion. See the consequence.';$('phaseDetail').textContent='Measured samples + local PCHIP edits · no automatic aesthetic judgement';knots.style.opacity=1;}
$('edit').onclick=enterEdit;$('reset').onclick=()=>choose(current);$('undo').onclick=()=>{let s=undo.pop();if(s)restore(s)};
$('save').onclick=()=>{if(saved.length>=6)saved.shift();saved.push(snapshot());$('saved').replaceChildren();saved.forEach((s,i)=>{let b=document.createElement('button');b.textContent='Compare '+(i+1);b.onclick=()=>{remember();restore(s)};$('saved').append(b)})};
$('export').onclick=()=>{let w=compute(),blob=new Blob(['height,width\n'+ys.map((y,i)=>y+','+w[i]).join('\n')],{type:'text/csv'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Ceramic_'+samples[current].id.replace('.png','')+'_edited_widths.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
function render(w){engine.draw3D(w);path.setAttribute('d',pathOf(w));ghost.setAttribute('d',pathOf(samples[current].w));[...knots.children].forEach((c,i)=>{c.setAttribute('cx',180+interp(w,knotYs[i])*140);c.setAttribute('cy',15+clamp((knotYs[i]-.02)/.96,0,1)*410)});let s=engine.shapeSpace(w),x=sx(s.scores[0]),y=sy(s.scores[1]);for(let c of [dot,halo]){c.setAttribute('cx',x);c.setAttribute('cy',y)}trace.push([x,y]);if(trace.length>120)trace.shift();trail.setAttribute('d','M'+trace.map(p=>p.join(',')).join('L'));let m=engine.profileMetrics(w);$('ratio').textContent=m.max_width_height_ratio.toFixed(3);$('neck').textContent=m.neck_body_ratio.toFixed(3);$('sampleGroup').textContent=samples[current].group.toUpperCase()+' / MEASURED SOURCE';$('sampleName').textContent=samples[current].id.replace('.png','').replace('_',' ');let changed=blend>0||width!==1||offsets.some(x=>x!==0);$('state').textContent=changed?'Edited':'Measured';$('shapeLabel').textContent=blend>0?'INTERPOLATION · '+Math.round(blend*100)+'%':changed?'PARAMETER-EDITED PROFILE':'MEASURED WIDTH PROFILE';}
const tourIds=['Ancient_053.png','Ancient_111.png','Modern_014.png','Ancient_052.png','Modern_039.png','Modern_045.png'].map(id=>Math.max(0,samples.findIndex(s=>s.id===id)));
function film(t){editing=false;$('editor').hidden=true;let phase=Math.min(3,Math.floor(t/12)),local=(t%12)/12;current=tourIds[phase];target=tourIds[(phase+1)%tourIds.length];blend=0;width=1;offsets.fill(0);$('intro').style.opacity=phase===0?1:0;$('profilePanel').style.opacity=phase===0?0:1;knots.style.opacity=phase===2?1:.2;
if(phase===1)blend=(1-Math.cos(local*Math.PI))/2;
if(phase===2){offsets[2]=-.08*Math.sin(local*Math.PI*2);offsets[4]=.08*Math.sin(local*Math.PI*2);width=1+.12*Math.sin(local*Math.PI*2)}
if(phase===3){let k=Math.min(4,Math.floor(local*5));current=tourIds[k];target=tourIds[k+1];blend=(1-Math.cos((local*5-k)*Math.PI))/2;}
$('phaseIndex').textContent=['Collection','Interpolation','Proportion','Comparison'][phase];$('phaseTitle').textContent=['Explore the measured collection.','Move between measured forms.','Make local, legible changes.','Keep the designer in control.'][phase];$('phaseDetail').textContent=['223 unique profiles · 240 width samples each','Continuous interpolation · intermediate shapes are generated','Eight local PCHIP controls · outline and surface respond together','Select a sample. Adjust. Compare. Undo.'][phase];
let pos=Math.floor(local*239);scan.style.opacity=phase===1?1:0;let w=compute();scan.setAttribute('x1',180-w[pos]*140);scan.setAttribute('x2',180+w[pos]*140);scan.setAttribute('y1',15+pos/239*410);scan.setAttribute('y2',15+pos/239*410);camera.position.set(1.35+Math.sin(t*.08)*.5,.96+Math.sin(t*.06)*.12,3.05);desired=w;dirty=true;}
function play(){editing=false;playing=!playing;if(playing&&time>=48)time=0;$('play').textContent=playing?'Pause':'Play film';if(playing)film(time)}
$('play').onclick=play;$('restart').onclick=()=>{time=0;playing=true;trace=[];film(0);$('play').textContent='Pause'};$('seek').oninput=e=>{time=+e.target.value;playing=false;film(Math.min(time,47.999));shown=[...desired];$('play').textContent='Play film'};
$('record').onclick=()=>document.body.classList.toggle('record');$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.body.requestFullscreen();
window.addEventListener('keydown',e=>{if(['INPUT','SELECT'].includes(e.target.tagName))return;if(e.key.toLowerCase()==='r'){if(parent!==window)parent.postMessage({type:'toggleRecord'},'*');else $('record').click();}if(e.code==='Space'){e.preventDefault();play()}if(e.key==='Escape'){document.body.classList.remove('record');if(parent!==window)parent.postMessage({type:'exitRecord'},'*');}if(e.key.toLowerCase()==='e')enterEdit()});
let last=performance.now(),meshTick=0;film(0);sync();
function tick(now){let dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;if(playing){time=Math.min(48,time+dt);film(Math.min(time,47.999));if(time===48){playing=false;$('play').textContent='Replay film'}}
let delta=0;for(let i=0;i<240;i++){let d=desired[i]-shown[i];delta=Math.max(delta,Math.abs(d));shown[i]+=d*(1-Math.exp(-dt*11));}
if((dirty||delta>1e-5)&&now-meshTick>32){render(shown);meshTick=now;dirty=false;}
orbit.update();renderer.render(scene,camera);$('seek').value=time;$('clock').textContent='00:'+Math.floor(time).toString().padStart(2,'0')+' / 00:48';$('timeline').firstChild.style.width=time/48*100+'%';requestAnimationFrame(tick)}requestAnimationFrame(tick);
window.__MORPH__={samples:samples.length,engine,compute,choose,enterEdit,get state(){return snapshot()},get profile(){return shown},get time(){return time},get playing(){return playing},scene,camera,get meshes(){return scene.children.filter(x=>x.isMesh).length}};

window.addEventListener('message',e=>{if(e.data?.type==='record')document.body.classList.toggle('record',e.data.value);if(e.data?.type==='demo'){time=0;playing=e.data.value;if(playing)film(0)}});
