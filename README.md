# Brain Oats

Seven short exercises. The daily session uses five of them and takes about six minutes; Matrices is practice only. Static site, no dependencies, no tracking; progress lives in `localStorage`.

Numbers can be answered by speaking (English). The browser's own speech recognition does the listening: Chrome sends the audio to Google, Safari may send it to Apple, and Brain Oats itself never gets or stores it. Firefox has no speech recognition, so the button is hidden there.

- `npm test` checks the puzzle generators, the difficulty staircase and how spoken numbers are read
- `npm run build` writes `dist/` (Vercel runs this)

## Why it works the way it does

| Choice | Reason |
| --- | --- |
| Trains the target skills directly | Training transfers to closely related tasks, hardly at all to general ability (Sala et al. 2019; Soveri et al. 2017) |
| Difficulty adapts to about 85% success (75% for Tiles and Glance; Echo moves a level on the number of slips) | Wilson et al. 2019, a result from learning models and simulations rather than from people; weighted staircase from Kaernbach 1991 |
| Problem types are mixed; the first levels have fewer to mix | Interleaved practice (Rohrer et al. 2020) |
| New items every time, with the rule shown after a miss | Generated items avoid memorised answers; inductive-reasoning training teaches the rules (Klauer & Phye 2008) |
| Patterns use five rule families | Carpenter, Just & Shell 1990 |
| Pattern options are balanced | Stops solving by picking the most common look |
| Glance: centre shape plus edge target, ever briefer | Modelled on the speed-of-processing training in the ACTIVE trial |
| Echo: single n-back | Single and dual versions transfer about equally (Soveri et al. 2017) |
| No streaks; memory tasks alternate days | More sessions are not clearly better (Lampit et al. 2014, older adults) |
