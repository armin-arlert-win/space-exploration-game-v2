// render.js — draw everything on the canvas: parallax starfield,
// the star, ringed planets, the station, the ship with its thrust
// flame and drift trail, scan pulses, and site markers. One job: paint.
'use strict';

(function () {
  var stars = [];
  // Build three parallax star layers once, deterministically.
  function buildStars(seed) {
    var rng = FarlightSystem.mulberry32(seed ^ 0x9e3779b9);
    stars = [];
    for (var layer = 0; layer < 3; layer++) {
      var count = 90 - layer * 22;
      for (var i = 0; i < count; i++) {
        stars.push({
          x: rng() * 2600 - 1300,
          y: rng() * 1800 - 900,
          r: 0.6 + rng() * (1.6 - layer * 0.4),
          a: 0.35 + rng() * 0.6,
          layer: layer,
        });
      }
    }
  }

  // Draw a planet: shaded disc, atmosphere rim, optional ring.
  function drawPlanet(ctx, body) {
    var grad = ctx.createRadialGradient(
      body.x - body.radius * 0.35, body.y - body.radius * 0.35, body.radius * 0.1,
      body.x, body.y, body.radius
    );
    grad.addColorStop(0, body.atmo);
    grad.addColorStop(0.45, body.color);
    grad.addColorStop(1, body.dark);
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    // Atmosphere rim.
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 3, 0, Math.PI * 2);
    ctx.strokeStyle = body.atmo;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Ring, drawn as a tilted ellipse behind and in front of the disc.
    if (body.ring) {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(-0.42);
      ctx.beginPath();
      ctx.ellipse(0, 0, body.radius * 1.9, body.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(232, 214, 160, 0.75)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, body.radius * 1.55, body.radius * 0.32, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(232, 214, 160, 0.4)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
    // Name label.
    ctx.fillStyle = 'rgba(230, 238, 255, 0.9)';
    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(body.name + ' — ' + body.kind, body.x, body.y + body.radius + 20);
  }

  // Draw the home station: a ring habitat with docking lights.
  function drawStation(ctx, station, time) {
    ctx.save();
    ctx.translate(station.x, station.y);
    ctx.beginPath();
    ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, station.radius - 12, 0, Math.PI * 2);
    ctx.strokeStyle = '#5a8ab0';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * Math.PI * 2 + time * 0.1;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * station.radius, Math.sin(a) * station.radius, 3, 0, Math.PI * 2);
      ctx.fillStyle = (i % 2 === 0) ? '#ffd27a' : '#9fd8ff';
      ctx.fill();
    }
    ctx.fillStyle = '#e8f4ff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LANTERN HOME', 0, -station.radius - 10);
    ctx.restore();
  }

  // Draw the ship: a dart silhouette with a thrust flame and trail.
  function drawShip(ctx, ship, state) {
    // Drift trail.
    if (ship.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(ship.trail[0].x, ship.trail[0].y);
      for (var i = 1; i < ship.trail.length; i++) ctx.lineTo(ship.trail[i].x, ship.trail[i].y);
      ctx.strokeStyle = 'rgba(120, 200, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    // Thrust flame while burning (or posed burning in a screenshot).
    if (ship.thrusting || state && state.shotFlame) {
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-26 - Math.random() * 10, -5);
      ctx.lineTo(-26 - Math.random() * 10, 5);
      ctx.closePath();
      ctx.fillStyle = '#ffb347';
      ctx.fill();
    }
    // Hull: a long dart with swept wings, lantern-yellow trim.
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 7);
    ctx.closePath();
    ctx.fillStyle = '#dfe9f5';
    ctx.fill();
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd27a';
    ctx.fill();
    ctx.restore();
    // Autopilot waypoint marker.
    if (ship.autopilot) {
      ctx.beginPath();
      ctx.arc(ship.autopilot.x, ship.autopilot.y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ship.autopilot.x - 16, ship.autopilot.y);
      ctx.lineTo(ship.autopilot.x + 16, ship.autopilot.y);
      ctx.moveTo(ship.autopilot.x, ship.autopilot.y - 16);
      ctx.lineTo(ship.autopilot.x, ship.autopilot.y + 16);
      ctx.stroke();
    }
  }

  // Draw one site marker: diamond for a deposit, star for an anomaly.
  function drawSite(ctx, site, kind, time) {
    var pulse = 0.6 + 0.4 * Math.sin(time * 3 + site.x);
    if (kind === 'deposit') {
      if (!site.scanned) {
        ctx.beginPath();
        ctx.arc(site.x, site.y, 12 + pulse * 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(160, 220, 255, ' + (0.35 + pulse * 0.3) + ')';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(200, 230, 255, 0.9)';
        ctx.font = '13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('?', site.x, site.y + 4);
        return;
      }
      var color = site.type === 'xenocrystal' ? '#c07dff' : site.type === 'ice' ? '#7fd8ff' : '#ffb347';
      ctx.save();
      ctx.translate(site.x, site.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = color;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
      var left = Math.max(0, site.amount - site.mined);
      ctx.fillStyle = 'rgba(230, 238, 255, 0.85)';
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(site.type + ' ' + Math.round(left), site.x, site.y + 22);
    } else {
      ctx.save();
      ctx.translate(site.x, site.y);
      ctx.rotate(time * 0.6);
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * Math.PI * 2;
        var r = i % 2 === 0 ? 12 : 5;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = site.scanned ? 'rgba(192, 125, 255, 0.35)' : 'rgba(192, 125, 255, 0.9)';
      ctx.fill();
      ctx.restore();
      if (!site.scanned) {
        ctx.fillStyle = '#e0c8ff';
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ANOMALY', site.x, site.y + 24);
      }
    }
  }

  // Draw the expanding scan pulse and its hit line.
  function drawScanPulse(ctx, pulse) {
    if (!pulse) return;
    var alpha = Math.max(0, 1 - pulse.r / pulse.max);
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120, 255, 200, ' + (alpha * 0.9) + ')';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (pulse.hit) {
      ctx.beginPath();
      ctx.moveTo(pulse.x, pulse.y);
      ctx.lineTo(pulse.tx, pulse.ty);
      ctx.strokeStyle = 'rgba(120, 255, 200, ' + (alpha * 0.7) + ')';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Main frame render: starfield, star, planets, sites, station, ship.
  function render(ctx, state, w, h) {
    var camX = state.ship.x - w / 2;
    var camY = state.ship.y - h / 2;
    ctx.fillStyle = '#050914';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    // Parallax starfield, three layers drifting at different rates.
    stars.forEach(function (s) {
      var par = 0.25 + s.layer * 0.25;
      var sx = (((s.x - camX * par) % 2600) + 2600) % 2600 - 1300 + w / 2;
      var sy = (((s.y - camY * par) % 1800) + 1800) % 1800 - 900 + h / 2;
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    // World space from here on.
    ctx.translate(-camX, -camY);
    // The star Veyra, with a glow.
    var star = state.system.star;
    var glow = ctx.createRadialGradient(star.x, star.y, 40, star.x, star.y, 320);
    glow.addColorStop(0, 'rgba(255, 210, 122, 0.55)');
    glow.addColorStop(1, 'rgba(255, 210, 122, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 320, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fillStyle = star.color;
    ctx.fill();
    ctx.fillStyle = 'rgba(230, 238, 255, 0.9)';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VEYRA', star.x, star.y + star.radius + 24);
    // Orbit guides.
    state.system.bodies.forEach(function (body) {
      ctx.beginPath();
      ctx.arc(0, 0, body.orbitRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(120, 150, 200, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    state.system.bodies.forEach(function (body) { drawPlanet(ctx, body); });
    state.system.sites.forEach(function (site) { drawSite(ctx, site, 'deposit', state.time); });
    state.system.anomalies.forEach(function (a) { drawSite(ctx, a, 'anomaly', state.time); });
    drawStation(ctx, state.system.station, state.time);
    drawScanPulse(ctx, state.scanPulse);
    // Mining sparkle.
    if (state.mining) {
      ctx.beginPath();
      ctx.arc(state.mining.x, state.mining.y, 16, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    drawShip(ctx, state.ship, state);
    ctx.restore();
    // Vignette for polish.
    var vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.85);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  window.FarlightRender = { render: render, buildStars: buildStars };
})();
