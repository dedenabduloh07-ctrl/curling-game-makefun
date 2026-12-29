# Granite & Glass — Curling Club

![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/dedenabduloh07-ctrl/curling-game-makefun/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/dedenabduloh07-ctrl/curling-game-makefun/reward.svg)

An original top-down curling game for the [make.fun bounty](https://make.fun/bounty/best-curling-game-20261228-2125):
eight ends against Wren of the Glacier Blue rink, on a dawn-lit mountain
sheet with coral and glacier granite.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no dependencies.

- **Aim** with the mouse or ←/→ — the dashed line shows the curl.
- **Turn** with A/D to flip in-turn / out-turn.
- **Weight**: hold mouse or Space to charge (GUARD · DRAW · HIT · PEEL),
  release to deliver.
- **Sweep**: hold mouse / Space / S while your stone slides; brushing
  polishes the ice so the stone runs farther and straighter, leaving a
  visible brush trail.
- H help · M mute · F fast-forward the rival · R restart.

Real curling scoring: closest stone to the button scores one per stone
nearer than the rival's best, hammer passes to the team that did not
score, a blank end keeps the hammer, and a stone stopping short of the
hog line untouched is removed. Wren reads the board and simulates draws,
guards, freezes and take-outs with the same physics before choosing.

## Layout

- `game/` — the playable static game (`src/config.js`, `physics.js`,
  `scoring.js`, `ai.js`, `audio.js`, `render.js`, `input.js`, `main.js`)
- `screenshots/` — real renders of the game
- `main.ts` — hand-in program; copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

Sounds are synthesised with WebAudio; art is drawn in code. MIT licensed.
