const DEPTH = 1200;  // world depth range (px equivalent)
const FOCAL = 300;   // perspective focal length

function initFireflies(count, width, height) {
  return Array.from({ length: count }, () => ({
    x:     Math.random() * width,
    y:     Math.random() * height,
    wz:    Math.random() * DEPTH,                  // world z: 0=nearest, DEPTH=farthest
    phase: Math.random(),
    flashIntensity: 0,
    angle: Math.random() * Math.PI * 2,            // azimuth (x-y heading)
    pitch: (Math.random() - 0.5) * 0.4,            // elevation (z tilt)
  }));
}

function getNeighbors(i, fireflies, params) {
  if (params.neighborMode === 'knn') {
    return fireflies
      .map((f, j) => {
        if (j === i) return null;
        const dx = f.x - fireflies[i].x;
        const dy = f.y - fireflies[i].y;
        const dz = f.wz - fireflies[i].wz;
        return { j, d2: dx * dx + dy * dy + dz * dz };
      })
      .filter(Boolean)
      .sort((a, b) => a.d2 - b.d2)
      .slice(0, params.knnK)
      .map(d => d.j);
  }
  // radius: use 2D screen distance so the slider stays intuitive
  const r2 = params.flashRadius * params.flashRadius;
  const result = [];
  for (let j = 0; j < fireflies.length; j++) {
    if (j === i) continue;
    const dx = fireflies[j].x - fireflies[i].x;
    const dy = fireflies[j].y - fireflies[i].y;
    if (dx * dx + dy * dy <= r2) result.push(j);
  }
  return result;
}

// Mutates fireflies in place. dt = milliseconds since last frame.
function tick(fireflies, params, dt, width, height) {
  const { period, coupling, speed, turnRate, beta, absorption, syncModel } = params;
  const dtSec = dt / 1000;
  const dPhase = dt / period;
  const n = fireflies.length;

  const flashing = [];
  for (let j = 0; j < n; j++) {
    if (fireflies[j].flashIntensity > 0) flashing.push(j);
  }

  for (let i = 0; i < n; i++) {
    const fi = fireflies[i];

    // Azimuth + pitch drift. Pitch is gently restored toward horizontal
    // so fireflies fly in sweeping arcs rather than diving straight through.
    fi.angle += (Math.random() - 0.5) * turnRate * dtSec;
    fi.pitch += (Math.random() - 0.5) * turnRate * 0.3 * dtSec;
    fi.pitch -= fi.pitch * 2.0 * dtSec;  // restoring force toward pitch=0

    // 3D velocity from spherical heading
    const cosP = Math.cos(fi.pitch);
    let vx = cosP * Math.cos(fi.angle) * speed;
    let vy = cosP * Math.sin(fi.angle) * speed;
    let vz = Math.sin(fi.pitch) * speed;

    // FA flash-attraction in 3D: flashes bend trajectories across all three axes
    for (const j of flashing) {
      if (j === i) continue;
      const dx = fireflies[j].x  - fi.x;
      const dy = fireflies[j].y  - fi.y;
      const dz = fireflies[j].wz - fi.wz;
      const r2 = dx * dx + dy * dy + dz * dz;
      const attract = beta * Math.exp(-absorption * r2) * fireflies[j].flashIntensity;
      vx += attract * dx;
      vy += attract * dy;
      vz += attract * dz;
    }

    // Update x/y with toroidal wrap
    fi.x = ((fi.x + vx * dtSec) % width  + width)  % width;
    fi.y = ((fi.y + vy * dtSec) % height + height) % height;

    // Update z with elastic bounce at near/far planes
    fi.wz += vz * dtSec;
    if (fi.wz > DEPTH) { fi.wz = DEPTH; fi.pitch = -Math.abs(fi.pitch); }
    if (fi.wz < 0)     { fi.wz = 0;     fi.pitch =  Math.abs(fi.pitch); }
  }

  if (syncModel === 'kuramoto') {
    const updates = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const neighbors = getNeighbors(i, fireflies, params);
      if (!neighbors.length) continue;
      const sum = neighbors.reduce((acc, j) =>
        acc + Math.sin(2 * Math.PI * (fireflies[j].phase - fireflies[i].phase)), 0);
      updates[i] = coupling * sum / neighbors.length;
    }
    for (let i = 0; i < n; i++) {
      fireflies[i].phase += dPhase + updates[i];
      if (fireflies[i].phase >= 1) { fireflies[i].phase -= 1; fireflies[i].flashIntensity = 1.0; }
      if (fireflies[i].phase <  0)   fireflies[i].phase += 1;
    }
  } else {
    const toFire = new Set();
    for (let i = 0; i < n; i++) {
      fireflies[i].phase += dPhase;
      if (fireflies[i].phase >= 1) toFire.add(i);
    }
    const fired = new Set();
    while (toFire.size > 0) {
      const batch = [...toFire];
      toFire.clear();
      for (const i of batch) {
        fired.add(i);
        fireflies[i].phase = 0;
        fireflies[i].flashIntensity = 1.0;
        for (const j of getNeighbors(i, fireflies, params)) {
          if (fired.has(j)) continue;
          fireflies[j].phase += coupling;
          if (fireflies[j].phase >= 1 && !toFire.has(j)) toFire.add(j);
        }
      }
    }
  }

  const decayFactor = Math.pow(0.001, dt / 300);
  for (const f of fireflies) {
    if (f.flashIntensity > 0) {
      f.flashIntensity *= decayFactor;
      if (f.flashIntensity < 0.001) f.flashIntensity = 0;
    }
  }
}

// s = perspective size scale; wings indicate heading direction.
function drawFirefly(ctx, sx, sy, angle, s, chargeGlow, flash, opacity) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle - Math.PI / 2);
  ctx.globalAlpha = opacity;

  // Tiny wing stubs — only visible up close
  if (s > 0.5) {
    const wingAlpha = Math.min(1, (s - 0.5) / 0.7) * 0.28;
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(150, 200, 160, ${wingAlpha})`;
    ctx.beginPath();
    ctx.ellipse(-3 * s, 0, 1.8 * s, 0.9 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse( 3 * s, 0, 1.8 * s, 0.9 * s,  0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark round body
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(10, 24, 14, 0.9)';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8 * s, 0, Math.PI * 2);
  ctx.fill();

  // Bioluminescent glow from the body
  if (flash > 0.001) {
    ctx.shadowColor = `rgba(255, 252, 140, ${flash})`;
    ctx.shadowBlur  = (8 + flash * 26) * s;
    ctx.fillStyle   = `rgba(255, 255, 170, ${0.75 + flash * 0.25})`;
  } else {
    ctx.shadowColor = `rgba(70, 210, 80, ${0.1 + chargeGlow * 0.5})`;
    ctx.shadowBlur  = (2 + chargeGlow * 9) * s;
    ctx.fillStyle   = `rgba(55, 140, 60, ${0.25 + chargeGlow * 0.65})`;
  }
  ctx.beginPath();
  ctx.arc(0, 0, 2 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render(ctx, width, height, fireflies) {
  ctx.fillStyle = '#0a0e1a';
  ctx.fillRect(0, 0, width, height);

  const cx = width  / 2;
  const cy = height / 2;

  // Painter's algorithm: draw farthest first
  const sorted = fireflies.slice().sort((a, b) => b.wz - a.wz);

  for (const f of sorted) {
    const scale   = FOCAL / (FOCAL + f.wz);            // perspective scale
    const sx      = cx + (f.x - cx) * scale;           // projected screen x
    const sy      = cy + (f.y - cy) * scale;           // projected screen y
    const s       = scale * 2.0;                        // sprite size (2× base at wz=0)
    const opacity = 0.15 + (1 - f.wz / DEPTH) * 0.85; // near=1.0, far=0.15

    const chargeGlow = Math.max(0, (f.phase - 0.7) / 0.3);
    drawFirefly(ctx, sx, sy, f.angle, s, chargeGlow, f.flashIntensity, opacity);
  }

  ctx.shadowBlur  = 0;
  ctx.shadowColor = 'transparent';
  ctx.globalAlpha = 1;
}

const FirefliesHook = {
  mounted() {
    const canvas = this.el;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
      if (this._fireflies) {
        this._fireflies = initFireflies(this._params.population, canvas.width, canvas.height);
      }
    };
    resize();
    this._onResize = resize;
    window.addEventListener('resize', resize);

    this._params = {
      population:   parseInt(canvas.dataset.population, 10),
      period:       parseInt(canvas.dataset.period, 10),
      coupling:     parseInt(canvas.dataset.coupling, 10) / 100,
      flashRadius:  parseInt(canvas.dataset.flashRadius, 10),
      speed:        parseInt(canvas.dataset.speed, 10),
      turnRate:     parseInt(canvas.dataset.turnRate, 10) / 10 || 2,
      syncModel:    canvas.dataset.syncModel    || 'pulse',
      neighborMode: canvas.dataset.neighborMode || 'radius',
      knnK:         parseInt(canvas.dataset.knnK, 10) || 7,
      beta:         parseInt(canvas.dataset.beta, 10) / 10 || 2,
      absorption:   parseInt(canvas.dataset.absorption, 10) / 100000 || 1e-4,
    };

    this._fireflies = initFireflies(this._params.population, canvas.width, canvas.height);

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

    // Force-fire fireflies within flashRadius of click (2D screen distance)
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const r2 = this._params.flashRadius ** 2;
      for (const f of this._fireflies) {
        // Use projected screen position for click detection
        const scale = FOCAL / (FOCAL + f.wz);
        const cx = canvas.width / 2, cy = canvas.height / 2;
        const sx = cx + (f.x - cx) * scale;
        const sy = cy + (f.y - cy) * scale;
        if ((sx - mx) ** 2 + (sy - my) ** 2 <= r2) f.phase = 1;
      }
    });

    this.handleEvent('update-params', (p) => {
      const prevPopulation = this._params.population;
      Object.assign(this._params, p);
      if (p.population !== prevPopulation) {
        this._fireflies = initFireflies(p.population, canvas.width, canvas.height);
      }
    });

    this.handleEvent('reset', () => {
      this._fireflies = initFireflies(this._params.population, canvas.width, canvas.height);
    });
  },

  destroyed() {
    window.removeEventListener('resize', this._onResize);
    if (this._rafId) cancelAnimationFrame(this._rafId);
  },
};

export default FirefliesHook;
