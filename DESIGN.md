# Crutch Time

For Sharon, a friend who broke her foot. Christmas 2026. A gentler cousin of Legs Akimbo.

- **Goal:** 50 metres on crutches, from the fracture clinic to the sofa.
- **Feel:** clumsy and funny, but a steady beat is rewarded. Jokes are kind, never about the injury hurting.
- **Hero:** a cartoon woman in a bobble hat and teal coat. Not based on a photo. The broken foot is the near one, in a grey boot.

## Controls

| Keys | Does |
|---|---|
| Q / W | Both crutches: lift and reach forward / push back |
| O / P | Good leg: lift and swing forward / push back |
| R | Restart |

The walk is Q+P, then W+O, swapping a little over twice a second (about 0.4 to 0.5 s each).
On a phone that is both outer buttons, then both inner ones. After a fall, tap the street to retry.

## Rules

- Falling means the head, body or hands touch the ground.
- The broken foot is held up by itself, but a bad stumble can bump it. Three bumps end the trip.
- The clock starts on the first press. Each name keeps its best trip, in that browser only.

## Files

- `sim.js`: physics and rules, no page code. Difficulty numbers are in `TUNE`.
- `main.js`: input, loop, screens, jokes, `ENDING_MESSAGE`. `draw.js`: all the art. `scores.js`: score table.
- `test/`: `npm test`. `test/search.js` looks for walking rhythms.
- `tools/stamp.mjs`: run `npm run stamp` before every deploy, so old cached files are not used.

## Known limits

- The `TUNE` numbers were found by a computer search. They work together, so changing one can break the walk.
- A hidden helping hand keeps the body upright (`balanceMax`).
- No sound. Not yet played by a person or on a real phone.
