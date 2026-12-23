"""Compare two kits and materialize local main/Pages candidates from the verified bytes."""
import argparse
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument("kit", type=Path)
parser.add_argument("--baseline", type=Path)
parser.add_argument("--stage", type=Path, help="new empty destination for main and gh-pages trees")
parser.add_argument("--previous", type=Path, help="compare the immediately preceding local candidate")
args = parser.parse_args()

def inventory(archive):
    result = {}
    roots = set()
    for entry in archive.infolist():
        path = PurePosixPath(entry.filename)
        if path.is_absolute() or ".." in path.parts or "\\" in entry.filename:
            raise ValueError("Caminho inválido no ZIP")
        roots.add(path.parts[0])
        if entry.is_dir():
            continue
        if len(path.parts) < 2 or entry.external_attr >> 28 == 10:
            raise ValueError("Entrada inválida no ZIP")
        name = "/".join(path.parts[1:])
        if name in result:
            raise ValueError("Entrada repetida: " + name)
        result[name] = (entry, sha256(archive.read(entry)).hexdigest(), entry.external_attr >> 16 & 0o777)
    if len(roots) != 1:
        raise ValueError("O kit deve ter uma raiz")
    return result

with ZipFile(args.kit) as kit:
    current = inventory(kit)
    record = json.loads(args.kit.with_suffix(".provenance.json").read_bytes())
    actual = {name: {"sha256": digest, "mode": mode} for name, (_, digest, mode) in current.items()}
    if actual != record["files"] or sha256(args.kit.read_bytes()).hexdigest() != record["zipSha256"]:
        raise ValueError("O kit difere da proveniência")
    report = {"files": len(current), "sha256": record["zipSha256"]}
    for reference, expected, result in [(args.baseline, record["baselineZipSha256"], report),
                                        (args.previous, record.get("previousZipSha256"), {})]:
        if not reference:
            continue
        if reference == args.previous:
            report["previous"] = result
        previous_digest = sha256(reference.read_bytes()).hexdigest()
        if expected and expected != previous_digest:
            raise ValueError("O ZIP de comparação difere da referência registrada")
        with ZipFile(reference) as baseline:
            previous = inventory(baseline)
        result.update(removed=sorted(previous.keys() - current.keys()),
                      added=sorted(current.keys() - previous.keys()),
                      changed=sorted(k for k in current.keys() & previous.keys() if current[k][1:] != previous[k][1:]))
        # Public paths and executable modes are compatibility contracts.
        removed_contracts = [name for name in result["removed"] if "/web-react/dist/editor-assets/" not in name]
        executable_changes = [name for name in previous.keys() & current.keys()
                              if previous[name][2] & 0o111 != current[name][2] & 0o111]
        if removed_contracts or executable_changes:
            raise ValueError(f"Perda de paridade: {removed_contracts}, {executable_changes}")
    if args.stage:
        args.stage.mkdir(exist_ok=False, parents=True)
        for name, (entry, _, mode) in current.items():
            destinations = [args.stage / "main" / name]
            if name.startswith("site/"):
                destinations.append(args.stage / "gh-pages" / name[len("site/"):])
            for target in destinations:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(kit.read(entry))
                target.chmod(mode)
        (args.stage / "gh-pages/.nojekyll").touch()
        (args.stage / "main/.gitignore").write_bytes(
            (Path(__file__).parent / "main.gitignore").read_bytes())
    print(json.dumps(report, indent=2))
