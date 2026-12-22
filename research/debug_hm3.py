from bs4 import BeautifulSoup
for code,ti in [('HM',6)]:
    s=BeautifulSoup(open(f'research/raw/k/{code}.html',encoding='utf-8',errors='ignore').read(),'html.parser')
    t=s.find_all('table')[ti]
    for tr in t.find_all('tr'):
        cells=[' '.join(c.get_text(' ',strip=True).split()) for c in tr.find_all('td')]
        if not cells: continue
        print(len(cells),' | '.join(cells)[:220])
