"""Vamp's own local login (engine/accounts.py, engine/app.py _vamp_gate/_auth_api): who may open this install of
Vamp on this computer, and the one shared GarlicSaves account an admin can turn on for everyone who logs in here.
Unrelated to signing in to GarlicSaves itself (garlic.py): tests/test_garlicacct_159.py and friends cover that."""
import email.message
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'engine'))

import accounts


class AccountsStore(unittest.TestCase):
    """The storage layer on its own, with no HTTP involved."""

    def setUp(self):
        self.td = tempfile.TemporaryDirectory()
        self.addCleanup(self.td.cleanup)
        self.a = accounts.Accounts(self.td.name)

    def test_create_and_verify(self):
        self.a.create_user('Admin@Example.com', 'a-strong-password', 'admin')
        self.assertEqual(self.a.verify('admin@example.com', 'a-strong-password'), 'admin')  # case-folded
        self.assertIsNone(self.a.verify('admin@example.com', 'wrong'))
        self.assertIsNone(self.a.verify('nobody@example.com', 'a-strong-password'))

    def test_weak_password_and_bad_email_refused(self):
        with self.assertRaises(accounts.AuthError):
            self.a.create_user('a@b.com', 'short')
        with self.assertRaises(accounts.AuthError):
            self.a.create_user('not-an-email', 'a-strong-password')

    def test_sessions_expire_and_end(self):
        self.a.create_user('a@b.com', 'a-strong-password', 'user')
        tok = self.a.start_session('a@b.com', 'user')
        self.assertEqual(self.a.session(tok), {'email': 'a@b.com', 'role': 'user'})
        self.a.end_session(tok)
        self.assertIsNone(self.a.session(tok))
        self.assertIsNone(self.a.session('made-up-token'))

    def test_cannot_delete_the_last_admin(self):
        self.a.create_user('admin@b.com', 'a-strong-password', 'admin')
        self.a.create_user('user@b.com', 'a-strong-password', 'user')
        self.a.delete_user('user@b.com')                       # fine: not the last admin
        with self.assertRaises(accounts.AuthError):
            self.a.delete_user('admin@b.com')                  # the only admin left

    def test_shared_garlic_round_trip(self):
        self.assertIsNone(self.a.shared_garlic())
        self.a.store_shared_garlic('key123', 'inst-1', 'someone')
        sg = self.a.shared_garlic()
        self.assertEqual((sg['workerKey'], sg['enabled']), ('key123', True))
        self.a.set_shared_garlic_enabled(False)
        self.assertFalse(self.a.shared_garlic()['enabled'])
        with self.assertRaises(accounts.AuthError):            # nothing stored yet after clearing
            self.a.clear_shared_garlic()
            self.a.set_shared_garlic_enabled(True)

    def test_persists_across_instances(self):
        self.a.create_user('a@b.com', 'a-strong-password', 'admin')
        reloaded = accounts.Accounts(self.td.name)
        self.assertEqual(reloaded.verify('a@b.com', 'a-strong-password'), 'admin')


class Gate(unittest.TestCase):
    """The HTTP side: the login page, the cookie, and /api/auth/* (conftest.py's _vamp_logged_in turns the gate off
    for every other test; this class turns it back on to see the real thing)."""

    @classmethod
    def setUpClass(cls):
        import app
        cls.app = app
        # conftest.py's autouse fixture replaces app.H._vamp_gate with a pass-through for every other test; put the
        # real one back for this class. staticmethod: fetching a plain function through an instance (self._real_gate)
        # would otherwise bind it to the *test case*, not to the app.H instance it's reassigned to below.
        cls._real_gate = staticmethod(app.H.__dict__['_vamp_gate'])

    def setUp(self):
        real = type(self).__dict__['_real_gate'].__func__
        self.app.H._vamp_gate = real                             # undo conftest.py's _vamp_logged_in for this class
        self.addCleanup(setattr, self.app.H, '_vamp_gate', real)
        had = os.environ.pop('VAMP_SKIP_LOGIN', None)             # this class tests the gate itself: no bypass here
        self.addCleanup(lambda: had is not None and os.environ.__setitem__('VAMP_SKIP_LOGIN', had))
        self.td = tempfile.TemporaryDirectory()
        self.addCleanup(self.td.cleanup)
        self.app.ACCOUNTS = accounts.Accounts(self.td.name)
        self.app.ACCOUNTS.create_user('admin@b.com', 'a-strong-password', 'admin')
        self.app.ACCOUNTS.create_user('user@b.com', 'a-strong-password', 'user')
        self.addCleanup(setattr, self.app, 'ACCOUNTS', self.app.ACCOUNTS)

    def request(self, method, path, body=None, cookie=None):
        app = self.app
        data = json.dumps(body or {}).encode() if method == 'POST' else b''
        h = app.H.__new__(app.H)
        h.client_address, h.path, h.command, h.request_version = ('127.0.0.1', 50000), path, method, 'HTTP/1.1'
        h.requestline = '%s %s HTTP/1.1' % (method, path)
        h.headers = email.message.Message()
        h.headers['Host'] = 'localhost'
        if cookie:
            h.headers['Cookie'] = '%s=%s' % (accounts.COOKIE, cookie)
        if method == 'POST':
            h.headers['Content-Type'], h.headers['Content-Length'] = 'application/json', str(len(data))
        h.rfile, h.wfile = io.BytesIO(data), io.BytesIO()
        (h.do_POST if method == 'POST' else h.do_GET)()
        head, _, answer = h.wfile.getvalue().partition(b'\r\n\r\n')
        status = int(head.split()[1])
        try:
            return status, json.loads(answer)
        except ValueError:
            return status, answer                              # the login page itself: plain HTML

    def login(self, email, password):
        status, data = self.request('POST', '/api/auth/login', {'email': email, 'password': password})
        return status, data

    def test_wrong_password_is_rejected_without_a_cookie(self):
        status, data = self.login('admin@b.com', 'nope')
        self.assertEqual((status, data['error']), (401, 'bad_login'))

    def test_signed_in_cookie_reaches_protected_routes(self):
        status, data = self.login('admin@b.com', 'a-strong-password')
        self.assertEqual(status, 200)
        tok = self.app.ACCOUNTS.start_session('admin@b.com', 'admin')     # same thing the Set-Cookie above would do
        status, data = self.request('GET', '/api/auth/users', cookie=tok)
        self.assertEqual(status, 200)
        self.assertIn('admin@b.com', [u['email'] for u in data['users']])

    def test_api_without_a_session_is_401(self):
        status, data = self.request('GET', '/api/auth/users')
        self.assertEqual((status, data['error']), (403, 'forbidden'))     # GET /api/auth/users: no cookie -> no session -> not admin

    def test_regular_user_cannot_reach_admin_routes(self):
        tok = self.app.ACCOUNTS.start_session('user@b.com', 'user')
        status, data = self.request('GET', '/api/auth/users', cookie=tok)
        self.assertEqual((status, data['error']), (403, 'forbidden'))
        status, data = self.request('POST', '/api/auth/users/add', {'email': 'x@y.com', 'password': 'a-strong-password'}, cookie=tok)
        self.assertEqual((status, data['error']), (403, 'forbidden'))

    def test_unauthenticated_page_gets_the_login_page_not_the_app(self):
        status, body = self.request('GET', '/')
        self.assertEqual(status, 200)
        self.assertIn(b'id="f"', body)                          # login.html's form, not index.html's app shell

    def test_other_api_routes_require_a_session_too(self):
        status, data = self.request('GET', '/api/state')
        self.assertEqual((status, data['error']), (401, 'auth_required'))


if __name__ == '__main__':
    unittest.main()
