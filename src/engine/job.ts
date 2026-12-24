import type { Field, Page, Options } from "./model";
export type Layer = { n: number; file: Blob; width: number; height: number };
export type Job = {
  op: string;
  o: Options;
  files: { id: string; file: Blob }[];
  pages?: Page[];
  layers?: Layer[];
  fields?: Field[];
};
export function run(
  job: Job,
  signal: AbortSignal,
  onProgress?: (s: string) => void,
) {
  return new Promise<Blob>((resolve, reject) => {
    signal.throwIfAborted();
    const q = [
      "protect-pdf",
      "unlock-pdf",
      "repair-pdf",
      "compress-pdf",
    ].includes(job.op);
    const worker = new Worker(
      "/runtime/" + (q ? "qpdf" : "pdf") + ".worker.js",
    );
    function end() {
      worker.terminate();
      signal.removeEventListener("abort", cancel);
    }
    function cancel() {
      end();
      reject(new DOMException("Cancelled", "AbortError"));
    }
    signal.addEventListener("abort", cancel);
    worker.onerror = () => {
      end();
      reject(Error("engine"));
    };
    worker.onmessage = ({ data }) => {
      if (data.progress) {
        onProgress?.(data.progress);
        return;
      }
      end();
      if (data.error) reject(Error(data.error));
      else resolve(data.file);
    };
    worker.postMessage(job);
  });
}
