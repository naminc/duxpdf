import { z } from "zod";
import type { PDFDocumentProxy } from "pdfjs-dist";
export type Source = {
  id: string;
  file: File;
  doc?: PDFDocumentProxy;
  url?: string;
  forms?: boolean;
};
export type Page = { id: string; src: string; n: number; angle: number };
export const page = (src: string, n = 1): Page => ({
  src,
  n,
  angle: 0,
  id: crypto.randomUUID(),
});
export const rotate = (a: number, d = 90) => (((a + d) % 360) + 360) % 360;
export function range(text: string, total: number) {
  if (!text.trim()) return Array.from({ length: total }, (_, i) => i + 1);
  const out: number[] = [];
  for (const s of text.split(",")) {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(s);
    if (!m) throw Error("range");
    const a = Number(m[1]),
      b = Number(m[2] || a);
    if (
      a < 1 ||
      b > total ||
      a > b ||
      out.length + b - a + 1 > Math.max(total * 4, 10000)
    )
      throw Error("range");
    for (let i = a; i <= b; i++) out.push(i);
  }
  return out;
}
export function groups(
  mode: string,
  text: string,
  total: number,
  count: number,
) {
  const all = range("", total);
  switch (mode) {
    case "odd":
    case "even":
      return [all.filter((n) => n % 2 === (mode === "odd" ? 1 : 0))];
    case "each":
      return all.map((n) => [n]);
    case "groups":
      return text.split(";").map((s) => {
        if (!s.trim()) throw Error("range");
        return range(s, total);
      });
    case "every":
      if (!Number.isInteger(count) || count < 1) throw Error("range");
      return Array.from({ length: Math.ceil(total / count) }, (_, i) =>
        all.slice(i * count, (i + 1) * count),
      );
    default:
      return [range(text, total)];
  }
}
export function safe(name: string) {
  return (
    name
      .trim()
      .replace(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i, "_$1$2")
      .replace(/[<>:"/\\|?*\u0000-\u001f\u202a-\u202e]/g, "_")
      .replace(/^\.+|[. ]+$/g, "")
      .trim()
      .slice(0, 140) || "document"
  );
}
export function size(n: number) {
  return n >= 1048576
    ? (n / 1048576).toFixed(2) + " MB"
    : n >= 1024
      ? (n / 1024).toFixed(1) + " KB"
      : n + " B";
}
export const workflow = z
  .object({
    version: z.literal(1),
    steps: z
      .array(
        z.discriminatedUnion("op", [
          z.object({ op: z.literal("merge") }),
          z.object({
            op: z.literal("pages"),
            value: z
              .string()
              .max(2000)
              .regex(/^[0-9, -]+$/),
          }),
          z.object({ op: z.literal("number") }),
          z.object({
            op: z.literal("watermark"),
            value: z.string().trim().min(1).max(200),
          }),
          z.object({ op: z.literal("compress") }),
          z.object({ op: z.literal("metadata") }),
        ]),
      )
      .min(1),
  })
  .refine((w) => !w.steps.slice(1).some((s) => s.op === "merge"));
export type Step = z.infer<typeof workflow>["steps"][number];
export const project = z.object({
  version: z.literal(1),
  name: z.string().min(1).max(140),
  files: z
    .array(
      z.object({
        name: z.string(),
        data: z
          .string()
          .regex(/^data:application\/pdf;base64,[a-zA-Z0-9+/=]+$/),
      }),
    )
    .min(1),
});
export type Field = {
  type: string;
  name: string;
  value: string | boolean;
  options?: string[];
  readonly: boolean;
};
export type Mark = {
  id: string;
  kind: string;
  n: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  fill: string;
  opacity: number;
  line: number;
  angle: number;
  text: string;
  font: string;
  points?: number[][];
  image?: string;
};
export const defaults = {
  mode: "selected",
  range: "",
  count: 2,
  quality: 82,
  dpi: 144,
  format: "png",
  transparent: false,
  paper: "A4",
  width: 210,
  height: 297,
  landscape: false,
  margin: 12,
  per: 1,
  bg: "#ffffff",
  fit: "contain",
  preset: "lossless",
  left: 5,
  right: 5,
  top: 5,
  bottom: 5,
  password: "",
  confirm: "",
  restrict: false,
  content: "",
  family: "NotoSans",
  fontSize: 12,
  spacing: 1.5,
  align: "left",
  header: "",
  footer: "",
  flatten: false,
  lang: "eng",
  contrast: 115,
  gray: true,
  position: "bottom center",
  start: 1,
  template: "{n} / {total}",
  roman: false,
  color: "#333333",
  opacity: 35,
  angle: -35,
  repeat: false,
  stamp: "",
};
export type Options = typeof defaults;
export const papers: Record<string, number[]> = {
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  A6: [105, 148],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
};
export function dimensions(o: Options) {
  const [a, b] = papers[o.paper] || [o.width, o.height],
    scale = 72 / 25.4;
  if (Math.min(a, b) <= o.margin * 2 || Math.max(a, b) > 5080 || o.margin < 0)
    throw Error("dimensions");
  return (o.landscape ? [b, a] : [a, b]).map((v) => v * scale) as [
    number,
    number,
  ];
}
export function roman(i: number) {
  if (i < 1 || i > 3999) throw Error("range");
  let s = "";
  for (const [n, l] of [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ] as const)
    while (i >= n) {
      s += l;
      i -= n;
    }
  return s;
}
export function coords(angle: number, x: number, y: number) {
  return [
    [x, 1 - y],
    [y, x],
    [1 - x, y],
    [1 - y, 1 - x],
  ][rotate(angle, 0) / 90];
}
export function guard(w: number, h: number) {
  if (
    !Number.isFinite(w * h) ||
    Math.min(w, h) <= 0 ||
    w * h > 24000000 ||
    Math.max(w, h) > 16384
  )
    throw Error("memory");
}
