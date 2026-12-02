# Iron Swarm: Game Design One-Pager (IS-1)

_Approved (IS-1). Numbers are tuned in `src/config.js`. The behaviour contract is the specs in `openspec/specs/` (IS-44): change behaviour through an OpenSpec change, then update this page to match._

## Pitch

A clockwork insect armada of brass and gunmetal war machines flies into formation, peels off and dives at a lone olive gunship. Clear five waves, then break the Hive Queen's furnace core. The swarm then comes back faster.

## Controls

| Input           | Keyboard                    | Gamepad (standard mapping)                | Touch / mouse                               |
| --------------- | --------------------------- | ----------------------------------------- | ------------------------------------------- |
| Move            | ← / → arrow keys            | Left stick (analog) or d-pad              | Hold and drag: the ship follows your finger |
| Fire            | Space (hold)                | A, RB or RT (hold)                        | Holding fires automatically                 |
| Start / confirm | Space or Enter              | A or Start                                | Tap                                         |
| Mute sound      | M                           | Back / Select                             | Speaker icon (top right)                    |
| Pause / resume  | Esc or P                    | Start                                     | Pause icon (top right, left of the speaker) |
| Pause menu      | ↑ / ↓ select, Space / Enter | D-pad or stick select, A picks, B resumes | Tap RESUME or QUIT TO TITLE                 |

- At most **2 player shots** on screen, with a 180 ms cooldown.
- The game also pauses by itself when the tab is hidden or the window loses focus, and stays paused when you come back. Pause isn't available once the last ship is lost. While paused everything freezes and the music drops to a low volume.
- Every input goes through `src/systems/Controls.js`. Prompts follow the last device used ("PRESS SPACE / PRESS A / TAP TO START").
- WASD was tried on 2026-11-28 and dropped; the arrow keys tested better.

## Lives

Changed by IS-17 (2026-11-29), after playtesting found the Hive Queen too hard with only 2 ships left.

- You start with **4** ships (was 3).
- Extra ship every **10,000** points (was 20k, then every 70k).
- A guaranteed **1UP capsule** appears after the last wave, before the Hive Queen. Half of all carrier drops are also 1UPs.
- At most **6** ships in total (was 5). A 1UP at the cap gives +2,000 instead. Extra ships come with an "EXTRA SHIP" flash and jingle.
- After a respawn the ship blinks for 2 s and can't be hit.

## Power-ups (IS-17)

Revised after a playtest on 2026-11-29: rapid fire and the shield were removed for being overpowered, and drops were made rarer.

- **Carriers:** a wave has a 40 % chance of 1 carrier in loop 1 (50 % in loop 2, 60 % from loop 3). A pulsing furnace halo marks it. Killing it (shot or rammed) drops a capsule, which falls at 150 px/s; fly into it to collect.
- **Drops:** 50 % **Spread**, 50 % **1UP**.
- **Hull break:** when the Hive Queen's hull breaks (phase 2, "CORE BREACHED"), she drops one capsule (same 50/50 roll) from her furnace mouth into the line of fire. It's a risky grab to pull the player's attention mid-fight.
- **Spread builds up**, one level per capsule. The shot cap stays at 2 volleys and the cooldown at 180 ms.

| Level | Volley                          |
| ----- | ------------------------------- |
| 0     | 1 shot                          |
| 1     | Twin: 2 parallel shots          |
| 2     | 3-way spread (centre plus ±10°) |
| 3     | Twin plus ±10° (4 shots)        |
| 4     | 5-way: centre, twin, ±14°       |

- The spread is lost when you lose a ship. A spread capsule at level 4 gives **+1,000** ("MAX POWER").
- **HUD:** a centre banner on pickup ("TWIN SHOT", "SPREAD SHOT", "SPREAD 3", "MAX SPREAD"). While the level is above 0, a spread icon with "x1"–"x4" shows bottom-centre.
- Tunables: `POWERUPS` in `src/config.js`. The volley patterns are `POWERUPS.spread`. Art: IS-18 (brass capsules and a gear-tooth carrier halo).

## Enemies and scoring

| Enemy  | Role                                                                        | HP  | In formation | Diving |
| ------ | --------------------------------------------------------------------------- | --- | ------------ | ------ |
| Drone  | Formation filler, slow and shallow dives                                    | 1   | 50           | 100    |
| Wasp   | Diver: fast, deep S-curve dives, fires 2 shots                              | 1   | 80           | 160    |
| Beetle | Armoured: the first hit cracks it (damaged frame), slow dives, fires 1 shot | 2   | 150          | 400    |

- **No-miss wave bonus:** +500 if you clear a wave without losing a ship.
- **Boss:** each core hit gives 10. Defeat gives **5,000 × loop number**.

## Formation

- Grid of 10 columns × 5 rows (40 slots):
  - row 0: 4 beetles in the centre
  - rows 1–2: 8 wasps each
  - rows 3–4: 10 drones each
- Sway is ±30 px horizontally over a 4 s period. The breathe is a ±5 % spread over 2 s once the formation is full.
- Each wave fills the slots from the centre outward.

## Waves (one loop = 5 waves + boss)

| Wave | Drones         | Wasps | Beetles | Total | diveRate (dives/s) | Max divers | Entry paths             |
| ---- | -------------- | ----- | ------- | ----- | ------------------ | ---------- | ----------------------- |
| 1    | 16             | 0     | 0       | 16    | 0.15               | 1          | swoops, then corners    |
| 2    | 16             | 8     | 0       | 24    | 0.25               | 2          | swoopL, swoopR, loopTop |
| 3    | 20             | 8     | 2       | 30    | 0.35               | 2          | all                     |
| 4    | 20             | 12    | 4       | 36    | 0.45               | 3          | all                     |
| 5    | 20             | 16    | 4       | 40    | 0.55               | 3          | all                     |
| 6    | **Hive Queen** |       |         |       |                    |            |                         |

- **Entry:** groups of 2–10 fly in along spline paths. Groups start 900 ms apart; enemies in a group are 120 ms apart. Enemies can be shot during entry and score their "diving" value.
- Dives start only after a wave's last group has docked.
- **Enemy fire:** only divers shoot, with aimed shots at 380 px/s (420 before the IS-16 balance pass). At most 6 enemy bullets on screen.
- A diver that doesn't die re-enters from the top of the screen and flies back to its slot.
- A diver that rams the player destroys both. The kill still scores its diving value.
- Dive styles: drones drift down in a shallow arc toward your column, wasps do a deep S-curve whose last pass crosses your row 60–100 px to one side, and beetles press slowly and almost straight down.

## Loop scaling (after each boss)

- Enemy and bullet speed ×1.15 per loop
- diveRate ×1.25 per loop, max divers +1 (cap 5)
- Boss HP +25 % per loop
- The stage number keeps counting up across loops (Stage 1–6, 7–12, …).

## Boss: Hive Queen

- 256 px. She drifts side to side in the top third of the screen (9 s per cycle, 1.4× faster in phase 2).
- **Weak point:** only the furnace core takes damage. It is exposed through an open channel between the mandibles, so shots have to come up the middle (the hit area is 48 × 48 px, 70 px below her centre). Shots that hit the carapace break with a spark and do no damage.
- **HP:** 60 core hits in loop 1. The health bar is shown in the HUD.
- **Phase 1 (HP > 50 %):**
  - A sweeping 5-shot spread fan every 1.8 s
  - Summons 4 drones every 8 s (at most 8 alive). They dive straight away and are worth 100.
- **Phase 2 (HP ≤ 50 %):**
  - The plates crack and spark (damaged frame), and she moves 1.4× faster
  - An aimed 3-shot burst every 1.2 s
  - Every 10 s the core flashes for 0.8 s as a warning, then she dives at the player's row and climbs back up
- **Defeat:** a large chained explosion, the bonus, then loop + 1 and back to wave 1.

## Game over

When the last ship is lost: GAME OVER panel with score vs. high score, a NEW HIGH SCORE banner if beaten, and a prompt to return to Title. The run is saved when it ends (Game Over or quitting to Title) under Arcade Scores v1 (`localStorage` key `arcade.scores.v1.iron-swarm`), and handed to the Arcade page's leaderboard when the game is played there. Before 0.4.0 it was `ironswarm.highScore`, which is migrated once.
