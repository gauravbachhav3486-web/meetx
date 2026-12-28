const KEY = "meetx.voiceprint";

export function loadVoiceprint(): number[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as number[];
    return Array.isArray(parsed) && parsed.length > 8 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveVoiceprint(print: number[]): void {
  window.localStorage.setItem(KEY, JSON.stringify(print));
}

export function clearVoiceprint(): void {
  window.localStorage.removeItem(KEY);
}

export async function captureVoiceprint(stream: MediaStream, ms = 1800): Promise<number[]> {
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 128;
  src.connect(analyser);
  const bins = analyser.frequencyBinCount;
  const acc = new Float32Array(bins);
  const tmp = new Uint8Array(bins);
  const start = performance.now();
  let frames = 0;
  await new Promise<void>((resolve) => {
    const tick = () => {
      analyser.getByteFrequencyData(tmp);
      for (let i = 0; i < bins; i++) acc[i] += tmp[i] ?? 0;
      frames += 1;
      if (performance.now() - start >= ms) resolve();
      else requestAnimationFrame(tick);
    };
    tick();
  });
  src.disconnect();
  void ctx.close();
  const out: number[] = [];
  const n = Math.max(frames, 1);
  for (let i = 0; i < bins; i++) out.push((acc[i] ?? 0) / n / 255);
  return out;
}

export function compareVoiceprints(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}
