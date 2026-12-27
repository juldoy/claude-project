import { useState } from 'react';
import * as sp from '../lib/spotify';
import { Icon } from '../components/ui';
import { SHORTCUT_NAME, UG_SEARCH, shortcutUrl } from '../lib/recognize';

export function Settings({ onChange }: { onChange: () => void }) {
  const [id, setId] = useState(sp.getClientId());
  const [msg, setMsg] = useState('');
  const connected = sp.isConnected();
  const uri = sp.redirectUri();
  const [smsg, setSmsg] = useState('');
  const copyText = async (t: string, set: (m: string) => void, ok: string) => { try { await navigator.clipboard.writeText(t); set(ok); } catch { set(t); } };
  const copy = () => copyText(uri, setMsg, 'Adresse copiée.');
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

      <section className="card" id="shazam">
        <h2><Icon n="mic" /> Reconnaître une chanson (Shazam)</h2>
        <p className="small">Un raccourci iPhone écoute la chanson qui joue et ouvre directement ses accords dans Ultimate Guitar. À créer une seule fois (2 minutes) dans l'app <b>Raccourcis</b> :</p>
        <ol className="steps">
          <li>Touche <b>+</b>, puis nomme le raccourci exactement :<div className="uri"><code>{SHORTCUT_NAME}</code><button className="btn ghost sm" onClick={() => copyText(SHORTCUT_NAME, setSmsg, 'Nom copié.')}>Copier</button></div></li>
          <li>Ajoute l'action <b>Reconnaître la musique</b> (Shazam).</li>
          <li>Ajoute <b>Texte</b> et insère-y les variables <b>Artiste</b> puis <b>Titre</b> (touche la variable « Shazam » pour choisir).</li>
          <li>Ajoute <b>Encoder l'URL</b> (encoder le Texte).</li>
          <li>Ajoute <b>URL</b> : colle l'adresse ci-dessous, puis la variable <b>Texte encodé</b> juste après.<div className="uri"><code>{UG_SEARCH}</code><button className="btn ghost sm" onClick={() => copyText(UG_SEARCH, setSmsg, 'Adresse copiée.')}>Copier</button></div></li>
          <li>Ajoute <b>Ouvrir les URL</b>. Terminé.</li>
        </ol>
        <p className="small">Ensuite : bouton <Icon n="mic" size={14} /> en haut de PianoFlow → <b>Écouter avec Shazam</b>. Pour aller encore plus vite, sans ouvrir PianoFlow : Réglages iPhone → Accessibilité → Toucher → <b>Toucher le dos</b> (double toucher), ou le <b>bouton Action</b>.</p>
        <div className="btnrow"><a className="btn pink sm" href={shortcutUrl()}><Icon n="mic" size={16} /> Tester le raccourci</a></div>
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
