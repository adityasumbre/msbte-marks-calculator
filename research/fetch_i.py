import requests, os, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from bs4 import BeautifulSoup
os.makedirs('research/raw/i',exist_ok=True); os.makedirs('research/raw/j',exist_ok=True)
s=BeautifulSoup(open('research/raw/courses_i.html',encoding='utf-8',errors='ignore').read(),'html.parser')
items=[('I',o.get('value')) for o in s.find_all('option') if o.get('value')]
items += [('J','PH')]
def fetch(it):
    sch,code=it
    out=f'research/raw/{sch.lower()}/{code}.html'
    if os.path.exists(out) and os.path.getsize(out)>500: return (sch,code,'cached',os.path.getsize(out))
    url='https://econtent.msbte.edu.in/curriculum_search/ajax/get_scheme_details_i_pcode.php' if sch=='I' else 'https://econtent.msbte.edu.in/curriculum_search/ajax/get_scheme_details_j.php'
    for a in range(3):
        try:
            r=requests.post(url,data={'scheme':sch,'course_code':code},timeout=45)
            r.encoding='utf-8'
            if r.status_code==200 and len(r.text)>300:
                open(out,'w',encoding='utf-8').write(r.text); return (sch,code,r.status_code,len(r.text))
        except Exception as e: err=str(e)
        time.sleep(1+a)
    return (sch,code,'FAILED',0)
with ThreadPoolExecutor(max_workers=5) as ex:
    for fu in as_completed([ex.submit(fetch,x) for x in items]): print(fu.result(),flush=True)
print('DONE',len(items))
