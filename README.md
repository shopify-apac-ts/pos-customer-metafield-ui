# Shopify App Template - Extension only

This is a template for building an [extension-only Shopify app](https://shopify.dev/docs/apps/build/app-extensions/build-extension-only-app). It contains the basics for building a Shopify app that uses only app extensions.

This template doesn't include a server or the ability to embed a page in the Shopify Admin. If you want either of these capabilities, choose the [Remix app template](https://github.com/Shopify/shopify-app-template-remix) instead.

Whether you choose to use this template or another one, you can use your preferred package manager and the Shopify CLI with [these steps](#installing-the-template).

## Benefits

Shopify apps are built on a variety of Shopify tools to create a great merchant experience. The [create an app](https://shopify.dev/docs/apps/getting-started/create) tutorial in our developer documentation will guide you through creating a Shopify app.

This app template does little more than install the CLI and scaffold a repository.

## Getting started

### Requirements

1. You must [download and install Node.js](https://nodejs.org/en/download/) if you don't already have it.
1. You must [create a Shopify partner account](https://partners.shopify.com/signup) if you don’t have one.
1. You must create a store for testing if you don't have one, either a [development store](https://help.shopify.com/en/partners/dashboard/development-stores#create-a-development-store) or a [Shopify Plus sandbox store](https://help.shopify.com/en/partners/dashboard/managing-stores/plus-sandbox-store).

### Installing the template

This template can be installed using your preferred package manager:

Using yarn:

```shell
yarn create @shopify/app
```

Using npm:

```shell
npm init @shopify/app@latest
```

Using pnpm:

```shell
pnpm create @shopify/app@latest
```

This will clone the template and install the required dependencies.

#### Local Development

[The Shopify CLI](https://shopify.dev/docs/apps/tools/cli) connects to an app in your Partners dashboard. It provides environment variables and runs commands in parallel.

You can develop locally using your preferred package manager. Run one of the following commands from the root of your app.

Using yarn:

```shell
yarn dev
```

Using npm:

```shell
npm run dev
```

Using pnpm:

```shell
pnpm run dev
```

Open the URL generated in your console. Once you grant permission to the app, you can start development (such as generating extensions).

## Developer resources

- [Introduction to Shopify apps](https://shopify.dev/docs/apps/getting-started)
- [App extensions](https://shopify.dev/docs/apps/build/app-extensions)
- [Extension only apps](https://shopify.dev/docs/apps/build/app-extensions/build-extension-only-app)
- [Shopify CLI](https://shopify.dev/docs/apps/tools/cli)

---

## pos-metafield-ui: Customer Metafield Editor for Shopify POS

### Talk Track

This app brings customer metafield management directly into the Shopify POS terminal. Retail staff can view and edit custom customer data -- such as interaction state and conversation history -- without leaving the POS interface or switching to the Shopify Admin.

The extension renders an inline block on the POS Customer Details screen showing the current values of two customer metafields ("state" and "conversations"), along with a customer image resolved from a `file_reference` metafield. Tapping "Edit" opens a full-screen modal where staff can update these fields. The "state" field dynamically renders as a choice list when the metafield definition includes validation choices, or falls back to a free-text input. The "conversations" field uses a multi-line text area. An "Overwrite with Admin value" button lets staff pull the latest values from the Shopify Admin at any time.

Under the hood, the app uses **Direct API Access** (`shopify:admin/api/graphql.json`) to query and mutate customer metafields via the GraphQL Admin API directly from the extension -- no backend server required. It queries `metafieldDefinitions` to dynamically discover validation choices, resolves `file_reference` metafields to CDN image URLs via GraphQL inline fragments on `MediaImage`, and handles `list.*` metafield types by encoding/decoding JSON arrays transparently.

The entire app was built iteratively with AI (Claude) through a conversational development process: scaffolding the extension, reconfiguring targets, writing GraphQL queries, debugging Direct API Access behavior, handling type-specific value encoding, learning POS UI component constraints (e.g., single secondary action per block), and optimizing the layout. Each issue discovered during live POS testing was diagnosed and resolved in real-time through the conversation.

**Key technologies:** Preact, Shopify POS UI Extensions (2026-01), Polaris Web Components, GraphQL Admin API, Direct API Access, i18n (EN/JA).

---

### Technical Deep Dive

#### Project Structure

```
pos-metafield-ui/
├── shopify.app.toml                 # App config: client_id, scopes, API version
├── package.json                     # Workspace root with npm workspaces
├── docs/
│   └── plan-v0.md                   # Original development plan
└── extensions/
    └── customer-metafield-block/
        ├── shopify.extension.toml   # Extension targets and module mappings
        ├── shopify.d.ts             # TypeScript declarations for shopify global
        ├── package.json             # Extension dependencies (preact, @shopify/ui-extensions)
        ├── locales/
        │   ├── en.default.json      # English translations (default)
        │   └── ja.json              # Japanese translations
        └── src/
            ├── api.js               # GraphQL queries, mutations, and helpers
            ├── Block.jsx            # Inline block on Customer Details screen
            ├── MenuItem.jsx         # Action menu button in Customer Details
            └── Action.jsx           # Full-screen modal for editing metafields
```

#### File Descriptions

| File | Purpose |
|------|---------|
| `shopify.app.toml` | App-level configuration: registers `read_customers`, `write_customers`, `read_files` access scopes |
| `shopify.extension.toml` | Maps three POS UI extension targets to their JSX modules |
| `api.js` | Shared GraphQL layer: `fetchCustomerMetafields` (query) and `saveCustomerMetafields` (mutation), with `list.*` type encoding, definition validation discovery, and `file_reference` image resolution |
| `Block.jsx` | Read-only `s-pos-block` displaying state and conversations, with a single "Edit" secondary action button |
| `MenuItem.jsx` | Renders `s-button` in the customer details action menu to open the edit modal |
| `Action.jsx` | Full-screen `s-page` modal: customer image at top, choice list or text field for state, text area for conversations, "Overwrite with Admin value" and "Push to database" buttons |

#### Architecture Diagram

```mermaid
flowchart TD
    subgraph posApp [Shopify POS App]
        subgraph customerScreen [Customer Details Screen]
            Block["Block.jsx\ns-pos-block\nRead-only display"]
            MenuItem["MenuItem.jsx\ns-button in action menu"]
        end

        subgraph modal [Full-Screen Modal]
            Action["Action.jsx\ns-page with s-scroll-box\nImage + Choice list + Text area\n+ Overwrite / Push buttons"]
        end
    end

    Block -->|"shopify.action.presentModal()"| Action
    MenuItem -->|"shopify.action.presentModal()"| Action

    subgraph shopifyBackend [Shopify Backend]
        AdminAPI["GraphQL Admin API\nshopify:admin/api/graphql.json"]
        MetafieldDefs["Metafield Definitions\nvalidations / choices"]
        CustomerData["Customer Metafields\nstate, conversations, image"]
    end

    Block -->|"CustomerMetafields query"| AdminAPI
    Action -->|"CustomerMetafields query"| AdminAPI
    Action -->|"MetafieldsSet mutation"| AdminAPI
    AdminAPI --- MetafieldDefs
    AdminAPI --- CustomerData
```

#### Data Flow

```mermaid
sequenceDiagram
    participant Staff as POS Staff
    participant Block as Block.jsx
    participant Action as Action.jsx
    participant API as api.js
    participant GQL as Admin GraphQL API

    Staff->>Block: Opens Customer Details
    Block->>API: fetchCustomerMetafields(id)
    API->>GQL: CustomerMetafields query
    GQL-->>API: state, conversations, image, stateDefinition
    API-->>Block: Parsed values + choices + imageUrl
    Block-->>Staff: Displays state, conversations

    Staff->>Block: Taps "Edit"
    Block->>Action: shopify.action.presentModal()
    Action->>API: fetchCustomerMetafields(id)
    API->>GQL: CustomerMetafields query
    GQL-->>API: Values + choices + imageUrl
    API-->>Action: Populates form

    Staff->>Action: Selects state, edits conversations
    Staff->>Action: Taps "Push to database"
    Action->>API: saveCustomerMetafields(id, state, conversations)
    API->>GQL: MetafieldsSet mutation
    GQL-->>API: Success / userErrors
    API-->>Action: Result
    Action-->>Staff: Toast notification
```

#### Customer Metafields

| Key | Namespace | Type | Description | POS Behavior |
|-----|-----------|------|-------------|-------------|
| `state` | `custom` | `list.single_line_text_field` | Customer interaction state with choice validation | Rendered as `s-choice-list` with options pulled from metafield definition validations; values stored as JSON arrays |
| `conversations` | `custom` | `multi_line_text_field` | Free-text conversation history | Rendered as `s-text-area` for multi-line editing |
| `image` | `custom` | `file_reference` | Customer photo or avatar | Resolved via `MediaImage` GraphQL inline fragment to CDN URL; displayed as `s-image` (read-only, 200px height) |

#### POS UI Extension Targets

| Target | Module | Component | Purpose |
|--------|--------|-----------|---------|
| `pos.customer-details.block.render` | Block.jsx | `s-pos-block` | Inline read-only display on customer details screen (15 supported components) |
| `pos.customer-details.action.menu-item.render` | MenuItem.jsx | `s-button` | Adds "Edit Metafields" entry to the customer details overflow menu (1 supported component) |
| `pos.customer-details.action.render` | Action.jsx | `s-page` | Full-screen scrollable modal with form inputs, image display, and save actions (34 supported components) |

#### Polaris Web Components Used

- **Layout:** `s-page`, `s-scroll-box`, `s-pos-block`, `s-section`, `s-box`
- **Forms:** `s-choice-list` + `s-choice`, `s-text-field`, `s-text-area`
- **Actions:** `s-button`
- **Content:** `s-text`, `s-heading`
- **Media:** `s-image`
- **Feedback:** `s-spinner`, `s-banner`, `s-badge`

#### Access Scopes

| Scope | Purpose |
|-------|---------|
| `read_customers` | Query customer metafields via GraphQL Admin API |
| `write_customers` | Mutate customer metafields via `metafieldsSet` |
| `read_files` | Resolve `file_reference` metafields to `MediaImage` CDN URLs |

#### Deployment

```bash
npm run deploy    # Deploys extension to Shopify (no server needed)
```

After deployment, the extension runs on Shopify's infrastructure. No CLI or dev server is required. Install the app on your store and the POS extension appears automatically on the Customer Details screen.

#### Key Lessons Learned

- **Direct API Access** (`shopify:admin/api/graphql.json`) works in POS UI extensions targeting API version 2025-07+. Do not set `Content-Type` headers -- the protocol handler manages this internally.
- **`s-pos-block` supports only one `slot="secondary-actions"` element.** Multiple buttons in this slot will not render. Use the block body for additional buttons.
- **`list.*` metafield types** store values as JSON arrays. Sending a plain string to a `list.single_line_text_field` will fail with "invalid JSON". Always encode as `JSON.stringify([value])`.
- **The singular `metafield(namespace, key)` accessor** is more reliable than the plural `metafields(keys: [...])` connection for fetching specific metafields.
- **`file_reference` resolution** requires the `read_files` scope and an inline fragment (`... on MediaImage { image { url } }`) on the `reference` field.
- **`s-page` `primaryAction` prop** does not work in POS Polaris Web Components. Use an explicit `s-button` inside the page content instead.
