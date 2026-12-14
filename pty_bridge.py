#!/usr/bin/env python3
import fcntl
import os
import pty
import select
import signal
import struct
import sys
import termios


def set_winsize(fd: int, rows: int, cols: int) -> None:
    rows = max(1, min(rows, 500))
    cols = max(1, min(cols, 500))
    winsize = struct.pack("HHHH", rows, cols, 0, 0)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, winsize)


def main() -> int:
    if len(sys.argv) < 2:
        sys.stderr.write("Usage: pty_bridge.py <command> [args...]\n")
        return 2

    cmd = sys.argv[1:]
    cols = int(os.environ.get("PTY_COLS", "120"))
    rows = int(os.environ.get("PTY_ROWS", "36"))

    pid, master_fd = pty.fork()
    if pid == 0:
        os.environ.setdefault("TERM", "xterm-256color")
        os.environ.setdefault("COLORTERM", "truecolor")
        os.environ.setdefault("LANG", "en_US.UTF-8")
        try:
            set_winsize(0, rows, cols)
        except OSError:
            pass
        try:
            os.execvp(cmd[0], cmd)
        except OSError as exc:
            sys.stderr.write(f"Failed to exec {cmd[0]}: {exc}\n")
            os._exit(127)

    try:
        set_winsize(master_fd, rows, cols)
    except OSError:
        pass
    os.set_blocking(master_fd, False)

    def forward_signal(signum, _frame):
        try:
            os.killpg(pid, signum)
        except ProcessLookupError:
            pass

    signal.signal(signal.SIGTERM, forward_signal)
    signal.signal(signal.SIGINT, forward_signal)

    ctrl_fd = 3
    try:
        os.fstat(ctrl_fd)
        has_ctrl = True
    except OSError:
        has_ctrl = False

    stdin_open = True
    ctrl_buf = b""
    write_buf = bytearray()

    while True:
        read_fds = [master_fd]
        if stdin_open and len(write_buf) < 65536:
            read_fds.append(0)
        if has_ctrl:
            read_fds.append(ctrl_fd)
        write_fds = [master_fd] if write_buf else []

        try:
            ready_r, ready_w, _ = select.select(read_fds, write_fds, [])
        except InterruptedError:
            continue

        if master_fd in ready_r:
            try:
                data = os.read(master_fd, 4096)
            except BlockingIOError:
                data = b""
            except OSError:
                break
            else:
                if not data:
                    break
                view = memoryview(data)
                while view:
                    try:
                        written = os.write(1, view)
                        view = view[written:]
                    except InterruptedError:
                        continue
                    except OSError:
                        break

        if stdin_open and 0 in ready_r:
            try:
                data = os.read(0, 4096)
            except OSError:
                stdin_open = False
                data = b""
            if not data:
                stdin_open = False
            else:
                write_buf.extend(data)

        if master_fd in ready_w and write_buf:
            try:
                written = os.write(master_fd, write_buf[:1024])
                del write_buf[:written]
            except (BlockingIOError, InterruptedError):
                pass
            except OSError:
                write_buf.clear()

        if has_ctrl and ctrl_fd in ready_r:
            try:
                chunk = os.read(ctrl_fd, 1024)
            except OSError:
                has_ctrl = False
                chunk = b""
            if not chunk:
                has_ctrl = False
            else:
                ctrl_buf += chunk
                while b"\n" in ctrl_buf:
                    line, ctrl_buf = ctrl_buf.split(b"\n", 1)
                    text = line.decode("utf-8", errors="ignore").strip()
                    if text.startswith("RESIZE "):
                        parts = text.split()
                        if len(parts) == 3:
                            try:
                                new_cols = int(parts[1])
                                new_rows = int(parts[2])
                                set_winsize(master_fd, new_rows, new_cols)
                                os.killpg(pid, signal.SIGWINCH)
                            except (ValueError, OSError):
                                pass

    try:
        os.close(master_fd)
    except OSError:
        pass

    _, status = os.waitpid(pid, 0)
    if os.WIFEXITED(status):
        return os.WEXITSTATUS(status)
    if os.WIFSIGNALED(status):
        return 128 + os.WTERMSIG(status)
    return 0


if __name__ == "__main__":
    sys.exit(main())
