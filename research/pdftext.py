import fitz,sys
p=sys.argv[1]
d=fitz.open(p)
print('pages',len(d))
for i,pg in enumerate(d):
    print(f'\n===== PAGE {i+1} =====\n')
    print(pg.get_text()[:6000])
