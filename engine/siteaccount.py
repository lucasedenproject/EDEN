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
import time
import urllib.error
import urllib.request

SITE = 'https://vampshop.base44.app'
TIMEOUT = 15


class SiteDown(Exception):
    """O site nao respondeu (sem internet, fora do ar, ou demorou demais)."""


def _call(path, payload=None, token=None, timeout=TIMEOUT):
    data = None if payload is None else json.dumps(payload).encode('utf-8')
    headers = {'Content-Type': 'application/json', 'Accept': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    req = urllib.request.Request(SITE + path, data=data, method='POST' if data else 'GET', headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.getcode(), json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode('utf-8') or '{}')
        except Exception:
            return e.code, {}
    except Exception as exc:
        raise SiteDown(str(exc))


def _ficha(d):
    """A ficha de quem entrou: nome, @, foto, cla, cargo e o selo."""
    who = d.get('user') or {}
    return {
        'email': who.get('email') or '',
        'role': d.get('role') or 'user',
        'name': who.get('name') or '',
        'username': who.get('username') or '',
        'photo': who.get('photo') or '',
        'clan': who.get('clan') or '',
        'owns': bool(d.get('owns')),
        'app': bool(d.get('app_access')),      # o acesso ao Vamp Editor comprado no site
    }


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
    email = (email or '').strip().lower()
    code, d = _call('/functions/appAuth', {'email': email, 'password': password or ''})
    if code == 200 and isinstance(d, dict) and d.get('ok') and d.get('token'):
        ficha = _ficha(d)
        if not ficha['email']:                 # o login nao devolveu a ficha: o mesmo token a le
            try:
                _, me = _call('/functions/appSession', token=d['token'])
                if isinstance(me, dict) and me.get('ok'):
                    ficha = _ficha(me)
            except SiteDown:
                pass
        ficha['email'] = ficha['email'] or email
        return ficha
    if code in (401, 403):
        return None
    raise SiteDown(str((d or {}).get('error') or code))


def redeem(code):
    """Troca o codigo de uso unico que voltou do site pela ficha de quem entrou (inclusive pelo Google)."""
    code = (code or '').strip()
    if not code or len(code) > 128:
        return None
    status, d = _call('/functions/appRedeem', {'code': code})
    if status == 200 and isinstance(d, dict) and d.get('ok'):
        ficha = _ficha(d)
        return ficha if ficha['email'] else None
    if status in (400, 404):
        return None
    raise SiteDown(str((d or {}).get('error') or status))

def pair(pair_id):
    """O app pergunta pelo par que a tela dele inventou. Devolve a ficha de quem entrou no site
    (inclusive pelo Google) ou None enquanto a pessoa ainda nao entrou."""
    pair_id = (pair_id or '').strip()
    if not pair_id or len(pair_id) > 64:
        return None
    status, d = _call('/functions/appPair', {'pair': pair_id})
    if status == 200 and isinstance(d, dict) and d.get('ok'):
        ficha = _ficha(d)
        return ficha if ficha['email'] else None
    if status in (400, 404) or (isinstance(d, dict) and d.get('waiting')):
        return None
    raise SiteDown(str((d or {}).get('error') or status))


def app_login(code):
    """Entra na conta do site pelo CODIGO DE ACESSO da conta.

    O codigo e gerado sozinho para cada conta com o app liberado e aparece no site (Minha
    conta -> Seguranca) e no painel do save. Devolve (ficha, None) quando entra, ou
    (None, codigo) quando o site recusa: bad_login (codigo errado) ou no_access (a conta
    ainda nao tem o app liberado).
    """
    code = (code or '').strip()
    if not code:
        return None, 'bad_request'
    status, d = _call('/functions/appCode', {'action': 'login', 'code': code})
    if status == 200 and isinstance(d, dict) and d.get('ok'):
        ficha = _ficha(d)
        return (ficha, None) if ficha['email'] else (None, 'bad_login')
    err = d.get('error') if isinstance(d, dict) else None
    if status in (401, 403, 429):
        return None, (err or 'bad_login')
    raise SiteDown(str(err or status))


# O NOME DO APP NO SITE (Central -> App do save): e ele que o PS5 mostra na Transferencia de
# Dados quando o save volta para o console. Guardado por uma hora; sem resposta, vale o ultimo
# nome conhecido (ou "VAMP"), e nada aqui espera mais que alguns segundos.
_BRAND = {'name': '', 'at': 0.0}


def _printable(name):
    """O console aceita de 1 a 32 caracteres ASCII imprimiveis: o resto sai aqui."""
    clean = ''.join(ch for ch in str(name or '') if 32 <= ord(ch) < 127).strip()
    return clean[:32]


def brand(default='VAMP'):
    """O nome do app gravado no site, ou o ultimo conhecido, ou o padrao."""
    now = time.time()
    if _BRAND['name'] and now - _BRAND['at'] < 3600:
        return _BRAND['name']
    try:
        code, d = _call('/functions/appBrand', timeout=3)
    except SiteDown:
        return _BRAND['name'] or default
    name = _printable((d or {}).get('name')) if code == 200 and isinstance(d, dict) else ''
    if name:
        _BRAND.update(name=name, at=now)
    return _BRAND['name'] or default
