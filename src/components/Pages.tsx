import { useEffect, useRef, useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import {
  RotateCw,
  Copy,
  Trash2,
  Undo2,
  Redo2,
  FilePlus2,
  ArrowDownUp,
} from "lucide-react";
import {
  type Source,
  type Page,
  page,
  rotate,
  type Options,
  range,
} from "@/engine/model";
import type { Op, T } from "@/lib/tools";
import PageView from "./PageView";
import { Sort } from "./Sort";
import { paint, stamp } from "@/engine/paint";
export function Preview({
  doc,
  n,
  op,
  o,
  set,
}: {
  set: (v: Partial<Options>) => void;
  doc: NonNullable<Source["doc"]>;
  n: number;
  op: Op;
  o: Options;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    start = useRef<number[] | null>(null),
    [visible, show] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => show(entries[0].isIntersecting),
      { rootMargin: "200px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  function point(e: React.MouseEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect(),
      pct = (x: number) => Math.round(Math.max(0, Math.min(100, x * 100)));
    return [
      pct((e.clientX - b.left) / b.width),
      pct((e.clientY - b.top) / b.height),
    ];
  }
  useEffect(() => {
    if (!visible) {
      ref.current!.width = 0;
      return;
    }
    let active = true;
    doc
      .getPage(n)
      .then(async (p) => {
        if (!active) return;
        const c = ref.current!,
          v = p.getViewport({ scale: 1 }),
          scale = 900 / Math.max(v.width, v.height);
        c.width = v.width * scale;
        c.height = v.height * scale;
        const ctx = c.getContext("2d")!;
        if (!range(o.range, doc.numPages).includes(n)) return;
        if (op === "crop-pdf") {
          ctx.fillStyle = "#22293d88";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.clearRect(
            (c.width * o.left) / 100,
            (c.height * o.top) / 100,
            (c.width * (100 - o.left - o.right)) / 100,
            (c.height * (100 - o.top - o.bottom)) / 100,
          );
        } else
          await paint(ctx, stamp(op, o, n, doc.numPages, v.width, v.height));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [op, o, n, doc, visible]);
  return (
    <canvas
      className="overlay"
      ref={ref}
      style={
        op === "crop-pdf"
          ? { cursor: "crosshair", touchAction: "none" }
          : undefined
      }
      onPointerDown={(e) => {
        if (op === "crop-pdf") {
          start.current = point(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const [x, y] = point(e),
          [a, b] = start.current;
        if (Math.abs(x - a) > 2 && Math.abs(y - b) > 2)
          set({
            left: Math.min(a, x),
            right: 100 - Math.max(a, x),
            top: Math.min(b, y),
            bottom: 100 - Math.max(b, y),
          });
      }}
      onClick={(e) => {
        if (!start.current) return;
        const [x, y] = point(e),
          [a, b] = start.current;
        start.current = null;
        if (Math.abs(x - a) + Math.abs(y - b) > 4) e.stopPropagation();
      }}
      onPointerCancel={() => (start.current = null)}
    />
  );
}
type Props = {
  sources: Source[];
  pages: Page[];
  update: (p: Page[]) => void;
  op: Op;
  t: T;
  o: Options;
  set: (o: Partial<Options>) => void;
  selected: string[];
  select: (ids: string[]) => void;
};
export default function Pages({
  sources,
  pages,
  update,
  op,
  t,
  o,
  set,
  selected,
  select,
}: Props) {
  const [old, history] = useState<Page[][]>([]),
    [future, redo] = useState<Page[][]>([]);
  const compose = op === "merge-pdf" || op === "organize-pdf",
    images = op === "image-to-pdf",
    show = ["page-numbers", "watermark-pdf", "crop-pdf"].includes(op);
  const canPick = [
    "split-pdf",
    "pdf-to-image",
    "pdf-to-text",
    "ocr-pdf",
    "rotate-pdf",
    "crop-pdf",
    "watermark-pdf",
    "page-numbers",
  ].includes(op);
  function change(p: Page[]) {
    history([...old.slice(-29), pages]);
    redo([]);
    update(p);
    select([]);
  }
  let picked: number[] = [];
  try {
    if (o.range) picked = range(o.range, pages.length);
  } catch {}
  function toggle(p: Page) {
    if (compose) {
      select(
        selected.includes(p.id)
          ? selected.filter((k) => k !== p.id)
          : [...selected, p.id],
      );
      return;
    }
    set({
      range: (picked.includes(p.n)
        ? picked.filter((k) => k !== p.n)
        : [...picked, p.n]
      ).join(","),
      mode: "selected",
    });
  }
  function rotatePages(ids: string[]) {
    change(
      pages.map((p) =>
        ids.includes(p.id) ? { ...p, angle: rotate(p.angle) } : p,
      ),
    );
  }
  const cell = (i: number) => {
    const p = pages[i],
      s = sources.find((s) => s.id === p.src),
      marked = compose ? selected.includes(p.id) : picked.includes(p.n),
      angle = op === "rotate-pdf" && (!o.range || marked) ? o.angle : p.angle;
    const content = (
      <>
        {images ? (
          <div
            className="photo"
            style={{ backgroundImage: "url(" + s?.url + ")" }}
          />
        ) : s?.doc ? (
          <PageView doc={s.doc} n={p.n} width={show ? 275 : 140} angle={angle}>
            {show && <Preview set={set} doc={s.doc} n={p.n} o={o} op={op} />}
          </PageView>
        ) : (
          <div className="blank" />
        )}
        <small>{i + 1}</small>
      </>
    );
    return (
      <>
        {compose || canPick ? (
          <button
            type="button"
            className={"thumb " + (marked ? "chosen" : "")}
            aria-pressed={marked}
            onClick={() => toggle(p)}
          >
            {content}
          </button>
        ) : (
          content
        )}
        {(compose || images) && (
          <div className="row">
            <small title={s?.file.name}>
              {s?.file.name.slice(0, 14) || t("Blank|Trống")}
            </small>
            {compose && (
              <button
                type="button"
                title={t("Rotate|Xoay")}
                onClick={() => rotatePages([p.id])}
              >
                <RotateCw size={16} />
              </button>
            )}
            <button
              type="button"
              title={t("Remove|Xóa")}
              onClick={() => change(pages.filter((v) => v.id !== p.id))}
            >
              <Trash2 size={16} />
            </button>
          </div>
        )}
      </>
    );
  };
  return (
    <>
      {(compose || images) && (
        <div className="bar row wrap">
          <button
            title={t("Undo|Hoàn tác")}
            disabled={!old.length}
            onClick={() => {
              redo([pages, ...future]);
              update(old.at(-1)!);
              history(old.slice(0, -1));
              select([]);
            }}
          >
            <Undo2 />
          </button>
          <button
            title={t("Redo|Làm lại")}
            disabled={!future.length}
            onClick={() => {
              history([...old, pages]);
              update(future[0]);
              redo(future.slice(1));
              select([]);
            }}
          >
            <Redo2 />
          </button>
          <button onClick={() => change([...pages].reverse())}>
            <ArrowDownUp />
            {t("Reverse|Đảo thứ tự")}
          </button>
          {compose && (
            <>
              <button onClick={() => change([...pages, page("")])}>
                <FilePlus2 />
                {t("Blank page|Trang trắng")}
              </button>
              <button
                onClick={() =>
                  rotatePages(
                    selected.length ? selected : pages.map((p) => p.id),
                  )
                }
              >
                <RotateCw />
                {t("Rotate|Xoay")}
              </button>
              <button
                disabled={!selected.length}
                onClick={() =>
                  change(
                    pages.flatMap((p) =>
                      selected.includes(p.id)
                        ? [p, { ...p, id: crypto.randomUUID() }]
                        : [p],
                    ),
                  )
                }
              >
                <Copy />
                {t("Duplicate|Nhân bản")}
              </button>
              <button
                disabled={!selected.length}
                onClick={() =>
                  change(pages.filter((p) => !selected.includes(p.id)))
                }
              >
                <Trash2 />
                {t("Delete|Xóa")}
              </button>
            </>
          )}
        </div>
      )}
      {compose || images ? (
        <Sort
          ids={pages.map((p) => p.id)}
          label={t("Move|Di chuyển")}
          move={(a, b) => change(arrayMove(pages, a, b))}
        >
          {cell}
        </Sort>
      ) : (
        <div className={show ? "pages big" : "pages"}>
          {pages.map((p, i) => (
            <div key={p.id} className="item">
              {cell(i)}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
