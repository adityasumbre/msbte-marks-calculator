from rapidocr_onnxruntime import RapidOCR
import sys,time,json
ocr=RapidOCR()
t=time.time()
res,el=ocr(sys.argv[1])
print('elapsed',round(time.time()-t,1),'n',len(res) if res else 0)
if res:
    for item in res[:120]:
        print(item)
