# World News API (worldnewsapi.com) – fresh headlines for story picking.
#   python3 news.py top [de|us|gb|...]        top news of today for a country (default de, German)
#   python3 news.py search "<text>" [hours]   news matching text from the last N hours (default 12)
# Key: a network secret for api.worldnewsapi.com (header x-api-key) injects it automatically;
# otherwise set env WORLDNEWS_API_KEY. The key is never printed. Domain api.worldnewsapi.com must be allowed.
import sys, os, json, subprocess, urllib.parse, datetime as dt

BASE = "https://api.worldnewsapi.com"
def call(path, **q):
    url = BASE + path + "?" + urllib.parse.urlencode({k: v for k, v in q.items() if v is not None})
    args = ["curl", "-s", "-m", "30", "-w", "\n%{http_code}", url]
    key = os.environ.get("WORLDNEWS_API_KEY")
    if key: args[1:1] = ["-H", f"x-api-key: {key}"]
    r = subprocess.run(args, capture_output=True, text=True)
    body, _, code = r.stdout.rpartition("\n")
    if code != "200":
        print(f"World News API: HTTP {code or 'keine Verbindung'} – {body[:200]}"); sys.exit(2)
    return json.loads(body)

def show(items):
    for n in items:
        t = n.get("publish_date", "")
        print(f"- [{t}] {n.get('title','').strip()}\n  {n.get('url','')}\n  {(n.get('summary') or n.get('text') or '')[:220].strip()}")

if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "top"
    now = dt.datetime.now(dt.timezone.utc)
    if mode == "top":
        c = sys.argv[2] if len(sys.argv) > 2 else "de"
        lang = {"de": "de", "at": "de", "ch": "de"}.get(c, "en")
        js = call("/top-news", **{"source-country": c, "language": lang, "date": now.strftime("%Y-%m-%d")})
        for cl in js.get("top_news", [])[:15]:
            show(cl.get("news", [])[:2]); print()
    elif mode == "search":
        hours = int(sys.argv[3]) if len(sys.argv) > 3 else 12
        js = call("/search-news", text=sys.argv[2], number=20, sort="publish-time", **{"sort-direction": "DESC",
                  "earliest-publish-date": (now - dt.timedelta(hours=hours)).strftime("%Y-%m-%d %H:%M:%S")})
        show(js.get("news", []))
    else: print(open(__file__).read().split("\n\n")[0])
