from pathlib import Path
import json,hashlib,re,zipfile,subprocess,concurrent.futures
root=Path(__file__).resolve().parents[1]
raw=root/'data/raw'
raw.mkdir(parents=True,exist_ok=True)
page='https://www.dol.gov/agencies/eta/foreign-labor/performance'
def download(url,path):
    subprocess.run(['curl.exe','-fsSL','--retry','2','--max-time','300',url,'-o',str(path)],check=True)
index=raw/'releases.html'
if __name__=='__main__':
    download(page,index)
    links=set(re.findall(r'href="([^"]*(?:LCA|PERM)_Disclosure[^"]*FY202[2-6]_Q[1-4]\.xlsx)"',index.read_text(encoding='utf8'),re.I))
    if len(links)!=26:raise ValueError('DOL release list changed. Review before processing.')
    def get(link):
        url=('https://www.dol.gov' if link.startswith('/') else '')+link
        if not url.startswith('https://www.dol.gov/'):raise ValueError(url)
        dest=raw/url.split('/')[-1]
        if not zipfile.is_zipfile(dest):
            tmp=dest.with_suffix('.part')
            download(url,tmp)
            if not zipfile.is_zipfile(tmp):raise ValueError(url)
            tmp.replace(dest)
        with dest.open('rb') as fh:digest=hashlib.file_digest(fh,'sha256').hexdigest()
        return dict(file=dest.name,url=url,bytes=dest.stat().st_size,sha256=digest)
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        items=list(pool.map(get,sorted(links)))
    (root/'pipeline/sources.json').write_text(json.dumps(items,indent=2))
    print(len(items),sum(x['bytes'] for x in items))
