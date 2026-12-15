/**
 * ============================================================================
 *  LOGO ORIO - BLOODBANK ĐA TRÌNH DUYỆT (PNG CHUẨN PWA), TOAST & BOUNDARY (V3.1)
 *  Khoa Xét Nghiệm – Bệnh viện Đa khoa Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Đồng nhất ưu tiên /orio-bloodbank-logo.png (khớp manifest, sw.js & index.html)
 *  - Nén ảnh Logo nạp cục bộ qua <canvas> 256×256px (< 35 KB) bảo vệ localStorage
 * ============================================================================
 */

import React, { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Info,
} from "lucide-react";
import { LOGO_DUONG_DAN, TEN_UNG_DUNG } from "../cauHinh/HangSoHeThong";
import type { ThongBaoToast } from "../cauHinh/KieuDuLieu";

const KHOA_LOGO_CUC_BO = "ORIO_BB_CUSTOM_LOGO_DATAURL_V1";
const SU_KIEN_DOI_LOGO = "orio-logo-updated";

const CAC_DUONG_DAN_LOGO: readonly string[] = Array.from(
  new Set([
    LOGO_DUONG_DAN,
    "/orio-bloodbank-logo.png",
    "/public/orio-bloodbank-logo.png",
    "/orio-bloodbank-logo.jpg",
    "/orio-bloodbank-logo.jpeg",
  ])
);

function nenAnhLogoVeCanvas256(file: File): Promise<string> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve("");
          return;
        }
        const minSide = Math.min(
          img.naturalWidth || size,
          img.naturalHeight || size
        );
        const sx = Math.max(
          0,
          Math.floor(((img.naturalWidth || size) - minSide) / 2)
        );
        const sy = Math.max(
          0,
          Math.floor(((img.naturalHeight || size) - minSide) / 2)
        );

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let compressed = canvas.toDataURL("image/png");
        if (compressed.length > 48000) {
          compressed = canvas.toDataURL("image/jpeg", 0.8);
        }
        URL.revokeObjectURL(objectUrl);
        resolve(compressed);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve("");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve("");
    };
    img.src = objectUrl;
  });
}

interface LogoOrioProps {
  kichThuoc?: "sm" | "md" | "lg";
  className?: string;
}

export function LogoOrioBloodbank({
  kichThuoc = "md",
  className = "",
}: LogoOrioProps) {
  const [logoCucBo, setLogoCucBo] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem(KHOA_LOGO_CUC_BO) || "";
    } catch {
      return "";
    }
  });
  const [chiSoThu, setChiSoThu] = useState<number>(0);
  const inputFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onLogoUpdated = (): void => {
      try {
        setLogoCucBo(window.localStorage.getItem(KHOA_LOGO_CUC_BO) || "");
      } catch {
        // ignore
      }
    };
    window.addEventListener(SU_KIEN_DOI_LOGO, onLogoUpdated);
    return () => {
      window.removeEventListener(SU_KIEN_DOI_LOGO, onLogoUpdated);
    };
  }, []);

  const handleChonAnhLogo = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    void nenAnhLogoVeCanvas256(file).then((dataUrl) => {
      if (!dataUrl || !dataUrl.startsWith("data:image/")) return;
      try {
        window.localStorage.setItem(KHOA_LOGO_CUC_BO, dataUrl);
      } catch {
        // ignore quota
      }
      setLogoCucBo(dataUrl);
      window.dispatchEvent(new Event(SU_KIEN_DOI_LOGO));
    });
    e.target.value = "";
  };

  const sizeCls =
    kichThuoc === "lg"
      ? "w-20 h-20 rounded-[22px]"
      : kichThuoc === "sm"
      ? "w-10 h-10 sm:w-11 sm:h-11 rounded-2xl"
      : "w-12 h-12 rounded-2xl";

  const nguonHienTai =
    logoCucBo ||
    (chiSoThu < CAC_DUONG_DAN_LOGO.length ? CAC_DUONG_DAN_LOGO[chiSoThu] : "");

  return (
    <div
      className="relative shrink-0 cursor-pointer"
      title="Nhấp đúp để chọn file ảnh Logo ORIO - Bloodbank trực tiếp từ máy tính"
      onDoubleClick={() => {
        inputFileRef.current?.click();
      }}
    >
      <input
        ref={(el) => {
          inputFileRef.current = el;
        }}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleChonAnhLogo}
        className="hidden"
      />

      {nguonHienTai ? (
        <img
          src={nguonHienTai}
          alt={TEN_UNG_DUNG}
          onError={() => {
            if (logoCucBo) {
              setLogoCucBo("");
            } else {
              setChiSoThu((prev) => prev + 1);
            }
          }}
          className={`${sizeCls} object-cover shadow-lg border-2 border-sky-300/80 ${className}`}
        />
      ) : (
        <div
          onClick={() => {
            inputFileRef.current?.click();
          }}
          className={`${sizeCls} bg-gradient-to-br from-sky-500 via-blue-600 to-violet-600 border-2 border-sky-200/80 shadow-lg flex flex-col items-center justify-center text-white ${className}`}
        >
          <Droplets
            className={
              kichThuoc === "lg"
                ? "w-9 h-9 text-rose-200"
                : kichThuoc === "sm"
                ? "w-5 h-5 text-rose-200"
                : "w-6 h-6 text-rose-200"
            }
          />
          {kichThuoc === "lg" && (
            <span className="text-[9px] font-black tracking-widest mt-0.5 text-cyan-100">
              CHỌN LOGO
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface DanhSachThongBaoNoiProps {
  toasts: ThongBaoToast[];
}

export function DanhSachThongBaoNoi({ toasts }: DanhSachThongBaoNoiProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-20 lg:bottom-4 right-3 left-3 sm:left-auto sm:max-w-md z-[75] space-y-2 pointer-events-none">
      {toasts.map((t) => {
        const cls =
          t.loai === "success"
            ? "bg-emerald-900/95 border-emerald-400/50 text-white"
            : t.loai === "error"
            ? "bg-rose-900/95 border-rose-400/50 text-white"
            : t.loai === "warning"
            ? "bg-amber-900/95 border-amber-400/60 text-amber-50"
            : "bg-slate-900/95 border-sky-400/40 text-white";

        return (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-2xl border shadow-xl backdrop-blur-md text-xs font-bold flex items-start gap-2.5 ${cls}`}
          >
            {t.loai === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            ) : t.loai === "error" ? (
              <AlertOctagon className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
            ) : t.loai === "warning" ? (
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
            )}
            <span className="leading-snug">{t.noiDung}</span>
          </div>
        );
      })}
    </div>
  );
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  coLoi: boolean;
  thongDiepLoi: string;
}

export class KhungBaoVeLoiUngDung extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { coLoi: false, thongDiepLoi: "" };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg =
      error instanceof Error
        ? error.message
        : String(error || "Lỗi không xác định");
    return { coLoi: true, thongDiepLoi: msg };
  }

  handleTaiLaiAnToan = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.coLoi) {
      return (
        <div className="min-h-screen bg-[#F5F9FF] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border-2 border-rose-200 shadow-soft p-6 space-y-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertOctagon className="w-8 h-8" />
            </div>
            <h2 className="text-base font-black uppercase text-slate-900">
              ORIO - Bloodbank Tự Bảo Vệ An Toàn
            </h2>
            <p className="text-xs font-semibold text-slate-600 leading-relaxed">
              Phát hiện sự cố hiển thị cục bộ:{" "}
              <span className="font-mono text-rose-700">
                {this.state.thongDiepLoi}
              </span>
              . Toàn bộ dữ liệu trên Google Sheet vẫn an toàn tuyệt đối.
            </p>
            <button
              type="button"
              onClick={this.handleTaiLaiAnToan}
              className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black uppercase tracking-wider shadow-md transition"
            >
              Tải lại ứng dụng ngay
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default LogoOrioBloodbank;
