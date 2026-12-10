const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const tones = {
  select: [[480, 640, 0, 0.14, 0.18, 'sine']],
  tap: [[260, 116, 0, 0.10, 0.13, 'triangle']],
  break: [[370, 230, 0, 0.11, 0.11, 'triangle'], [720, 465, 0.035, 0.13, 0.08, 'sine']],
  beep: [[710, 690, 0, 0.16, 0.12, 'sine']],
  gem: [[625, 625, 0, 0.18, 0.15, 'sine'], [835, 835, 0.072, 0.21, 0.11, 'sine']],
  rest: [[330, 330, 0, 0.31, 0.12, 'sine'], [262, 262, 0.22, 0.4, 0.10, 'sine']],
  schoolBell: [[523.25, 523.25, 0.08, 0.68, 0.085, 'sine'],
    [659.25, 659.25, 0.52, 0.81, 0.070, 'sine'], [587.33, 587.33, 1.01, 1.05, 0.063, 'sine']],
  soft: [[300, 280, 0, 0.12, 0.08, 'sine']],
};
// 8 kHz、8 bit、1サンプルの無音 WAV。音量を変えずに再生を準備する。
const silentWav = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQEAAACAAA==';
const voiceFiles = new Map();
let context;
let volume = 0.35;
let voiceToken = 0;
let activeBuffer;
let media;
let mediaUnlocked = false;
let mediaWarming;
let activeUtterance;
let speechPrepared = false;
let mediaAttempted = false;
let pendingVoice;
let notice;

export function setVolume(percent) {
  volume = percent / 100;
}

function audioContext() {
  try {
    if (AudioContextClass) context ??= new AudioContextClass();
  } catch {
    // Web Audio が使えない場合は audio 要素を使う。
  }
  return context;
}

function fetchVoice(path) {
  if (!voiceFiles.has(path)) {
    const bytes = fetch(path).then((response) => response.ok ? response.arrayBuffer() : null).catch(() => null);
    voiceFiles.set(path, { bytes });
  }
  return voiceFiles.get(path);
}

function decodeVoice(path) {
  const file = fetchVoice(path);
  if (!context) return Promise.resolve(null);
  file.decoded ??= file.bytes.then((bytes) => bytes && context.decodeAudioData(bytes.slice(0))).catch(() => null);
  return file.decoded;
}

export function preloadVoices(items) {
  for (const { voice } of items) {
    if (voice) fetchVoice(voice);
    if (voice && context) void decodeVoice(voice);
  }
}

function askForTouch(request) {
  pendingVoice = request;
  if (notice) return;
  notice = document.createElement('p');
  notice.className = 'sound-notice';
  notice.dataset.gazeIgnore = '';
  notice.setAttribute('role', 'status');
  notice.textContent = 'おとを だすには、がめんを 1かい タッチしてください（せんせい）';
  document.body.append(notice);
}

function clearNotice() {
  pendingVoice = undefined;
  notice?.remove();
  notice = undefined;
}

function replayPending() {
  if (!pendingVoice) return;
  const request = pendingVoice;
  clearNotice();
  void playVoice(request);
}

function prepareSpeech() {
  if (speechPrepared || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  try {
    const voice = japaneseVoice();
    speechSynthesis.resume();
    // iPad は、最初の読み上げを「画面にふれた瞬間」に始めないと、あとで読ませてくれない。
    // 声の一覧がまだ空でも、日本語を指定して無音で1回読んでおく（2026-12-10 よむ が無音だったため）
    const silence = new SpeechSynthesisUtterance('あ');
    silence.lang = 'ja-JP';
    if (voice) silence.voice = voice;
    silence.volume = 0;
    speechSynthesis.speak(silence);
    speechPrepared = true;
  } catch {
    // 次の操作で再度準備する。
  }
}

function unlock(event) {
  if (!event.isTrusted) return;
  const ready = audioContext();
  if (ready && ready.state !== 'running') {
    // Safari では resume と無音の再生を操作イベントの中で始める。
    void ready.resume().then(() => {
      if (ready.state === 'running') replayPending();
    }).catch(() => {});
    try {
      const silence = ready.createBufferSource();
      silence.buffer = ready.createBuffer(1, 1, ready.sampleRate);
      silence.connect(ready.destination);
      silence.onended = () => silence.disconnect();
      silence.start();
    } catch {
      // audio 要素の準備も同じ操作の中で試す。
    }
  }
  prepareSpeech();
  if (!mediaUnlocked && !mediaWarming) {
    media ??= new Audio();
    media.src = silentWav;
    mediaWarming = media.play().then(() => {
      mediaUnlocked = true;
    }).catch(() => {}).finally(() => {
      mediaAttempted = true;
      mediaWarming = undefined;
      if (mediaUnlocked || speechPrepared) replayPending();
    });
  }
  for (const path of voiceFiles.keys()) void decodeVoice(path);
  if (ready?.state === 'running' || mediaUnlocked || (speechPrepared && !pendingVoice?.voice)) replayPending();
}

for (const event of ['pointerdown', 'touchend', 'click', 'keydown']) {
  addEventListener(event, unlock, { capture: true, passive: true });
}

export async function playEffect(name) {
  const ready = context;
  if (!volume || !tones[name] || ready?.state !== 'running' || document.hidden) return;
  const now = ready.currentTime;
  for (const [from, to, delay, length, level, type] of tones[name]) {
    const start = now + delay;
    const oscillator = ready.createOscillator();
    const envelope = ready.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(level * volume, start + 0.026);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(envelope).connect(ready.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.01);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  }
}

export function stopVoice() {
  voiceToken += 1;
  clearNotice();
  if (activeBuffer) {
    activeBuffer.stop();
    activeBuffer = undefined;
  }
  if (mediaUnlocked) media.pause();
  if (activeUtterance && window.speechSynthesis) speechSynthesis.cancel();
  activeUtterance = undefined;
}

function japaneseVoice() {
  const voices = speechSynthesis.getVoices().filter((voice) => /^ja\b/i.test(voice.lang));
  return voices.find((voice) => voice.localService) || voices[0];
}

function speakJapanese(words, token, waitForVoices = true) {
  if (voiceToken !== token || !words || !speechPrepared) return;
  try {
    const voice = japaneseVoice();
    // 日本語の声が一覧に見つからなくても、ja-JP を指定して読む（端末がふつうの日本語の声を選ぶ）
    void waitForVoices;
    const utterance = new SpeechSynthesisUtterance(words);
    utterance.lang = 'ja-JP';
    if (voice) utterance.voice = voice;
    utterance.rate = 0.88;
    utterance.volume = 0.75;
    utterance.onend = utterance.onerror = () => {
      if (activeUtterance === utterance) activeUtterance = undefined;
    };
    activeUtterance = utterance;
    speechSynthesis.speak(utterance);
  } catch {
    // 読み上げが使えない端末でも画面のことばは表示する。
  }
}

async function playVoice(request) {
  const { voice, words, token } = request;
  const ready = context;
  if (voice && ready?.state === 'running') {
    const buffer = await decodeVoice(voice);
    if (token !== voiceToken) return;
    if (buffer && ready.state === 'running') {
      try {
        const source = ready.createBufferSource();
        const gain = ready.createGain();
        source.buffer = buffer;
        gain.gain.value = 0.72;
        source.connect(gain).connect(ready.destination);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
          if (activeBuffer === source) activeBuffer = undefined;
        };
        source.start();
        activeBuffer = source;
        return;
      } catch {
        // audio 要素で同じ声を再生する。
      }
    }
  }
  if (voice && mediaUnlocked) {
    try {
      media.volume = 0.72;
      media.src = voice;
      await media.play();
      return;
    } catch (error) {
      if (token !== voiceToken) return;
      if (error.name === 'NotAllowedError') mediaUnlocked = false;
    }
  }
  if (token !== voiceToken) return;
  if (speechPrepared && (!voice || ready?.state === 'running' || mediaAttempted)) {
    speakJapanese(words, token);
  } else if (ready?.state !== 'running' && !mediaUnlocked) {
    askForTouch(request);
  }
}

export function speak({ voice, reading, text } = {}) {
  stopVoice();
  const words = reading || text;
  if (voice || words) void playVoice({ voice, words, token: voiceToken });
}
