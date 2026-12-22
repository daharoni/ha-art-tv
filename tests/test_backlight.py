import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backlight import Backlight, physical
from server import Screen


class TV:
    pin = bytes(32)
    value = 5
    source = 'TV'
    mode = 'Movie'
    power = 'powerOn'
    visible = True

    def __init__(self):
        self.writes = []

    def tv(self, path):
        return dict(visible=self.visible, running=True)

    def rpc(self, method, **fields):
        if method == 'powerControl':
            self.assert_read_only(fields)
            return dict(power=self.power)
        if method == 'getTVStates':
            return dict(pictureMode=self.mode, inputSource=self.source)
        assert method == 'backlightControl'
        if fields:
            self.value = fields['backlight']
            self.writes.append(self.value)
        return dict(backlight=self.value)

    @staticmethod
    def assert_read_only(fields):
        assert not fields


class TestBacklight(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / 'restore.json'
        self.tv = TV()
        self.percent = 75
        self.worker = self.create()

    def create(self, enabled=True):
        return Backlight(self.tv, self.path, lambda: self.percent, enabled)

    def test_levels(self):
        self.assertEqual([physical(5, p) for p in (1, 30, 55, 75, 90, 150)], [1, 2, 3, 4, 5, 5])
        self.assertEqual(physical(0, 50), 0)
        self.worker.step()
        self.assertEqual(self.worker.render(75), 93.8)
        self.worker.step()
        self.percent = 30
        self.worker.step()
        self.assertEqual(self.worker.render(30), 75)
        self.percent = 125
        self.worker.step()
        self.assertEqual(self.worker.render(125), 125)
        self.assertEqual(self.tv.writes, [4, 2, 5])
        self.assertFalse(self.path.exists())

    def test_auto(self):
        screen = Screen()
        with patch('server.daylight', return_value=30) as schedule:
            self.percent = screen.brightness()
            schedule.assert_called_once()
            self.worker.step()
        self.assertEqual(self.tv.value, 2)

    def test_hidden_or_stale(self):
        self.worker.step()
        self.percent = None
        self.worker.step()
        self.assertEqual(self.tv.writes, [4, 5])
        self.assertFalse(self.path.exists())

    def test_samsung_veto(self):
        self.tv.visible = False
        self.worker.step()
        self.assertEqual(self.tv.writes, [])
        self.tv.visible = True
        self.worker.step()
        self.tv.visible = False
        self.worker.step()
        self.assertEqual(self.tv.writes, [4, 5])

    def test_profile_and_power(self):
        self.worker.step()
        self.percent = None
        for source, mode, power in [('TV','Game','powerOn'), ('HDMI3','Movie','powerOn'), ('TV','Movie','powerOff')]:
            self.tv.source, self.tv.mode, self.tv.power = source, mode, power
            self.worker.step()
            self.assertTrue(self.path.exists())
            self.assertEqual(self.tv.value, 4)
        self.tv.power = 'powerOn'
        self.create(enabled=False).step()
        self.assertEqual(self.tv.writes, [4, 5])

    def test_manual_wins(self):
        self.worker.step()
        self.tv.value = 3
        self.worker.step()
        self.percent = 10
        self.worker.step()
        self.percent = None
        self.worker.step()
        self.assertEqual(self.tv.writes, [4])
        self.assertFalse(self.path.exists())

    def test_failed_journal(self):
        with patch.object(self.worker, 'save', side_effect=OSError):
            with self.assertRaises(OSError):
                self.worker.step()
        self.assertEqual(self.tv.writes, [])

    def test_crash_during_adjustment(self):
        for actual in (4, 2, 3):
            self.worker.save(5, 4, 2)
            self.tv.value = actual
            self.create().step()
            self.assertEqual(self.tv.value, 3 if actual == 3 else 5)
            self.assertFalse(self.path.exists())

    def test_wrong_panel(self):
        self.worker.step()
        self.tv.pin = bytes([1])*32
        with self.assertRaises(ValueError):
            self.create()
        self.assertTrue(self.path.exists())

    def test_race_during_manual_check(self):
        self.worker.step()
        self.tv.value = 2
        self.percent = None
        with patch.object(self.worker, 'movie', side_effect=[True, False]):
            self.worker.step()
        self.assertTrue(self.path.exists())
        self.assertEqual(self.tv.writes, [4])
        self.tv.value = 4
        self.worker.step()
        self.assertEqual(self.tv.writes, [4, 5])

    def test_transient_failure_and_easing(self):
        self.worker.step()
        previous = self.worker.trigger()
        self.worker.unavailable()
        self.assertEqual(self.worker.render(75), 93.8)
        self.percent = 74.9
        self.assertEqual(previous, self.worker.trigger())
        self.percent = 55
        self.assertNotEqual(previous, self.worker.trigger())
        self.percent = None
        self.worker.unavailable()
        self.assertEqual(self.worker.snapshot[0], 'pending')
