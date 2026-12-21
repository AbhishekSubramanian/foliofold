"""Build the portable agent skill with the same engine and assets as the studio."""
from pathlib import Path
import json
import shutil
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
NAME = "make-reading-editions"


def build():
    subprocess.run([sys.executable, "tools/join.py"], cwd=ROOT, check=True)
    out = ROOT / "dist"
    out.mkdir(exist_ok=True)
    archive = out / (NAME + ".tar.gz")
    with tempfile.TemporaryDirectory() as work:
        target = Path(work) / NAME

        def add(src, dest=None):
            path = target / (dest or src)
            path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / src, path)

        for item in ("SKILL.md", "INSTALL.md", "agents/openai.yaml"):
            add(f"skills/{NAME}/{item}", item)
        for item in ("r.ttf", "b.ttf", "i.ttf", "d.ttf", "widths.json",
                     "Lora-OFL.txt", "DejaVu-license.txt"):
            add("assets/" + item)
        for item in ("edition.cjs", "reader.html", "node.cjs", "convert.cjs"):
            add("src/" + item, "scripts/" + item)
        add("tools/check.py", "scripts/check.py")
        add("package-lock.json", "scripts/package-lock.json")
        pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        pkg["scripts"] = {"convert": "node convert.cjs"}
        (target / "scripts/package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")
        add("models/eng.traineddata")
        add("licenses/eng.txt", "models/eng.txt")
        add("licenses/Apache-2.0.txt", "models/Apache-2.0.txt")
        add("assets/sample.pdf", "examples/sample.pdf")
        add("tests/mixed.pdf", "examples/mixed.pdf")
        with tarfile.open(archive, "w:gz") as tar:
            tar.add(target, arcname=NAME)
    print("Created", archive.relative_to(ROOT))


if __name__ == "__main__":
    build()
