import { Icon } from './ui';

export type CrPanel = 'song' | 'blitz' | 'ex' | 'weak' | 'free';

interface Card { id: CrPanel | 'mine'; icon: string; title: string; text: string; cta: string; tone: string }
const CARDS: Card[] = [
  { id: 'blitz', icon: 'bolt', title: 'Défi 60 secondes', text: 'Un accord apparaît, tu le joues le plus vite possible. Idéal pour 5 minutes par jour.', cta: 'Jouer', tone: 'pink' },
  { id: 'ex', icon: 'loop', title: 'Enchaînements classiques', text: 'Les suites d\u2019accords qu\u2019on retrouve dans des milliers de chansons : pop, blues, jazz.', cta: 'Choisir', tone: 'cyan' },
  { id: 'weak', icon: 'star', title: 'Mes points faibles', text: 'Rejoue les accords que tu rates le plus souvent.', cta: 'M\u2019entraîner', tone: 'fire' },
  { id: 'free', icon: 'search', title: 'Un accord à la fois', text: 'Choisis un accord, écoute-le et apprends-le sans chrono.', cta: 'Explorer', tone: 'lime' },
];

export function ChordsHub({ song, input, onPick, onChangeInput }: {
  song: { title: string; chords: string[] } | null; input: string;
  onPick: (p: CrPanel | 'mine') => void; onChangeInput: () => void;
}) {
  return (
    <div className="hub">
      <h1 className="hub-title">Exercices d’accords</h1>
      <p className="hub-sub">Choisis un exercice. Chacun dure quelques minutes.</p>

      <button className="hub-card hub-mine" onClick={() => onPick('mine')} disabled={!song}>
        <span className="hub-ico"><Icon n="piano" size={26} /></span>
        <span className="hub-txt">
          <b>Les accords de ma chanson</b>
          <small>{song ? <>Joue un par un les accords de <i>{song.title}</i> ({song.chords.length} accords).</> : 'Ouvre une chanson avec des accords dans Pratique, puis reviens ici.'}</small>
        </span>
        {song && <span className="btn pink sm">Jouer</span>}
      </button>

      {CARDS.map(c => (
        <button key={c.id} className="hub-card" onClick={() => onPick(c.id)}>
          <span className={'hub-ico ' + c.tone}><Icon n={c.icon} size={24} /></span>
          <span className="hub-txt"><b>{c.title}</b><small>{c.text}</small></span>
          <span className="hub-go">›</span>
        </button>
      ))}

      <button className="hub-link" onClick={() => onPick('song')}><Icon n="edit" size={16} /> Écrire ma propre suite d’accords</button>
      <p className="hub-input">Je joue avec : <b>{input}</b> · <button className="linkbtn" onClick={onChangeInput}>changer</button></p>
    </div>
  );
}
