#!/usr/bin/env python3
"""Bundle src/code/*.cpp|py into js/code.js, split by '@step <key>' markers.

Usage:
  python3 build.py           # bundle only
  python3 build.py --verify  # also compile + run every C++ and Python program
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src" / "code"
MARK = re.compile(r"^(?://|#) @step (\w+)\s*$")


def split_steps(text: str) -> dict:
    steps, key, buf = {}, None, []
    for line in text.splitlines():
        m = MARK.match(line)
        if m:
            if key:
                steps[key] = "\n".join(buf).strip("\n")
            key, buf = m.group(1), []
        else:
            buf.append(line)
    if key:
        steps[key] = "\n".join(buf).strip("\n")
    return steps


def bundle():
    out = {}
    for f in sorted(SRC.iterdir()):
        lang = {".cpp": "cpp", ".py": "py"}.get(f.suffix)
        if lang:
            out.setdefault(f.stem, {})[lang] = split_steps(f.read_text())
    js = "window.CODE = " + json.dumps(out, indent=1) + ";\n"
    (ROOT / "js" / "code.js").write_text(js)
    print(f"wrote js/code.js ({len(js) // 1024} KB, {len(out)} problems)")


def verify():
    ok = True
    with tempfile.TemporaryDirectory() as tmp:
        for f in sorted(SRC.glob("*.cpp")):
            exe = pathlib.Path(tmp) / f.stem
            r = subprocess.run(["g++", "-std=c++17", "-Wall", "-Wextra", "-pthread", str(f), "-o", str(exe)],
                               capture_output=True, text=True)
            if r.returncode or r.stderr.strip():
                print(f"--- {f.name} compile:\n{r.stderr}")
                ok = ok and r.returncode == 0
            if r.returncode == 0:
                run = subprocess.run([str(exe)], capture_output=True, text=True, timeout=20)
                print(f"=== {f.name} (exit {run.returncode})\n{run.stdout}")
                ok = ok and run.returncode == 0
        for f in sorted(SRC.glob("*.py")):
            run = subprocess.run([sys.executable, str(f)], capture_output=True, text=True, timeout=60)
            print(f"=== {f.name} (exit {run.returncode})\n{run.stdout}{run.stderr}")
            ok = ok and run.returncode == 0
    print("ALL OK" if ok else "FAILURES")


if __name__ == "__main__":
    bundle()
    if "--verify" in sys.argv:
        verify()
