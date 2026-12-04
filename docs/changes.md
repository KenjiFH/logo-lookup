# Changes, issues and fixes (2026-12-03)

What changed after the first build of the demo, why, and what is still open.

## Measured by the user

In the browser's Network tab, after the recent fixes:

| Lookup   | Before | After |
| -------- | ------ | ----- |
| `amazon` | 256 ms | 31 ms |
| `azure`  | 300ms  | 1 ms  |

These are the user's readings. Which request was timed, the number of runs and whether the browser cache was warm were not recorded, so the gain cannot be assigned to one change.

## Issues and fixes

| #   | Issue                                                                        | Cause                                                                   | Fix                                                                                                                              | Commit    |
| --- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | Enter pressed before results arrived did nothing                             | No result to copy yet                                                   | Copy the top result once it arrives                                                                                              | `fbd5874` |
| 2   | `terraform` returned OpenTofu                                                | A keyword match ranked like a name match                                | Rank names above keywords                                                                                                        | `fbd5874` |
| 3   | A thesvg outage left a dead end                                              | No way to retry                                                         | Retry button on source warnings                                                                                                  | `fbd5874` |
| 4   | Search could take about 16s if thesvg did not respond                        | Two 8s attempts in a row, and search waited for every source            | 3s limit per source during search; the download carries on                                                                       | `1a286bc` |
| 5   | `mongo` showed Mongolia's flag first                                         | Flags and sign-in badges were in the catalog; no `mongo` alias          | Exclude both sets, add aliases                                                                                                   | `b8b1ad6` |
| 6   | Too many irrelevant results                                                  | Everything scoring above zero was returned                              | Cut weak matches, prefer alias targets then Azure/AWS, highlight alias hits                                                      | `b8b1ad6` |
| 7   | No way to measure source speed                                               | No tooling                                                              | `npm run bench`                                                                                                                  | `f551552` |
| 8   | AWS icons pasted as raw XML text                                             | Likely the leading `<?xml ...?>` line in AWS files                      | Omit it from the copied text only. The user reports AWS icons now paste correctly                                                | `6f04cf8` |
| 9   | Upstream data and aliases were trusted unchecked                             | Type casts only                                                         | Validate the thesvg index, SVG responses and `aliases.json`                                                                      | `59c3833` |
| 10  | Icon source was not visible                                                  | Not shown                                                               | "from thesvg / Iconify" on each tile                                                                                             | `59c3833` |
| 11  | `msft fabric`, `amazon s3` did not work as expected                          | Company names were not understood                                       | Company words (`msft`, `amzn`, `goog`...) can prefix an alias                                                                    | `6e6c284` |
| 12  | UI froze briefly on backspace; Network tab showed everything loading at once | Every result's SVG was fetched immediately; past searches were repeated | cache recent results and prefetch, Keep 50 recent searches, fetch ahead only the first 4 plus selected/hovered, lazy-load images | `3d7dfc4` |
| 13  | Browser SVG cache had no limit                                               | No cap                                                                  | Cap at 100 entries                                                                                                               | `98b50bd` |

## Behaviour to know about

- An invalid `aliases.json` stops the server from starting and lists the problems.
- Copied text can differ from the served file only by the removed XML declaration. Include this in any license review (AWS icons are labelled CC BY-ND).
- Search results from before a code change stay cached in an open page until reload.

## Still open

**Search**

- The cutoff hides some wanted icons: OpenSearch for `search`, CloudFront for `front`, PostgreSQL and MySQL for `sql`, Step Functions for `function`. A decision is pending on always keeping cloud service icons that contain the query.
- `node` does not put Node.js first. No Entra ID service icon was found for `aad`.

**Reliability**

- Copying one icon can still take up to 16s if the source does not respond.
- A successful but non-SVG response from jsDelivr gives an error instead of trying GitHub raw.

**Not verified**

- Paste details (editable vector or image, colors, size) and the target app: `docs/spike-clipboard.md` is still marked untested apart from the AWS note.
- The newest UI changes (highlight, source label, caching) have no reported browser check beyond the timings above.
- Docker build and Cloud Run deploy have not been run.
- The company-word and cache changes were not independently reviewed.
