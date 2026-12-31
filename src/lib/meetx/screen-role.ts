export function incomingVideoRole(input: {
  roomMedia: "audio" | "video";
  remoteAlreadyHasCamera: boolean;
}): "camera" | "screen" {
  if (input.roomMedia === "audio" || input.remoteAlreadyHasCamera) return "screen";
  return "camera";
}
