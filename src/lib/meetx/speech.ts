type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getRecognition(): SpeechRec | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    (window as unknown as { SpeechRecognition?: new () => SpeechRec }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
  if (!Ctor) return null;
  return new Ctor();
}

export function speechSupported(): boolean {
  return getRecognition() !== null;
}

function pickVoice(text: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const hindi = /[\u0900-\u097F]/.test(text) || /\b(haan|namaste|kya|hai|aap|main)\b/i.test(text);
  if (hindi) {
    return (
      voices.find((v) => /hi(-|_)IN/i.test(v.lang)) ??
      voices.find((v) => /hindi/i.test(v.name)) ??
      voices.find((v) => /en(-|_)IN/i.test(v.lang))
    );
  }
  return (
    voices.find((v) => /en(-|_)IN/i.test(v.lang)) ??
    voices.find((v) => /en/i.test(v.lang) && /male|daniel|david|ravi|google uk english male/i.test(v.name)) ??
    voices.find((v) => /^en/i.test(v.lang))
  );
}

const WAKE = /\b(ok(?:ay)?|hey|hi)\s+aura\b/i;
const COMMAND_WINDOW_MS = 8000;

let ignoreUntil = 0;
let lastCommand = "";
let lastCommandAt = 0;

/** Ignore the microphone while AURA is speaking, so it does not hear itself. */
export function holdListening(ms: number): void {
  ignoreUntil = Math.max(ignoreUntil, Date.now() + ms);
}

export function speak(text: string): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  holdListening(Math.min(9000, 700 + text.length * 55));
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.94;
  u.pitch = 0.92;
  u.volume = 1;
  const preferred = pickVoice(text);
  if (preferred) u.voice = preferred;
  window.speechSynthesis.speak(u);
}

export function startWakeListener(opts: {
  onWake: () => void;
  onCommand: (text: string) => void;
  onStatus: (status: "idle" | "listening" | "command") => void;
}): () => void {
  const rec = getRecognition();
  if (!rec) return () => {};

  let stopped = false;
  let mode: "listening" | "command" = "listening";
  let commandBuf = "";
  let commandUntil = 0;

  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = "en-IN";

  const fire = (text: string) => {
    const cleaned = text.replace(WAKE, "").trim();
    if (!cleaned) return;
    const now = Date.now();
    if (cleaned === lastCommand && now - lastCommandAt < 2500) return;
    lastCommand = cleaned;
    lastCommandAt = now;
    mode = "listening";
    commandBuf = "";
    commandUntil = 0;
    opts.onStatus("listening");
    opts.onCommand(cleaned);
  };

  rec.onresult = (ev) => {
    if (Date.now() < ignoreUntil) return;
    let chunk = "";
    let finalChunk = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const piece = ev.results[i];
      if (!piece) continue;
      chunk += piece[0].transcript;
      if (piece.isFinal) finalChunk += piece[0].transcript;
    }
    if (mode === "listening" && WAKE.test(chunk)) {
      mode = "command";
      commandUntil = Date.now() + COMMAND_WINDOW_MS;
      commandBuf = "";
      opts.onStatus("command");
      opts.onWake();
    }
    if (mode === "command") {
      const source = finalChunk || chunk;
      const stripped = source.replace(WAKE, "").trim();
      if (stripped) {
        commandBuf = stripped;
        if (finalChunk.trim()) fire(commandBuf);
      }
    }
  };

  rec.onerror = (ev) => {
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
      stopped = true;
      opts.onStatus("idle");
    }
  };

  rec.onend = () => {
    if (stopped) return;
    if (mode === "command" && commandBuf.trim() && Date.now() >= ignoreUntil) {
      fire(commandBuf);
    } else if (mode === "command" && Date.now() > commandUntil) {
      mode = "listening";
      commandBuf = "";
      opts.onStatus("listening");
    }
    try {
      rec.start();
    } catch {
      /* already started */
    }
  };

  opts.onStatus("listening");
  try {
    rec.start();
  } catch {
    opts.onStatus("idle");
  }

  return () => {
    stopped = true;
    opts.onStatus("idle");
    try {
      rec.stop();
    } catch {
      /* ignore */
    }
  };
}
