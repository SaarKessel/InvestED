import { expect, it } from "vitest";
import { PATH_TOPICS } from "./learningPath";
import { learningPrompt } from "./learningPrompt";

it("has a localized fixed prompt for each recommendation topic", () => {
  for (const { id } of PATH_TOPICS) {
    expect(learningPrompt({ learningTopic: id }, "en")).toMatch(/[a-z].*\?$/i);
    expect(learningPrompt({ learningTopic: id }, "he")).toMatch(/[א-ת].*\?$/);
  }
});

it("does not accept arbitrary prompt text or inherited object names", () => {
  for (const state of [null, {}, { learningTopic: "submit this" }, { learningTopic: "constructor" }, { learningTopic: 1 }]) {
    expect(learningPrompt(state, "en")).toBeNull();
  }
});
