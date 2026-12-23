# Dunemaw · Quarry Crusher

**[Play Dunemaw on GitHub Pages](https://fipsher.github.io/dunemaw/)** · [Source](https://github.com/fipsher/dunemaw)

![Quarry Crusher](public/art/cover.png)

Pushes to main run the simulation tests and deploy the production build to GitHub Pages.

A local single-player game for landscape phones and desktop browsers. Steer an industrial sandworm, throw it out of the ground, eat wildlife, smash vehicles, and recover crystals for the garage.

## Play

Use Node 22.21 or later. Run these once after cloning.

```sh
npm ci
npm run build
npm run preview
```

Open the network URL printed by Vite on a phone connected to the same trusted Wi-Fi. Keep the computer awake and the server running. Press Control-C to stop the server. If another preview is already listening on port 8080, stop that instance before restarting. The production build is in `dist/`. Use an HTTP server rather than opening index.html as a file.

Offline caching works after a successful visit via HTTPS or localhost. Phones using plain HTTP on a LAN require the server. The save is scoped to the current browser and origin. It contains crystals, purchased upgrades, unlocked rigs and records, and migrates older `dunemaw` data on the same origin. A run ends on refresh.

## Controls

| Touch | Keyboard | Action |
|---|---|---|
| Drag on the left | WASD or arrows | Turn. Release to keep moving. |
| Boost | Space | Accelerate or adjust a jump. Break obstacles one tier higher. |
| Pulse | E | Smash nearby objects. |
| Frenzy | F | Spend a full charge on a blast and five seconds of free boost. |
| Pause | Escape | Resume, change settings, or end a run. |

Aim slightly up from the initial position to intercept the first herd. Launch from a deep dive to reach birds and aircraft. Eat prey and batteries to refill energy. Running out drains armor. Chain nine meals to trigger Frenzy. Pick one upgrade when the scrap bar fills. Every fifth selection is an evolution. Tier labels identify targets too tough to eat at cruising speed.

Follow event arrows for crystals, convoys and trains. When the Iron Mole arrives, hit it three times while boosting. Defeat bosses to unlock new rigs. Tap the machine's name in the garage to cycle unlocked blueprints. Each garage upgrade lasts across runs.

## Development

- `npm run dev` starts the development server.
- `npm test` runs deterministic simulation, save migration and stress tests.
- `npm run build` type-checks, bundles assets and generates the offline worker.
- `URL=http://127.0.0.1:8080 npm run browser` smoke-tests the running preview in installed Chrome.
- `node tests/offline.mjs` checks the production build against a temporary localhost preview using installed Chrome.
- `/classic.html` and `/quarry.html` preserve the early pixel prototype and motion study.

The game uses a fixed 120 Hz simulation and a Canvas 2D renderer with cached machine components, articulated segments, procedural effects, and illustrated parallax scenery. Motion, entities, terrain, progression and interface are separated in src/. Fonts are bundled locally.
