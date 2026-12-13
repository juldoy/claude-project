/* Bloc-Génies — petites fonctions utilitaires */
window.BG = window.BG || {};
{
  const U = BG.u = {};
  U.$ = (s, r = document) => r.querySelector(s);
  U.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  U.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  U.pick = a => a[Math.floor(Math.random() * a.length)];
  U.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.sleep = ms => new Promise(r => setTimeout(r, ms));
  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  U.pad = n => String(n).padStart(2, '0');
  U.today = (d = new Date()) => d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate());
  U.yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return U.today(d); };
  U.clone = o => JSON.parse(JSON.stringify(o ?? null));
  U.weighted = (items, w) => {
    const ws = items.map(w); const tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };
  // générateur pseudo-aléatoire déterministe
  U.seeded = seed => { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) | 0; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
  U.fmtTime = ms => { const m = Math.floor(ms / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
  U.h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  U.dateFr = (d = new Date()) => d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' });
}
