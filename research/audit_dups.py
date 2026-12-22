import sys,glob,os
sys.path.insert(0,'research')
from parse_k import parse
from collections import Counter
dups=[]
for scheme in ['k','f']:
    for path in sorted(glob.glob(f'research/raw/{scheme}/*.html')):
        code=os.path.basename(path)[:-5]
        for label,subs in parse(path):
            if not label.startswith('SEMESTER'): continue
            c=Counter(x['code'] for x in subs)
            d=[k for k,v in c.items() if v>1]
            if d: dups.append((scheme,code,label,d))
print('duplicate code tables:',len(dups))
for d in dups[:20]: print(d)
# empty rules audit
n=0; no_rules=[]
for scheme in ['k','f']:
    for path in sorted(glob.glob(f'research/raw/{scheme}/*.html')):
        code=os.path.basename(path)[:-5]
        for label,subs in parse(path):
            if not label.startswith('SEMESTER'): continue
            for x in subs:
                n+=1
                rules=(x['thMin'] is not None)+sum(v is not None for v in [x['faPrMin'],x['saPrMin'],x['slaMin']])
                if rules==0: no_rules.append((scheme,code,label,x['code'],x['title']))
print('subjects total',n,'no pass rules',len(no_rules))
for x in no_rules[:20]: print(x)
