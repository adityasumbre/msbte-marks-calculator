from bs4 import BeautifulSoup
for f in ['courses_i.html','courses_j.html']:
    s=BeautifulSoup(open('research/raw/'+f,encoding='utf-8',errors='ignore').read(),'html.parser')
    print('\n==',f)
    for og in s.find_all('optgroup'):
        opts=og.find_all('option')
        print('GROUP',og.get('label'),len(opts))
        for o in opts: print('  ',o.get('value'),'|',o.get_text(' ',strip=True))
