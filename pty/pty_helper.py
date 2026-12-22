#!/usr/bin/env python3
import json
import os
import sys


def configure_streams():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", newline="\n")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", newline="\n")


def send(message):
    sys.stdout.write(json.dumps(message, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def read_message_line(stream):
    line = stream.readline()
    if not line:
        return None
    return json.loads(line.decode("utf-8"))


def read_raw_init_line(fd):
    buf = bytearray()
    while True:
        nl = buf.find(b"\n")
        if nl != -1:
            line = bytes(buf[:nl]).decode("utf-8", errors="replace").strip()
            del buf[: nl + 1]
            if line:
                return json.loads(line), buf
        chunk = os.read(fd, 4096)
        if not chunk:
            return None, buf
        buf.extend(chunk)


def main():
    configure_streams()

    if os.name == "nt":
        init = read_message_line(sys.stdin.buffer)
        if not init or init.get("type") != "init":
            raise RuntimeError("Expected init message")
        from backends.winpty_backend import run

        run(init, send, lambda: read_message_line(sys.stdin.buffer))
    else:
        init, remaining = read_raw_init_line(sys.stdin.fileno())
        if not init or init.get("type") != "init":
            raise RuntimeError("Expected init message")
        from backends.posix_backend import run

        run(init, send, initial_buffer=remaining)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        send({"type": "error", "message": str(error)})
        raise
