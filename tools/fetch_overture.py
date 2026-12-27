"""Download the raw map layers this app is built from (needs: pip install requests pyarrow shapely).

Reads Overture Maps GeoParquet straight from the public S3 bucket with HTTP range requests, keeping only the
Folgaria area. Overture's base layers are OpenStreetMap data, so the ODbL attribution applies.

    python tools/fetch_overture.py RAW_DIR
"""
import concurrent.futures as cf, io, json, os, re, sys, time
import pyarrow.parquet as pq, requests
from shapely import wkb
from shapely.geometry import box, mapping

BASE = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"
RELEASE = os.environ.get("OVERTURE_RELEASE", "2026-12-16.0")
W, S, E, N = 11.10, 45.82, 11.36, 45.97
LAYERS = ["base/land_use", "base/infrastructure", "base/land", "base/water", "transportation/segment",
          "buildings/building", "divisions/division"]
DEM = "https://copernicus-dem-30m.s3.amazonaws.com/"
DEM_CELLS = ["N45_00_E010", "N45_00_E011", "N45_00_E012", "N46_00_E010", "N46_00_E011", "N46_00_E012"]
ses = requests.Session()
ses.mount("https://", requests.adapters.HTTPAdapter(pool_connections=64, pool_maxsize=64, max_retries=5))


def ls(prefix):
    out, token = [], None
    while True:
        q = {"list-type": "2", "prefix": prefix, **({"continuation-token": token} if token else {})}
        xml = ses.get(BASE, params=q, timeout=60).text
        out += [(k, int(n)) for k, n in re.findall(r"<Contents><Key>([^<]+)</Key>.*?<Size>(\d+)</Size>", xml, re.S)]
        m = re.search(r"<NextContinuationToken>([^<]+)<", xml)
        if not m:
            return out
        token = m.group(1)


class RangeFile(io.RawIOBase):
    def __init__(self, key, size): self.key, self.size, self.pos = key, size, 0
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos
    def seek(self, o, w=0):
        self.pos = o if w == 0 else self.pos + o if w == 1 else self.size + o
        return self.pos
    def read(self, n=-1):
        n = self.size - self.pos if n is None or n < 0 else n
        for k in range(5 if n else 0):
            r = ses.get(BASE + self.key, headers={"Range": f"bytes={self.pos}-{self.pos + n - 1}"}, timeout=120)
            if r.ok and len(r.content) == n:
                self.pos += n
                return r.content
            time.sleep(1 + k)
        if n:
            raise IOError(f"{self.key}: could not read {n} bytes")
        return b""


def rows(item):
    f = pq.ParquetFile(RangeFile(*item))
    md, out = f.metadata, []
    names = [md.schema.column(i).path for i in range(md.num_columns)]
    ix = {k: names.index("bbox." + k) for k in ("xmin", "xmax", "ymin", "ymax")}
    for g in range(md.num_row_groups):
        st = {k: md.row_group(g).column(i).statistics for k, i in ix.items()}
        if all(st.values()) and not (st["xmin"].min <= E and st["xmax"].max >= W and st["ymin"].min <= N and st["ymax"].max >= S):
            continue
        t = f.read_row_group(g)
        b = t.column("bbox").combine_chunks()
        x0, x1, y0, y1 = (b.field(k).to_pylist() for k in ("xmin", "xmax", "ymin", "ymax"))
        out += t.take([i for i in range(len(x0)) if x0[i] <= E and x1[i] >= W and y0[i] <= N and y1[i] >= S]).to_pylist()
    return out


def main(raw):
    os.makedirs(raw, exist_ok=True)
    area = box(W, S, E, N)
    for layer in LAYERS:
        theme, kind = layer.split("/")
        feats = []
        with cf.ThreadPoolExecutor(16) as ex:
            for part in ex.map(rows, ls(f"release/{RELEASE}/theme={theme}/type={kind}/")):
                for r in part:
                    g = wkb.loads(r.pop("geometry"))
                    r.pop("bbox", None)
                    if g.intersects(area):
                        feats.append({"type": "Feature", "geometry": mapping(g), "properties": r})
        with open(f"{raw}/{kind}.geojson", "w") as fh:
            json.dump({"type": "FeatureCollection", "features": feats}, fh, default=str, ensure_ascii=False)
        print(kind, len(feats))
    for c in DEM_CELLS:
        n = f"Copernicus_DSM_COG_10_{c}_00_DEM"
        with open(f"{raw}/{c}.tif", "wb") as fh:
            fh.write(ses.get(f"{DEM}{n}/{n}.tif", timeout=300).content)
        print(c)


if __name__ == "__main__":
    main(sys.argv[1])
