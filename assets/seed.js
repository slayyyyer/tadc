/* 🌱 Seeded randomness, shared by the acts that grow something from a seed.
 * hashSeed turns any string into a 32-bit seed, mulberry32 turns a seed into a repeatable random stream,
 * and seedLabel is the six-character label the acts print in their seed chips and save into pictures.
 * Same seed, same drawing — in Node (require) and in the browser (window.TADCSeed). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TADCSeed = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function hashSeed(text) {
    const s = String(text == null ? '' : text);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = Number(seed) >>> 0;
    return function random() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const seedLabel = (seed) => (Number(seed) >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(-6);

  return { hashSeed, mulberry32, seedLabel };
});
