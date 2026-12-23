"""Verify the OCI archive and load only the selected platform into a local engine."""
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tarfile

if not __debug__:
    raise RuntimeError('Verification requires assertions')
archive, arch, revision, output = sys.argv[1:]
source = tarfile.open(archive)


def digest(data):
    return 'sha256:' + hashlib.sha256(data).hexdigest()


def blob(ref):
    assert re.fullmatch('sha256:[0-9a-f]{64}', ref['digest'])
    raw = source.extractfile('blobs/' + ref['digest'].replace(':', '/')).read()
    assert digest(raw) == ref['digest'] and len(raw) == ref['size']
    return raw


def add(dest, name, data):
    entry = tarfile.TarInfo(name)
    entry.size = len(data)
    dest.addfile(entry, io.BytesIO(data))


def load():
    # The classic engine needs an uncompressed archive with a manifest.json.
    tag = 'dbmason-native:check-' + secrets.token_hex(16)
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode='w') as dest:
        layers = []
        add(dest, 'config.json', blob(manifest['config']))
        for n, layer in enumerate(unpacked):
            layers.append(str(n) + '/layer.tar')
            add(dest, layers[-1], layer)
        mapping = [{'Config': 'config.json', 'RepoTags': [tag], 'Layers': layers}]
        add(dest, 'manifest.json', json.dumps(mapping).encode())
    subprocess.run(['docker', 'load'], input=buffer.getvalue(), check=True)
    Path(output + '.tag').write_text(tag)
    [observed] = json.loads(subprocess.check_output(['docker', 'image', 'inspect', tag]))
    assert observed['RootFS']['Layers'] == config['rootfs']['diff_ids']
    for key in ['User', 'Cmd', 'Entrypoint', 'Labels', 'Healthcheck', 'Env']:
        assert observed['Config'][key] == config['config'][key]
    Path(output).write_text(observed['Id'])


[index] = json.load(source.extractfile('index.json'))['manifests']
image, proof = json.loads(blob(index))['manifests']
assert image['platform']['os'] == 'linux' and image['platform']['architecture'] == arch
manifest = json.loads(blob(image))
config_id = manifest['config']['digest']
config = json.loads(blob(manifest['config']))
unpacked = [gzip.decompress(blob(ref)) for ref in manifest['layers']]
assert [digest(raw) for raw in unpacked] == config['rootfs']['diff_ids']

def runtime():
    labels = {
        'version': json.loads(Path('package.json').read_text())['version'],
        'title': 'DBMason', 'revision': revision, 'licenses': 'AGPL-3.0-only',
        'source': 'https://github.com/bestmaa/dbmason',
    }
    assert config['os'] == 'linux' and config['architecture'] == arch
    options = config['config']
    assert options['Labels'] == {'org.opencontainers.image.' + k: v for k, v in labels.items()}
    assert options['User'] == '1001:1001' and options['Cmd'] == ['serve']
    assert options['Entrypoint'] == ['/app/dbmason-api']
    assert options['Healthcheck']['Test'] == ['CMD', '/app/dbmason-api', 'health']
    assert {v.split('=')[0] for v in options['Env']} <= {'PATH', 'DBMASON_CONTROL_STORE'}
    assert sum(map(len, unpacked)) < 80 * 1024 * 1024
    files = {}
    for raw in unpacked:
        with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
            for member in tar:
                if member.name == 'app/data':
                    assert (member.uid, member.gid, member.mode) == (1001, 1001, 0o700)
                if member.isdir():
                    continue
                assert member.isfile() and member.name not in files
                assert not member.mode & 0o6000
                files[member.name] = tar.extractfile(member).read()
    assert files['app/dbmason-api'].startswith(b'\x7fELF')
    page = files['app/apps/web/dist/index.html']
    for link in ['/tree/' + revision, '/blob/' + revision + '/LICENSE']:
        assert (labels['source'] + link).encode() in page
    assert files['app/licenses/Cargo.lock'] == Path('apps/api/Cargo.lock').read_bytes()
    assert files['app/licenses/pnpm-lock.yaml'] == Path('apps/web/pnpm-lock.yaml').read_bytes()
    for name in ['LICENSE', 'NOTICE', 'TRADEMARKS.md', 'THIRD_PARTY_NOTICES.md']:
        assert files['app/licenses/' + name] == Path(name).read_bytes()
    inventory = json.loads(files['app/licenses/inventory.json'])
    expected = {'app/dbmason-api', 'etc/ssl/openssl.cnf', 'etc/ssl/certs/ca-certificates.crt',
                'app/apps/web/dist/index.html', 'var/lib/dpkg/status'}
    expected.update(path.lstrip('/') for path in inventory['system']['libraries'])
    assert expected <= files.keys()
    for path in files.keys() - expected:
        assert re.fullmatch(
            r'app/apps/web/dist/assets/(index-[\w-]+\.(css|js)|'
            r'SqlEditor-[\w-]+\.css|SqlEditor\.connector-[\w-]+\.js)|app/licenses/('
            r'LICENSE|NOTICE|TRADEMARKS.md|THIRD_PARTY_NOTICES.md|Cargo.lock|pnpm-lock.yaml|'
            r'inventory.json|sbom.spdx.json|system/[\w.-]+\.txt|web/(packages.json|[\w.-]+\.txt)|'
            r'rust/[\w.+-]+/(LICENSE|LICENCE|NOTICE|COPYING|UNLICENSE|COPYRIGHT)[\w.-]*|'
            r'rust/[\w.+-]+/(Apache-2.0|MIT)\.txt)', path, re.I), path
    web = json.loads(files['app/licenses/web/packages.json'])
    report = json.loads(files['app/licenses/sbom.spdx.json'])
    assert report['spdxVersion'] == 'SPDX-2.3'
    pairs = {(p['name'], p['version']) for p in inventory['rust'] + web}
    pairs.update(inventory['system']['packages'].items())
    assert pairs == {(p['name'], p['versionInfo']) for p in report['packages']}
    assert {'axum', 'tokio', 'sqlx', 'react', 'react-dom', 'zod'} <= {name for name, _ in pairs}
    print('Bundled SPDX packages', len(pairs))
    return pairs


def attest(packages):
    annotations = proof['annotations']
    assert annotations['vnd.docker.reference.digest'] == image['digest']
    assert annotations['vnd.docker.reference.type'] == 'attestation-manifest'
    statements = {}
    for ref in json.loads(blob(proof))['layers']:
        assert ref['mediaType'] == 'application/vnd.in-toto+json'
        statement = json.loads(blob(ref))
        [subject] = statement['subject']
        assert 'sha256:' + subject['digest']['sha256'] == image['digest']
        statements[statement['predicateType']] = statement['predicate']
    sbom = statements['https://spdx.dev/Document']
    assert sbom['spdxVersion'].startswith('SPDX-2.')
    assert packages <= {(p['name'], p.get('versionInfo')) for p in sbom['packages']}
    definition = statements['https://slsa.dev/provenance/v1']['buildDefinition']
    params = definition['externalParameters']
    assert params['configSource']['path'] == 'Dockerfile.native'
    assert params['request']['args']['build-arg:REVISION'] == revision
    assert params['request']['args']['build-arg:VERSION'] == config['config']['Labels']['org.opencontainers.image.version']
    materials = {item['digest']['sha256'] for item in definition['resolvedDependencies']}
    pins = set(re.findall(r'@sha256:([0-9a-f]{64})', Path('Dockerfile.native').read_text()))
    assert len(pins) == 2 and pins <= materials


attest(runtime())
print('Verified linux/' + arch, revision, 'manifest', image['digest'], 'index', index['digest'])
Path(output + '.digest').write_text(image['digest'])
if not Path(output).exists():
    load()
