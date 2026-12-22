from bs4 import BeautifulSoup
s=BeautifulSoup(open('research/raw/f/PCO.html',encoding='utf-8',errors='ignore').read(),'html.parser')
t=s.find_all('table')[4]
for tr in t.find_all('tr'):
    cells=[' '.join(c.get_text(' ',strip=True).split()) for c in tr.find_all('td')]
    if cells and (len(cells)>3): print(' | '.join(cells)[:340])
