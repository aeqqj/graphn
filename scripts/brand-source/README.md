# Build the brand assets

From the repository root, with Python 3 and `rsvg-convert` (librsvg) available:

```sh
python3 -m venv /tmp/graphn-brand-venv
/tmp/graphn-brand-venv/bin/python -m pip install fonttools==4.69.1 brotli==1.2.1 uharfbuzz==0.57.0
/tmp/graphn-brand-venv/bin/python scripts/build-brand-assets.py
```

The script writes the lockups, marks, animated intro, and preview files to `public/brand/`, and the favicons and Apple touch icon to `public/`. Open `public/brand/index.html` to compare the static assets at 16, 32, and 256 px wide. No font is needed to display the exported SVGs.

`Inter-Medium.woff2` is the unmodified [Inter v4.1 Medium (500) release font](https://github.com/rsms/inter/blob/v4.1/docs/font-files/Inter-Medium.woff2). The upstream SIL Open Font License 1.1 is in `OFL.txt`. The generator shapes the lettering with HarfBuzz and converts the glyph outlines into SVG paths with fontTools.
