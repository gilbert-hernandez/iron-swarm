# Iron Swarm

An original vertical arcade shooter (formation flying, dive attacks, waves and a boss) built with Phaser 4 and Vite, based on `../Basic Template`. The enemies are a clockwork insect armada (riveted brass war machines).

- Code: this folder. Art work files: `../IronSwarm Art/HB-NN/`.
- Controls: ← / → to move, Space to fire, or touch: hold and drag. Gamepad: stick or d-pad, A / RT to fire.

## Running

```
npm install
npm run dev       # http://localhost:5180
npm run build     # production build in dist/
npm run preview   # serves dist/ on http://localhost:5182
```

Ports: 5180 is the dev server; 5181 (dev) and 5182 (preview) are reserved for the browser tests. Both servers refuse to start if their port is taken.

## Code checks

```
npm run check       # format check → lint → typecheck → unit tests (stops at the first failure)
npm run format      # rewrite files in the project style (Prettier)
npm run lint        # ESLint
npm run typecheck   # tsc over the JSDoc in src/ and tests/, using Phaser's npm types
npm test            # Vitest unit tests in tests/
npm run coverage    # tests plus a coverage table and coverage/index.html (report only)
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run check` and `npm run build` on every push and pull request.

Lint also enforces the input rule: only `src/systems/Controls.js` may read keys, pointers or gamepads from a scene's input plugin.

The one-time Prettier reformat (IS-37) is listed in `.git-blame-ignore-revs`. Run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once so `git blame` skips it. Merge branches by fast-forward or a merge commit, not squash or rebase, or that hash stops matching.
