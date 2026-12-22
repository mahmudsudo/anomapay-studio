# BNB Privacy Hackathon — AnomaPay Track Submission Pack

## Project
**AnomaPay Studio — Passkey-first private payment requests**

One-line: Create an Anoma payment identity, share a validated Pay Address, and review privacy expectations before preparing a payment.

- Track: AnomaPay — Onchain Privacy Made Easy
- Repository: https://github.com/mahmudsudo/anomapay-studio
- Demo: https://anomapay-studio.onrender.com
- SDK: @anomaorg/anoma-app-sdk

## What it does
AnomaPay Studio uses the Anoma SDK to derive a keyring from a WebAuthn passkey, generate a protocol-valid Pay Address, validate recipient addresses, and create shareable payment request links. The recipient can open the link and review the intent through a preflight flow that checks amount, asset, network and privacy expectations.

This build deliberately reports that preflight is not execution. It does not claim that funds moved or that privacy has been verified.

## Demo sequence
1. Create or restore a passkey identity.
2. Show the generated Anoma Pay Address and copy it.
3. Create a payment request link.
4. Open the link in a second tab and show the request fields prefilled.
5. Run payment preflight and show the privacy questions.
6. Point out executionStarted=false and privacyReview.verified=false.

## X post draft
Private payments should not require users to understand cryptography before they can get started.

AnomaPay Studio uses the Anoma App SDK and passkeys to create a payment identity, share a validated Pay Address and review a payment intent before execution.

Demo: https://anomapay-studio.onrender.com
Code: https://github.com/mahmudsudo/anomapay-studio

@BNBCHAIN #BNBPrivacyHackathon

## 3-minute video outline
0:00–0:25 — Problem: privacy tools often make simple payment tasks feel difficult. Users need a clear identity and a safe way to request payment.

0:25–0:55 — Product: introduce AnomaPay Studio: passkey identity, Pay Address, payment request links and privacy-aware preflight.

0:55–1:40 — Live demo: create or restore the passkey, copy the Pay Address, generate a request link and open it in a fresh tab.

1:40–2:20 — Privacy UX: run the preflight. Explain questions about visibility, route, custody and finality. Show that the app does not claim the payment was executed or privacy verified.

2:20–2:45 — Technical implementation: show Anoma SDK keyring/address functions, WebAuthn PRF, recipient validation and server-side preflight.

2:45–3:00 — Close: explain how this reduces friction for people receiving private payments. Show repository and demo.

## Submission checklist
- [x] Public source repository
- [x] Live web demo
- [x] Anoma App SDK used for keyring and Pay Address
- [ ] Publish X post and add its URL to HackQuest
- [ ] Record and upload the required video pitch
- [ ] Paste repository, demo, X and video links into HackQuest

Be precise: the current build validates payment intents and creates payment requests; it does not yet execute live transfers.
