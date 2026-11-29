#!/usr/bin/env bash
# Security smoke test — calls every protected API directly and checks access is refused.
#
#   BASE=https://mahgulrathore.com \
#   CUSTOMER_EMAIL=test-customer@example.com CUSTOMER_PASSWORD='...' \
#   OTHER_ADDRESS_ID=<an address id belonging to a DIFFERENT customer>  (optional) \
#   bash scripts/security-check.sh
#
# Use a throwaway CUSTOMER account (never an admin). Read-only apart from logging that customer
# in: every write below is expected to be refused, and uses dummy ids.

set -u
BASE="${BASE:-https://mahgulrathore.com}"
PASS=0
FAIL=0

ok()   { PASS=$((PASS + 1)); echo "  PASS  $1"; }
bad()  { FAIL=$((FAIL + 1)); echo "  FAIL  $1"; }

# status <method> <path> [extra curl args...]
status() {
  local method="$1" path="$2"; shift 2
  local body=(--data '{}')
  for arg in "$@"; do [[ "$arg" == "--data" ]] && body=(); done # caller sent its own body
  curl -s -o /dev/null -w "%{http_code}" -X "$method" -H "Content-Type: application/json" \
    "${body[@]}" "$@" "$BASE$path"
}

expect() { # expect <allowed codes regex> <label> <method> <path> [curl args...]
  local want="$1" label="$2" method="$3" path="$4"; shift 4
  local got; got=$(status "$method" "$path" "$@")
  if [[ "$got" =~ ^($want)$ ]]; then ok "$label → $got"; else bad "$label → got $got, expected $want"; fi
}

USER_ROUTES=(
  "GET /api/addresses" "POST /api/addresses" "PUT /api/addresses/x" "DELETE /api/addresses/x"
  "GET /api/orders" "GET /api/users/me" "PUT /api/users/me"
  "POST /api/checkout/shipping-quote" "POST /api/checkout/tax-estimate" "POST /api/checkout/session"
)
ADMIN_ROUTES=(
  "GET /api/admin/customers" "PATCH /api/admin/customers/x"
  "GET /api/admin/inventory" "PUT /api/admin/inventory/x" "POST /api/admin/inventory/setup"
  "GET /api/admin/messages"
  "GET /api/admin/orders" "GET /api/admin/orders/x" "PATCH /api/admin/orders/x" "POST /api/admin/orders/x/refund"
  "GET /api/admin/warehouses" "POST /api/admin/warehouses" "PUT /api/admin/warehouses/x" "DELETE /api/admin/warehouses/x"
  "GET /api/categories/admin" "POST /api/categories" "PUT /api/categories/x" "DELETE /api/categories/x"
  "GET /api/products/admin" "POST /api/products" "GET /api/products/x" "PUT /api/products/x" "DELETE /api/products/x"
  "POST /api/upload"
)

echo "1. No login: every protected API must refuse (401/403)"
for r in "${USER_ROUTES[@]}" "${ADMIN_ROUTES[@]}"; do
  expect "401|403" "anonymous $r" ${r% *} ${r#* }
done

echo "2. Forged/invalid token must be refused"
FAKE="eyJhbGciOiJub25lIn0.eyJ1c2VySWQiOiJ4Iiwicm9sZSI6IkFETUlOIn0."
expect "401|403" "alg=none admin token on /api/admin/orders" GET /api/admin/orders -H "Authorization: Bearer $FAKE"

echo "3. Webhooks must reject unsigned calls (400)"
expect "400" "unsigned Stripe webhook" POST /api/webhooks/stripe
expect "400" "unsigned EasyPost webhook" POST /api/webhooks/easypost

echo "4. Public product data must not include internal cost prices"
for path in "/api/products?limit=5" "/api/categories"; do
  if curl -s "$BASE$path" | grep -q '"costPrice"'; then bad "costPrice exposed by $path"; else ok "no costPrice in $path"; fi
done

echo "5. Security headers"
HEADERS=$(curl -sI "$BASE/")
for h in strict-transport-security x-frame-options x-content-type-options referrer-policy; do
  if echo "$HEADERS" | grep -qi "^$h:"; then ok "header $h present"; else bad "header $h missing"; fi
done
if echo "$HEADERS" | grep -qi "^x-powered-by:"; then bad "x-powered-by is exposed"; else ok "x-powered-by hidden"; fi

if [[ -n "${CUSTOMER_EMAIL:-}" && -n "${CUSTOMER_PASSWORD:-}" ]]; then
  echo "6. Logged in as a CUSTOMER: admin APIs must refuse (403)"
  LOGIN=$(curl -s -X POST -H "Content-Type: application/json" \
    --data "{\"email\":\"$CUSTOMER_EMAIL\",\"password\":\"$CUSTOMER_PASSWORD\"}" "$BASE/api/auth/login")
  TOKEN=$(echo "$LOGIN" | sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p')
  if [[ -z "$TOKEN" ]]; then
    bad "customer login failed — check CUSTOMER_EMAIL / CUSTOMER_PASSWORD"
  else
    AUTH=(-H "Authorization: Bearer $TOKEN")
    for r in "${ADMIN_ROUTES[@]}"; do
      expect "403" "customer $r" ${r% *} ${r#* } "${AUTH[@]}"
    done

    if curl -s "$BASE/api/orders" "${AUTH[@]}" | grep -q '"costPrice"'; then
      bad "costPrice exposed in the customer's order history"
    else
      ok "no costPrice in /api/orders"
    fi

    LOC=$(curl -s -o /dev/null -w "%{redirect_url}" -b "accessToken=$TOKEN" "$BASE/login?redirect=https://example.com/")
    if [[ "$LOC" == https://example.com* ]]; then bad "open redirect to $LOC"; else ok "login redirect stays on site ($LOC)"; fi

    if [[ -n "${OTHER_ADDRESS_ID:-}" ]]; then
      echo "7. Another customer's address must be untouchable (404)"
      expect "404" "edit someone else's address" PUT "/api/addresses/$OTHER_ADDRESS_ID" "${AUTH[@]}" \
        --data '{"fullName":"x","phone":"1","addressLine1":"x","city":"x","state":"CA","postalCode":"90012","country":"US"}'
      expect "404" "delete someone else's address" DELETE "/api/addresses/$OTHER_ADDRESS_ID" "${AUTH[@]}"
      expect "404|409" "quote with someone else's address" POST /api/checkout/shipping-quote "${AUTH[@]}" \
        --data "{\"addressId\":\"$OTHER_ADDRESS_ID\",\"items\":[{\"variantId\":\"x\",\"quantity\":1}]}"
    else
      echo "7. (skipped — set OTHER_ADDRESS_ID to test cross-customer address access)"
    fi
  fi
else
  echo "6–7. (skipped — set CUSTOMER_EMAIL and CUSTOMER_PASSWORD for a test customer account)"
fi

echo
echo "Passed: $PASS   Failed: $FAIL"
[[ $FAIL -eq 0 ]]
