# -*- coding: utf-8 -*-
import sys, glob, os, re
sys.path.insert(0, 'research')
from bs4 import BeautifulSoup
from parse_k import parse_table, METRICS, num

issues = []
matched = 0
total_tables = 0
for scheme in ['k', 'f']:
    for path in sorted(glob.glob(f'research/raw/{scheme}/*.html')):
        code = os.path.basename(path)[:-5]
        s = BeautifulSoup(open(path, encoding='utf-8', errors='ignore').read(), 'html.parser')
        for ti, t in enumerate(s.find_all('table')):
            grid = parse_table(t)
            if not grid:
                continue
            head = ' '.join(x or '' for x in grid[0])
            m = re.search(r'(SEMESTER|YEAR)\s*:\s*(\w+)', head, re.I)
            if not m:
                continue
            table_text = ' '.join(t.get_text(' ', strip=True).split())
            offset = 7 if 'Diploma Awarding' in table_text else 6
            total_tables += 1
            label = m.group(1).upper() + ':' + m.group(2).upper()
            current = 'compulsory'
            subjects = []
            official = None
            for row in grid[1:]:
                if not row:
                    continue
                c0 = (row[0] or '').strip(); c5 = (row[5] or '').strip()
                nonempty = [x for x in row if x not in (None, '')]
                if c0.lower() == 'total':
                    official = {'credits': num(row[offset + 6]), 'total': num(row[offset + 18])}
                    continue
                if nonempty and len(set(nonempty)) == 1 and not re.match(r'^\d{6}$', c5):
                    txt = nonempty[0]
                    low = txt.lower()
                    if low == 'total':
                        official = {'credits': num(row[offset + 6]), 'total': num(row[offset + 18])}
                    elif 'compulsory' in low and not any(w in low for w in ('any', ' one', ' two', ' three')):
                        current = 'compulsory'
                    elif any(w in low for w in ('any', 'elective', 'general', 'other', 'compulsory')):
                        current = txt
                    continue
                if re.match(r'^\d{6}$', c5):
                    subjects.append({'group': current if c0 else ('elective' if current != 'compulsory' else 'compulsory'),
                                     'groupLabel': current if current != 'compulsory' else None,
                                     'cont': not bool(c0),
                                     'credits': num(row[offset + 6]), 'total': num(row[offset + 18]), 'code': c5})
                elif c0 and re.match(r'^\d{6}$', str(row[6] or '')) and offset == 7:
                    pass
            # Group options: continuation rows after first row of a group share group label.
            comp_marks = sum(x['total'] or 0 for x in subjects if x['group'] == 'compulsory')
            comp_cred = sum(x['credits'] or 0 for x in subjects if x['group'] == 'compulsory')
            groups = {}
            for x in subjects:
                if x['group'] != 'compulsory':
                    groups.setdefault(x['groupLabel'], []).append(x)
            calc_marks = comp_marks; calc_cred = comp_cred
            for g, opts in groups.items():
                calc_marks += opts[0]['total'] or 0
                calc_cred += opts[0]['credits'] or 0
            if official is None:
                issues.append(f'{scheme}/{code}/{label}: NO OFFICIAL TOTAL ROW')
            elif official['total'] is None:
                issues.append(f'{scheme}/{code}/{label}: official total blank ({official})')
            elif abs(official['total'] - calc_marks) > 0.01 or abs((official['credits'] or 0) - calc_cred) > 0.01:
                issues.append(f'{scheme}/{code}/{label}: calc {calc_marks}/{calc_cred} != official {official["total"]}/{official["credits"]} groups={ {g:[o["code"] for o in v] for g,v in groups.items()} }')
            else:
                matched += 1
print('TABLES', total_tables, 'MATCHED', matched, 'ISSUES', len(issues))
for i in issues[:80]:
    print(' !', i)
