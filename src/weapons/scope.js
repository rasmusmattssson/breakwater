import * as THREE from 'three'

/** Full-screen scope picture, drawn last in the view scene so it goes through the same bloom and grade as the world. */
export function createScope(viewScene) {
  const u = { uAspect: { value: 1.6 }, uA: { value: 0 }, uOpen: { value: 0 }, uShift: { value: new THREE.Vector2() }, uTilt: { value: 0 }, uGlow: { value: 1 } }
  const m = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */`
      varying vec2 p; uniform float uAspect, uA, uOpen, uTilt, uGlow; uniform vec2 uShift;
      float line(float d, float w){ float a = fwidth(d) * .75; return 1. - smoothstep(w - a, w + a, abs(d)); }
      void main(){
        vec2 q = vec2(p.x * uAspect, p.y); float R = .90, r = length(q);
        float tube = smoothstep(R - .006, R + .004, r);
        float eye = smoothstep(.62, 1.02, length(q - uShift * 2.2) / R + (1. - uOpen) * 1.1);   // eye box shadow slides with movement
        float dark = clamp(tube + eye * eye * .97, 0., 1.);
        float c = cos(uTilt), s = sin(uTilt); vec2 k = mat2(c, -s, s, c) * q; vec2 a = abs(k);
        float t = .0013, inside = 1. - tube, ink = 0.;
        ink = max(ink, line(k.y, t) * step(.018, a.x)); ink = max(ink, line(k.x, t) * step(.018, a.y));
        ink = max(ink, line(k.y, .0062) * step(.42, a.x)); ink = max(ink, line(k.x, .0062) * step(.42, -k.y)); 
        float mil = .07; vec2 g = abs(fract(a / mil + .5) - .5) * mil; vec2 n = floor(a / mil + .5);
        float major = step(.5, abs(mod(n.x, 2.) - 1.)) , majorY = step(.5, abs(mod(n.y, 2.) - 1.));
        ink = max(ink, line(g.x, t) * step(a.y, mix(.0125, .0075, major)) * step(.5, n.x) * step(a.x, .41));
        ink = max(ink, line(g.y, t) * step(a.x, mix(.0125, .0075, majorY)) * step(.5, n.y) * step(a.y, .41));
        // holdover tree under the centre
        float row = n.y, hw = row * .026; ink = max(ink, line(g.y, t * .8) * step(k.y, 0.) * step(a.x, hw) * step(1.5, row) * step(row, 5.5) * step(.5, fract(a.x / .02 + .25)) );
        ink *= inside;
        float dotr = 1. - smoothstep(.0028, .0028 + fwidth(r) * 1.5, r), cross = max(line(k.x, t) * step(a.y, .0125), line(k.y, t) * step(a.x, .0125));
        float red = max(dotr, cross) * inside;
        float rim = exp(-pow((r - R + .012) / .008, 2.)) * inside;
        vec3 col = mix(vec3(.004, .005, .006), vec3(.05, .06, .075), rim);
        float al = max(max(dark, ink * .93), rim * .5);
        col = mix(col, vec3(4.5, .35, .15) * uGlow, red * (1. - dark)); al = max(al, red);
        gl_FragColor = vec4(col, al * uA);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; mesh.renderOrder = 100; mesh.visible = false; mesh.name = 'scope'
  viewScene.add(mesh)
  return { mesh, u }
}
