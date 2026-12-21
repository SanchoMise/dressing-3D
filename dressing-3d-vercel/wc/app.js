// Repère : x vers la droite depuis le mur gauche, y vers le haut, z vers la pièce depuis le mur du fond.
// Cotes en cm, lues sur « Plan Meuble WC.pdf » (échelle 1:1, UserUnit 10 : 1 pt = 3,5278 mm).
(function () {
  var THREE = window.THREE;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  // ---------- cotes du plan ----------
  var W = 85.5;          // largeur de l'alcôve = largeur du meuble
  var CEIL = 250;        // plafond
  var M_H = 99;          // hauteur du meuble
  var M_Y = CEIL - M_H;  // dessous du meuble : 151
  var BODY_D = 32;       // profondeur intérieure du caisson, portes non comprises
  var COF_H = 121;       // dessus du coffrage (2,50 m − 1,29 m du plan)
  var COF_D = 21.6;      // profondeur du coffrage
  var G = 13;            // angle arrondi : 130 × 130 mm depuis le mur gauche et le mur du fond
  var G_R = 6.2;         // rayon de l'arrondi
  var PIPE = { x: 2.75, z: 15.75, r: 1.25 }; // tuyau Ø25
  // ---------- hypothèses ----------
  var E = 1.8;           // panneaux de 18 mm
  var DEPTH = BODY_D + E; // hors tout avec les portes en applique : 33,8
  var SLOT_W = 4.5, SLOT_D = 17.5; // encoche du tuyau : 45 mm depuis le mur gauche, 175 mm depuis le fond (jeu 5 mm)
  var MONT_Z = 17.5;     // le montant gauche démarre 5 mm devant le tuyau
  var SHELF_D = 31.8;    // étagères en retrait de 2 mm sur la façade
  var SHELVES = [32.4, 64.8]; // dessous des étagères, depuis le dessous du meuble : 3 cases égales de 306 mm
  var ROOM_D = 110;      // profondeur de l'alcôve, pour le décor

  var PAINTS = [['MDF brut', '#c8a77c'], ['Blanc cassé', '#ece8e0'], ['Vert sauge', '#9fb59f'], ['Bleu nuit', '#2f3e57'], ['Prune', '#6b3a58']];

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

  var dirty = true, shadowDirty = true;
  function invalidate(shadows) { dirty = true; if (shadows) shadowDirty = true; }

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(35, 1, 5, 3000);
  var controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.72; // on peut passer sous le meuble pour voir le dessous
  controls.minDistance = 40;
  controls.maxDistance = 1000;
  controls.addEventListener('change', function () { invalidate(); });

  var VIEWS = {
    iso: { p: [150, 250, 440], t: [42, 160, 20] },
    face: { p: [42.75, 165, 500], t: [42.75, 150, 15] },
    under: { p: [75, 85, 200], t: [40, 160, 12] },
    top: { p: [42.75, 430, 80], t: [42.75, 150, 25] }
  };

  scene.add(new THREE.HemisphereLight(0xffffff, 0xaab3bb, 0.75));
  var sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(160, 330, 300);
  sun.target.position.set(42, 120, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0006;
  var sc = sun.shadow.camera;
  sc.left = -200; sc.right = 200; sc.top = 200; sc.bottom = -200; sc.near = 10; sc.far = 900;
  scene.add(sun, sun.target);

  // ---------- matériaux et outils ----------
  function mat(color) {
    return new THREE.MeshLambertMaterial({ color: color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  }
  var mMeuble = mat('#ece8e0'), mCof = mat('#e7e3dc'), mPlinth = mat('#f4f1ec');
  var mWall = mat('#dfe3e6'), mCeil = mat('#f1f3f4'), mFloor = mat('#ffffff'), mGaine = mat('#dfe3e6');
  var mPipe = mat('#c3c8cd'), mCeram = mat('#fbfbfa'), mPlate = mat('#9aa0a6');
  var mGlass = mat('#b7c9c2'), mStick = mat('#6e5034'), mCandle = mat('#efe6d6');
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
  function box(x0, x1, y0, y1, z0, z1, material, noEdges) {
    var m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material, !noEdges);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return m;
  }
  // panneau horizontal : contour en (x, z), dessus à la hauteur « top »
  function slab(shape, thickness, top, material, noEdges) {
    var m = mesh(new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 16 }), material, !noEdges);
    m.rotation.x = Math.PI / 2;
    m.position.y = top;
    return m;
  }
  function cyl(r, y0, y1, x, z, material, seg) {
    var m = mesh(new THREE.CylinderGeometry(r, r, y1 - y0, seg || 24), material, false);
    m.position.set(x, (y0 + y1) / 2, z);
    return m;
  }
  // pleine largeur sur « d » de profondeur, moins l'angle arrondi ; option « pipe » :
  // l'encoche se prolonge vers l'avant autour du tuyau, pour enfiler le panneau par devant
  function notched(d, pipe) {
    var s = new THREE.Shape();
    s.moveTo(G, 0);
    s.lineTo(W, 0);
    s.lineTo(W, d);
    s.lineTo(0, d);
    if (pipe) {
      s.lineTo(0, SLOT_D);
      s.lineTo(SLOT_W, SLOT_D);
      s.lineTo(SLOT_W, G);
    } else {
      s.lineTo(0, G);
    }
    s.lineTo(G - G_R, G);
    s.absarc(G - G_R, G - G_R, G_R, Math.PI / 2, 0, true);
    s.lineTo(G, 0);
    return s;
  }

  // ---------- pièces ----------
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
  part('walls', 'Pièce', 'Murs', 'Mur du fond et murs de l\'alcôve, 855 mm entre les murs', mWall, { mute: true }, [
    box(-8, W + 8, 0, CEIL, -8, 0, mWall, true),
    box(-8, 0, 0, CEIL, 0, ROOM_D, mWall, true),
    box(W, W + 8, 0, CEIL, 0, ROOM_D, mWall, true)
  ]);
  var gaine = new THREE.Shape();
  gaine.moveTo(0, 0);
  gaine.lineTo(G, 0);
  gaine.lineTo(G, G - G_R);
  gaine.absarc(G - G_R, G - G_R, G_R, 0, Math.PI / 2, false);
  gaine.lineTo(0, G);
  gaine.lineTo(0, 0);
  part('gaine', 'Pièce', 'Angle arrondi', 'Avancée de 130 × 130 mm dans l\'angle du fond à gauche, arrondi R62, du sol au plafond', mGaine, {}, [slab(gaine, CEIL, CEIL, mGaine)]);
  part('pipe', 'Pièce', 'Tuyau', 'Ø 25 mm, à 15 mm du mur gauche et 15 mm devant l\'angle arrondi (axe à 27,5 mm du mur gauche, 157,5 mm du mur du fond)', mPipe, {}, [cyl(PIPE.r, 0, CEIL, PIPE.x, PIPE.z, mPipe)]);
  part('coffrage', 'Pièce', 'Coffrage des toilettes', 'Profondeur 216 mm, dessus à 1 210 mm du sol, contourne l\'angle arrondi', mCof, {}, [slab(notched(COF_D), COF_H, COF_H, mCof)]);
  part('plinths', 'Pièce', 'Plinthes', '100 mm de haut, le long des murs de l\'alcôve', mPlinth, {}, [
    box(0, 1, 0, 10, COF_D, ROOM_D, mPlinth),
    box(W - 1, W, 0, 10, COF_D, ROOM_D, mPlinth)
  ]);

  function tileTexture() {
    var cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#b7b2aa';
    ctx.fillRect(0, 0, 256, 256);
    var cols = ['#d9d4cb', '#d3cec4', '#ddd8cf', '#d6d1c7'];
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) {
      ctx.fillStyle = cols[(r + c * 3) % 4];
      ctx.fillRect(c * 64 + 1, r * 64 + 1, 62, 62);
    }
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.5, 2);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  mFloor.map = tileTexture();
  var floor = mesh(new THREE.PlaneGeometry(W + 16, ROOM_D + 8), mFloor, false);
  floor.castShadow = false;
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, (ROOM_D - 8) / 2);
  part('floor', 'Pièce', 'Sol', 'Carrelage', new THREE.Color('#d6d1c7'), { mute: true }, [floor]);
  part('ceil', 'Pièce', 'Plafond', 'À 2 500 mm du sol', mCeil, { hidden: true }, [box(-8, W + 8, CEIL, CEIL + 1, -8, ROOM_D, mCeil, true)]);

  // cuvette suspendue et plaque de commande, pour l'échelle
  var bowl = new THREE.Shape();
  bowl.moveTo(W / 2 - 18, COF_D);
  bowl.lineTo(W / 2 + 18, COF_D);
  bowl.lineTo(W / 2 + 18, COF_D + 34);
  bowl.absarc(W / 2, COF_D + 34, 18, 0, Math.PI, false);
  bowl.lineTo(W / 2 - 18, COF_D);
  part('wc', 'Pièce', 'Cuvette suspendue', 'Décor, cuvette standard 360 × 540', mCeram, { off: [0, 0, 20] }, [
    slab(bowl, 14, 40, mCeram),
    slab(bowl, 1.5, 41.6, mCeram),
    box(W / 2 - 9, W / 2 + 9, 98, 113, COF_D, COF_D + 0.8, mPlate)
  ]);

  // déco posée sur le coffrage : 30 cm libres sous le meuble
  var deco = [
    cyl(3.5, COF_H, COF_H + 10, 60, 10, mGlass),
    cyl(1.2, COF_H + 10, COF_H + 12, 60, 10, mGlass, 16),
    cyl(4, COF_H, COF_H + 8, 72, 9, mCandle)
  ];
  [[-0.25, 0.12], [0.2, 0.18], [0.05, -0.22]].forEach(function (a) {
    // le bâton pivote autour du goulot, pas autour de son milieu
    var s = mesh(new THREE.CylinderGeometry(0.2, 0.2, 16, 6), mStick, false);
    s.position.y = 8;
    var neck = new THREE.Group();
    neck.position.set(60, COF_H + 11, 10);
    neck.rotation.set(a[0], 0, a[1]);
    neck.add(s);
    deco.push(neck);
  });
  part('deco', 'Déco', 'Parfum d\'intérieur et bougie', 'Posés sur le coffrage : 300 mm libres jusqu\'au dessous du meuble', mGlass, { off: [0, 0, 25] }, deco);

  // meuble : caisson sans fond, 18 mm
  var ROWS = SHELVES.map(function (b) { return M_Y + b; });
  part('mTop', 'Meuble', 'Dessus', '855 × 320 × 18, contre le plafond, encoche autour de l\'angle arrondi (130 × 130, R62) et du tuyau (45 × 175), s\'enfile par devant', mMeuble, { off: [0, 25, 0] }, [
    slab(notched(BODY_D, true), E, CEIL, mMeuble)
  ]);
  part('mBottom', 'Meuble', 'Dessous', '855 × 320 × 18, à 1 510 mm du sol, même encoche que le dessus', mMeuble, { off: [0, -25, 0] }, [
    slab(notched(BODY_D, true), E, M_Y + E, mMeuble)
  ]);
  part('mRight', 'Meuble', 'Côté droit', '954 × 320 × 18, contre le mur droit, entre le dessus et le dessous', mMeuble, { off: [25, 0, 0] }, [
    box(W - E, W, M_Y + E, CEIL - E, 0, BODY_D, mMeuble)
  ]);
  part('mSep', 'Meuble', 'Séparation', '954 × 320 × 18, à 130 mm du mur gauche, contre l\'angle arrondi : porte les étagères', mMeuble, { off: [0, 0, 20] }, [
    box(G, G + E, M_Y + E, CEIL - E, 0, BODY_D, mMeuble)
  ]);
  part('mPost', 'Meuble', 'Montant gauche', '954 × 145 × 18, contre le mur gauche, devant le tuyau : porte les charnières de la porte gauche', mMeuble, { off: [-12, 0, 20] }, [
    box(0, E, M_Y + E, CEIL - E, MONT_Z, BODY_D, mMeuble)
  ]);
  part('mShelves', 'Meuble', 'Étagères', '2 × 689 × 318 × 18, entre la séparation et le côté droit ; 3 cases égales de 306 mm', mMeuble, { off: [0, 0, 35] },
    ROWS.map(function (y) { return box(G + E, W - E, y, y + E, 0, SHELF_D, mMeuble); }));

  // portes en applique, jeu de 2 mm au milieu et sur les côtés, 3 mm sous le plafond
  var DOOR_W = 42.45, D_Y0 = M_Y + 0.2, D_Y1 = CEIL - 0.3;
  var pivotL = new THREE.Group(), pivotR = new THREE.Group();
  pivotL.position.set(0.2, 0, DEPTH);
  pivotR.position.set(W - 0.2, 0, DEPTH);
  pivotL.add(box(0, DOOR_W, D_Y0, D_Y1, -E, 0, mMeuble));
  pivotR.add(box(-DOOR_W, 0, D_Y0, D_Y1, -E, 0, mMeuble));
  part('doorL', 'Meuble', 'Porte gauche', '424,5 × 985 × 18, charnières à gauche sur le montant, à pousser, ouverture 90° (mur)', mMeuble, { off: [0, 0, 45] }, [pivotL]);
  part('doorR', 'Meuble', 'Porte droite', '424,5 × 985 × 18, charnières à droite sur le côté, à pousser, ouverture 90° (mur)', mMeuble, { off: [0, 0, 45] }, [pivotR]);

  // ---------- thème ----------
  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function applyTheme() {
    mWall.color.set(css('--wall'));
    mGaine.color.set(css('--wall'));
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
    i.addEventListener('change', function () { setVisible(u.id, i.checked); });
    u.input = i;
    keys.push({ el: k, color: u.material.color || u.material });
    sections[u.group].appendChild(l);
  });
  function paintKeys() { keys.forEach(function (k) { k.el.style.background = '#' + k.color.getHexString(); }); }

  PAINTS.forEach(function (p, n) {
    var host = $('sw-meuble');
    var b = document.createElement('button'); b.className = 'sw';
    b.style.background = p[1]; b.title = p[0]; b.setAttribute('aria-label', p[0]);
    b.addEventListener('click', function () {
      mMeuble.color.set(p[1]);
      $('name-meuble').textContent = p[0];
      Array.prototype.forEach.call(host.children, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      paintKeys();
      invalidate();
    });
    host.appendChild(b);
    if (n === 1) b.click();
  });
  applyTheme();

  $('edges').addEventListener('change', function (e) {
    edgeLines.forEach(function (l) { l.visible = e.target.checked; });
    invalidate();
  });

  // ---------- mouvements ----------
  var OPEN = 90; // butée : la porte ouverte vient le long du mur
  var motions = {
    doorL: { cur: 0, tgt: 0, apply: function (v) { pivotL.rotation.y = -v * Math.PI / 180; } },
    doorR: { cur: 0, tgt: 0, apply: function (v) { pivotR.rotation.y = v * Math.PI / 180; } },
    explode: { cur: 0, tgt: 0, apply: function (v) {
      order.forEach(function (g) { var o = g.userData.off; g.position.set(o[0] * v / 100, o[1] * v / 100, o[2] * v / 100); });
    } }
  };
  var motionKeys = Object.keys(motions);
  function syncDoors() {
    var on = motions.doorL.tgt > 0 || motions.doorR.tgt > 0;
    each('[data-act="doors"]', function (b) {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (b.dataset.on) b.textContent = on ? b.dataset.on : b.dataset.off;
    });
    var v = Math.max(motions.doorL.tgt, motions.doorR.tgt);
    $('doors').value = v;
    $('doors-out').textContent = Math.round(v) + '°';
  }
  function setDoor(k, v) { motions[k].tgt = v; syncDoors(); invalidate(); }
  function setExplode(v) {
    motions.explode.tgt = v;
    ['explode', 'explode-mobile'].forEach(function (id) { $(id).value = v; $(id + '-out').textContent = Math.round(v) + ' %'; });
    invalidate();
  }
  $('doors').addEventListener('input', function () { var v = +$('doors').value; setDoor('doorL', v); setDoor('doorR', v); });
  ['explode', 'explode-mobile'].forEach(function (id) { $(id).addEventListener('input', function () { setExplode(+$(id).value); }); });
  function toggleDoors() {
    var v = motions.doorL.tgt > 0 || motions.doorR.tgt > 0 ? 0 : OPEN;
    setDoor('doorL', v); setDoor('doorR', v);
  }
  each('[data-act="doors"]', function (b) { b.addEventListener('click', toggleDoors); });

  var appEl = document.querySelector('.app'), settingsToggle = $('settings-toggle');
  settingsToggle.addEventListener('click', function () {
    var open = appEl.classList.toggle('panel-open');
    settingsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    settingsToggle.textContent = open ? 'Fermer' : 'Réglages';
    if (open) $('panel').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });

  // ---------- vues ----------
  var tween = null;
  function framed(name) {
    var v = VIEWS[name], t = new THREE.Vector3().fromArray(v.t), p = new THREE.Vector3().fromArray(v.p);
    var half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    var back = Math.max(1, Math.tan(17.5 * Math.PI / 180) * 1.3 / half);
    return { t: t, p: p.sub(t).multiplyScalar(back).add(t) };
  }
  function setView(name) {
    var v = framed(name);
    tween = { t: 0, fp: camera.position.clone(), ft: controls.target.clone(), tp: v.p, tt: v.t };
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
    if (g === parts.doorL || g === parts.doorR) {
      var k = g.userData.id;
      setDoor(k, motions[k].tgt > 0 ? 0 : OPEN);
    }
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
      if (m.cur === m.tgt) return;
      m.cur += (m.tgt - m.cur) * (reduce ? 1 : 1 - Math.exp(-dt * 7));
      if (Math.abs(m.tgt - m.cur) < 0.05) m.cur = m.tgt;
      m.apply(m.cur);
      moved = true;
    });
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

  window.__wc = { parts: parts, motions: motions, renderer: renderer, camera: camera, controls: controls };
})();
