#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

RUN_DIR=".run"
mkdir -p "$RUN_DIR"

if [[ "${RESTART_DETACHED:-0}" != "1" ]]; then
  python3 -c '
import os, subprocess
env = os.environ.copy()
env["RESTART_DETACHED"] = "1"
with open(".run/restart.log", "w") as log:
    subprocess.Popen(
        ["bash", "./restart.sh"],
        env=env,
        stdin=subprocess.DEVNULL,
        stdout=log,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )
'
  echo "[restart.sh] Restarting server & tunnel in detached session (log: .run/restart.log)..."
  exit 0
fi

sleep 0.2
./stop.sh
exec ./start.sh --daemon
