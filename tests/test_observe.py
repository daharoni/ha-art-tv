"""No network required. Exercise the recorder against fake Samsung and HA responses."""
import hashlib
import json
import unittest
from io import BytesIO
from unittest.mock import MagicMock, patch

from tools import observe


class Recorder(unittest.TestCase):
    def test_get_only_and_discard_extraneous_fields(self):
        camera = {'title':'private', 'media_title':'private', 'channel':'private'}
        def response(conn, path, token=None):
            if path.startswith('/api/states/'):
                return dict(camera, state='on', attributes=dict(camera,source=None))
            if path == '/control/living':
                return dict(camera, active=True, report_age_ms=87)
            if path == '/api/v2/':
                return dict(camera, device=dict(camera, PowerState='on'))
            return dict(camera, running=True, visible=path.endswith('Afterglow'))

        cfg = dict(tv='tv', bridge='bridge', ha='ha', entity='living', panel={},
                   control='private', ha_token='private')
        with patch.object(observe,'read',side_effect=response) as get, \
             patch.object(observe,'panel_state',return_value=dict(source='HDMI3', picture='Movie')):
            row = {key:observe.sample(probe) for key,probe in observe.probes(cfg).items()}
        self.assertNotIn('private',json.dumps(row))
        self.assertEqual({c.args[1] for c in get.call_args_list}, {
            '/api/states/media_player.living','/api/states/remote.living','/control/living',
            '/api/v2/','/api/v2/applications/HaArtTV001.Afterglow','/api/v2/applications/111299001912'})
        self.assertEqual(observe.signature(row)[4:],('HDMI3','Movie','yes','yes','no','yes'))
        row['art']=observe.sample(lambda: 1/0)
        self.assertEqual(observe.signature(row)[7], '?')
        self.assertNotIn('private', str(observe.sample(lambda: int('private'))))

    def test_http_never_follows_redirects(self):
        conn=MagicMock()
        conn.getresponse.return_value.status=302
        with self.assertRaisesRegex(ValueError,'http_302'):
            observe.read(conn, '/control/living', 'private')
        conn.request.assert_called_once_with('GET','/control/living',headers={'Authorization':'Bearer private'})
        conn.close.assert_called_once()

    @patch('tools.observe.http.client.HTTPSConnection')
    def test_only_pinned_get_tv_states(self, https):
        conn=https.return_value
        conn.sock.getpeercert.return_value=b'cert'
        auth={'token':'private','fingerprint':'mismatch'}
        with self.assertRaisesRegex(ValueError,'certificate_changed'):
            observe.panel_state('tv',auth)
        conn.request.assert_not_called()
        auth['fingerprint']=hashlib.sha256(b'cert').hexdigest()
        conn.getresponse.return_value=BytesIO(b'{"result":{"inputSource":"HDMI2","volume":9}}')
        self.assertEqual(observe.panel_state('tv',auth),dict(source='HDMI2',picture=None))
        args=conn.request.call_args.args
        self.assertEqual(args[:2],('POST','/'))
        self.assertEqual(json.loads(args[2]),dict(method='getTVStates',jsonrpc='2.0',id=1,
                                                params=dict(AccessToken='private')))

    def test_summary_breaks_on_missing_samples_and_state_changes(self):
        def row(second, visible):
            signals={key:{} for key in ['player','remote','device','panel','art','youtube','bridge']}
            signals['at']='2026-01-01T10:00:%02d+00:00'%second
            signals['art']['visible']=visible
            return signals
        rows=[row(0,True),row(3,True),row(6,False),row(18,False),row(21,None)]
        self.assertEqual([(n,values[7]) for _,_,n,values,_ in observe.spans(rows)],
                         [(2,'yes'),(1,'no'),(1,'no'),(1,'-')])
