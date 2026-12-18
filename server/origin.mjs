export function trusted(req, requireOrigin = true) {
  const { encrypted, localAddress, localPort } = req.socket;
  const host = (encrypted ? localAddress : "127.0.0.1") + ":" + localPort;
  const expected = (encrypted ? "https://" : "http://") + host;
  return (
    req.headers.host === host &&
    (req.headers.origin === expected || (!requireOrigin && !req.headers.origin))
  );
}
