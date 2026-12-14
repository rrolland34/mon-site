"""Comparer les glyphes MathJax des six PDF au témoin imprimé du lot T1."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

import pdfplumber


def signature(path):
    glyphs = Counter()
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            if abs(page.width - 595) > 3 or abs(page.height - 842) > 3:
                raise ValueError(f"{path.name}, page {page.page_number} : format A4 attendu")
            for char in page.chars:
                font = char["fontname"].rsplit("+", 1)[-1]
                if not font.startswith("MathJax_") or not char["text"].strip():
                    continue
                if not (0 <= char["x0"] <= char["x1"] <= page.width and
                        0 <= char["top"] <= char["bottom"] <= page.height):
                    raise ValueError(f"{path.name}, page {page.page_number} : glyphe hors page {char['text']!r}")
                glyphs[font, char["text"]] += 1
        entries = sorted((font, text, count) for (font, text), count in glyphs.items())
        digest = sha256(json.dumps(entries, ensure_ascii=True).encode()).hexdigest()
        return {"pages": len(pdf.pages), "glyphs": sum(glyphs.values()), "sha256": digest}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Dossier des six PDF produits par la suite typographique")
    args = parser.parse_args()
    fixture = Path(__file__).parent.parent / "fixtures" / "mathJaxTypographyPdf.before.json"
    cases = json.loads(fixture.read_text(encoding="utf-8"))["cases"]
    for case, expected in cases.items():
        for variant in ("correction", "archive"):
            pdf = args.directory / f"{case}-{variant}.pdf"
            actual = signature(pdf)
            if actual != expected:
                raise ValueError(f"{pdf.name} : attendu {expected}, obtenu {actual}")
            print(f"{pdf.name} : {actual['pages']} pages A4, {actual['glyphs']} glyphes MathJax conservés")


if __name__ == "__main__":
    main()
