"""Small trusted-LAN bridge between TV clients and Home Assistant. Python 3.9+."""
import argparse
import hashlib
import json
import mimetypes
import re
import random
from pathlib import Path
import secrets
import shutil
import time
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'tv'
BUILTIN = 'Pacific coast'
ROOMS = ('family', 'living')
EXTS = {'.jpg', '.jpeg', '.png', '.webp'}


def catalog(folder):
    groups = {BUILTIN: ['print:0', 'print:1', 'print:2']}
    files = {}
    for group in sorted(folder.iterdir()):
        if (group.is_symlink() or not group.is_dir() or group.name.startswith('.')
                or group.name == BUILTIN):
            continue
        for path in sorted(group.iterdir()):
            if (path.is_symlink() or path.name.startswith('.') or not path.is_file()
                    or path.suffix.lower() not in EXTS):
                continue
            key = hashlib.sha256(f'{path}:{path.stat().st_mtime_ns}'.encode()).hexdigest()
            files[key] = path
            groups.setdefault(group.name, []).append(key)
    return groups, files


def library(personal):
    groups, files = catalog(personal)
    gallery = ROOT/'gallery'
    if gallery.is_dir() and not gallery.is_symlink():
        bundled, assets = catalog(gallery)
        for name, items in bundled.items():
            if name not in groups:
                groups[name] = items
                files.update({key: assets[key] for key in items})
    return groups, files


EFFECTS = dict(glow=75, texture=55, direction=100, warmth=100, spread=100)
DEFAULTS = dict(morning=75, day=90, evening=55, night=30)


def valid_level(setting, value):
    return type(value) is int and (0 <= value <= 200 if setting in EFFECTS else 1 <= value <= 150)


def daylight(clock, levels=DEFAULTS):
    """Ease into each local-time target during the first 15 minutes."""
    minute = clock.tm_hour * 60 + clock.tm_min + clock.tm_sec / 60
    previous = levels["night"]
    for start, key in zip((420, 600, 1080, 1320), DEFAULTS):
        level = levels[key]
        if minute < start:
            break
        if minute < start + 15:
            return round(previous + (level - previous) * (minute - start) / 15, 1)
        previous = level
    return previous


class Shuffle:
    """Shuffle artworks, keeping their real collection and index for the TV."""
    def __init__(self, names, groups, current):
        if (not isinstance(names, list) or not 2 <= len(names) <= len(groups)
                or any(not isinstance(n, str) or n not in groups for n in names)
                or len(set(names)) != len(names)):
            raise ValueError('Choose at least two different collections')
        self.names = names.copy()
        self.works = [(name, i) for name in names for i in range(len(groups[name]))]
        self.deck = []
        self.history = []
        self.cursor = -1
        self.refill(current)

    def refill(self, current):
        self.deck = self.works.copy()
        random.shuffle(self.deck)
        # Avoid hanging the last piece again at the turn of the deck.
        if self.deck[-1] == current:
            other = random.randrange(len(self.deck)-1)
            self.deck[-1], self.deck[other] = self.deck[other], self.deck[-1]

    def move(self, step):
        if step < 0:
            self.cursor = max(0, self.cursor-1)
        elif self.cursor+1 < len(self.history):
            self.cursor += 1
        else:
            if not self.deck:
                self.refill(self.history[-1])
                self.history = self.history[-len(self.works):]
            self.history.append(self.deck.pop())
            self.cursor = len(self.history)-1
        return self.history[self.cursor]


class Screen:
    def __init__(self):
        self.collection = BUILTIN
        self.index = 0
        self.shuffle = None
        self.paused = False
        self.interval = None
        self.light = "auto"
        self.applied = None
        self.frame = None
        self.levels = {**DEFAULTS, **EFFECTS}
        self.lamp = False
        self.lit = None
        self.texture = None
        self.changed = time.monotonic()
        self.note = None
        self.last_seen = None
        self.report_sequences = {}
        self.showing = None
        self.acknowledged = None
        self.last_note = None
        self.last_shown = None

    def move(self, groups, step):
        if self.shuffle:
            self.collection, self.index = self.shuffle.move(step)
        else:
            self.index = (self.index + step) % len(groups[self.collection])

    def update(self, groups, seconds):
        now = time.monotonic()
        if self.note and self.note['until'] <= now:
            self.note = None
        if self.collection not in groups:
            self.collection, self.index = BUILTIN, 0
        seconds = self.interval if self.interval is not None else seconds
        if not self.paused and seconds and now - self.changed >= seconds:
            self.move(groups, 1)
            self.changed = now
        self.index %= len(groups[self.collection])

    def command(self, data, groups, control):
        action = data.get('action')
        if action == 'select' and data.get('collection') in groups:
            self.collection, self.index = data['collection'], 0
            self.shuffle = None
        elif action == 'shuffle' and control:
            self.shuffle = Shuffle(data.get('collections'), groups, (self.collection, self.index))
            self.move(groups, 1)
        elif action in ('next', 'previous'):
            self.move(groups, 1 if action == 'next' else -1)
        elif action in ('pause', 'resume'):
            self.paused = action == 'pause'
        elif action == 'brightness' and control:
            level = data.get('level')
            setting = data.get('setting', 'light')
            if setting == 'lamp' and level in ('on', 'off'):
                self.lamp = level == 'on'
                return
            if setting == 'defaults' and level == 'auto':
                self.levels = {**self.levels, **DEFAULTS}
                self.light = 'auto'
                return
            if setting in self.levels and valid_level(setting, level):
                self.levels = {**self.levels, setting: level}
                return
            if setting != 'light' or (level != 'auto' and not valid_level(setting, level)):
                raise ValueError('Invalid lighting setting or level')
            self.light = level
            return
        elif action == 'interval' and control:
            if type(data.get('seconds')) is not int or not 5 <= data['seconds'] <= 86400:
                raise ValueError('Use 5–86400 seconds')
            self.interval = data['seconds']
        elif action == 'postcard' and control:
            text, ttl = data.get('text'), data.get('seconds', 45)
            if not isinstance(text, str) or not text.strip() or len(text) > 120:
                raise ValueError('Use 1–120 characters')
            if type(ttl) is not int or not 1 <= ttl <= 3600:
                raise ValueError('Use 1–3600 seconds')
            paper = data.get('paper', 'classic')
            if paper not in ('classic', 'airmail', 'midnight'):
                raise ValueError('Unknown stationery')
            self.last_note = secrets.token_hex(8)
            self.note = dict(id=self.last_note, text=' '.join(text.split()), paper=paper, until=time.monotonic()+ttl)
            return
        elif action == 'ack' and not control:
            if self.note and self.note['id'] == data.get('id'):
                # A quick OK can arrive before the next visibility poll.
                self.last_shown = self.acknowledged = self.note['id']
                self.note = None
            return
        elif action == 'clear' and control:
            self.note = None
            return
        elif action == 'report' and not control:
            # An aborted poll can reach us after the hidden report. Sequence
            # each page independently so a reload can start again at one.
            if 'client' in data or 'sequence' in data:
                client, sequence = data.get('client'), data.get('sequence')
                if (not isinstance(client, str) or not 1 <= len(client) <= 64
                        or type(sequence) is not int or sequence < 1):
                    raise ValueError('Invalid report')
                if sequence <= self.report_sequences.get(client, 0):
                    return
                self.report_sequences.pop(client, None)
                self.report_sequences[client] = sequence
                if len(self.report_sequences) > 8:
                    del self.report_sequences[next(iter(self.report_sequences))]
            texture = data.get('texture')
            self.texture = texture if type(texture) is int and 0 <= texture <= 200 else None
            self.lit = data.get('lamp') if type(data.get('lamp')) is bool else None
            level = data.get('brightness')
            self.applied = level if type(level) in (int, float) and 1 <= level <= 150 else None
            self.last_seen = time.monotonic()
            showing = data.get('showing') if data.get('visible') is True else None
            minute = data.get('livingMinute')
            self.frame = ((data.get('livingItem'), minute) if showing == 'art' and
                          type(minute) is int and 0 <= minute < 1440 else None)
            pending = self.note['id'] if self.note else None
            self.showing = showing if showing in ('art', pending) else None
            if self.showing and self.showing == self.last_note:
                self.last_shown = self.showing
            return
        else:
            raise ValueError('Unknown collection or action')
        self.changed = time.monotonic()

    def view(self, groups):
        note = None
        if self.note:
            note = dict(id=self.note['id'], text=self.note['text'], paper=self.note['paper'],
                        ms=max(0, int((self.note['until']-time.monotonic())*1000)))
        items = groups[self.collection]
        return dict(paused=self.paused, collections=list(groups), collection=self.collection, item=items[self.index],
                    index=self.index, count=len(items), note=note, acknowledged=self.acknowledged)

    def brightness(self):
        return daylight(time.localtime(), self.levels) if self.light == 'auto' else self.light

    def status(self):
        age = time.monotonic()-self.last_seen if self.last_seen is not None else None
        fresh = age is not None and age < 10
        shown = self.showing if fresh else None
        return dict(paused=self.paused, collection=self.collection, showing=shown, active=bool(shown),
                    shuffle=self.shuffle.names if self.shuffle else [],
                    report_age_ms=int(age*1000) if age is not None else None,
                    last_postcard=self.last_note, last_shown=self.last_shown, acknowledged=self.acknowledged,
                    pending=self.note['id'] if self.note else None)


def load_rooms(path, groups):
    choices = json.loads(path.read_text()) if path.exists() else {}
    rooms = {name: Screen() for name in ROOMS}
    for name, screen in rooms.items():
        level = choices.get('brightness', {}).get(name)
        if valid_level('light', level):
            screen.light = level
        screen.lamp = choices.get('lamps', {}).get(name) is True
        for key, value in choices.get('levels', {}).get(name, {}).items():
            if key in screen.levels and valid_level(key, value):
                screen.levels[key] = value
        if choices.get(name) in groups:
            screen.collection = choices[name]
        names = choices.get('shuffle', {}).get(name, [])
        if isinstance(names, list):
            available = [n for n in groups if n in names]
            if len(available) >= 2:
                screen.command(dict(action='shuffle', collections=available), groups, True)
            elif available:
                screen.collection = available[0]
    return rooms


def save_rooms(path, rooms):
    target = path.with_suffix('.tmp')
    saved = {name: s.collection for name, s in rooms.items()}
    saved['shuffle'] = {name: s.shuffle.names for name, s in rooms.items() if s.shuffle}
    saved['brightness'] = {name: s.light for name, s in rooms.items()}
    saved['levels'] = {name: s.levels for name, s in rooms.items()}
    saved['lamps'] = {name: s.lamp for name, s in rooms.items()}
    target.write_text(json.dumps(saved))
    target.replace(path)


class Handler(BaseHTTPRequestHandler):
    timeout = 10

    def reply(self, payload, code=200, content='application/json'):
        if not isinstance(payload, bytes):
            payload = json.dumps(payload).encode()
        self.send_response(code)
        self.send_header('Content-Type', content)
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        if not self.server.demo:
            self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.end_headers()
        self.wfile.write(payload)

    def do_OPTIONS(self):
        self.reply(b'', 204)

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if self.server.demo and path in ('/', '/index.html', '/app.js', '/coast.js', '/tidelands.js', '/weather.js', '/settings.js'):
            if path == '/settings.js':
                self.reply(b'window.screenConfig={base:"",key:"demo"};', content='text/javascript')
            elif path.endswith('.js'):
                self.reply((WEB / path[1:]).read_bytes(), content='text/javascript')
            else:
                self.reply((WEB/'index.html').read_bytes(), content='text/html; charset=utf-8')
            return
        parts = path.strip('/').split('/')
        if len(parts) < 2 or parts[1] not in ROOMS:
            return self.reply({}, 404)
        role, room = parts[:2]
        if role not in ('control','tv'):
            return self.reply({}, 404)
        expected = self.server.keys['control' if role == 'control' else room]
        if not secrets.compare_digest(self.headers.get('Authorization','').encode(),
                                      ('Bearer '+expected).encode()):
            return self.reply({}, 401)
        groups, files = self.server.library
        screen = self.server.screens[room]
        if len(parts)==3 and role=='tv' and self.command=='GET':
            photo = files.get(parts[2])
            if not photo or photo.is_symlink() or photo.parent.is_symlink() or not photo.is_file():
                return self.reply({}, 404)
            return self.reply(photo.read_bytes(), content=mimetypes.guess_type(str(photo))[0])
        if len(parts)!=2:
            return self.reply({}, 404)
        data = None
        if self.command=='POST':
            try:
                size = int(self.headers.get('Content-Length',0))
                if not 0 < size <= 4096:
                    raise ValueError('Invalid body size')
                data = json.loads(self.rfile.read(size))
                if not isinstance(data, dict):
                    raise ValueError('Expected JSON object')
            except (ValueError, TypeError, RecursionError):
                return self.reply({'error':'Invalid command or collection'}, 400)
        with self.server.lock:
            screen.update(groups, self.server.seconds)
            if data is not None:
                try:
                    previous = vars(screen).copy()
                    screen.command(data, groups, role=='control')
                    if data.get('action') in ('select', 'shuffle', 'brightness'):
                        save_rooms(self.server.choices, self.server.screens)
                except OSError:
                    vars(screen).update(previous)
                    return self.reply({'error':'Settings could not be saved'}, 503)
                except (ValueError, TypeError):
                    return self.reply({'error':'Invalid command or collection'}, 400)
            result = screen.status() if role=='control' else screen.view(groups)
            result['light'] = screen.light
            result['lamp'] = screen.lamp
            result['brightness'] = screen.brightness()
            if room == 'living' and getattr(self.server, 'backlight', None):
                worker = self.server.backlight
                if role == 'tv':
                    result['brightness'] = worker.render(result['brightness'])
                else:
                    state, original, current = worker.snapshot
                    result['backlight'] = dict(state=state, original=original, current=current)
            result['levels'] = screen.levels
            if role == 'control':
                if room == 'living' and getattr(self.server, 'restore_error', False):
                    result['backlight'] = dict(state='check_restore', original=None, current=None)
                result['texture'] = screen.texture if result['active'] else None
                result['lit'] = screen.lit if result['active'] else None
                result['living_minute'] = (screen.frame[1] if result['active'] and screen.frame and
                                           screen.frame[0] == groups[screen.collection][screen.index] else None)
                result['applied'] = screen.applied if result['active'] else None
            result['interval'] = screen.interval if screen.interval is not None else self.server.seconds
            if role == 'tv' and result['item'] in files:
                result['label'] = re.sub(r'^\d+ +', '', files[result['item']].stem)
        self.reply(result)

    do_POST = do_GET


def build(room, base, keys):
    if not base.startswith(('http://','https://')) or not urlsplit(base).hostname:
        raise SystemExit('Supply the LAN address of your bridge')
    from xml.etree import ElementTree as ET
    target = ROOT/'dist'/room
    target.mkdir(parents=True, exist_ok=True)
    for name in ('app.js','coast.js','tidelands.js','weather.js','index.html','icon.png','config.xml'):
        shutil.copyfile(WEB/name, target/name)
    settings = dict(room=room, base=base.rstrip('/'), key=keys[room])
    (target/'settings.js').write_text('window.screenConfig='+json.dumps(settings)+';')
    ET.register_namespace('', 'http://www.w3.org/ns/widgets')
    ET.register_namespace('tizen', 'http://tizen.org/ns/widgets')
    config = ET.parse(target/'config.xml')
    ET.SubElement(config.getroot(), '{http://www.w3.org/ns/widgets}access', origin=settings['base'])
    config.write(target/'config.xml', encoding='utf-8', xml_declaration=True)
    print('Private unsigned TV source prepared in',target)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--bind', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8787)
    parser.add_argument('--seconds', type=int, default=1800, help='Rotation interval, 0 to disable')
    parser.add_argument('--prepare', choices=ROOMS)
    parser.add_argument('--url')
    parser.add_argument('--ha-wake', action='store_true', help='Only inside HA app network')
    args = parser.parse_args()
    private = ROOT/'.local'
    private.mkdir(mode=0o700, exist_ok=True)
    path = private/'keys.json'
    if not path.exists():
        path.write_text(json.dumps({r: secrets.token_urlsafe(32) for r in (*ROOMS,'control')},indent=2))
        path.chmod(0o600)
    keys = json.loads(path.read_text())
    if args.prepare:
        return build(args.prepare, args.url or '', keys)
    folder = private/'art'
    folder.mkdir(exist_ok=True)
    with ThreadingHTTPServer((args.bind,args.port), Handler) as server:
        server.demo = args.bind=='127.0.0.1'
        server.keys = {r:'demo' for r in keys} if server.demo else keys
        server.library = library(folder)
        server.choices = private/('demo.json' if server.demo else 'choices.json')
        server.screens = load_rooms(server.choices, server.library[0])
        server.lock = threading.Lock()
        if not server.demo:
            server.restore_error = (private/'living-restore.json').exists()
        if args.ha_wake and not server.demo:
            import samsung_wake
            try:
                samsung_wake.start(server, private/'living-wake.json')
                if getattr(server, 'backlight', None):
                    server.restore_error = False
            except (OSError, ValueError, KeyError, TypeError):
                print('Private wake service unavailable. Check pairing configuration.', flush=True)
        server.seconds = max(0,args.seconds)
        print('Browser demo http://127.0.0.1:%s/ (local only)'%args.port if server.demo
              else 'Bridge listening on '+str(server.server_address),flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
