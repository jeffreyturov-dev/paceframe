'use strict';

function cleanSample(sample) {
  if (!sample || sample.value == null || !Number.isFinite(Number(sample.value))) return null;
  // Never anchor or adapt a reading session to a very-low-confidence estimate.
  if (sample.confidence !== undefined && Number(sample.confidence) < 0.2) return null;
  return {
    value: Number(sample.value),
    confidence: sample.confidence == null ? null : Number(sample.confidence),
    stable: sample.stable === true,
    timestamp: sample.timestamp == null ? null : Number(sample.timestamp),
  };
}

class MetricsState {
  constructor() { this.reset(); }
  reset() {
    this.breathing = null;
    this.packets = 0;
    this.firstSignalAt = null;
  }
  ingest(metrics) {
    if (!metrics || Buffer.isBuffer(metrics)) return null;
    this.packets += 1;
    const breathing = cleanSample(metrics.breathing?.rate?.at(-1));
    if (breathing) this.breathing = breathing;
    if (this.firstSignalAt === null && this.breathing) this.firstSignalAt = Date.now();
    return this.snapshot();
  }
  snapshot() {
    return { packets: this.packets, firstSignalAt: this.firstSignalAt, breathing: this.breathing };
  }
}

function pacingParameters(metrics, baselineBreathing, manualWpm, adaptive = true) {
  const base = Math.max(60, Math.min(360, Number(manualWpm) || 180));
  const breathing = metrics?.breathing?.value;
  if (!adaptive || baselineBreathing == null || !Number.isFinite(breathing)) {
    return { wpm: base, source: 'manual', delta: null, baselineBreathing: baselineBreathing ?? null };
  }
  const delta = Math.max(-8, Math.min(8, breathing - baselineBreathing));
  const factor = Math.max(0.72, Math.min(1.15, 1 - delta * 0.04));
  return {
    wpm: Math.round(base * factor),
    source: 'live-breathing',
    delta,
    baselineBreathing,
    confidence: metrics.breathing.confidence,
  };
}

module.exports = { MetricsState, cleanSample, pacingParameters };
