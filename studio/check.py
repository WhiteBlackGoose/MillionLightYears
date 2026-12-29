"""Measures a picture against what was asked for. Usage: check.py <folder> <name>"""
import sys, json, numpy as np
from PIL import Image
d, n = sys.argv[1:3]; facts = json.load(open(f'{d}/{n}.json'))
L = lambda k: np.asarray(Image.open(f'{d}/.{n}-{k}.png').convert('RGB')).astype(int)
diff = lambda a, b, t=9: np.abs(L(a) - L(b)).max(2) > t
full = L('full'); H, W = full.shape[:2]
fig0, fig = diff('bare', 'bare-figure', 14), diff('full', 'figure', 14); ship0, ship = diff('only', 'only-ship'), diff('full', 'ship'); trees = diff('full', 'trees'); ground = diff('full', 'ground') ; 
# The figure alone: the largest cluster near the middle of its rows (its shadow stays in both frames).
rows = np.where(fig0.sum(1) > 1)[0]; top, boots = (rows.min(), rows.max()) if len(rows) else (0, 0)
box = np.zeros_like(fig0); cols = np.where(fig0.sum(0) > 1)[0]
if len(cols): box[top:boots + 1, cols.min():cols.max() + 1] = 1
seen = (fig & fig0).sum() / max(1, fig0.sum()); feet = np.zeros_like(fig0); feet[boots - (boots - top) // 6:boots + 1] = 1; feetseen = (fig & fig0 & feet).sum() / max(1, (fig0 & feet).sum())
sr = np.where(ship0.sum(1) > W * .02)[0]; low = sr.max() if len(sr) else 0
base = np.zeros_like(ship0); base[boots:, :] = 1; basehid = 1 - (ship & ship0 & base).sum() / max(1, (ship0 & base).sum())
land = ground & ~ship & ~trees & ~fig; land[:int(boots * .8)] = 0; r, g, b = [full[..., i] for i in range(3)]; green = (g > r * 1.03) & (g > b * 1.08)
grass = diff('full', 'grass', 5)
sc = np.where(ship0.sum(0) > 3)[0]
vis = np.where((ship & ship0).sum(1) > W * .012)[0]; deep = (low - vis.max()) / H * facts['span'] if len(vis) and 'span' in facts else 0
veg = (trees | (ground & ~ship & ~fig)); veg[:boots] = 0; leaf = (g > r * .95) & (g > b * 1.12) # yellow-green too
C = [
 ('Ship behind: its engines end below the boots', f'{(low - boots) / H * 100:.0f}% of the height', low > boots + H * .04),
 ("Ship's base hidden by ground, trees, rocks", f'{basehid * 100:.0f}%', basehid > .75),
 ('Ship is still the giant of the picture', f'{ship.mean() * 100:.0f}% of the picture', ship.mean() > .15),
 ('Whole figure in view', f'{seen * 100:.0f}%, boots {feetseen * 100:.0f}%', seen > .93 and feetseen > .85),
 ('Figure large enough to read', f'{(boots - top) / H * 100:.1f}% of the height', (boots - top) / H > .05),
 ('Riding the hover, floating over the rock', f'{facts["hover"]} m above it', .2 < facts['hover'] < 1.5) if facts['hover'] else ('Both boots on the rock', f'gaps {facts["bootGap"]} m', max(abs(x) for x in facts['bootGap']) < .035),
 *([('Hills between rider and ship', f'{facts["ridges"]} ridges', sum(facts['ridges']) >= 2), ("Ship's feet buried", f'{deep:.0f} m of it hidden', deep > 20)] if facts.get('ridges') else []),
 *([('Ship stands clear, left of the rider', f'{(cols.min() - sc.max()) / W * 100:.1f}% of the width between them', cols.min() - sc.max() > .01 * W)] if facts['shift'] else []),
 *([('Rock above the tree crowns', f'{facts["aboveCrowns"]} m over the highest crown in view, at the rock', facts['aboveCrowns'] > 1), ('Zoomed out: the ship is mostly in the picture', f'{len(sr) / H * 100:.0f}% of the height', len(sr) > .55 * H)] if facts['tall'] else []),
 ('Looking sideways', f'{facts["headTurn"]} degrees off the lens', 60 <= facts['headTurn'] <= 115),
 ('Standing on a big rock', f'{facts["rockRise"]} m high', facts['rockRise'] >= 3),
 ('Woods before the rock', f'{facts["treesFront"]} trees', facts['treesFront'] >= 12),
 ('Woods between rock and ship', f'{facts["treesBehind"]} trees', facts['treesBehind'] >= 10),
 ('Trees fill the picture', f'{trees.mean() * 100:.0f}%', trees.mean() > .22),
 ('Trees cover part of the ship', f'{(trees & ship0).sum() / max(1, ship0.sum()) * 100:.0f}%', (trees & ship0).sum() > (.05 if facts['tall'] else .12) * ship0.sum()),
 *([('Green all around the rock', f'{(leaf & veg).sum() / max(1, veg.sum()) * 100:.0f}% of trees and ground', (leaf & veg).sum() > .55 * veg.sum())] if facts['tall'] else [
 ('Open ground in view', f'{land.mean() * 100:.0f}% of the picture', land.mean() > .06),
 ('Open ground is green', f'{(green & land).sum() / max(1, land.sum()) * 100:.0f}%', (green & land).sum() > .6 * land.sum()),
 ('Grass grows on it', f'{(grass & land).sum() / max(1, land.sum()) * 100:.0f}%', (grass & land).sum() > .45 * land.sum())])]
bad = sum(not c[2] for c in C); print(f'{n}: {len(C) - bad}/{len(C)}', '' if bad else ' ALL MET')
for c in C: print('  ', 'ok ' if c[2] else 'NO ', c[0] + ':', c[1])
