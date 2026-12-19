# AnomaPay Studio

A BNB Chain privacy UX prototype using the official Anoma App SDK.

## Implemented

- Initializes the Anoma SDK and its WASM bindings on demand.
- Creates or restores a keyring from a WebAuthn passkey PRF output.
- Derives an Anoma Pay Address using the SDK.
- Validates a recipient Pay Address with the SDK's checksum and encoding validation.
- Keeps the keyring in memory; stores only the public WebAuthn credential ID in localStorage so the same passkey can be found again.

## Local development

Node.js 22 or later is required.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Passkeys require a secure context (HTTPS, or localhost during development) and an authenticator/browser that supports the WebAuthn PRF extension.

## Privacy and security notes

- The private keyring is derived locally from the passkey PRF output and is not sent to this application's server.
- The passkey credential ID is public metadata, not a private key.
- The keyring currently remains in page memory. Reload the page and use the same passkey to derive it again.
- Do not export, log, or transmit the keyring or PRF output.
- A Pay Address is a recipient identity, not proof that a payment has occurred.

## Not yet implemented

The next milestone is the complete AnomaPay payment flow: BNB chain configuration, token registry, Indexer key registration, encrypted resource retrieval, private balance calculation, deposit/mint, private transfer, backend proving and transaction-status tracking, and withdrawal/burn. Those operations require the official Anoma backend/indexer endpoints and supported chain/token configuration. This repository does not claim a live private payment or on-chain transaction yet.

## References

- [Anoma App SDK](https://docs.anoma.net/sdk-overview)
- [Anoma SDK getting started](https://docs.anoma.net/getting-started)
- [Build a simple AnomaPay app](https://docs.anoma.net/build-simple-app)
- [AnomaPay introduction](https://docs.anoma.net/anoma-pay-introduction)

No funds move in the current build. Experimental and unaudited.
