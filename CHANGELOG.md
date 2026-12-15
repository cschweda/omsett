# Changelog

Every change to Omsett is recorded here, newest first, in the same pull request that makes it.
Changes not yet given a version number go under a heading named "Unreleased" at the top.

The paragraph that opens a version is its teaser: the home page shows its first three sentences
in the "What's new" banner, so keep it to two or three sentences on what a visitor will notice.
A line beginning "Released" gives the date.

## Unreleased

A calmer converter, and much better Markdown from Word. Drop a file, pick a format, press
Convert: everything else is out of the way until it is wanted. Footnotes, text boxes and
pictures now come through to Markdown, the pictures in a folder beside it.

### Changed

- **One screen, less on it.** Before a file there is the drop zone and nothing else: the list
  of every format folds under "What can it convert?". After a file is added the drop zone
  shrinks to one line for adding more, and the formats come straight after it.
- **Choose, then Convert.** Pressing a format chooses it; one Convert button converts. The
  Convert button on every format is gone. What converting to the chosen format keeps and loses
  is said once, beneath the formats, with its settings, where before it was repeated on every
  tile.
- **Formats beyond the first four fold under one line** ("More formats"), which names them and
  opens on a press, and opens by itself while the chosen format is one of them.
- **A quieter top.** The navigation carries About, Settings, GitHub and the theme; Trust,
  Technical details, What's new and Security are in the footer. What's new is one line, and the
  wordmark is smaller.
- **Deploys that start together wait their turn.** Several pushes at once started several builds
  in one checkout, and one failed on a file another had just removed. The publish script now
  takes a lock, and clearing old files no longer fails on one already gone.
- **The server can no longer be stopped by a name it cannot look up.** The rules that pass visit
  counts and accessibility checks on now look up the far end when a request comes, not when nginx
  starts. On 4 December 2026 a name that could not be found at startup stopped nginx and every
  site on the server for nearly seven hours. The site's nginx configuration needs a `resolver`
  line for this (`docs/deploy-digitalocean.md`).

### Added

- **Twenty-one more kinds of document: writing in marks.** reStructuredText, LaTeX, AsciiDoc,
  Org, MediaWiki, DocBook, Jupyter notebooks, Textile, Djot, DokuWiki, Jira markup, Muse, manual
  pages, JATS journal articles, OPML outlines, Creole, txt2tags, TWiki, Tiki, Vimwiki and POD
  are read, and become Word, OpenDocument, PDF, EPUB, Markdown, HTML, RTF or each other. Ten of
  them are written too: reStructuredText, LaTeX, AsciiDoc, MediaWiki, DocBook, Jupyter
  notebooks, Djot, manual pages, JATS and OPML, from any document, PDF, book or table. Pandoc
  does the reading and writing, fetched only when one of these is converted, shut off from
  every file but the one it is given.
- **What such a document leans on is said, not guessed.** A document that asks for another file
  to be put into it is converted without it and says how many parts are missing; one made
  wholly of other files is refused. A LaTeX document's own commands are followed, so their
  words are kept; where a command is defined as itself, or multiplies without end, Omsett works
  that out first and reads the document without them, and says so. LaTeX is read, never run.
- **Letters that look like marks stay letters.** A sentence that begins with a dash, holds
  double brackets or ends in two colons is ordinary writing in a Word document and a list, a
  link or a term in wiki text. Omsett guards such letters itself before the page is written.
  The reStructuredText, AsciiDoc and Djot it writes were read back by docutils, Asciidoctor and
  djot.js, each word for word.
- **Fidelity traps for all of them.** Twenty-eight documents written by hand in these formats,
  each built round something its format does that a reader gets wrong, are held word for word
  to the Markdown they must become; and one page full of letters that are marks in some format
  is written in each of the ten and read back, every word of it. They found, and this change
  fixes: sign names Pandoc's LaTeX reader reads as nothing (`\textbar`, `\texteuro` and thirty
  more); notes at the foot that came out as links and a list; a journal article's list of
  references left out; wiki links pointing at pages that are not there; boxes to tick lost
  from Djot and Vimwiki; an AsciiDoc table's last row taken for a footer; and words above the
  first heading left out of an outline.

- **Fidelity traps.** Eighteen ordinary Word documents, each built around one habit of Word's
  that leads a reader into the wrong Markdown (lists whose definitions Word dropped, a heading
  with a line break in it, merged cells, a table in a table, text that looks like Markdown), each
  held word for word to the Markdown it must come out as, which was checked against what Word
  itself shows. Every fix from now on comes with one.
- **Pictures beside the Markdown.** Converting anything with pictures to Markdown (a Word
  document, a web page, a book, a presentation) gives a ZIP: the Markdown, and its pictures in
  a folder named `images`, linked from it as `images/picture-1.png` and so on. The same picture
  used twice is one file. A picture whose bytes are not the kind it claims is left out and its
  description written instead. "Pictures" offers two other ways: inside the Markdown, as before,
  or the descriptions only. With no pictures, Markdown is still one plain file.

- **Fifteen more kinds of picture.** Frames of film (DPX, Cineon), JPEG 2000 codestreams
  (`.j2k`), Farbfeld, Portable FloatMap, the X Window System's pictures written as program text
  (XPM, XBM), old Macintosh PICT, ImageMagick's own MIFF, JNG, multi-page fax DCX (its first
  page), and four from research and space (VIFF, VICAR, PGX, FL32) are read, and become any
  picture Omsett writes. DPX, JPEG 2000 codestreams, Farbfeld and Portable FloatMap are written
  too, without loss, each held to every pixel by a test; XPM is written in at most 256 colours,
  and the picker says so. Each is known by its contents, states its
  size before it is decoded, and is refused where it stops short of the picture it promises.

- **Camera raw files.** Canon (CR2, CR3 and the older CRW), Nikon (NEF), Sony (ARW), Fujifilm
  (RAF), Olympus (ORF) and Panasonic (RW2, and Leica's RWL) raw files are developed, the right
  way up, and become any picture Omsett writes. They are developed with standard settings, so
  colours may differ a little from the camera's own picture. A raw file that stops short is
  refused: the decoder alone would have filled the gap with nothing and called it whole.

### Fixed

- **A large TIFF was not recognised.** Many programs write a TIFF with its list of contents
  after the picture, and in any picture over half a megabyte that put it past the part of the
  file Omsett read to say what a file is. Such a TIFF was called unknown, Omsett's own large
  TIFFs included. The list is now read from where the file says it is.
- **A table inside a table's cell** came out as its bare text, with `&#xA;` where its rows met.
  Each of its rows is now one line of the cell, its cells kept apart by a bar.
- **A list item whose words are all hidden** came out as an empty bullet. It is left out, as
  hidden text is.
- **Markdown that any editor reads back as written.** A heading with a line break in it came out
  as a paragraph, since a Markdown heading cannot hold one; it now ends at the break, and what
  follows is a paragraph under it. A space inside the edge of bold or slanted words was written
  as `&#x20;`; it is moved outside them. A test reads the Markdown of every document sample back
  and requires the same headings, list items and tables as the page it came from.
- **Lists Word draws but the file no longer defines.** Word, tidying a document's lists, can
  drop their definitions and keep the paragraphs that refer to them, and still draws those as
  numbered lists. They were written as plain paragraphs; they are now numbered lists, as Word
  shows them.
- **An empty paragraph between list items no longer ends the list.** A numbered list with a
  blank line between items came out as several lists, numbered "1." then "2)".
- **Footnotes and endnotes are kept.** Each becomes a Markdown footnote (`[^1]`), and in a web
  page a numbered note at the end that links back. A note referred to more than once is written
  once. Before, the reference and the note were both dropped.
- **No more lost words.** Text in text boxes is written after the paragraph that holds it, and
  text wrapped in custom XML or moved with changes tracked is kept. Before, all three vanished.
  Where moved text used to be is still left out, and so is a shape the document hides (marked
  hidden, or styled invisible), picture or text box, with everything in it.
- **Superscript and subscript stay that way in Markdown**, written as `<sup>` and `<sub>`. Before,
  x² became x2 and mc² became mc2.
- **Paragraphs in a table cell stay apart** in Markdown, with a line break between them. Before,
  "1" and "second line" became "1second line". A table with no row of headers takes its first
  row as them, rather than an empty one.
- **Lists made by Word's list styles** (List Bullet, List Number) are lists. A numbered list
  interrupted by a paragraph goes on counting, and starts again where Word says it does.
- **Bold and italic from character styles** (Strong, Emphasis) are kept. A heading's own bold is
  not written into it.
- **Headings set by a style based on a heading**, or by the outline level on the paragraph, are
  headings. A table of contents' heading is not.
- **Links made with a HYPERLINK field** are links. Only web, mail and in-document addresses are kept.
- **Code** is kept: text in a fixed-width typeface or a code style as `code`, paragraphs in a code
  style as one code block, with their line breaks.
- **A table of contents Word worked out is left out.** It repeated the headings with page numbers
  that mean nothing once converted, and linked to places that were not there.
- **Lists with a list inside them** are written tight in Markdown, without a blank line between
  every item.
- Two traps: a footnote referred to ten thousand times, and moved, boxed and noted text that must
  not come across.

### Known

- Org, Textile, DokuWiki, Jira markup and Muse are read but not yet written: Pandoc's writers
  for them let too many ordinary letters be read as marks, and the page of marks shows which.
  Typst and FictionBook are not read yet: Pandoc's Typst reader runs the document's code, and
  its FictionBook reader drops tables and lists without saying so.
- AsciiDoc written by Omsett guards a mark by writing the letter's number (`&#42;` for a star).
  It reads correctly everywhere and looks heavy in an editor.
- A document in marks is read up to a megabyte. A few shapes of text (tens of thousands of
  unclosed marks in Org or MediaWiki) take Pandoc longer than the time a conversion is given,
  and are stopped there.

## 0.64.0

Released 26 November 2026.

A PDF can now be split: every page as a PDF of its own, or the pages you name, in the order you
name them, as one PDF. The pages are copied as they are, words and all. Scripts, attached files,
comments, the author's details and anything that runs are left behind.

### Added

- **Split or take pages.** Choosing PDF for a PDF offers "Split or take pages": every page as its
  own PDF (up to 500), or a range such as 2-5, 9 as one PDF. "9, 1" puts the last page first.
  It is done by qpdf, the PDF toolkit built to cope with damaged and hostile files, as
  WebAssembly (1.3 MB), fetched only when a PDF is split and verified before it runs.
- **What goes with the pages is decided by Omsett.** The whole file is listed and cleaned before
  any page is taken: scripts and every action but a link to a page or a web or mail address,
  attached files, comments and who wrote them, sound and film, bookmarks, the author and the
  document's details, and the structure tree, which would still describe pages left out. What
  was typed into a form is kept, drawn on its page. Every PDF written is read again before it is
  handed over, and refused if anything taken out is still in it.
- **Refused:** a protected (encrypted) PDF, one that qpdf would have to repair, one with layers
  (which can hide part of a page in more ways than a check can follow; drawing its pages as
  pictures leaves hidden layers out, and the refusal says so), and one with redactions marked but
  not yet applied, whose hidden words are still in the file.
- **Reviewed before release.** An adversarial review found nine ways something could go with the
  pages: attachments by another route, layers hidden by rules the first check missed, a page's
  share of resources used only by another, the author's details reached another way, signers'
  certificates, actions carrying more than where they go, pictures kept in other files, a packed
  stream unpacked, and qpdf wearing out after a few hundred calls. Each is closed and tested.
- Four traps, and a sample full of what must not be carried (`full-of-things.pdf`).

### Changed

- **One format can now be offered to itself, where the registry says what that does**
  (`itself` on a capability's write). PDF is the only one. Every other format still says
  "Already …".

### Known

- A split PDF has no accessibility tags. The tile says so before converting. Keeping the tags of
  the pages taken is planned.

## 0.63.0

Released 26 November 2026.

A PDF's pages can now be made into pictures: PNG or JPEG, and any other picture format by way of
PNG. Every page becomes a picture of its own, or only the first if you choose. They are drawn in
your browser by pdf.js, the PDF reader built into Firefox.

### Added

- **PDF to pictures.** Each page is drawn at 150 dots to the inch, on white, and named for its
  page. Every page or the first page is a choice; every page is the default, up to 100 pages. A
  page larger than a poster is drawn smaller to fit. What the file marks hidden (a layer turned
  off) is not drawn. Where the format is chosen, it says that the words become part of the
  picture and can no longer be selected, searched or read aloud.
- **pdf.js trusts nothing in the PDF.** Its typefaces are drawn as outlines, never installed; a
  picture inside it is decoded by pdf.js's own code, never by the browser's; and pdf.js fetches
  nothing. The typefaces, character tables and decoders it asks for come from this site,
  checked against their hashes first.

### Changed

- **A conversion in two steps carries every file across.** Where a first step makes several
  files (a PDF's pages), the second converts each of them; before, it would have taken only the
  first.

## 0.62.0

Released 26 November 2026.

Wave64 files convert now, and so do the WAV files that some recorders write as RF64 or BW64.
Each is read to exactly the sound it holds, and Wave64 is written byte for byte as ffmpeg writes it.

### Added

- **Wave64 is read and written**, by Omsett's own code: Sony's form of WAV for recordings past
  four gigabytes, with the same sound kept exactly. It converts to and from WAV, FLAC, AIFF, AU
  and MP3, and through WAV to the rest.
- **RF64 and BW64 are read as WAV.** They are WAV with a table of eight-byte lengths at the
  front, and keep a WAV's name; field recorders and broadcasters often write every file that way.
  A file without its table, or whose table says more than the file holds, is refused.
- Five traps and a code trap: Wave64 cut short or with a part shorter than its own head, RF64
  cut short, without its table, or claiming a terabyte.

## 0.61.0

Released 26 November 2026.

M4A, AAC, AC-3, WMA, Ogg Vorbis, Opus, WavPack and TTA can now be converted. Sound can be
packed small as Opus or Ogg Vorbis, at a quality you choose, or kept whole as WavPack or Apple
Lossless. The engine, a 3 MB build of FFmpeg made for Omsett, is fetched only when one of these
is converted.

### Added

- **The long tail of sound.** Read: M4A (AAC and Apple Lossless), AAC on its own, AC-3 and
  E-AC-3, WMA (all four kinds), Ogg Vorbis, Opus, WavPack and TTA. Written: Opus and Ogg Vorbis
  (smaller, standard or best), WavPack, and M4A as Apple Lossless. Each converts to WAV, FLAC,
  AIFF, AU and MP3 as well, and those to it. AAC, AC-3 and WMA are read only: their encoders are
  covered by patents and are not in the build.
- **The engine is Omsett's own build of libav.js** (FFmpeg 9.0.2, LGPL-2.1-or-later, with Opus
  and libvorbis, BSD-3-Clause), audio only, with nothing GPL in it. The script that builds it is
  in `packages/engines/vendor/libav/build`, and building again gives the same bytes.
- **A damaged or cut-short sound file is refused**, where a player would play what it could
  find. FFmpeg is told to stop at damage; a file that holds less sound than its container says,
  or a stream whose last stretch is cut off, is refused. An Ogg file (Vorbis, Opus) is walked by
  Omsett page by page first, every checksum checked and its end required to be marked, because
  FFmpeg's reader plays a damaged page. A file that holds a film, or more than one track of
  sound, is refused rather than converted in part. Titles, artists, comments and cover pictures
  are never carried across, and nothing about the program that wrote a file is written into it.
- **What keeps every bit keeps every bit.** WavPack is written at the sound's own depth, 32-bit
  numbers and fractions included. Apple Lossless cannot hold fractions or numbers past 24 bits,
  so such a sound is refused for M4A rather than cut down.
- 26 trap files, five code traps, and a sample of each format, all made by ffmpeg from the
  test notes.

### Known

- AAC on its own, WMA and Opus carry no checksum over their sound, so damage inside a stretch
  of their sound cannot be told from sound, and is played as any player plays it. A file cut
  short is still refused.
- A WavPack file of 32-bit whole numbers is written correctly (the reference tool verifies it)
  but cannot be read: FFmpeg's reader fails its own check on every such file, and Omsett will not
  read one with that check turned off. It is refused in words that say so.

## 0.60.0

Released 26 November 2026.

RTF documents and plain text can now be converted, to and from Word, ODT, Markdown, a PDF and
the rest. RTF is read by Pandoc, fetched only when an RTF is converted, after Omsett has taken
out anything the author deleted; it is written by Omsett itself, with real headings, lists and
tables.

### Added

- **RTF is read and written.** Reading uses Pandoc, the document converter, in the Pandoc
  project's own WebAssembly build (GPL-2.0-or-later), fetched once and only for an RTF, its size
  shown first. Omsett walks every RTF before Pandoc does: words deleted with changes tracked are
  taken out, which Pandoc would keep; nesting deeper than any document, raw data longer than the
  file, and a file cut short or with words after its end are refused. Headings, bold and italic,
  links, lists at their levels, tables with their heading rows, footnotes, pictures and the
  title and language come across; hidden words, comments, the instructions behind fields,
  embedded objects and the author do not. Writing RTF is Omsett's own: real headings, real
  lists (not lines that begin with a bullet), tables with their heading rows marked, and the
  title and language stated.
- **Plain text is read and written.** A `.txt` becomes a page a paragraph to each block of
  lines; a document becomes text with its headings, lists and tables set out as lines and its
  pictures as their descriptions. A `.txt` that is JSON, a table or subtitles is still read as
  that.
- **15 trap files**, and a code trap for each format.

### Known

- **A picture in an RTF comes without a description**, as RTF has nowhere to keep one; a
  written RTF puts a picture's description after it as words.
- **Pandoc 3.10 is shipped, not 3.14**, because 3.10 is what the Pandoc project publishes on
  npm, where every other engine comes from. Two of its slips with RTF are mended by Omsett
  (letters given by number, and a list before a table); a newer Pandoc is a version change.

## 0.59.0

Released 26 November 2026.

A presentation's speaker notes can now come with it, if you ask: tick "Include speaker notes"
and each slide's notes follow it under a heading of their own. They are still left out unless
you do, and a hidden slide never comes, notes and all.

### Added

- **Speaker notes, as a choice**, for PowerPoint (PPTX and PPT) and OpenDocument (ODP)
  presentations going to any format: a web page, Word, Markdown, PDF, an EPUB, an ODT. Off by
  default each time; only the notes themselves are read, not the rest of the notes page.

### Changed

- **A choice is offered wherever in a conversion it is used.** A workbook going to PDF or to a
  Word document can now be given its sheet, and its page a language, as one going to CSV
  always could; before, only the last step of a conversion offered choices.

## 0.58.0

Released 26 November 2026.

Omsett now writes OpenDocument text. A Word document, a web page, Markdown, a PDF, a
presentation or a book can become an ODT, with real headings, lists, tables with heading rows,
links, and pictures with their descriptions, in the language the page says it is in.

### Added

- **ODT is written**, from a page, and so from everything that becomes a page: DOCX, DOC,
  Markdown, HTML, PDF, PPTX, PPT, ODP, EPUB and the Kindle books, and spreadsheets set out as a
  table. Headings are headings at their levels, lists are lists, a table's heading rows are
  marked as its headers, quotations and code are set apart, and the document states its title
  and language. Pictures inside the page go into the document with their descriptions; a picture
  kept on a website is not fetched, and its description and address are written in its place.
  A written ODT validates against OASIS's schema for OpenDocument 1.3.

### Fixed

- **An ODT's subscript, superscript and struck-out text are read as such, and a quotation as
  a quotation.** They were read as plain text, and a quotation as slanted words.

## 0.57.0

Released 26 November 2026.

OpenDocument presentations, the .odp files LibreOffice Impress saves, can now be converted: to a
web page, a Word document, Markdown, a PDF or an EPUB, a section to each slide. Speaker notes,
hidden slides and shapes the audience never saw stay behind. With this, all three OpenDocument
kinds are read.

### Added

- **ODP is read** (and OTP, its template). It becomes the same page a PPTX does: each slide a
  section with its title as a heading, its outline as lists at their levels, bold, italic,
  links, tables with their heading rows, and pictures with their descriptions. Each slide's
  boxes are read by the same code that reads an ODT. Read only.
- **What the audience was not shown is left behind**: speaker notes, hidden slides, shapes
  hidden outright or shown only when printed, groups hidden whole, placeholders never filled in
  (and their "Click to add" prompts), the slide's number, date and footer, and the author. The
  details before converting count the slides and say which of these a presentation holds.
- **20 trap files**, and a code trap. An adversarial review of the reader found six ways
  something hidden could get through, a kind of shape that was dropped, and counts in the
  details that were wrong, before release; each is fixed and has its trap or test.

### Fixed

- **In every OpenDocument reader, a word is read in the vocabulary it belongs to.** Two
  attributes of one name in two vocabularies, a drawing's `display` and a text's `display`,
  were taken for one, and the second could undo the first. Each is now read as itself, in ODT
  and ODS as in ODP.
- **Hidden is hidden wherever it is said.** A slide's style that hides it is found among the
  named styles as well as the slide's own, and through the style it is based on; a layer that is
  not shown hides what is on it; and a box inside a box of text is held to the same rules as one
  on the slide.

### Known

- **Every slide that is not hidden is converted, whichever slide show the presentation is set
  to play.** A presentation can name a custom show of some of its slides; Omsett does not yet
  choose by it.

## 0.56.0

Released 26 November 2026.

OpenDocument spreadsheets, the .ods files LibreOffice saves, can now be converted: to XLSX, CSV,
JSON or any other data format, a sheet at a time or all at once. Numbers stay numbers, dates
stay dates, and each formula gives the value it last showed; hidden sheets and comments stay
behind.

### Added

- **ODS is read** (and OTS, its template), into the same shape an XLSX and an XLS are, so it
  converts to everything they do: XLSX, CSV, TSV, JSON, YAML, XML and the rest, a web page and
  through it PDF, a Word document and Markdown, and contacts and calendars where its columns
  say so. Which sheet is converted is a choice, as for any workbook. Read only.
- **Its cells are what they say they are**: numbers, money and percentages as numbers, dates
  and moments as dates, times of day, truths, text in several paragraphs as lines, an error as
  the error shown. Formulas are never worked out. A guide to how a word is said is not its text.
- **What a conversion leaves behind**: hidden sheets, comments on cells, macros (never run),
  and the author. The details before converting list the sheets and say which of the rest a
  spreadsheet holds.
- **17 trap files**, and a code trap: a row repeated a million times and a cell across two
  million columns, both counted before anything is set aside; a bomb; a password; groups of
  rows two hundred deep; a formula that asks another site for a page; a hidden sheet that says
  in another vocabulary that it is shown, and one hidden by the style its style is based on; a
  cell repeated one and a half times. An adversarial review of the reader found five problems
  before release; each is fixed and has its trap or test.

### Fixed

- **A workbook whose first row is very long cells no longer runs the converter out of
  memory.** Each cell of the first row names a column, and each name was made by copying the
  cell: sixteen thousand cells of a million letters, from a file of a few kilobytes, asked for
  sixteen gigabytes. A column's name is now kept to 255 letters. This held for XLSX and XLS
  too.
- **A part of an office file that declares shorthand of its own is refused wherever it does
  so.** The check looked at the first four thousand letters, and a long comment could push the
  declaration past it. Every office reader (DOCX, PPTX, ODT, XLSX, ODS) now looks at the whole
  part.

## 0.55.0

Released 26 November 2026.

OpenDocument text, the .odt files LibreOffice saves and many governments ask for, can now be
converted: to a Word document, a web page, Markdown, a PDF or an EPUB, with its headings, lists,
tables, links and pictures. What its author deleted, hid or wrote in the margin stays behind.

### Added

- **ODT is read** (and OTT, its template). It becomes the same page a Word document does, and
  through it DOCX, Markdown, PDF or EPUB: headings with their levels, bold and italic as the
  styles say, links to web and mail addresses, lists at their levels and numbered where the
  list's style numbers them, tables with their heading rows, and pictures with their
  descriptions. The title and language are taken from the file. Read only.
- **What the author took out or kept aside is left behind**: text deleted with changes tracked,
  comments, footnotes, hidden words, hidden paragraphs, sections hidden outright or on a
  condition, the author's name, and macros, which are never run. The details before converting
  say which of these a document holds.
- **22 trap files** for the new reader, and a code trap. Among them an entity bomb, a text part
  that unpacks to three hundred megabytes, styles that take from each other in a circle, a
  billion spaces in one mark, a picture kept on another site, one outside the document, one
  named as a PNG that is a script, a hidden paragraph inside a box of text, a hidden field, a
  hidden column, and a hidden section that says in a vocabulary of its own that it is shown.
  An adversarial review of the reader found six ways hidden words could get through and one
  way two paragraphs ran together, before release; each is fixed and has its trap or test.
- **OpenDocument's names are read as the file declares them.** A part of another vocabulary
  with the same name as one of OpenDocument's (a `display`, a `text-properties`) is never taken
  for it, whatever prefix the file gives either.

### Fixed

- **A picture inside a Word document, a presentation or an ODT is believed by its bytes, not
  its name.** A part named as a PNG that was something else was carried into the page as a
  picture, where it showed as a broken one. It is now described in its place.

## 0.54.1

Released 26 November 2026.

Office files saved with macros, as templates or as slide shows (.docm, .dotx, .pptm, .ppsx,
.xlsm and the rest) now convert as the documents, presentations and workbooks they are. Their
macros are never run and never carried over.

### Added

- **DOCM, DOTX and DOTM are read as Word documents; PPTM, PPSX, PPSM, POTX and POTM as
  presentations; XLSM, XLTX and XLTM as workbooks.** Each is its family's package under another
  label, and was refused as a format Omsett does not know. Now it is read by its family's
  reader, under the same limits. The details before converting say when a file holds macros,
  and that they are removed.
- **12 trap files**, one for each label, those that may hold macros carrying one set to run on
  opening, and a presentation with macros named as a Word document.

## 0.54.0

Released 26 November 2026.

PowerPoint presentations from before 2007, the ones ending in .ppt, can now be converted: to a
web page, a Word document, Markdown, a PDF or an EPUB. Each slide becomes a section with its
title as a heading, and its bullets, tables, links and pictures come with it; speaker notes and
hidden slides stay behind.

### Added

- **PPT is read** (and PPS and POT, its slide show and template). It becomes a web page, and
  through one a Word document, Markdown, a PDF or an EPUB, the same page a PPTX becomes:
  titles as headings, bullets as lists at their levels, bold, italic, links to web and mail
  addresses, tables, and PNG and JPEG pictures with their descriptions. The language is taken
  from the text, and the title from the file. Read only.
- **What the audience was not shown is left behind**: speaker notes, hidden slides, shapes
  hidden in the editor, the author's name, and the words of a slide as an earlier save left
  them, which PowerPoint keeps in the file when it saves quickly. Macros are never run.
- **A presentation locked with a password, or saved by PowerPoint 95 or earlier, is refused**
  in words that say so.
- **27 trap files** for the new reader, among them a chain of saves that leads back to itself,
  directories and slides two gigabytes into a file of a few thousand bytes, a slide listed
  twice or under two thousand names, groups of shapes two hundred deep, a table of 160,000
  cells, a picture that is a script, a hidden group and a hidden placeholder whose words are
  kept elsewhere, letters that would write a link each a billion characters long, and a code
  trap. PPT is fuzzed on every run. An adversarial review of the reader found seven of these
  before release; each is fixed and has its trap.

### Known

- **A table's heading row is not marked.** A PPT does not say which rows are headings, and
  Omsett does not guess, so every cell is an ordinary cell. The accessibility check names this.
- **Pictures other than PNG and JPEG are left out**, with their description kept in their place:
  drawings kept as Windows metafiles, which old presentations often hold, among them. So are
  charts, diagrams and embedded objects.

## 0.53.2

Released 25 November 2026.

The note on converting a book now also names lists typed as plain paragraphs, which a Word
file is marked down for and a PDF is not. The README shows a book being converted.

### Changed

- **The note on a book's accessibility names typed lists.** Several books lent for testing
  scored lower as Word files than as PDFs. The Word writer was not at fault: those books have
  no real lists at all, only paragraphs that begin "1." or with a bullet, and a checker counts
  those in a Word file. Omsett keeps them as the book has them and does not guess at lists.
- **The browser tests run in four parts for each browser, and five for WebKit.** WebKit's
  parts were still at fifteen minutes with three, and its slowest at twelve with four.
- **The README has a picture of a book being converted**, and its other pictures are retaken.

## 0.53.1

Released 24 November 2026.

Converting a book now says plainly that the result is only as accessible as the book was. Many
published books have pictures with no description and tables with no headings; Omsett keeps
what a book has and cannot add what it lacks.

### Added

- **A note on every conversion of a book** (EPUB, AZW3 or MOBI, to anything): a book is only as
  accessible as its publisher made it. It is shown before converting, with the other notes.

### Changed

- **The browser tests run in three parts for each browser, not two.** With the e-book tests the
  slowest part had reached twenty-two minutes.

## 0.53.0

Released 24 November 2026.

Omsett now reads EPUB. A book, EPUB or Kindle, becomes a PDF, a Word document, Markdown or a
web page, with its headings, notes, links and pictures kept. And it goes the other way: a Word
document, Markdown, a web page or a PDF becomes an EPUB, a chapter to each main heading.

### Added

- **EPUB is read.** Drop an EPUB and it can become a PDF, a Word document, Markdown or a web
  page. The book is set out as one document, a section to each of its pages, and every link
  inside it (a note, a cross-reference, an entry in an index) still leads to its place.
  Headings, lists, tables and pictures with their descriptions are kept; the book's own fonts
  and layout are not. Both kinds of EPUB are read, 3 and the older 2.
- **A Kindle book becomes those too**: PDF, Word, Markdown or a web page, as well as EPUB.
- **A document becomes an EPUB.** Word, Markdown, a web page, a PDF or a presentation: a
  chapter starts at each main heading, the headings become the list of contents, and pictures
  inside the file go into the book.
- **Chapter titles a book marks only by their look are made headings.** Many books set a
  chapter's title as a large paragraph and mark no heading at all, which leaves a screen
  reader, and a PDF's outline, with nothing to go by. Where a page has no heading and one of
  its paragraphs is word for word an entry in the book's own list of contents, that paragraph
  is made the heading. The result says how many were.
- **What an EPUB holds is shown before converting**: title, author, publisher, language, how
  many parts and pictures, and whether it is copy-protected.
- **Trap files for EPUB** (a trap file is one made to be broken or hostile in one deliberate
  way): a locked book, a list that expands a short word into a gigabyte, a page three hundred
  megabytes long, a page of a million line breaks, a page nested three thousand deep, a page
  named outside the book, a picture asked of another site, tags written
  in the way that swallows the rest of a page, and a book carrying scripts in every place it
  holds text.

### Changed

- **For a book, the book formats are offered first**, then what else it can become. Every
  other kind of file is offered formats in the one order as before.
- **A "<" inside a description is written as a reference** in the web pages Omsett makes from
  documents. It was harmless as it was, and no longer looks like a tag to a tool that searches
  a page without reading it as a browser does.

### Known

- **A copy-protected EPUB is refused**, in words that say so, as a Kindle book is. Fonts
  scrambled to stay with their book are not copy protection, and such a book is read.
- **A book with many large pictures loses some of them** on the way to a PDF or a document:
  past about nine megabytes of pictures the rest are left out, their descriptions kept, and
  the result says how many. Kindle to EPUB keeps every picture, as before.
- **A book's own stylesheet is not carried** to a PDF or a document, which are laid out afresh.
- **Nothing is written as a Kindle book** (AZW3 or MOBI). EPUB is what Omsett writes.

## 0.52.2

Released 24 November 2026.

The line above the PDF tile is no longer red. Red in Omsett means that something went wrong,
and nothing had: it was only the colour PDF had been given.

### Changed

- **No kind of file is coloured red.** Each kind has a colour, drawn as a line above its tile.
  PDF's was red and read as a warning; it is now purple. Video's, for when video arrives, was
  red too and is now a blue-green. A test holds every such colour away from red.

## 0.52.1

Released 24 November 2026.

A PDF Omsett writes no longer scores lower for accessibility than the document it was made
from. The sample Word file scored an A and its PDF a B; both now score an A.

### Fixed

- **A PDF now asks for its title to be shown.** It carried a title, but a viewer showed, and a
  screen reader announced, the file's name, because the PDF did not ask otherwise. That one
  setting (`DisplayDocTitle`, which W3C's technique PDF18 calls for) cost the PDF a grade on
  audit.icjia.app. It is added to the end of the file Typst writes; nothing Typst wrote is
  changed.

### Added

- **A way for a server to keep logs without addresses**: an nginx log format that records
  when a request came, for what, and how it was answered, and leaves out who asked and with
  what browser. It is set up by hand on the server (`docs/deploy-digitalocean.md`); nothing
  in the app changes, and a conversion still never reaches a log, since the server is never
  told of one.

### Changed

- The links under "Drop files here" each say what they are: "Try a sample PDF" and "Try a
  sample DOCX", as "Try a sample PNG" already did.

### Known

- Checked by hand, with a copy of the checker on this machine and nothing sent anywhere: the
  sample Word document, presentation, workbook, Markdown and web page each become a PDF that
  scores 100, and none scores below its original. The checker is not part of Omsett's tests;
  what it looks for (the title shown, the language, tags, picture descriptions, table
  headers) is.
- A picture made into a PDF scores poorly, and should: it is a picture on a page, with no
  text and no description. Nothing was lost; there was nothing to lose.

## 0.52.0

Released 24 November 2026.

A converted file is now named "-converted", so it is not mistaken for the file it was made
from. The accessibility check shows that it is working while it works, and its result is a
card of its own with buttons for what to do next.

### Added

- **A sign that a check is going.** After a file is sent to the accessibility checker, the
  card shows a moving band, how many seconds it has been, and which step it is on: checking,
  then saving the report. The checker says nothing until it has finished, so this shows that
  it is working and not how far it has got, and says so.
- **A button on every converted document to check its accessibility**, with the reason beside
  it: to see that nothing a screen reader relies on was lost in converting. It was there
  before as a small link under the name, and was easy to miss.
- **What each format is, before a file is added.** In the list of everything Omsett converts,
  pointing at a name says what that format is, in a sentence or two. Drafter now says where
  it comes from: drafter.dev, a screenplay format built on Fountain that goes to and from
  Final Draft.
- **Buttons under a score**: open the full report, go on to convert the file, or close. A
  check that failed has a button to try again.

### Changed

- **Converted files are named "-converted" by default**: "report.docx" becomes
  "report-converted.html". A picture made smaller in its own format used to come out with the
  very name of the original. The words can be changed or emptied in Settings, under File
  names, and there is a button to go back to the default. If you had already chosen words of
  your own they are kept; if you had chosen none, your files now get "-converted".
- **The accessibility check is a card of its own**, ruled off from the file it belongs to
  with a blue rule across its top, instead of a grey band.
- **A page's title ends in one blue mark.** "Can I trust this?" had a white question mark and
  then a blue full stop; the question mark is now the blue one.
- Settings says plainly what turning visit counting off does: nothing about your visits is
  sent to Plausible. Visits are "counted" everywhere in the app; "track" now appears only in
  the name of the browser setting, Do Not Track.

## 0.51.0

Released 24 November 2026.

Kindle books can now be made into EPUB, the e-book that everything else opens. Both of
Kindle's formats are read, AZW3 and the older MOBI, with their pages, pictures, links and list
of contents. Only books without copy protection: a locked book is refused, with the reason.

### Added

- **E-books**, a new kind of file: **AZW3** and **MOBI** as sources, and **EPUB** as what they
  become. All of it is Omsett's own code; nothing is downloaded.
- **The whole book comes across**: every page in order, its pictures, its stylesheets, its
  cover, its list of contents, its title, author, publisher and language.
- **Links inside the book land where they were made to**: a note's number takes you to the
  note, not merely to the chapter it is in.
- **Both of Kindle's ways of packing text are unpacked**: the older one, and the dictionary of
  phrases that books from the Kindle store use.
- **Every page is cleaned on the way**, as any page Omsett writes is. Scripts, forms, frames
  and handlers are taken out, a picture or a stylesheet that would be fetched from a website
  is not asked for, and each page is written again so that it is well-formed.
- **A book's stylesheets are cleaned strictly.** CSS lets any letter be written as an escape
  and has several ways of naming an address, so patterns alone miss some. Escapes and comments
  are removed first, and an address is kept only if it names a picture that is in the book. A
  sheet is cleaned until cleaning changes nothing, so a rule cannot be hidden in the two halves
  of itself; any rule beginning with "@" that is not one of the few that only style is taken
  out. Two reviews found earlier versions of this too trusting before release; it has a test
  of three dozen ways of hiding an address.
- **A book's details before converting**: its title and author, how many parts and pictures
  it has, and whether it is copy-protected.
- 19 trap files for it (a trap file is one made on purpose to be broken, hostile or
  dishonest): a dictionary whose phrase is the code for itself, one whose phrases double until
  a few bytes stand for hundreds of gigabytes, a page made of forty thousand pieces that are
  not there, code in a page and in a stylesheet.

### Known

- **Copy-protected books cannot be converted**, and Omsett will not unlock them. Most books
  bought from the Kindle store are protected.
- **EPUB is written and not yet read.** Nothing converts from EPUB, and a Kindle book cannot
  yet become a PDF or a Word document.
- Fonts carried inside a book are left out, and so are styles written on a single tag. The
  book is set in the reader's own fonts.
- Kindle's newest format, KFX, is not read.
- The samples in the tests are written by a script. By hand, six real books (four AZW3, two
  MOBI) were converted and every page, link and picture in the results checked; none of those
  books is in the repository.

## 0.50.0

Released 24 November 2026.

A spreadsheet can now become a PDF, a Word document, a web page or a Markdown table. So can a
CSV file, and any other data Omsett reads. With this, everything Omsett reads that is a
document, a table or a picture can be made into a PDF.

### Added

- **Tables as pages.** A workbook (XLSX or XLS), a CSV or TSV, or any data file can be set out
  as a web page: a real table, with the row that names its columns marked as such. From
  there it becomes a PDF, a Word document or Markdown.
- **All the sheets of a workbook on one page**, each under its name, when "all sheets" is
  chosen for a web page. Hidden sheets are on no page.
- **A table of many columns is set on pages turned on their side** in a PDF, in smaller
  letters, and its heading row is repeated at the top of each page.
- The language of the page is a choice, since a table does not say what language it is in.

### Changed

- A data file is now offered the document formats after the data formats. A document is still
  not offered data formats: a table can be set out as a page, and a page does not become a table.

### Known

- **Going straight from a workbook to a PDF, a Word document or Markdown takes the first
  sheet**, with its first row as the names of its columns. To choose a sheet, or all of them,
  convert to a web page first and then convert that.
- A table of more than 250,000 cells is not set out as a page, and the refusal says to choose
  CSV or XLSX.
- A very wide table is squeezed to fit the page; nothing is cut off, but columns get narrow.

## 0.49.0

Released 24 November 2026.

A picture can now be made into a PDF: a scan, a photograph or a screenshot becomes one page,
the shape of the picture. Any picture Omsett reads will do, from a phone's HEIC to a camera's
raw file.

### Added

- **Pictures to PDF.** The page is the shape of the picture and no wider than a sheet of A4,
  so a scan comes out as a page and not as a poster.
- The picture's metadata is left behind, as in every picture conversion: where and when a
  photograph was taken does not reach the PDF. A test unpacks the PDF to check.
- The conversion says plainly what such a PDF is: a picture of a page, with no text in it
  that can be searched, copied or read aloud.

### Changed

- **What a file can become is no longer only "its own kind".** A picture can become a PDF;
  a PDF is not offered picture formats, and a picture does not go on through a PDF to become a
  Word document. The registry states such one-way pairs (`canBecome`).

### Fixed

- **A press on Convert while another conversion is running is no longer lost.** It waits its
  turn. Converting one file to several formats in quick succession could skip one.

### Known

- One picture makes one PDF. Several pictures cannot be put into one PDF yet.
- A photograph goes into the PDF without loss, so the PDF of a JPEG is larger than the JPEG.
- The text in a scan is not read (no OCR), so the PDF of a scanned letter is not accessible.

## 0.48.0

Released 24 November 2026.

PDFs can now be written in Chinese, Japanese, Korean, Arabic, Hebrew, Hindi and Thai, as well
as in Latin, Greek and Cyrillic. A document in one of those scripts was refused yesterday; now
it is set in a typeface for that script, fetched a piece at a time.

### Added

- **Eight more typefaces for PDF**, all from Google's Noto family: Simplified Chinese,
  Traditional Chinese, Japanese, Korean, Arabic, Hebrew, Devanagari (Hindi, Marathi, Nepali)
  and Thai. Arabic and Hebrew are set right to left, with their letters joined as they should be.
- **Only the pieces a document needs are fetched.** Each typeface comes cut into pieces by
  the letters a piece draws, a hundred or so for Chinese. A page of Japanese fetches a few
  hundred kilobytes, not the ten megabytes the whole face weighs. Every piece comes from
  omsett.com, and is checked against the hash recorded when the site was built.
- **The characters Chinese, Japanese and Korean share** are drawn the way of the language the
  document says it is in.

### Changed

- A letter no typeface here draws (an emoji, a hieroglyph) is still left out of the PDF and
  named in the result. A page is refused only when such letters are much of it.

### Known

- Scripts not yet covered: Bengali, Tamil and the other scripts of India beyond Devanagari,
  Armenian, Georgian, Ethiopic, and emoji.
- A bold word in these scripts is bold; an italic one is upright, as these typefaces have no
  italic.
- **Omsett's own PDF reader garbles Arabic and Hebrew** when reading a PDF back, though the
  text in the PDF is right (another reader, poppler, gives it correctly). That is a fault in
  the reader, not in the PDFs, and is still to be fixed.

## 0.47.0

Released 24 November 2026.

Omsett now writes PDF. A Word document, a web page, Markdown or a presentation becomes a PDF
that is tagged: its headings, lists, tables and picture descriptions are marked as what they
are, so a screen reader can find its way through it. Until today Omsett could only read one.

### Added

- **Writing PDF**, from HTML, and through it from DOCX, DOC, Markdown and PPTX.
- **Every PDF Omsett writes is tagged.** Headings at their levels, lists with their items,
  tables with their heading cells marked, links, the description of each picture, the
  document's title and its language are all in the PDF's own structure. Omsett's PDF reader,
  given one back, reads all of that from the tags.
- The pages are laid out by **Typst**, a typesetting program in the line of TeX, built to
  WebAssembly. It is the largest thing Omsett fetches (28 MB, about 10 MB as omsett.com
  sends it), and it is fetched only when a PDF is asked for, from omsett.com itself.
- **Set in Omsett's own typeface**, which draws Latin, Greek and Cyrillic. The typeface is
  fetched from omsett.com too; nothing comes from anyone else's server.
- **A PDF says nothing of when or by whom it was made**: no date, no author, no name of a
  program beyond Typst's.
- No word of a document is ever given to Typst as an instruction. Each is passed as quoted
  text to a function Omsett chose, so a document that is written to look like a program is
  set as the words it is.

### Fixed

- **Omsett's PDF reader no longer distrusts a well-tagged PDF for its list numbers.** The
  "2." and the dash in front of a list item are in the PDF as text but are not carried as
  words. They were counted as words the tags had failed to give, and in a short document with
  many items that was enough for the tags to be set aside and the structure guessed instead.

### Changed

- The social card says "DOCX → PDF" again, as it did before 0.46.0. It is true now.
- PDF comes before PPTX in the list of formats, so it is among the large tiles for a document.

### Known

- **Letters outside Latin, Greek and Cyrillic are not drawn**, and are left out of the PDF:
  Chinese, Japanese, Korean, Arabic, Hebrew, the scripts of India, emoji. The result names
  them. A page that is mostly in such a script is refused, with the advice to choose DOCX or a
  web page. Typefaces for those scripts, fetched when a document needs one, are to come.
- The look of the original is not kept: the PDF is laid out afresh on plain A4 or Letter
  pages. Fonts, colours, columns, headers and footers are not carried.
- Pictures cannot be made into a PDF by themselves yet, and a PDF cannot be combined with
  another, split or rearranged.
- The PDFs are tagged, and have not yet been scored by an accessibility checker other than
  Omsett's own reader and poppler's.

## 0.46.0

Released 24 November 2026.

Word documents from before 2007, the ones ending in .doc, can now be converted: to DOCX, to a
web page or to Markdown. Headings, lists, tables and links come across; what the author
struck out or hid does not.

### Added

- **DOC**, the Word document as it was until 2007, as a source. It is read and never written.
- **What a reader finds their way by is kept**: headings at their levels, lists with bullets
  or numbers and at their depths, tables with the row that heads them, links, bold and italic,
  the document's title and its language.
- **What the author took out stays out**, as with DOCX: text struck through under tracked
  changes, hidden text, comments, and the instructions Word keeps behind a link or a field.
  Macros are never run or carried over.
- Read by Omsett's own code, through the same container reader as old Excel workbooks. A
  document saved quickly, with its text stored out of order, is put back in order.
- Only three tags are ever written for the letters of a DOC: bold, italic and a link, and a
  link only for a web or mail address. A link's address is the file's own words and is never
  treated as the name of a tag; a fault of that kind was found by review before release, and
  has a test and a trap.
- 18 trap files for it (a trap file is one made on purpose to be broken, hostile or
  dishonest): text said to start two gigabytes in, two billion characters, an instruction that
  never ends, a link whose address is code, a macro set to run on opening.
- Two samples: one written by a script that says exactly what each paragraph is, and one
  written by macOS's own converter, which knows nothing of Omsett.

### Changed

- **The picture a link to Omsett shows** (its social card) listed "DOCX → PDF" among its
  examples, which Omsett cannot do: it reads PDF and does not write it. The example is now
  "PDF → DOCX", which it can. Writing PDF is to be built next.

### Known

- At this version Omsett could not write a PDF. That came in 0.47.0.
- From a DOC, pictures are left out, and so are footnotes, headers and footers. A list whose
  bullets come from a style and not from the paragraph is written as plain paragraphs.
- Documents from Word 95 and earlier, and documents locked with a password, are refused with
  the reason.
- No document saved by Word itself is in the tests: the structured sample is written by a
  script, and the other by macOS.

## 0.45.0

Released 24 November 2026.

Excel workbooks from before 2007, the ones ending in .xls, can now be converted: to XLSX, so
that anything opens them, or to CSV, JSON and the rest. Word documents of the same age are
next.

### Added

- **XLS**, the Excel workbook as it was until 2007, as a source. It converts to everything
  XLSX does, XLSX itself included. It is read and never written: nobody needs a new one.
- Read by Omsett's own code, in two layers: the small filing system old Office files are kept
  in, and the workbook inside it. Text shared between cells, dates, numbers packed three ways,
  and the value a formula last showed are all read, and the sheets can be chosen by name.
- The same rules as for XLSX: hidden sheets are never converted, formulas are never worked
  out, and macros are never run or carried over. A workbook locked with a password, or saved
  by Excel 95 or earlier, is refused with the reason.
- An old workbook's details: who wrote it and with what, its sheets, and whether it carries
  macros.
- 21 trap files for it (a trap file is one made on purpose to be broken, hostile or
  dishonest): sectors that follow each other in a circle, a stream said to be two gigabytes,
  ten million cells from half a megabyte, a macro set to run on opening.
- The sample holds the same workbook as the XLSX sample, and a test holds the two readers to
  the same answer, cell for cell.

### Fixed

- **The page now jumps to the result instead of gliding to it.** While it glided, a press on
  Download or on the next Convert could land on nothing, because the button had moved.

### Known

- The samples in the tests are written by a script. By hand, and outside the tests, sixty
  real workbooks saved by Excel and other programs were read and compared, cell for cell, with
  what a second, independent reader (xlrd) makes of them: all sixty agreed. None of those
  files is in the repository.
- Workbooks from Excel 95 and earlier are not read. Nor is the look of a sheet: fonts,
  colours, widths, charts and comments are left behind, as with XLSX.

## 0.44.1

Released 24 November 2026.

Two accessibility faults found by an automated check of every page are fixed. A table that
scrolls sideways on a phone can now be reached and scrolled with the keyboard, and the links
in the footer are large enough to press without catching the one beside them.

### Fixed

- **Tables that scroll sideways are named regions a keyboard can reach** (WCAG 2.1.1), on the
  Technical details, Security, Status and Trap files pages. The fault showed at phone width.
- **Footer links are at least 24 pixels high and wide** (WCAG 2.2, 2.5.8).
- Checked again with axe-core at WCAG AA, every page at desktop and phone width: no failures.

## 0.44.0

Released 24 November 2026.

Choose a picture and a format, and the before-and-after comparison now appears straight away,
before anything is converted, so the format and the quality can be chosen by looking. After
converting, the page goes to the result by itself.

### Added

- **A preview before converting.** With one picture and a picture format chosen, the original
  and what the result will be are shown side by side, with the divider to drag, the zoom, the
  size the file would be, and the quality to move. Nothing is saved until Convert is pressed.
- A preview never fetches a converter by itself. Where a format needs one that has not been
  downloaded, the page says how large it is and offers a button; nothing is fetched until it
  is pressed.
- **A "See the result" button** in the bar at the foot of the window, once there is a result.

### Changed

- **The page goes to the result when a conversion is done.** The list of formats had grown
  longer than the window, so the result, and the comparison in it, appeared out of sight
  below. Moving the quality beside a result does not move the page.
- **The comparison has a name and a rule above it**, "Before and after", and says in a
  sentence what it is for.

- The README records an automated accessibility check of every page (axe-core, WCAG AA):
  one failure against WCAG 2.1, on the Technical details page at phone width, and one more
  against WCAG 2.2, in the footer. Neither is fixed yet.

### Known

- The preview is for one picture at a time, of up to 40 megapixels. With several files added,
  there is none.

## 0.43.0

Released 24 November 2026.

MP3 arrives, both ways. A WAV, FLAC, AIFF or AU can be packed as MP3 at one of three
qualities, and an MP3 unpacks to any of them. An MP3 with part of its sound missing is refused,
where a player would skip the gap and say nothing.

### Added

- **MP3**, to and from WAV, FLAC, AIFF and AU. Unpacking is done by mpg123 and packing by
  LAME, the two programs most MP3s in the world have passed through, each built to
  WebAssembly. Together they are about 217 KB, fetched only when an MP3 is involved.
- **A choice of quality when packing as MP3**: Smaller (about 130 kbps), Standard (about
  190 kbps, the default) and Best (320 kbps). The choice appears only when MP3 is the target.
- **Two warnings**: packing as MP3 leaves sound out for good, so keep the original; and
  unpacking an MP3 does not bring back what was left out.
- **An MP3 is walked from its first stretch to its last before it is unpacked.** One that
  stops inside a stretch, has fewer stretches than it counts, changes rate part-way, or has
  rubbish in the middle is refused with the reason.
- **The MP3s Omsett writes open with a list of contents**, as LAME's own do: how many
  stretches follow and how much padding is at each end. Players show the right length, and
  the sound unpacks to exactly as many moments as were packed.
- An MP3's details from its start alone: length, rate, channels, its speed in kbps, and the
  title, artist and cover picture that a conversion leaves behind.
- 13 trap files for MP3 (a trap file is one made on purpose to be broken, hostile or
  dishonest), and samples packed by ffmpeg.

### Known

- MP3 holds one or two channels and nine rates. Sound with more channels is refused; sound
  at another rate (96,000 a second, say) is written at the nearest rate below, and the result
  says so.
- An MP3 is unpacked to 16-bit sound.
- An MP3 with nothing in front of its sound cannot say how much padding its packer added, so
  it unpacks a few hundredths of a second longer than the sound that was packed.
- Nothing else about a sound can be changed yet: not its rate, its channels or its length.

## 0.42.0

Released 24 November 2026.

FLAC joins WAV, AIFF and AU. A WAV packed as FLAC is about half the size and loses nothing:
unpacked again, every number of the sound is the one that went in. Omsett checks that for
itself each time it reads one.

### Added

- **FLAC**, to and from WAV, AIFF and AU. The packer and the unpacker are Omsett's own code;
  nothing is downloaded. Sound of 8, 16, 24 and 32 bits and up to eight channels is packed;
  every FLAC from 4 to 32 bits is unpacked.
- **Every FLAC is checked three ways as it is read**: each stretch of sound against the two
  checksums it carries, and all of the sound against the checksum in the file's label. A file
  whose sound does not match is refused, not handed on.
- A FLAC that Omsett writes carries the same checksums, so any player can make the same check.
- A FLAC's details from its label alone: length, rate, channels, bits, and the title, artist
  and cover picture that a conversion leaves behind.
- 24 trap files for FLAC (a trap file is one made on purpose to be broken, hostile or
  dishonest): 90 bytes that claim to hold eight days of sound; silence without end from a file
  that does not say how long it is; a file in which every part checks out and the whole does
  not; differences that add up to numbers too large for their bits; code in the comments.
- The FLAC samples are packed by the reference packer and by ffmpeg, so the unpacker is tested
  against files Omsett did not write.

### Changed

- **A conversion's time limit now grows with the size of the file**, by a second for every two
  megabytes, as it already grew with the size of a picture. A long recording is worked through
  from end to end. Ten minutes is still the most anything is given.

### Known

- Omsett's FLAC files are a few percent larger than those of the reference packer at its usual
  setting. The sound in them is the same.
- Sound stored as fractions (32-bit float) is written to FLAC as 24-bit whole numbers, the
  nearest FLAC has, and the result says so. That is the one conversion between these four
  formats that is not exact.
- A FLAC may unpack to at most 1 GB of sound, about an hour and a half at CD quality.
- MP3 is next, and needs an encoder to be chosen.

## 0.41.0

Released 24 November 2026.

Sound arrives: WAV, AIFF and AU files now convert to one another. Not one number of the sound
is changed on the way, so what comes out is exactly what went in, under a different label.
MP3 and FLAC are next.

### Added

- **Sound**, a new kind of file: **WAV**, **AIFF** (and AIFF-C) and **AU**, each to the
  others. These three store sound unpacked, as plain numbers, and differ only in the label on
  the front and the order of the bytes. Omsett's own code reads and writes them; nothing is
  downloaded.
- Whole numbers of one to four bytes and fractions of four and eight are all carried as they
  are. Sound in µ-law or A-law, the eight-bit codes of telephone lines, is unpacked to the
  16-bit sound it stands for, and the result says so.
- **A sound file's details**, before converting: how long it runs, its rate, its channels and
  how it is stored, and the title, artist and comment it carries, which a conversion leaves
  behind. A long recording is described from its first part alone.
- The result says what could not be kept as it was: a rate with a fraction (early Macs
  recorded at 22,254.545 a second) written to a format that states whole numbers, and channels
  beyond two, which are kept in order but which formats name differently.
- 39 trap files for sound (a trap file is one made on purpose to be broken, hostile or
  dishonest): files cut short, a quarter of a second that says it is four gigabytes, four
  billion channels, a rate of infinity, MP3 inside a WAV, parts in an unexpected order, and
  code written as the title and artist.
- The samples are written by a script (`fixtures/_tools/sound.py`): a rising note and a fading
  one. Nobody's recording is in the repository.

### Known

- Sound that is packed (MP3, FLAC, AAC, ADPCM) is not read yet. A WAV or AIFF holding packed
  sound is refused with the name of the packing.
- A WAV past four gigabytes (RF64) is not read. Nor is any file over 500 MB, as for every kind.
- Nothing about the sound can be changed yet: not its rate, its channels or its bit depth.

## 0.40.0

Released 24 November 2026.

Raw photographs in the DNG format can now be converted. Omsett develops them with standard
settings and turns them the right way up, so a photo taken with the camera on its side comes
out standing.

### Added

- **DNG**, the open camera RAW format, as a source. Both kinds are read: what a sensor
  records, one value to a pixel behind a grid of red, green and blue, and finished colours.
  Where a camera puts a small preview first, it is the real picture that is converted.
- Ten trap files for it (a trap file is one made on purpose to be broken, hostile or
  dishonest): files cut short, a picture of 60,000 pixels a side in a few hundred bytes, a
  list that names itself, a camera held sideways, and code written as the camera's maker.
- The sample is written by a script from the usual test pattern. No camera made it.

### Changed

- **Pictures are turned upright before their notes are removed.** A file can hold a picture
  as the sensor lay and a note of which way is up. That note was being dropped with the rest
  of the metadata, which would have left such a picture on its side. This applies to every
  format ImageMagick reads.

### Known

- A raw file has no finished colours of its own. Omsett's will be close to, and not the same
  as, what the camera or a photo editor shows.
- Canon, Nikon, Sony and other makers' own raw formats are not offered yet. The decoder for
  them is already part of Omsett; what is missing is a sample of each that may be kept in the
  repository to test against.

## 0.39.0

Released 24 November 2026.

Medical scans (DICOM) can now be converted to ordinary pictures. Only the picture is
converted: the patient's name, date of birth and everything else the file says about them are
left behind, and never leave your device.

### Added

- **DICOM**, the format of X-rays, ultrasound, CT and MRI, as a source. In colour or in grey,
  and written either of the two usual ways. A file that holds a series converts as its first
  picture.
- **The decoder is shown the picture and nothing else.** A scan carries the patient, the
  hospital, notes, lists inside lists, and whatever its maker chose to add. Omsett walks the
  file itself, takes out the picture and the few numbers that describe it, and hands only
  those on. This began as a trap file: given the whole scan, the decoder took a size from a
  list inside it for the size of the scan's own picture.
- A check of the file's own sums before anything is decoded: a picture that stops partway, one
  shorter than the size it gives, a part longer than the file, and no picture at all are each
  refused in those words.
- Fourteen trap files for it (a trap file is one made on purpose to be broken, hostile or
  dishonest): scans cut short, a picture of 60,000 pixels a side in a few hundred bytes, a
  note two gigabytes long, forty lists opened and none closed, a second huge picture described
  in a list, a series of two hundred thousand, and code written as the patient's name.
- The sample scan is written by a script from the same test pattern as every other sample.
  Nothing in the repository came from a scanner or a person.

### Known

- DICOM is read and not written.
- Scans written with the largest end of each number first, or packed whole, are left to the
  decoder as they are, which may refuse them. Both are rare.
- The details panel does not yet list what a scan says about its patient.

## 0.38.0

Released 24 November 2026.

Pictures can now be written as JPEG 2000 and as DDS, the format games use for textures. Both
are written without losing anything: every pixel comes back as it went in.

### Added

- **Writing JPEG 2000**, whole, with transparency where the picture has it.
- **Writing DDS**, plainly: the pixels as they are, with no smaller copies beside them.
- A test that sends a picture of noise to each and back and compares every pixel, with and
  without transparency.

### Known

- DDS is not yet written in the packed kinds a graphics card reads directly, nor with the
  smaller copies a game expects; those lose detail and will be a choice.

## 0.37.0

Released 24 November 2026.

A picture can now be made into a Mac icon (ICNS) or a Windows mouse pointer (CUR), as well as
an ordinary icon. Each is written at the sizes its format expects, and the result says which.

### Added

- **Writing ICNS.** A Mac icon holds only the sizes it has names for: 16, 32, 64, 128, 256, 512
  and 1,024 pixels. The picture is made square and written at each of those it is large enough
  for, every one a PNG. A picture smaller than 16 pixels is made 16, and the result says so.
  Checked against macOS's own tools, which open what Omsett writes.
- **Writing CUR.** A pointer at 32, 48 and 64 pixels, never larger than the picture it came
  from, that clicks with its top left corner, where the tip of an arrow is.
- Tests of both: the sizes held, the names they are held under, that each picture inside a Mac
  icon is a sound PNG, and that a pointer says it is a pointer.

### Changed

- The line on the result card now reads "The file holds the picture at…", since it is no
  longer only icons that are written this way.

### Known

- Where a pointer clicks cannot be chosen yet.

## 0.36.0

Released 24 November 2026.

Any picture can now be made into an icon (ICO), the kind a website shows in a browser tab.
The icon is written at 16, 32, 48 and 256 pixels, and the result says which sizes it holds.

### Added

- **Writing ICO.** A picture is made square, with clear margins where it was not, and held at
  256 pixels and at 48, 32 and 16. It is never made larger than it was: a picture of 100
  pixels gives an icon of 100, 48, 32 and 16. The result card lists the sizes and says when
  margins were added.
- Tests of the writer against pictures that are large, small, smaller than any icon size, not
  square, and a thousand times wider than tall, reading the margins back to see that they are
  clear.

### Changed

- The tests that hold every conversion to the size of the original now take the size from the
  registry, which knows an icon is the one output written at another.

### Known

- The sizes are fixed. Choosing them, and writing Mac icons, cursors, DDS and JPEG 2000, are
  still to come.

## 0.35.0

Released 24 November 2026.

Mac icons (ICNS) can now be converted: drop one in and Omsett takes out the largest picture
it holds. Icons from before 2007, packed the old way, are read as well.

### Added

- **ICNS**, the Mac icon format, read by code of Omsett's own with nothing to download. The
  largest picture in the file is converted. Where that picture is a PNG it is checked from end
  to end and passed on without its comments; where it is in the old packing it is unpacked.
- Fifteen trap files for it: an icon cut short, a damaged picture inside, a picture of 40,000
  pixels named for 1,024, entries that claim to be longer than the file or no length at all,
  ten thousand empty entries, old icons whose packing overruns or stops early, and code
  planted in the icon's notes and its picture's comments.

### Known

- An icon that keeps its pictures as JPEG 2000, as some from 2007 to 2012 do, is refused with
  that reason unless it also holds a picture of another kind.

## 0.34.0

Released 24 November 2026.

Four more kinds of picture can be converted: Windows mouse pointers (CUR), the DDS pictures
games use, the FITS pictures astronomers use, and Photoshop's large-document format (PSB). A
Photoshop file that stops partway is now refused instead of coming out half blank.

### Added

- **CUR, DDS, FITS and PSB** can be read and converted to every picture format Omsett writes.
  Each is recognised by what is in the file. From a cursor or a DDS file the largest picture is
  taken; from a FITS file the first; from a PSB the finished picture, layers merged.
- Twenty-six trap files for them: each cut short, each stating an impossible size, a cursor
  with an icon's name, a FITS header that gives its size twice, one that never ends, one that
  holds a thousand pictures, plain text that opens like a FITS file, and code planted wherever
  each format has room for it.

### Fixed

- A Photoshop file (PSD or PSB) whose finished picture stops partway was, in one case,
  converted: the half that was there, and blank below it. The lengths a Photoshop file gives
  for its own parts are now added up first, and a file they do not fit inside is refused.

## 0.33.0

Released 24 November 2026.

Omsett now knows an animated PNG when it sees one. It converts the first picture, as before,
and now tells you so before you convert, instead of quietly dropping the rest.

### Added

- **Animated PNG** as a format of its own, recognised by what is in the file: most are simply
  named .png. It converts to every picture format, with the warning that only the first
  picture is kept.
- Six trap files for it: an animation cut short, one that claims four billion pictures, one
  whose second picture claims to be vast, one named .gif, one with its pictures out of order,
  and one with code planted in its comments.

### Fixed

- The last warning the audit found missing is now given, which closes that finding.

## 0.32.1

Released 23 November 2026.

"Check accessibility" appeared on omsett.com and then could not reach the checker. That is
fixed.

### Fixed

- **The accessibility check and visit counting reach their servers.** The site's server was
  told to check the certificate of the server it forwards to, and was following the chain of
  certificates one step short, so every request was refused. The tests now send a real
  question through the same rules before a change can be published.
- The live site now sends every security header it should. The one that was missing, noted as
  open in the audit, has been sent since the server began reloading itself on deploy.

## 0.32.0

Released 23 November 2026.

"Check accessibility" is now switched on for omsett.com: it appears on every PDF, Word,
PowerPoint and Excel file. The drop zone offers a PDF and a Word document to try, as well as a
picture, and the Trust page explains in full what a trap file is.

### Added

- **Try a PDF, try a DOCX.** Two more sample files in the drop zone, beside the sample PNG.
- **Trust explains trap files in detail**: what they are made to do, what must happen to
  each, and a list of every one by kind, each leading to its entry on the Trap files page.
- **A menu button on narrow screens.** The links at the top fold away behind "Menu" where
  there is no room for them in a row.

### Changed

- **About opens with what "omsett" means.**
- On the Trap files page, each file's name leads to the file itself, and a link to one trap
  arrives at that trap.
- The figures on the Trust page stand a little clear of their labels.
- omsett.com's settings for counting visits and for the accessibility checker are now part of
  the site's own code, so they take effect when the site is deployed. Visits are counted only
  on pages served from omsett.com itself.

## 0.31.0

Released 23 November 2026.

A workbook with several sheets no longer has to be converted one way. You can now choose which
sheet to convert, by its name, or convert all of them at once.

### Added

- **A "Sheet" choice** when the file is a workbook: the first sheet with anything in it (as
  before), any sheet by name, or all sheets.
- **All sheets** gives one file holding every sheet under its name where the format can do
  that (JSON, YAML), and a file for each sheet, named for it, where it cannot (CSV and the
  rest). Several files can be downloaded together as a ZIP.
- Hidden sheets are never listed and never converted.
- All the sheets of a workbook are held to one size limit between them, so a workbook of many
  large sheets is refused as too large instead of being read sheet after sheet.

## 0.30.0

Released 23 November 2026.

Three things left open by this morning's audit are dealt with. A HEIC photo converted to JPEG
now carries the warning that it is being compressed a second time, and a drawing made of
patterns inside patterns is refused instead of being left to run.

### Added

- **Your own words in the names of converted files.** In Settings, under File names: words
  to put before the name, after it, or both, so that "report.docx" can be saved as
  "omsett-report-converted.html". Kept on your device only.
- **Settings now says exactly what counting visits means**: what is sent, what is never sent,
  that there are no cookies, what happens to your address, and that none of Plausible's code
  runs here.
- **Check accessibility on a converted file too.** A Word document or a workbook that Omsett
  has just made has the same "Check accessibility" control as a file you added, asked the
  same way: nothing is sent until you say so.
- **What's new explains what a "trap file" is**, for anyone meeting the term for the first time.

### Changed

- The README describes Omsett as it is, with pictures; its list of formats is written from
  the code and checked on every change.
- Setting a copy of Omsett up to count visits or to check accessibility is now two lines in
  its settings and a deploy. The server rules are written by the build.
- **In a file's details, "removed when converted" and "kept" line up in a column of their own**,
  so the list can be read at a glance.
- New releases of the software Omsett is built from are left three days before they can be
  used, and a release of Omsett is published only from a commit whose checks all passed.

### Fixed

- **"Markdown" no longer loses its last letter** on a narrow format tile. A format's name is
  now sized to the tile it is in.
- **A HEIC photo converted to JPEG now carries the warning** that it is being compressed a
  second time. The warning was lost because the conversion goes by way of PNG.
- A drawing made of patterns filled with patterns, many levels deep, is refused instead of
  being left to run.

## 0.29.0

Released 23 November 2026.

You can now check a PDF, Word, PowerPoint or Excel file's accessibility before you convert it.
This is the one thing in Omsett that sends a file to a server, so it never happens by itself:
you are shown where the file would go, and nothing is sent unless you say so.

### Added

- **Check accessibility**, beside Details on a PDF, Word, PowerPoint or Excel file. It gives a
  score out of 100 and a grade, with a link to the full report, which opens in a new window.
- **You are asked first, every time.** Pressing the button sends nothing. It says that the
  file would go to audit.icjia.app, that the checker does not keep the file, that it asks
  another server for part of the audit, and that it keeps the report at a private link for a
  year. Then there are two buttons: send it, or do not. The checker is the work of the same
  author as Omsett, Christopher Schweda, and the panel says so.
- **The Status page says whether the checker is up.** Converting does not depend on it.
- A copy of Omsett you host yourself has no checker unless you set one up.

## 0.28.0

Released 23 November 2026.

There is a new page, "Can I trust this?", in the navigation as Trust. It says what Omsett does
with your files, what stops it doing anything else, and how to check each of those yourself.

### Added

- **Trust.** Where your files go and how to see that for yourself; what a hostile file can
  and cannot do; how Omsett is tested; who has audited it and what is still open; what it
  learns about you; and what you are still relying on when you use it.
- **Every figure on it is counted when the site is built**: the tests, the trap files (files
  made on purpose to be broken or hostile, to test against), the
  audits and their findings. The number of tests comes from a real run, and a change cannot
  be merged if the figure on the page is not the true one.
- **About now explains visit counting** and how to turn it off.

## 0.27.0

Released 23 November 2026.

Omsett was audited again, by three reviewers told to break it and to prove what they claimed.
They found no way to run code and no way for a file to leave your device. They did find text
you had hidden in a Word or PowerPoint file being carried into the converted copy, and that is
fixed, along with twenty-three other things.

### Fixed

- **Hidden text stays hidden.** Text hidden by its style in a Word document, the stored
  result of a field that shows nothing, and table rows deleted or marked hidden are no longer
  carried across. Nor are slides hidden with the word "false", or shapes hidden in the editor.
- **Photographs come out the right way up.** A portrait taken on a phone was coming out on
  its side.
- **A Photoshop file becomes its finished picture**, never one of its layers. A HEIC file
  becomes the picture it names as the one to show.
- **Small files that asked for enormous work are refused, quickly, with the reason**: a
  workbook of empty rows, a drawing with a huge picture inside it or a filter that never
  finishes, an icon that understates its size, a font whose tables share their bytes, a table
  that would be millions of cells.
- **Tags cannot be smuggled through a subtitle** by writing one inside another.
- **A long web page is no longer refused as "nested too deeply"**, and Markdown with deeply
  nested HTML in it now is.
- **A table whose first column is "BMI" is a table.** Text that happened to begin with the
  letters of a picture format was being taken for a picture.
- **Old-style BMP files convert.** They were always turned away as too large.
- **Archives are refused if they hold names that would overwrite each other** on a Windows
  or Mac disk, or names Windows treats as devices.
- **"Convert another" during a conversion** no longer lets the abandoned files turn up in
  the new session. Opening a file's details no longer risks stopping a long conversion.
- Seven readers that slowed sharply on long, odd input now take one pass.

### Changed

- **Previews** are drawn one at a time, and only for pictures up to 40 megapixels that state
  their size. Larger ones convert as before, without a preview.
- 31 new trap files, 457 in all. (A trap file is a file made on purpose to be broken,
  dishonest or hostile, which Omsett is tested against.) The record of the audit is on the
  Security page.

### Known

- The audit left four things open, all on the Security page: the live server needed
  restarting to send one security header; the main branch is not yet protected by its own
  checks; three supply-chain settings; and two warnings the picker does not yet give.

## 0.26.0

Released 23 November 2026.

Omsett is tested against "trap files": files made on purpose to be broken, hostile or
dishonest, to make sure each is refused or converted safely. Every one of them is now listed
on the site, and for each the page says what it is and what must happen to it.

### Added

- **Trap files**, a page reached from the foot of every page and from Technical details. All
  of them, by kind, each with what is wrong with it and what the tests require: refused,
  converted safely, or offered nothing. The page is read from the list the tests read.

### Changed

- **Counting visits loads no script at all.** A review found that serving Plausible's script
  from omsett.com would still have run another party's code in the page where the files are.
  Omsett's own code now makes the one small report itself. Counting had not yet been switched
  on, so no visit was ever counted the old way.

## 0.25.0

Released 23 November 2026.

There is now a Settings page. It holds the choice of light or dark, a way to make Omsett forget
what it remembers on your device, and one new thing: whether your visit is counted.

### Added

- **Settings**, in the navigation at the top of every page and again at the foot, marked with
  a small gear. Appearance (dark, light, or as your device is
  set), and "Forget my settings".
- **Counting visits, which you can turn off.** omsett.com counts how many people open it, with
  Plausible, which sets no cookie and keeps no record of a person. It learns that a page was
  opened. It never learns what was converted, and no file is any part of it.
- **It is off without your doing anything if your browser asks not to be tracked** (Do Not
  Track, or Global Privacy Control). Settings says which of the three it is: counted, turned
  off by you, or turned off by your browser.
- **No code of Plausible's runs in the page.** Omsett's own code makes one small report to
  omsett.com, which passes it on: that a page was opened, which page, and what linked to it.
  The page still asks no other site for anything, the security policy that stops it is
  unchanged, and the test that checks it still runs on every page.
- **A copy of Omsett you run yourself counts nothing** unless you set it up to. The Docker
  image has no counting in it, and Settings there says so.

### Known

- A change to whether visits are counted takes effect when the next page is opened.

## 0.24.0

Released 23 November 2026.

Every file you add now has a "Details" control beside "Remove". It shows what the file holds
besides what it shows: for a photograph, when and with what it was taken, and where; for a
document, who wrote it and what is still in it that its author may think is gone. Each line
says whether converting keeps it or removes it.

### Added

- **Details for a photograph**: the date it was taken, the camera and lens, the program that
  saved it, the photographer and copyright where they are recorded, and the place, as latitude
  and longitude, where the picture holds one. All of it is marked "removed when converted",
  because it is.
- **Details for a Word document, workbook or presentation**: title, author, who last changed
  it, when, and with what program; and what is inside that does not show: tracked changes,
  comments, hidden text, hidden sheets, speaker notes, macros.
- **Details for a PDF**: title, author, the program it was written in and the one that made
  the PDF, dates, pages, language, and whether it is tagged, which decides how well it will
  convert.
- **Details for the rest**: a font's family, style, version, licence and how many letters it
  has; what an archive holds and how large it unpacks; how many subtitles and over what span;
  a script's title page and number of scenes; what is in a Drafter package beside the script.
- **Read in the worker, on your device, when you ask.** Nothing is read until "Details" is
  pressed, and nothing is sent anywhere.
- **Overflow fuzzing.** For every format that is bytes and not text, 34 of them, the sample
  is damaged about 340 ways: each size, count and offset in its header set to nothing, to the
  most its field holds, and to either side of where a signed number turns negative; the file
  cut short; stretches inverted. That is some 11,500 damaged files on every test run. Each must
  be refused or convert to a real file. A conversion that never comes back, a result that is
  not what it claims, or a damaged file that brings an engine down fails the run. On its first
  run there were none of the three.
- Asking for the details of every trap file is part of the trap tests: it never fails, whatever
  the file.
- **A full entry for the word "omsett" on the About page**: how it is said, its three
  meanings in Norwegian, its forms in Nynorsk and Bokmål, where it comes from, the words
  beside it, and why it is the name.

### Known

- Details are what Omsett reads, not everything a file can hold. XMP data in pictures, and the
  properties of audio and video, are not listed yet.
- The date "last changed on this device" is the one your computer keeps for the file. It is not
  inside the file.

## 0.23.0

Released 23 November 2026.

Omsett now reads PDFs: drop one and get a web page, Markdown or a Word document. Where a PDF is
tagged, its headings, lists and tables are read from the tags and not guessed; where it is not,
they are estimated from the layout, and the result says which happened.

### Added

- **PDF to HTML, Markdown and DOCX.** A PDF records where letters sit on a page. A tagged PDF
  also says what they are, and Omsett reads that: headings at their levels, paragraphs, lists,
  tables with their header cells, links, and the description of each picture.
- **Tags are believed only when they earn it.** Two things are checked: that the tags say what
  the text is (tags that mark each page as one block say nothing), and that they cover the
  text (a PDF tagged only for its pictures would otherwise come out with its pictures'
  descriptions and none of its words). Both cases were found in real reports.
- **An untagged PDF has its structure estimated**: larger type is a heading, a line that opens
  with a bullet or a number is a list item, close lines are one paragraph, a word hyphenated
  across two lines is rejoined, and a page number alone at the foot of a page is left out.
- **The result says how it was read**: from the PDF's own tags; estimated because there are no
  tags; or estimated although there are tags, because they do not describe the text.
- **A scan is recognised and refused**: "This PDF has no text in it. It may be a scan."
- **Nothing in a PDF is run.** Programs set to run on opening, links that start programs or
  whose address is a script, and files attached inside are never called, opened or carried.
- **A "code" trap for every format Omsett reads**, 35 in all: one adversarial payload (script
  tags, handlers, links that are code, template and shell injections, names that change every
  JavaScript object) planted wherever each format holds text.
- **A check after every trap, old and new, that nothing ran**: no mark set, no object changed,
  no file written, no dialog opened, no request to another site.
- **Every combination for the code traps**: each is converted to every format its kind can
  become, 654 conversions, and each result is either a clean refusal or a real file with no
  live script in it.
- 13 trap files for PDF: a program that runs on opening, links that start programs, a file
  attached inside, a password, a scan, a list of pages that holds itself, tags five thousand
  deep, and a PDF tagged only for its pictures.

### Changed

- **Anything shaped like a tag is removed from every subtitle's words**, whatever format they
  came from. Before, only SRT and WebVTT were treated this way, and a script tag in an ASS or
  SBV file was carried into the SRT made from it.
- The PDF reader is pdf.js, the one Firefox uses for every PDF on the web. It is about 1.8 MB
  and is fetched with the first PDF. New dependency (Apache-2.0).

### Known

- **Tables are found only in tagged PDFs.** From layout alone, a table comes out as lines.
- Pictures in a PDF are not carried, only their descriptions, where the PDF gives them.
- A scanned PDF cannot be read. Reading the words in a picture (OCR) is planned.
- In an untagged PDF, a heading set in bold at the size of the text around it is not found,
  and text in several columns is read in the order the PDF stores it, which is usually but not
  always the order it is read in.
- Some PDFs in Chinese, Japanese and Korean need tables of characters that are not shipped yet,
  and may come out with characters missing.
- PDF is read, not written. Writing PDF, tagged, is planned.
- The accessibility of the result is not yet measured against the original's.

## 0.22.0

Released 23 November 2026.

Omsett now converts screenplays: Fountain, Final Draft (FDX) and the Drafter package, each to
the others. Take a script written in plain text into Final Draft, bring a Final Draft script
back to plain text, or pack either as a Drafter package.

### Added

- **Fountain to and from Final Draft.** Scene headings and their numbers, action, characters,
  parentheticals, dialogue, two characters speaking at once, transitions, centred lines,
  lyrics, page breaks, bold, italics and underline, and the title page.
- **The Drafter package (`.drafter`), read and written**, to the published specification. From
  a package, the script inside is taken exactly as it was written. Into a package, a Fountain
  script goes in exactly as it was written, with a manifest that names it and records its
  checksum.
- **What is not the script is not carried across.** From Fountain: notes to self (`[[ ]]`),
  scenes set aside (`/* */`), and the headings and summaries of an outline. From Final Draft:
  notes attached to lines and revision marks. From a Drafter package: earlier drafts, cut
  material, the workbook and voice notes, which are the writer's own papers.
- **Nothing typed in a script can become a tag** in the Final Draft file it is written to.
- **A side-by-side view** of the script before and after, since all three are text inside.
- 26 trap files: a script that types the tags of the file it will become, eighty thousand
  marks that open nothing, the "billion laughs" as a line of action, a package whose manifest
  says the script is a file outside it, a manifest of two megabytes, a package of prose, and a
  package whose script is 300 MB of spaces.
- No new dependency.

### Changed

- **A file named `.fountain` is a screenplay.** Fountain is plain text with no mark of its own,
  so, as with Markdown, only its name can say what it is.

### Known

- Line breaks inside a block of action or a speech become separate paragraphs in Final Draft,
  which has no other way to hold them.
- A Final Draft "Shot" becomes action in Fountain, which has no such element.
- From a Final Draft title page, the title and the writer's name are read. Other lines on it
  are not.
- A Drafter package that holds prose (a novel or a Markdown document) is recognised and not
  converted here: its text is the Markdown file inside it.
- Page and scene numbering, revision colours, locked pages and production reports are not
  carried.
- A script to PDF, laid out to the industry's rules, comes with the PDF work.

## 0.21.0

Released 23 November 2026.

Omsett now reads PowerPoint presentations. Drop a PPTX and get a web page or Markdown, with
each slide as a section under its own title. Bullets keep their levels, tables stay tables,
and each picture keeps its description.

### Added

- **PPTX to HTML and to Markdown.** One heading for the presentation, then one for every slide,
  in the order the slides are shown. A slide with no title is headed "Slide 4", so every
  section can still be reached by its heading.
- **Bullets at their levels**, bold and italics, links, tables with their header rows, and
  pictures carried inside the page with the descriptions their authors gave them.
- **What the audience was not shown is not carried across.** Hidden slides and speaker notes
  are not read, nor is the author's name.
- **Nothing is fetched and nothing is run.** A picture kept on another site is not loaded. A
  link that is a script, or that starts a program when clicked during the show, keeps its
  words and loses its address.
- The caution shown on every document conversion applies here too: check headings, picture
  descriptions and table headers before publishing.
- 16 trap files: the "billion laughs" as a slide title, a list that names one slide two
  thousand times, a slide of 300 MB of spaces, a link
  that starts a program, a picture said to be a file elsewhere on the computer, shapes grouped
  two hundred deep, and a presentation with every slide hidden.
- No new dependency.

### Changed

- **The tooltip on a format is easier to see and to read.** It sits above the format, or below
  where there is no room above, on a ground a step lighter than the page with a line round it
  and a small pointer. It is narrower, so a long explanation is several short lines.

### Known

- **PPTX is read, not written.** Making slides from a page means deciding what goes on each
  slide, which is design, not conversion.
- Layout, animations, transitions, charts, SmartArt, and sound or video on a slide are not
  carried. What is carried is the words, their structure, and the pictures.
- Speaker notes are left out. A choice to include them is planned, for handouts.
- The older PPT is recognised and not converted.

## 0.20.0

Released 23 November 2026.

Every format a file can become now has its own Convert button, so one file can be converted to
several formats, one press each. The main Convert button stays at the foot of the window once a
format is picked. And a spreadsheet or CSV offers two choices: whether its first row holds the
column names, and what shape the result should take.

### Added

- **A Convert button on every available format**: under the text of each large tile, and at
  the right of each line in the list. One press converts to that format with its usual
  settings; there is no need to choose it first.
- **One file, several formats.** Converting to a second format adds its result beside the
  first. Converting to the same format again replaces that result only. "Download all as a
  ZIP" takes every result.
- **Why a format is not available**, on hover with a mouse and on a press with a finger, as
  well as in the text beside it.

- **"The first row holds the column names"**, for XLSX, CSV and TSV. It is on by default.
  Turned off, the first row is data like the rest and the columns are called column_A, column_B
  and so on. Before, a sheet with no row of names had its first row taken as the names and
  left out of the data.
- **A choice of shape** when a table becomes JSON or YAML: records (each row names its columns,
  which is what most programs expect), rows (the names once, then plain lists of values), or
  columns (each column's values together).
- Changing either choice after converting converts again, and the view of the result follows.
- **A view of the result when the original is not text.** A workbook or Word document turned
  into JSON, CSV, Markdown or HTML now shows the start of what was made. Before, the view
  appeared only when both sides were text.

### Changed

- **The Convert button is pinned to the foot of the window** once there is a file and a format,
  with a line beside it naming them: "report.xlsx → JSON", or "3 files → JSON". Before, it sat
  below the whole list of formats and had to be looked for.
- The button says where it is going: "Convert to JSON".

## 0.19.0

Released 23 November 2026.

Omsett now converts Word documents. Drop a DOCX and get Markdown or a web page; drop Markdown
or a web page and get a Word document. Headings stay headings, lists stay lists, tables keep
their header rows, and each picture keeps its description.

### Added

- **DOCX to HTML and to Markdown.** Headings (found by what the style is, in whatever language
  Word named it), bold, italics, links, lists inside lists, tables, quotations, and pictures.
  The page takes the document's own language and title.
- **HTML and Markdown to DOCX.** Headings are written in Word's heading styles, so Word's
  navigation and a screen reader can list them. Lists are real lists. The first row of a table
  is marked as its headers. The document states its language and its title.
- **Picture descriptions are carried both ways.** A picture in a Word document comes out with
  the description its author gave it, and a picture with `alt` text goes into Word with that
  as its description.
- **What a document does not say is not carried across.** Text deleted with changes tracked,
  text formatted as hidden, comments, and the author's name stay out. Many people believe
  these are gone from a document they send; they are not, and a converter that copied them
  would publish them.
- **Nothing is fetched and nothing is run.** A picture or template that a document loads from
  another site when opened is not loaded. Macros and embedded web pages are never read. A link
  whose address is a script keeps its words and loses its address.
- **A caution on every document conversion**: the result may have more accessibility problems
  than the original, and what to check before publishing it.
- 17 trap files: the "billion laughs" as a paragraph, a document that asks for a file from the
  computer, one that fetches its template and a macro from elsewhere, a web page smuggled
  inside, a link that is a script, deleted and hidden words, and tables two hundred deep.
- No new dependency.

### Changed

- A picture carried inside a web page (as a `data:` address) is now kept when the page becomes
  Markdown. Before, it became an empty link.

### Known

- **Fonts, colours, page layout, headers, footers, footnotes, columns and text boxes are not
  carried.** What is carried is the structure and the words.
- Superscript and subscript survive to HTML and to Word, not to Markdown, which has neither.
- A picture kept on a website is not fetched into a Word document: its description is written
  in its place, linked to where the picture is.
- Pictures inside a document are carried inside the Markdown as long `data:` addresses. Saving
  them as separate files is planned.
- A Word document made from Markdown is marked as English unless it goes by way of a web page
  with another language chosen.
- The older DOC, and DOCX locked with a password, are recognised and not converted.
- The accessibility of converted documents is not yet measured automatically. The caution is
  shown in every case.

## 0.18.0

Released 23 November 2026.

Omsett now converts Excel workbooks. Drop an XLSX and get a CSV or JSON, or drop a CSV and get
a workbook that Excel, Numbers and Google Sheets open. Dates come out as dates, and a formula
comes out as the value it last showed.

### Added

- **XLSX, read and written**, to and from CSV, TSV, JSON, JSON Lines, YAML, TOML and XML, and
  on to contacts (vCard) and calendars (iCalendar).
- **Reading keeps what each cell is.** Numbers are numbers, text that looks like a number
  (a postcode such as 01234) stays text, true and false stay so, and a number shown as a date
  is read as the date: `2026-11-23`, or `2026-11-23T14:30:00` where it has a time.
- **Nothing in a workbook is run.** A formula is not worked out; the value it last showed is
  stored beside it and that is what is read. Macros, links to other files and embedded objects
  are never opened.
- **Hidden sheets are not read.** The first sheet that is shown and has rows is the one
  converted.
- **Writing never makes a formula.** Text is written as text, so a cell that reads `=1+1` is
  those four characters in Excel too.
- 19 trap files: the "billion laughs" inside a sheet, a sheet of two thousand cells that
  lays out as thirty-two million, a sheet that is 300 MB of spaces, a
  workbook that asks for a file from the computer, formulas that start programs and send cells
  elsewhere, a sheet said to be a file outside the workbook, a row of two million cells, and
  dates that are no day there has been.
- No new dependency. A workbook is a ZIP of XML, and Omsett already reads both itself.

### Known

- **Only the first sheet is converted.** A way to choose the sheet is planned.
- Formatting, column widths, charts, comments and merged cells are not carried over.
- The workbook Omsett writes has one plain sheet, with the column names in bold.
- A workbook locked with a password, the older XLS, and the macro-enabled XLSM are recognised
  and not converted.
- A date before 1900 has no number in Excel, so workbooks hold such dates as text, and they
  are read as text.

## 0.17.0

Released 23 November 2026.

Omsett now converts archives: ZIP, TAR and TAR.GZ, each to the others. When you convert several
files at once, one button downloads them all as a single ZIP. And a file dropped anywhere on the
page is now picked up, not only one dropped on the box.

### Added

- **Three archive formats: ZIP, TAR, TAR.GZ.** An archive is unpacked into its files and
  folders in the tab's memory and packed again as the other kind. Names, contents, dates and
  which files are programs are kept. Nothing is written to your disk and no file inside is
  opened or run.
- **"Download all as a ZIP"** when a batch gives more than one result. Two results with the
  same name are told apart: `sample.json` and `sample (2).json`.
- **Archives are treated as hostile.** An archive that unpacks to more than 256 MB, or holds
  more than 10,000 files, is refused from the sizes it states, before anything is unpacked. A
  file that unpacks to more than it said is stopped at the size it gave. A file named to land
  outside the folder (`../../etc/…`, an absolute path, a Windows drive letter) means the whole
  archive is refused. Links, devices and pipes are left out. Files that overlap, the same name
  twice, and a list of contents that disagrees with the contents are all refused.
- **Who owned the files is not carried over.** A TAR records the user name of whoever made it;
  the one Omsett writes does not.
- 46 trap files for archives: three kinds of bomb, eight ways of climbing out of the folder
  (one with an invisible mark between the dots, which a first version let through), a
  thousand files that are all the same hundred bytes, a file with two names, a name written
  backwards with an invisible mark, links to the rest of the computer, and a ZIP inside a ZIP
  six deep.
- No new dependency: the reader and writer are Omsett's own, on the compression every browser
  has built in.

### Changed

- **A file dropped anywhere on the page is taken.** Before, a drop that missed the box made the
  browser leave the page and open the file.
- **Step 2 no longer says "Drop a file"**, which read as if step 2 were where to drop it. It
  says "Add a file above to see what it can become."
- **A file Omsett recognises but does not convert says so by name**: "XLSX is not supported
  yet", in place of "Unsupported format". "Unsupported format" is kept for files Omsett cannot
  identify at all.
- No empty picture square beside a file that is not a picture.
- `notes.tar.gz` converted to ZIP is named `notes.zip`, not `notes.tar.zip`.

### Known

- 7Z, RAR, TAR.BZ2, TAR.XZ and plain GZ are not read yet.
- Archives over 256 MB, password-protected ZIPs, and ZIPs in the ZIP64 form are refused.
- There is no way yet to take single files out of an archive, or to see a list of what is in
  one.
- XLSX, DOCX and other office files are ZIPs inside, but are recognised as what they are and
  not offered as archives.

## 0.16.0

Released 23 November 2026.

Omsett now converts address books and calendars. Turn the contacts exported from a phone
(vCard) into a spreadsheet, or a spreadsheet of names and emails into contacts a phone can
import. The same goes for calendar files (iCalendar) and tables of events.

### Added

- **vCard, read and written.** Each contact becomes a row with plain columns: name, given
  name, family name, organization, title, email, phone, address, url, birthday, note. All
  three generations of the format are read, the oldest with its own way of writing accents.
- **iCalendar, read and written.** Each event becomes a row: summary, start, end, whether it
  is all day, time zone, location, description, organizer, attendees, and the rule it repeats
  by.
- **Both convert to and from every data format**: CSV, TSV, JSON, JSON Lines, YAML, TOML, XML.
- **Columns are found under the names people and programs use.** "First Name", "E-mail 1 -
  Value" and "Mobile Phone", as Google and Outlook export them, are recognised.
- **Dates are never guessed.** A date such as 11/12/2026 means one day in the United States
  and another in Europe, so it is refused, with the form to use: 2026-11-23 or 2026-11-23 14:30.
- **Nothing in a cell can start a new contact or event.** Line breaks, commas and semicolons
  in a value are escaped on the way out. A table written to break out of its row produces one
  contact, with an odd name.
- 27 trap files: contacts and events opened and never closed, one inside another a thousand
  deep, a contact with five thousand email addresses, a note folded over two hundred thousand
  lines, an event that repeats every second forever, a calendar that fetches from another
  site, and tables written to inject records.

### Fixed

- **A table whose first row has a line break inside a cell was not recognised** unless it was
  named `.csv`. Rows are now counted by where their quotes close, not by lines.

### Known

- Photos in contacts are left out, as are details beyond the usual ones.
- A contact's address is kept as one line. Written back to vCard it goes in the street field.
- Reminders and time-zone rules are not carried. A time zone is kept by name.
- A repeating event is one row with its rule as text ("FREQ=WEEKLY;BYDAY=MO"); its dates are
  not written out one by one.
- An address book cannot become a calendar, or the reverse.

## 0.15.0

Released 23 November 2026.

Omsett now converts fonts: TTF, OTF, WOFF and WOFF2. Turn a font into the small WOFF2 a website
needs, or unwrap a web font back into a file a computer can install. The letters themselves are
never touched, so nothing about how the font looks can change.

### Added

- **Four font formats: TTF, OTF, WOFF, WOFF2.** A font is a set of tables, and these are four
  ways of wrapping them. Converting moves the tables from one wrapping to another, exactly.
  A TTF wrapped as WOFF and unwrapped again is the same file, byte for byte.
- **TTF, OTF and WOFF need nothing downloaded**: the code is Omsett's own. WOFF2 uses Google's
  own packer, about 1 MB, fetched the first time a conversion needs it.
- **Fonts are checked before they are believed.** Every table must lie inside the file and
  match the checksum the font gives for it, and nothing is unpacked past the size it stated. A
  font with a single byte changed is refused, and told apart from one that is simply not a
  font.
- **The picker says what matters**: check that the font's licence allows web use; and a web
  font unwraps to TTF or to OTF depending on how its letters are drawn, so if one is refused,
  choose the other.
- 31 trap files for fonts: a table packed from 64 MB into 60 KB that claims to be a few hundred
  bytes, a table said to be four gigabytes, a table list that points outside the file and one
  that points at itself, the same table listed twice, a script added after the font, a font
  with every checksum right and no letters, and fonts of one kind named as another.

### Changed

- **A conversion that is ruled out is ruled out by any road.** TTF to OTF is not offered,
  because it means redrawing every letter; before this, the app would have found a way round
  through WOFF and produced a file with the wrong name.

### Known

- **TTF to OTF and OTF to TTF are not done.** The two draw letters differently, and changing
  one into the other is drawing, not converting.
- A font whose checksums are wrong is refused, even if a browser would have used it. Some old
  fonts are like this.
- Font collections (TTC) and EOT are not read.
- The extra description a few WOFF files carry (a block of XML about the font) is not copied.
  Everything in the font itself, its name and licence included, is.
- There is no preview of the letters yet.

## 0.14.0

Released 23 November 2026.

When you turn Markdown into a web page, you can now say what language it is written in. The
page is marked with it, so a screen reader reads it in the right voice. The choice starts at
your browser's own language.

### Added

- **A language choice for Markdown to HTML**, with 31 languages, each under its own name. It
  appears only for this conversion.
- **Languages written right to left are marked as such**: Arabic, Hebrew, Persian and Urdu
  pages get `dir="rtl"` as well.
- Changing the language after converting converts again, and the side-by-side view follows.

### Changed

- The page is no longer always marked as English. The language offered first is the browser's.

## 0.13.0

Released 23 November 2026.

While files convert, Omsett now shows that it is working. Each file's bar has a band of light
moving across it and a line saying what is happening, and a batch says which file it is on:
"Converting 2 of 5, 14 s".

### Added

- **A sign of life on every bar.** A band of light crosses the bar of the file being worked on,
  whether or not the bar itself has moved. Converters can only say how far they have got at a
  few points, and until now the bar stood still between them.
- **Each file says where it stands**: "Waiting", "Getting the converter (15 MB, once)", or
  "Converting", with a count of seconds once there are more than a couple.
- **A bar for the whole batch**, beside the Convert button, with the file it is on and the time
  so far.
- With motion turned down in the device's settings, the band stands still and the count of
  seconds is what moves.

### Changed

- The progress bar is Omsett's own, replacing the library's, so that it can show activity.

## 0.12.0

Released 23 November 2026.

Omsett now converts Markdown to HTML and HTML to Markdown. Drop a web page and get clean
Markdown for a content system, or drop Markdown and get a complete page a browser can open.
Headings, lists, tables, links, pictures and their descriptions are carried across.

### Added

- **Markdown to HTML.** A whole page: a title taken from the first heading, tables, task
  lists, footnotes that link both ways, and code blocks. HTML written inside the Markdown is
  kept where it is harmless.
- **HTML to Markdown.** The content of a page: headings, paragraphs, lists, tables, links,
  pictures and code. The page's head, styles, scripts and templates are left out, text and all.
- **Nothing that could run is written, in either direction.** Scripts, handlers such as
  `onclick`, frames, forms, and links that are code (`javascript:` and its spellings) are
  removed. The words they were attached to are kept.
- **What a picture is described as is kept**: `alt` text goes across both ways.
- **The side-by-side view covers both**, so the Markdown can be read beside the page it came
  from before it is downloaded.
- 25 trap files for the two formats: scripts and handlers in Markdown, six spellings of a link
  that is code, a heading that tries to close the page's title and start a script, a page that
  posts a password elsewhere, nine places a browser runs code from, nesting ten thousand deep
  in both formats, and floods of brackets, emphasis marks, attributes and unclosed comments.

### Changed

- **A web page is now recognised as HTML**, whatever it is named. Before, it showed as
  unsupported.
- **A file named `.md` or `.markdown` is Markdown.** Any text at all is Markdown, so nothing in
  a file can say that it is; the name is the only thing that can. A picture named `.md` is
  still a picture.

### Fixed

- A Markdown list nested a thousand levels deep took about 24 seconds to read. A trap file
  found it. Nesting that deep is now refused at once, with "This file is nested too deeply to
  convert".
- Nesting deeper than 256 levels is refused in both formats by a stated limit, the same in
  every browser. A first version left it to the browser to run out of room, and one browser
  on one operating system did not.

### Known

- **A page made from Markdown is marked as English** (`lang="en"`), because Markdown does not
  say what language it is in and a page must. A language choice arrived in 0.14.0.
- A page made from Markdown has no styling of its own: it looks the way a browser shows plain
  HTML.
- HTML to Markdown keeps everything in the page's body, navigation and footers included. It
  does not try to find "the article".
- Pictures are kept as links to where they were. They are not downloaded or embedded.
- Only Markdown and HTML so far. Plain text, reStructuredText and the rest are planned.

## 0.11.0

Released 23 November 2026.

After converting a data or subtitle file, you now see the start of the original and the start
of the converted file next to each other, so you can check what became of it before you
download. Pictures keep their before-and-after slider.

### Added

- **A side-by-side view for data and subtitles.** The first 200 lines of each file, with line
  numbers, in a fixed-width typeface so columns and indentation line up. On a narrow screen the
  two are stacked. Where a file goes on past what is shown, a line says so.
- **File contents are always shown as text.** A file full of HTML or script is displayed, never
  run, and characters that are invisible or that reverse the direction of a line are shown as a
  mark. Tested in three browsers with a file made for the purpose.
- **Bounded.** At most the first 64 KB of a file is read for the view and each line is cut at
  500 characters, so a file that is one line of several megabytes does not slow the page.

### Changed

- The design allowed one typeface. It now allows the device's own fixed-width typeface as well,
  for file contents in this view and nowhere else. Nothing is downloaded for it.

### Fixed

- **JSON written as a single line longer than 512 KB was not recognised** and showed as
  unsupported. Minified JSON is often like this. It is now identified from its start.
- TOML written by Omsett had two blank lines between sections where one was meant.

## 0.10.0

Released 23 November 2026.

Omsett now converts subtitles and lyrics: SRT, WebVTT, ASS, SSA, TTML, LRC, SBV, SAMI and
MicroDVD, each to any of the others. Drop the SRT that came with a film and get the WebVTT a web
page needs. The words and their times are carried across; fonts, colours and positions are not.

### Added

- **Nine subtitle formats, each read and written: SRT, WebVTT, ASS, SSA, TTML, LRC, SBV, SAMI,
  MicroDVD.** All 72 conversions between them are one step. The readers and writers are
  Omsett's own, apart from the XML parser TTML is read with, which the data formats already
  use. Nothing extra is downloaded.
- **The picker says what each conversion costs.** Only the words and their times are kept.
  LRC says when a line starts and not when it ends, so each line lasts until the next. MicroDVD
  counts video frames, so a frame rate has to be assumed: 23.976 a second unless the file
  states its own.
- **Specific reasons when a subtitle file is refused**: "This file is not valid SRT", "A
  subtitle in this file ends before it starts", "This file has no subtitles in it", "This file
  holds more subtitles than Omsett will convert".
- **A warning on every conversion to CSV or TSV**: cells are written exactly as they are, and a
  spreadsheet program may treat one that starts with =, +, - or @ as a formula.
- 66 trap files for subtitles, several for every format. Among them: a lyrics file of 120 KB
  that asks to become 40 MB, a subtitle nested ten thousand tags deep, two hundred thousand
  braces that never close, the "billion laughs" as a subtitle, a TTML file that asks for a file
  from the computer, scripts hidden in SRT and SAMI, a script tag escaped twice and one split
  in two, times with twenty digits, subtitles that end before they start, and files of one
  format named as another.

### Changed

- **Subtitles are identified by how they begin**, whatever the file is called: a time with an
  arrow, frame numbers in braces, a time in square brackets, the headings ASS and SSA open
  with. A TTML file is XML, and is recognised as subtitles first.
- A file is offered only formats of its own kind, so a subtitle file lists subtitle formats.

### Known

- **Styling is not carried over**, italics included. A subtitle that was yellow and at the top
  of the screen comes out plain.
- Subtitle files must be UTF-8. Older files in Windows-1252 or UTF-16 show as unsupported.
- In a SAMI file that holds several languages, only the first is read.
- In TTML, times set on a section and added to the times inside it are not added up; each
  line's own time is used.
- SCC (broadcast captions) is not read yet.
- There is no side-by-side view for data or subtitles in this version. It arrived in 0.11.0.

## 0.9.0

Released 22 November 2026.

Omsett now converts data as well as pictures: JSON, YAML, CSV, XML, TOML, JSON Lines and TSV,
each to any of the others. Drop a spreadsheet export and get JSON, or a settings file and get
YAML. As with pictures, it happens in the tab and nothing is uploaded.

### Added

- **Seven data formats, each read and written: JSON, YAML, CSV, XML, TOML, JSON Lines, TSV.**
  All 42 conversions between them are one step. The readers for YAML, TOML and XML are small
  open-source libraries; CSV, TSV and the XML writer are Omsett's own. Nothing extra is
  downloaded.
- **The picker says what each conversion costs.** A table holds one value per cell, so lists
  and groups inside a row become text. Comments are not carried over. TOML cannot hold an empty
  value. XML attributes come across as values whose names begin with `@`. In a CSV, a cell that
  is plainly a number becomes one, and everything else stays text, so a postcode like 01234
  keeps its zero.
- **A file is offered only formats of its own kind.** A data file is not shown a list of picture
  formats it can never become, and a picture is not shown data formats.
- **Specific reasons when a data file is refused**: "This file is not valid JSON", "A quoted
  value in this table is never closed", "The values in this file are nested too deeply".
- 21 trap files for data, among them the "billion laughs" in both YAML and XML, an XML file
  that asks for a file from the computer, a YAML file that asks to run code, JSON with names
  that mean something to JavaScript, a CSV full of spreadsheet formulas, and a picture named
  as a table.

### Changed

- **Text formats are identified by how they read.** JSON and XML are known from their first
  characters. YAML, TOML, CSV and TSV cannot always be told apart from each other, or from a
  note someone typed, so for those four the file's name is allowed to settle it. A name never
  decides whether a file is text: a picture named `.csv` is still a picture.
- A file with no preview (anything that is not a picture) no longer shows an empty square.

### Known

- Data files are read as UTF-8 only. A file in another encoding (UTF-16, Latin-1) is shown as
  unsupported, not guessed at.
- CSV cells that a spreadsheet program would run as formulas are carried across unchanged.
  Omsett does not run them; the program that opens the CSV might.
- A CSV is written without a byte-order mark, so older versions of Excel may show accented
  letters wrongly.
- There is no side-by-side view for data yet, as there is for pictures.
- Data files larger than 32 MB are refused.

## 0.8.0

Released 22 November 2026.

Omsett now reads 22 image formats. This release adds TGA, the Netpbm family, PCX, SGI, Sun
Raster, OpenEXR, Radiance HDR and compressed SVG, and writes TGA and Netpbm.

### Added

- **TGA and Netpbm (PPM, PGM, PBM, PAM), read and written; PCX, SGI, Sun Raster, OpenEXR and
  Radiance HDR, read**, all through ImageMagick. For the two high-range formats the picker says
  that brightness beyond what a screen shows is cut off.
- **SVGZ**, the compressed form of SVG. It is unpacked with a limit of 64 MB before it is drawn.
- **Detection for formats with no signature of their own.** TGA has none, so every field of its
  header must agree before a file is called one; a TGA is also told apart from an icon, which
  starts with the same bytes.
- Twelve trap files: each of the eight formats cut off halfway, a Netpbm and a TGA that state
  an impossible size, a compressed SVG that unpacks to a quarter of a gigabyte, and a
  compressed text file named as one.

### Known

- ICNS, the Mac icon format, is not read: this build of ImageMagick cannot decode it.

## 0.7.0

Released 22 November 2026.

Omsett now reads Photoshop files, Windows icons, JPEG 2000, BMP and QOI, and writes BMP and QOI.
A Photoshop file comes out as the finished picture with its layers merged; an icon comes out at
its largest size.

### Added

- **PSD, ICO, JPEG 2000, BMP and QOI as sources; BMP and QOI as targets.** They are read by
  ImageMagick, compiled for the browser. It is large (15.5 MB, about 5.5 MB as sent), so it is
  fetched only when one of these formats is involved, and the picker says so first.
- ImageMagick is always told which format it is reading, from the file's contents, and is never
  left to guess.
- Nine trap files: each of the five formats cut off halfway, an icon that points outside its own
  file, and a BMP, a QOI and a Photoshop file that state an impossible size.

### Known

- ICO, PSD and JPEG 2000 are read but not written.
- A file with altered pixel data but a whole structure converts, as an altered picture: these
  formats carry no checksum.

## 0.6.0

Released 22 November 2026.

Omsett now reads SVG and draws it as a PNG, JPEG, WebP or any other format it writes. Text in
the file is drawn in Inter, and nothing the file links to is fetched.

### Added

- **SVG, as a source.** resvg draws the file to a PNG and any other format follows in a second
  step. The engine is 2.5 MB, fetched only when an SVG is dropped. No script in the file runs,
  no link is followed, and what each conversion leaves out is said in the picker.
- **SVG is recognised by its contents**: it is text, with no signature, so the root element is
  read. A web page named `.svg` is not taken for one.
- Six trap files for SVG: an unfinished file, a stated size of forty thousand megapixels, shapes
  that multiply themselves a hundred million times, a shape that draws itself, a web page named
  as an SVG, and three older traps now read as the SVGs they are.

### Known

- **Text in an SVG is always drawn in Inter**, in Latin letters only. A browser tab has no
  fonts to lend, so the font the file names is not used, and other scripts are not drawn.
- An SVG sized in millimetres or inches converts, but its size is not shown before converting.
- SVGZ, the compressed form, is not read yet.

## 0.5.0

Released 22 November 2026.

Omsett now reads HEIC, the format an iPhone saves photographs as, and turns it into any of the
other seven. The decoder is downloaded only when a HEIC file is dropped.

### Added

- **HEIC, as a source.** libheif decodes the picture, Omsett writes it as a PNG, and any other
  format follows from there in a second step. The engine is 1.5 MB, fetched and checked against
  its recorded hash only when needed. HEIC is not offered as a target.
- **An off switch for a format**, in `packages/registry/src/switches.ts`. One line removes a
  format from the picker, the file chooser, the lists on the information pages and the engines;
  a file of that format is then named and told why. HEIC has one, because HEVC is patented.
- A trap file: a HEIC cut off halfway through. It is refused.

### Known

- **A HEIC whose compressed data is altered, but whose structure is whole, is not always
  refused.** HEVC carries no checksum, so the decoder cannot tell and returns a damaged picture.
  A file cut short is refused.
- HEIC has been tested with a small generated sample, not yet with photographs from a phone.

## 0.4.0

Released 22 November 2026.

Omsett now reads and writes AVIF and JPEG XL, which makes seven image formats and forty-two
conversions. The comparison can be zoomed with the mouse wheel and dragged around, and the
quality slider beside it changes the picture as it moves. The extra download each new format
needs is fetched only by someone who asks for it.

### Added

- **AVIF and JPEG XL**, as sources and as targets. Each is read by libvips with an optional
  module (3.8 MB for AVIF, 2.2 MB for JPEG XL), fetched and checked against its recorded hash
  only when a conversion needs it. Converting between the two goes through a lossless step.
- Four trap files: a truncated and a corrupted file for each new format. Both are refused.
- `docs/format-roadmap.md`: every format Omsett means to handle, where it will run (the
  browser, the desktop app, or not at all), and where it stands.
- A format can be marked read-only in the registry, with the reason shown in the picker.
- **The comparison can be zoomed and panned.** Scroll over it to zoom toward the pointer, up to
  eight times; drag to move around once zoomed; or use the buttons above it. Past twice life
  size the pixels are shown as they are.
- **Quality can be changed beside the comparison**, and the picture follows as the slider moves.
- The "What's new" label in the banner is a link to the list.

### Known

- Writing AVIF is slow next to WebP: several seconds for a large photograph.

## 0.3.0

Released 22 November 2026.

Omsett now converts between five image formats: PNG, JPEG, WebP, GIF and TIFF, twenty
conversions in all. Drop a file and it shows what that file can become, with the likeliest
choices set large and what each one costs written beneath it. A damaged file is now refused in
every browser, where some used to return half a picture.

### Added

- **JPEG, GIF, and TIFF**, as sources and as targets, alongside PNG and WebP. Every pair
  converts, in every browser.
- **A picker that follows the file.** Before a file is dropped it lists what Omsett handles.
  After, the first four formats the file can become are set large, and the rest are listed
  beneath, with a field to filter them once the list is long.
- **What each conversion loses is derived for every pair**: transparency flattened to white,
  colours reduced to 256, animation and extra pages dropped, and metadata always removed.
- **A structural check for PNG**, run before a browser is allowed to decode the file.
- Dependabot, to keep pinned images, actions, and dependencies current.

### Changed

- **Only PNG is decoded by the browser itself**, and only after Omsett has verified the file.
  JPEG, WebP, GIF, and TIFF are read by libvips, which costs a 5 MB download once and treats a
  damaged file as an error.
- A transparent picture converted to a format without transparency gets a white ground.
- An engine checks a picture's real size as soon as it knows it, in case the header lied.
- A preview that cannot be drawn (a browser cannot display a TIFF) is no longer reported as a
  problem with the file.
- The "What's new" banner marks its label with a green underline in place of a full-width rule.
- The comparison's divider is now plainly a control: a blue line with a round, arrowed handle,
  which slides a little each way once when the comparison first appears.
- Diagrams on the Technical details page are centered.
- The readiness mark in the navigation is green when the browser can convert and red when it
  cannot.
- The self-host image's base images are pinned by digest, and the deployment guide checks nvm's
  installer against a hash before running it.

### Fixed

- **Some browsers turned a damaged PNG into a partial picture** (Firefox, and WebKit on Linux).
  Open since the first review as OMS-005; now closed. All 53 trap files have one required
  outcome in every browser.

## 0.2.0

Released 22 November 2026.

Omsett has a new look, set in one typeface on a strict grid, and is live at omsett.com. You can
now compare a picture before and after converting and choose its quality, and metadata such as
author and location is always removed. New pages explain how it works and record every
security audit.

### Added

- **A "What's new" banner** at the top of the converter: two or three sentences on the latest
  version, leading to the full list. It can be dismissed, and returns with the next version.
- **The version number in the footer**, linked to that version's entry in What's new.
- **A Security page**, and `SECURITY.md`, recording every audit: what was looked for, what was
  found, each finding's severity, how it was identified, and how it was dealt with. Newest
  first, the latest open and the rest collapsed. The page, the file, and the README's Security
  section are all generated from one record, `security/audits.json`.
- **Time limits.** A conversion that runs past its budget (30 seconds, plus 3 per megapixel, at
  most 10 minutes) has its worker stopped and is reported as having taken too long. Previews
  have a 20-second limit.
- **23 more trap files**, adversarial ones: an XML entity bomb, a file that is a GIF and a
  script at once, payloads hidden in metadata, sizes that overflow, palette indexes outside
  their palette, a colour profile that expands to 64 MB. 53 traps now run in every test.
- A limit of 100 files per session, with a notice when more are dropped.
- `pnpm dev:lan` and `pnpm dev:lan:https` serve the development build to other devices on the
  network.
- **A new look.** The interface is redrawn in the Swiss manner: one typeface, a twelve-column grid
  with a label column, rules instead of boxes, and the format picker set as large type. Three
  numbered bands follow the three moves: files, format, result.
- **About, Technical details, What's new, and Status pages**, reachable from a navigation at the
  top and bottom of every page, along with the GitHub repository, the changelog, and a
  light/dark switch.
- **Technical details describes the build it is part of.** Its figures (formats, conversions,
  engines, trap files, samples) and its tables are read from the registry and the repository at
  build time, and it draws three diagrams of how a conversion works.
- **What's new is this changelog**, parsed at build time, so the two cannot differ.
- **Status reports on the visitor's own browser**: whether it is secure and isolated, which
  engines it can run, and which conversions work. The navigation shows the result at a glance.
- Badges in the README, including the deployment status.
- **Compare slider.** After a picture is converted, the result shows the original and the
  converted file one over the other, with a divider to drag between them.
- **Quality setting.** Targets whose encoder has one (WebP) show a quality slider, defaulting to
  80. Moving it after a conversion converts again, so the comparison and the file size follow.
- **Sample images** in 28 formats, and a set of sound edge-case files, under `fixtures/`.
- **Trap files.** 30 images that are broken, hostile, or lying, each in one deliberate way, with a
  manifest of what must happen to each. They run in the Node tests and in all three browsers.
- **Size limits per format.** A format can declare the largest picture it holds; a picture too
  large for its target is refused with the reason before any work is done.

### Changed

- **Metadata is always removed from converted files**, whichever engine does the work, and the
  picker says so before converting.
- Download names are cleaned: no folders, no invisible direction-changing characters, no
  control characters, at most 120 characters.
- The site now sends `Strict-Transport-Security`, so browsers insist on HTTPS.
- Settings read from the address bar (`?engine`, `?timeout`) are honored on localhost only.
- **Typeface.** Helvetica Neue where a device has it and self-hosted Inter where it does not,
  replacing Space Grotesk and JetBrains Mono. Figures line up through tabular numerals.
- **Dark is the default on every page**, charts and tables included; light is one click away
  and is remembered.
- **The og:image** is redrawn in the new typeface. The tagline is unchanged.
- Errors are shown in a signal red; information is not.
- Each page is published as its own HTML file, each carrying the security policy.
- **Hosting moves to the DigitalOcean droplet, behind nginx.** The build now also writes its
  headers as an nginx snippet, `scripts/publish-static.sh` builds and switches to the new build
  in one step, and `docs/deploy-digitalocean.md` has the setup. CI runs the conversion tests
  through the reference nginx config.
- `scripts/publish-static.sh` switches to the Node version in `.nvmrc` when nvm is installed,
  for that deploy only, and reports which Node it built with.
- The deployment guide explains pinning nvm's default to the system Node, so other sites on the
  server are not moved to a new Node by an Omsett deploy.
- The deployment guide now covers Forge's "Zero downtime deployments" setting (leave it off) and
  where the web directory is set.
- **No staging branch.** Deploys on the droplet cost nothing, so changes go to `main`.
- Accessibility audits, the axe gate, and screen reader testing move to a final phase. Their
  tests are parked, not deleted.
- The Content-Security-Policy is now two policies: a strict one in the page, and one on worker
  scripts that permits the eval libvips needs. Both forbid sending anything to another origin.
- GitHub Actions are pinned to commit SHAs.

### Fixed

- **libvips copied EXIF and XMP metadata into its output; the browser's encoder did not.** What
  leaked depended on the visitor's browser. Found in the red/blue audit of 22 November 2026.
- Nothing limited how long a conversion could run, so a file that hung an engine hung the page.
- A link with `?engine=anything` made every conversion fail for whoever opened it.
- A browser that could not start the conversion worker showed an error overlay. It now reports
  plainly that conversions are unavailable there.
- **A deploy took the live site down.** On Linux, `scripts/publish-static.sh` did not switch to
  the new build on any publish after the first; the site stayed on the first build until pruning
  deleted it, and then every page was a 404. The switch now uses an atomic rename, the script
  refuses to report success or prune unless the site really points at the new build, and pruning
  never removes the live one. CI now publishes five times in a row and checks the result.
- Workers were refused by the browser under `pnpm dev`, so nothing converted in development.
- libvips converted damaged files into partial pictures without saying so. Damage is now an error.
- Some libvips failures were thrown as raw WebAssembly exceptions and could not be reported.
- Chrome returned a shrunken WebP for a picture wider than WebP allows, and reported success.
- A PNG whose first chunk is not a header had other bytes read as its size.
- The release workflow could not have built its arm64 image: emulation was not set up.

### Known

- Under `pnpm dev`, Nuxt's own restart (after editing its config or installing a package) drops
  the isolation headers, and nothing converts until the dev server is restarted by hand.
- In Firefox, and in WebKit on Linux, some damaged PNGs still converted to a partial picture,
  because the browser's own decoder forgave them. Fixed in 0.3.0.
- In Safari under `pnpm dev` only, thumbnails and the comparison do not appear. The built site is
  not affected.

## 0.1.0

Phase 0: PNG → WebP in the browser.

- One screen: drop a PNG, choose WebP, convert, download. Keyboard-operable throughout, with
  each step announced to screen readers.
- A format registry in which each engine declares what it reads and writes; conversion routes
  and fidelity warnings are derived from that.
- Two engines behind one interface: the browser's own canvas encoder, and libvips
  (`wasm-vips`) where the browser cannot encode WebP itself.
- Files are identified by their contents, not their names, and an image too large to decode
  safely is refused from its header alone.
- Nothing leaves the origin: enforced by a Content-Security-Policy on the page and on every
  worker, and checked in the browser tests.
- A self-host image (`omsett-web`, Caddy) and `docker-compose.yml`.
- Tests: the PNG fixture through libvips in Node, and through each browser's own engine in
  Chromium, Firefox, and WebKit.
