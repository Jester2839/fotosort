import io
import json
import subprocess
from pathlib import Path

from fotosort import updater


def git(cwd: Path, *args: str) -> None:
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *args], cwd=cwd, check=True,
                   capture_output=True)


def test_check_and_apply_pull_new_commit(tmp_path, monkeypatch):
    origin, mine, other = tmp_path / "origin.git", tmp_path / "mine", tmp_path / "other"
    git(tmp_path, "init", "-q", "--bare", "-b", "main", str(origin))
    git(tmp_path, "clone", "-q", str(origin), str(other))
    (other / "requirements.txt").write_text("a\n")
    git(other, "add", "."); git(other, "commit", "-qm", "první"); git(other, "push", "-q", "origin", "HEAD:main")
    git(tmp_path, "clone", "-q", str(origin), str(mine))
    monkeypatch.setattr(updater, "REPO", mine)
    assert updater.check()["available"] == 0

    (other / "x.py").write_text("print(1)\n")
    git(other, "add", "."); git(other, "commit", "-qm", "Nová funkce"); git(other, "push", "-q")
    res = updater.check()
    assert res["available"] == 1 and res["changes"] == ["Nová funkce"] and "blocked" not in res

    (mine / "requirements.txt").write_text("rozdělaná změna\n")  # neuložená změna blokuje
    assert "blocked" in updater.check()
    git(mine, "checkout", "--", "requirements.txt")

    assert updater.apply() == {"ok": True}  # requirements se nezměnily → bez pip
    assert (mine / "x.py").exists() and updater.check()["available"] == 0


def test_check_installed_uses_releases(tmp_path, monkeypatch):
    """Bez .git (instalačka) se verze bere z GitHub Releases; cizí tagy (android-v…) se ignorují."""
    monkeypatch.setattr(updater, "REPO", tmp_path)
    monkeypatch.setattr(updater, "__version__", "1.0.0")
    rel = lambda tag, **kw: {"tag_name": tag, "draft": False, "prerelease": False, "body": "", "assets": [], **kw}
    releases = [rel("android-v9.0.0"), rel("v1.0.0"), rel("v0.9.0")]
    monkeypatch.setattr(updater.urllib.request, "urlopen", lambda req, timeout: io.BytesIO(json.dumps(releases).encode()))
    assert updater.check() == {"available": 0}
    releases += [rel("v2.0.0", draft=True), rel("v1.10.0", body="## Co je nového\n- Rychlejší import\n\n* Oprava náhledů by @Jester2839 in https://github.com/x/pull/1\n**Full Changelog**: x")]
    assert updater.check() == {"available": 1, "version": "1.10.0", "changes": ["Rychlejší import", "Oprava náhledů"]}
