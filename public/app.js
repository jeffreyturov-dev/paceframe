'use strict';

const $ = (id) => document.getElementById(id);
const state = {
  ws: null, stream: null, frameTimer: null, mode: null, breathing: null,
  baseline: null, lastBreathingAt: 0, packets: 0, reading: false,
  words: [], wordIndex: 0, readTimer: null, toastTimer: null,
};

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3500);
}
function loadPassage() {
  state.words = $('passage').value.trim().split(/\s+/).filter(Boolean).slice(0, 5000);
  state.wordIndex = 0;
  renderWord();
}
function renderWord() {
  const total = state.words.length;
  $('current-word').textContent = total ? state.words[Math.min(state.wordIndex, total - 1)] : 'Ready?';
  $('word-count').textContent = `${total ? Math.min(state.wordIndex + 1, total) : 0} / ${total} WORDS`;
  const percent = total ? (state.wordIndex / total) * 100 : 0;
  $('progress').style.width = `${percent}%`;
  document.querySelector('.progress-track').setAttribute('aria-valuenow', String(Math.round(percent)));
}
function currentPace() {
  const manual = Number($('manual-wpm').value);
  const fresh = state.breathing && Date.now() - state.lastBreathingAt < 5000;
  if (!$('adaptive').checked || state.baseline == null || !fresh) return { wpm: manual, source: 'manual', delta: null };
  const delta = Math.max(-8, Math.min(8, state.breathing.value - state.baseline));
  const factor = Math.max(0.72, Math.min(1.15, 1 - delta * 0.04));
  return { wpm: Math.round(manual * factor), source: 'live-breathing', delta };
}
function renderPace() {
  const pace = currentPace();
  $('manual-output').textContent = `${$('manual-wpm').value} WPM`;
  $('adapted-wpm').textContent = String(pace.wpm);
  $('baseline').textContent = state.baseline == null ? '—' : `${state.baseline.toFixed(1)} br/min`;
  $('breathing').textContent = state.breathing ? state.breathing.value.toFixed(1) : '—';
  $('confidence').textContent = state.breathing?.confidence == null ? '—' : `${Math.round(state.breathing.confidence)}%`;
  $('packets').textContent = String(state.packets);
  const live = pace.source === 'live-breathing';
  $('signal-light').classList.toggle('live', Boolean(live));
  document.body.dataset.signalLive = String(live);
  if (live) {
    const direction = pace.delta > 0.5 ? 'slowing' : pace.delta < -0.5 ? 'quickening' : 'holding near base';
    $('pace-explanation').textContent = `Live breathing is ${pace.delta >= 0 ? '+' : ''}${pace.delta.toFixed(1)} br/min from baseline: ${direction} to ${pace.wpm} WPM.`;
  } else {
    $('pace-explanation').textContent = state.baseline == null
      ? 'Enable a signal to create a baseline. Until then, only your base pace is used.'
      : 'Manual pace active. Adaptive mode is off or the live breathing is stale; no value is fabricated.';
  }
}
function scheduleWord() {
  clearTimeout(state.readTimer);
  if (!state.reading || !state.words.length) return;
  if (state.wordIndex >= state.words.length - 1) {
    state.reading = false;
    $('play').textContent = 'Read again';
    state.wordIndex = state.words.length;
    $('progress').style.width = '100%';
    return;
  }
  state.readTimer = setTimeout(() => {
    state.wordIndex += 1;
    renderWord();
    scheduleWord();
  }, 60000 / currentPace().wpm);
}
function toggleReading() {
  if (!state.words.length || state.wordIndex >= state.words.length) loadPassage();
  state.reading = !state.reading;
  $('play').textContent = state.reading ? 'Pause' : 'Continue reading';
  scheduleWord();
}
function connectWS() {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  state.ws = new WebSocket(`${protocol}://${location.host}/ws`);
  state.ws.binaryType = 'arraybuffer';
  state.ws.onmessage = (event) => {
    if (typeof event.data !== 'string') return;
    const message = JSON.parse(event.data);
    if (message.type === 'metrics') {
      state.packets = message.packets || 0;
      if (message.breathing && Number.isFinite(message.breathing.value)) {
        state.breathing = message.breathing;
        state.lastBreathingAt = Date.now();
        if (state.baseline == null) {
          state.baseline = message.breathing.value;
          toast(`Baseline captured: ${state.baseline.toFixed(1)} br/min · adaptive pace is live`);
        }
      }
      $('signal-status').textContent = `${state.mode === 'file' ? 'Replay' : 'Camera'} · real SmartSpectra metrics`;
      renderPace();
    } else if (message.type === 'status') {
      if (message.name === 'kIdle') $('signal-status').textContent = 'Signal off · manual pace active';
    } else if (['error', 'warning'].includes(message.type)) {
      toast(message.message || message.name || 'Signal warning');
    } else if (message.type === 'validation' && message.hint) {
      $('signal-status').textContent = message.hint;
    }
  };
  state.ws.onclose = () => setTimeout(connectWS, 1500);
}
async function startSession(mode) {
  if (!$('consent').checked) return;
  clearSignal();
  state.mode = mode;
  $('mode-label').textContent = mode === 'file' ? 'REPLAY · REAL SDK' : 'LIVE CAMERA · REAL SDK';
  $('signal-status').textContent = 'Starting SmartSpectra… breathing needs usable video';
  $('stop').disabled = false;
  $('start-camera').disabled = true;
  $('start-demo').disabled = true;
  try {
    const response = await fetch('/api/session/start', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not start signal');
    if (mode === 'camera') {
      state.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360, facingMode: 'user' }, audio: false });
      $('source-video').srcObject = state.stream;
      await $('source-video').play();
      $('source-video').classList.add('visible');
      state.frameTimer = setInterval(sendFrame, 100);
    } else {
      $('source-video').src = '/demo-video';
      $('source-video').loop = true;
      await $('source-video').play();
      $('source-video').classList.add('visible');
    }
    toast(mode === 'file' ? 'Synthetic research replay started · real SDK processing' : 'Camera started after your consent');
  } catch (error) {
    toast(error.message);
    await stopSession();
  } finally {
    $('start-camera').disabled = !$('consent').checked;
    $('start-demo').disabled = !$('consent').checked;
  }
}
function sendFrame() {
  if (!state.stream || state.ws?.readyState !== WebSocket.OPEN) return;
  const canvas = $('frame-canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage($('source-video'), 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const buffer = new ArrayBuffer(16 + pixels.length);
  const view = new DataView(buffer);
  view.setUint32(0, 0x50414345);
  view.setUint16(4, canvas.width);
  view.setUint16(6, canvas.height);
  view.setBigUint64(8, BigInt(Math.round(performance.now() * 1000)));
  new Uint8Array(buffer, 16).set(pixels);
  state.ws.send(buffer);
}
function clearSignal() {
  clearInterval(state.frameTimer);
  state.frameTimer = null;
  if (state.stream) for (const track of state.stream.getTracks()) track.stop();
  state.stream = null;
  $('source-video').pause();
  $('source-video').removeAttribute('src');
  $('source-video').srcObject = null;
  $('source-video').load();
  $('source-video').classList.remove('visible');
  state.breathing = null;
  state.baseline = null;
  state.lastBreathingAt = 0;
  state.packets = 0;
  renderPace();
}
async function stopSession() {
  clearSignal();
  state.mode = null;
  $('mode-label').textContent = 'MANUAL READER';
  $('signal-status').textContent = 'Signal off · manual pace active';
  $('stop').disabled = true;
  try { await fetch('/api/session/stop', { method: 'POST' }); } catch {}
  toast('Signal ended · metrics and camera state erased');
}
$('consent').addEventListener('change', () => {
  $('start-camera').disabled = !$('consent').checked;
  $('start-demo').disabled = !$('consent').checked;
});
$('start-camera').addEventListener('click', () => startSession('camera'));
$('start-demo').addEventListener('click', () => startSession('file'));
$('stop').addEventListener('click', stopSession);
$('play').addEventListener('click', toggleReading);
$('restart').addEventListener('click', () => { state.reading = false; clearTimeout(state.readTimer); loadPassage(); $('play').textContent = 'Start reading'; });
$('manual-wpm').addEventListener('input', renderPace);
$('adaptive').addEventListener('change', renderPace);
$('passage').addEventListener('change', loadPassage);
setInterval(renderPace, 1000);
window.addEventListener('beforeunload', () => { if (state.stream) for (const track of state.stream.getTracks()) track.stop(); });
loadPassage();
renderPace();
connectWS();
