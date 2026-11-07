# Shufersal MCP

Private server for Uri's own Shufersal Online account. Unofficial, and not affiliated with Shufersal.

An agent can search the catalog, read a product (photo, deal, nutrition, ingredients), add it to the cart by its `P_` code, pick a saved address, a delivery window and a saved card, then place the order. It can also change the cart, load an existing order back into the cart, and cancel an order Shufersal still allows to be cancelled.

`place_order`, `cancel_order`, `edit_order` and `activate_coupon` run only when `confirm` is true, and only after you asked for that exact action. The password stays in `SHUFERSAL_PASSWORD`. It is never a tool argument.

Cart and login behavior started from [digitalbastard103/shufersal-cart](https://github.com/digitalbastard103/shufersal-cart) (MIT). The confirm click follows the sequence in eshaham/shufersal-automation (MIT). Address, card, coupon and cancel calls are the ones the Shufersal site itself makes.

## How an order goes

1. `search_products` with a Hebrew query. Each row has a `P_` code, price, stock, photo URL, the deal printed on the tile (for example "השני ב-50%" or "9 יח' ב-30 ₪"), and calories when the catalog has them.
2. `get_product` with that code. This is the full record: large photo, nutrition table, ingredients, allergens, kosher, and the longer promotion text.
3. `add_to_cart` with that same `P_` code. Ambiguous names are not guessed.
4. `view_cart`, then `set_quantity` or `remove_from_cart`.
5. `list_addresses`, then `choose_address` with the id you picked. Phone numbers are not returned.
6. `list_delivery_slots`, then `choose_delivery_slot`. The windows are for the address from step 5 (the account default until you choose one).
7. `list_payment_methods`, then `choose_payment_method`. You see the last four digits. A new card number is not accepted.
8. `review_checkout` stops on the confirm button. `place_order` with `confirm: true` clicks it and pays with the card from step 7.

Weight and package items are reported and not added. A 403 or a challenge stops the run and is not retried.

## Deals and coupons

Two different things:

- A deal on the product (second item half price, 9 for 30 shekels) is the `promotion` field from search and from `get_product`.
- `list_coupons` is the pile of coupons already clipped to the account. `activate_coupon` turns one on, and only with `confirm: true`.

## Change or cancel an order

- `list_orders` shows codes. `cancel_order` sends the site's own cancel. Shufersal rejects it once the order can no longer change.
- `edit_order` loads that order back into the cart (and replaces what was there). Change items, the window or the card, then `place_order` updates it while Shufersal still allows the edit.

## Tools

| | MCP tool |
|---|---|
| Log in from the server env, or a browser window | `login` |
| Search, then read one product | `search_products`, `get_product` |
| Add by `P_` code, fill a list, remember a choice | `add_to_cart`, `fill_cart_from_list`, `remember_choice` |
| Cart | `view_cart`, `set_quantity`, `remove_from_cart` |
| Past orders and saved lists | `list_orders`, `add_order_to_cart`, `list_saved_lists`, `add_saved_list_to_cart` |
| Address, window, card | `list_addresses`, `choose_address`, `list_delivery_slots`, `choose_delivery_slot`, `list_payment_methods`, `choose_payment_method` |
| Account coupons | `list_coupons`, `activate_coupon` |
| Pay, edit, cancel | `review_checkout`, `place_order`, `edit_order`, `cancel_order` |

The agent skill for this flow is `skills/shufersal/SKILL.md`.

## Quick start

Node.js 22.5+.

```bash
git clone https://github.com/urh/shufersal-mcp.git
cd shufersal-mcp
npm install
cp .env.example .env
```

Put `SHUFERSAL_USERNAME` and `SHUFERSAL_PASSWORD` in `.env` or in the server secret store. The recorded login (October 2026) needed no captcha and no SMS. If Shufersal starts asking for one, login fails and is not retried.

```bash
npm run login
npm run cart
```

## Logging in

After login, cart calls are plain HTTP with the saved session (`sessions/shufersal-cookies.json`, gitignored). Checkout opens Chrome with those cookies and types the password from the env again, because the site asks for it.

| Option | How |
|---|---|
| Stored username and password | `SHUFERSAL_USERNAME` and `SHUFERSAL_PASSWORD`. Works on a headless server. |
| Browser | `npm run login -- --browser` on a machine with Chrome. |
| Import a session | `npm run session -- export s.json` on a machine that is logged in, then import it on the server. |

The password is sent only to Shufersal's login form and the checkout password box. The MCP tools never receive it.

## MCP

```json
{ "mcpServers": { "shufersal": { "command": "node", "args": ["<path-to-repo>/bin/shufersal-mcp.mjs"] } } }
```

The server speaks MCP over stdio, so the assistant runs on the same machine. `place_order` spends money and is called only after you say to place that order.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `SHUFERSAL_USERNAME`, `SHUFERSAL_PASSWORD` | | Login, and the checkout password prompt. |
| `SHUFERSAL_TRANSPORT` | `http` | `browser` runs every request inside Chrome. |
| `SHUFERSAL_COOKIE_FILE` | `sessions/shufersal-cookies.json` | Saved session. |
| `SHUFERSAL_BROWSER_CHANNEL` | `chrome` | `chrome` or `msedge`. |
| `SHUFERSAL_HEADLESS` | `1` | Browser login starts hidden. |
| `SHUFERSAL_REQUEST_DELAY_MS` | `1200` | Pause between searches. |

More detail: `docs/SHUFERSAL-API.md`, `docs/DEPLOYMENT.md`, `docs/ARCHITECTURE.md`.

## License

MIT. See [LICENSE](LICENSE).
