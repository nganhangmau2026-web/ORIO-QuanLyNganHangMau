/**
 * ============================================================================
 *  HẰNG SỐ HỆ THỐNG, LIVE REGISTRY CHẾ PHẨM, BẢNG MÀU PASTEL & BỘ IN ĐỘNG (V4.3.4-LTS)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT BY HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (Phân Loại Chế Phẩm Động 100% Theo Tab 7.2):
 *    + Bổ sung Live Product Registry (capNhatDanhMucChePhamHoatDong,
 *      layDanhMucChePhamHoatDong, xacDinhNhomChePham) không tạo circular import
 *    + Nâng cấp layStylePastelChePham() đọc trực tiếp từ xacDinhNhomChePham()
 *      để mọi mã Tiểu cầu mới (VD: KTCM...) tự nhận màu tím Violet & mọi mã
 *      Huyết tương/Tủa lạnh mới tự nhận màu vàng Amber trên toàn ứng dụng
 *  - Bảo toàn 100% LOGO_DUONG_DAN, MAC_DINH_API_URL (/exec), mốc tự đăng xuất
 *    20 phút (THOI_GIAN_TU_DANG_XUAT_PC_MS), danh pháp KHC / HTTĐL / KTCPOOL /
 *    KTCKIT, 4 chuẩn in ấn & khóa dọn <style> in động (D7)
 * ============================================================================
 */

import type {
  CauHinhChePham,
  CauHinhHeThong,
  CauHinhNguon,
  NhomTuongThich,
  SoCaTruc,
} from "./KieuDuLieu";

export const TEN_UNG_DUNG = "ORIO - BLOODBANK";
export const PHIEN_BAN_UNG_DUNG = "V4.2.1";
export const LOGO_DUONG_DAN = "/orio-bloodbank-logo.png";

export const THOI_GIAN_TU_DANG_XUAT_PC_MS = 20 * 60 * 1000;
export const CANH_BAO_TU_DANG_XUAT_PC_MS = 60 * 1000;

/**
 * ============================================================================
 *  >>> LINK API GOOGLE APPS SCRIPT (/exec) ĐÃ DÁN CỨNG <<<
 * ============================================================================
 */
export const MAC_DINH_API_URL =
  "https://script.google.com/macros/s/AKfycbyq1NzqeQ52vuLImKStkmx4nWFMrozBrCXhE8oZsiH5tXoo9ZgIPZPEBkBJCkRt0IV1OQ/exec";

export const KHOA_LUU_TRU = Object.freeze({
  API_URL: "ORIO_BB_API_URL_V1",
  AUTH: "ORIO_BB_AUTH_V1",
  DATA_VERSION: "ORIO_BB_DATA_VERSION_V1",
  SERVER_OFFSET: "ORIO_BB_SERVER_OFFSET_V1",
  KHO_MAU_CACHE: "ORIO_BB_KHO_MAU_CACHE_V1",
  PENDING_URL_QR: "ORIO_BB_PENDING_URL_QR_V1",
  LAST_SOURCE_LOCK: "ORIO_BB_LAST_SOURCE_LOCK_V1",
  DEVICE_ID: "ORIO_BB_DEVICE_ID_V1",
  BATCH_TRAY: "ORIO_BB_BATCH_TRAY_V4",
});

export const DANH_SACH_NHOM_MAU = [
  "O+",
  "A+",
  "B+",
  "AB+",
  "O-",
  "A-",
  "B-",
  "AB-",
] as const;

export const DANH_SACH_ABO = ["A", "B", "AB", "O"] as const;
export const DANH_SACH_RH = ["+", "-"] as const;

export const DANH_SACH_KHOA_NOI_VIEN: readonly string[] = [
  "Cấp Cứu",
  "Hồi Sức Tích Cực - Chống Độc",
  "Lọc Máu",
  "Huyết Học Lâm Sàng - Cơ Xương Khớp",
  "Nội Tiêu Hóa",
  "Phẫu Thuật Gây Mê Hồi Sức",
  "Ung Bướu",
  "Tim Mạch",
  "Chấn Thương Chỉnh Hình - Bỏng",
  "Nội Tiết",
  "Hô Hấp - Lao",
  "Ngoại Tổng Hợp",
  "Thần Kinh",
  "Lão Học",
  "Dịch Vụ",
  "Truyền Nhiễm",
  "Ngoại Thần Kinh",
  "Tâm Thần",
  "Mắt",
  "Tai - Mũi - Họng",
  "Răng Hàm Mặt",
  "Da Liễu",
];

export const DANH_SACH_BENH_VIEN_NGOAI_VIEN: readonly string[] = [
  "Bệnh viện Đa Khoa Cái Nước",
  "Bệnh viện Đa Khoa Trần Văn Thời",
  "Bệnh viện Đa Khoa Hoàn Mỹ Minh Hải",
  "Trung Tâm Y Tế Khu Vực Thới Bình",
  "Bệnh viện Đa Khoa Đầm Dơi",
  "Bệnh viện Đa Khoa Năm Căn",
  "Bệnh viện Sản Nhi Cà Mau",
];

export const CAU_HINH_NGUON_MAC_DINH: CauHinhNguon[] = [
  {
    maNguon: "BVCT",
    tenDonVi: "BV Huyết Học - Truyền Máu Cần Thơ",
    nhomBaoCao: "TM-HN-CD",
    tienToGoiY: "CD,BV,CT,TM,HN",
    trangThai: "ACTIVE",
  },
  {
    maNguon: "CHORAY",
    tenDonVi: "Trung Tâm Truyền Máu Chợ Rẫy",
    nhomBaoCao: "CHO_RAY",
    tienToGoiY: "CR,2692",
    trangThai: "ACTIVE",
  },
  {
    maNguon: "VIEN_HHTM",
    tenDonVi: "Viện Huyết Học - Truyền Máu TW",
    nhomBaoCao: "TM-HN-CD",
    tienToGoiY: "VHH,TW",
    trangThai: "ACTIVE",
  },
  {
    maNguon: "BV_TMHH_HCM",
    tenDonVi: "BV Truyền Máu Huyết Học TP.HCM",
    nhomBaoCao: "CHO_RAY",
    tienToGoiY: "HCM,TMHH",
    trangThai: "ACTIVE",
  },
];

export const CAU_HINH_CHE_PHAM_MAC_DINH: CauHinhChePham[] = [
  {
    maChePham: "KHC",
    tenHienThi: "Khối Hồng Cầu (KHC)",
    nhanTem247: "KHC",
    theTichHopLe: ["250", "350", "450"],
    nhomTuongThich: "HONG_CAU",
    trangThai: "ACTIVE",
  },
  {
    maChePham: "HTTĐL",
    tenHienThi: "Huyết Tương Tươi Đông Lạnh (HTTĐL)",
    nhanTem247: "HTTĐL",
    theTichHopLe: ["150", "200"],
    nhomTuongThich: "HUYET_TUONG",
    trangThai: "ACTIVE",
  },
  {
    maChePham: "KTCPOOL",
    tenHienThi: "Khối Tiểu Cầu Pool (KTCPOOL)",
    nhanTem247: "TC PL",
    theTichHopLe: ["150", "200", "250"],
    nhomTuongThich: "TIEU_CAU",
    trangThai: "ACTIVE",
  },
  {
    maChePham: "KTCKIT",
    tenHienThi: "Khối Tiểu Cầu Kit (KTCKIT)",
    nhanTem247: "TC KID",
    theTichHopLe: ["200", "250"],
    nhomTuongThich: "TIEU_CAU",
    trangThai: "ACTIVE",
  },
];

export const CAU_HINH_HE_THONG_MAC_DINH: CauHinhHeThong = {
  deadlines: {
    "1": "11:30",
    "2": "13:45",
    "3": "16:45",
    "4": "08:00",
  },
  warningBeforeMinutes: 15,
  enforceDeviceLock: true,
  enforceLogin2FA: true,
  login2faBypassMap: {},
  allowSelfContinueUserIds: [],
  backupSheetId1: "",
  backupSheetId2: "",
  pdfFolderId: "",
  docTemplateId: "",
  snapshotFolderId: "",
};

export interface ThongTinCaTrucUI {
  nhanDayDu: string;
  nhanNgan: string;
  khungGio: string;
  badgeClass: string;
  cardBorderClass: string;
  softBgClass: string;
}

export const THONG_TIN_4_CA: Record<SoCaTruc, ThongTinCaTrucUI> = {
  1: {
    nhanDayDu: "Ca 1 (07h00 – 11h00)",
    nhanNgan: "Ca 1",
    khungGio: "07:00 – 11:00",
    badgeClass: "bg-sky-500 text-white border border-sky-400",
    cardBorderClass: "border-sky-200",
    softBgClass: "bg-sky-50/70",
  },
  2: {
    nhanDayDu: "Ca 2 (11h00 – 13h30)",
    nhanNgan: "Ca 2",
    khungGio: "11:00 – 13:30",
    badgeClass: "bg-amber-500 text-white border border-amber-400",
    cardBorderClass: "border-amber-200",
    softBgClass: "bg-amber-50/70",
  },
  3: {
    nhanDayDu: "Ca 3 (13h30 – 17h00)",
    nhanNgan: "Ca 3",
    khungGio: "13:30 – 17:00",
    badgeClass: "bg-emerald-500 text-white border border-emerald-400",
    cardBorderClass: "border-emerald-200",
    softBgClass: "bg-emerald-50/70",
  },
  4: {
    nhanDayDu: "Ca 4 (17h00 – 07h00)",
    nhanNgan: "Ca 4",
    khungGio: "17:00 – 07:00",
    badgeClass: "bg-violet-500 text-white border border-violet-400",
    cardBorderClass: "border-violet-200",
    softBgClass: "bg-violet-50/70",
  },
};

/* ==================== LIVE PRODUCT REGISTRY (V4.3.4-LTS) ==================== */

let danhMucChePhamHoatDong: readonly CauHinhChePham[] =
  CAU_HINH_CHE_PHAM_MAC_DINH;

function chuanHoaMaChePhamCoBan(raw: string): string {
  const s = raw || "";
  const nfc = typeof s.normalize === "function" ? s.normalize("NFC") : s;
  const u = nfc.trim().toUpperCase();
  if (u === "HTTDL" || u === "HTĐL" || u === "HTTĐL") return "HTTĐL";
  if (u === "TIỂU CẦU POOL" || u === "TC PL" || u === "KTCPOOL") {
    return "KTCPOOL";
  }
  if (u === "TIỂU CẦU KIT" || u === "TC KID" || u === "KTCKIT") {
    return "KTCKIT";
  }
  return u;
}

export function capNhatDanhMucChePhamHoatDong(
  danhSach?: readonly CauHinhChePham[] | null
): void {
  if (Array.isArray(danhSach) && danhSach.length > 0) {
    danhMucChePhamHoatDong = danhSach;
  } else {
    danhMucChePhamHoatDong = CAU_HINH_CHE_PHAM_MAC_DINH;
  }
}

export function layDanhMucChePhamHoatDong(): readonly CauHinhChePham[] {
  return danhMucChePhamHoatDong;
}

/**
 * Nguồn chân lý duy nhất phân loại nhóm chế phẩm (HONG_CAU | HUYET_TUONG | TIEU_CAU):
 * 1. Ưu tiên tra danh mục CAU_HINH_CHE_PHAM (Tab 7.2) theo maChePham / nhanTem247
 * 2. Fallback thông minh theo danh pháp y khoa cho dữ liệu lịch sử / mã mới
 */
export function xacDinhNhomChePham(
  loaiChePham: string,
  danhSachChePham?: readonly CauHinhChePham[]
): NhomTuongThich {
  const cp = chuanHoaMaChePhamCoBan(loaiChePham);
  if (!cp) return "HONG_CAU";

  const nguonTra =
    Array.isArray(danhSachChePham) && danhSachChePham.length > 0
      ? danhSachChePham
      : danhMucChePhamHoatDong;

  for (const cfg of nguonTra) {
    if (!cfg || !cfg.maChePham) continue;
    if (chuanHoaMaChePhamCoBan(cfg.maChePham) === cp) {
      if (
        cfg.nhomTuongThich === "HONG_CAU" ||
        cfg.nhomTuongThich === "HUYET_TUONG" ||
        cfg.nhomTuongThich === "TIEU_CAU"
      ) {
        return cfg.nhomTuongThich;
      }
    }
  }

  for (const cfg of nguonTra) {
    if (!cfg || !cfg.nhanTem247) continue;
    if (chuanHoaMaChePhamCoBan(cfg.nhanTem247) === cp) {
      if (
        cfg.nhomTuongThich === "HONG_CAU" ||
        cfg.nhomTuongThich === "HUYET_TUONG" ||
        cfg.nhomTuongThich === "TIEU_CAU"
      ) {
        return cfg.nhomTuongThich;
      }
    }
  }

  if (
    cp === "HTTĐL" ||
    cp === "HTTDL" ||
    cp.startsWith("HTT") ||
    cp === "FFP" ||
    cp === "CRYO" ||
    cp.includes("HUYẾT TƯƠNG") ||
    cp.includes("HUYET TUONG") ||
    cp.includes("TỦA LẠNH") ||
    cp.includes("TUA LANH")
  ) {
    return "HUYET_TUONG";
  }

  if (
    cp.startsWith("KTC") ||
    cp === "TC" ||
    cp.startsWith("TC ") ||
    cp.startsWith("TC_") ||
    cp.startsWith("TC-") ||
    cp === "PLT" ||
    cp.startsWith("PLT") ||
    cp.includes("TIỂU CẦU") ||
    cp.includes("TIEU CAU")
  ) {
    return "TIEU_CAU";
  }

  return "HONG_CAU";
}

export function layStylePastelChePham(
  loaiChePham: string,
  danhSachChePham?: readonly CauHinhChePham[]
): string {
  const nhom = xacDinhNhomChePham(loaiChePham, danhSachChePham);
  if (nhom === "HUYET_TUONG") {
    return "bg-amber-100 text-amber-900 border border-amber-300";
  }
  if (nhom === "TIEU_CAU") {
    return "bg-violet-100 text-violet-900 border border-violet-300";
  }
  return "bg-rose-100 text-rose-900 border border-rose-300";
}

export function layStylePastelTrangThai(trangThai: string): string {
  const st = trangThai.trim().toLowerCase();
  if (st === "tồn kho") {
    return "bg-emerald-100 text-emerald-800 border border-emerald-300";
  }
  if (st === "đã xuất") {
    return "bg-sky-100 text-sky-800 border border-sky-300";
  }
  if (st === "đổi trả") {
    return "bg-amber-100 text-amber-900 border border-amber-300";
  }
  if (st === "đang cho mượn" || st === "đã xuất đổi") {
    return "bg-indigo-100 text-indigo-800 border border-indigo-300";
  }
  if (st === "đã nhận bù") {
    return "bg-teal-100 text-teal-800 border border-teal-300";
  }
  if (st === "hết hạn" || st === "đã hủy") {
    return "bg-rose-100 text-rose-800 border border-rose-300";
  }
  return "bg-slate-100 text-slate-700 border border-slate-300";
}

export type KhoGiayIn = "TEM_247" | "A5_DOC" | "A4_DOC";

let printCleanupTimerId: number | null = null;
let printStartTimerId: number | null = null;
let activeAfterPrintHandler: (() => void) | null = null;

export function thucThiInTheoKhoGiay(khoGiay: KhoGiayIn): void {
  const styleId = "orio-dynamic-page-style";
  const rootEl = document.documentElement;
  const allPrintClasses = [
    "orio-print-tem-247",
    "orio-print-a5-doc",
    "orio-print-a4-doc",
  ];

  // D7: Hủy sạch bộ hẹn giờ & listener của lệnh in trước đó khi bấm in liên tiếp
  if (printCleanupTimerId !== null) {
    window.clearTimeout(printCleanupTimerId);
    printCleanupTimerId = null;
  }
  if (printStartTimerId !== null) {
    window.clearTimeout(printStartTimerId);
    printStartTimerId = null;
  }
  if (activeAfterPrintHandler !== null) {
    window.removeEventListener("afterprint", activeAfterPrintHandler);
    activeAfterPrintHandler = null;
  }

  rootEl.classList.remove(...allPrintClasses);
  const old = document.getElementById(styleId);
  if (old) old.remove();

  const styleEl = document.createElement("style");
  styleEl.id = styleId;

  if (khoGiay === "TEM_247") {
    rootEl.classList.add("orio-print-tem-247");
    styleEl.textContent = `
      @media print {
        @page { size: 1.58in 0.79in; margin: 0 !important; }
        html.orio-print-tem-247,
        html.orio-print-tem-247 body,
        html.orio-print-tem-247 #root,
        html.orio-print-tem-247 .orio-app-shell,
        html.orio-print-tem-247 main {
          width: 1.58in !important;
          height: 0.79in !important;
          min-height: 0 !important;
          max-height: 0.79in !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
          background: #ffffff !important;
        }
      }
    `;
  } else if (khoGiay === "A5_DOC") {
    rootEl.classList.add("orio-print-a5-doc");
    styleEl.textContent = `@media print { @page { size: A5 portrait; margin: 5mm; } }`;
  } else {
    rootEl.classList.add("orio-print-a4-doc");
    styleEl.textContent = `@media print { @page { size: A4 portrait; margin: 8mm; } }`;
  }

  document.head.appendChild(styleEl);

  let daDon = false;
  const donDep = (): void => {
    if (daDon) return;
    daDon = true;
    rootEl.classList.remove(...allPrintClasses);
    const el = document.getElementById(styleId);
    if (el) el.remove();
    if (printCleanupTimerId !== null) {
      window.clearTimeout(printCleanupTimerId);
      printCleanupTimerId = null;
    }
    if (activeAfterPrintHandler === donDep) {
      window.removeEventListener("afterprint", donDep);
      activeAfterPrintHandler = null;
    }
  };

  activeAfterPrintHandler = donDep;
  window.addEventListener("afterprint", donDep);
  printCleanupTimerId = window.setTimeout(donDep, 60000);

  printStartTimerId = window.setTimeout(() => {
    printStartTimerId = null;
    window.print();
  }, 80);
}
