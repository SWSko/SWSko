"""Predpovede modelov Open-Meteo pre vyhodnotenie predpovedí (o 23:00 miestneho času).

Server swsko.sk dostáva od Open-Meteo 429, preto odpoveď sťahuje GitHub Actions:
  1. GET  /api/public/forecast-eval/upload        → { target, url, backfill }
     (target = null mimo 23. hodiny alebo keď je predpoveď už uložená)
  2. GET  url (Open-Meteo)
  3. POST /api/public/forecast-eval/upload {target, data}
  4. pre každý deň v backfill: Open-Meteo Previous Runs → POST {target, data, kind: "previous"}

Premenné: ALADIN_UPLOAD_TOKEN, voliteľne ALADIN_SITE (predvolene https://swsko.sk).
Použitie: python snapshot.py [--force] [--target YYYY-MM-DD]
"""

import json
import os
import sys
import time
import urllib.error
import urllib.parse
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

    query = []
    if force:
        query.append("force=1")
    if "--target" in sys.argv:
        query.append("target=" + urllib.parse.quote(sys.argv[sys.argv.index("--target") + 1]))
    plan = request(endpoint + ("?" + "&".join(query) if query else ""), headers=auth)

    def upload(body: dict) -> dict:
        return request(
            endpoint,
            data=json.dumps(body).encode(),
            headers={**auth, "Content-Type": "application/json"},
            timeout=90,
        )

    ok = True
    target = plan.get("target")
    if target:
        result = upload({"target": target, "data": request(plan["url"], timeout=90)})
        print(f"Uložené pre {target}: {result}")
        ok = bool(result.get("ok"))
    else:
        print("Predpoveď na zajtrajšok netreba ukladať (nie je 23. hodina alebo už je uložená).")
    for item in plan.get("backfill") or []:
        try:
            result = upload({"target": item["target"], "data": request(item["url"], timeout=90), "kind": "previous"})
            print(f"Doplnené {item['target']}: {result}")
        except RuntimeError as e:
            print(f"Doplnenie {item['target']} zlyhalo: {e}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
