#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PYTHON="${PYTHON:-python3}"
APP_MODULE="${APP_MODULE:-server:app}"
HOST="${HOST:-127.0.0.1}"
LOG_DIR="${LOG_DIR:-$HOME/hw/results/serving}"
mkdir -p "$LOG_DIR"

pids=()
cleanup() {
  local pid
  for pid in "${pids[@]:-}"; do kill "$pid" 2>/dev/null || true; done
  for pid in "${pids[@]:-}"; do wait "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT INT TERM

for gpu in 0 1; do
  for slot in 1 2 3 4; do
    port=$((gpu * 1000 + 8100 + slot))
    CUDA_VISIBLE_DEVICES="$gpu" DEVICE=0 PORT="$port" SERVER_ID="gpu${gpu}-${port}" \
      "$PYTHON" -m uvicorn "$APP_MODULE" --host "$HOST" --port "$port" \
      >>"$LOG_DIR/uvicorn-${port}.log" 2>&1 &
    pids+=("$!")
  done
done

wait -n "${pids[@]}"
