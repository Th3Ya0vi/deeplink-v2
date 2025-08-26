import "react-native-get-random-values";
import "react-native-url-polyfill/auto";
import { clusterApiUrl, Connection, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import bs58 from "bs58";
import { Buffer } from "buffer";
import * as Linking from "expo-linking";
import nacl from "tweetnacl";

global.Buffer = global.Buffer || Buffer;

const NETWORK = clusterApiUrl("mainnet-beta");

/**
 * If true, uses universal links instead of deep links. This is the recommended way for dapps
 * and Phantom to handle deeplinks as we own the phantom.app domain.
 *
 * Set this to false to use normal deeplinks, starting with phantom://. This is easier for
 * debugging with a local build such as Expo Dev Client builds.
 */
const useUniversalLinks = true;

const buildUrl = (path: string, params: URLSearchParams) =>
  `${useUniversalLinks ? "https://phantom.app/ul/" : "phantom://"}v1/${path}?${params.toString()}`;

export const decryptPayload = (data: string, nonce: string, sharedSecret?: Uint8Array) => {
  if (!sharedSecret) throw new Error("missing shared secret");

  const decryptedData = nacl.box.open.after(bs58.decode(data), bs58.decode(nonce), sharedSecret);
  if (!decryptedData) {
    throw new Error("Unable to decrypt data");
  }
  return JSON.parse(Buffer.from(decryptedData).toString("utf8"));
};

export const encryptPayload = (payload: any, sharedSecret?: Uint8Array) => {
  if (!sharedSecret) throw new Error("missing shared secret");

  const nonce = nacl.randomBytes(24);

  const encryptedPayload = nacl.box.after(
    Buffer.from(JSON.stringify(payload)),
    nonce,
    sharedSecret
  );

  return [nonce, encryptedPayload];
};

// App metadata for customizing Phantom connect dialog
const APP_METADATA = {
  name: "Phantom Deeplink Demo",
  description: "Modern Phantom wallet integration demo showcasing deeplink authentication and transaction signing",
  url: "https://phantom.app",
  // Using a hosted logo for better reliability
  icon: "https://raw.githubusercontent.com/solana-labs/wallet-adapter/master/packages/wallets/phantom/icon.png"
};

// Create redirect URLs - all redirect to root for single page app
export const onConnectRedirectLink = Linking.createURL("/");
export const onDisconnectRedirectLink = Linking.createURL("/");
export const onSignAndSendTransactionRedirectLink = Linking.createURL("/");
export const onSignAllTransactionsRedirectLink = Linking.createURL("/");
export const onSignTransactionRedirectLink = Linking.createURL("/");
export const onSignMessageRedirectLink = Linking.createURL("/");

export interface PhantomState {
  dappKeyPair: nacl.BoxKeyPair;
  sharedSecret?: Uint8Array;
  session?: string;
  phantomWalletPublicKey?: PublicKey;
  connection: Connection;
}

export const createPhantomState = (): PhantomState => ({
  dappKeyPair: nacl.box.keyPair(),
  connection: new Connection(NETWORK),
});

export const connect = async (state: PhantomState) => {
  const params = new URLSearchParams({
    dapp_encryption_public_key: bs58.encode(state.dappKeyPair.publicKey),
    cluster: "mainnet-beta",
    app_url: APP_METADATA.url,
    redirect_link: onConnectRedirectLink,
    app_name: APP_METADATA.name,
    app_description: APP_METADATA.description,
    app_icon: APP_METADATA.icon
  });

  const url = buildUrl("connect", params);
  console.log("Opening Phantom connect URL:", url);
  console.log("App metadata:", APP_METADATA);
  await Linking.openURL(url);
};

export const disconnect = async (state: PhantomState) => {
  const payload = {
    session: state.session
  };
  const [nonce, encryptedPayload] = encryptPayload(payload, state.sharedSecret);

  const params = new URLSearchParams({
    dapp_encryption_public_key: bs58.encode(state.dappKeyPair.publicKey),
    nonce: bs58.encode(nonce),
    redirect_link: onDisconnectRedirectLink,
    payload: bs58.encode(encryptedPayload)
  });

  const url = buildUrl("disconnect", params);
  console.log("Opening Phantom disconnect URL:", url);
  await Linking.openURL(url);
};

export const signMessage = async (state: PhantomState, message: string) => {
  console.log("Sign message - session:", state.session);
  console.log("Sign message - shared secret available:", !!state.sharedSecret);
  console.log("Sign message - message:", message);
  
  const payload = {
    session: state.session,
    message: bs58.encode(Buffer.from(message))
  };

  console.log("Sign message - payload:", payload);

  const [nonce, encryptedPayload] = encryptPayload(payload, state.sharedSecret);

  const params = new URLSearchParams({
    dapp_encryption_public_key: bs58.encode(state.dappKeyPair.publicKey),
    nonce: bs58.encode(nonce),
    redirect_link: onSignMessageRedirectLink,
    payload: bs58.encode(encryptedPayload)
  });

  const url = buildUrl("signMessage", params);
  console.log("Opening Phantom signMessage URL:", url);
  await Linking.openURL(url);
};

export const createTransferTransaction = async (state: PhantomState) => {
  if (!state.phantomWalletPublicKey) throw new Error("missing public key from user");
  
  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: state.phantomWalletPublicKey,
      toPubkey: state.phantomWalletPublicKey,
      lamports: 100
    })
  );
  
  transaction.feePayer = state.phantomWalletPublicKey;
  console.log("Getting recent blockhash");
  
  try {
    const { blockhash } = await state.connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    console.log("Recent blockhash:", blockhash);
  } catch (error) {
    console.error("Failed to get recent blockhash:", error);
    throw new Error("Failed to get recent blockhash for transaction");
  }
  
  return transaction;
};

export const signTransaction = async (state: PhantomState) => {
  console.log("Sign transaction - session:", state.session);
  console.log("Sign transaction - shared secret available:", !!state.sharedSecret);
  
  const transaction = await createTransferTransaction(state);
  console.log("Sign transaction - transaction created");

  const serializedTransaction = bs58.encode(
    transaction.serialize({
      requireAllSignatures: false
    })
  );

  console.log("Sign transaction - serialized length:", serializedTransaction.length);

  const payload = {
    session: state.session,
    transaction: serializedTransaction
  };

  console.log("Sign transaction - payload:", JSON.stringify(payload, null, 2));

  const [nonce, encryptedPayload] = encryptPayload(payload, state.sharedSecret);

  const params = new URLSearchParams({
    dapp_encryption_public_key: bs58.encode(state.dappKeyPair.publicKey),
    nonce: bs58.encode(nonce),
    redirect_link: onSignTransactionRedirectLink,
    payload: bs58.encode(encryptedPayload)
  });

  const url = buildUrl("signTransaction", params);
  console.log("Opening Phantom signTransaction URL:", url);
  await Linking.openURL(url);
};

export const signAllTransactions = async (state: PhantomState) => {
  const transactions = await Promise.all([
    createTransferTransaction(state),
    createTransferTransaction(state)
  ]);

  const serializedTransactions = transactions.map((t) =>
    bs58.encode(
      t.serialize({
        requireAllSignatures: false
      })
    )
  );

  const payload = {
    session: state.session,
    transactions: serializedTransactions
  };

  const [nonce, encryptedPayload] = encryptPayload(payload, state.sharedSecret);

  const params = new URLSearchParams({
    dapp_encryption_public_key: bs58.encode(state.dappKeyPair.publicKey),
    nonce: bs58.encode(nonce),
    redirect_link: onSignAllTransactionsRedirectLink,
    payload: bs58.encode(encryptedPayload)
  });

  const url = buildUrl("signAllTransactions", params);
  console.log("Opening Phantom signAllTransactions URL:", url);
  await Linking.openURL(url);
};

export const handleDeepLink = (
  url: string, 
  state: PhantomState,
  addLog: (log: string) => void
): Partial<PhantomState> => {
  const urlObj = new URL(url);
  const params = urlObj.searchParams;

  // Handle errors first
  if (params.get("errorCode")) {
    addLog(JSON.stringify(Object.fromEntries([...params]), null, 2));
    return {};
  }

  // Check if this is a Phantom response (has encrypted data and nonce)
  const hasPhantomEncryptionData = params.get("phantom_encryption_public_key") && params.get("data") && params.get("nonce");
  const hasEncryptedData = params.get("data") && params.get("nonce");

  if (hasPhantomEncryptionData) {
    // This is a connect response (has phantom_encryption_public_key)
    console.log("Processing connect response");
    const sharedSecretDapp = nacl.box.before(
      bs58.decode(params.get("phantom_encryption_public_key")!),
      state.dappKeyPair.secretKey
    );

    const connectData = decryptPayload(
      params.get("data")!,
      params.get("nonce")!,
      sharedSecretDapp
    );

    console.log("Connect data decrypted:", connectData);
    addLog(JSON.stringify(connectData, null, 2));

    return {
      sharedSecret: sharedSecretDapp,
      session: connectData.session,
      phantomWalletPublicKey: new PublicKey(connectData.public_key)
    };
  } 
  else if (hasEncryptedData && state.sharedSecret) {
    // This is a signed response (message, transaction, etc.)
    console.log("Processing signed response");
    const responseData = decryptPayload(
      params.get("data")!,
      params.get("nonce")!,
      state.sharedSecret
    );

    console.log("Response data decrypted:", responseData);

    // Check what type of response this is based on the data structure
    if (responseData.signature && typeof responseData.signature === 'string') {
      // This is a sign message response
      console.log("Sign message response detected");
      addLog(JSON.stringify(responseData, null, 2));
    } else if (responseData.transaction) {
      // This is a sign transaction response
      console.log("Sign transaction response detected");
      try {
        const decodedTransaction = Transaction.from(bs58.decode(responseData.transaction));
        addLog(JSON.stringify(decodedTransaction, null, 2));
      } catch (error) {
        addLog(JSON.stringify(responseData, null, 2));
      }
    } else if (responseData.transactions) {
      // This is a sign all transactions response
      console.log("Sign all transactions response detected");
      try {
        const decodedTransactions = responseData.transactions.map((t: string) =>
          Transaction.from(bs58.decode(t))
        );
        addLog(JSON.stringify(decodedTransactions, null, 2));
      } catch (error) {
        addLog(JSON.stringify(responseData, null, 2));
      }
    } else {
      // Generic response
      console.log("Generic response detected");
      addLog(JSON.stringify(responseData, null, 2));
    }
    return {};
  }
  else if (params.get("disconnect") === "true" || url.includes("disconnect")) {
    // Handle disconnect response
    addLog("Disconnected!");
    return {
      sharedSecret: undefined,
      session: undefined,
      phantomWalletPublicKey: undefined
    };
  }

  // If we get here, log the URL for debugging but don't process unknown URLs
  if (url.includes('phantom') || params.get("data")) {
    addLog(`Unknown Phantom response: ${url}`);
  }
  
  return {};
};