import fitz, sys
p, out = sys.argv[1], sys.argv[2]
d=fitz.open(p)
pg=d[0]
pix=pg.get_pixmap(dpi=130)
pix.save(out)
print(pg.rect, pix.width, pix.height)
