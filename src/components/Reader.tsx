import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Printer,
  Maximize,
  RotateCw,
  PanelLeft,
  Minus,
  Plus,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { readText } from "@/engine/view";
import type { T } from "@/lib/tools";
import { size, type Source } from "@/engine/model";
import PageView from "./PageView";
export default function Reader({ s, t }: { s: Source; t: T }) {
  const doc = s.doc!,
    count = doc.numPages;
  const [current, set] = useState(1),
    [mode, view] = useState("scroll"),
    [zoom, scale] = useState(1),
    [angle, turn] = useState(0),
    [sidebar, toggle] = useState(true),
    [query, search] = useState(""),
    [results, hits] = useState<number[]>([]),
    [width, resize] = useState(640),
    [outline, bookmarks] = useState<{ name: string; n: number }[]>([]);
  const stage = useRef<HTMLDivElement>(null),
    shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current!,
      obs = new ResizeObserver(() => resize(el.clientWidth - 36));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    let stop = false;
    doc
      .getOutline()
      .then(async (data) => {
        const list: { name: string; n: number }[] = [];
        async function walk(items: typeof data) {
          for (const item of items || []) {
            if (stop) return;
            const dest =
              typeof item.dest === "string"
                ? await doc.getDestination(item.dest)
                : item.dest;
            if (dest)
              list.push({
                name: item.title,
                n:
                  1 +
                  (typeof dest[0] === "number"
                    ? dest[0]
                    : await doc.getPageIndex(dest[0])),
              });
            if (item.items) await walk(item.items);
          }
        }
        await walk(data);
        if (!stop) bookmarks(list);
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [doc]);
  useEffect(() => {
    let stop = false;
    const timer = setTimeout(async () => {
      const matches: number[] = [];
      if (query)
        for (let i = 1; i <= count && !stop; i++) {
          if (
            (await readText(doc, i).catch(() => ""))
              .toLowerCase()
              .includes(query.toLowerCase())
          )
            matches.push(i);
        }
      if (!stop) hits(matches);
    }, 280);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [query, count, doc]);
  const go = (n: number) => {
    if (n < 1 || n > count) return;
    set(n);
    if (mode === "single") stage.current?.scrollTo(0, 0);
    else
      document
        .getElementById("read-" + n)
        ?.scrollIntoView({ block: "nearest" });
  };
  const pages = Array.from({ length: count }, (_, i) => i + 1);
  return (
    <section
      ref={shell}
      className="reader"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches("input,select")) return;
        if (e.key === "ArrowRight") go(current + 1);
        if (e.key === "ArrowLeft") go(current - 1);
      }}
    >
      <div className="bar row wrap">
        <button title={t("Pages|Trang")} onClick={() => toggle(!sidebar)}>
          <PanelLeft />
        </button>
        <button
          title={t("Previous|Trước")}
          disabled={current === 1}
          onClick={() => go(current - 1)}
        >
          <ChevronLeft />
        </button>
        <select
          aria-label={t("Page|Trang")}
          value={current}
          onChange={(e) => go(+e.target.value)}
        >
          {pages.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>{" "}
        / {count}
        <button
          title={t("Next|Sau")}
          disabled={current === count}
          onClick={() => go(current + 1)}
        >
          <ChevronRight />
        </button>
        <select
          aria-label={t("View|Xem")}
          value={mode}
          onChange={(e) => view(e.target.value)}
        >
          <option value="scroll">{t("Continuous|Cuộn")}</option>
          <option value="single">{t("Single page|Một trang")}</option>
          <option value="pair">{t("Two pages|Hai trang")}</option>
        </select>
        <button title="−" onClick={() => scale(Math.max(0.3, zoom - 0.15))}>
          <Minus />
        </button>
        <button onClick={() => scale(1)}>{Math.round(zoom * 100)}%</button>
        <button title="+" onClick={() => scale(Math.min(4, zoom + 0.15))}>
          <Plus />
        </button>
        <button
          onClick={async () => {
            const p = await doc.getPage(current),
              v = p.getViewport({ scale: 1, rotation: p.rotate + angle });
            scale(
              Math.min(
                1,
                ((stage.current!.clientHeight - 48) * v.width) /
                  (width * v.height),
              ),
            );
          }}
        >
          {t("Fit page|Vừa trang")}
        </button>
        <button onClick={() => scale(1)}>
          {t("Fit width|Vừa chiều rộng")}
        </button>
        <button
          title={t("Rotate|Xoay")}
          onClick={() => turn((angle + 90) % 360)}
        >
          <RotateCw />
        </button>
        <button
          title={t("Fullscreen|Toàn màn hình")}
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : shell.current?.requestFullscreen?.()
          }
        >
          <Maximize />
        </button>
        <button
          title={t("Print in browser viewer|In trong trình duyệt")}
          onClick={() => window.open(s.url, "_blank", "noopener,noreferrer")}
        >
          <Printer />
        </button>
        <a title={t("Original|Bản gốc")} href={s.url} download={s.file.name}>
          <ArrowDownToLine />
        </a>
        <input
          value={query}
          type="search"
          placeholder={t("Find text|Tìm văn bản")}
          onChange={(e) => search(e.target.value)}
        />
        {query && (
          <button
            disabled={!results.length}
            onClick={() => go(results.find((n) => n > current) || results[0])}
          >
            {results.length} {t("pages|trang")} →
          </button>
        )}
      </div>
      <div className="row book">
        {sidebar && (
          <aside>
            <details>
              <summary>{t("Details|Chi tiết")}</summary>
              <small>
                {s.file.name} · {size(s.file.size)} · {count}
              </small>
            </details>
            {outline.map(({ name, n }, i) => (
              <button key={i} onClick={() => go(n)}>
                {name}
              </button>
            ))}
            {pages.map((n) => (
              <button
                key={n}
                className={n === current ? "focusPage" : ""}
                onClick={() => go(n)}
              >
                <PageView doc={doc} n={n} width={88} angle={angle} />
                {n}
              </button>
            ))}
          </aside>
        )}
        <div
          ref={stage}
          className="stage"
          tabIndex={0}
          onScroll={(e) => {
            if (mode === "single") return;
            const el = e.currentTarget,
              top = el.getBoundingClientRect().top + 80;
            const first = document
              .elementFromPoint(
                el.getBoundingClientRect().left + el.clientWidth * 0.4,
                top,
              )
              ?.closest("[data-page]");
            if (first) set(Number(first.getAttribute("data-page")));
          }}
        >
          <div
            className={mode === "pair" ? "spread" : ""}
            style={{ width: Math.max(100, width * zoom), margin: "auto" }}
          >
            {(mode === "single" ? [current] : pages).map((n) => (
              <div key={n} data-page={n} id={"read-" + n}>
                <PageView
                  doc={doc}
                  n={n}
                  width={Math.max(
                    60,
                    Math.floor((width * zoom) / (mode === "pair" ? 2 : 1)) - 8,
                  )}
                  search={query}
                  angle={angle}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
