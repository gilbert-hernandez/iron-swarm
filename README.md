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
