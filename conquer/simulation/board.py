import numpy as np

ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
POS = {n: i for i, n in enumerate(ORDER)}
R_BE, R_B, R_TI, R_TO, R_DI, R_DO = 6.35, 15.9, 99.0, 107.0, 162.0, 170.0
ORDER_ARR = np.array(ORDER)

# ring codes: 0 miss, 1 inner single, 2 triple, 3 outer single, 4 double, 5 bull, 6 bullseye
def hit(x, y):
    r = np.hypot(x, y)
    th = np.degrees(np.arctan2(y, x))
    idx = np.round((90.0 - th) / 18.0).astype(int) % 20
    num = ORDER_ARR[idx]
    ring = np.zeros(r.shape, dtype=np.int8)
    ring[r < R_DO] = 4
    ring[r < R_DI] = 3
    ring[r < R_TO] = 2
    ring[r < R_TI] = 1
    ring[r < R_B] = 5
    ring[r < R_BE] = 6
    mult = np.choose(ring, [0, 1, 3, 1, 2, 0, 0])
    val = num * mult
    val = np.where(ring == 5, 25, val)
    val = np.where(ring == 6, 50, val)
    num = np.where(ring >= 5, 25, np.where(ring == 0, 0, num))
    return num, ring, val, idx

# target ids: kind*20 + (n-1); kinds 0 inner single, 1 triple, 2 outer single, 3 double; 80 bull
RADII = [57.0, 103.0, 134.5, 166.0]
AIM = np.zeros((81, 2))
for k, rr in enumerate(RADII):
    for n in range(1, 21):
        a = np.radians(90 - 18 * POS[n])
        AIM[k * 20 + n - 1] = (rr * np.cos(a), rr * np.sin(a))
AIM[80] = (0, 0)
def tid(kind, n):
    return kind * 20 + (np.asarray(n) - 1)
IS, TR, OS, DB = 0, 1, 2, 3


def throw(target_ids, sigma, rng):
    a = AIM[target_ids]
    x = a[..., 0] + rng.normal(0, 1, sigma.shape) * sigma
    y = a[..., 1] + rng.normal(0, 1, sigma.shape) * sigma
    return hit(x, y)
