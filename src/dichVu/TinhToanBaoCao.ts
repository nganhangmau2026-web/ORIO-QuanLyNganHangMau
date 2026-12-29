/**
 * ============================================================================
 *  BỘ MÁY TÍNH TOÁN BÁO CÁO & CHECKLIST CHUẨN BM.02.XN.QTKT.219 (V4.3.4-LTS)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  - Nâng cấp V4.3.4-LTS (Phân Loại Chế Phẩm Động 100% Theo Tab 7.2):
 *    + phanLoaiChePhamBM02() và soSanhChePhamVaTheTich() dùng trực tiếp
 *      xacDinhNhomChePham() từ Live Product Registry: mọi mã Tiểu cầu mới
 *      (KTCM, KTC*...) tự vào cột TC & mọi mã Huyết tương/Tủa lạnh mới tự vào
 *      cột HT trên BM.02 (Máu phát, Máu tồn, Phân phiếu & Phần 3 Checklist)
 *  - Bảo toàn V4.2.8 (Phân tách Checklist 2B theo Nguồn • Chế phẩm • Thể tích):
 *    1. Bổ sung bộ helper dùng chung: soSanhChePhamVaTheTich(),
 *       soSanhNhomMauChuan(), sapXepTuiTheoNhomVaMa(), gomTuiTheoChePhamVaTheTich()
 *       chuẩn hóa thứ tự Chế phẩm (KHC 350/250/450 -> HTTĐL -> KTCPOOL -> KTCKIT),
 *       Nhóm máu (O+ -> B+ -> A+ -> AB+ -> O- -> B- -> A- -> AB-) & Mã túi ASC
 *    2. Mục 2B trong taoChecklistKiemDemTuMau() tách từng (Nguồn • Chế phẩm •
 *       Thể tích) thành 1 mục Checklist độc lập để tích kiểm đếm riêng khớp từng
 *       tờ phiếu nhập giấy; mục Nhận máu trả bù tóm tắt rõ theo Chế phẩm & Thể tích
 *  - Bảo toàn 100%: V4.2.6 phân loại NHAP_MOI / TRA_BU_MUON / TRA_BU_DOI,
 *    Lựa chọn 1 BM.02, Sổ tháng A4 tách Nhập mới / Nhận bù / Nhượng / Mượn-Đổi,
 *    phân ca động theo mốc HOAN_THANH & Snapshot Ca 4 ISO 15189
 * ============================================================================
 */

import type {
  BanGhiBanGiaoCa,
  CauHinhChePham,
  DongBenhVienNgoaiBM02,
  DuLieuBieuMauBM02,
  GhiChuBaoCaoThang,
  MucChecklistBanGiao,
  NguoiDungCongKhai,
  SoCaTruc,
  SoLieuNhomMauBM02,
  TuiMau,
} from "../cauHinh/KieuDuLieu";
import {
  chuanHoaChuoiVN,
  congNgayIso,
  dinhDangNgayVN,
  layNgayLamViecTuChuoiThoiGianVN,
  layThanhPhanGioVN,
  pad2,
} from "./KetNoiApi";
import {
  chuanHoaLoaiChePham,
  kiemTraHanSuDung,
  tachAboRh,
  xacDinhNhomChePham,
} from "./NghiepVuAnToanMau";

const MAP_EMAIL_CU_SANG_TEN: Record<string, string> = {
  "phammandkcamau@gmail.com": "Phạm Minh Mẫn",
  "thaitruongtrongtin@gmail.com": "Thái Trường Trọng Tín",
  "huynhtong9192@gmail.com": "Huỳnh Thanh Tòng",
  "khanhhungplbl@gmail.com": "Lâm Khánh Hưng",
  "minhduy4042@gmail.com": "Nguyễn Minh Duy",
  "nguyenquangthien060799@gmail.com": "Nguyễn Quang Thiện",
  "huynhnamcm1994@gmail.com": "Huỳnh Nam",
};

const THU_TU_CHE_PHAM: Record<string, number> = {
  KHC: 1,
  HTTĐL: 1,
  KTCPOOL: 1,
  KTCKIT: 2,
};

const THU_TU_NHOM_MAU: Record<string, number> = {
  "O+": 1,
  "B+": 2,
  "A+": 3,
  "AB+": 4,
  "O-": 5,
  "B-": 6,
  "A-": 7,
  "AB-": 8,
};

export interface KhungGioCaThucTe {
  startMs: number;
  endMs: number;
  daChot: boolean;
  gioBatDauHienThi: string;
  gioKetThucHienThi: string;
}

export interface NhomTuiChePhamTheTich {
  key: string;
  loaiChePham: string;
  theTich: string;
  nhan: string;
  danhSachTui: TuiMau[];
  tomTatNhom: string;
  theoNhom: Array<{ nhomMau: string; tuiList: TuiMau[] }>;
}

export function soSanhChePhamVaTheTich(
  cpA: string,
  volA: string,
  cpB: string,
  volB: string
): number {
  const normA = chuanHoaLoaiChePham(cpA).toUpperCase();
  const normB = chuanHoaLoaiChePham(cpB).toUpperCase();
  const groupRank = (cp: string): number => {
    const g = xacDinhNhomChePham(cp);
    if (g === "HONG_CAU") return 10;
    if (g === "HUYET_TUONG") return 20;
    return 30;
  };
  const rankA = groupRank(normA) + (THU_TU_CHE_PHAM[normA] || 9);
  const rankB = groupRank(normB) + (THU_TU_CHE_PHAM[normB] || 9);
  if (rankA !== rankB) return rankA - rankB;
  if (normA !== normB) return normA.localeCompare(normB);
  const numA = Number(String(volA || "").replace(/[^\d]/g, "")) || 0;
  const numB = Number(String(volB || "").replace(/[^\d]/g, "")) || 0;
  return numB - numA;
}

export function soSanhNhomMauChuan(a: string, b: string): number {
  const normA = (a || "").trim().toUpperCase();
  const normB = (b || "").trim().toUpperCase();
  const rankA = THU_TU_NHOM_MAU[normA] || 99;
  const rankB = THU_TU_NHOM_MAU[normB] || 99;
  if (rankA !== rankB) return rankA - rankB;
  return normA.localeCompare(normB);
}

export function sapXepTuiTheoNhomVaMa(ds: TuiMau[]): TuiMau[] {
  return [...ds].sort((a, b) => {
    const bgDiff = soSanhNhomMauChuan(a.nhomMau, b.nhomMau);
    if (bgDiff !== 0) return bgDiff;
    return a.maTuiMau.trim().localeCompare(b.maTuiMau.trim());
  });
}

export function gomTuiTheoChePhamVaTheTich(
  ds: TuiMau[]
): NhomTuiChePhamTheTich[] {
  const map = new Map<
    string,
    { loaiChePham: string; theTich: string; list: TuiMau[] }
  >();

  for (const t of ds) {
    const cp = chuanHoaLoaiChePham(t.loaiChePham);
    const vol = String(t.theTich || "").replace(/[^\d]/g, "");
    const key = `${cp}_${vol || "0"}`;
    const entry = map.get(key) || { loaiChePham: cp, theTich: vol, list: [] };
    entry.list.push(t);
    map.set(key, entry);
  }

  return Array.from(map.entries())
    .sort(([, a], [, b]) =>
      soSanhChePhamVaTheTich(a.loaiChePham, a.theTich, b.loaiChePham, b.theTich)
    )
    .map(([key, entry]) => {
      const danhSachTui = sapXepTuiTheoNhomVaMa(entry.list);
      const mapNhom = new Map<string, TuiMau[]>();
      for (const t of danhSachTui) {
        const bg = (t.nhomMau || "Khác").trim().toUpperCase();
        const arr = mapNhom.get(bg) || [];
        arr.push(t);
        mapNhom.set(bg, arr);
      }

      const theoNhom = Array.from(mapNhom.entries())
        .sort(([bgA], [bgB]) => soSanhNhomMauChuan(bgA, bgB))
        .map(([nhomMau, tuiList]) => ({ nhomMau, tuiList }));

      const tomTatNhom = theoNhom
        .map((n) => `${n.nhomMau}: ${n.tuiList.length}`)
        .join(" • ");

      return {
        key,
        loaiChePham: entry.loaiChePham,
        theTich: entry.theTich,
        nhan: entry.theTich
          ? `${entry.loaiChePham} ${entry.theTich}ml`
          : entry.loaiChePham,
        danhSachTui,
        tomTatNhom,
        theoNhom,
      };
    });
}

/* ==================== PHÂN LOẠI NGUỒN GỐC & XUẤT KHO V4.2.6 ==================== */

export type LoaiNguonNhapTui = "NHAP_MOI" | "TRA_BU_MUON" | "TRA_BU_DOI";

export interface ThongTinNguonNhapTui {
  loai: LoaiNguonNhapTui;
  maTuiGoc: string;
  nhanNgan: string;
}

export type LoaiXuatKhoTui =
  | "CHUA_XUAT"
  | "PHAT_NOI_VIEN"
  | "NHUONG_NGOAI_VIEN"
  | "XUAT_CHO_MUON"
  | "XUAT_DOI_TRA";

export interface ThongTinXuatKhoTui {
  loai: LoaiXuatKhoTui;
  daNhanBu: boolean;
  maTuiBu: string;
  nhanNgan: string;
}

/**
 * Nhận diện nguồn vào kho của 1 túi máu (khớp cặp thẻ [BU_MUON:] / [BU_DOI:]
 * từ 05_Handover_PDF_Report.gs + tương thích ngược dữ liệu cũ)
 */
export function phanLoaiNguonNhapTui(tui: TuiMau): ThongTinNguonNhapTui {
  const note = chuanHoaChuoiVN(tui.ghiChu || "").trim();

  const mBuDoi = note.match(/\[BU_DOI:([^\]]+)\]/i);
  if (mBuDoi) {
    return {
      loai: "TRA_BU_DOI",
      maTuiGoc: mBuDoi[1].trim().toUpperCase(),
      nhanNgan: "Bù đổi trả",
    };
  }

  const mBuMuon = note.match(/\[BU_MUON:([^\]]+)\]/i);
  if (mBuMuon) {
    return {
      loai: "TRA_BU_MUON",
      maTuiGoc: mBuMuon[1].trim().toUpperCase(),
      nhanNgan: "Bù mượn",
    };
  }

  // Tương thích ngược dữ liệu lịch sử cũ trước V4.2.6
  const mLegacy = note.match(/nhận\s+bù\s+cho\s+mã\s*:\s*([A-Za-z0-9_-]+)/i);
  if (mLegacy) {
    const laDoi = note.toLowerCase().includes("đổi");
    return {
      loai: laDoi ? "TRA_BU_DOI" : "TRA_BU_MUON",
      maTuiGoc: mLegacy[1].trim().toUpperCase(),
      nhanNgan: laDoi ? "Bù đổi trả" : "Bù mượn",
    };
  }

  return {
    loai: "NHAP_MOI",
    maTuiGoc: "",
    nhanNgan: "Nhập mới",
  };
}

/**
 * Nhận diện bản chất xuất kho của 1 túi máu (tách bạch Phát nội viện, Nhượng
 * ngoại viện, Cho mượn BM.04 và Xuất đổi trả BM.04 — kể cả khi đã nhận bù)
 */
export function phanLoaiXuatKhoTui(tui: TuiMau): ThongTinXuatKhoTui {
  const st = chuanHoaChuoiVN(tui.trangThai || "").trim();
  const note = chuanHoaChuoiVN(tui.ghiChu || "").trim();

  if (st === "Đang Cho Mượn") {
    return {
      loai: "XUAT_CHO_MUON",
      daNhanBu: false,
      maTuiBu: "",
      nhanNgan: "Cho mượn",
    };
  }

  if (st === "Đã Xuất Đổi") {
    return {
      loai: "XUAT_DOI_TRA",
      daNhanBu: false,
      maTuiBu: "",
      nhanNgan: "Đổi trả",
    };
  }

  if (st === "Đã Nhận Bù") {
    const mDaDoi = note.match(/\[DA_BU_DOI:([^\]]+)\]/i);
    if (mDaDoi) {
      return {
        loai: "XUAT_DOI_TRA",
        daNhanBu: true,
        maTuiBu: mDaDoi[1].trim().toUpperCase(),
        nhanNgan: "Đổi trả (Đã bù)",
      };
    }

    const mDaMuon = note.match(/\[DA_BU_MUON:([^\]]+)\]/i);
    if (mDaMuon) {
      return {
        loai: "XUAT_CHO_MUON",
        daNhanBu: true,
        maTuiBu: mDaMuon[1].trim().toUpperCase(),
        nhanNgan: "Cho mượn (Đã bù)",
      };
    }

    const mLegacy = note.match(
      /đã\s+nhận\s+bù\s+bằng\s+túi\s*:\s*([A-Za-z0-9_-]+)/i
    );
    const maLegacy = mLegacy ? mLegacy[1].trim().toUpperCase() : "";
    const laDoi = note.toLowerCase().includes("đổi trả");
    return {
      loai: laDoi ? "XUAT_DOI_TRA" : "XUAT_CHO_MUON",
      daNhanBu: true,
      maTuiBu: maLegacy,
      nhanNgan: laDoi ? "Đổi trả (Đã bù)" : "Cho mượn (Đã bù)",
    };
  }

  if (st === "Đã Xuất") {
    const tenBN = chuanHoaChuoiVN(tui.hoTenMaBN || "")
      .trim()
      .toUpperCase();
    const laNgoai =
      chuanHoaChuoiVN(tui.loaiDonVi || "")
        .toLowerCase()
        .includes("ngoại") || tenBN === "CẤP NGOẠI VIỆN";
    return laNgoai
      ? {
          loai: "NHUONG_NGOAI_VIEN",
          daNhanBu: false,
          maTuiBu: "",
          nhanNgan: "Nhượng ngoại viện",
        }
      : {
          loai: "PHAT_NOI_VIEN",
          daNhanBu: false,
          maTuiBu: "",
          nhanNgan: "Phát nội viện",
        };
  }

  return {
    loai: "CHUA_XUAT",
    daNhanBu: false,
    maTuiBu: "",
    nhanNgan: st || "Tồn Kho",
  };
}

/**
 * Loại bỏ các thẻ kỹ thuật [BU_MUON:...], [DA_BU_DOI:...] khi hiển thị ghi chú cho người dùng
 */
export function lamSachGhiChuHienThi(rawNote: string): string {
  return chuanHoaChuoiVN(rawNote || "")
    .replace(/\[(BU_MUON|BU_DOI|DA_BU_MUON|DA_BU_DOI):[^\]]+\]/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function laTrangThaiPhatThucTe(trangThai: string): boolean {
  return trangThai === "Đã Xuất";
}

function taoOTheTichRong(): SoLieuNhomMauBM02 {
  return { theTich250: 0, theTich350: 0, theTich450: 0 };
}

function tongOTheTich(o: SoLieuNhomMauBM02): number {
  return o.theTich250 + o.theTich350 + o.theTich450;
}

function congVaoTheTich(o: SoLieuNhomMauBM02, theTichRaw: string): void {
  const v = Number(String(theTichRaw || "").replace(/[^\d]/g, ""));
  if (v === 250) o.theTich250 += 1;
  else if (v === 450) o.theTich450 += 1;
  else o.theTich350 += 1;
}

function phanLoaiChePhamBM02(
  loaiCP: string,
  danhSachChePham?: readonly CauHinhChePham[]
): "KHC" | "TC" | "HT" {
  const nhom = xacDinhNhomChePham(loaiCP, danhSachChePham);
  if (nhom === "HUYET_TUONG") {
    return "HT";
  }
  if (nhom === "TIEU_CAU") {
    return "TC";
  }
  return "KHC";
}

function laNguonChoRay(tui: TuiMau): boolean {
  if (tui.nhomNguonBaoCao === "CHO_RAY") return true;
  const dv = chuanHoaChuoiVN(tui.donViCungCap || "").toUpperCase();
  const pt = (tui.maTienTo || "").toUpperCase();
  return dv.includes("CHỢ RẪY") || pt.startsWith("CR") || pt.startsWith("2692");
}

export function laTrangThaiDaRoiKho(trangThai: string): boolean {
  return (
    trangThai === "Đã Xuất" ||
    trangThai === "Đang Cho Mượn" ||
    trangThai === "Đã Xuất Đổi" ||
    trangThai === "Đã Nhận Bù"
  );
}

/**
 * Ép chuẩn múi giờ Việt Nam (+07:00) cho mọi chuỗi ngày-giờ không mang timezone
 */
export function parseVnDateTimeToMs(dtStr: string): number {
  const clean = (dtStr || "").trim();
  if (!clean) return NaN;

  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(clean)) {
    const t = Date.parse(clean);
    return Number.isFinite(t) ? t : NaN;
  }

  const mDt = clean.match(
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?$/
  );
  if (mDt) {
    const t = Date.parse(`${mDt[1]}T${mDt[2]}:${mDt[3] || "00"}+07:00`);
    return Number.isFinite(t) ? t : NaN;
  }

  const mDate = clean.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (mDate) {
    const t = Date.parse(`${mDate[1]}T00:00:00+07:00`);
    return Number.isFinite(t) ? t : NaN;
  }

  const fallback = Date.parse(clean);
  return Number.isFinite(fallback) ? fallback : NaN;
}

function parseGioGiaoDisplayToMs(raw: string): number {
  const clean = (raw || "").trim();
  if (!clean) return NaN;

  const mTimeFirst = clean.match(
    /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(\d{1,2})\/(\d{1,2})\/(\d{4})$/
  );
  if (mTimeFirst) {
    const iso = `${mTimeFirst[6]}-${pad2(Number(mTimeFirst[5]))}-${pad2(
      Number(mTimeFirst[4])
    )}T${pad2(Number(mTimeFirst[1]))}:${pad2(Number(mTimeFirst[2]))}:${pad2(
      Number(mTimeFirst[3] || 0)
    )}+07:00`;
    const t = Date.parse(iso);
    return Number.isFinite(t) ? t : NaN;
  }

  const mDateFirst = clean.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/
  );
  if (mDateFirst) {
    const iso = `${mDateFirst[3]}-${pad2(Number(mDateFirst[2]))}-${pad2(
      Number(mDateFirst[1])
    )}T${pad2(Number(mDateFirst[4]))}:${pad2(Number(mDateFirst[5]))}:${pad2(
      Number(mDateFirst[6] || 0)
    )}+07:00`;
    const t = Date.parse(iso);
    return Number.isFinite(t) ? t : NaN;
  }

  return parseVnDateTimeToMs(clean);
}

function parseBanGiaoCloseMs(
  rec: BanGhiBanGiaoCa,
  dayStart: number,
  maxValidClose: number
): number {
  const updMs = parseVnDateTimeToMs(rec.updatedAt || "");
  const gioMs = parseGioGiaoDisplayToMs(rec.gioGiao || "");

  const updInRange =
    Number.isFinite(updMs) && updMs >= dayStart && updMs <= maxValidClose;
  const gioInRange =
    Number.isFinite(gioMs) && gioMs >= dayStart && gioMs <= maxValidClose;

  if (updInRange) {
    if (!gioInRange || Math.abs(updMs - gioMs) <= 4 * 3600 * 1000) {
      return updMs;
    }
    return gioMs;
  }
  if (gioInRange) return gioMs;

  const ca = Number(rec.caTruc);
  if (ca === 1 || ca === 2 || ca === 3 || ca === 4) {
    return layKhungGioCaMs(rec.ngayBC, ca).endMs;
  }
  return NaN;
}

function dinhDangGioPhutVN(ms: number): string {
  const p = layThanhPhanGioVN(new Date(ms));
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

function dinhDangMocNgayGioVN(dtLocalStr: string): string {
  const clean = (dtLocalStr || "").trim();
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (m) {
    return `${m[4]}h${m[5]} ngày ${m[3]}/${m[2]}/${m[1]}`;
  }
  return clean;
}

export function laTuiNgoaiVienKhongXacDinhBN(tui: TuiMau): boolean {
  const tenBN = chuanHoaChuoiVN(tui.hoTenMaBN || "")
    .trim()
    .toUpperCase();
  const laNgoai =
    chuanHoaChuoiVN(tui.loaiDonVi || "")
      .toLowerCase()
      .includes("ngoại") || tenBN === "CẤP NGOẠI VIỆN";
  if (!laNgoai) return false;

  const bgBN = chuanHoaChuoiVN(tui.nhomMauBN || "")
    .trim()
    .toUpperCase();
  const donVi = chuanHoaChuoiVN(tui.donViNhan || "")
    .trim()
    .toUpperCase();

  const bgKxd = !bgBN || bgBN.includes("KHÔNG XÁC ĐỊNH") || bgBN === "KXD";
  const tenKxd =
    !tenBN ||
    tenBN === "CẤP NGOẠI VIỆN" ||
    tenBN.includes("KHÔNG XÁC ĐỊNH") ||
    tenBN.includes("CHƯA XÁC ĐỊNH") ||
    tenBN === "KXD" ||
    tenBN.includes("DỰ TRÙ") ||
    tenBN.includes("NGOẠI VIỆN") ||
    tenBN.includes("MƯỢN") ||
    tenBN.includes("CẤP BÙ") ||
    tenBN.includes("ĐỔI MÁU") ||
    /^(BV|BVĐK|BỆNH VIỆN|TTYT|TRUNG TÂM Y TẾ)\b/i.test(tenBN) ||
    (donVi.length > 0 && tenBN === donVi);

  return bgKxd || tenKxd;
}

function xacDinhCaTheoGioChuan(dtStr: string): SoCaTruc {
  const clean = (dtStr || "").trim();
  const mAfterDate = clean.match(/[ T](\d{1,2}):(\d{2})/);
  const mTimeOnly = clean.match(/^(\d{1,2}):(\d{2})/);
  const m = mAfterDate || mTimeOnly;
  if (!m) return 1;

  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (
    !Number.isFinite(hh) ||
    !Number.isFinite(mm) ||
    hh < 0 ||
    hh > 23 ||
    mm < 0 ||
    mm > 59
  ) {
    return 1;
  }
  const mins = hh * 60 + mm;
  if (mins >= 7 * 60 && mins < 11 * 60) return 1;
  if (mins >= 11 * 60 && mins < 13 * 60 + 30) return 2;
  if (mins >= 13 * 60 + 30 && mins < 17 * 60) return 3;
  return 4;
}

/**
 * Tính bảng ranh giới thực tế của 4 ca trong 1 ngày làm việc dựa trên mốc chốt
 * HOAN_THANH trong banGiaoCa
 */
export function tinhBangRanhGioi4CaTrongNgay(
  ngayBC: string,
  banGiaoCa?: BanGhiBanGiaoCa[],
  laNgayHienTai = false
): Record<SoCaTruc, KhungGioCaThucTe> {
  const { startMs: dayStart, endMs: dayEnd } = layKhungGioNgayLamViecMs(ngayBC);
  const maxValidClose = dayEnd + 6 * 3600 * 1000;

  const closeMs: Partial<Record<SoCaTruc, number>> = {};
  if (Array.isArray(banGiaoCa)) {
    for (const rec of banGiaoCa) {
      if (rec.ngayBC !== ngayBC || rec.trangThai !== "HOAN_THANH") continue;
      const ca = Number(rec.caTruc);
      if (ca !== 1 && ca !== 2 && ca !== 3 && ca !== 4) continue;
      const ms = parseBanGiaoCloseMs(rec, dayStart, maxValidClose);
      if (Number.isFinite(ms)) {
        closeMs[ca as SoCaTruc] = ms;
      }
    }
  }

  let maxClosedCa = 0;
  for (const c of [1, 2, 3, 4] as SoCaTruc[]) {
    if (closeMs[c] !== undefined) maxClosedCa = c;
  }

  if (!laNgayHienTai && maxClosedCa === 0) {
    const k1 = layKhungGioCaMs(ngayBC, 1);
    const k2 = layKhungGioCaMs(ngayBC, 2);
    const k3 = layKhungGioCaMs(ngayBC, 3);
    const k4 = layKhungGioCaMs(ngayBC, 4);
    return {
      1: {
        ...k1,
        daChot: false,
        gioBatDauHienThi: "07:00",
        gioKetThucHienThi: "11:00",
      },
      2: {
        ...k2,
        daChot: false,
        gioBatDauHienThi: "11:00",
        gioKetThucHienThi: "13:30",
      },
      3: {
        ...k3,
        daChot: false,
        gioBatDauHienThi: "13:30",
        gioKetThucHienThi: "17:00",
      },
      4: {
        ...k4,
        daChot: false,
        gioBatDauHienThi: "17:00",
        gioKetThucHienThi: "07:00",
      },
    };
  }

  const b: [number, number, number, number, number] = [
    dayStart,
    dayEnd,
    dayEnd,
    dayEnd,
    Math.max(dayEnd, closeMs[4] ?? dayEnd),
  ];

  for (const c of [1, 2, 3] as SoCaTruc[]) {
    const prevBound = b[c - 1];
    if (closeMs[c] !== undefined) {
      b[c] = Math.max(prevBound, Math.min(closeMs[c]!, b[4]));
    } else if (c < maxClosedCa) {
      let nextClosedBound = dayEnd;
      for (let k = c + 1; k <= 4; k++) {
        const cms = closeMs[k as SoCaTruc];
        if (cms !== undefined) {
          nextClosedBound = cms;
          break;
        }
      }
      const nomEnd = layKhungGioCaMs(ngayBC, c).endMs;
      b[c] = Math.max(prevBound, Math.min(nomEnd, nextClosedBound));
    } else {
      b[c] = dayEnd;
    }
  }

  const buildEntry = (ca: SoCaTruc): KhungGioCaThucTe => {
    const startMs = b[ca - 1];
    const endMs = b[ca];
    const daChot = closeMs[ca] !== undefined;
    const laCaDangMo = !daChot && ca === maxClosedCa + 1;
    const laCaChuaMo = !daChot && ca > maxClosedCa + 1;

    return {
      startMs,
      endMs,
      daChot,
      gioBatDauHienThi: laCaChuaMo
        ? `Chờ Ca ${ca - 1}`
        : dinhDangGioPhutVN(startMs),
      gioKetThucHienThi: laCaChuaMo
        ? "Chưa mở"
        : laCaDangMo
        ? laNgayHienTai
          ? "Chưa chốt"
          : dinhDangGioPhutVN(endMs)
        : dinhDangGioPhutVN(endMs),
    };
  };

  return {
    1: buildEntry(1),
    2: buildEntry(2),
    3: buildEntry(3),
    4: buildEntry(4),
  };
}

export function xacDinhCaTrongNgayTheoBanGiao(
  thoiGianStr: string,
  ngayBC: string,
  banGiaoCa?: BanGhiBanGiaoCa[],
  laNgayHienTai = false
): SoCaTruc | null {
  const ms = parseVnDateTimeToMs(thoiGianStr);
  if (!Number.isFinite(ms)) return null;

  const bang = tinhBangRanhGioi4CaTrongNgay(ngayBC, banGiaoCa, laNgayHienTai);
  for (const ca of [1, 2, 3, 4] as SoCaTruc[]) {
    const r = bang[ca];
    if (r.endMs > r.startMs && ms >= r.startMs && ms < r.endMs) {
      return ca;
    }
  }
  return null;
}

/**
 * Xác định chính xác Ca 1–4 từ chuỗi thời gian YYYY-MM-DD HH:mm:ss hoặc HH:mm
 */
export function xacDinhCaTrucTuThoiGian(
  dtStr: string,
  banGiaoCa?: BanGhiBanGiaoCa[],
  ngayLamViecHienTai?: string
): SoCaTruc {
  if (banGiaoCa || ngayLamViecHienTai) {
    const ngayCuaChuoi = layNgayLamViecTuChuoiThoiGianVN(dtStr);
    if (ngayCuaChuoi) {
      const laHomNay = Boolean(
        ngayLamViecHienTai && ngayCuaChuoi === ngayLamViecHienTai
      );
      const caThucTe = xacDinhCaTrongNgayTheoBanGiao(
        dtStr,
        ngayCuaChuoi,
        banGiaoCa,
        laHomNay
      );
      if (caThucTe) return caThucTe;
    }
  }
  return xacDinhCaTheoGioChuan(dtStr);
}

export function chuyenEmailSangTenNV(
  rawNguoi: string,
  usersPublic?: NguoiDungCongKhai[]
): string {
  const clean = chuanHoaChuoiVN(rawNguoi || "").trim();
  if (!clean) return "---";
  const lower = clean.toLowerCase();
  if (MAP_EMAIL_CU_SANG_TEN[lower]) {
    return MAP_EMAIL_CU_SANG_TEN[lower];
  }
  if (usersPublic && usersPublic.length > 0) {
    const found = usersPublic.find(
      (u) =>
        u.id.trim().toLowerCase() === lower ||
        chuanHoaChuoiVN(u.name).trim().toLowerCase() === lower
    );
    if (found) return chuanHoaChuoiVN(found.name);
  }
  return clean;
}

export function layKhungGioNgayLamViecMs(ngayBC: string): {
  startMs: number;
  endMs: number;
} {
  const ngaySau = congNgayIso(ngayBC, 1);
  return {
    startMs: parseVnDateTimeToMs(`${ngayBC} 07:00:00`),
    endMs: parseVnDateTimeToMs(`${ngaySau} 07:00:00`),
  };
}

export function layKhungGioCaMs(
  ngayBC: string,
  caTruc: SoCaTruc
): { startMs: number; endMs: number } {
  const ngaySau = congNgayIso(ngayBC, 1);
  if (caTruc === 1) {
    return {
      startMs: parseVnDateTimeToMs(`${ngayBC} 07:00:00`),
      endMs: parseVnDateTimeToMs(`${ngayBC} 11:00:00`),
    };
  }
  if (caTruc === 2) {
    return {
      startMs: parseVnDateTimeToMs(`${ngayBC} 11:00:00`),
      endMs: parseVnDateTimeToMs(`${ngayBC} 13:30:00`),
    };
  }
  if (caTruc === 3) {
    return {
      startMs: parseVnDateTimeToMs(`${ngayBC} 13:30:00`),
      endMs: parseVnDateTimeToMs(`${ngayBC} 17:00:00`),
    };
  }
  return {
    startMs: parseVnDateTimeToMs(`${ngayBC} 17:00:00`),
    endMs: parseVnDateTimeToMs(`${ngaySau} 07:00:00`),
  };
}

/**
 * Đọc lại nguyên bản Snapshot BM.02 đã chốt ở Ca 4 của ngày bất kỳ trong quá khứ
 */
export function docSnapshotBM02TuBanGiao(
  banGiaoCa: BanGhiBanGiaoCa[],
  ngayBC: string
): {
  snapshot: DuLieuBieuMauBM02;
  gioGiao: string;
  nguoiGiao: string;
  nguoiNhan: string;
  daChinhSuaAdmin: boolean;
} | null {
  const rec = banGiaoCa.find(
    (b) =>
      b.ngayBC === ngayBC &&
      Number(b.caTruc) === 4 &&
      b.trangThai === "HOAN_THANH" &&
      Boolean(b.snapshotBM02Json && b.snapshotBM02Json.length > 10)
  );
  if (!rec) return null;

  try {
    const parsed = JSON.parse(
      rec.snapshotBM02Json
    ) as Partial<DuLieuBieuMauBM02>;
    if (
      !parsed ||
      !parsed.phatTheoNhom ||
      !parsed.tonTheoNhom ||
      !parsed.phatTheoNguon ||
      !parsed.tonTheoNguon ||
      !parsed.phanPhieu
    ) {
      return null;
    }
    const ngaySau = congNgayIso(ngayBC, 1);
    const snapshotDayDu: DuLieuBieuMauBM02 = {
      tuGio: parsed.tuGio || "07:00",
      tuNgay: parsed.tuNgay || dinhDangNgayVN(ngayBC),
      denGio: parsed.denGio || "07:00",
      denNgay: parsed.denNgay || dinhDangNgayVN(ngaySau),
      phatTheoNhom: parsed.phatTheoNhom,
      tonTheoNhom: parsed.tonTheoNhom,
      phatTheoNguon: parsed.phatTheoNguon,
      tonTheoNguon: parsed.tonTheoNguon,
      phanPhieu: parsed.phanPhieu,
      benhVienNgoai: Array.isArray(parsed.benhVienNgoai)
        ? parsed.benhVienNgoai
        : [],
      nguoiGiao: chuanHoaChuoiVN(rec.nguoiGiao || parsed.nguoiGiao || ""),
      nguoiNhan: chuanHoaChuoiVN(rec.nguoiNhan || parsed.nguoiNhan || ""),
      mucKiemDemDu:
        Array.isArray(parsed.mucKiemDemDu) && parsed.mucKiemDemDu.length === 3
          ? parsed.mucKiemDemDu
          : [true, true, true],
      lyDoNhan: parsed.lyDoNhan || "",
    };
    return {
      snapshot: snapshotDayDu,
      gioGiao: rec.gioGiao,
      nguoiGiao: snapshotDayDu.nguoiGiao,
      nguoiNhan: snapshotDayDu.nguoiNhan,
      daChinhSuaAdmin: Boolean(
        rec.ghiChu && rec.ghiChu.includes("AMENDED_BY_ADMIN")
      ),
    };
  } catch {
    return null;
  }
}

/**
 * Tính số liệu BM.02.XN.QTKT.219 theo Lựa chọn 1 (Chuẩn kế toán phiếu duyệt):
 * - Bảng Phát theo nhóm, Phát theo nguồn & Phân phiếu (BH/VP) CHỈ đếm "Đã Xuất"
 * - Bảng Bệnh viện ngoài tách dòng theo diện: Nhượng / Cho mượn / Đổi trả
 * - Ô lyDoNhan tự tổng hợp gọn Nhập mới / Trả bù / Cho mượn / Xuất đổi khi có
 */
export function tinhSoLieuBM02TheoNgay(
  khoMau: TuiMau[],
  ngayBC: string,
  nguoiGiao: string,
  nguoiNhan: string,
  danhSachChePham?: readonly CauHinhChePham[]
): DuLieuBieuMauBM02 {
  const ngaySau = congNgayIso(ngayBC, 1);
  const { startMs, endMs } = layKhungGioNgayLamViecMs(ngayBC);

  const kq: DuLieuBieuMauBM02 = {
    tuGio: "07:00",
    tuNgay: dinhDangNgayVN(ngayBC),
    denGio: "07:00",
    denNgay: dinhDangNgayVN(ngaySau),
    phatTheoNhom: {
      A: taoOTheTichRong(),
      B: taoOTheTichRong(),
      O: taoOTheTichRong(),
      AB: taoOTheTichRong(),
      TC: 0,
      HT: 0,
    },
    tonTheoNhom: {
      A: taoOTheTichRong(),
      B: taoOTheTichRong(),
      O: taoOTheTichRong(),
      AB: taoOTheTichRong(),
      TC: 0,
      HT: 0,
    },
    phatTheoNguon: {
      tm: taoOTheTichRong(),
      cr: taoOTheTichRong(),
      TC: 0,
      HT: 0,
    },
    tonTheoNguon: {
      tm: taoOTheTichRong(),
      cr: taoOTheTichRong(),
      TC: 0,
      HT: 0,
    },
    phanPhieu: {
      tmVP: taoOTheTichRong(),
      tmBH: taoOTheTichRong(),
      crVP: taoOTheTichRong(),
      crBH: taoOTheTichRong(),
    },
    benhVienNgoai: [],
    nguoiGiao: chuanHoaChuoiVN(nguoiGiao),
    nguoiNhan: chuanHoaChuoiVN(nguoiNhan),
    mucKiemDemDu: [true, true, true],
    lyDoNhan: "",
  };

  type DienNgoaiVienBM02 = "NHUONG" | "CHO_MUON" | "DOI_TRA";

  interface GopNgoaiVienNoiBo {
    dien: DienNgoaiVienBM02;
    dong: DongBenhVienNgoaiBM02;
    tongSoTui: number;
    soDaBu: number;
    demChePhamKhac: Record<string, number>;
  }

  const mapNgoaiVien = new Map<string, GopNgoaiVienNoiBo>();

  let demNhapMoi = 0;
  let demTraBuMuon = 0;
  let demTraBuDoi = 0;
  let demXuatMuon = 0;
  let demXuatDoi = 0;

  for (const tui of khoMau) {
    const loaiNhom = phanLoaiChePhamBM02(tui.loaiChePham, danhSachChePham);
    const cpChuan = chuanHoaLoaiChePham(tui.loaiChePham);
    const parsedBG = tachAboRh(tui.nhomMau);
    const isCR = laNguonChoRay(tui);

    // Đếm nhập mới vs trả bù trong chu kỳ 07:00 -> 07:00 để tóm tắt ở chân phiếu BM.02
    if (tui.thoiGianNhap) {
      const nhapMs = parseVnDateTimeToMs(tui.thoiGianNhap);
      if (Number.isFinite(nhapMs) && nhapMs >= startMs && nhapMs < endMs) {
        const nguonNhap = phanLoaiNguonNhapTui(tui);
        if (nguonNhap.loai === "TRA_BU_MUON") demTraBuMuon += 1;
        else if (nguonNhap.loai === "TRA_BU_DOI") demTraBuDoi += 1;
        else demNhapMoi += 1;
      }
    }

    // Máu tồn thực tế trong tủ lạnh (bao gồm cả túi mới nhận bù)
    if (tui.trangThai === "Tồn Kho" || tui.trangThai === "Đổi Trả") {
      if (loaiNhom === "TC") {
        kq.tonTheoNhom.TC += 1;
        kq.tonTheoNguon.TC += 1;
      } else if (loaiNhom === "HT") {
        kq.tonTheoNhom.HT += 1;
        kq.tonTheoNguon.HT += 1;
      } else {
        if (parsedBG) congVaoTheTich(kq.tonTheoNhom[parsedBG.abo], tui.theTich);
        congVaoTheTich(
          isCR ? kq.tonTheoNguon.cr : kq.tonTheoNguon.tm,
          tui.theTich
        );
      }
    }

    // Chiều ra kho trong chu kỳ 07:00 -> 07:00
    if (laTrangThaiDaRoiKho(tui.trangThai) && tui.thoiGianXuat) {
      const xuatMs = parseVnDateTimeToMs(tui.thoiGianXuat);
      if (Number.isFinite(xuatMs) && xuatMs >= startMs && xuatMs < endMs) {
        const phanXuat = phanLoaiXuatKhoTui(tui);

        // Lựa chọn 1: Chỉ hạch toán túi "Đã Xuất" vào bảng Phát theo nhóm, Nguồn & Phân phiếu (BH/VP)
        if (
          phanXuat.loai === "PHAT_NOI_VIEN" ||
          phanXuat.loai === "NHUONG_NGOAI_VIEN"
        ) {
          if (loaiNhom === "TC") {
            kq.phatTheoNhom.TC += 1;
            kq.phatTheoNguon.TC += 1;
          } else if (loaiNhom === "HT") {
            kq.phatTheoNhom.HT += 1;
            kq.phatTheoNguon.HT += 1;
          } else {
            if (parsedBG) {
              congVaoTheTich(kq.phatTheoNhom[parsedBG.abo], tui.theTich);
            }
            congVaoTheTich(
              isCR ? kq.phatTheoNguon.cr : kq.phatTheoNguon.tm,
              tui.theTich
            );

            const isVP = chuanHoaChuoiVN(tui.phanPhieu || "")
              .toLowerCase()
              .includes("viện phí");
            if (isCR) {
              congVaoTheTich(
                isVP ? kq.phanPhieu.crVP : kq.phanPhieu.crBH,
                tui.theTich
              );
            } else {
              congVaoTheTich(
                isVP ? kq.phanPhieu.tmVP : kq.phanPhieu.tmBH,
                tui.theTich
              );
            }
          }
        } else if (phanXuat.loai === "XUAT_CHO_MUON") {
          demXuatMuon += 1;
        } else if (phanXuat.loai === "XUAT_DOI_TRA") {
          demXuatDoi += 1;
        }

        // Bảng Bệnh viện ngoài: ghi nhận đủ Nhượng NV, Cho mượn & Đổi trả nhưng tách dòng theo diện
        if (
          phanXuat.loai === "NHUONG_NGOAI_VIEN" ||
          phanXuat.loai === "XUAT_CHO_MUON" ||
          phanXuat.loai === "XUAT_DOI_TRA"
        ) {
          const dien: DienNgoaiVienBM02 =
            phanXuat.loai === "XUAT_CHO_MUON"
              ? "CHO_MUON"
              : phanXuat.loai === "XUAT_DOI_TRA"
              ? "DOI_TRA"
              : "NHUONG";
          const tenDV =
            chuanHoaChuoiVN(tui.donViNhan || "").trim() || "Bệnh viện ngoài";
          const mapKey = `${tenDV}__${dien}`;

          const entry = mapNgoaiVien.get(mapKey) || {
            dien,
            dong: {
              tenDonVi: tenDV,
              tm250: 0,
              tm350: 0,
              tm450: 0,
              cr250: 0,
              cr350: 0,
              cr450: 0,
              noPhieu: "",
              chiTietKhac: "",
            },
            tongSoTui: 0,
            soDaBu: 0,
            demChePhamKhac: {},
          };

          entry.tongSoTui += 1;
          if (phanXuat.daNhanBu) entry.soDaBu += 1;

          if (loaiNhom === "KHC") {
            const v = Number(String(tui.theTich || "").replace(/[^\d]/g, ""));
            if (isCR) {
              if (v === 250) entry.dong.cr250 += 1;
              else if (v === 450) entry.dong.cr450 += 1;
              else entry.dong.cr350 += 1;
            } else {
              if (v === 250) entry.dong.tm250 += 1;
              else if (v === 450) entry.dong.tm450 += 1;
              else entry.dong.tm350 += 1;
            }
          } else {
            entry.demChePhamKhac[cpChuan] =
              (entry.demChePhamKhac[cpChuan] || 0) + 1;
          }

          mapNgoaiVien.set(mapKey, entry);
        }
      }
    }
  }

  const thuTuDien: Record<DienNgoaiVienBM02, number> = {
    NHUONG: 1,
    CHO_MUON: 2,
    DOI_TRA: 3,
  };

  kq.benhVienNgoai = Array.from(mapNgoaiVien.values())
    .sort((a, b) => {
      const diff = thuTuDien[a.dien] - thuTuDien[b.dien];
      if (diff !== 0) return diff;
      return a.dong.tenDonVi.localeCompare(b.dong.tenDonVi);
    })
    .map((entry) => {
      const khacStr = Object.entries(entry.demChePhamKhac)
        .map(([cp, sl]) => `${cp}: ${sl}`)
        .join(", ");
      const partsNote: string[] = [];
      if (entry.dien === "CHO_MUON") {
        partsNote.push(
          entry.soDaBu === entry.tongSoTui ? "Mượn (Đã bù)" : "Cho mượn"
        );
      } else if (entry.dien === "DOI_TRA") {
        partsNote.push(
          entry.soDaBu === entry.tongSoTui ? "Đổi trả (Đã bù)" : "Đổi trả"
        );
      }
      if (khacStr) partsNote.push(khacStr);
      return {
        ...entry.dong,
        chiTietKhac: khacStr,
        noPhieu: partsNote.join(" • "),
      };
    });

  // Tự động tóm tắt chân phiếu khi có giao dịch Trả bù / Cho mượn / Đổi trả
  if (
    demTraBuMuon > 0 ||
    demTraBuDoi > 0 ||
    demXuatMuon > 0 ||
    demXuatDoi > 0
  ) {
    const noteParts: string[] = [];
    if (demNhapMoi > 0) noteParts.push(`Nhập mới: ${demNhapMoi}`);
    if (demTraBuMuon > 0) noteParts.push(`Bù mượn: ${demTraBuMuon}`);
    if (demTraBuDoi > 0) noteParts.push(`Bù đổi: ${demTraBuDoi}`);
    if (demXuatMuon > 0) noteParts.push(`Cho mượn: ${demXuatMuon}`);
    if (demXuatDoi > 0) noteParts.push(`Xuất đổi: ${demXuatDoi}`);
    kq.lyDoNhan = noteParts.join(" | ");
  }

  return kq;
}

export function taoChecklistKiemDemTuMau(
  khoMau: TuiMau[],
  ngayBC?: string,
  caTruc?: SoCaTruc,
  usersPublic?: NguoiDungCongKhai[],
  banGiaoCa?: BanGhiBanGiaoCa[],
  danhSachChePham?: readonly CauHinhChePham[]
): MucChecklistBanGiao[] {
  const items: MucChecklistBanGiao[] = [];

  /* ---------- PHẦN 1: TỒN TỦ THỰC TẾ TÁCH RIÊNG TỪNG NHÓM MÁU ---------- */
  const tonKho = khoMau.filter(
    (t) => t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả"
  );

  interface NhomTonChiTiet {
    cp: string;
    vol: string;
    nhomMau: string;
    tong: number;
    soTM: number;
    soCR: number;
    soCanDate: number;
    soQuaHan: number;
  }

  const mapTon = new Map<string, NhomTonChiTiet>();
  for (const t of tonKho) {
    const cp = chuanHoaLoaiChePham(t.loaiChePham);
    const vol = String(t.theTich || "").replace(/[^\d]/g, "");
    const nhomMau = (t.nhomMau || "Khác").trim().toUpperCase();
    const key = `${cp}_${vol || "0"}_${nhomMau}`;

    const entry = mapTon.get(key) || {
      cp,
      vol,
      nhomMau,
      tong: 0,
      soTM: 0,
      soCR: 0,
      soCanDate: 0,
      soQuaHan: 0,
    };
    entry.tong += 1;
    if (laNguonChoRay(t)) entry.soCR += 1;
    else entry.soTM += 1;

    const hsd = kiemTraHanSuDung(t.hanSuDung);
    if (hsd.trangThai === "HET_HAN") entry.soQuaHan += 1;
    else if (hsd.soNgayConLai >= 0 && hsd.soNgayConLai <= 10)
      entry.soCanDate += 1;

    mapTon.set(key, entry);
  }

  const dsTonSapXep = Array.from(mapTon.values()).sort((a, b) => {
    const cpVolDiff = soSanhChePhamVaTheTich(a.cp, a.vol, b.cp, b.vol);
    if (cpVolDiff !== 0) return cpVolDiff;
    return soSanhNhomMauChuan(a.nhomMau, b.nhomMau);
  });

  if (dsTonSapXep.length === 0) {
    items.push({
      id: "CHK_TON_EMPTY",
      nhom: "TON_KHO",
      tieuDe: "Tồn tủ thực tế Ngân Hàng Máu (Trống)",
      chiTiet: "Hiện 0 túi tồn tủ trên phần mềm",
      soLuongHeThong: 0,
    });
  } else {
    for (const st of dsTonSapXep) {
      const nguonParts: string[] = [];
      if (st.soTM > 0) nguonParts.push(`TM-HN-CD: ${st.soTM}`);
      if (st.soCR > 0) nguonParts.push(`Chợ Rẫy: ${st.soCR}`);
      if (st.soCanDate > 0) nguonParts.push(`Cận date: ${st.soCanDate}`);
      if (st.soQuaHan > 0) nguonParts.push(`Quá hạn: ${st.soQuaHan}`);

      items.push({
        id: `CHK_TON_${st.cp}_${st.vol || "0"}_${st.nhomMau}`,
        nhom: "TON_KHO",
        tieuDe: `${st.cp}${st.vol ? ` ${st.vol}mL` : ""} • Nhóm ${st.nhomMau}`,
        chiTiet: nguonParts.join(" • ") || "Khớp số lượng thực tế trong tủ",
        soLuongHeThong: st.tong,
      });
    }
  }

  /* ---------- PHẦN 2A & 2B: ĐỐI CHIẾU PHÁT & NHẬP (CHU KỲ 07:00 ➔ 07:00) ---------- */
  if (ngayBC && caTruc) {
    const { startMs, endMs } = layKhungGioNgayLamViecMs(ngayBC);

    const dsPhatTrongNgay = khoMau
      .filter((t) => {
        if (!laTrangThaiDaRoiKho(t.trangThai) || !t.thoiGianXuat) return false;
        const ms = parseVnDateTimeToMs(t.thoiGianXuat);
        return Number.isFinite(ms) && ms >= startMs && ms < endMs;
      })
      .sort((a, b) =>
        (b.thoiGianXuat || "").localeCompare(a.thoiGianXuat || "")
      );

    if (dsPhatTrongNgay.length === 0) {
      items.push({
        id: "CHK_OUT_NONE",
        nhom: "PHIEU",
        tieuDe: `Phiếu duyệt phát máu (từ 07:00 ngày ${dinhDangNgayVN(
          ngayBC
        )})`,
        chiTiet: `Chưa phát sinh đơn vị máu đã phát trong ngày làm việc ${dinhDangNgayVN(
          ngayBC
        )}`,
        soLuongHeThong: 0,
      });
    } else {
      const nhomNgoaiVienTheoDien = new Map<
        string,
        { tenDonVi: string; dien: string; ds: TuiMau[] }
      >();
      const dsTuiLe: TuiMau[] = [];

      for (const tui of dsPhatTrongNgay) {
        const phanXuat = phanLoaiXuatKhoTui(tui);
        const laNgoaiGom =
          phanXuat.loai === "XUAT_CHO_MUON" ||
          phanXuat.loai === "XUAT_DOI_TRA" ||
          laTuiNgoaiVienKhongXacDinhBN(tui);

        if (laNgoaiGom) {
          const tenDv = chuanHoaChuoiVN(
            tui.donViNhan || "Đơn vị ngoại viện"
          ).trim();
          const dienKey =
            phanXuat.loai === "XUAT_CHO_MUON"
              ? "MUON"
              : phanXuat.loai === "XUAT_DOI_TRA"
              ? "DOI"
              : "NHUONG";
          const gKey = `${tenDv}__${dienKey}`;
          const entry = nhomNgoaiVienTheoDien.get(gKey) || {
            tenDonVi: tenDv,
            dien: dienKey,
            ds: [],
          };
          entry.ds.push(tui);
          nhomNgoaiVienTheoDien.set(gKey, entry);
        } else {
          dsTuiLe.push(tui);
        }
      }

      let idxExt = 1;
      nhomNgoaiVienTheoDien.forEach((entry) => {
        const { ds, tenDonVi, dien } = entry;
        if (ds.length < 2) {
          dsTuiLe.push(ds[0]);
          return;
        }
        const demNhom: Record<string, number> = {};
        const demCP: Record<string, number> = {};
        const setNguoiXuat = new Set<string>();
        const dsGio: string[] = [];

        for (const x of ds) {
          demNhom[x.nhomMau] = (demNhom[x.nhomMau] || 0) + 1;
          const cpKey = `${chuanHoaLoaiChePham(x.loaiChePham)}${
            x.theTich ? ` ${x.theTich}ml` : ""
          }`;
          demCP[cpKey] = (demCP[cpKey] || 0) + 1;
          const tenNv = chuyenEmailSangTenNV(x.nguoiXuat, usersPublic);
          if (tenNv && tenNv !== "---") setNguoiXuat.add(tenNv);
          if (x.thoiGianXuat) dsGio.push(x.thoiGianXuat.slice(11, 16));
        }

        const tomTatNhom = Object.entries(demNhom)
          .sort(([a], [b]) => soSanhNhomMauChuan(a, b))
          .map(([bg, cnt]) => `${bg}: ${cnt}`)
          .join(" • ");
        const tomTatCP = Object.entries(demCP)
          .map(([k, cnt]) => `${k}: ${cnt}`)
          .join(" • ");
        const nguoiXuatStr =
          Array.from(setNguoiXuat).join(", ") ||
          chuyenEmailSangTenNV(ds[0].nguoiXuat, usersPublic);
        const phanPhieuStr =
          dien === "MUON"
            ? "Cho mượn (BM.04)"
            : dien === "DOI"
            ? "Đổi trả (BM.04)"
            : "Nhượng (Viện Phí)";
        const gioMoiNhat = dsGio[0] || "";
        const gioSomNhat = dsGio[dsGio.length - 1] || "";
        const mocGioStr =
          gioSomNhat && gioMoiNhat && gioSomNhat !== gioMoiNhat
            ? `${gioSomNhat}–${gioMoiNhat}`
            : gioMoiNhat;
        const ngayXuat = dinhDangNgayVN(ds[0].thoiGianXuat.slice(0, 10));

        items.push({
          id: `CHK_OUT_EXT_${idxExt}_${encodeURIComponent(tenDonVi).slice(
            0,
            22
          )}`,
          nhom: "PHIEU",
          tieuDe: `Ngoại viện: ${tenDonVi}`,
          chiTiet: `${tomTatNhom}|${tomTatCP}|Lúc ${mocGioStr} • ${ngayXuat} • ${nguoiXuatStr}|${phanPhieuStr}`,
          soLuongHeThong: ds.length,
        });
        idxExt += 1;
      });

      dsTuiLe.sort((a, b) =>
        (b.thoiGianXuat || "").localeCompare(a.thoiGianXuat || "")
      );
      for (const tui of dsTuiLe) {
        const cp = chuanHoaLoaiChePham(tui.loaiChePham);
        const gioPart = tui.thoiGianXuat.slice(11, 19);
        const ngayPart = dinhDangNgayVN(tui.thoiGianXuat.slice(0, 10));
        const tenNguoiXuat = chuyenEmailSangTenNV(tui.nguoiXuat, usersPublic);
        const caPhat = xacDinhCaTrucTuThoiGian(
          tui.thoiGianXuat,
          banGiaoCa,
          ngayBC
        );
        const phanXuat = phanLoaiXuatKhoTui(tui);
        const nhanPhieu =
          phanXuat.loai === "XUAT_CHO_MUON"
            ? phanXuat.daNhanBu
              ? "Mượn (Đã bù)"
              : "Cho mượn"
            : phanXuat.loai === "XUAT_DOI_TRA"
            ? phanXuat.daNhanBu
              ? "Đổi trả (Đã bù)"
              : "Đổi trả"
            : chuanHoaChuoiVN(tui.phanPhieu);
        const tenBN = chuanHoaChuoiVN(
          tui.hoTenMaBN || tui.donViNhan || "Không rõ BN"
        );
        const donVi = chuanHoaChuoiVN(tui.donViNhan || "");

        items.push({
          id: `CHK_OUT_${tui.maTuiMau}`,
          nhom: "PHIEU",
          tieuDe: `${tenBN} • ${tui.maTuiMau}`,
          chiTiet: `${tui.nhomMau}→${tui.nhomMauBN || "?"}|${caPhat}|${cp} ${
            tui.theTich
          }ml|${nhanPhieu}|${donVi}|${gioPart} • ${ngayPart}|${tenNguoiXuat}`,
          soLuongHeThong: 1,
        });
      }
    }

    // 2B (V4.2.8): Tách từng (Nguồn • Chế phẩm • Thể tích) thành thẻ Checklist độc lập để tích riêng
    const dsNhapTrongNgay = khoMau.filter((t) => {
      if (!t.thoiGianNhap) return false;
      const ms = parseVnDateTimeToMs(t.thoiGianNhap);
      return Number.isFinite(ms) && ms >= startMs && ms < endMs;
    });

    const dsNhapMoiTrongNgay: TuiMau[] = [];
    const dsTraBuMuonTrongNgay: TuiMau[] = [];
    const dsTraBuDoiTrongNgay: TuiMau[] = [];

    for (const tui of dsNhapTrongNgay) {
      const nguonNhap = phanLoaiNguonNhapTui(tui);
      if (nguonNhap.loai === "TRA_BU_MUON") dsTraBuMuonTrongNgay.push(tui);
      else if (nguonNhap.loai === "TRA_BU_DOI") dsTraBuDoiTrongNgay.push(tui);
      else dsNhapMoiTrongNgay.push(tui);
    }

    if (dsNhapTrongNgay.length === 0) {
      items.push({
        id: "CHK_IN_NONE",
        nhom: "PHIEU",
        tieuDe: `Phiếu nhập kho (từ 07:00 ngày ${dinhDangNgayVN(ngayBC)})`,
        chiTiet: `Chưa phát sinh lô nhập máu mới hay nhận máu bù trong ngày làm việc ${dinhDangNgayVN(
          ngayBC
        )}`,
        soLuongHeThong: 0,
      });
    } else {
      const nhapTheoNguon = new Map<string, TuiMau[]>();
      for (const tui of dsNhapMoiTrongNgay) {
        const dv = chuanHoaChuoiVN(
          tui.donViCungCap || "Nguồn chưa phân loại"
        ).trim();
        const arr = nhapTheoNguon.get(dv) || [];
        arr.push(tui);
        nhapTheoNguon.set(dv, arr);
      }

      const dsNguonSapXep = Array.from(nhapTheoNguon.entries()).sort(
        ([a], [b]) => a.localeCompare(b)
      );

      let idxIn = 1;
      for (const [tenNguon, dsCuaNguon] of dsNguonSapXep) {
        const cacNhomCp = gomTuiTheoChePhamVaTheTich(dsCuaNguon);
        for (const nhomCp of cacNhomCp) {
          const setNguoiNhap = new Set<string>();
          const dsGio: string[] = [];
          for (const x of nhomCp.danhSachTui) {
            const tenNv = chuyenEmailSangTenNV(x.nguoiNhap, usersPublic);
            if (tenNv && tenNv !== "---") setNguoiNhap.add(tenNv);
            const gio = (x.thoiGianNhap || "").slice(11, 16);
            if (gio) dsGio.push(gio);
          }
          dsGio.sort();
          const mocGioStr =
            dsGio.length === 0
              ? "---"
              : dsGio[0] === dsGio[dsGio.length - 1]
              ? dsGio[0]
              : `${dsGio[0]}–${dsGio[dsGio.length - 1]}`;
          const nguoiNhapStr =
            Array.from(setNguoiNhap).join(", ") ||
            chuyenEmailSangTenNV(nhomCp.danhSachTui[0].nguoiNhap, usersPublic);

          items.push({
            id: `CHK_IN_${idxIn}_${nhomCp.loaiChePham}_${
              nhomCp.theTich || "0"
            }_${encodeURIComponent(tenNguon).slice(0, 18)}`,
            nhom: "PHIEU",
            tieuDe: `Phiếu nhập: ${tenNguon} • ${nhomCp.nhan}`,
            chiTiet: `${nhomCp.tomTatNhom} | Lúc ${mocGioStr} • ${nguoiNhapStr}`,
            soLuongHeThong: nhomCp.danhSachTui.length,
          });
          idxIn += 1;
        }
      }

      const taoMucNhanBu = (
        id: string,
        tieuDe: string,
        dsBu: TuiMau[]
      ): void => {
        if (dsBu.length === 0) return;
        const cacNhomBu = gomTuiTheoChePhamVaTheTich(dsBu);
        const tomTatTheoCp = cacNhomBu
          .map(
            (n) => `${n.nhan} (${n.danhSachTui.length} túi): ${n.tomTatNhom}`
          )
          .join(" ; ");
        const setNguoi = new Set<string>();
        for (const x of dsBu) {
          const nv = chuyenEmailSangTenNV(x.nguoiNhap, usersPublic);
          if (nv && nv !== "---") setNguoi.add(nv);
        }
        const nguoiStr = Array.from(setNguoi).join(", ") || "---";
        items.push({
          id,
          nhom: "PHIEU",
          tieuDe,
          chiTiet: `${tomTatTheoCp} | Nhận bởi: ${nguoiStr}`,
          soLuongHeThong: dsBu.length,
        });
      };

      taoMucNhanBu(
        "CHK_IN_BU_MUON",
        "Nhận máu trả bù (Cho mượn)",
        dsTraBuMuonTrongNgay
      );
      taoMucNhanBu(
        "CHK_IN_BU_DOI",
        "Nhận máu trả bù (Đổi trả)",
        dsTraBuDoiTrongNgay
      );
    }

    /* ---------- PHẦN 3: KHỚP SỐ LIỆU TỔNG HỢP BM.02.XN.QTKT.219 (LỰA CHỌN 1) ---------- */
    const bm02 = tinhSoLieuBM02TheoNgay(
      khoMau,
      ngayBC,
      "",
      "",
      danhSachChePham
    );
    const pA = tongOTheTich(bm02.phatTheoNhom.A);
    const pB = tongOTheTich(bm02.phatTheoNhom.B);
    const pO = tongOTheTich(bm02.phatTheoNhom.O);
    const pAB = tongOTheTich(bm02.phatTheoNhom.AB);
    const tongPhat24h =
      pA + pB + pO + pAB + bm02.phatTheoNhom.TC + bm02.phatTheoNhom.HT;
    const tmBH = tongOTheTich(bm02.phanPhieu.tmBH);
    const tmVP = tongOTheTich(bm02.phanPhieu.tmVP);
    const crBH = tongOTheTich(bm02.phanPhieu.crBH);
    const crVP = tongOTheTich(bm02.phanPhieu.crVP);
    const extraNote = bm02.lyDoNhan ? `|${bm02.lyDoNhan}` : "";

    items.push({
      id: "CHK_BM02_TONG_HOP",
      nhom: "PHIEU",
      tieuDe:
        caTruc === 4
          ? "Chốt số liệu cuối ngày điền BM.02.XN.QTKT.219 (24 giờ)"
          : "Khớp số liệu lũy kế BM.02.XN.QTKT.219 (từ 07h00)",
      chiTiet: `Phát 24h (Đã Xuất): A(${pA}) B(${pB}) O(${pO}) AB(${pAB}) Tiểu cầu(${bm02.phatTheoNhom.TC}) HTTĐL(${bm02.phatTheoNhom.HT})|TM-HN-CD: BH ${tmBH} / VP ${tmVP}|Chợ Rẫy: BH ${crBH} / VP ${crVP}|BV ngoài: ${bm02.benhVienNgoai.length}${extraNote}`,
      soLuongHeThong: tongPhat24h,
    });
  } else {
    items.push({
      id: "CHK_PHIEU_XUAT_NHAP",
      nhom: "PHIEU",
      tieuDe: "Đối chiếu phiếu duyệt, phiếu nhập với phần mềm",
      chiTiet: "Kiểm tra đầy đủ chữ ký & số lượng phiếu xuất nhập trong ca",
      soLuongHeThong: 1,
    });
  }

  /* ---------- PHẦN 4: NHIỆT ĐỘ TỦ & VẬT TƯ HÓA CHẤT ---------- */
  items.push(
    {
      id: "CHK_NHIET_DO_TU",
      nhom: "VAT_TU",
      tieuDe: "Nhiệt độ tủ trữ máu (2–6°C) & tủ đông HTTĐL (≤ -20°C)",
      chiTiet:
        "Kiểm tra nhiệt kế, sổ theo dõi nhiệt độ & còi cảnh báo tủ đạt chuẩn",
      soLuongHeThong: 1,
    },
    {
      id: "CHK_VAT_TU_HOA_CHAT",
      nhom: "VAT_TU",
      tieuDe: "Vật tư tiêu hao, sinh phẩm định nhóm & hóa chất phản ứng chéo",
      chiTiet:
        "Đảm bảo đủ sinh phẩm ABO/Rh, thẻ gel/ống nghiệm & hóa chất tồn tủ cho ca sau",
      soLuongHeThong: 1,
    }
  );

  return items;
}

/* ==================== BỘ MÁY TÍNH BÁO CÁO CUỐI THÁNG A4 ==================== */

export interface DongCanDoiBaoCaoThang {
  key: string;
  nhan: string;
  loaiChePham: string;
  theTich: string;
  tonDauKy: number;
  nhapTrongKy: number; // Chỉ tính NHAP_MOI
  nhanTraBu?: number; // Tổng TRA_BU_MUON + TRA_BU_DOI
  nhanTraBuMuon?: number;
  nhanTraBuDoi?: number;
  phatNoiVienBH: number;
  phatNoiVienVP: number;
  nhuongNgoaiVien: number; // Chỉ tính NHUONG_NGOAI_VIEN (Đã Xuất Ngoại Viện)
  xuatMuonDoi?: number; // Tổng XUAT_CHO_MUON + XUAT_DOI_TRA (BM.04)
  xuatChoMuon?: number;
  xuatDoiTra?: number;
  mauHuyHetHan: number;
  tonCuoiKy: number;
}

export interface DongMauNhuongThang {
  donViNhan: string;
  chiTiet: Array<{ theTich: string; loaiChePham: string; soLuong: number }>;
  tongDonVi: number;
}

export interface DongMuonDoiThang {
  donViNhan: string;
  loai: "CHO_MUON" | "DOI_TRA";
  chiTiet: Array<{ theTich: string; loaiChePham: string; soLuong: number }>;
  tongDonVi: number;
  soDaNhanBu: number;
}

export interface KetQuaBaoCaoThangA4 {
  thangNam: string;
  nhanThangNam: string;
  mocBatDau: string;
  mocKetThuc: string;
  bangCanDoi: DongCanDoiBaoCaoThang[];
  mauNhuongNgoaiVien: DongMauNhuongThang[];
  xuatMuonDoiNgoaiVien?: DongMuonDoiThang[];
  tongNhap: number;
  tongNhanTraBu?: number;
  tongNhanTraBuMuon?: number;
  tongNhanTraBuDoi?: number;
  tongPhatNoiVienBH: number;
  tongPhatNoiVienVP: number;
  tongNhuongNgoaiVien: number;
  tongXuatMuonDoi?: number;
  tongXuatChoMuon?: number;
  tongXuatDoiTra?: number;
  tongHuy: number;
  tongTonCuoi: number;
  soTuiTonQuaHanChuaChot: number;
}

export function tinhBaoCaoCuoiThangA4(
  khoMau: TuiMau[],
  thangNam: string,
  dungMoc7hSang: boolean,
  metaThang?: GhiChuBaoCaoThang,
  boLocTuyChinh?: { tuNgayGio: string; denNgayGio: string } | null
): KetQuaBaoCaoThangA4 {
  const parts = thangNam.split("-");
  const year = Number(parts[0]) || 2026;
  const month = Number(parts[1]) || 1;
  const nextMonthYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const firstDayStr = `${year}-${pad2(month)}-01`;
  const nextFirstDayStr = `${nextMonthYear}-${pad2(nextMonth)}-01`;

  const dungKhoangTuyChinh = Boolean(
    boLocTuyChinh &&
      boLocTuyChinh.tuNgayGio &&
      boLocTuyChinh.denNgayGio &&
      Number.isFinite(parseVnDateTimeToMs(boLocTuyChinh.tuNgayGio)) &&
      Number.isFinite(parseVnDateTimeToMs(boLocTuyChinh.denNgayGio))
  );

  const startMs = dungKhoangTuyChinh
    ? parseVnDateTimeToMs(boLocTuyChinh!.tuNgayGio)
    : parseVnDateTimeToMs(
        dungMoc7hSang ? `${firstDayStr} 07:00:00` : `${firstDayStr} 00:00:00`
      );
  const endMs = dungKhoangTuyChinh
    ? parseVnDateTimeToMs(boLocTuyChinh!.denNgayGio)
    : parseVnDateTimeToMs(
        dungMoc7hSang
          ? `${nextFirstDayStr} 07:00:00`
          : `${nextFirstDayStr} 00:00:00`
      );

  const namTrongKy = (ms: number): boolean => {
    if (!Number.isFinite(ms)) return false;
    return dungKhoangTuyChinh
      ? ms >= startMs && ms <= endMs
      : ms >= startMs && ms < endMs;
  };

  const coTonDauThuCongChoDong = (key: string): boolean => {
    if (dungKhoangTuyChinh) return false;
    const val = metaThang?.tonDauKy?.[key];
    return typeof val === "number" && Number.isFinite(val);
  };

  const mapDong = new Map<string, DongCanDoiBaoCaoThang>();
  const ensureDong = (cpRaw: string, volRaw: string): DongCanDoiBaoCaoThang => {
    const cp = chuanHoaLoaiChePham(cpRaw);
    const vol = String(volRaw || "").replace(/[^\d]/g, "");
    const key = vol ? `${cp}_${vol}` : cp;
    let d = mapDong.get(key);
    if (!d) {
      const tonDauManual = coTonDauThuCongChoDong(key)
        ? Number(metaThang!.tonDauKy[key])
        : 0;
      d = {
        key,
        nhan: vol ? `${cp} ${vol}mL` : cp,
        loaiChePham: cp,
        theTich: vol,
        tonDauKy: tonDauManual,
        nhapTrongKy: 0,
        nhanTraBu: 0,
        nhanTraBuMuon: 0,
        nhanTraBuDoi: 0,
        phatNoiVienBH: 0,
        phatNoiVienVP: 0,
        nhuongNgoaiVien: 0,
        xuatMuonDoi: 0,
        xuatChoMuon: 0,
        xuatDoiTra: 0,
        mauHuyHetHan: 0,
        tonCuoiKy: 0,
      };
      mapDong.set(key, d);
    }
    return d;
  };

  ensureDong("KHC", "250");
  ensureDong("KHC", "350");
  ensureDong("HTTĐL", "150");

  const mapNhuong = new Map<string, Map<string, number>>();
  const mapMuonDoi = new Map<
    string,
    {
      donViNhan: string;
      loai: "CHO_MUON" | "DOI_TRA";
      subMap: Map<string, number>;
      soDaNhanBu: number;
    }
  >();
  let soTuiTonQuaHanChuaChot = 0;

  for (const tui of khoMau) {
    const d = ensureDong(tui.loaiChePham, tui.theTich);
    const nhapMs = parseVnDateTimeToMs(tui.thoiGianNhap);
    const xuatMs = parseVnDateTimeToMs(tui.thoiGianXuat);
    const hsdMs = parseVnDateTimeToMs(
      tui.hanSuDung ? `${tui.hanSuDung} 23:59:59` : ""
    );
    const huyThucTeMs = parseVnDateTimeToMs(tui.thoiGianHoanTra);
    const mocHuyMs = Number.isFinite(huyThucTeMs) ? huyThucTeMs : hsdMs;

    // D-04: Chỉ đếm túi Tồn Kho quá hạn chưa chốt nếu túi đó đã nhập trước kết kỳ & hết hạn trước kết kỳ
    if (
      (tui.trangThai === "Tồn Kho" || tui.trangThai === "Đổi Trả") &&
      Number.isFinite(nhapMs) &&
      nhapMs < endMs &&
      Number.isFinite(hsdMs) &&
      hsdMs < endMs &&
      kiemTraHanSuDung(tui.hanSuDung).trangThai === "HET_HAN"
    ) {
      soTuiTonQuaHanChuaChot += 1;
    }

    if (
      !coTonDauThuCongChoDong(d.key) &&
      Number.isFinite(nhapMs) &&
      nhapMs < startMs
    ) {
      const conTonTruocKy =
        tui.trangThai === "Tồn Kho" ||
        tui.trangThai === "Đổi Trả" ||
        (laTrangThaiDaRoiKho(tui.trangThai) &&
          Number.isFinite(xuatMs) &&
          xuatMs >= startMs) ||
        ((tui.trangThai === "Hết Hạn" || tui.trangThai === "Đã Hủy") &&
          Number.isFinite(mocHuyMs) &&
          mocHuyMs >= startMs);
      if (conTonTruocKy) {
        d.tonDauKy += 1;
      }
    }

    // Chiều vào kho trong kỳ: tách rạch ròi Nhập mới vs Trả bù (Mượn / Đổi trả)
    if (namTrongKy(nhapMs)) {
      const nguonNhap = phanLoaiNguonNhapTui(tui);
      if (nguonNhap.loai === "TRA_BU_MUON") {
        d.nhanTraBu = (d.nhanTraBu || 0) + 1;
        d.nhanTraBuMuon = (d.nhanTraBuMuon || 0) + 1;
      } else if (nguonNhap.loai === "TRA_BU_DOI") {
        d.nhanTraBu = (d.nhanTraBu || 0) + 1;
        d.nhanTraBuDoi = (d.nhanTraBuDoi || 0) + 1;
      } else {
        d.nhapTrongKy += 1;
      }
    }

    // Chiều ra kho trong kỳ: tách Phát nội viện, Nhượng ngoại viện và Xuất Mượn/Đổi
    if (laTrangThaiDaRoiKho(tui.trangThai) && namTrongKy(xuatMs)) {
      const phanXuat = phanLoaiXuatKhoTui(tui);

      if (phanXuat.loai === "NHUONG_NGOAI_VIEN") {
        d.nhuongNgoaiVien += 1;
        const tenDV =
          chuanHoaChuoiVN(tui.donViNhan || "").trim() || "Đơn vị ngoại viện";
        const subMap = mapNhuong.get(tenDV) || new Map<string, number>();
        const subKey = `${d.loaiChePham}|${d.theTich}`;
        subMap.set(subKey, (subMap.get(subKey) || 0) + 1);
        mapNhuong.set(tenDV, subMap);
      } else if (
        phanXuat.loai === "XUAT_CHO_MUON" ||
        phanXuat.loai === "XUAT_DOI_TRA"
      ) {
        d.xuatMuonDoi = (d.xuatMuonDoi || 0) + 1;
        if (phanXuat.loai === "XUAT_CHO_MUON") {
          d.xuatChoMuon = (d.xuatChoMuon || 0) + 1;
        } else {
          d.xuatDoiTra = (d.xuatDoiTra || 0) + 1;
        }
        const tenDV =
          chuanHoaChuoiVN(tui.donViNhan || "").trim() || "Đơn vị ngoại viện";
        const loaiMd: "CHO_MUON" | "DOI_TRA" =
          phanXuat.loai === "XUAT_CHO_MUON" ? "CHO_MUON" : "DOI_TRA";
        const mdKey = `${tenDV}__${loaiMd}`;
        const entry = mapMuonDoi.get(mdKey) || {
          donViNhan: tenDV,
          loai: loaiMd,
          subMap: new Map<string, number>(),
          soDaNhanBu: 0,
        };
        const subKey = `${d.loaiChePham}|${d.theTich}`;
        entry.subMap.set(subKey, (entry.subMap.get(subKey) || 0) + 1);
        if (phanXuat.daNhanBu) entry.soDaNhanBu += 1;
        mapMuonDoi.set(mdKey, entry);
      } else if (phanXuat.loai === "PHAT_NOI_VIEN") {
        const isVP = chuanHoaChuoiVN(tui.phanPhieu || "")
          .toLowerCase()
          .includes("viện phí");
        if (isVP) d.phatNoiVienVP += 1;
        else d.phatNoiVienBH += 1;
      }
    }

    if (
      (tui.trangThai === "Hết Hạn" || tui.trangThai === "Đã Hủy") &&
      namTrongKy(mocHuyMs)
    ) {
      d.mauHuyHetHan += 1;
    }
  }

  const bangCanDoi: DongCanDoiBaoCaoThang[] = [];
  mapDong.forEach((d) => {
    const nhanBu = d.nhanTraBu || 0;
    const xuatMd = d.xuatMuonDoi || 0;
    d.tonCuoiKy =
      d.tonDauKy +
      d.nhapTrongKy +
      nhanBu -
      d.phatNoiVienBH -
      d.phatNoiVienVP -
      d.nhuongNgoaiVien -
      xuatMd -
      d.mauHuyHetHan;

    const coPhatSinh =
      d.tonDauKy !== 0 ||
      d.nhapTrongKy !== 0 ||
      nhanBu !== 0 ||
      d.phatNoiVienBH !== 0 ||
      d.phatNoiVienVP !== 0 ||
      d.nhuongNgoaiVien !== 0 ||
      xuatMd !== 0 ||
      d.mauHuyHetHan !== 0 ||
      d.tonCuoiKy !== 0;

    if (
      coPhatSinh ||
      d.key === "KHC_250" ||
      d.key === "KHC_350" ||
      d.key === "HTTĐL_150"
    ) {
      bangCanDoi.push(d);
    }
  });

  const mauNhuongNgoaiVien: DongMauNhuongThang[] = [];
  mapNhuong.forEach((subMap, donViNhan) => {
    const chiTiet: Array<{
      theTich: string;
      loaiChePham: string;
      soLuong: number;
    }> = [];
    let tongDonVi = 0;
    subMap.forEach((soLuong, key) => {
      const [loaiChePham, theTich] = key.split("|");
      chiTiet.push({ loaiChePham, theTich, soLuong });
      tongDonVi += soLuong;
    });
    chiTiet.sort((a, b) => Number(a.theTich) - Number(b.theTich));
    mauNhuongNgoaiVien.push({ donViNhan, chiTiet, tongDonVi });
  });
  mauNhuongNgoaiVien.sort((a, b) => a.donViNhan.localeCompare(b.donViNhan));

  const xuatMuonDoiNgoaiVien: DongMuonDoiThang[] = [];
  mapMuonDoi.forEach((entry) => {
    const chiTiet: Array<{
      theTich: string;
      loaiChePham: string;
      soLuong: number;
    }> = [];
    let tongDonVi = 0;
    entry.subMap.forEach((soLuong, key) => {
      const [loaiChePham, theTich] = key.split("|");
      chiTiet.push({ loaiChePham, theTich, soLuong });
      tongDonVi += soLuong;
    });
    chiTiet.sort((a, b) => Number(a.theTich) - Number(b.theTich));
    xuatMuonDoiNgoaiVien.push({
      donViNhan: entry.donViNhan,
      loai: entry.loai,
      chiTiet,
      tongDonVi,
      soDaNhanBu: entry.soDaNhanBu,
    });
  });
  xuatMuonDoiNgoaiVien.sort((a, b) => {
    if (a.loai !== b.loai) return a.loai === "CHO_MUON" ? -1 : 1;
    return a.donViNhan.localeCompare(b.donViNhan);
  });

  return {
    thangNam,
    nhanThangNam: `${pad2(month)}/${year}`,
    mocBatDau: dungKhoangTuyChinh
      ? dinhDangMocNgayGioVN(boLocTuyChinh!.tuNgayGio)
      : dungMoc7hSang
      ? `07h00 ngày 01/${pad2(month)}/${year}`
      : `00h00 ngày 01/${pad2(month)}/${year}`,
    mocKetThuc: dungKhoangTuyChinh
      ? dinhDangMocNgayGioVN(boLocTuyChinh!.denNgayGio)
      : dungMoc7hSang
      ? `07h00 ngày 01/${pad2(nextMonth)}/${nextMonthYear}`
      : `23h59 cuối tháng ${pad2(month)}/${year}`,
    bangCanDoi,
    mauNhuongNgoaiVien,
    xuatMuonDoiNgoaiVien,
    tongNhap: bangCanDoi.reduce((s, x) => s + x.nhapTrongKy, 0),
    tongNhanTraBu: bangCanDoi.reduce((s, x) => s + (x.nhanTraBu || 0), 0),
    tongNhanTraBuMuon: bangCanDoi.reduce(
      (s, x) => s + (x.nhanTraBuMuon || 0),
      0
    ),
    tongNhanTraBuDoi: bangCanDoi.reduce((s, x) => s + (x.nhanTraBuDoi || 0), 0),
    tongPhatNoiVienBH: bangCanDoi.reduce((s, x) => s + x.phatNoiVienBH, 0),
    tongPhatNoiVienVP: bangCanDoi.reduce((s, x) => s + x.phatNoiVienVP, 0),
    tongNhuongNgoaiVien: bangCanDoi.reduce((s, x) => s + x.nhuongNgoaiVien, 0),
    tongXuatMuonDoi: bangCanDoi.reduce((s, x) => s + (x.xuatMuonDoi || 0), 0),
    tongXuatChoMuon: bangCanDoi.reduce((s, x) => s + (x.xuatChoMuon || 0), 0),
    tongXuatDoiTra: bangCanDoi.reduce((s, x) => s + (x.xuatDoiTra || 0), 0),
    tongHuy: bangCanDoi.reduce((s, x) => s + x.mauHuyHetHan, 0),
    tongTonCuoi: bangCanDoi.reduce((s, x) => s + x.tonCuoiKy, 0),
    soTuiTonQuaHanChuaChot,
  };
}
