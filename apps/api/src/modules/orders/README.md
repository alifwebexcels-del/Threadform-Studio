# Order API

Apply migrations 001 through 004 to PostgreSQL and set `DATABASE_URL` before starting the API.
Run `npm run build --workspace=@apparel/api` followed by `npm run start --workspace=@apparel/api`.
The default port is 4000.

## Submit

POST `/orders` with a JSON body such as

```json
{
  "userId": "1",
  "designId": "2",
  "currency": "USD",
  "sizeQuantities": { "S": 4, "M": 6 },
  "addonCodes": []
}
```

IDs are PostgreSQL bigint strings. The response includes the unique orderId and calculated quote.
The catalog must contain the design, sizes, selected add-ons and currency rate.
Add-ons are priced per garment. Totals use the current per-size USD prices and manual FX rate,
rounded half up to two decimal places.

## Transition and resubmit

PATCH `/orders/:orderId/status` with `{"status":"AWAITING_PAYMENT_CONFIRMATION"}`.
Rejection requires `{"status":"REJECTED","reason":"Revise artwork"}`.
The normal sequence follows the SRS. Rejection is allowed before cutting.
POST `/orders/:orderId/resubmit` with changed submission fields, or `{}` to reuse them.
Resubmission archives the rejected quote and design, recalculates from the current catalog
and FX rates, and returns the order to PENDING in one transaction.

Authentication and authorization are deferred as requested. This API is intended for local development
until identity and access controls are integrated. Existing orders without a recorded quote snapshot
cannot be resubmitted through this endpoint.

## Documents and CSV

- GET `/orders/:orderId/quote.pdf`
- GET `/orders/:orderId/invoice.pdf`
- GET `/orders/:orderId/tech-pack.pdf`
- PATCH `/orders/:orderId/quote-expiration` with `{"expiresOn":"2027-01-31"}`
- GET `/orders/export.csv`, optionally with `?status=PENDING`

New quotes expire after 14 days by default. The expiration endpoint changes the date for an individual order.
Customer totals use the FX rate recorded in the quote snapshot. The invoice reflects that amount and does not indicate payment.
CSV uses UTF-8 with a BOM and RFC-style quoted cells.

Tech packs use the template, zones and design recorded at submission. For production colors, the design's
`vector_state.production.colors` may contain entries such as
`{"hex":"#164e63","pantone":"PANTONE 303 C","cmyk":[77,20,0,61]}`.
Zone geometry may include `xMm` and `yMm` coordinates. Missing values are marked as unavailable;
RGB-derived CMYK values are labeled approximate. The preview supports the studio's layer structure
and is schematic. Confirm colors and coordinates before manufacturing.

## Payments and notifications

POST `/orders/:orderId/payments` with a decimal amount in the order currency.

```json
{"amount":"50.00","reference":"BANK-123","recordedBy":"Operator name"}
```

Each confirmation creates a payment record and a business audit entry in the same transaction.
Duplicate references and payments exceeding the outstanding balance are rejected.
The recorder name is supplied manually while authentication is deferred.
Submission, status changes, resubmission and payment confirmations enqueue email notifications.
Configure `RESEND_API_KEY` and `EMAIL_FROM` to enable delivery. Failed messages remain in
`notification_outbox` for retry or inspection after five attempts.
