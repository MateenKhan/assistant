const DEFAULT_TEST_PORT = 5300;
const RESERVED_PORTS = new Set([5173, 4173]);

export function testPort(raw: string | undefined = process.env.TEST_PORT): number {
  const port = raw === undefined || raw.trim() === '' ? DEFAULT_TEST_PORT : Number(raw);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`TEST_PORT must be a whole port number, got "${raw}".`);
  }
  if (RESERVED_PORTS.has(port)) {
    throw new Error(`TEST_PORT ${port} is reserved for other work. Take the first free port from 5300 upward.`);
  }
  return port;
}
