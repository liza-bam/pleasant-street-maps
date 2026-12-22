# makes counties.json: county shapes and, for each county and state, the homes the Census counts as "for seasonal, recreational, or occasional use"
# (American Community Survey 2020-2024, table B25004, line 6). python3 tools/census.py cb_2024_us_county_20m.zip acsdt5y2024-b25004.dat
import csv, io, json, sys, zipfile, shapefile
z = zipfile.ZipFile(sys.argv[1]); n = next(a[:-4] for a in z.namelist() if a.endswith('.shp'))
r = shapefile.Reader(shp=io.BytesIO(z.read(n + '.shp')), dbf=io.BytesIO(z.read(n + '.dbf')), shx=io.BytesIO(z.read(n + '.shx')))
count = {row['GEO_ID']: int(row['B25004_E006']) for row in csv.DictReader(open(sys.argv[2]), delimiter='|')}
shapes = [s for s in r.shapeRecords() if s.record.STUSPS != 'PR']
code = {s.record.STUSPS: s.record.STATEFP for s in shapes}
def rings(s):
    ends = [*s.parts, len(s.points)]
    return [[[round(x - 360 if x > 0 else x, 3), round(y, 3)] for x, y in s.points[a:b]] for a, b in zip(ends, ends[1:])]
json.dump({
    'states': {k: count['0400000US' + v] for k, v in sorted(code.items())},
    'counties': [{'id': s.record.GEOID, 'name': s.record.NAMELSAD, 'state': s.record.STUSPS, 'all': count['0500000US' + s.record.GEOID], 'rings': rings(s.shape)} for s in shapes],
}, open('counties.json', 'w'), separators=(',', ':'))
print(len(shapes), sum(count['0400000US' + v] for v in code.values()))
