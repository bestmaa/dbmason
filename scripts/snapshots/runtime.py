"""Run pinned, local tools in an explicitly selected, isolated database."""
import json
import re
import subprocess
import threading

from vault import LIMIT, require

IMAGES = {
    "postgresql": "postgres:17-alpine@sha256:742f40ea20b9ff2ff31db5458d127452988a2164df9e17441e191f3b72252193",
    "mysql": "mysql:8.4.10@sha256:c592c15aaf4a1961e15d82eb31ea5987dda862d1c4b1e93424438c0e91dc1f8d",
}


def docker(*args, data=b"", environment=None):
    # Read bounded output while streaming input. Never echo driver diagnostics.
    command = ["docker", "--host=unix:///var/run/docker.sock", *args]
    with subprocess.Popen(command, env=environment, stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        timer = threading.Timer(100, proc.kill)
        timer.start()
        try:
            if data:
                # Input can be a binary dump. Readers produce no bulk output on this path.
                proc.stdin.write(data)
            proc.stdin.close()
            output = proc.stdout.read(LIMIT + 1)
            require(len(output) <= LIMIT and proc.wait() == 0)
            return output
        finally:
            timer.cancel()
            if proc.poll() is None:
                proc.kill()


def inspect(container, engine):
    require(re.fullmatch("[0-9a-f]{64}", container))
    raw = docker("inspect", "--type=container", "--format",
                 '{{json .Config.Image}} {{json .HostConfig.NetworkMode}} {{json .State.Running}}',
                 container).decode().split()
    require([json.loads(value) for value in raw] == [IMAGES[engine], "none", True])


def execute(container, program, *args, data=b""):
    return docker("exec", "-i", container, "timeout", "90", program, *args, data=data)
