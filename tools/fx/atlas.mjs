// Pictures of the baked sprite atlases: node tools/shot.mjs --port 5186 --size 1536x1536 --query "only=fx&manual=1&stub=fx" --script tools/fx/atlas.mjs
export default async ({ page, run }) => {
  const info = await run(async () => {
    const THREE = window.__game.THREE, r = window.__game.renderer
    const { bakeAtlases } = await import('/src/fx/atlas.js')
    const t = performance.now(), a = bakeAtlases(r)
    const px = new Uint8Array(4); r.readRenderTargetPixels(a.targets.volume, 0, 0, 1, 1, px)
    window.__atlas = a
    document.getElementById('ui').style.display = 'none'
    return { ms: Math.round(performance.now() - t) }
  })
  console.log('bake', JSON.stringify(info))
  const views = {
    'atlas-lit': `vec4 a=texture2D(A,vUv),b=texture2D(B,vUv); vec3 sun=vec3(1.9,1.25,.7)*(a.r*.55+a.b*.35+b.g*.1), sky=vec3(.25,.34,.5)*(a.b+b.g+b.r*.4)*.5; vec3 c=vec3(.55)*(sun+sky); vec3 f=vec3(14.,7.,3.2)*pow(vec3(b.a),vec3(1.4,2.5,4.2)); vec3 bg=vec3(.2,.25,.3); gl_FragColor=vec4(bg*(1.-a.a)+c*a.a*.8+f*.4,1.); gl_FragColor.rgb=pow(gl_FragColor.rgb/(1.+gl_FragColor.rgb*.6),vec3(.45));`,
    'atlas-heat': `gl_FragColor=vec4(texture2D(B,vUv).aaa,1.);`,
    'atlas-glyph': `gl_FragColor=vec4(pow(texture2D(G,vUv).rrr,vec3(1.2)),1.);`,
    'atlas-decal': `vec4 a=texture2D(DC,vUv),n=texture2D(DN,vUv); vec3 N=vec3(n.xy*2.-1.,0.); N.z=sqrt(max(0.,1.-dot(N.xy,N.xy))); float l=max(0.,dot(N,normalize(vec3(-.6,.7,.6))))*1.3+.15; vec3 bg=vec3(.24,.23,.22); gl_FragColor=vec4(pow(mix(bg,a.rgb*a.rgb,a.a)*l,vec3(.45)),1.);`,
  }
  for (const [name, body] of Object.entries(views)) {
    await run((body) => {
      const g = window.__game, THREE = g.THREE, a = window.__atlas
      const m = new THREE.ShaderMaterial({ uniforms: { A: { value: a.volA }, B: { value: a.volB }, G: { value: a.glyph }, DC: { value: a.decalColor }, DN: { value: a.decalNormal } }, vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv; uniform sampler2D A,B,G,DC,DN; void main(){${body}}`, depthTest: false })
      const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); s.children[0].frustumCulled = false
      g.renderer.setRenderTarget(null); g.renderer.render(s, g.camera)
    }, body)
    await page.screenshot({ path: `shots/fx/${name}.png` })
  }
}
