import type { Job } from "./job";
declare function importScripts(path: string): void;
declare function Module(
  config: object,
): Promise<{
  FS: {
    writeFile: (name: string, data: Uint8Array) => void;
    readFile: (name: string) => Uint8Array;
  };
  callMain: (args: string[]) => number;
}>;
self.onmessage = async ({ data: { op, files, o } }: MessageEvent<Job>) => {
  try {
    importScripts("/runtime/qpdf.js");
    const q = await Module({
      locateFile: () => "/runtime/qpdf.wasm",
      noInitialRun: true,
      print: () => {},
      printErr: () => {},
    });
    q.FS.writeFile(
      "/in.pdf",
      new Uint8Array(await files[0].file.arrayBuffer()),
    );
    let args: string[] = [];
    if (op === "protect-pdf") {
      if (
        !o.password ||
        o.password !== o.confirm ||
        new TextEncoder().encode(o.password).length > 127 ||
        o.password.includes("\0")
      )
        throw Error();
      args = [
        "--encrypt",
        o.password,
        o.restrict ? crypto.randomUUID() + crypto.randomUUID() : o.password,
        "256",
        ...(o.restrict ? ["--print=none", "--modify=none", "--extract=n"] : []),
        "--",
      ];
    } else if (op === "unlock-pdf") {
      if (!o.password) throw Error();
      args = ["--password=" + o.password, "--decrypt"];
    } else if (op === "compress-pdf")
      args = [
        "--object-streams=generate",
        "--compress-streams=y",
        "--recompress-flate",
        "--compression-level=9",
        ...(o.preset === "lossless"
          ? []
          : ["--optimize-images", "--jpeg-quality=" + o.quality]),
      ];
    const code = q.callMain(["/in.pdf", ...args, "/out.pdf"]);
    if (code !== 0 && code !== 3) throw Error();
    const data = q.FS.readFile("/out.pdf");
    postMessage({
      file: new Blob([data as BlobPart], { type: "application/pdf" }),
    });
  } catch {
    postMessage({
      error:
        op === "unlock-pdf"
          ? "password"
          : op === "repair-pdf"
            ? "repair"
            : "engine",
    });
  }
};
