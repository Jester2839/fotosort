import sqlite3

from fotosort import lrcat, train, xmp
from tests.test_train import jpg


def make_catalog(path, rows):
    """Minimální kopie schématu .lrcat: rows = (složka akce, podsložka, název, přípona, rating, pick)."""
    db = sqlite3.connect(path)
    db.executescript("""
        CREATE TABLE AgLibraryRootFolder (id_local INTEGER PRIMARY KEY, absolutePath TEXT);
        CREATE TABLE AgLibraryFolder (id_local INTEGER PRIMARY KEY, pathFromRoot TEXT, rootFolder INTEGER);
        CREATE TABLE AgLibraryFile (id_local INTEGER PRIMARY KEY, baseName TEXT, extension TEXT, folder INTEGER);
        CREATE TABLE Adobe_images (id_local INTEGER PRIMARY KEY, rootFile INTEGER, rating REAL, pick REAL,
                                   masterImage INTEGER);
    """)
    for i, (root, sub, name, ext, rating, pick) in enumerate(rows, 1):
        db.execute("INSERT INTO AgLibraryRootFolder VALUES (?, ?)", (i, root.as_posix() + "/"))
        db.execute("INSERT INTO AgLibraryFolder VALUES (?, ?, ?)", (i, sub + "/", i))
        db.execute("INSERT INTO AgLibraryFile VALUES (?, ?, ?, ?)", (i, name, ext, i))
        db.execute("INSERT INTO Adobe_images VALUES (?, ?, ?, ?, NULL)", (i, i, rating, pick))
    # virtuální kopie s 5 ★ nesmí přebít originál
    db.execute("INSERT INTO Adobe_images VALUES (99, 1, 5, 0, 1)")
    db.commit()
    db.close()


def test_catalog_overrides_xmp_and_reads_flags(tmp_path):
    ev = tmp_path / "2026" / "260703_test"
    v = ev / "_vyber"
    jpg(v / "DSC00001.JPG")                         # v katalogu 5 ★ (neuložené do XMP)
    jpg(v / "DSC00002.JPG")                         # v katalogu vlajka „vybráno“
    old = jpg(v / "DSC00003.JPG")                   # XMP má 5 ★, v katalogu už jen 2 ★
    xmp.write([old], 5, [])
    stale = jpg(v / "DSC00004.JPG")                 # mimo katalog: platí XMP
    xmp.write([stale], 5, [])
    jpg(v / "DSC00005.JPG")                         # nic
    cat_path = tmp_path / "k.lrcat"
    make_catalog(cat_path, [(ev, "_vyber", "DSC00001", "JPG", 5, 0), (ev, "_vyber", "DSC00002", "JPG", 0, 1),
                            (ev, "_vyber", "DSC00003", "JPG", 2, 0), (ev, "_vyber", "DSC00005", "JPG", None, 0)])

    class Rep:
        def log(self, msg, level="info"):
            self.msg = msg

    rep = Rep()
    catalog = lrcat.load(cat_path, rep)
    assert "4 fotek, z toho 2" in rep.msg
    labels = train.label_event(ev, catalog)
    got = {s.stem: l for s, l in zip(labels.shots, labels.labels)}
    assert got == {"DSC00001": 1, "DSC00002": 1, "DSC00003": 0, "DSC00004": 1, "DSC00005": 0}


def test_missing_or_broken_catalog_is_only_a_warning(tmp_path):
    logs = []

    class Rep:
        def log(self, msg, level="info"):
            logs.append(level)

    assert lrcat.load(tmp_path / "neni.lrcat", Rep()) == {}
    (tmp_path / "rozbity.lrcat").write_bytes(b"neni to sqlite")
    assert lrcat.load(tmp_path / "rozbity.lrcat", Rep()) == {}
    assert lrcat.load(None, Rep()) == {} and logs == ["warn", "warn"]
