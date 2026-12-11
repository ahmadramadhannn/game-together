# Togetherland 🎡

A cozy, semi-3D theme park that lives in your browser. Make a little version of yourself, step through the gates and wander a shared carnival of rides, snacks and other visitors.

![Togetherland: two visitors chatting by the carousel](docs/park.png)

Built with **Phaser 4**, **TypeScript**, **Vite** and a tiny **WebSocket** park server. Every character, ride and prop is painted procedurally on a canvas — there are no external art assets.

## Highlights

- **Splash, then the dressing room** — a few seconds of hello fade into a cosy room with a mirror and an open door. No marketing page in the way.
- **Room first on phones** — the mirror and visitor fill the screen; the wardrobe slides up as a bottom sheet when you tap Dress up, with a live mini preview so every change is visible.
- **Character creator** — name, skin, hair, hats, outfits, shoes and accessories with a live animated preview, plus a 🚲 Ride tab to pick how you roll: bicycle, four-seat long bike, kick scooter, wheelchair, skateboard, tricycle, moped, park cart, hoverboard, unicycle, watercraft, mini copter or hot-air balloon — each painted under its rider in every direction and rolling at its own pace (hold `Shift` to hurry). The mini copter genuinely flies: it lifts off to a hover when you hop on, cruises over the trees and stalls when you roll forward, climbs while you hold `Space` (or the touch ▲ button) and lands with `C` (or ▼) — touching down only on clear ground, its shadow staying behind on the grass so the height reads at a glance, and fellow visitors see the same altitude you do. The ride is part of your look, so fellow visitors see it too, and it parks itself while you sit, swim or board the Sky Wheel. Press `V` (or the 🚲 HUD button) to park it where you stand and stroll on foot — it stays visible right there, and `V` next to it hops you back on; fellow visitors see you parked, too.
- **Your visitor is remembered** — your name and look are saved in `localStorage` and mirrored to a cookie, so after a restart the dressing room is already wearing your last look (the cookie survives port changes, the same way the park does). The first time a pass steps into the park its name tag is claimed and locked — fellow visitors recognize you by it, so it can't be swapped later — while the look stays yours to change anytime.
- **A living park** — an animated ferris wheel, carousel, roller coaster, fountain, pond, stage and snack lane in a depth-sorted 2.5D world. The park has doubled to 9200×6000: the Far East Gardens (a second bandstand, more snack stalls and a big lake with shore lanes) stretch east along the high street, and the Deep South Gardens run south through the old gates along the promenade. Wandering snack vendors — Mira's ice-cream cart on the high street, Theo's lemonade in the Far East Gardens, Pim's popcorn in the west loop — plus food trucks on three lawns sell ice cream, lemonade and popcorn for ⭐ coins: walk up, press `E`, and the snack lands in your pack with a little emoji badge for everyone nearby.
- **Things to do, not just places to go** — take a seat on a bench or picnic blanket, fish off the pond jetty, shake apples out of the trees, feed the ducks and take a balloon from the cart by the gate. Each one is shared: everyone sees you sit, cast, pluck and drift past with a balloon.
- **A park full of neighbours** — the 22 resident wanderers live their own little lives across the whole 9200×6000 park: pairs rally at the badminton courts and toss frisbees on the lawns, friends queue together at snack stalls and settle on benches and picnic blankets to chat, somebody is always tossing a wrapper in a bin (nearly), feeding the ducks, fishing, picking fruit, flying a kite, dancing by the bandstand or posing for a photo — and when two wanderers pass each other on a path they stop, wave and catch up. On the Far East lawn they meet for proper 1v1 and 2v2 kickabouts on the matchday pitch, then queue at Coach Rafa's kiosk for a team scarf. The server plans it all, so everyone in the park sees the same little scenes unfold.
- **Six free game rooms** — Flag Dash, Hide & Seek, Milly's Milk Bar, Splash Dash, Star Catch and the Matchday Pitch each open in their own little world, with their own camera and scenery. No tickets: walk up to a booth and step in. Each room pays coins, and a good run wins a prize. At the pitch, Coach Rafa's regulars challenge you: take Poppy one-on-one, or team up with Finn for a 2v2 against Milo and Juniper. Dribble into the ball, kick with `Space`/`E`, and beat the other side before the 75 seconds are up. The touchline kiosk also sells team scarves.
- **Two playable rides** — the Sky Wheel on the west lawn and the Skyline Run coaster at the north fence are real timing games. Each ride offers two ways to play: a 🎟️ ticket ride that can win a prize and 10 coins, or a free ride with no prize. Stop the moving marker in the gold band three times.
- **Shared multiplayer** — visitors see each other move, chat in-world and send emotes in real time. The server owns the park's wanderers, so everyone meets the same cast.
- **Solo mode** — if the server is taking a nap, the park stays full of friends and quietly reconnects when it can.
- **A little soundtrack** — a generated music-box waltz and soft chimes. Toggle it with the speaker button.
- **Touch-friendly** — a virtual joystick appears on touch screens; the HUD adapts on small displays.
- **Phones play sideways** — on a phone the park enforces landscape (a rotate gate covers portrait, the game loop sleeps behind it, and entering tries a fullscreen orientation lock where the platform supports it; desktop windows and tablets are unaffected). Under the hood the phone path streams the park in: leaner ground tiles painted directly per tile, far props and harvest spots deferred, the Phaser engine lazy-loaded on first entry, and hashed assets cached immutably — so slow phones open the gates instead of freezing under them.
- **Everything is generated** — characters, scenery and audio are made in code, keeping the project asset-free and easy to remix.

## Getting started

```bash
npm install
npm run dev
```

Open the printed Vite URL (usually <http://localhost:5173>). The park server starts on port `8787`; Vite proxies `/ws` and `/api` to it.

To play with someone else, open the same URL in another browser or send it to a friend on your network — both visitors appear in the same park. The lobby badge shows how many people are in the park right now.

### Production — Cloudflare Workers (live)

The park is deployed at <https://togetherland.ahmadramadannesia.workers.dev>:

```bash
npm run deploy   # npm run build, then wrangler deploy
```

`wrangler.toml` wires it up: the Vite build in `dist/` is served as Workers
static assets, and the Worker (`worker/index.ts`) forwards `/ws` and
`/api/status` to a single `Park` Durable Object (`worker/park.ts`) that owns
the shared multiplayer state — the same logic and messages as the Node
server. Park state is in memory in that one object, so when the last visitor
leaves the DO can go idle; the next visit simply re-seeds the NPCs and
re-claims names from visitor passes (the same as restarting the Node server).
For local Cloudflare-flavoured development use `npm run dev:cf` (Wrangler +
Miniflare on <http://localhost:8788>).

> **Maintenance mode:** while `MAINTENANCE = "true"` in `wrangler.toml`
> `[vars]`, the Worker serves the maintenance page (`worker/maintenance.ts`)
> for every route and the park stays parked. Flip it to `"false"` and
> redeploy to reopen the gates. Local Vite/Node dev (`npm run dev`) is
> unaffected.

### Production — Node

```bash
npm run build
npm start
```

`npm start` serves the built `dist/` folder and the WebSocket park from one process on <http://localhost:8787>. Use `PORT` to change the port.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the park server and Vite together |
| `npm run dev:web` | Frontend only |
| `npm run dev:server` | WebSocket park server only |
| `npm run build` | Type-check and build the production bundle |
| `npm start` | Serve `dist/` and the park server on port `8787` |
| `npm run dev:cf` | Run the Worker locally (Wrangler/Miniflare) |
| `npm run deploy` | Build and deploy to Cloudflare Workers |
| `npm run preview` | Preview the built frontend with Vite |

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrow keys | Walk around |
| `Shift` | Hurry — on foot or on your ride |
| `V` | Park your ride and stroll on foot / hop back on (stand next to it) |
| `Space` | Hop (on the mini copter: hold to climb) |
| `C` (copter) | Land — the copter refuses to touch down on ponds, stalls or trunks; fly clear first |
| `Enter` or `/` | Open chat |
| `Esc` | Close chat or a dialog |
| `1` – `5` | Wave, heart, dance, laugh, twinkle-hop |
| `E` | Do the thing you're standing next to (sit, fish, pick, feed, balloon, buy a snack, board a ride) |
| `Space` / `E` on a ride | Stop the marker in the gold band |
| `Space` / `E` on the pitch | Kick the ball towards the far goal |
| Touch joystick | Walk (appears on touch screens) |
| Touch action pill | Same as `E` (appears when something is in reach) |
| Touch ▲▼ buttons | Copter climb / land while held (touch screens, riding the mini copter) |

## How the park works

- The browser paints the whole park and all characters at runtime, then renders them as a depth-sorted 2.5D scene: props sort by their base line, characters by their feet, so you can walk behind trees and in front of benches.
- The server is authoritative for the park's NPC residents and for visitor movement. It broadcasts batched movement at ~9 Hz, validates names, looks and chat, binds each visitor pass to the name it first claimed (so a claimed name tag can't be swapped), and applies gentle rate limits.
- The client sends input-only movement at ~11 Hz, interpolates everyone else, and falls back to a local cast of staff if the socket cannot connect. It also polls `/api/status` for the lobby visitor count.
- Chat and emotes travel as small JSON messages. Chat is plain text and rendered with `textContent`, never HTML.

### Server API

- `GET /api/status` → `{ ok, park, players, visitors, uptime }`
- `WS /ws` → JSON messages:
  - client: `join`, `move`, `chat`, `emote`, `action`
  - server: `hello`, `join`, `leave`, `move`, `chat`, `emote`, `count`, `action`, `state`

## Project layout

```
server/
  index.ts          Park server: HTTP status + WebSocket rooms, NPC simulation
worker/
  index.ts          Cloudflare Worker: static assets + /ws & /api routing
  park.ts           The park as a Durable Object (same logic as server/)
wrangler.toml       Cloudflare deployment: assets + Durable Object bindings
src/
  data/
    customization.ts  Palettes, hair/hat/outfit catalogues, look validation
    profile.ts        Visitor pass: localStorage + cookie persistence
  game/
    audio.ts          Procedural waltz + chimes
    character-view.ts Sprites, tags, speech bubbles, emotes
    net.ts            WebSocket client with reconnect and offline fallback
    park.ts           Phaser scene, camera, movement, multiplayer wiring
    world.ts          Park layout, paths, props, collisions, NPC waypoints
    rides.ts          Ferris wheel, carousel, coaster, fountain
    painter.ts        The little character painter
    ground.ts, props.ts, art.ts  Procedural scenery
  shared/
    protocol.ts       Shared message types and sanitizers
    staff.ts          The park's 22 resident wanderers (client + server)
    life.ts           Shared NPC life planner: paired lawn games, snack
                      queues, bin tosses, greetings and chats (all hosts)
  ui/
    creator.ts        Dressing-room character creator
    hud.ts            In-park HUD, chat, minimap, touch joystick
    modal.ts          Small dialog helper
  main.ts             App bootstrap: splash → lobby → park
index.html, src/style.css
```

## Roadmap

- [x] Project scaffold and design system
- [x] Character creator with live preview
- [x] Procedural theme park with rides, depth sorting and ambient life
- [x] Multiplayer server with shared NPCs, chat and emotes
- [x] Solo fallback, minimap, procedural soundtrack and touch controls
- [ ] Postcards, park events and more rides
- [x] Persistent visitor profile (name + look)
- [ ] Friend lists and visiting a friend's park

## License

MIT. Built for fun and for friends.
