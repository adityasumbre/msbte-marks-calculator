from bs4 import BeautifulSoup
s=BeautifulSoup(open('research/raw/k/AE.html',encoding='utf-8',errors='ignore').read(),'html.parser')
for t in s.find_all('table'):
    for tr in t.find_all('tr'):
        if '312308' in tr.get_text():
            print([ (c.get_text(' ',strip=True), c.find('a').get('onclick') if c.find('a') else '') for c in tr.find_all('td')])
