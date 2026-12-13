"""Predpovede modelov Open-Meteo pre vyhodnotenie predpovedí (o 23:00 miestneho času).

Server swsko.sk dostáva od Open-Meteo 429, preto odpoveď sťahuje GitHub Actions:
  1. GET  /api/public/forecast-eval/upload        → { target, url } (mimo 23. hodiny target = null)
  2. GET  url (Open-Meteo)
  3. POST /api/public/forecast-eval/upload {target, data}

Premenné: ALADIN_UPLOAD_TOKEN, voliteľne ALADIN_SITE (predvolene https://swsko.sk).
Použitie: python snapshot.py [--force]
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request

UA = {"User-Agent": "sws-forecast-eval/1.0"}


def request(url: str, data: bytes | None = None, headers: dict | None = None, timeout: int = 60):
    req = urllib.request.Request(url, data=data, method="POST" if data else "GET", headers={**UA, **(headers or {})})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return json.loads(res.read())
        except urllib.error.HTTPError as e:
            body = e.read()[:500].decode("utf-8", "replace")
            if e.code < 500 and e.code != 429:
                raise RuntimeError(f"{url.split('?')[0]}: HTTP {e.code} {body}") from e
            err = f"HTTP {e.code} {body}"
        except (urllib.error.URLError, TimeoutError) as e:
            err = str(e)
        if attempt == 3:
            raise RuntimeError(f"{url.split('?')[0]}: {err}")
        time.sleep(10 * (attempt + 1))


def main() -> int:
    token = os.environ.get("ALADIN_UPLOAD_TOKEN")
    if not token:
        print("Chýba ALADIN_UPLOAD_TOKEN.")
        return 1
    site = (os.environ.get("ALADIN_SITE") or "https://swsko.sk").rstrip("/")
    endpoint = f"{site}/api/public/forecast-eval/upload"
    auth = {"Authorization": f"Bearer {token}"}
    force = "--force" in sys.argv

    plan = request(endpoint + ("?force=1" if force else ""), headers=auth)
    target = plan.get("target")
    if not target:
        print("Nie je 23. hodina miestneho času – nič na práci.")
        return 0
    data = request(plan["url"], timeout=90)
    result = request(
        endpoint,
        data=json.dumps({"target": target, "data": data}).encode(),
        headers={**auth, "Content-Type": "application/json"},
        timeout=90,
    )
    print(f"Uložené pre {target}: {result}")
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
