import { describe, expect, it } from "vitest";
import { allocateGreen, compareModes, createState, lightFor, requestPreemption, step, type SignalConfig } from "./engine";

const cfg: SignalConfig = { mode: "adaptive", minGreen: 10, maxGreen: 60, fixedGreen: 30, amber: 3, allRed: 2, pedCrossing: 7 };
const rates = { north: 0.3, south: 0.25, east: 0.1, west: 0.1 };

describe("adaptive optimizer", () => {
  it("starts without fabricated vehicles", () => {
    const state = createState(cfg);
    expect(state.queues).toEqual({ north: 0, south: 0, east: 0, west: 0 });
    expect(state.arrived).toBe(0);
  });
  it("reports zero efficiency before any vehicles arrive", () => {
    expect(compareModes(cfg, { north: 0, south: 0, east: 0, west: 0 }, 60).adaptive.efficiency).toBe(0);
  });
  it("never allocates less than min green", () => {
    expect(allocateGreen(cfg, { north: 0, south: 0, east: 0, west: 0 }, "NS")).toBe(10);
  });
  it("never allocates more than max green", () => {
    expect(allocateGreen(cfg, { north: 500, south: 0, east: 0, west: 0 }, "NS")).toBe(60);
  });
  it("respects pedestrian crossing time above min green", () => {
    expect(allocateGreen({ ...cfg, minGreen: 5, pedCrossing: 12 }, { north: 0, south: 0, east: 0, west: 0 }, "NS")).toBe(12);
  });
  it("fixed mode uses fixed green", () => {
    expect(allocateGreen({ ...cfg, mode: "fixed" }, { north: 50, south: 0, east: 0, west: 0 }, "NS")).toBe(30);
  });
  it("always passes through amber then all-red between greens", () => {
    let s = createState(cfg);
    const seq: string[] = [];
    for (let i = 0; i < 300; i++) {
      s = step(s, cfg, rates);
      if (seq.at(-1) !== s.light) seq.push(s.light);
    }
    for (let i = 1; i < seq.length; i++) {
      if (seq[i] === "allred") expect(seq[i - 1]).toBe("amber");
      if (seq[i] === "green") expect(seq[i - 1]).toBe("allred");
    }
  });
  it("never shows conflicting greens", () => {
    let s = createState(cfg);
    for (let i = 0; i < 300; i++) {
      s = step(s, cfg, rates);
      const ns = lightFor(s, "north") !== "red";
      const ew = lightFor(s, "east") !== "red";
      expect(ns && ew).toBe(false);
    }
  });
  it("emergency preemption gives green to requested direction", () => {
    let s = requestPreemption(createState(cfg), "e1", "east");
    let gotGreen = false;
    for (let i = 0; i < 40; i++) {
      s = step(s, cfg, rates);
      if (lightFor(s, "east") === "green") gotGreen = true;
    }
    expect(gotGreen).toBe(true);
  });
  it("adaptive beats fixed on wait time under unbalanced demand", () => {
    const { adaptive, fixed } = compareModes(cfg, { north: 0.35, south: 0.3, east: 0.05, west: 0.05 }, 1800);
    expect(adaptive.avgWait).toBeLessThan(fixed.avgWait);
  });
});
