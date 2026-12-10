/**
 * The maintenance page, served by the Worker whenever MAINTENANCE=true
 * (see wrangler.toml [vars]). Self-contained on purpose: no assets, no
 * external requests — it must render even when everything else is broken.
 */
export const MAINTENANCE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Togetherland — under maintenance</title>
<style>
  :root {
    --bg: #fff6e6;
    --ink: #34263f;
    --ink-2: #6c5b7b;
    --card: #fffdf8;
    --line: rgba(52, 38, 63, 0.14);
    --coral: #ff6b6b;
    --coral-deep: #e14d4d;
    --sun: #ffc857;
    --mint: #5fd3ad;
    --sky: #80bfff;
    --grape: #a78bfa;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    min-height: 100svh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px 48px;
    background:
      radial-gradient(1100px 700px at 12% -8%, rgba(255, 200, 87, 0.22), transparent 60%),
      radial-gradient(900px 620px at 100% 8%, rgba(128, 191, 255, 0.20), transparent 62%),
      radial-gradient(1000px 800px at 50% 112%, rgba(95, 211, 173, 0.18), transparent 64%),
      var(--bg);
    color: var(--ink);
    font-family: 'Nunito', 'Segoe UI', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .lights { position: fixed; top: 0; left: 0; right: 0; height: 34px; overflow: hidden; pointer-events: none; }
  .lights svg { display: block; width: 100%; height: 34px; }
  main { text-align: center; max-width: 560px; width: 100%; }
  .wheel { display: block; margin: 8px auto 4px; width: 148px; height: auto; }
  .rotor { transform-origin: 75px 75px; animation: spin 48s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .rotor { animation: none; } }
  .eyebrow {
    margin: 10px 0 0;
    font-size: 13px; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase;
    color: var(--coral-deep);
  }
  h1 {
    margin: 8px 0 0;
    font-family: 'Baloo 2', 'Trebuchet MS', 'Segoe UI', sans-serif;
    font-size: clamp(30px, 6vw, 44px); line-height: 1.12; font-weight: 800;
  }
  .sign {
    display: inline-block; margin-top: 18px; padding: 10px 22px;
    background: var(--sun); color: var(--ink);
    border: 2px solid rgba(52, 38, 63, 0.25); border-radius: 12px;
    font-family: 'Baloo 2', 'Trebuchet MS', sans-serif;
    font-size: 17px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase;
    transform: rotate(-2deg);
    box-shadow: 0 10px 24px -12px rgba(78, 52, 100, 0.55);
  }
  p.lede { margin: 20px auto 0; max-width: 46ch; font-size: 17px; line-height: 1.55; color: var(--ink-2); }
  p.lede strong { color: var(--ink); }
  button {
    margin-top: 26px; padding: 13px 30px; border: 0; border-radius: 999px; cursor: pointer;
    background: var(--coral); color: #fff;
    font-family: 'Baloo 2', 'Trebuchet MS', sans-serif; font-size: 17px; font-weight: 800;
    box-shadow: 0 12px 26px -10px rgba(225, 77, 77, 0.7);
    transition: transform 0.15s ease, background 0.15s ease;
  }
  button:hover { background: var(--coral-deep); transform: translateY(-1px); }
  button:active { transform: translateY(1px); }
  .fineprint { margin: 22px auto 0; max-width: 44ch; font-size: 13.5px; line-height: 1.5; color: #9786a5; }
  .card-note {
    margin: 26px auto 0; padding: 14px 18px; max-width: 440px;
    background: var(--card); border: 1px solid var(--line); border-radius: 16px;
    font-size: 14px; color: var(--ink-2); line-height: 1.5;
  }
  .card-note strong { color: var(--ink); }
</style>
</head>
<body>
  <div class="lights" aria-hidden="true">
    <svg viewBox="0 0 1200 34" preserveAspectRatio="none">
      <path d="M0 4 Q 300 30 600 8 T 1200 6" fill="none" stroke="rgba(52,38,63,0.35)" stroke-width="2"/>
      <circle cx="80" cy="14" r="5" fill="#ff6b6b"/><circle cx="230" cy="20" r="5" fill="#ffc857"/>
      <circle cx="390" cy="15" r="5" fill="#5fd3ad"/><circle cx="550" cy="12" r="5" fill="#80bfff"/>
      <circle cx="720" cy="14" r="5" fill="#a78bfa"/><circle cx="880" cy="18" r="5" fill="#ff6b6b"/>
      <circle cx="1040" cy="12" r="5" fill="#ffc857"/><circle cx="1160" cy="10" r="5" fill="#5fd3ad"/>
    </svg>
  </div>
  <main>
    <svg class="wheel" viewBox="0 0 150 150" role="img" aria-label="A slowly turning ferris wheel">
      <g class="rotor">
        <circle cx="75" cy="75" r="58" fill="none" stroke="#34263f" stroke-width="4"/>
        <circle cx="75" cy="75" r="44" fill="none" stroke="rgba(52,38,63,0.35)" stroke-width="2"/>
        <g stroke="#34263f" stroke-width="3">
          <line x1="75" y1="17" x2="75" y2="133"/><line x1="17" y1="75" x2="133" y2="75"/>
          <line x1="34" y1="34" x2="116" y2="116"/><line x1="116" y1="34" x2="34" y2="116"/>
        </g>
        <circle cx="75" cy="17" r="8" fill="#ff6b6b"/><circle cx="75" cy="133" r="8" fill="#ffc857"/>
        <circle cx="17" cy="75" r="8" fill="#5fd3ad"/><circle cx="133" cy="75" r="8" fill="#80bfff"/>
        <circle cx="34" cy="34" r="8" fill="#a78bfa"/><circle cx="116" cy="116" r="8" fill="#5fd3ad"/>
        <circle cx="116" cy="34" r="8" fill="#ffc857"/><circle cx="34" cy="116" r="8" fill="#ff6b6b"/>
      </g>
      <circle cx="75" cy="75" r="9" fill="#34263f"/>
      <path d="M75 80 L52 146 M75 80 L98 146" stroke="#34263f" stroke-width="5" stroke-linecap="round"/>
    </svg>
    <p class="eyebrow">Togetherland</p>
    <h1>Sorry — the park is closed<br>for maintenance</h1>
    <div class="sign">Under maintenance</div>
    <p class="lede"><strong>We're fixing a few creaky rides and loose bolts</strong> behind the scenes. The gates will reopen as soon as everything's safe and shiny again — thanks for your patience!</p>
    <button type="button" onclick="location.reload()">Check again</button>
    <div class="card-note">🔒 <strong>Your visitor is safe.</strong> Everything saved on this device — your name, look and treasures — stays right where you left it.</div>
    <p class="fineprint">No need to wait around: this page will let you straight back in once the park reopens. Just hit “Check again” later.</p>
  </main>
</body>
</html>
`;
