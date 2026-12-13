---
title: PaceFrame — A consent-first reader that adapts to your breathing
published: true
description: An adaptive RSVP reader powered by a real Presage SmartSpectra breathing-rate signal, with bounded pacing, manual fallback, and explicit consent.
tags: devchallenge, presagechallenge, accessibility, javascript
cover_image: https://raw.githubusercontent.com/jeffreyturov-dev/paceframe/main/demo/cover.png
---
*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).*

## What I Built

**PaceFrame** is a one-word-at-a-time (RSVP) reader whose pace responds to a real **SmartSpectra breathing-rate signal**. Instead of turning physiology into a score, it does one small, understandable thing: when the current breathing estimate rises above the session baseline, the words gently slow down; when it falls, the words can quicken within a strict cap.

I built it for people who want a calmer reading interface without surrendering control. You can paste your own text, choose a base speed, pause at any time, switch adaptation off, or ignore the signal entirely and read manually.

This is a new project for Round Two. It targets **Best Accessibility or Wellbeing Use** and **Best Game or Interactive Experience**: the live signal changes the reading experience directly, while consent, confidence, and manual fallback remain visible rather than hidden.

## Demo

**[▶ Watch the 73-second demo video (MP4)](https://github.com/jeffreyturov-dev/paceframe/blob/main/demo/paceframe-demo.mp4)**

[![PaceFrame showing a real SmartSpectra breathing signal and adapted reading pace](https://raw.githubusercontent.com/jeffreyturov-dev/paceframe/main/demo/40-live.png)](https://github.com/jeffreyturov-dev/paceframe/blob/main/demo/paceframe-demo.mp4)

The demo uses a **clearly labelled prerecorded Pexels camera clip**, not a covert capture or a measurement of the operator. SmartSpectra processed **1,621 real metric packets** in the recorded verification run. Low-confidence estimates were excluded; once SDK confidence reached at least 20%, breathing values established a baseline and the adapted WPM visibly changed. The machine-readable evidence is in [`verification/run.json`](https://github.com/jeffreyturov-dev/paceframe/blob/main/verification/run.json).

Public hosting is not required: the app runs locally. The normal **Use my camera** path is implemented for a consenting user; the replay simply makes the integration reproducible for judges without requiring their camera.

## Code

**Repository: [jeffreyturov-dev/paceframe](https://github.com/jeffreyturov-dev/paceframe)**

Quick start with Node.js 20+:

```bash
git clone https://github.com/jeffreyturov-dev/paceframe.git
cd paceframe
npm ci
export SMARTSPECTRA_API_KEY='YOUR_KEY'
npm start
```

Open `http://127.0.0.1:8895`. Check the consent box, then choose your camera or the included replay. The README documents setup, attribution, data handling, tests, and demo reproduction. `npm test` runs five passing unit/static tests; `npm run demo:record -- ./test-artifacts/demo` records the real SDK flow and fails if no real signal, adaptation, or reader progress is observed.

## How It Responds to Human Signals

PaceFrame uses **breathing rate**, with no synthetic metric generator.

The Node server integrates `@smartspectra/node-sdk` **3.4.0** in two modes:

- **Live camera:** the browser obtains permission with `getUserMedia({ video: ..., audio: false })`, converts frames to RGBA, and sends them over a local WebSocket. The server forwards them using `SmartSpectraSDK.sendFrame()` with `useCustomInput()`.
- **Prerecorded replay:** the server passes the attributed MP4 through the official `useFile()` input.

Decoded protobuf metrics are reduced to the latest breathing-rate sample and confidence. Estimates below **20% confidence** do not drive the reader. The first accepted value creates a per-session baseline; bounded deltas then alter the base pace between **72% and 115%**:

```text
higher than baseline  → slower, down to the bounded minimum
near baseline         → approximately the selected base pace
lower than baseline   → faster, up to the bounded maximum
stale/missing signal  → manual pace
adaptation switched off → manual pace
```

The UI always shows the current estimate, baseline, SDK confidence, packet count, selected WPM, adapted WPM, and a plain-language explanation. It does not infer emotion, attention, disease, or health status.

## Prize Categories

### Best Accessibility or Wellbeing Use

PaceFrame is for readers who want an interface that can gently respond without taking control away. The base-speed slider, play/pause controls, manual mode, bounded adaptation, confidence display, and immediate erase action make the system legible and reversible. It is a reflective reading experiment—not a diagnostic, treatment, or medical decision tool.

### Best Game or Interactive Experience

The interaction is the signal itself: the same passage can move differently from moment to moment because real SDK output changes word timing. The reader provides immediate visual feedback, while the caps keep the experience usable rather than turning noisy measurements into dramatic jumps.

## Consent and Data Handling

| Area | Implementation |
|---|---|
| **Camera consent** | No capture or replay processing starts until the user checks an explicit consent box and selects a source. Live mode also requires the browser's own camera permission. |
| **Collection** | Camera only; the app never requests microphone access. Live frames travel from the browser to the locally bound Node server for SmartSpectra processing. |
| **Reading text** | Stays in the browser tab. It is not sent to the Node server. |
| **Storage and retention** | No account, database, analytics, cookies, raw-video recording, or app-side biometric history. Signal state and baseline are held in memory for the current session only. |
| **Deletion** | **End signal & erase** stops capture, destroys the SDK session, clears metric state, and restores manual control. Closing the server ends the process. |
| **Sharing** | No social/sharing feature and no third-party browser assets. Presage processes the selected camera input and returns measurements under its service terms. |
| **SDK telemetry** | Explicitly disabled with `enableTelemetry: false`. The API key remains server-side. |
| **Optional AI services** | None: no LLM, recommendation engine, diagnosis, or automated decision-making. |
| **Demo media** | The Pexels source, transformation, and license are disclosed in `ATTRIBUTION.md`. It is prerecorded stock footage and is not represented as a live measurement of the operator. |

The server binds to `127.0.0.1` by default. The README explicitly warns against exposing it publicly without authentication, TLS, access controls, and a privacy review.

PaceFrame does not diagnose, treat, assess health, or perform covert monitoring. It is a small experiment in making a live signal useful while keeping the human in charge.
