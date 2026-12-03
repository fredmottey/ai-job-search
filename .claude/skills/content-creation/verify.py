#!/usr/bin/env python3
"""Verify a content file before it is shown to the user.

Usage:
  verify.py FILE [--out DIR] [--no-click]

HTML files are rendered in Chrome (via Playwright) at desktop (1280) and phone (390) widths.
The script saves screenshots, clicks every button, tab, toggle and summary (screenshotting each
state), and flags: em or en dashes, console and page errors, broken in-page anchors, duplicate
ids, broken images, horizontal overflow on phone, grid rows with missing tiles, and clicks that
changed nothing. Other text files get the dash check only.

Exit code 0 when nothing is flagged, 1 otherwise.
"""
import argparse
import hashlib
import pathlib
import sys
import tempfile
import time

DASHES = {chr(0x2014): "em dash", chr(0x2013): "en dash"}
CONTROLS = ("button, [role=tab], [role=button], summary, "
            "input[type=radio], input[type=checkbox], label[for]")
MAX_CLICKS = 40

findings = []


def flag(msg):
    findings.append(msg)
    print(f"FAIL  {msg}")


def info(msg):
    print(f"INFO  {msg}")


def dash_check_text(text, where):
    for lineno, line in enumerate(text.splitlines(), 1):
        for ch, name in DASHES.items():
            if ch in line:
                flag(f"{name} in {where} line {lineno}: {line.strip()[:100]}")


def shoot_chunks(page, out, prefix, chunk):
    height = page.evaluate("document.documentElement.scrollHeight")
    width = page.viewport_size["width"]
    paths = []
    y, n = 0, 1
    while y < height:
        h = min(chunk, height - y)
        p = out / f"{prefix}-{n:02d}.png"
        page.screenshot(path=str(p), full_page=True,
                        clip={"x": 0, "y": y, "width": width, "height": h})
        paths.append(p)
        y += chunk
        n += 1
    return paths


GRID_JS = """
() => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const d = getComputedStyle(el).display;
    if (d !== 'grid' && d !== 'inline-grid') continue;
    const kids = [...el.children].filter(k => {
      const s = getComputedStyle(k);
      return s.display !== 'none' && s.visibility !== 'hidden' && k.offsetWidth > 0 &&
             s.position !== 'absolute' && s.position !== 'fixed';
    });
    if (kids.length < 3) continue;
    const rows = new Map();
    for (const k of kids) {
      const top = Math.round(k.getBoundingClientRect().top);
      rows.set(top, (rows.get(top) || 0) + 1);
    }
    const counts = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
    if (counts.length < 2) continue;
    const full = Math.max(...counts);
    const last = counts[counts.length - 1];
    // Spanning tiles make counts uneven on purpose; only flag a short last row.
    if (last < full && counts.slice(0, -1).every(c => c === full)) {
      const name = el.id ? '#' + el.id : el.tagName.toLowerCase() +
        (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : '');
      out.push(`${name}: last row has ${last} of ${full} tiles (${kids.length} tiles)`);
    }
  }
  return out;
}
"""

STATIC_JS = """
() => {
  const r = {};
  const ids = {};
  for (const el of document.querySelectorAll('[id]')) ids[el.id] = (ids[el.id] || 0) + 1;
  r.dupIds = Object.entries(ids).filter(([k, v]) => v > 1).map(([k, v]) => `${k} (x${v})`);
  r.badAnchors = [...document.querySelectorAll('a[href^="#"]')]
    .map(a => a.getAttribute('href'))
    .filter(h => h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1))));
  r.badImages = [...document.querySelectorAll('img')]
    .filter(i => i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src'));
  r.links = [...new Set([...document.querySelectorAll('a[href]')]
    .map(a => a.getAttribute('href')).filter(h => !h.startsWith('#')))];
  const meta = [...document.querySelectorAll('meta[name=description], meta[property^="og:"]')]
    .map(m => m.getAttribute('content') || '');
  const alts = [...document.querySelectorAll('[alt], [title], [aria-label]')]
    .map(e => [e.getAttribute('alt'), e.getAttribute('title'), e.getAttribute('aria-label')].filter(Boolean).join(' '));
  r.text = [document.title, document.body.innerText, ...meta, ...alts].join('\\n');
  return r;
}
"""

OVERFLOW_JS = """
() => {
  const vw = document.documentElement.clientWidth;
  const sw = document.documentElement.scrollWidth;
  const wide = [];
  if (sw > vw + 1) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && r.width > 0) {
        wide.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
          (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/)[0] : '') +
          ` right=${Math.round(r.right)}`);
        if (wide.length >= 5) break;
      }
    }
  }
  const boxes = [...document.querySelectorAll('body *')]
    .filter(e => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2)
    .map(e => {
      const ox = getComputedStyle(e).overflowX;
      const cls = typeof e.className === 'string' ? e.className : (e.className.baseVal || '');
      const name = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (cls ? '.' + cls.trim().split(/\\s+/)[0] : '');
      return {name, ox, sw: e.scrollWidth, cw: e.clientWidth};
    })
    .filter(b => b.ox !== 'visible');
  return {vw, sw, wide, boxes};
}
"""

CONTROL_LIST_JS = f"""
() => [...document.querySelectorAll({CONTROLS!r})].map((el, i) => {{
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  const visible = r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  const label = (el.getAttribute('aria-label') || el.innerText || el.value || el.id || el.tagName)
    .trim().replace(/\\s+/g, ' ').slice(0, 40);
  return {{i, visible, label, tag: el.tagName.toLowerCase()}};
}})
"""


def state_hash(page):
    html = page.evaluate("document.body.innerHTML")
    # include form state, which innerHTML does not reflect
    form = page.evaluate("[...document.querySelectorAll('input,select,details')]"
                         ".map(e => e.checked + ':' + e.value + ':' + e.open).join('|')")
    return hashlib.sha1((html + form).encode()).hexdigest()


def changes_after_neighbour(page, controls, k):
    """A control that is already selected (a default tab) changes nothing on first click.
    Click a neighbouring control, then this one again, and report whether that changed the page."""
    if len(controls) < 2:
        return False
    other = controls[k + 1] if k + 1 < len(controls) else controls[k - 1]
    try:
        page.locator(CONTROLS).nth(other["i"]).click(timeout=3000)
        time.sleep(0.3)
        before = state_hash(page)
        page.locator(CONTROLS).nth(controls[k]["i"]).click(timeout=3000)
        time.sleep(0.3)
    except Exception:
        return False
    return state_hash(page) != before


def settle(page):
    try:
        page.wait_for_load_state("networkidle", timeout=8000)
    except Exception:
        pass
    page.evaluate("document.fonts ? document.fonts.ready.then(() => true) : true")
    time.sleep(0.3)


def verify_html(path, out, do_click):
    from playwright.sync_api import sync_playwright

    url = path.resolve().as_uri()
    errors = []
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="chrome")
        except Exception:
            browser = p.chromium.launch()

        # Desktop pass
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        settle(page)

        s = page.evaluate(STATIC_JS)
        dash_check_text(s["text"], "rendered text")
        for d in s["dupIds"]:
            flag(f"duplicate id {d}")
        for a in s["badAnchors"]:
            flag(f"in-page link {a} has no matching id")
        for img in s["badImages"]:
            flag(f"image failed to load: {img}")
        for g in page.evaluate(GRID_JS):
            flag(f"grid gap at desktop width: {g}")
        shots = shoot_chunks(page, out, "desktop", 1400)

        # Phone pass
        phone = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        phone.on("console", lambda m: m.type == "error" and errors.append(m.text))
        phone.on("pageerror", lambda e: errors.append(str(e)))
        phone.goto(url)
        settle(phone)
        o = phone.evaluate(OVERFLOW_JS)
        if o["sw"] > o["vw"] + 1:
            flag(f"phone overflow: page is {o['sw']}px wide in a {o['vw']}px viewport; "
                 f"widest: {', '.join(o['wide'])}")
        seen = set()
        for bx in o["boxes"]:
            key = (bx["name"], bx["ox"])
            if key in seen:
                continue
            seen.add(key)
            if bx["ox"] in ("hidden", "clip"):
                flag(f"phone clipping: {bx['name']} hides {bx['sw'] - bx['cw']}px of its content")
            else:
                info(f"phone: {bx['name']} scrolls sideways ({bx['sw']}px in {bx['cw']}px); "
                     f"screenshots show only its left edge")
        for g in phone.evaluate(GRID_JS):
            flag(f"grid gap at phone width: {g}")
        shots += shoot_chunks(phone, out, "phone", 1800)
        phone.close()

        # Click pass: reload before each click so every state starts from the initial page.
        clicks = []
        if do_click:
            controls = [c for c in page.evaluate(CONTROL_LIST_JS) if c["visible"]]
            if len(controls) > MAX_CLICKS:
                info(f"{len(controls)} controls; clicking the first {MAX_CLICKS}")
            for n, c in enumerate(controls[:MAX_CLICKS], 1):
                page.goto(url)
                settle(page)
                el = page.locator(CONTROLS).nth(c["i"])
                before = state_hash(page)
                try:
                    el.scroll_into_view_if_needed(timeout=3000)
                    el.click(timeout=3000)
                except Exception as e:
                    flag(f"click {n} '{c['label']}' failed: {str(e).splitlines()[0]}")
                    continue
                time.sleep(0.4)
                if page.url.split("#")[0] != url:
                    info(f"click {n} '{c['label']}' navigated to {page.url}")
                    continue
                if state_hash(page) == before and not changes_after_neighbour(page, controls, n - 1):
                    flag(f"click {n} '{c['label']}' ({c['tag']}) changed nothing on the page")
                page.evaluate("window.scrollBy(0, -120)")
                shot = out / f"click-{n:02d}.png"
                page.screenshot(path=str(shot))
                clicks.append((shot, c["label"]))
        browser.close()

    for e in dict.fromkeys(errors):
        flag(f"console error: {e[:160]}")
    for link in s["links"]:
        info(f"link: {link}")
    print()
    print("Screenshots (open every one):")
    for p_ in shots:
        print(f"  {p_}")
    for p_, label in clicks:
        print(f"  {p_}  (after clicking '{label}')")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--out")
    ap.add_argument("--no-click", action="store_true")
    a = ap.parse_args()

    path = pathlib.Path(a.file)
    if not path.is_file():
        sys.exit(f"not a file: {path}")
    out = pathlib.Path(a.out) if a.out else pathlib.Path(tempfile.mkdtemp(prefix=f"verify-{path.stem}-"))
    out.mkdir(parents=True, exist_ok=True)

    print(f"Verifying {path.resolve()}")
    dash_check_text(path.read_text(encoding="utf-8", errors="replace"), "source")
    if path.suffix.lower() in (".html", ".htm"):
        verify_html(path, out, not a.no_click)

    print()
    print(f"{len(findings)} finding(s)" if findings else "No findings")
    sys.exit(1 if findings else 0)


if __name__ == "__main__":
    main()
