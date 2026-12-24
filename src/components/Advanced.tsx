import { useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { Sort } from "./Sort";
import {
  type Step,
  type Source,
  workflow,
  project,
  safe,
} from "@/engine/model";
import { message } from "@/lib/errors";
import type { T } from "@/lib/tools";
import { create } from "zustand";
import Dexie, { type Table } from "dexie";
type Saved = {
  id: string;
  name: string;
  count: number;
  preview?: string;
  files?: File[];
  time: number;
  version: 1 | 2;
};
type Payload = { id: string; entries: { name: string; bytes: ArrayBuffer }[] };
class Projects extends Dexie {
  declare projects: Table<Saved, string>;
  declare data: Table<Payload, string>;
  constructor() {
    super("duxpdf-projects");
    this.version(1).stores({ projects: "id,time" });
    this.version(2)
      .stores({ projects: "id,time", data: "id" })
      .upgrade((tx) =>
        tx
          .table("projects")
          .toCollection()
          .modify((item: Saved) => {
            item.count = item.files?.length ?? 0;
          }),
      );
  }
}
const db = new Projects();
const useProjects = create<{ list: Saved[]; refresh: () => Promise<void> }>(
  (set) => ({
    list: [],
    refresh: async () =>
      set({ list: await db.projects.orderBy("time").reverse().toArray() }),
  }),
);
function saveJson(data: unknown, name: string) {
  const link = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([JSON.stringify(data)], { type: "application/json" }),
    );
  link.href = url;
  link.download = safe(name) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
type Shared = { t: T; fail: (s: string) => void };
export function Builder({
  t,
  steps,
  configure,
  fail,
}: Shared & { steps: Step[]; configure: (s: Step[]) => void }) {
  const names = {
    merge: "Merge|Ghép",
    pages: "Keep pages|Giữ trang",
    number: "Page numbers|Đánh số",
    watermark: "Watermark|Đóng dấu",
    compress: "Compress|Nén",
    metadata: "Clear metadata|Xóa siêu dữ liệu",
  };
  const [ready, save] = useState("");
  function validate(data: unknown) {
    const result = workflow.safeParse(data);
    if (!result.success) {
      fail(message(Error("workflow"), t));
      return;
    }
    fail("");
    return result.data;
  }
  function open(str: string) {
    try {
      const d = validate(JSON.parse(str));
      if (d) configure(d.steps);
    } catch {
      fail(message(Error("workflow"), t));
    }
  }
  return (
    <>
      <h2>{t("Workflow steps|Các bước xử lý")}</h2>
      <p>
        {t(
          "Start with Merge for one PDF. Otherwise each file runs separately. Drag steps to change the order.|Ghép ở đầu để tạo một PDF. Nếu không sẽ xử lý riêng từng tệp. Kéo để sắp xếp.",
        )}
      </p>
      <Sort
        cls="steps"
        label={t("Move|Di chuyển")}
        ids={steps.map((s, i) => s.op + i)}
        move={(a, b) => configure(arrayMove(steps, a, b))}
      >
        {(i) => {
          const s = steps[i];
          return (
            <>
              <strong>
                {i + 1}. {t(names[s.op])}
              </strong>
              {"value" in s && (
                <input
                  aria-label={t(names[s.op])}
                  value={s.value}
                  onChange={(e) =>
                    configure(
                      steps.map((v, k) =>
                        k === i ? { ...s, value: e.target.value } : v,
                      ),
                    )
                  }
                />
              )}
              <button
                onClick={() => configure(steps.filter((_, k) => k !== i))}
              >
                {t("Remove|Xóa")}
              </button>
            </>
          );
        }}
      </Sort>
      <div className="row wrap bar">
        <select
          aria-label={t("Add step|Thêm bước")}
          value=""
          onChange={(e) => {
            const op = e.target.value as Step["op"];
            configure([
              ...steps,
              op === "pages" || op === "watermark"
                ? { op, value: op === "pages" ? "1" : "DRAFT" }
                : ({ op } as Step),
            ]);
          }}
        >
          <option disabled value="">
            {t("Add step|Thêm bước")}
          </option>
          {Object.entries(names).map(([k, v]) => (
            <option key={k} value={k}>
              {t(v)}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            const d = validate({ version: 1, steps });
            if (d)
              try {
                localStorage.setItem("dux-workflow", JSON.stringify(d));
                save(t("Saved|Đã lưu"));
              } catch {
                fail(message(Error("storage"), t));
              }
          }}
        >
          {t("Save locally|Lưu cục bộ")}
        </button>
        <button
          onClick={() => open(localStorage.getItem("dux-workflow") || "")}
        >
          {t("Restore|Khôi phục")}
        </button>
        <button
          onClick={() => {
            const d = validate({ version: 1, steps });
            if (d) saveJson(d, "workflow");
          }}
        >
          {t("Export preset|Xuất mẫu")}
        </button>
        <label>
          {t("Import|Nhập")}
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) open(await f.text());
            }}
          />
        </label>
        {ready}
      </div>
    </>
  );
}
export function Local({
  t,
  fail,
  sources,
  add,
}: Shared & { sources: Source[]; add: (f: File[]) => Promise<void> }) {
  const { list, refresh } = useProjects();
  const [name, rename] = useState(""),
    [enabled, show] = useState(false);
  const err = () => fail(message(Error("storage"), t));
  async function store() {
    if (
      !confirm(
        t(
          "Save unencrypted originals in this browser? Others using this profile can open them. They can be cleared by the browser.|Lưu bản gốc không mã hóa trong trình duyệt? Người dùng chung hồ sơ có thể xem. Trình duyệt có thể xóa dữ liệu.",
        ),
      )
    )
      return;
    try {
      const id = crypto.randomUUID();
      const entries = await Promise.all(
        sources.map(async (s) => ({
          name: safe(s.file.name),
          bytes: await s.file.arrayBuffer(),
        })),
      );
      let preview: string | undefined;
      const doc = sources[0].doc;
      if (doc) {
        const { render } = await import("@/engine/view");
        const v = (await doc.getPage(1)).getViewport({ scale: 1 });
        const c = await render(doc, 1, 100 / Math.max(v.width, v.height));
        preview = c.toDataURL("image/jpeg", 0.75);
        c.width = c.height = 0;
      }
      await db.transaction("rw", db.projects, db.data, async () => {
        await db.data.put({ id, entries });
        await db.projects.put({
          id,
          version: 2,
          name: safe(name || sources[0].file.name),
          count: entries.length,
          preview,
          time: Date.now(),
        });
      });
      await refresh();
    } catch {
      err();
    }
  }
  async function exportProject() {
    try {
      const files = await Promise.all(
        sources.map(async (s) => ({
          name: safe(s.file.name),
          data: await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result));
            r.onerror = reject;
            r.readAsDataURL(new Blob([s.file], { type: "application/pdf" }));
          }),
        })),
      );
      saveJson(
        project.parse({
          version: 1,
          name: safe(name || sources[0].file.name),
          files,
        }),
        name || "project",
      );
    } catch {
      err();
    }
  }
  return (
    <section className="panel local">
      <div className="row wrap">
        <strong>
          {enabled
            ? t("Local projects|Dự án cục bộ")
            : t("Private session|Phiên riêng tư")}
        </strong>
        <button
          className="btn"
          onClick={() => {
            show(!enabled);
            if (!enabled) refresh().catch(err);
          }}
        >
          {enabled
            ? t("Return to private session|Quay về phiên riêng tư")
            : t("Manage local projects|Quản lý dự án cục bộ")}
        </button>
      </div>
      {enabled && (
        <>
          <small>
            {t(
              "Only explicitly saved documents persist. Stored copies are unencrypted. Browser data can be cleared at any time.|Chỉ lưu tệp khi bạn chọn lưu. Bản lưu không mã hóa. Dữ liệu có thể bị xóa bất kỳ lúc nào.",
            )}
          </small>
          {sources.length > 0 && (
            <div className="row wrap">
              <input
                value={name}
                placeholder={t("Project name|Tên dự án")}
                onChange={(e) => rename(e.target.value)}
              />
              <button className="btn" onClick={store}>
                {t("Save project|Lưu dự án")}
              </button>
              <button className="btn" onClick={exportProject}>
                {t("Export project|Xuất dự án")}
              </button>
            </div>
          )}
          <label>
            {t("Import project|Nhập dự án")}
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                try {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const data = project.parse(JSON.parse(await file.text()));
                  rename(data.name);
                  await add(
                    data.files.map(
                      (f) =>
                        new File(
                          [
                            Uint8Array.from(atob(f.data.split(",")[1]), (v) =>
                              v.charCodeAt(0),
                            ),
                          ],
                          safe(f.name),
                          { type: "application/pdf" },
                        ),
                    ),
                  );
                } catch {
                  err();
                }
              }}
            />
          </label>
          {list.map((item) => (
            <div className="row wrap" key={item.id}>
              {item.preview?.startsWith("data:image/jpeg;base64,") && (
                <span
                  style={{
                    width: 44,
                    height: 56,
                    background:
                      'url("' + item.preview + '") center/contain no-repeat',
                  }}
                />
              )}
              <strong>{item.name}</strong>
              <small>
                {new Date(item.time).toLocaleDateString()} · {item.count}
              </small>
              <button
                className="btn"
                onClick={async () => {
                  try {
                    const files =
                      item.files ??
                      (await db.data.get(item.id))?.entries.map(
                        (f) =>
                          new File([f.bytes], safe(f.name), {
                            type: "application/pdf",
                          }),
                      );
                    if (!files) throw Error();
                    rename(item.name);
                    await add(files);
                  } catch {
                    err();
                  }
                }}
              >
                {t("Open|Mở")}
              </button>
              <button
                className="btn"
                onClick={async () => {
                  if (confirm(t("Delete this copy?|Xóa bản này?"))) {
                    await db.transaction(
                      "rw",
                      db.projects,
                      db.data,
                      async () => {
                        await db.projects.delete(item.id);
                        await db.data.delete(item.id);
                      },
                    );
                    await refresh();
                  }
                }}
              >
                {t("Delete|Xóa")}
              </button>
            </div>
          ))}
          {!!list.length && (
            <button
              className="btn"
              onClick={async () => {
                if (
                  confirm(t("Delete all saved projects?|Xóa mọi dự án đã lưu?"))
                ) {
                  await db.transaction("rw", db.projects, db.data, async () => {
                    await db.projects.clear();
                    await db.data.clear();
                  });
                  await refresh();
                }
              }}
            >
              {t("Clear local history|Xóa lịch sử")}
            </button>
          )}
        </>
      )}
    </section>
  );
}
