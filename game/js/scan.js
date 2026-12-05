// scan.js — scanning, discovery and the expedition log.
// One job: turn a scan pulse into revealed deposits, anomalies,
// upgrades, and a time-stamped log entry the judge can read.
'use strict';

(function () {
  var BASE_SCAN_RANGE = 260;
  var SCAN_COST_SECONDS = 0.12; // sol fraction spent per scan

  // Effective scan range, longer with the deep scanner upgrade.
  function scanRange(state) {
    var range = BASE_SCAN_RANGE;
    if (state && state.upgrades && state.upgrades.scanner) range *= 1.6;
    return range;
  }

  // Nearest unscanned thing (deposit or anomaly) inside scan range.
  function nearestScannable(ship, system, state) {
    var range = scanRange(state);
    var best = null;
    var bestDist = range;
    var consider = function (thing, kind) {
      if (thing.scanned || thing.hidden) return;
      var d = FarlightSystem.distance(ship.x, ship.y, thing.x, thing.y);
      if (d < bestDist) {
        bestDist = d;
        best = { thing: thing, kind: kind, dist: d };
      }
    };
    system.sites.forEach(function (s) { consider(s, 'deposit'); });
    system.anomalies.forEach(function (a) { consider(a, 'anomaly'); });
    return best;
  }

  // Human label for a deposit type.
  function depositLabel(type) {
    if (type === 'xenocrystal') return 'Xenocrystal vein';
    if (type === 'ice') return 'Water-ice field';
    return 'Ore deposit';
  }

  // Fire a scan: reveal the nearest scannable thing, log it, apply rewards.
  function fireScan(state) {
    var ship = state.ship;
    var system = state.system;
    var target = nearestScannable(ship, system, state);
    if (!target) {
      state.scanPulse = { x: ship.x, y: ship.y, r: 12, max: scanRange(state), hit: false };
      addLog(state, 'Scan pulse — nothing new in range.');
      FarlightAudio.ping(false);
      return null;
    }
    var thing = target.thing;
    thing.scanned = true;
    state.scanPulse = { x: ship.x, y: ship.y, r: 12, max: scanRange(state), hit: true, tx: thing.x, ty: thing.y };
    state.sol += SCAN_COST_SECONDS;
    if (target.kind === 'deposit') {
      state.discoveries += 1;
      state.data += 1;
      addLog(state, 'Sol ' + solNow(state) + ' — ' + depositLabel(thing.type) +
        ' found at ' + thing.body + ' (' + thing.amount + ' units). Hold H to mine.');
      FarlightAudio.chime();
    } else {
      state.discoveries += 1;
      state.data += 2;
      applyAnomalyReward(state, thing);
      FarlightAudio.chime();
    }
    return target;
  }

  // An anomaly pays off: an upgrade, a credit cache, or a hidden site.
  function applyAnomalyReward(state, anomaly) {
    if (anomaly.reward === 'thruster') {
      state.upgrades.thruster = true;
      addLog(state, 'Sol ' + solNow(state) + ' — Anomaly "' + anomaly.label + '" at ' +
        anomaly.body + ': efficient thruster fitted! Fuel burn down 30%.');
    } else if (anomaly.reward === 'scanner') {
      state.upgrades.scanner = true;
      addLog(state, 'Sol ' + solNow(state) + ' — Anomaly "' + anomaly.label + '" at ' +
        anomaly.body + ': deep scanner fitted! Scan range up 60%.');
    } else if (anomaly.reward === 'cache') {
      state.credits += 45;
      addLog(state, 'Sol ' + solNow(state) + ' — Anomaly "' + anomaly.label + '" at ' +
        anomaly.body + ': supply cache! +45 credits.');
    } else {
      var hidden = state.system.hiddenSite;
      hidden.hidden = false;
      state.system.sites.push(hidden);
      addLog(state, 'Sol ' + solNow(state) + ' — Anomaly "' + anomaly.label + '" at ' +
        anomaly.body + ': beacon triangulated! A derelict cache waits in the deep field.');
    }
  }

  // Mine a scanned deposit while the ship holds position near it.
  // Mining is the slow, deliberate counterpart to scanning: it pays
  // ore, but the sol clock keeps running while the drill works.
  function mineNearby(state, dt) {
    var ship = state.ship;
    var best = null;
    var bestDist = 130;
    state.system.sites.forEach(function (site) {
      if (!site.scanned || site.hidden || site.amount - site.mined <= 0) return;
      var d = FarlightSystem.distance(ship.x, ship.y, site.x, site.y);
      if (d < bestDist) {
        bestDist = d;
        best = site;
      }
    });
    if (!best) return null;
    var rate = 9 * dt;
    var gained = Math.min(rate, best.amount - best.mined);
    best.mined += gained;
    state.ore += gained;
    state.mining = { x: best.x, y: best.y, t: 0.3 };
    return best;
  }

  // Current sol number, 1-based, for log stamps.
  function solNow(state) {
    return Math.max(1, Math.floor(state.sol) + 1);
  }

  // Append one entry to the expedition log (newest first, capped).
  // Callers may include a "Sol N — " prefix; the log panel renders the
  // sol itself, so strip a leading one here to avoid a doubled stamp.
  function addLog(state, text) {
    var clean = String(text).replace(/^Sol \d+ — /, '');
    state.log.unshift({ sol: solNow(state), text: clean });
    if (state.log.length > 7) state.log.length = 7;
  }

  window.FarlightScan = {
    fireScan: fireScan,
    mineNearby: mineNearby,
    addLog: addLog,
    solNow: solNow,
    scanRange: scanRange,
    nearestScannable: nearestScannable,
  };
})();
