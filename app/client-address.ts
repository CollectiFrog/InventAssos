// The client's network address, for per-client rate limits (ADR 0018).

/** Internal header carrying the address `server.ts` saw; any value sent by a client is replaced. */
export const clientAddressHeader = 'x-inventassos-client-address'

/**
 * Writes the client address on the request, over whatever the client sent. The request itself is
 * changed: a copy would lose the signal that aborts when the visitor leaves.
 */
export function setClientAddress(request: Request, address: string): void {
  request.headers.set(clientAddressHeader, address)
}

/** The address set by `setClientAddress`, or "unknown" (tests, or a router used without it). */
export function clientAddressOf(request: Request): string {
  return request.headers.get(clientAddressHeader) || 'unknown'
}
