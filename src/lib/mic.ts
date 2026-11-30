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
          const type = rec.mimeType || mimeType || "audio/webm";
          const blob = new Blob(chunks, { type });
          resolve({ audio: await toBase64(blob), mimeType: type, seconds: (performance.now() - started) / 1000 });
        };
        rec.stop();
      }),
  };
}

export type Mic = Awaited<ReturnType<typeof openMic>>;
