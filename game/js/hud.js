// hud.js — the cockpit HUD and expedition log in the DOM.
// One job: show fuel, ore, credits, discoveries, the sol clock,
// the objective, and the log, updated every frame from state.
'use strict';

(function () {
  var els = {};

  // Grab every HUD element once at boot.
  function initHud() {
    ['fuelBar', 'fuelText', 'oreText', 'creditText', 'dataText', 'solText',
     'objectiveText', 'speedText', 'hintText', 'logList', 'banner', 'titleScreen',
     'endScreen', 'endTitle', 'endStats', 'stationPanel', 'stationText',
     'upgradeThruster', 'upgradeScanner', 'refuelBtn', 'dockHint'].forEach(function (id) {
      els[id] = document.getElementById(id);
    });
  }

  // Format ore with one decimal while mining, whole otherwise.
  function fmtOre(v) {
    return v >= 100 ? String(Math.floor(v)) : v.toFixed(1);
  }

  // Refresh every HUD number and bar from the live state.
  function updateHud(state) {
    if (!els.fuelBar) return;
    var fuelPct = Math.max(0, state.ship.fuel / state.ship.maxFuel * 100);
    els.fuelBar.style.width = fuelPct + '%';
    els.fuelBar.className = 'bar-fill' + (fuelPct < 25 ? ' low' : '');
    els.fuelText.textContent = Math.round(state.ship.fuel) + ' / ' + state.ship.maxFuel;
    els.oreText.textContent = fmtOre(state.ore) + ' / ' + state.quota.ore;
    els.creditText.textContent = String(state.credits);
    els.dataText.textContent = state.discoveries + ' discoveries · ' + state.data + ' data';
    var sol = Math.min(state.quota.sols, Math.floor(state.sol) + 1);
    els.solText.textContent = 'SOL ' + sol + ' / ' + state.quota.sols;
    var speed = Math.sqrt(state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy);
    els.speedText.textContent = 'SPD ' + Math.round(speed);
    var remaining = state.quota.ore - state.ore;
    if (state.phase === 'won' || state.phase === 'lost') {
      els.objectiveText.textContent = state.phase === 'won'
        ? 'QUOTA MET — survey complete!'
        : 'EXPEDITION OVER — the Lantern is dark.';
    } else if (remaining > 0) {
      els.objectiveText.textContent = 'OBJECTIVE: mine ' + Math.ceil(remaining) +
        ' more ore + ' + Math.max(0, state.quota.discoveries - state.discoveries) +
        ' discoveries, then dock at Lantern Home';
    } else {
      els.objectiveText.textContent = 'QUOTA MET — return and dock at Lantern Home!';
    }
    var near = FarlightScan.nearestScannable(state.ship, state.system, state);
    if (near) {
      els.hintText.textContent = 'E — scan ' + (near.kind === 'deposit' ? 'unknown signal' : 'anomaly') +
        ' (' + Math.round(near.dist) + 'u)';
      els.hintText.className = 'hint hot';
    } else if (state.nearMine) {
      els.hintText.textContent = 'H — hold to mine this deposit';
      els.hintText.className = 'hint hot';
    } else if (state.docked) {
      els.hintText.textContent = 'Docked — sell ore, refuel, buy upgrades';
      els.hintText.className = 'hint hot';
    } else {
      els.hintText.textContent = 'WASD / arrows — thrust · Click — autopilot · E — scan · H — mine';
      els.hintText.className = 'hint';
    }
    // Log entries, newest first.
    var html = '';
    state.log.forEach(function (entry) {
      html += '<li><span class="log-sol">Sol ' + entry.sol + '</span> ' + escapeHtml(entry.text) + '</li>';
    });
    els.logList.innerHTML = html;
    // Station panel while docked.
    if (els.stationPanel) {
      els.stationPanel.style.display = state.docked ? 'block' : 'none';
      if (state.docked) {
        els.stationText.textContent = 'Ore aboard: ' + fmtOre(state.ore) +
          ' · Credits: ' + state.credits + ' · Fuel: ' + Math.round(state.ship.fuel);
        els.upgradeThruster.disabled = state.upgrades.thruster || state.credits < 60;
        els.upgradeThruster.textContent = state.upgrades.thruster
          ? 'Efficient thruster — FITTED' : 'Efficient thruster — 60 cr';
        els.upgradeScanner.disabled = state.upgrades.scanner || state.credits < 50;
        els.upgradeScanner.textContent = state.upgrades.scanner
          ? 'Deep scanner — FITTED' : 'Deep scanner — 50 cr';
      }
    }
  }

  // Show a big discovery banner for a few seconds (sticky in shot mode).
  function showBanner(text, sticky) {
    if (!els.banner) return;
    els.banner.textContent = text;
    els.banner.classList.add('show');
    if (!sticky) {
      window.setTimeout(function () { els.banner.classList.remove('show'); }, 3200);
    }
  }

  // Show or hide the title and end screens.
  function showTitle(show) {
    if (els.titleScreen) els.titleScreen.style.display = show ? 'flex' : 'none';
  }
  function showEnd(won, statsText) {
    if (!els.endScreen) return;
    els.endTitle.textContent = won ? 'SURVEY COMPLETE' : 'EXPEDITION OVER';
    els.endTitle.className = won ? 'end-title win' : 'end-title lose';
    els.endStats.innerHTML = statsText;
    els.endScreen.style.display = 'flex';
  }
  function hideEnd() {
    if (els.endScreen) els.endScreen.style.display = 'none';
  }

  // Minimal HTML escaping for log text (log text is ours, but be safe).
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  window.FarlightHud = {
    initHud: initHud,
    updateHud: updateHud,
    showBanner: showBanner,
    showTitle: showTitle,
    showEnd: showEnd,
    hideEnd: hideEnd,
  };
})();
