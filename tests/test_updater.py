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


def test_check_without_git_repo(tmp_path, monkeypatch):
    monkeypatch.setattr(updater, "REPO", tmp_path)
    assert updater.check() == {"available": 0, "reason": "Appka neběží z git repozitáře."}
