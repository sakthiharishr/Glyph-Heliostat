# Analysis of the original Glyph Heliostat

## What was already good
- **Strong look:** a sandstone court with obelisks, a sun arc, glowing beams and polished HUD styling.
- **Real physics:** true mirror reflection (R = I − 2(I·N)N) and ray–circle hit tests.
- **Solid engineering:** a fixed game loop, state machine, offscreen caching of static art, keyboard and mouse controls, and a clear README.

## Why it felt hard and confusing
1. **The aiming asks for mental maths.** You rotate the *mirror*, but you care about the *beam*. To hit a target you must predict the reflection angle while both the sun and the collectors move. Most players can't do that by feel.
2. **Win rules are hidden in numbers.** "≥ 75% overall and ≥ 60% per collector, 22 s tolerance, 6 s grace" is too much to remember. Players couldn't tell whether they were winning.
3. **The HUD is overloaded.** Seven pills (mirror, time, illumination, collectors, tolerance, wind, crystal) compete for attention.
4. **Level 2 runs two games at once.** You aim 3 mirrors at moving targets while also balancing a crystal on a tilting beam with Q/E. In testing, the crystal shattered after about 20 s if left alone, before the player could learn the mirrors.
5. **There's no story or reason to care,** and only 2 levels, so the difficulty jumps sharply from Level 1 to Level 2.

## What the remake changes
| Problem | Fix |
|---|---|
| Mirror-angle mental maths | **Point the beam, not the mirror.** Click where the light should go; the mirror orients itself with the real reflection law. |
| Hidden percentage rules | **One visible goal.** Each glyph has a ring that fills while lit. Full ring = awake. Wake them all before sunset. |
| 7 HUD pills | One top bar: chapter, "2/4 awake", tools, sunset timer and a sun bar. Charge % sits under each glyph. |
| Two mechanics at once | Crystal balancing removed. Each chapter adds **one** new idea: moving glyphs, then fading, then gusts, then clouds and the eclipse. |
| Sharp difficulty jump | 5 chapters ramp up gradually, with two optional helper tools (Sun-Lock, Sky Ward). |
| No story | Tara and Sefu, the Heart Crystal and the eclipse. Cutscenes before every chapter, plus an ending where four beams light the crystal and the Sunwell fills. |
| Replay value | Stars by par time, best score per chapter and chapter unlocking (saved in the browser). |
