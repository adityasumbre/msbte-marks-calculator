import sys,glob,os
sys.path.insert(0,'research')
from parse_k import parse
from collections import Counter
c=Counter(); rows=[]
for scheme in ['k','f']:
    for path in sorted(glob.glob(f'research/raw/{scheme}/*.html')):
        code=os.path.basename(path)[:-5]
        for label,subs in parse(path):
            groups={}
            for x in subs:
                if x['group']=='elective': groups.setdefault(x['groupLabel'],[]).append(x)
            for g,opts in groups.items():
                c[(scheme,g)]+=1
                if len(opts)<2 or ('one' not in (g or '').lower()): rows.append((scheme,code,label,g,len(opts),[o['code'] for o in opts]))
print('DISTINCT GROUP LABELS')
for k,v in c.most_common(): print(v,k)
print('\nSUSPICIOUS')
for r in rows[:40]: print(r)
