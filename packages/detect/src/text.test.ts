import { describe, expect, it } from 'vitest'
import { sniffText } from './text'

const sniff = (text: string, name?: string, complete = true) =>
  sniffText(new TextEncoder().encode(text), complete, name)?.ext ?? null

describe('telling text formats apart', () => {
  it('knows JSON and XML from their first characters, whatever the file is called', () => {
    expect(sniff('{"a": 1}')).toBe('json')
    expect(sniff('  [\n  1,\n  2\n]\n', 'list.yaml')).toBe('json')
    expect(sniff('<?xml version="1.0"?><a/>', 'feed.txt')).toBe('xml')
    expect(sniff('<!-- note -->\n<a><b/></a>')).toBe('xml')
    expect(sniff('<a:b xmlns:a="u"/>', 'x.csv')).toBe('xml')
  })

  it('does not take a bracket for JSON when the whole file is there to read', () => {
    // Not JSON; with a .txt name it is plain text, which any text is.
    expect(sniff('[x] buy milk\n[ ] post letter\n', 'todo.txt')).toBe('txt')
    expect(sniff('{not json at all}')).toBeNull()
    // Named as JSON, a broken file is JSON that is broken, and is reported as that.
    expect(sniff('{"a": ', 'cut-short.json')).toBe('json')
    // A sample of a longer file cannot be judged this way.
    expect(sniff('[\n{"a": 1},\n{"a": ', undefined, false)).toBe('json')
  })

  it('knows a web page from XML, whatever the file is called', () => {
    expect(sniff('<!DOCTYPE html>\n<html></html>')).toBe('html')
    expect(sniff('<html lang="en"><body/></html>', 'page.xml')).toBe('html')
    expect(sniff('<?xml version="1.0"?>\n<!-- x -->\n<HTML xmlns="http://www.w3.org/1999/xhtml"/>')).toBe('html')
    expect(sniff('<!doctype html>\n<p>No html tag at all', 'x.txt')).toBe('html')
    // A piece of a page has no <html> around it. Named as HTML it is HTML; otherwise it is XML.
    expect(sniff('<p>Hello <b>there</b></p>', 'piece.html')).toBe('html')
    expect(sniff('<p>Hello <b>there</b></p>', 'piece.htm')).toBe('html')
    expect(sniff('<p>Hello <b>there</b></p>')).toBe('xml')
    expect(sniff('<htmlx/>')).toBe('xml')
    expect(sniff('< not a tag')).toBeNull()
    expect(sniff('< not a tag', 'x.html')).toBeNull()
  })

  it('takes Markdown on its name alone, because any text is Markdown', () => {
    expect(sniff('# Title\n\nWords.\n', 'readme.md')).toBe('md')
    expect(sniff('<p align="center">A logo</p>\n\n# Title\n', 'README.markdown')).toBe('md')
    expect(sniff('[a link](x) to start with\n', 'notes.MD')).toBe('md')
    expect(sniff('title = "x"\n', 'readme.md')).toBe('md')
    // Without the name there is nothing to go on.
    expect(sniff('# Title\n\nWords.\n')).toBeNull()
    // Marks or no marks, a .txt is plain text: only a Markdown name makes Markdown of it.
    expect(sniff('# Title\n\nWords.\n', 'readme.txt')).toBe('txt')
    expect(sniff('', 'empty.md')).toBeNull()
  })

  it('knows JSON Lines by more than one whole value, one to a line', () => {
    expect(sniff('{"a":1}\n{"a":2}\n')).toBe('jsonl')
    expect(sniff('[1,2]\n[3,4]\n')).toBe('jsonl')
    // One line is JSON, unless the name says it is a list of one.
    expect(sniff('{"a":1}\n')).toBe('json')
    expect(sniff('{"a":1}\n', 'log.ndjson')).toBe('jsonl')
    // Ordinary JSON spread over lines is not.
    expect(sniff('{\n"a":1\n}\n', 'log.jsonl')).toBe('json')
  })

  it('knows a TOML section heading from a JSON list', () => {
    expect(sniff('[package]\nname = "x"\n')).toBe('toml')
    expect(sniff('[[person]]\nid = 1\n')).toBe('toml')
    expect(sniff('["package"]\n')).toBe('json')
    expect(sniff('[[1, 2]]\n')).toBe('json')
  })

  it('tells TOML, YAML, TSV and CSV from how the first lines read, when there is no name', () => {
    expect(sniff('# settings\ntitle = "x"\n')).toBe('toml')
    expect(sniff('a.b = 1\n')).toBe('toml')
    expect(sniff('# people\n- id: 1\n  name: Ada\n')).toBe('yaml')
    expect(sniff('---\nname: Ada\n')).toBe('yaml')
    expect(sniff('people:\n  - Ada\n')).toBe('yaml')
    expect(sniff('"quoted key": 1\n')).toBe('yaml')
    expect(sniff('id\tname\n1\tAda\n')).toBe('tsv')
    expect(sniff('id,name\n1,Ada\n')).toBe('csv')
    expect(sniff('id;name\n1;Ada\n')).toBe('csv')
    expect(sniff('id,note\n1,"a, b"\n')).toBe('csv')
  })

  it('lets a name settle which kind of text it is, where the text cannot', () => {
    expect(sniff('only one column\nAda\n', 'names.csv')).toBe('csv')
    expect(sniff('just some words', 'notes.yml')).toBe('yaml')
    expect(sniff('id,name\n1,Ada\n', 'table.tsv')).toBe('tsv')
    expect(sniff('# nothing set yet\n', 'empty.toml')).toBe('toml')
    // A name does not make TOML of something that does not read as TOML.
    expect(sniff('id,name\n1,Ada\n', 'table.toml')).toBeNull()
  })

  it('offers nothing when the name says the text is something else', () => {
    // A .txt is not offered as data: its name says it is text, and plain text it is.
    expect(sniff('id,name\n1,Ada\n', 'table.txt')).toBe('txt')
    expect(sniff('title = "x"\n', 'readme.nfo')).toBeNull()
    expect(sniff('name: Ada\n', 'photo.png')).toBeNull()
    // No ending at all is no claim.
    expect(sniff('name: Ada\n', 'Brewfile')).toBe('yaml')
  })

  it('offers nothing for text that reads as none of them', () => {
    expect(sniff('Dear Ada,\nThank you for the notes.\n')).toBeNull()
    expect(sniff('one line, with a comma')).toBeNull()
    expect(sniff('')).toBeNull()
    expect(sniff('   \n\n')).toBeNull()
  })

  it('is not fooled by bytes that are not text', () => {
    expect(sniffText(new Uint8Array([0x7B, 0x22, 0x00, 0x22, 0x7D]), true)).toBeNull()
    expect(sniffText(new Uint8Array([0x61, 0x2C, 0x62, 0x0A, 0xFF, 0x2C, 0x31, 0x0A]), true, 'x.csv')).toBeNull()
    expect(sniffText(new TextEncoder().encode('{"a":1}').slice(0), true)?.ext).toBe('json')
  })

  it('reads past a byte-order mark, and does not trust the last line of a sample cut short', () => {
    expect(sniff('\uFEFF{"a":1}')).toBe('json')
    // Complete, these two lines are JSON Lines. Cut short, the second proves nothing.
    expect(sniff('{"a":1}\n{"a":', undefined, false)).toBe('json')
    // A character cut in half by the end of the sample is not an error.
    const cut = new TextEncoder().encode('id,name\n1,Zoë\n2,Renée\n').slice(0, 21)
    expect(sniffText(cut, false)?.ext).toBe('csv')
  })

  it('knows subtitles by how they begin, whatever the file is called', () => {
    const time = '00:00:01,000 --> 00:00:04,000'
    expect(sniff(`1\n${time}\nHello\n`)).toBe('srt')
    expect(sniff(`${time}\nHello\n`, 'notes.txt')).toBe('srt')
    expect(sniff('WEBVTT\n\n00:01.000 --> 00:04.000\nHello\n', 'x.csv')).toBe('vtt')
    expect(sniff('WEBVTT - a title\n')).toBe('vtt')
    expect(sniff('WEBVTTX\n\n00:01.000 --> 00:04.000\nHello\n')).toBeNull()
    expect(sniff('0:00:01.000,0:00:04.000\nHello\n', 'captions.csv')).toBe('sbv')
    expect(sniff('{25}{100}Hello\n{113}{181}there\n')).toBe('microdvd')
    expect(sniff('{1}{1}23.976\n{25}{100}Hello\n', 'x.json')).toBe('microdvd')
    expect(sniff('[00:12.00]la la\n[00:15.50]la\n')).toBe('lrc')
    expect(sniff('[ti:Song]\n[ar:Singer]\n[00:12.00]la la\n')).toBe('lrc')
    expect(sniff('[ti:Song]\n[ar:Singer]\n', 'x.lrc')).toBeNull()
  })

  it('tells ASS from SSA by their headings, and neither is TOML', () => {
    expect(sniff('[Script Info]\nScriptType: v4.00+\n\n[V4+ Styles]\n', 'x.toml')).toBe('ass')
    expect(sniff('[Script Info]\nScriptType: v4.00\n\n[V4 Styles]\n')).toBe('ssa')
    expect(sniff('[Script Info]\n[Events]\n')).toBe('ass')
    expect(sniff('[package]\nname = "x"\n')).toBe('toml')
  })

  it('knows TTML and SAMI from their outermost tag', () => {
    expect(sniff('<?xml version="1.0"?>\n<!-- x -->\n<tt xmlns="http://www.w3.org/ns/ttml"><body/></tt>', 'x.xml')).toBe('ttml')
    expect(sniff('<tt:tt xmlns:tt="http://www.w3.org/ns/ttml"/>')).toBe('ttml')
    expect(sniff('<!DOCTYPE tt [<!ENTITY a "b>">]>\n<tt/>')).toBe('ttml')
    expect(sniff('<!-- <tt> -->\n<people/>', 'x.ttml')).toBe('xml')
    expect(sniff('<ttx/>')).toBe('xml')
    expect(sniff('<SAMI>\n<BODY>\n<SYNC Start=1000><P>Hello\n')).toBe('smi')
    expect(sniff('<sami>\n')).toBe('smi')
  })

  it('knows JSON written as one very long line from the start of it', () => {
    expect(sniff('[{"id":0,"text":"' + 'x'.repeat(1000), 'big.json', false)).toBe('json')
    expect(sniff('{"a":"' + 'x'.repeat(1000), undefined, false)).toBe('json')
    // Other text cut mid-line says nothing about what it is.
    expect(sniff('x'.repeat(1000), 'big.txt', false)).toBe('txt')
  })

  it('knows a table whose first row has a line break inside a cell', () => {
    expect(sniff('name,note,born\nAda,"first line\nsecond line",1815\nGrace,x,1906\n')).toBe('csv')
    expect(sniff('name\tnote\nAda\t"one\ntwo"\n')).toBe('tsv')
    // A quote that never closes swallows the rest, and that is not two rows.
    expect(sniff('name,note\nAda,"never closed\nGrace,x\n')).toBeNull()
  })

  it('knows an address book and a calendar from their first line', () => {
    expect(sniff('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ada\r\nEND:VCARD\r\n', 'x.txt')).toBe('vcf')
    expect(sniff('begin:vcard\nfn:Ada\nend:vcard\n')).toBe('vcf')
    expect(sniff('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n', 'x.csv')).toBe('ics')
    expect(sniff('BEGIN:VCARDS\n')).not.toBe('vcf')
  })
  it('knows writing in marks by its name, since such a file is any text at all', () => {
    const names = { 'a.rst': 'rst', 'a.rest': 'rst', 'a.adoc': 'asciidoc', 'a.asciidoc': 'asciidoc', 'a.mediawiki': 'mediawiki', 'a.wiki': 'mediawiki', 'a.textile': 'textile', 'a.dj': 'djot', 'a.djot': 'djot', 'a.dokuwiki': 'dokuwiki', 'a.jira': 'jira', 'a.muse': 'muse', 'a.creole': 'creole', 'a.t2t': 't2t', 'a.twiki': 'twiki', 'a.tiki': 'tikiwiki', 'a.tikiwiki': 'tikiwiki', 'a.vimwiki': 'vimwiki', 'a.pod': 'pod', 'a.org': 'org', 'a.tex': 'latex', 'a.latex': 'latex', 'a.ltx': 'latex', 'a.man': 'man', 'a.roff': 'man' }
    for (const [name, ext] of Object.entries(names)) expect(sniff('Some words, and nothing that says what they are.\n', name), name).toBe(ext)
    // The name is asked only of text: a picture called notes.org is not Org.
    expect(sniffText(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13]), true, 'notes.org')).toBeNull()
    // As with Markdown, such a name is believed of any text: writing in marks may begin with a brace.
    expect(sniff('{"a": 1}', 'data.rst')).toBe('rst')
    expect(sniff('{"a": 1}', 'data.md')).toBe('md')
  })

  it('knows LaTeX, a manual page and Org from how they begin, whatever the file is called', () => {
    expect(sniff('\\documentclass[12pt]{article}\n\\begin{document}\nWords.\n\\end{document}\n')).toBe('latex')
    expect(sniff('% a comment first\n\\documentclass{book}\n', 'notes.txt')).toBe('latex')
    expect(sniff('.\\" a comment\n.TH CONVERT 1 "2026"\n.SH NAME\n')).toBe('man')
    expect(sniff('#+TITLE: Plan\n\n* One\n')).toBe('org')
    // Words about LaTeX are not LaTeX.
    expect(sniff('A document begins with \\documentclass{article}.\n', 'about.txt')).toBe('txt')
  })

  it('knows DocBook, a journal article and an outline from their XML, and a notebook from its JSON', () => {
    expect(sniff('<?xml version="1.0"?>\n<article xmlns="http://docbook.org/ns/docbook" version="5.0"><title>T</title></article>')).toBe('docbook')
    expect(sniff('<!DOCTYPE book PUBLIC "-//OASIS//DTD DocBook XML V4.5//EN" "x.dtd">\n<book><title>T</title></book>')).toBe('docbook')
    expect(sniff('<?xml version="1.0"?>\n<article dtd-version="1.2"><front/></article>')).toBe('jats')
    expect(sniff('<!DOCTYPE article PUBLIC "-//NLM//DTD JATS (Z39.96) Journal Archiving and Interchange DTD v1.2 20190208//EN" "JATS-archivearticle1.dtd">\n<article><front/></article>')).toBe('jats')
    expect(sniff('<?xml version="1.0"?>\n<opml version="2.0"><head/><body/></opml>')).toBe('opml')
    // XML that is none of them stays XML, unless its name says which it is.
    expect(sniff('<article><p>Words</p></article>')).toBe('xml')
    expect(sniff('<article><p>Words</p></article>', 'paper.jats')).toBe('jats')
    expect(sniff('<chapter><title>T</title></chapter>', 'one.dbk')).toBe('docbook')
    expect(sniff('{"cells": [], "metadata": {}, "nbformat": 4, "nbformat_minor": 5}')).toBe('ipynb')
    expect(sniff('{"cells": [', 'cut-short.ipynb', false)).toBe('ipynb')
    // JSON that mentions cells is JSON.
    expect(sniff('{"cells": 3, "rows": 2}')).toBe('json')
  })
})
