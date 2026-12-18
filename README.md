# Ceramic Astrolabe – Redirect Ice Libraries

A 2D frozen library puzzle game built with HTML5 Canvas, CSS3, and vanilla JavaScript.

Guide enchanted Frost Scholars through crumbling ice aisles, place temporary directional signs to collect glowing Arcane Records, dodge patrolling Ice Sentinels, and preserve each archive before cracked ice bridges shatter into the abyss.

## Features

- **10 Handcrafted Library Wings**: Progress from the introductory *Frozen Library* (1 scholar, 3 records) to *Heart of the Glacier* (3 scholars, 9 records, 4 Ice Sentinels, 20-second thaw).
- **Temporary Directional Signs**: Place 1-use signs (`UP`, `DOWN`, `LEFT`, `RIGHT`) with live expiration rings and urgent pulse cues under 3 seconds.
- **Melting Ice & BFS Reachability Detection**: Cracked ice bridges gradually fracture and collapse; if remaining records become unreachable, the run ends immediately.
- **Path Preview & Frost Trails**: Toggle a 6-step predicted path overlay (`P`) and watch fading frost ribbons behind moving scholars.
- **Quick Controls & Undo**: Click/drag-swipe or double-click on the canvas, navigate tiles with `Shift + Arrows/WASD` or `Tab`, recall signs with right-click/`Backspace`/`Delete`, and undo the latest active sign with `Z`.
- **Speed, Audio & Accessibility**: Cycle simulation speed (`1x` / `1.5x` / `2x`), toggle procedural Web Audio sound effects (`M`), switch High-Contrast mode (`H`), and respect `prefers-reduced-motion`.
- **Local Progress & Star Ratings**: Automatically saves completed wings, 1–3 star efficiency ratings, personal best times, and fewest signs used in `localStorage`.

## Controls

| Action | Mouse / Pointer | Keyboard |
| --- | --- | --- |
| Select ice tile | Left-click tile | `Tab` / `Shift + Arrows` or `Shift + WASD` |
| Choose sign direction | Direction pad buttons | `W A S D` / `Arrow Keys` |
| Place sign | Click *Place Sign* / Double-click / Drag-swipe | `Space` |
| Recall sign (+1 refund) | Right-click tile / *Recall* button | `Backspace` / `Delete` |
| Undo last active sign | *Undo Sign* button | `Z` |
| Toggle path preview | *Path Preview* button | `P` |
| Cycle simulation speed | *Speed* button | `F` |
| Toggle high-contrast mode | *Contrast* button | `H` |
| Mute / unmute audio | *Sound* button | `M` |
| Pause / resume | *Pause* button | `Escape` |
| Restart level | *Restart* button | `R` |
| Confirm overlay action | Overlay primary button | `Enter` |

## Project Structure

```text
Ceramic-Astrolabe/
├── G1652 Redirect Ice Libraries/
│   ├── index.html       # Game layout, HUD, overlays, and side control deck
│   ├── style.css        # Frosted theme, responsive layout, high-contrast & reduced motion
│   ├── levels.js        # Constants, 10 level definitions, validator, and star scoring
│   ├── simulation.js    # Pure grid helpers, BFS reachability, ice stability, path prediction
│   ├── storage.js       # Safe localStorage persistence for stats, stars, and preferences
│   ├── audio.js         # Procedural Web Audio synthesizer for frost & UI sound effects
│   └── script.js        # Game loop, input handling, and HTML5 Canvas renderer
├── tests/
│   ├── audio.test.js
│   ├── campaign-integration.test.js
│   ├── levels.test.js
│   ├── simulation.test.js
│   └── storage.test.js
└── package.json         # Node test runner script
```

## Running Locally

Open `G1652 Redirect Ice Libraries/index.html` directly in any modern browser, or serve the folder with a static file server:

```bash
npx serve "G1652 Redirect Ice Libraries"
```

## Running Tests

Requires Node.js (uses the built-in `node:test` runner with zero external dependencies):

```bash
npm test
```
