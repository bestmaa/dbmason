"""Supplement OS detection with the resolved build and browser dependency sets."""
import hashlib
import json
from pathlib import Path
import subprocess

root = Path('/runtime')
folder = root / 'app/licenses'
inventory = json.loads((folder / 'inventory.json').read_text())
web = json.loads((folder / 'web/packages.json').read_text())
versions = inventory['system']['packages']
status = root / 'var/lib/dpkg/status'
status.parent.mkdir(parents=True)
status.write_bytes(subprocess.check_output(['dpkg-query', '-s', *sorted(versions)]))
packages = []
relationships = []


def include(name, version, license_id='NOASSERTION'):
    ref = 'SPDXRef-Package-' + str(len(packages))
    packages.append({
        'SPDXID': ref, 'name': name, 'versionInfo': version, 'downloadLocation': 'NOASSERTION',
        'filesAnalyzed': False, 'licenseDeclared': license_id, 'licenseConcluded': 'NOASSERTION',
        'copyrightText': 'NOASSERTION',
    })
    relationships.append({'spdxElementId': 'SPDXRef-DOCUMENT', 'relationshipType': 'DESCRIBES',
                          'relatedSpdxElement': ref})


for item in inventory['rust'] + web:
    include(item['name'], item['version'], item['license'].replace('/', ' OR '))
for package, version in versions.items():
    include(package, version)
identity = hashlib.sha256(json.dumps(packages, sort_keys=True).encode()).hexdigest()
report = {
    'spdxVersion': 'SPDX-2.3', 'SPDXID': 'SPDXRef-DOCUMENT', 'dataLicense': 'CC0-1.0',
    'name': 'DBMason runtime dependencies and build crates',
    'documentNamespace': 'https://github.com/bestmaa/dbmason/spdx/' + identity,
    'creationInfo': {'created': '1970-01-01T00:00:00Z', 'creators': ['Organization: DBMason']},
    'packages': packages, 'relationships': relationships,
}
(folder / 'sbom.spdx.json').write_text(json.dumps(report, sort_keys=True, indent=2))
