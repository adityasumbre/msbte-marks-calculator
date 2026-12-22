# -*- coding: utf-8 -*-
import sys, os, glob, json, re
sys.path.insert(0, 'research')
from parse_k import parse

issues = []
summary = []
for scheme in ['k', 'f']:
    for path in sorted(glob.glob(f'research/raw/{scheme}/*.html')):
        code = os.path.basename(path)[:-5]
        res = parse(path)
        if not res:
            issues.append(f'{scheme}/{code}: NO TABLES')
        for label, subs in res:
            if not subs:
                issues.append(f'{scheme}/{code}/{label}: 0 subjects')
                continue
            groups = {}
            comp_total = 0
            comp_credits = 0
            for x in subs:
                # component sum check
                cmax = [(k, x[k]) for k in ('faThMax', 'saThMax', 'faPrMax', 'saPrMax', 'slaMax') if x[k] is not None]
                s = sum(v for _, v in cmax)
                if x['totalMarks'] is None or abs(s - x['totalMarks']) > 0.01:
                    issues.append(f"{scheme}/{code}/{label}/{x['code']}: comp sum {s} != total {x['totalMarks']} comps={cmax}")
                th = sum(v for k, v in (('fa', x['faThMax']), ('sa', x['saThMax'])) if v is not None)
                if x['thTotal'] is not None and abs(th - x['thTotal']) > 0.01:
                    issues.append(f"{scheme}/{code}/{label}/{x['code']}: theory sum {th} != thTotal {x['thTotal']}")
                if x['totalMarks'] is None:
                    issues.append(f"{scheme}/{code}/{label}/{x['code']}: missing total marks")
                if x['credits'] is None:
                    issues.append(f"{scheme}/{code}/{label}/{x['code']}: missing credits")
                if x['group'] == 'compulsory':
                    comp_total += x['totalMarks'] or 0
                    comp_credits += x['credits'] or 0
                else:
                    groups.setdefault(x['groupLabel'], []).append(x)
            for g, opts in groups.items():
                totals = set(o['totalMarks'] for o in opts)
                credits = set(o['credits'] for o in opts)
                if len(totals) > 1:
                    issues.append(f'{scheme}/{code}/{label}: elective group {g!r} options differ in total {totals} {[o["code"] for o in opts]}')
                if len(credits) > 1:
                    issues.append(f'{scheme}/{code}/{label}: elective group {g!r} options differ in credits {credits}')
                comp_total += opts[0]['totalMarks'] or 0
                comp_credits += opts[0]['credits'] or 0
            summary.append((scheme, code, label, len(subs), len(groups), comp_total, comp_credits))

print('TABLES', len(summary), 'ISSUES', len(issues))
for i in issues[:100]:
    print(' !', i)
print('\nK totals distribution:')
from collections import Counter
c = Counter((s[5], s[6]) for s in summary if s[0] == 'k')
for k, v in c.most_common(): print(' ', k, v)
print('\nF totals distribution:')
c = Counter((s[5], s[6]) for s in summary if s[0] == 'f')
for k, v in c.most_common(): print(' ', k, v)
