import base64
import errno
import fcntl
import json
import os
import pty
import selectors
import signal
import struct
import sys
import termios


def waitstatus_to_exitcode(status):
    if hasattr(os, "waitstatus_to_exitcode"):
        return os.waitstatus_to_exitcode(status)
    if os.WIFEXITED(status):
        return os.WEXITSTATUS(status)
    if os.WIFSIGNALED(status):
        return -os.WTERMSIG(status)
    return 1


def set_winsize(fd, cols, rows):
    size = struct.pack("HHHH", int(rows), int(cols), 0, 0)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, size)


def decode_data(message):
    return base64.b64decode(message.get("data", ""))


def terminate_process(pid):
    try:
        pgid = os.getpgid(pid)
        os.killpg(pgid, signal.SIGHUP)
    except OSError:
        try:
            os.kill(pid, signal.SIGHUP)
        except OSError:
            pass


def drain_pty(master_fd, send):
    while True:
        try:
            data = os.read(master_fd, 65536)
        except BlockingIOError:
            break
        except OSError as err:
            if err.errno == errno.EIO:
                break
            break
        if not data:
            break
        send({"type": "data", "data": base64.b64encode(data).decode("ascii")})


def process_stdin_buffer(stdin_buf, master_fd, pid):
    while True:
        nl = stdin_buf.find(b"\n")
        if nl == -1:
            break
        line = bytes(stdin_buf[:nl]).decode("utf-8", errors="replace").strip()
        del stdin_buf[: nl + 1]
        if not line:
            continue
        message = json.loads(line)
        message_type = message.get("type")
        if message_type == "write":
            os.write(master_fd, decode_data(message))
        elif message_type == "resize":
            set_winsize(master_fd, message.get("cols", 80), message.get("rows", 24))
        elif message_type == "kill":
            terminate_process(pid)


def run(init, send, _read_command=None, initial_buffer=None):
    shell = init["shell"]
    args = init.get("args", [])
    cwd = init["cwd"]
    env = os.environ.copy()
    env.update(init.get("env", {}))

    pid, master_fd = pty.fork()

    if pid == 0:
        os.chdir(cwd)
        os.environ.clear()
        os.environ.update(env)
        os.execvp(shell, [shell] + args)

    stdin_fd = sys.stdin.fileno()
    selector = selectors.DefaultSelector()

    try:
        set_winsize(master_fd, init.get("cols", 80), init.get("rows", 24))
        os.set_blocking(master_fd, False)
        os.set_blocking(stdin_fd, False)

        selector.register(master_fd, selectors.EVENT_READ, "pty")
        selector.register(stdin_fd, selectors.EVENT_READ, "stdin")

        stdin_buf = bytearray(initial_buffer or b"")
        if stdin_buf:
            process_stdin_buffer(stdin_buf, master_fd, pid)

        while True:
            for key, _ in selector.select(timeout=0.05):
                if key.data == "pty":
                    try:
                        data = os.read(master_fd, 65536)
                    except BlockingIOError:
                        continue
                    except OSError:
                        data = b""

                    if not data:
                        exited_pid, status = os.waitpid(pid, 0)
                        exit_code = waitstatus_to_exitcode(status) if exited_pid == pid else 0
                        send({"type": "exit", "exitCode": exit_code})
                        return

                    send({"type": "data", "data": base64.b64encode(data).decode("ascii")})
                    continue

                try:
                    chunk = os.read(stdin_fd, 65536)
                except BlockingIOError:
                    continue

                if not chunk:
                    terminate_process(pid)
                    drain_pty(master_fd, send)
                    send({"type": "exit", "exitCode": 0})
                    return

                stdin_buf.extend(chunk)
                process_stdin_buffer(stdin_buf, master_fd, pid)

            exited_pid, status = os.waitpid(pid, os.WNOHANG)
            if exited_pid == pid:
                drain_pty(master_fd, send)
                send({"type": "exit", "exitCode": waitstatus_to_exitcode(status)})
                return
    finally:
        selector.close()
        try:
            os.close(master_fd)
        except OSError:
            pass
