"use client";

import { useState } from "react";
import { useAccount, useConnect, useSignTypedData, useSwitchChain } from "wagmi";
import { formatUnits, parseUnits, type Address } from "viem";
import {
  createUserKeyringFromPasskey,
  getPayAddressFromKeyring,
  initWasm,
  isValidPayAddress,
  type AppResource,
  type UserKeyring,
} from "@anomaorg/anoma-app-sdk";
import {
  anomaChain,
  USDT,
  depositUSDT,
  fetchPrivateResources,
  registerDiscoveryKey,
  sendPrivateUSDT,
  waitForPrivateTransaction,
  withdrawUSDT,
} from "@/lib/anoma";

const CREDENTIAL_KEY = "anomapay-studio:passkey-id";
const PRF_SALT = "anomapay-studio:keyring:v1";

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
  const [keyring, setKeyring] = useState<UserKeyring | null>(null);
  const [payAddress, setPayAddress] = useState("");
  const [resources, setResources] = useState<AppResource[]>([]);
  const [depositAmount, setDepositAmount] = useState("1");
  const [sendAmount, setSendAmount] = useState("1");
  const [withdrawAmount, setWithdrawAmount] = useState("1");
  const [recipient, setRecipient] = useState("");
  const [withdrawTo, setWithdrawTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [identityReady, setIdentityReady] = useState(false);

  const { address, chainId, isConnected } = useAccount();
  const { connectAsync, connectors } = useConnect();
  const { signTypedDataAsync } = useSignTypedData();
  const { switchChainAsync } = useSwitchChain();

  const privateBalance = resources
    .filter(resource => resource.erc20TokenAddress.toLowerCase() === USDT.address.toLowerCase())
    .reduce((total, resource) => total + resource.quantity, 0n);

  async function setupIdentity() {
    setBusy(true);
    setStatus("Initializing Anoma cryptography…");
    try {
      await initWasm();
      if (!window.PublicKeyCredential || !navigator.credentials) {
        throw new Error("This browser does not support WebAuthn passkeys.");
      }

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
        if (credential) {
          localStorage.setItem(CREDENTIAL_KEY, toBase64Url((credential as PublicKeyCredential).rawId));
        }
      }

      if (!credential) throw new Error("Passkey operation was cancelled.");
      const nextKeyring = createUserKeyringFromPasskey(credential as PublicKeyCredential);
      const nextAddress = getPayAddressFromKeyring(nextKeyring);

      setStatus("Registering your encrypted-resource discovery key…");
      await registerDiscoveryKey(nextKeyring);
      const nextResources = await fetchPrivateResources(nextKeyring);

      setKeyring(nextKeyring);
      setPayAddress(nextAddress);
      setResources(nextResources);
      setIdentityReady(true);
      setStatus("Private identity ready. Your private keyring stays in this browser session; only the public passkey credential ID is stored locally.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not initialize the Anoma identity.");
    } finally {
      setBusy(false);
    }
  }

  async function connectWallet() {
    setBusy(true);
    setStatus("");
    try {
      if (!isConnected) {
        if (!connectors.length) throw new Error("No injected EVM wallet connector is available.");
        await connectAsync({ connector: connectors[0] });
      }
      if (chainId !== anomaChain.id) {
        await switchChainAsync({ chainId: anomaChain.id });
      }
      setStatus("Wallet connected. Confirm BNB Smart Chain before approving a deposit.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not connect your BNB wallet.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshBalance() {
    if (!keyring) return;
    setBusy(true);
    try {
      setResources(await fetchPrivateResources(keyring));
      setStatus("Private balance refreshed from encrypted Anoma resources.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not refresh private balance.");
    } finally {
      setBusy(false);
    }
  }

  async function runDeposit() {
    if (!keyring) { setStatus("Create or restore your passkey identity first."); return; }
    if (!address) { setStatus("Connect your BNB wallet before depositing."); return; }
    setBusy(true);
    try {
      if (chainId !== anomaChain.id) await switchChainAsync({ chainId: anomaChain.id });
      const amount = parseUnits(depositAmount, USDT.decimals);
      if (amount <= 0n) throw new Error("Enter a positive USDT amount.");
      setStatus("Preparing the private deposit. Your wallet will ask you to sign a Permit2 authorization.");
      const txId = await depositUSDT(keyring, amount, address as Address, signTypedDataAsync);
      setStatus("Deposit submitted to Anoma proving service. Waiting for proof and BNB settlement…");
      const hash = await waitForPrivateTransaction(txId, value => setStatus("Deposit status: " + value));
      setResources(await fetchPrivateResources(keyring));
      setStatus("Deposit settled on BNB Chain. Transaction: " + hash);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Private deposit failed.");
    } finally { setBusy(false); }
  }

  async function runPrivateTransfer() {
    if (!keyring) { setStatus("Create or restore your passkey identity first."); return; }
    setBusy(true);
    try {
      if (!isValidPayAddress(recipient.trim())) throw new Error("Enter a valid Anoma Pay Address.");
      const amount = parseUnits(sendAmount, USDT.decimals);
      if (amount <= 0n) throw new Error("Enter a positive USDT amount.");
      setStatus("Building a shielded transfer from your available private resources…");
      const txId = await sendPrivateUSDT(keyring, resources, recipient.trim(), amount);
      setStatus("Private transfer submitted. Waiting for proof and settlement…");
      const hash = await waitForPrivateTransaction(txId, value => setStatus("Transfer status: " + value));
      setResources(await fetchPrivateResources(keyring));
      setStatus("Private transfer settled. On-chain transaction: " + hash);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Private transfer failed.");
    } finally { setBusy(false); }
  }

  async function runWithdrawal() {
    if (!keyring) { setStatus("Create or restore your passkey identity first."); return; }
    const destination = (withdrawTo.trim() || address || "") as Address;
    if (!/^0x[a-fA-F0-9]{40}$/.test(destination)) {
      setStatus("Connect a BNB wallet or enter a valid BNB address for withdrawal.");
      return;
    }
    setBusy(true);
    try {
      const amount = parseUnits(withdrawAmount, USDT.decimals);
      if (amount <= 0n) throw new Error("Enter a positive USDT amount.");
      setStatus("Building a withdrawal from your private balance…");
      const txId = await withdrawUSDT(keyring, resources, amount, destination);
      setStatus("Withdrawal submitted. Waiting for proof and settlement…");
      const hash = await waitForPrivateTransaction(txId, value => setStatus("Withdrawal status: " + value));
      setResources(await fetchPrivateResources(keyring));
      setStatus("Withdrawal settled. BNB transaction: " + hash);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Withdrawal failed.");
    } finally { setBusy(false); }
  }

  async function copyAddress() {
    try { await navigator.clipboard.writeText(payAddress); setStatus("Anoma Pay Address copied."); }
    catch { setStatus("Clipboard unavailable. Select and copy the address manually."); }
  }

  return <main>
    <header>
      <div className="eyebrow">AnomaPay · BNB Chain Privacy Hackathon</div>
      <h1>Private payments, clearer UX.</h1>
      <p>Shield USDT on BNB Chain, send to another Anoma Pay Address, and withdraw back to a public wallet. The app uses Anoma's official SDK for encrypted resources and zero-knowledge proving.</p>
      <span className="pill">Self-custody · Passkey identity · No app custody</span>
    </header>

    <section className="panel">
      <h2>1. Create or restore your private identity</h2>
      <p>A WebAuthn passkey derives your Anoma keyring. Your private keyring stays in browser memory; only the public passkey credential ID is stored to locate your authenticator again.</p>
      <button disabled={busy} onClick={setupIdentity}>{busy ? "Working…" : identityReady ? "Refresh passkey identity" : "Create / restore with passkey"}</button>
      {payAddress && <div className="result" style={{marginTop:14,wordBreak:"break-all"}}><strong>Your Pay Address</strong><br/>{payAddress}<br/><button className="secondary" onClick={copyAddress}>Copy Pay Address</button></div>}
    </section>

    <section className="panel">
      <h2>2. Connect your BNB wallet</h2>
      <p>Connect an EVM wallet on BNB Smart Chain. A wallet signature is required to authorize the public-to-private deposit.</p>
      <button className="secondary" onClick={connectWallet} disabled={busy}>{isConnected ? "Reconnect / switch to BNB Chain" : "Connect BNB wallet"}</button>
      <div className="result" style={{marginTop:12,wordBreak:"break-all"}}>{address ?? "Wallet not connected"} {chainId ? " · Chain ID " + chainId : ""}</div>
    </section>

    <section className="panel">
      <h2>3. Your private USDT balance</h2>
      <div className="stat">{formatUnits(privateBalance, USDT.decimals)} USDT</div>
      <p className="note">This balance is decrypted locally from resources encrypted to your keyring. It is not a public wallet balance.</p>
      <button className="secondary" onClick={refreshBalance} disabled={busy || !keyring}>Refresh private balance</button>
    </section>

    <section className="panel">
      <h2>4. Deposit USDT into the shielded pool</h2>
      <label>Amount (USDT)</label>
      <input value={depositAmount} onChange={event=>setDepositAmount(event.target.value)} inputMode="decimal" placeholder="10.00"/>
      <button onClick={runDeposit} disabled={busy || !keyring || !isConnected}>Review deposit and sign in wallet</button>
      <p className="note">The deposit is a public ERC-20/Permit2 authorization into Anoma's forwarder. Subsequent private transfers hide sender, recipient and amount from ordinary on-chain observers.</p>
    </section>

    <section className="panel">
      <h2>5. Send a private payment</h2>
      <label>Recipient Anoma Pay Address</label>
      <input value={recipient} onChange={event=>setRecipient(event.target.value)} placeholder="Paste the recipient's Pay Address"/>
      <label>Amount (USDT)</label>
      <input value={sendAmount} onChange={event=>setSendAmount(event.target.value)} inputMode="decimal" placeholder="1.00"/>
      <button onClick={runPrivateTransfer} disabled={busy || !keyring || !resources.length}>Send privately</button>
      <p className="note">The recipient's Pay Address is validated with the SDK. The amount and participants are encrypted in the resource flow; the public chain sees the protocol adapter interaction, not the private payment details.</p>
    </section>

    <section className="panel">
      <h2>6. Withdraw to a BNB wallet</h2>
      <label>Destination address (defaults to connected wallet)</label>
      <input value={withdrawTo} onChange={event=>setWithdrawTo(event.target.value)} placeholder={address ?? "0x…"} />
      <label>Amount (USDT)</label>
      <input value={withdrawAmount} onChange={event=>setWithdrawAmount(event.target.value)} inputMode="decimal" placeholder="1.00"/>
      <button onClick={runWithdrawal} disabled={busy || !keyring || !resources.length}>Withdraw from private balance</button>
    </section>

    {status && <section className="panel"><h2>Transaction activity</h2><div className="result">{status}</div></section>}

    <section className="panel">
      <h2>Privacy and trust model</h2>
      <div className="columns">
        <div className="tile"><strong>Public on BNB Chain</strong><p>Protocol adapter and forwarder interactions. The shielded transfer's sender, recipient, token and amount are not exposed in the ordinary transaction record.</p></div>
        <div className="tile"><strong>Private to your keyring</strong><p>Encrypted resource amounts and ownership details. Only your keyring decrypts your private balance.</p></div>
        <div className="tile"><strong>Infrastructure trust</strong><p>The proving service temporarily processes witness data to generate proofs. It does not receive your authority key or the ability to spend funds for you.</p></div>
      </div>
      <p className="note">Experimental hackathon software, not audited. Verify token, chain, destination and amount in your wallet before signing. No production funds recommended.</p>
    </section>
  </main>;
}
