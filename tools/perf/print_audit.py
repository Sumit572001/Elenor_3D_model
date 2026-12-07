import json, sys
path = sys.argv[1] if len(sys.argv) > 1 else 'tools/perf/m0_audit.json'
d = json.load(open(path))
print('=== DISK ===')
print(json.dumps(d['disk'], indent=2))
print('\n=== PROFILES ===')
for p in d['profiles']:
    print(f"  {p['name']:20s} tier={p['profile']:4s} tex={p['texLevel']:4d} dpr={p['dpr']} canvas={p['canvas'][0]}x{p['canvas'][1]} px={p['pixelsPerFrame']:,} load={p['loadMs']}ms roomAvg={p['avgRoomSwitchMs']}ms gpuP50/95={p['gpuP50']}/{p['gpuP95']} syncP50/95={p['syncP50']}/{p['syncP95']} tris={p['peakTriangles']:,} dc={p['peakDrawCalls']} gpuMB={p['peakGpuMB']} texMB={p['peakTexMB']} err={p['errors']}")
print('\n=== PER-STOP (Desktop_1080p) ===')
for s in d['profiles'][0]['stops']:
    print(f"  {s['stop']:14s} switch={s['switchMs']:5d}ms dc={s['drawCalls']:3d} tris={s['triangles']:7,d} gpuMs={s['gpuMs']} syncMs={s['syncMs']} gpuMB={s['gpuMB']} texMB={s['texMB']}")
print('\n=== GPU TEXTURE/ARRAY INVENTORY ===')
for t in d['gpuInventory']:
    print(f"  {t['tag']:24s} {t['target']:9s} {t['w']}x{t['h']}x{t['d']} lv={t['levels']} {t['format']:12s} {t['gpuMB']:8.3f} MB")
print('\n=== GEOMETRY INVENTORY (VERTICES / TRIS BY CATEGORY) ===')
for k, v in d['flatGeometry'].items():
    cats = v.get('cats') or {}
    cat_tris = {ck: int(cv // 3) for ck, cv in sorted(cats.items(), key=lambda kv: -kv[1])}
    print(f"  {k:10s} verts={v.get('verts',0):8,d} tris={v.get('tris', v.get('verts',0)//3):7,d} cats_tris={cat_tris}")
