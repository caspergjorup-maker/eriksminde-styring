/// <reference types="bun" />
import { describe, expect, it } from "bun:test";
import { GUIDE_MIME_EXTENSIONS, decodeBase64, guideMediaTypeFor } from "./guide-shared";

describe("guide media helpers", () => {
  it("classifies mime types by kind", () => {
    expect(guideMediaTypeFor("video/quicktime")).toBe("video");
    expect(guideMediaTypeFor("image/heic")).toBe("image");
  });

  it("maps mime types to the file extensions the app uses", () => {
    expect(GUIDE_MIME_EXTENSIONS["image/jpeg"]).toBe("jpg");
    expect(GUIDE_MIME_EXTENSIONS["video/quicktime"]).toBe("mov");
  });

  it("decodes plain base64", () => {
    expect(Array.from(decodeBase64("aGVq"))).toEqual([104, 101, 106]);
  });

  it("accepts a data URL prefix and line breaks", () => {
    expect(Array.from(decodeBase64("data:image/png;base64,aGVq"))).toEqual([104, 101, 106]);
    expect(Array.from(decodeBase64("aGVq\n"))).toEqual([104, 101, 106]);
  });

  it("rejects content that is not base64", () => {
    expect(() => decodeBase64("")).toThrow("Filen er tom.");
    expect(() => decodeBase64("hej!")).toThrow("Filen er ikke gyldig base64.");
  });
});
