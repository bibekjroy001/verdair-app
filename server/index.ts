import { createServer } from 'node:http';
import { handleRequest } from './app.ts';

const PORT = 3001;
/** Loopback only: the dev server has no business being reachable from the network. */
const HOST = '127.0.0.1';

const server = createServer(handleRequest);

server.listen(PORT, HOST, () => {
  console.info(`[Verdair Server] Running on http://${HOST}:${PORT}`);
});
