import { useState } from 'react';
import * as sp from '../lib/spotify';
import { Icon } from '../components/ui';
import { getAuddToken, setAuddToken } from '../lib/recognize';

export function Settings({ onChange }: { onChange: () => void }) {
  const [id, setId] = useState(sp.getClientId());
  const [msg, setMsg] = useState('');
  const connected = sp.isConnected();
  const uri = sp.redirectUri();
  const [smsg, setSmsg] = useState('');
  const [tok, setTok] = useState(getAuddToken());
  const copy = async () => { try { await navigator.clipboard.writeText(uri); setMsg('Adresse copiée.'); } catch { setMsg(uri); } };
  return (
    <div className="screen">
      <section className="card">
        <h2><Icon n="spotify" /> Spotify</h2>
        {connected ? <>
          <p>Connecté. La musique joue dans l'app Spotify de ton téléphone, en arrière-plan, pendant que tu restes dans PianoFlow.</p>
          <div className="btnrow"><button className="btn lime sm" onClick={sp.openSpotifyApp}>Ouvrir Spotify</button><button className="btn ghost sm" onClick={() => { sp.logout(); onChange(); }}>Se déconnecter</button></div>
        </> : <>
          <p>Configuration unique (2 minutes) :</p>
          <ol className="steps">
            <li>Va sur <b>developer.spotify.com/dashboard</b> et connecte-toi.</li>
            <li>Clique <b>Create app</b>. Nom : PianoFlow. Coche <b>Web API</b>.</li>
            <li>Dans <b>Redirect URIs</b>, colle exactement :<div className="uri"><code>{uri}</code><button className="btn ghost sm" onClick={copy}>Copier</button></div></li>
            <li>Sauvegarde, puis copie le <b>Client ID</b> ici :</li>
          </ol>
          <input type="text" placeholder="Client ID" value={id} onChange={e => setId(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <div className="btnrow" style={{ marginTop: 12 }}>
            <button className="btn cyan" disabled={id.trim().length < 20} onClick={async () => { sp.setClientId(id); try { await sp.login(); } catch (e) { setMsg((e as Error).message); } }}>Connecter Spotify</button>
          </div>
        </>}
        {msg && <p className="small hint-msg">{msg}</p>}
      </section>

      <section className="card" id="audd">
        <h2><Icon n="mic" /> Reconnaître une chanson</h2>
        <p className="small">Le bouton micro en haut de l'app écoute la chanson et ouvre ses accords dans Ultimate Guitar. Ça marche tout de suite, sans rien configurer (environ 10 fois par jour).</p>
        <p className="small"><b>Optionnel, pour en faire plus</b> : crée un compte gratuit sur <a href="https://dashboard.audd.io" target="_blank" rel="noreferrer">dashboard.audd.io</a> et colle ton jeton (API token) ici. Il reste seulement sur ton téléphone.</p>
        <input type="text" placeholder="Jeton AudD (optionnel)" value={tok} onChange={e => setTok(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <div className="btnrow" style={{ marginTop: 12 }}><button className="btn cyan sm" onClick={() => { setAuddToken(tok); setSmsg(tok.trim() ? 'Jeton enregistré.' : 'Jeton retiré.'); }}>Enregistrer</button></div>
        {smsg && <p className="small hint-msg">{smsg}</p>}
      </section>

      <section className="card">
        <h2>Installer sur ton téléphone</h2>
        <p><b>iPhone</b> (Safari) : bouton Partager, puis « Sur l'écran d'accueil ».<br /><b>Android</b> (Chrome) : menu ⋮, puis « Installer l'application ».</p>
      </section>

      <section className="card">
        <h2>Accords et paroles</h2>
        <p className="small">Les paroles viennent de LRCLIB, une base de paroles libre, chargées au moment où tu ouvres une chanson. Les accords sont ceux que tu ajoutes (par exemple copiés depuis Ultimate Guitar) et restent sur ton téléphone.</p>
        <p className="small">Astuce Chord Rush : en mode micro, Spotify est mis en pause pendant le défi pour que la musique ne fausse pas la détection.</p>
      </section>
    </div>
  );
}
