// An iPhone asks for sound in pieces and may play nothing when it gets the whole file instead.
export function inPieces(bytes, range, headers) {
  const size = bytes.byteLength, [, from, to] = /^bytes=(\d{1,9})-(\d{0,9})$/.exec(range ?? '') ?? [], end = Math.min(to ? +to : Infinity, size - 1);
  headers = { ...headers, 'accept-ranges': 'bytes' };
  return from && +from <= end ? new Response(bytes.slice(+from, end + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${+from}-${end}/${size}` } }) : new Response(bytes, { headers });
}
