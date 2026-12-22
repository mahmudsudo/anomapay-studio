# AnomaPay Studio

**Passkey-based Anoma payment identity and privacy-aware intent preflight for BNB Chain.**

This build focuses on the user-facing privacy experience: creating a keyring with the official Anoma SDK, generating a valid Pay Address, creating a payment request link, validating recipient addresses, and reviewing intent details before a live transfer flow is enabled.

## Implemented

- Initializes the Anoma SDK's WASM bindings with `initSdk()`.
- Creates/restores a passkey-derived Anoma keyring with WebAuthn PRF.
- Generates a protocol-valid Anoma Pay Address using the SDK.
- Validates recipient Pay Addresses with the SDK checksum/parser.
- Builds shareable payment request links.
- Validates amount, asset, network, purpose and privacy expectation through a preflight endpoint.
- Explicitly reports that no transaction has been submitted and no funds have moved.
- Surfaces privacy review questions instead of claiming unverified privacy guarantees.

## Current integration boundary

The current published SDK package exposes the cryptographic/domain functions used here, but the backend/indexer API client surface described in older documentation is not exported by the installed package version. This build therefore does **not** claim to execute Anoma transfers. The preflight API remains a validation and UX layer only.

To enable live transfers, the project still needs the current supported backend/indexer integration and a verified BNB chain configuration (forwarder, transfer verifying key, fee keys, token registry). Do not treat the preflight result as a transaction receipt.

## Run locally

Node.js 22+.

```bash
npm install
npm run dev
```

Open on localhost or HTTPS for WebAuthn passkey support.

## Privacy and safety

- The private keyring stays in browser memory.
- The app stores only the public WebAuthn credential ID in localStorage to locate the passkey on a later visit.
- The app never asks for a seed phrase or private key.
- The proving service in a real Anoma transaction temporarily handles witness data; it does not receive the user's authority key or the ability to spend on their behalf.
- This is experimental hackathon software and is not audited.

## References

- [Anoma SDK](https://github.com/anoma/anoma-app-sdk)
- [Anoma key management](https://docs.anoma.net/key-management)
- [Anoma Pay trust model](https://docs.anoma.net/anoma-pay-trust-model)
