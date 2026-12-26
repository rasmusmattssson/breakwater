# Makes finished .glb files smaller without changing what is seen: points that differ only by a hair in their normal become one, and skinned bodies get their places in 16 bits too.
#   blender -b --factory-startup -P blender/intro_slim.py -- file.glb=8 other.glb=25        the number: normals closer than this many degrees are one
import sys, json, struct, math, numpy as np
T = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def slim(path, deg):
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); B = raw[28 + n:]; views, acc, blob = [], [], bytearray(); near = math.cos(math.radians(deg)); was = now = 0
    def rd(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); k = W[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * k
        return np.frombuffer(B, 'u1', st * a['count'], o).reshape(a['count'], st)[:, :t.itemsize * k].copy().view(t).reshape(-1, k)
    def put(x, comp, typ, norm=False, target=34962, stride=0, extra=None):
        while len(blob) % 4: blob.append(0)
        v = dict(buffer=0, byteOffset=len(blob), byteLength=x.nbytes); v.update({'target': target} if target else {}); v.update({'byteStride': stride} if stride else {}); views.append(v); blob.extend(np.ascontiguousarray(x).tobytes())
        acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(x), type=typ, **({'normalized': True} if norm else {}), **(extra or {}))); return len(acc) - 1
    skinof = {nd['mesh']: nd['skin'] for nd in J['nodes'] if 'skin' in nd and 'mesh' in nd}; scale = {}
    for mi, me in enumerate(J['meshes']):
        prims = []; big = max(float(np.abs(rd(p['attributes']['POSITION'])).max()) for p in me['primitives']) * 1.0001 if mi in skinof else 1.
        if mi in skinof and J['accessors'][me['primitives'][0]['attributes']['POSITION']]['componentType'] == 5126: scale[skinof[mi]] = big
        for p in me['primitives']:
            A = {k: rd(i) for k, i in p['attributes'].items()}; I = rd(p['indices']).ravel().astype('i8'); N = A['NORMAL'][:, :3].astype('f4'); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); was += len(N)
            key = np.concatenate([A[k][:, :3].astype('f8') if k == 'POSITION' else np.round(A[k] / 24.) if k == 'TEXCOORD_0' else A[k].astype('f8') for k in A if k != 'NORMAL'], 1); _, g = np.unique(key, axis=0, return_inverse=True); g = g.ravel(); order = np.argsort(g, kind='stable'); to = np.empty(len(N), 'i8'); keep = []; sums = []
            i = 0
            while i < len(order): # points in the same place: gather those whose normals agree
                j = i
                while j < len(order) and g[order[j]] == g[order[i]]: j += 1
                mine = []
                for q in order[i:j]:
                    best = max(mine, key=lambda c: float(N[q] @ sums[c]) / float(np.linalg.norm(sums[c])), default=None)
                    if best is not None and float(N[q] @ sums[best]) / float(np.linalg.norm(sums[best])) > near: to[q] = best; sums[best] = sums[best] + N[q]
                    else: to[q] = len(keep); mine.append(len(keep)); keep.append(q); sums.append(N[q].copy())
                i = j
            keep = np.array(keep); S = np.array(sums); S /= np.linalg.norm(S, axis=1, keepdims=True); I = to[I]; first = np.full(len(keep), -1, 'i8'); seq = np.unique(I, return_index=True); rank = np.argsort(np.argsort(seq[1])); first[seq[0]] = rank; use = seq[0][np.argsort(seq[1])]; I = first[I]; keep, S = keep[use], S[use]; now += len(keep); new = {}
            for k, x in A.items():
                x = x[keep]; a = J['accessors'][p['attributes'][k]]
                if k == 'NORMAL': q = np.zeros((len(x), 4), 'i1'); q[:, :3] = np.round(S * 127); new[k] = put(q, 5120, 'VEC3', True, stride=4)
                elif k == 'POSITION':
                    q = np.zeros((len(x), 4), 'i2'); q[:, :3] = np.round(x / big * 32767) if a['componentType'] == 5126 else x; new[k] = put(q, 5122, 'VEC3', True, stride=8, extra=dict(min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist()))
                else: new[k] = put(x, a['componentType'], a['type'], a.get('normalized', False), stride=(x.nbytes // len(x)) if x.nbytes // len(x) % 4 == 0 else 0)
            assert len(keep) < 65536; q = {'attributes': new, 'indices': put(I.astype('u2')[:, None], 5123, 'SCALAR', target=34963)}; q.update({'material': p['material']} if 'material' in p else {}); prims.append(q)
        me['primitives'] = prims
    for i, sk in enumerate(J.get('skins', [])): # the bones undo the size the body was stored with
        M = rd(sk['inverseBindMatrices']).astype('f4'); s = scale.get(i, 1.); M[:, :12] *= s; sk['inverseBindMatrices'] = put(M, 5126, 'MAT4', target=0)
    while len(blob) % 4: blob.append(0)
    J.update(accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); out = b'glTF' + struct.pack('<II', 2, 28 + len(j) + len(blob)) + struct.pack('<I', len(j)) + b'JSON' + j + struct.pack('<I', len(blob)) + b'BIN\0' + bytes(blob)
    if len(out) < len(raw): open(path, 'wb').write(out)
    print('[slim]', path.split('/')[-1], len(raw) // 1000, '->', len(out) // 1000, 'kB, points', was, '->', now, flush=True)
for a in sys.argv[sys.argv.index('--') + 1:]: f, d = a.rsplit('=', 1); slim(f, float(d))
