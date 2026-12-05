// main.js — bootstrap, game loop and state machine for FARLIGHT SURVEY.
// One job: own the game state (title / play / won / lost), run the
// loop, wire input, docking, selling, refuelling and the win/lose rules.
'use strict';

(function () {
  var SEED = 7;
  var SOL_SECONDS = 55; // one expedition sol lasts 55 real seconds
  var ORE_PRICE = 3; // credits per ore sold at the station
  var REFUEL_PRICE = 1; // credits per fuel unit

  var canvas = null;
  var ctx = null;
  var state = null;
  var keys = {};
  var lastTime = 0;
  var mouse = { x: 0, y: 0 };

  // Fresh game state: ship, system, resources, log, quota.
  function createState(seed) {
    var system = FarlightSystem.generateSystem(seed);
    var ship = FarlightShip.createShip(system.station);
    return {
      seed: seed,
      system: system,
      ship: ship,
      phase: 'title', // title | play | won | lost
      time: 0,
      sol: 0, // sols elapsed, fractional
      fuel: 100,
      ore: 0,
      credits: 20,
      discoveries: 0,
      data: 0,
      quota: { ore: 60, discoveries: 5, sols: 12 },
      upgrades: { thruster: false, scanner: false },
      log: [],
      scanPulse: null,
      mining: null,
      nearMine: false,
      docked: false,
      soldOre: 0,
      minedTotal: 0,
    };
  }

  // Start a new expedition from the title screen.
  function startGame() {
    state = createState(SEED);
    state.phase = 'play';
    FarlightScan.addLog(state, 'Sol 1 — SS Lantern departs Lantern Home. Survey the Veyra system.');
    FarlightScan.addLog(state, 'Sol 1 — Quota: 60 ore + 5 discoveries in 12 sols. Outer worlds pay best.');
    FarlightHud.showTitle(false);
    FarlightHud.hideEnd();
    FarlightAudio.ensureAudio();
  }

  // Restart after the end screen (R key or button).
  function restartGame() {
    startGame();
  }

  // Docking: near the station and slow enough to dock.
  function checkDocking() {
    var station = state.system.station;
    var d = FarlightSystem.distance(state.ship.x, state.ship.y, station.x, station.y);
    var speed = Math.sqrt(state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy);
    if (d < station.radius + 46 && speed < 90) {
      if (!state.docked) {
        state.docked = true;
        FarlightShip.haltShip(state.ship);
        FarlightAudio.dock();
        FarlightScan.addLog(state, 'Sol ' + FarlightScan.solNow(state) +
          ' — Docked at Lantern Home. Ore sells at ' + ORE_PRICE + ' cr each.');
        if (state.ore >= state.quota.ore && state.discoveries >= state.quota.discoveries) {
          winGame();
        }
      }
    } else if (d > station.radius + 140) {
      state.docked = false;
    }
  }

  // Sell all ore aboard for credits.
  function sellOre() {
    if (!state.docked || state.ore <= 0) return;
    var whole = Math.floor(state.ore);
    var gain = whole * ORE_PRICE;
    state.credits += gain;
    state.soldOre += whole;
    state.ore -= whole;
    FarlightAudio.coin();
    FarlightScan.addLog(state, 'Sol ' + FarlightScan.solNow(state) +
      ' — Sold ' + whole + ' ore for ' + gain + ' credits.');
  }

  // Refuel as much as credits allow (1 credit per unit).
  function refuel() {
    if (!state.docked) return;
    var need = state.ship.maxFuel - state.ship.fuel;
    var afford = Math.min(need, state.credits);
    if (afford <= 0) return;
    state.ship.fuel += afford;
    state.credits -= Math.floor(afford);
    FarlightAudio.coin();
    FarlightScan.addLog(state, 'Sol ' + FarlightScan.solNow(state) +
      ' — Refuelled ' + Math.floor(afford) + ' units at Lantern Home.');
  }

  // Buy an upgrade at the station.
  function buyUpgrade(kind) {
    if (!state.docked) return;
    var price = kind === 'thruster' ? 60 : 50;
    if (state.upgrades[kind] || state.credits < price) return;
    state.credits -= price;
    state.upgrades[kind] = true;
    FarlightAudio.chime();
    FarlightScan.addLog(state, 'Sol ' + FarlightScan.solNow(state) + ' — Fitted ' +
      (kind === 'thruster' ? 'efficient thruster' : 'deep scanner') + ' for ' + price + ' credits.');
  }

  // Win: quota met and docked home. Lose: time out or stranded with no fuel.
  function winGame() {
    state.phase = 'won';
    FarlightAudio.chime();
    FarlightHud.showEnd(true, endStatsHtml());
  }
  function loseGame(reason) {
    state.phase = 'lost';
    state.loseReason = reason;
    FarlightAudio.ping(false);
    FarlightScan.addLog(state, 'Sol ' + FarlightScan.solNow(state) + ' — ' + reason);
    FarlightHud.showEnd(false, endStatsHtml());
  }

  function endStatsHtml() {
    return '<p>Ore mined: <b>' + Math.floor(state.minedTotal) + '</b> · Ore sold: <b>' +
      state.soldOre + '</b></p><p>Discoveries: <b>' + state.discoveries + '</b> · Data: <b>' +
      state.data + '</b> · Credits: <b>' + state.credits + '</b></p><p>Expedition: <b>Sol ' +
      (Math.floor(state.sol) + 1) + ' of 12</b> · Fuel left: <b>' +
      Math.round(state.ship.fuel) + '</b></p><p>Press <b>R</b> to fly again.</p>';
  }

  // Convert a screen click into a world position for autopilot.
  function screenToWorld(sx, sy) {
    return {
      x: sx + (state.ship.x - canvas.width / 2),
      y: sy + (state.ship.y - canvas.height / 2),
    };
  }

  // One frame: advance time, ship, mining, pulses, docking, win/lose.
  function update(dt) {
    if (state.phase !== 'play') return;
    state.time += dt;
    state.sol += dt / SOL_SECONDS;
    var burning = FarlightShip.updateShip(state.ship, keys, dt, state);
    FarlightAudio.setThrust(burning);
    // Mining while H is held near a scanned deposit.
    state.nearMine = false;
    if (keys.KeyH) {
      var mined = FarlightScan.mineNearby(state, dt);
      if (mined) state.nearMine = true;
    }
    if (state.mining) {
      state.mining.t -= dt;
      if (state.mining.t <= 0) state.mining = null;
    }
    // Scan pulse expands and fades; screenshot mode re-fires it so the
    // pulse is always visible in the scan shot.
    if (state.scanPulse) {
      state.scanPulse.r += dt * 520;
      if (state.scanPulse.r >= state.scanPulse.max) state.scanPulse = null;
    }
    if (!state.scanPulse && state.shotPulse) {
      state.scanPulse = {
        x: state.ship.x, y: state.ship.y, r: 12,
        max: state.shotPulse.max, hit: true,
        tx: state.shotPulse.tx, ty: state.shotPulse.ty,
      };
    }
    // Track total mined from the ore counter.
    state.minedTotal = Math.max(state.minedTotal, state.ore + state.soldOre);
    checkDocking();
    // Lose conditions.
    if (state.sol >= state.quota.sols) {
      loseGame('The 12-sol window closed. The Lantern must come home.');
    } else if (state.ship.fuel <= 0 && !state.docked) {
      var speed = Math.sqrt(state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy);
      if (speed < 4) loseGame('Fuel exhausted, adrift in the dark between worlds.');
    }
  }

  // Main loop with a clamped delta so tab-switches do not jump the sim.
  function loop(timestamp) {
    var dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;
    if (state) {
      update(dt);
      FarlightRender.render(ctx, state, canvas.width, canvas.height);
      FarlightHud.updateHud(state);
    }
    window.requestAnimationFrame(loop);
  }

  // Wire keyboard, mouse and buttons.
  function bindInput() {
    window.addEventListener('keydown', function (e) {
      keys[e.code] = true;
      if (e.code === 'KeyE' && state && state.phase === 'play' && !state.docked) {
        FarlightScan.fireScan(state);
      }
      if (e.code === 'KeyR' && state && (state.phase === 'won' || state.phase === 'lost')) {
        restartGame();
      }
      if (e.code === 'Enter' && state && state.phase === 'title') startGame();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', function (e) { keys[e.code] = false; });
    canvas.addEventListener('click', function (e) {
      if (!state || state.phase !== 'play') return;
      FarlightAudio.ensureAudio();
      var rect = canvas.getBoundingClientRect();
      var w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      FarlightShip.setWaypoint(state.ship, w.x, w.y);
    });
    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    });
    document.getElementById('startBtn').addEventListener('click', startGame);
    document.getElementById('restartBtn').addEventListener('click', restartGame);
    document.getElementById('sellBtn').addEventListener('click', sellOre);
    document.getElementById('refuelBtn').addEventListener('click', refuel);
    document.getElementById('upgradeThruster').addEventListener('click', function () { buyUpgrade('thruster'); });
    document.getElementById('upgradeScanner').addEventListener('click', function () { buyUpgrade('scanner'); });
    document.getElementById('scanBtn').addEventListener('click', function () {
      if (state && state.phase === 'play') FarlightScan.fireScan(state);
    });
    document.getElementById('muteBtn').addEventListener('click', function () {
      FarlightAudio.ensureAudio();
    });
  }

  // Boot: size the canvas, build state, apply screenshot mode, start loop.
  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    canvas.width = 1280;
    canvas.height = 800;
    FarlightRender.buildStars(SEED);
    FarlightHud.initHud();
    state = createState(SEED);
    window.FarlightState = state;
    bindInput();
    // Deterministic screenshot states (?shot=cover|scan|discovery|station).
    if (window.FarlightShots) FarlightShots.applyShot(state);
    window.requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', boot);

  window.FarlightMain = {
    startGame: startGame,
    restartGame: restartGame,
    sellOre: sellOre,
    refuel: refuel,
    buyUpgrade: buyUpgrade,
    getState: function () { return state; },
  };
})();
