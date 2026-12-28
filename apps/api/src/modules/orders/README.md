# Order API

Apply migrations 001 and 002 to PostgreSQL and set `DATABASE_URL` before starting the API.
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
