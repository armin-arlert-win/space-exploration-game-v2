// shots.js — deterministic screenshot states for ?shot= modes.
// One job: pose the game (ship, resources, log, scan pulse) so each
// screenshot shows a complete, readable game at its best, with no
// player input. Seed is fixed at 7; nothing here is random.
'use strict';

(function () {
  // Read a query parameter from the page URL.
  function queryParam(name) {
    var m = window.location.search.match(new RegExp('[?&]' + name + '=([^&]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  // The ringed giant Kavor, the prettiest planet in the system.
  function kavor(state) {
    return state.system.bodies[2];
  }

  // Park the ship beside a body, facing it, engines idle.
  function parkBeside(state, body, dist, angle) {
    state.ship.x = body.x + Math.cos(angle) * dist;
    state.ship.y = body.y + Math.sin(angle) * dist;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(body.y - state.ship.y, body.x - state.ship.x);
    state.ship.trail = [];
  }

  // Shared rich state: a mid-expedition game with numbers and a log.
  function richMidGame(state) {
    state.phase = 'play';
    state.sol = 2.4; // Sol 3
    state.ship.fuel = 74;
    state.ore = 38;
    state.credits = 112;
    state.discoveries = 3;
    state.data = 5;
    state.minedTotal = 38;
    state.soldOre = 12;
    FarlightScan.addLog(state, 'Sol 3 — Xenocrystal vein found at Thessa-2 (31 units).');
    FarlightScan.addLog(state, 'Sol 2 — Anomaly "Whisper signal" at Mirell: deep scanner fitted!');
    FarlightScan.addLog(state, 'Sol 2 — Ore deposit found at Mirell-1 (27 units).');
    FarlightScan.addLog(state, 'Sol 1 — SS Lantern departs Lantern Home. Survey the Veyra system.');
  }

  // Cover: ship near ringed Kavor, full HUD, log, a scanned deposit.
  function applyCover(state) {
    richMidGame(state);
    var body = kavor(state);
    parkBeside(state, body, body.radius + 150, 2.6);
    var site = state.system.sites.filter(function (s) { return s.body === 'Kavor'; })[0];
    if (site) {
      site.scanned = true;
      site.x = state.ship.x + 120;
      site.y = state.ship.y - 70;
    }
    state.ship.thrusting = true;
    state.shotFlame = true; // keep the flame lit for the cover shot
    state.ship.trail = [
      { x: state.ship.x + 260, y: state.ship.y + 130 },
      { x: state.ship.x + 180, y: state.ship.y + 90 },
      { x: state.ship.x + 110, y: state.ship.y + 50 },
      { x: state.ship.x + 50, y: state.ship.y + 20 },
    ];
  }

  // Scan: a live scan pulse expanding toward an unscanned anomaly.
  function applyScan(state) {
    richMidGame(state);
    var body = state.system.bodies[1]; // Mirell
    parkBeside(state, body, body.radius + 170, -0.8);
    var anomaly = state.system.anomalies.filter(function (a) { return a.body === 'Mirell'; })[0];
    if (anomaly) {
      anomaly.x = state.ship.x + 150;
      anomaly.y = state.ship.y + 60;
    }
    state.scanPulse = { x: state.ship.x, y: state.ship.y, r: 150, max: 320, hit: true, tx: state.ship.x + 150, ty: state.ship.y + 60 };
    // Re-fire the pulse forever so the screenshot always catches it mid-sweep.
    state.shotPulse = { max: 320, tx: state.ship.x + 150, ty: state.ship.y + 60 };
    FarlightScan.addLog(state, 'Sol 3 — Scan pulse — sweeping Mirell orbit...');
  }

  // Discovery: a xenocrystal find just landed, banner up, log fresh.
  function applyDiscovery(state) {
    richMidGame(state);
    state.discoveries = 5;
    state.data = 8;
    state.ore = 52;
    var body = state.system.bodies[4]; // Solm, the ice world
    parkBeside(state, body, body.radius + 160, 1.2);
    var site = state.system.sites.filter(function (s) { return s.body === 'Solm'; })[0];
    if (site) {
      site.scanned = true;
      site.type = 'xenocrystal';
      site.amount = 44;
      site.x = state.ship.x + 110;
      site.y = state.ship.y - 60;
    }
    FarlightScan.addLog(state, 'Sol 3 — Xenocrystal vein found at Solm-1 (44 units). Hold H to mine.');
    FarlightScan.addLog(state, 'Sol 3 — Anomaly "Singing crystal" at Solm: supply cache! +45 credits.');
    FarlightHud.showBanner('DISCOVERY — XENOCRYSTAL AT SOLM!', true);
  }

  // Station: docked at Lantern Home, quota nearly met, panel open.
  function applyStation(state) {
    richMidGame(state);
    state.ore = 57;
    state.discoveries = 5;
    state.credits = 148;
    state.ship.fuel = 41;
    var station = state.system.station;
    state.ship.x = station.x + station.radius + 30;
    state.ship.y = station.y + 10;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.PI;
    state.docked = true;
    FarlightScan.addLog(state, 'Sol 3 — Docked at Lantern Home. Ore sells at 3 cr each.');
    FarlightScan.addLog(state, 'Sol 3 — Quota nearly met: 3 more ore, then home for good.');
  }

  // Entry point called from main.js boot(): pose the game for ?shot=.
  function applyShot(state) {
    var shot = queryParam('shot');
    if (!shot) return;
    FarlightHud.showTitle(false);
    if (shot === 'cover') applyCover(state);
    else if (shot === 'scan') applyScan(state);
    else if (shot === 'discovery') applyDiscovery(state);
    else if (shot === 'station') applyStation(state);
  }

  window.FarlightShots = { applyShot: applyShot };
})();
