<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep synoptic pressure and front processing behind the public weather endpoint with a shared cache, because clients should receive lightweight derived geometry rather than raw model grids.

- Keep European synoptic pressure in a separately keyed shared weather cache and generate contours with d3-contour; this preserves regional data and avoids per-browser grid downloads.
- Do not render European model-derived fronts until a reliable analysis is validated; coarse pressure interpolation cannot establish front location or type.
- European map exports accept the selected radar frame and synoptic time explicitly; the exported image must not silently switch to the latest frame.
- Upper-air model identities, sampling grids and regional domain masks live in a shared browser-safe configuration; fetch explicit provider models through Open-Meteo in model-keyed shared caches, excluding unsupported KNMI rotated-grid points before batching and trimming empty forecast frames, so regional models never silently fall back to global data or fail on out-of-domain coordinates.
- Validate upper-air cache usability against actual valid-time coverage in all pressure levels rather than download age; serialize same-model warming and back off on source limits, so an older still-valid run remains available without multiplying upstream requests.
- All country lightning maps persist live strikes within the shared supported bounds, and the server resolves districts from trusted polygons; storm cooldowns filter only storm reports so rain cannot suppress thunderstorms.
- Decode lightning messages through the shared browser-safe stream protocol and apply provider coordinate corrections before bounds or district filtering; otherwise real regional strikes are silently discarded by both maps and scheduled collection.
- Keep official 1/6/24-hour Slovak precipitation totals on the full SHMÚ gauge network; derive other 1–48-hour totals from retained 10-minute automatic-station history because the official source exposes no arbitrary periods.
- Assess SHMÚ freshness from valid SHMÚ observation timestamps, not file publication or METAR fallback; preserve the documented fixed SEC offset until an authoritative source confirms a change.

- Reuse HomePage for the index and country home routes; explicit country routes persist their selection so shared navigation remains consistent.
- Invalidate the shared reports query prefix after submission so all country lists, maps and history refresh together.
- Scheduled HTTP jobs must fail closed when their shared secret is missing or cannot be loaded.
- Reuse ReportsLoadNotice for report loading failures and keep cached data separate from empty-state messages, so source outages never imply zero reports.
- Use MapPageLayout for specialized Slovak map page chrome while retaining each map renderer and controls, so consistent presentation never removes domain-specific capabilities.
- Pass custom precipitation export bands explicitly to both image renderers and retain the generated snapshot for downloads, so map labels, legend and Story always use the same scale without changing observations or global defaults.
- Custom precipitation export ranges use explicit Bratislava civil time, validated 10-minute (from, to] history slots and complete station series; pass the range and coverage note in the export snapshot so neither format substitutes current time or missing rain with zero.
- Derive exact precipitation intervals from ten distinct SHMU UTC minutes in hourly server-side shared caches; warm long exports one hour per invocation and repair the last two hours in scheduled snapshots while preserving other observations, because rounded rolling sums cannot establish complete range totals.
- Share precipitation map fitting through PrecipMapBounds; validate bounds and usable container dimensions, invalidate Leaflet size and retry on resize to prevent hidden maps from producing nonfinite coordinates.
- Dispatch country image station loading through an exhaustive country-keyed loader map; exports must never fall back to another country's observations.
- Reuse authenticated RLS-backed report deletion for snow moderation and invalidate both report and snow query families, so deleted measurements disappear from maps and summaries without bypassing existing permissions.
- Keep snow retention separate in the existing report purge job and expire cached snow points by their creation timestamp, so ordinary report cleanup cannot remove snow early and map/export inputs never extend its lifetime.
- Snow report photos are stored in the private snow-photos bucket via a server upload and served through /api/public/snow-photo/$name, because public buckets are blocked and anonymous reporters must not write to storage directly.
- Select snow map inputs exclusively through the browser-safe source selector before passing them to SnowMap, so markers and interpolated area never mix station measurements with community reports.
- Expose registered-user geography only as per-district aggregates from a role-checked server function that reads with the admin client; profile locations and sign-in times are personal data and must never reach the browser per user.
- Keep daily lightning totals in a trigger-maintained per-day, per-district aggregate, because individual strikes are purged within hours; present them as recorded (sampled) counts, never as a complete official record.
- Compute climate anomalies from one reanalysis source for both the recent period and the static 1991–2020 normals file, in a browser-safe module; station measurements are shown only as context, since station-versus-reanalysis bias would distort the anomaly.
- Admin statistics read through service-role-only SQL aggregates or the admin client behind a role-checked server function and return counts only; shared admin statistics chrome lives in components/admin/StatsBits.
- When the Czech source publishes no fresh measurements, serve a flagged model estimate for station locations to live views only; never store it in history, feed it to automatic reports or alerts, mix it into neighbour stations or put it in exported images.
- Send push through sendPushToAll only: it delivers the first batch in the same invocation and queues the rest in push_queue, drained by the scheduled push-queue hook, because one invocation has a hard cap on outbound requests that database calls also consume.
- Share upstream results across server instances with edgeCached (Cache API, URL keys); response cache headers alone never cache Worker output, and errors or empty results must not be shared.
- Expiry cleanup of flash news and bell notifications runs in the scheduler via purge_expired_content(); read paths filter expired rows themselves and never delete.
- Apply schema changes through drizzle/migrations; SQL files under supabase/migrations are not applied to the database.
- Record push outcomes (last success, last error) and the per-send job log through the run store in push-budget.server, flushed once at the end of runJobLogged; outside a job sendPushToAll writes them immediately, because every database call counts against the same per-invocation cap.
- Attach a push subscription to an account only on sign-in sync or an explicit user action; the profile test and device list never link silently, so a device missing from the account stays visible.
- Use the shared public SEO origin for robots and sitemap URLs, never the request host, so preview requests cannot produce preview-domain crawler references.
- Read SHMU minute observations through shmu-files.server and merge several newest files per station, anchoring "current" windows on the newest measurement; single files are irregular and may hold only a few stations, and publication lags real time. Daily extremes read every file of the day for the same reason; days closed before the change keep their stored values.
- Share rain-alert availability between its server entry point and profile controls; suspend before source reads or push enqueueing and preserve saved preferences so temporary unavailability does not alter accounts.
- Keep district text forecasts rule-based in the browser and time precipitation and wind by day phases via phaseSpan, never exact hours; models cannot time events to the hour and per-district AI text would cost credits on every model run.
- Derive day-card risk badges from the model median through dayRisks in forecast-risks (browser-safe, tested thresholds), so a single outlier model cannot raise a warning and limits stay in one place.
- Choose forecast districts through DistrictPicker and district-search (accent-insensitive search, nearest forecast point); geolocation stays in the browser and is never sent to the server.
- Forecast verification stores model forecasts and station observations in separate service-role-only tables, joined and scored by the browser-safe forecast-eval module behind a role-checked server function; the station list is one JSON file shared with the ALADIN script so every model is read at the station point, never at a district seat.
- Jobs tied to a Bratislava civil hour are scheduled at both UTC candidates and gate on the local hour inside the job, because pg_cron runs in UTC and would drift by an hour with daylight saving.
- Model PNG exports receive selected view bounds separately from model image bounds; project and clip the original image into that view so Slovakia and regional downloads never stretch a full-Europe field.
- Admin model exports render a frozen preview before downloading; format changes reuse that snapshot and contain the complete map and legend, so selection and valid time cannot drift or be cropped.
- Compose model export formats with shared report-image background, header and footer, passing frozen validity metadata to the header so forecast time never becomes the current clock time.
- Classify precipitation as rain, mixed or snow only through the browser-safe precip-type module from fresh station air temperatures per district, for both the precipitation page and alert texts; radar reflectivity cannot tell phase, and a district without a nearby fresh reading keeps the generic wording.
