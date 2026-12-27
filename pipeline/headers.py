from pathlib import Path
import zipfile,re
for f in sorted(Path('data/raw').glob('*.xlsx')):
 z=zipfile.ZipFile(f)
 xml=z.open('xl/worksheets/sheet1.xml').read(40000).decode(errors='ignore')
 header=xml.split('</row>')[0]
 names=re.findall('<t[^>]*>(.*?)</t>',header)
 if not names:
  strings=re.findall('<t[^>]*>(.*?)</t>',z.open('xl/sharedStrings.xml').read(60000).decode(errors='ignore'))
  names=[strings[int(i)] for i in re.findall('<v>([0-9]+)</v>',header) if int(i)<len(strings)]
 if f.name.startswith("PERM"):print(f.name,[n for n in names if "SOC" in n])
