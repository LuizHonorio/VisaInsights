"""Check the deployable index, every packaged ID and all fiscal-year totals."""
from pathlib import Path
import json,gzip
import numpy as np
import polars as pl
root=Path(__file__).resolve().parents[1]
out=root/'dist'/'fy26-v2'
meta=json.loads((out/'index.json').read_text(encoding='utf8'))
d=pl.read_parquet(root/'data/filings.parquet',columns=['id','fy','category','normalized_status','employer_key','decision_date','annualized_from','wage_quality']).sort(['employer_key','decision_date','id'])
assert d.height==meta['n']==meta['overview']['total']
def read(name):
    return gzip.decompress((out/(str(name)+'.bin')).read_bytes())
labels={k:json.loads(read(k)) for k in meta['fields'] if k!='wage'}
cursor=0
for start,end,lo,hi in meta['chunks']:
    assert start==cursor and start<end
    rows=d[start:end]
    assert rows['employer_key'][0]==lo and rows['employer_key'][-1]==hi
    assert rows['id'].to_list()==json.loads(read('ids'+str(start)))
    buffer=read(start)
    pos=0
    for key,(width,size) in meta['fields'].items():
        values=np.frombuffer(buffer,dtype='<u'+str(width),offset=pos,count=end-start)
        pos+=width*(end-start)
        if key=='wage':
            expected=rows.select(pl.when(pl.col('wage_quality')=='standard').then((pl.col('annualized_from')*100).cast(pl.Int64)).otherwise(0)).to_series().to_numpy()
            assert np.array_equal(values,expected)
        else:
            assert values.max()<size==len(labels[key])
            field={'category':'category','year':'fy','status':'normalized_status','company':'employer_key','date':'decision_date'}.get(key)
            if field:
                assert pl.Series(labels[key]).gather(pl.Series(values)).equals(rows[field].cast(pl.String))
    assert pos==len(buffer)
    cursor=end
assert cursor==d.height
for year in meta['options']['year']:
    data=json.loads((out/(year+'.json')).read_text(encoding='utf8'))
    rows=d.filter(pl.col('fy')==int(year))
    assert rows.height==data['total']
    assert rows['employer_key'].n_unique()==data['unique']
    assert (rows['normalized_status']=='Certified').sum()==data['certified']
    assert float(rows.filter(pl.col('wage_quality')=='standard')['annualized_from'].median())==data['median']
files=[f for f in (root/'dist').rglob('*') if f.is_file()]
assert len(files)<20000 and max(f.stat().st_size for f in files)<25*1024**2
assert not any(f.suffix in {'.xlsx','.parquet','.py'} for f in files)
print('Verified',cursor,'rows in',len(meta['chunks']),'partitions;',len(files),'static files')
