import json
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
import threading
import unittest
from unittest.mock import patch
from xml.etree import ElementTree
import server


class Bridge(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = TemporaryDirectory()
        root = Path(cls.tmp.name)
        folder = root/'Test'
        folder.mkdir()
        (folder/'01 Art.JPG').write_bytes(b'image')
        (folder/'no.txt').touch()
        (folder/'secret.png').symlink_to(folder/'no.txt')
        http = cls.http = server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        http.library = server.catalog(root)
        http.demo = False
        http.keys = dict(family='family-test',living='living-test',control='control-test')
        http.lock = threading.Lock()
        http.choices = root/'choices.json'
        http.seconds = 0
        threading.Thread(target=http.serve_forever,daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.tmp.cleanup()

    def setUp(self):
        self.http.screens = {room:server.Screen() for room in server.ROOMS}

    def request(self,route,token='control-test',data=None,code=200):
        conn = HTTPConnection(*self.http.server_address, timeout=3)
        conn.request('POST' if data else 'GET', '/'+route, json.dumps(data) if data else None,
                     {'Authorization':'Bearer '+token})
        response = conn.getresponse()
        body = response.read()
        conn.close()
        self.assertEqual(response.status,code)
        return json.loads(body) if response.getheader('Content-Type')=='application/json' else body

    def test_find_and_hang(self):
        book=self.request('control/living',data=dict(action='catalog'))['works']
        self.assertEqual(len(book),4)
        art=next(w for w in book if w['title']=='Art')
        self.assertFalse(art['public'])
        self.assertNotIn('works',self.request('control/living'))
        self.request('tv/living','living-test',dict(action='catalog'),code=400)
        hang=dict(action='hang',item=art['item'])
        self.request('tv/living','living-test',hang,code=400)
        data=self.request('control/living',data=hang)
        self.assertTrue(data['kept'])
        self.assertEqual(data['label'],'Art')
        self.request('control/living',data=dict(action='rate',item=art['item'],value='hide'))
        self.request('control/living',data=hang,code=400)
        self.assertNotEqual(self.request('control/living')['item'],art['item'])

    def test_household_sail(self):
        groups={**self.http.library[0],'Painted hours':['a','b','c','d']}
        s=self.http.screens['family']
        s.command(dict(action='canvas'),groups,True)
        today=server.datetime.date.today().isoformat()
        add=dict(action='sail',date=today,item='d',value=True)
        s.command(add,groups,True)
        s.command(add,groups,True)
        self.assertEqual(s.sails,[today])
        server.save_rooms(self.http.choices,self.http.screens,groups)
        self.assertEqual(server.load_rooms(self.http.choices,groups)['family'].sails,[today])
        s.command(dict(add,value=False),groups,True)
        self.assertEqual(s.sails,[])
        s.command(dict(action='canvas',month='2024-01'),groups,True)
        with self.assertRaises(ValueError):
            s.command(add,groups,True)

    def test_keep_and_rate(self):
        def cmd(**data):
            return self.request('control/living', data=data)
        s=self.http.screens['living']
        item=cmd()['item']
        cmd(action='interval',seconds=90)
        cmd(action='pause')
        cmd(action='keep',item=item,value=True)
        with patch.object(server.time,'monotonic',return_value=s.changed+120):
            self.assertEqual(cmd()['item'],item)
        self.assertFalse(cmd()['paused'])
        cmd(action='rate',item=item,value='love')
        loaded=server.load_rooms(self.http.choices,self.http.library[0])['living']
        self.assertTrue(loaded.kept)
        self.assertEqual(loaded.interval,90)
        self.assertEqual(loaded.ratings,{item:'love'})
        subset={server.BUILTIN:['print:1']}
        partial=server.load_rooms(self.http.choices,subset)
        server.save_rooms(self.http.choices,partial,subset)
        self.assertEqual(server.load_rooms(self.http.choices,self.http.library[0])['living'].ratings,{item:'love'})
        self.assertFalse(self.request('control/family')['loved'])
        self.assertFalse(cmd(action='next')['kept'])
        self.request('control/living',data=dict(action='rate',item=item,value='hide'),code=400)
        self.assertTrue(cmd(action='favorites')['favorites'])
        self.assertFalse(cmd(action='favorites',value=False)['favorites'])
        self.assertEqual(cmd(action='favorites')['item'],item)
        self.assertEqual(cmd(action='next')['item'],item)
        self.assertFalse(cmd(action='rate',item=item,value='hide')['favorites'])
        for _ in range(5):
            self.assertNotEqual(cmd(action='next')['item'],item)
        self.assertFalse(cmd(action='restore',item=item)['preferences'])

    def test_hidden_and_shuffle(self):
        groups=self.http.library[0]
        s=self.http.screens['living']
        s.command(dict(action='shuffle',collections=list(groups)),groups,True)
        key=s.view(groups)['item']
        with patch('server.save_rooms',side_effect=OSError):
            self.request('control/living',data=dict(action='rate',value='hide',item=key),code=503)
        self.assertEqual(s.view(groups)['item'],key)
        self.assertFalse(s.ratings)
        s.command(dict(action='rate',value='hide',item=key),groups,False)
        for step in [1]*12+[-1]*5:
            s.move(groups,step)
            self.assertNotEqual(s.view(groups)['item'],key)

    def test_weather_and_edition(self):
        sky=dict(action='weather',condition='fog',sunrise=401,sunset=1005)
        self.request('tv/living','living-test',sky,code=400)
        self.request('control/living',data=dict(sky,sunset=True),code=400)
        self.request('control/living',data=sky)
        self.assertEqual(self.request('tv/living','living-test')['weather']['condition'],'fog')
        s=self.http.screens['living']
        with patch.object(server.time,'monotonic',return_value=s.sky_until+1):
            self.assertIsNone(self.request('control/living')['weather'])
        groups={**self.http.library[0],'Painted hours':['a','b','c','d']}
        s.command(dict(action='canvas',month='2024-02'),groups,True)
        self.assertTrue(s.kept)
        self.assertEqual(s.edition,'2024-02-29')
        server.save_rooms(self.http.choices,self.http.screens,groups)
        loaded=server.load_rooms(self.http.choices,groups)['living']
        self.assertEqual(loaded.edition,s.edition)
        loaded.command(dict(action='pause'),groups,True)
        loaded.command(dict(action='keep',item='d',value=False),groups,True)
        self.assertFalse(loaded.paused)
        self.assertIsNone(loaded.edition)
        with self.assertRaises(ValueError):
            loaded.command(dict(action='canvas',month='2999-12'),groups,True)

    def test_shuffle(self):
        groups = {'A':['a','b'],'B':['c','d','e'],'C':['z']}
        s = server.Screen()
        s.command(dict(action='shuffle', collections=['A','B']),groups,True)
        def move(action):
            s.command(dict(action=action),groups,False)
            return s.view(groups)['item']
        def current():
            view = s.view(groups)
            self.assertEqual(groups[view['collection']][view['index']], view['item'])
            return view['item']
        first=current()
        self.assertEqual(move('previous'), first)
        order=[first]+[move('next') for _ in range(4)]
        self.assertEqual(set(order),set('abcde'))
        second=move('next')
        self.assertNotEqual(second,order[-1])
        self.assertEqual(move('previous'),order[-1])
        self.assertEqual(move('previous'),order[-2])
        self.assertEqual(move('next'),order[-1])
        self.assertEqual(move('next'),second)
        move('pause')
        with patch.object(server.time,'monotonic',return_value=s.changed+15):
            s.update(groups,10)
        self.assertEqual(current(),second)
        move('resume')
        with patch.object(server.time,'monotonic',return_value=s.changed+15):
            s.update(groups,10)
        self.assertNotEqual(current(),second)
        self.assertEqual(set([second,current()]+[move('next') for _ in range(3)]),set('abcde'))

    def test_shuffle_requests(self):
        names=[server.BUILTIN,'Test']
        cmd=dict(action='shuffle',collections=names)
        for value in [[],names[:1],['Test','Test'],['Test','missing'],['Test',None],None,'Test']:
            self.request('control/living',data=dict(action='shuffle',collections=value),code=400)
        self.request('tv/living','living-test',cmd,400)
        self.assertEqual(self.request('control/living',data=cmd)['shuffle'],names)
        rooms=server.load_rooms(self.http.choices,self.http.library[0])
        self.assertEqual(set(rooms['living'].shuffle.names),set(names))
        self.assertIsNone(rooms['family'].shuffle)
        self.assertIsNone(server.load_rooms(self.http.choices,{server.BUILTIN:['a']})['living'].shuffle)
        with patch.object(server,'save_rooms',side_effect=OSError):
            self.request('control/living',data=dict(action='select',collection='Test'),code=503)
        self.assertEqual(self.request('control/living')['shuffle'],names)
        self.request('tv/living','living-test',dict(action='select',collection='Test'))
        self.assertEqual(self.request('control/living')['shuffle'],[])
        self.assertIsNone(server.load_rooms(self.http.choices,self.http.library[0])['living'].shuffle)

    def test_collections(self):
        self.request('control/living',data=dict(action='select',collection='Test'))
        a = self.request('tv/living','living-test')
        self.assertEqual(a['count'],1)
        self.assertEqual(a['label'],'Art')
        self.assertEqual(self.request('tv/living/'+a['item'],'living-test'),b'image')
        rooms = server.load_rooms(self.http.choices,self.http.library[0])
        self.assertEqual(rooms['living'].collection,'Test')
        self.assertEqual(rooms['family'].collection,server.BUILTIN)

    def test_stationery_and_light(self):
        for key in ['direction','warmth','spread']:
            for value in [0,100,200,201,-1]:
                result=self.request('control/living',data=dict(action='brightness',setting=key,level=value),
                                    code=200 if 0 <= value <= 200 else 400)
                if 0 <= value <= 200:
                    self.assertEqual(result['levels'][key], value)
            self.assertEqual(server.load_rooms(self.http.choices,self.http.library[0])['living'].levels[key],200)
        for paper in ['classic','midnight','airmail']:
            self.request('control/living',data=dict(action='postcard',text='Moonrise',paper=paper))
            self.assertEqual(self.request('tv/living','living-test')['note']['paper'],paper)
        self.request('control/living',data=dict(action='postcard',text='Moonrise',paper='unexpected'),code=400)

    def test_brightness(self):
        from time import strptime
        for clock, level in [('06:59',30),('07:05',45),('07:15',75),('10:15',90),
                             ('18:15',55),('22:15',30),('00:00',30)]:
            self.assertEqual(server.daylight(strptime(clock,'%H:%M')),level)
        cmd = dict(action='brightness',level=45)
        self.request('tv/living','living-test',cmd,400)
        for bad in (True, 0, 151, '40', 23.1, None):
            self.request('control/living',data=dict(cmd,level=bad),code=400)
        before = self.http.screens['living'].changed
        self.request('control/living',data=cmd)
        self.assertEqual(before,self.http.screens['living'].changed)
        self.assertEqual(self.request('tv/living','living-test')['brightness'],45)
        self.assertEqual(self.request('control/family')['light'],'auto')
        rooms = server.load_rooms(self.http.choices,self.http.library[0])
        self.assertEqual(rooms['living'].light,45)
        self.request('control/living',data=dict(cmd,level='auto'))
        self.assertEqual(self.request('control/living')['light'],'auto')

    def test_lighting_presets(self):
        def set_light(setting, level, code=200):
            return self.request('control/living',data=dict(action='brightness',setting=setting,level=level),code=code)
        set_light('evening',27)
        set_light('lamp','on')
        for setting, level in [('lamp',10), ('day','auto'), ('night',0), ('bad',75)]:
            set_light(setting, level, 400)
        rooms = server.load_rooms(self.http.choices,self.http.library[0])
        self.assertEqual(rooms['living'].levels['evening'],27)
        self.assertTrue(rooms['living'].lamp)
        self.assertFalse(rooms['family'].lamp)
        self.assertEqual(rooms['family'].levels['evening'],55)
        with patch('server.save_rooms', side_effect=OSError):
            set_light('evening',55,503)
        self.assertEqual(self.request('control/living')['levels']['evening'],27)
        set_light('texture',0)
        set_light('glow',201,400)
        self.assertEqual(set_light('glow',200)['levels']['glow'],200)
        set_light('glow',75)
        self.assertEqual(set_light('day',150)['levels']['day'],150)
        self.assertEqual(set_light('light',1)['brightness'],1)
        self.assertEqual(set_light('defaults','auto')['levels'],{**server.DEFAULTS,**server.EFFECTS,'texture':0})

    def test_roles(self):
        self.request('control/family','family-test',code=401)
        self.request('tv/family','living-test',code=401)
        self.request('tv/living','living-test',dict(action='postcard',text='hey'),400)
        self.request('control/family',data=dict(action='ack'),code=400)
        self.request('control/living',data=dict(action='select',collection='../'),code=400)
        self.request('tv/family/keys.json','family-test',code=404)
        self.request('','demo',code=404)

    def test_receipt(self):
        post = dict(action='postcard',text='Dinner?')
        old = self.request('control/family',data=post)['pending']
        new = self.request('control/family',data=post)['pending']
        a = self.request('tv/family','family-test',dict(action='ack',id=old))
        self.assertEqual(a['note']['id'],new)
        self.request('tv/family','family-test',dict(action='report',visible=True,showing=new))
        self.request('tv/family','family-test',dict(action='ack',id=new))
        b = self.request('control/family')
        self.assertEqual((b['last_shown'],b['acknowledged'],b['pending']),(new,new,None))
        self.assertFalse(self.request('control/living')['active'])

    def test_timeouts_and_rotation(self):
        s = self.http.screens['family']
        groups = self.http.library[0]
        s.command(dict(action='report',visible=True,showing='art'),groups,False)
        s.command(dict(action='postcard',text='Hi',seconds=2),groups,True)
        with patch('server.time.monotonic',return_value=s.changed+20):
            s.update(groups,15)
            self.assertIsNone(s.note)
            self.assertFalse(s.status()['active'])
            self.assertEqual(s.index,1)

    def test_package(self):
        with patch.object(server,'ROOT',Path(self.tmp.name)):
            server.build('family','http://192.168.1.10:8787',self.http.keys)
            folder = server.ROOT/'dist'/'family'
            settings = (folder/'settings.js').read_text()
            self.assertIn('family-test',settings)
            self.assertNotIn('control-test',settings)
            self.assertNotIn('living-test',settings)
            self.assertEqual(ElementTree.parse(folder/'config.xml').find('{*}access').get('origin'),
                             'http://192.168.1.10:8787')

    def test_failed_selection_preserves_print(self):
        self.request('control/living', data=dict(action='next'))
        with patch('server.save_rooms', side_effect=OSError):
            self.request('control/living', data=dict(action='select', collection='Test'), code=503)
        self.assertEqual(self.request('tv/living', 'living-test')['item'], 'print:1')

    def test_living_frame_must_match_visible_item(self):
        item = self.request('tv/living', 'living-test')['item']
        def frame(minute, visible=True):
            self.request('tv/living', 'living-test', dict(action='report', visible=visible,
                         showing='art', livingItem=item, livingMinute=minute))
            return self.request('control/living')['living_minute']
        self.assertEqual(frame(0), 0)
        for invalid in (-1, True, 1440, None):
            self.assertIsNone(frame(invalid))
        self.assertIsNone(frame(10, False))
        self.assertEqual(frame(1439), 1439)
        self.request('control/living', data=dict(action='next'))
        self.assertIsNone(frame(12))

    def test_late_report_after_clear(self):
        note = self.request('control/living', data=dict(action='postcard', text='Tea?'))['pending']
        self.request('control/living', data=dict(action='clear'))
        self.request('tv/living', 'living-test', dict(action='report', visible=True, showing=note))
        status = self.request('control/living')
        self.assertFalse(status['active'])
        self.assertIsNone(status['last_shown'])

    def test_quick_ok_before_poll(self):
        note = self.request('control/living', data=dict(action='postcard', text='Tea?'))['pending']
        self.request('tv/living', 'living-test', dict(action='ack', id=note))
        status = self.request('control/living')
        self.assertEqual(status['last_shown'], note)
        self.assertEqual(status['acknowledged'], note)
        self.assertFalse(status['active'])

    def test_late_poll_cannot_undo_hide_or_renew_heartbeat(self):
        def report(sequence, visible, client='first'):
            self.request('tv/living', 'living-test', dict(action='report', client=client,
                         sequence=sequence, visible=visible, showing='art'))
        report(2, False)
        report(1, True)
        self.assertFalse(self.request('control/living')['active'])
        report(1, True, 'reloaded')
        self.assertTrue(self.request('control/living')['active'])
        screen = self.http.screens['living']
        with patch('server.time.monotonic', return_value=screen.last_seen + 11):
            report(1, True, 'reloaded')
            status = self.request('control/living')
            self.assertFalse(status['active'])
            self.assertEqual(status['report_age_ms'], 11000)
