from pathlib import Path
import zipfile,re,duckdb
for f in Path('data/raw').glob('*.xlsx'):
 with zipfile.ZipFile(f) as z:
  sheets=re.findall(r'<sheet [^>]*name="([^"]+)"',z.read('xl/workbook.xml').decode())
  if len(sheets)>1:print(f.name,sheets)
db=duckdb.connect()
db.execute("create view final as select * from 'data/filings.parquet'")
print(db.sql("select case_status,count(*) from final group by all").fetchall())
print(db.sql("select category,count(*),max(annualized_from),count(*) filter(annualized_from>1000000) from final group by all").fetchall())
print(db.sql("select count(*) from final where year(decision_date+interval 3 months)!=fy").fetchall())
print(db.sql("select count(*) from (select case_id,max(decision::date) d from read_parquet('data/stage/*.parquet',union_by_name=true) group by case_id) full join final on id=case_id where decision_date is distinct from d").fetchall())
