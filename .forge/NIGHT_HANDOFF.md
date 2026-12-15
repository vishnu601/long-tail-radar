# Night handoff — Long-Tail Radar (written ~22:50 IST, 15 Dec 2026)

**DEADLINE: ~05:29 IST, 16 Dec 2026** (Superteam Earn countdown; check it live).

**Single most important next action:** push the public repo and deploy to
Vercel, then submit on Superteam Earn with at least the live URL and repo URL.
A submission with no video beats no submission. You can usually edit until
the deadline.

## Verified tonight (all passed)
| Check | Result |
|---|---|
| `npm test` | PASS, 49/49 |
| `DEMO_MODE=1 npm run build` | PASS, 10 routes, clean |
| `DEMO_MODE=1 bash scripts/smoke.sh` on port 3217 | PASS, 9/9 checks |
| `git grep "CG-"` | PASS, no matches |
| CoinGecko key pattern in full git history | PASS, 0 matches |
| Actual `.env` key value in tracked files, history, `.next/` | PASS, not found |
| `.env` tracked? | PASS, untracked; ignored by `.gitignore:1` |
| `NEXT_PUBLIC_` usage | PASS, none; key read only in `lib/coingecko.ts` (server) |
| Other secret patterns, `/Users/` path leaks in tracked files | PASS, none |

## Ready (committed in "forge: night handoff")
- `docs/SUBMISSION.md`: all fields filled except the URL fields (`[ FILL IN ]`: live URL, repo URL, X post links, optional embed page, video URL).
- `docs/screenshots/`: `radar.png`, `pool-detail.png`, `risk-card.png`, `embed.png` (real DEMO_MODE renders; README already links them).
- `docs/X_POSTS.md`: 3 drafts + 3 short (<280 char) versions, real snapshot examples, ending in `[LIVE_URL]`.
- `docs/VIDEO_CHECKLIST.md`: 90-second shot list with timings and pre-opened tabs.

## Things to know
- **Demo script correction:** in the snapshot, all 20 pools have mint/freeze authority *revoked*. Don't say "creator can still mint" in the video. `docs/VIDEO_CHECKLIST.md` has the corrected lines.
- The radar list and the pool detail page can show slightly different liquidity for the same pool in DEMO_MODE (different recorded snapshot files, e.g. Kiwito $1,826 vs $1,305). Minor; not fixed.
- The cohort flag message can read "only 186.9% of its FDV" for healthy pools. Copy quirk; not fixed.
- This file lives in `.forge/` (normally excluded via `.git/info/exclude`) and was force-added, so it will be in the public repo when you push. It has no secrets. To keep it private: `git rm --cached .forge/NIGHT_HANDOFF.md && git commit -m "untrack handoff"` before pushing.
- `gh` is installed and logged in. The Vercel CLI is not installed; use the Vercel web dashboard (Import Git Repository).

## Remaining steps, in order (each needs your yes)

**1. Create the public GitHub repo and push** (~2 min)
Repo name: `long-tail-radar`. From `~/dev/night-forge/projects/long-tail/workspace`:
```bash
git status --short && git ls-files | grep -n "\.env$"   # expect: no .env line
```
```bash
gh repo create long-tail-radar --public --source=. --remote=origin --push
```

**2. Deploy on Vercel** (~5 min, web dashboard)
Project name: `long-tail-radar`. Import the GitHub repo, framework Next.js (auto-detected).
Env var NAMES to set (values from your own `.env`, typed into Vercel only):
- `COINGECKO_API_KEY`
- `COINGECKO_API_PLAN` (= `demo`)
- optional `SOLANA_RPC_URL`
Never prefix any of them with `NEXT_PUBLIC_`. After deploy, click through `/`, a pool, `/methodology`, `/api/card/<address>`, `/embed/<address>`.
If live data misbehaves, set `DEMO_MODE=1` in Vercel and redeploy; it serves the recorded snapshot with a visible badge.

**3. Put URLs into `docs/SUBMISSION.md`** (live URL, repo URL), commit, `git push`.

**4. Submit on Superteam Earn NOW** with live URL + repo URL + text from `docs/SUBMISSION.md`. Screenshot the confirmation and countdown.

**5. Record the video** per `docs/VIDEO_CHECKLIST.md`, upload, edit the submission to add the link.

**6. Post on X** from `docs/X_POSTS.md` (replace `[LIVE_URL]`, attach card images), then add the post links to the submission.

If time is short, stop after step 4. Steps 5-6 improve the score but are not worth missing the deadline.
