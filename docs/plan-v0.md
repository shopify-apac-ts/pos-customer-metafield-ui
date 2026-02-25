# POS Customer Metafield UI Extension

## Current State

The project is a scaffolded Shopify POS UI extension (`customer-metafield-block`) that currently targets **product details** (`pos.product-details.*`). It uses Preact and `@shopify/ui-extensions`.

## Architecture

The extension will use three POS UI extension targets on the **Customer Details** screen:

```mermaid
flowchart TD
    subgraph customerDetails [Customer Details Screen]
        Block["Block (pos.customer-details.block.render)\nDisplays metafield values read-only\nwith Edit button"]
        MenuItem["Menu Item (pos.customer-details.action.menu-item.render)\nAdds 'Edit Metafields' to action menu"]
    end

    subgraph modal [Modal]
        Action["Action (pos.customer-details.action.render)\nFull-screen edit form with\nTextField + TextArea + Save button"]
    end

    Block -->|"shopify.action.presentModal()"| Action
    MenuItem -->|"shopify.action.presentModal()"| Action
    Action -->|"fetch('shopify:admin/api/graphql.json')\nmetafieldsSet mutation"| AdminAPI["Shopify Admin GraphQL API"]
    Block -->|"fetch('shopify:admin/api/graphql.json')\ncustomer query"| AdminAPI
```

### Key design decisions

- **Direct API Access** (available since POS 10.6.0 for extensions targeting >= 2025-07) allows GraphQL Admin API calls directly from the extension without a backend. The extension already targets API version `2026-01`, so this works out of the box.
- The **block** target (15 components) is used for read-only display -- it supports `s-text`, `s-button`, `s-badge`, etc. but NOT form inputs.
- The **action** target (34 components) is the modal that provides `s-text-field`, `s-text-area`, and other form elements for editing.
- `shopify.customer.id` from the Customer API gives a numeric ID; we construct the GID as `gid://shopify/Customer/${id}` for GraphQL queries.

### Metafield details

| Field         | Namespace | Key             | Assumed type             |
| ------------- | --------- | --------------- | ------------------------ |
| State         | `custom`  | `state`         | `single_line_text_field` |
| Conversations | `custom`  | `conversations` | `multi_line_text_field`  |

---

## Changes Required

### 1. Update app access scopes (shopify.app.toml)

Set `scopes = "read_customers,write_customers"` so the app can read/write customer metafields. These scopes get registered on deploy + install.

### 2. Reconfigure extension targets (extensions/customer-metafield-block/shopify.extension.toml)

Replace the two `pos.product-details.*` targets with three customer-details targets:

```toml
[[extensions.targeting]]
module = "./src/Block.jsx"
target = "pos.customer-details.block.render"

[[extensions.targeting]]
module = "./src/MenuItem.jsx"
target = "pos.customer-details.action.menu-item.render"

[[extensions.targeting]]
module = "./src/Action.jsx"
target = "pos.customer-details.action.render"
```

### 3. Update type declarations (extensions/customer-metafield-block/shopify.d.ts)

Update the module declarations to reference the new customer-details target types instead of the product-details types.

### 4. Create shared GraphQL helpers (extensions/customer-metafield-block/src/api.js)

Encapsulate the two GraphQL operations:

- **`fetchCustomerMetafields(customerId)`** -- Queries the Admin API for the customer's `custom.state` and `custom.conversations` metafields using the `customer(id:)` query with a `metafields(keys:)` filter.
- **`saveCustomerMetafields(customerId, state, conversations)`** -- Calls `metafieldsSet` mutation with the two metafield values, constructing the GID from the numeric `shopify.customer.id`.

Both use `fetch('shopify:admin/api/graphql.json', { method: 'POST', body: ... })`.

### 5. Rewrite Block.jsx (extensions/customer-metafield-block/src/Block.jsx)

- On mount, call `fetchCustomerMetafields(shopify.customer.id)` to load values.
- Render an `s-pos-block` with heading "Customer Metafields":
  - Display "State" and "Conversations" values as `s-text` elements.
  - Show a loading state while fetching.
  - Include an "Edit" `s-button` in `slot="secondary-actions"` that calls `shopify.action.presentModal()`.

### 6. Create MenuItem.jsx (extensions/customer-metafield-block/src/MenuItem.jsx)

Simple button component that renders `<s-button onClick={() => shopify.action.presentModal()} />` -- this adds an "Edit Metafields" entry in the customer details overflow menu.

### 7. Rewrite Action.jsx (extensions/customer-metafield-block/src/Action.jsx)

Full-screen modal with an edit form:

- On mount, fetch current metafield values as defaults.
- Render `s-page` with heading "Edit Customer Metafields" containing:
  - `s-text-field` for "State" (single-line).
  - `s-text-area` for "Conversations" (multi-line).
  - "Save" `s-button` that calls `saveCustomerMetafields(...)`, shows a success toast via `shopify.toast.show()`, and closes the modal.
- Handle loading and error states with `s-spinner` / `s-banner`.

### 8. Update locale files

Update en.default.json and fr.json with new translation keys for field labels, headings, buttons, and messages.

---

## Testing

1. Run `npm run dev` to start the dev server.
2. Open the POS app on a mobile device, log in to the dev store `dev-nobu-beer-store.myshopify.com`.
3. Navigate to a customer's details screen.
4. Verify the block displays the current metafield values (or empty state if unset).
5. Tap "Edit" to open the modal, change values, save, and confirm the toast appears.
6. Verify the block refreshes to show updated values.

**Prerequisite**: The two metafield definitions (`customer.custom.state` and `customer.custom.conversations`) should exist in the store's metafield settings. If not, the `metafieldsSet` mutation will create them automatically, but explicit definitions give better Admin UI support.
