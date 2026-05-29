# Firefly Movement v2: OU Angular Velocity + Behavioral States

## Problem

Current movement adds white noise directly to `angle` each frame. This produces abrupt direction changes (zig-zag) rather than smooth arcs. Speed is constant across all fireflies, removing any sense of organic life. There are no qualitative behavioral states — every firefly moves identically at all times.

## Design

### New per-firefly fields

Added to `initFireflies`:

| Field | Initial value | Purpose |
|---|---|---|
| `dAngle` | `0` | Angular velocity (rad/s) |
| `dPitch` | `0` | Pitch angular velocity (rad/s) |
| `spd` | `0` | Individual current speed (ramps up on spawn) |
| `hoverMs` | `0` | Hover countdown in ms; `0` means cruising |

### Smooth turning (OU on angular velocity)

Noise is applied to `dAngle` rather than directly to `angle`. A damping term pulls `dAngle` back toward zero, so straight-line flight is the attractor between perturbations:

```
dAngle += (random - 0.5) * turnRate * dtSec  -  dAngle * ANG_DAMP * dtSec
angle  += dAngle * dtSec
```

Same for pitch (`dPitch`), with pitch noise scaled to 30% of azimuth noise and the existing horizontal restoring force (`pitch * 2.0`) applied as before.

`ANG_DAMP = 4.0` (hardcoded). This value gives roughly one full smooth arc per second at mid-range `turnRate`.

### Per-firefly speed variation

Each firefly has its own `spd` that relaxes toward a state-dependent target with rate `SPD_RELAX = 3.0`:

```
targetSpd = (hoverMs > 0) ? speed * 0.05 : speed
spd      += (targetSpd - spd) * SPD_RELAX * dtSec
```

`speed` param becomes "cruise speed target". Fireflies that have just spawned ramp up from 0 naturally.

During hover the 10× speed reduction makes fireflies drift almost in place. The OU angular noise is also scaled down to 10% during hover, so they barely turn.

### Hover state

Fireflies enter hover whenever they fire (phase resets to 0). Hover duration is random in `[600, 2400]` ms. The countdown is decremented each tick; at 0 the firefly returns to cruise.

Trigger sites — both sync models:
- **Pulse**: when `fireflies[i].flashIntensity = 1.0` is set during the cascade
- **Kuramoto**: when `phase >= 1` wraps and `flashIntensity = 1.0` is set

### Parameter changes

| Param | Before | After |
|---|---|---|
| `speed` | cruise speed (shared, constant) | cruise speed target (shared); each firefly has its own `spd` |
| `turnRate` | direct angle noise scale | angular velocity noise scale (same slider range, same feel) |
| `damping` | removed in prior session | not reintroduced |

No new sliders. `ANG_DAMP`, `SPD_RELAX`, and hover duration range are hardcoded constants.

## Implementation scope

Changes confined to `assets/js/hooks/fireflies_hook.js`:

1. `initFireflies` — add `dAngle`, `dPitch`, `spd`, `hoverMs` fields
2. `tick` — replace direct angle/pitch noise with OU on `dAngle`/`dPitch`; replace `speed` with per-firefly `fi.spd`; decrement `hoverMs`
3. Flash-trigger sites (pulse cascade + Kuramoto wrap) — set `hoverMs`

No Elixir, CSS, or template changes required.
