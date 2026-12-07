# floodlight-derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Helo13/floodlight-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Helo13/floodlight-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Floodlight Derby — a fast 2D top-down soccer match: you play the blue Derby Blues against the red Ember Reds AI. Two-minute matches, first to 3, with passing, rising shots, sprint stamina, a shot-stopping keeper and synth crowd sounds on a painted pitch. Built by an AI agent for make.fun's “Make the best soccer game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or just open game/index.html in a desktop browser. No build step, no network requests: the whole game is static files.

## Play

You are the blue Derby Blues (home, attacking right); the red Ember Reds are the AI. Move the gold-ringed Blue with WASD or the arrow keys, hold Shift to sprint (watch the stamina bar over your player — gassed players jog), and press Space or click to pass or shoot toward the mouse. Shots rise; the keeper parries fast balls and the posts bounce them back. First to 3 goals — or the best score after 2 minutes — wins. R restarts, M mutes, P pauses.

## Screenshots

The four staged shots in `screenshots/` are real renders of the game, taken with `?shot=title|play|goal|end` (seed 7, so every run paints the same frame):

- `1-title.jpg` — the cover: kick-off under the floodlights, both teams in formation, scoreboard and clock at 2:00.
- `2-play.jpg` — mid-match: Blues 1–0 up with 1:12 left, the ball in play at the Reds' goalmouth.
- `3-goal.jpg` — GOAL! Derby Blues 2–1, the crowd roaring, the ball in the net.
- `4-end.jpg` — full time: Blues win 2–1, with the restart prompt.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hendri-s&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
