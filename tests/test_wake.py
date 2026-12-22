import hashlib
import unittest
from unittest.mock import Mock, patch, call

from samsung_wake import Panel


class Wake(unittest.TestCase):
    def setUp(self):
        self.panel = Panel(dict(host='192.0.2.1', token='fake', fingerprint=hashlib.sha256(b'tv').hexdigest()),
                           Mock(return_value=False))
        self.panel.tv = Mock(return_value={'device': {'PowerState': 'standby'}})

    @patch('samsung_wake.http.client.HTTPSConnection')
    def test_pin_before_token(self, https):
        conn = https.return_value
        conn.sock.getpeercert.return_value = b'other'
        with self.assertRaises(ValueError):
            self.panel.check(True)
        conn.request.assert_not_called()
        conn.sock.getpeercert.return_value = b'tv'
        conn.getresponse.return_value.status = 200
        conn.getresponse.return_value.read.return_value = b'{"id":"1","result":{"power":"powerOn"}}'
        self.assertEqual(self.panel.check(False), dict(power='powerOn'))
        self.assertNotIn('powerOn', conn.request.call_args.args[2])

    def test_guards(self):
        for power, state, active in [('powerOn', 'standby', False), ('unknown', 'standby', False),
                                     ('powerOff', 'on', False), ('powerOff', 'standby', True)]:
            self.panel.rpc = Mock(return_value=dict(power=power))
            self.panel.tv.return_value['device']['PowerState'] = state
            self.panel.active.return_value = active
            self.assertNotIn('ready', self.panel.check(True))
            self.panel.rpc.assert_called_once_with('powerControl')
        with self.panel.lock:
            self.assertEqual(self.panel.check(True)['reason'], 'busy')

    @patch('samsung_wake.time.sleep')
    def test_boot(self, sleep):
        self.panel.rpc = Mock(side_effect=[dict(power='powerOff'), dict(power='powerOn'),
                                           dict(inputSource='TV', pictureMode='Movie'), dict(power='powerOff')])
        self.panel.tv.side_effect = [self.panel.tv.return_value, TimeoutError(),
                                     dict(device=dict(PowerState='on')), dict(visible=False), dict(visible=False)]
        self.assertEqual(self.panel.check(True), dict(woken=True))
        self.assertEqual(self.panel.ready(), dict(ready=True, visible=False))
        self.assertNotIn('ready', self.panel.check(True))
        self.assertEqual(self.panel.rpc.call_args_list, [call('powerControl'), call('powerControl', power='powerOn'),
                                                        call('getTVStates'), call('powerControl')])

    def test_boot_vetoes(self):
        self.panel.rpc = Mock(return_value=dict(inputSource='TV', pictureMode='Game'))
        for art, youtube in [(False, True), (False, False), (True, False)]:
            self.panel.tv.side_effect = [dict(device=dict(PowerState='on')), dict(visible=art), dict(visible=youtube)]
            self.assertEqual(self.panel.ready().get('visible'), True if art else None)

    @patch('samsung_wake.time.sleep')
    @patch('samsung_wake.time.monotonic', side_effect=[0, 1, 12, 13])
    def test_slow_boot(self, clock, sleep):
        self.panel.tv.side_effect = [TimeoutError(), dict(device=dict(PowerState='on')),
                                     dict(visible=False), dict(visible=False)]
        self.panel.rpc = Mock(return_value=dict(inputSource='TV', pictureMode='Movie'))
        self.assertEqual(self.panel.ready(), dict(ready=True, visible=False))

    def test_hdmi_veto(self):
        self.panel.tv.side_effect = [dict(device=dict(PowerState='on')), dict(visible=False), dict(visible=False)]
        self.panel.rpc = Mock(return_value=dict(inputSource='HDMI3', pictureMode='Movie'))
        self.assertEqual(self.panel.ready(), dict(reason='input'))
