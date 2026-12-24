"""Optional independent QA after forms-check.mjs and inspect.mjs. Uses synthetic local documents only."""
from pathlib import Path

import pymupdf
from pypdf import PdfReader

for mode in ["filled", "flattened", "redacted"]:
    filename = Path("tmp") / f"{mode}.pdf"
    pdf = PdfReader(filename)
    fields = pdf.get_fields()
    page = pdf.pages[0]
    widgets = [
        ref.get_object() for ref in page.get("/Annots", [])
        if ref.get_object().get("/Subtype") == "/Widget"
    ]
    if mode == "filled":
        assert fields["Name"]["/V"] == "Nguyễn Minh"
        assert fields["Region"]["/V"] == "South"
        assert fields["Choice"]["/V"] != "/Off"
        assert fields["Accept"]["/V"] != "/Off"
        assert len(widgets) == 5
        assert all(widget.get("/AP") and widget["/AP"].get("/N") for widget in widgets)
    else:
        assert not widgets and not fields
        assert "/AcroForm" not in pdf.trailer["/Root"]
    with pymupdf.open(filename) as independent:
        first = independent[0]
        if mode == "redacted":
            assert not first.get_text().strip()
            assert not independent.metadata["author"]
            assert not independent.embfile_count()
            assert len(first.get_images()) == 1
            assert pymupdf.Pixmap(independent, first.get_images()[0][0]).pixel(140, 180) == (0, 0, 0)
        else:
            assert "Nguyễn Minh" in first.get_text()
        first.get_pixmap().save(filename.with_suffix(".png"))
    print(mode, "OK")
