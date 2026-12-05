// ship.js — the survey ship SS Lantern: Newtonian physics, input,
// thrust, drift, and click-to-fly autopilot. One job: move the ship.
'use strict';

(function () {
  var THRUST = 260; // world units per second squared
  var MAX_SPEED = 420;
  var FUEL_BURN = 2.6; // fuel units per second of full burn
  var AUTOPILOT_BURN = 1.9; // autopilot flies gentler than a manual burn

  // Create a fresh ship at the home station.
  function createShip(station) {
    return {
      x: station.x + 90,
      y: station.y + 40,
      vx: 0,
      vy: 0,
      angle: -0.5, // nose direction, radians
      fuel: 100,
      maxFuel: 100,
      thrusting: false,
      autopilot: null, // {x, y} waypoint or null
      trail: [], // recent positions for the drift trail
    };
  }

  // Read the held keys and turn them into a thrust vector.
  function inputVector(keys) {
    var ix = 0;
    var iy = 0;
    if (keys.ArrowLeft || keys.KeyA) ix -= 1;
    if (keys.ArrowRight || keys.KeyD) ix += 1;
    if (keys.ArrowUp || keys.KeyW) iy -= 1;
    if (keys.ArrowDown || keys.KeyS) iy += 1;
    if (ix !== 0 && iy !== 0) {
      var len = Math.sqrt(2);
      ix /= len;
      iy /= len;
    }
    return { x: ix, y: iy };
  }

  // Steer toward the autopilot waypoint: thrust along the braking curve.
  function autopilotVector(ship) {
    var wp = ship.autopilot;
    if (!wp) return { x: 0, y: 0 };
    var dx = wp.x - ship.x;
    var dy = wp.y - ship.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (dist < 26) {
      // Arrived: kill the waypoint and damp the drift.
      ship.autopilot = null;
      return { x: 0, y: 0 };
    }
    // Brake when the stopping distance exceeds the remaining distance.
    var stopDist = (speed * speed) / (2 * THRUST * 0.8);
    if (stopDist > dist) {
      return { x: -ship.vx / (speed || 1), y: -ship.vy / (speed || 1) };
    }
    return { x: dx / dist, y: dy / dist };
  }

  // Advance the ship one frame. Returns true while the engine burns.
  function updateShip(ship, keys, dt, state) {
    var vec = inputVector(keys);
    var manual = vec.x !== 0 || vec.y !== 0;
    var burning = false;
    var burnRate = FUEL_BURN;
    if (!manual && ship.autopilot) {
      vec = autopilotVector(ship);
      manual = vec.x !== 0 || vec.y !== 0;
      burnRate = AUTOPILOT_BURN;
    }
    if (manual && ship.fuel > 0) {
      var eff = state && state.upgrades && state.upgrades.thruster ? 0.7 : 1;
      var burn = burnRate * eff * dt;
      ship.fuel = Math.max(0, ship.fuel - burn);
      ship.vx += vec.x * THRUST * dt;
      ship.vy += vec.y * THRUST * dt;
      ship.angle = Math.atan2(vec.y, vec.x);
      burning = true;
    }
    // Clamp speed, then drift: velocity persists with no drag in space.
    var speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > MAX_SPEED) {
      ship.vx = (ship.vx / speed) * MAX_SPEED;
      ship.vy = (ship.vy / speed) * MAX_SPEED;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.thrusting = burning;
    // Record the trail so drift is visible on screen.
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 42) ship.trail.shift();
    return burning;
  }

  // Point the autopilot at a world position (mouse click on the map).
  function setWaypoint(ship, x, y) {
    ship.autopilot = { x: x, y: y };
  }

  // Stop all motion and the autopilot (used on docking / restart).
  function haltShip(ship) {
    ship.vx = 0;
    ship.vy = 0;
    ship.autopilot = null;
    ship.thrusting = false;
  }

  window.FarlightShip = {
    createShip: createShip,
    updateShip: updateShip,
    setWaypoint: setWaypoint,
    haltShip: haltShip,
    MAX_SPEED: MAX_SPEED,
  };
})();
