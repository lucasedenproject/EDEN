# Save Garage - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
"""1.56.0: a download decrypts one more save in the background (app.request_decrypt). A test that ends while one still
runs would have it finish during the next test, so each test waits for it to end."""
import os
import sys

import pytest

# 1.57.0: no test asks savegarage.dev for the 3D models' grant (engine/assetgrant.py), even in a checkout that has a
# relay.token; tests/test_assetgate_157.py gives the engine its own asker.
os.environ.setdefault('SAVEGARAGE_ASSET_GRANT_URL', 'off')

# Vamp's own local login (engine/accounts.py) guards every page and /api/ route. A test that launches the real
# server as a subprocess (tests/test_appearance.py and friends, driving a headless browser against it) inherits this
# from os.environ and never sees a login page where it expects the app itself. tests/test_vamp_accounts.py removes
# it for the duration of its own tests, since those are exactly what it's testing.
os.environ.setdefault('VAMP_SKIP_LOGIN', '1')

# The update check now reaches a real, live GitHub repo (lucasedenproject/EDEN) that genuinely publishes releases,
# so a test's subprocess server would otherwise find a real update and show "Update available" while a browser test
# is clicking around the app, blocking it with that dialog. Not something these tests are about either way.
os.environ.setdefault('SAVEGARAGE_NO_UPDATE_CHECK', '1')


@pytest.fixture(autouse=True)
def _no_save_left_decrypting():
    yield
    app = sys.modules.get('app')
    if app is not None and hasattr(app, 'decrypts_idle'):
        app.decrypts_idle(10)


@pytest.fixture(autouse=True)
def _vamp_logged_in(monkeypatch):
    """Vamp's own local login (engine/accounts.py) guards the app's pages and /api/ routes, on top of everything
    these tests already check. A test that builds app.H directly, the way most of tests/test_*_api*.py and friends
    do, never sets a Vamp session cookie, so without this it would see 401 instead of what it came to test. Tests for
    the login itself (tests/test_vamp_accounts.py) turn this back off to see the real gate."""
    app = sys.modules.get('app')
    if app is not None and hasattr(app, 'H'):
        monkeypatch.setattr(app.H, '_vamp_gate', lambda self, path: False, raising=False)
    yield
