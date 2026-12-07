import sys, os, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def make_contact_sheet(src_dir, out_path):
    files = sorted(f for f in glob.glob(os.path.join(src_dir, "*.png")) if not os.path.basename(f).startswith("contact_"))
    if not files:
        raise RuntimeError(f"No screenshots found in {src_dir}")
    # 1920x1080 sheet: 4 cols x 3 rows (10 stops + 2 slots or 5x2? 5 cols x 2 rows = 384x216 each; 4x3 = 480x270 -> wait: 1920/4=480, 1080/3=360, 480x270 fits 16:9 with 90px margin, OR 4x3 with 16:9 cells 468x263)
    # 4 cols x 3 rows on 1920x1080 gives large readable tiles (465x262 each + label bar)
    W, H = 1920, 1080
    cols, rows = 4, 3
    pad = 12
    cw = (W - pad * (cols + 1)) // cols
    ch = (H - pad * (rows + 1)) // rows
    label_h = 24
    img_h = min(ch - label_h, int(cw * 9 / 16))
    img_w = int(img_h * 16 / 9)
    sheet = Image.new("RGB", (W, H), (22, 26, 22))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 16)
    except Exception:
        font = ImageFont.load_default()
    for idx, fp in enumerate(files[:cols * rows]):
        r, c = divmod(idx, cols)
        x0 = pad + c * (cw + pad) + (cw - img_w) // 2
        y0 = pad + r * (ch + pad)
        im = Image.open(fp).convert("RGB").resize((img_w, img_h), Image.Resampling.LANCZOS)
        sheet.paste(im, (x0, y0))
        name = os.path.splitext(os.path.basename(fp))[0]
        draw.rectangle([x0, y0 + img_h, x0 + img_w, y0 + img_h + label_h], fill=(34, 44, 32))
        draw.text((x0 + 8, y0 + img_h + 4), name, fill=(235, 225, 195), font=font)
    sheet.save(out_path, optimize=True)
    print(f"Saved contact sheet ({len(files)} images) -> {out_path}")

def ssim_rgb(a, b):
    # Downsample slightly if needed? No, 1920x1080 numpy float32 box/gaussian window is fast (~0.2s per image)
    # Compute luminance Y (BT.709) + mean per-channel SSIM using 11x11 uniform/separable Gaussian kernel via PIL box blur or scipy-free numpy
    C1 = (0.01 * 255.0) ** 2
    C2 = (0.03 * 255.0) ** 2
    # Separable 11-tap Gaussian sigma=1.5
    k = np.exp(-0.5 * (np.arange(-5, 6) / 1.5) ** 2)
    k /= k.sum()
    def blur2d(arr):
        # Pad edge and convolve along axis 1 then axis 0
        tmp = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 5, mode='edge'), k, mode='valid'), 1, arr)
        return np.apply_along_axis(lambda v: np.convolve(np.pad(v, 5, mode='edge'), k, mode='valid'), 0, tmp)

    # Mask out top/bottom HUD clock-free? No, UI is deterministic, check full frame
    scores = []
    for ch in range(3):
        x = a[:, :, ch].astype(np.float64)
        y = b[:, :, ch].astype(np.float64)
        mu1 = blur2d(x)
        mu2 = blur2d(y)
        mu1_sq = mu1 * mu1
        mu2_sq = mu2 * mu2
        mu1_mu2 = mu1 * mu2
        s1_sq = blur2d(x * x) - mu1_sq
        s2_sq = blur2d(y * y) - mu2_sq
        s12 = blur2d(x * y) - mu1_mu2
        num = (2.0 * mu1_mu2 + C1) * (2.0 * s12 + C2)
        den = (mu1_sq + mu2_sq + C1) * (s1_sq + s2_sq + C2)
        scores.append(float(np.mean(num / den)))
    return float(np.mean(scores))

def compare_dirs(base_dir, cand_dir):
    files = sorted(f for f in glob.glob(os.path.join(base_dir, "*.png")) if not os.path.basename(f).startswith("contact_"))
    all_ok = True
    for fp in files:
        name = os.path.basename(fp)
        cp = os.path.join(cand_dir, name)
        if not os.path.exists(cp):
            print(f"MISSING: {name}")
            all_ok = False
            continue
        a = np.asarray(Image.open(fp).convert("RGB"))
        b = np.asarray(Image.open(cp).convert("RGB"))
        if a.shape != b.shape:
            print(f"SHAPE MISMATCH {name}: {a.shape} vs {b.shape}")
            all_ok = False
            continue
        s = ssim_rgb(a, b)
        status = "PASS" if s >= 0.99 else "FAIL"
        if s < 0.99:
            all_ok = False
        print(f"  {name}: SSIM = {s:.6f} [{status}]")
    return 0 if all_ok else 2

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "sheet":
        make_contact_sheet(sys.argv[2], sys.argv[3])
    elif cmd == "ssim":
        sys.exit(compare_dirs(sys.argv[2], sys.argv[3]))
    else:
        print("Usage: qa_images.py sheet <dir> <out.png> | ssim <base_dir> <cand_dir>")
        sys.exit(1)
