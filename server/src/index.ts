import { networkInterfaces } from "node:os";
import { createApp } from "./app";
import { serverConfig } from "./config";

const { PORT } = serverConfig;

// 0.0.0.0 = listen on every network interface, so a phone on the same Wi-Fi
// can reach the laptop. "localhost" would only accept connections from the laptop itself.
createApp().listen(PORT, "0.0.0.0", () => {
  console.log(`Lawable server listening on port ${PORT}`);
  console.log(`  This laptop:  http://localhost:${PORT}/health`);
  for (const address of lanAddresses()) {
    console.log(`  Your phone:   http://${address}:${PORT}/health  (put this in app/.env)`);
  }
});

function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((iface) => iface !== undefined && iface.family === "IPv4" && !iface.internal)
    .map((iface) => iface!.address);
}
