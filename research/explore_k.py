from bs4 import BeautifulSoup
h=open('research/raw/co_k.html',encoding='utf-8').read()
s=BeautifulSoup(h,'html.parser')
for ti in [4,5,6,7]:
    print('\n=== TABLE',ti)
    for r in s.find_all('table')[ti].find_all('tr')[6:]:
        cells=[]
        for c in r.find_all(['th','td']):
            txt=' '.join(c.get_text(' ',strip=True).split())
            cs=c.get('colspan'); rs=c.get('rowspan')
            tag=''
            if cs: tag+=f'[c{cs}]'
            if rs: tag+=f'[r{rs}]'
            cells.append(tag+txt)
        print(' | '.join(cells)[:700])
