# Supply Chain Idle

React 18, Vite, Zustand and Three.js r128. Styling is plain CSS in `src/index.css` (Tailwind is no longer needed).

    npm install
    npm run dev          # play locally
    npm test             # simulated players: loop times, balance, dead ends
    npm run build        # dist/ for GitHub Pages or Vercel
    npm run build:share  # dist-share/ for hosts that will not serve .glb files

## Where things are

| File | What it does |
|---|---|
| `src/data/economy.js` | Everything that can be made, bought or unlocked: 30 goods, 6 crops, 17 workshops, 7 minerals, 12 town levels, land prices, decorations. Change balance here. |
| `src/data/layout.js` | Where districts, plots and roads are, and where decorations may stand. |
| `src/store/gameStore.js` | All rules and state. `RULES` holds the protected numbers; `TUNING` holds the adjustable ones. |
| `src/lib/three-renderer.js` | Draws the store and reports taps. Holds no game state. |
| `src/lib/shapes.js`, `src/lib/toys.js` | Hand-built toys: goods, crops, houses, mines, animals, decorations and the parts of the people. |
| `src/lib/people.js`, `people.json` | The crew. Twelve invented people and ten recorded movements from patent2glb. No real person is included. |
| `src/lib/music.js`, `sound.js` | Three original tunes and the sound effects, synthesized live. No audio files. |
| `src/lib/cloud.js`, `firebase-config.js` | Accounts, saved towns, neighbors and hearts. |
| `database.rules.json` | Who may read and write what in Firebase. |
| `src/components/` | `GameUI.jsx` (market, build, town level, decorate, menu) and `Social.jsx` (account, neighbors, visits). |
| `src/lib/credits.js` | Required NVIDIA attribution. Keep it in every release. |

## Switch on accounts (once, in the Firebase console of project test-7f3ce)

1. Authentication: Get started, then enable **Email/Password**.
2. Authentication, Settings, Authorized domains: add `khalecl.github.io`.
3. Realtime Database, Rules: keep a copy of the rules that are there now. Then merge in `database.rules.json`. It lists the nine activity folders that existed on 31 December 2026 and leaves them open as they are today. A new activity folder needs its own line.

Until then the game plays normally and saves on the device. Players sign in with a name. The game turns the name into a made-up address, because Firebase needs one; no e-mail is ever sent, so a lost password can't be reset by the player. You can delete the account in the Firebase console.

To test without touching live data: `npx firebase-tools emulators:start --only auth,database`, then open the dev server with `?emu` at the end of the address.

## Add another NVIDIA model

1. Add a line to `tools/models.json`: the asset name, a short `id`, a target triangle count (`tris`) and texture size (`alb`).
2. `pip install usd-core numpy pillow` and `npm i -g gltfpack`
3. `python tools/fetch.py ./usd tools/models.json`
4. `python tools/usd2glb.py ./usd ./out tools/models.json your_id`
5. Copy `out/glb/your_id.glb` to `public/models/`, add it to `src/lib/manifest.js` and `src/lib/credits.js`, then use it in `src/lib/three-renderer.js`.

## Credits

People: looks and movements from https://github.com/khalecl/patent2glb (all invented), redrawn as toys.

3D models: NVIDIA SimReady Assets, (c) NVIDIA, CC BY 4.0, https://huggingface.co/datasets/nvidia/simready-assets
Converted to GLB, simplified and with smaller textures. The full list is in `src/lib/credits.js` and in the game menu.
