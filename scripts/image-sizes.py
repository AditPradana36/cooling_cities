"""Regenerate src/content/image-sizes.ts from public/images (needs Pillow)."""
import os, json
from PIL import Image
d = {}
for f in sorted(os.listdir('public/images')):
    w, h = Image.open('public/images/' + f).size; d['images/' + f] = [w, h]
open('src/content/image-sizes.ts', 'w').write("// Intrinsic pixel sizes of every image in public/images, so the page height is known before images load\n// (a hash link such as #read/funding must land in the right place). Regenerate with `npm run sizes` after adding images.\nexport const IMAGE_SIZES: Record<string, [number, number]> = " + json.dumps(d, indent=2) + ";\n")
print(len(d), 'images')
