"""Compare public source archive content with the immutable checkout."""
import hashlib
import re
import subprocess
import sys
import tarfile


def contents(archive, prefix):
    result = {}
    for entry in archive:
        if entry.isdir():
            continue
        if not entry.isfile() or not entry.name.startswith(prefix) or entry.name in result:
            raise ValueError('Unexpected archive member')
        result[entry.name] = hashlib.file_digest(archive.extractfile(entry), 'sha256').digest()
    return result


if __name__ == '__main__':
    sha, path = sys.argv[1:]
    if not re.fullmatch('[a-f0-9]{40}', sha):
        raise ValueError('Invalid revision')
    prefix = 'dbmason-' + sha + '/'
    with tarfile.open(path, 'r:gz') as remote:
        actual = contents(remote, prefix)
    with subprocess.Popen(['git', 'archive', '--prefix=' + prefix, sha],
                          stdout=subprocess.PIPE) as proc:
        with tarfile.open(fileobj=proc.stdout, mode='r|') as local:
            expected = contents(local, prefix)
        if proc.wait() or not expected or expected != actual:
            raise ValueError('Source archive does not match release')
    print('Public archive matches', sha)
