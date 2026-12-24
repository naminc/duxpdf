/* eslint-disable @next/next/no-img-element -- Only local, transient canvas previews are displayed. */
import { useEffect, useRef, useState } from "react";
import { diffWords } from "diff";
import type { Source } from "@/engine/model";
import { readText, render } from "@/engine/view";
import type { T } from "@/lib/tools";
import PageView from "./PageView";
async function compare(a: Source, b: Source, n: number, tolerance: number) {
  const imgs: HTMLCanvasElement[] = [];
  try {
    for (const s of [a, b]) {
      if (n > s.doc!.numPages) return { diff: true };
      const v = (await s.doc!.getPage(n)).getViewport({ scale: 1 });
      imgs.push(await render(s.doc!, n, 900 / Math.max(v.width, v.height)));
    }
    const [x, y] = imgs,
      w = x.width,
      h = x.height;
    if (w !== y.width || h !== y.height) return { diff: true };
    const c = x.getContext("2d")!,
      d = c.getImageData(0, 0, w, h),
      f = y.getContext("2d")!.getImageData(0, 0, w, h);
    let diff = false;
    for (let i = 0; i < d.data.length; i += 4) {
      if (
        Math.max(
          ...[0, 1, 2].map((j) => Math.abs(d.data[i + j] - f.data[i + j])),
        ) > tolerance
      ) {
        diff = true;
        d.data[i] = 245;
        d.data[i + 1] = 55;
        d.data[i + 2] = 80;
      } else d.data[i + 3] = 95;
    }
    c.putImageData(d, 0, 0);
    return { diff, url: x.toDataURL() };
  } finally {
    imgs.forEach((i) => (i.width = i.height = 0));
  }
}
export default function Compare({ sources, t }: { sources: Source[]; t: T }) {
  const [a, b] = sources,
    [n, page] = useState(1),
    [mode, view] = useState("pair"),
    [sensitivity, set] = useState(25),
    [image, show] = useState(""),
    [diffs, changes] = useState<
      { added?: boolean; removed?: boolean; value: string }[]
    >([]),
    [result, report] = useState("");
  const panes = useRef<HTMLDivElement>(null),
    count = Math.max(...sources.map((s) => s.doc!.numPages));
  useEffect(() => {
    if (!b) return;
    let stop = false;
    async function run() {
      show("");
      report("");
      changes([]);
      if (mode === "text") {
        const [x, y] = await Promise.all(
          [a, b].map((s) => (s.doc!.numPages >= n ? readText(s.doc!, n) : "")),
        );
        const d = diffWords(x, y, { timeout: 1200 });
        if (!stop && d) changes(d);
        if (!d) throw Error();
      } else if (mode === "diff") {
        const r = await compare(a, b, n, sensitivity);
        if (!stop) {
          show(r.url || "");
          report(
            r.diff
              ? t("Differences found|Có khác biệt")
              : t("No visible differences|Không thấy khác biệt"),
          );
        }
      }
    }
    run().catch(() => {
      if (!stop)
        report(
          t(
            "Comparison failed. Try a smaller file.|Không thể so sánh. Thử tệp nhỏ hơn.",
          ),
        );
    });
    return () => {
      stop = true;
    };
  }, [a, b, n, sensitivity, mode, t]);
  async function next() {
    report(t("Comparing…|Đang so sánh…"));
    for (let i = n + 1; i <= count; i++) {
      if ((await compare(a, b, i, sensitivity)).diff) {
        page(i);
        return;
      }
    }
    report(
      t("No further visual changes.|Không có thay đổi hình ảnh tiếp theo."),
    );
  }
  return !b ? (
    <p>{t("Add a second PDF to compare.|Thêm PDF thứ hai để so sánh.")}</p>
  ) : (
    <div className="desk">
      <div className="row wrap bar">
        <select
          value={mode}
          aria-label={t("Mode|Chế độ")}
          onChange={(e) => view(e.target.value)}
        >
          <option value="pair">{t("Side by side|Song song")}</option>
          <option value="diff">
            {t("Visual differences|Khác biệt hình ảnh")}
          </option>
          <option value="text">{t("Text changes|Thay đổi chữ")}</option>
        </select>
        <button disabled={n <= 1} onClick={() => page(n - 1)}>
          ←
        </button>
        {n} / {count}
        <button disabled={n >= count} onClick={() => page(n + 1)}>
          →
        </button>
        <label>
          {t("Tolerance|Dung sai")}
          <input
            type="range"
            min={1}
            max={210}
            value={sensitivity}
            onChange={(e) => set(+e.target.value)}
          />
        </label>
        <button disabled={n >= count} onClick={next}>
          {t("Next visual change|Thay đổi hình ảnh tiếp")}
        </button>
      </div>
      <p>
        {t(
          "Visual and text comparisons can miss changes. Review both originals.|So sánh có thể bỏ sót thay đổi. Kiểm tra cả hai bản gốc.",
        )}
      </p>
      <strong>{result}</strong>
      {mode === "text" ? (
        <article className="panel diff">
          {diffs.map((v, i) => (
            <span
              key={i}
              className={v.added ? "added" : v.removed ? "removed" : ""}
            >
              {v.value}
            </span>
          ))}
        </article>
      ) : image ? (
        <img
          className="difference"
          src={image}
          alt={t("Differences|Khác biệt")}
        />
      ) : (
        <div ref={panes} className="pair">
          {sources.map((s, i) => (
            <div
              key={i}
              className="pane"
              tabIndex={0}
              onScroll={(e) => {
                const other = panes.current!.children[1 - i];
                other.scrollTop = e.currentTarget.scrollTop;
                other.scrollLeft = e.currentTarget.scrollLeft;
              }}
            >
              {n <= s.doc!.numPages ? (
                <PageView doc={s.doc!} n={n} width={700} />
              ) : (
                t("No page|Không có trang")
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
