"""Promote a verified OCI index without rebuilding layers or changing stable aliases."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile

MEDIA = 'application/vnd.oci.image.index.v1+json'
PRODUCTION = 'ghcr.io/bestmaa/dbmason'


def require(condition):
    if not condition:
        raise ValueError('Release evidence mismatch')


def digest(raw):
    return 'sha256:' + hashlib.sha256(raw).hexdigest()


def checked(value):
    require(re.fullmatch('sha256:[0-9a-f]{64}', value))
    return value


def validate(raw, arch, expected):
    require(arch in ('amd64', 'arm64'))
    index = json.loads(raw)
    require(index['mediaType'] == MEDIA and index['schemaVersion'] == 2)
    image, proof = index['manifests']
    require(image['platform']['os'] == 'linux' and image['platform']['architecture'] == arch)
    require(checked(image['digest']) == checked(expected))
    require(proof['annotations']['vnd.docker.reference.digest'] == expected)
    require(proof['annotations']['vnd.docker.reference.type'] == 'attestation-manifest')
    checked(proof['digest'])
    return [image, proof]


class Registry:
    def __init__(self, repository, work):
        self.repository = repository
        self.work = Path(work).resolve()
        self.local = bool(re.fullmatch(r'127\.0\.0\.1:\d+/dbmason', repository))
        self.flags = ['--plain-http'] if self.local else []
        if not self.local:
            require(repository == PRODUCTION and os.getenv('GITHUB_REPOSITORY') == 'bestmaa/dbmason')
            require(os.getenv('GITHUB_EVENT_NAME') == 'workflow_dispatch')
            require(os.getenv('GITHUB_REF') == 'refs/tags/v' + version())

    def run(self, *args):
        return subprocess.check_output([self.work / 'oras', *args], text=True).strip()

    def fetch(self, sha):
        target = self.work / 'remote.json'
        self.run('manifest', 'fetch', *self.flags, '--output', target,
                 self.repository + '@' + checked(sha))
        raw = target.read_bytes()
        require(digest(raw) == sha)
        return raw

    def upload(self, arch, expected):
        source = self.work / 'native.tar'
        with tarfile.open(source) as archive:
            [ref] = json.load(archive.extractfile('index.json'))['manifests']
            sha = checked(ref['digest'])
            raw = archive.extractfile('blobs/' + sha.replace(':', '/')).read()
        require(digest(raw) == sha)
        validate(raw, arch, expected)
        target = self.repository + '@' + sha
        extra = ['--to-plain-http'] if self.local else []
        self.run('cp', '--from-oci-layout', *extra, str(source) + '@' + sha, target)
        require(self.fetch(sha) == raw)
        return sha

    def combine(self, sources):
        members = []
        for arch, index, expected in sources:
            members.extend(validate(self.fetch(index), arch, expected))
        if not self.local:
            require([entry[0] for entry in sources] == ['amd64', 'arm64'])
        require(len(set(m['digest'] for m in members)) == len(members))
        raw = json.dumps({'schemaVersion': 2, 'mediaType': MEDIA, 'manifests': members},
                         separators=(',', ':')).encode()
        tag = version()
        require(tag not in self.run('repo', 'tags', *self.flags, self.repository).splitlines())
        target = self.repository + ':' + tag
        index = self.work / 'release.json'
        index.write_bytes(raw)
        self.run('manifest', 'push', *self.flags, '--media-type', MEDIA, target, index)
        require(self.run('resolve', *self.flags, target) == digest(raw))
        require(self.fetch(digest(raw)) == raw)
        return digest(raw)


def version():
    value = json.loads(Path('package.json').read_text())['version']
    require(re.fullmatch(r'\d+\.\d+\.\d+-rc\.[1-9]\d*', value))
    return value


if __name__ == '__main__':
    mode, repository, work, *args = sys.argv[1:]
    registry = Registry(repository, work)
    if mode == 'upload':
        print(registry.upload(*args))
    else:
        require(mode == 'combine' and len(args) in (3, 6))
        print(registry.combine([args[i:i+3] for i in range(0, len(args), 3)]))
