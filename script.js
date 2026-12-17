{
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const W=1280,H=720,HORIZON=400,DT=1/60,RATE=20,GR=36,TOOL_TIME=8;
const rad=d=>d*Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const motionMQ=window.matchMedia?window.matchMedia('(prefers-reduced-motion:reduce)'):null;
let reducedMotion=Boolean(motionMQ&&motionMQ.matches);
if(motionMQ&&motionMQ.addEventListener)motionMQ.addEventListener('change',e=>{reducedMotion=e.matches});

/* ---------- chapters ---------- */
// glyph: [x,y,swingX,speed,phase]. drain: charge lost per second in the dark. gust/cloud: [min,max] seconds between events.
const M2=[[420,610],[860,610]],M3=[[300,612],[640,650],[980,612]];
const LEVELS=[
 {key:'Dawn',     ch:'Chapter 1 · First Light',      col:'#f7a47a',mirrors:M2,glyphs:[[450,205,0,0,0],[830,205,0,0,0]],day:60,drain:0,gust:null,cloud:null,double:0,tools:{lock:0,ward:0},par:15,
  sky:['#40406e','#c8789a','#f6c58c'],sand:0},
 {key:'Morning',  ch:'Chapter 2 · Wandering Glyphs', col:'#f6c453',mirrors:M2,glyphs:[[380,225,70,.5,0],[640,155,90,.4,2],[900,225,70,.55,4]],day:60,drain:0,gust:null,cloud:null,double:0,tools:{lock:1,ward:0},par:25,
  sky:['#3f7cc2','#8fc2e8','#f3e3c0'],sand:0},
 {key:'Noon',     ch:'Chapter 3 · The Hungry Stones',col:'#ffe08a',mirrors:M3,glyphs:[[360,215,90,.5,1],[640,145,90,.6,3],[920,215,90,.55,5]],day:60,drain:4,gust:null,cloud:null,double:0,tools:{lock:1,ward:0},par:30,
  sky:['#4d8fd1','#a9d4f0','#fff2cf'],sand:0},
 {key:'Afternoon',ch:'Chapter 4 · The Haboob',       col:'#e08a3c',mirrors:M3,glyphs:[[300,225,70,.5,0],[520,155,70,.6,2],[760,155,70,.55,4],[980,225,70,.65,1]],day:70,drain:4,gust:[6,8],cloud:null,double:0,tools:{lock:1,ward:1},par:40,
  sky:['#8a6a52','#c99a6a','#e8c08a'],sand:90},
 {key:'Dusk',     ch:'Chapter 5 · The Eclipse',      col:'#c45a8a',mirrors:M3,glyphs:[[300,215,90,.6,0],[520,145,90,.7,2],[760,145,90,.65,4],[980,215,90,.75,1]],day:70,drain:6,gust:[4,6],cloud:[8,11],double:.3,tools:{lock:1,ward:2},par:50,
  sky:['#2a1c48','#8a3a6a','#e8805a'],sand:160}
];

/* ---------- story: T title card, N narrator, A Tara (apprentice), S Sefu (old keeper) ---------- */
const STORY=[
 [['T','Chapter 1','First Light'],
  ['N','The Sun Temple of Kesh, at dawn. For the first time in a hundred years, the Heart Crystal is going dark.'],
  ['S','Tara, the glyph stones are asleep. Only sunlight can wake them, and only a wakened crystal can fill our well.'],
  ['S','Touch a mirror, then point where the light should go. Hold the beam on a glyph until its ring is full.'],
  ['A','Like catching the sun in a cup. I can do that, Grandfather.']],
 [['T','Chapter 2','Wandering Glyphs'],
  ['N','Mid-morning. The wakened stones hum softly… and the others begin to drift across the sky.'],
  ['S','When the sun climbs, the old stones wander. Follow them with your light.'],
  ['S','Take this Sun-Lock charm. Press Q and your chosen mirror will follow a glyph by itself, for a little while.'],
  ['A','One charm. I’ll save it for when I really need it.']],
 [['T','Chapter 3','The Hungry Stones'],
  ['N','Noon. Heat shimmers on the flagstones. A third mirror is uncovered.'],
  ['S','At noon the glyphs are hungry. Leave one in the dark and its light drains away.'],
  ['A','So I can’t half-finish one and forget it. Feed them all, then finish them.'],
  ['S','Three mirrors, three glyphs. Quick hands, child.']],
 [['T','Chapter 4','The Haboob'],
  ['N','Afternoon. A wall of sand rises on the horizon: the haboob.'],
  ['S','The storm wind will shove your mirrors off their aim. When you see the warning, be ready to fix it.'],
  ['S','And take my Sky Ward. Press E and no wind or cloud can touch the temple for a few breaths.'],
  ['A','Grandfather… was it this hard for you, a hundred years ago?'],
  ['S','Harder. I was slower than you.']],
 [['T','Chapter 5','The Eclipse'],
  ['N','Dusk. The moon slides toward the sun. Clouds of dust roll across the light.'],
  ['S','When the eclipse is full, no light will reach Kesh for a hundred years. This is our last chance.'],
  ['A','Four glyphs, wind, clouds… and only a few minutes of sun.'],
  ['S','Then don’t waste a single ray. Go, Keeper Tara!']]
];
const ENDING=[
 ['T','Epilogue','The Sunwell'],
 ['N','The last glyph blazes. Four beams meet in the Heart Crystal…'],
 ['N','…and light pours down into the Sunwell. Water rises in the oasis for the first time in a season.'],
 ['S','A hundred more years of water. You did what this old man could not.'],
 ['A','We did it together. Now… can I sleep until noon tomorrow?'],
 ['S','Ha! Until dawn. The sun waits for no one.'],
 ['T','The End','Thank you for playing Glyph Heliostat']
];
const LOSE_LINES=['The sun rises again tomorrow, child. Try again.','Even I lost the light many times. Again.','Breathe. Aim. The stones are patient.','Closer than you think. Once more.'];

/* ---------- progress ---------- */
let prog={stars:[],score:[]};
try{const p=JSON.parse(localStorage.getItem('gh-prog')||'null');if(p&&p.stars)prog=p}catch(e){}
const save=()=>{try{localStorage.setItem('gh-prog',JSON.stringify(prog))}catch(e){}};
const unlocked=i=>i===0||(prog.stars[i-1]||0)>0;

let muted=false;
try{muted=localStorage.getItem('gh-muted')==='1'}catch(e){}
const bMute=document.getElementById('bMute');
function syncMute(){if(!bMute)return;bMute.textContent=muted?'Sound: Off (M)':'Sound: On (M)';bMute.setAttribute('aria-pressed',muted?'true':'false')}
function toggleMute(){muted=!muted;try{localStorage.setItem('gh-muted',muted?'1':'0')}catch(e){}syncMute()}
syncMute();
const bStart=document.getElementById('bStart'),bRestart=document.getElementById('bRestart'),bPause=document.getElementById('bPause'),bLevels=document.getElementById('bLevels'),bSkip=document.getElementById('bSkip'),bReset=document.getElementById('bReset'),liveStatus=document.getElementById('liveStatus');
let resetArmed=false,resetTimer=null;
function syncReset(){if(!bReset)return;bReset.textContent=resetArmed?'Confirm reset?':'Reset progress';bReset.disabled=!(prog.stars.some(Boolean)||prog.score.some(Boolean))}
function announce(msg){if(liveStatus)liveStatus.textContent=msg}
function syncButtons(){
  if(bStart)bStart.textContent=S==='MENU'?'Start chapter (Enter)':S==='STORY'?'Continue (Enter)':S==='RESULT'?'Next chapter (Enter)':S==='LOSE'?'Retry (Enter)':'Continue (Enter)';
  if(bRestart)bRestart.disabled=(S==='MENU'||S==='STORY');
  if(bPause){bPause.disabled=(S!=='PLAY');bPause.textContent=paused?'Resume (Esc)':'Pause (Esc)'}
  if(bLevels)bLevels.disabled=(S==='MENU');
  if(bSkip)bSkip.disabled=(S!=='STORY');
  syncReset();
}
let S='MENU',lvl=0,G=null,paused=false,sel=0,btns=[],menuSel=0,story=null,drag=false,dragId=null,hoverPos=null,hoverMirror=-1,hoverCard=-1;
function endDrag(){drag=false;if(dragId!==null){try{if(cv.hasPointerCapture(dragId))cv.releasePointerCapture(dragId)}catch(e){}dragId=null}}
syncButtons();

function loadLevel(i){
  lvl=i;const c=LEVELS[i];
  G={c,t:0,anim:0,hold:0,ended:false,fx:[],sparks:[],ripples:[],shake:0,tools:{...c.tools},ward:0,
     mirrors:c.mirrors.map(([x,y],k)=>({x,y,px:x,py:y-78,a:rad(-90+(k-(c.mirrors.length-1)/2)*25),lock:null,shake:0,beam:null})),
     glyphs:c.glyphs.map(([x,y,sx,sp,ph],k)=>({x0:x,y0:y,x,y,sx,sp,ph,charge:0,awake:false,lit:0,sym:k%5})),
     gusts:[],nextGust:c.gust?c.gust[0]:Infinity,cloud:null,nextCloud:c.cloud?c.cloud[0]:Infinity,ending:false};
  sel=0;paused=false;endDrag();posGlyphs();G.mirrors.forEach(m=>{m.beam=beam(m)});
}
function startLevel(i,withStory){loadLevel(i);if(withStory){story={lines:STORY[i],idx:0,ch:0,after:'play'};S='STORY'}else S='PLAY';syncButtons()}
function startEnding(){G.ending=true;G.glyphs.forEach(g=>{g.charge=100;g.awake=true});G.endT=null;story={lines:ENDING,idx:0,ch:0,after:'menu'};S='STORY';syncButtons()}

/* ---------- geometry ---------- */
function sunPos(){const p=clamp(G.t/G.c.day,0,1);return[120+1040*p,340-250*Math.sin(Math.PI*p)]}
function posGlyphs(){G.glyphs.forEach(g=>{g.x=g.x0+g.sx*Math.sin(G.t*g.sp+g.ph);g.y=g.y0+10*Math.sin(G.t*g.sp*1.3+g.ph)})}
const clampAim=a=>clamp(a,rad(-172),rad(-8));
function aimAt(m,x,y){m.a=clampAim(Math.atan2(y-m.py,x-m.px));m.beam=beam(m)}
function sunBlocked(){return G.cloud&&!G.cloud.warded&&G.t>=G.cloud.at&&G.t<G.cloud.at+2.6}
function beam(m){ // returns end point and glyph hit
  const dx=Math.cos(m.a),dy=Math.sin(m.a);let best=null,bt=1e9;
  for(const g of G.glyphs){if(g.awake)continue;const ox=g.x-m.px,oy=g.y-m.py,t=ox*dx+oy*dy;if(t<=0)continue;const d=Math.abs(ox*dy-oy*dx);if(d<GR&&t<bt){bt=t;best=g}}
  const len=best?bt:1600;return{x:m.px+dx*len,y:m.py+dy*len,g:best};
}

/* ---------- tools ---------- */
function sunLock(){
  if(S!=='PLAY'||paused)return;
  if(G.tools.lock<=0){beep(90);float(W/2,90,'No Sun-Lock charms left','#ff8a6a');return}
  const m=G.mirrors[sel],cand=G.glyphs.filter(g=>!g.awake);if(!cand.length)return;
  const g=cand.sort((a,b)=>Math.abs(Math.atan2(a.y-m.py,a.x-m.px)-m.a)-Math.abs(Math.atan2(b.y-m.py,b.x-m.px)-m.a))[0];
  m.lock={g,t:TOOL_TIME};G.tools.lock--;float(m.px,m.py-40,'SUN-LOCK','#ffe08a');chime([660,880]);announce(`Sun-Lock activated on mirror ${sel+1}`);
}
function skyWard(){
  if(S!=='PLAY'||paused)return;
  if(G.tools.ward<=0){beep(90);float(W/2,90,'No Sky Ward left','#ff8a6a');return}
  if(G.ward>0)return;G.tools.ward--;G.ward=TOOL_TIME;float(W/2,90,'SKY WARD','#9fe3ff');chime([440,554,659]);announce('Sky Ward activated for 8 seconds');
}
function float(x,y,text,col){G.fx.push({x,y,text,col,t:0})}

/* ---------- update ---------- */
function update(dt){
  if(!G)return;
  if(S==='STORY'){if(!story)return;G.anim+=dt;const ln=story.lines[story.idx];if(ln)story.ch=Math.min(ln[0]==='T'?99:ln[1].length,story.ch+dt*48);
    if(!G.ending){G.t=Math.min(G.t+dt*.3,G.c.day*.1)}posGlyphs();return}
  if(S==='RESULT'||S==='LOSE'){G.anim+=dt;return}
  if(S!=='PLAY'||paused)return;
  const c=G.c;G.t+=dt;G.anim+=dt;G.ward=Math.max(0,G.ward-dt);posGlyphs();
  // wind gusts shove mirrors
  if(c.gust&&G.t>=G.nextGust){
    const n=Math.random()<c.double?2:1,pool=G.mirrors.map((m,i)=>i);
    for(let k=0;k<n&&pool.length;k++){const i=pool.splice(Math.floor(Math.random()*pool.length),1)[0];G.gusts.push({i,at:G.t+1.4,dir:Math.random()<.5?-1:1})}
    G.nextGust=G.t+rnd(c.gust[0],c.gust[1]);
  }
  G.gusts=G.gusts.filter(g=>{if(G.t<g.at)return true;const m=G.mirrors[g.i];
    if(G.ward>0){float(m.px,m.py-40,'WARDED','#9fe3ff');return false}
    m.a=clampAim(m.a+g.dir*rad(rnd(18,28)));m.shake=.5;G.shake=.25;beep(140);float(m.px,m.py-40,'GUST!','#ffb070');return false});
  // clouds cover the sun
  if(c.cloud&&!G.cloud&&G.t>=G.nextCloud){G.cloud={at:G.t+1.5,warded:false,wardedAt:0}}
  if(G.cloud&&!G.cloud.warded&&G.t>=G.cloud.at&&G.ward>0){G.cloud.warded=true;G.cloud.wardedAt=G.t;float(W/2,90,'Ward scattered the cloud','#9fe3ff')}
  if(G.cloud&&(G.cloud.warded?G.t>G.cloud.wardedAt+.6:G.t>G.cloud.at+2.6)){G.cloud=null;G.nextCloud=G.t+rnd(c.cloud[0],c.cloud[1])}
  // mirrors and beams
  const dark=sunBlocked();G.glyphs.forEach(g=>g.lit=0);
  G.mirrors.forEach(m=>{m.shake=Math.max(0,m.shake-dt);
    if(m.lock){m.lock.t-=dt;if(m.lock.t<=0||m.lock.g.awake)m.lock=null;else aimAt(m,m.lock.g.x,m.lock.g.y)}
    const b=beam(m);m.beam=b;if(!dark&&b.g){b.g.lit++;if(Math.random()<.45)G.sparks.push({x:b.x,y:b.y,vx:rnd(-55,55),vy:rnd(-70,15),t:0,life:rnd(.25,.45),r:rnd(1.5,3),col:'#ffe89a'})}});
  G.glyphs.forEach(g=>{if(g.awake)return;
    if(g.lit)g.charge+=RATE*g.lit*dt;else g.charge=Math.max(0,g.charge-c.drain*dt);
    if(g.charge>=100){g.charge=100;g.awake=true;float(g.x,g.y-56,'AWAKE!','#ffe08a');chime([784,988]);G.shake=.15;announce(`${G.glyphs.filter(x=>x.awake).length} of ${G.glyphs.length} glyphs awake`);
      for(let k=0;k<16;k++){const a=k*Math.PI/8+rnd(-.15,.15),sp=rnd(80,170);G.sparks.push({x:g.x,y:g.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,t:0,life:rnd(.45,.75),r:rnd(2.2,4),col:k%2?'#fff4b8':'#ffd15c'})}}});
  G.fx=G.fx.filter(f=>(f.t+=dt)<1.4);G.sparks=G.sparks.filter(p=>{p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=90*dt;return p.t<p.life});G.ripples=G.ripples.filter(r=>(r.t+=dt)<.35);G.shake=Math.max(0,G.shake-dt);
  if(G.glyphs.every(g=>g.awake)){G.hold+=dt;if(G.hold>.6)end(true)}
  else if(G.t>=c.day)end(false,lvl===4?'The eclipse swallowed the sun before every glyph woke.':'The sun set before every glyph woke.');
}
function end(win,why){
  if(G.ended)return;G.ended=true;G.why=why||'';G.time=G.t;
  if(win){const c=G.c,left=G.tools.lock+G.tools.ward;
    G.stars=G.t<=c.par?3:G.t<=c.par*1.6?2:1;
    G.score=Math.max(100,Math.round(1000+left*200+(c.day-G.t)*10));
    G.newBest=!(prog.score[lvl]>=G.score);
    prog.stars[lvl]=Math.max(prog.stars[lvl]||0,G.stars);prog.score[lvl]=Math.max(prog.score[lvl]||0,G.score);save();
    S='RESULT';chime([523,659,784,1046]);announce(`${G.c.key} complete with ${G.stars} stars`);
  }else{G.radio=pick(LOSE_LINES);S='LOSE';chime([330,247,196]);announce(G.why||'Chapter failed')}
  syncButtons();
}

/* ---------- story flow ---------- */
function storyNext(){
  if(!story)return;
  const ln=story.lines[story.idx];
  if(ln&&ln[0]!=='T'&&story.ch<ln[1].length){story.ch=ln[1].length;return}
  story.idx++;story.ch=0;beep(1200);if(G.ending&&story.idx===2)G.endT=G.anim;
  if(story.idx>=story.lines.length)storyDone();
}
function storyDone(){if(story.after==='play'){loadLevel(lvl);S='PLAY'}else{S='MENU';G=null;menuSel=LEVELS.length-1}story=null;syncButtons()}

/* ---------- drawing helpers ---------- */
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function label(s,x,y,c,sz,al='center',w=600,fam='Barlow'){ctx.fillStyle=c;ctx.font=`${w} ${sz}px ${fam},sans-serif`;ctx.textAlign=al;ctx.fillText(s,x,y)}
const title=(s,x,y,c,sz,al='center')=>label(s,x,y,c,sz,al,700,'Cinzel');
function wrap(s,x,y,maxW,lh,c,sz,style=''){ctx.font=`${style} 500 ${sz}px Barlow,sans-serif`;ctx.fillStyle=c;ctx.textAlign='left';
  let line='',yy=y;for(const wd of s.split(' ')){const t=line?line+' '+wd:wd;if(ctx.measureText(t).width>maxW&&line){ctx.fillText(line,x,yy);line=wd;yy+=lh}else line=t}ctx.fillText(line,x,yy)}
const dunes=[[0,HORIZON-30],[160,HORIZON-70],[330,HORIZON-40],[520,HORIZON-85],[700,HORIZON-50],[900,HORIZON-95],[1100,HORIZON-45],[1280,HORIZON-75]];
const STARS=Array.from({length:28},(_,k)=>[(k*173+41)%W,18+(k*67)%(HORIZON-170),k%3===0?1.8:1.1,k*.9]);

/* ---------- scene ---------- */
function drawSky(){
  const dawn=G.ending&&story&&story.idx>=2,s=dawn?['#2c4a7a','#e08a6a','#f8d49a']:G.c.sky;
  const g=ctx.createLinearGradient(0,0,0,HORIZON);g.addColorStop(0,s[0]);g.addColorStop(.6,s[1]);g.addColorStop(1,s[2]);ctx.fillStyle=g;ctx.fillRect(0,0,W,HORIZON);
  if((lvl===0||lvl===4)&&!dawn){const base=lvl===4?.55:.28;STARS.forEach(([sx0,sy0,r,ph])=>{const tw=reducedMotion?1:.65+.35*Math.sin(G.anim*2.4+ph);ctx.fillStyle=`rgba(255,244,214,${base*tw})`;ctx.beginPath();ctx.arc(sx0,sy0,r,0,7);ctx.fill()})}
  // sun
  const[sx,sy]=G.ending?[640,150]:sunPos(),dark=!G.ending&&sunBlocked();
  const hg=ctx.createRadialGradient(sx,sy,10,sx,sy,170);hg.addColorStop(0,dark?'rgba(255,230,160,.15)':'rgba(255,236,170,.7)');hg.addColorStop(1,'rgba(255,220,150,0)');
  ctx.fillStyle=hg;ctx.fillRect(sx-170,sy-170,340,340);
  ctx.fillStyle=dark?'#bba27a':'#fff4c8';ctx.beginPath();ctx.arc(sx,sy,38,0,7);ctx.fill();
  if(lvl===4&&!G.ending){const p=clamp(G.t/G.c.day,0,1);ctx.fillStyle='#1a1226';ctx.beginPath();ctx.arc(sx-80+80*p,sy+6-6*p,37,0,7);ctx.fill()}
  // cloud
  if(G.cloud&&!G.ending){const w=G.cloud.warded,wp=w?clamp((G.t-G.cloud.wardedAt)/.6,0,1):0,inC=!w&&G.t>=G.cloud.at&&G.t<G.cloud.at+2.6,warn=!w&&G.t<G.cloud.at;
    const cx=(inC||w)?sx:sx-220+220*clamp(1-(G.cloud.at-G.t)/1.5,0,1),cy=sy-wp*45,alpha=w?.65*(1-wp):(inC?.85:.55);
    ctx.fillStyle=`rgba(70,55,60,${alpha})`;[[0,0,60],[-50,12,42],[50,12,46],[-20,-24,40],[28,-20,38]].forEach(([dx,dy,r])=>{ctx.beginPath();ctx.arc(cx+dx*(1+wp*.7),cy+dy*(1+wp*.4),r*(1-wp*.35),0,7);ctx.fill()});
    if(warn)title('CLOUD!',sx,sy-70,'#ffe08a',24)}
  // dunes and temple
  ctx.fillStyle='rgba(150,96,60,.55)';ctx.beginPath();ctx.moveTo(0,HORIZON);dunes.forEach(([x,y],i)=>i?ctx.quadraticCurveTo((dunes[i-1][0]+x)/2,y-20,x,y):ctx.lineTo(x,y));ctx.lineTo(W,HORIZON);ctx.fill();
  temple();
}
function temple(){
  const x=640,y=HORIZON;ctx.save();ctx.translate(x,y);ctx.scale(.85,.78);ctx.translate(-x,-y);ctx.fillStyle='#9a6a40';ctx.fillRect(x-250,y-120,500,120);ctx.fillStyle='#b27c4a';ctx.fillRect(x-270,y-140,540,24);
  ctx.fillStyle='#7a5030';for(let k=0;k<8;k++)ctx.fillRect(x-226+k*62,y-114,22,114);
  ctx.fillStyle='#5e3c22';roundRect(x-44,y-96,88,96,40);ctx.fill();
  // heart crystal on its altar
  const awake=G.glyphs.filter(g=>g.awake).length/G.glyphs.length,glow=G.ending?1:awake;
  ctx.fillStyle='#c9925a';ctx.fillRect(x-60,y-8,120,22);ctx.fillRect(x-40,y-22,80,16);
  const cg=ctx.createRadialGradient(x,y-60,4,x,y-60,90+60*glow);cg.addColorStop(0,`rgba(150,240,255,${.25+.6*glow})`);cg.addColorStop(1,'rgba(120,220,255,0)');ctx.fillStyle=cg;ctx.fillRect(x-160,y-200,320,240);
  ctx.fillStyle=mixc('#3a5a6a','#bff6ff',glow);ctx.beginPath();ctx.moveTo(x,y-104);ctx.lineTo(x+24,y-62);ctx.lineTo(x,y-22);ctx.lineTo(x-24,y-62);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.45)';ctx.beginPath();ctx.moveTo(x,y-104);ctx.lineTo(x+8,y-62);ctx.lineTo(x,y-22);ctx.closePath();ctx.fill();ctx.restore();
}
function mixc(a,b,k){const p=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),A=p(a),B=p(b);return'#'+A.map((v,i)=>Math.round(v+(B[i]-v)*k).toString(16).padStart(2,'0')).join('')}
let floorCache=null;
function buildFloorCache(){
  const c=document.createElement('canvas');c.width=W;c.height=H;const f=c.getContext('2d');
  if(!f)return null;
  const g=f.createLinearGradient(0,HORIZON,0,H);g.addColorStop(0,'#c99a66');g.addColorStop(1,'#8a5e38');f.fillStyle=g;f.fillRect(0,HORIZON+14,W,H-HORIZON);
  f.strokeStyle='rgba(90,56,30,.35)';f.lineWidth=1.5;
  for(let k=-10;k<=10;k++){f.beginPath();f.moveTo(640+k*40,HORIZON+14);f.lineTo(640+k*170,H);f.stroke()}
  for(let k=1;k<9;k++){const y=HORIZON+14+(H-HORIZON)*(k/9)**1.6;f.beginPath();f.moveTo(0,y);f.lineTo(W,y);f.stroke()}
  f.fillStyle='#6a4428';f.beginPath();f.ellipse(640,470,150,26,0,0,7);f.fill();
  [[70,700,1],[1210,700,1],[190,560,.75],[1090,560,.75]].forEach(([x,y,s])=>{f.fillStyle='#a8743f';f.beginPath();f.moveTo(x-22*s,y);f.lineTo(x-14*s,y-230*s);f.lineTo(x,y-260*s);f.lineTo(x+14*s,y-230*s);f.lineTo(x+22*s,y);f.fill();
    f.fillStyle='#7f5530';f.beginPath();f.moveTo(x,y-260*s);f.lineTo(x+14*s,y-230*s);f.lineTo(x+22*s,y);f.lineTo(x,y);f.fill();
    f.strokeStyle='rgba(60,36,18,.6)';f.lineWidth=2;f.beginPath();f.arc(x-4*s,y-170*s,7*s,0,7);f.stroke()});
  return c;
}
function drawFloor(){
  if(!floorCache)floorCache=buildFloorCache();
  if(floorCache)ctx.drawImage(floorCache,0,0);
  // sunwell pool water
  const fill=G.ending&&G.endT!=null?clamp((G.anim-G.endT)/3,0,1):0;
  ctx.fillStyle=`rgba(90,190,230,${.15+.7*fill})`;ctx.beginPath();ctx.ellipse(640,470,140*(.3+.7*fill),22*(.3+.7*fill),0,0,7);ctx.fill();
}
const SYM=[
 (x,y)=>{ctx.beginPath();ctx.arc(x,y,12,0,7);ctx.moveTo(x+3,y);ctx.arc(x,y,3,0,7);ctx.stroke()},
 (x,y)=>{ctx.beginPath();ctx.moveTo(x,y-14);ctx.lineTo(x+13,y+10);ctx.lineTo(x-13,y+10);ctx.closePath();ctx.moveTo(x+5,y+2);ctx.arc(x,y+2,5,0,7);ctx.stroke()},
 (x,y)=>{ctx.beginPath();for(let k=0;k<3;k++){ctx.moveTo(x-14,y-8+k*8);ctx.quadraticCurveTo(x-7,y-14+k*8,x,y-8+k*8);ctx.quadraticCurveTo(x+7,y-2+k*8,x+14,y-8+k*8)}ctx.stroke()},
 (x,y)=>{ctx.beginPath();ctx.moveTo(x,y-14);ctx.lineTo(x,y+14);ctx.moveTo(x-12,y-6);ctx.lineTo(x+12,y-6);ctx.moveTo(x-8,y+8);ctx.lineTo(x+8,y+8);ctx.stroke()},
 (x,y)=>{ctx.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3;ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*13,y+Math.sin(a)*13)}ctx.stroke()}];
function drawGlyph(g){
  const x=g.x,y=g.y,p=g.charge/100;
  if(g.awake||g.lit){const gg=ctx.createRadialGradient(x,y,10,x,y,GR*2.4);gg.addColorStop(0,`rgba(255,220,120,${g.awake?.8:.45})`);gg.addColorStop(1,'rgba(255,210,120,0)');ctx.fillStyle=gg;ctx.fillRect(x-GR*2.4,y-GR*2.4,GR*4.8,GR*4.8)}
  ctx.fillStyle=g.awake?'#ffd773':'#7a5a3c';ctx.beginPath();ctx.arc(x,y,GR,0,7);ctx.fill();
  ctx.fillStyle=g.awake?'#ffeab0':'#8d6a48';ctx.beginPath();ctx.arc(x,y,GR-6,0,7);ctx.fill();
  ctx.strokeStyle=g.awake?'#8a4a10':(g.lit?'#ffe08a':'#4a3220');ctx.lineWidth=3;SYM[g.sym](x,y);
  ctx.strokeStyle='rgba(30,18,8,.55)';ctx.lineWidth=7;ctx.beginPath();ctx.arc(x,y,GR+9,0,7);ctx.stroke();
  const draining=G.c.drain>0&&!g.awake&&!g.lit&&g.charge>0;
  if(p>0){ctx.strokeStyle=g.awake?'#fff1b8':(draining?'#ff8c5a':'#ffcf5a');ctx.lineWidth=7;ctx.beginPath();ctx.arc(x,y,GR+9,-Math.PI/2,-Math.PI/2+p*6.283);ctx.stroke()}
  if(draining){const pulse=.45+.4*Math.sin(G.anim*8);ctx.strokeStyle=`rgba(255,120,80,${pulse})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,GR+15,0,7);ctx.stroke()}
  if(g.awake)for(let k=0;k<8;k++){const a=k*Math.PI/4+G.anim*.6;ctx.strokeStyle='rgba(255,230,150,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*(GR+16),y+Math.sin(a)*(GR+16));ctx.lineTo(x+Math.cos(a)*(GR+26),y+Math.sin(a)*(GR+26));ctx.stroke()}
}
function drawBeams(){
  if(G.ending){if(G.endT==null&&(!story||story.idx<1))return;
    G.glyphs.forEach(g=>{glowLine(g.x,g.y,640,HORIZON-48,'255,225,140')});return}
  if(sunBlocked()||S==='STORY')return;const[sx,sy]=sunPos();
  G.mirrors.forEach(m=>{ctx.strokeStyle='rgba(255,240,190,.28)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(m.px,m.py);ctx.stroke();
    const b=m.beam||beam(m);glowLine(m.px,m.py,b.x,b.y,b.g?'255,225,120':'255,240,200');
    if(b.g){ctx.fillStyle='rgba(255,250,220,.9)';ctx.beginPath();ctx.arc(b.x,b.y,6,0,7);ctx.fill()}});
}
function glowLine(x1,y1,x2,y2,rgb){ctx.lineCap='round';ctx.strokeStyle=`rgba(${rgb},.25)`;ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  ctx.strokeStyle=`rgba(${rgb},.95)`;ctx.lineWidth=3;ctx.stroke();ctx.lineCap='butt'}
function drawMirror(m,i){
  const sh=!reducedMotion&&m.shake>0?Math.sin(G.anim*60)*4*m.shake:0,x=m.x+sh,y=m.y;
  ctx.fillStyle='rgba(40,24,10,.35)';ctx.beginPath();ctx.ellipse(x,y+6,46,12,0,0,7);ctx.fill();
  ctx.fillStyle='#b8834e';ctx.beginPath();ctx.moveTo(x-34,y);ctx.lineTo(x-22,y-60);ctx.lineTo(x+22,y-60);ctx.lineTo(x+34,y);ctx.fill();
  ctx.fillStyle='#93643a';ctx.beginPath();ctx.moveTo(x+6,y-60);ctx.lineTo(x+22,y-60);ctx.lineTo(x+34,y);ctx.lineTo(x+10,y);ctx.fill();
  ctx.fillStyle='#d9a96a';ctx.fillRect(x-28,y-68,56,10);
  // mirror plate, oriented by the true reflection law: normal ∝ (incoming − outgoing)
  const[sx,sy]=sunPos(),il=Math.hypot(m.px-sx,m.py-sy),ix=(m.px-sx)/il,iy=(m.py-sy)/il,ox=Math.cos(m.a),oy=Math.sin(m.a);
  let nx=ix-ox,ny=iy-oy;const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;const tx=-ny,ty=nx;
  ctx.strokeStyle='#5a3a1e';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,y-66);ctx.lineTo(m.px+sh,m.py);ctx.stroke();
  ctx.strokeStyle='#3a2414';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(m.px+sh-tx*36,m.py-ty*36);ctx.lineTo(m.px+sh+tx*36,m.py+ty*36);ctx.stroke();
  ctx.strokeStyle='#e8f4ff';ctx.lineWidth=6;ctx.stroke();
  if(!sunBlocked()&&S!=='STORY'){ctx.strokeStyle='rgba(255,244,190,.85)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(m.px+sh-tx*20,m.py-ty*20);ctx.lineTo(m.px+sh+tx*10,m.py+ty*10);ctx.stroke()}
  ctx.lineCap='butt';
  if(S==='PLAY'&&i===sel){ctx.strokeStyle='#ffe08a';ctx.setLineDash([6,5]);ctx.lineWidth=2;ctx.beginPath();ctx.arc(m.px,m.py,50,0,7);ctx.stroke();ctx.setLineDash([])}
  else if(S==='PLAY'&&i===hoverMirror){ctx.strokeStyle='rgba(255,230,180,.55)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(m.px,m.py,48,0,7);ctx.stroke()}
  if(m.lock){ctx.strokeStyle='rgba(255,224,138,.35)';ctx.setLineDash([4,6]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(m.px,m.py);ctx.lineTo(m.lock.g.x,m.lock.g.y);ctx.stroke();ctx.setLineDash([]);
    ctx.strokeStyle='#ffe08a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(m.lock.g.x,m.lock.g.y,GR+16,0,7);ctx.stroke();
    ctx.lineWidth=3;ctx.beginPath();ctx.arc(m.px,m.py,44,-Math.PI/2,-Math.PI/2+m.lock.t/TOOL_TIME*6.283);ctx.stroke()}
  title(`${i+1}`,x,y-18,'#3a2414',22);
}
function drawSand(){
  const n=G.c.sand;if(!n)return;
  if(!reducedMotion){ctx.strokeStyle='rgba(230,190,140,.35)';ctx.lineWidth=1.4;ctx.beginPath();
    for(let k=0;k<n;k++){const sp=300+(k*37)%400,x=((k*97+G.anim*sp)%(W+200))-100,y=(k*53)%H;ctx.moveTo(x,y);ctx.lineTo(x+18+(k%5)*4,y+2)}ctx.stroke()}
  if(lvl>=3){ctx.fillStyle=`rgba(190,130,80,${lvl===3?.1:.14})`;ctx.fillRect(0,0,W,H)}
}
function drawWorld(){
  drawSky();drawFloor();G.glyphs.forEach(drawGlyph);drawBeams();G.mirrors.forEach(drawMirror);drawSand();
  G.sparks.forEach(p=>{ctx.globalAlpha=clamp(1-p.t/p.life,0,1);ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill()});ctx.globalAlpha=1;
  G.ripples.forEach(r=>{const k=r.t/.35;ctx.strokeStyle=`rgba(255,230,150,${1-k})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(r.x,r.y,8+26*k,0,7);ctx.stroke()});
  if(G.ward>0){ctx.strokeStyle=`rgba(160,230,255,${.5*Math.min(1,G.ward)})`;ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(640,H,700,620,0,Math.PI,0);ctx.stroke()}
  G.gusts.forEach(g=>{const m=G.mirrors[g.i];title(G.ward>0?'GUST (warded)':'GUST!',m.px,m.py-70,G.ward>0?'#9fe3ff':'#ffb070',22);label(g.dir<0?'←':'→',m.px,m.py-48,G.ward>0?'#9fe3ff':'#ffb070',26,'center',700)});
  if(S==='PLAY'&&!paused&&hoverPos&&hoverMirror<0&&hoverPos[1]>56){const[hx,hy]=hoverPos;ctx.strokeStyle='rgba(255,232,160,.45)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(hx,hy,11,0,7);ctx.moveTo(hx-16,hy);ctx.lineTo(hx-6,hy);ctx.moveTo(hx+6,hy);ctx.lineTo(hx+16,hy);ctx.moveTo(hx,hy-16);ctx.lineTo(hx,hy-6);ctx.moveTo(hx,hy+6);ctx.lineTo(hx,hy+16);ctx.stroke()}
}

/* ---------- portraits ---------- */
function portrait(who,x,y,r){
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.clip();ctx.fillStyle=who==='A'?'#2f5d6a':'#5a3c2a';ctx.fillRect(x-r,y-r,2*r,2*r);
  const talk=Math.sin(G.anim*18)>0&&story&&story.ch<(story.lines[story.idx]?.[1]?.length||0);
  if(who==='A'){ // Tara: teal head wrap, gold earrings
    ctx.fillStyle='#d9a441';ctx.beginPath();ctx.ellipse(x,y+r*.95,r*.85,r*.55,0,0,7);ctx.fill();
    ctx.fillStyle='#7a4a2c';ctx.fillRect(x-r*.14,y+r*.2,r*.28,r*.3);
    ctx.fillStyle='#8a5634';ctx.beginPath();ctx.ellipse(x,y,r*.38,r*.46,0,0,7);ctx.fill();
    ctx.fillStyle='#1f8a8a';ctx.beginPath();ctx.ellipse(x,y-r*.3,r*.5,r*.32,0,Math.PI,0);ctx.fill();ctx.fillRect(x-r*.5,y-r*.32,r*1,r*.12);
    ctx.beginPath();ctx.ellipse(x-r*.42,y+r*.1,r*.12,r*.4,0,0,7);ctx.fill();
    ctx.fillStyle='#f6c453';ctx.beginPath();ctx.arc(x+r*.4,y+r*.12,r*.06,0,7);ctx.fill();
    ctx.fillStyle='#222';ctx.beginPath();ctx.arc(x-r*.14,y-r*.04,r*.05,0,7);ctx.arc(x+r*.14,y-r*.04,r*.05,0,7);ctx.fill();
    ctx.strokeStyle='#4a2418';ctx.lineWidth=2;ctx.beginPath();talk?ctx.ellipse(x,y+r*.2,r*.08,r*.06,0,0,7):ctx.arc(x,y+r*.14,r*.1,.2,Math.PI-.2);ctx.stroke();
  }else{ // Sefu: hooded robe, white beard
    ctx.fillStyle='#c8a676';ctx.beginPath();ctx.ellipse(x,y+r*.9,r*.95,r*.6,0,0,7);ctx.fill();
    ctx.fillStyle='#b8925e';ctx.beginPath();ctx.ellipse(x,y-r*.05,r*.6,r*.68,0,0,7);ctx.fill();
    ctx.fillStyle='#6e4228';ctx.beginPath();ctx.ellipse(x,y,r*.38,r*.44,0,0,7);ctx.fill();
    ctx.fillStyle='#eee';ctx.beginPath();ctx.moveTo(x-r*.34,y+r*.08);ctx.quadraticCurveTo(x,y+r*.8,x+r*.34,y+r*.08);ctx.quadraticCurveTo(x,y+r*.3,x-r*.34,y+r*.08);ctx.fill();
    if(talk){ctx.fillStyle='#3a1e10';ctx.beginPath();ctx.ellipse(x,y+r*.2,r*.08,r*.05,0,0,7);ctx.fill()}
    ctx.strokeStyle='#eee';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-r*.24,y-r*.16);ctx.lineTo(x-r*.06,y-r*.13);ctx.moveTo(x+r*.06,y-r*.13);ctx.lineTo(x+r*.24,y-r*.16);ctx.stroke();
    ctx.fillStyle='#222';ctx.beginPath();ctx.arc(x-r*.14,y-r*.04,r*.045,0,7);ctx.arc(x+r*.14,y-r*.04,r*.045,0,7);ctx.fill();
  }
  ctx.restore();ctx.strokeStyle=who==='A'?'#3fc0c0':'#f6c453';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke();
}

/* ---------- HUD and screens ---------- */
function drawHUD(){
  btns=[];ctx.fillStyle='rgba(30,18,8,.62)';ctx.fillRect(0,0,W,50);
  title(G.c.ch,16,33,'#ffe6b8',22,'left');
  const awake=G.glyphs.filter(g=>g.awake).length,n=G.glyphs.length;
  label(awake<n?`Wake every glyph · ${awake}/${n} awake`:'All glyphs awake!',600,33,awake<n?'#fff2da':'#ffe08a',21);
  const tools=[['Q','Sun-Lock',G.tools.lock,sunLock,'#ffe08a',G.c.tools.lock],['E',G.ward>0?`Ward ${G.ward.toFixed(1)}s`:'Sky Ward',G.tools.ward,skyWard,'#9fe3ff',G.c.tools.ward]];
  let tx=780;tools.forEach(([k,name,n2,act,col,max])=>{if(!max)return;const w=150,on=n2>0;
    ctx.fillStyle=on?'#3a2a1a':'#241a11';roundRect(tx,8,w,34,8);ctx.fill();ctx.strokeStyle=on?col:'#4a3a2a';ctx.lineWidth=1.5;ctx.stroke();
    label(k,tx+16,31,on?col:'#6d5a44',20,'center',700);label(`${name} ×${n2}`,tx+30,31,on?'#fff2da':'#6d5a44',18,'left');btns.push({x:tx,y:8,w,h:34,act});tx+=w+10});
  const left=Math.max(0,G.c.day-G.t),low=left<10;
  label(`${lvl===4?'Eclipse':'Sunset'} in ${left.toFixed(0)} s`,W-16,33,low?'#ff9a6a':'#fff2da',21,'right');
  // sun-time bar under the strip
  ctx.fillStyle='rgba(30,18,8,.5)';ctx.fillRect(0,50,W,5);ctx.fillStyle=low?'#ff7a5a':'#ffd773';ctx.fillRect(0,50,W*(left/G.c.day),5);
  const parX=W*((G.c.day-G.c.par)/G.c.day);ctx.fillStyle=G.t<=G.c.par?'#fff4c8':'rgba(255,244,200,.35)';ctx.fillRect(parX-1,48,3,9);
  // charge readouts near glyphs
  G.glyphs.forEach(g=>{if(!g.awake)label(`${Math.floor(g.charge)}%`,g.x,g.y+GR+34,'#fff2da',17,'center',700)});
  if(lvl===0&&G.t<20&&!G.glyphs.some(g=>g.charge>0)){ctx.fillStyle='rgba(30,18,8,.72)';roundRect(W/2-330,70,660,42,10);ctx.fill();label('Click a mirror, then click on a glyph to send the light there.',W/2,98,'#fff2da',20)}
  if(lvl===2&&G.t<6){ctx.fillStyle='rgba(30,18,8,.72)';roundRect(W/2-330,70,660,42,10);ctx.fill();label('Glyphs in the dark slowly lose their charge now.',W/2,98,'#fff2da',20)}
  if(sunBlocked()){const msg=G.tools.ward>0?'Cloud blocking the sun — press E for Sky Ward':'Cloud blocking the sun…';ctx.fillStyle='rgba(30,18,8,.78)';roundRect(W/2-280,70,560,40,10);ctx.fill();label(msg,W/2,96,'#ffd773',19,'center',600)}
  G.fx.forEach(f=>{ctx.globalAlpha=clamp(1.4-f.t,0,1);title(f.text,f.x,f.y-f.t*30,f.col,24);ctx.globalAlpha=1});
}
function overlay(head,lines,cta,starsN){
  ctx.fillStyle='rgba(30,18,8,.82)';ctx.fillRect(0,0,W,H);let y=starsN?200:250;title(head,W/2,y,'#ffe6b8',54);
  if(starsN){y+=62;for(let k=0;k<3;k++)label('★',W/2-70+k*70,y,k<starsN?'#ffd773':'#5a4430',58,'center',700);y+=10}
  lines.forEach((s,i)=>label(s,W/2,y+60+i*34,'#f1e6d6',22,'center',500));if(cta)label(cta,W/2,y+60+lines.length*34+46,'#ffd773',26,'center',700);
}
function drawStory(){
  const ln=story.lines[story.idx];if(!ln)return;
  ctx.fillStyle='#120b05';ctx.fillRect(0,0,W,56);ctx.fillRect(0,H-56,W,56);label('S · skip',W-20,H-22,'#6d5a44',18,'right');
  if(ln[0]==='T'){ctx.fillStyle='rgba(18,11,5,.7)';ctx.fillRect(0,0,W,H);ctx.globalAlpha=clamp(story.ch/20,0,1);
    label(ln[1],W/2,300,LEVELS[Math.min(lvl,4)].col,30,'center',700);title(ln[2],W/2,384,'#ffe6b8',72);ctx.globalAlpha=1;label('Press Enter or click',W/2,470,'#bba78c',22,'center',500);return}
  const txt=ln[1].slice(0,Math.floor(story.ch)),done=story.ch>=ln[1].length;
  if(ln[0]==='N'){ctx.fillStyle='rgba(18,11,5,.78)';roundRect(140,520,1000,110,12);ctx.fill();wrap(txt,180,566,920,32,'#f1e6d6',24,'italic')}
  else{const who=ln[0],name=who==='A'?'Tara · Apprentice':'Sefu · Old Keeper';
    ctx.fillStyle='rgba(30,18,8,.93)';roundRect(60,478,1160,170,14);ctx.fill();ctx.strokeStyle=who==='A'?'#3fc0c0':'#f6c453';ctx.lineWidth=2;ctx.stroke();
    portrait(who,150,563,66);title(name,240,522,who==='A'?'#7fe0e0':'#ffd773',24,'left');wrap(txt,240,562,940,32,'#fff2da',24)}
  if(done&&Math.sin(G.anim*6)>0)label('▸ Enter',W-90,630,'#ffd773',22,'center',700);
}
const cards=()=>LEVELS.map((L,i)=>({x:70+i*232,y:320,w:212,h:270,i}));
function drawMenu(){
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#2a1c48');g.addColorStop(.5,'#b05a5a');g.addColorStop(1,'#f0b070');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(255,236,170,.8)';ctx.beginPath();ctx.arc(1040,250,60,0,7);ctx.fill();
  ctx.fillStyle='#6a4428';ctx.beginPath();ctx.moveTo(0,H);dunes.forEach(([x,y])=>ctx.lineTo(x,y+260));ctx.lineTo(W,H);ctx.fill();
  title('Glyph Heliostat',W/2,128,'#ffe6b8',66);
  label('One day. One temple. Wake the glyph stones before the eclipse.',W/2,182,'#fff2da',25,'center',500);
  const total=prog.stars.reduce((a,b)=>a+(b||0),0);label(`Pick a chapter  ·  ★ ${total}/15`,W/2,268,'#ffd773',27,'center',700);
  cards().forEach(({x,y,w,h,i})=>{const L=LEVELS[i],on=i===menuSel,hov=i===hoverCard&&!on,open=unlocked(i),st=prog.stars[i]||0;
    ctx.fillStyle=on?'#3a2a1a':(hov?'rgba(58,42,26,.94)':'rgba(36,26,17,.92)');roundRect(x,y,w,h,12);ctx.fill();ctx.strokeStyle=on?L.col:(hov?'#bba78c':'#4a3a2a');ctx.lineWidth=on?3:(hov?2:1.5);ctx.stroke();
    ctx.fillStyle=open?L.col:'#4a3a2a';roundRect(x,y,w,8,4);ctx.fill();
    label(`${i+1}`,x+18,y+44,'#bba78c',22,'left',700);title(L.key,x+w/2,y+66,open?L.col:'#6d5a44',30);
    label(L.ch.split('· ')[1],x+w/2,y+96,open?'#fff2da':'#6d5a44',19);
    if(!open){ctx.strokeStyle='#6d5a44';ctx.lineWidth=5;ctx.beginPath();ctx.arc(x+w/2,y+146,14,Math.PI,0);ctx.stroke();ctx.fillStyle='#6d5a44';roundRect(x+w/2-22,y+146,44,36,6);ctx.fill();
      label(`Clear ${LEVELS[i-1].key} to unlock`,x+w/2,y+232,'#6d5a44',17);return}
    label(`${L.mirrors.length} mirrors · ${L.glyphs.length} glyphs`,x+w/2,y+128,'#f1e6d6',17);
    label(L.glyphs[0][2]?'Glyphs move':'Glyphs stay still',x+w/2,y+152,'#bba78c',16,'center',500);
    label(L.drain?'Dark glyphs fade':'No fading',x+w/2,y+174,'#bba78c',16,'center',500);
    label(L.cloud?'Wind + clouds':L.gust?'Sand gusts':'Calm air',x+w/2,y+196,'#bba78c',16,'center',500);
    for(let k=0;k<3;k++)label('★',x+w/2-30+k*30,y+232,k<st?'#ffd773':'#5a4430',28,'center',700);
    label(prog.score[i]?`Best ${prog.score[i]} pts`:'Not cleared',x+w/2,y+258,prog.score[i]?'#ffe08a':'#6d5a44',15);
  });
  label('Click a chapter or press 1–5 · ← → and Enter also work',W/2,640,'#fff2da',20,'center',500);
}
function render(){
  ctx.save();if(!reducedMotion&&G&&G.shake>0)ctx.translate(rnd(-4,4),rnd(-4,4));
  if(S==='MENU'){drawMenu();ctx.restore();return}
  drawWorld();
  if(S==='STORY'){drawStory();ctx.restore();return}
  drawHUD();
  if(S==='PLAY'&&paused)overlay('Paused',['Press Esc to resume'],'');
  if(S==='RESULT'){const last=lvl===LEVELS.length-1;
    overlay(`${G.c.key} complete!`,[`Time ${G.time.toFixed(1)} s (par ${G.c.par} s) · charms saved ${G.tools.lock+G.tools.ward}`,`Score ${G.score}${G.newBest?'  ·  NEW BEST!':''}`],
      last?'Enter to see what happens to Kesh':`Enter for ${LEVELS[lvl+1].key} · R to replay · L for chapters`,G.stars)}
  if(S==='LOSE')overlay('The light fades…',[G.why,`Sefu: “${G.radio}”`],'R to retry · L for chapters');
  ctx.restore();
}

/* ---------- loop ---------- */
let acc=0,last=performance.now();
function frame(now){requestAnimationFrame(frame);acc+=Math.min((now-last)/1000,.25);last=now;while(acc>=DT){update(DT);acc-=DT}render()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){endDrag();if(S==='PLAY'&&!paused){paused=true;syncButtons()}}else{last=performance.now();acc=0}});
requestAnimationFrame(frame);

/* ---------- input ---------- */
function pos(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]}
function chooseLevel(i){if(!unlocked(i)){beep(90);return}menuSel=i;audioOn();startLevel(i,true)}
function aimSelected(x,y){const m=G.mirrors[sel];m.lock=null;aimAt(m,x,y)}
cv.addEventListener('pointerdown',e=>{audioOn();cv.focus();const[x,y]=pos(e);
  if(S==='MENU'){const c=cards().find(c=>x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h);if(c)chooseLevel(c.i);return}
  if(S==='STORY'){storyNext();return}
  if(S!=='PLAY'){enter();return}if(paused)return;
  const b=btns.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);if(b){b.act();return}
  const touch=e.pointerType==='touch',radHit=touch?72:55,halfW=touch?52:40;
  const mi=G.mirrors.findIndex(m=>Math.hypot(x-m.px,y-m.py)<radHit||(Math.abs(x-m.x)<halfW&&y>m.y-75&&y<m.y+14));
  if(mi>=0){sel=mi;beep(600)}else{aimSelected(x,y);G.ripples.push({x,y,t:0})}
  drag=true;dragId=e.pointerId;try{cv.setPointerCapture(e.pointerId)}catch(err){}});
function updateCursor(x,y){
  hoverMirror=-1;hoverCard=-1;
  if(S==='MENU'){const c=cards().find(c=>x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h);if(c)hoverCard=c.i;cv.style.cursor=c?(unlocked(c.i)?'pointer':'not-allowed'):'default';return}
  if(S==='STORY'||S==='RESULT'||S==='LOSE'){cv.style.cursor='pointer';return}
  if(S!=='PLAY'||paused){cv.style.cursor='default';return}
  if(btns.some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)){cv.style.cursor='pointer';return}
  hoverMirror=G?G.mirrors.findIndex(m=>Math.hypot(x-m.px,y-m.py)<55||(Math.abs(x-m.x)<40&&y>m.y-70&&y<m.y+10)):-1;
  cv.style.cursor=hoverMirror>=0?'pointer':'crosshair';
}
cv.addEventListener('pointermove',e=>{const[x,y]=pos(e);hoverPos=[x,y];updateCursor(x,y);if(!drag||S!=='PLAY'||paused)return;const m=G.mirrors[sel];if(Math.hypot(x-m.px,y-m.py)>60)aimSelected(x,y)});
cv.addEventListener('pointerleave',()=>{hoverPos=null;hoverMirror=-1;hoverCard=-1;cv.style.cursor='default'});
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);
window.addEventListener('blur',endDrag);
function enter(){audioOn();
  if(S==='MENU')chooseLevel(menuSel);else if(S==='STORY')storyNext();
  else if(S==='RESULT'){if(lvl<LEVELS.length-1){menuSel=lvl+1;startLevel(lvl+1,true)}else startEnding()}
  else if(S==='LOSE')startLevel(lvl,false)}
function restart(){audioOn();if(S==='MENU'||S==='STORY')return;startLevel(lvl,false)}
function pause(){if(S==='PLAY'){paused=!paused;if(paused)endDrag();syncButtons()}}
function toMenu(){S='MENU';paused=false;story=null;menuSel=lvl;endDrag();syncButtons()}
function skip(){if(S==='STORY')storyDone()}
window.addEventListener('keydown',e=>{
  const k=e.key;
  if(k==='Enter'||(k===' '&&S!=='PLAY')){enter();e.preventDefault();return}
  if((k==='s'||k==='S')&&S==='STORY'){skip();return}
  if((k==='l'||k==='L')&&S!=='MENU'){toMenu();return}
  if(k==='m'||k==='M'){toggleMute();return}
  if(k==='r'||k==='R'){restart();return}
  if(k==='Escape'||k==='p'||k==='P'){pause();return}
  if(S==='MENU'){const L=LEVELS.length;if(/^[1-9]$/.test(k)&&+k<=L)chooseLevel(+k-1);
    if(k==='ArrowRight'){menuSel=(menuSel+1)%L;e.preventDefault()}if(k==='ArrowLeft'){menuSel=(menuSel+L-1)%L;e.preventDefault()}
    if(k==='Home'){menuSel=0;e.preventDefault()}if(k==='End'){menuSel=L-1;e.preventDefault()}return}
  if(S!=='PLAY'||paused)return;
  if(k==='q'||k==='Q'){sunLock();return}if(k==='e'||k==='E'){skyWard();return}
  if(/^[1-9]$/.test(k)&&+k<=G.mirrors.length){sel=+k-1;return}
  if(k==='Tab'){sel=(sel+1)%G.mirrors.length;e.preventDefault();return}
  const m=G.mirrors[sel],st=e.shiftKey?6:2;
  if(k==='ArrowLeft'||k==='a'||k==='A'){m.lock=null;m.a=clampAim(m.a-rad(st));e.preventDefault()}
  if(k==='ArrowRight'||k==='d'||k==='D'){m.lock=null;m.a=clampAim(m.a+rad(st));e.preventDefault()}
});
bStart.onclick=()=>{enter();cv.focus()};
bRestart.onclick=()=>{restart();cv.focus()};
bPause.onclick=()=>{pause();cv.focus()};
bLevels.onclick=()=>{if(S!=='MENU')toMenu();cv.focus()};
bSkip.onclick=()=>{skip();cv.focus()};
if(bMute)bMute.onclick=()=>{toggleMute();cv.focus()};
if(bReset)bReset.onclick=()=>{
  if(!resetArmed){resetArmed=true;syncReset();clearTimeout(resetTimer);resetTimer=setTimeout(()=>{resetArmed=false;syncReset()},3500);return}
  clearTimeout(resetTimer);resetArmed=false;prog={stars:[],score:[]};try{localStorage.removeItem('gh-prog')}catch(e){}
  if(S!=='MENU'){toMenu()}else{menuSel=0;syncButtons()}
  announce('Saved progress cleared');cv.focus();
};

/* ---------- audio ---------- */
let AC=null;
function audioOn(){if(AC){if(AC.state==='suspended')AC.resume().catch(()=>{});return}try{AC=new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume().catch(()=>{})}catch(e){AC=null}}
function beep(f){if(!AC||muted)return;try{const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.value=f;g.gain.value=.06;g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.1);o.connect(g).connect(AC.destination);o.start();o.stop(AC.currentTime+.11)}catch(e){}}
function chime(fs){if(!AC||muted)return;fs.forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain(),t0=AC.currentTime+i*.14;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.08,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+.5);o.connect(g).connect(AC.destination);o.start(t0);o.stop(t0+.55)})}
}
