#!/usr/bin/env python3
"""Prints a web page as plain text: `python3 -I .ia/agents/tools/read-page.py URL [max_chars]`.

Fetches through curl, so it uses the session's network settings (the GDPR sources are allowed
there). Scripts, styles and navigation are dropped; the text is cut at max_chars (default 20000).
"""
import html
import re
import subprocess
import sys

url = sys.argv[1]
limit = int(sys.argv[2]) if len(sys.argv) > 2 else 20000
if not re.match(r"^https://[\w.-]+/", url):
    sys.exit("only https URLs")
page = subprocess.run(
    ["curl", "-sL", "--max-time", "30", url], capture_output=True, text=True, errors="replace"
).stdout
page = re.sub(r"(?is)<(script|style|nav|header|footer|svg)[^>]*>.*?</\1>", " ", page)
page = re.sub(r"(?i)<br\s*/?>|</(p|li|h[1-6]|div|tr|section|article)>", "\n", page)
text = html.unescape(re.sub(r"<[^>]+>", " ", page))
text = re.sub(r"[ \t]+", " ", text)
text = re.sub(r"\n\s*\n+", "\n\n", text).strip()
print(text[:limit] if text else f"(empty page: {url})")
