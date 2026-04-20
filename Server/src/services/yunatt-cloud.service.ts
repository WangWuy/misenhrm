import logger from "../utils/logger";

// =====================================================
// TYPES — matches actual YunAtt Cloud API response
// =====================================================

/** Raw API response from /cardRecord/queryForList */
interface YunAttRawPunchRecord {
  id: number;
  staffId: number;
  staffName: string;
  staffNumber: string;         // Person Code on cloud (maps to fingerprintId)
  series: string;              // Device serial: "NPP2024160"
  enrollid: string;            // User ID on device
  arriveTime: number;          // Epoch milliseconds
  arriveTimeStr: string;       // "2026-02-25 00:01"
  arriveDate: number;          // Epoch ms for date only
  attenceMachineName: string;  // "Sunbeam Paradise 8"
  mode: number;                // 8=face, 1=fingerprint, etc.
  inout: number;               // 0=check-in, 1=check-out
  temperature: number;
  logimage: string;
}

/** Normalized punch record for MisenHR consumption */
export interface YunAttPunchRecord {
  id: number;
  staffName: string;
  staffNo: string;
  cardTime: string;            // Normalized: "2026-03-24 08:30:15"
  machineSeries: string;       // "NPP2024160"
  machineName: string;
  verifyType: number;
}

/** Raw device from /attenceMachine/query */
export interface YunAttDevice {
  id: number;
  series: string;
  name: string;
  ip: string;
  status: number;              // 0=online, 1=offline
  contactTime: number;         // Epoch ms — last connection
  type: number;
}

export interface YunAttStaff {
  id: number;
  name: string;            // API returns 'name', not 'staffName'
  staffNumber: string;
  enrollid: string;
}

interface YunAttResponse<T> {
  total: number;
  rows: T[];
}

/** Normalize raw API record → standard MisenHR format */
function normalizeRecord(raw: YunAttRawPunchRecord): YunAttPunchRecord {
  return {
    id: raw.id,
    staffName: raw.staffName || "",
    staffNo: raw.staffNumber || raw.enrollid || "",
    cardTime: raw.arriveTimeStr || new Date(raw.arriveTime).toISOString().replace("T", " ").slice(0, 19),
    machineSeries: raw.series || "",
    machineName: raw.attenceMachineName || "",
    verifyType: raw.mode || 0,
  };
}

// =====================================================
// YUNATT CLOUD SERVICE
// =====================================================

export class YunAttCloudService {
  private baseUrl: string;
  private email: string;
  private password: string;
  private sessionId: string | null = null;
  private brand: string = "zx";

  constructor() {
    this.baseUrl = process.env.YUNATT_BASE_URL || "https://global.yunatt.com";
    this.email = process.env.YUNATT_EMAIL || "admin@misenhr.com";
    this.password = process.env.YUNATT_PASSWORD || "MisenHR2026!";
  }

  /**
   * Login to YunAtt Cloud — uses /login/emailLogin endpoint
   * Returns JSESSIONID cookie for subsequent API calls
   */
  async login(): Promise<boolean> {
    try {
      const loginUrl = `${this.baseUrl}/login/emailLogin`;
      const body = new URLSearchParams({
        email: this.email,
        password: this.password,
      });

      const response = await fetch(loginUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        redirect: "manual",
      });

      // Extract JSESSIONID from Set-Cookie
      const cookies = response.headers.getSetCookie?.() || [];
      for (const cookie of cookies) {
        const match = cookie.match(/JSESSIONID=([^;]+)/);
        if (match) {
          this.sessionId = match[1];
        }
      }

      // Fallback: check raw headers
      if (!this.sessionId) {
        const rawCookie = response.headers.get("set-cookie") || "";
        const match = rawCookie.match(/JSESSIONID=([^;]+)/);
        if (match) {
          this.sessionId = match[1];
        }
      }

      if (this.sessionId) {
        logger.info("YunAtt Cloud: Login successful");
        return true;
      }

      logger.error("YunAtt Cloud: Login failed - no session cookie");
      return false;
    } catch (error) {
      logger.error("YunAtt Cloud: Login error", { error });
      return false;
    }
  }

  /**
   * Make authenticated API call to YunAtt
   * Auto-refreshes session on 302/401
   */
  private async apiCall<T>(endpoint: string, params: Record<string, string>): Promise<T | null> {
    if (!this.sessionId) {
      const loggedIn = await this.login();
      if (!loggedIn) return null;
    }

    const url = `${this.baseUrl}${endpoint}`;
    const body = new URLSearchParams(params);
    const headers = {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: `JSESSIONID=${this.sessionId}; BRAND=${this.brand}; VI=0`,
    };

    try {
      const response = await fetch(url, { method: "POST", headers, body: body.toString() });

      // Session expired → re-login and retry once
      if (response.status === 302 || response.status === 401) {
        logger.warn("YunAtt Cloud: Session expired, re-logging in...");
        this.sessionId = null;
        const loggedIn = await this.login();
        if (!loggedIn) return null;

        const retryHeaders = {
          ...headers,
          Cookie: `JSESSIONID=${this.sessionId}; BRAND=${this.brand}; VI=0`,
        };
        const retryResponse = await fetch(url, { method: "POST", headers: retryHeaders, body: body.toString() });
        return await retryResponse.json() as T;
      }

      return await response.json() as T;
    } catch (error) {
      logger.error(`YunAtt API call failed: ${endpoint}`, { error });
      return null;
    }
  }

  // =====================================================
  // PUNCH RECORDS (Attendance Data)
  // =====================================================

  /**
   * Fetch punch records for a specific date range
   * This is the primary method for syncing attendance data
   */
  async getPunchRecords(startDate: string, endDate: string): Promise<YunAttPunchRecord[]> {
    const allRecords: YunAttPunchRecord[] = [];
    let offset = 0;
    const limit = 100;

    while (true) {
      const data = await this.apiCall<YunAttResponse<YunAttRawPunchRecord>>(
        "/cardRecord/queryForList",
        {
          sort: "s.staff_number",
          order: "asc",
          offset: offset.toString(),
          limit: limit.toString(),
          startDate,
          endDate,
          havePic: "0",
          search: "",
        }
      );

      if (!data || !data.rows || data.rows.length === 0) break;

      // Normalize raw API response → standard format
      const normalized = data.rows.map(normalizeRecord);
      allRecords.push(...normalized);

      if (allRecords.length >= data.total) break;
      offset += limit;
    }

    logger.info(`YunAtt Cloud: Fetched ${allRecords.length} punch records for ${startDate} ~ ${endDate}`);
    return allRecords;
  }

  // =====================================================
  // DEVICE MANAGEMENT
  // =====================================================

  /**
   * Get all registered devices and their status
   */
  async getDevices(): Promise<YunAttDevice[]> {
    const data = await this.apiCall<YunAttResponse<YunAttDevice>>(
      "/attenceMachine/query",
      { order: "asc", offset: "0", limit: "50" }
    );

    return data?.rows || [];
  }

  /**
   * Get device status summary (online/offline)
   */
  async getDeviceStatus(): Promise<{ series: string; name: string; status: number }[]> {
    const devices = await this.getDevices();
    return devices.map((d) => ({
      series: d.series,
      name: d.name,
      status: d.status,
    }));
  }



  // =====================================================
  // STAFF MANAGEMENT
  // =====================================================

  /**
   * Fetch all staff members from YunAtt cloud
   */
  async getStaffs(): Promise<YunAttStaff[]> {
    const allStaff: YunAttStaff[] = [];
    let offset = 0;
    const limit = 100;

    while (true) {
      const data = await this.apiCall<YunAttResponse<YunAttStaff>>(
        "/staff/query",
        {
          sort: "staff_number",
          order: "asc",
          offset: offset.toString(),
          limit: limit.toString(),
        }
      );

      if (!data || !data.rows || data.rows.length === 0) break;
      
      allStaff.push(...data.rows);

      if (allStaff.length >= data.total) break;
      offset += limit;
    }

    logger.info(`YunAtt Cloud: Fetched ${allStaff.length} staff members.`);
    return allStaff;
  }

  // =====================================================
  // CONNECTION TEST
  // =====================================================

  /**
   * Quick health check — login + verify session is valid
   */
  async testConnection(): Promise<{
    connected: boolean;
    devices: number;
    message: string;
  }> {
    try {
      const loggedIn = await this.login();
      if (!loggedIn) {
        return { connected: false, devices: 0, message: "Đăng nhập thất bại — kiểm tra YUNATT_EMAIL và YUNATT_PASSWORD" };
      }

      const devices = await this.getDevices();
      const onlineCount = devices.filter((d) => d.status === 0).length;

      return {
        connected: true,
        devices: devices.length,
        message: `${devices.length} thiết bị trên cloud · ${onlineCount} đang online`,
      };
    } catch (error) {
      return { connected: false, devices: 0, message: (error as Error).message };
    }
  }
}
