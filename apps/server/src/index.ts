import { createServer } from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";

// REST and the future WebSocket hub share one HTTP server.
const server = createServer(createApp());

server.listen(config.PORT, "0.0.0.0", () => {
  console.log(`Krikbuzz API listening on http://localhost:${config.PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
