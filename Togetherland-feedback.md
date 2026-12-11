## TL;DR: the 11 changes that would matter most

| # | Change | Why | Effort |
|---|---|---|---|
| 1 | Fix the mini-game timer bug (Star Catch, probably Hide & Seek) | Right now the game ends the moment you press Play if you've been in the park for 30+ seconds | S |
| 2 | Create the missing `actor-shadow` texture | Every character has a green placeholder box under its feet | S |
| 3 | Draw the game at the screen's full pixel density on phones | The park looks blurry and blocky on phones | S–M |
| 4 | Make NPCs say different things at the same time | Three NPCs said "In you go. Nearly. There we go." together. Repeats like this break the feeling that the park is alive | S |
| 5 | Day/night cycle based on real time | Your NPCs already say "I could sit here until the lamps come on", so let the lamps actually come on | M |
| 6 | Scheduled park events (bandstand concert, parade, fireworks) | Gives players a reason to be somewhere at a certain time, and a moment to share with others | M |
| 7 | NPCs that remember you and grow friendlier | Turns 26 nice background characters into friends players care about | M |
| 8 | A passport or sticker book that collects stamps | Gives a clear sense of progress and a reason to try everything | M |
| 9 | Show prizes on the mini-game intro cards and add more "juice" to wins | The rewards exist (kite, rubber duck, plush cow) but players don't see them before they play | S |
| 10 | Smaller name tags that fade at a distance, plus a touch-friendly layout | The screen feels cluttered, and phone players see keyboard hints | S |
| 11 | Redesign the minimap: follow the player, add icons, open a full map with "guide me there" | It currently shows the whole park too small to read and does nothing when clicked | M |

---

## 1. Bugs to fix first

These go first because they break things that already exist.

### 1.1 Mini-game clock starts from a stale value
- **What happens:** Star Catch sets `this.startedAt = e.time.now` when the room is created. That room's clock hasn't updated since the game booted, so `startedAt` comes out as about 1.9 s. The game's `update()` then compares it against the park's *current* time, which was over 60 s in my test. Result: `remain = 0` on the first frame, and the round ends immediately with "TIME!".
- **Confirmed:** I stood in the park for 40 s, pressed Play now, and the game was in the `done` state 0.7 s later.
- **Hide & Seek** starts its clock the same way (`this.startedAt = t.time.now`), so it is probably broken too. **Flag Dash** is fine because it starts its clock inside `update()`.
- **Fix:** set the start time on the first `update` call, which is what Flag Dash does:
  ```js
  update(dt, now) {
    if (this.startedAt === 0) { this.startedAt = now; this.nextSpawn = now + 500; }
    ...
  }
  ```
  Another option is to use `this.game.loop.time` everywhere instead of the scene clocks.

### 1.2 `actor-shadow` texture never created
- `this.shadow = e.add.image(x, y + 3, 'actor-shadow')` runs for every character, but nothing ever creates that texture, so Phaser draws its green "missing texture" placeholder. I counted 27 of them (26 NPCs plus the player).
- **Fix:** generate it the same way as your other textures:
  ```js
  if (!scene.textures.exists('actor-shadow')) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 24;
    const g = c.getContext('2d'); g.fillStyle = '#000';
    g.beginPath(); g.ellipse(32, 12, 30, 10, 0, 0, Math.PI * 2); g.fill();
    scene.textures.addCanvas('actor-shadow', c);
  }
  ```
  Your code already lowers its opacity with `.setAlpha(.28)`.

### 1.3 Smaller issues
- Signpost text overlaps itself ("y Wheel", "Snack La").
- The help screen says "Everyone you pass is a real visitor", which isn't true in solo mode, where everyone else is an NPC.
- The help screen also says "twice as big now (9200×6000)". That's a patch note, not help.
- Button labels in pop-ups are left-aligned ("Play now", "Back to the lobby").
- Phones show "Press Enter to chat" and "hold Shift to sprint", but there's no Enter or Shift key on a phone.

---

## 2. Performance (how fast it runs, and how smooth it feels)

I couldn't measure real FPS: my workspace has no graphics card, so I only got about 14 fps in software. These suggestions come from reading the code and from what usually slows down Phaser games.

### 2.1 Sharpness on phones (biggest visible issue)
- The game uses `Scale.RESIZE` without taking `devicePixelRatio` into account, so on a 3× phone screen every pixel gets stretched 3×. The HTML buttons and menus stay sharp, which makes the blurry game world look worse next to them.
- **Fix:** make the canvas backing size `cssSize × min(devicePixelRatio, 2)` and multiply the camera zoom by the same factor. Capping at 2 keeps the extra cost reasonable on cheap phones.
- **Also:** zoom the camera out on small screens. At a phone's width your zoom is 0.88, and the character plus name tag cover a large part of the screen. Something around 0.6–0.7 shows more of the park.

### 2.2 Draw less per frame
- About **875 objects** are in the scene at once. Phaser checks each one every frame, including the ones that are off-screen.
  - **Cull objects outside the camera.** Every few frames, call `setVisible(false)` on decorations outside the camera bounds plus a margin. With a 9200×6000 world, most objects are off-screen at any moment.
  - **Pre-render static scenery.** Trees, benches, fences and paths never move, so you can draw each area of the map once into a `RenderTexture` or a large canvas texture, and draw a handful of images instead of hundreds.
- **58 textures are created from canvases** (`textures.addCanvas`). Each separate texture forces the GPU to switch textures between draws. Packing them into a few combined texture atlases lets Phaser draw many objects in one batch.

### 2.3 Spend less time on NPCs
- Update NPCs that are far away less often: for example every 4th frame for NPCs more than one screen away, with no animation updates while they're off-screen.
- You already have a `deferredJobs` queue with a time budget, which is good. Use it for NPC pathfinding too.

### 2.4 Being a good guest on the device
- Pause or slow the game loop when the browser tab is hidden (`document.visibilitychange`), and in multiplayer send only heartbeats while hidden.
- Add a **"Battery saver" option** that caps the game at 30 fps and turns off particles and glows. Players on cheap phones will appreciate it.
- Add a hidden FPS overlay (for example toggled with `F3` or a URL parameter like `?fps`) so you can test on real phones.

### 2.5 Already working well, keep it
- Phaser loads only when needed, and the page is small.
- The cache headers for build files are set up correctly.
- The game recovers when the browser loses the WebGL context.
- Solo mode kicks in automatically when `/api/status` doesn't respond.

---

## 3. Making the park feel alive

You've already done the hard part: 26 NPCs with personality, animals (ducks, cats, a dog, squirrels), and fruit trees that change with the real calendar season. What's missing is **time and change**. Right now the park looks the same whenever you visit.

### 3.1 Day/night cycle based on real time
- Tint the park by the player's local time: warm morning light, bright midday, golden late afternoon, and blue night with the lamps on.
- At dusk, **turn on the lamps and string lights**. You already draw glowing lanterns in Star Catch, so reuse that look.
- Change NPC behavior by time of day: joggers in the morning, picnics at noon, couples on benches at sunset, a few night owls at the fountain.
- Players who come back at different times will see a different park. That's a strong reason to return.

### 3.2 Weather (light, never punishing)
- Occasional light rain: NPCs open umbrellas or run under stall awnings, the ducks get happier, and puddles reflect the lamps. One NPC already wears a raincoat outfit, so give her a moment to shine.
- Windy days: balloons and bunting sway more, and leaves blow across the paths.
- Snow in winter, since you already track seasons.

### 3.3 Scheduled park events (the "come back at 8 pm" hook)
Events give players a reason to gather, which matters a lot for a shared park.
- **Bandstand concert** every hour on the hour: NPCs walk over, sit on the benches and clap, and players can join with emote 3 (dance). Your code already has bandstand lines, so make it a real event.
- **Evening parade:** a short loop of floats with NPCs riding them. Players can walk alongside it.
- **Fireworks** at a fixed local time, or when enough players are online.
- **Food truck rush:** a queue forms at lunchtime, and people chat while they wait.
- Show a small "📅 Next: Bandstand at 20:00" badge on the minimap.

### 3.4 Background life
- Pigeons that scatter when you run or ride through them and land again behind you.
- A cat that follows a player for a while if they stand still nearby.
- Ducks that crowd around anyone who is fishing.
- Kids chasing a balloon that got away. The player can catch it and give it back for a small reward.
- Ambient sound that changes by zone: fountain splashes, carousel music near the carousel, and crowd chatter that gets louder as you approach busy areas.

---

## 4. NPCs: from background characters to friends

### 4.1 Stop the repeats (quick win)
In one screenshot, **Tomas, Poppy and Mei all said "In you go. Nearly. There we go." at the same moment.** Nothing makes NPCs feel more robotic.
- Keep a park-wide "recently said" list, and don't let any line repeat within about 60 s across all NPCs.
- Give each NPC its own small set of personal lines on top of the shared ones.

### 4.2 Show conversations above the NPCs
NPC lines currently appear in the chat log at the bottom of the screen. Show them as **speech bubbles above the NPC's head** too, so players see *who* is talking and *where*. When two NPCs talk to each other, alternate their bubbles so it looks like an actual conversation.

### 4.3 Memory and friendship
- Each NPC remembers the player's name, how many times they've met, and one recent fact ("You caught 9 stars last time!").
- A simple friendship level: stranger → familiar → friend → best friend. Visiting, emoting at them, buying from them and playing with them all raise it.
- Higher friendship unlocks something: a personal greeting, a gift (a hat color, a sticker), or an invite ("Want to sit with me at the bandstand tonight?").
- Store it in `localStorage` alongside the saved look, which you already do.

### 4.4 Routines and relationships
- Give each NPC a **daily routine**: Milly runs the cow stall in the morning, Coach Rafa is at the pitch in the afternoon, Finn goes fishing at dusk. Players will learn where to find their favorite characters.
- Your dialogue already hints at **relationships**: Clover and Suki have a rivalry ("Nice rally last time. This time I win.") and there are 2v2 teams. Make those visible, for example two friends who always walk together, or rivals who challenge each other to a match the player can watch or join.

### 4.5 NPCs react to the player
- They comment on your outfit ("Love the bucket hat!"), your ride ("Is that a mini copter?!") or a prize you're carrying.
- They copy your emotes: wave at an NPC and it waves back; dance near a group and some join in.
- They notice when you've been sitting still a long time ("Good bench, right?") and come over to sit with you.

### 4.6 Small requests (soft quests)
Short favors that take a minute: "Could you grab me a lemonade?", "My cat wandered off toward the pond…", "Find me a cherry-blossom sprig?" They use systems you already have (food truck, harvesting, walking), reward a little friendship and a few coins, and give players something to do while they wander.

### 4.7 More body language
- Idle animations: stretching, checking a watch, yawning, feeding the ducks, taking photos.
- Expressions that match the line: happy when greeting, grumpy when losing a match.
- Small "voice" sounds: soft gibberish sounds with different pitches per character while they talk. It's cheap to make and adds a lot of personality.

---

## 5. The player character

- **Idle animation**: if the player stands still for 5 s, the character looks around, bounces or yawns.
- **Movement feel**: small dust puffs when you start running, a squash-and-stretch when landing a hop, and an extra spark effect when you sprint on a ride.
- **Ride tricks**: a small trick on the skateboard or kick scooter with Space, and a wheelie on the bike. Small, but fun to show off to friends.
- **Wear or carry your prizes**: fly the kite you won while walking, carry the plush cow, or tie a balloon to your wrist. This makes prizes visible and shows other players what you've done.
- **Unlock wardrobe items** through play: a medal pin for winning Flag Dash, or a star hairclip for a perfect Star Catch streak.
- **More emotes, and two-person emotes**: high-five, hug, and a shared dance where both characters move in sync. These matter a lot in a "together" game.
- **Photo mode**: hide the HUD, add a few frames or stickers, and save a PNG. Players will share these, which is free marketing.

---

## 6. Interactions and mini-games

### 6.1 Show what players can win
- The Star Catch intro card describes "How it looks" (a moonlit plaza) but never mentions the **prize** (a kite and 30 coins). Swap it: show the prize picture plus "Catch 12 in 30 s".
- Show the prize item on every booth sign or floating above the booth.

### 6.2 More "juice" (feedback that makes actions feel satisfying)
- A **3-2-1 countdown** before every game, not only Flag Dash.
- When you catch a star: a small screen shake, a sparkle burst, a sound, a combo number that pops up, and a rising pitch on each catch in a streak.
- When you win: confetti, nearby NPCs clap, and a short fanfare.
- When you lose: a soft, funny reaction, so it never feels like failure.

### 6.3 Reasons to replay
- Personal best times and scores shown on the booth.
- **NPC records to beat**, for example "Juniper's Flag Dash record: 41.2 s". Beating an NPC feels personal, and it works in solo mode.
- Medals (bronze, silver, gold) per game, stamped in the passport (see section 7).
- Difficulty that adjusts: a player who keeps losing gets slightly slower stars, and a player who keeps winning gets a "hard mode" option.

### 6.4 Things to do while sitting still
You mentioned players can "just sit there and watch NPCs". That's a lovely, chill mode, so give it a little more:
- While seated, the camera slowly zooms out a little, and the HUD fades after a few seconds.
- NPCs walking past sometimes wave at you or sit down next to you.
- An optional "people-watching bingo" card: spot a dog, someone on a bike, a couple sharing ice cream. It's a gentle game that rewards just watching.

### 6.5 New activity ideas that fit the park
- **Feed the ducks** with crumbs from the popcorn cart.
- **Pond boats** (you already have a speedboat ride): a slow, calm race around the pond's buoys.
- **Hook-a-duck or ring toss** booths: classic fair games that take 20 seconds each.
- **Picnic blanket**: you already have "Sit on the blanket", so let several players share one, with food from the truck appearing on it.
- **Bubble machine** near the fountain: bubbles drift across the screen and you can pop them.

---

## 7. Reasons to come back (progress without pressure)

- **Park passport or sticker book**: a stamp for each ride, game, food item, fruit type and NPC friend. Show "38/60 stamps", with fun art on every page. It's easy to build and gives players something to aim for in the whole park.
- **Keepsake shelf**: the football win message already mentions "a keepsake for the shelf". Make the shelf visible in the dressing room so players can admire their prizes.
- **"Today's haul"** already exists. Extend it to a gentle daily summary ("Today: 3 games, 2 new friends, 1 golden apple") without punishing missed days. Avoid streak counters that make players feel guilty.
- **Seasonal content**: the fruit trees already change with the seasons, so add seasonal decorations, stall menus (hot chocolate in winter) and one seasonal mini-game or ride.
- **Rare moments**: a golden apple (you have one!), a shooting star at night, a rare visiting NPC like a balloon seller who only shows up sometimes. Unexpected things keep exploring exciting.

---

## 8. Multiplayer: making "together" the point

- **Ride together**: two players in one Ferris wheel gondola, or on the four-seat tandem bike you already have.
- **Sit together**: benches with two seats, and when two players sit side by side, a small 💬 icon appears to suggest chatting.
- **Synced emotes**: when two players dance near each other, they automatically match the beat.
- **Find your friend**: show friends on the minimap with a color dot, and add a "walk to friend" button.
- **Co-op mini-games**: Star Catch with two players covering half the plaza each, or football 2v2 with real players taking the NPC partner slots.
- **Leave notes**: a message board by the gates where players pin short notes for the next visitors (keep them short and filter them).
- **Join notifications**: "🎉 Your friend Ziggy just walked through the gates!"

---

## 9. First minutes and clarity

- **Show the fun on the landing page.** The tagline says "wander a living carnival", but new players don't learn about mini-games, rides, fishing and harvesting until they're inside. Add one line or a few icons: 🎡 rides · ⭐ booth games · 🎣 fishing · 🍎 harvesting · 🪑 people-watching.
- **A guide NPC at the gates** for first-time visitors: points to the ticket booth, walks with you to the first booth, and then says goodbye. That's much friendlier than a wall of text.
- **Shorter help screen**: split it into tabs (Move · Rides · Chat & emotes · Earning coins), with icons and less text.
- **Name tags**: make them smaller, show them fully only for nearby or talking characters, and fade the rest. Never let them cover a booth sign.
- **Touch-friendly hints**: on phones show "Tap 💬 to chat" and a sprint button next to the joystick instead of keyboard hints.
- **Clearer button labels**: "Enter the park" vs "Stroll solo" doesn't say which one is multiplayer. Something like "Play with friends" / "Play alone" is clearer.

---

## 10. Minimap and finding your way

### 10.1 What's wrong with the current minimap
In its current form it doesn't help much, but the park is too big (9200×6000) to have no navigation at all. So the answer is a redesign, not removal.
- **It shows the whole park in about 170 pixels.** Everything becomes thin lines and tiny dots. Your own position is hard to spot, and nothing near you is readable.
- **It has no icons or labels.** It can't answer "where is Star Catch / the Ferris wheel / the food trucks?", which is the main reason a player looks at a map.
- **Clicking it does nothing.** When I clicked it, no bigger map opened, so it looks interactive but isn't.
- **It takes a prime corner** of the screen for little information. On phones that corner is even more valuable.
- **The most useful part is the zone label underneath** ("MAP · FLOWER GARDENS"), and it's the smallest text on the panel.

### 10.2 Suggested redesign
1. **Center the minimap on the player and zoom it in.** Show only the area around you (about 2–3 screens wide) and let it scroll as you walk. Draw the player as a clear arrow that shows which way you're facing, not as a dot.
2. **Add icons** for the places that matter: 🎯 booths, 🎡 rides, 🍦 food, 🎣 fishing, 🎟️ ticket booth, 🪑 benches. Show places you haven't visited yet as a small pulsing icon. This gently nudges players to explore.
3. **A full map on tap / `M` key.** Open a big map with zone names, icons and a "You are here" marker.
   - Tap a destination to **set a guide**: a dotted trail on the ground, or an arrow at the screen edge pointing the way, which disappears when you arrive.
   - Optional: auto-walk there (good on phones, where holding the joystick across a huge park gets tiring).
4. **Show people and events.**
   - Multiplayer friends as colored dots with their names, plus a "walk to friend" button (see section 8).
   - Events happening now or soon ("🎵 Bandstand concert in 5 min") on the map (see section 3.3).
   - Optional: favorite NPCs, once friendship exists (see 4.3): "Milly is at the cow stall right now."
5. **Zone banner.** When you enter a new area, briefly fade in a banner with the zone name ("🌸 Flower Gardens"). That's more noticeable than a label under the minimap, and it makes the park feel like distinct places.

### 10.3 Option if you want a cleaner screen
Remove the small minimap completely. Keep the **zone banner** and a single **🗺️ button** in the top-right that opens the full map from 10.2 (3). This frees the corner, especially on phones, and still solves navigation.

**My recommendation:** use the full map with destination guides (10.2 point 3) plus the zone banner either way. Whether you also keep a small minimap that follows the player is a style choice. On phones, I'd go without it.

### 10.4 Smaller navigation helps
- Fix the signposts that are cut off ("y Wheel", "Snack La"), and add distance or arrows: "Ferris Wheel →".
- Add "You are here" boards at the gates and big crossroads, as a real theme park would.
- Give each zone a strong visual identity (ground color, decorations, music) so players know where they are without a map.

---

## 11. Sound

- A short music theme per zone that fades between zones as you walk.
- UI sounds: a soft click for buttons, a "ka-ching" for coins, a ticket stamp sound.
- Gibberish voices for NPCs (see 4.7).
- Sound settings with separate volume sliders for music, sound effects and voices.

---

## 12. Accessibility

You already include a wheelchair as a ride option, and that's great to see. To go further:
- A **reduce motion** option (less camera movement, no screen shake, fewer particles).
- A **text size** setting for name tags, speech bubbles and the HUD.
- **Key remapping** and gamepad support.
- Don't rely on color alone in mini-games: the "gold band" in the squeeze game should also have a shape or pattern.
- Allow pinch zoom on the menu screens (it's currently turned off with `user-scalable=no`).

---
