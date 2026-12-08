#!/usr/bin/env python3
"""Print the DevTools console one-liners for tools/cms-mobile-nav.js, pinned to the current git HEAD (push it first).
   Run on https://cms.tenshisystems.com/sites (never a builder tab). Read window.MN_LOG, MN_DIFF, MN_SAVED_VS_LIVE afterwards."""
import subprocess
sha = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
raw = "https://raw.githubusercontent.com/jcali0351/onlybridges/%s/" % sha
def line(opts): return 'window.MN = { raw: "%s"%s }; eval(await (await fetch(MN.raw + "tools/cms-mobile-nav.js")).text());' % (raw, opts)
print("# check only (no writes)\n" + line(", check: true"))
print("# save only (default; not published)\n" + line(""))
print("# save + publish\n" + line(", deploy: true"))
