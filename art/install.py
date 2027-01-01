"""Copy what the art scripts made into public/world: python art/install.py <work folder>"""
import gzip
import shutil
import sys
from pathlib import Path

from PIL import Image

work = Path(sys.argv[1])
world = Path(__file__).parent.parent / "public" / "world"
for name in ["room", "robot", "person"]:  # the host would send them as they are, so they are squeezed here
    (world / f"{name}.pack").write_bytes(gzip.compress((work / f"{name}.bin").read_bytes(), 9, mtime=0))
for name in ["atlas.png", "sky.png", *(p.name for p in work.glob("tile-*.png"))]:
    shutil.copy(work / name, world / name)
# The skin is baked at twice the size it is worn, so the texels average out.
skin = Image.open(work / "person.png").convert("RGB").resize((512, 512), Image.Resampling.BOX)
skin.quantize(255, dither=Image.Dither.NONE).save(world / "person.png", optimize=True)
