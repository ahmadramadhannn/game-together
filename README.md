# Togetherland 🎡

A cozy, semi-3D theme park that lives in your browser. Make a little version of yourself, step through the gates and wander a shared carnival of rides, snacks and other visitors.

Built with **Phaser 3**, **TypeScript**, **Vite** and a tiny **WebSocket** park server. Every character, ride and prop is painted procedurally on a canvas — no external art assets required.

## Highlights

- **Character creator** — name, skin, hair, hats, outfits, shoes and accessories with a live animated preview.
- **A living park** — an animated ferris wheel, carousel, roller coaster, fountain, pond, stage and snack lane, all in a depth-sorted 2.5D world.
- **Shared multiplayer park** — jump in with a friend (or three), see their characters move in real time, chat in-world and send emotes.
- **Solo mode** — the park is still full of wanderers when no server is around.
- **Everything is generated** — characters and scenery are drawn in code, keeping the project asset-free and easy to remix.

## Getting started

```bash
npm install
npm run dev
```

Open the printed Vite URL. The park server runs on port `8787` and Vite proxies `/ws` to it.

To play with someone else, open the same URL in another browser or send it to a friend on your network — both visitors appear in the same park.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the park server and Vite together |
| `npm run dev:web` | Frontend only |
| `npm run dev:server` | WebSocket park server only |
| `npm run build` | Type-check and build the production bundle |
| `npm start` | Serve `dist/` and the park server on port `8787` |

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrow keys | Walk around |
| `Enter` | Open chat |
| `Esc` | Close chat / menus |
| `1` – `4` | Wave, heart, dance, laugh |

## Project layout

```
server/            WebSocket park server (Node + ws)
src/
  data/            Customization palettes, park layout and visitors
  game/            Phaser scene, character painter and actors, rides
  net/             WebSocket client
  ui/              Creator screen + in-park HUD
  main.ts          App bootstrap
shared protocol    JSON messages over /ws
```

## Roadmap

- [x] Project scaffold and design system
- [ ] Character creator with live preview
- [ ] Procedural theme park world
- [ ] Multiplayer server, shared NPC visitors, chat and emotes
- [ ] Solo mode, audio and minimap polish

## License

MIT. Built for fun and for friends.
