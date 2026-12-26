"""Detekce karty NVIDIA: nvidia-smi mimo PATH, chybějící verze CUDA, jen WMI."""

from fotosort import models


def _fake(monkeypatch, outputs: dict, which=None, exists=()):
    models.nvidia.cache_clear()
    monkeypatch.setattr(models.shutil, "which", lambda _n: which)
    monkeypatch.setattr(models.Path, "exists", lambda p: str(p) in exists)
    monkeypatch.setattr(models, "_out", lambda cmd: next((v for k, v in outputs.items() if k in " ".join(cmd)), ""))


def test_smi_outside_path(monkeypatch):
    smi = models.SMI_PATHS[1]
    _fake(monkeypatch, {"--query-gpu": "NVIDIA GeForce RTX 4070, 581.57\n", smi: "| CUDA Version: 13.0 |"}, exists={smi})
    assert models.nvidia() == {"name": "NVIDIA GeForce RTX 4070", "cuda": (13, 0)}


def test_cuda_from_driver_when_missing(monkeypatch):
    _fake(monkeypatch, {"--query-gpu": "NVIDIA GeForce RTX 3060, 572.16\n"}, which="nvidia-smi")
    assert models.nvidia_cuda() == (12, 8)


def test_wmi_fallback(monkeypatch):
    _fake(monkeypatch, {"powershell": "Intel(R) UHD Graphics;31.0.101.4502\nNVIDIA GeForce RTX 4070;32.0.15.8097\n"})
    assert models.nvidia() == {"name": "NVIDIA GeForce RTX 4070", "cuda": (13, 0)}


def test_no_card(monkeypatch):
    _fake(monkeypatch, {"powershell": "Intel(R) UHD Graphics;31.0.101.4502\n"})
    assert models.nvidia() is None
    models.nvidia.cache_clear()
