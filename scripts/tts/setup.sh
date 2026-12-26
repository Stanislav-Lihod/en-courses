#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CACHE="$ROOT/.cache-tts"
PYTHON="${PYTHON:-python3.13}"

if ! command -v "$PYTHON" >/dev/null 2>&1; then
  PYTHON=python3
fi

const VOICES=("$@")
if [ ${#VOICES[@]} -eq 0 ]; then
  VOICES=("lessac" "ryan")
fi

mkdir -p "$CACHE"

if [ ! -x "$CACHE/venv/bin/python" ]; then
  "$PYTHON" -m venv "$CACHE/venv"
fi

"$CACHE/venv/bin/pip" install --quiet --upgrade pip
"$CACHE/venv/bin/pip" install --quiet -r "$ROOT/scripts/tts/requirements.txt"

"$CACHE/venv/bin/python" - "$ROOT" "$CACHE" "${VOICES[@]}" <<'PY'
import json
import os
import shutil
import sys

from huggingface_hub import snapshot_download

root, cache, *names = sys.argv[1:]
with open(os.path.join(root, "scripts", "tts", "voices.json"), encoding="utf-8") as handle:
    catalog = json.load(handle)

for name in names:
    voice = catalog.get(name)
    if not voice:
        print(f"Неизвестный голос: {name}. Доступны: {', '.join(catalog)}", file=sys.stderr)
        sys.exit(1)
    target = os.path.join(cache, name)
    if os.path.isdir(target) and any(item.endswith(".onnx") for item in os.listdir(target)):
        print(f"Голос {name} уже скачан: {target}")
        continue
    print(f"Скачиваю голос {name}: {voice['label']}…")
    snapshot_download(
        voice["repo"],
        allow_patterns=[f"{voice['path']}/*"],
        local_dir=target,
    )
    nested = os.path.join(target, voice["path"])
    if os.path.isdir(nested):
        for item in os.listdir(nested):
            source = os.path.join(nested, item)
            destination = os.path.join(target, item)
            if os.path.isfile(source) and not os.path.exists(destination):
                os.replace(source, destination)
        shutil.rmtree(os.path.join(target, "en"))
    print(f"Готово: {name}")
PY

echo "Окружение и голоса готовы: $CACHE"
