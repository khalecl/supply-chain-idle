import json,urllib.request,urllib.parse,re,os,sys
from concurrent.futures import ThreadPoolExecutor
B="https://huggingface.co/datasets/nvidia/simready-assets/resolve/main/"
D=sys.argv[1].rstrip("/")+"/"; jobs=[]; os.makedirs("cache",exist_ok=True)
for n in json.load(open(sys.argv[2])):
    p=f'cache/{n}.json'
    if not os.path.exists(p):
        json.dump(json.load(urllib.request.urlopen(f"https://huggingface.co/api/datasets/nvidia/simready-assets/tree/main/{n}?recursive=1&limit=1000")),open(p,'w'))
    for o in json.load(open(p)):
        q=o['path']
        if o['type']!='file' or '/source_assets/' in q or '/runnables/' in q or q.endswith('.mdl'): continue
        if '/.metadata/' in q and not q.endswith('LICENSE.txt'): continue
        assert '..' not in q
        jobs.append((q,o['size']))
def g(j):
    q,s=j; f=D+q
    if os.path.exists(f) and os.path.getsize(f)==s: return s
    os.makedirs(os.path.dirname(f),exist_ok=True)
    for k in range(3):
        try:
            urllib.request.urlretrieve(B+urllib.parse.quote(q),f); return s
        except Exception as e: err=e
    print('FAIL',q,err); return 0
with ThreadPoolExecutor(12) as ex: print(len(jobs),sum(ex.map(g,jobs))/1e6,'MB')
