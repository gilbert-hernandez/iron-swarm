# Iron Swarm audio

Everything here comes from the **8-Bit Music & SFX** pack by Joel Steudler
(`8-bitmusicandsfx.zip`).

> **Licence:** the pack was bought by david, Iron Swarm's artist, who holds its licence.
> He confirmed it covers using these sounds in Iron Swarm as a free, publicly hosted web
> game (IS-42, 2026-12-01). The sounds aren't covered by the repository's MIT License and
> may not be reused outside Iron Swarm.

Each sound comes in two formats: `.ogg`, which loops seamlessly and is used by most
browsers, and `.m4a`, a fallback for older Safari/iOS. Phaser picks the first format the
browser supports. The pack key is `sfx-<role>` or `music-<role>`. Volumes, rate limits
and the music choice live in `AUDIO` in `src/config.js`.

To swap a sound, replace the file with one of the same name, or re-run the trim command
with another source.

## SFX (`sfx/`), trimmed with an ffmpeg fade-out

| Role | Source (`SFX_-_*.ogg`) | Trim |
|---|---|---|
| shoot | gun_laser_03 | 0.30 s |
| enemy-shot | gun_laser_04 | 0.32 s |
| boss-fan | gun_shot_04 | 0.36 s |
| explode-s | explosion_06 | 0.65 s |
| explode-m | explosion_05 | 1.10 s |
| explode-l | explosion_07 | 1.70 s |
| crack | hit_metallic_05 | full |
| armour | hit_metallic_03 | full |
| core-hit | hit_basic_05 | 0.12 s |
| dive | swoosh_05 | 0.42 s |
| wave-start | positive_08 | 1.30 s |
| bonus | coin_06 | full |
| extra-life | positive_02 | 1.32 s |
| boss-warning | alarm_10 | full |
| game-over | power_down_01 | 2.10 s |
| confirm | positive_01 | 0.42 s |

Trim command:
```
ffmpeg -i SRC.ogg -af "atrim=0:T,afade=t=out:st=T-F:d=F" -c:a libvorbis -q:a 4 role.ogg
ffmpeg -i SRC.ogg -af "atrim=0:T,afade=t=out:st=T-F:d=F" -c:a aac -b:a 96k role.m4a
```

## Music (`music/`), copied unchanged from `BGM_OGG` / `BGM_M4A`

| Role | Track |
|---|---|
| title | Menu - Combat Command |
| waves | Action - Into Orbit |
| boss | Boss - Metal Monster |
