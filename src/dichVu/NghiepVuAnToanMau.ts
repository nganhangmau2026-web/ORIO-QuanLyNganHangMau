/**
 * ============================================================================
 *  LÕI AN TOÀN TRUYỀN MÁU (ABO/Rh), BÓC TÁCH BARCODE/QR & HẬU TỐ ĐỘNG (V4.3.4-LTS)
 *  - Nâng cấp V4.3.4-LTS (Phân Loại & Hậu Tố Chế Phẩm Động 100% Theo Tab 7.2):
 *    + Hợp nhất taoHauToChePham() & boHauToChePham() (đối xứng 100% với
 *      buildProductSuffix_() & stripProductSuffix_() bên 04_Blood_Clinical.gs),
 *      tự động nhận & bóc mọi hậu tố chế phẩm mới (VD: -KTCM, -HT, -PL, -KIT...)
 *    + kiemTraTuongThichTruyenMau() dùng trực tiếp xacDinhNhomChePham() từ
 *      Live Product Registry (ưu tiên CAU_HINH_CHE_PHAM ➔ fallback nhóm KTC và HTT)
 *  - Bảo toàn 100% quy tắc: Hồng cầu thuận – Huyết tương nghịch – KHÔNG XÁC ĐỊNH,
 *    C-TIME-1 kiemTraHanSuDung GMT+7 & chuẩn danh pháp KTCPOOL / KTCKIT
 * ============================================================================
 */

import {
  layDanhMucChePhamHoatDong,
  xacDinhNhomChePham,
} from "../cauHinh/HangSoHeThong";
import type {
  CauHinhChePham,
  CauHinhNguon,
  NhomTuongThich,
} from "../cauHinh/KieuDuLieu";
import {
  chuanHoaChuoiVN,
  layGioTinCay,
  layThanhPhanGioVN,
  pad2,
} from "./KetNoiApi";

export {
  capNhatDanhMucChePhamHoatDong,
  layDanhMucChePhamHoatDong,
  xacDinhNhomChePham,
} from "../cauHinh/HangSoHeThong";

export interface KetQuaBocTachMaVach {
  hopLe: boolean;
  laMaQrDayDu: boolean;
  maVachQuet: string;
  maTienTo: string;
  maTuiMau: string;
  loaiChePham: string;
  theTich: string;
  nhomMau: string;
  abo: string;
  rh: string;
  ngayDieuChe: string; // YYYY-MM-DD
  hanSuDung: string; // YYYY-MM-DD
  loi?: string;
}

export function chuanHoaLoaiChePham(raw: string): string {
  const nfc = chuanHoaChuoiVN(raw).trim();
  const u = nfc.toUpperCase();
  if (u === "HTTDL" || u === "HTĐL" || u === "HTTĐL") return "HTTĐL";
  if (u === "TIỂU CẦU POOL" || u === "TC PL" || u === "KTCPOOL")
    return "KTCPOOL";
  if (u === "TIỂU CẦU KIT" || u === "TC KID" || u === "KTCKIT") return "KTCKIT";
  return nfc;
}

/**
 * Đối xứng 100% buildProductSuffix_() bên 04_Blood_Clinical.gs
 */
export function taoHauToChePham(loaiChePham: string): string {
  const cp = chuanHoaLoaiChePham(loaiChePham).toUpperCase();
  if (cp === "HTTĐL" || cp === "HTTDL") return "-HT";
  if (cp === "KTCPOOL") return "-PL";
  if (cp === "KTCKIT") return "-KIT";
  if (cp === "KHC") return "-KHC";
  const slug = cp.replace(/[^A-Z0-9]/g, "").slice(0, 4);
  return `-${slug || "CP"}`;
}

/**
 * Đối xứng 100% stripProductSuffix_() bên 04_Blood_Clinical.gs —
 * tự động bóc mọi hậu tố chế phẩm cấu hình trong Tab 7.2 (gồm -KTCM, -HT, -PL, -KIT, -KHC...)
 */
export function boHauToChePham(
  maTui: string,
  danhSachChePham?: readonly CauHinhChePham[]
): string {
  const clean = (maTui || "").trim().toUpperCase();
  if (!clean) return "";

  const suffixSet = new Set<string>(["HT", "PL", "KIT", "KHC", "KTCM", "CP"]);
  const nguonTra =
    Array.isArray(danhSachChePham) && danhSachChePham.length > 0
      ? danhSachChePham
      : layDanhMucChePhamHoatDong();

  for (const cfg of nguonTra) {
    if (!cfg || !cfg.maChePham) continue;
    const suf = taoHauToChePham(cfg.maChePham).replace(/^-/, "");
    if (suf) suffixSet.add(suf);
  }

  const ordered = Array.from(suffixSet).sort((a, b) => b.length - a.length);
  for (const suf of ordered) {
    const tail = `-${suf}`;
    if (clean.length > tail.length && clean.endsWith(tail)) {
      return clean.slice(0, clean.length - tail.length);
    }
  }
  return clean;
}

export function chuanHoaNhomMau(raw: string): string {
  const cleaned = chuanHoaChuoiVN(raw)
    .toUpperCase()
    .replace(/RH\(D\)/g, "")
    .replace(/RH/g, "")
    .replace(/[()\s]/g, "");
  const m = cleaned.match(/^(AB|A|B|O)([+-])$/);
  return m ? `${m[1]}${m[2]}` : chuanHoaChuoiVN(raw).trim().toUpperCase();
}

export function tachAboRh(
  nhomMau: string
): { abo: "A" | "B" | "AB" | "O"; rh: "+" | "-" } | null {
  const norm = chuanHoaNhomMau(nhomMau);
  const m = norm.match(/^(AB|A|B|O)([+-])$/);
  if (!m) return null;
  return {
    abo: m[1] as "A" | "B" | "AB" | "O",
    rh: m[2] as "+" | "-",
  };
}

export function chuyenNgaySangIso(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) {
    const dd = dm[1].padStart(2, "0");
    const mm = dm[2].padStart(2, "0");
    return `${dm[3]}-${mm}-${dd}`;
  }
  return s;
}

export function trichXuatTienTo(maTui: string): string {
  const s = maTui.trim().toUpperCase();
  if (!s) return "";
  if (s.includes("-")) return s.split("-")[0].trim();
  return s.slice(0, 4);
}

/**
 * Bóc tách chuỗi mã vạch chuẩn 8 trường:
 * NguồnGốc-MãTúi|MãTúi|LoạiChếPhẩm|ThểTích|ABO|Rh|NgàyĐC|HSD
 * Hoặc mã túi ngắn (Barcode 1D dán trên túi máu)
 */
export function bocTachMaVachTuiMau(rawInput: string): KetQuaBocTachMaVach {
  const raw = chuanHoaChuoiVN(rawInput).trim();
  if (!raw) {
    return {
      hopLe: false,
      laMaQrDayDu: false,
      maVachQuet: "",
      maTienTo: "",
      maTuiMau: "",
      loaiChePham: "",
      theTich: "",
      nhomMau: "",
      abo: "",
      rh: "",
      ngayDieuChe: "",
      hanSuDung: "",
      loi: "Chuỗi mã vạch trống.",
    };
  }

  if (raw.includes("|")) {
    const parts = raw.split("|").map((p) => p.trim());
    if (parts.length < 8) {
      return {
        hopLe: false,
        laMaQrDayDu: true,
        maVachQuet: raw,
        maTienTo: "",
        maTuiMau: "",
        loaiChePham: "",
        theTich: "",
        nhomMau: "",
        abo: "",
        rh: "",
        ngayDieuChe: "",
        hanSuDung: "",
        loi: "Mã QR thiếu trường dữ liệu (yêu cầu chuẩn 8 trường ngăn cách bởi dấu '|').",
      };
    }

    const maTienTo = trichXuatTienTo(parts[0] || parts[1]);
    const maTuiMau = parts[1].toUpperCase();
    const loaiChePham = chuanHoaLoaiChePham(parts[2]);
    const theTich = parts[3].replace(/[^\d]/g, "");

    const aboRaw = parts[4]
      .toUpperCase()
      .replace(/\/RH.*$/g, "")
      .replace(/\(.*\)/g, "")
      .trim();
    const rhRaw = parts[5].trim();
    const abo = aboRaw.replace(/[+-]/g, "").trim();
    let rh = rhRaw.includes("-") ? "-" : rhRaw.includes("+") ? "+" : "";
    if (!rh && aboRaw.endsWith("-")) rh = "-";
    if (!rh && aboRaw.endsWith("+")) rh = "+";

    const nhomMau = abo && rh ? `${abo}${rh}` : chuanHoaNhomMau(`${abo}${rh}`);
    const ngayDieuChe = chuyenNgaySangIso(parts[6]);
    const hanSuDung = chuyenNgaySangIso(parts[7]);

    return {
      hopLe: Boolean(maTuiMau),
      laMaQrDayDu: true,
      maVachQuet: raw,
      maTienTo,
      maTuiMau,
      loaiChePham,
      theTich,
      nhomMau,
      abo,
      rh,
      ngayDieuChe,
      hanSuDung,
    };
  }

  const maUpper = raw.toUpperCase();
  return {
    hopLe: true,
    laMaQrDayDu: false,
    maVachQuet: maUpper,
    maTienTo: trichXuatTienTo(maUpper),
    maTuiMau: maUpper,
    loaiChePham: "",
    theTich: "",
    nhomMau: "",
    abo: "",
    rh: "",
    ngayDieuChe: "",
    hanSuDung: "",
  };
}

export function goiYNguonTheoTienTo(
  maTienTo: string,
  danhSachNguon: CauHinhNguon[]
): CauHinhNguon | null {
  const pt = maTienTo.trim().toUpperCase();
  if (!pt) return null;
  for (const nguon of danhSachNguon) {
    if (nguon.trangThai !== "ACTIVE") continue;
    const prefixes = nguon.tienToGoiY
      .split(",")
      .map((x) => x.trim().toUpperCase())
      .filter(Boolean);
    if (prefixes.some((pre) => pt.startsWith(pre))) {
      return nguon;
    }
  }
  return null;
}

export interface KetQuaKiemTraTuongThich {
  mucDo: "AN_TOAN" | "CANH_BAO_XAC_NHAN" | "CHAN_CUNG_NGUY_HIEM";
  thongDiep: string;
}

export function kiemTraTuongThichTruyenMau(
  loaiChePham: string,
  nhomMauTui: string,
  nhomMauBN: string,
  danhSachChePham: CauHinhChePham[]
): KetQuaKiemTraTuongThich {
  const cpChuan = chuanHoaLoaiChePham(loaiChePham);
  const bagNorm = chuanHoaNhomMau(nhomMauTui);
  const patRaw = chuanHoaChuoiVN(nhomMauBN).trim().toUpperCase();

  const nhomQuyTac: NhomTuongThich = xacDinhNhomChePham(
    cpChuan,
    danhSachChePham
  );

  if (patRaw.includes("KHÔNG XÁC ĐỊNH") || patRaw === "KXD") {
    if (nhomQuyTac === "HONG_CAU") {
      if (bagNorm === "O-" || bagNorm === "O+") {
        return {
          mucDo: "CANH_BAO_XAC_NHAN",
          thongDiep: `⚠️ CẤP CỨU CHƯA XÁC ĐỊNH NHÓM MÁU BN: Cho phép xuất Hồng cầu ${bagNorm} — Yêu cầu nhân viên tích xác nhận khẩn cấp!`,
        };
      }
      return {
        mucDo: "CHAN_CUNG_NGUY_HIEM",
        thongDiep: `❌ NGUY HIỂM: Bệnh nhân chưa xác định nhóm máu KHÔNG THỂ nhận túi Hồng cầu ${bagNorm} (Chỉ cho phép O- hoặc O+)!`,
      };
    }
    if (nhomQuyTac === "HUYET_TUONG") {
      if (bagNorm === "AB+" || bagNorm === "AB-") {
        return {
          mucDo: "CANH_BAO_XAC_NHAN",
          thongDiep: `⚠️ CẤP CỨU CHƯA XÁC ĐỊNH NHÓM MÁU BN: Cho phép xuất Huyết tương ${bagNorm} — Yêu cầu nhân viên tích xác nhận khẩn cấp!`,
        };
      }
      return {
        mucDo: "CHAN_CUNG_NGUY_HIEM",
        thongDiep: `❌ NGUY HIỂM: Bệnh nhân chưa xác định nhóm máu KHÔNG THỂ nhận túi Huyết tương ${bagNorm} (Chỉ cho phép AB+ hoặc AB-)!`,
      };
    }
    return {
      mucDo: "CANH_BAO_XAC_NHAN",
      thongDiep: `⚠️ Cấp phát Tiểu cầu (${cpChuan} ${bagNorm}) cho BN chưa xác định nhóm máu — Yêu cầu xác nhận lâm sàng!`,
    };
  }

  const tui = tachAboRh(bagNorm);
  const bn = tachAboRh(patRaw);
  if (!tui || !bn) {
    return {
      mucDo: "CHAN_CUNG_NGUY_HIEM",
      thongDiep: "Vui lòng chọn đầy đủ nhóm ABO và yếu tố Rh của bệnh nhân.",
    };
  }

  if (nhomQuyTac === "HONG_CAU") {
    const aboOk = tui.abo === "O" || bn.abo === "AB" || tui.abo === bn.abo;
    const rhOk = tui.rh === "-" || bn.rh === "+";
    if (!aboOk || !rhOk) {
      return {
        mucDo: "CHAN_CUNG_NGUY_HIEM",
        thongDiep: `❌ NGUY HIỂM: Bệnh nhân nhóm ${bn.abo}${bn.rh} KHÔNG THỂ nhận túi máu ${bagNorm}!`,
      };
    }
    if (tui.abo !== bn.abo || tui.rh !== bn.rh) {
      return {
        mucDo: "AN_TOAN",
        thongDiep: `✅ Tương thích Hồng cầu (khác nhóm hợp lệ): Túi ${bagNorm} ➔ BN ${bn.abo}${bn.rh}.`,
      };
    }
    return {
      mucDo: "AN_TOAN",
      thongDiep: `✅ Hòa hợp đồng nhóm hoàn toàn: Túi ${bagNorm} ➔ BN ${bn.abo}${bn.rh}.`,
    };
  }

  if (nhomQuyTac === "HUYET_TUONG") {
    const aboOk = tui.abo === "AB" || bn.abo === "O" || tui.abo === bn.abo;
    if (!aboOk) {
      return {
        mucDo: "CHAN_CUNG_NGUY_HIEM",
        thongDiep: `❌ NGUY HIỂM: Bệnh nhân nhóm ${bn.abo}${bn.rh} KHÔNG THỂ nhận túi Huyết tương ${bagNorm}!`,
      };
    }
    return {
      mucDo: "AN_TOAN",
      thongDiep: `✅ Tương thích Huyết tương (quy tắc ngược ABO): Túi ${bagNorm} ➔ BN ${bn.abo}${bn.rh}.`,
    };
  }

  if (tui.abo === bn.abo && (tui.rh === "-" || bn.rh === "+")) {
    return {
      mucDo: "AN_TOAN",
      thongDiep: `✅ Hòa hợp Tiểu cầu (${cpChuan}): Túi ${bagNorm} ➔ BN ${bn.abo}${bn.rh}.`,
    };
  }
  return {
    mucDo: "CANH_BAO_XAC_NHAN",
    thongDiep: `⚠️ Tiểu cầu (${cpChuan}) khác nhóm (${bagNorm} ➔ BN ${bn.abo}${bn.rh}). Kiểm tra chỉ định bác sĩ và tích xác nhận trước khi xuất!`,
  };
}

/**
 * C-TIME-1: Kiểm tra Hạn sử dụng tuyệt đối theo ngày GMT+7 từ đồng hồ máy chủ Google
 * (triệt tiêu sai số 7 giờ UTC và lệch ngày cục bộ Windows/iPhone)
 */
export function kiemTraHanSuDung(
  hanSuDungIso: string,
  ngayThamChieuIso?: string
): {
  trangThai: "HET_HAN" | "SAP_HET_HAN" | "CON_HAN" | "KHONG_RO";
  soNgayConLai: number;
} {
  const hsd = chuyenNgaySangIso(hanSuDungIso);
  const expM = hsd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!expM) {
    return { trangThai: "KHONG_RO", soNgayConLai: 999 };
  }

  let refIso = ngayThamChieuIso ? chuyenNgaySangIso(ngayThamChieuIso) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(refIso)) {
    const p = layThanhPhanGioVN(layGioTinCay());
    refIso = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
  }
  const refM = refIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!refM) {
    return { trangThai: "KHONG_RO", soNgayConLai: 999 };
  }

  const expUtc = Date.UTC(
    Number(expM[1]),
    Number(expM[2]) - 1,
    Number(expM[3])
  );
  const refUtc = Date.UTC(
    Number(refM[1]),
    Number(refM[2]) - 1,
    Number(refM[3])
  );
  const diffDays = Math.round((expUtc - refUtc) / (24 * 3600 * 1000));

  if (diffDays < 0) return { trangThai: "HET_HAN", soNgayConLai: diffDays };
  if (diffDays <= 5)
    return { trangThai: "SAP_HET_HAN", soNgayConLai: diffDays };
  return { trangThai: "CON_HAN", soNgayConLai: diffDays };
}
