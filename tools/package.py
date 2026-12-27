"""Package the built site with index.html at the root, then verify every entry."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
site = root / "reader"
dest = root / "数学分析教程·自学读本.zip"
entries = {}
for path in sorted(site.rglob("*")):
    name = path.relative_to(site)
    if not path.is_file() or path.suffix == ".zip" or any(p.startswith(".") for p in name.parts):
        continue
    if path.is_symlink() or not path.resolve().is_relative_to(site.resolve()):
        raise ValueError(name)
    entries[name.as_posix()] = path

required = {"index.html", "catalog.js", "reader.js", "search-data.js", "vendor/vue.js",
            "vendor/katex.js", "vendor/KaTeX-fonts-LICENSE.txt", "vendor/AnalysisReaderSC.woff2"}
assert required <= entries.keys() and len(list((site / "units").glob("*.js"))) == 159

# Fixed metadata avoids regenerating the archive just because file dates changed.
with ZipFile(dest, "w") as archive:
    for name, path in entries.items():
        entry = ZipInfo(name)
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(dest) as archive:
    assert set(archive.namelist()) == entries.keys()
    for name, path in entries.items():
        assert archive.read(name) == path.read_bytes(), name
print(f"{len(entries)} files verified, {dest.stat().st_size} bytes")
