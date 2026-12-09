"""Hodnocení z katalogu Lightroom Classic (.lrcat je SQLite) pro trénink osobního modelu.

Katalog se nikdy needituje: zkopíruje se do dočasné složky a otevře jen pro čtení.
Schéma Adobe nedokumentuje; když nesedí, trénink pokračuje jen podle souborů.
"""

from __future__ import annotations

import os
import shutil
import sqlite3
import tempfile
from pathlib import Path

_QUERY = """
SELECT rf.absolutePath || fo.pathFromRoot || f.baseName || '.' || f.extension, i.rating, i.pick
FROM Adobe_images i
JOIN AgLibraryFile f ON i.rootFile = f.id_local
JOIN AgLibraryFolder fo ON f.folder = fo.id_local
JOIN AgLibraryRootFolder rf ON fo.rootFolder = rf.id_local
WHERE i.masterImage IS NULL
"""  # virtuální kopie (masterImage) by přepsaly hodnocení originálu


def key(path: Path | str) -> str:
    return os.path.normcase(os.path.normpath(str(path)))


def read_picks(catalog: Path) -> dict[str, tuple[int, bool]]:
    """{cesta fotky: (hvězdičky, vlajka „vybráno“)} pro všechny fotky v katalogu."""
    with tempfile.TemporaryDirectory() as tmp:
        copy = Path(tmp) / "katalog.lrcat"
        shutil.copyfile(catalog, copy)
        for suffix in ("-wal", "-journal"):  # neuložené změny, když je LR zrovna otevřený
            side = catalog.with_name(catalog.name + suffix)
            if side.exists():
                shutil.copyfile(side, copy.with_name(copy.name + suffix))
        db = sqlite3.connect(copy)
        try:
            rows = db.execute(_QUERY).fetchall()
        finally:
            db.close()
    return {key(p): (int(rating or 0), pick == 1) for p, rating, pick in rows}


def load(catalog: Path | None, rep) -> dict[str, tuple[int, bool]]:
    """Jako read_picks, ale chyba je jen varování (prázdný slovník = řídit se soubory)."""
    if not catalog or not catalog.exists():
        if catalog:
            rep.log(f"Katalog Lightroomu jsem nenašel ({catalog}), 5 ★ beru jen z XMP.", "warn")
        return {}
    try:
        picks = read_picks(catalog)
    except (OSError, sqlite3.Error) as exc:
        rep.log(f"Katalog Lightroomu nejde přečíst ({exc}), 5 ★ beru jen z XMP.", "warn")
        return {}
    best = sum(r >= 5 or f for r, f in picks.values())
    rep.log(f"Katalog Lightroomu: {len(picks)} fotek, z toho {best} s 5 ★ nebo vlajkou.")
    return picks
