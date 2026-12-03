#!/usr/bin/env python3
"""Render a resume Markdown file to a one-page PDF.

Usage (run from the Resumes folder):
    python3 scripts/render.py versions/<name>.md
    python3 scripts/render.py versions/*.md

Writes the PDF named by `output:` in the file's
front matter (relative to the Resumes folder, so a case study uses
`../Companies/<slug>/...`). Exits with status 1 if any PDF runs past its
`max_pages:` (default 1). `class: case-study` switches to the case study
style. No Python packages needed; it uses headless Chrome,
Chromium, Edge, or Brave. Set CHROME=/path/to/browser to choose one.
The HTML is built in a temp folder and discarded; pass --html to also keep
build/<version>.html (only when the user asks for it).

Markdown format (see ../examples/sample-candidate/Resumes/versions/):
    ---                         front matter: name, tagline, contact, output
    ## Section                  section heading with a rule
    ### Left text | Right text  company line, dates right-aligned
    plain line after ###        role/title line
    #### Subsection             bold subsection heading
    - bullet                    bullet point
    plain line                  paragraph (one per line, used by Summary and Skills)
    **bold**                    inline bold
    [text](https://url)         link
    <!-- note -->              ignored, for notes to yourself
"""
import base64, html, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STYLE = ROOT / "style" / "resume.css"
BUILD = ROOT / "build"


def inline(text):
    text = html.escape(text, quote=False)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', text)
    return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)


def parse(md_text):
    md_text = re.sub(r"<!--.*?-->", "", md_text, flags=re.S)
    meta, body = {}, md_text
    m = re.match(r"^---\n(.*?)\n---\n", md_text, flags=re.S)
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
        body = md_text[m.end():]

    out, in_section, after_row = [], False, False
    depths = []  # indent of each open <ul>; deeper "- " lines nest inside the previous <li>

    def close_list():
        while depths:
            out.append("</li></ul>")
            depths.pop()

    for raw in body.splitlines():
        line = raw.strip()
        indent = len(raw) - len(raw.lstrip(" "))
        if not line:
            continue
        if line.startswith("## "):
            close_list()
            if in_section:
                out.append("</section>")
            title = line[3:].strip()
            slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
            out.append(f'<section class="sec-{slug}"><h2>{inline(title)}</h2>')
            in_section, after_row = True, False
        elif line.startswith("#### "):
            close_list()
            out.append(f'<p class="sub">{inline(line[5:].strip())}</p>')
            after_row = False
        elif line.startswith("### "):
            close_list()
            left, _, right = line[4:].partition("|")
            out.append(f'<div class="row"><span class="co">{inline(left.strip())}</span>'
                       f'<span>{inline(right.strip())}</span></div>')
            after_row = True
        elif line.startswith("- "):
            if depths and indent > depths[-1]:
                out.append("<ul>")
                depths.append(indent)
            else:
                while len(depths) > 1 and indent < depths[-1]:
                    out.append("</li></ul>")
                    depths.pop()
                if depths:
                    out.append("</li>")
                else:
                    out.append("<ul>")
                    depths.append(indent)
            out.append(f"<li>{inline(line[2:].strip())}")
            after_row = False
        else:
            close_list()
            cls = ' class="role"' if after_row else ""
            out.append(f"<p{cls}>{inline(line)}</p>")
            after_row = False
    close_list()
    if in_section:
        out.append("</section>")
    return meta, "\n".join(out)


def css_with_embedded_fonts():
    css = STYLE.read_text()

    def embed(m):
        font = STYLE.parent / m.group(1)
        data = base64.b64encode(font.read_bytes()).decode()
        return f'url("data:font/otf;base64,{data}")'

    return re.sub(r'url\("(fonts/[^"]+)"\)', embed, css)


def find_chrome():
    if os.environ.get("CHROME"):
        return os.environ["CHROME"]
    mac = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    ]
    for p in mac:
        if Path(p).exists():
            return p
    for name in ("google-chrome", "chromium", "chromium-browser", "microsoft-edge"):
        if shutil.which(name):
            return shutil.which(name)
    sys.exit("No Chrome-based browser found. Install Google Chrome or set CHROME=/path/to/browser.")


def page_count(pdf):
    return len(re.findall(rb"/Type\s*/Page(?![s\w])", pdf.read_bytes()))


def render(md_path, chrome, css, keep_html=False):
    md_path = Path(md_path)
    meta, body = parse(md_path.read_text())
    output = meta.get("output") or f"Resume_{md_path.stem}.pdf"
    max_pages = int(meta.get("max_pages", 1))
    body_class = html.escape(meta.get("class", "resume"))
    doc = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>{html.escape(meta.get('name', 'Resume'))}</title>
<style>{css}</style></head><body class="{body_class}">
<h1>{inline(meta.get('name', ''))}</h1>
<p class="tagline">{inline(meta.get('tagline', ''))}</p>
<p class="contact">{inline(meta.get('contact', ''))}</p>
{body}
</body></html>"""
    if "\N{EM DASH}" in doc:
        print(f"WARNING: {md_path} contains an em dash.")
    pdf = (ROOT / output).resolve()
    with tempfile.TemporaryDirectory() as profile:
        if keep_html:
            BUILD.mkdir(exist_ok=True)
            html_file = BUILD / f"{md_path.stem}.html"
        else:
            html_file = Path(profile) / f"{md_path.stem}.html"
        html_file.write_text(doc)
        subprocess.run([chrome, "--headless=new", "--disable-gpu", "--no-sandbox",
                        f"--user-data-dir={profile}", "--no-pdf-header-footer",
                        f"--print-to-pdf={pdf}", html_file.as_uri()],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    pages = page_count(pdf)
    ok = pages <= max_pages
    status = f"OK, {pages} of max {max_pages} pages" if ok else f"TOO LONG: {pages} pages, max {max_pages}; trim before sending"
    print(f"{md_path} -> {pdf} ({status})")
    return ok


def main():
    args = sys.argv[1:]
    keep_html = "--html" in args
    paths = [a for a in args if a != "--html"]
    if not paths:
        sys.exit(__doc__)
    chrome, css = find_chrome(), css_with_embedded_fonts()
    results = [render(p, chrome, css, keep_html) for p in paths]
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
