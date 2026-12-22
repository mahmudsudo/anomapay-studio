"use client";
import { useEffect, useMemo, useState } from "react";
import {
  createUserKeyringFromPasskey,
  getPayAddressFromKeyring,
  initSdk,
  isValidPayAddress,
  type UserKeyring,
} from "@anomaorg/anoma-app-sdk";

const CREDENTIAL_KEY="anomapay-studio:passkey-id";
const PRF_SALT="anomapay-studio:keyring:v1";
type Preflight = { status:string; intent?:Record<string,unknown>; privacyReview?:{verified:boolean;questions:string[]}; execution?:{started:boolean;requiresWalletAuthorization:boolean;liveIntegration:string}; warning?:string };

function toBase64Url(buffer:ArrayBuffer){return btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
function fromBase64Url(value:string){const binary=atob(value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4));return Uint8Array.from(binary,c=>c.charCodeAt(0));}

export default function Home(){
 const [keyring,setKeyring]=useState<UserKeyring|null>(null);
 const [payAddress,setPayAddress]=useState("");
 const [recipient,setRecipient]=useState("");
 const [amount,setAmount]=useState("1");
 const [asset,setAsset]=useState("USDT");
 const [purpose,setPurpose]=useState("invoice");
 const [privacyExpectation,setPrivacyExpectation]=useState("hide sender, recipient and amount from public chain observers");
 const [acknowledged,setAcknowledged]=useState(false);
 const [preflight,setPreflight]=useState<Preflight|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");

 const validRecipient=useMemo(()=>recipient.trim()?isValidPayAddress(recipient.trim()):false,[recipient]);

 useEffect(()=>{
  const encoded=new URLSearchParams(window.location.search).get("request");
  if(!encoded)return;
  try{
   const request=JSON.parse(atob(encoded));
   if(request.protocol!=="anoma-pay-request"||request.version!==1||!isValidPayAddress(request.recipient))throw new Error("Invalid payment request link.");
   setRecipient(request.recipient);setAsset(request.asset??"USDT");setAmount(request.amount??"1");setPurpose(request.purpose??"invoice");setMessage("Payment request loaded. Review the recipient and details before preflight.");
  }catch(e){setMessage(e instanceof Error?e.message:"Could not load payment request.");}
 },[]);

 async function createIdentity(){
  setBusy(true);setMessage("");
  try{
   await initSdk();
   if(!window.PublicKeyCredential||!navigator.credentials)throw new Error("This browser does not support WebAuthn passkeys.");
   const prfSalt=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(PRF_SALT)));
   const saved=localStorage.getItem(CREDENTIAL_KEY);
   let credential:Credential|null=null;
   if(saved)credential=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{id:fromBase64Url(saved),type:"public-key"}],userVerification:"preferred",extensions:{prf:{eval:{first:prfSalt}}}} as PublicKeyCredentialRequestOptions});
   if(!credential){
    credential=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:"AnomaPay Studio"},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:"anomapay-user",displayName:"AnomaPay User"},pubKeyCredParams:[{alg:-7,type:"public-key"}],authenticatorSelection:{residentKey:"preferred",userVerification:"preferred"},attestation:"none",extensions:{prf:{eval:{first:new TextEncoder().encode(PRF_SALT)}}}} as PublicKeyCredentialCreationOptions});
    if(credential)localStorage.setItem(CREDENTIAL_KEY,toBase64Url((credential as PublicKeyCredential).rawId));
   }
   if(!credential)throw new Error("Passkey operation was cancelled.");
   const next=createUserKeyringFromPasskey(credential as PublicKeyCredential, PRF_SALT);
   setKeyring(next);setPayAddress(getPayAddressFromKeyring(next));
   setMessage("Passkey identity ready. The private keyring is held in memory and is not sent to this app's server.");
  }catch(e){setMessage(e instanceof Error?e.message:"Could not create the Anoma identity.");}
  finally{setBusy(false);}
 }

 async function runPreflight(){
  setBusy(true);setPreflight(null);setMessage("");
  try{
   if(!keyring||!payAddress)throw new Error("Create or restore your passkey identity first.");
   if(!validRecipient)throw new Error("Enter a valid Anoma Pay Address.");
   if(!/^\d+(\.\d{1,18})?$/.test(amount)||Number(amount)<=0)throw new Error("Enter a positive amount with up to 18 decimal places.");
   if(!acknowledged)throw new Error("Acknowledge that this is a preflight, not a payment.");
   const response=await fetch("/api/preflight",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({recipient:recipient.trim(),asset,amount,network:"bsc",purpose,privacyExpectation,acknowledged})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Preflight failed.");
   setPreflight(data);setMessage("Intent preflight completed. No funds have moved.");
  }catch(e){setMessage(e instanceof Error?e.message:"Could not validate payment intent.");}
  finally{setBusy(false);}
 }

 async function copy(text:string,label:string){try{await navigator.clipboard.writeText(text);setMessage(label+" copied.");}catch{setMessage("Clipboard unavailable. Select and copy the text manually.");}}
 async function shareRequest(){
  const request={protocol:"anoma-pay-request",version:1,recipient:payAddress,asset,amount,purpose,network:"bsc"};
  const url=window.location.origin+"/?request="+encodeURIComponent(btoa(JSON.stringify(request)));
  await copy(url,"Payment request link");
 }

 return <main>
  <header><div className="eyebrow">AnomaPay · BNB Chain Privacy Hackathon</div><h1>Keep the payment.<br/><span>Lose the exposure.</span></h1><p>A passkey-based Anoma payment identity, shareable payment requests and a privacy-aware intent preflight. Built around Anoma's official cryptographic SDK.</p><span className="pill">Passkey identity · Validated Pay Address · Intent preflight</span></header>
  <section className="panel"><h2>1. Your private payment identity</h2><p>Create or restore an Anoma keyring using WebAuthn PRF. The private keyring remains in browser memory; only the public credential ID is stored to locate your passkey on the next visit.</p><button onClick={createIdentity} disabled={busy}>{busy?"Working…":keyring?"Restore identity":"Create / restore passkey identity"}</button>{payAddress&&<div className="result" style={{marginTop:14}}><strong>Your Anoma Pay Address</strong><p style={{wordBreak:"break-all"}}>{payAddress}</p><button className="secondary" onClick={()=>copy(payAddress,"Pay Address")}>Copy address</button><button className="secondary" onClick={shareRequest}>Create payment request link</button></div>}</section>
  <section className="panel"><h2>2. Prepare a payment intent</h2><label>Recipient Pay Address</label><input value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Paste the recipient's Anoma Pay Address"/>{recipient&&<p className="note">{validRecipient?"Valid Anoma Pay Address":"Address checksum or format is invalid."}</p>}<div className="grid"><div><label>Amount</label><input value={amount} onChange={e=>setAmount(e.target.value)} inputMode="decimal"/></div><div><label>Asset</label><select value={asset} onChange={e=>setAsset(e.target.value)}><option>USDT</option><option>USDC</option><option>BNB</option></select></div><div><label>Network</label><div className="result">BNB Smart Chain</div></div><div><label>Purpose</label><select value={purpose} onChange={e=>setPurpose(e.target.value)}><option value="invoice">Invoice</option><option value="personal">Personal payment</option><option value="payroll">Payroll</option><option value="merchant">Merchant payment</option></select></div></div><label>Privacy expectation</label><textarea value={privacyExpectation} onChange={e=>setPrivacyExpectation(e.target.value)} rows={2}/><label className="check"><input type="checkbox" checked={acknowledged} onChange={e=>setAcknowledged(e.target.checked)}/> I understand this step validates an intent only. It does not create a transaction or move funds.</label><button onClick={runPreflight} disabled={busy||!keyring}>Review payment intent</button></section>
  {preflight&&<section className="panel"><h2>3. Preflight result</h2><div className="result"><strong>{preflight.status}</strong><p>{preflight.warning}</p><p>Execution started: {String(preflight.execution?.started)}</p><p>Wallet authorization required: {String(preflight.execution?.requiresWalletAuthorization)}</p><p>Live transaction integration: {preflight.execution?.liveIntegration}</p></div><h3>Privacy review questions</h3><ul>{preflight.privacyReview?.questions.map((q,i)=><li key={i}>{q}</li>)}</ul><p className="note">The app does not mark privacy as verified and does not claim the payment was executed. It surfaces the questions that must be answered before a live flow is enabled.</p></section>}
  {message&&<section className="panel"><h2>Activity</h2><div className="result">{message}</div></section>}
  <section className="panel"><h2>Privacy UX notes</h2><div className="columns"><div className="tile"><strong>What the chain sees</strong><p>AnomaPay's shielded transfers conceal the sender, recipient, token and amount from ordinary chain observers.</p></div><div className="tile"><strong>What proving infrastructure sees</strong><p>The proving service temporarily handles witness data to construct proofs. It does not receive the user's authority key or spending authority.</p></div><div className="tile"><strong>What this build does</strong><p>It creates a real SDK-backed keyring and Pay Address, validates recipient addresses, and produces an honest intent preflight. It does not yet submit live transfers.</p></div></div><p className="note">Experimental hackathon build. Never paste a seed phrase or private key. The Anoma SDK keyring is kept in memory and not uploaded to this app.</p></section>
 </main>;
}
