---
name: shufersal
description: Shop Uri's own Shufersal Online account. Search products, read photos, deals, nutrition and ingredients, add by product code, pick a saved address, delivery window and saved card, place an order, edit one, or cancel one. Use when the user mentions Shufersal, שופרסל, a grocery order, or the supermarket cart.
---

# Shufersal

Unofficial. The account is the user's own. Money moves only when they explicitly say to place that order.

Use the MCP tools when they are registered (`search_products`, `get_product`, `add_to_cart`, and the rest). Otherwise run the CLI in `shufersal-mcp` (`npm run cart`, `npm run slot`). Do not invent a product code.

## Order flow

1. `search_products` with the Hebrew name. Show the user the rows that matter: name, brand, size, price, stock, and `promotion` when it is set. That field is the shelf deal ("השני ב-50%", "9 יח' ב-30 ₪").
2. `get_product` for the one they mean. It adds the photo URL, the nutrition table, ingredients, allergens and kosher. Open the image when the picture would change the choice.
3. `add_to_cart` with the `P_` code from that row. Never add a different product because the name was close.
4. `view_cart`. Change a line with `set_quantity`. Remove one with `remove_from_cart`.
5. `list_addresses`, then `choose_address` with the id they picked. Do not pick an address they did not name.
6. `list_delivery_slots`, then `choose_delivery_slot`. These windows are for the address from step 5.
7. `list_payment_methods`, then `choose_payment_method` with the id and type they picked. The label has the last four digits. Do not ask them to paste a full card number.
8. `review_checkout`. Read the summary back. `place_order` with `confirm: true` only after they say to place that order.

Weight and package items are not added. Say so and leave them out.

## Coupons

A deal printed on the product is already in `promotion`. `list_coupons` is a different list, the coupons on the account. `activate_coupon` needs `confirm: true` and a yes for that code.

## Edit and cancel

`list_orders` for the code.

- `cancel_order` with `confirm: true` only after they say to cancel that order. If Shufersal refuses, say so. Do not retry.
- `edit_order` with `confirm: true` loads that order into the cart and replaces what was there. Then change it and `place_order` to update it, again only if they say to.

## Login

If a tool says signed out, `login`. The password is already in the server env. Do not ask them to paste it into the chat.
