declare module "socket.io-client" {
  export interface Socket {
    id: string;
    connected: boolean;
    disconnect(): this;
    connect(): this;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    on(event: string, listener: (...args: any[]) => void): this;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    off(event: string, listener?: (...args: any[]) => void): this;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    emit(event: string, ...args: any[]): this;
  }

  export interface ManagerOptions {
    [key: string]: unknown;
  }

  export interface SocketOptions {
    auth?:
      | Record<string, unknown>
      | ((cb: (data: Record<string, unknown>) => void) => void);
    transports?: string[];
    autoConnect?: boolean;
    [key: string]: unknown;
  }

  export function io(
    uri: string,
    opts?: Partial<ManagerOptions & SocketOptions>,
  ): Socket;
  export function io(opts?: Partial<ManagerOptions & SocketOptions>): Socket;
}