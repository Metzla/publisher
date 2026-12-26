# PaperJam Publisher 2005

A browser version of the desktop publishing program that you used in middle school, as you remember it:
a blue Windows XP style window, stretchy 3D rainbow headline text, cartoon clip art, loud fonts, gradient
fills, picture borders, and a helper character.

This is a tribute, not a copy. It uses no Microsoft names, logos, icons, or art. All clip art is original,
and all bundled fonts have an open license.

## How to use it

Open `index.html` in a browser. No server and no build step are necessary.

To make one self-contained file that you can share or host:

```
node tools/bundle.js          # writes dist/paperjam.html
```

## What is in it

- **Page editor**: text boxes, AutoShapes, lines and arrows, pictures from your computer, move, resize,
  rotate, flip, order, align, undo and redo, zoom, rulers.
- **WordJam**: headline text made from real font outlines, with 30 preset styles, warps (arch, wave,
  inflate, fade, and more), gradients, outlines, shadows, and 3D extrusion.
- **Clip Art**: 158 original cartoon pictures in 7 categories, with search.
- **Fonts**: 64 bundled display fonts (spooky, space, western, script, comic, and more) plus system fonts.
- **Fill Effects**: gradient presets and two-color pattern fills for shapes, text boxes, and the page.
- **Border Art**: picture borders for boxes and for the page.
- **Flip the Helper**: a talking floppy disk with tips, jokes, and sounds (you can hide Flip and mute sounds).
- **Print and export**: print the page, or save it as a PNG picture or a PDF file.

One page for each publication. Your work is kept in the browser (local storage) between visits.

## Project layout

```
index.html            the page: layout slots and script tags (classic scripts, no modules)
css/                  one stylesheet for each module
js/core/              event bus, document model with undo, type registry, paint model, commands
js/editor/, objects/  the page editor and the basic object types
js/wordart/           WordJam
js/borders/           gradient presets, patterns, Border Art, and their dialogs
js/clipart/           clip art data (one file for each category)
js/fonts/             bundled font data, the font loader, and font licenses
js/ui/                the XP style window: menus, toolbars, task pane, dialogs
js/assistant/         Flip the Helper, sounds, splash screen, hidden jokes
js/export/            print, PNG, PDF
vendor/               opentype.js (MIT), used to read font outlines
tools/                build-fonts.mjs, clipart-sheet.js, bundle.js
dev/                  test pages for single modules
```

## Licenses of the parts

- Fonts: SIL Open Font License or Apache License. See `js/fonts/LICENSES.md`.
- opentype.js: MIT. See `vendor/opentype.LICENSE`.
