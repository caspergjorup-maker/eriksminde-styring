import { expect, test } from "bun:test";
import { fieldSupportLabel } from "./field-support";

test("omdrift is støtteberettiget", () => {
  expect(fieldSupportLabel("omdrift")).toBe("Ja");
});

test("all other field types are not støtteberettiget", () => {
  for (const type of ["skov", "gaard", null, ""]) {
    expect(fieldSupportLabel(type)).toBe("Nej");
  }
});