import sys; sys.path.insert(0,'research')
from parse_k import parse, parse_table
from bs4 import BeautifulSoup
for scheme,code,ti in [('k','AT',3),('f','PCO',4)]:
    s=BeautifulSoup(open(f'research/raw/{scheme}/{code}.html',encoding='utf-8',errors='ignore').read(),'html.parser')
    g=parse_table(s.find_all('table')[ti])
    print('\n',scheme,code,'table',ti)
    for row in g[-5:]:
        print([ (j,v) for j,v in enumerate(row) if v is not None])
