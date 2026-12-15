#!/usr/bin/env bash
# Exercises the Long-Tail Radar demo path end to end against a running
# build. Run with DEMO_MODE=1 for determinism (no live API dependency,
# no quota spent) — this is what a judge following the README should do
# too if they don't have their own CoinGecko key handy.
#
# Usage:
#   npm run build
#   DEMO_MODE=1 npm run start -- -p 3099 &
#   ./scripts/smoke.sh http://localhost:3099
set -euo pipefail

BASE_URL="${1:-http://localhost:3099}"
FAIL=0

pass() { echo "PASS: $1"; }
fail() { echo "FAIL: $1"; FAIL=1; }

http_code() {
  curl -s -o /tmp/smoke-body.json -w "%{http_code}" "$1"
}

echo "== Smoke test: $BASE_URL =="

# 1. Radar page loads and mentions the product + disclaimer.
code=$(curl -s -o /tmp/smoke-home.html -w "%{http_code}" "$BASE_URL/")
if [ "$code" = "200" ] && grep -qi "Long-Tail Radar" /tmp/smoke-home.html; then
  pass "radar page (/) returns 200 and renders header"
else
  fail "radar page (/) — HTTP $code or missing header text"
fi

# 2. New-pools API returns a non-empty list with risk scores.
code=$(http_code "$BASE_URL/api/pools/new")
if [ "$code" = "200" ]; then
  pool_count=$(python3 -c "import json;d=json.load(open('/tmp/smoke-body.json'));print(len(d.get('pools',[])))" 2>/dev/null || echo 0)
  if [ "${pool_count:-0}" -gt 0 ]; then
    pass "/api/pools/new returns $pool_count pools"
  else
    fail "/api/pools/new returned 200 but zero pools"
  fi
else
  fail "/api/pools/new — HTTP $code"
fi

# Pick the first pool's address for the rest of the path.
ADDRESS=$(python3 -c "import json;d=json.load(open('/tmp/smoke-body.json'));print(d['pools'][0]['address'])" 2>/dev/null || echo "")
if [ -z "$ADDRESS" ]; then
  fail "could not extract a pool address from /api/pools/new — aborting remaining checks"
  echo "== $([ "$FAIL" = 0 ] && echo PASSED || echo FAILED) =="
  exit "$FAIL"
fi
echo "   using address: $ADDRESS"

# 3. Pool detail API returns pool + risk.
code=$(http_code "$BASE_URL/api/pools/$ADDRESS")
if [ "$code" = "200" ] && python3 -c "import json;d=json.load(open('/tmp/smoke-body.json'));assert 'pool' in d and 'risk' in d" 2>/dev/null; then
  pass "/api/pools/$ADDRESS returns { pool, risk }"
else
  fail "/api/pools/$ADDRESS — HTTP $code or missing pool/risk"
fi

# 4. Pool detail page renders.
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/pool/$ADDRESS")
[ "$code" = "200" ] && pass "pool detail page (/pool/$ADDRESS) returns 200" || fail "pool detail page — HTTP $code"

# 5. OHLCV route never fails (200 either way).
code=$(http_code "$BASE_URL/api/pools/$ADDRESS/ohlcv")
[ "$code" = "200" ] && pass "/api/pools/$ADDRESS/ohlcv returns 200 (candles or unavailable)" || fail "/api/pools/$ADDRESS/ohlcv — HTTP $code"

# 6. Risk-card image: the D1 acceptance check — real PNG, not a 200-but-corrupt body.
card_headers=$(curl -s -D - -o /tmp/smoke-card.png "$BASE_URL/api/card/$ADDRESS")
card_code=$(echo "$card_headers" | head -1 | awk '{print $2}')
content_type=$(echo "$card_headers" | grep -i "^content-type:" | tr -d '\r' | awk '{print $2}')
byte_size=$(wc -c < /tmp/smoke-card.png | tr -d ' ')
file_type=$(file -b /tmp/smoke-card.png 2>/dev/null || echo "unknown")
if [ "$card_code" = "200" ] && [ "$content_type" = "image/png" ] && [ "${byte_size:-0}" -gt 1000 ] && echo "$file_type" | grep -qi "PNG image data"; then
  pass "/api/card/$ADDRESS returns a real PNG ($byte_size bytes)"
else
  fail "/api/card/$ADDRESS — code=$card_code content-type=$content_type bytes=$byte_size file=$file_type"
fi

# 7. Embed widget renders and stays framable (permissive CSP on this path only).
embed_headers=$(curl -s -D - -o /tmp/smoke-embed.html "$BASE_URL/embed/$ADDRESS")
embed_code=$(echo "$embed_headers" | head -1 | awk '{print $2}')
if [ "$embed_code" = "200" ] && echo "$embed_headers" | grep -qi "content-security-policy: frame-ancestors \*"; then
  pass "/embed/$ADDRESS returns 200 with permissive frame-ancestors CSP"
else
  fail "/embed/$ADDRESS — HTTP $embed_code or missing permissive CSP header"
fi

# 8. Watchlist page loads (pin/unpin is client-side localStorage, not testable via curl).
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/watchlist")
[ "$code" = "200" ] && pass "watchlist page (/watchlist) returns 200" || fail "watchlist page — HTTP $code"

# 9. Methodology page renders every flag id.
code=$(curl -s -o /tmp/smoke-method.html -w "%{http_code}" "$BASE_URL/methodology")
if [ "$code" = "200" ] && grep -q "mint_freeze_authority" /tmp/smoke-method.html && grep -q "liquidity_vs_cohort" /tmp/smoke-method.html; then
  pass "methodology page (/methodology) returns 200 and lists the flags"
else
  fail "methodology page — HTTP $code or missing flag ids"
fi

echo "== $([ "$FAIL" = 0 ] && echo PASSED || echo FAILED) =="
exit "$FAIL"
