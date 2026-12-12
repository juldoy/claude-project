import { useState } from 'react';
import { SongCard } from './Discover';
import { allSongs, openSong, removeCustom, useApp } from '../lib/store';
import { Icon } from '../components/ui';

type Tab = 'fav' | 'learning' | 'learned' | 'sheets' | 'recent';

export function Library({ go }: { go: (t: string) => void }) {
  const s = useApp();
  const [tab, setTab] = useState<Tab>('fav');
  const songs = allSongs(s);
  const by = (ids: string[]) => ids.map(id => songs.find(x => x.id === id)).filter(Boolean) as typeof songs;
  const lists: Record<Tab, typeof songs> = {
    fav: by(s.favorites),
    learning: songs.filter(x => s.status[x.id] === 'learning'),
    learned: songs.filter(x => s.status[x.id] === 'learned'),
    sheets: songs.filter(x => s.sheets[x.id]),
    recent: by(s.recent)
  };
  const labels: Record<Tab, string> = { fav: 'Favoris', learning: 'En cours', learned: 'Appris', sheets: 'Avec accords', recent: 'Récents' };
  const list = lists[tab];
  const open = (id: string) => { openSong(id); go('practice'); };
  return (
    <div className="screen">
      <div className="stats">
        <div className="statbox"><b>{lists.learned.length}</b><small>apprises</small></div>
        <div className="statbox"><b>{lists.learning.length}</b><small>en cours</small></div>
        <div className="statbox"><b>{lists.sheets.length}</b><small>avec accords</small></div>
      </div>
      <div className="chips">{(Object.keys(labels) as Tab[]).map(t => <button key={t} className={'chip' + (tab === t ? ' on' : '')} onClick={() => setTab(t)}>{labels[t]} <small>{lists[t].length}</small></button>)}</div>
      <div className="list">{list.map(x => (
        <div key={x.id} className="libitem">
          <SongCard song={x} onOpen={() => open(x.id)} />
          {x.custom && <button className="iconbtn sm del" aria-label="Supprimer cette chanson" onClick={() => confirm(`Supprimer « ${x.title} » de tes chansons ?`) && removeCustom(x.id)}><Icon n="close" size={14} /></button>}
        </div>))}</div>
      {!list.length && <div className="card empty-card"><Icon n="heart" size={44} /><p>Rien ici pour l'instant. Touche le cœur ou les boutons « En cours » et « Appris » sur une chanson.</p><button className="btn pink" onClick={() => go('discover')}>Trouver une chanson</button></div>}
    </div>
  );
}
