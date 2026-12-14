"""Writes the release's version into engine/app.py (VERSION = '...') before the build. Used by the workflow only:
the repository keeps its own number, each release gets 1.60.<run number>, so every release is newer than the last.
Usage: stamp_version.py X.Y.Z [path to app.py]"""
import pathlib
import re
import sys

version = sys.argv[1]
if not re.fullmatch(r'\d{1,6}\.\d{1,6}\.\d{1,6}', version):
    raise SystemExit('not a version: %r' % version)
# o editor deste app e o 1.61: a release leva 1.61.<numero da execucao>, para o app mostrar a
# mesma versao das funcoes que tem dentro (era 1.60.x e parecia desatualizado).
if version.startswith('1.60.'):
    version = '1.61.' + version.split('.', 2)[2]
p = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path(__file__).resolve().parents[1] / 'engine' / 'app.py'
s = p.read_text('utf-8')
s2, n = re.subn(r"(?m)^VERSION = '[^']+'", "VERSION = '%s'" % version, s, count=1)
if n != 1:
    raise SystemExit('VERSION line not found')
p.write_text(s2, 'utf-8')
print('VERSION =', version)
