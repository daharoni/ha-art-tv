"""Read-only CU7000 signal recorder. No launch, key, pairing or wake operations."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import ssl
import time


ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / '.local'
APPS = {'art': 'HaArtTV001.Afterglow', 'youtube': '111299001912'}


def read(conn, path, token=None):
    try:
        headers = {'Authorization': 'Bearer ' + token} if token else {}
        conn.request('GET', path, headers=headers)
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError('http_' + str(response.status))
        return json.load(response)
    finally:
        conn.close()


def panel_state(host, auth):
    # Samsung IP Control uses POST for reads too. Pin the previously paired
    # certificate before sending the token. No fallback to pairing or writes.
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    conn = http.client.HTTPSConnection(host, 1516, timeout=1.5, context=context)
    try:
        conn.connect()
        cert = conn.sock.getpeercert(binary_form=True)
        if hashlib.sha256(cert).hexdigest() != auth['fingerprint']:
            raise ValueError('certificate_changed')
        request = dict(jsonrpc='2.0', id=1, method='getTVStates', params={'AccessToken': auth['token']})
        conn.request('POST', '/', json.dumps(request),
                     {'Accept': 'application/json', 'Content-Type': 'application/json'})
        data = json.load(conn.getresponse())['result']
        return dict(source=data.get('inputSource'), picture=data.get('pictureMode'))
    finally:
        conn.close()


def probes(config):
    def tv(path):
        return read(http.client.HTTPConnection(config['tv'], 8001, timeout=1.5), '/api/v2/' + path)

    def app(name):
        data = tv('applications/' + APPS[name])
        return {k: data[k] if type(data.get(k)) is bool else None for k in ('running', 'visible')}

    def bridge():
        data = read(http.client.HTTPConnection(config['bridge'], 8787, timeout=1.5),
                    '/control/living', config['control'])
        return dict(active=data['active'], age_ms=data['report_age_ms'])

    def ha(domain):
        data = read(http.client.HTTPConnection(config['ha'], 8123, timeout=2),
                    '/api/states/' + domain + '.' + config['entity'], config['ha_token'])
        return dict(state=data['state'], source=data.get('attributes', {}).get('source'),
                    updated=data.get('last_updated'))

    return {'art': lambda: app('art'), 'youtube': lambda: app('youtube'),
            'device': lambda: dict(power=tv('')['device'].get('PowerState')),
            'panel': lambda: panel_state(config['tv'], config['panel']),
            'bridge': bridge, 'player': lambda: ha('media_player'), 'remote': lambda: ha('remote')}


def sample(probe):
    begin = time.monotonic()
    try:
        result = probe()
    except Exception as exc:
        reason = str(exc)
        result = dict(error=reason if re.fullmatch(r'http_\d{3}|certificate_changed', reason)
                      else type(exc).__name__)
    return dict(result, ms=round((time.monotonic() - begin)*1000))


def signature(row):
    def get(key, field):
        signal = row[key]
        if 'error' in signal:
            return '?'
        value = signal.get(field)
        if type(value) is bool:
            return 'yes' if value else 'no'
        return '-' if value is None else str(value)

    return tuple(get(key, field) for key, field in [
        ('player','state'), ('remote','state'), ('player','source'), ('device','power'),
        ('panel','source'), ('panel','picture'), ('art','running'), ('art','visible'),
        ('youtube','visible'), ('bridge','active')])


HEADINGS = ('HA TV','Remote','HA source','Power','Input','Mode','Art running',
            'Art visible','YouTube visible','Bridge active')


def spans(rows):
    """Group identical consecutive samples. Break on gaps such as laptop sleep."""
    previous = first = last = None
    count = 0
    ages = []
    for row in rows:
        ts = datetime.fromisoformat(row['at'])
        current = signature(row)
        if previous is not None and (current != previous or not 0 < (ts-last).total_seconds() <= 6):
            yield first, last, count, previous, ages
            count = 0
            ages = []
        age = row['bridge'].get('age_ms')
        if type(age) is int:
            ages.append(age)
        if not count:
            first = ts
        last, previous = ts, current
        count += 1
    if count:
        yield first, last, count, previous, ages


def summary(path):
    print('Local samples ·', path.name)
    print()
    columns = ('First','Last','Samples') + HEADINGS + ('Bridge age (ms)',)
    print('| ' + ' | '.join(columns) + ' |')
    print('|' + '---|' * len(columns))
    with path.open() as log:
        for first, last, count, values, ages in spans(json.loads(line) for line in log if line.endswith('\n')):
            cells = [first.strftime('%H:%M:%S'),last.strftime('%H:%M:%S'),str(count),*values]
            cells.append(f'{min(ages)}–{max(ages)}' if ages else '-')
            print('| ' + ' | '.join(c.replace('|','/').replace('\n',' ') for c in cells) + ' |')
    print()
    print('A question mark means the read failed. A dash means the field was absent.')
    print('These are observations only. Neither silence nor an HDMI label proves what is on screen.')


def record(config, seconds):
    checks = probes(config)
    folder = PRIVATE / 'observations'
    folder.mkdir(mode=0o700, exist_ok=True)
    path = folder / datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ.jsonl')
    end, previous = time.monotonic() + seconds, None
    print(path.name, flush=True)
    print('local time | player remote HA-source power input picture running visible youtube bridge')
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as log, \
            ThreadPoolExecutor(max_workers=len(checks)) as pool:
        while time.monotonic() < end:
            start = time.monotonic()
            ts = datetime.now().astimezone().isoformat(timespec='milliseconds')
            row = dict(zip(checks, pool.map(sample, checks.values())))
            log.write(json.dumps(dict(row, at=ts)) + '\n')
            log.flush()
            current = signature(row)
            if current != previous:
                print(ts[11:19], '|', *current, flush=True)
                previous = current
            time.sleep(max(0, min(end, start+3) - time.monotonic()))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--seconds', type=int, default=900)
    parser.add_argument('--summary', type=Path, help='Summarize a local JSONL capture without network access')
    args = parser.parse_args()
    if args.summary:
        summary(args.summary)
        raise SystemExit
    if not 1 <= args.seconds <= 7200:
        parser.error('Choose 1–7200 seconds')
    local = json.loads((PRIVATE/'observe.json').read_text())
    if not re.fullmatch('[a-z0-9_]+', local['entity']):
        parser.error('Use the shared entity suffix without a domain')
    local['control'] = json.loads((PRIVATE/'keys.json').read_text())['control']
    local['ha_token'] = Path(local['ha_token_file']).expanduser().read_text().strip()
    local['panel'] = json.loads((PRIVATE/'panel.json').read_text())
    try:
        record(local, args.seconds)
    except KeyboardInterrupt:
        pass
