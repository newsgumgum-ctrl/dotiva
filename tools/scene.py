# DOTIVA — fotorealistični render kesica i flastera (Blender Cycles).
# Pokretanje: python3 scene.py <mode> [opcije]  (bpy kao Python modul)
import bpy, bmesh, math, sys, os, json, argparse
from mathutils import Vector, noise, Euler

TEX = '/home/claude/dotiva/render/tex/'
W, H, T = 0.13, 0.20, 0.0158      # kesica u metrima
SEAL_V = 0.87

PRODUCTS = {
  'jutro':  {'color': '#FFD43B'}, 'mir': {'color': '#B8A7F2'}, 'noc': {'color': '#2B2A6B'},
  'reset':  {'color': '#C6E85A'}, 'ciklus': {'color': '#B8327F'}, 'probni': {'color': '#F7F5F0'},
}

def hex_lin(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    f = lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), a)

def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def kelvin(k):
    # približna RGB boja svetla za temperaturu (K)
    t = k / 100
    r = 255 if t <= 66 else 329.698727446 * ((t - 60) ** -0.1332047592)
    g = 99.4708025861 * math.log(t) - 161.1195681661 if t <= 66 else 288.1221695283 * ((t - 60) ** -0.0755148492)
    b = 255 if t >= 66 else (0 if t <= 19 else 138.5177312231 * math.log(t - 10) - 305.0447927307)
    cl = lambda v: max(0, min(255, v)) / 255
    return (cl(r), cl(g), cl(b))

# ---------- scena ----------
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04
    sc.render.use_persistent_data = True
    try: sc.cycles.use_light_tree = True
    except Exception: pass
    sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2
    sc.cycles.transmission_bounces = 4; sc.cycles.transparent_max_bounces = 8
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 4
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    for vt in ('Khronos PBR Neutral', 'AgX', 'Filmic'):
        try: sc.view_settings.view_transform = vt; break
        except Exception: continue
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = -0.35
    world = bpy.data.worlds.new('W'); sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.78, 0.78, 0.8, 1); bg.inputs['Strength'].default_value = 0.35
    return sc

def img(name, colorspace='sRGB'):
    path = TEX + name
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = colorspace
    return im

def make_masks():
    # maska sjajnog laka (krug) i reljef šava/rajsferšlusa, u istim UV koordinatama kao etiketa
    from PIL import Image, ImageDraw
    w, h = 1024, 1506
    if not os.path.exists(TEX + 'gloss.png'):
        m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m)
        cx, cy, r = w * 0.80, h * 0.50, w * 0.36
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
        m.save(TEX + 'gloss.png')
    if not os.path.exists(TEX + 'relief.png'):
        m = Image.new('L', (w, h), 128); d = ImageDraw.Draw(m)
        seal = int(h * (1 - SEAL_V))
        for x in range(0, w, 7): d.rectangle([x, 0, x + 2, int(seal * 0.84)], fill=200)
        zy = int(h * (1 - 0.835)); d.rectangle([int(w * .04), zy - 4, int(w * .96), zy + 4], fill=230)
        d.rectangle([0, 0, int(w * 0.028), h], fill=150); d.rectangle([int(w * 0.972), 0, w, h], fill=150)
        m.save(TEX + 'relief.png')

def film_material(name, label_img, gloss=True):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']
    uv = N.new('ShaderNodeTexCoord')
    lab = N.new('ShaderNodeTexImage'); lab.image = label_img; lab.interpolation = 'Cubic'
    L.new(uv.outputs['UV'], lab.inputs['Vector'])
    L.new(lab.outputs['Color'], bsdf.inputs['Base Color'])
    L.new(lab.outputs['Alpha'], bsdf.inputs['Alpha'])
    # hrapavost: mat laminat, sjajan lak na krugu
    rough = N.new('ShaderNodeMapRange'); rough.inputs['To Min'].default_value = 0.40; rough.inputs['To Max'].default_value = 0.13
    if gloss:
        gm = N.new('ShaderNodeTexImage'); gm.image = img('gloss.png', 'Non-Color')
        L.new(uv.outputs['UV'], gm.inputs['Vector']); L.new(gm.outputs['Color'], rough.inputs['Value'])
    else:
        rough.inputs['Value'].default_value = 0.0
    L.new(rough.outputs['Result'], bsdf.inputs['Roughness'])
    bsdf.inputs['Coat Weight'].default_value = 0.22
    bsdf.inputs['Coat Roughness'].default_value = 0.22
    bsdf.inputs['Specular IOR Level'].default_value = 0.5
    # reljef: mikro tekstura folije + šav i rajsferšlus
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 900; nz.inputs['Detail'].default_value = 4
    L.new(uv.outputs['Object'], nz.inputs['Vector'])
    rel = N.new('ShaderNodeTexImage'); rel.image = img('relief.png', 'Non-Color')
    L.new(uv.outputs['UV'], rel.inputs['Vector'])
    b1 = N.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = 0.035; b1.inputs['Distance'].default_value = 0.0002
    L.new(nz.outputs['Fac'], b1.inputs['Height'])
    b2 = N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = 0.6; b2.inputs['Distance'].default_value = 0.0006
    L.new(rel.outputs['Color'], b2.inputs['Height']); L.new(b1.outputs['Normal'], b2.inputs['Normal'])
    L.new(b2.outputs['Normal'], bsdf.inputs['Normal'])
    L.new(b2.outputs['Normal'], bsdf.inputs['Coat Normal'])
    return m

def plain_film(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hex_lin('#EFEBE2'); b.inputs['Roughness'].default_value = 0.42
    b.inputs['Coat Weight'].default_value = 0.2
    return m

def thickness(u, v):
    s = max(0.0, 1 - (2 * u - 1) ** 2) ** 0.5
    edge = smooth(0.0, 0.032, u) * smooth(0.0, 0.032, 1 - u)
    top = 1 - smooth(0.42, SEAL_V - 0.01, v)
    bulge = 1 + 0.18 * (1 - smooth(0.0, 0.55, v))
    return max(0.0004, T * s * edge * (top ** 0.8) * bulge)

def build_pouch(pid, seed=1.0):
    make_masks()
    NU, NV = 96, 150
    vs = []
    for j in range(NV + 1):
        t = j / NV
        v = t * 0.78 / 0.7 if t < 0.7 else 0.78 + (t - 0.7) / 0.3 * 0.22
        v = min(v, 1.0)
        vs.append(v)
    verts, faces, uvs, mats = [], [], [], []
    def surface(sign):
        base = len(verts)
        for j, v in enumerate(vs):
            for i in range(NU + 1):
                u = i / NU
                z = thickness(u, v)
                if z > 0.0008:
                    s_u = max(0.0, 1 - (2 * u - 1) ** 2) ** 0.5
                    amp = 0.00022 + (1 - s_u) * 0.0011 + smooth(0.62, 0.85, v) * 0.0009 + (1 - smooth(0.0, 0.12, v)) * 0.0008
                    p = Vector((u * 5.5, v * 9.0, seed * 3.1 + sign))
                    q = Vector((u * 16 + v * 7, v * 24, seed * 7.7 + sign * 2))
                    w1 = noise.noise(p); w2 = abs(noise.noise(q))
                    z += amp * (0.7 * w1 - 0.65 * w2 + 0.2)
                    z *= 1 + 0.05 * noise.noise(Vector((u * 2, v * 2, seed + sign * 5)))
                z += 0.0005 * math.exp(-((v - 0.835) / 0.004) ** 2) * smooth(0.04, 0.09, u) * smooth(0.04, 0.09, 1 - u)
                x = (u - 0.5) * W
                # blago iskrivljen gornji šav
                zx = 0.0012 * smooth(SEAL_V - 0.02, 1, v) * noise.noise(Vector((u * 3, seed, 1)))
                verts.append(Vector((x, -sign * max(z, 0.0004) + zx, v * H)))
        row = NU + 1
        for j in range(len(vs) - 1):
            for i in range(NU):
                a = base + j * row + i; b = a + 1; c = a + row; d = c + 1
                faces.append((a, b, d, c) if sign > 0 else (a, c, d, b))
                mats.append(0 if sign > 0 else 1)
                uu = lambda k: (k - base) % row / NU
                vv = lambda k: vs[(k - base) // row]
                f = faces[-1]
                uvs.append([((uu(k) if sign > 0 else 1 - uu(k)), vv(k)) for k in f])
        return base
    fb = surface(1); bb = surface(-1)
    # dno (stojeće dno kesice)
    for i in range(NU):
        a = fb + i; b = fb + i + 1; c = bb + i + 1; d = bb + i
        faces.append((a, d, c, b)); mats.append(2); uvs.append([(0.5, 0.01)] * 4)
    me = bpy.data.meshes.new('pouch_' + pid)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    uvl = me.uv_layers.new(name='UV')
    li = 0
    for pi, poly in enumerate(me.polygons):
        poly.material_index = mats[pi]
        poly.use_smooth = True
        for k, loop in enumerate(poly.loop_indices):
            uvl.data[loop].uv = uvs[pi][k]
    ob = bpy.data.objects.new('Pouch_' + pid, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(film_material('front_' + pid, img(f'front_{pid}.png'), gloss=(pid != 'probni')))
    ob.data.materials.append(film_material('back_' + pid, img(f'back_{pid}.png'), gloss=False))
    ob.data.materials.append(plain_film('bottom_' + pid))
    return ob

def build_patch(pid, liner=True):
    col = PRODUCTS[pid]['color']
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.03, depth=0.0011)
    p = bpy.context.active_object; p.name = 'Patch_' + pid
    bev = p.modifiers.new('bev', 'BEVEL'); bev.width = 0.0005; bev.segments = 3
    bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new('patch_' + pid); m.use_nodes = True
    N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    pr = N.new('ShaderNodeTexImage'); pr.image = img('patchprint.png', 'Non-Color')
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (16.6, 16.6, 1); mp.inputs['Location'].default_value = (0.5, 0.5, 0)
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], pr.inputs['Vector'])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs[6].default_value = hex_lin(col); mix.inputs[7].default_value = (1, 1, 1, 1)
    fac = N.new('ShaderNodeMath'); fac.operation = 'MULTIPLY'; fac.inputs[1].default_value = 0.28
    L.new(pr.outputs['Color'], fac.inputs[0]); L.new(fac.outputs['Value'], mix.inputs['Factor'])
    L.new(mix.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.62
    b.inputs['Sheen Weight'].default_value = 0.35
    b.inputs['Sheen Roughness'].default_value = 0.4
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2400; nz.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25; bump.inputs['Distance'].default_value = 0.0001
    L.new(nz.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], b.inputs['Normal'])
    p.data.materials.append(m)
    return p

def shadow_set(wall=True):
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0)); fl = bpy.context.active_object
    fl.name = 'Floor'; fl.is_shadow_catcher = True
    if wall:
        bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0.16, 3), rotation=(math.radians(90), 0, 0)); wl = bpy.context.active_object
        wl.name = 'Wall'; wl.is_shadow_catcher = True
    m = bpy.data.materials.new('catch'); m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
    for o in bpy.context.scene.objects:
        if o.name in ('Floor', 'Wall'): o.data.materials.append(m)

def light(kind, name, loc, energy, color=(1, 1, 1), size=0.5, size_y=None, target=(0, 0, 0.1), angle=None):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy; ld.color = color
    if kind == 'AREA':
        ld.shape = 'RECTANGLE'; ld.size = size; ld.size_y = size_y or size
    if kind == 'SUN' and angle is not None: ld.angle = math.radians(angle)
    if kind in ('POINT', 'SPOT'): ld.shadow_soft_size = size
    ob = bpy.data.objects.new(name, ld); bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    d = Vector(target) - Vector(loc); ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob

def gobo(sun_dir, dist=1.4, kind='window'):
    # okvir prozora između sunca i scene: baca senku na zid i pod, nevidljiv kameri
    sd = Vector(sun_dir).normalized()
    center = Vector((0, 0.05, 0.12)) + sd * dist
    parts = []
    def bar(sx, sy, sz, off):
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.active_object; o.scale = (sx, sy, sz)
        q = (-sd).to_track_quat('Z', 'Y')
        o.rotation_euler = q.to_euler()
        o.location = center + q @ Vector(off)
        for a in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'):
            setattr(o, a, False)
        parts.append(o)
    if kind == 'window':
        bar(0.6, 0.04, 0.03, (0, 0.0, 0))       # horizontalna prečka
        bar(0.035, 0.9, 0.03, (0, 0, 0))        # vertikalna prečka
        bar(0.035, 0.9, 0.03, (0.34, 0, 0))     # okvir levo
        bar(0.035, 0.9, 0.03, (-0.34, 0, 0))    # okvir desno
        bar(0.6, 0.04, 0.03, (0, 0.42, 0))
    elif kind == 'blinds':
        for k in range(-7, 8): bar(0.9, 0.022, 0.01, (0, k * 0.05, 0))
    return parts

def lighting(preset):
    P = {}
    if preset == 'jutro':      # niško jutarnje sunce kroz prozor
        sd = (-0.9, -0.55, 0.42)
        light('SUN', 'Sun', Vector(sd) * 3, 2.3, kelvin(3500), angle=1.5)
        pass  # senka prozora se crta na sajtu (bez sečenja na ivici kadra)
        light('AREA', 'Fill', (1.0, -0.9, 0.5), 8, kelvin(7000), 1.2)
        light('AREA', 'Rim', (0.4, 0.8, 0.5), 14, kelvin(4500), 0.4)
        P['world'] = 0.18
    elif preset == 'mir':      # meka dnevna svetlost, žaluzine
        sd = (-0.5, -0.65, 0.75)
        light('SUN', 'Sun', Vector(sd) * 3, 1.3, kelvin(5600), angle=3.5)
        pass  # senka prozora se crta na sajtu (bez sečenja na ivici kadra)
        light('AREA', 'Key', (-0.7, -0.8, 0.9), 24, kelvin(6000), 1.4)
        light('AREA', 'Rim', (0.6, 0.7, 0.4), 12, kelvin(6500), 0.5)
        P['world'] = 0.25
    elif preset == 'noc':      # mesečina + topla lampa
        sd = (0.7, -0.4, 0.5)
        light('SUN', 'Moon', Vector(sd) * 3, 1.4, kelvin(9000), angle=0.8)
        pass  # senka prozora se crta na sajtu (bez sečenja na ivici kadra)
        light('POINT', 'Lamp', (-0.45, -0.25, 0.32), 9, kelvin(2400), 0.08)
        light('AREA', 'Rim', (0.3, 0.7, 0.45), 10, kelvin(8000), 0.4)
        P['world'] = 0.10
    elif preset == 'reset':    # posle žurke: neutralan ključ + obojeni rubovi
        light('AREA', 'Key', (-0.7, -0.8, 0.7), 30, kelvin(5200), 0.9)
        light('AREA', 'RimL', (-0.55, 0.6, 0.35), 30, (0.78, 0.95, 0.35), 0.35)
        light('AREA', 'RimR', (0.6, 0.55, 0.4), 24, (0.95, 0.35, 0.7), 0.35)
        P['world'] = 0.12
    elif preset == 'ciklus':   # topla svetlost kroz zavesu
        sd = (0.85, -0.6, 0.55)
        light('SUN', 'Sun', Vector(sd) * 3, 1.6, kelvin(3300), angle=5.0)
        pass  # senka prozora se crta na sajtu (bez sečenja na ivici kadra)
        light('AREA', 'Fill', (-1.0, -0.9, 0.5), 10, (1.0, 0.86, 0.9), 1.2)
        light('AREA', 'Rim', (-0.4, 0.8, 0.5), 12, (1.0, 0.7, 0.85), 0.4)
        P['world'] = 0.18
    else:                      # studio: meki boks + blaga senka prozora
        sd = (-0.75, -0.6, 0.6)
        light('AREA', 'Key', (-0.75, -0.75, 0.85), 34, kelvin(5400), 1.0)
        light('AREA', 'Fill', (0.9, -0.6, 0.4), 7, kelvin(6000), 1.2)
        light('AREA', 'Rim', (0.3, 0.8, 0.6), 18, kelvin(5000), 0.5)
        light('SUN', 'Sun', Vector(sd) * 3, 1.2, kelvin(4200), angle=2.0)
        pass
        P['world'] = 0.22
    w = bpy.context.scene.world.node_tree.nodes['Background']; w.inputs['Strength'].default_value = P['world']

def camera(dist=0.86, height=0.10, target=(0, 0, 0.1), lens=85, fstop=4.0, res=(800, 1000), focus=None):
    cd = bpy.data.cameras.new('Cam'); cd.lens = lens; cd.sensor_width = 36; cd.sensor_fit = 'AUTO'
    cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop
    ob = bpy.data.objects.new('Cam', cd); bpy.context.scene.collection.objects.link(ob)
    ob.location = (0, -dist, height)
    d = Vector(target) - Vector(ob.location); ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cd.dof.focus_distance = focus or d.length
    sc = bpy.context.scene; sc.camera = ob
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    return ob

def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ---------- načini ----------
def mode_turn(a):
    sc = reset_scene(); sc.cycles.samples = a.samples
    pouch = build_pouch(a.product, seed=hash(a.product) % 97 / 9.7)
    shadow_set(wall=False)
    lighting(a.preset if a.preset != 'spin' else 'studio')
    camera(res=(a.w, a.h), fstop=a.fstop)
    lo, hi, n = a.angles
    os.makedirs(a.out, exist_ok=True)
    for k in range(int(n)):
        ang = lo + (hi - lo) * (k / max(1, n - 1)) if a.preset != 'spin' else lo + k * (360 / n)
        pouch.rotation_euler = (0, 0, math.radians(ang))
        f = os.path.join(a.out, f'{k:02d}.png')
        if os.path.exists(f) and not a.force: continue
        render(f); print('frame', k, ang, flush=True)

def mode_hero(a):
    sc = reset_scene(); sc.cycles.samples = a.samples
    order = [('jutro', -2), ('mir', -1), ('noc', 0), ('reset', 1), ('ciklus', 2)]
    for pid, t in order:
        p = build_pouch(pid, seed=hash(pid) % 97 / 9.7)
        p.location = (t * 0.085, abs(t) * 0.05 - 0.01, 0)
        p.rotation_euler = (0, 0, math.radians(-t * 9 + (-8 if a.mode == 'hero' else 0)))
        if a.mode == 'outro': p.location = (t * 0.15, 0, 0); p.rotation_euler = (0, 0, math.radians(-t * 3))
    # flasteri ispred
    if a.mode == 'hero':
        for i, (pid, x, y, rz) in enumerate([('jutro', -0.13, -0.11, 20), ('noc', 0.09, -0.14, -30), ('ciklus', 0.16, -0.08, 10)]):
            pt = build_patch(pid); pt.location = (x, y, 0.0006); pt.rotation_euler = (0, 0, math.radians(rz))
    shadow_set(wall=False)
    lighting('studio_window')
    os.makedirs(a.out, exist_ok=True)
    n = int(a.angles[2])
    for k in range(n):
        t = k / max(1, n - 1)
        if a.mode == 'hero':
            ang = math.radians(-7 + 14 * t); dist = 1.34 - 0.06 * t
            camera(dist=dist, height=0.19 - 0.03 * t, target=(0, 0, 0.085), res=(a.w, a.h), lens=70, fstop=3.2)
            cam = sc.camera; cam.location = (math.sin(ang) * dist, -math.cos(ang) * dist, 0.19 - 0.03 * t)
            d = Vector((0, 0, 0.085)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam.data.dof.focus_distance = d.length
        else:
            camera(dist=1.72, height=0.14, target=(0, 0, 0.09), res=(a.w, a.h), lens=70, fstop=5.6)
        f = os.path.join(a.out, f'{k:02d}.png')
        if os.path.exists(f) and not a.force: continue
        render(f); print('frame', k, flush=True)

def mode_patch(a):
    sc = reset_scene(); sc.cycles.samples = a.samples
    # zaštitna folija (karton) sa dva flastera i jednim podignutim, savijenim
    bpy.ops.mesh.primitive_cube_add(size=1); card = bpy.context.active_object
    card.scale = (0.2, 0.075, 0.0006); card.location = (0, 0, 0.0003)
    bev = card.modifiers.new('b', 'BEVEL'); bev.width = 0.006; bev.segments = 6; bev.affect = 'EDGES'
    cm = bpy.data.materials.new('liner'); cm.use_nodes = True; cb = cm.node_tree.nodes['Principled BSDF']
    cb.inputs['Base Color'].default_value = hex_lin('#FBFAF6'); cb.inputs['Roughness'].default_value = 0.18; cb.inputs['Coat Weight'].default_value = 0.4
    card.data.materials.append(cm)
    for x, pid in ((-0.065, 'mir'), (0.0, 'ciklus')):
        pt = build_patch(pid); pt.location = (x, 0, 0.0012)
    lifted = build_patch(a.product)
    lifted.location = (0.068, -0.004, 0.012); lifted.rotation_euler = (math.radians(-6), math.radians(-26), math.radians(8))
    bend = lifted.modifiers.new('bend', 'SIMPLE_DEFORM'); bend.deform_method = 'BEND'; bend.angle = math.radians(-35); bend.deform_axis = 'Y'
    bpy.context.view_layer.objects.active = lifted
    # gušća mreža za savijanje
    sub = lifted.modifiers.new('sub', 'SUBSURF'); sub.levels = 2; sub.render_levels = 2
    lifted.modifiers.move(len(lifted.modifiers) - 1, 0)
    shadow_set(wall=False)
    lighting(a.preset)
    os.makedirs(a.out, exist_ok=True)
    cd = bpy.data.cameras.new('Cam'); cd.lens = 90; cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.8
    cam = bpy.data.objects.new('Cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = a.w, a.h
    n = int(a.angles[2])
    for k in range(n):
        t = k / max(1, n - 1)
        ang = math.radians(-18 + 28 * t)
        dist = 0.42 - 0.05 * t
        cam.location = (math.sin(ang) * dist, -math.cos(ang) * dist, 0.17 - 0.02 * t)
        tgt = Vector((0.02, 0, 0.004)); d = tgt - cam.location
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cd.dof.focus_distance = (Vector((0.066, -0.004, 0.012)) - cam.location).length
        f = os.path.join(a.out, f'{k:02d}.png')
        if os.path.exists(f) and not a.force: continue
        render(f); print('frame', k, flush=True)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('mode'); ap.add_argument('--product', default='jutro'); ap.add_argument('--preset', default='studio')
    ap.add_argument('--angles', default='-40,40,16'); ap.add_argument('--out', default='/tmp/out')
    ap.add_argument('--w', type=int, default=800); ap.add_argument('--h', type=int, default=1000)
    ap.add_argument('--samples', type=int, default=40); ap.add_argument('--fstop', type=float, default=4.0)
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    a.angles = [float(x) for x in a.angles.split(',')]
    {'turn': mode_turn, 'hero': mode_hero, 'outro': mode_hero, 'patch': mode_patch}[a.mode](a)
