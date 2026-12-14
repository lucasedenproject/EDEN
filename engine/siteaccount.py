"""A conta do site dentro do app: a mesma tela de login e a mesma conta.

O app nao tem mais senha propria: quem entra aqui entra com a conta do site, pelo mesmo
endereco de login que o navegador usa. Esta ponte guarda dois caminhos so:

  screen()  os textos, o logo e a foto da tela de login do site, para a tela do app ser a mesma
  login()   a senha vai para o site e volta so a ficha da pessoa (nome, @, foto, cla, selo)

Nada de senha fica neste computador: quem entra ganha a sessao local normal, e a senha de
verdade continua sendo a do site.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request

SITE = 'https://vampshop.base44.app'
TIMEOUT = 15


class SiteDown(Exception):
    """O site nao respondeu (sem internet, fora do ar, ou demorou demais)."""


def _call(path, payload=None):
    data = None if payload is None else json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(SITE + path, data=data, method='POST' if data else 'GET',
                                 headers={'Content-Type': 'application/json', 'Accept': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return r.getcode(), json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode('utf-8') or '{}')
        except Exception:
            return e.code, {}
    except Exception as exc:
        raise SiteDown(str(exc))


def screen():
    """Os textos e a foto da tela de login do site. Se o site nao responder, a tela do app
    abre com os mesmos textos de reserva do site (nada de tela em branco)."""
    try:
        code, d = _call('/functions/appLoginScreen')
        return d if code == 200 and isinstance(d, dict) else {}
    except SiteDown:
        return {}


def login(email, password):
    """Entra na conta do site. Devolve a ficha ou None quando o site recusa a senha."""
    code, d = _call('/functions/appAuth', {'email': (email or '').strip().lower(), 'password': password or ''})
    if code == 200 and isinstance(d, dict) and d.get('ok') and d.get('token'):
        who = d.get('user') or {}
        return {
            'email': who.get('email') or (email or '').strip().lower(),
            'role': d.get('role') or 'user',
            'name': who.get('name') or '',
            'username': who.get('username') or '',
            'photo': who.get('photo') or '',
            'clan': who.get('clan') or '',
            'owns': bool(d.get('owns')),
        }
    if code in (401, 403):
        return None
    raise SiteDown(str((d or {}).get('error') or code))
