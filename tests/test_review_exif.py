from PIL import Image
from PIL.TiffImagePlugin import IFDRational

from fotosort import review


def test_exif_for_inspector(tmp_path):
    ex = Image.Exif()
    ex[0x0110] = "ILCE-7M3"
    ex[0x8769] = {0x829A: IFDRational(1, 500), 0x829D: IFDRational(56, 10), 0x8827: 200,
                  0x920A: IFDRational(35, 1), 0xA434: "FE 24-70mm F2.8 GM"}
    Image.new("RGB", (64, 48)).save(tmp_path / "DSC1.JPG", exif=ex)
    assert review.exif(tmp_path, "DSC1.JPG") == {"shutter": "1/500 s", "aperture": "f/5,6", "iso": "200",
                                                 "focal": "35 mm", "lens": "FE 24-70mm F2.8 GM", "camera": "ILCE-7M3"}


def test_exif_missing_is_empty(tmp_path):
    Image.new("RGB", (8, 8)).save(tmp_path / "DSC2.JPG")
    assert review.exif(tmp_path, "DSC2.JPG") == {}
