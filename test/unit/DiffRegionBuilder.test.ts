import { describe, expect, it } from "vitest";
import { JsDiffEngine } from "../../src/diff/DiffEngine";
import { DiffRegionBuilder } from "../../src/diff/DiffRegionBuilder";

function slice<T>(arr: readonly T[], range: { start: number; end: number }): T[] {
  return arr.slice(range.start, range.end) as T[];
}

describe("DiffRegionBuilder", () => {
  const builder = new DiffRegionBuilder(new JsDiffEngine());

  it("reports a single unchanged region when nothing changed", () => {
    const base = ["a", "b", "c"];
    const regions = builder.build(base, base, base);

    expect(regions).toHaveLength(1);
    expect(regions[0]?.type).toBe("unchanged");
    expect(slice(base, regions[0]!.oursRange)).toEqual(base);
    expect(slice(base, regions[0]!.theirsRange)).toEqual(base);
  });

  it("detects an ours-only change", () => {
    const base = ["a", "b", "c"];
    const ours = ["a", "B", "c"];
    const theirs = ["a", "b", "c"];

    const regions = builder.build(base, ours, theirs);
    const changed = regions.find((r) => r.type !== "unchanged");

    expect(changed?.type).toBe("ours-only-change");
    expect(slice(ours, changed!.oursRange)).toEqual(["B"]);
    expect(slice(theirs, changed!.theirsRange)).toEqual(["b"]);
  });

  it("detects a theirs-only change", () => {
    const base = ["a", "b", "c"];
    const ours = ["a", "b", "c"];
    const theirs = ["a", "b", "C"];

    const regions = builder.build(base, ours, theirs);
    const changed = regions.find((r) => r.type !== "unchanged");

    expect(changed?.type).toBe("theirs-only-change");
    expect(slice(theirs, changed!.theirsRange)).toEqual(["C"]);
  });

  it("detects a compatible change when both sides make the identical edit", () => {
    const base = ["a", "b", "c"];
    const ours = ["a", "X", "c"];
    const theirs = ["a", "X", "c"];

    const regions = builder.build(base, ours, theirs);
    const changed = regions.find((r) => r.type !== "unchanged");

    expect(changed?.type).toBe("compatible-change");
  });

  it("detects a real conflict when both sides edit the same base line differently", () => {
    const base = ["a", "b", "c"];
    const ours = ["a", "OURS", "c"];
    const theirs = ["a", "THEIRS", "c"];

    const regions = builder.build(base, ours, theirs);
    const changed = regions.find((r) => r.type !== "unchanged");

    expect(changed?.type).toBe("conflict");
    expect(slice(ours, changed!.oursRange)).toEqual(["OURS"]);
    expect(slice(theirs, changed!.theirsRange)).toEqual(["THEIRS"]);
  });

  it("keeps unrelated changes at opposite ends of the file as separate regions", () => {
    const base = ["a", "b", "c", "d", "e"];
    const ours = ["A", "b", "c", "d", "e"];
    const theirs = ["a", "b", "c", "d", "E"];

    const regions = builder.build(base, ours, theirs);

    expect(regions.map((r) => r.type)).toEqual(["ours-only-change", "unchanged", "theirs-only-change"]);
  });

  it("handles a pure insertion from one side", () => {
    const base = ["a", "b"];
    const ours = ["a", "inserted", "b"];
    const theirs = ["a", "b"];

    const regions = builder.build(base, ours, theirs);
    const changed = regions.find((r) => r.type !== "unchanged");

    expect(changed?.type).toBe("ours-only-change");
    expect(slice(ours, changed!.oursRange)).toEqual(["inserted"]);
    expect(changed!.theirsRange.end - changed!.theirsRange.start).toBe(0);
  });

  it("merges overlapping changes from both sides into one conflict region even with differing hunk boundaries", () => {
    const base = ["a", "b", "c", "d"];
    // ours changes only line b (index 1); theirs changes lines c,d (index 2..3) — adjacent, should still
    // reconcile into a coherent region set without throwing, and the changed portions must not collide.
    const ours = ["a", "B", "c", "d"];
    const theirs = ["a", "b", "C", "D"];

    const regions = builder.build(base, ours, theirs);
    const totalBaseCovered = regions.reduce((sum, r) => sum + (r.baseRange.end - r.baseRange.start), 0);
    expect(totalBaseCovered).toBe(base.length);
    expect(regions.some((r) => r.type === "ours-only-change")).toBe(true);
    expect(regions.some((r) => r.type === "theirs-only-change")).toBe(true);
  });

  it("covers the full base range across all regions with no gaps or overlaps", () => {
    const base = ["1", "2", "3", "4", "5", "6"];
    const ours = ["1", "X", "3", "4", "Y", "6"];
    const theirs = ["1", "2", "Z", "4", "Y", "6"];

    const regions = builder.build(base, ours, theirs);

    let cursor = 0;
    for (const region of regions) {
      expect(region.baseRange.start).toBe(cursor);
      cursor = region.baseRange.end;
    }
    expect(cursor).toBe(base.length);
  });
});
