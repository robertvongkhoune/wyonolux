"""Checks the Wyonolux article link rule: run `python3 tools/check-links.py` before publishing.

Rule: articles never link back and forth. If article A links to B (in the text, in
"Keep reading" or in the "More in ..." cards), B must not link back to A.
"""
import pathlib, re, sys

folder = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'articles'
links = {}
for page in sorted(folder.glob('*.html')):
    found = re.findall(r'href="/articles/([^"#?]+?)(?:\.html)?(?:[#?][^"]*)?"', page.read_text(encoding='utf-8'))
    links[page.stem] = set(found)

problems = []
for a, targets in links.items():
    for b in sorted(targets):
        if b not in links:
            problems.append(f'{a} links to {b}, which does not exist')
        elif a == b:
            problems.append(f'{a} links to itself')
        elif a in links[b] and a < b:
            problems.append(f'{a} and {b} link back to each other')
print('\n'.join(problems) or f'OK: {len(links)} articles, no back-and-forth links')
sys.exit(bool(problems))
