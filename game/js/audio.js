// audio.js — generated WebAudio sounds, no audio files.
// One job: thrust hum, scan ping, discovery chime, dock clunk.
'use strict';

(function () {
  var ctx = null;
  var humOsc = null;
  var humGain = null;
  var muted = false;

  // Create the AudioContext on the first user gesture. Until then the
  // game stays silent, so screenshot runs make no sound at all.
  function ensureAudio() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      humOsc = ctx.createOscillator();
      humGain = ctx.createGain();
      humOsc.type = 'sawtooth';
      humOsc.frequency.value = 55;
      humGain.gain.value = 0;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      humOsc.connect(filter);
      filter.connect(humGain);
      humGain.connect(ctx.destination);
      humOsc.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  // Short beep: frequency, duration, volume, wave shape.
  function beep(freq, dur, vol, type, when) {
    if (!ctx || muted) return;
    var t = ctx.currentTime + (when || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // Thrust hum follows the engine: on while burning, off otherwise.
  function setThrust(on) {
    if (!ctx || !humGain || muted) return;
    var target = on ? 0.05 : 0;
    humGain.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.08);
  }

  // Scan ping: bright when it hits something, dull when it misses.
  function ping(hit) {
    if (!ensureAudio()) return;
    if (hit) {
      beep(880, 0.35, 0.16, 'sine');
      beep(1318, 0.3, 0.1, 'sine', 0.08);
    } else {
      beep(330, 0.25, 0.1, 'sine');
    }
  }

  // Discovery chime: a rising three-note figure.
  function chime() {
    if (!ensureAudio()) return;
    beep(523, 0.3, 0.14, 'triangle');
    beep(659, 0.3, 0.14, 'triangle', 0.09);
    beep(784, 0.5, 0.16, 'triangle', 0.18);
  }

  // Docking clunk and credit blip.
  function dock() {
    if (!ensureAudio()) return;
    beep(180, 0.2, 0.2, 'square');
    beep(120, 0.3, 0.18, 'square', 0.1);
  }
  function coin() {
    if (!ensureAudio()) return;
    beep(988, 0.15, 0.12, 'sine');
    beep(1319, 0.25, 0.12, 'sine', 0.07);
  }

  window.FarlightAudio = {
    ensureAudio: ensureAudio,
    setThrust: setThrust,
    ping: ping,
    chime: chime,
    dock: dock,
    coin: coin,
  };
})();
