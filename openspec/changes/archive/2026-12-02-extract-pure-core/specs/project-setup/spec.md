## ADDED Requirements

### Requirement: Game rules unit-tested without the engine
The game's rule decisions SHALL live in modules that load without the game engine or a browser, and `npm test` SHALL check them. The covered rules SHALL be at least: extra-ship thresholds and the ship cap with its bonus; carrier chance per loop, carrier choice and the drop table; spread levels, the MAX POWER bonus and the reset on losing a ship; dive rate, diver limit and speed per loop, and which docked enemy dives; the Hive Queen's HP per loop, her phase-2 threshold and the defeat bonus per loop; and the high-score update with its saving and loading. The game SHALL use these modules for those decisions, so the tested rules are the played rules, and the values the tests expect SHALL be the ones in the gameplay specs.

#### Scenario: Rules run in plain Node
- **WHEN** a developer runs `npm test`
- **THEN** the rule tests run without loading the game engine or a browser, and all pass on the main branch

#### Scenario: A rule regression is caught
- **WHEN** a code change makes the second extra ship arrive at 30,000 points instead of 20,000
- **THEN** `npm test` fails and names the extra-ship test

#### Scenario: Rules are covered
- **WHEN** a developer runs `npm run coverage`
- **THEN** the report lists every rule module and the random-source module with their line and branch coverage

### Requirement: Wave data checked by a test
`npm test` SHALL fail when the wave data is inconsistent: a group names an entry path that doesn't exist, a mirrored path names a path that doesn't exist or is itself a mirror, a group names an unknown enemy type or has a count below 1, or a wave asks for more enemies of one type than the formation has slots for that type.

#### Scenario: Shipped wave data passes
- **WHEN** `npm test` checks `public/assets/data/waves.json` as committed
- **THEN** it reports no problems

#### Scenario: A missing path is caught
- **WHEN** a wave group lists an entry path name that has no definition
- **THEN** the check fails and names the wave and the path

#### Scenario: Too many enemies of a type
- **WHEN** a wave's groups ask for more beetles than the formation's beetle slots
- **THEN** the check fails and names the wave, the type, the count asked for and the slots available

### Requirement: One replaceable, seedable random source
Every random choice the game makes, in gameplay and in effects, SHALL come from a random source that the game hands to its systems and that can be replaced. A seeded source SHALL produce the same sequence for the same seed, so a test that injects one gets the same choices every run. The lint step SHALL fail when any source file other than the random-source module calls the platform's or the engine's random functions directly. Without a seed, the game SHALL play exactly as before: dives, carriers and drops stay unpredictable from run to run.

#### Scenario: Same seed, same choices
- **WHEN** two seeded sources are made with the same seed and the same rule is asked for a carrier, a drop and a diver with each
- **THEN** both give identical results

#### Scenario: Direct randomness is caught
- **WHEN** a system calls `Math.random()` or an engine random helper itself
- **THEN** `npm run lint` reports the file and line with a message pointing to the random-source module, and exits non-zero

#### Scenario: Unseeded play is unchanged
- **WHEN** a player starts a game in a normal build
- **THEN** the game uses an unseeded source, and every gameplay spec's behaviour and odds are unchanged
