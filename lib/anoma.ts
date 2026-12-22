import {
  allSupportedChains,
  buildAppResources,
  buildTransactionLookup,
  EnvioClient,
  IndexerClient,
  NullifierKey,
  ParametersDraftResolver,
  parseIndexerResourceResponse,
  PayloadBuilder,
  pickNonEphemeralResources,
  signPermit,
  toDeadline,
  toHex,
  TransferBackendClient,
  TransferBuilder,
  TRANSFER_LOGIC_VERIFYING_KEY,
  type AppResource,
  type TokenRegistry,
  type UserKeyring,
} from "@anomaorg/anoma-app-sdk";
import type { Address } from "viem";

export const anomaChain = allSupportedChains.find(chain => chain.network === "bsc");
if (!anomaChain) {
  throw new Error("The installed Anoma SDK does not expose BNB Smart Chain.");
}

export const USDT: TokenRegistry = {
  symbol: "USDT",
  address: "0x55d398326f99059fF775485246999027B3197955",
  decimals: 18,
  network: "bsc",
};

const BACKEND_URL = process.env.NEXT_PUBLIC_ANOMA_BACKEND_URL ?? "https://backend.anoma.money";
const INDEXER_URL = process.env.NEXT_PUBLIC_ANOMA_INDEXER_URL ?? "https://indexer.anoma.money";
const ENVIO_URL = process.env.NEXT_PUBLIC_ANOMA_ENVIO_URL ?? "https://envio.anoma.money/v1/graphql";
const PERMIT2_ADDRESS = "0x000000000022D473030F116dDEE9F6B43aC78BA3" as Address;
const PERMIT2_DEADLINE_OFFSET = 30 * 60 * 1000;

const indexer = new IndexerClient(INDEXER_URL);
const envio = new EnvioClient(ENVIO_URL);
const backend = new TransferBackendClient(BACKEND_URL);

export async function registerDiscoveryKey(keyring: UserKeyring): Promise<void> {
  await indexer.addKeys({
    public_key: toHex(keyring.discoveryKeyPair.publicKey),
    secret_key: toHex(keyring.discoveryKeyPair.privateKey),
  });
}

export async function fetchPrivateResources(keyring: UserKeyring): Promise<AppResource[]> {
  const { indexed_contracts } = await indexer.config();
  const { resources: encryptedResources } = await indexer.resources(
    toHex(keyring.discoveryKeyPair.privateKey),
    indexed_contracts,
  );
  const decrypted = await parseIndexerResourceResponse(
    keyring.encryptionKeyPair.privateKey,
    encryptedResources,
  );
  const persistent = pickNonEphemeralResources(decrypted);
  const nullifiers = await envio.publicNullifiers(TRANSFER_LOGIC_VERIFYING_KEY);
  const lookup = buildTransactionLookup(nullifiers);
  const nullifierKey = new NullifierKey(keyring.nullifierKeyPair.nk);
  return buildAppResources(persistent, lookup, nullifierKey, true);
}

export async function depositUSDT(
  keyring: UserKeyring,
  amount: bigint,
  walletAddress: Address,
  signTypedDataAsync: Parameters<typeof signPermit>[0],
): Promise<string> {
  const builder = await TransferBuilder.init();
  const mintResources = builder.client.createMintResources({
    userAddress: walletAddress,
    forwarderAddress: anomaChain.forwarderAddress,
    token: USDT.address as Address,
    quantity: amount,
    keyring,
  });
  const deadline = toDeadline(PERMIT2_DEADLINE_OFFSET);
  const nonce = BigInt(Date.now());
  const permit = {
    permit2Address: PERMIT2_ADDRESS,
    spenderAddress: anomaChain.forwarderAddress,
    deadline,
    chainId: anomaChain.id,
    nonce,
    actionTreeRoot: mintResources.actionTree.root().toHex(),
    token: USDT.address as Address,
    amount,
  };
  const { signature } = await signPermit(signTypedDataAsync, permit, walletAddress);
  const parameters = builder.buildMintParameters(
    mintResources,
    { deadline, nonce: nonce.toString(), signature },
    walletAddress,
    USDT.address as Address,
    keyring,
  );
  const { transaction_hash } = await backend.transfer(parameters);
  return transaction_hash;
}

export async function sendPrivateUSDT(
  keyring: UserKeyring,
  resources: AppResource[],
  recipientPayAddress: string,
  amount: bigint,
): Promise<string> {
  const { isValidPayAddress, decodePayAddress } = await import("@anomaorg/anoma-app-sdk");
  if (!isValidPayAddress(recipientPayAddress)) {
    throw new Error("Recipient is not a valid Anoma Pay Address.");
  }
  const receiverKeys = decodePayAddress(recipientPayAddress);
  const builder = await TransferBuilder.init();
  const resolver = new ParametersDraftResolver(builder, keyring);
  resolver.addReceiver({
    type: "AnomaAddress",
    userPublicKeys: receiverKeys,
    quantity: amount,
    token: USDT,
  });
  const resolved = resolver.build(resources, anomaChain.forwarderAddress);
  const parameters = new PayloadBuilder(resolved)
    .withAuthorization(keyring.authorityKeyPair.privateKey)
    .build();
  const { transaction_hash } = await backend.transfer(parameters);
  return transaction_hash;
}

export async function withdrawUSDT(
  keyring: UserKeyring,
  resources: AppResource[],
  amount: bigint,
  recipient: Address,
): Promise<string> {
  const builder = await TransferBuilder.init();
  const resolver = new ParametersDraftResolver(builder, keyring);
  resolver.addReceiver({
    type: "EvmAddress",
    address: recipient,
    quantity: amount,
    token: USDT,
  });
  const resolved = resolver.build(resources, anomaChain.forwarderAddress);
  const parameters = new PayloadBuilder(resolved)
    .withAuthorization(keyring.authorityKeyPair.privateKey)
    .build();
  const { transaction_hash } = await backend.transfer(parameters);
  return transaction_hash;
}

export async function waitForPrivateTransaction(
  transactionId: string,
  onStatus?: (status: string) => void,
  timeoutMs = 5 * 60 * 1000,
): Promise<string> {
  const terminal = new Set(["Proven", "Failed", "Unprocessable"]);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await backend.transactionStatus(transactionId as `0x${string}`);
    onStatus?.(result.status);
    if (result.status === "Proven") {
      if (!result.hash) throw new Error("The prover marked the transaction proven without returning an on-chain hash.");
      return result.hash;
    }
    if (terminal.has(result.status)) {
      throw new Error(`Anoma transaction ended with status: ${result.status}`);
    }
    await new Promise(resolve => setTimeout(resolve, 5_000));
  }
  throw new Error("The Anoma proving service is still processing this transaction. Refresh your activity before retrying.");
}
