"""Construct the runtime from the compiled program and its resolved libraries."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess

root = Path('/runtime')
licenses = root / 'app/licenses'
binary = Path('target/release/dbmason-api')


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def copy(source, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(source, target)


def libraries():
    paths = []
    for line in output('ldd', binary).splitlines():
        if 'linux-vdso' in line:
            continue
        path = Path(line.split('=>')[-1].strip().split()[0])
        if not path.is_absolute() or not re.fullmatch(
            r'(lib(ssl|crypto|gcc_s|m|c)\.so\.\d+|ld-linux-[\w-]+\.so\.\d+)', path.name
        ):
            raise ValueError('Review linked libraries')
        copy(path, root / path.relative_to('/'))
        paths.append(str(path))
    if not paths:
        raise ValueError('Missing runtime loader')
    versions = {}
    for name in ['libc6', 'libgcc-s1', 'libssl3', 'ca-certificates']:
        versions[name] = output('dpkg-query', '-W', '-f=${Version}', name)
        copy(Path('/usr/share/doc') / name / 'copyright', licenses / 'system' / (name + '.txt'))
    for path in ['etc/ssl/certs/ca-certificates.crt', 'etc/ssl/openssl.cnf']:
        copy('/' + path, root / path)
    return {'libraries': sorted(paths), 'packages': versions}


def crates():
    host = output('rustc', '-vV').split('host: ')[1].splitlines()[0]
    graph = json.loads(output('cargo', 'metadata', '--frozen', '--format-version', '1',
                              '--filter-platform', host))
    entries = []
    for package in graph['packages']:
        if package['source'] is None:
            continue
        folder = Path(package['manifest_path']).parent
        files = sorted(f for f in folder.iterdir() if f.is_file() and
                       re.match('license|licence|notice|unlicense|copyright|copying', f.name, re.I))
        if (folder / 'LICENSES').is_dir():
            files.extend(sorted((folder / 'LICENSES').glob('*.txt')))
        if not files or not package['license']:
            raise ValueError('Review license for ' + package['name'])
        for file in files:
            copy(file, licenses / 'rust' / folder.name / file.name)
        entries.append({key: package[key] for key in ['name', 'version', 'license']})
    return entries


copy(binary, root / 'app/dbmason-api')
copy('Cargo.lock', licenses / 'Cargo.lock')
data = root / 'app/data'
data.mkdir(mode=0o700)
os.chown(data, 1001, 1001)
inventory = {'system': libraries(), 'rust': crates()}
(licenses / 'inventory.json').write_text(json.dumps(inventory, sort_keys=True, indent=2))
