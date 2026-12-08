# Elenor 3D Tour — Performance Measurements & M0 Audit

## Environment & Test Matrix
- **Host machine:** Windows (Intel(R) Iris(R) Xe Graphics, Direct3D11 ANGLE, Chrome Headless `--headless=new`).
- **Real vs Emulated:**
  - `Desktop 1920×1080 (high)`: **Real** Windows Chrome + Intel Iris Xe GPU.
  - `Laptop 1366×768 (mid)`: **Emulated** viewport in Windows Chrome (`1366×768 @1x`).
  - `iPad 820×1180 @2x`: **Emulated** touch tablet (`820×1180 @2x`, `hasTouch: true`).
  - `iPhone 390×844 @3x`: **Emulated** mobile (`390×844 @3x`, `hasTouch: true`, `isMobile: true`).
  - `Android 360×800 @2.75x (4× CPU)`: **Emulated** mid-range Android (`360×800 @2.75x`, `hasTouch: true`, `isMobile: true`, CDP `Emulation.setCPUThrottlingRate: 4`).
  - `Mac Chrome / Mac Safari / real iOS & Android`: *N/A on this Windows host (to be verified on real devices in Finish checklist).*

---

## Milestone Summary Table

> Metrics captured via `?debug` WebGL2 wrapper (`EXT_disjoint_timer_query_webgl2` for GPU ms p50/p95 + `Run test` scripted flow: `ext:aerial → front → back → roof → u45:living → bedroom → kitchen → bath → lobby → plan → front`).

| Milestone | Device / Profile | Real / Emulated | Download MB (Hosted / Single) | Texture GPU MB | Total GPU MB | Peak Draw Calls | Peak Triangles Drawn | GPU ms (p50 / p95) | Pixels / Frame | Load Time (ms) | Avg Room-Change (ms) | Quality Guard SSIM (vs Baseline) |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **M0 Baseline** | Desktop 1920×1080 (`high`, 4K) | Real (Win Chrome / Iris Xe) | 60.38 / 71.66 | 1921.7 | 2164.6 | 59 | 686,478 | 176.5 / 294.0 | 1,943,040 | 45,304 | 5,395 | 0.9924–0.9950 (PASS) |
| **M0 Baseline** | Laptop 1366×768 (`mid`, 2K) | Emulated | 60.38 / 71.66 | 732.0 | 876.8 | 54 | 643,201 | 77.3 / 108.7 | 956,200 | 20,957 | 9,222 | — |
| **M0 Baseline** | iPad 820×1180 @2x (`low`, 2K) | Emulated | 60.38 / 71.66 | 729.5 | 847.2 | 59 | 522,907 | 130.5 / 178.2 | 2,051,640 | 20,663 | 5,180 | — |
| **M0 Baseline** | iPhone 390×844 @3x (`low`, 1K) | Emulated | 60.38 / 71.66 | 227.2 | 307.1 | 44 | 322,870 | 29.5 / 43.6 | 372,801 | 15,096 | 3,920 | — |
| **M0 Baseline** | Android 360×800 @2.75x 4×CPU (`low`, 1K) | Emulated | 60.38 / 71.66 | 224.6 | 302.9 | 44 | 322,870 | 29.3 / 52.0 | 325,116 | 19,266 | 4,214 | — |
| **M1 DPR+Canvas** | Desktop 1920×1080 (`high`, 4K) | Real (Win Chrome / Iris Xe) | 62.56 / 71.66 | 1921.7 | 2164.6 | 59 | 686,478 | 161.0 / 243.6 | 1,943,040 | 21,270 | 3,999 | 0.9905–0.9948 (PASS) |
| **M1 DPR+Canvas** | Laptop 1366×768 (`mid`, 2K) | Emulated | 62.56 / 71.66 | 732.0 | 876.8 | 54 | 643,201 | 75.6 / 119.5 | 956,200 | 16,549 | 6,386 | — |
| **M1 DPR+Canvas** | iPad 820×1180 @2x (`low`, 2K) | Emulated | 62.56 / 71.66 | 749.2 | 889.5 | 59 | 522,907 | 144.9 / 206.2 | 2,051,640 | 18,899 | 4,595 | — |
| **M1 DPR+Canvas** | iPhone 390×844 @3x (`low`, 1K) | Emulated | 62.56 / 71.66 | 182.0 | 266.4 | 44 | 322,870 | 45.6 / 76.0 *(rest 1.5×)* | 693,225 *(rest)* / 308,100 *(move 1×)* | 14,562 | 4,637 | — |
| **M1 DPR+Canvas** | Android 360×800 @2.75x 4×CPU (`low`, 1K) | Emulated | 62.56 / 71.66 | 177.2 | 265.7 | 44 | 322,870 | 40.0 / 54.9 *(rest 1.5×)* | 604,260 *(rest)* / 268,920 *(move 1×)* | 18,605 | 4,656 | — |
| **M2 Geometry+Cull** | Desktop 1920×1080 (`high`, 4K) | Real (Win Chrome / Iris Xe) | 62.57 / 71.66 | 1921.7 | 2159.6 | 551 | 506,921 | 144.33 / 201.81 | 1,943,040 | 27,109 | 3,544 | 0.9903–0.9948 (PASS) |
| **M2 Geometry+Cull** | Laptop 1366×768 (`mid`, 2K) | Emulated | 62.57 / 71.66 | 732.0 | 871.8 | 551 | 506,921 | 69.12 / 100.70 | 956,200 | 17,838 | 5,260 | — |
| **M2 Geometry+Cull** | iPad 820×1180 @2x (`low`, 2K) | Emulated | 62.57 / 71.66 | 749.2 | 862.4 | 235 | **148,470** | 147.54 / 172.32 | 2,051,640 | 20,544 | 4,376 | — |
| **M2 Geometry+Cull** | iPhone 390×844 @3x (`low`, 1K) | Emulated | 62.57 / 71.66 | 182.0 | 246.6 | 230 | **141,310** *(rooms 39k–106k)* | 48.72 / 65.03 *(rest 1.5×)* | 693,225 *(rest)* / 308,100 *(move 1×)* | 15,136 | 4,410 | — |
| **M2 Geometry+Cull** | Android 360×800 @2.75x 4×CPU (`low`, 1K) | Emulated | 62.57 / 71.66 | 177.2 | 238.6 | 230 | **140,095** | 46.49 / 66.00 *(rest 1.5×)* | 604,260 *(rest)* / 268,920 *(move 1×)* | 17,855 | 4,406 | — |
| **M3 Memory+Load** | Desktop 1920×1080 (`high`, 4K) | Real (Win Chrome / Iris Xe) | 62.59 *(shell 2.84)* / 82.05 | 1921.7 | 2159.6 | 551 | 506,921 | 153.14 / 223.00 | 1,943,040 | 41,446 | 4,170 | **0.9927–0.9950 (PASS)** |
| **M3 Memory+Load** | Laptop 1366×768 (`mid`, 2K) | Emulated | 62.59 *(shell 2.84)* / 82.05 | 732.0 | 871.8 | 551 | 506,921 | 65.15 / 128.54 | 956,200 | 16,457 | 5,031 | — |
| **M3 Memory+Load** | iPad 820×1180 @2x (`low`, 2K) | Emulated | 62.59 *(shell 2.84)* / 82.05 | 749.2 | 862.4 | 235 | 148,470 | 122.59 / 187.98 | 2,051,640 | 17,082 | 4,475 | — |
| **M3 Memory+Load** | iPhone 390×844 @3x (`low`, 1K) | Emulated | 62.59 *(shell 2.84)* / 82.05 | 135.3 | **160.9** *(rooms 140.0–150.3)* | 230 | 141,310 | 41.78 / 55.27 | 693,225 *(rest)* / 308,100 *(move 1×)* | 14,688 | 4,980 *(prefetch 301)* | — |
| **M3 Memory+Load** | Android 360×800 @2.75x 4×CPU (`low`, 1K) | Emulated | 62.59 *(shell 2.84)* / 82.05 | 132.5 | **158.5** *(rooms 137.6–147.3)* | 230 | 140,095 | 35.77 / 54.67 | 604,260 *(rest)* / 268,920 *(move 1×)* | 19,993 | 6,912 | — |
| **M4 KTX2/Basis** | Desktop 1920×1080 (`high`, 4K) | Real (Win Chrome / Iris Xe) | 85.73 *(shell 2.84)* / 112.37 | 1909.7 | 2147.6 | 551 | 506,921 | 145.27 / 251.38 | 1,943,040 | 31,160 | 7,506 | **0.9901–0.9949 (PASS)** |
| **M4 KTX2/Basis** | Laptop 1366×768 (`mid`, 2K KTX2 `BC7`) | Emulated | 85.73 *(shell 2.84)* / 112.37 | **368.0** *(mat arrays 90.7)* | **511.8** *(down from 871.8)* | 551 | 506,921 | 71.14 / 119.72 | 956,200 | 18,539 | 5,293 | — |
| **M4 KTX2/Basis** | iPad 820×1180 @2x (`low`, 2K KTX2 `BC7`) | Emulated | 85.73 *(shell 2.84)* / 112.37 | **385.2** *(mat arrays 90.7)* | **497.5** *(down from 862.4)* | 235 | 148,470 | 126.87 / 198.87 | 2,051,640 | 19,250 | 4,216 | — |
| **M4 KTX2/Basis** | iPhone 390×844 @3x (`low`, 1K KTX2 `BC7`) | Emulated | 85.73 *(shell 2.84)* / 112.37 | **63.3** *(mat arrays 22.7)* | **109.5** *(down from 160.9)* | 230 | 141,310 | 47.78 / 65.49 | 693,225 *(rest)* / 308,100 *(move 1×)* | 16,871 | 4,622 | — |
| **M4 KTX2/Basis** | Android 360×800 @2.75x 4×CPU (`low`, 1K KTX2 `BC7`) | Emulated | 85.73 *(shell 2.84)* / 112.37 | **60.5** *(mat arrays 22.7)* | **106.5** *(down from 158.5)* | 230 | 140,095 | 38.14 / 50.23 | 604,260 *(rest)* / 268,920 *(move 1×)* | 22,540 | 4,217 | — |
| **M5 Shaders+Boot** | Desktop 1920×1080 (`high`, 4K) | Real (Win Chrome / Iris Xe) | 85.73 / 112.37 | 1909.7 | 2147.6 | 553 | 506,921 | **136.48 / 201.38** | 1,943,040 | 28,149 | **1,739** *(down from 7,506, -76.8%)* | **0.9902–0.9946 (PASS)** |
| **M5 Shaders+Boot** | Laptop 1366×768 (`mid`, 2K KTX2 `BC7`) | Emulated | 85.73 / 112.37 | 370.7 | 514.7 | 553 | 505,911 | **40.69 / 67** *(down from 71.14 / 119.72, -42.8%)* | 956,200 | 20,214 | 7,713 | — |
| **M5 Shaders+Boot** | iPad 820×1180 @2x (`low`, 2K KTX2 `BC7`) | Emulated | 85.73 / 112.37 | 385.2 | 502.4 | 236 | 148,470 | **94.94 / 179.44** | 2,051,640 | 20,618 | 6,660 | — |
| **M5 Shaders+Boot** | iPhone 390×844 @3x (`low`, 1K KTX2 `BC7`) | Emulated | 85.73 / 112.37 | 66.3 *(60.6 at rest)* | 112.7 *(92.1 at rest)* | 231 | 141,310 | **31.73 / 50.72** *(down from 47.78 / 65.49)* | 693,225 | 17,137 | 6,496 | — |
| **M5 Shaders+Boot** | Android 360×800 @2.75x 4×CPU (`low`, 1K KTX2 `BC7`) | Emulated | 85.73 / 112.37 | 63.5 | 109.7 | 231 | 140,095 | **17.37 / 39.58** *(down from 38.14 / 50.23, -54.5%)* | 604,260 | **13,834** *(down from 22,540, -38.6%)* | 4,774 | — |

### Visibly Worse List (Desktop Quality Guard)
- **M0 Baseline:** *(Empty — no visual changes; all 10 desktop 1080p stops pass SSIM ≥ 0.99.)*
- **M1 DPR+Canvas:** *(Empty — desktop cap 2 unchanged; all 10 desktop 1080p stops pass SSIM ≥ 0.99. On phones, rest stills are sharper at `1.5×` DPR vs M0's `1.1×`, adaptive `1.0×` while moving if `fps < 45`, `0` textures/FBOs > `2048²`, and Spector.js verified `585×1185 → 9×18` render-target chain.)*
- **M2 Geometry+Cull:** *(Empty — desktop `high`/`mid` tessellation unchanged; all 10 desktop 1080p stops pass SSIM 0.9903–0.9948 ≥ 0.99. On phones, peak triangles drawn cut from `322,870` to `141,310` (`ext`) and `39,456–106,354` across rooms (`< 250k` target achieved) via per-profile `lowGeo`, hardware instancing for repeated furniture/cushions/pillows/plants, room-merged material buffers, closed-room culling, and `hasWin` exterior skip when inside rooms without exterior glazing. Optional Blender normal bake skipped — Windows host without Blender.)*
- **M3 Memory+Load:** *(Empty — desktop visuals identical; all 10 desktop 1080p stops pass SSIM 0.9927–0.9950 ≥ 0.99. On phones (`iPhone`/`Android`), interior GPU VRAM drops to `137.6–150.3 MB` (`148.3 MB` in living/bedroom/kitchen, `140.0 MB` in plan; exterior peak `158.5–160.9 MB` down from `238.6–246.6 MB`, waiting on M4 KTX2 to compress the 90.7 MB `1024px` material arrays). Eviction cleanup drops `GEO`/VAO/FBO/RT/cube/inactive TOD textures; idle-sliced `u65d` prefetch runs at `max 16.6 ms` RAF (`0` frames `> 50 ms`) and cuts prefetched room switch to `301 ms`. Hosted build splits into `2.84 MB` first-view shell + 8 hashed unit chunks + 2 hashed exterior-zone chunks; single-file `Nyati_Elenor_3D_Virtual_Tour.html` (`82.05 MB`) uses gzip payloads unpacked in staged order via `DecompressionStream` with pure-JS RFC 1951 fallback, verified clean on `file://`.)*
- **M4 KTX2/Basis:** *(Empty — 4K textures & 8K dusk sky preserved untouched for `high` desktop profile; all 10 desktop 1080p stops pass SSIM `0.9901–0.9949 ≥ 0.99` with `0` console errors. Compressed `512` (`tex512.ktx2.bin`), `1K` (`tex/1k_ktx2/`), `2K` (`tex/2k_ktx2/`), and `2K`/`4K` skies (`sky/*_{2k,4k}.ktx2`) via local WASM `ktx2-encoder` (`58/58` files, UASTC+zstd for cutout/high-relief height layers & `studio_2k`, ETC1S with full mipmaps + sRGB DFD metadata for smooth albedo/skies). Local `basis/basis_transcoder.{js,wasm}` serves both hosted build & offline `Nyati_Elenor_3D_Virtual_Tour.html` (`file://` verified `0` errors under native `DecompressionStream` and JS inflate fallback). GPU uploads compressed `TEXTURE_2D_ARRAY` (`BC7` / `ASTC 4×4` / `ETC2` / `BC3` / `RGBA32` fallback), cutting material-array VRAM **75.0%** (`362.7 → 90.7 MB` at 2K on Laptop/iPad; `90.7 → 22.7 MB` at 1K on iPhone/Android), dropping total GPU peak to `106.5–109.5 MB` on phones and `497.5–511.8 MB` on iPad/Laptop.)*
- **M5 Shaders+Boot:** *(Empty — all 10 desktop 1080p stops pass SSIM `0.9902–0.9946 ≥ 0.99` with `0` console errors and `0` unused `<link rel="preload">` warnings. Split `GLSL_SKY` behind `#ifdef SKY_BG`/`SKY_MARCH` (fast sky `s1`/`s0` without `cityView` 110×4 DDA loop; marching `s1m`/`s0m` compiled in background after `S.ready`), specialized `FS_MAIN` (`INT_PASS`/`V6_PASS` stripping interior PBR helpers/lighting on exterior while retaining `pl[8]`/`sp[24]` for `planScene`, and stripping `uCut` + legacy fallback on HDR interiors), split `MAT_GROUPS[5]` (14 mats → 2 groups, `9` total exterior groups `me1:0..8`), raised `pumpNow()` concurrency `2 → 4`, moved `pCloudV`/`pFAO` to lazy init, and overlapped `tex512.ktx2.bin` + `dusk_2k.ktx2` fetch with shader compilation. Cold compile timings improved sharply (`shader s1` `43,277 → 8,779 ms`, `me1:5` `36,051 → 15,494 ms`, `mi1:int` `102,090 → 77,672 ms`), cutting GPU p50 by `-42.8%` on Laptop (`71.14 → 40.69 ms`), `-54.5%` on Android (`38.14 → 17.37 ms`), `-33.6%` on iPhone (`47.78 → 31.73 ms`), and Desktop avg room switch by `-76.8%` (`7,506 → 1,739 ms`); offline `Nyati_Elenor_3D_Virtual_Tour.html` verified `0` errors on `file://` under both `DecompressionStream` and JS inflate fallback.)*

---

## M0 Audit: Top 10 Biggest Costs

1. **Uncompressed RGBA8/SRGB8_ALPHA8 Material Texture Arrays (`matArrayA` + `matArrayB`):**
   - On `high` (4K): **1,450.67 MB VRAM** (`768.00 MB` + `682.67 MB` across 17 × 4096×4096×mip layers). Even on `mid`/iPad (2K): **362.67 MB**; on phones (1K): **90.67 MB**. Target for **M4 (KTX2/Basis)** (`≥ 70%` VRAM cut).
2. **Oversized `atlas` Canvas Texture (`4096×5120` RGBA8 + mips):**
   - **106.67 MB GPU VRAM** on desktop/iPad (`26.67 MB` on phones at `2048×2560`), using uncompressed `RGBA8` even though most regions are opaque signage/sprites.
3. **8K Sky Panorama (`skyPano:dusk` `8192×2048` SRGB8_ALPHA8 + mips):**
   - **85.33 MB GPU VRAM** on desktop (`4K`/`2K` kept alongside other TOD skies, adding ~16 MB more).
4. **HDR Outlook Cube (`outlookCube:1280` `1280×1280×6` `RGBA16F`):**
   - **75.00 MB GPU VRAM** on `high` (`48 MB` at `1024`, `27 MB` at `768`, `12 MB` at `512` on phone) + **6 × 4× MSAA** full exterior render cost on room entry (`u45:living` first switch took **21,532 ms** on desktop!).
5. **Uncompressed 4K Shadow Depth Map (`4096×4096` `DEPTH24`):**
   - **64.00 MB GPU VRAM** on `high` (`36 MB` at `3072` on `mid`, `16 MB` at `2048` on `low`).
6. **Full-Screen `RGBA16F` Render Targets & Accumulation Buffers (`rt:col`, `acc:ldr`, `acc:buf`, `acc:taa`):**
   - **66.7 MB GPU VRAM** at `1920×1012` (`14.82 MB × 4` + `7.41 MB` depth + half-res AO/bloom/reflection targets + MSAA renderbuffers = **~150+ MB** total FBO/RB cost; on iPad @1.5x `1230×1668` = **2.05 Mpx/frame**, higher pixel count than 1080p desktop!).
7. **High-Tessellation Flat Geometry (Up to 430k tris / 1.29M verts per unit):**
   - `u45` is **258,044 tris** (`774,132` verts); `u65d` is **430,780 tris** (`1,292,340` verts). Driven heavily by `upholstery` (`pillow()`, `arcShell()`), `bedding` (`cloth()`), `decor` (`rbox()`, `lathe()`), and `curtains` (`pleat()`). No room-by-room occlusion culling (`u45:bath` draws **405,160 tris** including mirror pass + adjacent rooms!).
8. **Synchronous Flat Generation + GPU Upload + Multi-Pass Capture on Room Entry:**
   - First interior stop (`u45:living`) takes **15–28 seconds** (shader `mi1:int` compile + `flatGeo` JS build + `uploadChunked` + `captureOut` 6×4×MSAA faces + `captureCube` 6 faces + depth maps). Even subsequent room changes take **1.3–1.5 s** on desktop and **3.9–6.9 s** on phones/laptop.
9. **Monolithic Hosted & Offline Download Size (`60.38 MB` Hosted / `71.66 MB` Single HTML):**
   - All 4K/2K/1K textures (`39.32 MB` on disk), offline shots (`9.77 MB`), and plan images (`5.42 MB`) sit unsplit in `assets/v11/`.
10. **iPad & Phone Pixel / Render-Target Budget:**
    - `iPad 820×1180 @2x` renders at **`1230×1668` (`2.05 Mpx`)** — MORE pixels than `1920×1012` desktop (`1.94 Mpx`)! Combined with `low` tier `2048px` textures, iPad hits **847.2 MB GPU** and **130.5 / 178.2 ms GPU time** (~6–7 fps).

---

## M0 Texture & Render Target Inventory (Desktop `high`, 4K)

| Tag / Asset | Target | Dimensions | Mips | Format | GPU MB | Disk MB (4K / 2K / 1K) | Where Used |
|---|---|---|---:|---|---:|---:|---|
| `matArrayB` (9 layers: 8 height + `trees_imp`) | `2D_ARRAY` | 4096×4096×9 | 13 | `SRGB8_ALPHA8` | **768.00** | 12.1 (2K `_h`) + 0.85 (`trees_imp`) | Main exterior & interior shaders (`uTB`) |
| `matArrayA` (8 layers: materials 0–7 albedo) | `2D_ARRAY` | 4096×4096×8 | 13 | `SRGB8_ALPHA8` | **682.67** | 15.8 (4K) / 6.3 (2K) / 1.9 (1K) | Main exterior & interior shaders (`uTA`) |
| `atlas` (logos, art, foliage/grass/flower, photo trees) | `2D` | 4096×5120 | 13 | `RGBA` | **106.67** | ~2.1 MB (`trees.webp`, `canopy`, `aerial`, `palm`, logos) | Exterior & interior (`uAtlas`) |
| `skyPano:dusk` | `2D` | 8192×2048 | 14 | `SRGB8_ALPHA8` | **85.33** | 0.39 (`dusk_8k.webp`) | Sky dome (`uPano`) |
| `outlookCube` (window view cubemap) | `CUBE` | 1280×1280×6 | 1 | `RGBA16F` | **75.00** | procedural render | Interior windows (`uOut`) |
| `shadow` (sun shadow depth map) | `2D` | 4096×4096 | 1 | `DEPTH24` | **64.00** | procedural render | Directional sun shadow (`uShadow`) |
| `rt:col` + `acc:ldr` + `acc:buf` + `acc:taa` (4× full-res HDR) | `2D` | 1920×1012 (×4) | 1 | `RGBA16F` | **59.30** | render targets | Main HDR, TAA & still accumulation |
| `roomCube` (interior reflection probe) | `CUBE` | 384×384×6 | 9 | `RGBA16F` | **9.00** | procedural render | Interior specular reflections (`uCube`) |
| `rt:dep` (resolved depth) | `2D` | 1920×1012 | 1 | `DEPTH24` | **7.41** | render target | SSAO, clouds, TAA reprojection |
| `skyPano:night` + `day` + `studio` | `2D` | 2048×512 (×3) | 12 | `SRGB8_ALPHA8` | **16.00** | ~0.61 (`2k` webps) | TOD / 3D Plan skyboxes |
| `skyCard:dusk` + `skyCard:night` | `2D` | 1600×614 / 1400×354 | 11 | `RGBA` | **7.52** | ~0.16 (`sky_*.jpg`) | Horizon sky backdrop |
| `occluder` + `occluderBot` + `skyVisDepth` | `2D` | 1024×1024 (×3) | 1 | `DEPTH24` | **12.00** | procedural render | Interior v6 light transport |
| `extProbe0` + `extProbe1` | `CUBE` | 256×256×6 (×2) | 9 | `RGBA16F` | **8.00** | procedural render | Exterior facade reflections |
| `rt:ao0`, `rt:ao1`, `rt:bloom0`, `rt:floorRefl`, `rt:mirrorRefl` | `2D` | 960×506 (×5) | 1 | `RGBA16F` | **18.53** | render targets | Half-res SSAO, bloom mip0, planar floor/mirror |
| `floorAO` | `2D` | 512×512 | 1 | `RGBA8` | **1.00** | procedural render | Interior floor contact AO |
| `rt:bloom1..5` | `2D` | 480×253 → 30×15 | 1 | `RGBA16F` | **1.23** | render targets | Bloom mip chain |
| **Disk-only (on-demand):** `shots/` (45 files × 2K/4K) | — | up to 2560×1440 | — | WebP | 0 until opened | **9.77 MB** | "Render" mode stills |
| **Disk-only (on-demand):** `img/` (`plan27..52`, renders) | — | various | — | JPG | 0 until opened | **5.42 MB** | Unit plans & brochure modals |
| **Disk-only:** `gi/u45_day.png` | `CUBE` (+X) | 512×512 | 1 | `RGBA8` | 1.50 (day only) | **0.19 MB** | Baked GI probes for `u45:day` |

*(Hosted disk breakdown: `assets/v11/tex` = 39.32 MB, `shots` = 9.77 MB, `img` = 5.42 MB, `core` = 1.95 MB, `app` JS/CSS = 1.78 MB, `sky` = 1.00 MB, `tex512.bin` = 0.66 MB, `gi` = 0.19 MB, `posters/icons` = 0.26 MB → **60.38 MB total**.)*

---

## M0 Geometry Inventory (Vertices & Triangles by Category)

| Scene / Unit | Total Vertices | Total Triangles | `upholstery` (tris) | `decor` (tris) | `bedding` (tris) | `walls` (tris) | `curtains` (tris) | `plants` (tris) | `trees` (tris) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Exterior (`ext`)** | 988,494 | 329,498 | — | — | — | *(buildings/site/ctx: 309,030)* | — | 15,432 | 5,036 |
| **3 BHK (`u3`)** | 640,206 | 213,402 | 59,004 | 43,716 | 39,354 | 41,844 | 24,700 | 4,784 | 0 |
| **3.5 BHK (`u35`)** | 663,210 | 221,070 | 68,132 | 41,612 | 40,842 | 42,232 | 23,608 | 4,644 | 0 |
| **4 BHK (`u4`)** | 769,182 | 256,394 | 68,620 | 51,196 | 51,588 | 49,118 | 31,068 | 4,804 | 0 |
| **4.5 BHK (`u45`)** | 774,132 | 258,044 | 59,764 | 55,908 | 55,102 | 52,638 | 29,808 | 4,824 | 0 |
| **4.5 BHK Grand (`u45g`)** | 857,658 | 285,886 | 73,568 | 62,808 | 55,004 | 57,798 | 31,964 | 4,744 | 0 |
| **5.5 BHK (`u55`)** | 902,928 | 300,976 | 69,380 | 63,436 | 67,412 | 60,368 | 35,616 | 4,764 | 0 |
| **4.5 BHK Duplex (`u45d`)** | 936,954 | 312,318 | 109,020 | 48,280 | 54,044 | 51,906 | 42,572 | 6,496 | 0 |
| **6.5 BHK Duplex (`u65d`)** | 1,292,340 | 430,780 | 145,892 | 73,148 | 81,438 | 72,014 | 51,892 | 6,396 | 0 |
