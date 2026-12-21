# Génère le plan menuisier du meuble WC : HTML + SVG en mm, à imprimer en A3 paysage avec Chrome.
#   python3 outils/plan_wc.py /tmp/plan.html
#   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
#       --print-to-pdf="Plan Meuble WC menuisier v3.pdf" file:///tmp/plan.html
import sys

OUT = sys.argv[1]
VERSION, DATE = 'v3', '21/12/2026'
CHANGES = 'remplace le v2 : profondeur intérieure 320 (au lieu de 282)'
TITLE = 'Meuble WC au-dessus du coffrage'

# ---- cotes (mm) ----
W, CEIL, H = 855, 2500, 990
MY = CEIL - H          # 1510
COF_H, COF_D = 1210, 216
E = 18
BODY = 320            # profondeur intérieure, portes non comprises
DEPTH = BODY + E      # 338 hors tout
G, GR = 130, 62
PX, PZ, PR = 27.5, 157.5, 12.5
SLOT_W, SLOT_D = 45, 175
SH = [324, 648]        # dessous des étagères depuis le dessous du meuble : 3 cases de 306
DOOR_W, DOOR_H = 424.5, 985

pages = []
els = []

def f(v): return ('%.3f' % v).rstrip('0').rstrip('.')

def line(x1, y1, x2, y2, c='l'): els.append(f'<line class="{c}" x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}"/>')
def rect(x, y, w, h, c='l'): els.append(f'<rect class="{c}" x="{f(min(x, x + w))}" y="{f(min(y, y + h))}" width="{f(abs(w))}" height="{f(abs(h))}"/>')
def path(d, c='l'): els.append(f'<path class="{c}" d="{d}"/>')
def circle(x, y, r, c='l'): els.append(f'<circle class="{c}" cx="{f(x)}" cy="{f(y)}" r="{f(r)}"/>')
def text(x, y, s, size=2.6, anchor='middle', c='t', rot=None, weight=None):
    tr = f' transform="rotate({rot} {f(x)} {f(y)})"' if rot else ''
    w = f' font-weight="{weight}"' if weight else ''
    els.append(f'<text class="{c}" x="{f(x)}" y="{f(y)}" font-size="{size}" text-anchor="{anchor}"{w}{tr}>{s}</text>')

def tick(x, y):
    line(x - 0.8, y + 0.8, x + 0.8, y - 0.8, 'dim')

def dimH(x1, x2, y, label, ref=None, size=2.4, below=False):
    """cote horizontale à la hauteur y ; ref = y d'où partent les lignes d'attache"""
    if ref is not None:
        s = 1 if y > ref else -1
        line(x1, ref + s * 0.8, x1, y + s * 1.2, 'dim')
        line(x2, ref + s * 0.8, x2, y + s * 1.2, 'dim')
    line(x1, y, x2, y, 'dim'); tick(x1, y); tick(x2, y)
    if abs(x2 - x1) < 9:
        text(max(x1, x2) + 1.2, y + 0.9, label, size, 'start')
    else:
        text((x1 + x2) / 2, y + (3.0 if below else -0.9), label, size)

def dimV(y1, y2, x, label, ref=None, size=2.4):
    if ref is not None:
        s = 1 if x > ref else -1
        line(ref + s * 0.8, y1, x + s * 1.2, y1, 'dim')
        line(ref + s * 0.8, y2, x + s * 1.2, y2, 'dim')
    line(x, y1, x, y2, 'dim'); tick(x, y1); tick(x, y2)
    if abs(y2 - y1) < 9:
        text(x - 1, max(y1, y2) + 3, label, size, 'middle')
    else:
        text(x - 0.9, (y1 + y2) / 2, label, size, 'middle', rot=-90)

def header(n, total, sub):
    text(15, 14, TITLE, 6, 'start', 'h', weight=700)
    text(15, 20.5, f'Plan {VERSION} du {DATE}, {CHANGES} — {sub} — cotes en mm, échelles à l’impression A3 (100 %)', 2.9, 'start', 'sub')
    text(405, 14, f'Page {n}/{total}', 3.2, 'end', 'sub')
    line(15, 24, 405, 24, 'rule')

def badge(x, y, s):
    circle(x, y, 2.1, 'badge'); text(x, y + 1.0, s, 2.6, 'middle', 'rep')

def title(x, y, s): text(x, y, s, 3.6, 'start', 'h2', weight=700)

def para(x, y, lines, size=2.7, lh=4.1, c='t'):
    for i, s in enumerate(lines):
        text(x, y + i * lh, s, size, 'start', c)

def flush():
    pages.append('\n'.join(els)); els.clear()

# =================== PAGE 1 : élévations 1:10 ===================
header(1, 3, 'élévations')

def front(ox, top, doors):
    s = 0.1
    X = lambda x: ox + x * s
    Y = lambda y: top + (CEIL - y) * s
    yb = 1100
    # murs latéraux, plafond
    rect(X(-60), Y(CEIL), 6, Y(yb) - Y(CEIL), 'wall'); rect(X(W), Y(CEIL), 6, Y(yb) - Y(CEIL), 'wall')
    rect(X(-60), Y(CEIL) - 4, (W + 120) * s, 4, 'wall')
    # coffrage, coupé en bas
    rect(X(0), Y(COF_H), W * s, Y(yb) - Y(COF_H), 'cof')
    path(f'M{f(X(-60))} {f(Y(yb))} L{f(X(W*0.45))} {f(Y(yb))} l1.5 -2 l1.5 4 l1.5 -2 L{f(X(W+60))} {f(Y(yb))}', 'brk')
    text(X(W / 2), Y(COF_H) + 6, 'coffrage des toilettes', 2.4, 'middle', 'note')
    # angle arrondi et tuyau, visibles sous le meuble
    rect(X(0), Y(MY), G * s, Y(COF_H) - Y(MY), 'gaine')
    rect(X(PX - PR), Y(MY), 2 * PR * s, Y(COF_H) - Y(MY), 'pipe')
    if doors:
        rect(X(2), Y(CEIL - 3), DOOR_W * s, DOOR_H * s, 'cut')
        rect(X(W - 2 - DOOR_W), Y(CEIL - 3), DOOR_W * s, DOOR_H * s, 'cut')
        # sens d'ouverture : la pointe du triangle côté charnières
        for (xh, xo) in ((2, 2 + DOOR_W), (W - 2, W - 2 - DOOR_W)):
            path(f'M{f(X(xo))} {f(Y(CEIL-3))} L{f(X(xh))} {f(Y(CEIL-3-DOOR_H/2))} L{f(X(xo))} {f(Y(MY+2))}', 'swing')
        for yy in (CEIL - 3 - 100, (CEIL + MY) / 2, MY + 100):
            rect(X(2) - 0.2, Y(yy) - 1.75, 1.2, 3.5, 'hinge'); rect(X(W - 2) - 1, Y(yy) - 1.75, 1.2, 3.5, 'hinge')
        text(X(2 + DOOR_W / 2), Y(MY + DOOR_H / 2) + 1, 'porte G', 2.6, 'middle', 'note')
        text(X(W - 2 - DOOR_W / 2), Y(MY + DOOR_H / 2) + 1, 'porte D', 2.6, 'middle', 'note')
    else:
        # caisson vu de face, portes retirées
        rect(X(0), Y(CEIL), W * s, E * s, 'cut'); rect(X(0), Y(MY + E), W * s, E * s, 'cut')
        rect(X(W - E), Y(CEIL - E), E * s, (H - 2 * E) * s, 'cut')
        rect(X(G), Y(CEIL - E), E * s, (H - 2 * E) * s, 'cut')
        rect(X(0), Y(CEIL - E), E * s, (H - 2 * E) * s, 'cut')
        rect(X(E), Y(CEIL - E), (G - E) * s, (H - 2 * E) * s, 'gaineF')
        line(X(PX - PR), Y(CEIL - E), X(PX - PR), Y(MY + E), 'hid'); line(X(PX + PR), Y(CEIL - E), X(PX + PR), Y(MY + E), 'hid')
        for b in SH:
            rect(X(G + E), Y(MY + b + E), (W - G - 2 * E) * s, E * s, 'cut')
        badge(X(500), Y(MY + SH[0] + 9), 'F')
        badge(X(500), Y(CEIL - 9), 'A'); badge(X(500), Y(MY + 9), 'B')
        badge(X(W - E / 2), Y(2120), 'C'); badge(X(G + E / 2), Y(2120), 'D'); badge(X(E / 2), Y(2120), 'E')
        text(X(85), Y(1900), 'vide', 2.4, 'middle', 'note')
        text(X(85), Y(1900) + 3.4, '(tuyau)', 2.4, 'middle', 'note')
        text(X(500), Y(2300), 'pas de fond : le mur du fond reste visible', 2.3, 'middle', 'note')
    return X, Y

# A. portes fermées
X, Y = front(52, 60, True)
title(15, 34, 'A. Face, portes fermées — 1:10')
dimH(X(0), X(W), Y(CEIL) - 11, '855 entre murs', ref=Y(CEIL) - 4)
dimH(X(2), X(2 + DOOR_W), Y(MY) + 6, '424,5', ref=Y(MY), below=True)
dimH(X(W - 2 - DOOR_W), X(W - 2), Y(MY) + 6, '424,5', ref=Y(MY), below=True)
text(X(W / 2), Y(MY) + 13, 'jeux 2 mm : contre les murs et entre les portes', 2.3, 'middle', 'note')
dimV(Y(CEIL), Y(MY), X(-60) - 6, '990 (meuble)', ref=X(-60))
dimV(Y(MY), Y(COF_H), X(-60) - 6, '300 libre', ref=X(-60))
dimV(Y(CEIL - 3), Y(CEIL - 3 - DOOR_H), X(W + 60) + 6, '985 (porte)', ref=X(W + 60))
text(X(W + 60) + 12, Y(CEIL) + 1, 'plafond +2500', 2.5, 'start')
text(X(W + 60) + 12, Y(MY) + 1, 'dessous +1510', 2.5, 'start')
text(X(W + 60) + 12, Y(COF_H) + 1, 'coffrage +1210', 2.5, 'start')
text(X(W / 2), Y(COF_H) - 4, 'angle arrondi et tuyau, visibles sous le meuble', 2.2, 'middle', 'note')

# B. portes retirées
X, Y = front(205, 60, False)
title(168, 34, 'B. Face, portes retirées — 1:10')
dimH(X(0), X(G), Y(CEIL) - 11, '130', ref=Y(CEIL) - 4)
dimH(X(G + E), X(W - E), Y(CEIL) - 11, '689 (étagères)', ref=Y(CEIL) - 4)
dimH(X(0), X(E), Y(MY) + 6, '18', ref=Y(MY))
dimH(X(G), X(G + E), Y(MY) + 6, '18', ref=Y(MY))
dimH(X(W - E), X(W), Y(MY) + 6, '18', ref=Y(MY))
xr = X(W + 60) + 6
gaps = [(MY + E, MY + SH[0]), (MY + SH[0] + E, MY + SH[1]), (MY + SH[1] + E, CEIL - E)]
for (a, b) in gaps:
    dimV(Y(a), Y(b), xr, f'{b - a:g}', ref=X(W))
dimV(Y(MY), Y(CEIL), xr + 8, '990', ref=X(W))
for i, b in enumerate(SH):
    dimV(Y(MY), Y(MY + b), X(-60) - 6 - 7 * i, f'{b:g}', ref=X(0))
text(X(-60) - 9, Y(MY) + 5.5, 'dessous des étagères,', 2.2, 'middle', 'note')
text(X(-60) - 9, Y(MY) + 8.6, 'depuis le dessous du meuble', 2.2, 'middle', 'note')

# Résumé et légende
lx = 318
title(lx, 34, 'Résumé')
para(lx, 41, [
    'Meuble suspendu au-dessus du coffrage',
    'des toilettes, du plafond à 1510 du sol.',
    '855 × 338 × 990 hors tout, portes comprises',
    '(320 à l’intérieur).',
    'Panneaux 18 mm, sans fond (voulu : le',
    'meuble est contre le mur du fond).',
    'Deux portes en applique, à pousser,',
    'sans poignées. Deux étagères, trois cases',
    'égales de 306.',
    '',
    'Le côté gauche n’est pas plein : un',
    'montant de 145 (E) porte la porte gauche,',
    'devant le tuyau. Entre le mur gauche et la',
    'séparation (D), la zone de 130 reste vide :',
    'l’angle arrondi et le tuyau y passent.',
    '',
    'Le dessus (A) et le dessous (B) ont la même',
    'encoche (page 2, détail D), ouverte vers',
    'l’avant : ils s’enfilent par devant autour',
    'du tuyau.',
], 2.7)
ly = 128
title(lx, ly, 'Légende')
items = [('cut', 'panneau du meuble'), ('wall', 'mur, plafond'), ('cof', 'coffrage existant'), ('gaine', 'angle arrondi (existant)'), ('pipe', 'tuyau Ø 25 (existant)')]
for i, (c, lab) in enumerate(items):
    rect(lx, ly + 5 + i * 6, 7, 4, c); text(lx + 10, ly + 8.2 + i * 6, lab, 2.6, 'start')
path(f'M{lx} {ly + 5 + 5*6} l7 2 l-7 2', 'swing'); text(lx + 10, ly + 8.2 + 5 * 6, 'ouverture : la pointe côté charnières', 2.6, 'start')
rect(lx + 2.5, ly + 5 + 6 * 6, 1.2, 4, 'hinge'); text(lx + 10, ly + 8.2 + 6 * 6, 'charnière à cuvette Ø 35', 2.6, 'start')
line(lx, ly + 7 + 7 * 6, lx + 7, ly + 7 + 7 * 6, 'hid'); text(lx + 10, ly + 8.2 + 7 * 6, 'caché, derrière', 2.6, 'start')
text(lx, ly + 62, 'Repères A à G : tableau de découpe, page 3.', 2.7, 'start', 'note')
flush()

# =================== PAGE 2 : dessus 1:5 et panneau A/B ===================
header(2, 3, 'vue de dessus, découpe du dessus et du dessous')
s = 0.2
ox, oz = 105, 66
X = lambda x: ox + x * s
Z = lambda z: oz + z * s
title(15, 34, 'C. Vue de dessus, coupe au-dessus du dessous — 1:5')
rect(X(-100), Z(-60), (W + 200) * s, 60 * s, 'wall')
rect(X(-100), Z(0), 100 * s, 400 * s, 'wall'); rect(X(W), Z(0), 100 * s, 400 * s, 'wall')
path(f'M{f(X(0))} {f(Z(0))} L{f(X(G))} {f(Z(0))} L{f(X(G))} {f(Z(G-GR))} '
     f'A{f(GR*s)} {f(GR*s)} 0 0 1 {f(X(G-GR))} {f(Z(G))} L{f(X(0))} {f(Z(G))} Z', 'gaine')
circle(X(PX), Z(PZ), PR * s, 'pipe')

def panel_path(X, Z, d):
    return (f'M{f(X(G))} {f(Z(0))} L{f(X(W))} {f(Z(0))} L{f(X(W))} {f(Z(d))} L{f(X(0))} {f(Z(d))} '
            f'L{f(X(0))} {f(Z(SLOT_D))} L{f(X(SLOT_W))} {f(Z(SLOT_D))} L{f(X(SLOT_W))} {f(Z(G))} '
            f'L{f(X(G-GR))} {f(Z(G))} A{f(GR*s)} {f(GR*s)} 0 0 0 {f(X(G))} {f(Z(G-GR))} Z')
path(panel_path(X, Z, BODY), 'panel')
rect(X(G), Z(0), E * s, BODY * s, 'cut'); rect(X(W - E), Z(0), E * s, BODY * s, 'cut'); rect(X(0), Z(SLOT_D), E * s, (BODY - SLOT_D) * s, 'cut')
# nu du coffrage, sous le meuble
line(X(G), Z(COF_D), X(W), Z(COF_D), 'axis'); line(X(0), Z(COF_D), X(SLOT_W) - 1, Z(COF_D), 'axis')
text(X(560), Z(COF_D) + 3.2, 'nu du coffrage (dessous), à 216 du fond : le meuble avance de 122', 2.3, 'middle', 'note')
text(X(G + E / 2), Z(250), 'D', 2.2, 'middle', 'rep'); text(X(W - E / 2), Z(250), 'C', 2.2, 'middle', 'rep'); text(X(E / 2), Z(250), 'E', 2.2, 'middle', 'rep')
text(X(500), Z(140), 'B — dessous (étagères F au-dessus, en retrait de 2 sur la façade) — pas de fond', 2.5, 'middle', 'note')
rect(X(2), Z(BODY), DOOR_W * s, E * s, 'cut'); rect(X(W - 2 - DOOR_W), Z(BODY), DOOR_W * s, E * s, 'cut')
text(X(2 + DOOR_W / 2), Z(BODY) + 2.6, 'G — porte gauche', 2.2, 'middle')
text(X(W - 2 - DOOR_W / 2), Z(BODY) + 2.6, 'G — porte droite', 2.2, 'middle')
text(X(W / 2), Z(DEPTH) + 9, 'portes à charnières côté murs, ouverture 90° : la porte ouverte vient le long du mur', 2.4, 'middle', 'note')
text(X(W / 2), Z(DEPTH) + 12.6, '(voir point 1 page 3 : jeu des charnières contre le mur)', 2.4, 'middle', 'note')
dimH(X(0), X(W), Z(-60) - 5, '855', ref=Z(-60))
dimH(X(0), X(G), Z(-60) - 11, '130', ref=Z(0))
dimV(Z(0), Z(BODY), X(W + 100) + 7, '320', ref=X(W))
dimV(Z(BODY), Z(DEPTH), X(W + 100) + 7, '18', ref=X(W))
dimV(Z(0), Z(DEPTH), X(W + 100) + 15, '338', ref=X(W))
dimV(Z(0), Z(COF_D), X(W + 100) + 23, '216', ref=X(W))
dimV(Z(0), Z(SLOT_D), X(-100) - 7, '175', ref=X(0))
dimV(Z(SLOT_D), Z(BODY), X(-100) - 7, '145', ref=X(0))
dimV(Z(0), Z(G), X(-100) - 15, '130', ref=X(0))
line(X(PX) - 1.5, Z(PZ) + 1.5, X(-100) - 3, Z(330), 'lead')
text(X(-100) - 3, Z(330) + 3.4, 'tuyau Ø 25, axe à 27,5 du mur gauche', 2.3, 'end')
text(X(-100) - 3, Z(330) + 6.6, 'et à 157,5 du fond (15 de l’angle et du mur)', 2.3, 'end')
line(X(G - 25), Z(G - 25), X(G + 40), Z(G - 60), 'lead')
text(X(G + 41), Z(G - 60) + 1, 'angle arrondi 130 × 130, R 62', 2.3, 'start')

# D. Découpe A et B
ox2, oz2 = 105, 196
X2 = lambda x: ox2 + x * s
Z2 = lambda z: oz2 + z * s
title(15, 168, 'D. Dessus (A) et dessous (B) à la découpe, vus de dessus — 1:5 — deux pièces identiques')
path(panel_path(X2, Z2, BODY), 'panelcut')
text(X2(W - 30), Z2(0) - 2, 'chant arrière, contre le mur du fond', 2.3, 'end', 'note')
text(X2(500), Z2(BODY) + 4, 'chant avant (plaqué)', 2.3, 'middle', 'note')
for (x0, x1, z0, z1) in ((G, G + E, 0, BODY), (W - E, W, 0, BODY), (0, E, SLOT_D, BODY)):
    rect(X2(x0), Z2(z0), (x1 - x0) * s, (z1 - z0) * s, 'hidr')
text(X2(G + E + 3), Z2(BODY * 0.75) + 1, 'séparation D', 2.2, 'start', 'note')
text(X2(W - E - 3), Z2(BODY * 0.75) + 1, 'côté C', 2.2, 'end', 'note')
text(X2(E + 3), Z2(BODY - 20) + 1, 'montant E', 2.2, 'start', 'note')
dimH(X2(0), X2(W), Z2(BODY) + 12, '855', ref=Z2(BODY), below=True)
dimH(X2(0), X2(SLOT_W), Z2(BODY) + 6, '45', ref=Z2(BODY), below=True)
dimH(X2(0), X2(G - GR), Z2(0) - 5, '68', ref=Z2(G))
dimH(X2(0), X2(G), Z2(0) - 11, '130', ref=Z2(0))
dimV(Z2(0), Z2(BODY), X2(W) + 8, '320', ref=X2(W))
dimV(Z2(0), Z2(G - GR), X2(-30) - 6, '68', ref=X2(G - GR))
dimV(Z2(0), Z2(G), X2(-30) - 13, '130', ref=X2(0))
dimV(Z2(0), Z2(SLOT_D), X2(-30) - 20, '175', ref=X2(0))
line(X2(G - GR + GR * 0.707), Z2(G - GR + GR * 0.707), X2(G + 40), Z2(G + 30), 'lead')
text(X2(G + 41), Z2(G + 30) + 1, 'R 62', 2.5, 'start')
para(X2(W) + 20, Z2(0) + 2, [
    'Encoche : angle arrondi + passage du tuyau,',
    'ouverte sur le chant gauche.',
    'Jeu de 5 mm autour du tuyau (Ø 25).',
    'Contre l’angle arrondi : jeu 0 sur le plan,',
    'ajuster sur place (gabarit carton conseillé,',
    'les murs ne sont jamais parfaitement droits).',
    'Le panneau se pousse vers le fond :',
    'le tuyau entre dans l’encoche.',
], 2.5, 3.7)
flush()

# =================== PAGE 3 : débit, quincaillerie, montage ===================
header(3, 3, 'tableau de découpe, quincaillerie, montage')
title(15, 34, 'Tableau de découpe — panneaux 18 mm (finition au choix, blanc cassé sur la maquette)')
cols = [15, 27, 75, 89, 119, 149, 165, 225]
heads = ['Rep.', 'Pièce', 'Qté', 'Longueur', 'Largeur', 'Ép.', 'Chants', 'Usinage, remarques']
rows = [
    ('A', 'Dessus', '1', '855', '320', '18', 'avant', 'encoche détail D ; contre le plafond'),
    ('B', 'Dessous', '1', '855', '320', '18', 'avant', 'encoche détail D ; à 1510 du sol, visible par dessous'),
    ('C', 'Côté droit', '1', '954', '320', '18', 'avant', 'contre le mur droit ; perçages taquets Ø 5 (face intérieure)'),
    ('D', 'Séparation', '1', '954', '320', '18', 'avant', 'à 130 du mur gauche ; perçages taquets côté étagères'),
    ('E', 'Montant gauche', '1', '954', '145', '18', 'avant', 'contre le mur gauche, de 175 à 320 depuis le fond ; 3 embases de charnières'),
    ('F', 'Étagères', '2', '689', '318', '18', 'avant', 'sur taquets (4 par étagère) ; en retrait de 2 sur la façade ; 3 cases de 306'),
    ('G', 'Portes', '2', '985', '424,5', '18', '4 chants', '3 cuvettes Ø 35 par porte, côté mur ; à pousser'),
]
y0 = 42
rect(15, y0 - 4.6, 390, 6.4, 'thead')
for x, h in zip(cols, heads): text(x + 1.5, y0, h, 2.8, 'start', 't', weight=700)
for i, r in enumerate(rows):
    y = y0 + 7 + i * 7
    line(15, y - 4.8, 405, y - 4.8, 'grid')
    for j, (x, v) in enumerate(zip(cols, r)):
        text(x + 1.5, y, v, 2.8, 'start', 't', weight=700 if j == 0 else None)
line(15, y0 + 7 * 8 - 4.8, 405, y0 + 7 * 8 - 4.8, 'grid')
text(15, y0 + 7 * 8 + 1.5, 'Longueur × largeur finies, chants compris. C, D et E se placent entre A et B (990 − 2 × 18 = 954). '
     'F : 855 − 130 − 2 × 18 = 689. G : 990 − 3 (jeu au plafond) − 2 (jeu en bas) = 985.', 2.5, 'start', 'note')
text(15, y0 + 7 * 8 + 6, 'Surface ≈ 2,6 m² (tient dans un panneau 2800 × 2070). Chant ≈ 11,6 m. Pas de fond, voulu : le mur du fond reste visible dans le meuble.', 2.5, 'start', 'note')

title(15, 122, 'Quincaillerie')
para(15, 129, [
    '• 6 charnières à cuvette Ø 35, porte en applique totale (3 par porte)',
    '• 2 poussoirs (ouverture par pression), un par porte, ou charnières à poussoir intégré',
    '• 8 taquets Ø 5 pour les étagères (série de trous au pas de 32 pour pouvoir les déplacer)',
    '• Vis d’assemblage (ou tourillons / excentriques) et chevilles adaptées aux murs',
], 2.8, 4.5)

title(15, 154, 'Montage')
para(15, 161, [
    '1. Le meuble fait exactement la hauteur sous plafond : il ne peut pas être monté à plat puis redressé. Monter sur place, en commençant par le dessous (B).',
    '2. B se pose sur deux tasseaux provisoires (ou une cale de 300 sur le coffrage), se pousse vers le fond : le tuyau entre dans l’encoche.',
    '3. Fixer C contre le mur droit et E contre le mur gauche (vis + chevilles), puis D entre A et B, puis A contre le plafond.',
    '4. Fixer A au plafond et C au mur : le meuble est suspendu, rien ne s’appuie sur le coffrage. Retirer les cales.',
    '5. Étagères F sur taquets, puis portes G, réglage des charnières et des poussoirs.',
], 2.7, 4.4)

title(15, 192, 'Points à vérifier avant de couper')
para(15, 199, [
    '1. Charnières contre les murs : les deux portes sont en applique jusqu’aux murs (jeu 2 mm). En s’ouvrant, le chant d’une porte à charnières classiques',
    '    déborde de quelques mm vers le mur et peut frotter. À vérifier avec la charnière choisie ; sinon, une fileur fixe de 15 à 20 mm de chaque côté',
    '    (portes réduites d’autant) ou des charnières prévues pour une porte contre un mur.',
    '2. Reprendre les cotes sur place : largeur entre murs en haut et en bas du meuble (855 sur le plan), hauteur sous plafond (2500), position du tuyau.',
    '3. Le dessus du coffrage à 1210 est déduit du plan (plafond 2500 − 1290) : il fixe l’espace libre de 300 pour la déco.',
    '4. Portes à pousser sans poignées : prévoir un poussoir qui tient le poids d’une porte de 985 × 424,5.',
], 2.7, 4.4)
text(15, 285, 'D’après « Plan Meuble WC.pdf » (échelle 1:1). Maquette 3D : dressing-3d.vercel.app/wc', 2.5, 'start', 'note')
flush()

CSS = '''
@page { size: 420mm 297mm; margin: 0; }
html, body { margin: 0; padding: 0; }
svg { display: block; width: 420mm; height: 297mm; page-break-after: always; break-after: page; }
svg:last-child { page-break-after: auto; break-after: auto; }
text { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; fill: #1d232a; white-space: pre; }
.h { fill: #111; } .h2 { fill: #111; } .sub { fill: #555; } .note { fill: #5a6470; font-style: italic; }
.rep { fill: #c0392b; font-weight: 700; } .badge { fill: #fff; stroke: #c0392b; stroke-width: 0.25; }
.l { fill: none; stroke: #222; stroke-width: 0.25; }
.rule { stroke: #222; stroke-width: 0.4; }
.dim { stroke: #2a62b5; stroke-width: 0.18; fill: none; }
.wall { fill: #e9d6ea; stroke: #b48bb6; stroke-width: 0.2; }
.cof { fill: #efe7dd; stroke: #7f5438; stroke-width: 0.3; }
.gaine { fill: #f4c7f1; stroke: #b16aa9; stroke-width: 0.25; }
.gaineF { fill: #fbeefa; stroke: none; }
.pipe { fill: #cfd5dc; stroke: #5c6670; stroke-width: 0.25; }
.cut { fill: #f6f1e4; stroke: #1b6b2a; stroke-width: 0.45; }
.panel { fill: #fbf8ef; stroke: #1b6b2a; stroke-width: 0.45; }
.panelcut { fill: #fbf8ef; stroke: #1b6b2a; stroke-width: 0.6; }
.hidr { fill: none; stroke: #1b6b2a; stroke-width: 0.2; stroke-dasharray: 1.2 0.8; }
.hid { stroke: #5c6670; stroke-width: 0.2; stroke-dasharray: 1.2 0.8; fill: none; }
.axis { stroke: #7f5438; stroke-width: 0.25; stroke-dasharray: 3 1 0.6 1; }
.swing { fill: none; stroke: #888; stroke-width: 0.2; stroke-dasharray: 1 0.8; }
.hinge { fill: #c0392b; stroke: none; }
.brk { fill: none; stroke: #222; stroke-width: 0.3; }
.lead { stroke: #444; stroke-width: 0.18; }
.thead { fill: #eef1f4; stroke: none; } .grid { stroke: #c9cfd6; stroke-width: 0.2; }
'''
html = ['<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Plan meuble WC ' + VERSION + '</title><style>', CSS, '</style></head><body>']
for p in pages:
    html.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" width="420mm" height="297mm">{p}</svg>')
html.append('</body></html>')
open(OUT, 'w').write('\n'.join(html))
print('ok', len(pages))
