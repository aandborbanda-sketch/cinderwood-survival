# Cinderwood

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/aandborbanda-sketch/cinderwood-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/aandborbanda-sketch/cinderwood-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Cinderwood** — a lantern-lit survival game. You are a lone forager in a pine forest valley, with an axe, a brass lantern and an orange scarf. Gather wood, stone, fibre and food while the sun is up; craft a campfire, a torch, a lean-to and a hide cloak before dark — because when night falls the wolves come out, and they can smell hunger.

- A character on a living world with a full day–night rhythm: bright mornings, red dusks, dark nights lit only by firelight and fireflies
- Health hearts and a hunger bar in the HUD, a small eight-slot inventory, and a tally of everything gathered, crafted and driven off
- Gathering that leads to crafting that answers a danger: chop trees and mine stone, cook meals at the campfire, raise a lean-to wolves will not cross
- Wolves that stalk, circle the firelight and lunge — plus an alpha on later nights; a lit torch and a hide cloak push them back
- Weather with teeth: rain showers shrink the firelight and hurry the fire's fuel, dawn fog, drifting clouds
- Synthesised WebAudio sound only: axe thunks, pickups, wolf growls, fire crackle, birds by day and crickets by night

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Play with keyboard and mouse: **WASD** move, **mouse** aims, **click** swings the axe (chop, mine, fight), **E** gathers berries, mushrooms and fibre, **C** opens crafting (keys 1–5 craft), **Q** eats what is selected, **6** lights a torch, **Shift** sprints, **P** pauses, **M** mutes.

The game is plain static files under `game/` (no build step, no network), split by job: `config.js` tunes and colours, `random.js` is the seeded forest, `input.js` listens, `audio.js` synthesises, `world.js` simulates, `render.js` draws, `shots.js` builds the screenshot scenes and `main.js` runs the states. `main.ts` hands the entry in: it copies `game/` and `screenshots/` to the output and writes the dossier with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ryftc8av&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
