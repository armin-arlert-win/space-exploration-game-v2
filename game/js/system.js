// system.js — procedural generation of the Veyra star system.
// One clear job: build the star, planets, moons, sites and anomalies
// from a fixed seed so every run (and every screenshot) is identical.
'use strict';

(function () {
  // mulberry32: small deterministic PRNG, seeded per run.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function nextRandom() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Pick one item from an array with the seeded RNG.
  function pick(rng, items) {
    return items[Math.floor(rng() * items.length)];
  }

  // Planet palettes: each world gets its own look so planets read as places.
  var PLANET_STYLES = [
    { name: 'Thessa', color: '#c98f4e', dark: '#7a4f22', atmo: '#e8b878', ring: false, kind: 'desert world' },
    { name: 'Mirell', color: '#4e9ec9', dark: '#1f5578', atmo: '#8ec8e8', ring: false, kind: 'ocean world' },
    { name: 'Kavor', color: '#d8c27a', dark: '#8a7433', atmo: '#efe0a0', ring: true, kind: 'ringed giant' },
    { name: 'Drenna', color: '#8a6fb8', dark: '#4a3570', atmo: '#b89ae0', ring: false, kind: 'storm world' },
    { name: 'Solm', color: '#c9c9c9', dark: '#6e6e6e', atmo: '#e8e8e8', ring: false, kind: 'ice world' },
    { name: 'Veyra Reach', color: '#b85e4e', dark: '#6e2a20', atmo: '#e08a78', ring: true, kind: 'far giant' },
  ];

  var DEPOSIT_TYPES = ['ore', 'ice', 'xenocrystal'];
  var ANOMALY_NAMES = [
    'Derelict beacon', 'Whisper signal', 'Frozen archive', 'Singing crystal',
    'Old survey drone', 'Gravity ripple', 'Buried vault',
  ];

  // Build one deposit site on a body: a resource node worth flying to.
  function makeDeposit(rng, body, index, richness) {
    var type = pick(rng, DEPOSIT_TYPES);
    if (type === 'xenocrystal' && rng() < 0.55) type = 'ore';
    var angle = rng() * Math.PI * 2;
    var dist = body.radius + 26 + rng() * 60;
    return {
      id: body.name + '-' + (index + 1),
      body: body.name,
      type: type,
      x: body.x + Math.cos(angle) * dist,
      y: body.y + Math.sin(angle) * dist,
      amount: Math.round((14 + rng() * 22) * richness),
      scanned: false,
      mined: 0,
    };
  }

  // Build one anomaly: a mystery that changes the next move when scanned.
  function makeAnomaly(rng, body, index) {
    var angle = rng() * Math.PI * 2;
    var dist = body.radius + 90 + rng() * 120;
    return {
      id: body.name + '-anomaly-' + (index + 1),
      body: body.name,
      label: pick(rng, ANOMALY_NAMES),
      x: body.x + Math.cos(angle) * dist,
      y: body.y + Math.sin(angle) * dist,
      scanned: false,
      reward: pick(rng, ['thruster', 'scanner', 'cache', 'beacon']),
    };
  }

  // Generate the whole Veyra system from a seed.
  function generateSystem(seed) {
    var rng = mulberry32(seed);
    var system = {
      seed: seed,
      star: { x: 0, y: 0, radius: 150, name: 'Veyra', color: '#ffd27a' },
      bodies: [],
      sites: [],
      anomalies: [],
      station: null,
    };
    var orbit = 620;
    // Orbits widen outward so the map rewards going further: the far
    // giants hold the richest deposits and the rarest anomalies.
    PLANET_STYLES.forEach(function (style, i) {
      var angle = rng() * Math.PI * 2;
      // Outer planets are richer but cost more fuel and time to reach.
      var richness = 1 + i * 0.45;
      var body = {
        name: style.name,
        kind: style.kind,
        color: style.color,
        dark: style.dark,
        atmo: style.atmo,
        ring: style.ring,
        radius: 46 + Math.floor(rng() * 34) + (i === 2 || i === 5 ? 26 : 0),
        orbitRadius: orbit,
        angle: angle,
        x: Math.cos(angle) * orbit,
        y: Math.sin(angle) * orbit,
        orbitSpeed: 0.008 / Math.sqrt(orbit / 600),
      };
      system.bodies.push(body);
      var deposits = 2 + (rng() < 0.5 ? 1 : 0);
      for (var d = 0; d < deposits; d++) {
        system.sites.push(makeDeposit(rng, body, d, richness));
      }
      if (rng() < 0.75) system.anomalies.push(makeAnomaly(rng, body, 0));
      if (i === 4 && rng() < 0.8) system.anomalies.push(makeAnomaly(rng, body, 1));
      orbit += 560 + Math.floor(rng() * 260);
    });
    // Home station Lantern Home, parked near the inner system.
    var sa = 0.6;
    system.station = {
      name: 'Lantern Home',
      x: Math.cos(sa) * 420,
      y: Math.sin(sa) * 420,
      radius: 34,
    };
    // Hidden derelict site: only revealed by scanning a 'beacon' anomaly.
    system.hiddenSite = {
      id: 'derelict-cache',
      body: 'Deep field',
      type: 'xenocrystal',
      x: Math.cos(2.4) * 3900,
      y: Math.sin(2.4) * 3900,
      amount: 40,
      scanned: false,
      mined: 0,
      hidden: true,
    };
    return system;
  }

  // Distance between two points in world space.
  function distance(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  window.FarlightSystem = {
    generateSystem: generateSystem,
    distance: distance,
    mulberry32: mulberry32,
  };
})();
