# Opening the bridge shop

The shop (shop.html, product.html, cart.html, order.html, shop-admin.html) is live but **closed**: people can browse and
fill a cart, and checkout switches on by itself once the four secrets below are set on the Worker. Nothing is stocked:
Printful prints and ships each order, Stripe takes the payment, and the profit is the difference.

## 1. Printful (free)

1. Sign up at printful.com and add a billing card (Settings → Billing). Printful charges it for each order's base cost and
   shipping when the order goes into production. Add a resale certificate there if you have one, or Printful adds sales tax.
2. Stores → **Add store** → **Manual order platform / API**. Name it "Only Bridges".
3. Go to developers.printful.com → **Your tokens** → **Create token**: access to that store, scopes *orders*, *webhooks*,
   *shipping rates* (or all). Copy the token (it's shown once).

## 2. Stripe (you already have an account)

1. Dashboard → Developers → **API keys** → copy the **Secret key** (`sk_live_…`; or `sk_test_…` to try it first with test cards).
2. Developers → **Webhooks** → **Add endpoint**:
   - URL: `https://onlybridges-wall.jcali0351.workers.dev/store/stripe`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`
   - Copy the endpoint's **Signing secret** (`whsec_…`).

## 3. Put the four secrets on the Worker

From `tools/wall-worker`, run each and paste the value when asked (never put them in a file):

```
npx wrangler secret put STRIPE_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npx wrangler secret put PRINTFUL_KEY
npx wrangler secret put PRINTFUL_HOOK
```

PRINTFUL_HOOK is any long random string you make up (at least 16 letters and digits); it keeps Printful's notifications
private. (On Windows PowerShell, type the value at the prompt rather than piping it in: piping adds an invisible character.)

## 4. Switch on shipping notifications

Open `shop-admin.html` on the site, enter the moderator key and press **Register the Printful webhook**. From then on the
shop marks orders shipped and emails customers their tracking number.

## 5. Your first orders

Orders arrive at Printful as **drafts**: nothing is printed or charged until you confirm them, in Printful's Orders page or
with **Confirm for printing** in shop-admin.html. Check the first few print files there. When you're happy, switch to
automatic production by adding this to `wrangler.toml` under `[vars]` and deploying:

```
STORE_CONFIRM = "auto"
```

## Good to know

- **Prices** are in `tools/build_store.py` (PRODUCTS, SHIRT_PRICE). It refuses any price less than $5 above Printful's cost.
  Change them, run `python tools/build_store.py`, deploy the Worker and run the installer.
- **Margins today** (before shipping, which customers pay at cost): T-shirt $29 vs $11.92, mug $19 vs $6.07,
  magnet 3″ $9 vs $3.39, poster 18×24 $39 vs $13.15, framed 18×24 $99 vs $46.30. Stripe takes about 2.9% + 30¢.
- **Sales tax (Stripe Tax)**: the shop asks Stripe to calculate tax on every order, on the shipping address, with the right
  category for each item (shirts as clothing, mugs, magnets and posters as general goods, and shipping). To switch it on in
  Stripe: Dashboard → **Tax** → **Settings**: add your business address (the origin) and turn on Stripe Tax; then **Tax →
  Registrations**: add each state or country where you're registered to collect tax. Stripe only charges tax where you've
  added a registration (it shows where you're getting close to needing one). Until Tax is set up, orders go through
  without tax. To turn tax off on purpose, add `STRIPE_TAX = "0"` under `[vars]`.
- **Refunds and reprints**: refund in Stripe; ask Printful for a reprint of damaged or misprinted items (they cover
  their own mistakes).
- **Emails** (order confirmed, shipped) go through the same Resend account as the bridge alerts.
- **Designs** are drawn from each bridge's data in `tools/store/art.src.js` (three styles, 13 bridge types). After changing
  it, run `python tools/build_store.py` and bump `ART_V` in `tools/wall-worker/store.js`.
