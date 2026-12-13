import { useEffect, useMemo, useState } from 'react';
import { Icon, Modal } from './ui';
import { DISP, parseChord } from '../chordrush/theory';
import {
  GLUE, appendGridChord, attachTimes, chordAtTime, diatonicChords, fromChordPro, keyName, lyricsToLines,
  normalizeSheet, placeChordAt, toChordPro, undoGrid, type PLine
} from '../lib/chordpro';
import type { Lyrics } from '../lib/lyrics';
import type { Grid } from '../data/progressions';
import { playChord } from '../lib/audio';
import { positionNow, useTicker } from '../lib/player';

type Mode = 'touch' | 'grid' | 'text';
const QUALS: [string, string][] = [['', 'maj'], ['m', 'min'], ['7', '7'], ['maj7', 'maj7'], ['m7', 'm7'], ['sus2', 'sus2'], ['sus4', 'sus4'], ['dim', 'dim'], ['add9', 'add9'], ['6', '6']];
const SECTIONS = ['Intro', 'Couplet', 'Pré-refrain', 'Refrain', 'Pont', 'Fin'];

function keyOf(sym: string | undefined): [number, boolean] {
  const c = sym ? parseChord(sym) : null;
  if (!c) return [0, false];
  return [c.root, c.quality.startsWith('m') && !c.quality.startsWith('maj')];
}
const gridChords = (g?: Grid) => (g ? g.sections.flatMap(s => s[1].split(/\s+/)) : []);

function LiveTicker({ lines, on }: { lines: PLine[]; on: (i: number) => void }) {
  useTicker(250);
  const pos = chordAtTime(lines, positionNow());
  const idx = pos ? pos[0] : -1;
  useEffect(() => on(idx), [idx]);
  return null;
}

export function ChordPlacer({ title, initial, lyrics, grid, trackActive, onSave, onClose }: {
  title: string; initial: string; lyrics: Lyrics | null; grid?: Grid; trackActive: boolean;
  onSave: (chordpro: string) => void; onClose: () => void;
}) {
  const synced = lyrics?.synced || null;
  const [lines, setLines] = useState<PLine[]>(() => {
    if (initial.trim()) return synced ? attachTimes(fromChordPro(initial), synced) : fromChordPro(initial);
    if (synced) return lyricsToLines(synced.filter(l => l.text));
    if (lyrics?.plain) return lyricsToLines(lyrics.plain.split('\n').map(text => ({ text })));
    return [];
  });
  const hasWords = lines.some(l => l.kind === 'line' && l.words.some(w => w.replace(GLUE, '')));
  const [mode, setMode] = useState<Mode>(hasWords ? 'touch' : 'grid');
  const [text, setText] = useState('');
  const firstChord = useMemo(() => { for (const l of lines) if (l.kind === 'line') for (const c of l.chords) if (c) return c; return undefined; }, []);
  const [[root, minor], setKey] = useState<[number, boolean]>(() => keyOf(grid?.key || firstChord));
  const [sel, setSel] = useState<string | null>(null);
  const [eraser, setEraser] = useState(false);
  const [custom, setCustom] = useState<string[]>([]);
  const [picker, setPicker] = useState(false);
  const [pRoot, setPRoot] = useState(0);
  const [pQ, setPQ] = useState('');
  const [live, setLive] = useState(false);
  const [liveLine, setLiveLine] = useState(-1);
  const [msg, setMsg] = useState('');

  const timed = lines.some(l => l.kind === 'line' && l.t !== undefined);
  const used = useMemo(() => { const s: string[] = []; for (const l of lines) if (l.kind === 'line') for (const c of l.chords) if (c && !s.includes(c)) s.push(c); return s; }, [lines]);
  const diat = diatonicChords(root, minor);
  const extra = [...new Set([...used, ...gridChords(grid), ...custom])].filter(c => !diat.includes(c));

  const tapChord = (c: string) => {
    playChord(c);
    setEraser(false);
    if (mode === 'grid') { setLines(l => appendGridChord(l, c)); return; }
    if (mode === 'touch' && live) {
      const pos = chordAtTime(lines, positionNow());
      if (pos) setLines(l => placeChordAt(l, pos[0], pos[1], c));
      return;
    }
    setSel(c === sel ? null : c);
  };
  const tapWord = (li: number, wi: number, cur: string | null) => {
    if (eraser) { setLines(l => placeChordAt(l, li, wi, null)); return; }
    if (!sel) { if (cur) { setLines(l => placeChordAt(l, li, wi, null)); } else setMsg('Choisis d\'abord un accord dans la palette.'); return; }
    setMsg('');
    setLines(l => placeChordAt(l, li, wi, cur === sel ? null : sel));
  };
  const switchMode = (m: Mode) => {
    if (mode === 'text' && m !== 'text') setLines(fromChordPro(normalizeSheet(text)));
    if (m === 'text') setText(toChordPro(lines));
    setLive(false); setMode(m);
  };
  const useGrid = () => {
    if (!grid) return;
    let out: PLine[] = [...lines];
    for (const [name, seq] of grid.sections) { out.push({ kind: 'section', label: name }); for (const c of seq.split(/\s+/)) out = appendGridChord(out, c); }
    setLines(out);
  };
  const save = () => {
    const final = mode === 'text' ? normalizeSheet(text) : toChordPro(lines);
    onSave(final); onClose();
  };
  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { setText(t); setMsg('Collé : le format Ultimate Guitar est converti à la sauvegarde.'); } }
    catch { setMsg('Collage bloqué : appuie longuement dans la zone de texte, puis Coller.'); }
  };

  const chordBtn = (c: string, kind: string) => (
    <button key={kind + c} className={'pchord ' + kind + (sel === c && mode === 'touch' && !live ? ' on' : '')} onClick={() => tapChord(c)}>{c}</button>
  );

  return (
    <Modal title={`Accords : ${title}`} onClose={onClose}>
      <div className="seg placer-tabs">
        <button className={'segb' + (mode === 'touch' ? ' on' : '')} onClick={() => switchMode('touch')} disabled={!hasWords && mode !== 'text'}>Sur les paroles</button>
        <button className={'segb' + (mode === 'grid' ? ' on' : '')} onClick={() => switchMode('grid')}>Grille</button>
        <button className={'segb' + (mode === 'text' ? ' on' : '')} onClick={() => switchMode('text')}>Texte / UG</button>
      </div>

      {mode !== 'text' && (
        <div className="palette">
          <div className="keyrow">
            <span className="small">Tonalité</span>
            <select value={root} onChange={e => setKey([+e.target.value, minor])} aria-label="Note de la tonalité">{DISP.map((n, i) => <option key={n} value={i}>{n}</option>)}</select>
            <div className="seg mini">
              <button className={'segb' + (!minor ? ' on' : '')} onClick={() => setKey([root, false])}>Majeur</button>
              <button className={'segb' + (minor ? ' on' : '')} onClick={() => setKey([root, true])}>Mineur</button>
            </div>
            <b className="keyname">{keyName(root, minor)}</b>
          </div>
          <div className="pchords">{diat.map(c => chordBtn(c, 'diat'))}</div>
          <div className="pchords">
            {extra.map(c => chordBtn(c, 'extra'))}
            <button className="pchord add" onClick={() => setPicker(!picker)} aria-label="Autre accord"><Icon n="plus" size={18} /></button>
            {mode === 'touch' && <button className={'pchord tool' + (eraser ? ' on' : '')} onClick={() => { setEraser(!eraser); setSel(null); }}>Gomme</button>}
            {mode === 'grid' && <button className="pchord tool" onClick={() => setLines(undoGrid)}>Annuler</button>}
          </div>
          {picker && (
            <div className="picker">
              <div className="chips">{DISP.map((n, i) => <button key={n} className={'chip' + (pRoot === i ? ' on' : '')} onClick={() => setPRoot(i)}>{n}</button>)}</div>
              <div className="chips">{QUALS.map(([q, l]) => <button key={q} className={'chip' + (pQ === q ? ' on' : '')} onClick={() => setPQ(q)}>{l}</button>)}</div>
              <button className="btn lime sm" onClick={() => { const c = DISP[pRoot] + pQ; setCustom(x => [...new Set([...x, c])]); setPicker(false); tapChord(c); }}>Ajouter {DISP[pRoot] + pQ}</button>
            </div>
          )}
          {mode === 'touch' && (
            <p className="small placer-help">
              {live ? 'Au rythme : touche l\'accord au moment où il change, il se place tout seul. Corrige ensuite au toucher.'
                : eraser ? 'Gomme : touche un accord pour l\'enlever.'
                  : sel ? `Touche un mot pour y placer ${sel}.` : 'Choisis un accord, puis touche le mot où il commence.'}
            </p>
          )}
          {mode === 'touch' && timed && (
            <button className={'btn sm ' + (live ? 'pink' : 'ghost')} disabled={!trackActive && !live} onClick={() => { setLive(!live); setSel(null); setEraser(false); }}>
              <Icon n="bolt" size={14} /> {live ? 'Arrêter le mode au rythme' : trackActive ? 'Placer au rythme de la musique' : 'Au rythme : lance la chanson d\'abord'}
            </button>
          )}
          {msg && <p className="small hint-msg">{msg}</p>}
        </div>
      )}

      {mode === 'touch' && (
        <div className="placer">
          {live && <LiveTicker lines={lines} on={i => i !== liveLine && setLiveLine(i)} />}
          {lines.map((l, li) => l.kind === 'section'
            ? <div key={li} className="sheet-sec">{l.label}</div>
            : !l.words.length ? <div key={li} className="sheet-gap" />
              : <div key={li} className={'pline' + (live && li === liveLine ? ' now' : '')}>{l.words.map((w, wi) => (
                <button key={wi} className={'pword' + (l.chords[wi] ? ' has' : '') + (w.startsWith(GLUE) ? ' glued' : '')} onClick={() => tapWord(li, wi, l.chords[wi])}>
                  <b>{l.chords[wi] || ' '}</b><span>{w.replace(GLUE, '') || ' '}</span>
                </button>))}</div>)}
        </div>
      )}

      {mode === 'grid' && (
        <div className="gridview">
          <div className="chips">{SECTIONS.map(s => <button key={s} className="chip" onClick={() => setLines(l => [...l, { kind: 'section', label: s }])}>+ {s}</button>)}</div>
          {grid && <button className="btn fire sm" onClick={useGrid}>Utiliser la grille suggérée ({grid.key})</button>}
          <div className="gridlines">
            {lines.filter(l => l.kind === 'section' || l.words.every(w => w === '')).map((l, i) => l.kind === 'section'
              ? <div key={i} className="sheet-sec">{l.label}</div>
              : <div key={i} className="pills">{l.chords.map((c, j) => <span key={j} className="pill">{c}</span>)}</div>)}
            {!lines.some(l => l.kind === 'line' && l.words.every(w => w === '') && l.words.length) && <p className="small">Touche les accords de la palette dans l'ordre : ils s'ajoutent à la grille, mesure par mesure. Ajoute une section avant (Couplet, Refrain…).</p>}
          </div>
        </div>
      )}

      {mode === 'text' && <>
        <p className="small">Colle la tab copiée depuis Ultimate Guitar ou écris en ChordPro : <code>[C]Hello [G]world</code>.</p>
        <div className="btnrow"><button className="btn cyan sm" onClick={paste}>Coller</button>{text && <button className="btn ghost sm" onClick={() => setText('')}>Effacer</button>}</div>
        {msg && <p className="small hint-msg">{msg}</p>}
        <textarea className="editor" value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
      </>}

      <div className="btnrow end placer-save">
        <button className="btn ghost" onClick={onClose}>Annuler</button>
        <button className="btn lime" onClick={save}>Sauvegarder</button>
      </div>
    </Modal>
  );
}
