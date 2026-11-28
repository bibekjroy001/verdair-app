import { createServer } from 'node:http';
import { handleRequest } from './app.ts';

const PORT = 3001;

const server = createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`[AeroGuard Server] Running on http://127.0.0.1:${PORT}`);
});
