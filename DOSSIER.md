# Ember Clash: dossier

## What it is

An original two-player fighting game in a desktop browser, from static files, with no
network request. Ash and Tide fight on one screen in a dusk arena: health and meter
bars, a 60-second timer, best-of-3 rounds, and a match winner. Jabs, heavy kicks,
blocks, jumps, dashes and a meter-powered ember-bolt projectile, with hit sparks,
screen shake, KO slow-motion and synthesized sound.

## Controls

- **Player 1** — A/D move · W jump · S block · F jab · G kick · H ember bolt · Q dash
- **Player 2** — ←/→ move · ↑ jump · ↓ block · , jab · . kick · / ember bolt · Right Shift dash
- **Mouse** — click the left half for a P1 jab, the right half for a P2 jab
- **Space / click** — start and rematch · **P** pause · **M** mute

## The fight

- **Rounds:** best of 3, first to 2 round wins. A KO takes the round at once; on
  time-up the healthier fighter takes it; a double KO or a tied timer replays the round.
- **Moves:** light jab (6 damage, fast, short reach), heavy kick (12 damage, longer
  reach, big knockback), block (hold down — stops grounded attacks and projectiles,
  0 chip on a jab, 2 on a heavy, 3 on a bolt), jump, dash, ember bolt (13 damage,
  costs 30 meter, flies across the stage).
- **Meter:** builds by dealing and taking hits; a full meter flashes MAX. Blocking
  also builds a little meter.
- **Feel:** hit sparks and dust particles, screen shake on hits, slow-motion on the
  KO, banners (ROUND 1, FIGHT!, K.O.!, TIME UP, winner's name), round-win orbs,
  and WebAudio sound effects synthesized at run time — no audio files.
- **Look:** a dusk arena — gradient sky, low sun, rooftop silhouettes, burning
  torches, a plank floor. Ash is lean and crimson with a trailing headband; Tide is
  broad and teal with a hood. Distinct silhouettes, distinct colours.
- **Record:** match wins (Ash vs Tide) are kept in the browser between visits.

## Structure

The game's own source is split into files with one clear job each:

- `src/config.js` — every constant (field, gravity, caps, attack numbers, palette, fighters)
- `src/random.js` — seeded random, so the screenshot scenes repeat
- `src/fighter.js` — one fighter: state machine, moves, hit/block/KO handling
- `src/world.js` — the match: rounds, timer, projectiles, particles, hit resolution
- `src/input.js` — two-player keyboard and pointer input, one-shot action flags
- `src/render.js` — drawing only: stage, fighters, projectiles, HUD, banners, panels
- `src/audio.js` — synthesized sound effects
- `src/shots.js` — the four screenshot scenes, staged with the real rules
- `src/main.js` — boot and the one loop: title, play, paused and match-over screens
