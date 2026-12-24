// A failed qpdf rewrite may be caused by a wrong final startxref pointer.
// Do not alter object data or follow offsets into earlier incremental revisions.
export async function restorePointer(input: Blob): Promise<Blob> {
  const start = Math.max(0, input.size - 4 * 1024 * 1024);
  // A single-byte decoder preserves the correspondence between characters and offsets.
  const tail = new TextDecoder("windows-1252").decode(
    await input.slice(start).arrayBuffer(),
  );
  const trailer = /(?:^|[\r\n])startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail);
  if (!trailer) throw Error("repair");
  const body = tail.slice(0, trailer.index);
  const lastRevision = body.lastIndexOf("%%EOF");
  const classic =
    Math.max(body.lastIndexOf("\nxref"), body.lastIndexOf("\rxref")) + 1;
  let candidate = -1;
  if (
    classic &&
    classic > lastRevision &&
    /^xref\s+\d+\s+\d+\s+/.test(body.slice(classic, classic + 96)) &&
    body.lastIndexOf("trailer") > classic
  )
    candidate = classic;
  const marker = body.lastIndexOf("/XRef");
  if (marker > lastRevision && marker > candidate) {
    const chunk = body.slice(Math.max(0, marker - 8192), marker + 5);
    const objects = chunk.matchAll(
      /(?:^|[\r\n])(\d{1,10})[ \t]+\d{1,5}[ \t]+obj\b/g,
    );
    let pos = -1;
    for (const object of objects)
      pos = object.index + object[0].indexOf(object[1]);
    if (
      pos >= 0 &&
      /\/Type\s*\/XRef$/.test(chunk.slice(pos)) &&
      !chunk.slice(pos).includes("endobj") &&
      body.trimEnd().endsWith("endobj")
    )
      candidate = marker + 5 - chunk.length + pos;
  }
  if (
    candidate < 0 ||
    candidate <= lastRevision ||
    start + candidate === Number(trailer[1])
  )
    throw Error("repair");
  return new Blob(
    [
      input.slice(0, start + trailer.index),
      "\nstartxref\n" + (start + candidate) + "\n%%EOF\n",
    ],
    { type: "application/pdf" },
  );
}
