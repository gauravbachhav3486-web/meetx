import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CallQuality } from "./media";

type MeetSettings = {
  auraListen: boolean;
  voiceId: boolean;
  preferCam: boolean;
  preferMic: boolean;
  callQuality: CallQuality;
  noiseSuppression: boolean;
  setAuraListen: (v: boolean) => void;
  setVoiceId: (v: boolean) => void;
  setPreferCam: (v: boolean) => void;
  setPreferMic: (v: boolean) => void;
  setCallQuality: (v: CallQuality) => void;
  setNoiseSuppression: (v: boolean) => void;
};

export const useMeetSettings = create<MeetSettings>()(
  persist(
    (set) => ({
      auraListen: false,
      voiceId: false,
      preferCam: true,
      preferMic: true,
      callQuality: "hd",
      noiseSuppression: true,
      setAuraListen: (auraListen) => set({ auraListen }),
      setVoiceId: (voiceId) => set({ voiceId }),
      setPreferCam: (preferCam) => set({ preferCam }),
      setPreferMic: (preferMic) => set({ preferMic }),
      setCallQuality: (callQuality) => set({ callQuality }),
      setNoiseSuppression: (noiseSuppression) => set({ noiseSuppression }),
    }),
    { name: "meetx-settings" },
  ),
);
