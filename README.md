# two-player-fighting-game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mutkibubu66/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mutkibubu66/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**CLASH OF SPARKS** is a complete two-player fighting game that runs offline in a desktop browser from static files. Two friends, one keyboard, four original fighters — pick your fighter, then settle it in a best-of-three bout under the torii gate at dusk.

## How to play

Press Enter, pick a fighter each (browse with your move keys, lock in with your punch key), then fight. First to 2 rounds wins the match.

| | Move | Jump | Block | Punch | Kick | Special (50 meter) |
|---|---|---|---|---|---|---|
| **Player 1** | A / D | W | S | F | G | H |
| **Player 2** | ← / → | ↑ | ↓ | , | . | / |

P pause · M mute · Enter rematch · Esc back to character select.

## The fighters

- **EMBER — The Kindled Fist.** Balanced brawler. Quick fists, honest fire.
- **VOLT — The Storm Step.** Fastest feet in the dojo. Hits light, hits often.
- **TERRA — The Mountain Guard.** Slow, heavy, unstoppable. One kick ends arguments.
- **FROST — The Pale Reach.** Long limbs, cold patience. Fights from just out of reach.

## The fight

- **Health bars, 60-second rounds, best of 3** — a round ends on KO or on time, and the higher-health fighter takes a timed round.
- **Punch, kick and a meter-burning special** — a dashing strike with slow-motion impact. Meter builds as you land hits and take them; blocking eats only 1 chip damage.
- **Hit sparks, damage numbers, screen shake, knockback and KO slow-mo**, plus synthesized WebAudio sound effects (no audio files) and a match record kept in your browser.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — `game/` is plain HTML, CSS and JavaScript, and every screenshot in `screenshots/` is a real render of the game's own code (`?shot=start|play|end` stages the scenes).

---

<sub>Entered on [make.fun](https://make.fun/?ref=ct1m5zev&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
