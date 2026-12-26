// All sizes are in `u`: 1u = 1 pixel on a 1600 x 900 screen. The UI sets --u when the window changes.
import { FONT } from './draw.js'

/** Corners cut out like a paper label, r wide. */
const notch = (r) => {
  const arc = [0, 22.5, 45, 67.5, 90].map((d) => [r * Math.cos((d * Math.PI) / 180), r * Math.sin((d * Math.PI) / 180)]), back = arc.slice().reverse(), n = (v) => `${v.toFixed(2)}u`, f = (v) => `calc(100% - ${v.toFixed(2)}u)`
  return `polygon(${[...back.map(([x, y]) => `${n(x)} ${n(y)}`), ...arc.map(([x, y]) => `${f(x)} ${n(y)}`), ...back.map(([x, y]) => `${f(x)} ${f(y)}`), ...arc.map(([x, y]) => `${n(x)} ${f(y)}`)].join(',')})`
}
const svg = (w, hh, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}">${body}</svg>`)}")`
/** The gold hairline that follows those corners, as a border picture: 60 x 60, slices of 20. */
const frame = (color, o, dots) => svg(60, 60, `<path d="M13 1H47A12 12 0 0 0 59 13V47A12 12 0 0 0 47 59H13A12 12 0 0 0 1 47V13A12 12 0 0 0 13 1Z" fill="none" stroke="${color}" stroke-opacity="${o}" stroke-width="1.3"/>${dots ? [[5, 5], [55, 5], [5, 55], [55, 55]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${color}" fill-opacity="${o + 0.25}"/>`).join('') : ''}`)
const flake = (x, y, r, o) => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-opacity="${o}" stroke-width="1.1" stroke-linecap="round">${[0, 60, 120].map((a) => `<path transform="rotate(${a})" d="M0-${r}V${r}M0-${r * 0.6}l-${r * 0.3}-${r * 0.3}M0-${r * 0.6}l${r * 0.3}-${r * 0.3}M0 ${r * 0.6}l-${r * 0.3} ${r * 0.3}M0 ${r * 0.6}l${r * 0.3} ${r * 0.3}" fill="none"/>`).join('')}</g>`
const PICTURES = {
  '--frame': frame('#f0c05a', 0.55, false), '--frame-card': frame('#f0c05a', 0.5, true), '--frame-dark': frame('#5a3a12', 0.5, false),
  '--paper': svg(56, 48, flake(14, 12, 6.5, 0.17) + flake(42, 36, 6.5, 0.17) + '<circle cx="42" cy="11" r="1.3" fill="#fff" fill-opacity=".2"/><circle cx="14" cy="36" r="1.3" fill="#fff" fill-opacity=".2"/>'),
}
const CANDY = 'repeating-linear-gradient(-58deg,#fbf6ea 0 4.5u,#c8323c 4.5u 9u)'
const OUT = '0 0 1.5u rgba(5,11,26,.95),0 0 1.5u rgba(5,11,26,.95),0 0 4u rgba(5,11,26,.75),0 1u 2u rgba(5,11,26,.8)' // text straight on the world: must hold on white snow

const css = `
.ui{--ink:rgba(10,18,36,.8);--ink2:rgba(9,16,33,.93);--line:rgba(240,192,90,.26);--w:#f7f2e6;--dim:rgba(247,242,230,.72);--blue:#86cdfc;--red:#ff5a55;--gold:#f0c05a;--fir:#1d4d3a;--wrap:#a3242b;--night:#0d1730;
--fit:1;--cond:${FONT};--card:"Baskerville","Hoefler Text","Palatino Linotype","Book Antiqua",Georgia,serif;--sh:${OUT};
position:absolute;inset:0;overflow:hidden;color:var(--w);font:600 16u/1.25 var(--cond);font-stretch:condensed;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;cursor:default}
.ui .shell:focus{outline:none}
.ui *{box-sizing:border-box}.ui .off{display:none!important}
.ui svg{display:block;fill:currentColor}.ui .gun{height:18u;width:auto}.ui .ico{width:20u;height:20u}
.ui .blue{color:var(--blue)}.ui .red{color:var(--red)}
.ui b{font-weight:800}
.ui .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ui kbd{display:inline-block;min-width:22u;padding:0 6u;height:22u;line-height:21u;text-align:center;font:700 14u/21u var(--cond);color:var(--night);background:var(--w);border-radius:3u;box-shadow:inset 0 -2u 0 rgba(13,23,48,.22);text-shadow:none}
/* bars: the filling slides in from the left, so stripes keep their shape */
.ui .track{position:relative;height:4u;background:rgba(247,242,230,.2);overflow:hidden}.ui .fill{position:absolute;inset:0;background:var(--w);transform:translateX(-100%)}
.ui .candy .fill{background:${CANDY}}
.ui button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:left;cursor:pointer;pointer-events:auto}
.ui button:focus-visible{outline:2u solid var(--w);outline-offset:4u}
/* painted pieces: never in the way of the mouse */
.deco,.deco *,.fall,.bow{pointer-events:none}.deco{position:absolute;z-index:2}.deco canvas{position:absolute;left:0;top:0;max-width:none}
.deco .lit{animation:twinkle 3.4s ease-in-out infinite alternate}.deco .l2{animation-duration:4.7s;animation-delay:-2.1s}.deco .l3{animation-duration:2.6s;animation-delay:-1.3s}
@keyframes twinkle{0%{opacity:1}55%{opacity:.86}72%{opacity:.34}100%{opacity:.95}}
.fall{position:absolute;inset:0;width:100%;height:100%;z-index:5}
.ui .fr::after{content:"";position:absolute;inset:0;border:20u solid transparent;border-image:var(--frame) 20/20u;pointer-events:none}

.hud{position:absolute;inset:0;text-shadow:var(--sh)}
.hud>*{position:absolute}
.hud.paused{opacity:0}
.hud.ended>*{opacity:0!important;transition:opacity .3s}
.hud.tabbed .undo,.hud.tabbed .prize,.hud.dead .undo,.hud.dead .prize,.hud.tactical .undo,.hud.tactical .prize,.hud.tabbed .marks,.hud.tabbed .take,.hud.dead .take,.hud.tactical .places,.hud.tactical .marks,.hud.tactical .take,.hud.tabbed .radar,.hud.tabbed .streaks,.hud.tabbed .cross,.hud.tabbed .names,.hud.tabbed .hint,.hud.tabbed .medal,.hud.tabbed .pts,.hud.tabbed .nade,.hud.dead .cross,.hud.dead .hint,.hud.dead .ammo,.hud.dead .vital,.hud.dead .nade,.hud.dead .streaks,.hud.tactical .cross,.hud.tactical .hint,.hud.tactical .mini,.hud.tactical .radar,.hud.tactical .score,.hud.tactical .streaks,.hud.tactical .medal,.hud.tactical .call,.hud.counting .streaks{visibility:hidden}

.score{top:20u;left:50%;transform:translateX(-50%);display:flex;gap:2u}
.score .side{position:relative;width:176u;height:50u;background:var(--ink);text-shadow:none}
.score .n{font-weight:800;font-size:36u;line-height:45u;letter-spacing:-.01em}
.score .side .n{padding:0 14u;text-align:right}.score .side.red .n{text-align:left}
.score .tn{position:absolute;left:12u;top:9u;display:flex;align-items:center;gap:7u;font-size:calc(13.5u*var(--fit));line-height:14u;font-weight:700;color:var(--w);white-space:pre}.score .tn .ico{width:20u;height:20u;color:var(--blue)}.score .red .tn{left:auto;right:12u;flex-direction:row-reverse;text-align:right}.score .red .tn .ico{color:var(--red)}
.score .track{position:absolute;left:0;right:0;bottom:0;height:5u}.score .fill{background:currentColor}.score .blue .fill{transform:translateX(100%)}
.score .time{width:112u;height:50u;background:var(--ink2);text-align:center;text-shadow:none}.score .time .n{font-size:27u;line-height:29u;padding-top:4u}.score .limit{font-size:13u;line-height:13u;color:var(--dim)}
.score .time.soon .n{color:var(--gold)}

/* Hold: glass baubles hang under the score, the same over the places in the world */
.ball{position:relative;width:34u;height:34u;border-radius:50%;text-shadow:none;color:#fff;background:radial-gradient(ellipse 36% 20% at 34% 20%,rgba(255,255,255,.6),rgba(255,255,255,0)),radial-gradient(circle at 38% 30%,#66789b,#33425f 55%,#151f36);box-shadow:0 0 0 1.8u var(--rim,#c9d3e6),0 0 0 3u rgba(5,11,26,.78),0 2u 6u rgba(5,11,26,.5)}
.ball.ours{--rim:#a9dcff}.ball.theirs{--rim:#ff9a94}.ball.fight{--rim:var(--gold)}
.ball i{position:absolute;inset:0;border-radius:50%}.ball i.ours{background:radial-gradient(ellipse 36% 20% at 34% 20%,rgba(255,255,255,.75),rgba(255,255,255,0)),radial-gradient(circle at 38% 30%,#66b6f2,#2874b8 52%,#0f3a66)}.ball i.theirs{background:radial-gradient(ellipse 36% 20% at 34% 20%,rgba(255,255,255,.75),rgba(255,255,255,0)),radial-gradient(circle at 38% 30%,#ee6167,#b0262f 52%,#5c0d14)}
.ball b{position:absolute;inset:0;display:grid;place-items:center;font-size:21u;line-height:34u;font-weight:800;-webkit-text-stroke:2.6u rgba(5,11,26,.72);paint-order:stroke fill}
.ball::before{content:"";position:absolute;left:50%;top:-7u;width:11u;height:6u;margin-left:-5.5u;background:linear-gradient(90deg,#8a5c1c,#ffe6a3 38%,#d9a441 62%,#7c5015);border-radius:2u 2u 0 0}
.ball.fight::after{content:"";position:absolute;inset:-7u;border-radius:50%;border:2.4u solid var(--gold);animation:fight .7s ease-in-out infinite alternate}@keyframes fight{0%{opacity:.2;transform:scale(.94)}100%{opacity:1;transform:scale(1.04)}}
.places{left:50%;top:82u;transform:translateX(-50%);display:flex;gap:25u}
.places .spot{position:relative}.places .spot::before{content:"";position:absolute;top:-13u;left:16.3u;width:1.4u;height:7u;background:var(--gold)}
.places .here .ball{box-shadow:0 0 0 1.8u var(--rim,#c9d3e6),0 0 0 3u rgba(5,11,26,.78),0 0 12u 4u rgba(240,192,90,.75)}
.hud .places{transition:opacity .4s,translate .4s}.hud.counting .places{opacity:0;translate:0 -30u;transition:none}.hud.hold .call{top:126u}.hud.hold .medal{top:200u}
.marks{inset:0}.mark{position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity}.mark .ball{position:absolute;left:-15u;top:-15u;width:30u;height:30u}.mark .ball b{font-size:18.5u;line-height:30u}
.mark span{position:absolute;top:18u;left:0;transform:translateX(-50%);font-size:15u;line-height:17u;font-weight:800;white-space:nowrap;-webkit-text-stroke:3u rgba(5,11,26,.82);paint-order:stroke fill;text-shadow:0 0 4u rgba(5,11,26,.5)}
.hud .take{left:50%;bottom:64u;width:372u;margin-left:-186u;display:grid;grid-template-columns:46u 1fr;gap:14u;align-items:center;padding:11u 18u 11u 15u;background:var(--ink);text-shadow:none}
.take .who .ball{width:42u;height:42u}.take .ball b{font-size:26u;line-height:42u}.take .line{font-size:20u;line-height:23u;font-weight:800;white-space:nowrap}.take .track{height:8u;margin:5u 0 4u}.take .note{font-size:15.5u;line-height:18u;color:var(--dim);white-space:nowrap}
.take .fill.ours{background:#5db4f5}.take .fill.theirs{background:var(--red)}.take.fight .line{color:var(--gold)}.take.fight .fill{background:var(--gold)}
/* a supply drop: its mark, the bar while you open it, the card with what was in it */
.mark .box{position:absolute;left:-19u;top:-19u;width:38u;height:38u;color:#2a1c06;text-shadow:none}.mark .box svg:first-child{position:absolute;inset:0;overflow:visible}.mark .rim{fill:var(--gold);stroke:rgba(5,11,26,.8);stroke-width:7}.mark .part{fill:none;stroke:#fffaf0;stroke-width:3.6;stroke-dasharray:131.95;transform:rotate(-90deg);transform-origin:50% 50%}.mark .box .ico{position:absolute;left:8u;top:7.5u;width:22u;height:22u}
.mark.gift span{top:21u}.mark.ours .part{stroke:#1f7fd0;stroke-width:6}.mark.theirs .part{stroke:#d8232c;stroke-width:6}
.mark .way{display:none;position:absolute;left:-6u;top:-6u;width:12u;height:12u;background:var(--gold);clip-path:polygon(20% 0,100% 50%,20% 100%);filter:drop-shadow(0 0 2u #000)}.mark.out .way{display:block}
.undo{left:50%;top:57%;width:236u;margin-left:-118u;padding:8u 14u 11u;background:var(--ink);text-shadow:none;text-align:center}.undo .line{font-size:18u;line-height:22u;font-weight:800;margin-bottom:6u}.undo .track{height:9u}
.prize{left:50%;bottom:66u;width:484u;margin-left:-242u;display:grid;grid-template-columns:132u 1fr;gap:18u;align-items:center;padding:13u 20u 14u 18u;background:var(--ink2);text-shadow:none;border-top:2u solid var(--gold)}.prize .pic{color:var(--gold)}.prize .pic .gun{height:40u}.prize b{display:block;font-size:26u;line-height:27u}.prize em{display:block;white-space:nowrap;font-style:normal;font-weight:800;font-size:20u;line-height:24u;color:var(--gold)}.prize span{display:block;font-size:15.5u;line-height:19u;color:var(--dim)}

.mini{left:24u;top:24u;width:196u;height:196u}.mini .glass{position:absolute;inset:0;background:var(--night);clip-path:${notch(11)}}
.mini canvas.map{position:absolute;inset:0;width:100%;height:100%}
.radar{left:24u;top:226u;width:196u;padding:4u 8u 8u;background:var(--ink);color:var(--gold);text-shadow:none}.radar.foe{color:var(--red)}
.radar .label{display:flex;align-items:center;gap:6u;white-space:nowrap;font-size:calc(15u*var(--fit));line-height:20u;font-weight:700}.radar .label .ico{width:16u;height:16u}.radar .track{position:absolute;left:0;right:0;bottom:0;height:4u}.radar .fill{background:currentColor;transform:none}

.cross{left:50%;top:50%;width:0;height:0;color:#fff}.cross.foe{color:var(--red)}
.cross .bar{position:absolute;background:currentColor;box-shadow:0 0 0 1.5px rgba(5,11,26,.9),0 0 4u rgba(5,11,26,.55)}
.cross .t,.cross .b{width:2u;height:11u;left:-1u}.cross .t{bottom:0}.cross .b{top:0}.cross .l,.cross .r{height:2u;width:11u;top:-1u}.cross .l{right:0}.cross .r{left:0}
.cross .pip{position:absolute;width:2u;height:2u;margin:-1u;background:currentColor;box-shadow:0 0 0 1.5px rgba(5,11,26,.9)}
.cross .ring{display:none;position:absolute;transform:translate(-50%,-50%);border:2u solid currentColor;border-radius:50%;filter:drop-shadow(0 0 1px #050b1a) drop-shadow(0 0 1px #050b1a);mask:conic-gradient(from 45deg,#000 0 9%,transparent 9% 16%,#000 16% 34%,transparent 34% 41%,#000 41% 59%,transparent 59% 66%,#000 66% 84%,transparent 84% 91%,#000 91%)}
.cross.shot .bar{display:none}.cross.shot .ring{display:block}
.hit{left:50%;top:50%;width:76u;height:76u;margin:-38u;opacity:0;color:#fff}
.hit path{fill:none;stroke:currentColor;stroke-width:5;stroke-linecap:square}.hit .k path{stroke:#050b1a;stroke-opacity:.85;stroke-width:9}.hit .h{display:none}
.hit.head .h{display:block;color:var(--gold)}.hit.head .k.h{color:#050b1a}.hit.head .x{color:#fff}.hit.kill .x,.hit.kill .h{color:var(--red)}
.hit.kill path{stroke-width:7}.hit.kill .k path{stroke-width:11}
.arc{left:50%;top:50%;width:400u;height:400u;margin:-200u;opacity:0;color:var(--red)}.arc path{fill:currentColor;stroke:rgba(40,4,8,.75);stroke-width:2}
.nade{left:50%;top:50%;width:0;height:0}
.nade .pic{position:absolute;left:-21u;top:-21u;width:42u;height:42u;display:grid;place-items:center;border-radius:50%;background:var(--ink2);border:2u solid var(--w)}.nade .gun{height:24u;max-width:34u}
.nade .turn{position:absolute}.nade .turn i{position:absolute;left:-8u;top:-35u;border:8u solid transparent;border-top:0;border-bottom:11u solid var(--w);filter:drop-shadow(0 0 1px #000)}
.nade.near .pic{background:#d3323a;border-color:#fff}.nade.near .turn i{border-bottom-color:var(--red)}

.names{inset:0}
.np{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.np b{position:absolute;bottom:7u;left:0;transform:translateX(-50%);font-size:15.5u;line-height:17u;font-weight:800;white-space:nowrap;-webkit-text-stroke:3u rgba(5,11,26,.82);paint-order:stroke fill;text-shadow:0 0 4u rgba(5,11,26,.5)}
.np i{position:absolute;left:-6u;bottom:-2u;border:6u solid transparent;border-bottom:0;border-top:7u solid currentColor;filter:drop-shadow(0 0 1px #050b1a) drop-shadow(0 0 1px #050b1a)}

.feed{right:24u;top:24u;display:flex;flex-direction:column;align-items:flex-end;gap:4u;text-shadow:none}
.feed .item{display:flex;align-items:center;gap:10u;height:29u;padding:0 11u;background:var(--ink);font-size:17u;font-weight:700;white-space:nowrap}
.feed .gun{height:16u}.feed .gun.big{height:22u}.feed .ico{width:16u;height:16u;margin-left:-3u}
.feed .item.mine{background:var(--ink2);box-shadow:inset -3u 0 0 var(--gold)}.feed .me{color:var(--w)}
.call{top:92u;left:0;right:0;display:flex;justify-content:center;opacity:0}
.call .plate{display:flex;align-items:center;gap:13u;padding:5u 60u 6u;font-size:23u;line-height:28u;font-weight:800;background:linear-gradient(90deg,transparent,rgba(240,192,90,.75) 25% 75%,transparent) top/100% 1px no-repeat,linear-gradient(90deg,transparent,rgba(240,192,90,.75) 25% 75%,transparent) bottom/100% 1px no-repeat,linear-gradient(90deg,transparent,rgba(9,16,33,.88) 72u calc(100% - 72u),transparent)}
.call .ico{width:13u;height:13u;color:var(--gold)}.call .good{color:var(--blue)}.call .bad{color:var(--red)}
.medal{top:176u;left:0;right:0;text-align:center;opacity:0}.medal b{display:block;width:380u;margin:0 auto;font-size:26u;line-height:36u;background:linear-gradient(90deg,transparent,rgba(9,16,33,.78) 70u calc(100% - 70u),transparent);text-shadow:none}.medal span{display:block;width:380u;margin:0 auto;padding:1u 0 3u;font-size:16u;line-height:19u;color:var(--w);background:linear-gradient(90deg,transparent,rgba(9,16,33,.78) 70u calc(100% - 70u),transparent);text-shadow:none}
/* a medal is a glass bauble with a gold rim and cap */
.ui .badge{position:relative;width:60u;height:60u;margin:0 auto 9u;display:grid;place-items:center;color:#fff6df;border-radius:50%;text-shadow:none;transform-origin:50% -16u;
background:radial-gradient(ellipse 34% 20% at 33% 20%,rgba(255,255,255,.75),rgba(255,255,255,0)),radial-gradient(circle at 36% 28%,#e8545b,#a3242b 52%,#5c0d14);box-shadow:0 0 0 2.5u var(--gold),0 0 0 3.5u rgba(70,42,8,.8),0 3u 9u rgba(5,11,26,.6)}
.ui .badge::before{content:"";position:absolute;left:50%;top:-9u;width:17u;height:9u;margin-left:-8.5u;background:linear-gradient(90deg,#8a5c1c,#ffe6a3 38%,#d9a441 62%,#7c5015);border-radius:2u 2u 0 0}
.ui .badge::after{content:"";position:absolute;left:50%;top:-18u;width:10u;height:10u;margin-left:-5u;border:2u solid var(--gold);border-radius:50%}
.ui .badge .ico{width:38u;height:38u;filter:drop-shadow(0 1u 1u rgba(60,6,10,.8))}
.pts{left:calc(50% + 92u);top:calc(50% - 25u);opacity:0;white-space:nowrap}.pts.aside{left:calc(50% + 176u)}.pts .n{font-size:calc(34u*var(--fit));line-height:36u;font-weight:800;color:var(--gold);transform-origin:0 50%}
.pts .n,.pts .list div{-webkit-text-stroke:3.6u rgba(5,11,26,.88);paint-order:stroke fill;text-shadow:0 0 5u rgba(5,11,26,.6)}
.pts .list div{font-size:calc(16.5u*var(--fit));line-height:20u;font-weight:700;color:var(--w)}.pts .list .big{font-weight:800}
.hint{left:50%;top:71%;transform:translateX(-50%);display:flex;align-items:center;gap:8u;padding:6u 14u;background:var(--ink);font-size:18u;white-space:nowrap;text-shadow:none}.ui .bad{color:var(--red)}.ui .warn{color:var(--gold)}

.vital{left:28u;bottom:28u;width:228u}.vital .row{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5u}
.vital .cls{font-size:18u}.vital .hp{font-size:32u;line-height:32u;font-weight:800}.vital .track{height:8u;background:rgba(9,16,33,.72);box-shadow:0 0 0 1px rgba(9,16,33,.7)}.vital.low .hp{color:var(--red)}.vital.low .fill{background:var(--red)}
.ammo{right:28u;bottom:28u;width:250u;text-align:right}
/* soft shade behind both corners, so the numbers read over snow and bright lights */
.ammo::before,.vital::before{content:"";position:absolute;z-index:-1;pointer-events:none;bottom:-28u;height:218u;width:530u}.ammo::before{right:-28u;background:radial-gradient(ellipse 100% 100% at 100% 100%,rgba(7,13,29,.9),rgba(7,13,29,.66) 42%,transparent 72%)}.vital::before{left:-28u;height:140u;background:radial-gradient(ellipse 100% 100% at 0 100%,rgba(7,13,29,.86),rgba(7,13,29,.6) 42%,transparent 72%)}
.ammo .line{display:flex;justify-content:flex-end;align-items:center;gap:14u;font-size:18u;height:24u}.ammo .frags{display:flex;align-items:center;gap:3u;margin-right:auto}.ammo .frags .gun{height:21u;filter:drop-shadow(0 0 1px #050b1a) drop-shadow(0 0 1px #050b1a)}.ammo .frags kbd{margin-left:5u}
.ammo .num{display:flex;justify-content:flex-end;align-items:baseline;gap:9u;font-weight:800;margin:1u 0 5u}
.ammo .mag{font-size:66u;line-height:58u;letter-spacing:-.02em}.ammo .res{font-size:27u;color:rgba(247,242,230,.82)}.ammo .res.none{color:var(--red)}
.ammo .low .mag{color:var(--gold)}.ammo .empty .mag{color:var(--red)}
.ammo .ticks{display:flex;justify-content:flex-end;gap:2u;height:9u}.ammo .ticks i{flex:1 1 0;max-width:15u;background:var(--w);box-shadow:0 0 0 1px rgba(9,16,33,.55)}.ammo .ticks i.gone{opacity:.24}
.ammo .rel{height:5u;margin-top:3u;position:absolute;left:0;right:0;top:100%}
.streaks{right:28u;bottom:164u;display:flex;gap:6u;text-shadow:none}
.tile{position:relative;width:92u;height:68u;background:var(--ink);color:var(--dim)}
.tile>.ico{position:absolute;left:10u;top:8u;width:30u;height:30u}.tile .name{position:absolute;left:0;right:0;bottom:12u;text-align:center;font-size:calc(13.5u*var(--fit));line-height:14u;font-weight:700;white-space:nowrap}
.probe{position:absolute;visibility:hidden;white-space:nowrap;font-size:13.5u;font-weight:700}
.tile kbd{position:absolute;right:9u;top:11u;opacity:.4}.tile .track{position:absolute;left:0;right:0;bottom:0;height:4u;opacity:0}
/* one small bulb per kill */
.tile .pips{position:absolute;left:0;right:0;bottom:4u;display:flex;justify-content:center;gap:5u}.tile .pips i{width:5u;height:5u;border-radius:50%;background:rgba(247,242,230,.24)}.tile .pips i.on{background:#ffd98c;box-shadow:0 0 0 1u rgba(255,184,84,.35),0 0 5u 1u rgba(255,184,84,.75)}
.tile.ready{color:#2b1a05;background:linear-gradient(#ffdf92,#e9b548)}.tile.ready kbd{opacity:1;background:var(--night);color:var(--gold)}.tile.ready .pips i.on{background:#7a4a10;box-shadow:none}
.tile.active{color:var(--gold)}.tile.active .track{opacity:1}.tile.active .fill{background:var(--gold)}.tile.active .pips{opacity:0}.tile.ready.active{color:#2b1a05}.tile.ready.active .fill{background:var(--night)}

.count{left:0;right:0;top:104u;text-align:center}.count .ring{position:relative;width:300u;height:300u;margin:0 auto;background:radial-gradient(circle,rgba(9,16,33,.82) 0 56%,rgba(9,16,33,0) 69%)}.count .ring .bow{position:absolute;left:50%;bottom:-16u;width:104u;margin-left:-52u;z-index:3}
.count .n{position:absolute;inset:0;font-size:168u;line-height:292u;font-weight:800;color:var(--w);text-shadow:0 0 34u rgba(255,190,96,.55),0 3u 0 #8a6a34}
.count .words{width:760u;margin:26u auto 0;padding:9u 0 11u;background:linear-gradient(90deg,transparent,rgba(9,16,33,.86) 80u calc(100% - 80u),transparent);text-shadow:none}.count .mode{font-size:32u;line-height:45u;font-weight:800}.count .goal{font-size:20u;line-height:28u}
.tac{inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16u;background:rgba(7,13,29,.84);text-shadow:none}
.tac .head{position:relative;display:flex;align-items:center;gap:13u;font-size:30u;color:var(--gold)}.tac .head .ico{width:36u;height:36u}.tac .head .warn{visibility:hidden;font-size:22u;position:absolute;left:calc(100% + 18u);white-space:nowrap;font-weight:800;color:var(--red)}
.tac.danger .head .warn{visibility:visible}.tac .head .gun{height:30u}.tac .soft{color:var(--dim)}.tac.refused .head .warn{transform:translateX(5u);color:#fff}
.tac .field{position:relative;box-shadow:0 0 0 1px rgba(240,192,90,.6),0 0 0 6u rgba(10,18,36,.9),0 0 0 calc(6u + 1px) rgba(240,192,90,.35)}.tac .plan{display:block}.tac .over{position:absolute;left:0;top:0}
.tac .keys{display:flex;gap:30u;font-size:17u}

.death{position:absolute;left:50%;bottom:70u;width:660u;margin-left:-330u;padding:24u 28u 20u;text-shadow:none;isolation:isolate}.death::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--ink2);clip-path:${notch(11)}}
.death .by{display:grid;grid-template-columns:auto 1fr;column-gap:12u;align-items:baseline}.death .k{font:italic 400 23u/30u var(--card);color:var(--dim)}.death .by>b{font-size:38u;line-height:40u}
.death .with{grid-column:1/-1;display:flex;align-items:center;gap:22u;margin-top:8u;font-size:18u}.death .with .gun{height:28u}.death .with em{font:italic 400 19u/26u var(--card);color:var(--dim)}
.death .respick{display:grid;grid-template-columns:repeat(4,1fr);gap:8u;margin-top:18u}
.death .opt{position:relative;height:74u;padding:9u 10u;background:rgba(247,242,230,.08);color:var(--dim)}.death .opt .gun{position:absolute;right:10u;top:11u;height:20u;max-width:94u}.death .opt b{position:absolute;left:10u;bottom:7u;font-size:17u}
.death .respick.five{grid-template-columns:repeat(5,1fr)}.death .respick.five .opt{padding:9u 8u}.death .respick.five .opt .gun{height:auto;width:62u;max-height:22u;right:8u;top:11u}.death .respick.five .opt .bow{bottom:auto;top:-13u;right:-11u;width:38u}.death .respick.five .opt b{font-size:16u;white-space:nowrap}.death .opt.fifth i{position:static}
.death .opt .bow{display:none;position:absolute;right:-9u;bottom:-11u;width:46u}
.death .opt.on{background:var(--fir);color:var(--w);box-shadow:inset 0 0 0 1.5u var(--gold)}.death .opt.on kbd{background:var(--gold)}.death .opt.on .bow{display:block}
.death .wait{position:relative;display:flex;justify-content:space-between;align-items:center;margin-top:18u;padding-top:18u;font-size:18u}.death .wait .track{position:absolute;left:0;right:0;top:0;height:8u;border-radius:4u}.death .now{opacity:.3}.death .now.can{opacity:1}

.tables{display:grid;grid-template-columns:1fr 1fr;gap:14u}
.board{position:absolute;left:50%;top:50%;width:1180u;margin-left:-590u;transform:translateY(calc(-50% + 16u));text-shadow:none}
.board .bh{position:relative;display:flex;justify-content:space-between;align-items:baseline;padding:25u 20u 9u;background:var(--ink2);margin-bottom:4u}.board .bh b{font-size:26u}.board .bh span{color:var(--dim);font-size:18u}
.tbl{background:var(--ink2);padding:0 0 9u}.tbl header{display:flex;align-items:center;gap:11u;height:54u;padding:0 18u;font-size:23u;color:var(--w);background:linear-gradient(90deg,rgba(52,116,176,.62),rgba(52,116,176,.12));box-shadow:inset 0 2u 0 var(--blue)}.tbl.red header{background:linear-gradient(90deg,rgba(163,36,43,.82),rgba(163,36,43,.16));box-shadow:inset 0 2u 0 var(--red)}.tbl header .ico{width:26u;height:26u;color:var(--blue)}.tbl.red header .ico{color:#ffb3ab}.tbl header span{margin-left:auto;font-size:36u;font-weight:800}
.tbl table{width:100%;border-collapse:collapse;color:var(--w);table-layout:fixed}.tbl th{font-size:14u;font-weight:600;color:var(--dim);height:26u;text-align:right;padding:0 6u}.tbl th:first-child,.tbl td:first-child{text-align:left;padding-left:18u;width:30%}.tbl th:nth-child(2){width:18%}.tbl th:last-child,.tbl td:last-child{padding-right:18u}
.tbl td{height:33u;font-size:18u;text-align:right;padding:0 6u;border-top:1px solid rgba(247,242,230,.09)}.tbl td.g .gun{height:14u;opacity:.7}.tbl td:nth-child(3){font-weight:800}
.tbl tr.me td{background:rgba(240,192,90,.2);color:#fff}.tbl tr.me td:first-child{box-shadow:inset 3u 0 0 var(--gold)}.tbl tr.down td{color:rgba(247,242,230,.42)}

.end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22u;background:linear-gradient(rgba(7,13,29,.1),rgba(7,13,29,.5))}
.end .fall{z-index:0}.end>.banner,.end>.sheet{position:relative;z-index:1}
/* morning light for a win, a cold evening for a defeat */
.end.win{background:radial-gradient(ellipse 72% 78% at 50% 50%,transparent 45%,rgba(122,66,18,.62) 100%),radial-gradient(ellipse 80% 105% at 50% 0,rgba(255,206,112,.66),rgba(236,150,66,.4) 45%,rgba(96,48,40,.42) 100%)}
.end.loss{background:linear-gradient(rgba(14,20,34,.42),rgba(8,12,22,.74))}.end.draw{background:linear-gradient(rgba(32,58,98,.3),rgba(10,20,42,.6))}
.end.open{pointer-events:auto}.end.open.win{background:radial-gradient(ellipse 70% 78% at 50% 0,rgba(196,128,44,.72),rgba(92,58,42,.62) 42%,rgba(12,18,38,.86) 100%),rgba(12,18,38,.5)}.end.open.loss{background:rgba(10,14,24,.9)}.end.open.draw{background:rgba(12,24,48,.88)}
.end .word{position:relative;display:flex;justify-content:center}.end .word .deco{position:relative;left:0!important;top:0!important;width:calc(var(--tw)*var(--u));height:calc(var(--th)*var(--u))}.end .word .deco canvas{left:-46u;top:-46u}
.end .word .small,.end.open .word .big{display:none}.end.open .word .small{display:block}
.end .rays{position:absolute;left:50%;top:46u;width:1900u;height:1900u;margin:-950u 0 0 -950u;opacity:0;pointer-events:none;background:radial-gradient(circle,rgba(255,232,176,.6),rgba(255,206,120,.22) 14%,transparent 34%),repeating-conic-gradient(from 0deg,rgba(255,226,160,0) 0,rgba(255,226,160,.3) 3deg,rgba(255,226,160,0) 7deg,rgba(255,226,160,0) 11deg,rgba(255,226,160,.14) 14deg,rgba(255,226,160,0) 17deg,rgba(255,226,160,0) 22.5deg);mask:radial-gradient(circle,#000 6%,transparent 58%)}.end.win:not(.open) .rays{opacity:1;animation:turn 60s linear infinite}
@keyframes turn{to{transform:rotate(360deg)}}
.end .crest{position:relative;height:92u;margin-bottom:12u;display:grid;place-items:center;color:#fff6dc}.end .crest .ico{width:92u;height:92u;filter:drop-shadow(0 0 1.5u #a8620c) drop-shadow(0 0 1.5u #a8620c) drop-shadow(0 0 12u rgba(255,190,80,1))}.end.loss .crest{color:#7f8ba3}.end.draw .crest{color:#cfe6fb}.end.loss .crest .ico,.end.draw .crest .ico{width:70u;height:70u;filter:drop-shadow(0 2u 6u rgba(5,11,26,.8))}.end.open .crest{display:none}
.end .why{text-align:center;font:italic 400 28u/36u var(--card);margin-top:26u;text-shadow:var(--sh)}.end.win .why{margin-top:62u;text-shadow:0 1u 2u rgba(40,20,4,.95),0 0 10u rgba(60,30,6,.85),0 0 3u rgba(40,20,4,.8)}
.end.open .banner{display:flex;align-items:flex-end;gap:26u;width:1180u;padding-left:6u}.end.open .why{margin:0 0 -3u;font-size:23u;line-height:30u;text-shadow:0 1u 3u rgba(7,13,29,.8)}
.end .sheet{width:1180u}
.board .who{display:flex;gap:30u;margin:0 auto -9u}.board .bh:has(.who){padding-top:33u;padding-bottom:14u}.board .who>div{display:flex;align-items:center;gap:10u}.board .who .ball{width:28u;height:28u}.board .who .ball b{font-size:17.5u;line-height:28u}.board .who span{color:var(--w);font-weight:700}
.tbl.five th:first-child,.tbl.five td:first-child{width:27%}.tbl.five th:nth-child(2){width:15%}
.held{display:grid;grid-template-columns:repeat(3,1fr);gap:14u;margin-top:14u}.had{display:grid;grid-template-columns:36u 1fr;gap:13u;align-items:center;padding:12u 18u 10u 14u;background:var(--ink2)}.had header{display:flex;justify-content:space-between;font-size:18u;line-height:21u}.had em{font-style:normal;font-weight:800;margin-left:13u}.had .share{display:flex;gap:2u;height:7u;margin-top:5u}.had .share i{background:currentColor;min-width:2u}
.held+.own{margin-top:14u}
.own{display:flex;gap:14u;margin-top:20u}.own>div{background:var(--ink2)}
.facts{flex:0 0 583u;display:grid;grid-template-columns:repeat(3,1fr);padding:8u 6u}.facts div{padding:7u 12u}.facts span{display:block;font-size:15u;color:var(--dim)}.facts b{font-size:28u;line-height:32u}
.won{position:relative;flex:1}.hooks{height:100%;display:flex;flex-wrap:wrap;align-content:center;gap:13u 4u;padding:26u 16u 10u}.won p{margin:auto;font:italic 400 19u/26u var(--card);color:var(--dim)}.won .m{width:108u;display:grid;grid-template-columns:38u 1fr;column-gap:9u;align-items:center}.won .badge{width:34u;height:34u;margin:4u 0 0 2u;box-shadow:0 0 0 2u var(--gold)}.won .badge::before{width:10u;height:6u;margin-left:-5u;top:-7u}.won .badge::after{display:none}.won .badge .ico{width:22u;height:22u}.won .m b{font-size:23u;line-height:36u}.won .m span{grid-column:1/-1;font-size:14u;line-height:17u;margin-top:4u;color:var(--dim)}
/* more than eight kinds: seven in a row, so that the sheet never grows past the screen */
.won.many .m{width:71u;grid-template-columns:36u 1fr;column-gap:6u;align-content:start}.won.many .m span{font-size:12.5u;line-height:13.5u;min-height:27u}.won.many .m b{font-size:20u}
.btns{display:flex;gap:16u;margin-top:40u}.held:not(.off)~.btns{margin-top:32u}
.ui .btn{display:block;position:relative;height:56u;padding:0 28u;font-size:23u;font-weight:800;line-height:56u;background:rgba(20,40,58,.82);box-shadow:inset 0 0 0 1px rgba(240,192,90,.5);transition:background .12s}
.ui .btn:hover{background:rgba(36,72,78,.92)}
/* the main button is a present: red paper, gold ribbon and bow, snow on top */
.ui .btn.main{color:#fff6e2;background:var(--paper) 0 0/56u 48u,linear-gradient(#bb2f37,#94202a);box-shadow:0 5u 16u rgba(5,11,26,.5),inset 0 -3u 0 rgba(70,8,14,.5);text-shadow:0 1u 2u rgba(70,8,14,.8)}.ui .btn.main:hover{background:var(--paper) 0 0/56u 48u,linear-gradient(#d23a42,#a92731)}
.btn.main .band{position:absolute;right:46u;top:0;bottom:0;width:22u;background:linear-gradient(90deg,#a4732a,#ffe9ae 28%,#e6b656 58%,#a8762b);box-shadow:0 0 5u rgba(60,6,10,.55)}.btn.main .bow{position:absolute;right:3u;top:-39u;width:108u;z-index:3;filter:drop-shadow(0 2u 3u rgba(40,4,8,.55))}
.btns .btn.main{width:270u}

.shell{position:absolute;inset:0;pointer-events:auto;background:linear-gradient(90deg,rgba(7,13,30,.42),rgba(7,13,30,.2) 22%,rgba(7,13,30,.1) 45%,transparent 65%),linear-gradient(transparent 72%,rgba(7,13,30,.34))}
.shell.pause{background:linear-gradient(90deg,rgba(7,13,30,.9),rgba(7,13,30,.7))}
.shell .left{position:absolute;left:88u;top:0;bottom:0;width:470u;display:flex;flex-direction:column;align-items:flex-start;padding:104u 0 64u}
.title{position:relative;margin:0;height:96u;width:575u;font-size:16u}.title .deco{left:0!important;top:0!important}.title .deco canvas{left:-46u;top:-46u}.title .paused,.shell.pause .title .word{display:none}.shell.pause .title .paused{display:block}
.sub,.nav{position:relative;isolation:isolate}
/* the picture behind stays bright: only the words themselves lie on a soft dark spot */
.sub::before,.nav::before{content:"";position:absolute;z-index:-1;pointer-events:none;background:radial-gradient(closest-side,rgba(7,13,30,.78),rgba(7,13,30,.62) 45%,rgba(7,13,30,.22) 78%,transparent)}
.sub{width:fit-content}.sub::before{inset:5u 0 3u;border-radius:14u;background:rgba(7,13,30,.6);box-shadow:0 0 16u 12u rgba(7,13,30,.6)}.nav::before{inset:-62u -120u -56u -120u}.shell.pause .sub::before,.shell.pause .nav::before{display:none}
.sub{margin:24u 0 0;font:italic 400 23u/29u var(--card);color:#f8edd0;text-shadow:0 1u 2u rgba(5,11,26,.95),0 0 8u rgba(5,11,26,.9)}
.nav{display:flex;flex-direction:column;align-items:flex-start;gap:2u;margin:auto 0 46u}
.ui .nav button{position:relative;font-size:34u;line-height:46u;font-weight:700;color:rgba(247,242,230,.86);padding:0 14u 0 0;text-shadow:0 1u 2u rgba(5,11,26,.9),0 0 9u rgba(5,11,26,.85);transition:color .12s,transform .12s}.ui .nav button:hover{color:var(--w)}
.ui .nav button.on{color:#fff;transform:translateX(34u)}.ui .nav button .ico{position:absolute;left:-34u;top:11u;width:24u;height:24u;color:var(--gold);opacity:0;transform:rotate(-45deg) scale(.4);transition:opacity .12s,transform .2s}.ui .nav button.on .ico{opacity:1;transform:none}
.ui .go{width:300u;height:68u;line-height:68u;font-size:31u}.go .wait{position:absolute;left:0;right:0;bottom:0;height:7u;visibility:hidden}.go.busy .wait{visibility:visible}
.ui .quit{margin-top:12u;width:300u;height:50u;line-height:50u;font-size:21u}
.ui .film{display:flex;align-items:center;gap:12u}.ui .film svg{width:19u;height:19u;color:var(--gold)}
.ui.off{display:none}
.panel{position:absolute;right:88u;top:50%;transform:translateY(-50%);width:800u}
.page{position:relative;background:rgba(10,18,36,.84);padding:44u 34u 32u}
.page::before{content:"";position:absolute;inset:7u;border:20u solid transparent;border-image:var(--frame-card) 20/20u;pointer-events:none}
.page h2{display:flex;align-items:center;gap:14u;margin:0 0 14u;font-size:30u;line-height:34u;font-weight:800}.page h2::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(240,192,90,.6),rgba(240,192,90,0))}
.panel>.garland{z-index:3}
.set{display:grid;grid-template-columns:230u 1fr 74u;align-items:center;min-height:62u;border-top:1px solid var(--line);font-size:20u}.page h2+.set,.page .later+.set{border-top:0}.set .val{text-align:right;font-weight:800;font-size:22u}
.set .seg{grid-column:2/4;justify-self:end;display:flex;gap:4u}.ui .seg button{height:40u;min-width:106u;padding:0 14u;text-align:center;font-weight:700;font-size:18u;background:rgba(247,242,230,.1);transition:background .12s}.ui .seg button:hover{background:rgba(247,242,230,.22)}.ui .seg button.on{background:linear-gradient(#ffdf92,#e9b548);color:#2b1a05}
.ui .seg button small{display:block;font-size:13u;line-height:12u;font-weight:600;opacity:.8}.ui .seg.two button{height:46u;line-height:19u;padding-top:3u}
.set .note{display:block;font-size:16u;line-height:19u;font-weight:600;color:var(--dim)}
.set input{-webkit-appearance:none;appearance:none;pointer-events:auto;width:100%;height:32u;margin:0;background:none;cursor:pointer}
.set input::-webkit-slider-runnable-track{height:9u;border-radius:5u;background:linear-gradient(90deg,transparent var(--p),#2a3854 var(--p)),${CANDY}}.set input::-webkit-slider-thumb{-webkit-appearance:none;width:26u;height:26u;margin-top:-8.5u;border-radius:50%;border:2u solid var(--gold);background:radial-gradient(circle at 34% 28%,#ffc9c2,#d8434a 30%,#a3242b 60%,#5c0d14);box-shadow:0 2u 5u rgba(5,11,26,.6)}
.set input::-moz-range-track{height:9u;border-radius:5u;background:#2a3854}.set input::-moz-range-progress{height:9u;border-radius:5u;background:${CANDY}}.set input::-moz-range-thumb{width:22u;height:22u;border:2u solid var(--gold);border-radius:50%;background:radial-gradient(circle at 34% 28%,#ffc9c2,#d8434a 30%,#a3242b 60%,#5c0d14)}
.set input:focus-visible{outline:2u solid var(--w);outline-offset:3u}
/* your class on a paper gift tag */
.ui .carry{position:relative;display:grid;grid-template-columns:170u 1fr auto;align-items:center;width:100%;margin-top:18u;padding:15u 24u 15u 62u;font-size:17u;color:#4b4433;transition:filter .12s;background:radial-gradient(circle at 31u 50%,transparent 6u,#a3242b 6.5u 9u,transparent 9.5u),linear-gradient(100deg,#f1e6cb,#d8c598);clip-path:polygon(24u 0,100% 0,100% 100%,24u 100%,0 calc(100% - 26u),0 26u);mask:radial-gradient(circle at 31u 50%,transparent 6u,#000 6.6u)}.ui .carry:hover{filter:brightness(1.07)}.carry .gun{height:36u;color:#1b2440}.carry b{display:block;font-size:23u;line-height:27u;color:#16203c}.carry em{font-style:normal;font-weight:800;color:var(--wrap);font-size:18u}
.ui .carry:focus-visible{outline:none;box-shadow:inset 0 0 0 3u var(--wrap)}
.later{margin:-8u 0 14u;color:var(--dim);font-size:18u}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:13u}
.ui .card{position:relative;padding:10u 18u 11u;background:rgba(247,242,230,.075);box-shadow:inset 0 0 0 1px rgba(247,242,230,.1);transition:background .12s}.ui .card:hover{background:rgba(247,242,230,.15)}.ui .card.on{background:linear-gradient(135deg,#1f5540,#143729);box-shadow:inset 0 0 0 1.5u var(--gold)}
.card header b{display:block;font-size:24u;line-height:28u}.card header span{display:block;font-size:15.5u;line-height:19u;color:var(--dim)}.card .gunline span{font-size:15.5u;color:var(--dim)}
.card.on header span,.card.on .gunline span,.card.on .bars{color:rgba(247,242,230,.86)}
/* ribbon across the corner of the chosen one, with a bow */
.card .wrap{display:none;position:absolute;inset:0;overflow:hidden;pointer-events:none}.card.on .wrap{display:block}.card .wrap::before{content:"";position:absolute;right:-42u;top:27u;width:170u;height:20u;transform:rotate(45deg);background:linear-gradient(#e0555b,#a3242b 55%,#7c161e);box-shadow:0 0 0 1px rgba(240,192,90,.65),0 2u 6u rgba(5,11,26,.5)}
.card .bow{display:none;position:absolute;right:1u;top:4u;width:86u;z-index:2;transform:rotate(12deg);filter:drop-shadow(0 2u 3u rgba(5,11,26,.6))}.card.on .bow{display:block}
.ui .card>.gun{height:38u;margin:6u 0 5u;max-width:78%}.card .gunline{display:flex;justify-content:space-between;font-size:18u;line-height:21u;margin-bottom:4u}
.bars{display:grid;grid-template-columns:76u 1fr;gap:1u 10u;align-items:center;font-size:15u;line-height:17u;color:var(--dim)}.bars .track{height:6u;border-radius:3u}.card.on .bars .fill{background:var(--gold)}
.kit{margin-top:11u;font-size:16u;color:var(--dim)}
/* The Long Night: presents, wave and enemies at the top; the four; whoever is down; the King */
.hud.night .score{display:none}.vigil{top:20u;left:50%;transform:translateX(-50%);display:flex;gap:2u;text-shadow:none}.vigil>*{position:relative;height:56u;background:var(--ink)}
.vigil .pres{width:196u;display:flex;align-items:center;gap:7u;padding:0 12u 5u}.vigil .pres span{white-space:pre;font-size:13.5u;line-height:14u;font-weight:700;margin-right:auto}.vigil .pres .ico{width:29u;height:29u;color:var(--gold)}.vigil .pres .ico.gone{color:rgba(247,242,230,.2)}.vigil .pres .ico.going{color:var(--red);animation:fight .45s ease-in-out infinite alternate}
.vigil .track{position:absolute;left:0;right:0;bottom:0;height:6u}.vigil .fill{background:var(--red)}.vigil .pres.theft{background:rgba(120,16,26,.92)}
.vigil .wv{width:112u;background:var(--ink2);text-align:center}.vigil .wv .n{font-size:31u;line-height:35u;padding-top:3u;font-weight:800}.vigil .wv i{font-style:normal;font-size:19u;color:var(--dim);font-weight:700}.vigil .limit{font-size:14u;line-height:13u;color:var(--dim)}
.vigil .foes{width:196u;display:flex;align-items:center;gap:11u;padding:0 14u 3u;color:var(--red)}.vigil .foes .n{font-size:38u;font-weight:800;min-width:44u;text-align:right}.vigil .foes .tn{white-space:pre;font-size:14.5u;line-height:15u;font-weight:700;color:var(--w)}.vigil .foes.calm{color:var(--gold)}
.boss{top:84u;left:50%;width:508u;margin-left:-254u;padding:5u 12u 9u;background:var(--ink2);text-shadow:none;box-shadow:inset 0 2u 0 var(--gold)}.boss .nm{display:flex;align-items:center;justify-content:center;gap:9u;font:700 20u/24u var(--card);color:var(--gold)}.boss .ico{width:21u;height:21u}.boss .track{height:13u;margin-top:3u;background:rgba(247,242,230,.13);box-shadow:0 0 0 1.5u rgba(240,192,90,.5)}.boss .late{position:absolute;inset:0;background:#fff2cf}.boss .fill{background:linear-gradient(#ef5f58,#b3202b)}
.tale{top:88u;left:0;right:0;text-align:center;pointer-events:none}.tale>div{width:720u;margin:0 auto;background:linear-gradient(90deg,transparent,rgba(9,16,33,.8) 120u calc(100% - 120u),transparent);text-shadow:none}.tale .nm{font:700 39u/46u var(--card);color:var(--gold);padding-top:5u}.tale .ln{font-size:21u;line-height:25u;font-weight:700}.tale .sd{font-size:18u;line-height:24u;font-weight:800;color:var(--red);padding-bottom:7u}
.hud.night .call{top:202u}.hud.night .medal{top:248u}.hud.king .tale{top:136u}.hud.king .call{top:248u}.hud.night.dead .tale{opacity:0!important}
.crew{left:24u;top:268u;width:196u;text-shadow:none;display:grid;gap:3u}.crew .man{position:relative;display:flex;justify-content:space-between;align-items:center;height:29u;padding:0 10u 4u;background:var(--ink);font-size:16u}.crew .man b{color:var(--blue)}.crew .track{position:absolute;left:0;right:0;bottom:0;height:4u}.crew .fill{background:var(--blue)}
.crew .down{background:rgba(150,20,32,.93)}.crew .down b,.crew .down span{color:#fff}.crew .down .fill{background:#fff}.crew .gone{opacity:.6}.crew .gone b{color:var(--dim)}
.mark.mate .box,.mark.side .box{color:#fff}.mark.mate .box{left:-23u;top:-23u;width:46u;height:46u}.mark.mate .rim,.mark.side .rim{fill:#a3131f}.mark.mate .part{stroke:#fff}.mark.side .part{stroke:#ffb0aa}.mark.mate b{position:absolute;inset:0;display:grid;place-items:center;font-size:23u;font-weight:800}.mark.mate span{top:26u;font-size:17u;line-height:19u}.mark.mate .way,.mark.side .way{background:#ff4a4a}.mark.mate.soon .box{animation:hurry .42s ease-in-out infinite alternate}.mark.mate.helped .rim{fill:#17639f}.mark.mate.helped .way{background:var(--blue)}@keyframes hurry{0%{transform:scale(1)}100%{transform:scale(1.2)}}
.mark.side .box .ico{color:#fff}.mark.gift .box{animation:hurry .5s ease-in-out infinite alternate}.mark.side span{top:22u;color:#ffc9c4}
.fallen{inset:0;background:radial-gradient(ellipse 62% 62% at 50% 46%,transparent 40%,rgba(96,4,14,.62) 78%,rgba(56,2,8,.92))}
.floor{left:50%;bottom:58u;width:476u;margin-left:-238u;display:grid;grid-template-columns:66u 1fr;gap:16u;align-items:center;padding:12u 20u 12u 15u;background:rgba(92,10,20,.94);text-shadow:none}.floor .clock{position:relative;width:66u;height:66u}.floor .clock svg{position:absolute;inset:0}.floor .rim{fill:rgba(30,2,8,.7);stroke:rgba(255,255,255,.2);stroke-width:4}.floor .part{fill:none;stroke:#fff;stroke-width:4;stroke-dasharray:131.95;transform:rotate(-90deg);transform-origin:50% 50%}.floor .clock b{position:absolute;inset:0;display:grid;place-items:center;font-size:33u}
.floor .line{font-size:25u;line-height:29u;font-weight:800;white-space:nowrap}.floor .track{height:9u;margin:5u 0 4u}.floor .fill{background:var(--blue)}.floor .note{font-size:16u;line-height:20u;color:rgba(255,240,235,.86);white-space:nowrap}.floor.soon .clock{animation:hurry .42s ease-in-out infinite alternate}.floor.helped{background:rgba(16,52,86,.94)}.hud.floored .streaks,.hud.floored .prize{display:none}.hud.dead .floor,.hud.tabbed .floor,.hud.tabbed .crew,.hud.tabbed .tale,.hud.tactical .crew,.hud.tactical .tale,.hud.tactical .floor{display:none}
.death.night .now,.death.night .track{display:none}.death.night .wait{padding-top:4u}
.death.slim{bottom:26u;width:560u;margin-left:-280u;padding:12u 16u 12u}.death.slim .by,.death.slim .deco,.death.slim .opt .gun,.death.slim .opt .bow{display:none!important}.death.slim .wait{margin:0;padding:0;justify-content:center}.death.slim .wait b{color:var(--blue)}.death.slim .wait kbd{margin:0 5u 0 16u}
.death.slim{display:flex;flex-direction:column-reverse;gap:9u}.death.slim.off{display:none}.death.slim .respick{margin:0;width:100%}.death.slim .respick .opt,.death.slim .respick.five .opt{height:32u;padding:5u 8u}.death.slim .opt b{position:static;margin-left:8u;font-size:15.5u;line-height:22u}
.tbl.story .row{display:grid;grid-template-columns:132u 1fr;align-items:center;min-height:45u;padding:5u 18u;font-size:18u;border-top:1px solid rgba(247,242,230,.09)}.story .row>span{color:var(--dim)}.story .dots{display:flex;gap:5u}.story .dots i{width:29u;height:29u;border-radius:50%;display:grid;place-items:center;font:800 16u/29u var(--cond);background:rgba(247,242,230,.1);color:var(--dim)}.story .dots .done{background:var(--gold);color:#2b1a05}.story .dots .lost{background:#a3131f;color:#fff}.story .dots .now{color:var(--gold);box-shadow:inset 0 0 0 2u var(--gold)}.story .bag{display:flex;gap:9u}.story .bag .ico{width:30u;height:30u;color:var(--gold)}.story .bag .gone{color:rgba(247,242,230,.2)}.story .who em{display:inline-block;font-style:normal;margin-right:14u;white-space:nowrap}.tbl.story header .ico{color:var(--gold)}
/* the fifth card: your own mix */
.yours{display:grid;grid-template-columns:1fr auto;gap:13u;margin-top:13u}.yours>*{background:none}
.ui .yours .card{display:grid;grid-template-columns:164u 1fr 1fr;gap:14u;align-items:center;min-height:78u;padding:10u 18u;background:rgba(247,242,230,.075)}.ui .yours .card:hover{background:rgba(247,242,230,.15)}.ui .yours .card.on{background:linear-gradient(135deg,#1f5540,#143729);padding-right:66u}
.ui .yours .card.empty{grid-template-columns:1fr}.yours .one{display:flex;flex-direction:column;gap:4u}.yours .one .gun{height:22u;align-self:flex-start;max-width:100%}.yours .one span{font-size:14.5u;line-height:16u;color:var(--dim)}.yours .one b{display:block;font-size:16u;line-height:18u;color:var(--w)}.yours .card.on .one span{color:rgba(247,242,230,.86)}
.ui .yours .btn{height:auto;min-width:132u;display:grid;place-items:center;font-size:20u;line-height:24u;padding:0 20u;background:rgba(20,40,58,.82)}.ui .yours .btn:hover{background:rgba(36,72,78,.92)}
/* the page where it is put together */
.page.mix{padding-top:38u;padding-bottom:26u}.mix h2{margin-bottom:11u}.mix h2::after{order:1}
.mix .from{order:2;display:flex;align-items:center;gap:5u;font-size:15.5u;line-height:20u;font-weight:600;color:var(--dim)}.mix .from span{margin-right:5u}.ui .mix .from button{height:28u;padding:0 10u;line-height:28u;font-weight:700;color:var(--w);background:rgba(247,242,230,.1)}.ui .mix .from button:hover{background:rgba(247,242,230,.22)}
.mix .two{display:grid;grid-template-columns:1fr 1fr;gap:8u}.ui .mix .side{position:relative;height:54u;padding:7u 14u 0;background:rgba(247,242,230,.075);color:var(--dim);box-shadow:inset 0 -2u 0 rgba(240,192,90,.3)}.mix .side span{position:absolute;right:14u;top:8u;font-size:14.5u;line-height:18u}.mix .side b{display:block;font-size:21u;line-height:23u;color:rgba(247,242,230,.86)}.mix .side i{font-style:normal;font-size:14.5u;line-height:17u}
.ui .mix .side.on{background:linear-gradient(135deg,#1f5540,#143729);box-shadow:inset 0 0 0 1.5u var(--gold);color:rgba(247,242,230,.86)}.mix .side.on b{color:#fff}
.guns{display:grid;grid-template-columns:repeat(6,1fr);gap:6u;margin:8u 0;min-height:74u}.ui .pick{position:relative;height:74u;padding:8u 7u 0;text-align:center;background:rgba(247,242,230,.075);transition:background .12s}.ui .pick:hover{background:rgba(247,242,230,.18)}.pick .gun{height:24u;max-width:96u;margin:0 auto 5u;color:rgba(247,242,230,.86)}.pick b{display:block;font-size:15.5u;line-height:16u;white-space:nowrap}.pick span{display:block;font-size:12.5u;line-height:14u;color:var(--dim);white-space:nowrap}
.ui .pick.on{background:linear-gradient(#ffdf92,#e9b548);color:#2b1a05}.pick.on .gun,.pick.on span{color:#2b1a05}
.case{position:relative;height:158u;overflow:hidden;background:#10231f;box-shadow:inset 0 0 0 1px rgba(240,192,90,.32)}.case canvas{position:absolute;inset:0;width:100%;height:100%}.case::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 70% 90% at 50% 50%,transparent 40%,rgba(5,12,12,.6));box-shadow:inset 0 0 0 1px rgba(240,192,90,.32)}
.case .what{position:absolute;z-index:1;left:14u;top:9u;font-size:15u;line-height:17u;color:rgba(247,242,230,.86);text-shadow:0 1u 3u rgba(5,11,26,.9)}.case .what b{display:block;font-size:20u;line-height:22u;color:#fff}
.parts{margin-top:9u}.part{display:grid;grid-template-columns:96u 1fr;align-items:center;min-height:40u;font-size:17u}.part .seg{display:flex;gap:5u}.ui .part .seg button{flex:1 1 0;height:34u;min-width:0;padding:0 6u;font-size:16.5u}.part.none span{color:var(--dim);font-size:15.5u}
.tell{margin:6u 0 9u;min-height:38u;font-size:16u;line-height:19u;color:rgba(247,242,230,.82)}.tell b{color:var(--gold)}
.mix .sums{display:grid;grid-template-columns:1fr 1fr;gap:4u 26u;padding:0}.mix .sums .fact{display:grid;grid-template-columns:96u 1fr 88u;gap:9u;align-items:center;padding:0;font-size:15u;line-height:18u}.mix .sums .fact span{font-size:15u;color:var(--dim)}.mix .sums .fact b{font-size:15u;line-height:18u;text-align:right;white-space:nowrap}
.fact .track{height:7u;border-radius:3.5u}.fact .was,.fact .now{position:absolute;top:0;bottom:0;left:0}.fact .was{background:var(--w)}.fact.more .now{background:#6fd08c}.fact.less .now{background:repeating-linear-gradient(-58deg,#ff5a55 0 3u,rgba(255,90,85,.3) 3u 6u)}.fact.more b{color:#8fe3a8}.fact.less b{color:#ff918c}
.page .keys{display:grid;grid-template-columns:1fr 1fr;column-gap:36u}.page .keys>div{display:flex;justify-content:space-between;align-items:center;gap:12u;height:46u;border-top:1px solid var(--line);font-size:18u}.page .keys>div:nth-child(-n+2){border-top:0}.page .keys>div span:first-child{white-space:nowrap}.page .keys>div span:last-child{color:var(--dim);text-align:right;font-size:17u;line-height:19u}
.gifts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10u;margin-top:14u}.gifts p{grid-column:1/-1;margin:0;font:italic 400 21u/26u var(--card);color:#f3e6c4}.gifts div{display:grid;grid-template-columns:32u 1fr auto;column-gap:8u;align-items:center;padding:11u 12u 12u;background:rgba(29,77,58,.55);box-shadow:inset 0 0 0 1px rgba(240,192,90,.32)}.gifts .ico{grid-row:1/3;width:32u;height:32u;color:var(--gold)}.gifts b{font-size:calc(17.5u*var(--fit));line-height:20u;white-space:nowrap}.gifts i{font-style:normal;grid-column:2/4;font-size:15u;line-height:17u;color:var(--gold)}.gifts span{grid-column:1/-1;margin-top:7u;font-size:15.5u;line-height:18u;color:rgba(247,242,230,.86)}
@media (max-width:1420px){.shell .left{left:56u}.panel{right:56u;width:740u}}
@media (max-width:1100px){.shell .left{left:32u}.panel{right:32u;width:700u}}
@media (prefers-reduced-motion:reduce){.ui *{transition:none!important;animation:none!important}}
`
export function installStyle(root) {
  for (const k in PICTURES) root.style.setProperty(k, PICTURES[k])
  const s = document.createElement('style')
  s.textContent = css.replace(/(-?\d*\.?\d+)u\b/g, 'calc($1*var(--u))')
  root.append(s)
}
