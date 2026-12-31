/**
 * React binding for P2PRoom. Identity and room id are captured once on mount.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CallQuality } from "@/lib/meetx/media";
import { P2PRoom, type PeerInfo } from "./p2p";

export interface UseP2PRoomOptions {
  room: string;
  name?: string;
  localStream?: MediaStream | null;
  onTrack?: (from: string, event: RTCTrackEvent) => void;
  mediaQuality?: CallQuality;
}

export interface P2PRoomHandle {
  selfId: string;
  room: string;
  peers: PeerInfo[];
  joined: boolean;
  broadcast: (data: unknown) => void;
  send: (data: unknown, peerId?: string) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setScreenTrack: (track: MediaStreamTrack | null) => void;
  setMediaQuality: (quality: CallQuality) => void;
  onMessage: (
    fn: (from: string, data: unknown, channel: "state" | "reliable") => void,
  ) => () => void;
}

export function useP2PRoom(options: UseP2PRoomOptions): P2PRoomHandle {
  const [selfId] = useState(() => `p-${Math.random().toString(36).slice(2, 10)}`);
  const [room] = useState(() => options.room);
  const [name] = useState(() => options.name ?? selfId);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [joined, setJoined] = useState(false);
  const roomRef = useRef<P2PRoom | null>(null);
  const listeners = useRef(
    new Set<(from: string, data: unknown, channel: "state" | "reliable") => void>(),
  );
  const onTrackRef = useRef(options.onTrack);
  onTrackRef.current = options.onTrack;
  const quality = options.mediaQuality ?? "hd";

  useEffect(() => {
    const p2p = new P2PRoom({
      room,
      selfId,
      name,
      localStream: options.localStream ?? undefined,
      mediaQuality: quality,
      onPeersChanged: setPeers,
      onTrack: (from, event) => onTrackRef.current?.(from, event),
      onMessage: (from, data, channel) => {
        for (const fn of listeners.current) fn(from, data, channel);
      },
      onConnected: () => setJoined(true),
    });
    roomRef.current = p2p;
    void p2p.join();
    return () => {
      roomRef.current = null;
      p2p.close();
    };
    // localStream is applied after mount via setLocalStream — captured once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, selfId, name]);

  useEffect(() => {
    roomRef.current?.setMediaQuality(quality);
  }, [quality]);

  const broadcast = useCallback((data: unknown) => roomRef.current?.broadcast(data), []);
  const send = useCallback(
    (data: unknown, peerId?: string) => roomRef.current?.send(data, peerId),
    [],
  );
  const setLocalStream = useCallback((stream: MediaStream | null) => {
    roomRef.current?.setLocalStream(stream);
  }, []);
  const setScreenTrack = useCallback((track: MediaStreamTrack | null) => {
    roomRef.current?.setScreenTrack(track);
  }, []);
  const setMediaQuality = useCallback((q: CallQuality) => {
    roomRef.current?.setMediaQuality(q);
  }, []);
  const onMessage = useCallback(
    (fn: (from: string, data: unknown, channel: "state" | "reliable") => void) => {
      listeners.current.add(fn);
      return () => {
        listeners.current.delete(fn);
      };
    },
    [],
  );

  return {
    selfId,
    room,
    peers,
    joined,
    broadcast,
    send,
    setLocalStream,
    setScreenTrack,
    setMediaQuality,
    onMessage,
  };
}
