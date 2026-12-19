"use client";

import { FormEvent, useState } from "react";

type Result = { error?: string; status?: string; intent?: Record<string, string>; privacyReview?: { verified: boolean; statement: string; questions: string[] }; execution?: { started: boolean; requiresWalletAuthorization: boolean; liveIntegration: string } };

export default function Home() {
  const [recipient, setRecipient] = useState("");
  const [asset, setAsset] = useState("BNB");
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("BNB Chain");
  const [purpose, setPurpose] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  async function preflight(event: FormEvent) {
    event.preventDefault(); setBusy(true); setResult(null);
    try {
      const response = await fetch("/api/preflight", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient, asset, amount, network, purpose, acknowledged }),
      });
      setResult(await response.json());
    } catch { setResult({ error: "Could not reach the preflight service. Retry when online." }); }
    finally { setBusy(false); }
  }

  return <main>
    <header>
      <div className="eyebrow">BNB Chain · AnomaPay track</div>
      <h1>Make private payments legible.</h1>
      <p>AnomaPay Studio turns a payment goal into a reviewable intent. Understand what you are authorizing, check the details, and make privacy claims only when the underlying route proves them.</p>
    </header>
    <section className="panel">
      <h2>1. Describe the payment</h2>
      <form onSubmit={preflight}>
        <div className="grid">
          <div><label>Recipient</label><input value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Recipient address or handle" required /></div>
          <div><label>Asset</label><select value={asset} onChange={e=>setAsset(e.target.value)}><option>BNB</option><option>USDT</option><option>USDC</option><option>Other (specify in purpose)</option></select></div>
          <div><label>Amount</label><input value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00" inputMode="decimal" required /></div>
          <div><label>Network</label><select value={network} onChange={e=>setNetwork(e.target.value)}><option>BNB Chain</option><option>BNB Smart Chain Testnet</option></select></div>
        </div>
        <div style={{marginTop:16}}><label>Payment purpose (optional)</label><input value={purpose} onChange={e=>setPurpose(e.target.value)} placeholder="e.g. Contractor payment" /></div>
        <p className="note">This preflight validates intent fields only. It does not connect a wallet, invoke AnomaPay, or move funds.</p>
        <label style={{display:"flex",gap:10,alignItems:"flex-start",marginTop:16}}><input type="checkbox" checked={acknowledged} onChange={e=>setAcknowledged(e.target.checked)} style={{width:18,margin:0}} />I understand that privacy guarantees depend on the actual route and have not yet been verified here.</label>
        <button disabled={busy}>{busy ? "Checking…" : "Run payment preflight"}</button>
      </form>
    </section>
    {result && <section className="panel"><h2>2. Preflight result</h2><div className="result">{result.error ?? JSON.stringify(result,null,2)}</div></section>}
    <section className="panel">
      <h2>3. Privacy review checklist</h2>
      <div className="columns">
        <div className="tile"><strong>Visibility</strong><p>Identify what sender, recipient, amount, and metadata are visible to each party.</p></div>
        <div className="tile"><strong>Trust model</strong><p>Disclose relayers, custody, proofs, and any party able to censor or observe a payment.</p></div>
        <div className="tile"><strong>Authorization</strong><p>Show exact payment details and require a wallet approval before execution.</p></div>
      </div>
      <p className="note">Integration status: AnomaPay SDK and live on-chain execution are not configured in this build. No privacy guarantee or transaction is claimed.</p>
    </section>
  </main>;
}
