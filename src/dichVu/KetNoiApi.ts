/**
 * ============================================================================
 *  GIAO THỨC KẾT NỐI GOOGLE APPS SCRIPT (RPC + ĐỒNG BỘ GIỜ MÁY CHỦ + NFC) — V4.3.4-LTS
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  - Nâng cấp V4.3.4-LTS (ORIO-ARCH V2 — Khớp 3 Action Đọc Mới 5 Năm):
 *    + Bổ sung getBanGiaoByRange, adminGetDataHealth & adminPreviewPrune vào
 *      READ_SAFE_RETRY_ACTIONS và HEAVY_TIMEOUT_ACTIONS (35s–50s chống timeout
 *      khi quét dữ liệu dài hạn 5 năm)
 *  - Bảo toàn 100%: V4.2.2 ngưỡng timeout shiftOp (55s ghi / 15s poll status),
 *    C-05 + E-06 (55s PDF/Export/Prune/Snapshot/Restore, 28s tác vụ thường),
 *    chặn retry khi AbortError nếu không có clientTxId & ngày y khoa 07:00
 * ============================================================================
 */

import { KHOA_LUU_TRU, MAC_DINH_API_URL } from "../cauHinh/HangSoHeThong";
import type { SoCaTruc } from "../cauHinh/KieuDuLieu";

let lechGioMayChuMs = 0;

if (typeof window !== "undefined") {
  try {
    const daLuu = window.localStorage.getItem(KHOA_LUU_TRU.SERVER_OFFSET);
    if (daLuu) {
      const parsed = Number(daLuu);
      if (Number.isFinite(parsed)) lechGioMayChuMs = parsed;
    }
  } catch {
    lechGioMayChuMs = 0;
  }
}

export function chuanHoaChuoiVN(raw: string): string {
  const s = raw || "";
  try {
    return typeof s.normalize === "function" ? s.normalize("NFC") : s;
  } catch {
    return s;
  }
}

export function taoClientTxId(prefix = "TX"): string {
  const rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rnd}`;
}

export function capNhatLechGioMayChu(serverTimeMs?: number): void {
  if (
    typeof serverTimeMs === "number" &&
    Number.isFinite(serverTimeMs) &&
    serverTimeMs > 1700000000000
  ) {
    lechGioMayChuMs = serverTimeMs - Date.now();
    try {
      window.localStorage.setItem(
        KHOA_LUU_TRU.SERVER_OFFSET,
        String(lechGioMayChuMs)
      );
    } catch {
      // Bỏ qua lỗi quota trình duyệt
    }
  }
}

export function layGioTinCay(): Date {
  return new Date(Date.now() + lechGioMayChuMs);
}

export function layThanhPhanGioVN(d: Date = layGioTinCay()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const vnMs = d.getTime() + 7 * 3600 * 1000;
  const vn = new Date(vnMs);
  return {
    year: vn.getUTCFullYear(),
    month: vn.getUTCMonth() + 1,
    day: vn.getUTCDate(),
    hour: vn.getUTCHours(),
    minute: vn.getUTCMinutes(),
    second: vn.getUTCSeconds(),
  };
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function congNgayIso(isoDate: string, deltaDays: number): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const dt = new Date(
    Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
  );
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(
    dt.getUTCDate()
  )}`;
}

/**
 * Ngày làm việc chuẩn y khoa (trước 07:00 sáng thuộc Ca 4 ngày hôm trước)
 */
export function layNgayLamViecVN(d: Date = layGioTinCay()): string {
  const p = layThanhPhanGioVN(d);
  const homNay = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
  return p.hour < 7 ? congNgayIso(homNay, -1) : homNay;
}

/**
 * Quy đổi chuỗi ngày-giờ (YYYY-MM-DD HH:mm:ss) về đúng ngày y khoa 07:00 ➔ 07:00 GMT+7
 */
export function layNgayLamViecTuChuoiThoiGianVN(dtStr: string): string {
  const clean = (dtStr || "").trim();
  const m = clean.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})/);
  if (m) {
    const ngay = m[1];
    const gio = Number(m[2]);
    if (Number.isFinite(gio) && gio < 7) {
      return congNgayIso(ngay, -1);
    }
    return ngay;
  }
  const mDate = clean.match(/^(\d{4}-\d{2}-\d{2})$/);
  return mDate ? mDate[1] : "";
}

export function layCaTrucHienTaiVN(d: Date = layGioTinCay()): SoCaTruc {
  const p = layThanhPhanGioVN(d);
  const mins = p.hour * 60 + p.minute;
  if (mins >= 7 * 60 && mins < 11 * 60) return 1;
  if (mins >= 11 * 60 && mins < 13 * 60 + 30) return 2;
  if (mins >= 13 * 60 + 30 && mins < 17 * 60) return 3;
  return 4;
}

export function dinhDangNgayVN(isoDate: string): string {
  if (!isoDate) return "---";
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return isoDate;
}

export function dinhDangNgayGioHienTaiVN(d: Date = layGioTinCay()): string {
  const p = layThanhPhanGioVN(d);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(
    p.minute
  )}:${pad2(p.second)}`;
}

export function dinhDangDemNguoc(soGiay: number): string {
  const clamped = Math.max(0, Math.floor(soGiay));
  const phut = Math.floor(clamped / 60);
  const giay = clamped % 60;
  return `${pad2(phut)}:${pad2(giay)}`;
}

export interface KetQuaRpc {
  net: boolean;
  body: Record<string, unknown>;
}

const READ_SAFE_RETRY_ACTIONS: Readonly<Record<string, boolean>> = {
  getInitData: true,
  getKhoMauByRange: true,
  getBanGiaoByRange: true,
  timTuiMau: true,
  pollLogin2FA: true,
  adminListUsers: true,
  adminGetAuditLogs: true,
  adminGetDataHealth: true,
  adminPreviewPrune: true,
  adminExportJson: true,
};

// C-05 + E-06 + V4.3.4-LTS: Các tác vụ nặng dùng ngưỡng 35–55 giây
const HEAVY_TIMEOUT_ACTIONS: Readonly<Record<string, number>> = {
  xuatBienBanPdf: 55000,
  adminExportJson: 55000,
  adminPruneArchivedRows: 55000,
  adminCreateSnapshotNow: 55000,
  adminRunBackupSheets: 55000,
  adminRestoreJsonMerge: 55000,
  adminPreviewPrune: 50000,
  getKhoMauByRange: 45000,
  adminGetDataHealth: 35000,
  getBanGiaoByRange: 35000,
};

export async function goiApiGas(
  apiUrl: string,
  action: string,
  payload: Record<string, unknown> = {},
  token?: string,
  timeoutMs?: number
): Promise<KetQuaRpc> {
  const targetUrl = (apiUrl || MAC_DINH_API_URL).trim();
  if (!targetUrl) {
    return {
      net: false,
      body: {
        status: "error",
        code: "NO_URL",
        message:
          "Chưa cấu hình URL Google Apps Script (/exec). Vui lòng nhập URL API trên màn hình Đăng nhập.",
      },
    };
  }

  const laPollNhe =
    action === "shiftOp" && String(payload.op || "") === "status";
  const laShiftOpGhi = action === "shiftOp" && !laPollNhe;

  const effectiveTimeoutMs =
    typeof timeoutMs === "number" && timeoutMs > 0
      ? timeoutMs
      : laShiftOpGhi
      ? 55000
      : laPollNhe
      ? 15000
      : HEAVY_TIMEOUT_ACTIONS[action] || 28000;

  const coClientTxId =
    typeof payload.clientTxId === "string" &&
    payload.clientTxId.trim().length > 0;
  const maxAttempts =
    READ_SAFE_RETRY_ACTIONS[action] || laPollNhe || coClientTxId ? 2 : 1;

  for (let lan = 0; lan < maxAttempts; lan++) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, effectiveTimeoutMs);

    try {
      const response = await fetch(targetUrl, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, token, ...payload }),
        signal: controller.signal,
        redirect: "follow",
      });
      window.clearTimeout(timeoutId);

      const text = await response.text();
      try {
        const json = JSON.parse(text) as Record<string, unknown>;
        if (typeof json.serverTimeMs === "number") {
          capNhatLechGioMayChu(json.serverTimeMs);
        }
        return { net: true, body: json };
      } catch {
        return {
          net: false,
          body: {
            status: "error",
            code: "PARSE_ERR",
            message:
              "Phản hồi máy chủ không đúng chuẩn JSON (Hãy kiểm tra quyền Deploy Web App: Anyone).",
          },
        };
      }
    } catch (err: unknown) {
      window.clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === "AbortError";
      if (lan + 1 < maxAttempts && (!isAbort || coClientTxId)) {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 650);
        });
        continue;
      }
      return {
        net: false,
        body: {
          status: "error",
          code: "NETWORK",
          message: isAbort
            ? "Hết thời gian chờ phản hồi từ máy chủ Google Apps Script."
            : "Mất kết nối mạng hoặc URL API chưa chính xác.",
        },
      };
    }
  }

  return {
    net: false,
    body: { status: "error", code: "NETWORK", message: "Mất kết nối mạng." },
  };
}

export async function kiemTraKetNoiApiUrl(
  apiUrl: string
): Promise<{ ok: boolean; message: string }> {
  const cleanUrl = apiUrl.trim();
  if (
    !cleanUrl.startsWith("https://script.google.com/macros/s/") ||
    !cleanUrl.endsWith("/exec")
  ) {
    return {
      ok: false,
      message:
        "URL phải bắt đầu bằng https://script.google.com/macros/s/... và kết thúc bằng /exec",
    };
  }
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => {
    controller.abort();
  }, 12000);
  try {
    const res = await fetch(`${cleanUrl}?action=ping`, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);
    const json = (await res.json()) as Record<string, unknown>;
    if (json.status === "success") {
      if (typeof json.serverTimeMs === "number") {
        capNhatLechGioMayChu(json.serverTimeMs);
      }
      return {
        ok: true,
        message: "Kết nối thành công tới API ORIO - Bloodbank!",
      };
    }
    return {
      ok: false,
      message: "Endpoint phản hồi nhưng không đúng chuẩn ORIO - Bloodbank.",
    };
  } catch {
    window.clearTimeout(timeoutId);
    return {
      ok: false,
      message:
        "Không kết nối được tới URL này (Kiểm tra Deploy -> Anyone / Bất kỳ ai).",
    };
  }
}
