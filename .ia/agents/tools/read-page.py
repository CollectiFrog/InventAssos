#!/usr/bin/env python3
"""Prints a web page or a PDF as plain text: `python3 -I .ia/agents/tools/read-page.py URL [max_chars]`.

Fetches through curl, so it uses the session's network settings (the GDPR sources are allowed
there). HTML: scripts, styles and navigation are dropped. PDF: read with pdftotext. The text is cut
at max_chars (default 20000).
"""
import html
import re
import subprocess
import sys

url = sys.argv[1]
limit = int(sys.argv[2]) if len(sys.argv) > 2 else 20000
if not re.match(r"^https://[\w.-]+/", url):
    sys.exit("only https URLs")
raw = subprocess.run(["curl", "-sL", "--max-time", "60", url], capture_output=True).stdout
if raw.startswith(b"%PDF"):
    text = subprocess.run(
        ["pdftotext", "-layout", "-", "-"], input=raw, capture_output=True
    ).stdout.decode("utf-8", "replace")
    text = re.sub(r"[ \t]+", " ", text)
    print(text[:limit].strip() or f"(empty PDF: {url})")
    sys.exit(0)
page = raw.decode("utf-8", "replace")
page = re.sub(r"(?is)<(script|style|nav|header|footer|svg)[^>]*>.*?</\1>", " ", page)
page = re.sub(r"(?i)<br\s*/?>|</(p|li|h[1-6]|div|tr|section|article)>", "\n", page)
text = html.unescape(re.sub(r"<[^>]+>", " ", page))
text = re.sub(r"[ \t]+", " ", text)
text = re.sub(r"\n\s*\n+", "\n\n", text).strip()
print(text[:limit] if text else f"(empty page: {url})")
