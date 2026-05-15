# Fonts — Be Vietnam Pro

The system uses **[Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro)**, loaded via the Google Fonts CDN. There are no `.ttf` / `.woff2` files bundled in this folder — the CSS `@import` at the top of `colors_and_type.css` pulls weights 400, 500, 600, 700, 800, 900 (plus italics).

## Why
Be Vietnam Pro is a Vietnamese-designed sans with:
- Excellent diacritic rendering (player names like *Nguyễn Trân* must not visually break)
- A heavy 900 black weight with a tight, motion-y italic — perfect for our stat numerals
- Tabular numerals available natively

## If you need local files
Download from Google Fonts → place `.ttf` files here → swap the `@import` in `colors_and_type.css` for `@font-face` rules. Keep the same family name `'Be Vietnam Pro'` so the rest of the system doesn't need to change.

## Substitution flag
The user requested Be Vietnam Pro by name. **No substitution was made.** If a designer ever needs an offline fallback, Plus Jakarta Sans and Inter are the nearest matches for the regular weights — but their italics and 900s feel much tamer, so the brand "shout" will weaken.
