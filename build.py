"""Bundle the local scripts and terrain worker into the portable Pages entry."""
from pathlib import Path
import json
import re

root = Path(__file__).resolve().parent
def read(path):
    return (root / path).read_text(encoding="utf-8")

page = read("source.html").replace('<link rel="stylesheet" href="style.css">',
                                   "<style>" + read("style.css") + "</style>")
worker = read("src/world.js") + "\n" + read("src/chunk-worker.js").replace("importScripts('world.js');", "")
bootstrap = "window.VERDANT_WORKER_URL=URL.createObjectURL(new Blob([" + json.dumps(worker) + '],{type:"text/javascript"}));'
page = page.replace('<script src="src/world.js">', '<script>' + bootstrap + '</script><script src="src/world.js">')
page = re.sub(r'<script src="(src/[^"]+)"></script>', lambda m: "<script>" + read(m[1]) + "\n</script>", page)
(root / "index.html").write_text(page, encoding="utf-8")
