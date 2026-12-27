from pathlib import Path
import duckdb,json,os
root=Path(__file__).resolve().parents[1]
os.chdir(root/'data')
manifest=json.loads((root/'pipeline/sources.json').read_text())
assert len(manifest)==26 and {f.stem for f in Path('stage').glob('*.parquet')}=={Path(r['file']).stem for r in manifest}
db=duckdb.connect(config={'threads':3,'memory_limit':'2GB'})
run=db.execute
run(r"""create view raw as select * from read_parquet('stage/*.parquet',union_by_name=true);
create macro amount(s) as try_cast(replace(replace(trim(s),'$',''),',','') as decimal(18,2));
create macro parsed(s) as coalesce(try_cast(s as date),try_strptime(s,'%m/%d/%Y')::date);
-- Standardize only the legal ending. Preserve dots in brands such as AMAZON.COM.
create macro company_key(s) as regexp_replace(
 upper(regexp_replace(trim(s),'\s+',' ','g')),
 '[ ,]+(I\.?N\.?C|L\.?L\.?C|L\.?L\.?P|L\.?P|L\.?T\.?D|CORP|CO|INCORPORATED|CORPORATION|LIMITED|P\.?C|P\.?L\.?L\.?C)[.,` ]*$',
 ' ' || replace(regexp_extract(upper(trim(s)),'[ ,]+(I\.?N\.?C|L\.?L\.?C|L\.?L\.?P|L\.?P|L\.?T\.?D|CORP|CO|INCORPORATED|CORPORATION|LIMITED|P\.?C|P\.?L\.?L\.?C)[.,` ]*$',1),'.',''));
create view normalized as
select trim(case_id) as id,trim(status) as case_status,parsed(received) as received_date,
parsed(decision) as decision_date,fy,source,trim(title) as job_title,trim(company) as employer_name,
company_key(company) as employer_key,
trim(city) as city,upper(trim(state)) as state,soc,education,
visa as original_visa_class,
case when starts_with(source,'PERM') then 'PERM' when visa like 'H-1B1%' then 'H-1B1'
when visa like 'E-3%' then 'E-3' when visa='H-1B' then visa end as category,
amount(wage_from) as offered_from,amount(wage_to) as offered_to,unit,
case lower(trim(unit)) when 'year' then 1 when 'month' then 12 when 'week' then 52
when 'bi-weekly' then 26 when 'hour' then 2080 end as factor
from raw""")
print(run("select fy,count(*),count(id),count(decision_date),count(category),min(decision_date),max(decision_date) from normalized group by fy order by fy").fetchall(),flush=True)
assert run("select count(*) from normalized where id is null or id='' or category is null or decision_date is null").fetchone()[0]==0
run("""copy (select * exclude(factor),
replace(case_status,'Certified - Expired','Certified-Expired') as normalized_status,
case when offered_from is null or offered_from<=0 or factor is null then 'unavailable'
when offered_from*factor>1000000 then 'review_high'
when offered_from*factor<10000 then 'review_low' else 'standard' end as wage_quality,
 case when offered_from>0 then offered_from*factor end as annualized_from,
 case when offered_to>0 then offered_to*factor end as annualized_to
 from normalized qualify row_number() over(partition by id order by decision_date desc,fy desc,source desc,case_status)=1)
 to 'candidate.parquet' (format parquet,compression zstd)""")
run("create view records as select * from 'candidate.parquet'")
summary=run("""select fy,category,count(*) as filings,count(annualized_from) as with_wage,
median(annualized_from) filter(where wage_quality='standard') as median_screened_lower_estimate from records group by all order by fy,category""").fetchall()
print(summary,flush=True)
assert len(summary)==20
run("""copy (select fy,category,count(*) as filings,count(annualized_from) as with_wage,
median(annualized_from) filter(where wage_quality='standard') as median_screened_lower_estimate from records group by all order by fy,category) to 'summary.csv' (header)""")
print(run("select (select count(*) from raw),count(*),count(distinct id),count(annualized_from),count(employer_key) from records").fetchone())
db.close()
Path('candidate.parquet').replace('filings.parquet')
