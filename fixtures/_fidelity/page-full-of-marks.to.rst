===========================
Marks that are only letters
===========================


None of these is markup: \*stars\*, \_underscores\_, \`ticks\`, [[double brackets]], {{braces}}, \|pipes\|, ~tildes~, ^carets^, #hash, =equals=, +plus+, -dash-, //slashes//, ''quotes'', @at@, %percent%, $dollars$, \\backslash, &ampersand, <angle>.

= Not a heading =

h1. Not a heading either

# Nor this, and \* this is not a list, nor - this, nor 1. this.

.TH not a title line

\| not \| a \| table \|

\.. not a comment, and :not-a-field: either, nor %a comment, nor \\section{a command}.

\- A dash first, in a paragraph that is not a list.

\+ A plus first.

\* A star first.

\1. A number first.

\#. A hash and a dot first.

\:field: A colon first.

; A semicolon first.

> An angle first, which is not a quotation.

\>>> three angles first

---- four dashes first

=== Three equals first

== Two equals first ==

! A bang first.

{\| a brace and a pipe first

\|\| two pipes first, and !! two bangs, and \|\| two more

\__ two underscores first, and \__TOC\_\_ and ~~~~ four tildes and ISBN 0-306-40615-2.

[1] A number in brackets first, and a footnote mark[^1] and a citation [@key] that are neither.

// two slashes first

%% two per cent signs first

\``\` three ticks first

NOTE: a word and a colon first.

Term:: two colons after a word, and include::other.adoc[] and image::x.png[] and {attribute} and <<anchor>> and (C) and -> and =>.

An ellipsis... and a dash -- between words, a longer --- one, 'single' quotes, "double" ones, a_b_c and 2^10 and H~2~O, (R) and (TM), a <= b and a <- b, and &#126; which is five letters.

A table whose cells hold marks
==============================

======= ===========
Mark    Example
======= ===========
A pipe  a \| b
A star  2 \* 3 \* 4
Nothing 
======= ===========

Lists inside lists
==================

#. First

   - A point

     #. Its first step
     #. Its second

   - Another point

#. Second, with **bold and slanted** words and ``code with `ticks` and *stars*``

A link whose words hold marks: `[see] the \*page\* <https://example.org/a_b?c=1&d=%5B2%5D>`__. Café 字幕 ñ — “quoted”.

::

   shown as typed:  *not bold*  [[not a link]]
     \not{a command}  <not a tag>

..

   A quotation

   of two paragraphs.
