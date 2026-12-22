import sys; sys.path.insert(0,'research')
from parse_k import parse
for code,labelneedle in [('HM','FIFTH'),('HM','SIXTH'),('PO','FIFTH')]:
    for label,subs in parse(f'research/raw/k/{code}.html'):
        if labelneedle in label:
            print('\n',code,label)
            for x in subs:
                print(x['code'],x['group'],repr(x['groupLabel']),x['title'][:40],'cr',x['credits'],'total',x['totalMarks'])
