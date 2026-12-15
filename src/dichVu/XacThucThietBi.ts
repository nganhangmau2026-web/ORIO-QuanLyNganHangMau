/**
 * ============================================================================
 *  KHÓA THIẾT BỊ 1–1 (WEBAUTHN VÂN TAY/FACEID + DEVICE ID BỀN VỮNG INDEXEDDB) — V4.1
 *  - Vá B-01: Bổ sung bù đệm '=' cho Base64Url trong base64UrlSangUint8()
 *    chống lỗi InvalidCharacterError trên Safari iOS / WebKit với Passkey 16/20/32/64B
 *  - Vá D-05: Luôn đóng kết nối IndexedDB (db.close()) sau mọi giao dịch đọc/ghi
 *  - Tự động nhận diện môi trường Vercel HTTPS vs CodeSandbox iframe
 * ============================================================================
 */

import { KHOA_LUU_TRU } from "../cauHinh/HangSoHeThong";

const IDB_NAME = "ORIO_BLOODBANK_DEVICE_VAULT";
const IDB_STORE = "device_meta";
const IDB_KEY = "persistent_device_id";

export interface ThongTinThietBiCucBo {
  deviceId: string;
  deviceLabel: string;
  hoTroWebAuthn: boolean;
  laMoiTruongIframeThuNghiem: boolean;
}

function taoChuoiNgauNhien(length: number): string {
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function docDeviceIdTuIndexedDb(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(IDB_STORE, "readonly");
          const getReq = tx.objectStore(IDB_STORE).get(IDB_KEY);
          getReq.onsuccess = () => {
            const val =
              typeof getReq.result === "string" ? getReq.result : null;
            try {
              db.close();
            } catch {
              // ignore
            }
            resolve(val);
          };
          getReq.onerror = () => {
            try {
              db.close();
            } catch {
              // ignore
            }
            resolve(null);
          };
        } catch {
          try {
            db.close();
          } catch {
            // ignore
          }
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function ghiDeviceIdVaoIndexedDb(deviceId: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      resolve();
      return;
    }
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).put(deviceId, IDB_KEY);
          tx.oncomplete = () => {
            try {
              db.close();
            } catch {
              // ignore
            }
            resolve();
          };
          tx.onerror = () => {
            try {
              db.close();
            } catch {
              // ignore
            }
            resolve();
          };
        } catch {
          try {
            db.close();
          } catch {
            // ignore
          }
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function nhanDienTenThietBi(): string {
  const ua = navigator.userAgent || "";
  let heDieuHanh = "Thiết bị Web";
  if (/iPhone/i.test(ua)) heDieuHanh = "iPhone";
  else if (/iPad/i.test(ua)) heDieuHanh = "iPad";
  else if (/Android/i.test(ua)) {
    const m = ua.match(/Android\s[\d.]+;\s([^;)]+)/i);
    heDieuHanh =
      m && m[1] ? `Android (${m[1].trim().slice(0, 24)})` : "Android";
  } else if (/Windows/i.test(ua)) heDieuHanh = "Windows PC";
  else if (/Mac OS/i.test(ua)) heDieuHanh = "Mac";

  const trinhDuyet = /Edg/i.test(ua)
    ? "Edge"
    : /Chrome/i.test(ua)
    ? "Chrome"
    : /Safari/i.test(ua)
    ? "Safari"
    : /Firefox/i.test(ua)
    ? "Firefox"
    : "Browser";

  return `${heDieuHanh} • ${trinhDuyet}`;
}

export function kiemTraMoiTruongIframe(): boolean {
  try {
    const inIframe = window.self !== window.top;
    const host = window.location.hostname || "";
    return inIframe || host.includes("csb.app") || host.includes("codesandbox");
  } catch {
    return true;
  }
}

export async function layHoacTaoThongTinThietBi(): Promise<ThongTinThietBiCucBo> {
  let id = "";
  try {
    const fromIdb = await docDeviceIdTuIndexedDb();
    const fromLs = window.localStorage.getItem(KHOA_LUU_TRU.DEVICE_ID) || "";
    id = fromIdb || fromLs || `DEV_${taoChuoiNgauNhien(12).toUpperCase()}`;
    if (fromLs !== id) {
      window.localStorage.setItem(KHOA_LUU_TRU.DEVICE_ID, id);
    }
    if (fromIdb !== id) {
      await ghiDeviceIdVaoIndexedDb(id);
    }
  } catch {
    id = `DEV_${taoChuoiNgauNhien(12).toUpperCase()}`;
  }

  const laIframe = kiemTraMoiTruongIframe();
  const hoTroWebAuthn =
    !laIframe &&
    typeof window !== "undefined" &&
    Boolean(window.PublicKeyCredential) &&
    window.isSecureContext;

  return {
    deviceId: id,
    deviceLabel: nhanDienTenThietBi(),
    hoTroWebAuthn,
    laMoiTruongIframeThuNghiem: laIframe,
  };
}

function bufferSangBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// B-01: Bù đệm '=' chuẩn Base64 trước khi gọi window.atob() (vá lỗi Safari iOS)
function base64UrlSangUint8(b64url: string): Uint8Array {
  const base = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (base.length % 4)) % 4;
  const padded = base + "=".repeat(padLen);
  const bin = window.atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/**
 * Tạo khóa Passkey sinh trắc học (Vân tay / FaceID) khi nhân viên đăng ký điện thoại chính chủ
 */
export async function dangKySinhTracHocWebAuthn(
  userId: string,
  userName: string
): Promise<{ ok: boolean; credId: string; message: string }> {
  if (
    kiemTraMoiTruongIframe() ||
    !window.PublicKeyCredential ||
    !window.isSecureContext
  ) {
    return {
      ok: false,
      credId: "",
      message:
        "Môi trường hiện tại không hỗ trợ WebAuthn, sẽ sử dụng khóa DeviceID dự phòng.",
    };
  }

  try {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const userBytes = new TextEncoder().encode(userId);

    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: "ORIO - Bloodbank BVĐK Cà Mau",
          id: window.location.hostname,
        },
        user: {
          id: userBytes,
          name: userId,
          displayName: userName,
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
        },
        timeout: 45000,
      },
    })) as PublicKeyCredential | null;

    if (!cred) {
      return {
        ok: false,
        credId: "",
        message: "Đã hủy xác thực sinh trắc học.",
      };
    }

    return {
      ok: true,
      credId: bufferSangBase64Url(cred.rawId),
      message: "Đã khởi tạo khóa sinh trắc học Vân tay / FaceID thành công.",
    };
  } catch {
    return {
      ok: false,
      credId: "",
      message: "Thiết bị chưa bật Vân tay/FaceID hoặc người dùng đã hủy.",
    };
  }
}

/**
 * Yêu cầu chạm Vân tay / soi FaceID trực tiếp trước khi mở Checklist hoặc Camera quét xác nhận
 */
export async function xacThucSinhTracHocWebAuthn(
  credId: string,
  legacyMode: boolean
): Promise<{ ok: boolean; message: string }> {
  if (
    legacyMode ||
    !credId ||
    kiemTraMoiTruongIframe() ||
    !window.PublicKeyCredential
  ) {
    return { ok: true, message: "Xác thực theo DeviceID dự phòng." };
  }

  try {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const credBytes = base64UrlSangUint8(credId);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: "public-key",
            id: credBytes.buffer as ArrayBuffer,
          },
        ],
        userVerification: "required",
        timeout: 45000,
      },
    });

    if (!assertion) {
      return {
        ok: false,
        message: "Xác thực Vân tay / FaceID không thành công.",
      };
    }
    return {
      ok: true,
      message: "Xác thực sinh trắc học chính chủ thành công!",
    };
  } catch {
    return {
      ok: false,
      message: "Không thể xác thực Vân tay / FaceID trên thiết bị này!",
    };
  }
}
