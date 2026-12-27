import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Stars } from "../components/engage/Mastery.jsx";
import { FinalCta } from "../components/landing/FinalCta.jsx";
import PublicPage from "../components/landing/PublicPage.jsx";
import { Reveal } from "../components/landing/shared.jsx";
import { api } from "../lib/api.js";
import { shortName } from "../lib/engage.js";
import { useApi } from "../hooks/useApi.js";
import { LEVELS, LEVEL_KEYS } from "../lib/game.js";
import { MONSTER_IMAGES, MONSTER_LABEL } from "../lib/monsters.js";
import { guardianForKey } from "../lib/story.js";

function PlayerStars({ entry, player }) {
  if (!entry) return null;
  return (
    <p className="mon-stars">
      <strong>{shortName(player, 24)}</strong>
      <Stars stars={entry.stars} size="h-5 w-5" label={`${entry.starsEarned} of 3 stars`} />
      <span>{entry.played ? `${entry.wins} win${entry.wins === 1 ? "" : "s"} in ${entry.played}` : "not fought yet"}</span>
    </p>
  );
}

function Monster({ levelKey, index, mastery = null, player = "" }) {
  const l = LEVELS[levelKey];
  const g = guardianForKey(levelKey);
  const img = MONSTER_IMAGES[levelKey];
  const set = (x) => `${x[480]} 480w, ${x[960]} 960w, ${x[1440]} 1440w`;
  const facts = [
    ["You wield", l.weapons],
    ["It carries", g?.weapon],
    ["Arena", l.environment],
    ...(l.attacks ? [["Attacks", `${l.attacks}, over ${l.phases} phases`]] : []),
  ].filter(([, v]) => v);
  const [first, ...rest] = (g?.name || l.monster).split(" ");

  return (
    <section id={levelKey} className="mon" data-level={levelKey} aria-labelledby={`${levelKey}-title`}>
      <picture className="mon-art">
        <source type="image/avif" srcSet={set(img.avif)} sizes="(min-width: 900px) 60vw, 100vw" />
        <source type="image/webp" srcSet={set(img.webp)} sizes="(min-width: 900px) 60vw, 100vw" />
        <img src={img.webp[960]} width={img.width} height={img.height} alt={`${g?.name || l.monster}, rendered from the game's model`} loading={index ? "lazy" : "eager"} decoding="async" draggable={false} />
      </picture>
      <div className="mon-copy">
        <p className="mon-level">
          Level {l.number}, {MONSTER_LABEL[levelKey].toLowerCase()}
        </p>
        <h2 id={`${levelKey}-title`}>
          <span>{first}</span> {rest.join(" ")}
        </h2>
        {g?.lore && <p className="mon-lore">{g.lore}</p>}
        <PlayerStars entry={mastery?.levels.find((x) => x.level === levelKey)} player={player} />
        <p className="mon-hp">
          <span className="hp" aria-hidden>
            <i />
          </span>
          <b className="tabular-nums">{l.hp.toLocaleString("en-US")}</b> <span>HP</span>
        </p>
        <dl className="mon-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {g?.tips?.length > 0 && (
          <Reveal className="mon-tips">
            <h3>How to beat it</h3>
            <ul>
              {g.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function usePlayerMastery() {
  const [params, setParams] = useSearchParams();
  const player = params.get("player") || "";
  const players = useApi(() => api.players().catch(() => []), []);
  const ach = useApi(() => (player ? api.playerAchievements(player) : Promise.resolve(null)), [player]);
  const mastery = ach.data && ach.data.playerName === player ? ach.data.mastery : null;
  const names = (players.data || []).map((p) => p.playerName).sort((x, y) => x.localeCompare(y));
  const choose = (v) => setParams(v ? { player: v } : {}, { replace: true });
  return { player, mastery, names, choose };
}

export default function MonstersView() {
  const navigate = useNavigate();
  useEffect(() => {
    // Legacy `/monsters#demo` is now its own page (hash links are unreliable in the SPA).
    const { hash } = window.location;
    if (hash === "#demo") navigate("/demo", { replace: true });
    else if (hash.length > 1) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [navigate]);
  const { player, mastery, names, choose } = usePlayerMastery();

  return (
    <PublicPage title="Monsters" className="pub-monsters">
      <header className="pub-head">
        <h1>Know what you are hitting</h1>
        <div className="pub-head-side">
          <p>Three guardians, each a step up. The portraits are the game&apos;s own models; the facts and tips match the headset.</p>
          <nav aria-label="Jump to a guardian" className="mon-jump">
            {LEVEL_KEYS.map((k) => (
              <a key={k} href={`#${k}`} data-level={k}>
                {(guardianForKey(k)?.name || LEVELS[k].monster).replace(/^The /, "")}
              </a>
            ))}
          </nav>
          {names.length > 0 && (
            <div className="mon-for">
              <label htmlFor="stars-player">Show stars for</label>
              <select id="stars-player" className="field" value={player} onChange={(e) => choose(e.target.value)}>
                <option value="">No player</option>
                {names.map((n) => (
                  <option key={n} value={n}>
                    {shortName(n, 28)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </header>

      {LEVEL_KEYS.map((k, i) => (
        <Monster key={k} levelKey={k} index={i} mastery={player ? mastery : null} player={player} />
      ))}

      <FinalCta title="See one fall.">
        A Level 2 fight from the game, with every hit marked. <Link to="/demo">Watch the clip</Link>, or open the dashboard and look at real fights.
      </FinalCta>
    </PublicPage>
  );
}
