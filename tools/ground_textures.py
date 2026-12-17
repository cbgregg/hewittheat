"""Makes the tileable ground textures: tex/asphalt_c.jpg (worn city asphalt with aggregate, patches,
sealed cracks and oil stains) and tex/concrete_c.jpg (light broom-finished sidewalk concrete).
Everything is built from noise that wraps at the edges, so the textures tile without seams."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = np.random.default_rng(7)

def noise(n, sigma, rng=R):
    """Gaussian-filtered white noise via FFT: smooth noise that wraps at the edges, scaled 0..1."""
    f = np.fft.fft2(rng.standard_normal((n, n)))
    k = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None, :] ** 2
    a = np.real(np.fft.ifft2(f * np.exp(-k * (np.pi * sigma) ** 2 * 2)))
    return (a - a.min()) / (a.max() - a.min() + 1e-9)

def wrap_lines(n, segs, width, blur):
    """Draws polylines on a 3x3 tiled canvas and keeps the middle, so the lines wrap."""
    im = Image.new('L', (n * 3, n * 3), 0); d = ImageDraw.Draw(im)
    for pts in segs:
        for ox in (0, n, 2 * n):
            for oy in (0, n, 2 * n):
                d.line([(x + ox, y + oy) for x, y in pts], fill=255, width=width)
    im = im.crop((n, n, 2 * n, 2 * n)).filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(im, np.float32) / 255

def crack(n, steps, step, rng=R):
    x, y = rng.uniform(0, n, 2); a = rng.uniform(0, 2 * np.pi); pts = [(x, y)]
    for _ in range(steps):
        a += rng.normal(0, 0.45); x += np.cos(a) * step; y += np.sin(a) * step; pts.append((x, y))
    return pts

def asphalt(n=1536):
    base = 0.30 + 0.06 * (noise(n, 90) - 0.5) + 0.05 * (noise(n, 22) - 0.5)
    # aggregate: light and dark stones of a few sizes
    agg = np.zeros((n, n))
    for size, count, amp in ((1, 260000, 0.22), (2, 26000, 0.18), (3, 4200, 0.14)):
        ys, xs = R.integers(0, n, count), R.integers(0, n, count); v = R.normal(0, amp, count)
        for dy in range(size):
            for dx in range(size): np.add.at(agg, ((ys + dy) % n, (xs + dx) % n), v)
    agg = np.asarray(Image.fromarray(((agg + 1) * 127).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5)), np.float32) / 127 - 1
    v = base + agg * 0.35
    # patched rectangles (newer, darker asphalt with a thin seam)
    patch = np.zeros((n, n)); seam = np.zeros((n, n))
    for _ in range(1):
        w, h = R.integers(n // 7, n // 3, 2); x, y = R.integers(0, n, 2)
        yy, xx = (np.arange(y, y + h) % n)[:, None], (np.arange(x, x + w) % n)[None, :]
        patch[yy, xx] = 1
        for e in (np.arange(x, x + w) % n,):
            seam[y % n, e] = 1; seam[(y + h - 1) % n, e] = 1
        for e in (np.arange(y, y + h) % n,):
            seam[e, x % n] = 1; seam[e, (x + w - 1) % n] = 1
    seam = np.asarray(Image.fromarray((seam * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
    v = v * (1 - 0.06 * patch) - seam * 0.04
    # cracks sealed with dark tar, plus a few hairline ones
    tar = wrap_lines(n, [crack(n, 28, 12) for _ in range(2)], 4, 1.2)
    hair = wrap_lines(n, [crack(n, 22, 8) for _ in range(6)], 2, 0.7)
    v = v * (1 - 0.28 * tar) - hair * 0.035
    # oil and tyre staining
    oil = np.clip((noise(n, 55) - 0.6) * 3, 0, 1)
    v = v * (1 - 0.08 * oil)
    rgb = np.stack([v * 1.0, v * 1.01, v * 1.05], -1)
    rgb = rgb * (1 + 0.04 * (noise(n, 60)[..., None] - 0.5) * np.array([1.2, 1.0, -0.6]))
    return Image.fromarray((rgb.clip(0, 1) ** (1 / 1.05) * 255).astype(np.uint8))

def concrete(n=1024):
    v = 0.70 + 0.018 * (noise(n, 70) - 0.5) + 0.03 * (noise(n, 10) - 0.5) + 0.02 * (noise(n, 2.5) - 0.5)
    fine = R.normal(0, 1, (n, n))
    broom = np.asarray(Image.fromarray(((fine + 4) * 30).clip(0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(0)).resize((n, n)), np.float32)
    # broom finish: fine streaks in one direction
    streak = np.cumsum(R.normal(0, 1, (n, n)), axis=1); streak -= np.roll(streak, 6, axis=1)
    v += 0.018 * fine + 0.006 * streak / (np.abs(streak).max() + 1e-9) * 6
    # pores and small stains, rust drip, gum spots
    pores = (R.random((n, n)) < 0.004) * -0.08
    v += np.asarray(Image.fromarray(((pores + 0.5) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.4)), np.float32) / 255 - 0.5
    stain = np.clip((noise(n, 30) - 0.66) * 3, 0, 1)
    v = v * (1 - 0.04 * stain)
    gum = np.zeros((n, n))
    for _ in range(10):
        y, x = R.integers(0, n, 2); r = R.integers(3, 7)
        yy, xx = np.ogrid[-r:r + 1, -r:r + 1]; m = (yy ** 2 + xx ** 2) <= r * r
        gum[(np.arange(y - r, y + r + 1) % n)[:, None], (np.arange(x - r, x + r + 1) % n)[None, :]] += m * 0.18
    v = v - np.minimum(gum, 0.18)
    rgb = np.stack([v * 1.0, v * 0.99, v * 0.96], -1)
    return Image.fromarray((rgb.clip(0, 1) * 255).astype(np.uint8))

if __name__ == '__main__':
    asphalt().save('tex/asphalt_c.jpg', quality=88)
    concrete().save('tex/concrete_c.jpg', quality=88)
    print('ok')

def sidewalk(n=1024):
    """tex/b/g_walk.jpg and its normal map: one texture spans 64 units (6.4 m) of sidewalk along the
    street, so a transverse joint every quarter gives the usual 1.6 m slabs."""
    rng = np.random.default_rng(11)
    v = 0.74 + 0.018 * (noise(n, 70, rng) - 0.5) + 0.028 * (noise(n, 9, rng) - 0.5) + 0.02 * (noise(n, 2.5, rng) - 0.5)
    v += 0.014 * rng.standard_normal((n, n))
    slab = (np.arange(n) * 4 // n)[None, :].repeat(n, 0)
    tone = np.array([0.0, 0.025, -0.02, 0.012])
    v = v + tone[slab] + 0.03 * (noise(n, 40, rng) - 0.5) * (slab % 2)
    stain = np.clip((noise(n, 30, rng) - 0.68) * 3, 0, 1); v = v * (1 - 0.05 * stain)
    x = np.arange(n); d = np.minimum.reduce([np.abs(((x - k * n / 4) + n / 2) % n - n / 2) for k in range(4)])
    groove = np.exp(-(d / 2.2) ** 2)[None, :].repeat(n, 0)
    lip = np.exp(-((d - 4.5) / 1.6) ** 2)[None, :].repeat(n, 0)
    v = v * (1 - 0.32 * groove) + 0.03 * lip
    rgb = np.stack([v, v * 0.995, v * 0.975], -1)
    Image.fromarray((rgb.clip(0, 1) * 255).astype(np.uint8)).save('tex/b/g_walk.jpg', quality=88)
    h = -groove * 3.0 + 0.4 * (noise(n, 3, rng) - 0.5)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    nv = np.stack([-gx, gy, np.ones_like(h)], -1); nv /= np.linalg.norm(nv, axis=-1, keepdims=True)
    Image.fromarray(((nv * 0.5 + 0.5) * 255).astype(np.uint8)).resize((512, 512), Image.BILINEAR).save('tex/b/g_walk_n.jpg', quality=90)

if __name__ == '__main__':
    sidewalk(); print('sidewalk ok')
