#!/usr/bin/env python3
"""Writes the fidelity traps: ordinary Word documents, each built to lead a reader into the wrong
Markdown, with what each is for.

    python3 fixtures/_tools/make-fidelity.py

The traps in `_traps` ask whether a file can hurt the app or leak what it hides. These ask whether
what comes out is right. Each is a document Word opens without complaint, built around one
habit of Word's or of the people who use it, and `fixtures/fidelity.test.ts` holds its Markdown
to the file beside it, word for word. Those files are written by the test when asked
(`pnpm fidelity:update`) and read by a person before they are committed: they say what Word
shows, which was checked against Word's own rendering of each document.

A real document that converted badly becomes a case here, cut down to the few lines that did it.
Never the document itself: real documents name real people.

Standard library only, and the same bytes every time.
"""
import json
import os
import zipfile

FIXTURES = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(FIXTURES, "_fidelity")
HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = f'xmlns:w="{W}" xmlns:r="{R}"'

STYLES = (
    f'{HEAD}<w:styles {NS}>'
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
    '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="56"/></w:rPr></w:style>'
    + "".join(
        f'<w:style w:type="paragraph" w:styleId="Heading{n}"><w:name w:val="heading {n}"/><w:basedOn w:val="Normal"/>'
        f'<w:pPr><w:keepNext/><w:outlineLvl w:val="{n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="{36 - 4 * n}"/></w:rPr></w:style>'
        for n in range(1, 4)
    )
    + '<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/></w:pPr></w:style>'
    '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style>'
    '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders>'
    + "".join(f'<w:{side} w:val="single" w:sz="4" w:space="0" w:color="auto"/>' for side in ("top", "left", "bottom", "right", "insideH", "insideV"))
    + "</w:tblBorders></w:tblPr></w:style>"
    "</w:styles>"
)


def level(at, fmt, text, start=1, font=None):
    """One level of a list pattern, indented as Word indents it."""
    run = f'<w:rPr><w:rFonts w:ascii="{font}" w:hAnsi="{font}" w:hint="default"/></w:rPr>' if font else ""
    return (
        f'<w:lvl w:ilvl="{at}"><w:start w:val="{start}"/><w:numFmt w:val="{fmt}"/><w:lvlText w:val="{text}"/><w:lvlJc w:val="left"/>'
        f'<w:pPr><w:ind w:left="{720 * (at + 1)}" w:hanging="360"/></w:pPr>{run}</w:lvl>'
    )


BULLETS = "".join(level(at, "bullet", ["", "o", ""][at % 3], font=["Symbol", "Courier New", "Wingdings"][at % 3]) for at in range(3))
NUMBERS = "".join(level(at, ["decimal", "lowerLetter", "lowerRoman"][at % 3], f"%{at + 1}.") for at in range(3))


def numbering(patterns, lists):
    """patterns: {abstract id: levels}; lists: [(num id, abstract id, {level: restart})]."""
    abstract = "".join(f'<w:abstractNum w:abstractNumId="{a}"><w:multiLevelType w:val="hybridMultilevel"/>{levels}</w:abstractNum>' for a, levels in patterns.items())
    nums = "".join(
        f'<w:num w:numId="{n}"><w:abstractNumId w:val="{a}"/>'
        + "".join(f'<w:lvlOverride w:ilvl="{at}"><w:startOverride w:val="{s}"/></w:lvlOverride>' for at, s in (restarts or {}).items())
        + "</w:num>"
        for n, a, restarts in lists
    )
    return f"{HEAD}<w:numbering {NS}>{abstract}{nums}</w:numbering>"


STANDARD_NUMBERING = numbering({0: BULLETS, 1: NUMBERS}, [(1, 0, None), (2, 1, None), (3, 1, {0: 1})])


def run(text, props=""):
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return f'<w:r>{"<w:rPr>" + props + "</w:rPr>" if props else ""}<w:t xml:space="preserve">{text}</w:t></w:r>'


def p(*runs, style=None, num=None, props=""):
    """A paragraph of runs (plain strings are runs of plain text)."""
    inner = "".join(r if r.startswith("<") else run(r) for r in runs)
    pp = (f'<w:pStyle w:val="{style}"/>' if style else "") + (f'<w:numPr><w:ilvl w:val="{num[1]}"/><w:numId w:val="{num[0]}"/></w:numPr>' if num else "") + props
    return f'<w:p>{"<w:pPr>" + pp + "</w:pPr>" if pp else ""}{inner}</w:p>'


def li(num, at, *runs):
    return p(*runs, style="ListParagraph", num=(num, at))


def tc(*paragraphs, props=""):
    inner = "".join(x if x.startswith("<w:p") or x.startswith("<w:tbl") else p(x) for x in paragraphs)
    return f'<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>{props}</w:tcPr>{inner}</w:tc>'


def tr(*cells, header=False):
    return f'<w:tr>{"<w:trPr><w:tblHeader/></w:trPr>" if header else ""}{"".join(cells)}</w:tr>'


def table(*rows, columns=2):
    grid = "".join('<w:gridCol w:w="3000"/>' for _ in range(columns))
    return f'<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid>{grid}</w:tblGrid>{"".join(rows)}</w:tbl>'


SECTION = '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>'


def package(body, numbering_part=STANDARD_NUMBERING, links=()):
    """A Word document: the body, the styles, a numbering part, and links named by relationship."""
    rels = [
        f'<Relationship Id="rIdStyles" Type="{R}/styles" Target="styles.xml"/>',
        *([f'<Relationship Id="rIdNumbering" Type="{R}/numbering" Target="numbering.xml"/>'] if numbering_part else []),
        *(f'<Relationship Id="rIdLink{i}" Type="{R}/hyperlink" Target="{url}" TargetMode="External"/>' for i, url in enumerate(links, 1)),
    ]
    overrides = [
        ("/word/document.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"),
        ("/word/styles.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"),
        *([("/word/numbering.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml")] if numbering_part else []),
    ]
    parts = {
        "[Content_Types].xml": f'{HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
        + "".join(f'<Override PartName="{name}" ContentType="{kind}"/>' for name, kind in overrides)
        + "</Types>",
        "_rels/.rels": f'{HEAD}<Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{R}/officeDocument" Target="word/document.xml"/></Relationships>',
        "word/_rels/document.xml.rels": f'{HEAD}<Relationships xmlns="{PKG}">{"".join(rels)}</Relationships>',
        "word/document.xml": f"{HEAD}<w:document {NS}><w:body>{body}{SECTION}</w:body></w:document>",
        "word/styles.xml": STYLES,
        **({"word/numbering.xml": numbering_part} if numbering_part else {}),
    }
    return parts


CASES = []


def case(name, why, body, **more):
    CASES.append((name, why, package(body, **more)))


# --- Lists ------------------------------------------------------------------------------------

case(
    "list-definitions-dropped",
    "Word, tidying its lists, can drop their definitions and keep the paragraphs that refer to them. "
    "It still draws them as numbered lists, each counted apart. Seen in a real notice of funding.",
    p("Before applying:")
    + li(7, 0, "Register with SAM.")
    + li(7, 0, "Complete the portal registration.")
    + li(7, 0, "Obtain a sign-on.")
    + p("Upload checklist:")
    + li(8, 0, "Determination letter.")
    + li(8, 0, "Program budget."),
    numbering_part=numbering({0: BULLETS}, [(1, 0, None)]),
)

case(
    "empty-paragraphs-between-items",
    "Authors put an empty paragraph between list items for spacing. The list goes on across it; "
    "split, it would come out as two lists numbered 1. and 2).",
    p("The following process is required:")
    + li(2, 0, "Register in the portal.")
    + p()
    + li(2, 0, "Name a primary contact.")
    + p()
    + li(2, 0, "Submit before the deadline.")
    + p("After the list."),
)

case(
    "list-continues-after-a-table",
    "A numbered list interrupted by a table goes on counting after it, as Word draws it.",
    li(2, 0, "Read the schedule below.")
    + table(tr(tc("Task"), tc("Date"), header=True), tr(tc("Posted"), tc("December 7")))
    + li(2, 0, "Apply before the deadline.")
    + li(2, 0, "Wait for the notice."),
)

case(
    "nested-and-restarted-lists",
    "Levels of a list mix numbers, letters and bullets; a second list of the same pattern starts again at 1.",
    li(2, 0, "Eligible applicants")
    + li(2, 1, "Public agencies")
    + li(2, 1, "Nonprofit organizations")
    + li(2, 2, "With a determination letter")
    + li(2, 0, "Allowable costs")
    + li(1, 1, "Personnel")
    + li(1, 1, "Travel")
    + p("A second list:")
    + li(3, 0, "Starts again")
    + li(3, 0, "And goes on"),
)

case(
    "bullets-drawn-from-symbol-fonts",
    "Word's bullets are letters of the Symbol and Wingdings typefaces, which mean nothing as text. "
    "They are bullets, and no letter of theirs is written.",
    li(1, 0, "A filled bullet") + li(1, 1, "An open bullet") + li(1, 2, "A square bullet") + li(1, 0, "Back at the top"),
)

case(
    "numbering-typed-by-hand",
    "Numbers and bullets typed as text, not made by Word. They are text, and must stay text in "
    "Markdown, where '1.' and '-' at the start of a line would make a list.",
    p("1. Typed, not numbered.") + p("2) Also typed.") + p("- A typed dash.") + p("* A typed star.") + p("# Not a heading."),
)

# --- Headings and paragraphs ------------------------------------------------------------------

case(
    "heading-with-a-line-break",
    "A heading and the sentence under it typed as one paragraph, with a line break between. "
    "A Markdown heading cannot hold a break; the heading ends there. Seen in a real notice of funding.",
    p("2. ", run("Content and Form of Application Submission", "<w:i/>"), "     ", "<w:r><w:br/></w:r>",
      run("Applications must be submitted through the grant system.", "<w:b w:val=\"0\"/>"), style="Heading2")
    + p("The next paragraph."),
)

case(
    "spaces-inside-bold-and-italic",
    "Word puts the space next to a bold or slanted word inside the mark as often as outside. "
    "Markdown cannot begin or end a mark with a space.",
    p(run("Applications due: ", "<w:b/>"), "January 6, 2027.")
    + p("Read ", run(" this part ", "<w:i/>"), " carefully.")
    + p(run("3.", "<w:i/>"), run(" Anticipated Dates", "<w:i/>"), style="Heading2"),
)

case(
    "text-that-looks-like-markdown",
    "Characters that mean something in Markdown, used as plain text. They must come out as the same "
    "text, not as emphasis, links, code or tags.",
    p("Use *asterisks* and _underscores_ in file_names_like_this.")
    + p("Brackets [like these](not a link) and a back`tick`.")
    + p("A <b>tag</b> typed as text, and 5 > 3 < 4.")
    + p("A line ending with two spaces  ")
    + p("+ Plus at the start, and a pipe | in the middle."),
)

case(
    "spaces-and-hyphens-of-word",
    "Word's own non-breaking hyphen, optional hyphen, non-breaking space and tab are special marks, not "
    "letters. They are written as the text they show.",
    p("Non", "<w:r><w:noBreakHyphen/></w:r>", "breaking and op", "<w:r><w:softHyphen/></w:r>", "tional hyphens.")
    + p("Ten kilometres, kept together.")
    + p("Name:", "<w:r><w:tab/></w:r>", "Value"),
)

case(
    "line-breaks-inside-a-list-item",
    "A list item of several lines, made with line breaks. They stay inside the item.",
    li(1, 0, "Shataun Example", "<w:r><w:br/></w:r>", "Program Manager", "<w:r><w:br/></w:r>", "60 E Van Buren Street")
    + li(1, 0, "A second item"),
)

case(
    "a-field-inside-a-heading",
    "A heading holding a field (a number Word works out). What Word shows is kept, and the instruction is not.",
    p(run("Table "), '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> SEQ Table \\* ARABIC </w:instrText></w:r>'
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r>', run("1"), '<w:r><w:fldChar w:fldCharType="end"/></w:r>', run(": Award dates"), style="Heading3")
    + p("Dates are subject to change."),
)

case(
    "hidden-text-in-a-list",
    "A list item hidden entirely, and one hidden in part. The hidden item leaves no empty bullet, and "
    "the hidden words do not come out.",
    li(1, 0, "Shown item") + li(1, 0, run("HIDDEN-ITEM", "<w:vanish/>")) + li(1, 0, "Shown ", run("HIDDEN-WORDS ", "<w:vanish/>"), "again"),
)

# --- Tables -----------------------------------------------------------------------------------

case(
    "merged-cells",
    "Cells merged across columns and down rows. Markdown's tables cannot merge; every row keeps its "
    "columns, and no words are lost or repeated in the wrong place.",
    table(
        tr(tc("Category"), tc("Amount"), tc("Notes"), header=True),
        tr(tc("Legal assistance", props='<w:vMerge w:val="restart"/>'), tc("$1,000,000"), tc("Statewide")),
        tr(tc("", props="<w:vMerge/>"), tc("$250,000"), tc("Rural")),
        tr(tc("Total across every category", props='<w:gridSpan w:val="2"/>'), tc("$1,250,000")),
        columns=3,
    ),
)

case(
    "a-table-inside-a-table",
    "A table inside a cell of another, as forms are built. Markdown cannot nest tables; the inner one's "
    "words stay in their cell, row by row.",
    table(
        tr(tc("Field"), tc("Value"), header=True),
        # Word ends every cell with a paragraph, a cell holding a table too.
        tr(tc("Contact"), tc(table(tr(tc("Name"), tc("Program Manager")), tr(tc("Phone"), tc("312-555-0100"))), p())),
    ),
)

case(
    "a-table-with-no-header-row",
    "A table whose first row is not marked as headers, as most are. Markdown's tables must have one; "
    "the first row is taken.",
    table(tr(tc("Task"), tc("Date")), tr(tc("Posted"), tc("December 7")), tr(tc("Due"), tc("January 6"))),
)

case(
    "several-paragraphs-in-a-cell",
    "A cell of several paragraphs and a list. A Markdown cell holds one line; they are kept apart with line breaks.",
    table(
        tr(tc("Item"), tc("Detail"), header=True),
        tr(tc("Contact"), tc(p("Shataun Example"), p("Program Manager"), li(1, 0, "Phone"), li(1, 0, "Email"))),
    ),
)

# --- Links ------------------------------------------------------------------------------------

case(
    "links-in-every-form",
    "A link by relationship, a link made by a field, a link whose words are its address, and a link "
    "styled but going nowhere.",
    p("See the ", f'<w:hyperlink r:id="rIdLink1"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr><w:t>grant portal</w:t></w:r></w:hyperlink>', ".")
    + p("Or ", '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> HYPERLINK "https://example.org/apply" </w:instrText></w:r>'
        '<w:r><w:fldChar w:fldCharType="separate"/></w:r>', run("apply here", '<w:rStyle w:val="Hyperlink"/>'), '<w:r><w:fldChar w:fldCharType="end"/></w:r>', ".")
    + p("Address: ", f'<w:hyperlink r:id="rIdLink2"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr><w:t>https://example.org/portal/</w:t></w:r></w:hyperlink>')
    + p("Styled only: ", run("not a link", '<w:rStyle w:val="Hyperlink"/>')),
    links=("https://example.org/grants", "https://example.org/portal/"),
)


def main():
    os.makedirs(OUT, exist_ok=True)
    for name in os.listdir(OUT):
        if name.endswith(".docx"):
            os.remove(os.path.join(OUT, name))
    manifest = []
    for name, why, parts in CASES:
        with zipfile.ZipFile(os.path.join(OUT, f"{name}.docx"), "w", zipfile.ZIP_DEFLATED) as z:
            for part, body in parts.items():
                info = zipfile.ZipInfo(part, (2026, 12, 9, 12, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(info, body.encode("utf-8"))
        manifest.append({"file": f"{name}.docx", "expect": f"{name}.md", "why": why})
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"make-fidelity: {len(manifest)} cases")


if __name__ == "__main__":
    main()
