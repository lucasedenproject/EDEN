"""Local accounts for the Vamp app itself: who may open it on this computer, and the one shared GarlicSaves
account an admin can turn on for everyone who logs in here. This is unrelated to signing in to GarlicSaves (garlic.py):
that is still each person's own account, unless an admin turns Shared GarlicSaves on below.

Everything here lives in <data>/accounts.json on this computer only. There is no server and no network account: a
person on another computer has their own, separate accounts.json. Passwords are never stored in the clear, only a
salted PBKDF2-SHA256 hash (210_000 rounds), and the file is written with write_private (mode 600).
"""
from __future__ import annotations

import hashlib
import json
import os
import secrets
import time
from pathlib import Path

ROUNDS = 210_000
SESSION_TTL = 30 * 24 * 3600                    # 30 days of being remembered on this computer
COOKIE = 'vamp_session'


class AuthError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def _hash(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, ROUNDS).hex()


def _write_private(path, text):
    """Write a file atomically, mode 600, owner-only (the same recipe app.py's write_private uses; kept separate
    here so this module never has to import app.py back)."""
    path = Path(path)
    tmp = path.with_name('%s.%s.tmp' % (path.name, secrets.token_hex(4)))
    fd = os.open(str(tmp), os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_BINARY', 0), 0o600)
    try:
        with os.fdopen(fd, 'wb') as f:
            data = text if isinstance(text, bytes) else text.encode('utf-8')
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        if os.name != 'nt':
            os.chmod(str(tmp), 0o600)
        os.replace(str(tmp), str(path))
    except BaseException:
        try:
            os.unlink(str(tmp))
        except OSError:
            pass
        raise


class Accounts:
    """One instance per running app, holding its data folder's accounts.json — as contas E as sessões. A sessão fica
    gravada no arquivo, então fechar o app (ou atualizar) não pede o código de novo: é o mesmo token que o navegador
    do app já guarda no cookie, e o arquivo é 600 (só o dono do computador lê)."""

    def __init__(self, data_dir):
        self.path = Path(data_dir) / 'accounts.json'
        self._load()
        # A SESSÃO SALVA é o que mantém a pessoa dentro do app de uma abertura para outra. Antes ela vivia só na
        # memória e fechar o Vamp apagava tudo — o código tinha que ser digitado outra vez (14 Dec 2026).
        self.sessions = self._doc.setdefault('sessions', {})     # token -> {'email', 'role', 'until', ...}
        now = time.time()
        for tok in [t for t, s in self.sessions.items() if not isinstance(s, dict) or s.get('until', 0) < now]:
            del self.sessions[tok]

    # ---- storage -----------------------------------------------------------------------------------------------
    def _load(self):
        try:
            self._doc = json.loads(self.path.read_text('utf-8'))
        except (OSError, ValueError):
            self._doc = {'users': {}, 'sharedGarlic': None}
        self._doc.setdefault('users', {})
        self._doc.setdefault('sharedGarlic', None)
        self._doc.setdefault('sessions', {})

    def _save(self):
        _write_private(self.path, json.dumps(self._doc, indent=2))

    def has_user(self, email):
        return (email or '').strip().lower() in self._doc['users']

    def ensure_admin_account(self, email, password):
        """The admin account of this computer. Creates it the first time, and keeps the built-in password working until
        the person sets their own in the Admin panel (which marks the account as no longer seeded). An account whose
        password nobody chose yet — a fresh seed, or a file written before this flag existed — gets the built-in
        password back, so a forgotten generated password can never lock the app out of itself."""
        email = email.strip().lower()
        u = self._doc['users'].get(email)
        if u is None:
            self.create_user(email, password, 'admin')
            self._doc['users'][email]['seeded'] = True
            self._save()
            return 'created'
        if u.get('role') == 'admin' and u.get('seeded') is not False:
            if not self.verify(email, password):
                self.set_password(email, password)
            self._doc['users'][email]['seeded'] = True
            self._save()
            return 'reset'
        return 'kept'

    def recover_admin(self, email, password):
        """Locked out of this computer: put the admin account back with the built-in password. Anyone with the machine
        could already wipe accounts.json, so this grants nothing extra — it just saves the file surgery."""
        email = email.strip().lower()
        if email not in self._doc['users']:
            self.create_user(email, password, 'admin')
        else:
            self._doc['users'][email]['role'] = 'admin'
            self.set_password(email, password)
        self._doc['users'][email]['seeded'] = True
        self._save()

    # ---- accounts ------------------------------------------------------------------------------------------------
    def list_users(self):
        return [{'email': e, 'role': u['role']} for e, u in sorted(self._doc['users'].items())]

    def create_user(self, email, password, role='user'):
        email = email.strip().lower()
        if not email or '@' not in email or len(email) > 254:
            raise AuthError('bad_email')
        if not password or len(password) < 8:
            raise AuthError('weak_password')
        if role not in ('admin', 'user'):
            role = 'user'
        salt = secrets.token_bytes(16)
        self._doc['users'][email] = {'salt': salt.hex(), 'hash': _hash(password, salt), 'role': role}
        self._save()

    def set_password(self, email, password):
        email = email.strip().lower()
        if email not in self._doc['users']:
            raise AuthError('no_such_user')
        if not password or len(password) < 8:
            raise AuthError('weak_password')
        salt = secrets.token_bytes(16)
        self._doc['users'][email]['salt'] = salt.hex()
        self._doc['users'][email]['hash'] = _hash(password, salt)
        self._doc['users'][email]['seeded'] = False   # a password the person chose: the built-in one never touches it
        self._save()

    def delete_user(self, email):
        email = email.strip().lower()
        if email not in self._doc['users']:
            return
        if sum(1 for u in self._doc['users'].values() if u['role'] == 'admin') <= 1 \
                and self._doc['users'][email]['role'] == 'admin':
            raise AuthError('last_admin')
        del self._doc['users'][email]
        for tok in [t for t, s in self.sessions.items() if s.get('email') == email]:
            del self.sessions[tok]
        self._save()

    # ---- login / sessions ----------------------------------------------------------------------------------------
    def verify(self, email, password):
        email = (email or '').strip().lower()
        u = self._doc['users'].get(email)
        if not u:
            secrets.token_bytes(16)             # keep the timing close to a real check either way
            return None
        if not secrets.compare_digest(_hash(password or '', bytes.fromhex(u['salt'])), u['hash']):
            return None
        return u['role']

    def start_session(self, email, role, extra=None):
        token = secrets.token_urlsafe(32)
        s = {'email': email.strip().lower(), 'role': role, 'until': time.time() + SESSION_TTL}
        # quem entrou pela conta do site: o app mostra o nome, a foto e o selo que vieram de la
        for k, v in (extra or {}).items():
            if k in ('name', 'username', 'photo', 'clan', 'owns', 'app'):
                s[k] = v
        self.sessions[token] = s
        self._save()                            # fica gravado: fechar o app não desloga mais
        return token

    def end_session(self, token):
        self.sessions.pop(token, None)
        self._save()

    def session(self, token):
        """{'email', 'role'} for a live token, else None (also drops it once it has expired)."""
        if not token:
            return None
        s = self.sessions.get(token)
        if not s:
            return None
        if s['until'] < time.time():
            del self.sessions[token]
            self._save()
            return None
        return {k: v for k, v in s.items() if k != 'until'}

    def cookie_from(self, headers_cookie):
        for part in (headers_cookie or '').split(';'):
            name, _, value = part.strip().partition('=')
            if name == COOKIE:
                return value
        return None

    # ---- the one GarlicSaves account an admin can share with everyone who logs in here -----------------------
    def shared_garlic(self):
        """{'username', 'workerKey', 'installationId', 'enabled'} or None, for the resolver in app.py that decides
        whose GarlicSaves key a request uses."""
        return self._doc.get('sharedGarlic')

    def set_shared_garlic_enabled(self, on):
        sg = self._doc.get('sharedGarlic')
        if not sg:
            if on:
                raise AuthError('no_shared_account')
            return
        sg['enabled'] = bool(on)
        self._save()

    def store_shared_garlic(self, worker_key, installation_id, username):
        self._doc['sharedGarlic'] = {'workerKey': worker_key, 'installationId': installation_id,
                                     'username': username, 'enabled': True}
        self._save()

    def clear_shared_garlic(self):
        self._doc['sharedGarlic'] = None
        self._save()
