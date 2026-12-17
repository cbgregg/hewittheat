"""Adds Interstate 5, called I-420 in the game, as a real drivable freeway.

The GIS road mask already shows the I-5 roadway as a narrow unnamed band with no road-network edges.
This traces that band's centre (guided by the county I-5 line), smooths it, widens the paved surface to a
freeway (held back from buildings), paints it into data/mask.png and data/map.png, and adds it to
data/world.json as one chain of class-1 edges named I-420 so traffic, the HUD and the markings use it.
It also renames I- 5 on the county map. Safe to run twice: it does nothing if I-420 is already there."""
import json, math, numpy as np
from PIL import Image, ImageDraw

NAME, CLS, SPEED, WIDTH_M = 'I-420', 1, 260, 30

def main():
    w = json.load(open('data/world.json')); c = json.load(open('data/county.json'))
    for r in c['roads']:
        if r[0] == 'I- 5': r[0] = NAME
    json.dump(c, open('data/county.json', 'w'), separators=(',', ':'))
    if NAME in w['names']:
        print('I-420 already in world.json'); return
    WW, WH = w['wm'] * 10, w['hm'] * 10
    lat0, lon0 = 47.9785, -122.2045; ke = 111320 * math.cos(math.radians(lat0)); kn = 110574
    toW = lambda lon, lat: np.array([WW / 2 + 10 * (lon - lon0) * ke, WH / 2 - 10 * (lat - lat0) * kn])
    mask = np.array(Image.open('data/mask.png').convert('RGBA')); H, W = mask.shape[:2]; sc = W / WW
    mp = np.array(Image.open('data/map.png').convert('RGBA')); MH, MW = mp.shape[:2]; T = WW / MW
    road = mask[..., 0] > 128
    cov = Image.new('L', (W, H), 0); d = ImageDraw.Draw(cov); N = w['nodes']
    for a, b, wd, *_ in w['edges']: d.line([N[a][0] * sc, N[a][1] * sc, N[b][0] * sc, N[b][1] * sc], fill=255, width=int(wd) + 6)
    res = road & (np.asarray(cov) == 0)
    best = None
    for nm, _, pl in c['roads']:
        if nm != NAME: continue
        P = [toW(*p) for p in pl]; ins = [p for p in P if -3000 < p[0] < WW + 3000 and -3000 < p[1] < WH + 3000]
        if best is None or len(ins) > len(best): best = ins
    P = np.array(sorted(best, key=lambda p: p[1]))
    L = [0.0]
    for i in range(1, len(P)): L.append(L[-1] + np.linalg.norm(P[i] - P[i - 1]))
    cen = []
    for t in np.arange(0, L[-1], 100):
        i = min(np.searchsorted(L, t, side='right') - 1, len(P) - 2); k = (t - L[i]) / (L[i + 1] - L[i])
        p = P[i] + (P[i + 1] - P[i]) * k; dv = (P[i + 1] - P[i]) / np.linalg.norm(P[i + 1] - P[i]); nr = np.array([-dv[1], dv[0]])
        ss = np.arange(-1500, 1501, 10); q = p[None] + ss[:, None] * nr[None]; px = (q * sc).astype(int)
        ok = (px[:, 0] >= 0) & (px[:, 0] < W) & (px[:, 1] >= 0) & (px[:, 1] < H)
        v = np.zeros(len(ss), bool); v[ok] = res[px[ok, 1], px[ok, 0]]
        runs = []; j = 0
        while j < len(v):
            if v[j]:
                e = j
                while e < len(v) and v[e]: e += 1
                runs.append((j, e)); j = e
            else: j += 1
        good = [r for r in runs if 90 <= (r[1] - r[0]) * 10 <= 220]
        if good:
            r = min(good, key=lambda r: abs((ss[r[0]] + ss[r[1] - 1]) / 2)); cen.append(p + nr * (ss[r[0]] + ss[r[1] - 1]) / 2)
        else: cen.append(p * np.nan)
    C = np.array(cen); idx = np.arange(len(C)); okm = ~np.isnan(C[:, 0])
    for k in (0, 1): C[:, k] = np.interp(idx, idx[okm], C[okm, k])
    # robust smoothing: running median, then a gaussian
    med = np.array([np.median(C[max(0, i - 4):i + 5], axis=0) for i in range(len(C))])
    g = np.exp(-np.arange(-8, 9) ** 2 / (2 * 3.0 ** 2)); g /= g.sum()
    S = np.stack([np.convolve(np.pad(med[:, k], 8, mode='edge'), g, 'valid') for k in (0, 1)], 1)
    # keep the stretch inside the map, extended a little past the edges
    keep = (S[:, 0] > -400) & (S[:, 0] < WW + 400) & (S[:, 1] > -400) & (S[:, 1] < WH + 400)
    S = S[keep]
    # pave it: freeway width, narrowed where a building is close
    bld = (mp[..., 0] // 30 == 4)
    half = WIDTH_M * 10 / 2
    mk = Image.fromarray(mask); dm = ImageDraw.Draw(mk); mi = Image.fromarray(mp); di = ImageDraw.Draw(mi)
    hws = []
    for i, p in enumerate(S):
        j = min(i + 1, len(S) - 1); i0 = max(i - 1, 0); dv = S[j] - S[i0]; dv /= np.linalg.norm(dv) + 1e-9; nr = np.array([-dv[1], dv[0]])
        hw = half
        for s in (-1, 1):
            for o in np.arange(60, half + 40, 10):
                q = p + nr * o * s; tx, ty = int(q[0] / T), int(q[1] / T)
                if 0 <= tx < MW and 0 <= ty < MH and bld[ty, tx]: hw = min(hw, max(75, o - 25)); break
        hws.append(hw)
    hws = np.convolve(np.pad(np.array(hws), 4, mode='edge'), np.ones(9) / 9, 'valid')
    for i in range(len(S) - 1):
        a, b = S[i], S[i + 1]; hw = min(hws[i], hws[i + 1])
        dm.line([tuple(a * sc), tuple(b * sc)], fill=(255, 40, 0, 255), width=int(round(2 * hw * sc)) + 1)
        for q in (a, b): r = hw * sc; dm.ellipse([q[0] * sc - r, q[1] * sc - r, q[0] * sc + r, q[1] * sc + r], fill=(255, 40, 0, 255))
    # map tiles: road, but never over a building
    road_im = Image.new('L', (MW, MH), 0); dr = ImageDraw.Draw(road_im)
    for i in range(len(S) - 1):
        hw = min(hws[i], hws[i + 1]); dr.line([tuple(S[i] / T), tuple(S[i + 1] / T)], fill=255, width=int(round(2 * hw / T)) + 1)
    rm = (np.asarray(road_im) > 0) & ~bld
    mp2 = np.asarray(mi).copy(); mp2[rm, 0] = 60; mp2[rm, 1] = 60; mp2[rm, 2] = 60
    Image.fromarray(np.asarray(mk)).save('data/mask.png'); Image.fromarray(mp2).save('data/map.png')
    # road network: one chain of nodes every ~200 units
    base = len(w['nodes']); w['names'].append(NAME); ni = len(w['names']) - 1
    keepi = list(range(0, len(S), 2)) + ([len(S) - 1] if (len(S) - 1) % 2 else [])
    for k in keepi: w['nodes'].append([int(round(S[k][0])), int(round(S[k][1]))])
    for k in range(len(keepi) - 1):
        hw = min(hws[keepi[k]], hws[keepi[k + 1]])
        w['edges'].append([base + k, base + k + 1, int(round(2 * hw / 10)), SPEED, ni, CLS])
    json.dump(w, open('data/world.json', 'w'), separators=(',', ':'))
    print('I-420:', len(keepi), 'nodes,', round(sum(np.linalg.norm(S[i + 1] - S[i]) for i in range(len(S) - 1)) / 10), 'm; width m', round(hws.min() / 5), '-', round(hws.max() / 5))

if __name__ == '__main__': main()
