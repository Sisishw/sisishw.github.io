/* ============================================================
   THE POND  —  pages/interest.html
   (file name kept as playground.js so the <script> tags and
   history stay put; the page itself is "Pond")
   ------------------------------------------------------------
   An open underwater canvas, drawn as a pond in cross-section:
   lily pads on the surface, reeds on the banks, seaweed and stones
   on the bed. Each thing Sisi cares about is a soap bubble with its
   name inside; the more photos it holds, the bigger the bubble. Clicking one pops it and opens its pictures.

   TO ADD SOMETHING NEW
   --------------------
   Add one object to the ITEMS array below. That's the only edit
   needed: the bubble, the minimap and the viewer all read from it.

     {
       title:  'What it is',
       tag:    'SMALL LABEL',            // shown under the title
       x: 1200, y: 800,                  // bubble's top-left, world px
       note:  'A sentence for the viewer.',
       link:  'prototype.html',          // optional "read more"
       images: ['one.png', 'two.png']    // what the viewer shows
     }

   Bare filenames resolve to assets/images/. Anything starting
   with "." or "/" is used as written, so other folders work too
   (e.g. '../assets/LLG/landing/Landing pc.jpg').

   WORLD SIZE
   ----------
   WORLD below is the hard edge of the canvas — panning clamps to
   it, so the page can never drift off into empty water. It is
   currently sized for the nine interests below; as you add things,
   grow it to match or the canvas will feel crowded.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- the plane everything lives on ---------- */
  var WORLD = { w: 2500, h: 1820 };

  /* How deep the bottom of the world reads as, for the gauge. */
  var MAX_DEPTH_M = 40;

  /* Each interest is a bubble. Its size follows how many photos it
     holds (see bubbleSize), so the fuller sets read as bigger
     bubbles. x / y is the bubble's top-left corner in world px. */
  var ITEMS = [
    /* ===== NEAR THE SURFACE — the loud, outdoor, competitive ones ===== */
    {
      title: 'Tennis', tag: 'Varsity',
      x: 470, y: 290,
      note: 'Picked it up my first week of high school and finished as a varsity player. We took the championship, the first one in fourteen years.',
      images: ['tennis.jpg', 'pond/tennis-2.webp', 'pond/tennis-3.webp', 'pond/tennis-4.webp']
    },
    {
      title: 'Volleyball', tag: 'Varsity',
      x: 905, y: 150,
      note: 'Taught myself the basics in 9th grade out of pure stubbornness, made varsity, finished second at a major tournament. Still playing intramural.',
      images: ['volleyball.jpg', 'pond/volleyball-2.webp']
    },
    {
      title: 'Track & Field', tag: 'Varsity',
      x: 1210, y: 420,
      note: 'The sport where I found out I had a natural talent. No formal training, first place two years running, then top five throughout the circuit.',
      images: ['tandf.jpeg', 'pond/track-2.webp']
    },
    {
      title: 'Art & Drawing', tag: 'Self-learned',
      x: 1600, y: 170,
      note: 'On the school art team through high school, with work exhibited internationally and a few pieces that picked up awards. Still the fastest way I have of saying something.',
      images: ['drawing2.jpg', 'pond/drawing-a.webp', 'pond/drawing-b.webp', 'pond/drawing-c.webp',
               'pond/drawing-d.webp', 'pond/drawing-e.webp', 'pond/drawing-f.webp']
    },
    {
      kind: 'note',
      x: 1930, y: 600, w: 290,
      html: 'Everything here floats. Drag anywhere to swim, and the deeper you go the quieter it gets.<br><em>none of this was assigned</em>'
    },

    /* ===== MID WATER — the slow, practised ones ===== */
    {
      title: 'Peking Opera', tag: 'Since 1st grade',
      x: 420, y: 860,
      note: 'Learning it since first grade. I have performed abroad and at the National Theatre, and kept performing at international events through high school.',
      images: ['oprea.jpg']
    },
    {
      title: 'Piano', tag: 'Since age five',
      x: 1010, y: 930,
      note: 'Five years old, then a long break, then self-teaching hard classical pieces to audition for the school music team. Two years of auditions before I got the spot.',
      images: ['piano.jpg', 'pond/piano-2.webp']
    },

    /* ===== THE BOTTOM ===== */
    {
      title: 'Scuba Diving', tag: 'Advanced certified',
      x: 1640, y: 1330,
      note: 'Advanced certified. Being underwater is the closest thing I know to entering a different world, and it is where the rest of this page came from.',
      images: ['diving.jpg']
    },
    {
      kind: 'note',
      x: 640, y: 1500, w: 280,
      html: 'You have reached the bottom.<br><em>Thanks for swimming all the way down.</em>'
    }
  ];

  /* One photo makes a small bubble; every extra photo makes it grow. */
  function bubbleSize(n) { return Math.round(176 + 30 * (n - 1)); }

  /* ============================================================
     SETUP
     ============================================================ */
  var root  = document.documentElement;
  var world = document.getElementById('pgWorld');
  var view  = document.getElementById('pgViewport');
  if (!world || !view) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  /* Smaller screens get the same world at a smaller scale so more of
     it fits on screen at once. */
  function scaleFor(w) {
    if (w < 700)  return 0.55;
    if (w < 1100) return 0.75;
    return 1;
  }
  var SCALE = scaleFor(window.innerWidth);

  /* site-controls.css puts `zoom: 1.2` on :root for desktop widths.
     Pointer coordinates stay in real screen pixels while the world's
     transform is in the zoomed CSS space, so drags would run 1.2x too
     fast. Measuring a known-width probe gives the ratio without having
     to hardcode (or care about) the zoom value. */
  function measureClientScale() {
    var p = document.createElement('div');
    p.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:1px;' +
                      'visibility:hidden;pointer-events:none;';
    document.body.appendChild(p);
    var f = p.getBoundingClientRect().width / 100;
    p.parentNode.removeChild(p);
    return (f > 0.05 && f < 20) ? f : 1;
  }
  var CS = measureClientScale();

  /* ---------- zoom ----------
     A multiplier on top of SCALE, so 1 is always the designed view.
     Zooming out stops once the whole pond fits on screen (there is
     nothing to see past that but empty water), or earlier if the cards
     would shrink past legibility. Zooming in stops at ZOOM_MAX, before
     the photos start to go soft. */
  var ZOOM_MAX = 1.6;
  var MIN_SCREEN_SCALE = 0.38;             // screen px per world px, floor
  var ZOOM_STEP = 1.25;                    // per button press / key
  var zoom = 1, zoomT = 1, zoomMin = 1;
  var anchor = { x: 0, y: 0 };             // screen point zoom pivots on

  function computeZoomMin() {
    var fit = Math.min(window.innerWidth  / (WORLD.w * CS * SCALE),
                       window.innerHeight / (WORLD.h * CS * SCALE));
    var floor = MIN_SCREEN_SCALE / (CS * SCALE);
    zoomMin = Math.min(1, Math.max(fit, floor));
  }
  computeZoomMin();

  /* Screen pixels per world pixel. */
  function px() { return CS * SCALE * zoom; }

  function resolveSrc(p) {
    return encodeURI(/^[./]/.test(p) ? p : '../assets/images/' + p);
  }

  function rand(seed) {                    // deterministic per-item jitter
    var x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }


  /* ============================================================
     THE POND ITSELF
     A cross-section: lily pads on the surface with their stems
     running all the way down, reeds along both banks, seaweed and
     stones on the bed, a few streams of bubbles and two small
     schools of fish. All drawn here in the site's pink and blue.

     The still parts are one SVG, painted once. Everything that
     moves is its own small element animated with CSS transforms,
     which the browser can slide around without repainting.
     ============================================================ */
  var SVGNS = 'http://www.w3.org/2000/svg';
  var BED = WORLD.h - 120;                 // where the pond floor starts

  function sceneSvg(w, h, inner, cls) {
    return '<svg class="' + (cls || '') + '" xmlns="' + SVGNS + '" width="' + w + '" height="' + h +
           '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  function piece(cls, x, y, w, h, html, vars) {
    var el = document.createElement('div');
    el.className = 'pg-deco ' + cls;
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;' + (vars || '');
    el.innerHTML = html;
    world.appendChild(el);
    return el;
  }

  /* A lily pad seen from just below the surface: a flat disc with its
     notch, a few veins, and sometimes a lotus standing out of the water. */
  function padSvg(cx, cy, r, flower) {
    var notch = 'M' + cx + ' ' + cy + ' L' + (cx + r * 0.95) + ' ' + (cy - r * 0.05) + ' L' + (cx + r * 0.95) + ' ' + (cy + r * 0.12) + ' Z';
    var g = '<ellipse cx="' + cx + '" cy="' + (cy + 3) + '" rx="' + r + '" ry="' + (r * 0.2) + '" fill="#1D4F86" opacity=".12"/>' +
            '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r + '" ry="' + (r * 0.18) + '" fill="url(#pgPad)"/>' +
            '<path d="' + notch + '" fill="#FBFAF8"/>' +
            '<path d="M' + (cx - r * 0.7) + ' ' + cy + ' Q' + cx + ' ' + (cy - 2) + ' ' + (cx + r * 0.6) + ' ' + (cy - r * 0.08) +
              ' M' + (cx - r * 0.4) + ' ' + (cy + r * 0.12) + ' L' + cx + ' ' + cy + ' L' + (cx - r * 0.3) + ' ' + (cy - r * 0.13) +
              '" stroke="#E2EFFC" stroke-width="1.4" fill="none" opacity=".7"/>';
    if (flower) {
      var fx = cx - r * 0.25, fy = cy - 4;
      g += '<g transform="translate(' + fx + ' ' + fy + ')">' +
           '<path d="M0 0 C-14 -6 -22 -20 -18 -34 C-8 -26 -3 -14 0 0 Z" fill="#FFB3CF"/>' +
           '<path d="M0 0 C14 -6 22 -20 18 -34 C8 -26 3 -14 0 0 Z" fill="#FFB3CF"/>' +
           '<path d="M0 0 C-9 -12 -10 -30 0 -44 C10 -30 9 -12 0 0 Z" fill="#FF8FB8"/>' +
           '<path d="M0 -6 C-4 -14 -4 -26 0 -34" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>' +
           '</g>';
    }
    return g;
  }

  /* One reed blade: a long tapered leaf with a gentle curve. */
  function blade(x0, h, lean, wid) {
    var top = -h, cx = x0 + lean * 0.4, tx = x0 + lean;
    return '<path d="M' + (x0 - wid) + ' 0 Q' + (cx - wid * 0.6) + ' ' + (top * 0.55) + ' ' + tx + ' ' + top +
           ' Q' + (cx + wid * 0.6) + ' ' + (top * 0.55) + ' ' + (x0 + wid) + ' 0 Z"/>';
  }

  function buildScene() {
    var W = WORLD.w, H = WORLD.h;
    var SURF = 34;                         // the waterline, in world px

    /* ---------- the still layer ---------- */
    var pads = [
      { x: 780,  r: 92,  f: true  },
      { x: 905,  r: 58,  f: false },
      { x: 1395, r: 104, f: false },
      { x: 1520, r: 62,  f: true  },
      { x: 2010, r: 96,  f: true  },
      { x: 2190, r: 70,  f: false }
    ];
    var stems = '', padsG = '';
    pads.forEach(function (p, i) {
      var sway = (i % 2 ? 1 : -1) * (60 + i * 14);
      stems += '<path d="M' + p.x + ' ' + (SURF + 6) + ' C' + (p.x + sway) + ' ' + (H * 0.35) + ' ' +
               (p.x - sway) + ' ' + (H * 0.7) + ' ' + (p.x + sway * 0.3) + ' ' + (BED + 30) + '"/>';
      padsG += padSvg(p.x, SURF, p.r, p.f);
    });

    /* The floor: a soft bank of silt, then stones on top of it. */
    var bed = 'M0 ' + (BED + 40) + ' C 300 ' + (BED - 10) + ' 600 ' + (BED + 30) + ' 900 ' + (BED + 10) +
              ' S 1500 ' + (BED - 20) + ' 1800 ' + (BED + 14) + ' S 2300 ' + (BED + 30) + ' ' + W + ' ' + (BED - 6) +
              ' L' + W + ' ' + H + ' L0 ' + H + ' Z';
    var stones = '';
    var ST = [
      [140, 62, 26, '#2C5F96'], [205, 30, 14, '#3D74AD'], [470, 40, 18, '#FF8FB8'], [520, 22, 10, '#E2EFFC'],
      [860, 74, 30, '#24548A'], [940, 34, 15, '#3D74AD'], [1180, 26, 12, '#FFB3CF'], [1330, 52, 22, '#2C5F96'],
      [1660, 88, 34, '#24548A'], [1760, 38, 16, '#3D74AD'], [1980, 28, 12, '#E2EFFC'], [2140, 58, 24, '#2C5F96'],
      [2215, 24, 11, '#FF8FB8'], [2420, 46, 20, '#3D74AD']
    ];
    ST.forEach(function (t) {
      var y = BED + 30 + (t[0] % 7) * 6;
      stones += '<ellipse cx="' + t[0] + '" cy="' + y + '" rx="' + t[1] + '" ry="' + t[2] + '" fill="' + t[3] + '"/>' +
                '<ellipse cx="' + (t[0] - t[1] * 0.25) + '" cy="' + (y - t[2] * 0.45) + '" rx="' + (t[1] * 0.45) + '" ry="' + (t[2] * 0.22) +
                '" fill="#fff" opacity=".16"/>';
    });
    /* A small scallop shell, half buried. */
    stones += '<g transform="translate(1250 ' + (BED + 50) + ')">' +
              '<path d="M-22 0 A22 22 0 0 1 22 0 Z" fill="#FFE4EE"/>' +
              '<path d="M0 0 L-16 -14 M0 0 L-6 -20 M0 0 L6 -20 M0 0 L16 -14" stroke="#FF8FB8" stroke-width="1.6"/></g>';

    var defs =
      '<defs>' +
        '<linearGradient id="pgStem" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="' + H + '">' +
          '<stop offset="0" stop-color="#4E8BC4" stop-opacity=".45"/>' +
          '<stop offset="1" stop-color="#BFDDF7" stop-opacity=".35"/></linearGradient>' +
        '<linearGradient id="pgPad" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#7FB0DD"/><stop offset="1" stop-color="#4E8BC4"/></linearGradient>' +
        '<linearGradient id="pgBed" gradientUnits="userSpaceOnUse" x1="0" y1="' + (BED - 20) + '" x2="0" y2="' + H + '">' +
          '<stop offset="0" stop-color="#2B5E95"/><stop offset="1" stop-color="#143C68"/></linearGradient>' +
        '<linearGradient id="pgSurf" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '</defs>';

    /* The underside of the surface: a bright, slightly wavy line. */
    var surf = '<path d="M0 ' + SURF + ' Q 120 ' + (SURF - 5) + ' 240 ' + SURF + ' T 480 ' + SURF + ' T 720 ' + SURF +
               ' T 960 ' + SURF + ' T 1200 ' + SURF + ' T 1440 ' + SURF + ' T 1680 ' + SURF + ' T 1920 ' + SURF +
               ' T 2160 ' + SURF + ' T 2400 ' + SURF + ' T 2640 ' + SURF + '" stroke="#fff" stroke-width="2" fill="none" opacity=".9"/>' +
               '<rect x="0" y="' + SURF + '" width="' + W + '" height="60" fill="url(#pgSurf)" opacity=".55"/>';

    var still = document.createElement('div');
    still.className = 'pg-scene';
    still.setAttribute('aria-hidden', 'true');
    still.innerHTML = sceneSvg(W, H,
      defs + surf +
      '<g fill="none" stroke="url(#pgStem)" stroke-width="3" stroke-linecap="round">' + stems + '</g>' +
      '<path d="' + bed + '" fill="url(#pgBed)"/>' + stones + padsG);
    world.appendChild(still);

    /* ---------- reeds along both banks ---------- */
    var reedDefs = '<defs><linearGradient id="pgReed" x1="0" y1="0" x2="0" y2="1">' +
                   '<stop offset="0" stop-color="#1D4F86"/><stop offset=".55" stop-color="#4E8BC4"/>' +
                   '<stop offset="1" stop-color="#9FC6EE"/></linearGradient></defs>';
    function reeds(x, h, flip, dur, delay) {
      var w = 190, out = '';
      var spec = [[60, 1, -30, 7], [95, 0.86, 26, 6], [130, 0.72, 60, 5.5], [30, 0.64, -50, 5], [150, 0.5, 40, 4.5]];
      spec.forEach(function (b) { out += blade(b[0], h * b[1], b[2] * (flip ? -1 : 1), b[3]); });
      /* Two cattails standing above the leaves. */
      var cat = '';
      [[78, 1.04], [112, 0.92]].forEach(function (c) {
        var top = -h * c[1];
        cat += '<path d="M' + c[0] + ' 0 L' + c[0] + ' ' + top + '" stroke="#1D4F86" stroke-width="2.4"/>' +
               '<rect x="' + (c[0] - 6) + '" y="' + (top + 26) + '" width="12" height="70" rx="6" fill="#1D4F86"/>' +
               '<path d="M' + c[0] + ' ' + (top + 26) + ' L' + c[0] + ' ' + top + '" stroke="#1D4F86" stroke-width="1.6"/>';
      });
      var inner = '<g transform="translate(0 ' + h * 1.08 + ')"><g fill="url(#pgReed)">' + out + '</g>' + cat + '</g>';
      piece('pg-reeds', x, BED + 60 - h * 1.08, w, h * 1.08,
        sceneSvg(w, Math.round(h * 1.08), reedDefs + inner), '--dur:' + dur + 's;--delay:' + delay + 's;');
    }
    reeds(-30, 1180, false, 11, -2);
    reeds(120, 860, true, 13, -6);
    reeds(W - 250, 1260, true, 12, -4);
    reeds(W - 120, 900, false, 10, -1);

    /* ---------- seaweed on the bed ---------- */
    function weed(x, h, color, dur, delay) {
      var w = 90, ribbons = '';
      [[30, 1, 1], [52, 0.78, -1], [70, 0.6, 1]].forEach(function (r) {
        var hh = h * r[1], s = r[2] * 14, x0 = r[0];
        ribbons += '<path d="M' + (x0 - 5) + ' ' + h + ' C' + (x0 - 5 + s) + ' ' + (h - hh * 0.3) + ' ' + (x0 - 5 - s) + ' ' + (h - hh * 0.6) +
                   ' ' + (x0 + s * 0.4) + ' ' + (h - hh) + ' C' + (x0 + 5 - s) + ' ' + (h - hh * 0.6) + ' ' + (x0 + 5 + s) + ' ' + (h - hh * 0.3) +
                   ' ' + (x0 + 5) + ' ' + h + ' Z"/>';
      });
      piece('pg-weed', x, BED + 50 - h, w, h,
        sceneSvg(w, h, '<g fill="' + color + '">' + ribbons + '</g>'),
        '--dur:' + dur + 's;--delay:' + delay + 's;');
    }
    weed(300, 230, '#FF8FB8', 7, -1);
    weed(360, 160, '#BFDDF7', 8.5, -3);
    weed(1010, 280, '#BFDDF7', 9, -2);
    weed(1090, 190, '#FFB3CF', 7.5, -5);
    weed(1880, 250, '#FF8FB8', 8, -4);
    weed(1950, 170, '#BFDDF7', 6.5, -1.5);
    weed(2330, 210, '#FFB3CF', 9.5, -3);

    /* ---------- bubbles rising from the bed ---------- */
    [[520, 9], [1290, 11], [2060, 10]].forEach(function (v, k) {
      var html = '';
      for (var j = 0; j < 4; j++) {
        var size = 5 + ((j * 7 + k * 3) % 9);
        html += '<i style="--s:' + size + 'px;--x:' + (((j * 13 + k * 5) % 22) - 11) + 'px;--dur:' + (v[1] + (j % 3)) +
                's;--delay:' + (-(j * v[1] / 4)).toFixed(2) + 's"></i>';
      }
      piece('pg-vent', v[0], BED - 1000, 40, 1000, html);
    });

    /* ---------- two small schools of fish ---------- */
    var tiny = '<path d="M20.5 9.5 L29 2.8 Q27.2 9.5 29 16.2 Z"/>' +
               '<path d="M1 9.6 C3.6 3.4 10.6 1.8 16.4 3.6 C19.8 4.7 21.6 7 22.4 9.5 C21.6 12 19.8 14.3 16.4 15.4 C10.6 17.2 3.6 15.6 1 9.6 Z"/>';
    function school(y, color, dur, delay, dir) {
      var spots = [[0, 18], [34, 0], [46, 34], [80, 14], [96, 44]];
      var html = '';
      spots.forEach(function (sp, j) {
        html += '<span style="left:' + sp[0] + 'px;top:' + sp[1] + 'px;--bd:' + (1.6 + j * 0.25) + 's">' +
                sceneSvg(30, 19, '<g fill="' + color + '">' + tiny + '</g>') + '</span>';
      });
      piece('pg-school' + (dir < 0 ? ' is-rtl' : ''), 0, y, 140, 70, html,
        '--dur:' + dur + 's;--delay:' + delay + 's;--run:' + (W + 200) + 'px;');
    }
    school(700, 'rgba(29,79,134,.42)', 70, -20, 1);
    school(1130, 'rgba(255,143,184,.75)', 90, -55, -1);
  }

  /* ============================================================
     BUBBLE INTERACTION
     Hover: the bubble wobbles as if touched, then settles.
     Click: it pops into droplets, the viewer opens, and when the
     viewer closes the bubble blows back up in place.
     ============================================================ */
  var popped = null;

  function bindBubble(el, bubble, item) {
    el.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || el.classList.contains('is-popping')) return;
      el.classList.remove('is-wobble');
      void el.offsetWidth;                 // restart the wobble each time
      el.classList.add('is-wobble');
    });
    el.addEventListener('animationend', function (e) {
      if (e.animationName === 'pgWobble') el.classList.remove('is-wobble');
    });
    el.addEventListener('click', function () {
      if (dragMoved) return;               // that click was the end of a drag
      if (reduceMotion) { openViewer(item); return; }
      if (el.classList.contains('is-popping')) return;
      el.classList.remove('is-wobble', 'is-reform');
      el.classList.add('is-popping');
      popped = el;
      setTimeout(function () { openViewer(item); }, 260);
    });
  }

  /* Called when the viewer closes. */
  function reformBubble() {
    if (!popped) return;
    var el = popped;
    popped = null;
    el.classList.remove('is-popping');
    void el.offsetWidth;
    el.classList.add('is-reform');
    setTimeout(function () { el.classList.remove('is-reform'); }, 900);
  }

  /* ============================================================
     BUILD THE WORLD
     ============================================================ */
  world.style.width  = WORLD.w + 'px';
  world.style.height = WORLD.h + 'px';

  var counter = 0;
  ITEMS.forEach(function (item) { if (item.kind !== 'note') item.no = ++counter; });

  buildScene();

  ITEMS.forEach(function (item, i) {
    var isNote = item.kind === 'note';
    var el = document.createElement(isNote ? 'div' : 'button');
    el.className = isNote ? 'pg-item pg-item--note' : 'pg-item';
    el.style.left = item.x + 'px';
    el.style.top  = item.y + 'px';

    /* Each thing drifts on its own clock, otherwise the whole pond
       breathes in unison and reads as one animation instead of many. */
    el.style.setProperty('--dur',   (8 + rand(i + 1) * 6).toFixed(2) + 's');
    el.style.setProperty('--delay', (-rand(i + 7) * 9).toFixed(2) + 's');
    el.style.setProperty('--bob',   (-10 - rand(i + 13) * 12).toFixed(1) + 'px');
    el.style.setProperty('--drift', ((rand(i + 21) - 0.5) * 16).toFixed(1) + 'px');

    if (isNote) {
      item.w = item.w || 280;
      item.h = 110;
      el.style.setProperty('--w', item.w + 'px');
      var note = document.createElement('p');
      note.className = 'pg-note';
      note.innerHTML = item.html;
      el.appendChild(note);
    } else {
      var n = item.images.length;
      var d = bubbleSize(n);
      item.w = item.h = d;
      el.type = 'button';
      el.style.setProperty('--d', d + 'px');
      el.setAttribute('aria-label', item.title + ', ' + n + (n === 1 ? ' photo' : ' photos'));

      /* The bubble: clear glass at rest, its soap film blooming into
         colour when you reach it. Both are still images rendered
         ahead of time, tilted a little differently for each bubble
         (the light always comes from the top left, like the sun
         shafts). Inside, the interest is simply typeset. */
      var tilt = 'style="transform:rotate(' + Math.round((rand(i + 31) - 0.5) * 40) + 'deg)"';
      var v = 1 + i % 3;
      var bubble = document.createElement('span');
      bubble.className = 'pg-bubble';
      bubble.innerHTML =
        '<img class="pg-bubble-glass" src="../assets/images/pond/bubble-clear-' + v + '.webp?v=2" alt="" draggable="false" ' + tilt + '>' +
        '<img class="pg-bubble-film" src="../assets/images/pond/bubble-' + v + '.webp" alt="" draggable="false" ' + tilt + '>' +
        '<span class="pg-bubble-label">' +
          '<span class="pg-bubble-no">' + ('0' + item.no).slice(-2) + '</span>' +
          '<span class="pg-bubble-title"></span>' +
          '<span class="pg-bubble-tag"></span>' +
        '</span>';
      bubble.querySelector('.pg-bubble-title').textContent = item.title;
      bubble.querySelector('.pg-bubble-tag').textContent = item.tag;
      var pop = document.createElement('span');
      pop.className = 'pg-pop';
      pop.setAttribute('aria-hidden', 'true');
      for (var k = 0; k < 10; k++) {
        pop.insertAdjacentHTML('beforeend', '<i style="--a:' + (k * 36 + rand(i * 10 + k) * 18).toFixed(0) +
          'deg;--r:' + (0.55 + rand(i * 10 + k + 3) * 0.25).toFixed(2) + ';--s:' + (4 + Math.round(rand(i + k * 5) * 5)) + 'px"></i>');
      }
      bindBubble(el, bubble, item);
      el.appendChild(bubble);
      el.appendChild(pop);


    }

    world.appendChild(el);

    /* Where this item's words sit in the world: the caption under a
       bubble, or the middle of a note. Its text colour is picked from
       the water there. */
    item.el = el;
    item.textY = isNote ? item.y + 50 : item.y + item.h / 2;
  });

  /* ============================================================
     CAMERA
     `cam` is the world coordinate sitting at the top-left of the
     viewport. Everything else is derived from it.
     ============================================================ */
  var cam  = { x: 0, y: 0 };               // rendered
  var camT = { x: 0, y: 0 };               // where it is heading
  var vel  = { x: 0, y: 0 };               // momentum after a throw

  function viewW() { return window.innerWidth  / px(); }
  function viewH() { return window.innerHeight / px(); }

  function clampCam(c) {
    var mx = WORLD.w - viewW();
    var my = WORLD.h - viewH();
    c.x = mx <= 0 ? mx / 2 : clamp(c.x, 0, mx);
    c.y = my <= 0 ? my / 2 : clamp(c.y, 0, my);
  }

  /* Open at the very top of the shallow left. y must be 0, not merely
     small: the navbar and masthead fade with cam.y, so starting part
     way down would load the page with them already half gone. */
  camT.x = 120;
  camT.y = 0;
  clampCam(camT);
  cam.x = camT.x;
  cam.y = camT.y;

  /* ---------- zooming ----------
     setZoom() changes the scale while keeping the world point under
     the anchor (the cursor, the pinch midpoint, or the screen centre)
     exactly where it is, so the pond grows and shrinks around what
     you are looking at rather than around the top-left corner. */
  function setZoom(z) {
    var p = px();
    var wx = cam.x  + anchor.x / p, wy = cam.y  + anchor.y / p;
    var tx = camT.x + anchor.x / p, ty = camT.y + anchor.y / p;
    zoom = z;
    p = px();
    cam.x  = wx - anchor.x / p;  cam.y  = wy - anchor.y / p;
    camT.x = tx - anchor.x / p;  camT.y = ty - anchor.y / p;
    clampCam(cam);
    clampCam(camT);
  }

  /* Ask for a zoom level; the main loop eases towards it. */
  function zoomTo(z, ax, ay, instant) {
    zoomT = clamp(z, zoomMin, ZOOM_MAX);
    anchor.x = ax === undefined ? window.innerWidth  / 2 : ax;
    anchor.y = ay === undefined ? window.innerHeight / 2 : ay;
    vel.x = vel.y = 0;
    dismissHint();
    if (instant || reduceMotion) setZoom(zoomT);
  }

  /* ---------- dragging ---------- */
  var dragging = false, dragId = null, dragMoved = false;
  var last = { x: 0, y: 0 };
  var hint = document.getElementById('pgHint');
  var hintDone = false;

  /* Two fingers down turns a drag into a pinch. */
  var touches = {};
  var pinch = null;                        // { dist, mx, my } while pinching

  function touchList() {
    return Object.keys(touches).map(function (k) { return touches[k]; });
  }

  function pinchState() {
    var t = touchList();
    var dx = t[1].x - t[0].x, dy = t[1].y - t[0].y;
    return {
      dist: Math.max(Math.sqrt(dx * dx + dy * dy), 1),
      mx: (t[0].x + t[1].x) / 2,
      my: (t[0].y + t[1].y) / 2
    };
  }

  function dismissHint() {
    if (hintDone || !hint) return;
    hintDone = true;
    hint.classList.add('is-gone');
  }

  /* Deliberately NOT setPointerCapture: capturing the pointer also
     retargets the follow-up `click` to the viewport, which would stop
     any card from ever opening. Listening on window instead keeps the
     drag alive outside the element without stealing the click. */
  view.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;

    if (e.pointerType === 'touch') {
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (touchList().length === 2) {
        dragging = false;
        dragMoved = true;                  // a pinch never opens a card
        vel.x = vel.y = 0;
        pinch = pinchState();
        return;
      }
    }

    dragging = true;
    dragMoved = false;
    dragId = e.pointerId;
    last.x = e.clientX;
    last.y = e.clientY;
    vel.x = vel.y = 0;
    view.classList.add('is-dragging');
  });

  window.addEventListener('pointermove', function (e) {
    if (touches[e.pointerId]) {
      touches[e.pointerId].x = e.clientX;
      touches[e.pointerId].y = e.clientY;
    }

    if (pinch && touchList().length >= 2) {
      var now = pinchState();
      /* Pan with the midpoint, then scale around it. */
      camT.x -= (now.mx - pinch.mx) / px();
      camT.y -= (now.my - pinch.my) / px();
      cam.x = camT.x;
      cam.y = camT.y;
      zoomTo(zoomT * now.dist / pinch.dist, now.mx, now.my, true);
      pinch = now;
      return;
    }

    if (!dragging || e.pointerId !== dragId) return;
    var dx = e.clientX - last.x;
    var dy = e.clientY - last.y;
    last.x = e.clientX;
    last.y = e.clientY;

    if (Math.abs(dx) + Math.abs(dy) > 2) {
      dragMoved = true;
      dismissHint();
    }

    camT.x -= dx / px();
    camT.y -= dy / px();
    clampCam(camT);

    /* Keep the last movement as the throw velocity. */
    vel.x = -dx / px();
    vel.y = -dy / px();
  });

  function endDrag(e) {
    if (e && touches[e.pointerId]) {
      delete touches[e.pointerId];
      if (pinch) {
        /* Don't hand the leftover finger a drag — it would jump. */
        if (touchList().length < 2) pinch = null;
        setTimeout(function () { dragMoved = false; }, 0);
        return;
      }
    }
    if (!e) { touches = {}; pinch = null; }
    if (!dragging || (e && e.pointerId !== dragId)) return;
    dragging = false;
    view.classList.remove('is-dragging');
    /* A click fires right after pointerup; clear the flag once that has
       had its chance to run. */
    setTimeout(function () { dragMoved = false; }, 0);
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  /* Releasing outside the window never sends pointerup. */
  window.addEventListener('blur', function () { endDrag(null); });

  /* ---------- wheel / trackpad ---------- */
  view.addEventListener('wheel', function (e) {
    e.preventDefault();
    dismissHint();
    vel.x = vel.y = 0;
    /* Line-mode wheels report ~3 lines per notch; normalise to pixels. */
    var k = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? window.innerHeight : 1;

    /* Trackpad pinch arrives as a wheel with ctrlKey set; Ctrl/⌘ +
       wheel on a mouse does the same. Both zoom around the cursor.
       The clamp keeps a coarse mouse notch from leaping. */
    if (e.ctrlKey || e.metaKey) {
      var f = Math.exp(clamp(-e.deltaY * k * 0.01, -0.22, 0.22));
      zoomTo(zoomT * f, e.clientX, e.clientY);
      return;
    }

    camT.x += (e.deltaX * k) / px();
    camT.y += (e.deltaY * k) / px();
    clampCam(camT);
  }, { passive: false });

  /* Safari reports trackpad pinches as gesture events instead. */
  var gestureBase = 1;
  view.addEventListener('gesturestart', function (e) {
    e.preventDefault();
    gestureBase = zoomT;
  });
  view.addEventListener('gesturechange', function (e) {
    e.preventDefault();
    zoomTo(gestureBase * e.scale, e.clientX, e.clientY);
  });
  view.addEventListener('gestureend', function (e) { e.preventDefault(); });

  /* ---------- zoom control ---------- */
  var zoomIn   = document.getElementById('pgZoomIn');
  var zoomOut  = document.getElementById('pgZoomOut');
  var zoomRead = document.getElementById('pgZoomRead');
  var shownZoom = null;

  zoomIn.addEventListener('click',   function () { zoomTo(zoomT * ZOOM_STEP); });
  zoomOut.addEventListener('click',  function () { zoomTo(zoomT / ZOOM_STEP); });
  zoomRead.addEventListener('click', function () { zoomTo(1); });

  function paintZoom() {
    var pct = Math.round(zoom * 100);
    if (pct === shownZoom) return;
    shownZoom = pct;
    zoomRead.textContent = pct + '%';

    /* Zoomed out, the words would shrink with the cards until they
       were unreadable. They grow back part of the way instead — enough
       to stay legible, not so much that they crowd the photos — and
       the small uppercase tags, which can't be rescued at that size,
       fade out so the overview stays clean. */
    /* Stepped rather than continuous: each change re-lays and redraws
       every caption, so mid-zoom it moves in a few small steps instead
       of repainting the whole pond on every frame. */
    var boost = zoom < 1 ? Math.round(Math.pow(1 / zoom, 0.6) * 12) / 12 : 1;
    setVar(world, '--pg-text-boost', boost.toFixed(3));
    setVar(world, '--pg-tag-o', (Math.round(clamp((zoom - 0.45) / 0.15, 0, 1) * 4) / 4).toFixed(2));
    zoomOut.disabled = zoomT <= zoomMin + 0.001;
    zoomIn.disabled  = zoomT >= ZOOM_MAX - 0.001;
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (lbOpen) return;                    // the lightbox owns the keys

    /* + / − / 0 zoom, but leave Ctrl/⌘ combos to the browser. */
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      var z = null;
      if (e.key === '+' || e.key === '=') z = zoomT * ZOOM_STEP;
      else if (e.key === '-' || e.key === '_') z = zoomT / ZOOM_STEP;
      else if (e.key === '0') z = 1;
      if (z !== null) { e.preventDefault(); zoomTo(z); return; }
    }

    var step = e.shiftKey ? 520 : 180;
    var moved = true;
    switch (e.key) {
      case 'ArrowLeft':  camT.x -= step; break;
      case 'ArrowRight': camT.x += step; break;
      case 'ArrowUp':    camT.y -= step; break;
      case 'ArrowDown':  camT.y += step; break;
      case 'Home':       camT.x = 120; camT.y = 0; break;
      case 'End':        camT.y = WORLD.h; break;
      default: moved = false;
    }
    if (!moved) return;
    e.preventDefault();
    vel.x = vel.y = 0;
    clampCam(camT);
    dismissHint();
  });

  /* ---------- back to the surface ---------- */
  var surfaceBtn = document.getElementById('pgSurface');
  surfaceBtn.addEventListener('click', function () {
    vel.x = vel.y = 0;
    camT.x = 120;
    camT.y = 0;
    clampCam(camT);
  });

  /* ============================================================
     DEPTH  →  COLOUR
     One ramp drives the water, the ink, the card stock and the
     shadows, so the whole page dims together as you sink.
     ============================================================ */
  var WATER = [
    [0.00, [251, 250, 248]],
    [0.12, [255, 238, 245]],
    [0.30, [226, 239, 252]],
    [0.52, [186, 215, 243]],
    [0.74, [126, 171, 216]],
    [0.90, [ 66, 118, 172]],
    [1.00, [ 29,  79, 134]]
  ];

  function mix(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }

  function waterAt(d) {
    d = clamp(d, 0, 1);
    for (var i = 1; i < WATER.length; i++) {
      if (d <= WATER[i][0]) {
        var lo = WATER[i - 1], hi = WATER[i];
        return mix(lo[1], hi[1], (d - lo[0]) / (hi[0] - lo[0]));
      }
    }
    return WATER[WATER.length - 1][1];
  }

  function rgb(c)        { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function rgba(c, a)    { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  var INK_LIGHT = [23, 23, 27];
  var INK_DARK  = [251, 250, 248];
  var CARD_TOP  = [255, 255, 255];
  var CARD_DEEP = [255, 255, 255];   /* cards stay paper all the way down */
  var ACC_TOP   = [194, 24, 91];
  var ACC_DEEP  = [255, 143, 184];

  var WATER_SAMPLES = 6;
  var waterEl = document.querySelector('.pg-water');
  var bottomHud = [].slice.call(document.querySelectorAll('.pg-hint, .pg-map, .pg-zoom'));
  var depthHud  = document.querySelector('.pg-depth');

  function luminance(c) {
    function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
  }

  /* 0 = dark ink, 1 = pale ink, for text sitting on water of depth d.
     Dark and pale ink give equal contrast where the water's luminance
     is about 0.21. The switch is kept very short either side of that:
     any wider and text sitting near it settles on mid-grey, which reads
     on nothing. */
  function inkAtDepth(d) {
    return clamp((0.22 - luminance(waterAt(d))) / 0.02, 0, 1);
  }

  /* The photo mats go dark only in genuinely dark water. On the mid
     blues a white mat still reads as paper, and a navy one there just
     looks grubby next to its white neighbours. */
  function cardAtDepth(d) {
    return clamp((0.1 - luminance(waterAt(d))) / 0.04, 0, 1);
  }

  /* Every depth-driven variable for one piece of the page, set on that
     element so its children inherit it. Skips the write when nothing
     has changed, since this runs every frame. */
  function setInk(el, t, tc) {
    if (!el) return;
    if (tc === undefined) tc = t;
    var key = t.toFixed(3) + '/' + tc.toFixed(3);
    if (el._pgInk === key) return;
    el._pgInk = key;
    var ink = mix(INK_LIGHT, INK_DARK, t);
    var st = el.style;
    st.setProperty('--pg-ink', rgb(ink));
    st.setProperty('--pg-ink-soft', rgba(ink, 0.72));
    /* Captions sit straight on the water, so they carry a halo of the
       opposite polarity to the ink — pale behind dark text, near-black
       behind pale text. */
    st.setProperty('--pg-ink-halo', rgba(mix([255, 255, 255], [3, 16, 32], t), 0.75));
    st.setProperty('--pg-card', rgb(mix(CARD_TOP, CARD_DEEP, tc)));
    st.setProperty('--pg-accent', rgb(mix(ACC_TOP, ACC_DEEP, t)));
    st.setProperty('--pg-line',
      t < 0.5 ? 'rgba(78,139,196,' + (0.35 - t * 0.1).toFixed(2) + ')'
              : 'rgba(194,225,252,' + (0.20 + t * 0.16).toFixed(2) + ')');
    st.setProperty('--pg-shadow',
      'rgba(' + Math.round(78 - 72 * tc) + ',' + Math.round(139 - 127 * tc) + ',' +
      Math.round(196 - 166 * tc) + ',' + (0.22 + tc * 0.3).toFixed(2) + ')');
  }

  var knob   = document.getElementById('pgKnob');
  var readEl = document.getElementById('pgRead');
  var rays   = document.getElementById('pgRays');

  /* Read by the canvas: how deep we are, so the fish carries a pool of
     light down where the water goes black. */
  var fishDepth = 0;

  /* Depth is measured against how far the camera can actually travel,
     not against the raw world height. The camera clamps half a screen
     in from each edge, so raw y/WORLD.h could never reach either end of
     the ramp — the bottom would stay mid-blue instead of going black.
     This way 0 is "scrolled to the top" and 1 is "scrolled to the
     bottom" whatever size the world or the window is.

     The range is taken from the view height at 100% zoom, so a given
     spot in the pond always has the same water colour: zooming out
     just shows more of the ramp at once instead of re-stretching it. */
  function depthAt(y) {
    var vh = window.innerHeight / (CS * SCALE);
    var lo = vh / 2;
    var hi = WORLD.h - vh / 2;
    return hi > lo ? clamp((y - lo) / (hi - lo), 0, 1) : 0;
  }

  /* Custom properties on :root restyle the whole page, so they are
     only written when the value really changes. */
  function setVar(el, name, v) {
    var c = el._pgVars || (el._pgVars = {});
    if (c[name] === v) return;
    c[name] = v;
    el.style.setProperty(name, v);
  }

  function paintDepth() {
    var vh = viewH();
    var topD = depthAt(cam.y);
    var botD = depthAt(cam.y + vh);
    var midD = depthAt(cam.y + vh / 2);
    fishDepth = midD;

    setVar(root, '--pg-water-top', rgb(waterAt(topD)));
    setVar(root, '--pg-water-bot', rgb(waterAt(botD)));

    /* The water is painted from several samples down the screen, not
       just its two ends — zoomed out, a straight top-to-bottom blend
       would skip the mid-blues entirely and misstate what sits behind
       every card in between. */
    var stops = [];
    for (var s = 0; s <= WATER_SAMPLES; s++) {
      var k = s / WATER_SAMPLES;
      stops.push(rgb(waterAt(depthAt(cam.y + vh * k))) + ' ' + (k * 100).toFixed(1) + '%');
    }
    waterEl.style.background = 'linear-gradient(180deg,' + stops.join(',') + ')';

    /* Text colour is decided locally, from the water actually behind
       it, rather than once for the whole screen. At 100% the screen
       holds a narrow band of depth so it barely matters, but zoomed
       out the same view runs from pale shallows to near-black, and no
       single ink works on both.

       Root carries the centre of the screen (the viewer reads it);
       the chrome up top, the controls along the bottom and the gauge
       in the middle each read their own strip; every card reads the
       water at its own caption. */
    setInk(root, inkAtDepth(midD), cardAtDepth(midD));
    setInk(navbar, inkAtDepth(depthAt(cam.y + vh * 0.06)));
    setInk(titleBlock, inkAtDepth(depthAt(cam.y + vh * 0.1)));
    var bottomInk = inkAtDepth(depthAt(cam.y + vh * 0.93));
    bottomHud.forEach(function (el) { setInk(el, bottomInk); });
    setInk(depthHud, inkAtDepth(midD));
    setInk(surfaceBtn, inkAtDepth(depthAt(cam.y + vh * 0.69)));   // docked below the gauge
    ITEMS.forEach(function (item) {
      var d = depthAt(item.textY);
      setInk(item.el, inkAtDepth(d), cardAtDepth(d));
    });

    var ro = clamp(1 - topD * 3.4, 0, 1).toFixed(2);
    if (rays._pgO !== ro) { rays._pgO = ro; rays.style.opacity = ro; }

    knob.style.top = (midD * 100).toFixed(2) + '%';
    readEl.textContent = '−' + Math.round(midD * MAX_DEPTH_M) + ' m';

    surfaceBtn.classList.toggle('is-on', midD > 0.12);
  }

  /* ============================================================
     TOP CHROME
     The navbar and the "Pond" masthead get out of the way as soon as
     you leave the surface, and come back when you return to it —
     the same idea as the navbar-fades-on-scroll behaviour the other
     pages use, driven by the camera instead of scrollTop.

     Tied to vertical position only: panning sideways along the
     surface keeps the masthead, because "back at the top" is what
     brings it back. The fade finishes just after the "Back to
     surface" button appears (midD > 0.12, i.e. cam.y ≈ 128), so
     there is never a moment with no way out of the pond.
     ============================================================ */
  var navbar     = document.querySelector('.navbar');
  var titleBlock = document.querySelector('.pg-title-block');
  var CHROME_HOLD = 40;                   // slack before it starts to go
  var CHROME_FADE = 170;                  // world px over which it fades

  function paintChrome() {
    var o = clamp(1 - (cam.y - CHROME_HOLD) / CHROME_FADE, 0, 1);
    if (navbar) {
      navbar.style.opacity = o;
      /* Invisible links must not keep swallowing drags in that corner. */
      navbar.style.pointerEvents = o < 0.05 ? 'none' : '';
    }
    /* Inside .pg-hud, which is already pointer-events: none. Zoomed
       out, the top row of cards slides up under the masthead, so it
       steps aside then too; the navbar stays put as the way out. */
    if (titleBlock) titleBlock.style.opacity = o * clamp((zoom - 0.62) / 0.3, 0, 1);
  }

  /* ============================================================
     MINIMAP
     ============================================================ */
  var map      = document.getElementById('pgMap');
  var mapInner = document.getElementById('pgMapInner');
  var mapView  = document.getElementById('pgMapView');

  mapInner.style.paddingTop = (WORLD.h / WORLD.w * 100) + '%';

  /* The map is the pond in miniature: the same water ramp from the
     surface down, and each card as a tiny print in its own colour,
     so it reads as the place rather than a scatter of dots. */
  (function () {
    var stops = [];
    for (var k = 0; k <= 10; k++) {
      stops.push(rgb(waterAt(depthAt(WORLD.h * k / 10))) + ' ' + (k * 10) + '%');
    }
    mapInner.style.background = 'linear-gradient(180deg,' + stops.join(',') + ')';
  })();

  ITEMS.forEach(function (item) {
    var mark = document.createElement('span');
    if (item.kind === 'note') {
      mark.className = 'pg-map-note';
      mark.style.left  = (item.x / WORLD.w * 100) + '%';
      mark.style.top   = ((item.y + 20) / WORLD.h * 100) + '%';
      mark.style.width = (item.w / WORLD.w * 100) + '%';
    } else {
      mark.className = 'pg-map-bubble';
      mark.style.left   = (item.x / WORLD.w * 100) + '%';
      mark.style.top    = (item.y / WORLD.h * 100) + '%';
      mark.style.width  = (item.w / WORLD.w * 100) + '%';
      mark.style.height = (item.h / WORLD.h * 100) + '%';
    }
    mapInner.insertBefore(mark, mapView);
  });

  /* The site's fish marks where you are, in the middle of the view box. */
  mapView.innerHTML =
    '<svg class="pg-map-fish" viewBox="0 0 30 19" aria-hidden="true">' +
      '<path d="M20.5 9.5 L29 2.8 Q27.2 9.5 29 16.2 Z" fill="#1D4F86"/>' +
      '<path d="M1 9.6 C3.6 3.4 10.6 1.8 16.4 3.6 C19.8 4.7 21.6 7 22.4 9.5 C21.6 12 19.8 14.3 16.4 15.4 C10.6 17.2 3.6 15.6 1 9.6 Z" fill="#4E8BC4"/>' +
      '<circle cx="6" cy="8" r="1.7" fill="#17171B"/>' +
    '</svg>';

  map.addEventListener('pointerdown', function (e) {
    var r = mapInner.getBoundingClientRect();
    if (r.width <= 0) return;
    vel.x = vel.y = 0;
    camT.x = ((e.clientX - r.left) / r.width)  * WORLD.w - viewW() / 2;
    camT.y = ((e.clientY - r.top)  / r.height) * WORLD.h - viewH() / 2;
    clampCam(camT);
    dismissHint();
    e.stopPropagation();
  });

  function paintMap() {
    mapView.style.left   = (cam.x / WORLD.w * 100) + '%';
    mapView.style.top    = (cam.y / WORLD.h * 100) + '%';
    mapView.style.width  = clamp(viewW() / WORLD.w * 100, 2, 100) + '%';
    mapView.style.height = clamp(viewH() / WORLD.h * 100, 2, 100) + '%';
  }

  /* ============================================================
     VIEWER
     One picture at a time with its brief beside it. Clicking a photo
     opens that photo directly — there is no intermediate grid — and
     the arrows step through the rest of that item's set. Clicking the
     water behind it closes.
     ============================================================ */
  var lb      = document.getElementById('pgLb');
  var lbVeil  = document.getElementById('pgLbVeil');
  var lbTag   = document.getElementById('pgLbTag');
  var lbTitle = document.getElementById('pgLbTitle');
  var lbNote  = document.getElementById('pgLbNote');
  var lbLink  = document.getElementById('pgLbLink');
  var lbClose = document.getElementById('pgLbClose');
  var stageImg = document.getElementById('pgFocusImg');
  var stageMeta = document.getElementById('pgFocusMeta');
  var prevBtn = document.getElementById('pgPrev');
  var nextBtn = document.getElementById('pgNext');
  var thumbsEl = document.getElementById('pgThumbs');
  var peekNext = document.getElementById('pgPeekNext');
  var peekPrev = document.getElementById('pgPeekPrev');

  var lbOpen = false, lbItem = null, lbIndex = 0;

  function openViewer(item) {
    lbItem = item;
    lbOpen = true;

    lbTag.textContent   = item.tag;
    lbTitle.textContent = item.title;
    lbNote.textContent  = item.note || '';

    if (item.link) {
      lbLink.href = item.link;
      lbLink.hidden = false;
    } else {
      lbLink.hidden = true;
    }

    /* Arrows and the "02 / 05" counter are only meaningful for an item
       that actually holds more than one picture. */
    var many = item.images.length > 1;
    prevBtn.hidden = !many;
    nextBtn.hidden = !many;
    stageMeta.hidden = !many;

    /* The rest of the set as thumbnails. Each keeps its own shape (one
       height, its own width), so they read as the photos themselves. */
    thumbsEl.innerHTML = '';
    thumbsEl.hidden = !many;
    if (many) {
      item.images.forEach(function (src, k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'pg-thumb';
        /* Tossed into a loose pile rather than lined up. */
        b.style.setProperty('--r', ((rand(k + 3) - 0.5) * 16).toFixed(1) + 'deg');
        b.style.setProperty('--y', ((rand(k + 11) - 0.5) * 12).toFixed(1) + 'px');
        b.setAttribute('aria-label', 'Photo ' + (k + 1) + ' of ' + item.images.length);
        var im = document.createElement('img');
        im.src = resolveSrc(src);
        im.alt = '';
        im.draggable = false;
        b.appendChild(im);
        b.addEventListener('click', function () { show(k, k > lbIndex ? 1 : -1); });
        thumbsEl.appendChild(b);
      });
    }

    /* The veil and the text are picked from the same water colour —
       the water at the centre of the view — so the words always have
       the right contrast against what's actually behind them, at any
       depth or zoom. */
    lbVeil.style.background = rgb(waterAt(fishDepth));
    var lbT = inkAtDepth(fishDepth);
    setInk(lb, lbT, cardAtDepth(fishDepth));
    /* The note and tag are read as paragraphs here, not glanced at on
       the water, so they get a firmer ink (about 4.7:1 or better). */
    lb.style.setProperty('--pg-ink-soft', rgba(mix(INK_LIGHT, INK_DARK, lbT), 0.86));

    lb.classList.add('is-open');
    show(0, 0);
    lbClose.focus();
  }

  /* dir: 1 = moving forward (the print comes in from the right),
     -1 = back (from the left), 0 = just opened (dropped onto the pile). */
  function show(i, dir) {
    var n = lbItem.images.length;
    lbIndex = (i + n) % n;                 // arrows wrap around
    stageImg.src = resolveSrc(lbItem.images[lbIndex]);

    /* Each print lands at its own slight angle, like a real pile. */
    stageImg.style.setProperty('--tilt', ((rand(lbIndex + 5) - 0.5) * 5).toFixed(1) + 'deg');
    stageImg.classList.remove('from-next', 'from-prev', 'from-drop');
    stageImg.classList.add(dir > 0 ? 'from-next' : dir < 0 ? 'from-prev' : 'from-drop');

    /* The neighbours peek out from behind; click one to pull it out. */
    function peek(el, k, on) {
      el.hidden = !on;
      if (on) el.src = resolveSrc(lbItem.images[(k + n) % n]);
      else el.removeAttribute('src');
    }
    peek(peekNext, lbIndex + 1, n > 1);
    peek(peekPrev, lbIndex - 1, n > 2);
    stageImg.alt = lbItem.title + (n > 1 ? ', ' + (lbIndex + 1) : '');
    stageMeta.textContent = String(lbIndex + 1).padStart(2, '0') + ' / ' +
                            String(n).padStart(2, '0');

    [].forEach.call(thumbsEl.children, function (t, k) {
      var on = k === lbIndex;
      t.classList.toggle('is-active', on);
      if (on) {
        t.setAttribute('aria-current', 'true');
        t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      } else {
        t.removeAttribute('aria-current');
      }
    });

    /* Restart the entry animation on every change. */
    stageImg.style.animation = 'none';
    void stageImg.offsetWidth;
    stageImg.style.animation = '';
  }

  function closeViewer() {
    lbOpen = false;
    lbItem = null;
    lb.classList.remove('is-open');
    stageImg.removeAttribute('src');
    thumbsEl.innerHTML = '';
    peekNext.removeAttribute('src');
    peekPrev.removeAttribute('src');
    reformBubble();
  }

  lbVeil.addEventListener('click', closeViewer);
  lbClose.addEventListener('click', closeViewer);
  prevBtn.addEventListener('click', function () { show(lbIndex - 1, -1); });
  nextBtn.addEventListener('click', function () { show(lbIndex + 1, 1); });
  peekNext.addEventListener('click', function () { show(lbIndex + 1, 1); });
  peekPrev.addEventListener('click', function () { show(lbIndex - 1, -1); });

  /* Clicking the padding around the picture is still "clicking elsewhere". */
  document.getElementById('pgLbBody').addEventListener('click', function (e) {
    if (e.target === this) closeViewer();
  });

  document.addEventListener('keydown', function (e) {
    if (!lbOpen) return;
    if (e.key === 'Escape') closeViewer();
    else if (lbItem.images.length > 1) {
      if (e.key === 'ArrowRight') show(lbIndex + 1, 1);
      if (e.key === 'ArrowLeft')  show(lbIndex - 1, -1);
    }
  });

  /* ============================================================
     THE FISH
     The site's own fish (the nav's home mark), drawn as a vector
     sprite at its natural size.

     The two frames are near-identical poses, so they can't carry the
     animation on their own. The life comes from the motion instead:
     the fish trails the cursor, turns to face where it is going,
     mirrors so it is never belly-up, rolls gently as it swims, and
     breathes bubbles from its snout. The frames provide the beat, and
     they cycle faster the faster you move.

     TO CHANGE THE ARTWORK
     ---------------------
     Replace the files, or add more frames to FRAME_FILES below — the
     cycle length follows the array. Draw the fish facing RIGHT; the
     code mirrors it when it swims left. To have it appear larger,
     export the PNGs larger rather than scaling here, so it is never
     upscaled.

     site-controls.css counter-scales every <canvas> back to native
     pixels, so this is sized from window.innerWidth and reads raw
     clientX/clientY without any zoom correction.
     ============================================================ */
  var canvas = document.getElementById('pgCanvas');
  var fishOn = !coarse && !reduceMotion && !!canvas;

  var ctx, cw = 0, ch = 0, dpr = 1;

  /* The site's fish: the same drawing as the home mark in the nav,
     mirrored here to face right. Two frames: the second flicks the
     tail, so the cycle below reads as swimming. Drawn as vectors at
     the canvas's own resolution, so it stays crisp at any zoom. */
  function fishFrame(tail) {
    var body =
      '<g transform="translate(30 0) scale(-1 1)">' +
        '<g transform="rotate(' + tail + ' 21 9.5)"><path d="M20.5 9.5 L29 2.8 Q27.2 9.5 29 16.2 Z" fill="#1D4F86"/></g>' +
        '<path d="M12.6 3.2 Q15.6 0.2 19.4 1.4 L17.6 4.6 Z" fill="#1D4F86"/>' +
        '<path d="M1 9.6 C3.6 3.4 10.6 1.8 16.4 3.6 C19.8 4.7 21.6 7 22.4 9.5 C21.6 12 19.8 14.3 16.4 15.4 C10.6 17.2 3.6 15.6 1 9.6 Z" fill="#4E8BC4"/>' +
        '<path d="M1 9.6 C3.6 15.6 10.6 17.2 16.4 15.4 C13 15.2 6 14.4 2.6 10.6 Z" fill="#E2EFFC" opacity=".9"/>' +
        '<path d="M10.6 4.4 Q13.2 9.5 10.6 14.6" fill="none" stroke="#1D4F86" stroke-width=".9" stroke-linecap="round" opacity=".55"/>' +
        '<circle cx="6" cy="8" r="1.7" fill="#17171B"/><circle cx="5.5" cy="7.5" r=".5" fill="#fff"/>' +
        '<circle cx="7.6" cy="11.4" r="1.1" fill="#FF8FB8" opacity=".85"/>' +
      '</g>';
    var svgText = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 19" width="66" height="42">' + body + '</svg>';
    var im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
    return im;
  }
  var frames = [fishFrame(-9), fishFrame(9)];

  /* Where the snout sits, as a fraction of the sprite's width from its
     centre: the mouth is at the right-hand tip once mirrored. */
  var SNOUT = 0.46;

  var fish = { x: -900, y: -900, ang: 0, flip: false };
  var fishNose = { x: -900, y: -900 };     // set each frame by drawFish
  var fishHeading = 0;                     // direction of travel
  var frameClock = 0;

  var mouse = { x: -900, y: -900, has: false };
  var bubbles = [];
  var snow = [];
  var swimPhase = 0;
  var lastT = 0;

  function sizeCanvas() {
    if (!fishOn) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width  = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width  = cw + 'px';
    canvas.style.height = ch + 'px';
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initFish() {
    if (!fishOn) return;
    sizeCanvas();
    for (var s = 0; s < 36; s++) {
      snow.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: 0.5 + Math.random() * 1.7,
        vy: 0.08 + Math.random() * 0.22,
        vx: (Math.random() - 0.5) * 0.12,
        a: 0.2 + Math.random() * 0.5
      });
    }
  }

  /* Over the navbar or the pond's own controls the fish steps aside
     and the ordinary cursor comes back, so it's never unclear what a
     click will hit. The fish keeps tracking the pointer while hidden,
     so it reappears right where you are rather than swimming over. */
  var UI_SELECTOR = '.navbar, .pg-zoom, .pg-map, .pg-surface-btn';
  var fishAlpha = 1;

  if (fishOn) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.ui = !!(e.target && e.target.closest && e.target.closest(UI_SELECTOR));
      if (!mouse.has) {
        mouse.has = true;
        /* Drop it on the cursor so it doesn't streak in from the
           corner on the first move. */
        fish.x = mouse.x;
        fish.y = mouse.y;
      }
    }, { passive: true });

    document.addEventListener('mouseleave', function () { mouse.has = false; });
    document.addEventListener('mouseenter', function () { mouse.has = true; });
  }

  /* Rotate towards a target by the short way round, so crossing the
     ±180° seam doesn't spin the fish all the way about. */
  function turnTowards(from, to, amount) {
    var d = ((to - from + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return from + d * amount;
  }

  function drawFish(dt) {
    var img = frames[Math.floor(frameClock) % frames.length];
    if (!img || !img.complete || !img.naturalWidth) return 0;

    /* Natural size, exactly as exported — no scaling, no distortion. */
    var w = img.naturalWidth;
    var h = img.naturalHeight;

    /* Trail the cursor slightly. The lag is what makes it read as
       swimming after the pointer rather than being welded to it, and
       it's small enough not to hurt aim on the photos. */
    var dx = mouse.x - fish.x;
    var dy = mouse.y - fish.y;
    var speed = Math.sqrt(dx * dx + dy * dy);
    fish.x += dx * 0.2;
    fish.y += dy * 0.2;

    swimPhase += dt * (0.0032 + Math.min(speed, 60) * 0.00028);

    /* Face the way it's heading, but only while actually heading
       somewhere — otherwise it would spin on the spot from jitter. */
    if (speed > 2.5) {
      fish.ang = turnTowards(fish.ang, Math.atan2(dy, dx), 0.16);
    }

    /* The art faces right, so a heading in the left half-plane would
       render it belly-up; mirroring across its own long axis fixes
       that. The dead zone stops it flickering when swimming almost
       straight up or down. */
    var facing = Math.cos(fish.ang);
    if (facing < -0.12) fish.flip = true;
    else if (facing > 0.12) fish.flip = false;

    /* Idle drift plus a roll that grows as it speeds up. */
    var idle = clamp(1 - speed / 26, 0, 1);
    var bobX = Math.cos(swimPhase * 1.9) * 7 * idle;
    var bobY = Math.sin(swimPhase * 2.6) * 5 * idle;
    var roll = Math.sin(swimPhase * 3.2) * (0.05 + Math.min(speed, 40) * 0.0022);

    var cx = fish.x + bobX;
    var cy = fish.y + bobY;

    /* Frames cycle faster the faster it swims; it still ticks over
       slowly when resting so it never looks frozen. */
    frameClock += dt * (0.004 + Math.min(speed, 60) * 0.0009);

    /* Down deep the water is nearly black and the blue fish would
       disappear into it, so it carries its own pool of light. The
       sprite itself is never recoloured. */
    ctx.globalAlpha = fishAlpha;           // fades out over the nav / controls

    var glow = clamp((fishDepth - 0.35) / 0.5, 0, 1);
    if (glow > 0.01) {
      var halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.85);
      halo.addColorStop(0,    'rgba(255,228,190,' + (0.3 * glow).toFixed(3) + ')');
      halo.addColorStop(0.55, 'rgba(255,214,160,' + (0.13 * glow).toFixed(3) + ')');
      halo.addColorStop(1,    'rgba(255,214,160,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(fish.ang + roll);
    if (fish.flip) ctx.scale(1, -1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.globalAlpha = 1;

    /* Hand the snout position to spawnBubbles, in world terms, with
       the roll and mirroring already applied. */
    var a = fish.ang + roll;
    fishHeading = a;
    fishNose.x = cx + Math.cos(a) * w * SNOUT;
    fishNose.y = cy + Math.sin(a) * w * SNOUT;

    return speed;
  }

  function spawnBubbles(speed, dt) {
    /* Bubbles only when actually swimming, and more the faster it goes. */
    if (speed < 3) return;
    var chance = Math.min(speed / 40, 1) * (dt / 16) * 0.85;
    if (Math.random() > chance) return;

    /* Right at the mouth, not in front of it — fishNose is already the
       snout, and anything further ahead gets swum into. */
    var ahead = Math.random() * 2;
    bubbles.push({
      x: fishNose.x + Math.cos(fishHeading) * ahead + (Math.random() - 0.5) * 4,
      y: fishNose.y + Math.sin(fishHeading) * ahead + (Math.random() - 0.5) * 4 - 2,
      r: 1.2 + Math.random() * 2.8,
      vy: 0.32 + Math.random() * 0.6,
      wob: 0.4 + Math.random() * 1.2,
      ph: Math.random() * Math.PI * 2,
      life: 1
    });
    if (bubbles.length > 220) bubbles.splice(0, bubbles.length - 220);
  }

  function drawBubbles(dt) {
    var f = dt / 16;
    for (var i = bubbles.length - 1; i >= 0; i--) {
      var b = bubbles[i];
      b.ph += 0.05 * f;
      b.y -= (b.vy + b.r * 0.06) * f;
      b.x += Math.sin(b.ph) * b.wob * 0.35 * f;
      b.life -= 0.0035 * f;

      if (b.life <= 0 || b.y < -20) { bubbles.splice(i, 1); continue; }

      var a = Math.min(b.life, 1);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.12 * a) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * a) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();

      /* Highlight — the thing that makes a circle read as a bubble. */
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, Math.max(b.r * 0.22, 0.6), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * a) + ')';
      ctx.fill();
    }
  }

  function drawSnow(dt) {
    /* Drifting particulate. Invisible up top, obvious once it's dark. */
    var a = clamp((fishDepth - 0.18) / 0.5, 0, 1);
    if (a <= 0.01) return;
    var f = dt / 16;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.4 * a) + ')';
    for (var i = 0; i < snow.length; i++) {
      var s = snow[i];
      s.y += s.vy * f;
      s.x += s.vx * f;
      if (s.y > ch + 5) { s.y = -5; s.x = Math.random() * cw; }
      if (s.x < -5) s.x = cw + 5;
      if (s.x > cw + 5) s.x = -5;
      ctx.globalAlpha = s.a;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ============================================================
     MAIN LOOP
     ============================================================ */
  /* The world is one GPU layer, so panning just slides it, with no
     repainting. A layer keeps the sharpness it was drawn at, though,
     so after a zoom settles it is dropped and rebuilt once, which
     redraws it crisp at the new size. */
  var shownView = null, moving = false, settleTimer = 0, zoomDirty = false, lastS = 0;
  world.classList.add('is-moving');
  function setMoving(on) {
    if (on) {
      clearTimeout(settleTimer);
      settleTimer = 0;
      moving = true;
    } else if (!settleTimer) {
      settleTimer = setTimeout(function () {
        settleTimer = 0;
        moving = false;
        if (!zoomDirty) return;
        zoomDirty = false;
        world.classList.remove('is-moving');
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { world.classList.add('is-moving'); });
        });
      }, 160);
    }
  }

  function frame(now) {
    var dt = lastT ? Math.min(now - lastT, 50) : 16;
    lastT = now;

    /* Momentum after a throw. */
    if (!dragging && (Math.abs(vel.x) > 0.05 || Math.abs(vel.y) > 0.05)) {
      camT.x += vel.x;
      camT.y += vel.y;
      var before = { x: camT.x, y: camT.y };
      clampCam(camT);
      if (camT.x !== before.x) vel.x = 0;   // hit the edge, stop dead
      if (camT.y !== before.y) vel.y = 0;
      vel.x *= 0.93;
      vel.y *= 0.93;
    }

    /* Ease the zoom towards its target, pivoting on the anchor. */
    if (zoom !== zoomT) {
      setZoom(Math.abs(zoomT - zoom) < 0.0015 ? zoomT : zoom + (zoomT - zoom) * 0.2);
    }

    /* Dragging wants to track the hand; drifting wants to glide. */
    var ease = dragging ? 0.55 : 0.12;
    cam.x += (camT.x - cam.x) * ease;
    cam.y += (camT.y - cam.y) * ease;

    /* Close enough is there: snap, so the loop can go quiet instead
       of chasing a hundredth of a pixel forever. */
    if (!dragging && Math.abs(camT.x - cam.x) < 0.05 && Math.abs(camT.y - cam.y) < 0.05) {
      cam.x = camT.x;
      cam.y = camT.y;
    }

    /* Only touch the page when the view actually changed. A pond at
       rest costs nothing but the fish. */
    var s = SCALE * zoom;
    var tx = (-cam.x * s).toFixed(1), ty = (-cam.y * s).toFixed(1);
    var viewKey = tx + ',' + ty + ',' + s.toFixed(4);
    if (viewKey !== shownView) {
      shownView = viewKey;
      if (s !== lastS) { zoomDirty = lastS !== 0; lastS = s; }
      setMoving(true);
      world.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
      paintDepth();
      paintChrome();
      paintMap();
      paintZoom();
    } else if (moving) {
      setMoving(false);
    }

    if (fishOn && ctx) {
      /* Hide over the UI, but not mid-drag — a swim that happens to
         pass under the navbar is still a swim. */
      var fishWant = (mouse.ui && !dragging) ? 0 : 1;
      fishAlpha += (fishWant - fishAlpha) * 0.3;

      ctx.clearRect(0, 0, cw, ch);
      if (!lbOpen && mouse.has) {
        /* Order matters: bubbles are drawn before the fish so it swims
           over them rather than appearing to wear them, and new ones
           are spawned after drawing so they first show up a frame
           later — by which point they have already risen clear of the
           snout instead of sitting on it. */
        drawSnow(dt);
        drawBubbles(dt);
        var swim = drawFish(dt);
        if (fishAlpha > 0.5) spawnBubbles(swim, dt);   // no bubbles from a hidden fish
      } else if (!lbOpen) {
        drawSnow(dt);
        drawBubbles(dt);
      }
    }

    requestAnimationFrame(frame);
  }

  /* ============================================================
     RESIZE
     ============================================================ */
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      SCALE = scaleFor(window.innerWidth);
      CS = measureClientScale();
      computeZoomMin();
      zoom = zoomT = clamp(zoomT, zoomMin, ZOOM_MAX);
      shownZoom = null;
      shownView = null;
      clampCam(camT);
      clampCam(cam);
      sizeCanvas();
    }, 120);
  });

  /* ============================================================
     GO
     ============================================================ */
  initFish();
  requestAnimationFrame(frame);

  /* Mobile menu (same behaviour as every other page). */
  var toggle = document.getElementById('mobile-menu');
  var navList = document.querySelector('.nav-list');
  if (toggle && navList) {
    toggle.addEventListener('click', function () {
      navList.classList.toggle('active');
      toggle.classList.toggle('active');
    });
  }
})();
