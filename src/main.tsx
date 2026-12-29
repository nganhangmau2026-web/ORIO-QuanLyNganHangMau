/**
 * ============================================================================
 *  ĐIỂM KHỞI CHẠY ỨNG DỤNG & CẬP NHẬT PWA CHỦ ĐỘNG AN TOÀN (V4.1)
 *  - Vá D-03: Gỡ bỏ logic tiêm trùng lặp <link rel="manifest"> & icon vì đã
 *    khai báo tĩnh chuẩn iOS ngay trong index.html
 *  - Bảo toàn C5 + E5: Không tự động window.location.reload() khi đang có nhân
 *    viên đăng nhập; phát sự kiện "orio-sw-update-ready" để Header hiển thị
 *    nút cập nhật chủ động an toàn
 * ============================================================================
 */

import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { KHOA_LUU_TRU } from "./cauHinh/HangSoHeThong";
import { UngDungChinh } from "./UngDungChinh";

interface OrioSwWindow extends Window {
  __ORIO_SW_WAITING_REG__?: ServiceWorkerRegistration | null;
  __ORIO_SW_USER_APPROVED_RELOAD__?: boolean;
}

export const SU_KIEN_SW_CAP_NHAT = "orio-sw-update-ready";

function thongBaoCoBanCapNhatSw(reg: ServiceWorkerRegistration): void {
  const win = window as OrioSwWindow;
  win.__ORIO_SW_WAITING_REG__ = reg;
  window.dispatchEvent(new CustomEvent(SU_KIEN_SW_CAP_NHAT));
}

if (typeof window !== "undefined") {
  const host = window.location.hostname;
  const laMoiTruongSandbox =
    host.includes("csb.app") || host.includes("codesandbox.io");

  if (
    !laMoiTruongSandbox &&
    "serviceWorker" in navigator &&
    window.location.protocol === "https:"
  ) {
    let daTaiLaiDoSw = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (daTaiLaiDoSw) return;
      const win = window as OrioSwWindow;
      let dangDangNhap = false;
      try {
        const rawAuth = window.localStorage.getItem(KHOA_LUU_TRU.AUTH);
        dangDangNhap = Boolean(rawAuth && rawAuth !== "null");
      } catch {
        dangDangNhap = false;
      }
      // Chỉ tự reload nếu nhân viên vừa bấm nút Cập nhật hoặc đang ở màn hình Đăng nhập
      if (win.__ORIO_SW_USER_APPROVED_RELOAD__ || !dangDangNhap) {
        daTaiLaiDoSw = true;
        window.location.reload();
      }
    });

    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting) {
            thongBaoCoBanCapNhatSw(reg);
          }
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                thongBaoCoBanCapNhatSw(reg);
              }
            });
          });
          void reg.update().catch(() => undefined);
        })
        .catch(() => {
          // Bỏ qua nhẹ nhàng nếu trình duyệt không hỗ trợ SW
        });
    });
  }
}

const rootEl = document.getElementById("root");
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <UngDungChinh />
    </React.StrictMode>
  );
}
