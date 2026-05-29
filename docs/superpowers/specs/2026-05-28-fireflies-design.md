# Fireflies Synchronization Simulator — Design Spec

**Date:** 2026-05-28  
**Status:** Approved

---

## Context

This is a Phoenix + LiveView application that simulates the biological phenomenon of firefly synchronization, where individual fireflies with independent flash cycles gradually synchronize into coherent group pulses. The goal is both educational (demonstrate the Mirollo-Strogatz pulse-coupled oscillator model) and aesthetic (a satisfying, watchable visual experience).

---

## Architecture

A Phoenix app scaffolded with `mix phx.new fireflies --no-ecto` (no database). Single route: `GET /` → `FirefliesLive`.

**Layer split:**
- **`FirefliesLive`** (server) — owns the controls form state, handles slider change events, pushes parameter updates to the JS hook via `push_event/3`
- **`FirefliesHook`** (client JS) — owns the canvas element, all firefly state, the `requestAnimationFrame` simulation loop, and canvas click handling

**Data flow:**
1. LiveView renders the page with initial parameter defaults
2. JS hook mounts, reads initial params from DOM data attributes, initializes firefly positions and random phases
3. User adjusts a slider → LiveView `handle_event("update-params", ...)` → `push_event(socket, "update-params", params)` → hook's `handleEvent("update-params", ...)` applies new params
4. User clicks canvas → hook fires all fireflies within click radius directly, no LiveView involvement
5. `requestAnimationFrame` loop: advance phases → detect fires → cascade → render

---

## Simulation Model (Mirollo-Strogatz)

Each firefly holds:
- `x`, `y` — fixed random position on canvas
- `φ` (phase) — `[0, 1]`, advances by `dt / T` per frame
- `flashIntensity` — `[0, 1]`, decays exponentially after firing

**Tick logic (per frame):**
1. Compute `dt` = milliseconds since last frame
2. For each firefly, advance `φ += dt / T`
3. Collect all fireflies where `φ >= 1` as "fired" set
4. For each fired firefly: reset `φ = 0`, set `flashIntensity = 1.0`
5. For each fired firefly, find all neighbors within `flashRadius` pixels; nudge their `φ += ε`; if any nudged neighbor crosses 1, add to fired set (cascade — process iteratively until no new fires)
6. Decay all `flashIntensity` values: `flashIntensity *= decayFactor` (tuned so flash lasts ~300ms)

**Tunable parameters:**

| Parameter | Range | Default | Effect |
|-----------|-------|---------|--------|
| Population | 20–300 | 80 | Number of fireflies; changing resets positions |
| Cycle period T | 500ms–4000ms | 1500ms | Natural flash rate |
| Coupling ε | 0–0.3 | 0.05 | How much a flash nudges neighbors' phase |
| Flash radius | 30–300px | 120px | Neighbor detection distance |

Changing population resets the simulation. Changing T, ε, or flash radius applies live.

---

## Rendering

**Canvas:** Full-viewport `<canvas>` with background color `#0a0e1a`.

**Per firefly (each frame):**
1. Clear canvas with dark fill
2. For each firefly, compute visual state:
   - `chargeGlow` = soft dim glow that brightens as `φ → 1` (muted green `#4a7c59`, `shadowBlur` 6–14)
   - `flashGlow` = bright burst when `flashIntensity > 0` (yellow-white `#fffacd`, `shadowBlur` up to 40)
   - Final color and blur = lerp between charge and flash states based on `flashIntensity`
3. Draw filled circle (radius ~3px) with `shadowBlur` / `shadowColor` set for glow

**Controls overlay:** Semi-transparent dark panel (`rgba(0,0,0,0.6)`) positioned bottom-left. Contains:
- Four labeled range inputs (population, period, coupling, radius)
- Current value displayed next to each label
- "Reset" button that re-randomizes positions and phases

**Canvas click:** On `mousedown`, treat the click point as a manual flash origin — nudge all fireflies within `flashRadius` to `φ = 1` (force immediate fire).

---

## File Structure

```
fireflies/
├── lib/
│   └── fireflies_web/
│       ├── live/
│       │   └── fireflies_live.ex        # LiveView: controls state, param push
│       └── components/
│           └── layouts/
│               └── root.html.heex       # Minimal layout (no nav chrome)
├── assets/
│   └── js/
│       ├── app.js                       # Hook registration
│       └── hooks/
│           └── fireflies_hook.js        # Simulation loop, canvas rendering
└── docs/superpowers/specs/
    └── 2026-05-28-fireflies-design.md
```

---

## Verification

1. `mix phx.server` — page loads at `localhost:4000`, canvas visible
2. Fireflies appear as dim glowing dots scattered on dark canvas
3. Over 10–30 seconds with defaults, fireflies gradually synchronize into a coherent pulse
4. Adjusting coupling ε upward speeds up sync; setting to 0 means they never sync
5. Clicking canvas causes a visible cascade flash from the click point
6. Changing population slider resets and repopulates the canvas
7. No network requests after page load (confirm in devtools Network tab — only WS for LiveView controls)
