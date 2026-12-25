"""Use the same pinned, network-isolated servers as the diagnostics tests."""
import os
import select
import subprocess
import sys
import time
from pathlib import Path

from infrastructure import mysql, postgresql

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tests' / 'diagnostics'))
from servers import Server

ADAPTERS = {'mysql': mysql, 'postgresql': postgresql}
MAX_BYTES = 65536


def receive(pipe, deadline, expected=None):
    data = bytearray()
    while True:
        if not select.select([pipe], [], [], max(0, deadline - time.monotonic()))[0]:
            raise TimeoutError
        chunk = os.read(pipe.fileno(), 4096)
        if not chunk:
            if expected:
                raise PermissionError
            return bytes(data)
        data.extend(chunk)
        if len(data) > MAX_BYTES:
            raise OverflowError
        if expected:
            if not expected.startswith(data):
                raise PermissionError
            if data == expected:
                return


class Fixture(Server):
    def setup(self):
        self.query(ADAPTERS[self.engine].setup(self.password))

    def inspect(self, choice):
        adapter = ADAPTERS[self.engine]
        plan = adapter.READS[choice]
        deadline = time.monotonic() + 7
        command = ['docker', 'exec', '-i', '-e', self.secret, self.name, *adapter.CLIENT]
        with subprocess.Popen(command, env={**os.environ, self.secret: self.password},
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL) as client:
            try:
                client.stdin.write(adapter.GUARD.encode())
                client.stdin.flush()
                receive(client.stdout, deadline, adapter.EXPECTED)
                client.stdin.write(f'{plan}\n{adapter.END}\n'.encode())
                client.stdin.close()
                output = receive(client.stdout, deadline)
                if client.wait(timeout=max(0, deadline - time.monotonic())):
                    raise ValueError
                return output
            finally:
                if client.poll() is None:
                    client.kill()
