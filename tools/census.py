# makes census.json: for each state, the homes the Census counts as "for seasonal, recreational, or occasional use"
# (American Community Survey 2020-2024, table B25004, line 6). python3 tools/census.py acsdt5y2024-b25004.dat
import csv, json, sys
count = {row['GEO_ID']: int(row['B25004_E006']) for row in csv.DictReader(open(sys.argv[1]), delimiter='|') if row['GEO_ID'].startswith('0400000US')}
code = dict(zip('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(),
    '01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split()))
json.dump({k: count['0400000US' + v] for k, v in sorted(code.items())}, open('census.json', 'w'), separators=(',', ':'))
