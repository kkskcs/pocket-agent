import base64
import os
import queue
import threading

try:
    from winpty import PtyProcess
except ImportError as exc:
    raise RuntimeError(
        "pywinpty is required on Windows. Run .\\setup.ps1 or: python -m pip install pywinpty"
    ) from exc


def decode_data(message):
    return base64.b64decode(message.get("data", "")).decode("utf-8", errors="replace")


def encode_data(data):
    if isinstance(data, str):
        data = data.encode("utf-8", errors="replace")
    return base64.b64encode(data).decode("ascii")


def run(init, send, read_command):
    command = [init["shell"]] + init.get("args", [])
    env = os.environ.copy()
    env.update(init.get("env", {}))
    event_queue = queue.Queue()
    stop_event = threading.Event()

    proc = PtyProcess.spawn(
        command,
        cwd=init["cwd"],
        env=env,
        dimensions=(int(init.get("rows", 24)), int(init.get("cols", 80))),
    )

    def reader():
        while not stop_event.is_set() and proc.isalive():
            try:
                data = proc.read(65536)
            except EOFError:
                break
            except Exception as error:
                event_queue.put(("output", {"type": "error", "message": str(error)}))
                break

            if data:
                event_queue.put(("output", {"type": "data", "data": encode_data(data)}))

        event_queue.put(
            ("output", {"type": "exit", "exitCode": getattr(proc, "exitstatus", None) or 0})
        )

    threading.Thread(target=reader, daemon=True).start()

    def command_reader():
        while not stop_event.is_set():
            cmd = read_command()
            event_queue.put(("cmd", cmd))
            if cmd is None:
                break

    threading.Thread(target=command_reader, daemon=True).start()

    while True:
        kind, payload = event_queue.get()
        if kind == "output":
            send(payload)
            if payload.get("type") == "exit":
                stop_event.set()
                return
            continue

        if payload is None:
            stop_event.set()
            proc.terminate(force=True)
            send({"type": "exit", "exitCode": 0})
            return

        message_type = payload.get("type")
        if message_type == "write":
            data = decode_data(payload)
            for offset in range(0, len(data), 512):
                proc.write(data[offset : offset + 512])
        elif message_type == "resize":
            proc.setwinsize(int(payload.get("rows", 24)), int(payload.get("cols", 80)))
        elif message_type == "kill":
            stop_event.set()
            proc.terminate(force=True)
            send({"type": "exit", "exitCode": 0})
            return
