export type Clip = { audio: string; mimeType: string; seconds: number };

export class MicError extends Error {
  kind: "denied" | "unsupported";
  constructor(kind: "denied" | "unsupported") {
    super(kind);
    this.kind = kind;
  }
}

function pickMime() {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "";
}

// Keep each upload under ~3 MB so it fits a serverless request body even as base64.
const MAX_WAV_BYTES = 3_000_000;

// Gemini reads WAV reliably; browser WebM clips sometimes stall it. Decode, mix to mono,
// resample to 16 kHz (lower for long walks) and write 16-bit PCM.
async function toWav(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer()).finally(() => void ctx.close());
  const rate = Math.max(8000, Math.min(16000, Math.floor(MAX_WAV_BYTES / 2 / Math.max(1, decoded.duration))));
  const frames = Math.ceil(decoded.duration * rate);
  const offline = new OfflineAudioContext(1, frames, rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  const pcm = (await offline.startRendering()).getChannelData(0);

  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const ascii = (at: number, str: string) => {
    for (let i = 0; i < str.length; i++) out.setUint8(at + i, str.charCodeAt(i));
  };
  ascii(0, "RIFF");
  out.setUint32(4, 36 + pcm.length * 2, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  ascii(36, "data");
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i]));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}

async function toBase64(blob: Blob): Promise<string> {
  const url: string = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  return url.slice(url.indexOf(",") + 1);
}

// Records the mic and reports loudness (0..1) every 100 ms for meters and silence detection.
export async function openMic(onLevel?: (level: number) => void) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new MicError("unsupported");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch {
    throw new MicError("denied");
  }

  const mimeType = pickMime();
  const rec = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 32000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start(1000);
  const started = performance.now();

  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    onLevel?.(Math.min(1, Math.sqrt(sum / buf.length) * 6));
  }, 100);

  const release = () => {
    clearInterval(timer);
    for (const t of stream.getTracks()) t.stop();
    void ctx.close();
  };

  return {
    elapsed: () => (performance.now() - started) / 1000,
    cancel: () => {
      rec.onstop = null;
      if (rec.state !== "inactive") rec.stop();
      release();
    },
    stop: () =>
      new Promise<Clip>((resolve) => {
        rec.onstop = async () => {
          release();
          const seconds = (performance.now() - started) / 1000;
          const raw = new Blob(chunks, { type: rec.mimeType || mimeType || "audio/webm" });
          const wav = await toWav(raw).catch(() => null);
          const blob = wav ?? raw;
          resolve({ audio: await toBase64(blob), mimeType: blob.type, seconds });
        };
        rec.stop();
      }),
  };
}

export type Mic = Awaited<ReturnType<typeof openMic>>;
