# SEO review — Severe Weather Slovakia

The two approved corrections are complete and awaiting scanner verification.

| Finding | Level | State |
| --- | --- | --- |
| Crawler rules need attention | mid | fixed |
| Sitemap needs attention | mid | fixed |
| Home page is reachable | low | passing |
| AI assistants can see your site as markdown | low | passing |
| Search engines see your fully-rendered pages | low | passing |
| Page basics are set | low | passing |
| Site icon is set up for search | low | passing |
| Home page search metadata is set | low | passing |
| Social preview basics are set | low | passing |

## What needs correcting

The robots.txt sitemap directive and all sitemap entries now use **https://swsko.sk**, independently of the request host. Existing crawler restrictions and page-specific content timestamps are preserved.

## Scope

Verified the served robots.txt and sitemap.xml: 181 public-domain URLs, valid XML, and 39 page-specific lastmod entries. The public-domain regression test passed and the build is OK. The previous scanner results are stale; fixed means corrected and awaiting a rescan, not a scanner passing verdict. Publish the changes to apply them to the public website. This review does not establish Google indexing, rankings, or traffic.
