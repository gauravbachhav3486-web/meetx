export type CallQuality = "hd" | "balanced" | "saver";

export const QUALITY_LABEL: Record<CallQuality, string> = {
  hd: "HD",
  balanced: "Balanced",
  saver: "Data saver",
};

const VIDEO_CAPTURE: Record<CallQuality, MediaTrackConstraints> = {
  hd: {
    facingMode: "user",
    width: { min: 640, ideal: 1920, max: 1920 },
    height: { min: 360, ideal: 1080, max: 1080 },
    frameRate: { min: 15, ideal: 30, max: 30 },
    aspectRatio: { ideal: 16 / 9 },
  },
  balanced: {
    facingMode: "user",
    width: { min: 640, ideal: 1280, max: 1280 },
    height: { min: 360, ideal: 720, max: 720 },
    frameRate: { min: 15, ideal: 30, max: 30 },
    aspectRatio: { ideal: 16 / 9 },
  },
  saver: {
    facingMode: "user",
    width: { ideal: 640, max: 640 },
    height: { ideal: 360, max: 360 },
    frameRate: { ideal: 24, max: 24 },
  },
};

export const MEDIA_PROFILE: Record<
  CallQuality,
  { videoMaxBitrate: number; audioMaxBitrate: number; maxFramerate: number }
> = {
  hd: { videoMaxBitrate: 2_800_000, audioMaxBitrate: 128_000, maxFramerate: 30 },
  balanced: { videoMaxBitrate: 1_500_000, audioMaxBitrate: 96_000, maxFramerate: 30 },
  saver: { videoMaxBitrate: 450_000, audioMaxBitrate: 48_000, maxFramerate: 24 },
};

function audioConstraints(noiseSuppression: boolean): MediaTrackConstraints {
  return {
    echoCancellation: true,
    noiseSuppression,
    autoGainControl: true,
    channelCount: { ideal: 1 },
    sampleRate: { ideal: 48000 },
  };
}

export async function requestMedia(
  kind: "audio" | "video",
  opts: { quality?: CallQuality; noiseSuppression?: boolean } = {},
): Promise<MediaStream> {
  const quality = opts.quality ?? "hd";
  const noiseSuppression = opts.noiseSuppression ?? true;
  const audio = audioConstraints(noiseSuppression);
  const video = kind === "video" ? VIDEO_CAPTURE[quality] : false;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio, video });
  } catch {
    if (kind === "video") {
      stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
    } else {
      throw new Error("Microphone was blocked");
    }
  }
  await polishTracks(stream, { quality, noiseSuppression });
  return stream;
}

export async function polishTracks(
  stream: MediaStream,
  opts: { quality?: CallQuality; noiseSuppression?: boolean } = {},
): Promise<void> {
  const quality = opts.quality ?? "hd";
  const noiseSuppression = opts.noiseSuppression ?? true;
  for (const track of stream.getAudioTracks()) {
    track.contentHint = "speech";
    try {
      await track.applyConstraints(audioConstraints(noiseSuppression));
    } catch {
      /* device may reject a constraint; keep the track */
    }
  }
  for (const track of stream.getVideoTracks()) {
    track.contentHint = "motion";
    try {
      await track.applyConstraints(VIDEO_CAPTURE[quality]);
    } catch {
      /* keep closest resolution the camera allowed */
    }
  }
}

export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((t) => t.stop());
}

export function setTrackEnabled(stream: MediaStream | null, kind: "audio" | "video", enabled: boolean): void {
  stream?.getTracks().forEach((t) => {
    if (t.kind === kind) t.enabled = enabled;
  });
}

export async function queryPermission(name: "camera" | "microphone"): Promise<PermissionState | "unsupported"> {
  if (!navigator.permissions?.query) return "unsupported";
  try {
    const status = await navigator.permissions.query({ name } as PermissionDescriptor);
    return status.state;
  } catch {
    return "unsupported";
  }
}

export function preferCallCodecs(pc: RTCPeerConnection): void {
  const prefer = (kind: "audio" | "video", mime: string[]) => {
    const cap = RTCRtpSender.getCapabilities?.(kind);
    if (!cap?.codecs?.length) return;
    const ranked = [...cap.codecs].sort((a, b) => {
      const ia = mime.findIndex((m) => a.mimeType.toLowerCase() === m);
      const ib = mime.findIndex((m) => b.mimeType.toLowerCase() === m);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    for (const t of pc.getTransceivers()) {
      if (t.sender.track?.kind === kind || t.receiver.track?.kind === kind) {
        try {
          t.setCodecPreferences(ranked);
        } catch {
          /* Safari may ignore */
        }
      }
    }
  };
  prefer("audio", ["audio/opus"]);
  prefer("video", ["video/VP9", "video/H264", "video/VP8"]);
}

export async function tuneSenders(
  pc: RTCPeerConnection,
  quality: CallQuality = "hd",
): Promise<void> {
  preferCallCodecs(pc);
  const profile = MEDIA_PROFILE[quality];
  for (const sender of pc.getSenders()) {
    const track = sender.track;
    if (!track) continue;
    if (track.kind === "audio") track.contentHint = "speech";
    if (track.kind === "video" && track.contentHint !== "detail") track.contentHint = "motion";
    try {
      const params = sender.getParameters();
      if (!params.encodings?.length) params.encodings = [{}];
      const enc = params.encodings[0]!;
      if (track.kind === "video") {
        enc.maxBitrate = profile.videoMaxBitrate;
        enc.maxFramerate = profile.maxFramerate;
        enc.scaleResolutionDownBy = 1;
      } else {
        enc.maxBitrate = profile.audioMaxBitrate;
      }
      await sender.setParameters(params);
    } catch {
      /* parameters can be immutable until the transceiver is live */
    }
  }
}
