# Caribbean Trader

@README.md

## Direction

- Trading, towns and later convoys should stay close to Port Royale 2.
- Combat and story should not copy it: propose new designs and ask first.

## Rules that are easy to break

- **`src/sim` never touches the page.** Rules go there, with a test in `tests/sim.test.ts`.
- **The simulation must stay repeatable.** Use the game's own random numbers, never `Math.random()`.
- **Saved games must keep loading.** The world is saved as plain JSON under
  `caribbean-trader-save`. When its shape changes, raise `version` and convert old saves.
- **Phones first.** Check 390 px wide as well as a computer (`npm run check -- --shots`).
  Nothing may depend on hovering or on a keyboard.
- **Files the game needs from `public/` go in `FILES` in `public/sw.js`,** or it will not work offline.

## Publishing

The repo is public and `main` is the live game, so push only when asked, after `npm test`,
`npm run build` and `npm run check` pass. Keep personal details out of files and commits; the
repo's own git config uses GitHub's noreply address.
