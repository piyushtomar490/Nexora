/* NEXORA Netflix-Style Cinematic Intro with synthesized "TA-DUM" sound.
 * Plays on first visit (per session), then transitions cleanly to /loading.html.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'nexora-lottery-played';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  try {
    if (sessionStorage.getItem(STORAGE_KEY) === '1') return;
    sessionStorage.setItem(STORAGE_KEY, '1');
  } catch (e) {}

  function playTaDum() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      var ctx = new Ctx();
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      var now = ctx.currentTime + 0.04;

      // Hit 1: "TA" — punchy low tom/bass attack
      var o1 = ctx.createOscillator();
      var g1 = ctx.createGain();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(110, now);
      o1.frequency.exponentialRampToValueAtTime(48, now + 0.16);
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(0.32, now + 0.015);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      o1.connect(g1).connect(ctx.destination);
      o1.start(now);
      o1.stop(now + 0.26);

      // Hit 2: "DUM" — deep cinematic sub-bass boom + metallic harmonic swell
      var t2 = now + 0.26;
      var sub = ctx.createOscillator();
      var subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(76, t2);
      sub.frequency.exponentialRampToValueAtTime(34, t2 + 1.4);
      subGain.gain.setValueAtTime(0.0001, t2);
      subGain.gain.linearRampToValueAtTime(0.42, t2 + 0.03);
      subGain.gain.exponentialRampToValueAtTime(0.0001, t2 + 1.75);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(t2);
      sub.stop(t2 + 1.85);

      [146.83, 220.0, 293.66, 440.0].forEach(function (freq, idx) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var filter = ctx.createBiquadFilter();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, t2);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, t2);
        filter.frequency.exponentialRampToValueAtTime(1900, t2 + 0.35);
        filter.frequency.exponentialRampToValueAtTime(320, t2 + 1.8);
        gain.gain.setValueAtTime(0.0001, t2);
        gain.gain.linearRampToValueAtTime(0.045, t2 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, t2 + 1.85);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(t2);
        osc.stop(t2 + 1.9);
      });
    } catch (e) {}
  }

  var letters = ['N', 'E', 'X', 'O', 'R', 'A'].map(function (ch, idx) {
    return '<span class="nx-nf-letter" style="animation-delay:' + (140 + idx * 110) + 'ms">' + ch + '</span>';
  }).join('');

  var overlay = document.createElement('div');
  overlay.className = 'nx-netflix-intro';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML =
    '<div class="nx-nf-glow"></div>' +
    '<div class="nx-nf-beams">' +
      '<div class="nx-nf-beam nx-nf-beam-1"></div>' +
      '<div class="nx-nf-beam nx-nf-beam-2"></div>' +
      '<div class="nx-nf-beam nx-nf-beam-3"></div>' +
    '</div>' +
    '<div class="nx-nf-stage">' +
      '<div class="nx-nf-word">' + letters + '</div>' +
      '<div class="nx-nf-sub">See What&#39;s Next.</div>' +
    '</div>' +
    '<button type="button" class="nx-skip-btn" id="nx-intro-skip">Skip →</button>';

  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  // Play TA-DUM immediately (and unlock on first gesture if browser auto-mutes)
  playTaDum();
  overlay.addEventListener('pointerdown', playTaDum, { once: true, passive: true });

  var done = false;
  function finish() {
    if (done) return;
    done = true;
    overlay.classList.add('is-exiting');
    setTimeout(function () {
      window.location.replace('/loading.html');
    }, 480);
  }

  var skipBtn = document.getElementById('nx-intro-skip');
  if (skipBtn) skipBtn.addEventListener('click', finish);
  setTimeout(finish, 3100);
})();
