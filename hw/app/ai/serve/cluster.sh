#!/usr/bin/env bash
# RoadCount track A serving stack on the rented 2-GPU machine.
#
#   cluster.sh up c1|c2|c3   stop whatever runs, start the workers of that config, render its NGINX
#                            config into ~/hw/results/serving/ and (re)start NGINX on :8080 with it
#                              c1: 1 process on GPU 0 (8101) · MAX_BATCH=1        -> nginx_c1.conf
#                              c2: 1 process on GPU 0 (8101) · micro-batching     -> nginx_c2.conf
#                              c3: PROCS_PER_GPU processes per GPU (81xx + 82xx)  -> nginx.conf
#   cluster.sh stop-gpu1     SIGKILL every GPU 1 worker (82xx); prints the stopped addresses (failover)
#   cluster.sh start-gpu1    start the GPU 1 workers again (after the 90 s failover window)
#   cluster.sh down          stop all workers and NGINX
#   cluster.sh status        workers, ports and NGINX profile
#
# Environment (defaults in brackets):
#   STUDENT_TAG [hw-2a-<first 6 of NONCE or ~/hw/nonce.txt>] · AI_API_KEY (required for up)
#   PROCS_PER_GPU [4] · MAX_BATCH [32; c1 always 1] · BATCH_WAIT_MS [5]
#   MODEL_PATH [~/hw/results/train/weights/best.pt] · BASELINE_MODEL_PATH [~/hw/work/yolo11s.pt]
#   CONF_THRESHOLD / IMGSZ [from ~/hw/results/train/train-config.json, chosen on validation]
#   DEVICE [0 = first visible CUDA device; use cpu for a dry run] · PYTHON [python3]
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PYTHON="${PYTHON:-python3}"
HW="${HW_HOME:-$HOME/hw}"
RESULTS="$HW/results"
SERVING="$RESULTS/serving"
RUN_DIR="$HW/run"
LOG_DIR="$HW/logs"            # uvicorn logs stay outside results/
WORK="$HW/work"
SECRETS="$HW/secrets"
PROCS_PER_GPU="${PROCS_PER_GPU:-4}"
BATCH_WAIT_MS="${BATCH_WAIT_MS:-5}"
DEVICE="${DEVICE:-0}"
MODEL_PATH="${MODEL_PATH:-$RESULTS/train/weights/best.pt}"
BASELINE_MODEL_PATH="${BASELINE_MODEL_PATH:-$WORK/yolo11s.pt}"
TRAIN_CONFIG="$RESULTS/train/train-config.json"
mkdir -p "$SERVING" "$RUN_DIR" "$LOG_DIR" "$WORK"

die() { echo "cluster.sh: $*" >&2; exit 1; }

student_tag() {
  if [[ -n "${STUDENT_TAG:-}" ]]; then echo "$STUDENT_TAG"; return; fi
  local nonce="${NONCE:-}"
  [[ -z "$nonce" && -f "$HW/nonce.txt" ]] && nonce="$(tr -d '[:space:]' < "$HW/nonce.txt")"
  [[ ${#nonce} -eq 12 ]] || die "set STUDENT_TAG (hw-2a-<nonce6>) or NONCE"
  echo "hw-2a-${nonce:0:6}"
}

config_value() {  # $1 = key in train-config.json
  "$PYTHON" - "$TRAIN_CONFIG" "$1" <<'PY'
import json, sys
try:
    value = json.load(open(sys.argv[1], encoding="utf-8")).get(sys.argv[2])
except OSError:
    value = None
print("" if value is None else value)
PY
}

ports_for() {  # $1 = gpu (0|1) $2 = count
  local slot
  for ((slot = 1; slot <= $2; slot++)); do echo $((8100 + $1 * 100 + slot)); done
}

start_worker() {  # $1 = gpu $2 = port $3 = max_batch
  local gpu="$1" port="$2" max_batch="$3"
  (
    cd "$WORK"
    CUDA_VISIBLE_DEVICES="$gpu" DEVICE="$DEVICE" PORT="$port" SERVER_ID="gpu${gpu}-${port}" \
    MAX_BATCH="$max_batch" BATCH_WAIT_MS="$BATCH_WAIT_MS" CONF_THRESHOLD="$CONF" IMGSZ="$IMG" \
    MODEL_PATH="$MODEL_PATH" BASELINE_MODEL_PATH="$BASELINE_MODEL_PATH" \
      setsid nohup "$PYTHON" -m uvicorn server:app --app-dir "$SCRIPT_DIR" --host 127.0.0.1 --port "$port" \
      --no-access-log >>"$LOG_DIR/uvicorn-${port}.log" 2>&1 < /dev/null &
    echo "$!" > "$RUN_DIR/worker-${port}.pid"
    echo "$max_batch" > "$RUN_DIR/worker-${port}.max_batch"
  )
}

wait_healthy() {  # ports...
  local port deadline=$((SECONDS + ${HEALTH_TIMEOUT_S:-300}))
  for port in "$@"; do
    until curl -fsS -m 2 "http://127.0.0.1:${port}/health" >/dev/null 2>&1; do
      if [[ ! -e "/proc/$(cat "$RUN_DIR/worker-${port}.pid" 2>/dev/null || echo 0)" ]]; then
        tail -20 "$LOG_DIR/uvicorn-${port}.log" >&2; die "worker ${port} exited during start-up"
      fi
      (( SECONDS < deadline )) || die "worker ${port} not healthy after ${HEALTH_TIMEOUT_S:-300} s"
      sleep 1
    done
  done
  echo "healthy: $*"
}

stop_port() {  # $1 = port $2 = signal
  local pidfile="$RUN_DIR/worker-${1}.pid" pid
  [[ -f "$pidfile" ]] || return 0
  pid="$(cat "$pidfile")"
  kill "-${2:-TERM}" -- "-${pid}" 2>/dev/null || kill "-${2:-TERM}" "$pid" 2>/dev/null || true
  rm -f "$pidfile" "$RUN_DIR/worker-${1}.max_batch"
}

running_ports() {
  local f
  for f in "$RUN_DIR"/worker-*.pid; do
    [[ -e "$f" ]] || continue
    f="${f##*/worker-}"; echo "${f%.pid}"
  done
}

nginx_stop() {
  if [[ -f /run/nginx.pid ]] && kill -0 "$(cat /run/nginx.pid)" 2>/dev/null; then
    kill -QUIT "$(cat /run/nginx.pid)" 2>/dev/null || true   # graceful: in-flight requests finish
    for _ in $(seq 1 100); do [[ -f /run/nginx.pid ]] || break; sleep 0.2; done
  fi
}

render_nginx() {  # $1 = profile $2 = procs per GPU ; prints the rendered path
  local profile="$1" procs="$2" src dst slot
  case "$profile" in
    c1) src="$SCRIPT_DIR/nginx_c1.conf"; dst="$SERVING/nginx_c1.conf" ;;
    c2) src="$SCRIPT_DIR/nginx_c2.conf"; dst="$SERVING/nginx_c2.conf" ;;
    c3) src="$SCRIPT_DIR/nginx.conf";    dst="$SERVING/nginx.conf" ;;
  esac
  sed "s/__STUDENT_TAG__/${TAG}/g" "$src" > "$dst.tmp"
  if [[ "$profile" == c3 ]]; then
    for ((slot = procs + 1; slot <= 4; slot++)); do
      sed -i "/127\.0\.0\.1:810${slot} /d; /127\.0\.0\.1:820${slot} /d" "$dst.tmp"
    done
  fi
  mv "$dst.tmp" "$dst"
  echo "$dst"
}

write_auth() {
  [[ -n "${AI_API_KEY:-}" ]] || die "set AI_API_KEY (the same value as AI_API_KEY in the web .env)"
  mkdir -p "$SECRETS"; chmod 700 "$SECRETS"
  ( umask 077
    printf 'map $http_authorization $authorized {\n    default 0;\n    "Bearer %s" 1;\n}\n' "$AI_API_KEY" \
      > "$SECRETS/nginx_auth.conf" )
}

load_model_settings() {
  CONF="${CONF_THRESHOLD:-$(config_value conf_threshold)}"
  IMG="${IMGSZ:-$(config_value imgsz)}"
  [[ -n "$CONF" ]] || die "conf_threshold missing: run eval_val.py first (writes it to $TRAIN_CONFIG) or set CONF_THRESHOLD"
  [[ -n "$IMG" ]] || IMG=640
  [[ -f "$MODEL_PATH" ]] || die "trained weights not found: $MODEL_PATH"
  if [[ ! -f "$BASELINE_MODEL_PATH" ]]; then  # download yolo11s.pt once, before 8 workers start
    (cd "$WORK" && "$PYTHON" -c "from ultralytics import YOLO; YOLO('$(basename "$BASELINE_MODEL_PATH")')" >/dev/null)
  fi
  [[ -f "$BASELINE_MODEL_PATH" ]] || die "baseline weights not found: $BASELINE_MODEL_PATH"
}

cmd_up() {
  local profile="${1:-}" procs max_batch conf ports0 ports1
  [[ "$profile" =~ ^c[123]$ ]] || die "usage: cluster.sh up c1|c2|c3"
  TAG="$(student_tag)"; write_auth; load_model_settings
  cmd_down quiet
  case "$profile" in
    c1) procs=1; max_batch=1 ;;
    c2) procs=1; max_batch="${MAX_BATCH:-32}"; (( max_batch >= 2 )) || die "c2 needs MAX_BATCH >= 2" ;;
    c3) procs="$PROCS_PER_GPU"; max_batch="${MAX_BATCH:-32}"
        (( procs >= 1 && procs <= 4 )) || die "PROCS_PER_GPU must be 1-4" ;;
  esac
  ports0="$(ports_for 0 "$procs")"; ports1=""
  [[ "$profile" == c3 ]] && ports1="$(ports_for 1 "$procs")"
  local port
  for port in $ports0; do start_worker 0 "$port" "$max_batch"; done
  for port in $ports1; do start_worker 1 "$port" "$max_batch"; done
  echo "$profile" > "$RUN_DIR/profile"
  wait_healthy $ports0 $ports1
  conf="$(render_nginx "$profile" "$procs")"
  nginx -t -c "$conf" -q
  nginx -c "$conf"
  echo "$conf" > "$RUN_DIR/nginx.conf.path"
  for _ in $(seq 1 50); do curl -fsS -m 2 http://127.0.0.1:8080/lb/health >/dev/null 2>&1 && break; sleep 0.2; done
  echo "up: $profile · tag $TAG · workers $(echo $ports0 $ports1) · MAX_BATCH=$max_batch · conf_threshold=$CONF · imgsz=$IMG · nginx $conf"
  curl -fsS http://127.0.0.1:8080/lb/health; echo
}

cmd_stop_gpu1() {
  local port stopped=()
  for port in $(running_ports); do
    [[ "$port" == 82* ]] || continue
    stop_port "$port" KILL; stopped+=("127.0.0.1:${port}")
  done
  echo "STOPPED ${stopped[*]:-none}"
  [[ ${#stopped[@]} -gt 0 ]]
}

cmd_start_gpu1() {
  local profile procs port ports=()
  profile="$(cat "$RUN_DIR/profile" 2>/dev/null || true)"
  [[ "$profile" == c3 ]] || die "start-gpu1 only applies to c3"
  TAG="$(student_tag)"; load_model_settings
  procs="$PROCS_PER_GPU"
  for port in $(ports_for 1 "$procs"); do
    [[ -f "$RUN_DIR/worker-${port}.pid" ]] && continue
    start_worker 1 "$port" "${MAX_BATCH:-32}"; ports+=("$port")
  done
  [[ ${#ports[@]} -gt 0 ]] && wait_healthy "${ports[@]}"
  echo "STARTED ${ports[*]:-none}"
}

cmd_down() {
  local port
  for port in $(running_ports); do stop_port "$port" TERM; done
  nginx_stop
  rm -f "$RUN_DIR/profile" "$RUN_DIR/nginx.conf.path"
  [[ "${1:-}" == quiet ]] || echo "down"
}

cmd_status() {
  local port pid
  echo "profile: $(cat "$RUN_DIR/profile" 2>/dev/null || echo none) · nginx: $(cat "$RUN_DIR/nginx.conf.path" 2>/dev/null || echo none)"
  for port in $(running_ports); do
    pid="$(cat "$RUN_DIR/worker-${port}.pid")"
    printf '%s pid=%s alive=%s max_batch=%s health=%s\n' "$port" "$pid" \
      "$([[ -e /proc/$pid ]] && echo yes || echo no)" "$(cat "$RUN_DIR/worker-${port}.max_batch" 2>/dev/null)" \
      "$(curl -fsS -m 2 "http://127.0.0.1:${port}/health" 2>/dev/null || echo down)"
  done
}

case "${1:-}" in
  up) shift; cmd_up "$@" ;;
  stop-gpu1) cmd_stop_gpu1 ;;
  start-gpu1) cmd_start_gpu1 ;;
  down) cmd_down ;;
  status) cmd_status ;;
  *) sed -n '2,22p' "$0"; exit 2 ;;
esac
