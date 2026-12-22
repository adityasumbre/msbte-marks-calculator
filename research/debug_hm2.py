from bs4 import BeautifulSoup
for code,ti in [('HM',6),('HM',7),('PO',6)]:
    s=BeautifulSoup(open(f'research/raw/k/{code}.html',encoding='utf-8',errors='ignore').read(),'html.parser')
    t=s.find_all('table')[ti]
    print('\n===',code,'table',ti,'rows',len(t.find_all('tr')))
    for tr in t.find_all('tr'):
        cells=[' '.join(c.get_text(' ',strip=True).split()) for c in tr.find_all('td')]
        txt=' | '.join(cells)
        if len(cells)<=4 or 'Total' in (cells[0] if cells else ''): print(txt[:260])
