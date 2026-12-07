import os
from PIL import Image

PUB = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../frontend/public'))

def resize_half(src, dst, max_dim=1024, quality=84):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with Image.open(src) as im:
        w = max(1, round(im.width * 0.5))
        h = max(1, round(im.height * 0.5))
        if max_dim and max(w, h) > max_dim:
            sc = max_dim / max(w, h)
            w, h = max(1, round(w * sc)), max(1, round(h * sc))
        out = im.resize((w, h), Image.Resampling.LANCZOS)
        ext = os.path.splitext(dst)[1].lower()
        if ext == '.webp':
            out.save(dst, 'WEBP', quality=quality, method=6)
        elif ext in ('.jpg', '.jpeg'):
            if out.mode in ('RGBA', 'LA', 'P'):
                out = out.convert('RGB')
            out.save(dst, 'JPEG', quality=quality, optimize=True, progressive=True)
        elif ext == '.png':
            out.save(dst, 'PNG', optimize=True)
        print(f"  {os.path.relpath(src, PUB)} ({im.width}x{im.height}) -> {os.path.relpath(dst, PUB)} ({w}x{h}, {os.path.getsize(dst)/1024:.1f} KB)")

print("Posters (50%):")
resize_half(os.path.join(PUB, 'poster_land.webp'), os.path.join(PUB, 'poster_land_50.webp'), max_dim=1024, quality=82)
resize_half(os.path.join(PUB, 'poster_port.webp'), os.path.join(PUB, 'poster_port_50.webp'), max_dim=1024, quality=82)

print("Core phone UI/atlas assets (50%, <=1024):")
core_dir = os.path.join(PUB, 'assets/v11/core')
core_phone = os.path.join(core_dir, 'phone')
for fn, md in [('logo.png', 1024), ('logoHi.webp', 1024), ('motif.png', 1024), ('nyatiWord.webp', 1024), ('treesHalf.webp', 1024), ('palm.webp', 512), ('canopy.jpg', 512), ('aerial.jpg', 512)]:
    resize_half(os.path.join(core_dir, fn), os.path.join(core_phone, fn), max_dim=md, quality=84)

print("Plan & UI images (50%, <=1024):")
img_dir = os.path.join(PUB, 'assets/v11/img')
img_phone = os.path.join(img_dir, 'phone')
for fn in sorted(os.listdir(img_dir)):
    p = os.path.join(img_dir, fn)
    if os.path.isfile(p) and fn.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
        resize_half(p, os.path.join(img_phone, fn), max_dim=1024, quality=82)
