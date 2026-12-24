import type { Field } from "./model";
export async function inspect(file: File): Promise<Field[]> {
  const {
    PDFDocument,
    PDFName,
    PDFDict,
    PDFTextField,
    PDFDropdown,
    PDFRadioGroup,
    PDFCheckBox,
  } = await import("pdf-lib");
  const d = await PDFDocument.load(await file.arrayBuffer(), {
    updateMetadata: false,
  });
  const obj = d.catalog.lookupMaybe(PDFName.of("AcroForm"), PDFDict);
  if (obj?.has(PDFName.of("XFA"))) throw Error("xfa");
  const fields = d
    .getForm()
    .getFields()
    .map((f) => {
      const base = { name: f.getName(), readonly: f.isReadOnly() };
      if (f instanceof PDFTextField) {
        if (f.isPassword()) throw Error("unsupported");
        return { ...base, type: "Text", value: f.getText() || "" };
      }
      if (f instanceof PDFCheckBox)
        return { ...base, type: "Check", value: f.isChecked() };
      if (f instanceof PDFDropdown || f instanceof PDFRadioGroup)
        return {
          ...base,
          type: f instanceof PDFDropdown ? "List" : "Radio",
          value:
            (f instanceof PDFDropdown ? f.getSelected()[0] : f.getSelected()) ||
            "",
          options: f.getOptions(),
        };
      throw Error("unsupported");
    });
  if (!fields.length) throw Error("noform");
  return fields;
}
