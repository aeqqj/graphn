#!/usr/bin/env python3
"""Build the graphn SVG, PNG, and preview assets. See brand-source/README.md."""

import base64
import io
import math
import struct
import subprocess
import tempfile
from pathlib import Path

# Build-only packages live in the brand generator's virtual environment.
import uharfbuzz as hb  # pyright: ignore[reportMissingImports]
from fontTools.pens.boundsPen import BoundsPen  # pyright: ignore[reportMissingImports]
from fontTools.pens.svgPathPen import SVGPathPen  # pyright: ignore[reportMissingImports]
from fontTools.pens.transformPen import TransformPen  # pyright: ignore[reportMissingImports]
from fontTools.ttLib import TTFont  # pyright: ignore[reportMissingImports]

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
BRAND = PUBLIC / "brand"
SOURCE = ROOT / "scripts" / "brand-source"
THEMES = {"light": ("#036387", "#8A8A8A", "#171717"), "dark": ("#7DD3FC", "#727272", "#F2F2F2")}
HIGHLIGHTED = ((16, 69), (46, 39), (75, 68), (110, 33))
SECONDARY = ((22, 15), (94, 87))
WORDMARK_LEFT = 143

INTRO_MOTION = """<style>
.brand-route polyline {
  stroke-dasharray: 1;
  animation: route-in 490ms 70ms cubic-bezier(.3, .1, .25, 1) both;
}
.brand-route circle {
  transform-box: fill-box;
  transform-origin: center;
  animation: node-in 180ms ease-out both;
}
.brand-route circle:nth-of-type(2) { animation-delay: 160ms; }
.brand-route circle:nth-of-type(3) { animation-delay: 280ms; }
.brand-route circle:nth-of-type(4) { animation-delay: 410ms; }
.brand-branches { animation: fade-in 260ms 290ms ease-out both; }
.brand-wordmark { animation: wordmark-in 310ms 440ms ease-out both; }
@keyframes route-in {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}
@keyframes node-in {
  from { opacity: 0; transform: scale(.5); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes wordmark-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .brand-route polyline, .brand-route circle, .brand-branches, .brand-wordmark { animation: none; }
}
</style>"""


def number(value):
    return f"{value:.4f}".rstrip("0").rstrip(".") if value else "0"


class Outlines:
    def __init__(self):
        font = TTFont(SOURCE / "Inter-Medium.woff2")
        assert font["OS/2"].usWeightClass == 500
        self.units = font["head"].unitsPerEm
        self.glyphs = font.getGlyphSet()
        self.names = font.getGlyphOrder()
        sfnt = io.BytesIO()
        font.flavor = None
        font.save(sfnt)
        self.hb_font = hb.Font(hb.Face(sfnt.getvalue()))

    def path(self, text, size, left, center_y):
        buffer = hb.Buffer()
        buffer.add_str(text)
        buffer.guess_segment_properties()
        hb.shape(self.hb_font, buffer)
        bounds = BoundsPen(self.glyphs)
        run = []
        x = 0
        for info, position in zip(buffer.glyph_infos, buffer.glyph_positions, strict=True):
            glyph = self.glyphs[self.names[info.codepoint]]
            origin = x + position.x_offset, position.y_offset
            glyph.draw(TransformPen(bounds, (1, 0, 0, 1, *origin)))
            run.append((glyph, *origin))
            x += position.x_advance
        x_min, y_min, x_max, y_max = bounds.bounds
        scale = size / self.units
        pen = SVGPathPen(self.glyphs, ntos=number)
        for glyph, x, y in run:
            glyph.draw(TransformPen(pen, (scale, 0, 0, -scale,
                                          left + (x - x_min) * scale,
                                          center_y + ((y_min + y_max) / 2 - y) * scale)))
        width = (x_max - x_min) * scale
        return pen.getCommands(), width


def svg(width, height, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">\n{body}\n</svg>\n'


def polyline(points, color, width):
    coords = " ".join(f"{number(x)},{number(y)}" for x, y in points)
    return (f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="{width}" '
            'stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>')


def circles(points, color, radius):
    return "\n".join(f'<circle cx="{number(x)}" cy="{number(y)}" r="{radius}" fill="{color}"/>'
                     for x, y in points)


def mark(accent, muted, y_offset: float = 0):
    def shift(points):
        return [(x, y + y_offset) for x, y in points]

    _, b, c, _ = high = shift(HIGHLIGHTED)
    e, f = off = shift(SECONDARY)
    return "\n".join(('<g class="brand-branches">', polyline((e, b), muted, 3), polyline((c, f), muted, 3),
                      circles(off, muted, 5.5), '</g>', '<g class="brand-route">',
                      polyline(high, accent, 4.5), circles(high, accent, 8), '</g>'))


def favicon():
    accent, muted, _ = THEMES["dark"]
    scale = 0.76
    def fit(points):
        return [(50 + (x - 63) * scale, 50 + (y - 51) * scale) for x, y in points]
    route = fit(HIGHLIGHTED)
    branches = fit(SECONDARY)
    return "\n".join((rect(0, 0, 100, 100, "#333333", 22), rect(3, 3, 94, 94, "#171717", 19),
                      polyline((branches[0], route[1]), muted, 4.33),
                      polyline((route[2], branches[1]), muted, 4.33),
                      circles(branches, muted, 4.64),
                      polyline(route, accent, 6.5), circles(route, accent, 6.75)))


def rasterize(source, destination, width, height):
    subprocess.run(["rsvg-convert", "--width", str(width), "--height", str(height),
                    "--output", str(destination), str(source)], check=True)


def write_ico(source, destination, sizes=(16, 32, 48)):
    """Pack PNG renditions into an ICO for browsers that still request /favicon.ico."""
    entries = []
    payload = b""
    with tempfile.TemporaryDirectory() as tmp:
        for size in sizes:
            png_path = Path(tmp) / f"{size}.png"
            rasterize(source, png_path, size, size)
            png = png_path.read_bytes()
            offset = 6 + 16 * len(sizes) + len(payload)
            entries.append(struct.pack("<BBBBHHII", size, size, 0, 0, 1, 32, len(png), offset))
            payload += png
    header = struct.pack("<HHH", 0, 1, len(sizes))
    destination.write_bytes(header + b"".join(entries) + payload)


def rect(x, y, width, height, color, radius=0):
    return f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="{radius}" fill="{color}"/>'


def preview_sheet(outlines, logos, logo_width, badge):
    def label(text, size, x, y, color="#171717"):
        path, _ = outlines.path(text, size, x, y)
        return f'<path d="{path}" fill="{color}"/>'

    def vector(body, x, y, size, width, height):
        return f'<svg x="{x}" y="{y}" width="{size}" height="{size * height / width}" viewBox="0 0 {width} {height}">\n{body}\n</svg>'

    def png(file, x, y, width, height):
        data = base64.b64encode(file.read_bytes()).decode("ascii")
        return f'<image x="{x}" y="{y}" width="{width}" height="{height}" href="data:image/png;base64,{data}"/>'

    white, ink = "#FFFFFF", "#171717"
    body = [rect(0, 0, 1040, 748, "#F5F5F5"), label("graphn brand assets", 27, 32, 38)]
    for x, theme, surface, text_color in ((32, "light", white, ink), (528, "dark", ink, "#F2F2F2")):
        body.extend((rect(x, 76, 480, 186, surface, 12),
                     label(f"{theme.capitalize()} lockup / SVG", 15, x + 24, 104, text_color),
                     vector(logos[theme], x + 24, 129, logo_width, logo_width, 98)))

    body.extend((rect(32, 278, 976, 340, white, 12), label("Graph mark", 18, 56, 307),
                 label("Favicon", 18, 552, 307), rect(528, 302, 1, 284, "#E5E5E5")))
    light_accent, light_muted, _ = THEMES["light"]
    for x, art in ((56, mark(light_accent, light_muted, 14.5)), (552, badge)):
        canvas = 127 if x == 56 else 100
        for offset, size in ((0, 256), (288, 32), (352, 16)):
            if x == 552 and size != 256:
                body.append(png(PUBLIC / f"favicon-{size}.png", x + offset, 326 + (256 - size) // 2, size, size))
            else:
                body.append(vector(art, x + offset, 326 + (256 - size) // 2, size, canvas, canvas))
            body.append(label(f"{size} px", 13, x + offset, 595))

    body.extend((label("Exports", 18, 32, 652),
                 label(f"Lockups: SVG / PNG at {logo_width} × 98 and {logo_width * 2} × 196", 15, 32, 685),
                 label("Favicons: SVG / PNG at 16, 32, and 180 px, plus a multi-size ICO", 15, 32, 713),
                 png(PUBLIC / "apple-touch-icon.png", 936, 649, 64, 64)))
    (BRAND / "preview.svg").write_text(svg(1040, 748, "\n".join(body)), encoding="utf-8")
    rasterize(BRAND / "preview.svg", BRAND / "preview.png", 1040, 748)


def preview_matrix():
    assets = [(f"graphn-logo-{theme}{suffix}", theme) for theme in THEMES
              for suffix in (".svg", ".png", "@2x.png")]
    assets += [("graphn-mark.svg", "light"), ("graphn-mark-dark.svg", "dark"),
               ("../favicon.svg", "light"), ("../favicon-16.png", "light"),
               ("../favicon-32.png", "light"), ("../favicon.ico", "light"),
               ("../apple-touch-icon.png", "light"),
               ("preview.svg", "light"), ("preview.png", "light")]
    rows = []
    for source, theme in assets:
        name = Path(source).name
        cells = "".join(f'<td class="{theme}"><img src="{source}" width="{size}" alt="{name}"></td>'
                        for size in (16, 32, 256))
        rows.append(f'<tr><th scope="row"><a href="{source}">{name}</a></th>{cells}</tr>')
    (BRAND / "index.html").write_text(f'''<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>graphn brand assets</title>
<style>
  body {{ margin: 0; color: #171717; background: #F5F5F5; font: 16px/1.5 system-ui, sans-serif; }}
  main {{ max-width: 880px; margin: auto; padding: 24px; }}
  h1 {{ font-size: 1.75rem; margin: 0; }}
  p {{ margin: 0.5rem 0 1.5rem; }}
  .sheet {{ width: 100%; height: auto; border: 1px solid #D4D4D4; box-sizing: border-box; }}
  .matrix {{ overflow-x: auto; }}
  table {{ width: 100%; border-collapse: collapse; background: #FFF; }}
  caption {{ text-align: left; font-weight: 600; padding: 1rem 0; }}
  th, td {{ padding: 0.5rem; border: 1px solid #D4D4D4; }}
  th:first-child {{ text-align: left; }}
  a {{ color: #036387; }}
  td img {{ display: block; margin: auto; }}
  td.light {{ background: #FFF; }}
  td.dark {{ background: #171717; }}
</style>
<main>
  <h1>graphn brand assets</h1>
  <p>Light and dark lockups, graph marks, and favicon exports.</p>
  <a href="preview.svg"><img class="sheet" src="preview.png" width="1040" height="748" alt="Open the SVG preview sheet"></a>
  <div class="matrix" tabindex="0" role="region" aria-label="Asset size comparison">
    <table>
      <caption>Asset size comparison (display width)</caption>
      <thead><tr><th scope="col">Asset</th><th scope="col">16 px</th><th scope="col">32 px</th><th scope="col">256 px</th></tr></thead>
      <tbody>
{chr(10).join(rows)}
      </tbody>
    </table>
  </div>
</main>
</html>
''', encoding="utf-8")


def main():
    BRAND.mkdir(parents=True, exist_ok=True)
    outlines = Outlines()
    _, ink_width = outlines.path("graphn", 70, WORDMARK_LEFT, 49)
    ink_pixels = math.ceil(ink_width)
    path, _ = outlines.path("graphn", 70 * ink_pixels / ink_width, WORDMARK_LEFT, 49)
    width = WORDMARK_LEFT + ink_pixels + 8
    logos = {}
    for theme, (accent, muted, wordmark) in THEMES.items():
        logo = BRAND / f"graphn-logo-{theme}.svg"
        logos[theme] = f'{mark(accent, muted)}\n<path fill="{wordmark}" d="{path}" class="brand-wordmark"/>'
        logo.write_text(svg(width, 98, logos[theme]), encoding="utf-8")
        rasterize(logo, logo.with_suffix(".png"), width, 98)
        rasterize(logo, logo.with_name(f"{logo.stem}@2x.png"), width * 2, 196)
        name = "graphn-mark.svg" if theme == "light" else "graphn-mark-dark.svg"
        (BRAND / name).write_text(svg(127, 127, mark(accent, muted, 14.5)), encoding="utf-8")

    (BRAND / "graphn-intro.svg").write_text(svg(width, 98, f'{INTRO_MOTION}\n{logos["dark"]}'), encoding="utf-8")

    badge = favicon()
    icon = PUBLIC / "favicon.svg"
    icon.write_text(svg(100, 100, badge), encoding="utf-8")
    for name, size in (("favicon-16", 16), ("favicon-32", 32), ("apple-touch-icon", 180)):
        rasterize(icon, PUBLIC / f"{name}.png", size, size)
    write_ico(icon, PUBLIC / "favicon.ico")

    preview_sheet(outlines, logos, width, badge)
    preview_matrix()


if __name__ == "__main__":
    main()
