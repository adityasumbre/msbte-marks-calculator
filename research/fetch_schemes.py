import json, os, requests, time
from concurrent.futures import ThreadPoolExecutor, as_completed
ROOT='research/raw'
for d in ['k','f']: os.makedirs(f'{ROOT}/{d}',exist_ok=True)
k=json.load(open(f'{ROOT}/programs_k.json',encoding='utf-8'))
f=json.load(open(f'{ROOT}/programs_f.json',encoding='utf-8'))
progs=[]
for cat,arr in k.items():
    for p in arr: progs.append(('k',p['program_code'],p['program_name'],cat))
for cat,arr in f.items():
    for p in arr: progs.append(('f',p['program_code'],p['program_name'],cat))

def fetch(item):
    scheme,code,name,cat=item
    out=f'{ROOT}/{scheme}/{code}.html'
    if os.path.exists(out) and os.path.getsize(out)>2000: return (scheme,code,'cached',os.path.getsize(out))
    for attempt in range(3):
        try:
            r=requests.post('https://services.msbte.edu.in/scheme_digi/fetch_scheme_api',data={'scheme':scheme.upper(),'course_code':code},timeout=45)
            if r.status_code==200 and len(r.text)>500:
                open(out,'w',encoding='utf-8').write(r.text)
                return (scheme,code,r.status_code,len(r.text))
        except Exception as e:
            err=str(e)
        time.sleep(1+attempt)
    return (scheme,code,'FAILED',0)

with ThreadPoolExecutor(max_workers=5) as ex:
    futs=[ex.submit(fetch,p) for p in progs]
    for fu in as_completed(futs):
        print(fu.result(),flush=True)
print('DONE',len(progs))
