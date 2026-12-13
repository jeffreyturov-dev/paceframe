'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { MetricsState, cleanSample, pacingParameters } = require('../lib/metrics');

test('cleanSample preserves null and rejects non-numeric breathing values', () => {
  assert.equal(cleanSample(null), null);
  assert.equal(cleanSample({ value: 'not-a-number' }), null);
  assert.equal(cleanSample({ value: 13.7, confidence: 0.1 }), null);
  assert.deepEqual(cleanSample({ value: 13.7, confidence: 0.53, stable: true, timestamp: 12 }), {
    value: 13.7, confidence: 0.53, stable: true, timestamp: 12,
  });
});

test('MetricsState consumes real-shaped breathing packets and erases completely', () => {
  const state = new MetricsState();
  const snapshot = state.ingest({ breathing: { rate: [{ value: 13.7, confidence: 0.53 }] } });
  assert.equal(snapshot.breathing.value, 13.7);
  assert.equal(snapshot.breathing.confidence, 0.53);
  assert.equal(snapshot.packets, 1);
  state.reset();
  assert.deepEqual(state.snapshot(), { packets: 0, firstSignalAt: null, breathing: null });
});

test('pace remains manual without a baseline or when adaptive mode is off', () => {
  const metrics = { breathing: { value: 15, confidence: 50 } };
  assert.deepEqual(pacingParameters(metrics, null, 180), { wpm: 180, source: 'manual', delta: null, baselineBreathing: null });
  assert.equal(pacingParameters(metrics, 14, 180, false).source, 'manual');
});

test('live breathing slows elevated readings and permits bounded faster readings', () => {
  const elevated = pacingParameters({ breathing: { value: 18, confidence: 50 } }, 14, 200);
  const lower = pacingParameters({ breathing: { value: 11, confidence: 50 } }, 14, 200);
  assert.equal(elevated.source, 'live-breathing');
  assert.ok(elevated.wpm < 200);
  assert.ok(lower.wpm > 200);
  assert.ok(pacingParameters({ breathing: { value: 100 } }, 14, 300).wpm >= 216);
  assert.ok(pacingParameters({ breathing: { value: 1 } }, 14, 300).wpm <= 345);
});

test('camera and replay are consent-gated and app loads no third-party browser assets', () => {
  const html = fs.readFileSync(`${__dirname}/../public/index.html`, 'utf8');
  const app = fs.readFileSync(`${__dirname}/../public/app.js`, 'utf8');
  assert.match(html, /id="start-camera" disabled/);
  assert.match(html, /id="start-demo" disabled/);
  assert.match(html, /id="consent" type="checkbox"/);
  assert.doesNotMatch(html, /<(?:script|img|iframe)[^>]+(?:src)=["']https?:/i);
  assert.match(app, /getUserMedia\(\{ video:/);
  assert.match(app, /audio: false/);
  assert.doesNotMatch(app, /localStorage|sessionStorage|navigator\.sendBeacon/);
});
