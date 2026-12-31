"use client";

import { io, Socket } from "socket.io-client";
import { ensureAccessToken, getApiOrigin } from "@/lib/api";

export function createLineupSocket(accessToken: string): Socket {
  return io(`${getApiOrigin()}/lineup`, {
    path: "/api/socket.io",
    auth: (cb) => {
      void ensureAccessToken().then((fresh) => {
        cb({ token: fresh ?? accessToken });
      });
    },
    // Vercel Functions exigem WebSocket direto; polling longo não atravessa instâncias.
    transports: ["websocket"],
    reconnection: true,
    autoConnect: true,
  });
}
