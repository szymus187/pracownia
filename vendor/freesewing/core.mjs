import{A as V,B as W,C as X,D as Y,E as Z,F as p,G as ee,H as te,I as se,J as ne,K as ie,L as re,M as oe,N as ge,O as ae,P as fe,Q as le,R as $e,b as y,c as b,d as S,e as U,f as z,g as R,h as I,i as _,j as P,k as A,l as O,m as T,n as j,o as B,p as C,q as F,r as G,s as D,t as H,u as N,v as q,w as E,x as J,y as K,z as Q}from"./wspolne.mjs";var f={id:"plugin-theme",version:"4.10.2"};var w=t=>`
${t?"":"/* Paperless grid */"}
${t?"":"svg.freesewing "}path.grid {
  stroke: #555;
  stroke-width: 0.3;
}
${t?"":"svg.freesewing "}path.gridline {
  stroke: #555;
  stroke-width: 0.2;
  fill: none;
}
${t?"":"svg.freesewing "}path.gridline-lg {
  stroke: #777;
  stroke-width: 0.2;
  stroke-dasharray: 1.5,1.5;
  fill: none;
}
${t?"":"svg.freesewing "}path.gridline-sm {
  stroke: #999;
  stroke-width: 0.1;
  fill: none;
}
${t?"":"svg.freesewing "}path.gridline-xs {
  stroke: #999;
  stroke-width: 0.1;
  stroke-dasharray: 0.5,0.5;
  fill: none;
}
${t?"":"svg.freesewing "}path.gridbox {
  fill: url(#grid);
}`,k=t=>`
${t?"":"/* Sample classes */"}
${t?"":"svg.freesewing "}path.sample {
  stroke-width: 0.75
}
${t?"":"svg.freesewing "}path.sample-focus {
  stroke-width: 1.5; fill: rgba(0,0,0,0.1)
}`,s=t=>Math.round(t*100)/100,n={base:"#000",fabric:"#212121",lining:"#10b981",interfacing:"#a3a3a3",canvas:"#d97706",various:"#ef4444",note:"#8b5cf6",mark:"#3b82f6",contrast:"#ec4899"};var c=(t=1,e)=>`
  ${e?"":"/* Reset */"}
  ${e?"":"svg.freesewing "}path,
  ${e?"":"svg.freesewing "}circle,
  ${e?"":"svg.freesewing "}rect {
    fill: none;
    stroke: none;
  }

  ${e?"":"/* Defaults */"}
  ${e?"":"svg.freesewing "}path,
  ${e?"":"svg.freesewing "}circle {
    stroke: ${n.base};
    stroke-opacity: 1;
    stroke-width: ${s(.3*t)};
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  ${e?"":"/* Stroke classes */"}
  ${e?"":"svg.freesewing "}.fabric {
    stroke-width: ${s(.6*t)};
    stroke: ${n.fabric};
  }
  ${e?"":"svg.freesewing "}.lining {
    stroke-width: ${s(.6*t)};
    stroke: ${n.lining};
  }
  ${e?"":"svg.freesewing "}.interfacing {
    stroke-width: ${s(.6*t)};
    stroke: ${n.interfacing};
  }
  ${e?"":"svg.freesewing "}.canvas {
    stroke-width: ${s(.6*t)};
    stroke: ${n.canvas};
  }
  ${e?"":"svg.freesewing "}.various {
    stroke-width: ${s(.6*t)};
    stroke: ${n.various};
  }
  ${e?"":"svg.freesewing "}.note {
    stroke-width: ${s(.4*t)};
    stroke: ${n.note};
  }
  ${e?"":"svg.freesewing "}.mark {
    stroke-width: ${s(.4*t)};
    stroke: ${n.mark};
  }
  ${e?"":"svg.freesewing "}.contrast {
    stroke-width: ${s(.8*t)};
    stroke: ${n.contrast};
  }

  ${e?"":"svg.freesewing "}.stroke-xs {
    stroke-width: ${s(.1*t)};
  }
  ${e?"":"svg.freesewing "}.stroke-sm {
    stroke-width: ${s(.2*t)};
  }
  ${e?"":"svg.freesewing "}.stroke-lg {
    stroke-width: ${s(.6*t)};
  }
  ${e?"":"svg.freesewing "}.stroke-xl {
    stroke-width: ${s(1*t)};
  }
  ${e?"":"svg.freesewing "}.stroke-xxl,
  ${e?"":"svg.freesewing "}.stroke-2xl {
    stroke-width: ${s(2*t)};
  }
  ${e?"":"svg.freesewing "}.stroke-3xl {
    stroke-width: ${s(3*t)};
  }
  ${e?"":"svg.freesewing "}.stroke-4xl {
    stroke-width: ${s(4*t)};
  }

  ${e?"":"svg.freesewing "}.sa {
    stroke-dasharray: 0.4, 0.8;
  }
  ${e?"":"svg.freesewing "}.help {
    stroke-width: ${s(.2*t)};
    stroke-dasharray: 15, 1.5, 1, 1.5;
  }
  ${e?"":"svg.freesewing "}.dotted {
    stroke-dasharray: 0.4, 0.8;
  }
  ${e?"":"svg.freesewing "}.dashed {
    stroke-dasharray: 1, 1.5;
  }
  ${e?"":"svg.freesewing "}.lashed {
    stroke-dasharray: 6, 6;
  }
  ${e?"":"svg.freesewing "}.hidden {
    stroke: none;
    fill: none;
  }
  ${e?"":"svg.freesewing "}.no-stroke { stroke: none !important; }
  ${e?"":"svg.freesewing "}.no-fill { fill: none !important; }
  ${e?"":"svg.freesewing "}.muted {
    stroke-opacity: 0.15;
    fill-opacity: 0.15;
  }

  ${e?"":"/* Fill classes */"}
  ${e?"":"svg.freesewing "}.fill-fabric {
    fill: ${n.fabric};
  }
  ${e?"":"svg.freesewing "}.fill-lining {
    fill: ${n.lining};
  }
  ${e?"":"svg.freesewing "}.fill-interfacing {
    fill: ${n.interfacing};
  }
  ${e?"":"svg.freesewing "}.fill-canvas {
    fill: ${n.canvas};
  }
  ${e?"":"svg.freesewing "}.fill-various {
    fill: ${n.various};
  }
  ${e?"":"svg.freesewing "}.fill-note {
    fill: ${n.note};
  }
  ${e?"":"svg.freesewing "}.fill-mark {
    fill: ${n.mark};
  }
  ${e?"":"svg.freesewing "}.fill-contrast {
    fill: ${n.contrast};
  }

  ${e?"":"/* Text */"}
  ${e?"":"svg.freesewing "}text {
    font-size: ${s(5*t)}px;
    font-family: -apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue',
      Arial, sans-serif;
    fill: ${n.base};
    text-anchor: start;
    font-weight: 200;
    dominant-baseline: ideographic;
  }
  ${e?"":"svg.freesewing "}.text-xs {
    font-size: ${s(3*t)}px;
  }
  ${e?"":"svg.freesewing "}.text-sm {
    font-size: ${s(4*t)}px;
  }
  ${e?"":"svg.freesewing "}.text-lg {
    font-size: ${s(7*t)}px;
  }
  ${e?"":"svg.freesewing "}.text-xl {
    font-size: ${s(9*t)}px;
  }
  ${e?"":"svg.freesewing "}.text-xxl {
    font-size: ${s(12*t)}px;
  }
  ${e?"":"svg.freesewing "}.text-4xl {
    font-size: ${s(36*t)}px;
  }

  ${e?"":"svg.freesewing "}.center {
    text-anchor: middle;
  }
  ${e?"":"svg.freesewing "}.baseline-center {
    alignment-baseline: central;
    dominant-baseline: central;
  }

  ${e?"":"svg.freesewing "}.right {
    text-anchor: end;
  }

  ${e?"":"/* Bartack */"}
  ${e?"":"svg.freesewing "}path.bartack {
    stroke-width: ${s(2*t)};
    stroke: #fd7e14;
    stroke-linecap: butt;
  }
`;var v={metric:`
<pattern id="grid" height="100" width="100" patternUnits="userSpaceOnUse" >
  <path class="gridline-lg" d="M 0 0 L 0 100 L 100 100" />
  <path class="gridline" d="M 50 0 L 50 100 M 0 50 L 100 50" />
  <path class="gridline-sm" d="M 10 0 L 10 100 M 20 0 L 20 100 M 30 0 L 30 100 M 40 0 L 40 100 M 60 0 L 60 100 M 70 0 L 70 100 M 80 0 L 80 100 M 90 0 L 90 100" />
  <path class="gridline-sm" d="M 0 10 L 100 10 M 0 20 L 100 20 M 0 30 L 100 30 M 0 40 L 100 40 M 0 60 L 100 60 M 0 70 L 100 70 M 0 80 L 100 80 M 0 90 L 100 90" />
  <path class="gridline-xs" d="M 5 0 L 5 100 M 15 0 L 15 100 M 25 0 L 25 100 M 35 0 L 35 100 M 45 0 L 45 100 M 55 0 L 55 100 M 65 0 L 65 100 M 75 0 L 75 100 M 85 0 L 85 100 M 95 0 L 95 100" />
  <path class="gridline-xs" d="M 0 5 L 100 5 M 0 15 L 100 15 M 0 25 L 100 25 M 0 35 L 100 35 M 0 45 L 100 45 M 0 55 L 100 55 M 0 65 L 100 65 M 0 75 L 100 75 M 0 85 L 100 85 M 0 95 L 100 95" />
</pattern>`,imperial:`
<pattern id="grid" height="25.4" width="25.4" patternUnits="userSpaceOnUse" >
  <path class="gridline-lg" d="M 0 0 L 0 25.4 L 25.4 25.4" />
  <path class="gridline" d="M 12.7 0 L 12.7 25.4 M 0 12.7 L 25.4 12.7" />
  <path class="gridline-sm" d="M 3.175 0 L 3.175 25.4 M 6.32 0 L 6.35 25.4 M 9.525 0 L 9.525 25.4 M 15.875 0 L 15.875 25.4 M 19.05 0 L 19.05 25.4 M 22.225 0 L 22.225 25.4" />
  <path class="gridline-sm" d="M 0 3.175 L 25.4 3.175 M 0 6.32 L 25.4 6.35 M 0 9.525 L 25.4 9.525 M 0 15.875 L 25.4 15.875 M 0 19.05 L 25.4 19.05 M 0 22.225 L 25.4 22.225" />
</pattern>`},u={name:f.id,version:f.version,hooks:{preRender:function(t,e={}){let l=t.attributes.get("class");if(!l||l.indexOf("freesewing")!==-1){t.attributes.set("class","freesewing"),t.style+=k(e.stripped),t.style+=w(e.stripped),t.style+=c(t.pattern.settings[0].scale,e.stripped);let $=!1;for(let o of t.pattern.settings)o.paperless&&($=!0);if($){t.pattern.settings[0].units==="imperial"?t.defs.setIfUnset("grid",v.imperial):t.defs.setIfUnset("grid",v.metric);let o=t.pattern.parts[t.pattern.activeSet],d=e.skipGrid||[];for(let r in o){let i=o[r];if(!i.hidden&&!d.includes(r)&&t.pattern.__needs(r)){let{Path:L,paths:M,getId:x,Point:a,points:h}=i.shorthand(),g=new a(0,0);typeof h.gridAnchor<"u"?g=i.points.gridAnchor:typeof h.anchor<"u"&&(g=i.points.anchor),t.defs.setIfUnset("grid_"+r,`<pattern id="grid_${r}" xlink:href="#grid" x="${g.x}" y="${g.y}"></pattern>'`),M[x()]=new L().move(i.topLeft).line(new a(i.topLeft.x,i.bottomRight.y)).line(i.bottomRight).line(new a(i.bottomRight.x,i.topLeft.y)).close().attr("class","grid").attr("style",`fill: url(#grid_${r})`)}}}}}}};export{b as Attributes,y as Bezier,le as Design,ae as Part,U as Path,fe as Pattern,S as Point,re as Snippet,oe as Store,I as beamIntersectsCircle,O as beamIntersectsCurve,_ as beamIntersectsX,P as beamIntersectsY,A as beamsIntersect,T as capitalize,R as cbqc,j as circlesIntersect,B as curveEdge,C as curveIntersectsX,F as curveIntersectsY,G as curvesIntersect,D as deg2rad,H as generateStackTransform,ie as getTransformedBounds,z as goldenRatio,ge as hidePresets,N as lineIntersectsCircle,E as lineIntersectsCurve,q as linesIntersect,J as mergeI18n,K as mergeOptions,Q as pctBasedOn,V as pctBasedOnSa,u as pluginTheme,X as pointOnBeam,Y as pointOnCurve,Z as pointOnLine,p as rad2deg,ee as round,W as snappedPctOption,te as splitCurve,se as stretchToScale,ne as units,$e as version};
