"use client";

import { io, Socket } from "socket.io-client";
import { ensureAccessToken } from "@/lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function createLineupSocket(accessToken: string): Socket {
  return io(`${API_URL}/lineup`, {
    auth: (cb) => {
      void ensureAccessToken().then((fresh) => {
        cb({ token: fresh ?? accessToken });
      });
    },
    transports: ["websocket", "polling"],
    autoConnect: true,
  });
}
