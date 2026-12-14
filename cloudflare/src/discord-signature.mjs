const hex = value => Uint8Array.from(
  value.match(/.{2}/g) || [],
  pair => parseInt(pair, 16)
);

export async function verified(request, body, key) {
  const signature = request.headers.get("X-Signature-Ed25519");
  const timestamp = request.headers.get("X-Signature-Timestamp");

  if (
    !signature
    || !timestamp
    || !/^[a-f0-9]{128}$/i.test(signature)
    || !/^[a-f0-9]{64}$/i.test(key || "")
  ) return false;

  try {
    const publicKey = await crypto.subtle.importKey(
      "raw",
      hex(key),
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    const bodyBytes = body instanceof Uint8Array
      ? body
      : new TextEncoder().encode(body);
    const timestampBytes = new TextEncoder().encode(timestamp);
    const signedMessage = new Uint8Array(timestampBytes.length + bodyBytes.length);
    signedMessage.set(timestampBytes);
    signedMessage.set(bodyBytes, timestampBytes.length);

    return crypto.subtle.verify(
      "Ed25519",
      publicKey,
      hex(signature),
      signedMessage
    );
  } catch {
    return false;
  }
}

export function discordPublicKeyMatches(configuredKey, applicationKey) {
  return /^[a-f0-9]{64}$/i.test(String(configuredKey || ""))
    && /^[a-f0-9]{64}$/i.test(String(applicationKey || ""))
    && configuredKey.toLowerCase() === applicationKey.toLowerCase();
}
