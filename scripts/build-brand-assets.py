#!/usr/bin/env python3
"""Build the graphn SVG, PNG, and preview assets. See brand-source/README.md."""

import base64
import io
import math
import subprocess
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
ACCENT = "#4F46E5"
THEMES = {"light": ("#9CA3AF", "#111827"), "dark": ("#6B7280", "#F9FAFB")}
HIGHLIGHTED = ((16, 64), (51, 39), (86, 54), (111, 19))
SECONDARY = ((36, 14), (61, 84))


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
            'stroke-linecap="round" stroke-linejoin="round"/>')


def circles(points, color, radius):
    return "\n".join(f'<circle cx="{number(x)}" cy="{number(y)}" r="{radius}" fill="{color}"/>'
                     for x, y in points)


def mark(muted, y_offset: float = 0):
    def shift(points):
        return [(x, y + y_offset) for x, y in points]

    a, b, c, _ = high = shift(HIGHLIGHTED)
    e, f = off = shift(SECONDARY)
    return "\n".join((polyline((a, e, b, f, c), muted, 2), circles(off, muted, 6),
                      polyline(high, ACCENT, 4), circles(high, ACCENT, 8)))


def favicon():
    scale = 0.74
    points = [(50 + (x - 63.5) * scale, 50 + (y - 41.5) * scale) for x, y in HIGHLIGHTED]
    return "\n".join((rect(0, 0, 100, 100, ACCENT, 22), polyline(points, "#FFFFFF", 6),
                      circles(points, "#FFFFFF", 8 * scale)))


def rasterize(source, destination, width, height):
    subprocess.run(["rsvg-convert", "--width", str(width), "--height", str(height),
                    "--output", str(destination), str(source)], check=True)


def rect(x, y, width, height, color, radius=0):
    return f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="{radius}" fill="{color}"/>'


def preview_sheet(outlines, logos, logo_width, badge):
    def label(text, size, x, y, color="#111827"):
        path, _ = outlines.path(text, size, x, y)
        return f'<path d="{path}" fill="{color}"/>'

    def vector(body, x, y, size, width, height):
        return f'<svg x="{x}" y="{y}" width="{size}" height="{size * height / width}" viewBox="0 0 {width} {height}">\n{body}\n</svg>'

    def png(file, x, y, width, height):
        data = base64.b64encode(file.read_bytes()).decode("ascii")
        return f'<image x="{x}" y="{y}" width="{width}" height="{height}" href="data:image/png;base64,{data}"/>'

    white, ink = "#FFFFFF", "#111827"
    body = [rect(0, 0, 1040, 748, "#F3F4F6"), label("graphn brand assets", 27, 32, 38)]
    for x, theme, surface, text_color in ((32, "light", white, ink), (528, "dark", ink, "#F9FAFB")):
        body.extend((rect(x, 76, 480, 186, surface, 12),
                     label(f"{theme.capitalize()} lockup / SVG", 15, x + 24, 104, text_color),
                     vector(logos[theme], x + 24, 129, logo_width, logo_width, 98)))

    body.extend((rect(32, 278, 976, 340, white, 12), label("Graph mark", 18, 56, 307),
                 label("Favicon", 18, 552, 307), rect(528, 302, 1, 284, "#E5E7EB")))
    for x, art in ((56, mark(THEMES["light"][0], 14.5)), (552, badge)):
        canvas = 127 if x == 56 else 100
        for offset, size in ((0, 256), (288, 32), (352, 16)):
            if x == 552 and size != 256:
                body.append(png(PUBLIC / f"favicon-{size}.png", x + offset, 326 + (256 - size) // 2, size, size))
            else:
                body.append(vector(art, x + offset, 326 + (256 - size) // 2, size, canvas, canvas))
            body.append(label(f"{size} px", 13, x + offset, 595))

    body.extend((label("Exports", 18, 32, 652),
                 label(f"Lockups: SVG / PNG at {logo_width} × 98 and {logo_width * 2} × 196", 15, 32, 685),
                 label("Favicons: SVG / PNG at 16, 32, and 180 px", 15, 32, 713),
                 png(PUBLIC / "apple-touch-icon.png", 936, 649, 64, 64)))
    (BRAND / "preview.svg").write_text(svg(1040, 748, "\n".join(body)), encoding="utf-8")
    rasterize(BRAND / "preview.svg", BRAND / "preview.png", 1040, 748)


def preview_matrix():
    assets = [(f"graphn-logo-{theme}{suffix}", theme) for theme in THEMES
              for suffix in (".svg", ".png", "@2x.png")]
    assets += [("graphn-mark.svg", "light"), ("graphn-mark-dark.svg", "dark"),
               ("../favicon.svg", "light"), ("../favicon-16.png", "light"),
               ("../favicon-32.png", "light"), ("../apple-touch-icon.png", "light"),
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
  body {{ margin: 0; color: #111827; background: #F3F4F6; font: 16px/1.5 system-ui, sans-serif; }}
  main {{ max-width: 880px; margin: auto; padding: 24px; }}
  h1 {{ font-size: 1.75rem; margin: 0; }}
  p {{ margin: 0.5rem 0 1.5rem; }}
  .sheet {{ width: 100%; height: auto; border: 1px solid #D1D5DB; box-sizing: border-box; }}
  .matrix {{ overflow-x: auto; }}
  table {{ width: 100%; border-collapse: collapse; background: #FFF; }}
  caption {{ text-align: left; font-weight: 600; padding: 1rem 0; }}
  th, td {{ padding: 0.5rem; border: 1px solid #D1D5DB; }}
  th:first-child {{ text-align: left; }}
  a {{ color: #3730A3; }}
  td img {{ display: block; margin: auto; }}
  td.light {{ background: #FFF; }}
  td.dark {{ background: #111827; }}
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
    _, ink_width = outlines.path("graphn", 70, 135, 49)
    ink_pixels = math.ceil(ink_width)
    path, _ = outlines.path("graphn", 70 * ink_pixels / ink_width, 135, 49)
    width = 135 + ink_pixels + 8
    logos = {}
    for theme, (muted, wordmark) in THEMES.items():
        logo = BRAND / f"graphn-logo-{theme}.svg"
        logos[theme] = f'{mark(muted)}\n<path fill="{wordmark}" d="{path}"/>'
        logo.write_text(svg(width, 98, logos[theme]), encoding="utf-8")
        rasterize(logo, logo.with_suffix(".png"), width, 98)
        rasterize(logo, logo.with_name(f"{logo.stem}@2x.png"), width * 2, 196)
        name = "graphn-mark.svg" if theme == "light" else "graphn-mark-dark.svg"
        (BRAND / name).write_text(svg(127, 127, mark(muted, 14.5)), encoding="utf-8")

    badge = favicon()
    icon = PUBLIC / "favicon.svg"
    icon.write_text(svg(100, 100, badge), encoding="utf-8")
    for name, size in (("favicon-16", 16), ("favicon-32", 32), ("apple-touch-icon", 180)):
        rasterize(icon, PUBLIC / f"{name}.png", size, size)

    preview_sheet(outlines, logos, width, badge)
    preview_matrix()


if __name__ == "__main__":
    main()
