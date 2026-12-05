/* PartyMint sound effects — synthesized with WebAudio, no audio files. */
(function (global) {
  "use strict";
  var ctx = null;
  var muted = false;
  try { muted = global.localStorage.getItem("pm-muted") === "1"; } catch (e) {}

  function ac() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tone(freq, t0, dur, type, vol, slideTo) {
    var c = ac(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, c.currentTime + t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + t0 + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, c.currentTime + t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.05);
  }
  function play(name) {
    if (muted) return;
    switch (name) {
      case "click": tone(660, 0, 0.07, "triangle", 0.12); break;
      case "join": tone(523, 0, 0.09, "sine", 0.14); tone(784, 0.08, 0.12, "sine", 0.14); break;
      case "correct": tone(659, 0, 0.1, "sine", 0.16); tone(880, 0.09, 0.16, "sine", 0.16); break;
      case "wrong": tone(196, 0, 0.22, "sawtooth", 0.08, 147); break;
      case "reveal": tone(440, 0, 0.09, "triangle", 0.13); tone(554, 0.08, 0.09, "triangle", 0.13); tone(659, 0.16, 0.14, "triangle", 0.13); break;
      case "tick": tone(990, 0, 0.04, "square", 0.05); break;
      case "win": [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.11, 0.22, "triangle", 0.16); }); break;
      case "send": tone(392, 0, 0.07, "sine", 0.12, 587); break;
    }
  }
  global.PMSfx = {
    play: play,
    get muted() { return muted; },
    toggleMute: function () {
      muted = !muted;
      try { global.localStorage.setItem("pm-muted", muted ? "1" : "0"); } catch (e) {}
      return muted;
    }
  };
})(window);
