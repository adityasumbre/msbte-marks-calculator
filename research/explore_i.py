from bs4 import BeautifulSoup
import glob,os,re
for path in sorted(glob.glob('research/raw/i/*.html')):
    code=os.path.basename(path)[:-5]
    s=BeautifulSoup(open(path,encoding='utf-8',errors='ignore').read(),'html.parser')
    sem=[]; scheme_links={}
    for a in s.find_all('a',href=True):
        h=a['href']
        if 'I_Scheme_Files' in h:
            txt=' '.join(a.get_text(' ',strip=True).split())
            scheme_links[len(scheme_links)+1]=h
        # semester headers in text nodes
    txt=' '.join(s.get_text(' ',strip=True).split())
    for m in re.finditer(r'Semester\s*:\s*(\d+)',txt,re.I):
        if m.group(1) not in sem: sem.append(m.group(1))
    # subject links count
    subj=[a for a in s.find_all('a',href=True) if 'I_Scheme_Files' in a['href'] and a.get_text(strip=True).lower().startswith('download')]
    print(code,'sems',','.join(sem),'scheme_links',len(scheme_links),'subject_downloads',len(subj))
