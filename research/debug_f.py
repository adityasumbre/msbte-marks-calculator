import sys; sys.path.insert(0,'research')
from bs4 import BeautifulSoup
s=BeautifulSoup(open('research/raw/f/PCO.html',encoding='utf-8',errors='ignore').read(),'html.parser')
t=s.find_all('table')[0]
for i,tr in enumerate(t.find_all('tr')):
    txt=' '.join(tr.get_text(' ',strip=True).split())
    print(i, txt[:260])
