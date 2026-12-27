"""Compile the validated private Parquet into static, dictionary-coded web assets."""
import gzip,json,os
from pathlib import Path
import polars as pl
import numpy as np
root=Path(__file__).resolve().parents[1]
out=root/'public'/'fy26-v2'
out.mkdir(parents=True,exist_ok=True)
def write(name,value):
    data=json.dumps(value,ensure_ascii=False,separators=(',',':')).encode() if not isinstance(value,bytes) else value
    path=out/name
    path.write_bytes(gzip.compress(data,compresslevel=4,mtime=0) if name.endswith('.bin') else data)
    assert path.stat().st_size<24*1024**2
names='ALABAMA|ALASKA|ARIZONA|ARKANSAS|CALIFORNIA|COLORADO|CONNECTICUT|DELAWARE|FLORIDA|GEORGIA|HAWAII|IDAHO|ILLINOIS|INDIANA|IOWA|KANSAS|KENTUCKY|LOUISIANA|MAINE|MARYLAND|MASSACHUSETTS|MICHIGAN|MINNESOTA|MISSISSIPPI|MISSOURI|MONTANA|NEBRASKA|NEVADA|NEW HAMPSHIRE|NEW JERSEY|NEW MEXICO|NEW YORK|NORTH CAROLINA|NORTH DAKOTA|OHIO|OKLAHOMA|OREGON|PENNSYLVANIA|RHODE ISLAND|SOUTH CAROLINA|SOUTH DAKOTA|TENNESSEE|TEXAS|UTAH|VERMONT|VIRGINIA|WASHINGTON|WEST VIRGINIA|WISCONSIN|WYOMING|DISTRICT OF COLUMBIA|PUERTO RICO|VIRGIN ISLANDS|NORTHERN MARIANA ISLANDS|GUAM|FEDERATED STATES OF MICRONESIA|NA'
codes='AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR VI MP GU FM Unknown'
mapping=dict(zip(names.split('|'),codes.split(),strict=True))
c=pl.col
d=pl.read_parquet(root/'data/filings.parquet').select(
 'id','category',company=c('employer_key'),title=c('job_title').str.to_uppercase().fill_null('Unknown'),
 state=c('state').replace(mapping).fill_null('Unknown'),city=c('city').str.to_uppercase().fill_null('Unknown'),
 year=c('fy').cast(pl.String),date=c('decision_date').cast(pl.String),status=c('normalized_status'),
 education=c('education').fill_null(''),wage=pl.when(c('wage_quality')=='standard').then((c('annualized_from')*100).cast(pl.Int64)).otherwise(0)
).with_columns(location=pl.concat_str(['city','state'],separator=', ')).sort(['company','date','id'])
assert d.height==3459475 and d['id'].n_unique()==d.height
keys='company title location state status category education year date'.split()
meta={'n':d.height,'fields':{},'chunks':[],'options':{}}
width={'company':4,'title':4,'date':2,'location':2}
arrays={}
for k in keys:
    labels=d[k].unique().sort()
    size=width.get(k,1)
    assert len(labels)<256**size
    arrays[k]=labels.search_sorted(d[k]).to_numpy().astype('<u'+str(size))
    meta['fields'][k]=[size,len(labels)]
    write(k+'.bin',labels.to_list())
    if k not in ['company','title','date','location']:meta['options'][k]=labels.to_list()
arrays['wage']=d['wage'].to_numpy().astype('<u4')
meta['fields']['wage']=[4,0]
for i in range(0,d.height,125000):
    j=min(i+125000,d.height)
    write(str(i)+'.bin',b''.join(a[i:j].tobytes() for a in arrays.values()))
    write('ids'+str(i)+'.bin',d['id'][i:j].to_list())
    meta['chunks'].append([i,j,d['company'][i],d['company'][j-1]])
groups={}
for k in ['company','category','location','title','status','year']:
    g=d.group_by(k).len().sort(['len',k],descending=[True,False]).head(5)
    groups[k]=g.rows()
meta['overview']=dict(total=d.height,unique=d['company'].n_unique(),median=d.filter(c('wage')>0)['wage'].median()/100,certified=(d['status']=='Certified').sum(),groups=groups)
print(meta['overview'],sum(p.stat().st_size for p in out.iterdir()))
# Initial tables follow the same stable tie-breakers as the browser worker.
companies=[]
for name,n in d.group_by('company').len().sort(['len','company'],descending=[True,False]).head(80).rows():
    rows=d.filter(c('company')==name)
    m=rows.filter(c('wage')>0)['wage'].median()
    companies.append(dict(r=dict(company=name),cells=[name,n,m/100 if m else None,(rows['category']=='H-1B').sum(),(rows['category']=='PERM').sum(),rows['year'].max()]))
records=[]
for r in d.sort('date',descending=True,maintain_order=True).head(80).drop('city').to_dicts():
    r['wage']=r['wage']/100 if r['wage'] else None
    records.append(dict(r=r,cells=[r[k] for k in ['company','title','category','location','wage','status','date']]))
meta['directory']=dict(total=meta['overview']['unique'],items=companies)
meta['records']=dict(total=d.height,items=records)
annual=d.group_by('year').agg(pl.len(),c('company').n_unique(),c('wage').filter(c('wage')>0).median()/100).sort('year')
meta['overview']['sparks']=[annual[k].to_list() for k in ['len','company','wage']]
# Keep the first page small. Fetch later preview pages only when requested.
for mode in ['directory','records']:
    items=meta[mode]['items']
    assert len(items)==80
    write(mode+'.json',items)
    meta[mode]['items']=items[:8]
for year in meta['options']['year']:
    subset=d.filter(c('year')==year)
    top={k:subset.group_by(k).len().sort(['len',k],descending=[True,False]).head(5).rows() for k in groups}
    write(year+'.json',dict(total=subset.height,unique=subset['company'].n_unique(),
        median=subset.filter(c('wage')>0)['wage'].median()/100,
        certified=(subset['status']=='Certified').sum(),groups=top))
write('index.json',meta)
