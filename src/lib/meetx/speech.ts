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

export function speak(text: string): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.94;
  u.pitch = 0.92;
  u.volume = 1;
  const preferred = pickVoice(text);
  if (preferred) u.voice = preferred;
  window.speechSynthesis.speak(u);
}

const WAKE = /\b(ok(?:ay)?|hey|hi)\s+aura\b/i;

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

  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = "en-IN";

  rec.onresult = (ev) => {
    let chunk = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const piece = ev.results[i];
      if (!piece) continue;
      chunk += piece[0].transcript;
      if (mode === "listening") {
        if (WAKE.test(chunk)) {
          mode = "command";
          commandBuf = "";
          opts.onStatus("command");
          opts.onWake();
        }
      } else if (piece.isFinal) {
        commandBuf = (commandBuf + " " + piece[0].transcript).trim();
      }
    }
    if (mode === "command") {
      const stripped = chunk.replace(WAKE, "").trim();
      if (stripped) commandBuf = stripped;
    }
  };

  rec.onerror = () => {
    // Restart on no-speech / aborted; ignore permission errors.
  };

  rec.onend = () => {
    if (stopped) return;
    if (mode === "command" && commandBuf.trim()) {
      const text = commandBuf.trim();
      commandBuf = "";
      mode = "listening";
      opts.onStatus("listening");
      opts.onCommand(text);
    } else {
      mode = "listening";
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
    /* ignore */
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
