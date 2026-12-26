from datetime import date

from fotosort import prefs
from fotosort.naming import event_dirs, event_path, event_year


def test_event_path_flat_and_by_year(tmp_path):
    assert event_path(tmp_path, date(2026, 8, 12), date(2026, 8, 12), "Norsko") == tmp_path / "2026" / "260812_Norsko"
    assert event_path(tmp_path, date(2026, 8, 12), date(2026, 8, 12), "Norsko", by_year=False) == tmp_path / "260812_Norsko"


def test_event_dirs_both_layouts(tmp_path):
    for p in ["2025/251230-260102_Silvestr", "2025/_lr", "260812_Norsko", "2026-09-01_Sumava", "Ostatni", "2026"]:
        (tmp_path / p).mkdir(parents=True)
    found = {p.name: event_year(p) for p in event_dirs(tmp_path)}
    assert found == {"251230-260102_Silvestr": 2025, "260812_Norsko": 2026, "2026-09-01_Sumava": 2026}


def test_prefs_roundtrip(tmp_path, monkeypatch):
    monkeypatch.setattr(prefs, "PATH", tmp_path / "nastaveni.json")
    assert prefs.load() == prefs.DEFAULTS
    prefs.save(root="D:\\Foto", by_year=False, nesmysl=1)
    assert prefs.load() == {"root": "D:\\Foto", "by_year": False, "setup_done": False, "done": [], "lr_catalog": ""}


def test_manual_done(tmp_path, monkeypatch):
    monkeypatch.setattr(prefs, "PATH", tmp_path / "nastaveni.json")
    a, b = str(tmp_path / "2019" / "190501_Praha"), str(tmp_path / "2019" / "190612_Brno")
    done = prefs.set_done([a, b], True)
    assert prefs.is_done(a, done) and prefs.is_done(b, done)
    prefs.set_done([a, b], True)  # znovu označit = beze změny, žádné duplicity
    assert prefs.load()["done"] == [a, b]
    done = prefs.set_done([a], False)
    assert not prefs.is_done(a, done) and prefs.is_done(b, done)
    assert prefs.load()["root"] == ""  # ostatní nastavení zůstane
