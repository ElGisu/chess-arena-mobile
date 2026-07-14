#!/usr/bin/env python3
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
LEVELS_DIR = ROOT / "niveles"
GENERATED_LEVELS_FILE = ROOT / "src" / "levels" / "generatedPocketLevels.ts"
MAX_BODY_BYTES = 20 * 1024 * 1024


def slugify(value):
    text = unicodedata.normalize("NFKD", str(value or "nivel"))
    text = text.encode("ascii", "ignore").decode("ascii").lower()
    text = re.sub(r"[^a-z0-9_-]+", "_", text).strip("_")
    return text or "nivel"


def json_response(handler, status, payload):
    body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


def read_json_body(handler):
    try:
        length = int(handler.headers.get("Content-Length", "0"))
    except ValueError:
        raise ValueError("Content-Length invalido.")

    if length <= 0:
        raise ValueError("No llego JSON para exportar.")

    if length > MAX_BODY_BYTES:
        raise ValueError("El JSON es demasiado grande.")

    return json.loads(handler.rfile.read(length).decode("utf-8"))


def export_target(base_name):
    LEVELS_DIR.mkdir(parents=True, exist_ok=True)
    return LEVELS_DIR / f"{base_name}.json"


def read_level_summaries():
    levels = []

    if not LEVELS_DIR.exists():
        return levels

    for path in sorted(LEVELS_DIR.glob("*.json")):
        try:
            with path.open("r", encoding="utf-8") as level_file:
                level = json.load(level_file)

            board_size = level.get("board_size") if isinstance(level.get("board_size"), dict) else {}
            rules = level.get("rules") if isinstance(level.get("rules"), dict) else {}
            levels.append(
                {
                    "board": f"{board_size.get('width', '?')}x{board_size.get('height', '?')}",
                    "difficulty": level.get("difficulty") or "-",
                    "filename": path.name,
                    "id": level.get("level_id") or path.stem,
                    "objective": rules.get("objective") or "-",
                    "path": str(path.relative_to(ROOT)),
                    "title": level.get("title") or path.stem,
                }
            )
        except Exception as error:
            levels.append(
                {
                    "filename": path.name,
                    "id": path.stem,
                    "error": str(error),
                    "path": str(path.relative_to(ROOT)),
                    "title": path.stem,
                }
            )

    return levels


class LevelTesterHandler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == "/api/import-levels-to-app":
            self.import_levels_to_app()
            return

        if self.path == "/api/list-imported-levels":
            self.list_imported_levels()
            return

        if self.path != "/api/export-level":
            json_response(self, 404, {"ok": False, "error": "Ruta no encontrada."})
            return

        try:
            level = read_json_body(self)

            if not isinstance(level, dict):
                raise ValueError("El nivel debe ser un objeto JSON.")

            base_name = slugify(level.get("level_id") or level.get("title") or "nivel")
            metadata = level.get("export_metadata") if isinstance(level.get("export_metadata"), dict) else {}
            level["export_metadata"] = {
                **metadata,
                "saved_at": datetime.now(timezone.utc).isoformat(),
                "saved_by": "tools/level-tester-server.py",
            }

            target = export_target(base_name)
            overwritten = target.exists()
            level["export_metadata"]["saved_file"] = str(target.relative_to(ROOT))
            final_content = json.dumps(level, ensure_ascii=False, indent=2) + "\n"

            fd, temp_name = tempfile.mkstemp(
                dir=str(LEVELS_DIR),
                prefix=f".{target.stem}.",
                suffix=".tmp",
                text=True,
            )

            with os.fdopen(fd, "w", encoding="utf-8") as temp_file:
                temp_file.write(final_content)

            os.replace(temp_name, target)
            json_response(
                self,
                200,
                {
                    "ok": True,
                    "filename": target.name,
                    "level": level,
                    "overwritten": overwritten,
                    "path": str(target.relative_to(ROOT)),
                },
            )
        except Exception as error:
            json_response(self, 400, {"ok": False, "error": str(error)})

    def list_imported_levels(self):
        try:
            levels = read_level_summaries()
            json_response(
                self,
                200,
                {
                    "generated_catalog": str(GENERATED_LEVELS_FILE.relative_to(ROOT)),
                    "generated_catalog_exists": GENERATED_LEVELS_FILE.exists(),
                    "levels": levels,
                    "level_count": len(levels),
                    "ok": True,
                },
            )
        except Exception as error:
            json_response(self, 400, {"ok": False, "error": str(error)})

    def import_levels_to_app(self):
        try:
            result = subprocess.run(
                ["node", "tools/build-pocket-levels.js"],
                cwd=str(ROOT),
                check=False,
                capture_output=True,
                text=True,
            )

            if result.returncode != 0:
                raise RuntimeError((result.stderr or result.stdout or "Fallo el importador.").strip())

            level_count = len(list(LEVELS_DIR.glob("*.json"))) if LEVELS_DIR.exists() else 0

            json_response(
                self,
                200,
                {
                    "ok": True,
                    "level_count": level_count,
                    "path": str(GENERATED_LEVELS_FILE.relative_to(ROOT)),
                    "stdout": result.stdout.strip(),
                },
            )
        except Exception as error:
            json_response(self, 400, {"ok": False, "error": str(error)})


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4178
    handler = partial(LevelTesterHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"Serving level tester at http://localhost:{port}/tools/level-tester.html")
    print(f"Exporting levels into {LEVELS_DIR}")
    server.serve_forever()


if __name__ == "__main__":
    main()
