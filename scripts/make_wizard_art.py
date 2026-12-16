"""Gera as duas imagens do assistente do instalador (Inno Setup) a partir do logo da marca.

Roda antes do ISCC no build do Windows: assets/wizard-image.bmp (164x314) e
assets/wizard-small.bmp (55x55). Fundo preto absoluto, o logo da marca grande no meio e
VAMP em branco embaixo - o assistente deixa de ser um retangulo preto vazio.

Sem dependencias: o PNG e lido e o BMP escrito aqui mesmo (24 bits, o que o Inno Setup aceita).
"""
import struct
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICON = ROOT / 'assets' / 'icon.png'
PNG_SIG = bytes([137, 80, 78, 71, 13, 10, 26, 10])

# Fonte de blocos 5x7 - so as letras que a marca usa.
FONT = {
    'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    'A': ['00100', '01010', '10001', '10001', '11111', '10001', '10001'],
    'M': ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
}


def read_png(path):
    """Devolve (largura, altura, linhas RGBA). Aceita PNG de 8 bits, sem entrelacar."""
    data = path.read_bytes()
    if data[:8] != PNG_SIG:
        raise ValueError('nao e PNG')
    pos, idat, plte, trns = 8, b'', None, None
    w = h = bd = ct = inter = 0
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos + 4])[0]
        typ = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + ln]
        pos += 12 + ln
        if typ == b'IHDR':
            w, h, bd, ct, _, _, inter = struct.unpack('>IIBBBBB', chunk)
        elif typ == b'IDAT':
            idat += chunk
        elif typ == b'PLTE':
            plte = chunk
        elif typ == b'tRNS':
            trns = chunk
        elif typ == b'IEND':
            break
    if bd != 8 or inter:
        raise ValueError('PNG fora do formato simples (8 bits, sem entrelacar)')
    ch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ct]
    bpp = ch
    stride = w * ch
    raw = zlib.decompress(idat)
    rows, prev, i = [], bytearray(stride), 0
    for _ in range(h):
        f = raw[i]
        i += 1
        line = bytearray(raw[i:i + stride])
        i += stride
        if f == 1:
            for x in range(bpp, stride):
                line[x] = (line[x] + line[x - bpp]) & 255
        elif f == 2:
            for x in range(stride):
                line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0
                line[x] = (line[x] + ((a + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0
                b = prev[x]
                c = prev[x - bpp] if x >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[x] = (line[x] + pr) & 255
        rows.append(bytes(line))
        prev = line
    out = []
    for line in rows:
        px = []
        for x in range(w):
            if ct == 6:
                r, g, b, a = line[x * 4:x * 4 + 4]
            elif ct == 2:
                r, g, b = line[x * 3:x * 3 + 3]
                a = 255
            elif ct == 0:
                r = g = b = line[x]
                a = 255
            elif ct == 4:
                r = g = b = line[x * 2]
                a = line[x * 2 + 1]
            else:
                idx = line[x]
                r, g, b = plte[idx * 3:idx * 3 + 3]
                a = trns[idx] if trns and idx < len(trns) else 255
            px.append((r, g, b, a))
        out.append(px)
    return w, h, out


def canvas(w, h):
    return [[(0, 0, 0) for _ in range(w)] for _ in range(h)]


def blit(img, src, sw, sh, ox, oy, dw, dh, boost=1.0):
    """Desenha o PNG (com transparencia) num retangulo, sobre o preto."""
    for y in range(dh):
        sy = min(sh - 1, int(y * sh / dh))
        for x in range(dw):
            sx = min(sw - 1, int(x * sw / dw))
            r, g, b, a = src[sy][sx]
            if not a:
                continue
            if boost != 1.0:                     # clareia o traco: no preto ele sumiria
                r = min(255, int(r * boost) + 10)
                g = min(255, int(g * boost) + 10)
                b = min(255, int(b * boost) + 10)
            px, py = ox + x, oy + y
            if 0 <= px < len(img[0]) and 0 <= py < len(img):
                if a == 255:
                    img[py][px] = (r, g, b)
                else:
                    br, bg, bb = img[py][px]
                    k = a / 255
                    img[py][px] = (int(r * k + br * (1 - k)), int(g * k + bg * (1 - k)), int(b * k + bb * (1 - k)))


def word(img, text, ox, oy, scale, color=(255, 255, 255)):
    x = ox
    for ch in text:
        rows = FONT.get(ch)
        if rows:
            for ry, row in enumerate(rows):
                for rx, bit in enumerate(row):
                    if bit == '1':
                        for dy in range(scale):
                            for dx in range(scale):
                                px, py = x + rx * scale + dx, oy + ry * scale + dy
                                if 0 <= px < len(img[0]) and 0 <= py < len(img):
                                    img[py][px] = color
        x += 6 * scale


def write_bmp(path, img):
    h, w = len(img), len(img[0])
    pad = (4 - (w * 3) % 4) % 4
    rows = []
    for y in range(h - 1, -1, -1):
        row = bytearray()
        for x in range(w):
            r, g, b = img[y][x]
            row += bytes((b, g, r))
        rows.append(bytes(row) + bytes(pad))
    pixels = b''.join(rows)
    header = b'BM' + struct.pack('<IHHI', 54 + len(pixels), 0, 0, 54)
    info = struct.pack('<IiiHHIIiiII', 40, w, h, 1, 24, 0, len(pixels), 2835, 2835, 0, 0)
    path.write_bytes(header + info + pixels)


def main():
    try:
        sw, sh, src = read_png(ICON)
    except Exception as exc:                     # sem logo: so a palavra da marca
        print('logo nao pode ser lido (%s); desenhando so o nome' % exc)
        sw = sh = 0
        src = None

    big = canvas(164, 314)
    if src:
        side = 118
        blit(big, src, sw, sh, (164 - side) // 2, 74, side, side, boost=1.9)
    scale = 4
    width = (4 * 6 - 1) * scale                  # 4 letras, 1 de espaco entre elas
    word(big, 'VAMP', (164 - width) // 2, 226, scale)
    write_bmp(ROOT / 'assets' / 'wizard-image.bmp', big)

    small = canvas(55, 55)
    if src:
        blit(small, src, sw, sh, 6, 6, 43, 43, boost=1.9)
    else:
        word(small, 'V', 20, 16, 4)
    write_bmp(ROOT / 'assets' / 'wizard-small.bmp', small)
    print('arte do assistente gerada: wizard-image.bmp 164x314, wizard-small.bmp 55x55')


if __name__ == '__main__':
    sys.exit(main())
