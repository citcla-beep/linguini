# Crea in revisione/ un foglio Excel per lingua, da inviare a un madrelingua.
# Si usa con: npm run revisione   (serve openpyxl: pip install openpyxl)
import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).resolve().parent.parent / "revisione"
# Lingue, nomi e font arrivano da src/langs.js (campo review), tramite esporta-frasi.mjs
TALL = {"km", "zh", "ja"}  # scritture che hanno bisogno di righe più alte
HEAD = ["ID", "Priority", "Topic", "Meaning (English)", "Phrase", "Correct?", "Better phrase", "Comments"]
WIDTHS = [16, 10, 16, 32, 42, 11, 42, 36]
HEADER_ROW = 8

INK, YELLOW = "12235F", "FFF1C7"
line = Side(style="thin", color="C3CFF0")
border = Border(bottom=line)


def build(lang, info):
    name, font, rows = info["name"], info["font"], info["rows"]
    wb = Workbook()
    ws = wb.active
    ws.title = f"{name} review"
    ws.sheet_view.showGridLines = False

    ws["A1"] = f"{name} travel phrases: please check"
    ws["A1"].font = Font(name="Arial", size=16, bold=True, color=INK)
    notes = [
        "An Italian traveller will use these phrases. Please check that they are correct, natural and polite.",
        "Fill in the yellow cells only. In “Correct?” choose Yes or No.",
        f"If you choose No, write a better phrase in {name}, in {name} script. Keep it short and easy to say.",
        "If you have little time, please check the rows marked HIGH first (health, safety, food).",
        "Please do not change the ID column. The first row below is only an example. Thank you!",
    ]
    for i, note in enumerate(notes, start=2):
        ws.cell(i, 1, note).font = Font(name="Arial", size=11)

    for col, (title, width) in enumerate(zip(HEAD, WIDTHS), start=1):
        cell = ws.cell(HEADER_ROW, col, title)
        cell.font = Font(name="Arial", size=11, bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor=INK)
        cell.alignment = Alignment(vertical="center")
        ws.column_dimensions[cell.column_letter].width = width
    ws.row_dimensions[HEADER_ROW].height = 24

    example = ["(example)", "", "Greetings", "Thank you", "(original phrase)", "No",
               "(your better phrase)", "More polite with older people"]
    data = [[r["id"], "HIGH" if r["urgent"] else "", r["topic"], r["english"], r["text"], None, None, None] for r in rows]
    for n, values in enumerate([example, *data], start=HEADER_ROW + 1):
        is_example = n == HEADER_ROW + 1
        for col, value in enumerate(values, start=1):
            cell = ws.cell(n, col, value)
            script = col in (5, 7) and not is_example
            cell.font = Font(
                name=font if script else "Arial", size=13 if script else 11, italic=is_example,
                bold=col == 2, color="C42834" if col == 2 else "52608F" if is_example or col == 1 else "000000")
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            cell.border = border
            if col >= 6 and not is_example:
                cell.fill = PatternFill("solid", fgColor=YELLOW)
        ws.row_dimensions[n].height = 42 if lang in TALL else 34

    first, last = HEADER_ROW + 2, HEADER_ROW + 1 + len(rows)
    choice = DataValidation(type="list", formula1='"Yes,No"', allow_blank=True)
    ws.add_data_validation(choice)
    choice.add(f"F{first}:F{last}")
    ws.freeze_panes = ws.cell(HEADER_ROW + 1, 1)
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = f"{HEADER_ROW}:{HEADER_ROW}"

    path = OUT / f"linguini-{name.lower()}-review.xlsx"
    if path.exists():
        sys.exit(f"{path} esiste già e potrebbe contenere correzioni: spostalo o rinominalo, poi riprova.")
    wb.save(path)
    print(f"{path}: {len(rows)} frasi, {sum(r['urgent'] for r in rows)} prioritarie")


OUT.mkdir(exist_ok=True)
for code, info in json.loads(sys.stdin.buffer.read().decode("utf8")).items():
    build(code, info)
