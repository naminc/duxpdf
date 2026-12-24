import { useEffect, useRef, useState } from "react";
import { library, slot, render } from "@/engine/view";
import type { PDFDocumentProxy } from "pdfjs-dist";
type Props = {
  doc: PDFDocumentProxy;
  n: number;
  width: number;
  angle?: number;
  search?: string;
  children?: React.ReactNode;
};
export default function PageView({
  doc,
  n,
  width,
  angle = 0,
  search,
  children,
}: Props) {
  const box = useRef<HTMLDivElement>(null),
    layer = useRef<HTMLDivElement>(null),
    [ratio, set] = useState(0.71),
    [failure, error] = useState(false);
  useEffect(() => {
    const el = box.current!,
      root = layer.current!;
    let current: AbortController | undefined;
    const clear = () => {
      current?.abort();
      root.querySelectorAll("canvas").forEach((c) => (c.width = c.height = 0));
      root.replaceChildren();
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        clear();
        if (!entry.isIntersecting) return;
        const ctl = (current = new AbortController()),
          signal = ctl.signal;
        slot(async () => {
          if (signal.aborted) return;
          const p = await doc.getPage(n),
            rotation = (p.rotate + angle) % 360,
            v = p.getViewport({ scale: 1, rotation });
          if (signal.aborted) return;
          set(v.width / v.height);
          error(false);
          const scale = width / v.width,
            canvas = await render(
              doc,
              n,
              Math.min(
                scale * Math.min(devicePixelRatio, 2),
                Math.sqrt(12000000 / v.width / v.height),
              ),
              false,
              angle,
              signal,
            );
          if (signal.aborted) {
            canvas.width = 0;
            return;
          }
          root.replaceChildren(canvas);
          if (search !== undefined) {
            const pdf = await library(),
              div = document.createElement("div");
            div.className = "textLayer";
            div.style.setProperty(
              "--total-scale-factor",
              String(scale * p.userUnit),
            );
            const text = new pdf.TextLayer({
              textContentSource: p.streamTextContent(),
              container: div,
              viewport: p.getViewport({ scale, rotation }),
            });
            if (signal.aborted) return;
            root.append(div);
            await text.render();
            if (search)
              for (const span of div.querySelectorAll("span"))
                if (
                  span.textContent?.toLowerCase().includes(search.toLowerCase())
                )
                  span.style.background = "#ffcf0066";
          }
        }).catch(() => {
          if (!signal.aborted) error(true);
        });
      },
      { rootMargin: "240px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clear();
    };
  }, [doc, n, width, angle, search]);
  return (
    <div className="paper" ref={box} style={{ width, aspectRatio: ratio }}>
      <div ref={layer} className="layers" />
      {failure && <span role="alert">⚠ PDF · {n}</span>}
      {children}
    </div>
  );
}
