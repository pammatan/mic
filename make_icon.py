import struct
import zlib


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def png(size, rows):
    raw = b"".join(b"\x00" + row for row in rows)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def cover(edge):
    if edge <= 0:
        return 0.0
    if edge >= 1:
        return 1.0
    return edge * edge * (3 - 2 * edge)


def draw(size):
    bg = (14, 13, 11, 255)
    cx = cy = (size - 1) / 2
    radius = size * 0.31
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            dx = x - cx
            dy = y - cy
            d = (dx * dx + dy * dy) ** 0.5
            nx = dx / radius
            ny = dy / radius
            light = max(0.0, 1 - ((nx * 0.7 + 0.35) ** 2 + (ny * 0.85 + 0.42) ** 2) ** 0.5)
            metal = mix((18, 16, 14), (92, 78, 64), light ** 1.4)
            edge = cover(radius - d + 0.6)
            color = mix(bg[:3], metal, edge)
            alpha = 255

            ring = abs(d - (radius + size * 0.025))
            ring_a = cover(1.4 - ring) * 0.85
            if ring_a:
                color = mix(color, (232, 161, 90), ring_a)

            if d < radius - 1:
                span = (radius * 1.7)
                line = abs((dy + radius) % (size * 0.028) - size * 0.014)
                grille = cover(0.7 - line) * cover((radius - 6) - d) * 0.28
                color = mix(color, (243, 236, 223), grille)
                shine = cover(1 - abs(nx * 0.15 + ny - 0.2) * 8) * cover(0.55 - abs(nx)) * 0.18
                color = mix(color, (243, 236, 223), shine)

            led = ((dx) ** 2 + (dy - radius * 0.72) ** 2) ** 0.5
            led_a = cover(size * 0.018 - led + 0.8)
            if led_a and d < radius:
                color = mix(color, (255, 59, 48), led_a)

            row += bytes((color[0], color[1], color[2], alpha))
        rows.append(row)
    return rows


for size, name in ((192, "icon-192.png"), (512, "icon-512.png")):
    data = png(size, draw(size))
    with open(name, "wb") as f:
        f.write(data)
