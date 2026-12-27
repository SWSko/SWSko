"""Koncept AI článku (vyhliadka) raz za tri dni.

Server swsko.sk dostáva od Open-Meteo 429, preto odpoveď sťahuje GitHub Actions:
  1. GET  /api/public/ai-article/generate         → { due, url }
  2. GET  url (Open-Meteo, dáta pre Priemer SWS)
  3. POST /api/public/ai-article/generate {data}  → uloží koncept
POST sa neopakuje: každý článok stojí AI kredity.

Premenné: ALADIN_UPLOAD_TOKEN, voliteľne ALADIN_SITE (predvolene https://swsko.sk).
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request

UA = {"User-Agent": "sws-ai-article/1.0"}


def request(url: str, data: bytes | None = None, headers: dict | None = None, timeout: int = 60, tries: int = 4):
    req = urllib.request.Request(url, data=data, method="POST" if data else "GET", headers={**UA, **(headers or {})})
    name = url.split("?")[0]
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return json.loads(res.read())
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code} {e.read()[:500].decode('utf-8', 'replace')}"
            if e.code < 500 and e.code != 429:
                raise RuntimeError(f"{name}: {err}") from e
        except (urllib.error.URLError, TimeoutError) as e:
            err = str(e)
        if attempt < tries - 1:
            time.sleep(10 * (attempt + 1))
    raise RuntimeError(f"{name}: {err}")


def main() -> int:
    token = os.environ.get("ALADIN_UPLOAD_TOKEN")
    if not token:
        print("Chýba ALADIN_UPLOAD_TOKEN.")
        return 1
    site = (os.environ.get("ALADIN_SITE") or "https://swsko.sk").rstrip("/")
    endpoint = f"{site}/api/public/ai-article/generate"
    auth = {"Authorization": f"Bearer {token}"}
    plan = request(endpoint, headers=auth)
    if not plan.get("due"):
        print("Článok ešte netreba (od posledného neuplynuli tri dni).")
        return 0
    data = request(plan["url"], timeout=90)
    result = request(
        endpoint,
        data=json.dumps({"data": data}).encode(),
        headers={**auth, "Content-Type": "application/json"},
        timeout=120,
        tries=1,
    )
    print(result)
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
