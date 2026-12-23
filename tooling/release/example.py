"""Verify the source of the Flora ZIP or build a deterministic replacement."""
import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument("--build", type=Path, help="write a new archive at this path")
args = parser.parse_args()
source = root / "exemplos/studio-flora"
files = {p.name: p for p in source.iterdir() if p.is_file() and not p.name.startswith(".")}
if args.build:
    with ZipFile(args.build, "x") as target:
        for name, path in sorted(files.items()):
            entry = ZipInfo("studio-flora/" + name)
            entry.external_attr = 0o100644 << 16
            target.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)
else:
    with ZipFile(root / "site/studio-flora.zip") as archive:
        entries = [n for n in archive.namelist() if not n.endswith("/")]
        assert sorted(entries) == sorted("studio-flora/" + name for name in files)
        for name, path in files.items():
            assert archive.read("studio-flora/" + name) == path.read_bytes(), name
print(f"Studio Flora · {len(files)} arquivos")
