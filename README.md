# Glyph Heliostat

**Glyph Heliostat** is a solar-reflection puzzle and balance game set inside an ancient sandstone sanctuary. As the desert sun moves from dawn to dusk, you aim carved mirror heliostats to reflect sunlight onto moving solar collectors—while later contending with shifting desert winds and stabilizing a fragile crystal balanced on a tilting beam.

## Objective

Keep all moving solar collectors illuminated throughout the simulated desert day (`06:00` to `18:00`) by continually adjusting the angles of your heliostat mirrors as both the sun and collectors move. In the second stage, you must also counteract eroding desert wind gusts and keep the fragile crystal centered within its safe zone on a tilting stone beam.

## Technology Used

- **HTML5** — Semantic viewport shell, HUD layout, overlay menus, and `<canvas>` surface (`index.html`).
- **CSS3** — Responsive flexbox layout, desert/sandstone theme styling, telemetry pills, and modal states (`styles/main.css`).
- **Vanilla JavaScript (ES6+)** — Classic deferred browser modules under `window.GlyphHeliostat` with delta-time simulation loops, ray reflection math, circle-ray intersection tests, crystal balancing physics, wind disturbance cycles, and cached HUD/canvas updates (`src/*.js`).
- **HTML5 Canvas 2D API** — Single-screen dynamic scene rendering with offscreen static stonework caching, perspective court architecture, solar rays, particle winds, and interactive gizmos (`src/renderer.js`).
- **Zero external dependencies** — No frameworks, engines, bundlers, or external media files required.

## Running the Game

No build step or package installation is needed.

1. **Direct Browser Launch (Recommended):**
   - Double-click `index.html` (or open it via **File → Open File** in Chrome, Edge, Firefox, or Safari).
   - Because all scripts load cleanly with `defer` and no network requests are made, the game runs natively over `file://`.
2. **Optional Static HTTP Server:**
   - Serve the repository root with any static server (for example `python -m http.server` or VS Code Live Server) and visit `http://localhost:8000/`.

## Controls

### Mouse / Pointer Controls

| Action | Effect |
| :--- | :--- |
| **Hover over Mirror** | Highlights the heliostat plinth and mirror assembly |
| **Click Mirror** | Selects that heliostat (`H1`, `H2`, or `H3`) |
| **Click & Drag Mirror** | Smoothly rotates the dragged heliostat angle |
| **Click & Drag Tilting Beam** *(Level 2)* | Tilts the balance beam to keep the fragile crystal centered |
| **HUD Buttons (`L1`, `L2`, `Pause`, `Restart`)** | Switch levels, pause/resume gameplay, or restart immediately |

### Keyboard Controls

| Key | Effect |
| :--- | :--- |
| **`A` / `←`** | Rotate the selected mirror counter-clockwise |
| **`D` / `→`** | Rotate the selected mirror clockwise |
| **`1` / `2` / `3`** | Directly select heliostat `H1`, `H2`, or `H3` (when present) |
| **`Tab`** | Cycle selection through available heliostats |
| **`Q` / `E`** *(Level 2)* | Tilt the crystal balance beam left (`Q`) or right (`E`) |
| **`P` / `Esc`** | Pause or resume the active level |
| **`R`** | Restart the current level immediately |
| **`Space` / `Enter`** | Start, proceed, or retry from menu/outcome screens |

## Levels, Win Conditions, and Lose Conditions

### Level 1 — Dawn Sanctuary
- **Setup:** Introductory **two-mirror (`H1`, `H2`)**, **two-collector (`C1`, `C2`)** court with no active wind disturbances (`Wind: Calm`, `Day Length: 60s`).
- **Win Condition:** Maintain sufficient collector illumination (`≥ 75%` overall progress and `≥ 60%` minimum per collector) by the end of the simulated day (`18:00`), or fill all collector meters to `100%` early. Completing Level 1 unlocks **Proceed to Level 2**.
- **Lose Condition:** Leaving **all collectors unlit** past the `6s` startup grace period for `22` consecutive unlit seconds (`Tolerance` drops to `0%`), or reaching dusk (`18:00`) below the required illumination threshold.

### Level 2 — Shattered Obelisk Court
- **Setup:** Advanced **three-mirror (`H1`, `H2`, `H3`)**, **three-collector (`C1`, `C2`, `C3`)** monolith network (`Day Length: 70s`) featuring two added challenges:
  - **Dynamic Desert Winds:** Eastward and westward gusts up to `24 kt` occur at changing intervals, nudging mirror alignment and applying torque to the central tilting beam.
  - **Fragile Crystal Balance:** A fragile crystal sits on a stone fulcrum beam beneath the court. Gravity, beam tilt, wind torque, and mirror/disturbance impulses shift the crystal toward either edge.
- **Win Condition:** Keep all three moving collectors illuminated (`≥ 75%` overall and `≥ 60%` minimum per collector across the `70s` day, or reach `100%` early) **while keeping the fragile crystal intact inside the safe zone**.
- **Lose Condition:** The crystal slides outside the safe balancing zone on the tilting beam and **shatters**, or collector illumination drops below tolerance / misses the end-of-day requirement.

## Project Structure

```text
Glyph Heliostat/
├── index.html          # Main HTML5 entry point, HUD bar, overlays, and canvas
├── README.md           # Documentation, controls, and level mechanics
├── LICENSE             # Project license
├── styles/
│   └── main.css        # Desert sandstone UI styling and responsive layout
└── src/
    ├── main.js         # Application bootstrap and module verification
    ├── levels.js       # Level 1 & Level 2 environment, daylight, wind, and entity configs
    ├── game.js         # Core loop, GameState transitions, HUD caching, daylight progression
    ├── renderer.js     # HTML5 Canvas rendering, offscreen static cache, VFX & overlays
    ├── input.js        # Keyboard & pointer hover/drag handling
    ├── heliostat.js    # Mirror selection, rotation clamping, law of reflection rays
    ├── collectors.js   # Moving collector paths, ray intersection, illumination tracking
    ├── crystals.js     # Level 2 tilting beam physics & fragile crystal stability
    └── wind.js         # Dynamic wind intervals, particle streaks, and system perturbations
```
