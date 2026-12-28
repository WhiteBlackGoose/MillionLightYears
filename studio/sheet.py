"""One sheet of all pictures in a folder: sheet.py <folder>"""
import sys, glob
from PIL import Image
f = sorted(glob.glob(sys.argv[1] + '/[!.]*.png')); n = max(1, -(-len(f) // 2)); o = Image.new('RGB', (1930, 605 * n))
for i, k in enumerate(f): o.paste(Image.open(k).convert('RGB').resize((960, 600)), (i % 2 * 965, i // 2 * 605))
o.save(sys.argv[1] + '/sheet.jpg'); print(len(f), 'pictures')
