"""Optional HA-internal, living-room-only Samsung IP Remote wake service."""
import hashlib
import hmac
import http.client
import ipaddress
import json
import ssl
import threading
import time
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Panel:
    def __init__(self, config, active):
        self.host = str(ipaddress.IPv4Address(config['host']))
        self.pin = bytes.fromhex(config['fingerprint'])
        self.token = config['token']
        if len(self.pin) != 32 or not self.token or not isinstance(self.token, str):
            raise ValueError('Invalid pairing')
        self.active = active
        self.lock = threading.Lock()
        self.next_attempt = 0

    def rpc(self, method, **fields):
        # The paired TV uses a self-signed certificate. Authenticate the actual
        # connection by its enrolled DER pin before writing any HTTP bytes.
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
        with closing(http.client.HTTPSConnection(self.host, 1516, timeout=3, context=context)) as conn:
            conn.connect()
            conn.auto_open = False
            if not hmac.compare_digest(hashlib.sha256(conn.sock.getpeercert(True)).digest(), self.pin):
                raise ValueError('Certificate changed')
            payload = dict(jsonrpc='2.0', method=method, id=1, params=dict(AccessToken=self.token, **fields))
            conn.request('POST', '/', json.dumps(payload),
                         {'Content-Type': 'application/json', 'Accept': 'application/json'})
            response = conn.getresponse()
            data = json.loads(response.read(65536))
            if response.status != 200 or 'error' in data or str(data['id']) != '1':
                raise ValueError('Panel rejected request')
            return data['result']

    def tv(self, path):
        with closing(http.client.HTTPConnection(self.host, 8001, timeout=1)) as conn:
            conn.request('GET', '/api/v2/' + path)
            response = conn.getresponse()
            if response.status != 200:
                raise ValueError('TV unavailable')
            return json.loads(response.read(65536))

    def check(self, wake):
        if not self.lock.acquire(False):
            return dict(reason='busy')
        try:
            power = self.rpc('powerControl')['power']
            if not wake:
                return dict(power=power if power in ('powerOn', 'powerOff') else 'unknown')
            if (power != 'powerOff' or time.monotonic() < self.next_attempt
                    or self.tv('')['device']['PowerState'] != 'standby' or self.active()):
                return dict(reason='not_ready')
            self.next_attempt = time.monotonic() + 90
            if self.rpc('powerControl', power='powerOn')['power'] != 'powerOn':
                return dict(reason='unconfirmed')
            return dict(woken=True)
        finally:
            self.lock.release()

    def ready(self):
        # Read again after HA observes power-on. An early API response can
        # precede a network restart by several seconds on the CU7000.
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            if self.active():
                return dict(ready=True, visible=True)
            try:
                if self.tv('')['device']['PowerState'] == 'on':
                    visible = self.tv('applications/HaArtTV001.Afterglow')['visible']
                    if visible is True:
                        return dict(ready=True, visible=True)
                    if visible is False and self.tv('applications/111299001912')['visible'] is False:
                        state = self.rpc('getTVStates')
                        # HDMI labels can persist into apps. A false veto is
                        # preferable to covering an active console.
                        if state.get('inputSource') != 'TV':
                            return dict(reason='input')
                        mode = state['pictureMode']
                        if not isinstance(mode, str) or not mode or 'game' in mode.lower():
                            return dict(reason='picture_mode')
                        if time.monotonic() < deadline:
                            return dict(ready=True, visible=self.active())
                    else:
                        return dict(reason='other_app')
            except (OSError, http.client.HTTPException, KeyError, ValueError, TypeError):
                pass  # Read-only probes can time out while Tizen boots.
            time.sleep(0.5)
        return dict(reason='timeout')


def start(bridge, path):
    if bridge.demo or not path.exists():
        return

    def active():
        with bridge.lock:
            return bridge.screens['living'].status()['active']

    config = json.loads(path.read_text())
    key = config['wake_key']
    if not isinstance(key, str) or len(key) < 32:
        raise ValueError('Missing private wake key')
    panel = Panel(config, active)

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            allowed = self.path == '/living' or (self.command == 'GET' and self.path == '/living/ready')
            if not allowed or not hmac.compare_digest(
                    self.headers.get('Authorization', '').encode(), ('Bearer ' + key).encode()):
                return self.send_error(403)
            try:
                result = panel.ready() if self.path == '/living/ready' else panel.check(self.command == 'POST')
            except (OSError, http.client.HTTPException, KeyError, ValueError, TypeError, AttributeError):
                result = dict(reason='panel_unavailable')
            body = json.dumps(result).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        do_POST = do_GET

    # This port is intentionally absent from the Supervisor host port mappings.
    listener = ThreadingHTTPServer(('0.0.0.0', 8788), Handler)
    threading.Thread(target=listener.serve_forever, daemon=True).start()

    import backlight
    try:
        backlight.start(bridge, panel, path.parent)
    except (OSError, ValueError, KeyError, TypeError):
        print('Backlight disabled. Check private restore record.', flush=True)
