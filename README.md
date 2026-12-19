# AnomaPay Studio

A privacy-aware payment-intent workspace for the BNB Chain AnomaPay track. It helps users describe a payment, validate its basic fields, and review the privacy questions that must be answered before execution.

## Current functionality

- Responsive Next.js interface for recipient, asset, amount, network, and purpose.
- Server-side preflight validation with bounded input lengths and positive decimal amounts.
- Explicit acknowledgement gate before preflight.
- Structured response that separates validated intent fields from unverified privacy claims and execution status.
- No wallet connection, SDK invocation, deposit, or on-chain transaction is performed.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## API

`POST /api/preflight` accepts JSON with `recipient`, `asset`, `amount`, `network`, optional `purpose`, and `acknowledged: true`. It returns a validated intent plus a privacy review checklist. Invalid input returns HTTP 400.

## Integration status

The AnomaPay SDK and a live BNB Chain flow are not configured yet. The current response deliberately reports `liveIntegration: not_configured` and `verified: false`. Do not present the preflight as a private transaction or claim privacy guarantees until the official SDK flow has been integrated and verified on testnet.

## Safety

This repository is experimental and unaudited. Never use it to manage production funds. A preflight result is not a wallet signature, transaction simulation, security audit, or proof of confidentiality.
