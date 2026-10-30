import { describe, it, expect } from "vitest";
import { laneOf } from "@/routes/_authenticated/detection";
const d = (x: number, w: number) => ({ label: "car" as const, confidence: 1, box: [x, 0, w, 0.1] as [number, number, number, number] });
describe("laneOf", () => {
  it("assigns by box centre across 3 lanes", () => {
    expect(laneOf(d(0, 0.2), 3)).toBe(0);
    expect(laneOf(d(0.4, 0.2), 3)).toBe(1);
    expect(laneOf(d(0.9, 0.1), 3)).toBe(2);
  });
});
