"""Vamp's own update path: a copy installed by Vamp-Setup.exe finds the next release of lucasedenproject/EDEN, downloads
its Vamp-Setup.exe, checks it against Vamp-Setup.exe.sha256 and starts it silently. A local server plays GitHub."""
import hashlib
import json
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'engine'))
import updater

NEW = '9.9.9'
GOOD = b'MZ' + bytes(range(256)) * 40


class Fake(ThreadingHTTPServer):
    """files: {path: bytes}; the release JSON is built from `assets`."""
    daemon_threads = True

    def __init__(self):
        super().__init__(('127.0.0.1', 0), Handler)
        self.files, self.assets, self.hits = {}, {}, []


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        self.server.hits.append(self.path)
        base = '/repos/%s/releases/latest' % updater.REPO
        if self.path == base:
            body = json.dumps({'tag_name': 'v' + NEW, 'draft': False, 'prerelease': False, 'name': 'Vamp ' + NEW,
                               'body': 'Something new.', 'assets': [{'name': n, 'size': z, 'state': 'uploaded'}
                                                                    for n, z in self.server.assets.items()]}).encode()
        else:
            body = self.server.files.get(self.path)
        if body is None:
            self.send_response(404)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class SetupUpdate(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.srv = Fake()
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.addCleanup(self.srv.server_close)
        self.addCleanup(self.srv.shutdown)
        self.url = 'http://127.0.0.1:%d' % self.srv.server_port
        self.publish(GOOD)

    def publish(self, exe, sha=None, sums=True):
        pre = '/%s/releases/download/v%s/' % (updater.REPO, NEW)
        self.srv.files = {pre + updater.SETUP_ASSET: exe}
        self.srv.assets = {updater.SETUP_ASSET: len(exe)}
        if sums:
            line = ('%s *Vamp-Setup.exe\n' % (sha or hashlib.sha256(exe).hexdigest())).encode()
            self.srv.files[pre + updater.SETUP_SUM] = line
            self.srv.assets[updater.SETUP_SUM] = len(line)

    def updater(self, version='1.0.0'):
        layout = updater.setup_layout(self.tmp.name, version, False, executable=Path(self.tmp.name) / 'Vamp.exe')
        return updater.Updater(version, layout, source=updater.Source(self.url), fetch=updater.Fetcher())

    def test_repo_is_vamps_own(self):
        self.assertEqual(updater.REPO, 'lucasedenproject/EDEN')
        self.assertNotIn('NotHGM', updater.USER_AGENT + updater.NOTES)

    def test_good_release_is_staged_then_run_silently(self):
        u = self.updater()
        u.check()
        s = u.public()
        self.assertEqual((s['status'], s['latest'], s['action']), ('ready', NEW, 'restart'))
        self.assertEqual(s['flavour'], 'setup')
        staged = u.dir / 'staged' / updater.SETUP_ASSET
        self.assertEqual(staged.read_bytes(), GOOD)
        ran = []
        v = updater.run_staged_setup(u.dir, u.layout, popen=lambda cmd, **kw: ran.append((cmd, kw)))
        self.assertEqual(v, NEW)
        cmd = ran[0][0]
        if isinstance(cmd, list):                                 # Windows: o roteiro (apply-update.cmd) faz o trabalho
            line = Path(cmd[-1]).read_text(encoding='utf-8', errors='replace')
            self.assertIn('taskkill /F /IM', line)                # fecha o Vamp antes de trocar os arquivos
        else:
            line = cmd
        self.assertIn(str(staged), line)
        self.assertIn('/SILENT', line)
        self.assertIn('/CLOSEAPPLICATIONS', line)
        self.assertEqual(json.loads((u.dir / 'state.json').read_text())['setupTo'], NEW)

    def test_changed_download_is_refused(self):
        self.publish(GOOD, sha='0' * 64)
        u = self.updater()
        u.check()
        s = u.public()
        self.assertEqual((s['status'], s['error']), ('failed', 'bad_checksum'))
        self.assertFalse((u.dir / 'staged').exists())

    def test_not_a_windows_program_is_refused(self):
        self.publish(b'#!/bin/sh\necho hi\n' * 50)
        u = self.updater()
        u.check()
        self.assertEqual((u.public()['status'], u.public()['error']), ('failed', 'bad_package'))
        self.assertFalse((u.dir / 'staged').exists())

    def test_release_without_checksum_is_refused(self):
        self.publish(GOOD, sums=False)
        u = self.updater()
        u.check()
        self.assertEqual((u.public()['status'], u.public()['error']), ('failed', 'no_asset'))

    def test_nothing_staged_means_nothing_runs(self):
        u = self.updater()
        with self.assertRaises(updater.UpdateError):
            updater.run_staged_setup(u.dir, u.layout, popen=lambda *a, **k: self.fail('started'))

    def test_staged_file_changed_on_disk_is_not_run(self):
        u = self.updater()
        u.check()
        f = u.dir / 'staged' / updater.SETUP_ASSET
        f.write_bytes(b'MZ' + b'x' * (len(GOOD) - 2))        # same size, different bytes
        with self.assertRaises(updater.UpdateError) as e:
            updater.run_staged_setup(u.dir, u.layout, popen=lambda *a, **k: self.fail('started'))
        self.assertEqual(e.exception.code, 'bad_checksum')

    def test_after_the_update_it_says_so_and_drops_the_installer(self):
        u = self.updater()
        u.check()
        updater.run_staged_setup(u.dir, u.layout, popen=lambda *a, **k: None)
        n = self.updater(version=NEW)                         # the new version's first start
        self.assertEqual(n.public()['installed'], NEW)
        self.assertFalse((n.dir / 'staged').exists())
        self.assertIsNone(json.loads((n.dir / 'state.json').read_text()).get('setupTo'))

    def test_same_version_is_current(self):
        u = self.updater(version=NEW)
        u.check()
        self.assertEqual(u.public()['status'], 'current')
        self.assertIsNone(u.public()['action'])

    def test_setup_install_needs_the_uninstaller(self):
        exe = Path(self.tmp.name) / 'Vamp.exe'
        self.assertFalse(updater.setup_install(executable=exe, frozen=True, platform='windows'))
        (Path(self.tmp.name) / 'unins000.exe').write_bytes(b'MZ')
        self.assertTrue(updater.setup_install(executable=exe, frozen=True, platform='windows'))
        self.assertFalse(updater.setup_install(executable=exe, frozen=False, platform='windows'))
        self.assertFalse(updater.setup_install(executable=exe, frozen=True, platform='linux'))


if __name__ == '__main__':
    unittest.main()
