# OnChain Radar — Multi-chain EVM Telemetry

A focused Web3 dashboard to **inspect any EVM address** across **Base, Arbitrum, Optimism, and Base Sepolia** — native balance, outgoing transaction count (nonce), and live block telemetry — with an on-brand wallet connection experience.

> Built as a **Web3 proof of work**: clean architecture, real on-chain reads via wagmi/viem, custom UI (no drop-in wallet modal), and production-ready Next.js 16 setup.

---

## Features

- **Address Intel (no wallet required):** paste a `0x…` address **or an ENS name** (e.g. `vitalik.eth`), or use Quick Targets — no wallet needed.
- **ENS identity:** reverse-resolves the primary ENS name and avatar (via Ethereum mainnet).
- **ERC-20 balances:** tracked USDC / USDT / WETH / DAI per chain, read in a single **multicall**.
- **Multi-chain:** Base, Arbitrum, Optimism, Base Sepolia — plus live **gas price** and block height.
- **Wallet connect:** injected wallets (MetaMask, Rabby, any EIP-6963 wallet) and **WalletConnect** (QR / mobile) via a custom modal.
- **Robust states:** loading, RPC error, invalid-address validation, copy-to-clipboard.
- **Accessible modal:** `role="dialog"`, `aria-modal`, Escape-to-close, focus move/restore.
- **Dark, terminal-inspired UI** with ambient grid, glow, and responsive layout.

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | **Next.js 16** (App Router, Turbopack) |
| UI | **React 19**, **Tailwind CSS v4** |
| Web3 | **wagmi v3**, **viem**, WalletConnect |
| State/data | **@tanstack/react-query** |
| Language | **TypeScript** (strict) |
| Lint | ESLint (next/core-web-vitals + TS) |

## Architecture

```
src/
├─ app/
│  ├─ layout.tsx        # metadata, dark shell, Providers
│  ├─ page.tsx          # the radar UI (client component)
│  └─ globals.css       # Tailwind v4 + theme tokens (system fonts)
├─ components/
│  └─ Providers.tsx     # WagmiProvider + QueryClientProvider (+ boot skeleton)
├─ lib/
│  └─ empty-module.ts   # stub for optional connector SDKs (see Notes)
└─ wagmi.ts             # chains, connectors, transports, ssr:true

Flow:  Address input / connected account
        └─> wagmi hooks (useBalance, useTransactionCount, useBlockNumber)
              └─> viem transports (HTTP RPC per chain)
                    └─> rendered telemetry cards
```

## Getting Started

### 1) Prerequisites
- Node.js 20+ (tested with Node 22)
- npm

### 2) Install & configure
```bash
npm install
cp .env.example .env.local
```
Set your WalletConnect/Reown project id in `.env.local`:
```
NEXT_PUBLIC_WC_PROJECT_ID=your_project_id
```
> Injected wallets work without it. WalletConnect QR needs a valid project id (get one free at https://cloud.reown.com).

### 3) Run
```bash
npm run dev      # http://localhost:3000
npm run build    # production build (type-checks + static prerender)
npm run start    # serve the production build
npm run lint
```

## Usage
1. Click **Connect Wallet**, or paste an EVM address / **ENS name** / pick a **Quick target**.
2. Choose a chain (Base / Arbitrum / Optimism / Base Sepolia).
3. Read **native balance**, **nonce**, **live block**, **gas price**, and **tracked ERC-20 balances**; hit **Sync** to refresh.

## Environment Variables
| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_WC_PROJECT_ID` | For WalletConnect | Reown/WalletConnect project id |

`.env*` files are git-ignored; use `.env.example` as the template.

## Deployment (Vercel)
1. Import the repo on Vercel.
2. Add `NEXT_PUBLIC_WC_PROJECT_ID` in Project Settings → Environment Variables.
3. Deploy. Default build command `next build` works as-is.

## Engineering Notes (proof-of-work highlights)
These are real constraints solved during development:

- **Tailwind v4 on Next 16 (Turbopack):** requires the `@tailwindcss/turbopack` CSS loader in `next.config.ts`; otherwise `@theme`/utilities aren't processed.
- **Build without network fonts:** switched from `next/font/google` (Geist) to a **system font stack** so `next build` succeeds offline/behind proxies.
- **Broken dependency types:** `@base-org/account` pulled a truncated `ox@0.6.9` `.d.ts` that broke `tsc`. Fixed via an **npm `overrides` pin to `ox@0.14.67`** (and removing the stale nested copy). We don't use the Coinbase connector.
- **Optional connector SDKs:** `@metamask/sdk` and `@coinbase/cdp-sdk` are **aliased to a local empty module** (not installed/needed for injected + WalletConnect). Keeps the build green and the bundle lean.
- **Custom wallet modal:** built with wagmi hooks (`useConnectors`/`useConnect`) instead of dropping in RainbowKit, for full control of UX/branding and a real WalletConnect QR (via `qrcode`).
- **Hydration-safe boot:** Providers gate rendering with `useSyncExternalStore` (no `setState`-in-effect) and show a boot skeleton to avoid a blank first paint.

## Known Limitations
- Connectors supported in this build: **injected (EIP-6963)** and **WalletConnect**. MetaMask-SDK / Coinbase CDP connectors are intentionally stubbed out.
- Read-only telemetry (balance/nonce/block). No transaction signing yet.
- Public RPCs may rate-limit; swap `transports` to a provider (Alchemy/Infura) for higher limits.

## Roadmap
- Recent transaction history (indexer / explorer API)
- Address watchlists and alerts
- Unit/e2e tests (Vitest + Playwright) + CI
- Optional: hosted RPC + caching layer

## Author
**Roy Siregar** — Software Engineer (Web · Backend · Database)
- Portfolio: https://portofolio-roy-nu.vercel.app
- GitHub: https://github.com/RoySiregar

---

Built to demonstrate end-to-end Web3 frontend engineering: on-chain data via wagmi/viem, resilient Next.js 16 setup, and a polished, accessible UI.
