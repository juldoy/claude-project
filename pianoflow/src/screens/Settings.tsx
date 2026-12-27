import { useState } from 'react';
import * as sp from '../lib/spotify';
import { Icon } from '../components/ui';
import { getAuddToken, setAuddToken } from '../lib/recognize';
import { getRelay, setRelay, testRelay, workerCode } from '../lib/ugtab';

export function Settings({ onChange }: { onChange: () => void }) {
  const [id, setId] = useState(sp.getClientId());
  const [msg, setMsg] = useState('');
  const connected = sp.isConnected();
  const uri = sp.redirectUri();
  const [smsg, setSmsg] = useState('');
  const [tok, setTok] = useState(getAuddToken());
  const [relay, setRelayUrl] = useState(getRelay());
  const [rmsg, setRmsg] = useState('');
  const code = workerCode(location.origin);
  const copyCode = async () => { try { await navigator.clipboard.writeText(code); setRmsg('Code copié.'); } catch { setRmsg('Copie impossible : sélectionne le code ci-dessous.'); } };
  const saveRelay = async () => {
    setRelay(relay); setRelayUrl(getRelay());
    if (!getRelay()) { setRmsg('Relais retiré.'); return; }
    setRmsg('Test en cours…');
    try { const u = await testRelay(); setRmsg(u ? '✅ Ça marche ! Les boutons UG ouvriront directement la partition.' : "Le relais répond, mais sans résultat UG. Vérifie que le code collé est complet."); }
    catch { setRmsg("Le relais ne répond pas. Vérifie l'adresse (elle finit par .workers.dev) et que tu as bien cliqué Deploy."); }
  };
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

      <section className="card" id="relay">
        <h2><Icon n="guitar" /> Relais Ultimate Guitar</h2>
        <p className="small">Pour que les boutons UG ouvrent la partition dans l'app (et non l'App Store), PianoFlow doit lire la recherche UG via un relais. Le relais public gratuit tombe souvent en panne ; ton propre relais Cloudflare est gratuit et fiable. Une seule fois, environ 5 minutes (les noms des menus peuvent varier un peu) :</p>
        <ol className="steps">
          <li>Va sur <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noreferrer"><b>dash.cloudflare.com</b></a> et crée un compte gratuit (courriel + mot de passe).</li>
          <li>Dans le menu, ouvre <b>Workers &amp; Pages</b> (parfois sous « Compute »), puis <b>Create</b> → <b>Hello World</b>. Nom : <b>pianoflow-ug</b>, puis <b>Deploy</b>.</li>
          <li>Touche <b>Edit code</b>, efface tout le code, colle celui-ci, puis <b>Deploy</b> :
            <div className="btnrow" style={{ margin: '8px 0' }}><button className="btn pink sm" onClick={copyCode}>Copier le code</button></div>
            <textarea className="worker-code" readOnly value={code} rows={6} onFocus={e => e.currentTarget.select()} />
          </li>
          <li>Copie l'adresse du worker (elle ressemble à <code>pianoflow-ug.tonnom.workers.dev</code>) et colle-la ici :</li>
        </ol>
        <input type="text" placeholder="https://pianoflow-ug.tonnom.workers.dev" value={relay} onChange={e => setRelayUrl(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />
        <div className="btnrow" style={{ marginTop: 12 }}><button className="btn cyan sm" onClick={saveRelay}>Enregistrer et tester</button></div>
        {rmsg && <p className="small hint-msg">{rmsg}</p>}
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
