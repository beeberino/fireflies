# Fireflies

An interactive simulation of **spontaneous synchronization** — how a swarm of
fireflies with no leader, no clock and no global signal converges on a common
flash rate using only what each one can see of its neighbours.

Phoenix LiveView drives the controls; the integrator and renderer run on an
HTML canvas via a JS hook. Every parameter is live, so the interesting thing
about the system — that synchrony has a *threshold*, and below it the swarm
never locks — is something you find by hand rather than read about.

## The models

Three coupling rules, switchable while running:

| Model | What it does |
|---|---|
| **Pulse** (default) | [Mirollo–Strogatz](https://epubs.siam.org/doi/10.1137/0150098) integrate-and-fire. Each firefly's phase climbs to threshold, flashes, and resets; a flash nudges every neighbour's phase forward by the coupling strength. This is the classic proof that pulse-coupled oscillators synchronise for almost all initial conditions. |
| **Kuramoto** | Continuous phase coupling — each oscillator's frequency is pulled toward the mean phase of its neighbours rather than kicked discretely. Same destination, visibly different route. |
| **Firefly Algorithm** | Yang's metaheuristic, where attraction falls off as `β₀·e^(−γr²)`. `β₀` (attractiveness) and `γ` (light absorption) are exposed as sliders — the optimisation view of the same biology. |

Neighbours are selected either by **flash radius** or by **k-nearest**, which
changes the topology the coupling runs over and, with it, whether the swarm
locks globally or fragments into stable local clusters.

## Movement

Fireflies that sit still make the coupling static, so they fly. Motion is an
**Ornstein–Uhlenbeck process on angular velocity** rather than white noise on
heading:

```
dAngle += (random − 0.5) · turnRate · dt  −  dAngle · ANG_DAMP · dt
```

Noise perturbs the *rate of turn* and damping pulls it back toward zero, so
straight flight is the attractor between perturbations and the paths read as
smooth arcs instead of zig-zag. Fireflies also ramp up from a standing start
and drop into brief hover states, and the world wraps toroidally.

Rendering is a perspective projection over a 1200px depth range, so the swarm
has actual volume — which matters, because 3D neighbourhoods are sparser than
2D ones and the swarm synchronises differently as a result.

## Controls

`population` · `period` · `coupling` · `flash radius` · `speed` · `turn rate` ·
`sync model` · `neighbor mode` · `k` · `β₀` · `γ`

Click the canvas to flash a firefly by hand and watch the perturbation spread.

## Running it

```bash
mix setup
mix phx.server      # → localhost:4000
```

No database. `CLAUDE_API_KEY` and friends are not required — there is no
backend state at all; the simulation lives entirely in the browser and
LiveView only ships parameters to it.
