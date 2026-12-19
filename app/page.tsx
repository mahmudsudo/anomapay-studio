"use client";

import { useState } from "react";

const PRF_SALT = "anomapay-studio:keyring:v1";
const CREDENTIAL_KEY = "anomapay-studio:passkey-id";

function toBase64Url(bytes: ArrayBuffer) {
  const binary = String.fromCharCode(...new Uint8Array(bytes));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

export default function Home() {
  const [payAddress, setPayAddress] = useState("");
  const [recipient, setRecipient] = useState("");
  const [recipientValid, setRecipientValid] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [identityReady, setIdentityReady] = useState(false);

  async function setupIdentity() {
    setBusy(true); setStatus("");
    try {
      if (!window.PublicKeyCredential || !navigator.credentials) {
        throw new Error("This browser does not support WebAuthn passkeys.");
      }
      const sdk = await import("@anomaorg/anoma-app-sdk");
      await sdk.initSdk();

      const savedId = localStorage.getItem(CREDENTIAL_KEY);
      let credential: Credential | null = null;
      if (savedId) {
        credential = await navigator.credentials.get({
          publicKey: {
            challenge: crypto.getRandomValues(new Uint8Array(32)),
            allowCredentials: [{ id: fromBase64Url(savedId), type: "public-key" }],
            userVerification: "preferred",
            extensions: { prf: { eval: { first: new TextEncoder().encode(PRF_SALT) } } },
          } as PublicKeyCredentialRequestOptions,
        });
      }

      if (!credential) {
        credential = await navigator.credentials.create({
          publicKey: {
            challenge: crypto.getRandomValues(new Uint8Array(32)),
            rp: { name: "AnomaPay Studio" },
            user: {
              id: crypto.getRandomValues(new Uint8Array(16)),
              name: "anomapay-user",
              displayName: "AnomaPay User",
            },
            pubKeyCredParams: [{ alg: -7, type: "public-key" }],
            authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
            attestation: "none",
            extensions: { prf: { eval: { first: new TextEncoder().encode(PRF_SALT) } } },
          } as PublicKeyCredentialCreationOptions,
        });
        if (credential) localStorage.setItem(CREDENTIAL_KEY, toBase64Url((credential as PublicKeyCredential).rawId));
      }

      if (!credential) throw new Error("Passkey operation was cancelled.");
      const keyring = sdk.createUserKeyringFromPasskey(
        credential as unknown as Parameters<typeof sdk.createUserKeyringFromPasskey>[0],
        PRF_SALT,
      );
      const address = sdk.getPayAddressFromKeyring(keyring);
      if (!address || !sdk.isValidPayAddress(address)) {
        throw new Error("The SDK did not produce a valid Anoma Pay Address.");
      }
      setPayAddress(address);
      setIdentityReady(true);
      setStatus("Anoma identity ready. Your private keyring is derived from the passkey PRF and remains in memory; only the public Pay Address is displayed.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not initialize the Anoma identity.");
    } finally { setBusy(false); }
  }

  async function validateRecipient() {
    setRecipientValid(null);
    try {
      const sdk = await import("@anomaorg/anoma-app-sdk");
      setRecipientValid(sdk.isValidPayAddress(recipient.trim()));
    } catch { setRecipientValid(false); }
  }

  async function copyAddress() {
    try { await navigator.clipboard.writeText(payAddress); setStatus("Pay Address copied."); }
    catch { setStatus("Clipboard unavailable. Select and copy the address manually."); }
  }

  return <main>
    <header>
      <div className="eyebrow">AnomaPay · BNB Chain Privacy Hackathon</div>
      <h1>Private payments, clearer UX.</h1>
      <p>Generate an Anoma Pay identity with a passkey, share a Pay Address, and validate recipient addresses before a payment flow. This build uses the official Anoma App SDK.</p>
    </header>
    <section className="panel">
      <h2>1. Create or restore your passkey identity</h2>
      <p>Passkey PRF output derives the Anoma key hierarchy. The application does not upload your passkey or private keyring. Your browser stores only the public credential ID to find the same passkey again.</p>
      <button disabled={busy} onClick={setupIdentity}>{busy ? "Working…" : identityReady ? "Refresh passkey identity" : "Create / restore with passkey"}</button>
      {status && <div className="result" style={{marginTop:14}}>{status}</div>}
    </section>
    {payAddress && <section className="panel">
      <h2>2. Your Anoma Pay Address</h2>
      <div className="result" style={{wordBreak:"break-all"}}>{payAddress}</div>
      <button onClick={copyAddress}>Copy Pay Address</button>
      <span className="pill">SDK-validated address</span>
    </section>}
    <section className="panel">
      <h2>3. Validate a recipient</h2>
      <label>Recipient Pay Address</label>
      <input value={recipient} onChange={e=>{setRecipient(e.target.value);setRecipientValid(null);}} placeholder="Paste a recipient's Anoma Pay Address" />
      <button className="secondary" onClick={validateRecipient} disabled={!recipient.trim()}>Validate address</button>
      {recipientValid !== null && <p className="note">{recipientValid ? "Valid Anoma Pay Address checksum and encoding." : "Invalid address. Check the copied value with the recipient."}</p>}
    </section>
    <section className="panel">
      <h2>Integration status</h2>
      <div className="columns">
        <div className="tile"><strong>Implemented</strong><p>Official SDK, WASM initialization, passkey PRF key derivation, Pay Address generation and validation.</p></div>
        <div className="tile"><strong>Not yet enabled</strong><p>Token discovery, private balance indexing, deposits, private transfers, and withdrawals.</p></div>
        <div className="tile"><strong>External dependency</strong><p>Live Anoma backend, indexer and Envio services plus the supported BNB token/contract configuration.</p></div>
      </div>
      <p className="note">No funds are moved by this page. A valid Pay Address is an identity, not proof of a completed private payment.</p>
    </section>
  </main>;
}
