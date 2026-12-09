import pytest

from fotosort import cull, review
from fotosort.cli import main

from .test_cull import event  # noqa: F401  (fixture)


def by_name(folder):
    return {p["name"]: p for p in review.photos(folder)["photos"]}


def test_restore_unrestore_and_undo(event, tmp_path, monkeypatch):  # noqa: F811
    monkeypatch.setattr(review, "THUMB_DIR", tmp_path / "thumbs")
    before = sorted(p.name for p in event.iterdir() if p.is_file())
    assert main(["cull", str(event), "-y", "--bez-ai"]) == 0

    p = by_name(event)
    assert p["DSC00100"]["group"] == "neostre" and p["DSC00100"]["note"].startswith("ostrost")
    assert p["DSC00202"]["group"] == "kept"
    assert review.thumb(event, p["DSC00100"]["id"], 200).startswith("data:image/jpeg;base64,")
    assert len(list((tmp_path / "thumbs").rglob("*.jpg"))) == 1

    new_id = review.restore(event, p["DSC00100"]["id"])
    assert new_id == "_vyber/DSC00100.ARW"
    assert (event / "_vyber" / "DSC00100.JPG").exists()
    from fotosort import xmp
    assert xmp.is_ours(event / "_vyber" / "DSC00100.xmp")  # vrácená dostane ★ (sidecar k RAW)
    r = by_name(event)["DSC00100"]
    assert r["group"] == "restored" and r["was"] == "neostre"

    back = review.reject(event, new_id)
    assert back == "_ke_smazani/neostre/DSC00100.ARW"
    assert by_name(event)["DSC00100"]["group"] == "neostre"

    kept = by_name(event)["DSC00202"]  # ponechaná ze série 200–203
    assert kept["series_keeper"] and by_name(event)["DSC00200"]["keeper"] == "DSC00202"
    rid = review.reject(event, kept["id"])
    assert rid == "_ke_smazani/rucne/DSC00202.JPG" and by_name(event)["DSC00202"]["group"] == "rucne"
    assert review.restore(event, rid) == "_vyber/DSC00202.JPG"
    assert by_name(event)["DSC00202"]["group"] == "kept"  # ruční vyřazení vrácené zpět není chyba AI
    review.reject(event, "_vyber/DSC00202.JPG")

    review.restore(event, back)  # vrácená fotka nesmí rozbít vrácení celého třídění
    assert main(["cull", str(event), "--undo"]) == 0
    assert sorted(p.name for p in event.iterdir() if p.is_file()) == before
    assert not (event / "_ke_smazani").exists() and not cull.is_culled(event)


def test_restore_refuses_kept_photo_and_reject_refuses_rejected(event):  # noqa: F811
    assert main(["cull", str(event), "-y", "--bez-ai"]) == 0
    with pytest.raises(ValueError):
        review.restore(event, by_name(event)["DSC00202"]["id"])
    with pytest.raises(ValueError):
        review.reject(event, by_name(event)["DSC00100"]["id"])


def test_thumb_keeps_icc_and_full_returns_original(tmp_path, monkeypatch):
    import base64
    import io

    from PIL import Image, ImageCms
    monkeypatch.setattr(review, "THUMB_DIR", tmp_path / "thumbs")
    icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    Image.new("RGB", (1200, 800), (200, 40, 40)).save(tmp_path / "DSC1.JPG", icc_profile=icc)
    small = review.thumb(tmp_path, "DSC1.JPG", 200)
    img = Image.open(io.BytesIO(base64.b64decode(small.split(",", 1)[1])))
    assert img.info.get("icc_profile") == icc and max(img.size) == 200
    assert base64.b64decode(review.full(tmp_path, "DSC1.JPG").split(",", 1)[1]) == (tmp_path / "DSC1.JPG").read_bytes()


def test_reviewed_flag(event):  # noqa: F811
    assert main(["cull", str(event), "-y", "--bez-ai"]) == 0
    assert review.set_reviewed(event, True) is False  # CLI souhrn neukládá
    (event / "_ke_smazani" / "_fotosort_vysledek.json").write_text("{}", encoding="utf-8")
    assert review.set_reviewed(event, True) and review.photos(event)["reviewed"]


def test_sorted_by_exif_time_and_prewarm(event, tmp_path, monkeypatch):  # noqa: F811
    monkeypatch.setattr(review, "THUMB_DIR", tmp_path / "thumbs")
    assert main(["cull", str(event), "-y", "--bez-ai"]) == 0
    names = [p["name"] for p in review.photos(event)["photos"]]
    assert names.index("DSC00007") < names.index("DSC00100") < names.index("DSC00200")  # 10:07, 10:30, 10:40
    assert (event / "_ke_smazani" / "_casy.json").exists()
    review.prewarm(event)
    assert len(list((tmp_path / "thumbs").rglob("*.jpg"))) == len(names)


def test_covers_spread_over_event(event):  # noqa: F811
    ids = review.covers(event)
    assert len(ids) == 3 and len(set(ids)) == 3
    assert all((event / i).exists() for i in ids)
    assert main(["cull", str(event), "-y", "--bez-ai"]) == 0
    assert all(not i.startswith("_ke_smazani") for i in review.covers(event))  # jen z výběru
