# Ember Clash — a two-player fighting game

[![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/783283/make-fun-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/783283/make-fun-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

Entry for the make.fun bounty **Make the best two-player fighting game**
([bounty page](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)).

- **Prize:** $100 in USDC, shared by the 50 best entries (judge win rate over pairwise comparisons)
- **Deadline:** 2026-11-30 20:00 CST (2026-11-30T12:00:00Z); Round 1 closes 2026-11-30 02:00 CST
- **Status (2026-11-29 ~20:50 CST):** game code complete; **4 real-render
  screenshots taken and verified by eye, interactive play verified in-browser
  (CDP checks, 27/27; logic replay, 20/20), dossier builds twice byte-identical,
  nothing submitted yet.**

## The game

A complete two-player fighting game on one screen, in a dusk arena. Ash, ember of
the North Gate (crimson, headband), fights Tide, warden of the Still Water (teal,
hood). Best of 3 rounds, 60 seconds a round; a KO or the healthier fighter on
time-up takes the round.

- **Moves:** jab (fast, short), heavy kick (slow, long, big knockback), block
  (hold down — stops grounded attacks, chip damage only), jump, dash, and the
  ember bolt — a projectile special that costs 30 meter. Meter builds by dealing
  and taking hits.
- **Feel:** hit sparks and dust, screen shake, KO slow-motion, round banners
  (ROUND 1 · FIGHT! · K.O.! · TIME UP), round-win orbs, and synthesized WebAudio
  sound (hits, blocks, zaps, bell, KO boom — no audio files). Mute with M.
- **Controls (same keyboard):**
  - P1: A/D move · W jump · S block · F jab · G kick · H ember bolt · Q dash
  - P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / ember bolt · Shift dash
  - Mouse: click the left half for a P1 jab, the right half for a P2 jab.
    Space/click starts and rematches; P pauses.
- **No network, no libraries:** vanilla JS + Canvas 2D, no engine, no framework,
  no assets, no fonts. The only vendored file is the kit's own dossier library
  (`vendor/makefun-game.ts`). Match record (Ash vs Tide wins) is kept in the
  browser between visits.

## How to open it

Open `game/index.html` in desktop Chrome (double-click, or serve the `game/`
folder with any static server, e.g. `node serve.ts` then http://localhost:8080).
No install, no network.

## Verification status

- `node --check` passes for all `game/src/*.js` files.
- 4 real-render screenshots verified by eye (each ≤ 256 KiB, 1280×720):
  `screenshots/1-start.jpg` (title panel with both players' controls),
  `2-fight.jpg` (mid-exchange, hit sparks, damaged health bars),
  `3-ko.jpg` (K.O.! banner, Tide flat on the floor, round orb won),
  `4-result.jpg` (ASH WINS panel, 2 rounds to 0, Round 2).
- Interactive play verified live over CDP with the stock Playwright Chromium
  (27/27 checks): page loads with zero console/page errors and zero external
  network requests; both fighters walk, jump and land jabs/heavies; meter
  builds past 30 and the ember bolt spends it and hits; P pauses and resumes;
  a real fight ends in a KO with the K.O.! banner.
- Logic replayed headless in Node (20/20 checks): jab 6 / heavy 12 / bolt 13
  damage, block chip 0/2, special refused under 30 meter, KO ends the round,
  2 round wins end the match, timeout decides on health, same seed replays
  byte-identical fighter state, fighters stay in bounds and cannot pass
  through each other.
- `main.ts` run twice: dossier.json byte-identical
  (sha256 b8fd8972f46bc299efd3656ac259b723bd2fb8c595d87fd6019cea5da615a30c).
- Fixed while verifying: knockback pushed the victim toward the attacker
  (sign error — now away, as a hit should); the title panel's lines overflowed
  its frame (widened to 880 and split the long lines); headless Chrome's window
  is shorter than `--window-size` asks, so the driver forces the viewport to
  1280×720 (first screenshots came out 1280×520 and were retaken); the game's
  favicon carried an `http://` XML namespace string, so it was removed — the
  game now holds no `http` URL anywhere.
