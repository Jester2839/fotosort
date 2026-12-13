from datetime import datetime, timedelta

import numpy as np
from PIL import Image

from fotosort import similar, xmp
from fotosort.media import Shot

T0 = datetime(2026, 7, 3, 10, 0, 0)

# Zkrácený sidecar, jak ho píše Lightroom Classic (Ctrl+S): cizí, s úpravami a vlastními klíčovými slovy.
LR_XMP = """<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 7.0-c000 1.000000">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:xmp="http://ns.adobe.com/xap/1.0/"
    xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"
    xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:lr="http://ns.adobe.com/lightroom/1.0/"
   xmp:Rating="5"
   crs:Exposure2012="+0.35">
   <crs:ToneCurvePV2012><rdf:Seq><rdf:li>0, 0</rdf:li><rdf:li>255, 255</rdf:li></rdf:Seq></crs:ToneCurvePV2012>
   <dc:subject><rdf:Bag><rdf:li>Norsko</rdf:li><rdf:li>Fotosort</rdf:li><rdf:li>Výběr</rdf:li></rdf:Bag></dc:subject>
   <lr:hierarchicalSubject><rdf:Bag><rdf:li>Norsko</rdf:li><rdf:li>Fotosort|Výběr</rdf:li></rdf:Bag></lr:hierarchicalSubject>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>"""


def jpg(path, xmp_packet: str | None = None):
    Image.new("RGB", (64, 48), (120, 90, 60)).save(path, "JPEG")
    if xmp_packet:
        xmp._jpeg_set(path, xmp_packet.encode(), force=True)
    return path


def test_edit_keywords_keeps_lightroom_xmp(tmp_path):
    raw = tmp_path / "A.ARW"
    raw.write_bytes(b"raw")
    side = tmp_path / "A.xmp"
    side.write_text(LR_XMP, encoding="utf-8")
    add = [("Fotosort", "Podobné", "01"), ("Fotosort", "Navrženo vyřadit")]
    assert xmp.edit_keywords([raw], add, similar._ours) == side
    text = side.read_text(encoding="utf-8")
    for s in ('xmp:Rating="5"', 'crs:Exposure2012="+0.35"', "<rdf:li>255, 255</rdf:li>", "<rdf:li>Norsko</rdf:li>",
              "<rdf:li>Fotosort|Podobné|01</rdf:li>", "<rdf:li>Fotosort|Navrženo vyřadit</rdf:li>", "<rdf:li>01</rdf:li>"):
        assert s in text
    assert "ns0:" not in text and xmp.rating([raw]) == 5 and not xmp.is_ours(side)
    # druhé spuštění: jiná skupina, nechat → staré značky pryč, cizí zůstanou
    xmp.edit_keywords([raw], [("Fotosort", "Podobné", "02")], similar._ours)
    text = side.read_text(encoding="utf-8")
    assert "Podobné|02" in text and "|01" not in text and "Navrženo" not in text and "Norsko" in text
    # úklid: bez našich značek, rodič „Podobné“ z dc:subject taky pryč, „Fotosort“ zůstane (má Výběr)
    side.write_text(text.replace("<rdf:li>Norsko</rdf:li><rdf:li>Fotosort", "<rdf:li>Norsko</rdf:li><rdf:li>Podobné</rdf:li><rdf:li>Fotosort", 1),
                    encoding="utf-8")
    xmp.edit_keywords([raw], [], similar._ours)
    text = side.read_text(encoding="utf-8")
    assert "Podobné" not in text and "<rdf:li>Fotosort</rdf:li>" in text and "Fotosort|Výběr" in text
    before = side.read_bytes()
    xmp.edit_keywords([raw], [], similar._ours)  # nic se nemění → soubor netknutý
    assert side.read_bytes() == before


def test_edit_keywords_in_jpg_with_foreign_xmp(tmp_path):
    j = jpg(tmp_path / "B.JPG", LR_XMP.split("?>", 1)[1].rsplit("<?xpacket", 1)[0])
    mtime = j.stat().st_mtime_ns
    assert xmp.rating([j]) == 5
    assert xmp.edit_keywords([j], [("Fotosort", "Podobné", "03")], similar._ours) == j
    assert j.stat().st_mtime_ns == mtime and xmp.has_text([j], "Fotosort|Podobné|03")
    with Image.open(j) as img:
        img.load()
    assert xmp.edit_keywords([jpg(tmp_path / "C.JPG")], [("Fotosort", "Podobné", "01")], similar._ours) is None  # bez XMP


def test_group_by_similarity_and_time():
    a, b = np.zeros(8), np.zeros(8)
    a[0], b[1] = 1, 1
    def near(v, k, d=0.1):
        w = v + d * np.eye(8)[k]
        return w / np.linalg.norm(w)
    embs = np.stack([near(a, 2), near(a, 3), b, near(a, 4), near(b, 5, 0.5)])  # b a kopie: podobnost 0,89
    times = [T0, T0 + timedelta(seconds=5), T0 + timedelta(minutes=1), T0 + timedelta(minutes=2), T0 + timedelta(hours=3)]
    assert similar.group(embs, times) == [[0, 1, 3]]  # b a jeho kopie jsou 3 h od sebe → penalizace
    times[4] = T0 + timedelta(minutes=3)
    assert similar.group(embs, times) == [[0, 1, 3], [2, 4]]
    assert similar.group(embs[:1], times[:1]) == []


def test_rank_prefers_sharp_open_eyes_then_taste(tmp_path):
    def it(name, sharp, eyes, taste):
        return similar.Item(Shot(name, [tmp_path / f"{name}.JPG"], T0), sharp, eyes, taste, f"vkus {taste}")
    items = [it("A", 300, -1, 0.9), it("B", 100, -1, 0.99), it("C", 290, 0.8, 0.95), it("D", 280, -1, 0.5)]
    out = similar.rank(items)
    assert [x[0].shot.stem for x in out] == ["A", "D", "B", "C"]
    assert [x[1] for x in out] == [True, False, False, False]  # 4 fotky → nechat 1
    assert "méně ostrá" in out[2][2] and "zavřené oči" in out[3][2]
    assert sum(k for _, k, _ in similar.rank(items + [it("E", 300, -1, 0.1)])) == 2


def test_write_tags_groups_and_cleans_others(tmp_path):
    vyber = tmp_path / "_vyber"
    vyber.mkdir()
    for name in ("DSC1", "DSC2", "DSC3"):
        (vyber / f"{name}.ARW").write_bytes(b"raw")
        (vyber / f"{name}.xmp").write_text(LR_XMP, encoding="utf-8")
    (vyber / "DSC4.ARW").write_bytes(b"raw")  # bez XMP: nikdo na ni nesahá
    xmp.edit_keywords([vyber / "DSC3.ARW"], [("Fotosort", "Podobné", "07")], similar._ours)  # stará značka
    r = similar.write(tmp_path, [["_vyber/DSC1.ARW", "01", True], ["_vyber/DSC2.ARW", "01", False],
                                 ["../mimo.ARW", "01", False]])
    assert r == {"written": 2, "cleaned": 1, "failed": []}
    assert "Navrženo vyřadit" in (vyber / "DSC2.xmp").read_text(encoding="utf-8")
    assert "Navrženo" not in (vyber / "DSC1.xmp").read_text(encoding="utf-8")
    assert "Podobné" not in (vyber / "DSC3.xmp").read_text(encoding="utf-8")
    assert not (vyber / "DSC4.xmp").exists()


def test_plan_wiring_with_fake_ai(tmp_path, monkeypatch):
    """plan() bez skutečného CLIPu: embeddingy a skóre podvržené, analýza ostrosti skutečná."""
    import sys
    import types

    from fotosort import cull, pipeline
    from fotosort.analyze import Analysis
    from fotosort.cull import Score

    monkeypatch.setitem(sys.modules, "torch", types.SimpleNamespace(stack=lambda xs: FakeT(np.stack([x.a for x in xs]))))

    class FakeT:
        def __init__(self, a):
            self.a = a

        def numpy(self):
            return self.a

    vyber = tmp_path / "_vyber"
    vyber.mkdir()
    body = LR_XMP.split("?>", 1)[1].rsplit("<?xpacket", 1)[0]
    for i, rating in enumerate([5, 5, 5, 3]):
        jpg(vyber / f"DSC{i}.JPG", body.replace('Rating="5"', f'Rating="{rating}"'))
    vec = {0: [1, 0], 1: [1, 0.05], 2: [0, 1], 3: [1, 0]}
    fake_ai = types.SimpleNamespace(embed_all=lambda shots, sc, cb: [FakeT(np.array(vec[int(s.stem[3:])], float) / np.linalg.norm(vec[int(s.stem[3:])])) for s in shots])
    scorer = types.SimpleNamespace(score_embeddings=lambda e: [Score(5.0 + row[1]) for row in e.a])
    monkeypatch.setattr(pipeline, "prepare_scorer", lambda rep: (fake_ai, scorer))
    monkeypatch.setattr(pipeline, "prepare_eyes", lambda rep: None)
    monkeypatch.setattr(cull, "analyze_all", lambda shots, cb, face_model=None: [Analysis(sharpness=200.0) for _ in shots])

    rep = types.SimpleNamespace(log=lambda *a, **k: None, progress=lambda *a: None)
    r = similar.plan(tmp_path, rep)
    assert r["total"] == 3 and r["groups"] == 1  # DSC3 má jen 3 ★
    assert [(p["id"], p["group"], p["keep"]) for p in r["photos"]] == [("_vyber/DSC1.JPG", "01", True), ("_vyber/DSC0.JPG", "01", False)]
    assert similar.write(tmp_path, [[p["id"], p["group"], p["keep"]] for p in r["photos"]])["written"] == 2
