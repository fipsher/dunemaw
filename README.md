# Dunemaw · Quarry Crusher

**[Play Dunemaw on GitHub Pages](https://fipsher.github.io/dunemaw/)** · [Source](https://github.com/fipsher/dunemaw)

![Quarry Crusher](public/art/cover.png)

Pushes to main run the simulation tests and deploy the production build to GitHub Pages.

A local single-player game for portrait phones and desktop browsers. Steer an industrial sandworm, throw it out of the ground, eat wildlife, smash vehicles, and recover crystals for the garage.

## Play

Use Node 22.21 or later. Run these once after cloning.

```sh
npm ci
npm run build
npm run preview
```

Open the network URL printed by Vite on a phone connected to the same trusted Wi-Fi. Keep the computer awake and the server running. Press Control-C to stop the server. If another preview is already listening on port 8080, stop that instance before restarting. The production build is in `dist/`. Use an HTTP server rather than opening index.html as a file.

Offline caching works after a successful visit via HTTPS or localhost. Phones using plain HTTP on a LAN require the server. The save is scoped to the current browser and origin. It contains crystals, purchased upgrades, unlocked rigs and records, and migrates older `dunemaw` data on the same origin. A run ends on refresh.

## Compare renderers

Choose a renderer in Settings or Pause, or switch during a run with **1** (Canvas 2D), **2** (Three.js 2.5D), or **3** (Compare). Canvas is the default. Append `?renderer=compare` or `?renderer=three` to the game URL to start with that selection. Three.js requires WebGL 2 and falls back to Canvas if the context fails.

Compare shows the same simulation twice, side by side in landscape and stacked in portrait. Tap **1×** to magnify both views. The two numbers are average CPU milliseconds per draw, including the painted world and texture submission in the hybrid Three.js view. FPS measures the combined display rate. These counters exclude GPU completion and do not predict either renderer's standalone FPS.

Run `node tests/compare.mjs` with Chrome installed to exercise zoom, resizing, mode changes and WebGL loss. Run `node tests/profile.mjs` for a seeded Canvas baseline.

## Controls

| Touch | Keyboard | Action |
|---|---|---|
| Drag on the left | WASD or arrows | Turn. Release to keep moving. |
| Boost | Space | Accelerate or adjust a jump. Increase crushing and drilling power. |
| Skills | E and Q | Use the two equipped abilities. The number on each button is its energy cost. |
| Ultimate | F | Trigger the equipped ultimate or spend 75 energy on Frenzy. |
| Pause | Escape | Resume, change settings, or end a run. |

Steer through cell clusters. At Size 2, look for larvae among the roots around 65–105 m. Hunt insects in the fungal beds, rodents in fossil galleries and lizards in the rust dens. At Size 6, dive beyond 600 m for stingers or return to the surface for wildlife. A green ripple points toward prey when the nearby patch runs out.

Noisy hunts attract predators from Size 2. When the red path appears, dodge sideways or stun the hunter with Pulse. At Size 4, the Spiny iguana can strike again if its first lunge misses. Watch for a second red path and turn across it. Grow to the hunter’s size and eat it to repair one plate.

You start with one life, three hearts and no plates. Small hits cost half a heart, direct attacks cost one and the final guardian phase can deliver a two-heart shockwave. Blue plates absorb damage first. Within 0.75 seconds only the largest hit counts. Failsafe can revive you once with one heart.

Pink crosses mark healing prey when injured. Eat one to restore a heart. Each boss restores a heart and all plates. Tanks and walkers provide 25 repair scrap. Every 50 scrap restores half a plate. Passing a deeper unlocked station repairs one plate once per run.

Food alone grows the worm. The halfway mark opens the late phase of each size. A pack of prey can appear ahead in suitable terrain.

| Cue | Action |
|---|---|
| Green chevron | Eat organic prey. |
| Blue chevron | Check crushing power and intake for machines. |
| Double green chevron | Hunt a large adult for extra food and growth. |
| Gold diamond | Bite on contact. Gold weak points and boost multiply the damage. Dodge the counterattack. |
| Red warning triangle | The enemy is at least two sizes larger. Boost on contact or use Pulse to stun it and escape. |

From Size 2, hunger drains 50% faster. Below the opening habitats or from Size 6, a red circle marks a ground rupture ahead. Turn away or boost clear before the ring closes. Living prey restore food and grant the most growth. Machines yield more scrap and energy. Empty food reserves drain plates and then hearts. Hold Boost or Space for continuous thrust. You start with 50 stamina. Boost requires 10 stamina to start and drains 34 per second. Release after exhaustion. Stamina recovers at 8 per second after a 1.5 second delay.

Ability energy starts at zero and grows by one per second before upgrades or pickups. Boosting never spends it. There are no cooldowns on manual abilities. Pulse costs 30 (20 on Armored Express), Ram and Scan cost 35, Charge costs 40, Overclock costs 45 and the two talent ultimates cost 90. Chain nine kills to trigger Frenzy for free boosting, extra speed and power. You can still be hit.

Drilling through fresh ground and hunting disturb the local guardian. Watch for scattering prey and the warning meter. Evade charges and move outside the red circle before a shockwave. Turn across long fissures and move off the dashed firing line when a deep mine locks on. Survive a 30-second pursuit to earn a recovery period. Only a victory unlocks the station.

## Hunting and equipment

Noise from kills and digging attracts roaming hunters. From Size 3 they can arrive in groups of up to three. Leave marked paths, dodge the second iguana pounce and move out of poison circles. Use Pulse to stun nearby hunters. Their tunnels settle after three seconds.

Tap a fitted slot to filter the bag. Tap a part to compare its power, stat changes and sets, then Equip to swap it in. Green arrows mark higher power. The Filter menu includes auto-salvage settings.

## Exploring caves

Rooms come in clusters, with low crawls, tall shafts and branching passages. Some are too narrow for a fully grown worm. Watch for rockfall circles and turn out of them before they close. Returning to a room in the same run preserves broken roofs, defeated Wardens and collected rewards.

| Cave marker | Action and reward |
|---|---|
| Pink cross | Touch the spring when injured to recover one heart. |
| Cyan diamond | Boost through the seam for three crystals. |
| Gold chest | Pass nearby or use Pulse for scrap and credits. |
| Gold battery | Salvage an abandoned rig for energy, scrap and a plate repair. |
| Red fangs | Dodge the bite or boost through the nest for food and crystals. |
| Red exclamation mark | Leave the cave-in circle or interrupt it with Pulse. |
| Mechanical eye | Dodge the Vault Warden’s marked blasts. Bite the eye until the health bar empties to earn equipment and six crystals. |

## Progression

- Each run banks worm XP and credits on death or when ended from Pause. Worm levels 1 through 50 each grant a talent point. Additional XP at level 50 earns equipment choices.
- Spend talent points in Destruction, Engineering or Excavation. Every five points in one tree opens another row. Respec freely and save up to three builds.
- Spend credits on 15 repeatable upgrades. Buy one rank, ten ranks or as many as you can afford. Shell grants 3 rating per rank up to rank 16. Plates unlock at 3, 12 and 36 total rating. Extra hearts unlock at 24 and 48.
- Recover gear from machinery and caches. Equip eight slots, combine sets, salvage unwanted items, enhance gear and reroll stats.
- Growth and permanent drill upgrades open deeper layers. Each unlocked station starts one size below normal arrival. Meals in its shelter grant food and growth without permanent rewards.
- The Abyss begins at 15,000 m. Sizes continue past 12. Each additional 2,160 m of depth raises the local prey range by one stage. Return to an earlier region to find its original food chain.
- Your first run upgrade can appear after 60 seconds. Later choices require more scrap and longer intervals. Every fifth selection is an evolution.
- Progress is local to this browser. Older saves keep records, crystals, unlocked rigs and purchased ranks. Worm XP begins at level 1.

## Development

- `npm run dev` starts the development server.
- `npm test` runs deterministic simulation, save migration and stress tests.
- `npm run build` type-checks, bundles assets and generates the offline worker.
- `URL=http://127.0.0.1:8080 npm run browser` smoke-tests the running preview in installed Chrome.
- `node tests/portrait.mjs` checks mobile layouts, growth cues and combat warnings in Chrome.
- `node --experimental-strip-types tests/balance.mjs` measures 20 straight runs with fixed controls. Human playtests are needed to judge difficulty.
- `node --expose-gc --experimental-strip-types tests/endurance.mjs` checks 30 simulated minutes of deep streaming with forced survival.
- `node tests/offline.mjs` checks the production build against a temporary localhost preview using installed Chrome.
- `/classic.html` and `/quarry.html` preserve the early pixel prototype and motion study.

The game uses a fixed 120 Hz simulation and a Canvas 2D renderer with cached machine components, articulated segments, procedural effects, and illustrated parallax scenery. Motion, entities, terrain, progression and interface are separated in src/. Fonts are bundled locally.
