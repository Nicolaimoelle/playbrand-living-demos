#!/usr/bin/env python3
"""Quality gate for pull requests. Red until the PR proves it used the rulebook and finished the checklist.
Usage: check_pr.py --body FILE --labels a,b --files FILE --rules DIR --repo DIR
"""
import argparse, json, re, sys
from pathlib import Path

ITEMS = json.loads((Path(__file__).parent / "checklist.json").read_text())
norm = lambda s: re.sub(r"\s+", " ", s).strip()
MIN_RULES, PASS = 3, 8.5
YES_LABEL = "nicolai-said-yes"
RULE_FILES = ITEMS["rule_files"]

def section(body, title):
    m = re.search(rf"^##+\s*{re.escape(title)}\s*$(.*?)(?=^##\s|\Z)", body, re.M | re.S | re.I)
    return re.sub(r"<!--.*?-->", "", m.group(1), flags=re.S).strip() if m else ""

def ticked(body, text):
    return re.search(rf"^\s*[-*]\s*\[[xX]\]\s*{re.escape(text)}", body, re.M) is not None

def check(body, labels, files, rules_dir, repo):
    body = body.replace("\r\n", "\n"); e = []
    paths = [f["path"] for f in files]
    lines = sum(f["lines"] for f in files)
    if paths and all(p.startswith(tuple(ITEMS["exempt_paths"])) for p in paths):
        return [], "Only notes or research changed, so the full checklist is not needed."
    if ticked(body, ITEMS["small_fix"]):
        if lines > ITEMS["small_fix_max_lines"]: return [f"this is not a small fix: {lines} lines changed, the limit is {ITEMS['small_fix_max_lines']}. Fill in the full checklist"], ""
        if any(p.startswith(tuple(ITEMS["protected"])) for p in paths): return ["changes to the quality system need the full checklist"], ""
        if len(norm(section(body, "What changed"))) < 30: return ["small fix: say what changed and how it was tested, under 'What changed'"], ""
        return [], "Small fix, short check passed."
    for title, need in ITEMS["sections"].items():
        if len(norm(section(body, title))) < need: e.append(f"'{title}' is missing or too short")
    text = norm(" ".join((Path(rules_dir) / f).read_text(errors="replace") for f in RULE_FILES if (Path(rules_dir) / f).is_file()))
    good = {q for q in map(norm, re.findall(r'"([^"\n]{25,})"', section(body, "Rules used"))) if q in text}
    if len(good) < MIN_RULES: e.append(f"'Rules used' needs {MIN_RULES} rules copied exactly from the rulebook in \"quotes\", each with how it was applied. Found {len(good)}")
    for item in ITEMS["finish"]:
        if not ticked(body, item): e.append(f"not ticked: {item}")
    if not re.search(r"https?://\S+|!\[|<img", section(body, "Proof")): e.append("'Proof' needs screenshots or a link that shows the finished result")
    if not any(re.match(r"quality/lessons/.+\.md$", p) and not p.endswith("README.md") for p in paths): e.append("add one lesson file in quality/lessons/ so the next build starts better")
    m = re.search(r"lowest score\s*:?\s*\**\s*(\d+(?:\.\d+)?)", section(body, "Independent review"), re.I)
    if not m: e.append("'Independent review' needs a line such as: Lowest score: 8.7")
    elif float(m.group(1)) > 10: e.append("the review score must be out of 10")
    elif float(m.group(1)) < PASS and YES_LABEL not in labels:
        e.append(f"HELD FOR NICOLAI: lowest score {m.group(1)} is under {PASS}. Improve it, or Nicolai can accept it by adding the label '{YES_LABEL}'. No chat may add that label")
    return e, "Rulebook used, checklist complete. Nicolai still makes the final call on quality."

if __name__ == "__main__":
    a = argparse.ArgumentParser()
    for k in ("body", "labels", "files", "rules", "repo"): a.add_argument("--" + k, required=True)
    n = a.parse_args()
    files = []
    for l in Path(n.files).read_text().splitlines():
        p = l.split("\t")
        if len(p) == 3: files.append({"path": p[2], "lines": sum(int(x) for x in p[:2] if x.isdigit())})
    err, note = check(Path(n.body).read_text(), [x for x in n.labels.split(",") if x], files, n.rules, n.repo)
    print("## Quality gate: NOT READY\n" + "\n".join(f"- {x}" for x in err) if err else f"## Quality gate: PASSED\n{note}")
    sys.exit(1 if err else 0)
