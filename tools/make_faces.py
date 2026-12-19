"""Vẽ chân dung nhỏ cho hộp thoại: python -P tools/make_faces.py  ->  assets/faces_22x22.png
Mỗi ô 22x22, bảng màu lấy từ sprite nông dân. Thứ tự ô phải khớp FACES trong src/ui/format.js."""
from pathlib import Path
from PIL import Image, ImageDraw

A = Path(__file__).resolve().parent.parent / 'assets'
S = 22
INK, SK1, SK2, SK3 = (42, 33, 25), (184, 132, 94), (207, 157, 118), (224, 184, 146)


def tile():
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def person(shirt, dark, small=0):
    im, d = tile()
    d.rectangle((3, 18, 18, 21), fill=INK)
    d.rectangle((4, 18, 17, 21), fill=shirt)
    d.rectangle((14, 18, 17, 21), fill=dark)
    d.rectangle((9, 16, 12, 18), fill=SK1)
    top = 5 + small
    d.rectangle((5, top + 1, 16, 15), fill=INK)
    d.rectangle((6, top, 15, 16), fill=INK)
    d.rectangle((6, top + 1, 15, 15), fill=SK2)
    d.rectangle((6, top + 1, 8, 12), fill=SK3)
    d.rectangle((14, top + 1, 15, 15), fill=SK1)
    d.rectangle((4, 10, 5, 12), fill=SK1)
    d.rectangle((16, 10, 17, 12), fill=SK1)
    return im, d


def eyes(d, y=10):
    d.rectangle((8, y, 8, y + 1), fill=INK)
    d.rectangle((13, y, 13, y + 1), fill=INK)


def lam():  # dân IT: tóc bù, kính, sơ mi
    im, d = person((126, 152, 170), (94, 120, 140))
    d.polygon([(9, 18), (12, 18), (10, 21)], fill=(232, 232, 222))
    hair = (46, 36, 32)
    d.rectangle((5, 3, 16, 6), fill=hair)
    for x, y in ((4, 5), (6, 2), (9, 1), (10, 2), (13, 2), (15, 1), (17, 4), (5, 7), (16, 7), (9, 7), (10, 7)):
        d.point((x, y), fill=hair)
        d.point((x, y + 1), fill=hair)
    for x in (6, 12):
        d.rectangle((x, 9, x + 4, 12), outline=INK, fill=(214, 228, 226))
    d.point((11, 10), fill=INK)
    d.point((8, 11), fill=INK)
    d.point((14, 11), fill=INK)
    d.line((9, 14, 12, 14), fill=(122, 74, 58))
    return im


def bin_():  # tóc úp bát, cười hở răng sún
    im, d = person((201, 120, 52), (166, 92, 38), 1)
    hair = (38, 30, 27)
    d.rectangle((6, 4, 15, 5), fill=hair)
    d.rectangle((5, 5, 16, 8), fill=hair)
    d.rectangle((4, 7, 5, 10), fill=hair)
    d.rectangle((16, 7, 17, 10), fill=hair)
    eyes(d)
    d.rectangle((8, 13, 13, 14), fill=(122, 50, 40))
    d.line((8, 13, 13, 13), fill=(244, 236, 220))
    d.point((10, 13), fill=(122, 50, 40))
    return im


def ba_tam():  # khăn mỏ quạ, nếp nhăn
    im, d = person((110, 66, 70), (84, 48, 54))
    k = (44, 38, 48)
    d.polygon([(10, 1), (11, 1), (18, 8), (18, 16), (15, 18), (15, 9), (11, 5), (10, 5), (6, 9), (6, 18), (3, 16), (3, 8)], fill=k)
    d.line((5, 7, 10, 2), fill=(74, 66, 82))
    for x in (8, 12):
        d.line((x, 10, x + 1, 10), fill=INK)
        d.point((x, 12), fill=SK1)
    d.line((9, 14, 12, 14), fill=(122, 50, 40))
    d.point((8, 15), fill=SK1)
    d.point((13, 15), fill=SK1)
    return im


def ong_bay():  # mũ vải xanh rêu, ria bạc
    im, d = person((92, 104, 70), (70, 80, 52))
    m, m2 = (98, 112, 72), (72, 84, 54)
    d.rectangle((6, 2, 15, 6), fill=m)
    d.rectangle((13, 2, 15, 6), fill=m2)
    d.rectangle((3, 7, 18, 8), fill=m2)
    d.line((3, 7, 18, 7), fill=m)
    eyes(d, 10)
    d.rectangle((8, 13, 13, 13), fill=(220, 216, 204))
    d.point((7, 14), fill=(220, 216, 204))
    d.point((14, 14), fill=(220, 216, 204))
    d.line((9, 14, 12, 14), fill=(122, 74, 58))
    return im


def dep():  # chiếc dép tổ ong dính bùn
    im, d = tile()
    d.polygon([(4, 14), (6, 5), (10, 2), (15, 3), (18, 8), (16, 15), (12, 20), (7, 20), (4, 17)], fill=INK)
    d.polygon([(5, 14), (7, 6), (10, 3), (14, 4), (17, 8), (15, 14), (12, 19), (8, 19), (5, 16)], fill=(232, 222, 186))
    d.polygon([(5, 10), (8, 8), (16, 9), (15, 14), (5, 15)], fill=(206, 190, 146))
    for y in (9, 11, 13):
        for x in range(7 + y % 2, 15, 3):
            d.point((x, y), fill=INK)
    d.polygon([(5, 16), (9, 17), (14, 15), (12, 19), (8, 19)], fill=(107, 70, 40))
    return im


def dia():  # con đỉa, trông vô tội
    im, d = tile()
    d.polygon([(2, 14), (5, 9), (10, 8), (14, 10), (17, 7), (20, 8), (20, 12), (16, 16), (10, 15), (6, 18), (3, 17)], fill=INK)
    d.polygon([(3, 14), (6, 10), (10, 9), (14, 11), (17, 8), (19, 9), (19, 11), (15, 15), (10, 14), (6, 17), (4, 16)], fill=(74, 70, 50))
    d.line((6, 12, 13, 13), fill=(116, 108, 70))
    d.point((17, 10), fill=(244, 236, 220))
    return im


def crop(name, box):
    return Image.open(A / f'{name}.png').convert('RGBA').crop(box)


def thao():  # vợ Lâm: tóc buộc, áo công nhân xanh
    im, d = person((70, 104, 128), (52, 80, 102))
    hair = (40, 30, 28)
    d.rectangle((5, 3, 16, 6), fill=hair)
    d.polygon([(5, 5), (9, 5), (5, 10)], fill=hair)
    d.polygon([(16, 5), (11, 5), (16, 10)], fill=hair)
    d.rectangle((17, 6, 18, 14), fill=hair)
    d.point((17, 7), fill=(190, 70, 60))
    eyes(d)
    d.line((9, 14, 12, 14), fill=(160, 70, 62))
    d.rectangle((9, 18, 12, 18), fill=(226, 222, 206))
    return im


def ha():  # con gái lớn: tóc mái, tai nghe
    im, d = person((232, 226, 210), (200, 192, 172), 1)
    hair = (34, 27, 28)
    d.rectangle((5, 4, 16, 8), fill=hair)
    d.rectangle((3, 6, 5, 17), fill=hair)
    d.rectangle((16, 6, 18, 17), fill=hair)
    for x in (8, 11, 14):
        d.point((x, 9), fill=hair)
    d.rectangle((3, 10, 4, 12), fill=(168, 62, 38))
    d.rectangle((17, 10, 18, 12), fill=(168, 62, 38))
    eyes(d)
    d.line((10, 14, 12, 14), fill=(160, 70, 62))
    return im


def tuan():  # hàng xóm: tóc vuốt dựng, cười nửa miệng, áo đỏ gạch
    im, d = person((176, 74, 46), (140, 54, 34))
    hair = (58, 40, 28)
    d.rectangle((5, 4, 16, 6), fill=hair)
    d.polygon([(5, 4), (7, 0), (9, 3), (11, 0), (13, 3), (16, 0), (16, 4)], fill=hair)
    eyes(d)
    d.line((7, 8, 9, 7), fill=hair)
    d.line((12, 8, 14, 8), fill=hair)
    d.line((9, 14, 13, 13), fill=(122, 50, 40))
    d.point((13, 13), fill=(244, 236, 220))
    return im


def hanh():  # lái buôn: tóc búi, khăn hoa, hoa tai
    im, d = person((150, 70, 92), (118, 50, 72))
    hair = (48, 30, 28)
    d.ellipse((7, 0, 14, 5), fill=hair)
    d.rectangle((5, 4, 16, 7), fill=hair)
    d.line((5, 5, 16, 5), fill=(224, 181, 72))
    for x in (7, 10, 13):
        d.point((x, 5), fill=(232, 222, 186))
    eyes(d)
    d.rectangle((9, 14, 12, 14), fill=(178, 48, 46))
    d.point((4, 13), fill=(224, 181, 72))
    d.point((17, 13), fill=(224, 181, 72))
    return im


def dung():  # vợ chồng trẻ mới về quê: mũ lưỡi trai
    im, d = person((86, 120, 84), (64, 94, 64))
    d.rectangle((6, 2, 15, 6), fill=(212, 200, 170))
    d.rectangle((13, 2, 15, 6), fill=(178, 164, 132))
    d.rectangle((4, 7, 13, 8), fill=(178, 164, 132))
    eyes(d)
    d.line((9, 14, 12, 14), fill=(122, 50, 40))
    return im


def so():  # cuốn sổ của bố, bìa sờn
    im, d = tile()
    d.rectangle((3, 2, 18, 20), fill=INK)
    d.rectangle((4, 3, 17, 18), fill=(122, 58, 40))
    d.rectangle((4, 3, 6, 18), fill=(92, 42, 30))
    d.rectangle((5, 19, 17, 19), fill=(232, 222, 186))
    d.rectangle((9, 6, 15, 10), fill=(232, 222, 186))
    d.line((10, 8, 14, 8), fill=(106, 85, 65))
    for q in ((17, 3), (16, 18), (7, 15), (12, 14)):
        d.point(q, fill=(160, 96, 70))
    return im


def loa():  # loa phóng thanh
    im, d = tile()
    d.rectangle((10, 12, 11, 21), fill=(107, 70, 40))
    d.polygon([(3, 9), (8, 8), (18, 2), (18, 17), (8, 12), (3, 12)], fill=INK)
    d.polygon([(4, 10), (8, 9), (17, 4), (17, 15), (8, 11), (4, 11)], fill=(150, 160, 158))
    d.polygon([(8, 10), (17, 10), (17, 15), (8, 11)], fill=(112, 122, 122))
    d.line((18, 4, 18, 15), fill=(206, 212, 204))
    for x, y in ((20, 6), (21, 9), (20, 13)):
        d.point((x, y), fill=(224, 181, 72))
    return im


def bu_nhin():  # bù nhìn mặc sơ mi, đeo thẻ
    im, d = tile()
    d.rectangle((2, 14, 19, 17), fill=(232, 232, 222))
    d.rectangle((5, 14, 16, 21), fill=(232, 232, 222))
    d.rectangle((14, 17, 16, 21), fill=(196, 198, 190))
    d.ellipse((6, 4, 15, 14), fill=INK)
    d.ellipse((7, 5, 14, 13), fill=(224, 181, 72))
    d.polygon([(3, 6), (10, 0), (11, 0), (18, 6)], fill=(178, 138, 70))
    d.line((3, 6, 18, 6), fill=INK)
    d.point((9, 8), fill=INK)
    d.point((12, 8), fill=INK)
    d.line((9, 11, 12, 11), fill=INK)
    d.line((8, 14, 10, 18), fill=(168, 62, 38))
    d.rectangle((9, 18, 12, 20), fill=(63, 111, 115))
    return im


def dt():  # điện thoại đang gọi
    im, d = tile()
    d.rectangle((6, 1, 15, 20), fill=INK)
    d.rectangle((7, 3, 14, 17), fill=(143, 179, 160))
    d.ellipse((9, 6, 12, 9), fill=(232, 232, 222))
    d.rectangle((8, 10, 13, 12), fill=(232, 232, 222))
    d.rectangle((8, 14, 9, 15), fill=(168, 62, 38))
    d.rectangle((12, 14, 13, 15), fill=(84, 116, 42))
    d.point((10, 19), fill=(150, 160, 158))
    return im


tiles = [lam(), bin_(), ba_tam(), ong_bay(), dep(), dia(), crop('water_buffalo_idle_64x64', (3, 86, 25, 108)), crop('hen_idle_32x32', (5, 8, 27, 30)),
         thao(), ha(), tuan(), hanh(), so(), loa(), bu_nhin(), crop('duck_idle_32x32', (5, 8, 27, 30)), crop('pests_and_weeds_32x32', (69, 6, 91, 28)), dt(), dung()]
sheet = Image.new('RGBA', (S * len(tiles), S), (0, 0, 0, 0))
for i, t in enumerate(tiles):
    sheet.paste(t, (i * S, 0))
sheet.save(A / 'faces_22x22.png')
print(sheet.size)

# ---------- Dấu hiệu trên lúa, cận cảnh 48x48. Thứ tự khớp SIGNS trong src/story/doctor.js ----------
G1, G2, G3 = (62, 92, 34), (92, 128, 48), (132, 164, 72)
Y1, Y2, Y3 = (150, 138, 58), (190, 174, 86), (214, 200, 118)
MUD, WET, SOIL = (74, 52, 36), (95, 134, 132), (107, 78, 52)
N = 48


def scene48(water=True):
    im = Image.new('RGBA', (N, N), (190, 206, 186, 255))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 36, 47, 47), fill=WET if water else SOIL)
    for x in range(2, 46, 9):
        d.line((x, 40 + x % 5, x + 4, 40 + x % 5), fill=(127, 166, 162) if water else MUD)
    return im, d


def leaf(d, x0, y0, x1, y1, c, w=2):  # lá cong đơn giản: thân rồi ngọn rủ
    mx, my = (x0 + x1) // 2 + (2 if x1 > x0 else -2), min(y0, y1) + abs(y0 - y1) // 4
    d.line((x0, y0, mx, my), fill=c[0], width=w + 1)
    d.line((mx, my, x1, y1), fill=c[0], width=w + 1)
    d.line((x0, y0, mx, my), fill=c[1], width=w)
    d.line((mx, my, x1, y1), fill=c[1], width=w - 1 or 1)


def plant(d, c, cx=24, base=38):
    for x1, y1 in ((4, 16), (13, 5), (24, 2), (35, 6), (44, 18)):
        leaf(d, cx + (x1 - cx) // 8, base, x1, y1, c)


def big_leaf(d, c):  # một lá to nằm chéo để soi vết
    d.polygon([(0, 34), (8, 22), (26, 12), (47, 6), (47, 9), (34, 21), (16, 33), (2, 40)], fill=c[0])
    d.polygon([(1, 34), (9, 23), (26, 14), (46, 8), (33, 20), (15, 31), (3, 38)], fill=c[1])
    d.line((2, 36, 20, 24), fill=c[2])
    d.line((20, 24, 45, 8), fill=c[2])


def sym_oc():
    im, d = scene48()
    for x in (8, 20, 31):
        d.rectangle((x, 33, x + 1, 39), fill=G2)
        d.point((x, 33), fill=(214, 220, 170))
    d.line((12, 43, 22, 42), fill=G2, width=2)
    d.line((27, 44, 35, 45), fill=G3, width=2)
    d.rectangle((40, 10, 42, 40), fill=(107, 70, 40))
    d.rectangle((40, 10, 40, 40), fill=(146, 104, 62))
    for y in range(14, 25, 2):
        for x in range(38, 45, 2):
            d.rectangle((x, y, x + 1, y + 1), fill=(222, 120, 138) if (x + y) % 4 else (240, 160, 170))
    return im


def sym_cuon():
    im, d = scene48()
    plant(d, (G1, G2), 24, 38)
    d.polygon([(8, 26), (14, 12), (19, 4), (21, 6), (17, 15), (12, 28)], fill=G1)
    d.polygon([(9, 25), (15, 12), (19, 6), (16, 15), (12, 26)], fill=G3)
    for x, y in ((11, 22), (13, 17), (16, 11)):
        d.line((x - 1, y, x + 2, y + 1), fill=(240, 240, 230))
    for x0, y0, x1, y1 in ((31, 20, 35, 8), (27, 24, 27, 8), (38, 22, 41, 14)):
        d.line((x0, y0, x1, y1), fill=(240, 238, 220))
    return im


def sym_dao_on():
    im = Image.new('RGBA', (N, N), (174, 190, 178, 255))
    d = ImageDraw.Draw(im)
    big_leaf(d, (G1, G2, G3))
    for x, y, r in ((12, 28, 5), (25, 19, 6), (37, 12, 4)):
        d.polygon([(x - r, y + r // 2), (x, y - r // 2 - 1), (x + r, y - r // 2), (x, y + r // 2 + 1)], fill=(110, 62, 30))
        d.polygon([(x - r + 2, y + r // 2 - 1), (x, y - r // 2), (x + r - 2, y - r // 2 + 1), (x, y + r // 2)], fill=(198, 194, 180))
    return im


def sym_ray():
    im, d = scene48()
    for i, x in enumerate((8, 14, 20, 26, 32, 38)):
        c = (Y1, Y2) if i in (0, 4, 5) else (G1, G2)
        d.line((x, 44, x + (x - 23) // 3, 0), fill=c[0], width=5)
        d.line((x, 44, x + (x - 23) // 3, 0), fill=c[1], width=3)
    for x, y in ((9, 33), (13, 37), (15, 30), (20, 35), (21, 28), (26, 33), (27, 38), (32, 31), (33, 36), (38, 34), (14, 24), (27, 23)):
        d.rectangle((x - 1, y, x + 1, y + 3), fill=(92, 52, 26))
        d.point((x, y), fill=(168, 112, 58))
    return im


def sym_doi():
    im, d = scene48()
    for cx in (10, 24, 38):
        for dx, y in ((-6, 22), (0, 14), (6, 21)):
            leaf(d, cx, 39, cx + dx, y, (Y1, Y2 if dx else Y3))
    return im


def sym_ben_re():
    im, d = scene48()
    d.rectangle((0, 30, 47, 47), fill=SOIL)
    for x1, y1 in ((13, 14), (24, 4), (34, 13)):
        leaf(d, 24, 31, x1, y1, (G1, Y2 if x1 != 24 else G3))
    for x1, y1 in ((12, 40), (18, 45), (24, 46), (30, 45), (36, 40)):
        d.line((24, 31, (24 + x1) // 2 + 1, 37), fill=(248, 244, 230))
        d.line(((24 + x1) // 2 + 1, 37, x1, y1), fill=(248, 244, 230))
    return im


def sym_ban():
    im, d = scene48()
    plant(d, (G1, G3), 24, 38)
    for x, y in ((15, 14), (30, 24)):  # nhện
        d.rectangle((x, y, x + 2, y + 2), fill=(58, 42, 34))
        for s in (-1, 1):
            d.line((x + 1, y + 1, x + 1 + 4 * s, y - 2), fill=(58, 42, 34))
            d.line((x + 1, y + 1, x + 1 + 4 * s, y + 4), fill=(58, 42, 34))
    d.line((16, 0, 16, 13), fill=(226, 232, 224))
    d.rectangle((34, 10, 38, 13), fill=(190, 62, 38))  # bọ rùa
    d.rectangle((33, 11, 33, 12), fill=INK)
    d.point((35, 11), fill=INK)
    d.point((37, 12), fill=INK)
    d.rectangle((22, 35, 23, 36), fill=(92, 52, 26))
    return im


sym = [sym_oc(), sym_cuon(), sym_dao_on(), sym_ray(), sym_doi(), sym_ben_re(), sym_ban()]
sheet = Image.new('RGBA', (N * len(sym), N))
for i, t in enumerate(sym):
    sheet.paste(t, (i * N, 0))
sheet.save(A / 'symptoms_48x48.png')


# ---------- Bù nhìn (sơ mi trắng, áo đỏ của Tuấn) và cột loa, 32x64, chân ở (16, 59) ----------
def scarecrow(shirt, dark, tag):
    im = Image.new('RGBA', (32, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((15, 26, 17, 59), fill=(107, 70, 40))
    d.rectangle((15, 26, 15, 59), fill=(146, 104, 62))
    d.rectangle((3, 33, 28, 35), fill=(107, 70, 40))
    d.polygon([(5, 31), (26, 31), (26, 37), (22, 37), (22, 48), (9, 48), (9, 37), (5, 37)], fill=INK)
    d.polygon([(6, 32), (25, 32), (25, 36), (21, 36), (21, 47), (10, 47), (10, 36), (6, 36)], fill=shirt)
    d.rectangle((18, 36, 21, 47), fill=dark)
    d.ellipse((10, 18, 21, 30), fill=INK)
    d.ellipse((11, 19, 20, 29), fill=(224, 181, 72))
    d.point((14, 23), fill=INK)
    d.point((17, 23), fill=INK)
    d.line((14, 26, 17, 26), fill=INK)
    d.polygon([(6, 20), (15, 12), (16, 12), (25, 20)], fill=(196, 156, 84))
    d.line((6, 20, 25, 20), fill=INK)
    if tag:
        d.line((13, 32, 15, 39), fill=(168, 62, 38))
        d.rectangle((14, 39, 17, 43), fill=(63, 111, 115))
        d.point((15, 40), fill=SK3)
    return im


def speaker():
    im = Image.new('RGBA', (32, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((15, 10, 17, 59), fill=(120, 124, 118))
    d.rectangle((15, 10, 15, 59), fill=(164, 168, 158))
    for s in (-1, 1):
        x = 16 + 3 * s
        d.polygon([(x, 12), (x + 9 * s, 6), (x + 9 * s, 19), (x, 15)], fill=INK)
        d.polygon([(x, 13), (x + 8 * s, 8), (x + 8 * s, 17), (x, 14)], fill=(160, 170, 168) if s < 0 else (126, 136, 134))
    return im


sheet = Image.new('RGBA', (96, 64))
for i, t in enumerate((scarecrow((232, 232, 222), (196, 198, 190), True), scarecrow((176, 74, 46), (140, 54, 34), False), speaker())):
    sheet.paste(t, (i * 32, 0))
sheet.save(A / 'village_props_32x64.png')
