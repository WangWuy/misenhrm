import { Server as SocketServer } from "socket.io";

let ioInstance: SocketServer | null = null;

export function setSocketInstance(io: SocketServer): void {
  ioInstance = io;
}

export function getSocketInstance(): SocketServer | null {
  return ioInstance;
}
