/* Bloc-Génies — sons 8-bit (WebAudio), particules de blocs, confettis, textes flottants */
{
  const U = BG.u;
  const F = BG.fx = {};
  let ac = null;
  F.sound = true;
  F.music = false;
  const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; };

  function tone(freq, dur = .1, type = 'square', vol = .08, when = 0, slide = 0) {
    if (!F.sound) return; const a = ctx(); if (!a) return;
    const t = a.currentTime + when;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  function noiseBurst(dur = .15, vol = .12, when = 0, hp = 800) {
    if (!F.sound) return; const a = ctx(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = a.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(a.currentTime + when);
  }
  F.click = () => tone(660, .05, 'square', .05);
  F.good = (combo = 0) => { const b = 523 * Math.pow(2, Math.min(combo, 12) / 12); tone(b, .08); tone(b * 1.25, .08, 'square', .08, .07); tone(b * 1.5, .14, 'square', .08, .14); };
  F.bad = () => { tone(180, .25, 'sawtooth', .07, 0, -80); };
  F.breakBlock = () => { noiseBurst(.18, .16, 0, 400); tone(120, .1, 'triangle', .1, 0, -60); };
  F.hit = () => { noiseBurst(.1, .14, 0, 1500); tone(90, .15, 'square', .08, 0, -40); };
  F.coin = () => { tone(988, .06, 'square', .06); tone(1319, .18, 'square', .06, .06); };
  F.jump = () => tone(300, .15, 'square', .07, 0, 500);
  F.fall = () => tone(500, .4, 'triangle', .08, 0, -420);
  F.levelUp = () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .14, 'square', .07, i * .1)); };
  F.win = () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .18, 'square', .07, i * .12)); tone(1319, .5, 'triangle', .08, .6); };
  F.chest = () => { noiseBurst(.3, .08, 0, 2500); [784, 988, 1175, 1568].forEach((f, i) => tone(f, .12, 'triangle', .08, .1 + i * .08)); };
  F.pop = () => tone(880, .05, 'triangle', .07, 0, 400);
  F.tick = () => tone(1200, .03, 'square', .03);

  // musique de fond chiptune (boucle douce)
  let musicTimer = 0;
  const mel = [523, 0, 659, 0, 784, 659, 523, 0, 587, 0, 698, 0, 880, 698, 587, 0, 523, 0, 659, 0, 784, 1047, 988, 784, 698, 0, 659, 0, 587, 0, 523, 0];
  const bass = [131, 131, 165, 165, 147, 147, 175, 175];
  let step = 0;
  F.setMusic = on => {
    F.music = on; clearInterval(musicTimer);
    if (!on) return;
    musicTimer = setInterval(() => {
      if (!F.sound || document.hidden) return;
      const m = mel[step % mel.length]; if (m) tone(m, .16, 'square', .025);
      if (step % 4 === 0) tone(bass[(step / 4) % bass.length], .3, 'triangle', .05);
      step++;
    }, 190);
  };

  F.vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  // particules : fragments de bloc qui volent depuis un élément
  F.shatter = (el, code = 's', n = 14) => {
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const url = BG.blocks.texURL(code);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div');
      p.className = 'shard';
      const s = 6 + Math.random() * 10;
      p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:${s}px;height:${s}px;background-image:url(${url});background-position:${-Math.random() * 10}px ${-Math.random() * 10}px`;
      document.body.appendChild(p);
      const ang = Math.random() * Math.PI * 2, d = 60 + Math.random() * 120;
      p.animate([
        { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d + 80}px)) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 }
      ], { duration: 650 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
    }
  };

  F.float = (el, text, color = '#fff') => {
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const p = document.createElement('div');
    p.className = 'floater'; p.textContent = text; p.style.color = color;
    p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.top + r.height / 3) + 'px';
    document.body.appendChild(p);
    p.animate([{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-30px) scale(1.15)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-90px) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => p.remove();
  };

  // vol d'une icône vers un élément cible (ex. compteur de gemmes)
  F.fly = (fromEl, toEl, html) => {
    if (!fromEl || !toEl) return;
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const p = document.createElement('div'); p.className = 'flyer'; p.innerHTML = html;
    p.style.left = (a.left + a.width / 2) + 'px'; p.style.top = (a.top + a.height / 2) + 'px';
    document.body.appendChild(p);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    p.animate([{ transform: 'translate(-50%,-50%) scale(1.4)' }, { transform: `translate(calc(-50% + ${dx * .5}px), calc(-50% + ${dy * .5 - 80}px)) scale(1.2)` }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.5)`, opacity: .6 }], { duration: 800, easing: 'ease-in' }).onfinish = () => { p.remove(); toEl.classList.remove('bump'); void toEl.offsetWidth; toEl.classList.add('bump'); };
  };

  // confettis carrés (pixels)
  F.confetti = (n = 120) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'); c.className = 'confetti';
    c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext('2d');
    const cols = ['#ff3b3b', '#ffd21f', '#3ddc4a', '#2fa8ff', '#c561ff', '#ff7ad9', '#ffffff'];
    const ps = Array.from({ length: n }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * .5, vx: Math.random() * 4 - 2, vy: 2 + Math.random() * 4, s: 6 + Math.random() * 8, c: U.pick(cols), r: Math.random() * 6 }));
    let t = 0;
    const loop = () => {
      x.clearRect(0, 0, c.width, c.height);
      ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .05; p.r += .1; x.fillStyle = p.c; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); x.restore(); });
      if (++t < 220) requestAnimationFrame(loop); else c.remove();
    };
    loop();
  };

  F.shake = el => { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
}
