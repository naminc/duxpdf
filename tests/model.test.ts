import { restorePointer } from "../src/engine/repair";
import { PDFDocument } from "pdf-lib";
import { it, expect } from "vitest";
import {
  range,
  groups,
  safe,
  rotate,
  coords,
  roman,
  dimensions,
  defaults,
  workflow,
  project,
  guard,
} from "../src/engine/model";
it("orders explicit ranges and rejects impossible inputs", () => {
  expect(range("3,1-2,3", 3)).toEqual([3, 1, 2, 3]);
  for (const v of ["1-0", "1.2", "0", "99", "1,", "a"])
    expect(() => range(v, 4)).toThrow();
  expect(groups("groups", "1-2;4,3", 4, 1)).toEqual([
    [1, 2],
    [4, 3],
  ]);
  expect(groups("every", "", 5, 2)).toEqual([[1, 2], [3, 4], [5]]);
  expect(groups("even", "", 5, 1)).toEqual([[2, 4]]);
});
it("converts page angles and coordinates", () => {
  expect(rotate(270)).toBe(0);
  expect(rotate(0, -90)).toBe(270);
  expect(coords(90, 0.25, 0.5)).toEqual([0.5, 0.25]);
  expect(coords(270, 0.25, 0.5)).toEqual([0.5, 0.75]);
  expect(roman(1964)).toBe("MCMLXIV");
});
it("rejects excessive allocations and malformed settings", () => {
  expect(() => guard(20000, 1)).toThrow();
  expect(() => dimensions({ ...defaults, margin: 200 })).toThrow();
  expect(dimensions({ ...defaults, paper: "Letter" })[0]).toBeCloseTo(612);
  expect(safe("../a:b")).toBe("_a_b");
});
it("validates presets and versioned projects", () => {
  expect(
    workflow.safeParse({
      version: 1,
      steps: [{ op: "number" }, { op: "merge" }],
    }).success,
  ).toBe(false);
  expect(
    workflow.safeParse({
      version: 1,
      steps: [{ op: "merge" }, { op: "pages", value: "1-3" }],
    }).success,
  ).toBe(true);
  expect(
    project.safeParse({
      version: 1,
      name: "p",
      files: [{ name: "a", data: "https://example.com" }],
    }).success,
  ).toBe(false);
  const p = {
    version: 1,
    name: "p",
    files: [{ name: "b", data: "data:application/pdf;base64,JVBERg==" }],
  };
  expect(project.parse(JSON.parse(JSON.stringify(p)))).toEqual(p);
});
it("repairs the last offset for both classic tables and compressed cross-reference streams", async () => {
  const d = await PDFDocument.create();
  d.addPage().drawText("conversion");
  for (const useObjectStreams of [false, true]) {
    const good = Buffer.from(await d.save({ useObjectStreams }));
    const damaged = Buffer.from(
      good.toString("latin1").replace(/startxref\s+\d+/, "startxref\n8"),
      "latin1",
    );
    const revised = await restorePointer(new Blob([damaged]));
    expect((await revised.text()).match(/startxref\s+(\d+)/)?.[1]).toBe(
      good.toString("latin1").match(/startxref\s+(\d+)/)?.[1],
    );
    await expect(restorePointer(new Blob([good]))).rejects.toThrow();
  }
  await expect(restorePointer(new Blob(["%PDF-invalid"]))).rejects.toThrow();
});
