function initFireflies(count, width, height) {
  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    phase: Math.random(),
    flashIntensity: 0,
    vx: 0,
    vy: 0,
  }));
}

// Mutates fireflies in place. dt = milliseconds since last frame.
function tick(fireflies, params, dt, width, height) {
  const { period, coupling, flashRadius } = params;
  const { speed, damping } = params;
  const dPhase = dt / period;

  // Smoothed Brownian motion: random force + friction damping (Ornstein-Uhlenbeck)
  for (const f of fireflies) {
    const dtSec = dt / 1000;
    f.vx += (Math.random() - 0.5) * speed * dtSec - f.vx * damping * dtSec;
    f.vy += (Math.random() - 0.5) * speed * dtSec - f.vy * damping * dtSec;
    f.x = ((f.x + f.vx * dtSec) % width + width) % width;
    f.y = ((f.y + f.vy * dtSec) % height + height) % height;
  }

  // Advance all phases
  for (const f of fireflies) {
    f.phase += dPhase;
  }

  // Collect all fireflies whose phase crossed 1 this tick
  const toFire = new Set();
  for (let i = 0; i < fireflies.length; i++) {
    if (fireflies[i].phase >= 1) toFire.add(i);
  }

  // Cascade: each firing firefly nudges neighbors; nudged neighbors may also fire
  const fired = new Set();
  while (toFire.size > 0) {
    const batch = [...toFire];
    toFire.clear();
    for (const i of batch) {
      if (fired.has(i)) continue;
      fired.add(i);
      fireflies[i].phase = 0;
      fireflies[i].flashIntensity = 1.0;
      const r2 = flashRadius * flashRadius;
      for (let j = 0; j < fireflies.length; j++) {
        if (fired.has(j)) continue;
        const dx = fireflies[j].x - fireflies[i].x;
        const dy = fireflies[j].y - fireflies[i].y;
        if (dx * dx + dy * dy <= r2) {
          fireflies[j].phase += coupling;
          if (fireflies[j].phase >= 1 && !toFire.has(j)) toFire.add(j);
        }
      }
    }
  }

  // Decay flash — Math.pow(0.001, dt/300) reaches ~0 after ~300ms
  const decayFactor = Math.pow(0.001, dt / 300);
  for (const f of fireflies) {
    if (f.flashIntensity > 0) {
      f.flashIntensity *= decayFactor;
      if (f.flashIntensity < 0.001) f.flashIntensity = 0;
    }
  }
}

function render(ctx, width, height, fireflies) {
  ctx.fillStyle = "#0a0e1a";
  ctx.fillRect(0, 0, width, height);

  for (const f of fireflies) {
    // chargeGlow ramps 0→1 during the final 30% of each cycle
    const chargeGlow = Math.max(0, (f.phase - 0.7) / 0.3);
    const flash = f.flashIntensity;

    if (flash > 0.001) {
      ctx.shadowColor = `rgba(255, 250, 180, ${flash})`;
      ctx.shadowBlur = 10 + flash * 30;
      ctx.fillStyle = `rgba(255, 255, 200, ${0.4 + flash * 0.6})`;
    } else {
      ctx.shadowColor = `rgba(80, 200, 80, ${0.15 + chargeGlow * 0.5})`;
      ctx.shadowBlur = 6 + chargeGlow * 10;
      ctx.fillStyle = `rgba(74, 124, 89, ${0.5 + chargeGlow * 0.4})`;
    }

    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
}

const FirefliesHook = {
  mounted() {
    const canvas = this.el;
    const ctx = canvas.getContext("2d");

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      if (this._fireflies) {
        this._fireflies = initFireflies(this._params.population, canvas.width, canvas.height);
      }
    };
    resize();
    this._onResize = resize;
    window.addEventListener("resize", resize);

    this._params = {
      population: parseInt(canvas.dataset.population, 10),
      period:     parseInt(canvas.dataset.period, 10),
      coupling:   parseInt(canvas.dataset.coupling, 10) / 100,
      flashRadius: parseInt(canvas.dataset.flashRadius, 10),
      speed:      parseInt(canvas.dataset.speed, 10),
      damping:    parseInt(canvas.dataset.damping, 10) / 10,
    };

    this._fireflies = initFireflies(
      this._params.population,
      canvas.width,
      canvas.height
    );

    let lastTime = null;

    const loop = (timestamp) => {
      const dt = lastTime === null ? 16 : Math.min(timestamp - lastTime, 50);
      lastTime = timestamp;
      tick(this._fireflies, this._params, dt, canvas.width, canvas.height);
      render(ctx, canvas.width, canvas.height, this._fireflies);
      this._rafId = requestAnimationFrame(loop);
    };
    this._rafId = requestAnimationFrame(loop);

    this._ctx = ctx;

    // Force-fire all fireflies within flashRadius of the click point
    canvas.addEventListener("mousedown", (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const r2 = this._params.flashRadius ** 2;
      for (const f of this._fireflies) {
        if ((f.x - mx) ** 2 + (f.y - my) ** 2 <= r2) {
          f.phase = 1;
        }
      }
    });

    // Update params live; re-initialize fireflies only if population changed
    this.handleEvent("update-params", ({ population, period, coupling, flashRadius, speed, damping }) => {
      const prevPopulation = this._params.population;
      this._params = { population, period, coupling, flashRadius, speed, damping };
      if (population !== prevPopulation) {
        this._fireflies = initFireflies(population, canvas.width, canvas.height);
      }
    });

    // Re-randomize all firefly positions and phases
    this.handleEvent("reset", () => {
      this._fireflies = initFireflies(
        this._params.population,
        canvas.width,
        canvas.height
      );
    });
  },

  destroyed() {
    window.removeEventListener("resize", this._onResize);
    if (this._rafId) cancelAnimationFrame(this._rafId);
  },
};

export default FirefliesHook;
