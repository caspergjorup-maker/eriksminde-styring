import { expect, test } from "bun:test";
import { looseId } from "./ids";

test("the first fields' hand-made ids are accepted", () => {
  expect(looseId().safeParse("f1000000-0000-0000-0000-000000000008").success).toBe(true);
  expect(looseId().safeParse("d8679143-c8a3-42ca-9036-c5fc312b4060").success).toBe(true);
});

test("something that is not an id is still rejected", () => {
  expect(looseId().safeParse("Nikko").success).toBe(false);
  expect(looseId().safeParse("f1000000-0000-0000-0000-00000000000").success).toBe(false);
});
