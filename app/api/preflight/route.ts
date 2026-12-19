import { NextRequest, NextResponse } from "next/server";

type IntentInput = {
  recipient?: unknown;
  asset?: unknown;
  amount?: unknown;
  network?: unknown;
  purpose?: unknown;
  privacyExpectation?: unknown;
  acknowledged?: unknown;
};

export async function POST(request: NextRequest) {
  let body: IntentInput;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Request must be valid JSON." }, { status: 400 }); }

  const fields = ["recipient", "asset", "amount", "network"] as const;
  for (const field of fields) {
    if (typeof body[field] !== "string" || !body[field].trim()) {
      return NextResponse.json({ error: `${field} is required.` }, { status: 400 });
    }
  }
  const recipient = (body.recipient as string).trim();
  const asset = (body.asset as string).trim();
  const network = (body.network as string).trim();
  const amount = (body.amount as string).trim();

  if (recipient.length > 256 || asset.length > 80 || network.length > 80 || amount.length > 78) {
    return NextResponse.json({ error: "One or more fields are too long." }, { status: 400 });
  }
  if (!/^\d+(\.\d{1,18})?$/.test(amount) || Number(amount) <= 0 || !Number.isFinite(Number(amount))) {
    return NextResponse.json({ error: "Enter a positive amount with up to 18 decimal places." }, { status: 400 });
  }
  if (body.acknowledged !== true) {
    return NextResponse.json({ error: "Acknowledge the privacy and execution limitations before continuing." }, { status: 400 });
  }

  return NextResponse.json({
    status: "preflight_passed",
    intent: { recipient, asset, amount, network, purpose: typeof body.purpose === "string" ? body.purpose.slice(0, 500) : "" },
    privacyReview: {
      verified: false,
      statement: "Privacy properties have not yet been verified against a live AnomaPay transaction.",
      questions: [
        "Which fields are visible to the network, relayers, and recipient?",
        "Does the selected route expose sender, amount, or payment metadata?",
        "What custody, relayer, and finality assumptions apply?"
      ]
    },
    execution: { started: false, requiresWalletAuthorization: true, liveIntegration: "not_configured" }
  });
}
