declare module "zkteco-js" {
  class Zkteco {
    constructor(ip: string, port?: number, inactivityTimeout?: number, timeout?: number);
    createSocket(): Promise<void>;
    disconnect(): Promise<void>;
    getInfo(): Promise<any>;
    getUsers(): Promise<{ data: any[] }>;
    setUser(uid: number, userid: string, name: string, password: string, role?: number, cardno?: number): Promise<void>;
    deleteUser(uid: number): Promise<void>;
    getAttendances(): Promise<{ data: any[] }>;
    getRealTimeLogs(callback: (log: any) => void): Promise<void>;
    getPIN(): Promise<string>;
    getTime(): Promise<string>;
    setTime(datetime: Date): Promise<void>;
    getFaceOn(): Promise<boolean>;
    getSSR(): Promise<string>;
    getDeviceVersion(): Promise<string>;
    getDeviceName(): Promise<string>;
    getPlatform(): Promise<string>;
    getOS(): Promise<string>;
    getAttendanceSize(): Promise<number>;
    clearAttendanceLog(): Promise<void>;
    clearData(): Promise<void>;
    voiceTest(): Promise<void>;
    getVendor(): Promise<string>;
    getProductTime(): Promise<string>;
    getMacAddress(): Promise<string>;
  }

  export = Zkteco;
}
