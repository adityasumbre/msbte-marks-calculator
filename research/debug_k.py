import sys; sys.path.insert(0,'research')
from parse_k import parse_table
from bs4 import BeautifulSoup
s=BeautifulSoup(open('research/raw/k/CO.html',encoding='utf-8',errors='ignore').read(),'html.parser')
t=s.find_all('table')[6]
g=parse_table(t)
for i,row in enumerate(g[6:17]):
    print(i+6,[ (j,(v or '')[:22]) for j,v in enumerate(row) if v is not None][:14])
