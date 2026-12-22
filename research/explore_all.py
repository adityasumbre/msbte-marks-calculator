from bs4 import BeautifulSoup
import glob,os,re
for scheme in ['k','f']:
    print('\n====',scheme.upper())
    for path in sorted(glob.glob(f'research/raw/{scheme}/*.html')):
        code=os.path.basename(path)[:-5]
        s=BeautifulSoup(open(path,encoding='utf-8',errors='ignore').read(),'html.parser')
        heads=[]
        for t in s.find_all('table'):
            txt=' '.join(t.find_all('tr')[0].get_text(' ',strip=True).split()) if t.find_all('tr') else ''
            m=re.search(r'SEMESTER\s*:\s*(\w+)',txt,re.I)
            if m: heads.append(m.group(1)[:3].title()+f'({len(t.find_all("tr"))})')
            elif txt: heads.append('OTHER:'+txt[:24]+f'({len(t.find_all("tr"))})')
        print(code, ' '.join(heads))
