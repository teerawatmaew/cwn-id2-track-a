#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "Usage: $0 INPUT_VIDEO OUTPUT_GIF" >&2
  exit 2
fi

input=$1
output=$2
limit=3000000
mkdir -p "$(dirname "$output")"
tmp="${output}.tmp.gif"
duration=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$input")
# Spec cap: GIF 10 fps · width 960 · < 3 MB · <= 20 s. fps stays 10; fewer colours first, then a faster
# playback (shorter GIF, fewer frames) until the file is below the limit.
for settings in "19 256" "19 128" "19 64" "19 32" "16 32" "13 32" "10 32" "8 16"; do
  read -r target colors <<< "$settings"
  factor=$(python3 -c "import sys; d=float(sys.argv[1]); print(max(1.0, d/float(sys.argv[2])))" "$duration" "$target")
  ffmpeg -hide_banner -loglevel error -y -i "$input" \
    -filter_complex "[0:v]setpts=PTS/${factor},fps=10,scale=960:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:diff_mode=rectangle" \
    -loop 0 "$tmp"
  bytes=$(stat -c "%s" "$tmp")
  if (( bytes < limit )); then
    mv "$tmp" "$output"
    break
  fi
done

if [[ -e "$tmp" ]]; then
  rm -f "$tmp"
  echo "GIF is not below ${limit} bytes: $output" >&2
  exit 1
fi

actual_duration=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$output")
width=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=s=x:p=0 "$output")
python3 - "$actual_duration" "$width" <<'PY'
import sys
duration, width = float(sys.argv[1]), int(sys.argv[2])
if duration > 20.0:
    raise SystemExit(f"GIF duration exceeds 20 seconds: {duration:.3f}")
if width != 960:
    raise SystemExit(f"GIF width is {width}, expected 960")
PY
echo "$(stat -c '%s' "$output") bytes · ${actual_duration}s · ${width}px"
