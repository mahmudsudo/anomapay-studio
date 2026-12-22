# AnomaPay Studio

**Private USDT payments on BNB Smart Chain using the official Anoma App SDK.**

AnomaPay Studio makes the shielded payment lifecycle easier to understand and use: create a passkey-derived identity, deposit USDT, share a Pay Address, send privately, and withdraw back to a BNB wallet.

## Implemented

- Initializes Anoma's WASM cryptographic layer.
- Creates or restores a passkey-derived Anoma keyring.
- Registers the discovery key with the official Anoma Indexer.
- Fetches encrypted resources, decrypts them locally and calculates the available private USDT balance.
- Connects an injected EVM wallet to BNB Smart Chain.
- Deposits USDT through the Anoma SDK mint flow and Permit2 authorization.
- Sends private USDT to a validated Anoma Pay Address.
- Withdraws private USDT to an EVM address.
- Polls the Anoma proving backend until a transaction is proven or reaches a terminal failure.
- Displays transaction status and the resulting BNB transaction hash.

## Stack

- Next.js 15 / React 19
- `@anomaorg/anoma-app-sdk` 2.0.1
- wagmi + viem for BNB wallet connection and typed-data authorization
- WebAuthn passkeys for key derivation

## Run locally

Node.js 22+ is required.

```bash
npm install
npm run dev
```

Open http://localhost:3000 over HTTPS or localhost so WebAuthn passkeys work. Install an EVM wallet with BNB Smart Chain support and hold a small amount of BNB for the public deposit authorization.

## BNB token

The current demo targets BNB Smart Chain mainnet and USDT:

- Network: BNB Smart Chain (chain ID 56)
- Token: USDT
- Contract: `0x55d398326f99059fF775485246999027B3197955`
- Decimals: 18

The Anoma SDK resolves its BNB forwarder from `allSupportedChains`. Backend, Indexer and Envio endpoints are configurable through:

- `NEXT_PUBLIC_ANOMA_BACKEND_URL`
- `NEXT_PUBLIC_ANOMA_INDEXER_URL`
- `NEXT_PUBLIC_ANOMA_ENVIO_URL`

Defaults use Anoma's published service endpoints.

## Privacy model

- Public: protocol adapter and forwarder interactions, transaction timing, and the aggregate shielded-pool activity.
- Private to the user: encrypted resource values and ownership details, decrypted locally with the user's keyring.
- Proving infrastructure: temporarily processes witness data to construct proofs. It does not receive the user's authority key or the ability to spend funds on the user's behalf.

A deposit from a public wallet is not itself private. The privacy benefit applies to subsequent shielded resource transfers. See Anoma's [trust model](https://docs.anoma.net/anoma-pay-trust-model).

## Safety

This is an experimental hackathon application, not audited software. Verify the network, token, amount and recipient before signing. Never enter a seed phrase or private key into this app. The passkey-derived keyring stays in browser memory and is never sent to the server.

## References

- [Anoma App SDK](https://docs.anoma.net/sdk-overview)
- [Build a Simple App](https://docs.anoma.net/build-simple-app)
- [Transfers](https://docs.anoma.net/transfers)
- [Resources](https://docs.anoma.net/resources)
- [Security, Compliance and Trust Model](https://docs.anoma.net/anoma-pay-trust-model)
