from datetime import datetime
from pathlib import Path

import pytest
from PIL import Image

from fotosort import cull, train, xmp
from fotosort.analyze import Analysis
from fotosort.media import Shot


def jpg(path: Path, when: str = "2026:07:03 10:00:00", color=(120, 90, 60), size=(64, 48)) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    img = Image.new("RGB", size, color)
    exif = img.getexif()
    exif.get_ifd(0x8769)[0x9003] = when
    img.save(path, "JPEG", exif=exif)
    return path


def test_label_event_export_uzke_and_five_stars(tmp_path):
    ev = tmp_path / "2026" / "260703_test"
    v = ev / "_vyber"
    jpg(v / "260703_100001_DSC00001.JPG", "2026:07:03 10:00:01")      # má export (podle čísla)
    jpg(v / "260703_100002_DSC00002.JPG", "2026:07:03 10:00:02")      # má export (jen podle času)
    jpg(v / "260703_100003_DSC00003.JPG", "2026:07:03 10:00:03")      # nevybraná
    jpg(v / "uzke" / "DSC00004.JPG", "2026:07:03 10:00:04")           # v uzke
    five = jpg(v / "DSC00005.JPG", "2026:07:03 10:00:05")             # 5 ★ v XMP
    xmp.write([five], 5, [])
    jpg(ev / "_upraveno" / "Norsko-DSC00001-Edit.jpg", "2026:07:03 10:00:01")
    jpg(ev / "_upraveno" / "Norsko-12.jpg", "2026:07:03 10:00:02")
    jpg(ev / "_ke_smazani" / "neostre" / "DSC00009.JPG")              # vyřazená = nevybraná
    jpg(ev / "_ke_smazani" / "slabe" / "DSC00010.JPG")                # vyřadila AI: jen trénink
    jpg(ev / "_ke_smazani" / "serie" / "DSC00011.JPG")                # AI vyřadila, ty jsi exportoval
    jpg(ev / "_upraveno" / "Norsko-DSC00011.jpg")
    (ev / "_ke_smazani" / "_fotosort_log.csv").write_text("z,do", encoding="utf-8")

    assert train.event_folders(tmp_path) == [ev]
    labels = train.label_event(ev)
    got = {s.stem[-8:]: (l, k) for s, l, k in zip(labels.shots, labels.labels, labels.evals)}
    assert got == {"DSC00001": (1, True), "DSC00002": (1, True), "DSC00003": (0, True), "DSC00004": (1, True),
                   "DSC00005": (1, True), "DSC00009": (0, True), "DSC00010": (0, False), "DSC00011": (1, True)}
    assert (labels.exports, labels.matched, labels.rejected) == (3, 3, 3) and labels.usable


def test_match_exports_ambiguous_burst_is_skipped():
    t = datetime(2026, 7, 3, 10, 0, 0)
    burst = [Shot(f"DSC0000{i}", [Path(f"DSC0000{i}.JPG")], t) for i in range(3)]
    export = Shot("Export-1", [Path("Export-1.jpg")], t)
    assert train.match_exports(burst, [export]) == (set(), [export])


def test_metrics():
    assert train.auc([3, 2, 1], [1, 0, 0]) == 1.0
    assert train.auc([1, 2, 3], [1, 0, 0]) == 0.0
    assert train.recall_top([5, 4, 3, 2, 1], [0, 1, 0, 0, 1], 0.4) == 0.5


def test_cross_validate_learns_separable_taste():
    torch = pytest.importorskip("torch")
    g = torch.Generator().manual_seed(0)
    taste = torch.randn(768, generator=g)
    X = torch.nn.functional.normalize(torch.randn(1200, 768, generator=g), dim=-1)
    y = (X @ taste > 0).float()
    groups = [i // 200 for i in range(1200)]  # 6 akcí
    for pairwise in (False, True):
        auc, rec, aucs = train.cross_validate(X, y, groups, 1e-4, pairwise=pairwise)
        assert auc > 0.8 and rec > 0.6 and len(aucs) == 6 and min(aucs) > 0.7


def test_assign_ranks_by_personal_score_when_present():
    t = datetime(2026, 7, 3)
    verdicts = [cull.Verdict(Shot(f"DSC{i:05d}", [Path("x.JPG")], t), Analysis()) for i in range(10)]
    # LAION řadí opačně než osobní model; rozhodnout má osobní model
    scores = [cull.Score(6.0 - i / 10, personal=i / 10) for i in range(10)]
    cull.assign(verdicts, scores, use_categories=False)
    good = {v.shot.stem for v in verdicts if v.bucket == "good"}
    assert good == {"DSC00009", "DSC00008", "DSC00007", "DSC00006"}
    assert "tvůj vkus 90%" in next(v.note for v in verdicts if v.shot.stem == "DSC00009")


@pytest.mark.slow
def test_run_end_to_end_random_clip(tmp_path, monkeypatch):
    """Celý `train` nad falešnou knihovnou: červené fotky vybrané, modré ne. CLIP má náhodné váhy."""
    from fotosort import ai, models, pipeline

    monkeypatch.setattr(models, "MODEL_DIR", tmp_path / "models")
    monkeypatch.setattr(train.prefs, "lr_catalog", lambda: None)  # ne skutečný katalog z tohohle počítače
    (tmp_path / "models").mkdir()
    scorer = ai.Scorer(aesthetic_weights=None, categories=None, pretrained=None)
    monkeypatch.setattr(pipeline, "prepare_scorer", lambda rep: (ai, scorer))

    for e in range(4):
        ev = tmp_path / "lib" / "2026" / f"26070{e}_akce"
        for i in range(10):
            red = i < 6
            when = f"2026:07:0{e + 1} 10:00:{i:02d}"
            jpg(ev / "_vyber" / f"DSC{e}{i:04d}.JPG", when, (220, 20, 20) if red else (20, 20, 220), (400, 300))
            if red:
                jpg(ev / "_upraveno" / f"DSC{e}{i:04d}.jpg", when)
        jpg(ev / "_ke_smazani" / "slabe" / f"DSC{e}9999.JPG", f"2026:07:0{e + 1} 11:00:00", (20, 20, 220), (400, 300))

    logs = []

    class Rep:
        def log(self, msg, level="info"):
            logs.append(msg)

        def progress(self, *a):
            pass

    res = train.run(tmp_path / "lib", Rep())
    text = "\n".join(logs)
    assert "spárováno s originálem 24" in text and "AUC" in text
    assert "beru 4 fotek jako nevybrané" in text and res["rejected"] == 4
    assert res["matched"] == 24 and "auc" in res
    assert res["saved"] and [m["id"] for m in train.list_models()] == [res["id"]]
    assert res["active"] == (train.active_id() == res["id"]) == res["better"]
    assert (tmp_path / "models" / "train_embeddings.pt").exists()
    # uložená verze jde načíst do Scoreru, i když není zapnutá
    s2 = ai.Scorer(None, None, pretrained=None, personal_weights=tmp_path / "models" / "osobni" / f"{res['id']}.pt")
    assert s2.personal is not None


def test_model_versions_switch_rename_delete_and_migrate(tmp_path, monkeypatch):
    from fotosort import models

    monkeypatch.setattr(models, "MODEL_DIR", tmp_path)
    (tmp_path / "osobni_vkus.pt").write_bytes(b"x")  # model ze starší verze
    (tmp_path / "osobni_vkus.json").write_text('{"auc": 0.7}', encoding="utf-8")
    assert train.active_id() == "puvodni" and not (tmp_path / "osobni_vkus.pt").exists()
    assert train.model_info()["name"] == "Původní model" and train.model_info()["auc"] == 0.7

    (tmp_path / "osobni" / "20261207_120000.pt").write_bytes(b"x")
    (tmp_path / "osobni" / "20261207_120000.json").write_text('{"date": "2026-12-07T12:00"}', encoding="utf-8")
    assert [m["id"] for m in train.list_models()] == ["20261207_120000", "puvodni"]

    train.set_active("20261207_120000")
    train.rename_model("20261207_120000", "  Hory  ")
    assert train.model_info()["name"] == "Hory"
    with pytest.raises(ValueError):
        train.delete_model("20261207_120000")  # zapnutý
    train.delete_model("puvodni")
    train.set_active(None)
    assert train.model_info() is None and train.active_path() is None
    assert [m["id"] for m in train.list_models()] == ["20261207_120000"]
    with pytest.raises(ValueError):
        train.set_active("../neco")


def test_label_event_custom_criteria(tmp_path):
    ev = tmp_path / "2026" / "260703_test"
    v = ev / "_vyber"
    jpg(v / "DSC00001.JPG", "2026:07:03 10:00:01")                    # má export
    four = jpg(v / "DSC00002.JPG", "2026:07:03 10:00:02")             # 4 ★
    xmp.write([four], 4, [])
    jpg(v / "DSC00003.JPG", "2026:07:03 10:00:03")                    # vrácená při kontrole
    jpg(ev / "_upraveno" / "DSC00001-Edit.jpg", "2026:07:03 10:00:01")
    jpg(ev / "_ke_smazani" / "neostre" / "DSC00009.JPG")
    (ev / "_ke_smazani" / "_vraceno.csv").write_text("stem,duvod,poznamka,kdy\nDSC00003,slabe,,\n", encoding="utf-8")

    crit = train.criteria({"exports": False, "min_rating": 4, "restored": True, "rejected": False})
    lab = train.label_event(ev, None, crit)
    got = {s.stem: l for s, l in zip(lab.shots, lab.labels)}
    assert got == {"DSC00001": 0, "DSC00002": 1, "DSC00003": 1}     # bez _ke_smazani, export nerozhoduje
    assert lab.rejected == 0
    assert train.describe(crit) == "úzké, 4 ★, vlajka, vrácené, bez _ke_smazani"


def test_criteria_validation_and_years(tmp_path):
    with pytest.raises(ValueError):
        train.criteria({"exports": False, "narrow": False, "min_rating": 0, "flag": False})
    with pytest.raises(ValueError):
        train.criteria({"min_rating": 3})                             # 3 ★ píše sám Fotosort
    assert train.criteria(None) == train.DEFAULT_CRITERIA
    assert train.criteria({"years": [2026, 2024]})["years"] == [2024, 2026]
    for y in ("2023", "2024", "2025"):
        (tmp_path / y / f"{y}_akce").mkdir(parents=True)
    (tmp_path / "2022").mkdir()                                       # rok bez akcí
    assert train.library_years(tmp_path) == [2023, 2024, 2025]
    assert [e.parent.name for e in train.event_folders(tmp_path, [2024, 2025])] == ["2024", "2025"]


def test_near_duplicates_drops_burst_siblings_of_picked_only():
    torch = pytest.importorskip("torch")
    a, b = torch.eye(768)[0], torch.eye(768)[1]
    emb = torch.stack([a, a, a, b])  # 0 vybraná, 1 stejná hned po ní, 2 stejná o hodinu později, 3 jiná
    t0 = datetime(2026, 7, 3, 10)
    times = [t0, t0.replace(second=5), t0.replace(hour=11), t0.replace(second=6)]
    assert train.near_duplicates(emb, times, [1, 0, 0, 0]) == [False, True, False, False]
    assert train.near_duplicates(emb, times, [0, 0, 0, 0]) == [False] * 4


def test_event_weights_equal_per_event():
    w = train.event_weights([0, 0, 0, 1])
    assert w.tolist() == pytest.approx([2 / 3, 2 / 3, 2 / 3, 2.0])


def test_personal_features_relative_to_event_and_old_model_loads(tmp_path):
    torch = pytest.importorskip("torch")
    from fotosort import ai

    x = ai.personal_features(torch.ones(3, 768), torch.tensor([4.0, 5.0, 6.0]))
    assert x.shape == (3, 769) and x[:, :768].abs().max() == 0 and x[:, 768].tolist() == [-1, 0, 1]
    old = tmp_path / "old.pt"  # model ze starší verze: jen 768 vstupů
    torch.save({"state": ai.personal_head(768).state_dict()}, old)
    s = ai.Scorer(None, None, pretrained=None, personal_weights=old)
    assert s.personal.in_features == 768
    assert len(s.score_embeddings(torch.nn.functional.normalize(torch.randn(4, 768), dim=-1))) == 4


def test_label_event_nikon_names_and_exports_inside_vyber(tmp_path):
    """Starší akce: Nikon DSC_1234.NEF, exporty v _Vyber/_Upraveno, výběrová kola Vyber1–3."""
    ev = tmp_path / "2025" / "251008_japonsko"
    jpg(ev / "DSC_0001.JPG", "2025:10:08 10:00:01")                    # nevybraná v kořeni
    jpg(ev / "_vyber" / "Vyber1" / "DSC_0002.NEF", "2025:10:08 10:00:02")
    jpg(ev / "_vyber" / "Vyber3" / "DSC_0003.NEF", "2025:10:08 10:00:03")
    jpg(ev / "DSC_0003.JPG", "2025:10:08 10:00:03")                    # kopie z kola výběru
    jpg(ev / "_vyber" / "Vyber1" / "DSC_0003.JPG", "2025:10:08 10:00:03")
    jpg(ev / "_vyber" / "_Upraveno" / "DSC_0003.jpg", "2025:10:08 10:00:03")
    labels = train.label_event(ev)
    got = {s.stem: l for s, l in zip(labels.shots, labels.labels)}
    assert got == {"DSC_0001": 0, "DSC_0002": 0, "DSC_0003": 1}
    assert next(s for s in labels.shots if s.stem == "DSC_0002").files[0].suffix == ".NEF"  # Nikon RAW se čte
    assert (labels.exports, labels.matched) == (1, 1)


def test_token_normalizes_prefixes():
    assert train._token("261203_171728_DSC05307") == train._token("DSC05307") == "DSC05307"
    assert train._token("DSC_5080 kopie") == "DSC5080" and train._token("IMG_1") is None
