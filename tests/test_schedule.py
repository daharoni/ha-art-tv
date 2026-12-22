"""Exercise the actual package expressions without connecting to a household."""
import unittest
from pathlib import Path

try:
    import yaml
    from jinja2 import StrictUndefined
    from jinja2.nativetypes import NativeEnvironment
except ImportError:
    yaml = None


@unittest.skipUnless(yaml, 'Install PyYAML and Jinja2 for Home Assistant template tests')
class Schedule(unittest.TestCase):
    def setUp(self):
        folder = Path(__file__).resolve().parents[1] / 'home-assistant'
        package = yaml.safe_load((folder/'schedule.example.yaml').read_text())
        self.automations = package['automation']
        self.start = package['script']['afterglow_living_open']['sequence']
        self.stop = package['script']['afterglow_living_close']['sequence']
        self.states = {'media_player.living_room_tv': 'on', 'sensor.afterglow_living': 'idle'}
        self.attrs = {'source': 'Smart Hub', 'app_id': 'TV/HDMI'}

    def check(self, step, **variables):
        template = NativeEnvironment(undefined=StrictUndefined).from_string(step['value_template'])
        return template.render(states=self.states.get,
                               is_state=lambda key, value: self.states[key] == value,
                               state_attr=lambda key, attr: self.attrs.get(attr), **variables)

    def test_launch(self):
        self.assertTrue(all(a['initial_state'] is False for a in self.automations))
        launches = [s for s in self.start if s.get('action') == 'media_player.play_media']
        self.assertEqual(len(launches), 1)
        self.assertEqual(launches[0]['data']['media_content_id'], 'HaArtTV001.Afterglow')
        self.assertFalse(self.start[-1]['continue_on_timeout'])
        guard = self.start[self.start.index(launches[0])-1]
        self.assertIs(self.check(guard), True)
        for change in [dict(source='Xbox'), dict(source=None), dict(app_name='Netflix'),
                       dict(input_source='HDMI1'), dict(app_id='another.app')]:
            with self.subTest(change=change):
                self.attrs = dict(source='Smart Hub')
                self.attrs.update(change)
                self.assertIs(self.check(guard), False)
        self.states['sensor.afterglow_living'] = 'unavailable'
        self.assertIs(self.check(self.start[0]), False)

    def test_standby(self):
        guard = self.stop[-2]
        self.assertEqual(guard['value_template'], self.start[-1]['wait_template'])
        self.attrs.update(source='Afterglow', app_name='Afterglow')
        self.assertIs(self.check(guard), False)
        self.states['sensor.afterglow_living'] = 'visible'
        self.assertIs(self.check(guard), True)
        for key, value in [('source', 'Xbox'), ('input_source', 'HDMI2'),
                           ('app_name', 'YouTube'), ('app_id', 'other')]:
            previous = self.attrs.get(key)
            self.attrs[key] = value
            self.assertIs(self.check(guard), False)
            self.attrs[key] = previous
        for status, active in [(200, False), (503, True), (200, True)]:
            response = dict(status=status, content=dict(active=active, report_age_ms=800))
            self.assertIs(self.check(self.stop[-3], bridge=response), status == 200 and active)
        for age in [None, 3000, 9500]:
            response = dict(status=200, content=dict(active=True, report_age_ms=age))
            self.assertIs(self.check(self.stop[-3], bridge=response), False)

    def test_missing_visibility_does_not_authorize_wake(self):
        path = Path(__file__).resolve().parents[1]/'home-assistant'/'afterglow.yaml'
        package = yaml.safe_load(path.read_text().replace('!secret afterglow_auth', 'test'))
        for sensor in package['sensor']:
            for value, expected in [(True, 'visible'), (False, 'idle'), (None, 'unknown')]:
                data = {} if value is None else dict(active=value)
                self.assertEqual(self.check(sensor, value_json=data), expected)

    def dashboard_scripts(self):
        path = Path(__file__).resolve().parents[1]/'home-assistant'/'dashboard.yaml'
        return yaml.safe_load(path.read_text().replace('!secret ', ''))['script']

    def test_room_routing_and_receipts(self):
        scripts = self.dashboard_scripts()
        scripts.pop('afterglow_wake')  # Living-only, tested separately below.
        for name, script in scripts.items():
            steps = script['sequence']
            self.assertEqual(steps[-1]['response_variable'], 'confirmation')
            confirmation = steps[-2]['variables']['confirmation']
            self.assertIs(confirmation['accepted'], True)
            for room in ['family', 'living', 'both', '', '../living']:
                with self.subTest(script=name, room=room):
                    render = lambda expr: self.check({'value_template': expr}, destination=room)
                    self.assertIs(render(steps[1]['if']), room not in ('family','living'))
                    if room not in ('family','living'):
                        continue
                    self.assertEqual(render(confirmation['room']), room)
                    for step in steps:
                        if step.get('action') in ['rest_command.afterglow', 'rest_command.afterglow_status']:
                            self.assertEqual(render(step['data']['room']), room)

    def test_playback_and_postcard_visibility(self):
        scripts = self.dashboard_scripts()
        playback = scripts['afterglow_playback']['sequence']
        post = scripts['afterglow_postcard']['sequence']
        gate = next(s for s in playback if "operation != 'clear'" in s.get('if',''))
        read, check = gate['then']
        self.assertIn(read, post)
        self.assertIn(check, post)
        for active, age, reject in [(False, 0, True), (True, 5000, True),
                                    (True, 4999, False), (True, None, True)]:
            response = dict(status=200, content=dict(active=active, report_age_ms=age))
            self.assertIs(self.check({'value_template': check['if']}, live=response), reject)
        interval = next(s['if'] for s in playback if '86400' in s.get('if',''))
        for seconds in (0, 4, 5, 1800, 86400, 86401):
            self.assertIs(self.check({'value_template': interval}, operation='interval', seconds=seconds),
                          not 5 <= seconds <= 86400)

    def test_wake_requires_two_off_reports_and_panel_readiness(self):
        steps = self.dashboard_scripts()['afterglow_wake']['sequence']
        params = steps[0]['variables']
        self.states.update({key:'off' for key in params.values()})
        self.assertTrue(self.check(steps[1], room='living', **params))
        self.assertFalse(self.check(steps[1], room='family', **params))
        self.assertEqual(steps[5]['action'], 'rest_command.afterglow_panel_wake')
        self.assertFalse(self.check(steps[6], power=dict(status=200, content=dict(reason='busy'))))
        self.assertTrue(self.check(steps[6], power=dict(status=200, content=dict(woken=True))))
        self.assertFalse(steps[7]['continue_on_timeout'])
        self.assertEqual(steps[8]['action'], 'rest_command.afterglow_panel_ready')
        for key in params.values():
            self.states[key] = 'on'
        self.attrs = {}
        launch = steps[12]['then'][0]
        self.assertTrue(self.check(launch, **params))
        for key in params.values():
            self.states[key] = 'off'
            self.assertFalse(self.check(launch, **params))
        gate = steps[11]
        for content in [{}, dict(reason='timeout'), dict(ready=True, visible='false'), dict(ready=False, visible=False)]:
            self.assertFalse(self.check(gate, awake=dict(status=200, content=content)))
        self.assertTrue(self.check(gate, awake=dict(status=200, content=dict(ready=True, visible=False))))
        gate = steps[1]
        for key in params.values():
            for state in ('on','playing','paused','unknown','unavailable'):
                self.states[key] = state
                self.assertFalse(self.check(gate, **params))
            self.states[key] = 'off'

    def test_wake_rechecks_only_readiness(self):
        steps = self.dashboard_scripts()['afterglow_wake']['sequence']
        params = steps[0]['variables']
        self.states.update({key:'off' for key in params.values()})
        retry = steps[9]
        self.assertEqual(retry['then'][1]['wait_template'], steps[7]['wait_template'])
        self.assertFalse(retry['then'][1]['continue_on_timeout'])
        self.assertEqual(retry['then'][2], steps[8])
        self.assertEqual([s['action'] for s in retry['then'] if 'action' in s],
                         ['rest_command.afterglow_panel_ready'])
        def matches(step, content):
            return self.check(dict(value_template=step['if']), awake=dict(status=200, content=content), **params)
        for reason in ('other_app', 'timeout', 'input', 'picture_mode', 'panel_unavailable'):
            self.assertIs(matches(retry, dict(reason=reason)), reason in ('other_app','timeout'))
            self.assertIs(matches(steps[10], dict(reason=reason)), reason in ('other_app','input','picture_mode'))
        self.assertTrue(matches(retry, dict(ready=True, visible=False)))
        self.assertFalse(matches(retry, dict(ready=True, visible=True)))
        self.states.update({key:'on' for key in params.values()})
        self.assertFalse(matches(retry, dict(ready=True, visible=False)))
        self.states['sensor.afterglow_living'] = 'visible'
        self.assertFalse(matches(retry, dict(reason='other_app')))

    def test_resume_never_switches_input(self):
        path = Path(__file__).resolve().parents[1]/'home-assistant'/'resume.yaml'
        remember, resume = yaml.safe_load(path.read_text().replace('!secret ', ''))['automation']
        self.assertEqual(remember['triggers'][0]['from'], 'on')
        self.assertEqual(remember['triggers'][0]['to'], 'off')
        self.assertEqual([step['action'] for a in (remember,resume) for step in a['actions'] if 'action' in step],
                         ['rest_command.afterglow_status','rest_command.afterglow_probe_app','wake_on_lan.send_magic_packet'])
        self.states['input_boolean.afterglow_auto_resume']='off'
        self.assertTrue(self.check({'value_template':resume['actions'][0]['if']}))
        self.assertEqual(resume['conditions'][-1],resume['actions'][-3])
        from datetime import datetime
        from types import SimpleNamespace as Obj
        tv='media_player.living_room_tv'
        remote='remote.living_room_tv'
        self.states.update({tv:'off',remote:'off','zone.home':'1','script.afterglow_wake':'off'})
        data=Obj(last_changed=0)
        gate=NativeEnvironment(undefined=StrictUndefined).from_string(resume['conditions'][-1]['value_template'])
        class States:
            media_player=remote_entities=Obj(living_room_tv=data)
            remote=remote_entities
            __call__=self.states.get
        def eligible(hour=9,seconds=3600):
            return gate.render(states=States(),now=lambda:datetime(2026,1,1,hour),
                is_state=lambda key,val:self.states.get(key)==val,
                trigger=Obj(event=Obj(data=Obj(off_at=0))),
                as_timestamp=lambda x:seconds if isinstance(x,datetime) else x)
        self.assertTrue(eligible())
        self.assertFalse(eligible(seconds=3599))
        self.assertFalse(eligible(8))
        self.assertFalse(eligible(20))
        for key,values in [(tv,['on','unavailable','unknown','playing']), (remote,['on','unknown']),
                           ('zone.home',['0','unavailable']),('sensor.afterglow_living',['visible','unknown']),
                           ('script.afterglow_wake',['on'])]:
            prev=self.states[key]
            for value in values:
                self.states[key]=value
                self.assertFalse(eligible())
            self.states[key]=prev
