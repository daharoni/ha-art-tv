"""Small trusted-LAN bridge between TV clients and Home Assistant. Python 3.9+."""
import argparse
import copy
import calendar
import datetime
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
            key = hashlib.sha256(str(path).encode()).hexdigest()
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

    def move(self, step, allowed, less, current):
        # Walk only entries that actually hung. Skipped draws never enter history.
        cursor = self.cursor+step
        while 0 <= cursor < len(self.history):
            pair = self.history[cursor]
            if pair in allowed:
                self.cursor = cursor
                return pair
            cursor += step
        if step < 0 and current in allowed:
            return current
        self.history = self.history[:self.cursor+1]
        fallback = None
        for _ in range(len(self.deck)+len(self.works)):
            if not self.deck:
                self.refill(current)
                self.history = self.history[-len(self.works):]
            pair = self.deck.pop()
            if pair not in allowed:
                continue
            if fallback is None or fallback == current:
                fallback = pair
            if pair not in less or random.randrange(3) == 0:
                fallback = pair
                break
        self.history.append(fallback)
        self.cursor = len(self.history)-1
        return fallback


class Screen:
    def __init__(self):
        self.collection = BUILTIN
        self.index = 0
        self.shuffle = None
        self.paused = False
        self.interval = None
        self.kept = self.favorites = False
        self.ratings = {}
        self.unavailable_ratings = {}
        self.draw_slice = None
        self.edition = None
        self.sails = []
        self.draw_ms = None
        self.sky = None
        self.sky_until = 0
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

    def eligible(self, groups):
        names = groups if self.favorites else self.shuffle.names if self.shuffle else [self.collection]
        return [(name, i) for name in names for i, key in enumerate(groups[name])
                if (self.ratings.get(key) == 'love' if self.favorites else self.ratings.get(key) != 'hide')]

    def move(self, groups, step):
        options = self.eligible(groups)
        if not options:
            raise ValueError('No works available')
        current = self.collection, self.index
        if self.shuffle:
            less = {(n,i) for n,i in options if self.ratings.get(groups[n][i])=='less'}
            self.collection, self.index = self.shuffle.move(step, set(options), less, current)
            return
        if self.favorites:
            start = options.index(current) if current in options else -1
            self.collection, self.index = options[(start+step) % len(options)]
            return
        items = groups[self.collection]
        fallback = None
        for offset in range(1,len(items)+1):
            i = (self.index + offset*step) % len(items)
            rating = self.ratings.get(items[i])
            if rating == 'hide':
                continue
            if fallback is None:
                fallback = i
            if step < 0 or rating != 'less' or random.randrange(3) == 0:
                self.index = i
                return
        self.index = fallback

    def curate(self, data, groups):
        action = data['action']
        key = groups[self.collection][self.index]
        if action == 'favorites':
            if data.get('value') is False:
                self.favorites = False
                return
            self.paused = False
            if not any(v == 'love' for v in self.ratings.values()):
                raise ValueError('No favorites')
            self.favorites, self.shuffle, self.kept = True, None, False
            self.collection, self.index = self.eligible(groups)[0]
            return
        if action == 'restore':
            item = data.get('item')
            if not isinstance(item,str) or item not in self.ratings:
                raise ValueError('Unknown rating')
            if item != key:
                self.ratings.pop(item)
                return
        elif data.get('item') != key:
            raise ValueError('The wall changed')
        if action == 'keep':
            if type(data.get('value')) is not bool:
                raise ValueError('Invalid hold')
            self.kept = data['value']
            if self.kept or self.edition:
                self.paused = False
            return
        choice = 'normal' if action == 'restore' else data.get('value')
        if choice not in ('normal','love','less','hide','more'):
            raise ValueError('Unknown preference')
        if choice == 'normal':
            self.ratings.pop(key, None)
        else:
            self.ratings[key] = choice
        if choice == 'hide' or (self.favorites and choice != 'love'):
            self.kept = False
            if not self.eligible(groups):
                self.favorites, self.shuffle = False, None
                self.collection = next((n for n,items in groups.items()
                                        if any(self.ratings.get(k) != 'hide' for k in items)), None)
                if self.collection is None:
                    raise ValueError('Keep one artwork available')
                self.index = -1
            self.move(groups, 1)
            self.changed = time.monotonic()

    def update(self, groups, seconds):
        now = time.monotonic()
        if self.note and self.note['until'] <= now:
            self.note = None
        if self.collection not in groups:
            self.collection, self.index = BUILTIN, 0
        seconds = self.interval if self.interval is not None else seconds
        if not self.kept and not self.paused and seconds and now - self.changed >= seconds:
            self.move(groups, 1)
            self.changed = now
        self.index %= len(groups[self.collection])

    def command(self, data, groups, control):
        action = data.get('action')
        if action == 'catalog' and control:
            return
        if action == 'hang' and control:
            key = data.get('item')
            if not isinstance(key,str) or self.ratings.get(key)=='hide':
                raise ValueError('Unavailable work')
            for name,items in groups.items():
                if key in items:
                    self.collection, self.index = name,items.index(key)
                    self.kept, self.paused, self.favorites = True,False,False
                    self.shuffle, self.edition = None,None
                    self.changed = time.monotonic()
                    return
            raise ValueError('Unknown artwork')
        if action == 'sail' and control:
            today = datetime.date.today().isoformat()
            if (self.collection!='Painted hours' or self.index!=3 or self.edition or
                    data.get('item')!=groups[self.collection][self.index] or
                    data.get('date')!=today or type(data.get('value')) is not bool):
                raise ValueError('Select the current monthly painting')
            self.sails = sorted(set(self.sails+[today])) if data['value'] else [d for d in self.sails if d!=today]
            return
        if action == 'canvas' and control:
            # Finished editions are deterministic, so no image archive or cron job is needed.
            month = data.get('month')
            edition = None
            if month:
                first = datetime.date.fromisoformat(str(month)+'-01')
                if first.replace(day=1) >= datetime.date.today().replace(day=1) or first.year < 1900:
                    raise ValueError('Choose a completed month')
                edition = first.replace(day=calendar.monthrange(first.year,first.month)[1]).isoformat()
            works = groups.get('Painted hours',[])
            if len(works)<4 or self.ratings.get(works[3]) == 'hide':
                raise ValueError('Canvas unavailable')
            self.collection, self.index = 'Painted hours',3
            self.edition, self.kept, self.paused = edition, True, False
            self.shuffle, self.favorites = None, False
            self.changed = time.monotonic()
            return
        if action == 'weather' and control:
            rise, setting, condition = data.get('sunrise'), data.get('sunset'), data.get('condition')
            if not (type(rise) is int and type(setting) is int and 0 < rise < setting < 1440 and
                    condition in ('sunny','clear-night','cloudy','fog','hail','lightning','lightning-rainy',
                                  'partlycloudy','pouring','rainy','snowy','snowy-rainy','windy','windy-variant','exceptional')):
                raise ValueError('Invalid weather')
            self.sky = dict(condition=condition, sunrise=rise, sunset=setting)
            self.sky_until = time.monotonic()+1800
            return
        if action in ('keep','rate','favorites','restore'):
            self.curate(data, groups)
        elif action == 'select' and data.get('collection') in groups:
            self.collection, self.index = data['collection'], 0
            self.shuffle = None
            self.kept = self.favorites = False
            if self.ratings.get(groups[self.collection][0]) == 'hide':
                self.move(groups, 1)
        elif action == 'shuffle' and control:
            self.favorites = self.kept = False
            self.shuffle = Shuffle(data.get('collections'), groups, (self.collection, self.index))
            self.move(groups, 1)
        elif action in ('next', 'previous'):
            self.kept = False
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
            longest = data.get('drawSlice')
            self.draw_slice = longest if type(longest) is int and 0 <= longest < 60000 else None
            duration = data.get('drawMs')
            self.draw_ms = duration if type(duration) is int and 0 <= duration < 60000 else None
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
        if not self.kept:
            self.edition = None
        if action not in ('rate','restore') or data.get('value')=='hide':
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
        prefs = choices.get('curation', {}).get(name, {})
        screen.sails = [d for d in prefs.get('sails',[]) if isinstance(d,str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',d)]
        keys = {k for items in groups.values() for k in items}
        # Removable folders can temporarily be missing. Do not play their
        # entries or count them in favorites, but retain their settings.
        screen.unavailable_ratings = {k:v for k,v in prefs.get('ratings',{}).items()
                                      if k not in keys and v in ('love','less','hide','more')}
        screen.ratings = {k:v for k,v in prefs.get('ratings',{}).items()
                          if k in keys and v in ('love','less','hide','more')}
        if all(screen.ratings.get(k)=='hide' for k in keys):
            screen.ratings.clear()
        interval = prefs.get('interval')
        if type(interval) is int and 5 <= interval <= 86400:
            screen.interval = interval
        if choices.get(name) in groups:
            screen.collection = choices[name]
        names = choices.get('shuffle', {}).get(name, [])
        if isinstance(names, list):
            available = [n for n in groups if n in names]
            available = [n for n in available if any(screen.ratings.get(k)!='hide' for k in groups[n])]
            if len(available) >= 2:
                screen.command(dict(action='shuffle', collections=available), groups, True)
            elif available:
                screen.collection = available[0]
        if prefs.get('favorites') and 'love' in screen.ratings.values():
            screen.command(dict(action='favorites'),groups,True)
        if not screen.eligible(groups):
            screen.collection = next(n for n in groups if any(screen.ratings.get(k)!='hide' for k in groups[n]))
        options = screen.eligible(groups)
        kept = prefs.get('kept')
        for n,i in options:
            if groups[n][i] == kept:
                screen.collection, screen.index, screen.kept = n,i,True
                if n=='Painted hours' and i==3:
                    screen.edition = prefs.get('edition')
                break
        if (screen.collection,screen.index) not in options:
            screen.collection, screen.index = options[0]
    return rooms


def save_rooms(path, rooms, groups):
    target = path.with_suffix('.tmp')
    saved = {name: s.collection for name, s in rooms.items()}
    saved['curation'] = {name: dict(ratings={**s.unavailable_ratings,**s.ratings}, sails=s.sails, interval=s.interval, edition=s.edition, favorites=s.favorites,
                                    kept=groups[s.collection][s.index] if s.kept else None)
                         for name,s in rooms.items()}
    saved['shuffle'] = {name: s.shuffle.names for name, s in rooms.items() if s.shuffle}
    saved['brightness'] = {name: s.light for name, s in rooms.items()}
    saved['levels'] = {name: s.levels for name, s in rooms.items()}
    saved['lamps'] = {name: s.lamp for name, s in rooms.items()}
    target.write_text(json.dumps(saved))
    target.replace(path)


def work_title(files,key,index):
    if key.startswith('print:'):
        return ('First light','The long afternoon','Home by dusk')[index]
    return re.sub(r'^\d+ +','',files[key].stem)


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
        if self.server.demo and path in ('/', '/index.html', '/app.js', '/coast.js', '/tidelands.js', '/weather.js', '/calendar.js', '/settings.js'):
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
                    action = data.get('action')
                    persist = action in ('sail','hang','canvas','select','shuffle','brightness','interval','keep','rate','favorites','restore') or (
                        screen.kept and action in ('next','previous'))
                    previous = copy.deepcopy(vars(screen)) if persist else None
                    screen.command(data, groups, role=='control')
                    if persist:
                        save_rooms(self.server.choices, self.server.screens, groups)
                except OSError:
                    vars(screen).update(previous)
                    return self.reply({'error':'Settings could not be saved'}, 503)
                except (ValueError, TypeError):
                    if previous is not None:
                        vars(screen).update(previous)
                    return self.reply({'error':'Invalid command or collection'}, 400)
            result = screen.status() if role=='control' else screen.view(groups)
            item = groups[screen.collection][screen.index]
            result.update(item=item, edition=screen.edition, kept=screen.kept, favorites=screen.favorites,
                          rating=screen.ratings.get(item,'normal'), loved='love' in screen.ratings.values(),
                          weather=screen.sky if time.monotonic() < screen.sky_until else None)
            if screen.collection=='Painted hours' and screen.index==3:
                today = datetime.date.today().isoformat()
                month = (screen.edition or today)[:7]
                result.update(today=today, sails=[int(d[-2:]) for d in screen.sails if d[:7]==month])
            if role == 'control':
                result.update(index=screen.index, count=len(groups[screen.collection]))
                catalog = data and data.get('action')=='catalog'
                result['preferences'] = []
                if catalog:
                    result['works'] = []
                for n,items in groups.items():
                    for i,k in enumerate(items):
                        if not catalog and k not in screen.ratings:
                            continue
                        entry=dict(item=k, collection=n, rating=screen.ratings.get(k,'normal'),
                                   title=work_title(files,k,i))
                        if k in screen.ratings:
                            result['preferences'].append(entry)
                        if catalog:
                            public = k.startswith('print:') or files[k].parent.parent==ROOT/'gallery'
                            result['works'].append(dict(entry,index=i,count=len(items),public=public))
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
                result['draw_slice_ms'] = screen.draw_slice if result['living_minute'] is not None else None
                result['draw_ms'] = screen.draw_ms if result['living_minute'] is not None else None
                result['applied'] = screen.applied if result['active'] else None
            result['interval'] = screen.interval if screen.interval is not None else self.server.seconds
            if role=='control' or item in files:
                result['label'] = work_title(files,item,screen.index)
        self.reply(result)

    do_POST = do_GET


def build(room, base, keys):
    if not base.startswith(('http://','https://')) or not urlsplit(base).hostname:
        raise SystemExit('Supply the LAN address of your bridge')
    from xml.etree import ElementTree as ET
    target = ROOT/'dist'/room
    target.mkdir(parents=True, exist_ok=True)
    for name in ('app.js','coast.js','tidelands.js','weather.js','calendar.js','index.html','icon.png','config.xml'):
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
