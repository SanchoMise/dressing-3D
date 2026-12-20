// Repère : x vers l'est, y vers le haut, z vers la pièce. Cotes en cm, d'après « Plan bureau caisson robot v5.pdf ».
(function () {
  var THREE = window.THREE;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  // ---------- hypothèses, à corriger une fois mesurées ----------
  var PLATINE_H = 1;   // épaisseur de la platine de la base
  var BANC_H = 3;      // épaisseur de la planche du banc
  var CAPOT_E = 0.4;   // capot de la base : épaisseur mesurée ; ouvert, il ne dépasse pas derrière la tour
  var RETOUR = 31.5;   // profondeur du retour de mur à droite, à remesurer : la trappe s'aligne dessus
  var TRAPPE_G = 87, TRAPPE_D = 129; // bords de la trappe : 8 mm d'appui sur chaque flanc
  var BAS_Z = 5;       // recul des meubles bas depuis le mur du fond (laisse la place du boîtier fibre)
  var UNIT_E = 1.8;    // épaisseur des panneaux des meubles verts
  var TOUR_BAS = 12;   // dessous de la tour, au-dessus du robot (lu sur photo)

  var CAISSON_PAINTS = [['MDF brut', '#c8a77c'], ['Blanc cassé', '#ece8e0'], ['Vert sauge', '#9fb59f'], ['Bleu nuit', '#2f3e57'], ['Prune', '#6b3a58']];
  var TOP_PAINTS = [['Chêne', '#c9a273'], ['Blanc', '#f1efe9'], ['Noyer', '#7a5a40'], ['Béton', '#9a9d9f'], ['Noir', '#2b2d30']];

  // ---------- scène ----------
  var stage = $('stage'), canvas = $('view');
  var dpr = window.devicePixelRatio || 1;
  var DPR_CAPS = { bas: 1, auto: Math.min(dpr, 1.5), haut: Math.min(dpr, 2) };
  var dprNow = DPR_CAPS.auto;
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: dprNow < 1.5, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dprNow);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  // rendu à la demande ; la carte d'ombres n'est refaite que si une pièce a bougé ou changé de visibilité
  var dirty = true, shadowDirty = true;
  function invalidate(shadows) { dirty = true; if (shadows) shadowDirty = true; }

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(35, 1, 5, 3000);
  var controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.499 + 0.07;
  controls.minDistance = 60;
  controls.maxDistance = 1200;
  controls.addEventListener('change', function () { invalidate(); });

  var VIEWS = {
    iso: { p: [300, 210, 310], t: [95, 35, 55] },
    face: { p: [108, 70, 430], t: [108, 35, 40] },
    top: { p: [100, 470, 70], t: [100, 0, 70] },
    side: { p: [420, 80, 100], t: [100, 35, 45] }
  };

  scene.add(new THREE.HemisphereLight(0xffffff, 0xaab3bb, 0.75));
  var sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(260, 320, 330);
  sun.target.position.set(100, 0, 50);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0006;
  var sc = sun.shadow.camera;
  sc.left = -260; sc.right = 260; sc.top = 260; sc.bottom = -260; sc.near = 10; sc.far = 900;
  scene.add(sun, sun.target);

  // ---------- matériaux et outils ----------
  function mat(color) {
    return new THREE.MeshLambertMaterial({ color: color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  }
  var mCaisson = mat('#ece8e0'), mTop = mat('#c9a273'), mUnit = mat('#9db8a6'), mPlinth = mat('#f4f1ec');
  var mWall = mat('#dfe3e6'), mCeil = mat('#f1f3f4'), mFloor = mat('#ffffff');
  var mDock = mat('#f2f2f0'), mGold = mat('#c8a46a'), mRobot = mat('#2d3238'), mTurret = mat('#4a5159');
  var mHinge = mat('#8a8f94'), mHandle = mat('#8a6a45'), mOutlet = mat('#333333'), mTank = mat('#b9c6cf');
  var edgeMat = new THREE.LineBasicMaterial({ color: 0x222a31, transparent: true, opacity: 0.4 });
  var edgeLines = [];

  function mesh(geo, material, edges) {
    var m = new THREE.Mesh(geo, material);
    m.castShadow = m.receiveShadow = true;
    if (edges) {
      var l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeMat);
      m.add(l);
      edgeLines.push(l);
    }
    return m;
  }
  // boîte donnée par ses bornes : x0–x1, y0–y1, z0–z1
  function box(x0, x1, y0, y1, z0, z1, material, noEdges) {
    var m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material, !noEdges);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return m;
  }
  // panneau horizontal : contour en (x, z), dessus à la hauteur « top »
  function slab(shape, thickness, top, material) {
    var m = mesh(new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }), material, true);
    m.rotation.x = Math.PI / 2;
    m.position.y = top;
    return m;
  }

  // ---------- pièces ----------
  // off : décalage en vue éclatée ; hidden : masquée au départ ; mute : pas de fiche au survol
  var world = new THREE.Group();
  scene.add(world);
  var parts = {}, order = [], pickables = [];
  function part(id, group, label, dims, material, opt, meshes) {
    var g = new THREE.Group();
    g.visible = !opt.hidden;
    g.userData = { id: id, group: group, label: label, dims: dims, material: material, off: opt.off || [0, 0, 0], mute: !!opt.mute };
    meshes.forEach(function (m) { g.add(m); });
    g.traverse(function (o) { if (o.isMesh) { o.userData.part = g; pickables.push(o); } });
    parts[id] = g;
    order.push(g);
    world.add(g);
    return g;
  }

  // pièce
  part('walls', 'Pièce', 'Murs', 'Mur du fond, mur de gauche, bloc de droite', mWall, { mute: true }, [
    box(-8, 131, 0, 250, -8, 0, mWall, true),
    box(-8, 0, 0, 250, -8, 175, mWall, true),
    box(131, 205.7, 0, 250, -8, 31.5, mWall, true)
  ]);
  part('plinths', 'Pièce', 'Plinthes', '100 × 10 mm sur les quatre faces', mPlinth, {}, [
    box(0, 130, 0, 10, 0, 1, mPlinth),
    box(0, 1, 0, 10, 0, 170, mPlinth),
    box(130, 131, 0, 10, 0, 31.5, mPlinth),
    box(131, 205.7, 0, 10, 31.5, 32.5, mPlinth)
  ]);

  // texture dessinée et envoyée au GPU une seule fois, au chargement
  function parquetTexture() {
    var cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    var ctx = cv.getContext('2d');
    var cols = ['#b98f5e', '#c29a68', '#ae8452', '#c6a270'];
    for (var r = 0; r < 8; r++) {
      var off = (r % 2) * 128;
      for (var k = -1; k < 3; k++) {
        ctx.fillStyle = cols[(r * 3 + k + 4) % 4];
        ctx.fillRect(off + k * 256, r * 64, 254, 62);
      }
    }
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 3);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  mFloor.map = parquetTexture();
  var floor = mesh(new THREE.PlaneGeometry(240, 200), mFloor, false);
  floor.castShadow = false;
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(100, 0, 82);
  part('floor', 'Pièce', 'Parquet', 'Sol', new THREE.Color('#b98f5e'), { mute: true }, [floor]);

  part('ceil', 'Pièce', 'Plafond', 'À 250 cm', mCeil, { hidden: true }, [box(-8, 206, 250, 251, -8, 175, mCeil, true)]);
  part('outlet', 'Pièce', 'Prise murale', '8,4 cm de haut, à 20 cm du sol, cachée dans le meuble arrondi', mOutlet, {}, [box(0, 2.1, 20, 28.4, 128.7, 151.3, mOutlet, true)]);

  // meubles existants : caissons ouverts devant (côté pièce), 60 × 20 × 38
  function openUnit(y, z) {
    var e = UNIT_E;
    return [
      box(1, 21, y, y + e, z, z + 60, mUnit), box(1, 21, y + 38 - e, y + 38, z, z + 60, mUnit),
      box(1, 21, y + e, y + 38 - e, z, z + e, mUnit), box(1, 21, y + e, y + 38 - e, z + 60 - e, z + 60, mUnit),
      box(1, 1.5, y + e, y + 38 - e, z + e, z + 60 - e, mUnit, true)
    ];
  }
  var CACHE_Z = BAS_Z + 120; // fin des meubles bas, début du meuble cache-prise
  part('u1', 'Meubles existants', 'Meuble 1', 'L60 × P20 × H38, ouvert devant, reculé de 15 cm vers le mur du fond', mUnit, {}, openUnit(0, BAS_Z));
  part('u3', 'Meubles existants', 'Meuble empilé (3e)', 'L60 × P20 × H38, ouvert devant, à cheval sur les deux meubles bas, à fixer au mur', mUnit, { off: [0, 30, 0] }, openUnit(38, 20));
  part('u2', 'Meubles existants', 'Meuble 2', 'L60 × P20 × H38, ouvert devant, s\'arrête avant la prise', mUnit, {}, openUnit(0, BAS_Z + 60));
  // coque creuse, ouverte côté mur : joue, façade plate, puis quart de cercle R20
  var shell = new THREE.Shape();
  shell.moveTo(1, CACHE_Z);
  shell.lineTo(21, CACHE_Z);
  shell.lineTo(21, 140);
  shell.absarc(1, 140, 20, 0, Math.PI / 2, false);
  shell.lineTo(1, 160 - UNIT_E);
  shell.absarc(1, 140, 20 - UNIT_E, Math.PI / 2, 0, true);
  shell.lineTo(21 - UNIT_E, CACHE_Z + UNIT_E);
  shell.lineTo(1, CACHE_Z + UNIT_E);
  shell.lineTo(1, CACHE_Z);
  part('corner', 'Meubles existants', 'Meuble cache-prise', 'Sur mesure, fermé : partie plate 15 cm + arrondi R20 qui rejoint le mur au-dessus de la plinthe, H38, la prise est à l\'intérieur', mUnit, { off: [35, 0, 0] }, [
    slab(shell, 38, 38, mUnit),
    // retour de 1 cm contre le mur, entaillé de 10 cm en pied pour la plinthe
    box(0, 1, 10, 38, 160 - UNIT_E, 160, mUnit)
  ]);
  var bench = new THREE.Shape();
  // la planche va jusqu'au mur : elle passe au-dessus de la plinthe
  bench.moveTo(0, 80);
  bench.lineTo(21, 80);
  bench.lineTo(21, 140);
  bench.absarc(1, 140, 20, 0, Math.PI / 2, false);
  bench.lineTo(0, 160);
  bench.lineTo(0, 80);
  part('bench', 'Meubles existants', 'Planche du banc', '800 × 210, sur le meuble 2 et le meuble cache-prise, jusqu\'au mur au-dessus de la plinthe (épaisseur 3 cm, estimée)', mTop, { off: [0, 25, 0] }, [slab(bench, BANC_H, 38 + BANC_H, mTop)]);

  // caisson : MDF 18 mm, sans fond, flancs entaillés de 100 × 10 mm à l'arrière pour la plinthe
  part('flL', 'Caisson', 'Flanc gauche', '760 × 505, MDF 18, réservation plinthe 100 × 10', mCaisson, { off: [-28, 0, 0] }, [
    box(86, 87.8, 0, 76, 1, 50.5, mCaisson),
    box(86, 87.8, 10, 76, 0, 1, mCaisson)
  ]);
  part('flR', 'Caisson', 'Flanc droit', '760 × 505, MDF 18, contre la plinthe du bloc', mCaisson, { off: [28, 0, 0] }, [
    box(128.2, 130, 0, 76, 1, 50.5, mCaisson),
    box(128.2, 130, 10, 76, 0, 1, mCaisson)
  ]);
  // pas de traverse arrière : le capot ouvert de la base passe à cet endroit
  // fixation au plan par le dessous uniquement : traverse avant posée à plat, juste derrière la porte
  // fermée (z de 48,7 à 50,5), et un tasseau par flanc, hors de la zone de la trappe
  part('fb', 'Caisson', 'Traverse avant', '404 × 60, posée à plat : 3 vis vers le haut dans le plan de travail', mCaisson, { off: [0, 22, 0] }, [box(87.8, 128.2, 74.2, 76, 42.7, 48.7, mCaisson)]);
  part('cleats', 'Caisson', 'Tasseaux de fixation', '20 × 20 × 112, collés et vissés dans les flancs : 2 vis vers le haut chacun', mCaisson, { off: [0, 22, 0] }, [
    box(87.8, 89.8, 74, 76, 31.5, 42.7, mCaisson),
    box(126.2, 128.2, 74, 76, 31.5, 42.7, mCaisson)
  ]);
  var doorPivot = new THREE.Group();
  doorPivot.position.set(128, 0, 50.5);
  doorPivot.add(box(-40, 0, 14, 75.7, -1.8, 0, mCaisson), box(-36.5, -35, 38, 56, 0, 2.2, mHandle));
  part('door', 'Caisson', 'Porte', '400 × 617, charnières à droite, ouverture ≥ 155°', mCaisson, { off: [0, 0, 34] }, [doorPivot]);

  // plan de travail
  var top = new THREE.Shape();
  top.moveTo(0, 0);
  // deux traits de scie : un depuis le mur du fond, un dans l'alignement du retour de mur
  top.lineTo(TRAPPE_G, 0);
  top.lineTo(TRAPPE_G, RETOUR);
  top.lineTo(161, RETOUR);
  top.lineTo(161, 39.7);
  top.quadraticCurveTo(161, 43.7, 157.1, 45.8);
  // la diagonale rejoint le bord avant par un arrondi tangent R 60 (au lieu d'un petit pan coupé)
  top.lineTo(36.95, 77.96);
  top.absarc(21.43, 20.00, 60, 1.3093, Math.PI / 2, false);
  top.lineTo(0, 80);
  top.lineTo(0, 0);
  part('top', 'Plan de travail', 'Plan de travail', '30 mm, sans ressaut, bureau fini à 790 mm', mTop, { off: [0, 45, 0] }, [slab(top, 3, 79, mTop)]);
  // bande fixe vissée sur le flanc droit : elle porte la charnière et couvre les 10 mm laissés par la plinthe
  part('strip', 'Plan de travail', 'Bande fixe', '20 × 315 × 30, vissée sur le flanc droit, couvre le jour de 10 mm le long du mur', mTop, { off: [0, 45, 0] }, [
    box(TRAPPE_D, 131, 76, 79, 0, RETOUR, mTop)
  ]);
  var hatchPivot = new THREE.Group();
  hatchPivot.position.set(TRAPPE_D, 79, 0);
  var piano = mesh(new THREE.CylinderGeometry(0.3, 0.3, 31, 10), mHinge, false);
  piano.rotation.x = Math.PI / 2;
  piano.position.set(0, 0, RETOUR / 2);
  hatchPivot.add(box(TRAPPE_G - TRAPPE_D + 0.2, -0.1, -3, 0, 0.2, RETOUR - 0.2, mTop), piano);
  part('hatch', 'Plan de travail', 'Trappe', '420 × 315 jeux compris, charnière piano à droite, se relève contre le retour de mur', mTop, { off: [0, 45, 0] }, [hatchPivot]);

  // base et robot
  part('dock', 'Base et robot', 'Base Dreame', 'Tour 340 × 260 × 591, plate-forme 340 × 457, contre la plinthe', mDock, { off: [0, 0, -6] }, [
    box(91, 125, 0, PLATINE_H, 1, 46.7, mDock),
    box(91, 125, PLATINE_H, TOUR_BAS, 1, 9.7, mDock),
    box(91, 125, TOUR_BAS, 59.1 - CAPOT_E, 1, 27, mDock),
    box(95, 121, 18, 50, 26.8, 27.1, mGold, true),
    // dessus des deux réservoirs, sous le capot
    box(93, 107.5, 58, 58.4, 6, 25, mRobot),
    box(108.5, 123, 58, 58.4, 6, 25, mTank)
  ]);
  var lidPivot = new THREE.Group();
  lidPivot.position.set(91, 59.1 - CAPOT_E, 1 + CAPOT_E);
  lidPivot.add(box(0, 34, 0, CAPOT_E, 0, 26 - CAPOT_E, mDock));
  part('lid', 'Base et robot', 'Capot de la base', '4 mm d\'épaisseur, pivote tout au fond sans dépasser derrière, monte à environ 84 cm une fois ouvert (estimé sur photo)', mDock, { off: [0, 0, -6] }, [lidPivot]);
  // 104 mm hors tout, tourelle comprise : corps 84 + tourelle 20
  var robot = new THREE.Group();
  var body = mesh(new THREE.CylinderGeometry(17.5, 17.5, 8.4, 48), mRobot, false);
  body.position.set(108, PLATINE_H + 4.2, 27.2);
  var turret = mesh(new THREE.CylinderGeometry(3.8, 3.8, 2, 24), mTurret, false);
  turret.position.set(108, PLATINE_H + 9.4, 27.2);
  robot.add(body, turret);
  part('robot', 'Base et robot', 'Robot', 'Ø 350 × 104, avant à 20 mm du bord de la plate-forme', mRobot, { off: [0, 0, 45] }, [robot]);
  var mLane = new THREE.MeshBasicMaterial({ color: 0xe0a030, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  var lane = new THREE.Mesh(new THREE.PlaneGeometry(40, 50), mLane);
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(108, 0.3, 75.5);
  part('lane', 'Base et robot', 'Zone libre du robot', '400 × 500 devant la porte', mLane, { hidden: true }, [lane]);

  // ---------- thème ----------
  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function applyTheme() {
    mWall.color.set(css('--wall'));
    mFloor.color.set(css('--floor'));
    mCeil.color.set(css('--ceil'));
    edgeMat.color.set(css('--edge'));
    paintKeys();
    invalidate();
  }
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applyTheme);
  }
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------- interface : pièces et finitions ----------
  var sections = {}, keys = [];
  function setVisible(id, v) { parts[id].visible = v; parts[id].userData.input.checked = v; invalidate(true); }
  order.forEach(function (g) {
    var u = g.userData;
    if (!sections[u.group]) {
      var s = document.createElement('section'); s.className = 'group';
      var h = document.createElement('h2'); h.textContent = u.group;
      s.appendChild(h);
      $('groups').appendChild(s);
      sections[u.group] = s;
    }
    var l = document.createElement('label'); l.className = 'row';
    var i = document.createElement('input'); i.type = 'checkbox'; i.checked = g.visible;
    var t = document.createElement('span'); t.className = 'lbl'; t.textContent = u.label;
    var k = document.createElement('i'); k.className = 'key';
    l.appendChild(i); l.appendChild(t); l.appendChild(k);
    i.addEventListener('change', function () { wallsAutoHidden = false; setVisible(u.id, i.checked); });
    u.input = i;
    keys.push({ el: k, color: u.material.color || u.material });
    sections[u.group].appendChild(l);
  });
  function paintKeys() { keys.forEach(function (k) { k.el.style.background = '#' + k.color.getHexString(); }); }

  function swatches(host, nameEl, material, list, def) {
    list.forEach(function (p, n) {
      var b = document.createElement('button'); b.className = 'sw';
      b.style.background = p[1]; b.title = p[0]; b.setAttribute('aria-label', p[0]);
      b.addEventListener('click', function () {
        material.color.set(p[1]);
        nameEl.textContent = p[0];
        Array.prototype.forEach.call(host.children, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        paintKeys();
        invalidate();
      });
      host.appendChild(b);
      if (n === def) b.click();
    });
  }
  swatches($('sw-caisson'), $('name-caisson'), mCaisson, CAISSON_PAINTS, 1);
  swatches($('sw-top'), $('name-top'), mTop, TOP_PAINTS, 0);
  applyTheme();

  $('edges').addEventListener('change', function (e) {
    edgeLines.forEach(function (l) { l.visible = e.target.checked; });
    invalidate();
  });

  // ---------- mouvements ----------
  // cur suit tgt en douceur ; apply place les pièces dans la scène
  var motions = {
    door: { cur: 0, tgt: 0, open: 155, unit: '°', inputs: ['door'], apply: function (v) { doorPivot.rotation.y = v * Math.PI / 180; } },
    hatch: { cur: 0, tgt: 0, open: 92, unit: '°', inputs: ['hatch'], apply: function (v) { hatchPivot.rotation.z = -v * Math.PI / 180; },
      // la trappe attend que le capot soit redescendu
      blocked: function () { return motions.hatch.tgt < motions.hatch.cur && motions.lid.cur > 30; } },
    lid: { cur: 0, tgt: 0, open: 90, unit: '°', inputs: ['lid'], apply: function (v) { lidPivot.rotation.x = -v * Math.PI / 180; },
      // le capot attend que la trappe soit dégagée
      blocked: function () { return motions.lid.tgt > motions.lid.cur && motions.hatch.cur < HATCH_CLEAR; } },
    explode: {
      cur: 0, tgt: 0, unit: ' %', inputs: ['explode', 'explode-mobile'], apply: function (v) {
        order.forEach(function (g) { var o = g.userData.off; g.position.set(o[0] * v / 100, o[1] * v / 100, o[2] * v / 100); });
      }
    }
  };
  var HATCH_CLEAR = 86; // au-delà, la trappe relevée ne gêne plus le capot
  var motionKeys = Object.keys(motions);
  function setPressed(act, on) {
    each('[data-act="' + act + '"]', function (b) {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (b.dataset.on) b.textContent = on ? b.dataset.on : b.dataset.off;
    });
  }
  function setMotion(k, v) {
    var m = motions[k];
    m.tgt = v;
    m.inputs.forEach(function (id) { $(id).value = v; $(id + '-out').textContent = Math.round(v) + m.unit; });
    if (m.open) setPressed(k, v > 0);
    if (k === 'lid' && v > 0 && motions.hatch.tgt < HATCH_CLEAR) setMotion('hatch', motions.hatch.open);
    if (k === 'hatch' && v < HATCH_CLEAR && motions.lid.tgt > 0) setMotion('lid', 0);
    invalidate();
  }
  motionKeys.forEach(function (k) {
    motions[k].inputs.forEach(function (id) { $(id).addEventListener('input', function () { setMotion(k, +$(id).value); }); });
  });

  // robot : un aller-retour (sortie 4 s, pause 2 s, retour 4 s), rappelable en route
  var TRAVEL = 72;
  var trip = { phase: 'idle', p: 0, wait: 0 };
  function toggleRobot() {
    trip.phase = trip.phase === 'out' || trip.phase === 'wait' ? 'back' : 'out';
    setPressed('robot', trip.phase === 'out');
    invalidate();
  }
  function stepRobot(dt) {
    if (trip.phase === 'idle') return false;
    if (trip.phase === 'wait') {
      trip.wait -= dt;
      if (trip.wait <= 0) { trip.phase = 'back'; setPressed('robot', false); }
      return false;
    }
    var step = reduce ? 1 : dt / 4;
    if (trip.phase === 'out') {
      trip.p = Math.min(1, trip.p + step);
      if (trip.p === 1) { trip.phase = 'wait'; trip.wait = 2; }
    } else {
      trip.p = Math.max(0, trip.p - step);
      if (trip.p === 0) trip.phase = 'idle';
    }
    robot.position.z = TRAVEL * trip.p * trip.p * (3 - 2 * trip.p);
    return true;
  }

  function act(k) {
    if (k === 'robot') toggleRobot();
    else setMotion(k, motions[k].tgt > 0 ? 0 : motions[k].open);
  }
  each('[data-act]', function (b) { b.addEventListener('click', function () { act(b.dataset.act); }); });

  // volet réglages (mobile) : masqué par défaut, comme sur la page du dressing
  var appEl = document.querySelector('.app'), settingsToggle = $('settings-toggle');
  settingsToggle.addEventListener('click', function () {
    var open = appEl.classList.toggle('panel-open');
    settingsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    settingsToggle.textContent = open ? 'Fermer' : 'Réglages';
    if (open) $('panel').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });

  // ---------- vues ----------
  var tween = null, wallsAutoHidden = false;
  // les vues sont cadrées pour un écran large ; sur un écran étroit on recule d'autant
  function framed(name) {
    var v = VIEWS[name], t = new THREE.Vector3().fromArray(v.t), p = new THREE.Vector3().fromArray(v.p);
    var half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    var back = Math.max(1, Math.tan(17.5 * Math.PI / 180) * 1.3 / half);
    return { t: t, p: p.sub(t).multiplyScalar(back).add(t) };
  }
  function setView(name) {
    // de côté, le bloc de droite cacherait tout : on masque les murs, puis on les rend
    if (name === 'side') {
      if (parts.walls.visible) { setVisible('walls', false); wallsAutoHidden = true; }
    } else if (wallsAutoHidden) { setVisible('walls', true); wallsAutoHidden = false; }
    var v = framed(name);
    tween = {
      t: 0, fp: camera.position.clone(), ft: controls.target.clone(),
      tp: v.p, tt: v.t
    };
    invalidate();
  }
  each('[data-view]', function (b) { b.addEventListener('click', function () { setView(b.dataset.view); }); });
  canvas.addEventListener('pointerdown', function () { tween = null; });

  // ---------- survol et clic ----------
  var card = $('card'), shown;
  var ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  var pendMove = null, downAt = null;
  function showCard(g) {
    if (g === shown) return;
    shown = g;
    card.innerHTML = '';
    if (!g) {
      var p = document.createElement('p'); p.className = 'idle';
      p.textContent = 'Survolez ou touchez une pièce pour voir ses dimensions.';
      card.appendChild(p);
      return;
    }
    var n = document.createElement('span'); n.className = 'name'; n.textContent = g.userData.label;
    var ul = document.createElement('ul'), li = document.createElement('li');
    li.textContent = g.userData.dims;
    ul.appendChild(li);
    card.appendChild(n); card.appendChild(ul);
  }
  showCard(null);
  function hit(x, y) {
    var r = canvas.getBoundingClientRect();
    mouse.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    var res = ray.intersectObjects(pickables, false);
    for (var i = 0; i < res.length; i++) {
      var g = res[i].object.userData.part;
      if (g.visible) return g.userData.mute ? null : g;
    }
    return null;
  }
  canvas.addEventListener('pointermove', function (ev) { if (!ev.buttons) pendMove = [ev.clientX, ev.clientY]; });
  canvas.addEventListener('pointerleave', function (ev) { pendMove = null; if (ev.pointerType === 'mouse') showCard(null); });
  canvas.addEventListener('pointerdown', function (ev) { downAt = ev.button === 0 ? [ev.clientX, ev.clientY] : null; });
  canvas.addEventListener('pointerup', function (ev) {
    if (!downAt) return;
    var moved = Math.abs(ev.clientX - downAt[0]) + Math.abs(ev.clientY - downAt[1]);
    downAt = null;
    if (moved > 6) return;
    var g = hit(ev.clientX, ev.clientY);
    showCard(g);
    if (g && (g === parts.door || g === parts.hatch || g === parts.lid || g === parts.robot)) act(g.userData.id);
  });

  // ---------- taille et qualité ----------
  function resize() {
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.9 ? 44 : 35;
    camera.updateProjectionMatrix();
    invalidate();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
  resize();
  var start = framed('iso');
  camera.position.copy(start.p);
  controls.target.copy(start.t);
  controls.update();

  var qualityMode = 'auto', slowN = 0;
  function setDpr(v) { dprNow = v; slowN = 0; renderer.setPixelRatio(v); invalidate(); }
  each('[data-quality]', function (b) {
    b.addEventListener('click', function () {
      qualityMode = b.dataset.quality;
      setDpr(DPR_CAPS[qualityMode]);
      each('[data-quality]', function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
    });
  });
  // l'écart entre deux images dessinées à la suite mesure aussi le temps GPU ;
  // sous 25 i/s pendant 12 images, on redescend à 1 et on y reste
  function adapt(ms) {
    if (qualityMode !== 'auto' || dprNow <= 1) return;
    slowN = ms > 40 ? slowN + 1 : 0;
    if (slowN >= 12) setDpr(1);
  }

  // ---------- boucle ----------
  var last = performance.now(), drewLast = false, rafId = null;
  function tick(now) {
    rafId = requestAnimationFrame(tick);
    var ms = now - last, dt = Math.min(0.05, Math.max(0, ms / 1000)), moved = false;
    last = now;
    motionKeys.forEach(function (k) {
      var m = motions[k];
      if (m.cur === m.tgt || (m.blocked && m.blocked())) return;
      m.cur += (m.tgt - m.cur) * (reduce ? 1 : 1 - Math.exp(-dt * 7));
      if (Math.abs(m.tgt - m.cur) < 0.05) m.cur = m.tgt;
      m.apply(m.cur);
      moved = true;
    });
    if (stepRobot(dt)) moved = true;
    if (moved) invalidate(true);
    if (tween) {
      tween.t = reduce ? 1 : Math.min(1, tween.t + dt / 0.7);
      var e = tween.t * tween.t * (3 - 2 * tween.t);
      camera.position.lerpVectors(tween.fp, tween.tp, e);
      controls.target.lerpVectors(tween.ft, tween.tt, e);
      if (tween.t >= 1) tween = null;
      invalidate();
    }
    controls.update();
    if (pendMove) { showCard(hit(pendMove[0], pendMove[1])); pendMove = null; }
    if (!dirty) { drewLast = false; slowN = 0; return; }
    if (drewLast) adapt(ms);
    dirty = false;
    drewLast = true;
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    renderer.render(scene, camera);
  }

  // pas de rendu tant que l'onglet est en arrière-plan
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    } else if (rafId === null) {
      last = performance.now();
      drewLast = false;
      invalidate();
      rafId = requestAnimationFrame(tick);
    }
  });
  rafId = requestAnimationFrame(tick);

  var loadingEl = $('loading');
  loadingEl.classList.add('hidden');
  loadingEl.addEventListener('transitionend', function () { loadingEl.remove(); });

  window.__bureau = { parts: parts, motions: motions, trip: trip, robot: robot, renderer: renderer, camera: camera, floorMap: mFloor.map, dpr: function () { return dprNow; } };
})();
