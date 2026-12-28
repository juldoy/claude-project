// @ts-nocheck
// Chord Rush game engine, ported from the Chord Rush artifact (same logic, vanilla DOM).
// Chord theory lives in ./theory.ts (typed and unit tested).
import { DISP, NS, parseChord, analyse, BYKEY } from './theory';

export interface ChordRushApi { loadSong(syms: string[], title: string): void; destroy(): void }
export interface ChordRushOpts { onMicGame?: () => void }

const MARKUP = `<header class="top">
 <h1 class="logo">CHORD <span>RUSH</span></h1>
 <div class="player"><div class="lvl"><b id="lvlNum">1</b><small id="lvlName">Apprenti</small></div><div class="xp"><i id="xpFill"></i></div><div class="streak" id="streak"></div></div>
</header>

<section class="card inputbar" id="inputbar">
 <div class="seg" id="inSeg" role="group" aria-label="Source du son">
  <button class="segb" data-in="mic">Micro</button><button class="segb" data-in="midi">Clavier MIDI</button><button class="segb" data-in="screen">Clavier à l'écran</button>
 </div>
 <div class="meter"><span id="inStatus"></span><div class="lv"><i id="lvFill"></i><u id="lvGate"></u></div></div>
 <button class="btn lime sm" id="inGo">Activer le micro</button>
 <details class="set"><summary>Réglages</summary>
  <div class="setg">
   <label>Seuil du micro <input type="range" id="gateR" min="-100" max="-50" step="1"></label>
   <label>Exigence de l'accord <input type="range" id="strictR" min="70" max="92" step="1"></label>
   <label><span><input type="checkbox" id="metroT"> Métronome en mode rythme</span></label>
  </div>
 </details>
</section>

<main id="home">
 <div class="tabs" id="tabs">
  <button class="btn ghost" data-tab="blitz">Éclair</button><button class="btn ghost" data-tab="song">Chanson</button><button class="btn ghost" data-tab="ex">Exercices</button><button class="btn ghost" data-tab="free">Libre</button>
 </div>

 <section class="card" id="p-blitz">
  <h2>Défi éclair</h2>
  <p>60 secondes. Un accord s'affiche, tu le joues, le suivant arrive. Chaque série de 5 accords multiplie tes points et ajoute 2 secondes.</p>
  <div class="chips" id="poolChips">
   <button class="chip" data-pool="easy">Débutant</button><button class="chip" data-pool="majors">12 majeurs</button><button class="chip" data-pool="minors">12 mineurs</button><button class="chip" data-pool="triads">Majeurs + mineurs (24)</button><button class="chip" data-pool="all">Tout (60 accords)</button>
  </div>
  <p class="small" id="poolInfo"></p>
  <div class="row"><div class="stat"><small>Record</small><b id="bestBlitz">0</b></div><button class="btn pink big" id="goBlitz">Jouer</button></div>
 </section>

 <section class="card" id="p-song" hidden>
  <h2>Ma chanson</h2>
  <p>Écris tes accords séparés par des espaces ou des barres. Exemples : C G Am F, F#m7, Bb, Sol Mim, C/E.</p>
  <input type="text" id="songTitle" placeholder="Titre" value="Mon exercice">
  <textarea id="songText" spellcheck="false">| C | G | Am | F |
| C | G | F | F |</textarea>
  <div class="pills" id="songPills"></div>
  <div class="row">
   <div class="seg" id="modeSeg"><button class="segb" data-rh="0">À mon rythme</button><button class="segb" data-rh="1">En rythme</button></div>
   <div class="seg" id="beatSeg"><button class="segb" data-beats="2">2 temps</button><button class="segb" data-beats="4">4 temps</button></div>
  </div>
  <label class="small" style="display:block;margin:12px 0">Tempo : <b class="bpmV"></b> BPM <input type="range" class="bpmIn" min="40" max="160" step="2"></label>
  <div class="row"><button class="btn cyan sm" id="saveSong">Sauvegarder</button><button class="btn pink big" id="goSong">Jouer</button></div>
  <div id="songList"></div>
 </section>

 <section class="card" id="p-ex" hidden>
  <h2>Exercices</h2>
  <div class="row" style="gap:16px">
   <label class="small" style="flex:1;min-width:140px">Tonalité <select id="exKey"></select></label>
   <label class="small" style="flex:2;min-width:200px">Tempo : <b class="bpmV"></b> BPM <input type="range" class="bpmIn" min="40" max="160" step="2"></label>
  </div>
  <div class="ex"><h3>Mes points faibles</h3><p class="small" style="margin:0">Les accords que tu rates le plus souvent, regroupés en une série.</p><div><button class="btn fire sm" id="goWeak">S'entraîner</button></div></div>
  <div id="exList"></div>
 </section>

 <section class="card" id="p-free" hidden>
  <h2>Pratique libre</h2>
  <p>Choisis un accord et travaille-le sans pression.</p>
  <div class="chips" id="rootChips"></div><div class="chips" id="qualChips"></div>
  <div class="row"><div class="stat"><small>Accord choisi</small><b id="libSel">C</b></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost sm" id="libRnd">Au hasard</button><button class="btn pink big" id="goFree">Jouer</button></div></div>
 </section>
</main>

<main id="play" hidden>
 <div class="hud">
  <button class="btn ghost sm" id="quit">Quitter</button>
  <div class="stat"><small>Score</small><b id="hScore">0</b></div>
  <div class="stat"><small>Combo</small><b id="hCombo">0</b><em id="hMult"></em></div>
  <div class="stat"><small id="hTL">Temps</small><b id="hTime">60</b></div>
 </div>
 <div class="bar"><i id="hBar"></i></div>
 <div class="stage" id="stage" data-s="wait">
  <div class="kicker" id="kicker">Joue cet accord</div>
  <div class="chord" id="chordName">C</div>
  <div class="tones" id="tones"></div>
  <div class="hear" id="hear">J'entends : —</div>
  <div class="lv lv-play" id="lvPlay"><i id="lvPlayFill"></i></div>
  <div class="count" id="countIn" hidden></div>
 </div>
 <div class="lane" id="lane"></div>
 <div class="cm" id="cm"></div>
 <div class="kb" id="kb"></div>
 <div class="ctrl">
  <button class="btn cyan sm" id="listen">Écouter</button><button class="btn ghost sm" id="helpBtn">Aide</button><button class="btn ghost sm" id="skip">Passer</button><button class="btn ghost sm" id="clearK">Effacer</button><button class="btn ghost sm" id="otherFree" hidden>Autre accord</button>
 </div>
</main>
</div>

<div class="ovl" id="ovl" hidden><div class="card res">
 <h2 id="resTitle">Terminé</h2>
 <div class="stars" id="resStars"></div>
 <div class="bigsc" id="resScore">0</div>
 <div class="g3"><div><small>Réussis</small><b id="rH">0</b></div><div><small>Ratés</small><b id="rM">0</b></div><div><small>Meilleur combo</small><b id="rC">0</b></div></div>
 <p id="resXp"></p><p id="resNote"></p>
 <div class="row" style="justify-content:center"><button class="btn lime" id="again">Rejouer</button><button class="btn ghost" id="menu">Menu</button></div>
</div></div>
<canvas id="fx"></canvas>
<div class="toast" id="toast" hidden></div>`;

export function mountChordRush(root: HTMLElement, opts: ChordRushOpts = {}): ChordRushApi {
root.innerHTML = MARKUP;
let alive = true;
const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const setText=(s,t)=>{const e=typeof s==='string'?$(s):s; t=String(t); if(e&&e.textContent!==t) e.textContent=t;};

/* storage */
const KEY='chordrush.v1';
let S={xp:0,streak:0,lastDay:'',best:{blitz:0},songs:[],stats:{},set:{gate:-80,strict:78,help:true,metro:true,pool:'easy',input:'mic',bpm:80,beats:4,rhythm:false,exKey:0}};
try{const r=localStorage.getItem(KEY); if(r){const o=JSON.parse(r); S=Object.assign(S,o,{best:Object.assign(S.best,o.best||{}),set:Object.assign(S.set,o.set||{})});}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};
const lvOf=xp=>Math.floor(Math.sqrt(xp/60))+1;
const LVN=['Apprenti','Touche-à-tout','Accordeur','Groover','Pianiste du dimanche','Pro des accords','Maestro','Légende du clavier'];
function renderPlayer(){const L=lvOf(S.xp),a=60*(L-1)*(L-1),b=60*L*L; setText('#lvlNum',L); setText('#lvlName',LVN[Math.min(L-1,LVN.length-1)]); $('#xpFill').style.width=Math.min(100,(S.xp-a)/(b-a)*100)+'%'; setText('#streak','Série : '+S.streak+(S.streak>1?' jours':' jour'));}
function dayStr(d){return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function touchStreak(){const d=new Date(),t=dayStr(d); if(S.lastDay===t)return; S.streak=(S.lastDay===dayStr(new Date(d.getTime()-864e5)))?S.streak+1:1; S.lastDay=t; save(); renderPlayer();}
function stat(sym,ok){const s=S.stats[sym]||(S.stats[sym]={h:0,m:0}); ok?s.h++:s.m++; save();}
function toast(msg,ms){const t=$('#toast'); t.textContent=msg; t.hidden=false; clearTimeout(toast.k); toast.k=setTimeout(()=>{t.hidden=true;},ms||3500);}

/* audio */
let AC=null, deafUntil=0;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}} if(AC&&AC.state!=='running'&&AC.state!=='closed')AC.resume().catch(()=>{}); return AC;}
function tone(f,t0,dur,type,vol){const c=ac(); if(!c)return; const o=c.createOscillator(),g=c.createGain(); o.type=type; o.frequency.value=f; g.gain.setValueAtTime(0.0001,t0); g.gain.linearRampToValueAtTime(vol,t0+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0+dur+0.05);}
const mf=m=>440*Math.pow(2,(m-69)/12);
function playChord(midis){const c=ac(); if(!c)return; const t=c.currentTime; midis.forEach((m,i)=>{tone(mf(m),t+i*0.012,1.3,'triangle',0.16/Math.sqrt(midis.length));tone(mf(m)*2,t+i*0.012,0.7,'sine',0.03);}); deafUntil=performance.now()+1700;}
function playNote(m){const c=ac(); if(!c)return; tone(mf(m),c.currentTime,0.6,'triangle',0.14); if(inMode==='mic')deafUntil=performance.now()+700;}
function sfxHit(big){const c=ac(); if(!c)return; const t=c.currentTime; [1046.5,1318.5,1568,2093].slice(0,big?4:3).forEach((f,i)=>tone(f,t+i*0.06,0.3,'triangle',0.12)); deafUntil=performance.now()+450;}
function sfxMiss(){const c=ac(); if(!c)return; const t=c.currentTime; tone(180,t,0.25,'sawtooth',0.09); tone(140,t+0.12,0.3,'sawtooth',0.09); deafUntil=performance.now()+500;}
function click(acc){const c=ac(); if(!c)return; tone(acc?2000:1500,c.currentTime,0.05,'square',0.05);}

/* input engines */
let micStream=null, micSrc=null;
let inMode=S.set.input||'mic', micOn=false, an=null, fbuf=null, midiOK=false, midiMsg='';
const heldMidi=new Set(), screenHeld=new Set(), dbHist=[]; let lastOnsetAt=0;
// iOS coupe le micro (piste « ended »/« muted ») et fige l'audio (« interrupted ») quand on change d'app
// ou qu'un autre micro s'ouvre : on vérifie avant chaque partie et on rouvre au besoin.
function micAlive(){
  const t=micStream&&micStream.getAudioTracks()[0];
  return !!(micOn&&an&&t&&t.readyState==='live'&&!t.muted&&AC&&AC.state==='running');
}
function stopMic(){
  try{micSrc&&micSrc.disconnect();}catch(e){}
  try{micStream&&micStream.getTracks().forEach(t=>t.stop());}catch(e){}
  micStream=null; micSrc=null; an=null; micOn=false;
}
async function startMic(){
  const c0=ac(); if(c0&&c0.state!=='running'){try{await c0.resume();}catch(e){}}
  if(micAlive()) return true;
  stopMic();
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia) throw new Error('no');
    const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    const c=ac(); if(!c) throw new Error('no');
    micStream=st; const src=c.createMediaStreamSource(st); micSrc=src; an=c.createAnalyser(); an.fftSize=16384; an.smoothingTimeConstant=0.5; an.minDecibels=-110; an.maxDecibels=-10;
    src.connect(an); fbuf=new Float32Array(an.frequencyBinCount); micOn=true; return true;
  }catch(e){micOn=false; return false;}
}
function micFrame(now){
  an.getFloatFrequencyData(fbuf);
  const bin=AC.sampleRate/an.fftSize, lo=Math.max(2,Math.floor(100/bin)), hi=Math.min(fbuf.length-2,Math.ceil(1000/bin));
  let mx=-200; for(let i=lo;i<=hi;i++) if(fbuf[i]>mx) mx=fbuf[i];
  dbHist.push([now,mx]); while(dbHist.length&&now-dbHist[0][0]>300) dbHist.shift();
  let mn=0; mn=Math.min.apply(null,dbHist.map(x=>x[1])); if(mx-mn>6&&mx>S.set.gate) lastOnsetAt=now;
  const ok=mx>S.set.gate, ch=new Float32Array(12);
  if(ok){for(let i=lo+1;i<hi;i++){const d=fbuf[i]; if(d>fbuf[i-1]&&d>=fbuf[i+1]&&d>mx-30){const f=i*bin,pc=((Math.round(69+12*Math.log2(f/440))%12)+12)%12; ch[pc]+=Math.pow(10,(d-mx)/20)/(1+Math.pow(f/550,2));}}
    let m=0; for(let i=0;i<12;i++) m=Math.max(m,ch[i]); if(m>0) for(let i=0;i<12;i++) ch[i]/=m;}
  return {mx,ok,ch};
}
async function startMidi(){
  try{
    if(!navigator.requestMIDIAccess) throw new Error('no');
    const a=await navigator.requestMIDIAccess();
    const bind=()=>{let n=0; a.inputs.forEach(i=>{n++; i.onmidimessage=e=>{const st=e.data[0]&0xf0,nt=e.data[1],v=e.data[2]; if(st===0x90&&v>0)heldMidi.add(nt); else if(st===0x80||st===0x90)heldMidi.delete(nt);};}); midiOK=n>0; midiMsg=n?n+' clavier(s) MIDI connecté(s)':'Aucun clavier MIDI détecté'; updateInputUI();};
    a.onstatechange=bind; bind(); return midiOK;
  }catch(e){midiOK=false; midiMsg='MIDI indisponible ici'; return false;}
}
async function ensureInput(){
  if(inMode==='mic'){ if(!(await startMic())){ setInput('screen'); toast("Micro refusé ou indisponible. Je passe au clavier à l'écran. Ouvre le fichier HTML téléchargé dans Chrome pour utiliser le micro.",6000);} }
  else if(inMode==='midi'&&!midiOK){ if(!(await startMidi())){ setInput('screen'); toast("Aucun clavier MIDI accessible. Je passe au clavier à l'écran.",5000);} }
  updateInputUI();
}
function setInput(m){inMode=m; S.set.input=m; save(); updateInputUI();}
function updateInputUI(){
  $$('#inSeg .segb').forEach(b=>b.classList.toggle('on',b.dataset.in===inMode));
  const go=$('#inGo'); go.hidden=inMode==='screen'; $('#lvPlay').hidden=inMode!=='mic';
  go.textContent=inMode==='mic'?(micOn?'Micro actif':'Activer le micro'):(midiOK?'Clavier connecté':'Connecter le clavier');
  setText('#inStatus',inMode==='mic'?(micOn?'Micro actif. Joue un accord.':'Micro inactif'):inMode==='midi'?(midiMsg||'Clavier MIDI non connecté'):"Touche les notes à l'écran pour former l'accord");
  $('#lvGate').style.left=Math.max(0,Math.min(100,(S.set.gate+100)/70*100))+'%';
}

/* keyboard + chroma meter */
const KB0=48, KB1=71, BLACK=[1,3,6,8,10], KEYS=[];
function buildKb(){
  const kb=$('#kb'); kb.innerHTML=''; const wh=[]; for(let m=KB0;m<=KB1;m++) if(!BLACK.includes(m%12)) wh.push(m);
  const W=100/wh.length;
  wh.forEach((m,i)=>{const d=document.createElement('div'); d.className='wk'; d.dataset.m=m; d.style.left=(i*W)+'%'; d.style.width=W+'%'; if(m%12===0){const l=document.createElement('span'); l.textContent='C'+(Math.floor(m/12)-1); d.appendChild(l);} kb.appendChild(d); KEYS.push({m,el:d});});
  for(let m=KB0;m<=KB1;m++) if(BLACK.includes(m%12)){const wi=wh.indexOf(m-1),d=document.createElement('div'); d.className='bk'; d.dataset.m=m; d.style.left=((wi+1)*W-W*0.3)+'%'; d.style.width=(W*0.6)+'%'; kb.appendChild(d); KEYS.push({m,el:d});}
  kb.addEventListener('pointerdown',e=>{const k=e.target.closest('[data-m]'); if(!k)return; e.preventDefault(); const m=+k.dataset.m; playNote(m);
    if(inMode==='screen'&&G&&!G.done){screenHeld.has(m)?screenHeld.delete(m):screenHeld.add(m);}});
}
const CB=[];
function buildCm(){const cm=$('#cm'); cm.innerHTML=''; for(let i=0;i<12;i++){const d=document.createElement('div'); d.className='cb'; d.innerHTML='<span><i></i></span><b>'+DISP[i]+'</b>'; cm.appendChild(d); CB.push(d);}}
function markTargets(c){CB.forEach((d,i)=>{d.classList.toggle('t',c.pcs.includes(i)); d.classList.toggle('r',i===c.root);});}

/* effects */
const fx=$('#fx'), fc=fx.getContext('2d'); let parts=[];
function sizeFx(){const r=window.devicePixelRatio||1; fx.width=innerWidth*r; fx.height=innerHeight*r; fc.setTransform(r,0,0,r,0,0);}
function burst(x,y,n){if(RM)n=Math.min(n,10); const cols=['#ff2d95','#12e6ff','#b6ff2e','#ffb703','#8f5bff']; for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=2+Math.random()*7; parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-3,l:1,c:cols[i%5],s:3+Math.random()*5});}}
function drawFx(){if(!parts.length){return;} fc.clearRect(0,0,innerWidth,innerHeight); parts=parts.filter(p=>p.l>0); for(const p of parts){p.x+=p.vx;p.y+=p.vy;p.vy+=0.25;p.vx*=0.99;p.l-=0.016; fc.globalAlpha=Math.max(0,p.l); fc.fillStyle=p.c; fc.fillRect(p.x,p.y,p.s,p.s);} fc.globalAlpha=1; if(!parts.length)fc.clearRect(0,0,innerWidth,innerHeight);}
function floatText(t){const s=$('#stage'),e=document.createElement('div'); e.className='fl'; e.textContent=t; s.appendChild(e); setTimeout(()=>e.remove(),950);}
function shake(){if(RM)return; const s=$('#stage'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake');}
const KICK={wait:'Joue cet accord',hit:'Bien joué !',wrong:'Presque…'};
function setStage(s){const e=$('#stage'); if(e.dataset.s!==s){e.dataset.s=s; setText('#kicker',KICK[s]);}}

/* game */
let G=null, lastCfg=null, presentPcs=new Set(), chS=new Float32Array(12), chView=new Float32Array(12), lastLevelDb=-120;
function show(w){$('#home').hidden=w!=='home'; $('#play').hidden=w!=='play';}
function poolSyms(p){if(p==='easy')return ['C','F','G','Am','Dm','Em']; const o=[]; for(let r=0;r<12;r++){if(p==='majors')o.push(DISP[r]); else if(p==='minors')o.push(DISP[r]+'m'); else if(p==='triads'){o.push(DISP[r]); o.push(DISP[r]+'m');} else ['','m','7','maj7','m7'].forEach(q=>o.push(DISP[r]+q));} return o;}
const pick=(a,not)=>{let c,n=0; do{c=a[Math.floor(Math.random()*a.length)];n++;}while(not&&c===not&&n<12); return c;};
async function launch(cfg){lastCfg=cfg; ac(); await ensureInput(); if(inMode==='mic'&&opts.onMicGame)opts.onMicGame(); startGame(cfg);}
function startGame(cfg){
  const now=performance.now();
  G={cfg,type:cfg.type,rhythm:!!cfg.rhythm,bpm:cfg.bpm||80,beats:cfg.beats||4,i:0,score:0,combo:0,bestCombo:0,hits:0,misses:0,start:now,limit:cfg.type==='blitz'?60000:0,
     target:null,shownAt:now,hitThis:false,accept:true,needRelease:false,lastHitAt:0,lastHitKey:'',passSince:0,heldSince:0,wrongSince:0,done:false,missed:{},lastBeat:-99};
  if(cfg.type==='blitz'){G.pool=poolSyms(cfg.pool).map(parseChord); G.roll=[]; for(let k=0;k<6;k++)G.roll.push(pick(G.pool,G.roll[G.roll.length-1]));}
  else if(cfg.type==='seq'){G.queue=cfg.syms.map(parseChord).filter(Boolean); G.total=G.queue.length;}
  if(G.rhythm){G.beatMs=60000/G.bpm; G.winMs=G.beats*G.beatMs; G.t0=now+G.winMs; G.accept=false;}
  screenHeld.clear(); heldMidi.clear();
  $('#otherFree').hidden=cfg.type!=='free'; $('#skip').hidden=G.rhythm||cfg.type==='free';
  setText('#hTL',cfg.type==='blitz'?'Temps':cfg.type==='seq'?'Accord':'Libre');
  show('play'); updateHelp();
  setTarget(cfg.type==='blitz'?G.roll[0]:cfg.type==='seq'?G.queue[0]:parseChord(cfg.free)); updateHud(); root.scrollIntoView({block:'start'});
}
function setTarget(c){
  G.target=c; G.shownAt=performance.now(); G.hitThis=false; G.heldSince=0; G.passSince=0; G.wrongSince=0; G.needRelease=(G.lastHitKey===c.key);
  const el=$('#chordName'); el.textContent=c.sym; el.className='chord'+(c.sym.length>5?' sm':c.sym.length>3?' md':''); void el.offsetWidth; el.classList.add('pop');
  $('#tones').innerHTML=c.tones.map((t,i)=>'<span'+(i===0?' class="r"':'')+'>'+esc(t)+'</span>').join('');
  markTargets(c); renderLane(); setStage('wait'); setText('#hear',"J'entends : —");
}
function upcoming(){return G.type==='blitz'?G.roll.slice(1,5):G.type==='seq'?G.queue.slice(G.i+1,G.i+5):[];}
function renderLane(){const u=upcoming(); $('#lane').innerHTML=u.length?'<small>Ensuite</small>'+u.map(c=>'<span class="q">'+esc(c.sym)+'</span>').join(''):'';}
function updateHud(){
  setText('#hScore',G.score); setText('#hCombo',G.combo); const mult=1+Math.min(4,Math.floor(G.combo/5)); setText('#hMult',mult>1?'×'+mult:'');
  if(G.type==='seq') setText('#hTime',Math.min(G.i+1,G.total)+'/'+G.total); else if(G.type==='free') setText('#hTime','—');
}
function updateHelp(){$('#helpBtn').classList.toggle('on',!!S.set.help);}
function registerHit(now){
  const c=G.target; if(!c||G.hitThis) return;
  G.combo++; G.bestCombo=Math.max(G.bestCombo,G.combo); G.hits++;
  const mult=1+Math.min(4,Math.floor(G.combo/5)); let pts=0;
  if(G.type!=='free'){let bonus=Math.max(0,80-Math.round((now-G.shownAt)/1000*20)); if(G.rhythm){bonus=((now-G.t0-G.i*G.winMs)/G.winMs)<0.5?60:20;} pts=(100+bonus)*mult; G.score+=pts;} else {S.xp+=3;}
  stat(c.sym,true); G.lastHitAt=now; G.lastHitKey=c.key; touchStreak();
  sfxHit(G.combo%5===0); const r=$('#stage').getBoundingClientRect(); burst(r.left+r.width/2,r.top+r.height/2,G.combo%5===0?70:36);
  if(pts) floatText('+'+pts+(mult>1?' ×'+mult:''));
  if(G.type==='blitz'&&G.combo%5===0){G.limit+=2000; setTimeout(()=>floatText('+2 s'),250);}
  G.hitThis=true; setStage('hit');
  if(G.rhythm||G.type==='free'){ G.needRelease=true; if(G.type==='free'){G.hitThis=false;} }
  else setTimeout(()=>{ if(G&&!G.done&&G.target===c) advance(); },G.type==='blitz'?120:260);
  updateHud();
}
function registerMiss(){
  const c=G.target; if(!c) return; G.misses++; G.combo=0; G.missed[c.sym]=(G.missed[c.sym]||0)+1; stat(c.sym,false); sfxMiss(); shake(); floatText('Raté'); updateHud();
}
function advance(){
  if(G.type==='blitz'){G.roll.shift(); G.roll.push(pick(G.pool,G.roll[G.roll.length-1])); setTarget(G.roll[0]);}
  else{G.i++; if(G.i>=G.total){finish();return;} setTarget(G.queue[G.i]); updateHud();}
}
function finish(){
  if(!G||G.done) return; G.done=true;
  const tot=G.hits+G.misses, acc=tot?G.hits/tot:0; let stars=0;
  if(G.type==='blitz') stars=G.score>=2500?3:G.score>=1200?2:G.score>=400?1:0; else stars=acc>=0.9?3:acc>=0.7?2:acc>=0.4?1:0;
  const gain=G.type==='free'?0:Math.round(G.score/10)+G.hits*2, L0=lvOf(S.xp); S.xp+=gain; const L1=lvOf(S.xp);
  let rec=false; if(G.type==='blitz'&&G.score>(S.best.blitz||0)){S.best.blitz=G.score; rec=true;}
  save(); renderPlayer(); setText('#bestBlitz',S.best.blitz||0);
  setText('#resTitle',rec?'Nouveau record !':stars>=3?'Parfait !':stars>=1?'Bien joué !':'On réessaie ?');
  $('#resStars').innerHTML=[0,1,2].map(i=>'<svg class="star'+(i<stars?' on':'')+'" viewBox="0 0 24 24"><path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18l-6.5 4 1.7-7.4-5.7-5 7.5-.7z"/></svg>').join('');
  setText('#resScore',G.score); setText('#rH',G.hits); setText('#rM',G.misses); setText('#rC',G.bestCombo); setText('#resXp','+'+gain+' XP');
  const w=Object.keys(G.missed).sort((a,b)=>G.missed[b]-G.missed[a]).slice(0,4); let note=w.length?'À retravailler : '+w.join(', '):'';
  if(L1>L0) note='Niveau '+L1+' : '+LVN[Math.min(L1-1,LVN.length-1)]+' ! '+note; setText('#resNote',note);
  $('#ovl').hidden=false; const r=$('#stage').getBoundingClientRect(); burst(r.left+r.width/2,r.top+80,stars*30+10);
}

/* main loop */
function loop(now){
  if(!alive) return;
  requestAnimationFrame(loop);
  if(root.offsetParent===null) return;
  let mic=null;
  if(inMode==='mic'&&micOn&&an){mic=micFrame(now); const lw=Math.max(0,Math.min(100,(mic.mx+100)/70*100))+'%'; $('#lvFill').style.width=lw; $('#lvPlayFill').style.width=lw;} else {$('#lvFill').style.width='0%'; $('#lvPlayFill').style.width='0%';}
  drawFx();
  if(!G||G.done||$('#play').hidden) return;
  const T=G.target, thr=S.set.strict/100;
  if(G.type==='blitz'){const rem=G.limit-(now-G.start); if(rem<=0){finish();return;} setText('#hTime',Math.ceil(rem/1000)); $('#hBar').style.width=Math.max(0,rem/G.limit*100)+'%';}
  else if(G.type==='seq'&&!G.rhythm) $('#hBar').style.width=(G.i/G.total*100)+'%';
  if(G.rhythm){
    const el=now-G.t0, cnt=$('#countIn');
    const bn=Math.floor(el/G.beatMs); if(bn!==G.lastBeat){G.lastBeat=bn; if(S.set.metro) click((((bn%G.beats)+G.beats)%G.beats)===0);}
    if(el<0){G.accept=false; cnt.hidden=false; setText(cnt,-bn); $('#hBar').style.width='0%';}
    else{
      cnt.hidden=true; G.accept=true; const idx=Math.floor(el/G.winMs);
      while(G.i<idx&&G.i<G.total){if(!G.hitThis)registerMiss(); G.i++; if(G.i<G.total)setTarget(G.queue[G.i]);}
      if(G.i>=G.total){finish();return;}
      updateHud(); $('#hBar').style.width=Math.min(100,(el-G.i*G.winMs)/G.winMs*100)+'%';
    }
  }
  presentPcs.clear(); let on=new Set();
  if(inMode==='mic'){
    const tgt=(mic&&mic.ok)?mic.ch:chView.fill(0); for(let i=0;i<12;i++){chS[i]+=((mic&&mic.ok?tgt[i]:0)-chS[i])*0.35; if(mic&&mic.ok&&chS[i]>=0.4)presentPcs.add(i);}
    if(T&&T.midis) T.midis.forEach(m=>{if(presentPcs.has(m%12))on.add(m);});
    if(T&&G.accept&&!G.hitThis&&now>deafUntil&&mic&&mic.ok){
      const a=analyse(chS,T); setText('#hear',"J'entends : "+(a.bs>=0.7?a.name:'…'));
      let ok=a.ct>=thr&&a.ct>=a.bo+0.04; if(G.needRelease&&!(lastOnsetAt>G.lastHitAt))ok=false;
      if(ok){if(!G.passSince)G.passSince=now; if(now-G.passSince>=170){G.passSince=0; registerHit(now);}} else G.passSince=0;
      if(a.bestKey!==T.key&&a.bo>a.ct&&a.bs>0.85){if(!G.wrongSince)G.wrongSince=now; if(now-G.wrongSince>500)setStage('wrong');} else {G.wrongSince=0; if($('#stage').dataset.s==='wrong')setStage('wait');}
    } else if(T&&!G.hitThis&&mic&&!mic.ok){G.passSince=0; G.needRelease=false; setText('#hear',"J'entends : —");}
    for(let i=0;i<12;i++)chView[i]=chS[i];
  } else {
    const held=inMode==='midi'?heldMidi:screenHeld, hp=new Set(); held.forEach(m=>{hp.add(m%12); on.add(m);});
    for(let i=0;i<12;i++)chView[i]=hp.has(i)?1:0;
    if(!held.size) G.needRelease=false;
    if(T&&G.accept&&!G.hitThis&&held.size){
      const key=[...hp].sort((a,b)=>a-b).join(','), match=key===T.key;
      setText('#hear',"J'entends : "+(match?T.sym:(BYKEY[key]||'…')));
      if(match&&!G.needRelease){if(!G.heldSince)G.heldSince=now; if(now-G.heldSince>=(inMode==='screen'?60:120)){G.heldSince=0; registerHit(now); if(inMode==='screen')setTimeout(()=>screenHeld.clear(),300);}} else G.heldSince=0;
      if(!match&&held.size>=T.pcs.length){if(!G.wrongSince)G.wrongSince=now; if(now-G.wrongSince>250)setStage('wrong'); if(inMode==='screen'&&now-G.wrongSince>1000){screenHeld.clear();G.wrongSince=0;}}
      else{G.wrongSince=0; if($('#stage').dataset.s==='wrong')setStage('wait');}
    } else if(!held.size){setText('#hear',"J'entends : —"); if($('#stage').dataset.s==='wrong')setStage('wait');}
  }
  CB.forEach((d,i)=>{d.firstElementChild.firstElementChild.style.height=Math.round(chView[i]*100)+'%';});
  KEYS.forEach(k=>{k.el.classList.toggle('on',on.has(k.m)); k.el.classList.toggle('hint',!!(S.set.help&&T&&T.midis.includes(k.m)&&!on.has(k.m)));});
}

/* home */
const FREEQ=[['','maj'],['m','min'],['7','7'],['maj7','maj7'],['m7','m7'],['dim','dim'],['aug','aug'],['sus4','sus4'],['sus2','sus2'],['6','6'],['add9','add9']];
let libRoot=0, libQ='';
const PRESETS=[
 {n:'Les 4 accords pop',s:'I – V – vi – IV',d:[[0,''],[7,''],[9,'m'],[5,'']],r:2},
 {n:'Doo-wop',s:'I – vi – IV – V',d:[[0,''],[9,'m'],[5,''],[7,'']],r:2},
 {n:'Blues en 12 mesures',s:'I7 – IV7 – V7',d:[[0,'7'],[0,'7'],[0,'7'],[0,'7'],[5,'7'],[5,'7'],[0,'7'],[0,'7'],[7,'7'],[5,'7'],[0,'7'],[7,'7']],r:1},
 {n:'Cadence jazz',s:'ii7 – V7 – Imaj7',d:[[2,'m7'],[7,'7'],[0,'maj7'],[0,'maj7']],r:2},
 {n:'Cadence andalouse',s:'i – VII – VI – V',d:[[0,'m'],[10,''],[8,''],[7,'']],r:2},
 {n:'Mineur dramatique',s:'i – VI – III – VII',d:[[0,'m'],[8,''],[3,''],[10,'']],r:2},
 {n:'Tour des quartes',s:'les 12 majeurs, par quartes',d:[0,5,10,3,8,1,6,11,4,9,2,7].map(x=>[x,'']),r:1}
];
const presetSyms=(p,k)=>[].concat.apply([],Array(p.r).fill(p.d.map(x=>DISP[(k+x[0])%12]+x[1])));
function parseSong(txt){
  const chords=[],bad=[]; txt.replace(/[|,;]/g,' ').split(/\s+/).filter(Boolean).forEach(t=>{ if(/^[\[(]/.test(t)||/^[x×]\d+$/i.test(t)||/^[-.%/]+$/.test(t))return; const c=parseChord(t); c?chords.push(c.sym.length&&t):bad.push(t);});
  return {syms:chords,bad};
}
function renderSong(){const r=parseSong($('#songText').value); $('#songPills').innerHTML=r.syms.map(s=>'<span class="pill">'+esc(s)+'</span>').join('')+r.bad.map(s=>'<span class="pill bad">'+esc(s)+' ?</span>').join('');}
function renderSongs(){$('#songList').innerHTML=S.songs.map(s=>'<div class="sv"><b>'+esc(s.title)+'</b><div class="row"><span class="small">'+parseSong(s.text).syms.length+' accords</span><span><button class="btn cyan sm" data-ld="'+s.id+'">Charger</button> <button class="btn ghost sm" data-dl="'+s.id+'">Supprimer</button></span></div></div>').join('');}
function renderEx(){
  const k=S.set.exKey|0;
  $('#exList').innerHTML=PRESETS.map((p,i)=>'<div class="ex"><h3>'+esc(p.n)+'</h3><span class="small" style="color:var(--mute)">'+esc(p.s)+'</span><div class="pills">'+presetSyms(p,k).slice(0,Math.min(12,p.d.length*p.r)).map(s=>'<span class="pill">'+esc(s)+'</span>').join('')+'</div><div class="row" style="justify-content:flex-start"><button class="btn lime sm" data-ex="'+i+'" data-rh="0">Pas à pas</button><button class="btn pink sm" data-ex="'+i+'" data-rh="1">En rythme</button></div></div>').join('');
}
function renderFree(){
  $('#rootChips').innerHTML=DISP.map((r,i)=>'<button class="chip'+(i===libRoot?' on':'')+'" data-lr="'+i+'">'+r+'</button>').join('');
  $('#qualChips').innerHTML=FREEQ.map(q=>'<button class="chip'+(q[0]===libQ?' on':'')+'" data-lq="'+q[0]+'">'+q[1]+'</button>').join('');
  setText('#libSel',DISP[libRoot]+libQ);
}
function tab(t){
  $$('#tabs .btn').forEach(b=>{b.classList.toggle('pink',b.dataset.tab===t); b.classList.toggle('ghost',b.dataset.tab!==t);});
  ['blitz','song','ex','free'].forEach(x=>{$('#p-'+x).hidden=x!==t;});
}
function syncSettings(){
  $$('#poolChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.pool===S.set.pool));
  const info={easy:'6 accords : C, F, G, Am, Dm, Em',majors:'Les 12 accords majeurs',minors:'Les 12 accords mineurs',triads:'12 majeurs + 12 mineurs, sans accords de 7e',all:'12 racines × majeur, mineur, 7, maj7, m7'}; setText('#poolInfo',info[S.set.pool]);
  $$('#modeSeg .segb').forEach(b=>b.classList.toggle('on',(b.dataset.rh==='1')===!!S.set.rhythm));
  $$('#beatSeg .segb').forEach(b=>b.classList.toggle('on',+b.dataset.beats===S.set.beats));
  $$('.bpmIn').forEach(i=>i.value=S.set.bpm); $$('.bpmV').forEach(e=>e.textContent=S.set.bpm);
  $('#gateR').value=S.set.gate; $('#strictR').value=S.set.strict; $('#metroT').checked=!!S.set.metro; setText('#bestBlitz',S.best.blitz||0);
}
function songCfg(syms,rh,title){return {type:'seq',syms,rhythm:rh,bpm:S.set.bpm,beats:S.set.beats,title};}
function wire(){
  $('#inSeg').addEventListener('click',e=>{const b=e.target.closest('[data-in]'); if(b){setInput(b.dataset.in);}});
  $('#inGo').addEventListener('click',async()=>{ac(); if(inMode==='mic'){const ok=await startMic(); if(!ok)toast("Micro refusé ou indisponible ici. Essaie le fichier HTML téléchargé, un clavier MIDI ou le clavier à l'écran.",6000);} else await startMidi(); updateInputUI();});
  $('#gateR').addEventListener('input',e=>{S.set.gate=+e.target.value; save(); updateInputUI();});
  $('#strictR').addEventListener('input',e=>{S.set.strict=+e.target.value; save();});
  $('#metroT').addEventListener('change',e=>{S.set.metro=e.target.checked; save();});
  $('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]'); if(b)tab(b.dataset.tab);});
  $('#poolChips').addEventListener('click',e=>{const b=e.target.closest('[data-pool]'); if(b){S.set.pool=b.dataset.pool; save(); syncSettings();}});
  $('#goBlitz').addEventListener('click',()=>launch({type:'blitz',pool:S.set.pool}));
  $('#songText').addEventListener('input',renderSong);
  $('#modeSeg').addEventListener('click',e=>{const b=e.target.closest('[data-rh]'); if(b){S.set.rhythm=b.dataset.rh==='1'; save(); syncSettings();}});
  $('#beatSeg').addEventListener('click',e=>{const b=e.target.closest('[data-beats]'); if(b){S.set.beats=+b.dataset.beats; save(); syncSettings();}});
  $$('.bpmIn').forEach(i=>i.addEventListener('input',e=>{S.set.bpm=+e.target.value; save(); syncSettings();}));
  $('#goSong').addEventListener('click',()=>{const r=parseSong($('#songText').value); if(!r.syms.length){toast('Ajoute au moins un accord valide.');return;} if(r.bad.length){toast('Accord non reconnu : '+r.bad[0]);return;} launch(songCfg(r.syms,S.set.rhythm,$('#songTitle').value));});
  $('#saveSong').addEventListener('click',()=>{const t=$('#songTitle').value.trim()||'Sans titre'; S.songs.unshift({id:String(Date.now()),title:t,text:$('#songText').value}); S.songs=S.songs.slice(0,30); save(); renderSongs(); toast('Chanson sauvegardée.');});
  $('#songList').addEventListener('click',e=>{const l=e.target.closest('[data-ld]'),d=e.target.closest('[data-dl]'); if(l){const s=S.songs.find(x=>x.id===l.dataset.ld); if(s){$('#songTitle').value=s.title; $('#songText').value=s.text; renderSong(); root.scrollIntoView({block:'start'});}} if(d){S.songs=S.songs.filter(x=>x.id!==d.dataset.dl); save(); renderSongs();}});
  $('#exKey').innerHTML=DISP.map((r,i)=>'<option value="'+i+'">'+r+'</option>').join(''); $('#exKey').value=S.set.exKey|0;
  $('#exKey').addEventListener('change',e=>{S.set.exKey=+e.target.value; save(); renderEx();});
  $('#exList').addEventListener('click',e=>{const b=e.target.closest('[data-ex]'); if(!b)return; const p=PRESETS[+b.dataset.ex]; launch(songCfg(presetSyms(p,S.set.exKey|0),b.dataset.rh==='1',p.n));});
  $('#goWeak').addEventListener('click',()=>{const w=Object.keys(S.stats).filter(k=>S.stats[k].m>0&&parseChord(k)).sort((a,b)=>S.stats[b].m/(S.stats[b].h+S.stats[b].m)-S.stats[a].m/(S.stats[a].h+S.stats[a].m)).slice(0,8); if(!w.length){toast("Joue d'abord quelques accords : je note ceux que tu rates.");return;} launch(songCfg(w,false,'Points faibles'));});
  $('#rootChips').addEventListener('click',e=>{const b=e.target.closest('[data-lr]'); if(b){libRoot=+b.dataset.lr; renderFree();}});
  $('#qualChips').addEventListener('click',e=>{const b=e.target.closest('[data-lq]'); if(b){libQ=b.dataset.lq; renderFree();}});
  $('#libRnd').addEventListener('click',()=>{libRoot=Math.floor(Math.random()*12); libQ=FREEQ[Math.floor(Math.random()*FREEQ.length)][0]; renderFree();});
  $('#goFree').addEventListener('click',()=>launch({type:'free',free:DISP[libRoot]+libQ}));
  $('#quit').addEventListener('click',()=>{G=null; $('#ovl').hidden=true; show('home');});
  $('#otherFree').addEventListener('click',()=>{G=null; show('home'); tab('free');});
  $('#listen').addEventListener('click',()=>{if(G&&G.target)playChord(G.target.midis);});
  $('#helpBtn').addEventListener('click',()=>{S.set.help=!S.set.help; save(); updateHelp();});
  $('#skip').addEventListener('click',()=>{if(G&&!G.done&&G.target&&!G.rhythm&&G.type!=='free'){registerMiss(); advance();}});
  $('#clearK').addEventListener('click',()=>{screenHeld.clear();});
  $('#again').addEventListener('click',()=>{$('#ovl').hidden=true; if(lastCfg)launch(lastCfg);});
  $('#menu').addEventListener('click',()=>{$('#ovl').hidden=true; G=null; show('home');});
  window.addEventListener('resize',sizeFx);
}
buildKb(); buildCm(); sizeFx(); wire(); renderPlayer(); renderSong(); renderSongs(); renderEx(); renderFree(); syncSettings(); updateInputUI(); tab('blitz'); show('home');
requestAnimationFrame(loop);
const onVis=async()=>{ if(document.hidden||!alive) return; ac(); if(inMode==='mic'&&micOn&&!micAlive()&&G&&!G.done&&!$('#play').hidden){ await startMic(); updateInputUI(); } };
document.addEventListener('visibilitychange',onVis);
function loadSong(syms,title){
  tab('song'); $('#songTitle').value=title||'Ma chanson'; $('#songText').value='| '+syms.join(' | ')+' |'; renderSong();
  root.scrollIntoView({block:'start'});
}
return { loadSong, destroy(){ alive=false; G=null; document.removeEventListener('visibilitychange',onVis); stopMic(); window.removeEventListener('resize',sizeFx); root.innerHTML=''; } };
}
