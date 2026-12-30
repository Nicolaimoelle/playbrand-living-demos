"""Self-test for the quality gate: good examples must pass and bad ones must be blocked."""
import importlib.util, pathlib
K = pathlib.Path(__file__).resolve().parent.parent; s = importlib.util.spec_from_file_location("c", K/"quality/check_pr.py"); c = importlib.util.module_from_spec(s); s.loader.exec_module(c)
import tempfile; T = pathlib.Path(tempfile.mkdtemp()); (T/"quality").mkdir(); (T/"quality/RULEBOOK.md").write_text((K/"quality/RULEBOOK.md").read_text())
rules = [l[2:] for l in (T/"quality/RULEBOOK.md").read_text().splitlines() if l.startswith("- ")][:3]
tpl = (K/".github/pull_request_template.md").read_text()
good = tpl.replace("- [ ] Small fix","- [ ] Small fix").replace("## What changed","## What changed\n"+"A plain description for Nicolai. "*3).replace("## Goal","## Goal\n"+"Helps beginners pray today. "*3).replace("## Plan","## Plan\n"+"1. Build it and test it well. "*4).replace("## Best example","## Best example\nMatches the globe home screen we already like.")
good = good.replace('- "exact rule text" - how it was applied', "\n".join(f'- "{r}" - done' for r in rules)).replace("## Proof","## Proof\nhttps://example.com/shot.png")
head, tail = good.split("## Finish checklist"); good = head + "## Finish checklist" + tail.replace("- [ ]","- [x]").replace("Lowest score:","Lowest score: 8.7")
F = [{"path":"src/a.tsx","lines":300},{"path":"quality/lessons/2026-12-30-a.md","lines":5}]
def t(name, want, body=good, labels=(), files=F):
    e,_ = c.check(body, list(labels), files, T, T); ok = (not e) == want; print("ok  " if ok else "FAIL", name, "" if ok else e); return ok
low = good.replace("8.7","8.2")
R = [t("complete build passes",True), t("empty template blocked",False,tpl), t("no description blocked",False,""), t("invented rule blocked",False,good.replace(rules[0],"A rule that nobody ever wrote down here")),
 t("one box unticked blocked",False,good.replace("- [x] It works and looks right on a phone","- [ ] It works and looks right on a phone")), t("no lesson blocked",False,files=F[:1]), t("8.2 is held",False,low), t("8.2 with Nicolai's yes passes",True,low,["nicolai-said-yes"]),
 t("no proof blocked",False,good.replace("https://example.com/shot.png","done")), t("small fix passes",True,"- [x] Small fix\n## What changed\nCorrected a spelling mistake and checked it on a phone.",files=[{"path":"src/a.tsx","lines":4}]),
 t("big change called small blocked",False,"- [x] Small fix\n## What changed\nCorrected a spelling mistake and checked it on a phone."), t("small fix cannot edit the gate",False,"- [x] Small fix\n## What changed\nCorrected a spelling mistake and checked it on a phone.",files=[{"path":"quality/check_pr.py","lines":1}]), t("lessons only passes",True,"",files=[{"path":"quality/lessons/a.md","lines":900}]), t("Windows line endings pass",True,good.replace("\n","\r\n"))]
raise SystemExit(0 if all(R) else 1)
