const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W,H,dpr;
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}addEventListener('resize',resize);resize();
const keys={};addEventListener('keydown',e=>{keys[e.key.toLowerCase]=true;keys[e.code]=true;if(e.key==' ')e.preventDefault()});addEventListener('keyup',e=>{keys[e.key.toLowerCase]=false;keys[e.code]=false});
const touch={left:false,right:false,nitro:false};
function bind(id,key){let el=document.getElementById(id);el.addEventListener('pointerdown',e=>{e.preventDefault();touch[key]=true});el.addEventListener('pointerup',()=>touch[key]=false);el.addEventListener('pointercancel',()=>touch[key]=false);el.addEventListener('pointerleave',()=>touch[key]=false)}bind('left','left');bind('right','right');bind('nitroBtn','nitro');
let started=false,paused=false,won=false,startTime=0,elapsed=0,lap=1,checkpoint=0,playerPos=6,heat=1,nitro=100,shake=0,courseProgress=0,totalProgress=0;
const track=[{x:-.08,y:.82},{x:.08,y:.70},{x:.28,y:.62},{x:.48,y:.70},{x:.68,y:.57},{x:.74,y:.38},{x:.60,y:.20},{x:.38,y:.15},{x:.18,y:.25},{x:.02,y:.40},{x:-.12,y:.55}];
let car={x:0,z:0,speed:0,steer:0},rivals=[],traffic=[],police=[];
function reset(){car={x:0,z:0,speed:0,steer:0};rivals=[];traffic=[];police=[];lap=1;checkpoint=0;elapsed=0;courseProgress=0;totalProgress=0;playerPos=6;nitro=100;heat=1;won=false;for(let i=0;i<5;i++)rivals.push({lane:(i%3-1)*.48,z:10+i*9,progress:10+i*10,speed:155+Math.random()*25,color:['#e9bd27','#d6d8d8','#1d7fbe','#b02a34','#20242a'][i],hit:false});for(let i=0;i<10;i++)traffic.push({lane:(i%3-1)*.48,z:70+i*38,speed:50+Math.random()*55,color:['#ddd','#222','#a8a8a8','#647782'][i%4]});police.push({lane:-1.2,z:-20,speed:0}, {lane:1.2,z:-35,speed:0})}
reset();
function project(x,z){let horizon=H*.36,depth=Math.max(.08,1-z/1100);let y=horizon+(1-depth)*(H-horizon)*1.10;let roadW=(H*.55)*depth;return{x:W/2+x*roadW,y,scale:depth,roadW}}
function roadCurve(z){return Math.sin((z+elapsed*0.02)*.018)*.55+Math.sin((z+elapsed*0.01)*.006)*.9}
function drawRoad(){let horizon=H*.36;let sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#090c12');sky.addColorStop(.38,'#18212c');sky.addColorStop(.39,'#24303b');sky.addColorStop(1,'#15171a');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);ctx.fillStyle='#f1c15a';for(let i=0;i<45;i++){let x=(i*137%W);let y=60+(i*83%(H*.25));ctx.globalAlpha=.2+(i%3)*.15;ctx.fillRect(x,y,2+(i%4),2+(i%4));}ctx.globalAlpha=1;
// skyline
for(let i=0;i<18;i++){let bw=35+(i*23%50),x=i*(W/18)-20,bh=35+(i*31%(H*.16));ctx.fillStyle=i%3?'#11161b':'#161b20';ctx.fillRect(x,horizon-bh,bw,bh);ctx.fillStyle='#d69a3a';for(let yy=horizon-bh+8;yy<horizon-4;yy+=11)for(let xx=x+7;xx<x+bw-5;xx+=12)if((xx+yy+i)%5<3)ctx.fillRect(xx,yy,4,5)}
// road strips
for(let i=0;i<55;i++){let z=i*24-(elapsed*180%24);let p1=project(-1.25,z),p2=project(1.25,z);let z2=z+24,p3=project(-1.25,z2),p4=project(1.25,z2);ctx.beginPath();ctx.moveTo(p1.x,p1.y);ctx.lineTo(p2.x,p2.y);ctx.lineTo(p4.x,p4.y);ctx.lineTo(p3.x,p3.y);ctx.fillStyle=i%2?'#25282b':'#202326';ctx.fill();
// shoulders
ctx.fillStyle=i%2?'#b6b9b3':'#7e1c20';ctx.fillRect(p1.x-p1.roadW*.035,p1.y,Math.max(2,p1.roadW*.07),p3.y-p1.y);ctx.fillRect(p2.x-p2.roadW*.035,p2.y,Math.max(2,p2.roadW*.07),p3.y-p2.y);
// lane lines
if(i%2===0){for(let lane of[-.42,.42]){let a=project(lane,z),b=project(lane,z2);ctx.strokeStyle='rgba(230,230,210,.55)';ctx.lineWidth=Math.max(1,a.scale*5);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}}
// lamps and fences
for(let i=0;i<14;i++){let z=i*85-(elapsed*180%85);if(z<10||z>1000)continue;for(let side of[-1,1]){let p=project(side*1.55,z);ctx.strokeStyle='#16191b';ctx.lineWidth=Math.max(2,p.scale*4);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,p.y-p.scale*140);ctx.stroke();ctx.fillStyle='#bdd3d5';ctx.beginPath();ctx.arc(p.x,p.y-p.scale*140,Math.max(2,p.scale*8),0,7);ctx.fill();ctx.fillStyle='rgba(185,220,225,.08)';ctx.beginPath();ctx.moveTo(p.x,p.y-p.scale*140);ctx.lineTo(p.x-side*p.scale*80,p.y);ctx.lineTo(p.x+side*p.scale*30,p.y);ctx.fill()}}}
function drawCar(x,y,scale,color,player=false,angle=0){ctx.save();ctx.translate(x,y);ctx.rotate(angle);let s=scale;ctx.fillStyle='rgba(0,0,0,.55)';ctx.beginPath();ctx.ellipse(0,s*18,s*38,s*12,0,0,7);ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-s*33,s*12);ctx.lineTo(-s*28,-s*10);ctx.lineTo(-s*18,-s*32);ctx.lineTo(s*18,-s*32);ctx.lineTo(s*28,-s*10);ctx.lineTo(s*33,s*12);ctx.quadraticCurveTo(0,s*31,-s*33,s*12);ctx.fill();ctx.fillStyle='#111820';ctx.beginPath();ctx.moveTo(-s*20,-s*11);ctx.lineTo(-s*14,-s*25);ctx.lineTo(s*14,-s*25);ctx.lineTo(s*20,-s*11);ctx.fill();ctx.fillStyle='#d10f18';ctx.fillRect(-s*24,s*7,s*13,s*5);ctx.fillRect(s*11,s*7,s*13,s*5);ctx.fillStyle='#050505';ctx.fillRect(-s*31,s*4,s*8,s*9);ctx.fillRect(s*23,s*4,s*8,s*9);if(player){ctx.fillStyle='#111';ctx.fillRect(-s*35,s*12,s*70,s*5);ctx.fillStyle='#dfe7ea';ctx.font=`${Math.max(8,s*12)}px Arial`;ctx.textAlign='center';ctx.fillText('MW',0,s*19)}ctx.restore()}
function update(dt){
 if(!started||paused)return;
 let accel=keys.ArrowUp||keys.KeyW||touch.nitro;
 let brake=keys.ArrowDown||keys.KeyS;
 if(accel) car.speed=Math.min(290,car.speed+110*dt); else car.speed=Math.max(0,car.speed-42*dt);
 if(brake) car.speed=Math.max(0,car.speed-190*dt);
 let boosting=keys.ShiftLeft||keys.ShiftRight||keys.Space||touch.nitro;
 if(boosting&&nitro>0&&car.speed>35){nitro=Math.max(0,nitro-24*dt);car.speed=Math.min(345,car.speed+150*dt);shake=2}else nitro=Math.min(100,nitro+5*dt);
 let steer=(keys.ArrowLeft||keys.KeyA||touch.left?-1:0)+(keys.ArrowRight||keys.KeyD||touch.right?1:0);
 car.steer+=(steer-car.steer)*7*dt;
 car.x+=car.steer*dt*(.55+car.speed/240);
 car.x=Math.max(-1.12,Math.min(1.12,car.x));
 elapsed+=dt*(.7+car.speed/250*.55);
 let playerAdvance=20+car.speed*.09;totalProgress+=dt*playerAdvance;courseProgress+=dt*playerAdvance;
 for(let r of rivals)r.progress+=dt*(20+r.speed*.09);
 if(courseProgress>=100){courseProgress=0;checkpoint++;if(checkpoint>=4){checkpoint=0;lap++;if(lap>2){finish(true);return}}}
 for(let r of rivals){
  r.progress+=dt*(20+r.speed*.09);
  r.z-=dt*(r.speed-car.speed*.55)/1.2;
  r.z+=Math.sin(elapsed*.7+r.z)*dt*.015;
  if(r.z<-20){r.z+=1100;r.hit=false}
  if(r.z>220)r.z-=1100;
  if(Math.abs(r.z-car.z)<18&&Math.abs(r.lane-car.x)<.38){car.speed*=.92;r.hit=true}
 }
 for(let t of traffic){
  t.z-=dt*(t.speed-car.speed*.42)/3.6;
  if(t.z<-20)t.z+=400;if(t.z>220)t.z-=400;
  if(Math.abs(t.z)<12&&Math.abs(t.lane-car.x)<.35){car.speed*=.82;shake=8}
 }
 for(let p of police){
  p.z-=dt*(105-car.speed*.35)/3.6;
  if(p.z<-40)p.z=140;if(p.z>180)p.z=-40;
  if(Math.abs(p.z)<14&&Math.abs(p.lane-car.x)<.4){heat=Math.min(5,heat+.8*dt);car.speed*=.95}else heat=Math.max(1,heat-dt*.12)
 }
 playerPos=1+rivals.filter(r=>r.progress>totalProgress).length;
 document.getElementById('lap').textContent=`LAP ${Math.min(lap,2)}/2`;
 document.getElementById('time').textContent=formatTime(elapsed);
 document.getElementById('speednum').textContent=Math.round(car.speed);
 document.getElementById('position').innerHTML=`<b>${playerPos}</b><small>/ 6</small>`;
 document.getElementById('nitro').firstElementChild.style.width=nitro+'%';
 document.getElementById('checkpoint').textContent=lap===2?'FINAL LAP':`CHECKPOINT ${checkpoint+1}/4`;
 [...document.querySelectorAll('#heatDots i')].forEach((d,i)=>d.classList.toggle('hot',i<heat));shake*=.85;
}
function formatTime(s){let m=Math.floor(s/60),sec=Math.floor(s%60),ms=Math.floor((s%1)*1000);return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}.${String(ms).padStart(3,'0')}`}
function draw(){ctx.save();if(shake>1)ctx.translate((Math.random()-5)*shake*.3,(Math.random()-5)*shake*.3);drawRoad();let objects=[];for(let r of rivals)objects.push({...r,y:r.z,type:'rival'});for(let t of traffic)objects.push({...t,y:t.z,type:'traffic'});for(let p of police)objects.push({...p,y:p.z,type:'police'});objects.sort((a,b)=>b.y-a.y);for(let o of objects){if(o.y<-10||o.y>190)continue;let p=project(o.lane,o.y);let sc=p.scale*1.15;if(o.type==='police')drawPolice(p.x,p.y,sc,'#e9e9e7');else drawCar(p.x,p.y,sc,o.color||'#333',false,o.hit?0.08:0)}drawCar(W/2+car.steer*-18,H*.82,Math.min(1.45,H/700),nitro<100?'#9da5a8':'#bfc5c5',true,car.steer*.04);if(nitro<100&&(keys.ShiftLeft||keys.ShiftRight||keys.Space||touch.nitro)){ctx.fillStyle='rgba(90,210,255,.45)';ctx.beginPath();ctx.moveTo(W/2-35,H*.86);ctx.lineTo(W/2-18,H*.98);ctx.lineTo(W/2,H*.86);ctx.fill();ctx.beginPath();ctx.moveTo(W/2+35,H*.86);ctx.lineTo(W/2+18,H*.98);ctx.lineTo(W/2,H*.86);ctx.fill()}ctx.restore();drawMinimap()}
function drawPolice(x,y,s,color){drawCar(x,y,s,color,false);ctx.fillStyle='#e21b28';ctx.fillRect(x-s*18,y-s*38,s*36,s*5);ctx.fillStyle='#e21b28';ctx.globalAlpha=.5+Math.sin(performance.now()/80)*.5;ctx.fillRect(x-s*32,y-s*44,s*64,s*2);ctx.globalAlpha=1}
function drawMinimap(){let m=document.getElementById('map'),c=m.getContext('2d');c.clearRect(0,0,190,150);c.strokeStyle='rgba(180,190,195,.35)';c.lineWidth=18;c.beginPath();c.moveTo(25,125);c.quadraticCurveTo(65,130,75,95);c.quadraticCurveTo(85,55,125,70);c.quadraticCurveTo(160,82,165,35);c.quadraticCurveTo(165,10,145,8);c.stroke();c.strokeStyle='#79828a';c.lineWidth=2;c.beginPath();c.moveTo(25,125);c.quadraticCurveTo(65,130,75,95);c.quadraticCurveTo(85,55,125,70);c.quadraticCurveTo(160,82,165,35);c.quadraticCurveTo(165,10,145,8);c.stroke();c.fillStyle='#fff';let py=125-(elapsed*8%117);c.beginPath();c.arc(25+(elapsed*1.0%140),py,5,0,7);c.fill();c.fillStyle='#e31b23';for(let i=0;i<rivals.length;i++){let rx=35+i*25,ry=90-(i*13)%75;c.beginPath();c.arc(rx,ry,3,0,7);c.fill()}}
function finish(success){if(won)return;won=true;paused=true;let f=document.getElementById('finish');f.style.display='flex';document.getElementById('finishBadge').textContent=success?'RACE COMPLETE':'RUN TERMINATED';document.getElementById('finishTitle').innerHTML=success?'BLACKLIST<br><em>TAKEN</em>':'WRECKED<br><em>OUT</em>';document.getElementById('finishText').textContent=success?`Position ${playerPos} • Time ${formatTime(elapsed)} • Heat ${Math.ceil(heat)}X`:'Repair and return to the streets.'}
document.getElementById('startBtn').onclick=()=>{document.getElementById('start').style.display='none';reset();started=true;paused=false;startTime=performance.now()};document.getElementById('again').onclick=()=>{document.getElementById('finish').style.display='none';reset();started=true;paused=false};
function loop(now){let dt=Math.min(.033,(now-(loop.last||now))/1000);loop.last=now;update(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);
