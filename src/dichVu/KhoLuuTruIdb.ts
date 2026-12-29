/**
 * ============================================================================
 *  KHO LƯU TRỮ BẤT ĐỒNG BỘ INDEXEDDB CHO DỮ LIỆU KHO MÁU (V4.1)
 *  - Vá D-05: Nâng trần lưu đệm lên 6.000 túi (khớp trọn cửa sổ Rolling 190
 *    ngày từ Backend) và tự xóa sạch cache khi kho thực tế rỗng (tránh hiện
 *    lại dữ liệu cũ sau khi dọn sạch Sheet)
 *  - Tự động di cư & giải phóng khóa localStorage cũ (ORIO_BB_KHO_MAU_CACHE_V1)
 * ============================================================================
 */

import { KHOA_LUU_TRU } from "../cauHinh/HangSoHeThong";
import type { TuiMau } from "../cauHinh/KieuDuLieu";

const DB_NAME = "ORIO_BLOODBANK_DATA_CACHE_V4";
const STORE_NAME = "kho_cache_store";
const KEY_KHO_MAU = "kho_mau_rolling_v4";
const MAX_IDB_CACHE_ROWS = 6000;

function moKetNoiIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function docKhoMauCacheIdb(): Promise<TuiMau[]> {
  const db = await moKetNoiIdb();
  if (db) {
    const tuIdb = await new Promise<TuiMau[] | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const getReq = tx.objectStore(STORE_NAME).get(KEY_KHO_MAU);
        getReq.onsuccess = () => {
          resolve(
            Array.isArray(getReq.result) ? (getReq.result as TuiMau[]) : null
          );
        };
        getReq.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    try {
      db.close();
    } catch {
      // ignore
    }
    if (tuIdb && tuIdb.length > 0) return tuIdb;
  }

  // Fallback di cư 1 lần từ khóa localStorage cũ (nếu có) rồi dọn gọn localStorage
  if (typeof window !== "undefined") {
    try {
      const legacyRaw = window.localStorage.getItem(KHOA_LUU_TRU.KHO_MAU_CACHE);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as TuiMau[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          void ghiKhoMauCacheIdb(parsed);
          window.localStorage.removeItem(KHOA_LUU_TRU.KHO_MAU_CACHE);
          return parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return [];
}

export async function ghiKhoMauCacheIdb(danhSach: TuiMau[]): Promise<void> {
  const db = await moKetNoiIdb();
  if (!db) return;

  const banLuu = danhSach.slice(0, MAX_IDB_CACHE_ROWS);
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      if (banLuu.length === 0) {
        store.delete(KEY_KHO_MAU);
      } else {
        store.put(banLuu, KEY_KHO_MAU);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  try {
    db.close();
  } catch {
    // ignore
  }

  try {
    window.localStorage.removeItem(KHOA_LUU_TRU.KHO_MAU_CACHE);
  } catch {
    // ignore
  }
}
