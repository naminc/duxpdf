/* eslint-disable @next/next/no-img-element -- Sources are local PNG data URLs. */
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import highlight from "rehype-highlight";
import { useState } from "react";
import { dataImage } from "@/engine/paint";
import type { Controls } from "./Settings";
export default function MarkdownEditor({ t, fail, o, set }: Controls) {
  const [assets, store] = useState<Record<string, string>>({});
  return (
    <>
      <div className="bar row wrap">
        <select
          aria-label={t("Theme|Chủ đề")}
          value={o.family}
          onChange={(e) => set({ family: e.target.value })}
        >
          <option value="NotoSans">Sans</option>
          <option value="NotoSerif">Serif</option>
          <option value="mono">Mono</option>
        </select>
        <label>
          {t("Add local image|Chèn ảnh cục bộ")}{" "}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const key = "local-" + Object.keys(assets).length;
                store({ ...assets, [key]: await dataImage(file) });
                set({ content: o.content + "\n\n![image](" + key + ")" });
              } catch {
                fail(t("Invalid image|Ảnh không hợp lệ"));
              }
            }}
          />
        </label>
        <button
          className="button button-primary"
          disabled={!o.content.trim()}
          onClick={() => window.print()}
        >
          {t("Print / Save as PDF|In / Lưu PDF")}
        </button>
      </div>
      <div className="md pair">
        <textarea
          rows={23}
          placeholder="Markdown"
          value={o.content}
          onChange={(e) => set({ content: e.target.value })}
        />
        <article className={"markdown " + o.family}>
          <Markdown
            skipHtml
            remarkPlugins={[gfm]}
            rehypePlugins={[highlight]}
            urlTransform={(url) =>
              Object.hasOwn(assets, url) ? assets[url] : ""
            }
            components={{
              a: ({ children }) => <span>{children}</span>,
              img: ({ src, alt }) =>
                src ? <img src={src} alt={alt} /> : <span>{alt}</span>,
            }}
          >
            {o.content}
          </Markdown>
        </article>
      </div>
    </>
  );
}
