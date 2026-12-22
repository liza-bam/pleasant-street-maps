# makes coast.json from the Census Bureau's coastline (tl_2024_us_coastline.zip): the ocean and the Gulf, lower 48 states, 15 m tolerance
import io,json,sys,zipfile,shapefile
from shapely.geometry import LineString
z=zipfile.ZipFile(sys.argv[1]);n=next(a[:-4] for a in z.namelist() if a.endswith('.shp'))
r=shapefile.Reader(shp=io.BytesIO(z.read(n+'.shp')),dbf=io.BytesIO(z.read(n+'.dbf')),shx=io.BytesIO(z.read(n+'.shx')))
out=[]
for s in r.iterShapeRecords():
    p=s.shape.points
    if s.record[0] not in('Atlantic','Gulf','Pacific') or not(-125.5<p[0][0]<-66 and 24<p[0][1]<49.5):continue
    q=[(round(x*1e4),round(y*1e4)) for x,y in LineString(p).simplify(.00015).coords]
    out.append([v for i,(x,y) in enumerate(q) for v in((x,y) if i==0 else (x-q[i-1][0],y-q[i-1][1]))])
json.dump(out,open(sys.argv[2],'w'),separators=(',',':'))
