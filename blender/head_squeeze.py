# Makes a .glb about half as large by storing directions, texture places and bone weights in fewer bits (KHR_mesh_quantization).
# UV set 0 stays in 0..1; UV set 1 (metres of cloth) is stored as whole numbers of 0.2 mm, src/soldiers/blender.js turns it back.
import json, struct, os
import numpy as np
KIND = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def squeeze(path):
    b = open(path, 'rb').read(); before = len(b); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); D = b[20 + n + 8:]; A, V = J['accessors'], J['bufferViews']
    def read(i): a = A[i]; v = V[a['bufferView']]; k = WIDE[a['type']]; t = KIND[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(D, t, a['count'] * k, o).reshape(a['count'], k)
    use = {}
    for m in J['meshes']:
        for p in m['primitives']:
            for name, i in p['attributes'].items(): use[i] = name
            use[p['indices']] = 'INDEX'
    out, views = bytearray(), []
    for i, a in enumerate(A):
        x = read(i); name = use.get(i, ''); norm = False; tgt = None; stride = None; pad = lambda q, k: np.concatenate([q, np.zeros((len(q), k - q.shape[1]), q.dtype)], 1)
        if name == 'NORMAL': x = pad(np.round(np.clip(x, -1, 1) * 127).astype(np.int8), 4); norm = True; stride = 4; ct = 5120
        elif name == 'TANGENT': x = np.round(np.clip(x, -1, 1) * 127).astype(np.int8); norm = True; ct = 5120
        elif name == 'TEXCOORD_0': x = np.round(np.clip(x, 0, 1) * 65535).astype(np.uint16); norm = True; ct = 5123
        elif name == 'TEXCOORD_1': x = np.round(np.clip(x * 5000, -32767, 32767)).astype(np.int16); ct = 5122
        elif name == 'WEIGHTS_0': x = np.round(x * 255).astype(np.uint8); norm = True; ct = 5121
        elif name == '_FACE': x = np.round(np.clip(x, -1, 1) * 127).astype(np.int8); norm = True; ct = 5120
        elif name == '_EYE': x = pad(np.round(np.clip(x, -1, 1) * 32767).astype(np.int16), 4); norm = True; stride = 8; ct = 5122
        elif name == 'INDEX' and x.max() < 65535: x = x.astype(np.uint16); ct = 5123
        else: ct = a['componentType']
        while len(out) % 4: out.append(0)
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': x.nbytes}; out += x.tobytes(); views.append(v); a.update(bufferView=i, componentType=ct); a.pop('byteOffset', None)
        if stride: v['byteStride'] = stride
        if norm: a['normalized'] = True
        if name and name != 'POSITION' and name != 'INDEX': a.pop('min', None); a.pop('max', None)
    J['bufferViews'] = views; J['buffers'] = [{'byteLength': len(out)}]
    for k in ('extensionsUsed', 'extensionsRequired'): J[k] = sorted(set(J.get(k, []) + ['KHR_mesh_quantization']))
    while len(out) % 4: out.append(0)
    t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(path + '.new', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); os.replace(path + '.new', path); print('[squeezed]', os.path.basename(path), before // 1024, '->', os.path.getsize(path) // 1024, 'kB')
