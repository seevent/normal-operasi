"""Ekstrak posisi jejak merah/biru per kanal dari foto layar Array Response.

Pemakaian:  python3 -I ekstrak_foto.py FOTO.jpg KELUARAN.mjs "keterangan sumber"

Metode:
- Area grafik = piksel hijau/merah/biru. Tepi atas dan bawah dicari per kolom di
  daerah kanan yang bebas jejak (x 900-1580), tepi kiri per baris; tiap tepi
  dicocokkan dengan garis lurus (mengoreksi kemiringan foto).
- Tiap piksel merah/biru dipetakan ke koordinat grafik: v = posisi tegak (0 atas,
  1 bawah) di antara tepi atas dan bawah; u = jarak dari tepi kiri.
- Tinggi grafik dibagi rata menjadi 10 detektor x 12 kanal (anggapan: detektor sama tinggi).
- Nilai per kanal = median u, dibagi lebar grafik yang terlihat di tengah tinggi
  (tepi kiri sampai tepi foto, karena tepi kanan grafik terpotong). Kanal dengan
  kurang dari 3 piksel dikosongkan (null).
Batas: skala horizontal hanya relatif; koreksi perspektif hanya dari garis tepi.
Ambang warna disetel untuk foto contoh 17 Des 2026 (1600x1200). Pembaca di browser
(analisis.mjs) memakai aturan merah yang lebih longgar untuk foto JPEG yang lebih kecil.
"""
import sys, json
import numpy as np
from PIL import Image

NB, CH = 10, 12


def ekstrak(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(int)
    H, W, _ = im.shape
    R, G, B = im[..., 0], im[..., 1], im[..., 2]
    green = (G > 60) & (G > R + 35) & (G > B + 30)
    red = (R > 150) & (G < 110) & (B < 110)
    blue = (B > 120) & (R < 110) & (B > G + 30)
    plot = green | red | blue
    cols = np.arange(900, 1580, 10)
    top = np.array([np.argmax(plot[:, x]) for x in cols])
    bot = np.array([H - 1 - np.argmax(plot[::-1, x]) for x in cols])
    ta, tb = np.polyfit(cols, top, 1)
    ba, bb = np.polyfit(cols, bot, 1)
    ys = np.arange(300, 960, 5)
    left = np.array([np.argmax(plot[y, :]) for y in ys])
    la, lb = np.polyfit(ys, left, 1)
    T = lambda x: ta * x + tb
    Bt = lambda x: ba * x + bb
    L = lambda y: la * y + lb
    resid = max(np.abs(top - T(cols)).max(), np.abs(bot - Bt(cols)).max(), np.abs(left - L(ys)).max())
    acc = {k: [[] for _ in range(NB * CH)] for k in ('red', 'blue')}
    for k, mask in (('red', red), ('blue', blue)):
        yy, xx = np.nonzero(mask)
        v = (yy - T(xx)) / (Bt(xx) - T(xx))
        u = xx - L(yy)
        ok = (v >= 0) & (v < 1) & (u > 0)
        for vi, ui in zip(v[ok], u[ok]):
            acc[k][int(vi * NB * CH)].append(ui)
    ymid = (T(1200) + Bt(1200)) / 2
    wref = (W - 1) - L(ymid)
    bins = []
    for i in range(NB * CH):
        row = {}
        for k in ('red', 'blue'):
            a = acc[k][i]
            row[k] = round(float(np.median(a)) / wref, 4) if len(a) >= 3 else None
        bins.append(row)
    return dict(bins=bins, residPx=round(float(resid), 1), wrefPx=round(float(wref), 1))


if __name__ == '__main__':
    d = ekstrak(sys.argv[1])
    d['sumber'] = sys.argv[3] if len(sys.argv) > 3 else ''
    with open(sys.argv[2], 'w') as f:
        f.write('// Dibuat oleh ekstrak_foto.py. Posisi jejak per kanal (pecahan lebar grafik yang terlihat).\n')
        f.write('export const FOTO_1 = ' + json.dumps(d, ensure_ascii=False) + ';\n')
    print('sisa garis tepi', d['residPx'], 'px')
