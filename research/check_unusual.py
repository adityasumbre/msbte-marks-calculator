import sys,glob,os,json
sys.path.insert(0,'research')
from parse_k import parse
from audit_schemes import summary
for scheme,code,label,n,ng,tot,cred in summary:
    if scheme=='k' and (tot not in (850,900,800,500,950,875,1100,925,1500,1350,1400,825,750) or cred not in (20,26,40) or n<5):
        print(scheme,code,label,'subjects',n,'groups',ng,'total',tot,'credits',cred)
print('--- YEAR labels ---')
for s in summary:
    if 'YEAR' in s[2]: print(s)
