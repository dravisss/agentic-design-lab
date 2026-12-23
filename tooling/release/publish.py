"""Install a complete local artifact set without replacing an earlier edition."""
import fcntl
import os
from pathlib import Path
import sys

temporary, destination = map(Path, sys.argv[1:])
# Keep the inode: another process may already be waiting on this lock.
with (destination / ".adl-release.lock").open("a") as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    files = sorted(temporary.iterdir(), key=lambda source: (source.suffix == ".zip", source.name))
    for source in files:
        target = destination / source.name
        if target.exists() and target.read_bytes() != source.read_bytes():
            raise SystemExit(f"Candidato diferente já existe em {target}. Use outra pasta.")
    created = []
    try:
        for source in files:
            target = destination / source.name
            if not target.exists():
                os.link(source, target)
                created.append(target)
    except BaseException:
        for target in reversed(created):
            target.unlink()
        raise
