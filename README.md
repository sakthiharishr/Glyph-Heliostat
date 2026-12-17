# Glyph Heliostat: Story Edition

A simpler, story-driven remake of Glyph Heliostat. It's a single file: open `index.html` in any browser, with no build step or server.

## Story
For a hundred years, the Heart Crystal of the Sun Temple of Kesh has filled the oasis well. Now it's going dark, and an eclipse is coming. Apprentice **Tara** has one day, from dawn to dusk, to wake the glyph stones with sunlight, while her grandfather **Sefu**, the old keeper, guides her. Five chapters plus an epilogue, each with a cutscene (title card, narration, dialogue with animated portraits).

## How to play
1. Click a mirror (or press 1–3).
2. Click where the light should go (or drag). The mirror bends the sunlight for you.
3. Hold a beam on a glyph until its ring fills and it wakes.
4. Wake every glyph before the sun sets.

## Chapters
| # | Chapter | Mirrors | Glyphs | New idea | Tools | Par (3★) |
|---|---|---|---|---|---|---|
| 1 | Dawn · First Light | 2 | 2 still | Aim the light | – | 15 s |
| 2 | Morning · Wandering Glyphs | 2 | 3 moving | Follow moving targets | Sun-Lock ×1 | 25 s |
| 3 | Noon · The Hungry Stones | 3 | 3 moving | Charge fades in the dark | Sun-Lock ×1 | 30 s |
| 4 | Afternoon · The Haboob | 3 | 4 moving | Sand gusts shove mirrors | Sun-Lock ×1, Sky Ward ×1 | 40 s |
| 5 | Dusk · The Eclipse | 3 | 4 faster | Clouds block the sun, double gusts, eclipse timer | Sun-Lock ×1, Sky Ward ×2 | 50 s |

## Controls
- Mouse / touch: click or tap a mirror, then click or drag to aim
- `1`–`3` / `Tab` select a mirror, `←` `→` (or `A` `D`) turn its beam, `Shift` for bigger steps
- `Q` Sun-Lock (the mirror follows a glyph for 8 s), `E` Sky Ward (no gusts or clouds for 8 s)
- `Enter` / `Space` continue, `S` skip the cutscene, `R` restart, `Esc` / `P` pause, `L` chapters, `M` mute audio
- Menu navigation: `1`–`5`, `←` `→`, `Home` / `End`, and `Enter`
- Accessibility: respects `prefers-reduced-motion` and provides `aria-live` status updates

## Tuning
All chapters are in the `LEVELS` array and all dialogue in `STORY` / `ENDING`, both at the top of the script. `RATE` is how fast a beam charges a glyph (percent per second).

Fonts come from Google Fonts (Cinzel, Barlow). Offline, it falls back to system fonts.
