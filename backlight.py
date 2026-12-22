"""Living-room CU7000 backlight ownership. Only the worker performs TV I/O."""
import http.client
import json
import math
import os
import threading
import time

APP = 'applications/HaArtTV001.Afterglow'


def physical(original, percent):
    # Round up so the remaining adjustment only needs to darken the image.
    return min(original, math.ceil(original * percent / 100))


def valid(value):
    return type(value) is int and 0 <= value <= 50


class Backlight:
    def __init__(self, panel, path, target, enabled):
        self.panel, self.path, self.target, self.enabled = panel, path, target, enabled
        self.pin = panel.pin.hex()
        self.record = None
        if path.exists():
            data = json.loads(path.read_text())
            if (data['pin'] != self.pin or not valid(data['original']) or
                    not valid(data['last']) or not valid(data['pending']) or
                    not 1 <= min(data['last'], data['pending']) <= max(data['last'], data['pending']) <= data['original']):
                raise ValueError('Invalid restore record')
            self.record = data
        self.recover = bool(self.record)
        self.override = False
        self.snapshot = ('pending' if self.record else 'idle', None, None)

    def save(self, original, last, pending):
        data = dict(pin=self.pin, original=original, last=last, pending=pending)
        tmp = self.path.with_suffix('.tmp')
        with tmp.open('w') as out:
            json.dump(data, out)
            out.flush()
            os.fsync(out.fileno())
        tmp.replace(self.path)
        self.record = data
        directory = os.open(self.path.parent, os.O_RDONLY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)

    def finish(self, state):
        self.snapshot = (state, None, None)
        self.path.unlink(missing_ok=True)
        self.record = None
        self.recover = False

    def render(self, brightness):
        state, original, current = self.snapshot
        if state == 'tracking' and current:
            return round(min(max(100, brightness), brightness * original / current), 1)
        return brightness

    def read(self):
        level = self.panel.rpc('backlightControl')['backlight']
        if isinstance(level, str) and level.isdigit():
            level = int(level)
        if not valid(level):
            raise ValueError('Invalid backlight')
        return level

    def movie(self):
        state = self.panel.rpc('getTVStates')
        return state.get('inputSource') == 'TV' and state.get('pictureMode') == 'Movie'

    def visible(self):
        app = self.panel.tv(APP)
        return app.get('visible') is True and app.get('running') is True

    def step(self):
        percent = self.target()
        if percent is None:
            self.override = False
        restore = self.recover or not self.enabled or percent is None or percent >= 100
        if not self.record and (restore or self.override):
            self.snapshot = ('manual' if self.override else 'idle', None, None)
            return
        if self.panel.rpc('powerControl')['power'] != 'powerOn' or not self.movie():
            # A different picture profile can have the same numeric setting.
            # Never write our Movie baseline into Game, HDMI or standby.
            self.unavailable()
            return
        if not restore and not self.visible():
            restore = True
        actual = self.read()
        original = actual
        if self.record:
            original = self.record['original']
            if actual not in (self.record['last'], self.record['pending']):
                # A profile switch can race the first read. Keep the journal
                # until a second sample agrees in the original profile.
                if not self.movie() or self.read() != actual or not self.movie():
                    self.unavailable()
                    return
                self.override = True
                self.finish('manual')
                return
        desired = original if restore else physical(original, percent)
        if desired != actual:
            if not restore and (self.target() != percent or not self.visible()):
                return
            if self.read() != actual or not self.movie():
                self.unavailable()
                return
            if not restore and self.target() != percent:
                return
            # An interrupted RPC can leave either value on the panel.
            self.save(original, actual, desired)
            self.recover = True
            self.panel.rpc('backlightControl', backlight=desired)
            if self.read() != desired:
                raise ValueError('Unconfirmed backlight')
        if desired == original:
            if self.record:
                self.finish('idle')
            else:
                self.snapshot = ('software', None, None)
        else:
            if self.record['last'] != desired or self.record['pending'] != desired:
                self.save(original, desired, desired)
            self.recover = False
            self.snapshot = ('tracking', original, desired)

    def unavailable(self):
        # A dropped read doesn't undo a verified adjustment on the TV.
        if self.record and self.record['last'] == self.record['pending'] and self.target() is not None:
            if self.snapshot[0] == 'tracking':
                return
        self.snapshot = ('pending' if self.record else 'software', None, None)

    def trigger(self):
        percent = self.target()
        if percent is not None and self.record:
            return physical(self.record['original'], percent)
        return percent

    def run(self):
        previous, due, failures = None, 0, 0
        while True:
            target = self.trigger()
            if target != previous or time.monotonic() >= due:
                previous = target
                try:
                    with self.panel.lock:
                        self.step()
                    delay = 10
                except (OSError, http.client.HTTPException, ValueError, TypeError, AttributeError, KeyError):
                    self.unavailable()
                    delay = 5 if self.record else 15
                # Smart Hub can report a transient profile while switching
                # apps. Catch Movie promptly, then back off during standby.
                if self.snapshot[0] == 'pending':
                    failures += 1
                    delay = 1 if failures <= 10 else 20
                else:
                    failures = 0
                due = time.monotonic() + delay
            time.sleep(0.5)


def start(bridge, panel, directory):
    path = directory / 'living-restore.json'
    enabled = (directory / 'cu7000-backlight.enabled').is_file()
    if not enabled and not path.exists():
        return

    def target():
        with bridge.lock:
            screen = bridge.screens['living']
            status = screen.status()
            if status['active'] and status['report_age_ms'] < 5000:
                return screen.brightness()
            return None

    bridge.backlight = Backlight(panel, path, target, enabled)
    threading.Thread(target=bridge.backlight.run, daemon=True).start()
