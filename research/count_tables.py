K=329  # placeholder
import sys,glob,os,json
sys.path.insert(0,'research')
from parse_k import parse
from collections import Counter
c=Counter(); tables=[]
for scheme in ['k','f']:
    for path in sorted(glob.glob(f'research/raw/{scheme}/*.html')):
        code=os.path.basename(path)[:-5]
        for label,subs in parse(path):
            tables.append((scheme,code,label,len(subs)))
print('K tables',sum(1 for t in tables if t[0]=='k'),'F tables',sum(1 for t in tables if t[0]=='f'))
print('K sem tables',sum(1 for t in tables if t[0]=='k' and t[2].startswith('SEMESTER')))
print('K year tables',sum(1 for t in tables if t[0]=='k' and t[2].startswith('YEAR')))
print('F sem tables',sum(1 for t in tables if t[0]=='f' and t[2].startswith('SEMESTER')))
print('F year tables',sum(1 for t in tables if t[0]=='f' and t[2].startswith('YEAR')))
print('Total subjects in sem tables (incl electives)',sum(t[3] for t in tables if t[2].startswith('SEMESTER')))
