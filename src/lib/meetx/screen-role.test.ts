import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { incomingVideoRole } from "./screen-role.ts";

describe("incomingVideoRole", () => {
  it("keeps the first video track as the camera in a video room", () => {
    assert.equal(incomingVideoRole({ roomMedia: "video", remoteAlreadyHasCamera: false }), "camera");
  });

  it("treats a later video track as the screen", () => {
    assert.equal(incomingVideoRole({ roomMedia: "video", remoteAlreadyHasCamera: true }), "screen");
  });

  it("treats any video track in an audio room as a screen", () => {
    assert.equal(incomingVideoRole({ roomMedia: "audio", remoteAlreadyHasCamera: false }), "screen");
  });
});
