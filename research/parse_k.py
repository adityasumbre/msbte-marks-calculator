# -*- coding: utf-8 -*-
"""Parser for official MSBTE K/F scheme HTML tables (services.msbte.edu.in)."""
from bs4 import BeautifulSoup
import re, json, sys, os, glob

METRICS = ['iks', 'cl', 'tl', 'll', 'sl', 'notional', 'credits', 'paperDuration',
           'faThMax', 'saThMax', 'thTotal', 'thMin', 'faPrMax', 'faPrMin',
           'saPrMax', 'saPrMin', 'slaMax', 'slaMin', 'totalMarks']


WIDTH = 26


def num(v):
    """Parse a metric cell. Multi-line cells (e.g. Physics/Chemistry 25 each) are summed."""
    if v is None:
        return None
    s = v.strip()
    if s in ('', '-', '--', '\u2013', '\u2014'):
        return None
    vals = re.findall(r'\d+(?:\.\d+)?', s)
    return float(sum(float(x) for x in vals)) if vals else None


def parse_table(t):
    rows = t.find_all('tr')
    grid = []
    spans = {}
    for tr in rows:
        cells = tr.find_all(['td', 'th'], recursive=False)
        row = [None] * WIDTH
        for c, (rem, text) in list(spans.items()):
            if c < WIDTH:
                row[c] = text
            spans[c] = (rem - 1, text)
            if rem - 1 <= 0:
                del spans[c]
        ci = 0
        for c in cells:
            while ci < WIDTH and row[ci] is not None:
                ci += 1
            cs = int(c.get('colspan', 1) or 1)
            rs = int(c.get('rowspan', 1) or 1)
            txt = ' '.join(c.get_text(' ', strip=True).split())
            for k in range(cs):
                if ci + k < WIDTH:
                    row[ci + k] = txt
            if rs > 1:
                for k in range(cs):
                    if ci + k < WIDTH:
                        spans[ci + k] = (rs - 1, txt)
            ci += cs
        grid.append(row)
    return grid


def parse(path):
    s = BeautifulSoup(open(path, encoding='utf-8', errors='ignore').read(), 'html.parser')
    out = []
    for t in s.find_all('table'):
        grid = parse_table(t)
        if not grid:
            continue
        head = ' '.join(x or '' for x in grid[0])
        m = re.search(r'(SEMESTER|YEAR)\s*:\s*(\w+)', head, re.I)
        if not m:
            continue
        label = m.group(1).upper() + ':' + m.group(2).upper()
        table_text = ' '.join(t.get_text(' ', strip=True).split())
        offset = 7 if 'Diploma Awarding' in table_text else 6
        current = {'kind': 'compulsory', 'label': None}
        subjects = []
        for row in grid[1:]:
            if not row or all(x is None for x in row):
                continue
            c0 = (row[0] or '').strip()
            c1 = (row[1] or '').strip()
            c5 = (row[5] or '').strip()
            # Category header rows: one label spanning the whole grid (may appear in any column)
            nonempty = [x for x in row if x not in (None, '')]
            if nonempty and len(set(nonempty)) == 1 and not re.match(r'^\d{6}$', c5):
                # fall through to category handling regardless of offset
                txt = nonempty[0]
                low = txt.lower()
                if 'compulsory' in low and not any(w in low for w in ('any', ' one', ' two', ' three')):
                    current = {'kind': 'compulsory', 'label': None}
                elif any(w in low for w in ('any', 'elective', 'general', 'other', 'compulsory')):
                    current = {'kind': 'elective', 'label': txt}
                continue
            if not c5 or not re.match(r'^\d{6}$', c5):
                continue
            subj = {'code': c5, 'title': c1, 'abbr': (row[3] or '').strip(),
                    'type': (row[4] or '').strip(), 'group': current['kind'],
                    'groupLabel': current.get('label'), 'cont': not bool(c0)}
            for i, k in enumerate(METRICS):
                subj[k] = num(row[offset + i])
            subj['raw'] = row[offset:]
            subjects.append(subj)
        out.append((label, subjects))
    return out


if __name__ == '__main__':
    code = sys.argv[1] if len(sys.argv) > 1 else 'CO'
    scheme = sys.argv[2] if len(sys.argv) > 2 else 'k'
    res = parse(f'research/raw/{scheme}/{code}.html')
    for label, subs in res:
        print('\n==', label, 'subjects', len(subs))
        totmax = 0
        totcred = 0
        for x in subs:
            comps = {k[2:]: v for k, v in x.items()
                     if k in ('faThMax', 'saThMax', 'faPrMax', 'saPrMax', 'slaMax') and v is not None}
            print(f" {x['code']} {x['abbr']:5} {x['group'][:4]} {x['title'][:45]:45} cr={x['credits']} comps={comps} thMin={x['thMin']} faPrMin={x['faPrMin']} saPrMin={x['saPrMin']} slaMin={x['slaMin']} total={x['totalMarks']}")
        groups = {}
        for x in subs:
            if x['group'] == 'compulsory':
                totmax += x['totalMarks'] or 0
                totcred += x['credits'] or 0
            else:
                groups.setdefault(x['groupLabel'], []).append(x)
        for g, opts in groups.items():
            print('  ELECTIVE GROUP:', g, 'options', len(opts), 'marks', [o['totalMarks'] for o in opts])
            totmax += opts[0]['totalMarks'] or 0
            totcred += opts[0]['credits'] or 0
        print('  CALC TOTAL:', totmax, 'credits', totcred)
