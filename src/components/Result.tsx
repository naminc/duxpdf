import { useEffect, useState } from "react";
import { ArrowDownToLine, Copy } from "lucide-react";
import type { Op, T } from "@/lib/tools";
import { tools } from "@/lib/tools";
import { size, type Source } from "@/engine/model";
import PageView from "./PageView";
export function NextTool({
  s,
  t,
  go,
  many = false,
}: {
  s: Source;
  t: T;
  go: (op: Op) => void;
  many?: boolean;
}) {
  const list = tools.filter(([id]) =>
    many
      ? ["merge-pdf", "organize-pdf", "compare-pdf", "workflows"].includes(id)
      : ![
          "workspace",
          "image-to-pdf",
          "text-to-pdf",
          "markdown-to-pdf",
          "unlock-pdf",
        ].includes(id),
  );
  return (
    <select
      aria-label={t("Continue with|Tiếp tục với")}
      value=""
      disabled={!s.doc}
      onChange={(e) => go(e.target.value as Op)}
    >
      <option disabled value="">
        {t("Continue with…|Tiếp tục với…")}
      </option>
      {list.map(([id, n]) => (
        <option key={id} value={id}>
          {t(n)}
        </option>
      ))}
    </select>
  );
}
export default function Result({
  output,
  total,
  t,
  go,
  back,
  reset,
  original,
  op,
}: {
  output: Source;
  total: number;
  t: T;
  go: (op: Op) => void;
  back: () => void;
  reset: () => void;
  original?: Source;
  op: Op;
}) {
  const { file, doc, url } = output,
    [content, set] = useState(""),
    [page, show] = useState(1),
    [copied, copy] = useState(false);
  const text = file.type === "text/plain" || file.type === "application/json";
  useEffect(() => {
    if (text) file.text().then(set);
  }, [file, text]);
  const [link, update] = useState("");
  useEffect(
    () => () => {
      if (link) URL.revokeObjectURL(link);
    },
    [link],
  );
  return (
    <section className="result panel">
      <h2>{t("Ready to download|Sẵn sàng tải về")}</h2>
      <strong>{file.name}</strong>
      <p>
        {total > 0 && size(total) + " → "}
        {size(text ? new Blob([content]).size : file.size)}{" "}
        {doc && " · " + doc.numPages + t(" pages| trang")}
      </p>
      {op === "protect-pdf" && (
        <p>{t("Encrypted · AES-256|Đã mã hóa · AES-256")}</p>
      )}
      {op === "compress-pdf" && (
        <p>
          {file.size >= total
            ? t(
                "No size reduction. Keep the original.|Không giảm dung lượng. Hãy giữ bản gốc.",
              )
            : (((total - file.size) * 100) / total).toFixed(1) +
              t("% smaller|% nhỏ hơn")}
        </p>
      )}
      {doc && (
        <>
          <div className="row wrap previews">
            {op === "compress-pdf" && original?.doc && (
              <div>
                {t("Original|Bản gốc")}
                <PageView doc={original.doc} n={page} width={260} />
              </div>
            )}
            <div>
              {t("Output|Kết quả")}
              <PageView doc={doc} n={page} width={260} />
            </div>
          </div>
          {doc.numPages > 1 && (
            <div className="row">
              <button
                className="btn"
                disabled={page <= 1}
                onClick={() => show(page - 1)}
              >
                ←
              </button>
              {page} / {doc.numPages}
              <button
                className="btn"
                disabled={page >= doc.numPages}
                onClick={() => show(page + 1)}
              >
                →
              </button>
            </div>
          )}
        </>
      )}
      {file.type.startsWith("image/") && (
        <div
          className="photo"
          style={{
            backgroundImage: "url(" + url + ")",
            height: 260,
            width: "100%",
          }}
        />
      )}
      {text && (
        <>
          <textarea
            aria-label={t("Result|Kết quả")}
            rows={12}
            value={content}
            onChange={(e) => {
              set(e.target.value);
              update(
                URL.createObjectURL(
                  new Blob([e.target.value], { type: file.type }),
                ),
              );
              copy(false);
            }}
          />
          <button
            className="btn"
            onClick={async () => {
              await navigator.clipboard.writeText(content);
              copy(true);
            }}
          >
            <Copy size={16} />
            {copied ? t("Copied|Đã chép") : t("Copy|Sao chép")}
          </button>
        </>
      )}
      <div className="row wrap">
        <a
          className="button button-primary"
          download={file.name}
          href={link || url}
        >
          <ArrowDownToLine size={18} />
          {t("Download|Tải xuống")}
        </a>
        {doc && op !== "protect-pdf" && <NextTool s={output} t={t} go={go} />}
      </div>
      <div className="row">
        <button className="btn" onClick={back}>
          {t("Back to settings|Quay lại cài đặt")}
        </button>
        <button className="btn" onClick={reset}>
          {t("Start over|Làm lại")}
        </button>
      </div>
    </section>
  );
}
