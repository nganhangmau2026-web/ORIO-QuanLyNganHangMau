/**
 * ============================================================================
 *  PHÂN HỆ 1: KHO MÁU & NHẬP KHO SIÊU TỐC (V4.3.4-LTS — CHẾ PHẨM ĐỘNG 100%)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (Ma Trận Tồn Kho & Bộ Lọc Chế Phẩm Động Theo Tab 7.2):
 *    + Dùng chung taoHauToChePham & xacDinhNhomChePham từ NghiepVuAnToanMau.ts
 *    + Khối 3 (Tiểu Cầu) tự gom và sinh hàng động cho MỌI mã thuộc nhóm TIEU_CAU
 *      trong CAU_HINH_CHE_PHAM hoặc đang tồn tủ (KTCPOOL, KTCKIT, KTCM, mã mới...)
 *    + Bộ lọc TIEU_CAU_ALL lọc theo nhóm TIEU_CAU; dropdown chế phẩm tự gộp đủ
 *      mã đang hoạt động & mã đang có trong kho; chePhamKhac tô màu theo Pastel động
 *  - Bảo toàn V4.2.7 (Phương án 1 hậu tố khác chế phẩm + Tách rõ 3 nguyên nhân trùng):
 *    1. Tự gắn hậu tố -HT/-PL/-KIT/-KHC (đối xứng 100% với 04_Blood_Clinical.gs
 *       V4.2.7) khi nhập túi trùng mã hiến nhưng KHÁC loại chế phẩm (VD: đã có
 *       KHC CD26-064157 -> túi HTTĐL tự nhận CD26-064157-HT, giữ nguyên QR gốc);
 *       trùng CÙNG chế phẩm vẫn chặn cứng 100%
 *    2. Tách rõ 3 thông báo lỗi trùng: Đã có trong Kho Máu (kèm chế phẩm & trạng
 *       thái) / Đã có trong Khay Nhập Lô tạm / Đang chờ đồng bộ trong Outbox
 *    3. Chống tự quét kép trên iPhone ở chế độ Quét Lẻ (cheDoLienTuc chỉ bật ở
 *       Nhập Lô + khóa maDangGuiRef chống gửi đúp khi đang chờ GAS), giữ nguyên
 *       tốc độ quét Camera hiện tại
 *  - Bảo toàn: V4.2.6 âm thanh & rung kép, hiệu ứng chớp khung + banner nổi,
 *    badge Bù mượn/Bù đổi, Dashboard tách Top 3 Ngoại Viện & Trả bù, A-04 & D-04
 * ============================================================================
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BarChart3,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  Droplets,
  Edit3,
  Layers,
  PackageCheck,
  PackagePlus,
  Plus,
  ScanBarcode,
  Search,
  Send,
  Sparkles,
  Sun,
  Trash2,
  TrendingDown,
  Trophy,
  X,
} from "lucide-react";
import {
  DANH_SACH_NHOM_MAU,
  KHOA_LUU_TRU,
  layStylePastelChePham,
  layStylePastelTrangThai,
} from "../cauHinh/HangSoHeThong";
import type { CauHinhNguon, TuiMau } from "../cauHinh/KieuDuLieu";
import { moKhoaAmThanhYKhoa, phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import {
  chuanHoaChuoiVN,
  congNgayIso,
  dinhDangNgayVN,
  layNgayLamViecTuChuoiThoiGianVN,
  layThanhPhanGioVN,
  pad2,
} from "../dichVu/KetNoiApi";
import {
  bocTachMaVachTuiMau,
  chuanHoaLoaiChePham,
  goiYNguonTheoTienTo,
  kiemTraHanSuDung,
  tachAboRh,
  taoHauToChePham,
  trichXuatTienTo,
  xacDinhNhomChePham,
  type KetQuaBocTachMaVach,
} from "../dichVu/NghiepVuAnToanMau";
import {
  laTrangThaiDaRoiKho,
  laTrangThaiPhatThucTe,
  lamSachGhiChuHienThi,
  parseVnDateTimeToMs,
  phanLoaiNguonNhapTui,
  phanLoaiXuatKhoTui,
} from "../dichVu/TinhToanBaoCao";
import {
  BieuDoDonutPastel,
  BieuDoDuongXuHuong14Ngay,
} from "../thanhPhanDungChung/BieuDoDashboard";
import {
  MayQuetMaVach,
  type ThongBaoPhanHoiCamera,
} from "../thanhPhanDungChung/MayQuetMaVach";

const MAX_BAGS_PER_BATCH_CHUNK = 150;
const MAX_CARDS_PER_COLUMN = 80;

interface KhoaNguonLuuTru {
  maNguon: string;
  tienToDangKhoa: string;
}

interface YeuCauXacNhanDoiNguon {
  tienToCu: string;
  tienToMoi: string;
  duLieuQuetChoLuu: KetQuaBocTachMaVach;
  maNguonDeXuat: string;
  choKhayLo: boolean;
}

interface KetQuaPhanDinhMaTui {
  ok: boolean;
  maCuoiCung: string;
  daGanHauToTu: string;
  chePhamTrungCu: string;
  tieuDeLoi: string;
  chiTietLoi: string;
}

interface ThongTinDoiMaTuServer {
  from?: string;
  to?: string;
  loaiChePham?: string;
  existingProduct?: string;
}

type CotNhomMaTran = "O+" | "B+" | "A+" | "AB+" | "Rh-";
type NhomCot4 = "O" | "B" | "A" | "AB";
type CheDoNhapKho = "QUET" | "NHAP_LO" | "THU_CONG";
type LocTrangThaiKho =
  | "TAT_CA"
  | "CAN_DATE_5"
  | "CAN_DATE_10"
  | "DOI_TRA"
  | "HET_DATE"
  | "DA_XUAT";
type PresetDashboardKho =
  | "HOM_NAY"
  | "TUAN_NAY"
  | "THANG_NAY"
  | "QUY_NAY"
  | "SAU_THANG"
  | "TUY_CHINH";
type CapCanhBaoHSD = "HET_HAN" | "CAN_5_NGAY" | "CAN_10_NGAY" | "AN_TOAN";

const CAC_COT_NHOM_MATRAN: readonly CotNhomMaTran[] = [
  "O+",
  "B+",
  "A+",
  "AB+",
  "Rh-",
];

const CAU_HINH_4_COT_NHOM: ReadonlyArray<{
  nhom: NhomCot4;
  tieuDe: string;
  headerGrad: string;
  colBg: string;
  colBorder: string;
  badgeCls: string;
}> = [
  {
    nhom: "O",
    tieuDe: "NHÓM O",
    headerGrad: "from-rose-500 to-pink-500 text-white",
    colBg: "bg-rose-50/45",
    colBorder: "border-rose-200",
    badgeCls: "bg-rose-600 text-white",
  },
  {
    nhom: "B",
    tieuDe: "NHÓM B",
    headerGrad: "from-emerald-500 to-teal-500 text-white",
    colBg: "bg-emerald-50/45",
    colBorder: "border-emerald-200",
    badgeCls: "bg-emerald-600 text-white",
  },
  {
    nhom: "A",
    tieuDe: "NHÓM A",
    headerGrad: "from-amber-500 to-orange-500 text-white",
    colBg: "bg-amber-50/45",
    colBorder: "border-amber-200",
    badgeCls: "bg-amber-500 text-white",
  },
  {
    nhom: "AB",
    tieuDe: "NHÓM AB",
    headerGrad: "from-violet-500 to-fuchsia-500 text-white",
    colBg: "bg-violet-50/45",
    colBorder: "border-violet-200",
    badgeCls: "bg-violet-600 text-white",
  },
];

const NGUONG_AN_TOAN_KHC: Record<"O+" | "B+" | "A+" | "AB+", number> = {
  "O+": 15,
  "B+": 10,
  "A+": 8,
  "AB+": 3,
};

function phanCapCanhBaoHanSuDung(hanSuDung: string): {
  cap: CapCanhBaoHSD;
  uuTien: number;
  soNgayConLai: number;
} {
  const clean = (hanSuDung || "").trim();
  if (!clean) {
    return { cap: "AN_TOAN", uuTien: 3, soNgayConLai: 9999 };
  }
  const hsd = kiemTraHanSuDung(clean);
  const soNgay = Number.isFinite(hsd.soNgayConLai) ? hsd.soNgayConLai : 9999;
  if (hsd.trangThai === "HET_HAN" || soNgay < 0) {
    return { cap: "HET_HAN", uuTien: 0, soNgayConLai: soNgay };
  }
  if (soNgay <= 5) {
    return { cap: "CAN_5_NGAY", uuTien: 1, soNgayConLai: soNgay };
  }
  if (soNgay <= 10) {
    return { cap: "CAN_10_NGAY", uuTien: 2, soNgayConLai: soNgay };
  }
  return { cap: "AN_TOAN", uuTien: 3, soNgayConLai: soNgay };
}

function taoHangNhomRong(): Record<CotNhomMaTran, number> {
  return { "O+": 0, "B+": 0, "A+": 0, "AB+": 0, "Rh-": 0 };
}

function anhXaCotMaTran(nhomMau: string): CotNhomMaTran | null {
  const bg = nhomMau.trim().toUpperCase();
  if (bg.endsWith("-")) return "Rh-";
  if (bg === "O+" || bg === "B+" || bg === "A+" || bg === "AB+") return bg;
  return null;
}

function layNhomAboChinh(nhomMau: string): NhomCot4 {
  const bg = nhomMau.trim().toUpperCase();
  if (bg.startsWith("AB")) return "AB";
  if (bg.startsWith("A")) return "A";
  if (bg.startsWith("B")) return "B";
  return "O";
}

function sheetDateTimeToLocalInput(raw: string): string {
  const clean = (raw || "").trim();
  const m = clean.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
  if (m) return `${m[1]}T${m[2]}`;
  return "";
}

function localInputToSheetDateTime(localVal: string): string {
  const clean = (localVal || "").trim();
  const m = clean.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return "";
  return `${m[1]} ${m[2]}:${m[3]}:${m[4] || "00"}`;
}

export function KhoMauVaNhapKho() {
  const {
    khoMau,
    nguonConfig,
    chePhamConfig,
    ngayLamViec,
    minuteNowMs,
    adminClockOffsetMs,
    isAdmin,
    isSandboxMode,
    isMobileUserRestricted,
    khayNhapLo,
    themMucKhayNhapLo,
    xoaMucKhayNhapLo,
    xoaSachKhayNhapLo,
    adminClockOverrideActive,
    khoDangDongBangBanGiao,
    handoverState,
    maTuiDangChoOutbox,
    dinhDangNgayGioHieuLucVN,
    goiApiCoToken,
    taiThemLichSuTheoKhoangNgay,
    thongBao,
    chuyenSangCapPhatTui,
  } = useBoNhoUngDung();

  const effectiveMinuteNowMs =
    adminClockOffsetMs !== null
      ? minuteNowMs + adminClockOffsetMs
      : minuteNowMs;

  const danhSachNguonHoatDong = useMemo(
    () => nguonConfig.filter((n) => n.trangThai === "ACTIVE"),
    [nguonConfig]
  );

  const danhSachChePhamHoatDong = useMemo(
    () => chePhamConfig.filter((c) => c.trangThai === "ACTIVE"),
    [chePhamConfig]
  );

  const [khoaNguon, setKhoaNguon] = useState<KhoaNguonLuuTru>(() => {
    try {
      const raw = window.localStorage.getItem(KHOA_LUU_TRU.LAST_SOURCE_LOCK);
      if (raw) {
        const parsed = JSON.parse(raw) as KhoaNguonLuuTru;
        if (parsed && parsed.maNguon) return parsed;
      }
    } catch {
      // ignore
    }
    return {
      maNguon: danhSachNguonHoatDong[0]?.maNguon || "BVCT",
      tienToDangKhoa: "",
    };
  });

  useEffect(() => {
    if (
      danhSachNguonHoatDong.length > 0 &&
      !danhSachNguonHoatDong.some((n) => n.maNguon === khoaNguon.maNguon)
    ) {
      setKhoaNguon((prev) => ({
        ...prev,
        maNguon: danhSachNguonHoatDong[0].maNguon,
      }));
    }
  }, [danhSachNguonHoatDong, khoaNguon.maNguon]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        KHOA_LUU_TRU.LAST_SOURCE_LOCK,
        JSON.stringify(khoaNguon)
      );
    } catch {
      // ignore
    }
  }, [khoaNguon]);

  const nguonDangChon = useMemo<CauHinhNguon>(
    () =>
      danhSachNguonHoatDong.find((n) => n.maNguon === khoaNguon.maNguon) ||
      danhSachNguonHoatDong[0] || {
        maNguon: "BVCT",
        tenDonVi: "BV Huyết Học - Truyền Máu Cần Thơ",
        nhomBaoCao: "TM-HN-CD",
        tienToGoiY: "CD,BV,CT",
        trangThai: "ACTIVE",
      },
    [danhSachNguonHoatDong, khoaNguon.maNguon]
  );

  const [cheDoNhap, setCheDoNhap] = useState<CheDoNhapKho>("QUET");
  const [chuoiQuet, setChuoiQuet] = useState<string>("");
  const [moCamera, setMoCamera] = useState<boolean>(false);
  const [dangLuu, setDangLuu] = useState<boolean>(false);
  const [yeuCauDoiNguon, setYeuCauDoiNguon] =
    useState<YeuCauXacNhanDoiNguon | null>(null);
  const [maNguonChonTrongModal, setMaNguonChonTrongModal] =
    useState<string>("");

  // Hiệu ứng chớp màu + thẻ phản hồi trực quan khi quét lẻ / quét lô (đồng bộ với MayQuetMaVach)
  const [phanHoiQuet, setPhanHoiQuet] = useState<ThongBaoPhanHoiCamera | null>(
    null
  );
  const [chopKhayQuet, setChopKhayQuet] = useState<
    "THANH_CONG" | "CANH_BAO" | "LOI" | null
  >(null);
  const chopKhayTimerRef = useRef<number | null>(null);
  const phanHoiTimerRef = useRef<number | null>(null);
  // Khóa chống gửi đúp cùng 1 mã khi đang chờ phản hồi Google Apps Script
  const maDangGuiRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (chopKhayTimerRef.current !== null) {
        window.clearTimeout(chopKhayTimerRef.current);
      }
      if (phanHoiTimerRef.current !== null) {
        window.clearTimeout(phanHoiTimerRef.current);
      }
    };
  }, []);

  const baoPhanHoiQuet = (
    loai: "THANH_CONG" | "CANH_BAO" | "LOI",
    tieuDe: string,
    chiTiet?: string
  ): void => {
    setPhanHoiQuet({ loai, tieuDe, chiTiet, at: Date.now() });
    setChopKhayQuet(loai);

    if (chopKhayTimerRef.current !== null) {
      window.clearTimeout(chopKhayTimerRef.current);
    }
    chopKhayTimerRef.current = window.setTimeout(() => {
      chopKhayTimerRef.current = null;
      setChopKhayQuet(null);
    }, 700);

    if (phanHoiTimerRef.current !== null) {
      window.clearTimeout(phanHoiTimerRef.current);
    }
    phanHoiTimerRef.current = window.setTimeout(() => {
      phanHoiTimerRef.current = null;
      setPhanHoiQuet(null);
    }, 3400);
  };

  const [formThuCong, setFormThuCong] = useState({
    maTuiMau: "",
    loaiChePham: "KHC",
    theTich: "350",
    nhomMau: "O+",
    ngayDieuChe: "",
    hanSuDung: "",
    ghiChu: "",
  });

  const [tuKhoa, setTuKhoa] = useState<string>("");
  const [locTrangThai, setLocTrangThai] = useState<LocTrangThaiKho>("TAT_CA");
  const [locChePham, setLocChePham] = useState<string>("ALL");
  const [locTheTich, setLocTheTich] = useState<string>("ALL");
  const [locNhomMau, setLocNhomMau] = useState<string>("ALL");

  const [tuiDangSua, setTuiDangSua] = useState<TuiMau | null>(null);
  const [formSua, setFormSua] = useState({
    donViCungCap: "",
    nhomNguonBaoCao: "TM-HN-CD",
    loaiChePham: "KHC",
    theTich: "350",
    nhomMau: "O+",
    ngayDieuChe: "",
    hanSuDung: "",
    trangThai: "Tồn Kho",
    thoiGianNhapLocal: "",
    thoiGianXuatLocal: "",
    lyDoDieuChinhGio: "",
    ghiChu: "",
  });
  const [dangCapNhatSua, setDangCapNhatSua] = useState<boolean>(false);

  const [presetDash, setPresetDash] = useState<PresetDashboardKho>("HOM_NAY");
  const [dashTuNgayGio, setDashTuNgayGio] = useState<string>(
    () => `${ngayLamViec}T07:00`
  );
  const [dashDenNgayGio, setDashDenNgayGio] = useState<string>(
    () => `${congNgayIso(ngayLamViec, 1)}T07:00`
  );
  const [dangTaiLichSuXa, setDangTaiLichSuXa] = useState<boolean>(false);

  useEffect(() => {
    if (presetDash === "TUY_CHINH") return;
    const denMoi = `${congNgayIso(ngayLamViec, 1)}T07:00`;
    setDashDenNgayGio(denMoi);

    if (presetDash === "HOM_NAY") {
      setDashTuNgayGio(`${ngayLamViec}T07:00`);
      return;
    }
    if (presetDash === "TUAN_NAY") {
      setDashTuNgayGio(`${congNgayIso(ngayLamViec, -6)}T07:00`);
      return;
    }

    const p = layThanhPhanGioVN(new Date(effectiveMinuteNowMs));
    if (presetDash === "THANG_NAY") {
      setDashTuNgayGio(`${p.year}-${pad2(p.month)}-01T07:00`);
      return;
    }
    if (presetDash === "QUY_NAY") {
      const thangDauQuy = Math.floor((p.month - 1) / 3) * 3 + 1;
      setDashTuNgayGio(`${p.year}-${pad2(thangDauQuy)}-01T07:00`);
      return;
    }
    let namBatDau = p.year;
    let thangBatDau = p.month - 5;
    if (thangBatDau <= 0) {
      thangBatDau += 12;
      namBatDau -= 1;
    }
    setDashTuNgayGio(`${namBatDau}-${pad2(thangBatDau)}-01T07:00`);
  }, [ngayLamViec, presetDash, effectiveMinuteNowMs]);

  const apDungPresetDash = (
    loai: Exclude<PresetDashboardKho, "TUY_CHINH">
  ): void => {
    setPresetDash(loai);
    const denMoi = `${congNgayIso(ngayLamViec, 1)}T07:00`;
    setDashDenNgayGio(denMoi);

    if (loai === "HOM_NAY") {
      setDashTuNgayGio(`${ngayLamViec}T07:00`);
      return;
    }
    if (loai === "TUAN_NAY") {
      setDashTuNgayGio(`${congNgayIso(ngayLamViec, -6)}T07:00`);
      return;
    }

    const p = layThanhPhanGioVN(new Date(effectiveMinuteNowMs));
    if (loai === "THANG_NAY") {
      setDashTuNgayGio(`${p.year}-${pad2(p.month)}-01T07:00`);
      return;
    }
    if (loai === "QUY_NAY") {
      const thangDauQuy = Math.floor((p.month - 1) / 3) * 3 + 1;
      setDashTuNgayGio(`${p.year}-${pad2(thangDauQuy)}-01T07:00`);
      return;
    }
    let namBatDau = p.year;
    let thangBatDau = p.month - 5;
    if (thangBatDau <= 0) {
      thangBatDau += 12;
      namBatDau -= 1;
    }
    setDashTuNgayGio(`${namBatDau}-${pad2(thangBatDau)}-01T07:00`);
  };

  const handleTaiThemLichSuSheet = async (): Promise<void> => {
    const fDate = dashTuNgayGio.slice(0, 10);
    const tDate = dashDenNgayGio.slice(0, 10);
    if (!fDate || !tDate) return;
    setDangTaiLichSuXa(true);
    const count = await taiThemLichSuTheoKhoangNgay(fDate, tDate);
    setDangTaiLichSuXa(false);
    thongBao(
      `Đã đồng bộ bổ sung ${count} dòng lịch sử trong khoảng ${dinhDangNgayVN(
        fDate
      )} ➔ ${dinhDangNgayVN(tDate)}!`,
      "success"
    );
  };

  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const danhSachSectionRef = useRef<HTMLDivElement | null>(null);

  // V4.2.7 Phương án 1: Lưu bản đồ mã -> { chế phẩm, trạng thái } để phân định trùng cùng / khác chế phẩm
  const mapMaChePhamKho = useMemo(() => {
    const map = new Map<string, { loaiChePham: string; trangThai: string }>();
    for (const t of khoMau) {
      const code = t.maTuiMau.trim().toUpperCase();
      if (!code) continue;
      map.set(code, {
        loaiChePham: chuanHoaLoaiChePham(t.loaiChePham).toUpperCase(),
        trangThai: t.trangThai || "Tồn Kho",
      });
    }
    return map;
  }, [khoMau]);

  const mapMaChePhamKhay = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of khayNhapLo) {
      const code = m.maTuiMau.trim().toUpperCase();
      if (!code) continue;
      map.set(code, chuanHoaLoaiChePham(m.loaiChePham).toUpperCase());
    }
    return map;
  }, [khayNhapLo]);

  /**
   * Phương án 1 (đối xứng 100% với resolveBagCodeForDifferentProduct_ trên GAS):
   * - Chưa tồn tại -> giữ nguyên mã gốc
   * - Trùng CÙNG chế phẩm -> chặn cứng & báo đích danh nguồn trùng (Kho / Khay lô / Outbox)
   * - Trùng KHÁC chế phẩm -> tự gắn hậu tố -HT/-PL/-KIT/-KHC (và kiểm tra trùng cho mã hậu tố)
   */
  const kiemTraVaPhanDinhMaTui = (
    maInput: string,
    loaiChePham: string
  ): KetQuaPhanDinhMaTui => {
    const maUpper = maInput.trim().toUpperCase();
    const cpChuan = chuanHoaLoaiChePham(loaiChePham);
    const cpUpper = cpChuan.toUpperCase();

    const exKho = mapMaChePhamKho.get(maUpper);
    const exKhay = mapMaChePhamKhay.get(maUpper);
    const trongOutbox = maTuiDangChoOutbox.has(maUpper);

    if (!exKho && !exKhay && !trongOutbox) {
      return {
        ok: true,
        maCuoiCung: maUpper,
        daGanHauToTu: "",
        chePhamTrungCu: "",
        tieuDeLoi: "",
        chiTietLoi: "",
      };
    }

    if (!exKho && !exKhay && trongOutbox) {
      return {
        ok: false,
        maCuoiCung: maUpper,
        daGanHauToTu: "",
        chePhamTrungCu: "",
        tieuDeLoi: `Đang chờ Outbox: ${maUpper}`,
        chiTietLoi:
          "Mã này đang nằm trong Hàng đợi Offline (Outbox) chờ gửi lên máy chủ — hãy đẩy Outbox xong trước khi quét lại!",
      };
    }

    if (exKho && (!cpUpper || exKho.loaiChePham === cpUpper)) {
      return {
        ok: false,
        maCuoiCung: maUpper,
        daGanHauToTu: "",
        chePhamTrungCu: exKho.loaiChePham,
        tieuDeLoi: `Trùng trong Kho: ${maUpper}`,
        chiTietLoi: `Đã có trong Kho Máu (${exKho.loaiChePham} • Trạng thái: ${exKho.trangThai})`,
      };
    }

    if (exKhay && (!cpUpper || exKhay === cpUpper)) {
      return {
        ok: false,
        maCuoiCung: maUpper,
        daGanHauToTu: "",
        chePhamTrungCu: exKhay,
        tieuDeLoi: `Đã có trong Khay lô: ${maUpper}`,
        chiTietLoi: `Túi ${exKhay} này đã nằm sẵn trong Khay Nhập Lô tạm!`,
      };
    }

    // Trùng mã hiến nhưng KHÁC loại chế phẩm -> gắn hậu tố -HT/-PL/-KIT/-KHC
    const chePhamCu = exKho ? exKho.loaiChePham : exKhay || "";
    const suffix = taoHauToChePham(cpUpper);
    const maHauTo = maUpper.endsWith(suffix) ? maUpper : `${maUpper}${suffix}`;

    const exHauToKho = mapMaChePhamKho.get(maHauTo);
    if (exHauToKho) {
      return {
        ok: false,
        maCuoiCung: maHauTo,
        daGanHauToTu: maUpper,
        chePhamTrungCu: exHauToKho.loaiChePham,
        tieuDeLoi: `Trùng trong Kho: ${maHauTo}`,
        chiTietLoi: `Đã có trong Kho Máu (${exHauToKho.loaiChePham} • Trạng thái: ${exHauToKho.trangThai})`,
      };
    }

    const exHauToKhay = mapMaChePhamKhay.get(maHauTo);
    if (exHauToKhay) {
      return {
        ok: false,
        maCuoiCung: maHauTo,
        daGanHauToTu: maUpper,
        chePhamTrungCu: exHauToKhay,
        tieuDeLoi: `Đã có trong Khay lô: ${maHauTo}`,
        chiTietLoi: `Túi ${exHauToKhay} (${maHauTo}) đã nằm sẵn trong Khay Nhập Lô tạm!`,
      };
    }

    if (maTuiDangChoOutbox.has(maHauTo)) {
      return {
        ok: false,
        maCuoiCung: maHauTo,
        daGanHauToTu: maUpper,
        chePhamTrungCu: "",
        tieuDeLoi: `Đang chờ Outbox: ${maHauTo}`,
        chiTietLoi:
          "Mã này đang nằm trong Hàng đợi Offline (Outbox) chờ đồng bộ!",
      };
    }

    return {
      ok: true,
      maCuoiCung: maHauTo,
      daGanHauToTu: maUpper,
      chePhamTrungCu: chePhamCu,
      tieuDeLoi: "",
      chiTietLoi: "",
    };
  };

  const danhSachTonKho = useMemo(
    () =>
      khoMau.filter(
        (t) => t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả"
      ),
    [khoMau]
  );

  // ==================== BỘ MÁY PHÂN TÍCH TỒN KHO + 2 MỨC CẬN DATE + DỰ BÁO NGÀY ĐỦ DÙNG ====================
  const maTranChePham = useMemo(() => {
    const khc = {
      tong: 0,
      vol350: taoHangNhomRong(),
      vol250: taoHangNhomRong(),
      vol450: taoHangNhomRong(),
      tongTheoNhom: taoHangNhomRong(),
      sapHetHan: 0,
    };
    const httdl = {
      tong: 0,
      vol150: taoHangNhomRong(),
      vol200: taoHangNhomRong(),
      tongTheoNhom: taoHangNhomRong(),
      sapHetHan: 0,
    };
    interface MucTieuCauMaTran {
      maChePham: string;
      tong: number;
      theoNhom: Record<CotNhomMaTran, number>;
      sapHetHan: number;
    }

    const tieuCauMap = new Map<string, MucTieuCauMaTran>();
    const ensureTieuCauRow = (maCp: string): MucTieuCauMaTran => {
      const chuan = chuanHoaLoaiChePham(maCp);
      const key = chuan.toUpperCase();
      let row = tieuCauMap.get(key);
      if (!row) {
        row = {
          maChePham: chuan,
          tong: 0,
          theoNhom: taoHangNhomRong(),
          sapHetHan: 0,
        };
        tieuCauMap.set(key, row);
      }
      return row;
    };

    for (const cfg of chePhamConfig) {
      if (
        cfg.trangThai === "ACTIVE" &&
        xacDinhNhomChePham(cfg.maChePham, chePhamConfig) === "TIEU_CAU"
      ) {
        ensureTieuCauRow(cfg.maChePham);
      }
    }
    if (tieuCauMap.size === 0) {
      ensureTieuCauRow("KTCPOOL");
      ensureTieuCauRow("KTCKIT");
    }

    const chePhamKhac = new Map<string, number>();

    let soHetHan = 0;
    let soCanDate5 = 0;
    let soCanDate10 = 0;
    let soDoiTra = 0;

    for (const t of danhSachTonKho) {
      const cp = chuanHoaLoaiChePham(t.loaiChePham);
      const col = anhXaCotMaTran(t.nhomMau);
      const vol = String(t.theTich || "").replace(/[^\d]/g, "");
      const capHsd = phanCapCanhBaoHanSuDung(t.hanSuDung);
      const laCanDate =
        capHsd.cap === "CAN_5_NGAY" || capHsd.cap === "CAN_10_NGAY";

      if (t.trangThai === "Đổi Trả") soDoiTra += 1;
      if (capHsd.cap === "HET_HAN") soHetHan += 1;
      else if (capHsd.cap === "CAN_5_NGAY") soCanDate5 += 1;
      else if (capHsd.cap === "CAN_10_NGAY") soCanDate10 += 1;

      if (cp === "KHC") {
        khc.tong += 1;
        if (laCanDate) khc.sapHetHan += 1;
        if (col) {
          khc.tongTheoNhom[col] += 1;
          if (vol === "250") khc.vol250[col] += 1;
          else if (vol === "450") khc.vol450[col] += 1;
          else khc.vol350[col] += 1;
        }
      } else if (cp === "HTTĐL") {
        httdl.tong += 1;
        if (laCanDate) httdl.sapHetHan += 1;
        if (col) {
          httdl.tongTheoNhom[col] += 1;
          if (vol === "200") httdl.vol200[col] += 1;
          else httdl.vol150[col] += 1;
        }
      } else if (xacDinhNhomChePham(cp, chePhamConfig) === "TIEU_CAU") {
        const rowTc = ensureTieuCauRow(cp);
        rowTc.tong += 1;
        if (laCanDate) rowTc.sapHetHan += 1;
        if (col) rowTc.theoNhom[col] += 1;
      } else {
        chePhamKhac.set(cp, (chePhamKhac.get(cp) || 0) + 1);
      }
    }

    const danhSachTieuCau = Array.from(tieuCauMap.values());
    const tongTieuCau = danhSachTieuCau.reduce((s, r) => s + r.tong, 0);

    // Dự báo nhu cầu 14 ngày chỉ tính túi Đã Xuất thực tế (không trộn Mượn/Đổi trả BM.04)
    const moc14Ngay = congNgayIso(ngayLamViec, -13);
    const phat14KhcNhom: Record<"O+" | "B+" | "A+" | "AB+", number> = {
      "O+": 0,
      "B+": 0,
      "A+": 0,
      "AB+": 0,
    };
    let phat14KhcTong = 0;
    let phat14HttTong = 0;

    for (const t of khoMau) {
      if (!laTrangThaiPhatThucTe(t.trangThai) || !t.thoiGianXuat) continue;
      const dXuat = layNgayLamViecTuChuoiThoiGianVN(t.thoiGianXuat);
      if (!dXuat || dXuat < moc14Ngay || dXuat > ngayLamViec) continue;
      const cp = chuanHoaLoaiChePham(t.loaiChePham);
      if (cp === "KHC") {
        phat14KhcTong += 1;
        const bg = t.nhomMau.trim().toUpperCase();
        if (bg === "O+" || bg === "B+" || bg === "A+" || bg === "AB+") {
          phat14KhcNhom[bg] += 1;
        }
      } else if (cp === "HTTĐL") {
        phat14HttTong += 1;
      }
    }

    const duBaoNgayKhcNhom: Record<
      "O+" | "B+" | "A+" | "AB+",
      { ton: number; tbNgay: number; soNgayDu: number | null }
    > = {
      "O+": {
        ton: khc.tongTheoNhom["O+"],
        tbNgay: phat14KhcNhom["O+"] / 14,
        soNgayDu:
          phat14KhcNhom["O+"] > 0
            ? khc.tongTheoNhom["O+"] / (phat14KhcNhom["O+"] / 14)
            : null,
      },
      "B+": {
        ton: khc.tongTheoNhom["B+"],
        tbNgay: phat14KhcNhom["B+"] / 14,
        soNgayDu:
          phat14KhcNhom["B+"] > 0
            ? khc.tongTheoNhom["B+"] / (phat14KhcNhom["B+"] / 14)
            : null,
      },
      "A+": {
        ton: khc.tongTheoNhom["A+"],
        tbNgay: phat14KhcNhom["A+"] / 14,
        soNgayDu:
          phat14KhcNhom["A+"] > 0
            ? khc.tongTheoNhom["A+"] / (phat14KhcNhom["A+"] / 14)
            : null,
      },
      "AB+": {
        ton: khc.tongTheoNhom["AB+"],
        tbNgay: phat14KhcNhom["AB+"] / 14,
        soNgayDu:
          phat14KhcNhom["AB+"] > 0
            ? khc.tongTheoNhom["AB+"] / (phat14KhcNhom["AB+"] / 14)
            : null,
      },
    };

    const ngayDuKhcTong =
      phat14KhcTong > 0 ? khc.tong / (phat14KhcTong / 14) : null;
    const ngayDuHttTong =
      phat14HttTong > 0 ? httdl.tong / (phat14HttTong / 14) : null;

    const tong350 = CAC_COT_NHOM_MATRAN.reduce((s, c) => s + khc.vol350[c], 0);
    const tong250 = CAC_COT_NHOM_MATRAN.reduce((s, c) => s + khc.vol250[c], 0);
    const tong450 = CAC_COT_NHOM_MATRAN.reduce((s, c) => s + khc.vol450[c], 0);
    const tongHtt150 = CAC_COT_NHOM_MATRAN.reduce(
      (s, c) => s + httdl.vol150[c],
      0
    );
    const tongHtt200 = CAC_COT_NHOM_MATRAN.reduce(
      (s, c) => s + httdl.vol200[c],
      0
    );

    const nhomKhcThap = (["O+", "B+", "A+", "AB+"] as const).filter(
      (n) => khc.tongTheoNhom[n] < NGUONG_AN_TOAN_KHC[n]
    );

    return {
      tongTon: danhSachTonKho.length,
      khc,
      tong350,
      tong250,
      tong450,
      httdl,
      tongHtt150,
      tongHtt200,
      danhSachTieuCau,
      tongTieuCau,
      chePhamKhac: Array.from(chePhamKhac.entries()),
      soHetHan,
      soCanDate5,
      soCanDate10,
      soDoiTra,
      nhomKhcThap,
      duBaoNgayKhcNhom,
      ngayDuKhcTong,
      ngayDuHttTong,
    };
  }, [danhSachTonKho, khoMau, ngayLamViec, chePhamConfig]);

  const locNhanhTuMaTran = (
    chePham: string,
    nhomMau: string,
    theTich = "ALL"
  ): void => {
    const dangTrung =
      locTrangThai === "TAT_CA" &&
      locChePham === chePham &&
      locNhomMau === nhomMau &&
      locTheTich === theTich;

    if (dangTrung) {
      setLocChePham("ALL");
      setLocNhomMau("ALL");
      setLocTheTich("ALL");
      return;
    }

    setLocTrangThai("TAT_CA");
    setLocChePham(chePham);
    setLocNhomMau(nhomMau);
    setLocTheTich(theTich);
    danhSachSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const chonLocTrangThaiVaCuon = (trangThai: LocTrangThaiKho): void => {
    setLocTrangThai(trangThai);
    danhSachSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const { tongTuiLoc, bonCotTheoNhom } = useMemo(() => {
    const q = chuanHoaChuoiVN(tuKhoa).trim().toLowerCase();
    const list = khoMau.filter((t) => {
      const laTrongKho = t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả";
      const capHsd = phanCapCanhBaoHanSuDung(t.hanSuDung);

      if (locTrangThai === "TAT_CA") {
        if (!laTrongKho) return false;
      } else if (locTrangThai === "DA_XUAT") {
        if (t.trangThai !== "Đã Xuất") return false;
      } else if (locTrangThai === "DOI_TRA") {
        if (t.trangThai !== "Đổi Trả") return false;
      } else if (locTrangThai === "CAN_DATE_5") {
        if (!laTrongKho || capHsd.cap !== "CAN_5_NGAY") return false;
      } else if (locTrangThai === "CAN_DATE_10") {
        if (!laTrongKho || capHsd.cap !== "CAN_10_NGAY") return false;
      } else if (locTrangThai === "HET_DATE") {
        const laHet =
          t.trangThai === "Hết Hạn" || (laTrongKho && capHsd.cap === "HET_HAN");
        if (!laHet) return false;
      }

      if (locChePham !== "ALL") {
        const cpChuan = chuanHoaLoaiChePham(t.loaiChePham);
        if (locChePham === "TIEU_CAU_ALL") {
          if (xacDinhNhomChePham(cpChuan, chePhamConfig) !== "TIEU_CAU") {
            return false;
          }
        } else if (cpChuan.toUpperCase() !== locChePham.toUpperCase()) {
          return false;
        }
      }

      if (locTheTich !== "ALL") {
        const vol = String(t.theTich || "").replace(/[^\d]/g, "");
        if (vol !== locTheTich) return false;
      }

      if (locNhomMau !== "ALL") {
        if (locNhomMau === "Rh-") {
          if (!t.nhomMau.endsWith("-")) return false;
        } else if (t.nhomMau.toUpperCase() !== locNhomMau) {
          return false;
        }
      }

      if (q) {
        const hay = chuanHoaChuoiVN(
          [
            t.maTuiMau,
            t.nhomMau,
            t.loaiChePham,
            t.donViCungCap,
            t.hoTenMaBN,
            t.donViNhan,
            t.nguoiNhap,
            t.ghiChu,
          ].join(" ")
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sapXep = [...list].sort((a, b) => {
      if (locTrangThai === "DA_XUAT") {
        return (b.thoiGianXuat || "").localeCompare(a.thoiGianXuat || "");
      }
      const capA = phanCapCanhBaoHanSuDung(a.hanSuDung);
      const capB = phanCapCanhBaoHanSuDung(b.hanSuDung);
      if (capA.uuTien !== capB.uuTien) return capA.uuTien - capB.uuTien;
      if (capA.soNgayConLai !== capB.soNgayConLai) {
        return capA.soNgayConLai - capB.soNgayConLai;
      }
      const hsdDiff = (a.hanSuDung || "9999-99-99").localeCompare(
        b.hanSuDung || "9999-99-99"
      );
      if (hsdDiff !== 0) return hsdDiff;
      return a.maTuiMau.localeCompare(b.maTuiMau);
    });

    const cols: Record<NhomCot4, TuiMau[]> = { O: [], B: [], A: [], AB: [] };
    for (const tui of sapXep) {
      cols[layNhomAboChinh(tui.nhomMau)].push(tui);
    }

    return { tongTuiLoc: sapXep.length, bonCotTheoNhom: cols };
  }, [
    khoMau,
    locTrangThai,
    locChePham,
    locTheTich,
    locNhomMau,
    tuKhoa,
    chePhamConfig,
  ]);

  const danhSachChePhamLoc = useMemo<string[]>(() => {
    const map = new Map<string, string>();
    for (const c of danhSachChePhamHoatDong) {
      const chuan = chuanHoaLoaiChePham(c.maChePham);
      if (chuan) map.set(chuan.toUpperCase(), chuan);
    }
    for (const t of khoMau) {
      const chuan = chuanHoaLoaiChePham(t.loaiChePham);
      if (chuan && !map.has(chuan.toUpperCase())) {
        map.set(chuan.toUpperCase(), chuan);
      }
    }
    return Array.from(map.values());
  }, [danhSachChePhamHoatDong, khoMau]);

  // ==================== DASHBOARD TAB 1 (TÁCH BẠCH NHẬP MỚI / TRẢ BÙ & PHÁT / MƯỢN-ĐỔI) ====================
  const thongKeBieuDoKho = useMemo(() => {
    const startMs = parseVnDateTimeToMs(dashTuNgayGio);
    const endMs = parseVnDateTimeToMs(dashDenNgayGio);
    const hopLe = Number.isFinite(startMs) && Number.isFinite(endMs);
    const dungBienNuaMo = presetDash !== "TUY_CHINH";

    const namTrongKhung = (ms: number): boolean => {
      if (!hopLe || !Number.isFinite(ms)) return false;
      return dungBienNuaMo
        ? ms >= startMs && ms < endMs
        : ms >= startMs && ms <= endMs;
    };

    const dsNhapMoi: TuiMau[] = [];
    const dsRoiKho: TuiMau[] = [];
    let soTraBuMuon = 0;
    let soTraBuDoi = 0;

    for (const t of khoMau) {
      const nhapMs = parseVnDateTimeToMs(t.thoiGianNhap);
      if (namTrongKhung(nhapMs)) {
        const nguonNhap = phanLoaiNguonNhapTui(t);
        if (nguonNhap.loai === "NHAP_MOI") {
          dsNhapMoi.push(t);
        } else if (nguonNhap.loai === "TRA_BU_MUON") {
          soTraBuMuon += 1;
        } else {
          soTraBuDoi += 1;
        }
      }
      if (laTrangThaiDaRoiKho(t.trangThai) && t.thoiGianXuat) {
        const xuatMs = parseVnDateTimeToMs(t.thoiGianXuat);
        if (namTrongKhung(xuatMs)) {
          dsRoiKho.push(t);
        }
      }
    }

    const nhapTheoLoai: Record<string, number> = {};
    for (const t of dsNhapMoi) {
      const cp = chuanHoaLoaiChePham(t.loaiChePham);
      const key = t.theTich ? `${cp} ${t.theTich}mL` : cp;
      nhapTheoLoai[key] = (nhapTheoLoai[key] || 0) + 1;
    }

    const phatTheoLoai: Record<string, number> = {};
    const khoaNoiVienMap: Record<string, number> = {};
    const ngoaiVienNhuongMap: Record<
      string,
      { tong: number; chiTiet: Record<string, number> }
    > = {};
    const muonDoiMap: Record<string, { muon: number; doi: number }> = {};

    let tongPhatThucTe = 0;
    let soBH = 0;
    let soVP = 0;
    let soNoiVien = 0;
    let soNgoaiVien = 0;
    let soChoMuon = 0;
    let soDoiTra = 0;

    for (const t of dsRoiKho) {
      const cp = chuanHoaLoaiChePham(t.loaiChePham);
      const key = t.theTich ? `${cp} ${t.theTich}mL` : cp;
      const phanXuat = phanLoaiXuatKhoTui(t);
      const donVi = t.donViNhan || "Không rõ đơn vị";

      if (laTrangThaiPhatThucTe(t.trangThai)) {
        tongPhatThucTe += 1;
        phatTheoLoai[key] = (phatTheoLoai[key] || 0) + 1;

        if (
          chuanHoaChuoiVN(t.phanPhieu || "")
            .toLowerCase()
            .includes("viện phí")
        ) {
          soVP += 1;
        } else {
          soBH += 1;
        }

        if (phanXuat.loai === "NHUONG_NGOAI_VIEN") {
          soNgoaiVien += 1;
          if (!ngoaiVienNhuongMap[donVi]) {
            ngoaiVienNhuongMap[donVi] = { tong: 0, chiTiet: {} };
          }
          ngoaiVienNhuongMap[donVi].tong += 1;
          ngoaiVienNhuongMap[donVi].chiTiet[key] =
            (ngoaiVienNhuongMap[donVi].chiTiet[key] || 0) + 1;
        } else {
          soNoiVien += 1;
          khoaNoiVienMap[donVi] = (khoaNoiVienMap[donVi] || 0) + 1;
        }
      } else if (
        phanXuat.loai === "XUAT_CHO_MUON" ||
        phanXuat.loai === "XUAT_DOI_TRA"
      ) {
        if (!muonDoiMap[donVi]) {
          muonDoiMap[donVi] = { muon: 0, doi: 0 };
        }
        if (phanXuat.loai === "XUAT_CHO_MUON") {
          soChoMuon += 1;
          muonDoiMap[donVi].muon += 1;
        } else {
          soDoiTra += 1;
          muonDoiMap[donVi].doi += 1;
        }
      }
    }

    return {
      tongNhapMoi: dsNhapMoi.length,
      tongTraBu: soTraBuMuon + soTraBuDoi,
      soTraBuMuon,
      soTraBuDoi,
      tongPhat: tongPhatThucTe,
      soChoMuon,
      soDoiTra,
      tongMuonDoi: soChoMuon + soDoiTra,
      nhapTheoLoai: Object.entries(nhapTheoLoai).sort((a, b) => b[1] - a[1]),
      phatTheoLoai: Object.entries(phatTheoLoai).sort((a, b) => b[1] - a[1]),
      top5KhoaNoiVien: Object.entries(khoaNoiVienMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
      top3NgoaiVien: Object.entries(ngoaiVienNhuongMap)
        .sort((a, b) => b[1].tong - a[1].tong)
        .slice(0, 3),
      muonDoiTheoDonVi: Object.entries(muonDoiMap).sort(
        (a, b) => b[1].muon + b[1].doi - (a[1].muon + a[1].doi)
      ),
      soBH,
      soVP,
      soNoiVien,
      soNgoaiVien,
    };
  }, [khoMau, dashTuNgayGio, dashDenNgayGio, presetDash]);

  const tomTatKhayLo = useMemo(() => {
    const theoCP: Record<string, number> = {};
    const theoNhom: Record<string, number> = {};
    for (const m of khayNhapLo) {
      theoCP[m.loaiChePham] = (theoCP[m.loaiChePham] || 0) + 1;
      theoNhom[m.nhomMau] = (theoNhom[m.nhomMau] || 0) + 1;
    }
    return {
      theoCP: Object.entries(theoCP),
      theoNhom: Object.entries(theoNhom),
    };
  }, [khayNhapLo]);

  const xacNhanAdminGhiDeDongBang = (tenThaoTac: string): boolean => {
    if (!isAdmin || !khoDangDongBangBanGiao) return true;
    return window.confirm(
      `⚠️ CẢNH BÁO ĐÓNG BĂNG BÀN GIAO (4A):\n\nHiện kho máu đang tạm đóng băng để bàn giao Ca ${
        handoverState?.shift || ""
      } (${handoverState?.senderName || "NV giao"} ➔ ${
        handoverState?.verifierName || "đang chờ"
      }).\n\nAdmin có chắc chắn muốn ghi đè thực hiện [${tenThaoTac}] không?\n(Sẽ lưu vết ADMIN_OVERRIDE_FROZEN_KHO vào AUDIT_LOGS)`
    );
  };

  /* ==================== KIỂM TRA AN TOÀN LÂM SÀNG TRƯỚC KHI NHẬP ==================== */

  const kiemTraHopLeTuiNhap = (parsed: KetQuaBocTachMaVach): string => {
    const maUpper = parsed.maTuiMau.trim().toUpperCase();
    if (!maUpper) return "Thiếu Mã Túi Máu hợp lệ.";
    if (!tachAboRh(parsed.nhomMau)) {
      return `❌ Nhóm máu túi [${maUpper}] ("${parsed.nhomMau}") không đúng chuẩn ABO/Rh!`;
    }
    if (!parsed.hanSuDung || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.hanSuDung)) {
      return `❌ Túi [${maUpper}] thiếu Hạn sử dụng hợp lệ!`;
    }
    if (
      parsed.ngayDieuChe &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.ngayDieuChe) &&
      parsed.hanSuDung < parsed.ngayDieuChe
    ) {
      return `❌ Túi [${maUpper}]: Hạn sử dụng (${dinhDangNgayVN(
        parsed.hanSuDung
      )}) nhỏ hơn Ngày điều chế (${dinhDangNgayVN(parsed.ngayDieuChe)})!`;
    }
    const hsd = kiemTraHanSuDung(parsed.hanSuDung);
    if (hsd.trangThai === "HET_HAN" && !adminClockOverrideActive) {
      return `❌ CHẶN CỨNG: Túi máu [${maUpper}] ĐÃ QUÁ HẠN SỬ DỤNG (${dinhDangNgayVN(
        parsed.hanSuDung
      )}) — Không được phép nhập vào kho!`;
    }
    return "";
  };

  /* ==================== NGHIỆP VỤ NHẬP LẺ, NHẬP LÔ & ĐỔI NGUỒN (V4.2.7 PHƯƠNG ÁN 1) ==================== */

  const themVaoKhayNhapLo = (
    parsed: KetQuaBocTachMaVach,
    nguonSuDung: CauHinhNguon,
    ghiChuThem = ""
  ): void => {
    const loiAnToan = kiemTraHopLeTuiNhap(parsed);
    if (loiAnToan) {
      phatAmThanhYKhoa("NGUY_HIEM");
      baoPhanHoiQuet(
        "LOI",
        `Bị chặn: ${parsed.maTuiMau || "Mã không hợp lệ"}`,
        loiAnToan
      );
      thongBao(loiAnToan, "error");
      setChuoiQuet("");
      return;
    }

    const phanDinh = kiemTraVaPhanDinhMaTui(
      parsed.maTuiMau,
      parsed.loaiChePham
    );
    if (!phanDinh.ok) {
      phatAmThanhYKhoa("CANH_BAO");
      baoPhanHoiQuet("LOI", phanDinh.tieuDeLoi, phanDinh.chiTietLoi);
      thongBao(`❌ ${phanDinh.tieuDeLoi} — ${phanDinh.chiTietLoi}`, "error");
      setChuoiQuet("");
      return;
    }

    const maCuoi = phanDinh.maCuoiCung;
    const capHsd = phanCapCanhBaoHanSuDung(parsed.hanSuDung);
    const laCanDate =
      capHsd.cap === "CAN_5_NGAY" || capHsd.cap === "CAN_10_NGAY";
    if (laCanDate) {
      phatAmThanhYKhoa("CANH_BAO");
    } else {
      phatAmThanhYKhoa("THANH_CONG");
    }

    const soThuTuMoi = khayNhapLo.length + 1;
    const maGocUpper = parsed.maTuiMau.trim().toUpperCase();
    const tienToMoi = (
      parsed.maTienTo || trichXuatTienTo(maGocUpper)
    ).toUpperCase();
    setKhoaNguon({ maNguon: nguonSuDung.maNguon, tienToDangKhoa: tienToMoi });
    themMucKhayNhapLo({
      idTam: `${maCuoi}_${Date.now()}`,
      maVachQuet: parsed.maVachQuet || maGocUpper,
      maTienTo: tienToMoi,
      maTuiMau: maCuoi,
      loaiChePham: parsed.loaiChePham,
      theTich: parsed.theTich,
      nhomMau: parsed.nhomMau,
      ngayDieuChe: parsed.ngayDieuChe,
      hanSuDung: parsed.hanSuDung,
      nguon: nguonSuDung,
      ghiChu: chuanHoaChuoiVN(ghiChuThem),
      createdAt: Date.now(),
    });

    const hauToHint = phanDinh.daGanHauToTu
      ? ` • Tự gắn hậu tố (trùng mã ${phanDinh.chePhamTrungCu})`
      : "";
    baoPhanHoiQuet(
      laCanDate ? "CANH_BAO" : "THANH_CONG",
      `✓ Đã thêm khay #${soThuTuMoi}: ${maCuoi}`,
      `${parsed.loaiChePham} ${parsed.theTich}mL • ${
        parsed.nhomMau
      } • HSD ${dinhDangNgayVN(parsed.hanSuDung)}${
        laCanDate ? ` (Cận date ${capHsd.soNgayConLai}n)` : ""
      }${hauToHint}`
    );
    if (phanDinh.daGanHauToTu) {
      thongBao(
        `✅ Cùng mã hiến với ${phanDinh.chePhamTrungCu} — đã tự phân định [${maCuoi}] (${parsed.loaiChePham}) vào Khay Nhập Lô!`,
        "info"
      );
    }
    setChuoiQuet("");
    window.setTimeout(() => {
      scanInputRef.current?.focus();
    }, 60);
  };

  const thucThiLuuTuiMoi = async (
    parsed: KetQuaBocTachMaVach,
    nguonSuDung: CauHinhNguon,
    ghiChuThem = ""
  ): Promise<boolean> => {
    if (isSandboxMode) {
      thongBao("Đang ở chế độ SANDBOX Chỉ Đọc — Không thể nhập kho!", "error");
      return false;
    }

    const loiAnToan = kiemTraHopLeTuiNhap(parsed);
    if (loiAnToan) {
      phatAmThanhYKhoa("NGUY_HIEM");
      baoPhanHoiQuet(
        "LOI",
        `Bị chặn: ${parsed.maTuiMau || "Mã không hợp lệ"}`,
        loiAnToan
      );
      thongBao(loiAnToan, "error");
      return false;
    }

    const phanDinh = kiemTraVaPhanDinhMaTui(
      parsed.maTuiMau,
      parsed.loaiChePham
    );
    if (!phanDinh.ok) {
      phatAmThanhYKhoa("CANH_BAO");
      baoPhanHoiQuet("LOI", phanDinh.tieuDeLoi, phanDinh.chiTietLoi);
      thongBao(`❌ ${phanDinh.tieuDeLoi} — ${phanDinh.chiTietLoi}`, "error");
      return false;
    }

    const maTuiFinal = phanDinh.maCuoiCung;
    const maGocUpper = parsed.maTuiMau.trim().toUpperCase();
    if (maDangGuiRef.current.has(maTuiFinal)) {
      return false;
    }

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang(`Nhập kho túi ${maTuiFinal}`)) {
        return false;
      }
      confirmFreezeOverride = true;
    }

    const thoiGianNhapAdmin = adminClockOverrideActive
      ? dinhDangNgayGioHieuLucVN()
      : undefined;

    const payloadNhap: Record<string, unknown> = {
      adminClockOverride: adminClockOverrideActive,
      confirmFreezeOverride,
      bag: {
        maTuiMau: maTuiFinal,
        maVachQuet: parsed.maVachQuet || maGocUpper,
        maTienTo: parsed.maTienTo || trichXuatTienTo(maGocUpper),
        donViCungCap: nguonSuDung.tenDonVi,
        nhomNguonBaoCao: nguonSuDung.nhomBaoCao,
        loaiChePham: parsed.loaiChePham,
        theTich: parsed.theTich,
        nhomMau: parsed.nhomMau,
        ngayDieuChe: parsed.ngayDieuChe,
        hanSuDung: parsed.hanSuDung,
        thoiGianNhap: thoiGianNhapAdmin,
        ghiChu: chuanHoaChuoiVN(ghiChuThem),
      },
    };

    maDangGuiRef.current.add(maTuiFinal);
    setDangLuu(true);
    let res: Awaited<ReturnType<typeof goiApiCoToken>>;
    try {
      res = await goiApiCoToken("nhapKho", payloadNhap, {
        choPhepOutbox: true,
        moTaOutbox: `Nhập kho [${maTuiFinal}] (${parsed.loaiChePham} ${parsed.nhomMau})`,
      });

      if (
        !res.ok &&
        !res.queued &&
        isAdmin &&
        String(res.body.code || "") === "ADMIN_CONFIRM_FROZEN_KHO" &&
        !confirmFreezeOverride
      ) {
        if (
          window.confirm(
            `${String(
              res.body.message || "Kho đang đóng băng bàn giao."
            )}\n\nAdmin có chắc chắn muốn ghi đè Nhập kho túi [${maTuiFinal}] không?`
          )
        ) {
          res = await goiApiCoToken(
            "nhapKho",
            { ...payloadNhap, confirmFreezeOverride: true },
            {
              choPhepOutbox: true,
              moTaOutbox: `Nhập kho [${maTuiFinal}] (${parsed.loaiChePham} ${parsed.nhomMau})`,
            }
          );
        }
      }
    } finally {
      maDangGuiRef.current.delete(maTuiFinal);
      setDangLuu(false);
    }

    if (res.queued) {
      const tienToMoi = (
        parsed.maTienTo || trichXuatTienTo(maGocUpper)
      ).toUpperCase();
      setKhoaNguon({
        maNguon: nguonSuDung.maNguon,
        tienToDangKhoa: tienToMoi,
      });
      phatAmThanhYKhoa("CANH_BAO");
      baoPhanHoiQuet(
        "CANH_BAO",
        `⏳ Lưu tạm Outbox: ${maTuiFinal}`,
        `${parsed.loaiChePham} ${parsed.theTich}mL • ${parsed.nhomMau} (sẽ tự đồng bộ khi có mạng)`
      );
      setChuoiQuet("");
      window.setTimeout(() => {
        scanInputRef.current?.focus();
      }, 80);
      return true;
    }

    if (!res.ok) {
      const errMsg = String(
        res.body.message || "Không thể nhập túi máu lên Google Sheet."
      );
      phatAmThanhYKhoa("NGUY_HIEM");
      baoPhanHoiQuet("LOI", `Lỗi nhập: ${maTuiFinal}`, errMsg);
      thongBao(errMsg, "error");
      return false;
    }

    // Đọc mã thực tế từ server (phòng trường hợp trùng mã hiến cũ >190 ngày ngoài RAM được BE tự gắn hậu tố)
    const renamedArr = Array.isArray(res.body.renamedBags)
      ? (res.body.renamedBags as ThongTinDoiMaTuServer[])
      : [];
    const serverRenamed = renamedArr[0];
    const maHienThiCuoi =
      serverRenamed && serverRenamed.to
        ? String(serverRenamed.to).toUpperCase()
        : maTuiFinal;
    const chePhamCuHienThi =
      phanDinh.chePhamTrungCu ||
      (serverRenamed?.existingProduct
        ? String(serverRenamed.existingProduct)
        : "");
    const coGanHauTo = Boolean(phanDinh.daGanHauToTu || serverRenamed?.to);

    const capHsd = phanCapCanhBaoHanSuDung(parsed.hanSuDung);
    const laCanDate =
      capHsd.cap === "CAN_5_NGAY" || capHsd.cap === "CAN_10_NGAY";
    phatAmThanhYKhoa(laCanDate ? "CANH_BAO" : "THANH_CONG");
    baoPhanHoiQuet(
      laCanDate ? "CANH_BAO" : "THANH_CONG",
      `✓ Đã nhập kho: ${maHienThiCuoi}`,
      `${parsed.loaiChePham} ${parsed.theTich}mL • ${
        parsed.nhomMau
      } • HSD ${dinhDangNgayVN(parsed.hanSuDung)}${
        coGanHauTo
          ? ` (tự gắn hậu tố vì trùng mã ${
              chePhamCuHienThi || "khác chế phẩm"
            })`
          : ""
      }`
    );

    const tienToMoi = (
      parsed.maTienTo || trichXuatTienTo(maGocUpper)
    ).toUpperCase();
    setKhoaNguon({
      maNguon: nguonSuDung.maNguon,
      tienToDangKhoa: tienToMoi,
    });
    setChuoiQuet("");
    thongBao(
      `✅ Đã nhập kho [${maHienThiCuoi}] • ${parsed.loaiChePham} ${
        parsed.theTich
      }ml • ${parsed.nhomMau} (${nguonSuDung.tenDonVi})${
        coGanHauTo
          ? ` — Tự gắn hậu tố vì trùng mã hiến với ${
              chePhamCuHienThi || "chế phẩm khác"
            }`
          : ""
      }`,
      "success"
    );
    window.setTimeout(() => {
      scanInputRef.current?.focus();
    }, 80);
    return true;
  };

  // A-04: Tự động chia nhỏ từng đợt <= 150 túi để khớp trần Backend & gỡ từng đợt đã xong
  const handleGhiCaLoLenKho = async (): Promise<void> => {
    moKhoaAmThanhYKhoa();
    if (isSandboxMode || khayNhapLo.length === 0) return;

    const dsHopLe = [...khayNhapLo].reverse().filter((m) => {
      const maUpper = m.maTuiMau.trim().toUpperCase();
      const cpUpper = chuanHoaLoaiChePham(m.loaiChePham).toUpperCase();
      const existing = mapMaChePhamKho.get(maUpper);
      if (existing && existing.loaiChePham === cpUpper) return false;
      if (maTuiDangChoOutbox.has(maUpper)) return false;
      return true;
    });
    const soBiTrung = khayNhapLo.length - dsHopLe.length;

    if (dsHopLe.length === 0) {
      xoaSachKhayNhapLo();
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `Toàn bộ ${soBiTrung} túi trong khay đã tồn tại cùng chế phẩm trên kho hoặc đang chờ Outbox — đã dọn sạch khay!`,
        "warning"
      );
      return;
    }

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang(`Nhập lô ${dsHopLe.length} túi máu`)) {
        return;
      }
      confirmFreezeOverride = true;
    }

    const thoiGianNhapAdmin = adminClockOverrideActive
      ? dinhDangNgayGioHieuLucVN()
      : undefined;

    const totalChunks = Math.ceil(dsHopLe.length / MAX_BAGS_PER_BATCH_CHUNK);
    let tongDaGhi = 0;
    let tongServerDups = 0;
    let tongGanHauToServer = 0;
    let tongVaoOutbox = 0;
    let coLoiDungGiuaChung = false;

    setDangLuu(true);
    try {
      for (let c = 0; c < totalChunks; c++) {
        const chunkItems = dsHopLe.slice(
          c * MAX_BAGS_PER_BATCH_CHUNK,
          (c + 1) * MAX_BAGS_PER_BATCH_CHUNK
        );
        const bagsPayload = chunkItems.map((m) => ({
          maTuiMau: m.maTuiMau.trim().toUpperCase(),
          maVachQuet: m.maVachQuet || m.maTuiMau,
          maTienTo: m.maTienTo || trichXuatTienTo(m.maTuiMau),
          donViCungCap: m.nguon.tenDonVi,
          nhomNguonBaoCao: m.nguon.nhomBaoCao,
          loaiChePham: m.loaiChePham,
          theTich: m.theTich,
          nhomMau: m.nhomMau,
          ngayDieuChe: m.ngayDieuChe,
          hanSuDung: m.hanSuDung,
          thoiGianNhap: thoiGianNhapAdmin,
          ghiChu: chuanHoaChuoiVN(m.ghiChu),
        }));

        const moTaDot =
          totalChunks > 1
            ? `Nhập lô đợt ${c + 1}/${totalChunks} (${bagsPayload.length} túi)`
            : `Nhập lô ${bagsPayload.length} túi máu`;

        const payloadLo = {
          adminClockOverride: adminClockOverrideActive,
          confirmFreezeOverride,
          bags: bagsPayload,
        };

        let res = await goiApiCoToken("nhapKho", payloadLo, {
          choPhepOutbox: true,
          moTaOutbox: moTaDot,
        });

        if (
          !res.ok &&
          !res.queued &&
          isAdmin &&
          String(res.body.code || "") === "ADMIN_CONFIRM_FROZEN_KHO" &&
          !confirmFreezeOverride
        ) {
          if (
            window.confirm(
              `${String(
                res.body.message || "Kho đang đóng băng bàn giao."
              )}\n\nAdmin có chắc chắn muốn ghi đè ${moTaDot} không?`
            )
          ) {
            confirmFreezeOverride = true;
            res = await goiApiCoToken(
              "nhapKho",
              { ...payloadLo, confirmFreezeOverride: true },
              {
                choPhepOutbox: true,
                moTaOutbox: moTaDot,
              }
            );
          }
        }

        if (res.queued) {
          tongVaoOutbox += chunkItems.length;
          for (const item of chunkItems) xoaMucKhayNhapLo(item.idTam);
          continue;
        }

        if (!res.ok) {
          coLoiDungGiuaChung = true;
          phatAmThanhYKhoa("NGUY_HIEM");
          thongBao(
            String(
              res.body.message ||
                `Không thể ghi ${moTaDot} lên kho. Các túi chưa ghi vẫn giữ nguyên trong khay!`
            ),
            "error"
          );
          break;
        }

        tongDaGhi += Number(res.body.added || bagsPayload.length);
        if (Array.isArray(res.body.duplicates)) {
          tongServerDups += (res.body.duplicates as string[]).length;
        }
        if (Array.isArray(res.body.renamedBags)) {
          tongGanHauToServer += (
            res.body.renamedBags as ThongTinDoiMaTuServer[]
          ).length;
        }
        for (const item of chunkItems) xoaMucKhayNhapLo(item.idTam);
      }
    } finally {
      setDangLuu(false);
    }

    if (!coLoiDungGiuaChung) {
      xoaSachKhayNhapLo();
      if (tongDaGhi > 0) {
        const tongBoQua = soBiTrung + tongServerDups;
        phatAmThanhYKhoa("THANH_CONG");
        baoPhanHoiQuet(
          "THANH_CONG",
          `✓ Đã ghi trọn lô ${tongDaGhi} túi lên kho`,
          tongBoQua > 0
            ? `Bỏ qua ${tongBoQua} mã trùng cùng chế phẩm`
            : tongGanHauToServer > 0
            ? `Có ${tongGanHauToServer} túi tự gắn hậu tố khác chế phẩm`
            : "Khớp 100% dữ liệu"
        );
        thongBao(
          `✅ Đã ghi gọn cả lô ${tongDaGhi} túi máu lên Google Sheet${
            totalChunks > 1 ? ` (${totalChunks} đợt)` : " trong 1 lượt"
          }!${
            tongGanHauToServer > 0
              ? ` (${tongGanHauToServer} túi tự gắn hậu tố khác chế phẩm)`
              : ""
          }${tongBoQua > 0 ? ` • Bỏ qua ${tongBoQua} mã trùng` : ""}${
            tongVaoOutbox > 0 ? ` • ${tongVaoOutbox} túi vào Outbox` : ""
          }`,
          "success"
        );
      }
    }
  };

  const xuLyChuoiQuetVaoKho = async (rawCode: string): Promise<void> => {
    const clean = rawCode.trim();
    if (!clean) return;

    const parsed = bocTachMaVachTuiMau(clean);
    if (!parsed.hopLe) {
      phatAmThanhYKhoa("NGUY_HIEM");
      baoPhanHoiQuet(
        "LOI",
        "Mã vạch không hợp lệ",
        parsed.loi || "Không thể tách thông tin túi máu"
      );
      thongBao(parsed.loi || "Mã vạch không hợp lệ.", "error");
      return;
    }

    // Mã 1D chưa có thông tin loại chế phẩm -> chuyển sang tab Thủ Công để chọn Chế phẩm rồi mới phân định hậu tố
    if (!parsed.laMaQrDayDu) {
      setCheDoNhap("THU_CONG");
      setFormThuCong((prev) => ({ ...prev, maTuiMau: parsed.maTuiMau }));
      phatAmThanhYKhoa("CANH_BAO");
      baoPhanHoiQuet(
        "CANH_BAO",
        `Mã Barcode 1D: ${parsed.maTuiMau}`,
        "Đã chuyển sang tab Thủ Công để chọn Chế phẩm, Nhóm máu & HSD"
      );
      thongBao(
        `Đã nhận mã Barcode 1D [${parsed.maTuiMau}]. Vui lòng chọn Chế phẩm, Nhóm máu & HSD để lưu.`,
        "info"
      );
      return;
    }

    const phanDinh = kiemTraVaPhanDinhMaTui(
      parsed.maTuiMau,
      parsed.loaiChePham
    );
    if (!phanDinh.ok) {
      phatAmThanhYKhoa("CANH_BAO");
      baoPhanHoiQuet("LOI", phanDinh.tieuDeLoi, phanDinh.chiTietLoi);
      thongBao(`❌ ${phanDinh.tieuDeLoi} — ${phanDinh.chiTietLoi}`, "error");
      setChuoiQuet("");
      return;
    }

    const loiAnToan = kiemTraHopLeTuiNhap(parsed);
    if (loiAnToan) {
      phatAmThanhYKhoa("NGUY_HIEM");
      baoPhanHoiQuet("LOI", `Bị chặn: ${phanDinh.maCuoiCung}`, loiAnToan);
      thongBao(loiAnToan, "error");
      setChuoiQuet("");
      return;
    }

    const tienToMoi = parsed.maTienTo.trim().toUpperCase();
    const tienToCu = khoaNguon.tienToDangKhoa.trim().toUpperCase();

    if (tienToCu && tienToMoi && tienToMoi !== tienToCu) {
      phatAmThanhYKhoa("CANH_BAO");
      baoPhanHoiQuet(
        "CANH_BAO",
        `Đổi tiền tố: ${tienToCu} ➔ ${tienToMoi}`,
        `Vui lòng xác nhận Đơn vị cung cấp cho túi ${phanDinh.maCuoiCung}`
      );
      const goiY = goiYNguonTheoTienTo(tienToMoi, danhSachNguonHoatDong);
      const maDeXuat = goiY?.maNguon || nguonDangChon.maNguon;
      setMaNguonChonTrongModal(maDeXuat);
      setYeuCauDoiNguon({
        tienToCu,
        tienToMoi,
        duLieuQuetChoLuu: parsed,
        maNguonDeXuat: maDeXuat,
        choKhayLo: cheDoNhap === "NHAP_LO",
      });
      return;
    }

    if (cheDoNhap === "NHAP_LO") {
      themVaoKhayNhapLo(parsed, nguonDangChon);
    } else {
      await thucThiLuuTuiMoi(parsed, nguonDangChon);
    }
  };

  const handleSubmitQuet = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    moKhoaAmThanhYKhoa();
    void xuLyChuoiQuetVaoKho(chuoiQuet);
  };

  const handleXacNhanDoiNguon = async (): Promise<void> => {
    moKhoaAmThanhYKhoa();
    if (!yeuCauDoiNguon) return;
    const nguonMoi =
      danhSachNguonHoatDong.find((n) => n.maNguon === maNguonChonTrongModal) ||
      nguonDangChon;
    const duLieu = yeuCauDoiNguon.duLieuQuetChoLuu;
    const laLo = yeuCauDoiNguon.choKhayLo;
    setYeuCauDoiNguon(null);
    if (laLo) {
      themVaoKhayNhapLo(duLieu, nguonMoi);
    } else {
      await thucThiLuuTuiMoi(duLieu, nguonMoi);
    }
  };

  const handleSubmitThuCong = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    moKhoaAmThanhYKhoa();
    const maUpper = formThuCong.maTuiMau.trim().toUpperCase();
    if (!maUpper || !formThuCong.hanSuDung) {
      thongBao("Vui lòng nhập đầy đủ Mã túi máu và Hạn sử dụng!", "error");
      return;
    }

    const tienToMoi = trichXuatTienTo(maUpper);
    const parsed: KetQuaBocTachMaVach = {
      hopLe: true,
      laMaQrDayDu: false,
      maVachQuet: maUpper,
      maTienTo: tienToMoi,
      maTuiMau: maUpper,
      loaiChePham: chuanHoaLoaiChePham(formThuCong.loaiChePham),
      theTich: formThuCong.theTich,
      nhomMau: formThuCong.nhomMau,
      abo: formThuCong.nhomMau.replace(/[+-]/g, ""),
      rh: formThuCong.nhomMau.endsWith("-") ? "-" : "+",
      ngayDieuChe: formThuCong.ngayDieuChe,
      hanSuDung: formThuCong.hanSuDung,
    };

    const loiAnToan = kiemTraHopLeTuiNhap(parsed);
    if (loiAnToan) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(loiAnToan, "error");
      return;
    }

    const tienToCu = khoaNguon.tienToDangKhoa.trim().toUpperCase();
    if (tienToCu && tienToMoi && tienToMoi !== tienToCu) {
      phatAmThanhYKhoa("CANH_BAO");
      const goiY = goiYNguonTheoTienTo(tienToMoi, danhSachNguonHoatDong);
      const maDeXuat = goiY?.maNguon || nguonDangChon.maNguon;
      setMaNguonChonTrongModal(maDeXuat);
      setYeuCauDoiNguon({
        tienToCu,
        tienToMoi,
        duLieuQuetChoLuu: parsed,
        maNguonDeXuat: maDeXuat,
        choKhayLo: false,
      });
      return;
    }

    const thanhCong = await thucThiLuuTuiMoi(
      parsed,
      nguonDangChon,
      formThuCong.ghiChu.trim()
    );
    if (thanhCong) {
      setFormThuCong((prev) => ({ ...prev, maTuiMau: "", ghiChu: "" }));
    }
  };

  const handleDanhDauHetHan = async (tui: TuiMau): Promise<void> => {
    if (isSandboxMode || isMobileUserRestricted) return;
    if (maTuiDangChoOutbox.has(tui.maTuiMau.trim().toUpperCase())) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Túi [${tui.maTuiMau}] đang chờ đồng bộ trong Hàng đợi Outbox!`,
        "warning"
      );
      return;
    }
    if (
      !window.confirm(
        `Chuyển túi [${tui.maTuiMau}] (${tui.loaiChePham} ${tui.nhomMau}) sang trạng thái "Hết Hạn"?`
      )
    ) {
      return;
    }

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang(`Chốt Hết Hạn túi ${tui.maTuiMau}`)) {
        return;
      }
      confirmFreezeOverride = true;
    }

    const payloadHetHan = {
      maTuiMau: tui.maTuiMau,
      confirmFreezeOverride,
      updates: {
        trangThai: "Hết Hạn",
        ghiChu:
          lamSachGhiChuHienThi(tui.ghiChu) || "Chuyển trạng thái Hết Hạn / Hủy",
      },
    };

    let res = await goiApiCoToken("capNhatTuiMau", payloadHetHan, {
      choPhepOutbox: true,
      moTaOutbox: `Chốt Hết Hạn [${tui.maTuiMau}]`,
    });

    if (
      !res.ok &&
      !res.queued &&
      isAdmin &&
      String(res.body.code || "") === "ADMIN_CONFIRM_FROZEN_KHO" &&
      !confirmFreezeOverride
    ) {
      if (
        window.confirm(
          `${String(
            res.body.message || "Kho đang đóng băng bàn giao."
          )}\n\nAdmin có chắc chắn muốn ghi đè Chốt Hết Hạn túi [${
            tui.maTuiMau
          }] không?`
        )
      ) {
        res = await goiApiCoToken(
          "capNhatTuiMau",
          { ...payloadHetHan, confirmFreezeOverride: true },
          {
            choPhepOutbox: true,
            moTaOutbox: `Chốt Hết Hạn [${tui.maTuiMau}]`,
          }
        );
      }
    }

    if (res.ok) {
      thongBao(`Đã chuyển túi [${tui.maTuiMau}] sang Hết Hạn.`, "info");
    } else if (!res.queued) {
      thongBao(String(res.body.message || "Lỗi cập nhật trạng thái."), "error");
    }
  };

  const moModalSuaTui = (tui: TuiMau): void => {
    if (isMobileUserRestricted) return;
    if (maTuiDangChoOutbox.has(tui.maTuiMau.trim().toUpperCase())) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Túi [${tui.maTuiMau}] đang chờ đồng bộ trong Hàng đợi Outbox!`,
        "warning"
      );
      return;
    }
    setTuiDangSua(tui);
    setFormSua({
      donViCungCap: tui.donViCungCap,
      nhomNguonBaoCao: tui.nhomNguonBaoCao || "TM-HN-CD",
      loaiChePham: chuanHoaLoaiChePham(tui.loaiChePham),
      theTich: tui.theTich,
      nhomMau: tui.nhomMau,
      ngayDieuChe: tui.ngayDieuChe,
      hanSuDung: tui.hanSuDung,
      trangThai: tui.trangThai,
      thoiGianNhapLocal: sheetDateTimeToLocalInput(tui.thoiGianNhap),
      thoiGianXuatLocal: sheetDateTimeToLocalInput(tui.thoiGianXuat),
      lyDoDieuChinhGio: "",
      ghiChu: lamSachGhiChuHienThi(tui.ghiChu),
    });
  };

  const doiGioNhapAdmin = Boolean(
    isAdmin &&
      tuiDangSua &&
      formSua.thoiGianNhapLocal !==
        sheetDateTimeToLocalInput(tuiDangSua.thoiGianNhap)
  );
  const doiGioXuatAdmin = Boolean(
    isAdmin &&
      tuiDangSua &&
      formSua.thoiGianXuatLocal !==
        sheetDateTimeToLocalInput(tuiDangSua.thoiGianXuat)
  );
  const daThayDoiGioAdmin = doiGioNhapAdmin || doiGioXuatAdmin;

  const handleLuuSuaTui = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    if (!tuiDangSua || isSandboxMode) return;

    if (
      formSua.ngayDieuChe &&
      formSua.hanSuDung &&
      formSua.hanSuDung < formSua.ngayDieuChe
    ) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao("Hạn sử dụng không thể nhỏ hơn Ngày điều chế!", "error");
      return;
    }

    if (daThayDoiGioAdmin && !formSua.lyDoDieuChinhGio.trim()) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        "Vui lòng nhập Lý do điều chỉnh ngày – giờ để lưu vết kiểm toán ISO 15189!",
        "error"
      );
      return;
    }

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang(`Sửa túi máu ${tuiDangSua.maTuiMau}`)) {
        return;
      }
      confirmFreezeOverride = true;
    }

    const updatesPayload: Record<string, string> = {
      donViCungCap: chuanHoaChuoiVN(formSua.donViCungCap),
      nhomNguonBaoCao: formSua.nhomNguonBaoCao,
      loaiChePham: formSua.loaiChePham,
      theTich: formSua.theTich,
      nhomMau: formSua.nhomMau,
      ngayDieuChe: formSua.ngayDieuChe,
      hanSuDung: formSua.hanSuDung,
      trangThai: formSua.trangThai,
      ghiChu: chuanHoaChuoiVN(formSua.ghiChu),
    };

    if (isAdmin && daThayDoiGioAdmin) {
      if (doiGioNhapAdmin) {
        updatesPayload.thoiGianNhap = localInputToSheetDateTime(
          formSua.thoiGianNhapLocal
        );
      }
      if (doiGioXuatAdmin) {
        updatesPayload.thoiGianXuat = localInputToSheetDateTime(
          formSua.thoiGianXuatLocal
        );
      }
      updatesPayload.lyDoDieuChinhGio = chuanHoaChuoiVN(
        formSua.lyDoDieuChinhGio
      ).trim();
    }

    setDangCapNhatSua(true);
    let res = await goiApiCoToken("capNhatTuiMau", {
      maTuiMau: tuiDangSua.maTuiMau,
      confirmFreezeOverride,
      updates: updatesPayload,
    });

    if (
      !res.ok &&
      isAdmin &&
      String(res.body.code || "") === "ADMIN_CONFIRM_FROZEN_KHO" &&
      !confirmFreezeOverride
    ) {
      if (
        window.confirm(
          `${String(
            res.body.message || "Kho đang đóng băng bàn giao."
          )}\n\nAdmin có chắc chắn muốn ghi đè lưu sửa túi [${
            tuiDangSua.maTuiMau
          }] không?`
        )
      ) {
        res = await goiApiCoToken("capNhatTuiMau", {
          maTuiMau: tuiDangSua.maTuiMau,
          confirmFreezeOverride: true,
          updates: updatesPayload,
        });
      }
    }
    setDangCapNhatSua(false);

    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        daThayDoiGioAdmin
          ? `Đã cập nhật túi [${tuiDangSua.maTuiMau}] & ghi dấu [AMENDED_BY_ADMIN] kiểm toán ISO 15189.`
          : `Đã cập nhật thông tin túi [${tuiDangSua.maTuiMau}].`,
        "success"
      );
      setTuiDangSua(null);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(String(res.body.message || "Không thể sửa túi máu."), "error");
    }
  };

  const theTichGoiYThuCong = useMemo(() => {
    const cfg = danhSachChePhamHoatDong.find(
      (c) => c.maChePham === formThuCong.loaiChePham
    );
    return cfg && cfg.theTichHopLe.length > 0
      ? cfg.theTichHopLe
      : ["150", "200", "250", "350", "450"];
  }, [danhSachChePhamHoatDong, formThuCong.loaiChePham]);

  const dangCoBoLocPhu =
    locChePham !== "ALL" || locTheTich !== "ALL" || locNhomMau !== "ALL";

  const maxNhapPhatTong = Math.max(
    1,
    thongKeBieuDoKho.tongNhapMoi,
    thongKeBieuDoKho.tongPhat
  );
  const maxNhapLoai = thongKeBieuDoKho.nhapTheoLoai[0]?.[1] || 1;
  const maxPhatLoai = thongKeBieuDoKho.phatTheoLoai[0]?.[1] || 1;
  const maxTopKhoa = thongKeBieuDoKho.top5KhoaNoiVien[0]?.[1] || 1;
  const maxTopNgoai = thongKeBieuDoKho.top3NgoaiVien[0]?.[1].tong || 1;

  const danhSachNutLocTrangThai: Array<[LocTrangThaiKho, string]> = [
    ["TAT_CA", "Tất cả"],
    ["CAN_DATE_5", `Cận ≤5n (${maTranChePham.soCanDate5})`],
    ["CAN_DATE_10", `Cận 6–10n (${maTranChePham.soCanDate10})`],
    ["DOI_TRA", "Đổi trả"],
    ["HET_DATE", "Hết date"],
    ...(isAdmin
      ? ([["DA_XUAT", "Đã xuất (Admin)"]] as Array<[LocTrangThaiKho, string]>)
      : []),
  ];

  const nguonNhapTuiDangSua = tuiDangSua
    ? phanLoaiNguonNhapTui(tuiDangSua)
    : null;

  const lopVienChopQuet =
    chopKhayQuet === "THANH_CONG"
      ? "ring-4 ring-emerald-400/80 border-emerald-500"
      : chopKhayQuet === "CANH_BAO"
      ? "ring-4 ring-amber-400/80 border-amber-500"
      : chopKhayQuet === "LOI"
      ? "ring-4 ring-rose-400/80 border-rose-500"
      : "border-emerald-200/80";

  return (
    <div className="flex flex-col gap-4">
      <style>{`
        @keyframes orioBlinkYellowCard {
          0%, 100% {
            background-color: #FEFCE8;
            border-color: #F59E0B;
            box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.35);
          }
          50% {
            background-color: #FEF08A;
            border-color: #D97706;
            box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.55);
          }
        }
        @keyframes orioBlinkRedCard {
          0%, 100% {
            background-color: #FFF1F2;
            border-color: #F43F5E;
            box-shadow: 0 0 0 2px rgba(244, 63, 94, 0.35);
          }
          50% {
            background-color: #FECDD3;
            border-color: #E11D48;
            box-shadow: 0 0 0 4px rgba(225, 29, 72, 0.62);
          }
        }
        .orio-blink-yellow {
          animation: orioBlinkYellowCard 1.35s ease-in-out infinite;
        }
        .orio-blink-red {
          animation: orioBlinkRedCard 0.95s ease-in-out infinite;
        }
      `}</style>

      {/* ==================== 1. BẢN ĐỒ TỒN KHO THEO CHẾ PHẨM + DỰ BÁO NGÀY ĐỦ DÙNG ==================== */}
      <div
        className={`${
          isMobileUserRestricted ? "order-2" : "order-1"
        } rounded-[28px] p-3.5 sm:p-5 bg-gradient-to-br from-[#ECFDF5] via-[#FFF1F5] to-[#FEFCE8] border-2 border-emerald-200/90 shadow-soft space-y-3.5 sm:space-y-4`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Layers className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-sm sm:text-lg font-black uppercase text-slate-900 tracking-tight">
                Bản Đồ Tồn Kho Theo Chế Phẩm &amp; Dự Báo Sức Chứa
              </h2>
              <p className="text-[11px] sm:text-sm font-bold text-emerald-900">
                Tổng sẵn sàng:{" "}
                <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-black text-xs sm:text-sm">
                  {maTranChePham.tongTon} đơn vị
                </span>{" "}
                • Bấm vào từng ô để lọc nhanh FEFO bên dưới
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                chonLocTrangThaiVaCuon("HET_DATE");
              }}
              className={`px-3 py-2 rounded-2xl text-[11px] sm:text-xs font-black border flex items-center justify-center gap-1.5 transition ${
                maTranChePham.soHetHan > 0
                  ? "bg-rose-700 text-white border-rose-800 shadow-md animate-pulse"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <AlertOctagon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Hết date: {maTranChePham.soHetHan}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                chonLocTrangThaiVaCuon("CAN_DATE_5");
              }}
              className={`px-3 py-2 rounded-2xl text-[11px] sm:text-xs font-black border-2 flex items-center justify-center gap-1.5 transition ${
                maTranChePham.soCanDate5 > 0
                  ? "bg-rose-600 text-white border-rose-700 shadow-md animate-pulse"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Cận ≤5n: {maTranChePham.soCanDate5}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                chonLocTrangThaiVaCuon("CAN_DATE_10");
              }}
              className={`px-3 py-2 rounded-2xl text-[11px] sm:text-xs font-black border-2 flex items-center justify-center gap-1.5 transition ${
                maTranChePham.soCanDate10 > 0
                  ? "bg-amber-400 text-slate-950 border-amber-500 shadow-md animate-pulse"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Cận 6–10n: {maTranChePham.soCanDate10}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                chonLocTrangThaiVaCuon("DOI_TRA");
              }}
              className={`px-3 py-2 rounded-2xl text-[11px] sm:text-xs font-black border flex items-center justify-center gap-1.5 transition ${
                maTranChePham.soDoiTra > 0
                  ? "bg-violet-600 text-white border-violet-700 shadow-md"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Đổi trả: {maTranChePham.soDoiTra}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
          {(["O+", "B+", "A+", "AB+"] as const).map((nhom) => {
            const db = maTranChePham.duBaoNgayKhcNhom[nhom];
            const ngay = db.soNgayDu;
            const muc =
              ngay === null
                ? "AN_TOAN"
                : ngay < 2
                ? "NGUY_CAP"
                : ngay <= 5
                ? "THEO_DOI"
                : "AN_TOAN";
            const styleCls =
              muc === "NGUY_CAP"
                ? "bg-rose-100 border-rose-400 text-rose-950 animate-pulse"
                : muc === "THEO_DOI"
                ? "bg-amber-50 border-amber-300 text-amber-950"
                : "bg-white/90 border-emerald-200 text-emerald-950";
            const badgeCls =
              muc === "NGUY_CAP"
                ? "bg-rose-600 text-white"
                : muc === "THEO_DOI"
                ? "bg-amber-500 text-white"
                : "bg-emerald-600 text-white";

            return (
              <button
                key={nhom}
                type="button"
                onClick={() => {
                  locNhanhTuMaTran("KHC", nhom, "ALL");
                }}
                className={`px-3 py-2.5 rounded-2xl border-2 text-left flex items-center justify-between gap-1.5 shadow-sm transition hover:shadow-md ${styleCls}`}
              >
                <div className="min-w-0">
                  <div className="text-[10px] sm:text-[11px] font-black uppercase flex items-center gap-1">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span>KHC {nhom}</span>
                  </div>
                  <div className="text-[11px] sm:text-xs font-extrabold mt-0.5 truncate">
                    {ngay !== null ? `Đủ ~${ngay.toFixed(1)} ngày` : "Ổn định"}
                  </div>
                </div>
                <span
                  className={`px-2 py-1 rounded-xl text-[11px] sm:text-xs font-black shrink-0 ${badgeCls}`}
                >
                  {db.ton}
                </span>
              </button>
            );
          })}
        </div>

        {maTranChePham.nhomKhcThap.length > 0 && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-rose-100 border-2 border-rose-300 text-rose-950 text-xs sm:text-sm font-bold flex flex-wrap items-center gap-2">
            <TrendingDown className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Cần dự trù <strong>Khối Hồng Cầu (KHC)</strong>:
              {maTranChePham.nhomKhcThap.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    locNhanhTuMaTran("KHC", n, "ALL");
                  }}
                  className="inline-block mx-1 px-2.5 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black"
                >
                  KHC {n}: {maTranChePham.khc.tongTheoNhom[n]}/
                  {NGUONG_AN_TOAN_KHC[n]}
                </button>
              ))}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 sm:gap-4">
          {/* === KHỐI 1 (6/12): KHỐI HỒNG CẦU (KHC) === */}
          <div className="xl:col-span-6 rounded-3xl p-3.5 sm:p-5 bg-gradient-to-br from-[#FFD6E5] via-[#FFF0F5] to-white border-2 border-rose-400 shadow-md space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  locNhanhTuMaTran("KHC", "ALL", "ALL");
                }}
                className="flex items-center gap-2 text-left group"
              >
                <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-md shrink-0">
                  <Droplets className="w-5 h-5 sm:w-6 sm:h-6" />
                </span>
                <div>
                  <div className="text-sm sm:text-lg font-black uppercase text-rose-950 group-hover:underline">
                    1. Khối Hồng Cầu (KHC)
                  </div>
                  <div className="text-[11px] sm:text-sm font-extrabold text-rose-800">
                    350mL:{" "}
                    <span className="text-rose-950">
                      {maTranChePham.tong350}
                    </span>{" "}
                    • 250mL:{" "}
                    <span className="text-rose-950">
                      {maTranChePham.tong250}
                    </span>
                    {maTranChePham.ngayDuKhcTong !== null
                      ? ` • ~${maTranChePham.ngayDuKhcTong.toFixed(1)}n`
                      : ""}
                  </div>
                </div>
              </button>

              <span className="px-3.5 py-1 sm:px-4 sm:py-1.5 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xl sm:text-2xl font-black shadow-md">
                {maTranChePham.khc.tong}
              </span>
            </div>

            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full border-separate border-spacing-1 sm:border-spacing-1.5">
                <thead>
                  <tr>
                    <th className="py-1 px-1 sm:px-2 text-left text-[10px] sm:text-xs font-black uppercase text-rose-950">
                      mL
                    </th>
                    {CAC_COT_NHOM_MATRAN.map((col) => {
                      const thap =
                        col !== "Rh-" &&
                        maTranChePham.khc.tongTheoNhom[col] <
                          NGUONG_AN_TOAN_KHC[col];
                      return (
                        <th key={col} className="py-1 px-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              locNhanhTuMaTran("KHC", col, "ALL");
                            }}
                            className={`w-full py-1.5 rounded-xl text-xs sm:text-sm font-black transition ${
                              locChePham === "KHC" &&
                              locNhomMau === col &&
                              locTheTich === "ALL"
                                ? "bg-rose-600 text-white shadow-md"
                                : thap
                                ? "bg-rose-200 text-rose-950 ring-2 ring-rose-500"
                                : "bg-white text-rose-950 border-2 border-rose-200 hover:bg-rose-100"
                            }`}
                          >
                            {col}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["350", "350", maTranChePham.khc.vol350],
                      ["250", "250", maTranChePham.khc.vol250],
                      ...(maTranChePham.tong450 > 0
                        ? ([["450", "450", maTranChePham.khc.vol450]] as const)
                        : []),
                    ] as ReadonlyArray<
                      readonly [string, string, Record<CotNhomMaTran, number>]
                    >
                  ).map(([volKey, volLabel, hang]) => (
                    <tr key={volKey}>
                      <td className="py-1 px-1 sm:px-2 text-xs sm:text-sm font-black text-rose-950 whitespace-nowrap">
                        {volLabel}
                      </td>
                      {CAC_COT_NHOM_MATRAN.map((col) => {
                        const val = hang[col];
                        const active =
                          locChePham === "KHC" &&
                          locNhomMau === col &&
                          locTheTich === volKey;
                        return (
                          <td key={col} className="text-center">
                            <button
                              type="button"
                              onClick={() => {
                                locNhanhTuMaTran("KHC", col, volKey);
                              }}
                              className={`w-full py-1.5 sm:py-2 rounded-xl text-base sm:text-lg font-black transition ${
                                active
                                  ? "bg-rose-600 text-white shadow-md scale-105"
                                  : val > 0
                                  ? "bg-white text-slate-950 border-2 border-rose-300 shadow-sm hover:bg-rose-100"
                                  : "bg-white/70 text-slate-300 border border-rose-100"
                              }`}
                            >
                              {val > 0 ? val : "–"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr>
                    <td className="py-1.5 px-1 sm:px-2 text-[10px] sm:text-xs font-black uppercase text-rose-950">
                      Tổng
                    </td>
                    {CAC_COT_NHOM_MATRAN.map((col) => {
                      const tongCol = maTranChePham.khc.tongTheoNhom[col];
                      const thap =
                        col !== "Rh-" && tongCol < NGUONG_AN_TOAN_KHC[col];
                      return (
                        <td
                          key={col}
                          className={`py-1.5 rounded-xl text-center text-sm sm:text-base font-black ${
                            thap
                              ? "bg-rose-600 text-white shadow-sm"
                              : "bg-rose-200/90 text-rose-950"
                          }`}
                        >
                          {tongCol}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* === KHỐI 2 (3/12): HUYẾT TƯƠNG ĐÔNG LẠNH (HTTĐL) === */}
          <div className="xl:col-span-3 rounded-3xl p-3.5 sm:p-5 bg-gradient-to-br from-[#FDE68A] via-[#FEF9C3] to-white border-2 border-amber-400 shadow-md flex flex-col justify-between space-y-3">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  locNhanhTuMaTran("HTTĐL", "ALL", "ALL");
                }}
                className="text-left group"
              >
                <div className="text-sm sm:text-base font-black uppercase text-amber-950 group-hover:underline">
                  2. Huyết Tương (HTTĐL)
                </div>
                <div className="text-[11px] sm:text-sm font-extrabold text-amber-900 mt-0.5">
                  150mL: {maTranChePham.tongHtt150}
                  {maTranChePham.tongHtt200 > 0
                    ? ` • 200mL: ${maTranChePham.tongHtt200}`
                    : ""}
                  {maTranChePham.ngayDuHttTong !== null
                    ? ` • ~${maTranChePham.ngayDuHttTong.toFixed(0)}n`
                    : ""}
                </div>
              </button>
              <span className="px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xl sm:text-2xl font-black shadow-md shrink-0">
                {maTranChePham.httdl.tong}
              </span>
            </div>

            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full border-separate border-spacing-1">
                <thead>
                  <tr>
                    <th className="py-1 px-1 text-left text-[10px] sm:text-xs font-black text-amber-950">
                      mL
                    </th>
                    {CAC_COT_NHOM_MATRAN.map((col) => (
                      <th
                        key={col}
                        className="py-1 text-center text-xs sm:text-sm font-black text-amber-950"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["150", "150", maTranChePham.httdl.vol150],
                      ...(maTranChePham.tongHtt200 > 0
                        ? ([
                            ["200", "200", maTranChePham.httdl.vol200],
                          ] as const)
                        : []),
                    ] as ReadonlyArray<
                      readonly [string, string, Record<CotNhomMaTran, number>]
                    >
                  ).map(([volKey, volLabel, hang]) => (
                    <tr key={volKey}>
                      <td className="py-1.5 px-1 text-xs sm:text-sm font-black text-amber-950">
                        {volLabel}
                      </td>
                      {CAC_COT_NHOM_MATRAN.map((col) => {
                        const val = hang[col];
                        const active =
                          locChePham === "HTTĐL" &&
                          locNhomMau === col &&
                          locTheTich === volKey;
                        return (
                          <td key={col} className="text-center">
                            <button
                              type="button"
                              onClick={() => {
                                locNhanhTuMaTran("HTTĐL", col, volKey);
                              }}
                              className={`w-full py-1.5 sm:py-2 rounded-xl text-sm sm:text-base font-black transition ${
                                active
                                  ? "bg-amber-600 text-white shadow-md"
                                  : val > 0
                                  ? "bg-white text-amber-950 border-2 border-amber-300 shadow-sm hover:bg-amber-100"
                                  : "bg-white/70 text-slate-300 border border-amber-100"
                              }`}
                            >
                              {val > 0 ? val : "–"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr>
                    <td className="py-1.5 px-1 text-[10px] sm:text-xs font-black uppercase text-amber-950">
                      Tổng
                    </td>
                    {CAC_COT_NHOM_MATRAN.map((col) => (
                      <td
                        key={col}
                        className="py-1.5 rounded-xl bg-amber-200/90 text-center text-xs sm:text-sm font-black text-amber-950"
                      >
                        {maTranChePham.httdl.tongTheoNhom[col]}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* === KHỐI 3 (3/12): TIỂU CẦU ĐỘNG THEO CAU_HINH_CHE_PHAM === */}
          <div className="xl:col-span-3 rounded-3xl p-3.5 sm:p-5 bg-gradient-to-br from-[#E9D5FF] via-[#F5F3FF] to-white border-2 border-violet-400 shadow-md flex flex-col justify-between space-y-3">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  locNhanhTuMaTran("TIEU_CAU_ALL", "ALL", "ALL");
                }}
                className="text-left group min-w-0"
              >
                <div className="text-sm sm:text-base font-black uppercase text-violet-950 group-hover:underline">
                  3. Tiểu Cầu (
                  {maTranChePham.danhSachTieuCau
                    .map((x) => x.maChePham)
                    .join(" / ") || "Tiểu Cầu"}
                  )
                </div>
                <div className="text-[11px] sm:text-xs font-extrabold text-violet-900 mt-0.5 leading-snug">
                  {maTranChePham.danhSachTieuCau
                    .map((x) => `${x.maChePham}: ${x.tong}`)
                    .join(" • ")}
                </div>
              </button>
              <span className="px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-xl sm:text-2xl font-black shadow-md shrink-0">
                {maTranChePham.tongTieuCau}
              </span>
            </div>

            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full border-separate border-spacing-1">
                <thead>
                  <tr>
                    <th className="py-1 px-1 text-left text-[10px] sm:text-xs font-black text-violet-950">
                      Loại
                    </th>
                    {CAC_COT_NHOM_MATRAN.map((col) => (
                      <th
                        key={col}
                        className="py-1 text-center text-xs sm:text-sm font-black text-violet-950"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {maTranChePham.danhSachTieuCau.map((tcRow) => (
                    <tr key={tcRow.maChePham}>
                      <td className="py-1.5 px-1 text-[10px] sm:text-xs font-black text-violet-950 whitespace-nowrap">
                        {tcRow.maChePham}
                      </td>
                      {CAC_COT_NHOM_MATRAN.map((col) => {
                        const val = tcRow.theoNhom[col];
                        const active =
                          locChePham.toUpperCase() ===
                            tcRow.maChePham.toUpperCase() && locNhomMau === col;
                        return (
                          <td key={col} className="text-center">
                            <button
                              type="button"
                              onClick={() => {
                                locNhanhTuMaTran(tcRow.maChePham, col, "ALL");
                              }}
                              className={`w-full py-1.5 sm:py-2 rounded-xl text-sm sm:text-base font-black transition ${
                                active
                                  ? "bg-violet-600 text-white shadow-md"
                                  : val > 0
                                  ? "bg-white text-violet-950 border-2 border-violet-300 shadow-sm hover:bg-violet-100"
                                  : "bg-white/70 text-slate-300 border border-violet-100"
                              }`}
                            >
                              {val > 0 ? val : "–"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="text-xs font-black text-violet-900 bg-violet-100/90 px-3 py-1.5 rounded-xl text-center">
              {maTranChePham.tongTieuCau > 0
                ? `⚡ Đang có ${maTranChePham.tongTieuCau} túi tiểu cầu — ưu tiên phát sớm`
                : "Hiện không có túi tiểu cầu tồn tủ"}
            </div>
          </div>
        </div>

        {maTranChePham.chePhamKhac.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-black uppercase text-emerald-900">
              Chế phẩm khác đang tồn:
            </span>
            {maTranChePham.chePhamKhac.map(([cp, cnt]) => (
              <button
                key={cp}
                type="button"
                onClick={() => {
                  locNhanhTuMaTran(cp, "ALL", "ALL");
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black shadow-xs transition hover:opacity-90 ${layStylePastelChePham(
                  cp,
                  chePhamConfig
                )}`}
              >
                {cp}: {cnt} túi
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ==================== 2. KHU VỰC NHẬP KHO (HIỆU ỨNG CHỚP & ÂM THANH WINDOWS / ANDROID / iOS) ==================== */}
      <div
        className={`${
          isMobileUserRestricted ? "order-1" : "order-2"
        } bg-white rounded-3xl p-3.5 sm:p-5 border-2 shadow-card space-y-3.5 sm:space-y-4 transition-all duration-200 ${lopVienChopQuet}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-emerald-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black uppercase text-slate-900">
                Nhập Kho Máu Siêu Tốc
              </h2>
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500">
                Chọn Đơn vị cung cấp 1 lần •{" "}
                <strong className="text-emerald-700">Khay Nhập Lô</strong> tự
                lưu bền vững &amp; tự gắn hậu tố khi trùng mã khác chế phẩm
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-emerald-50 p-1 rounded-2xl border border-emerald-200 w-full sm:w-auto">
            {(
              [
                ["QUET", "Quét Lẻ"],
                ["NHAP_LO", `Nhập Lô (${khayNhapLo.length})`],
                ["THU_CONG", "Thủ Công"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  moKhoaAmThanhYKhoa();
                  setCheDoNhap(k);
                }}
                className={`min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black transition text-center whitespace-nowrap ${
                  cheDoNhap === k
                    ? k === "NHAP_LO"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-emerald-600 text-white shadow-sm"
                    : "text-emerald-900 hover:bg-emerald-100/70"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50/70 to-lime-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <div className="text-xs font-bold text-emerald-950">
              Đơn vị cung cấp đang khóa:
              {khoaNguon.tienToDangKhoa && (
                <span className="ml-1.5 px-2 py-0.5 rounded-md bg-white border border-emerald-300 text-emerald-800 font-mono text-[11px]">
                  Tiền tố: {khoaNguon.tienToDangKhoa}
                </span>
              )}
            </div>
          </div>

          <select
            value={khoaNguon.maNguon}
            disabled={isSandboxMode}
            onChange={(e) => {
              setKhoaNguon({ maNguon: e.target.value, tienToDangKhoa: "" });
            }}
            className="w-full sm:w-80 px-3 py-2.5 rounded-xl border-2 border-emerald-300 bg-white text-xs font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-60"
          >
            {danhSachNguonHoatDong.map((n) => (
              <option key={n.maNguon} value={n.maNguon}>
                {n.tenDonVi} ({n.nhomBaoCao})
              </option>
            ))}
          </select>
        </div>

        {cheDoNhap === "QUET" || cheDoNhap === "NHAP_LO" ? (
          <div className="space-y-3">
            <form
              onSubmit={handleSubmitQuet}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <div className="relative flex-1">
                <ScanBarcode className="w-4 h-4 text-emerald-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={(el) => {
                    scanInputRef.current = el;
                  }}
                  type="text"
                  value={chuoiQuet}
                  disabled={isSandboxMode || dangLuu}
                  onFocus={() => {
                    moKhoaAmThanhYKhoa();
                  }}
                  onKeyDown={() => {
                    moKhoaAmThanhYKhoa();
                  }}
                  onChange={(e) => {
                    setChuoiQuet(e.target.value);
                  }}
                  placeholder={
                    cheDoNhap === "NHAP_LO"
                      ? "Bắn liên tục 30–50 túi vào Khay Nhập Lô..."
                      : "Bắn súng quét QR 8 trường hoặc gõ mã rồi Enter..."
                  }
                  className="w-full pl-10 pr-4 py-3 rounded-2xl border-2 border-emerald-200 focus:border-emerald-500 bg-emerald-50/30 focus:bg-white text-sm font-bold text-slate-900 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSandboxMode || dangLuu}
                  onClick={() => {
                    moKhoaAmThanhYKhoa();
                    setMoCamera(true);
                  }}
                  className="min-h-[46px] px-4 py-3 rounded-2xl bg-pink-100 hover:bg-pink-200 text-pink-900 border border-pink-300 text-xs font-black uppercase flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" />
                  <span>Camera Quét</span>
                </button>

                <button
                  type="submit"
                  disabled={isSandboxMode || dangLuu || !chuoiQuet.trim()}
                  className={`min-h-[46px] px-5 py-3 rounded-2xl hover:opacity-95 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 transition ${
                    cheDoNhap === "NHAP_LO"
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600"
                      : "bg-gradient-to-r from-emerald-500 to-teal-600"
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {cheDoNhap === "NHAP_LO"
                      ? "Thêm Vào Khay"
                      : dangLuu
                      ? "Đang lưu..."
                      : "Nhập Kho"}
                  </span>
                </button>
              </div>
            </form>

            {/* THẺ XÁC NHẬN TRỰC QUAN TỪNG TÚI VỪA QUÉT (RÕ RÀNG TRÊN CẢ PC & MOBILE) */}
            {phanHoiQuet && (
              <div
                className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-2.5 text-xs shadow-sm transition-all ${
                  phanHoiQuet.loai === "LOI"
                    ? "bg-rose-50 border-rose-400 text-rose-950"
                    : phanHoiQuet.loai === "CANH_BAO"
                    ? "bg-amber-50 border-amber-400 text-amber-950"
                    : "bg-emerald-50 border-emerald-400 text-emerald-950"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {phanHoiQuet.loai === "THANH_CONG" ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle
                      className={`w-5 h-5 shrink-0 ${
                        phanHoiQuet.loai === "LOI"
                          ? "text-rose-600"
                          : "text-amber-600"
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="font-black text-xs sm:text-sm truncate">
                      {phanHoiQuet.tieuDe}
                    </div>
                    {phanHoiQuet.chiTiet && (
                      <div className="text-[11px] font-bold opacity-90 truncate">
                        {phanHoiQuet.chiTiet}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPhanHoiQuet(null);
                  }}
                  className="p-1 rounded-lg hover:bg-black/5 shrink-0"
                  aria-label="Đóng thông báo quét"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {(cheDoNhap === "NHAP_LO" || khayNhapLo.length > 0) && (
              <div
                className={`p-3.5 sm:p-4 rounded-2xl border-2 space-y-3 transition-all duration-200 ${
                  chopKhayQuet === "THANH_CONG"
                    ? "bg-emerald-50/80 border-emerald-400 shadow-md"
                    : chopKhayQuet === "CANH_BAO"
                    ? "bg-amber-50/80 border-amber-400 shadow-md"
                    : chopKhayQuet === "LOI"
                    ? "bg-rose-50/80 border-rose-400 shadow-md"
                    : "bg-indigo-50/70 border-indigo-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs sm:text-sm font-black uppercase text-indigo-950">
                      Khay Nhập Lô Tạm ({khayNhapLo.length} túi sẵn sàng ghi
                      {khayNhapLo.length > MAX_BAGS_PER_BATCH_CHUNK
                        ? ` • tự chia ${Math.ceil(
                            khayNhapLo.length / MAX_BAGS_PER_BATCH_CHUNK
                          )} đợt`
                        : ""}
                      )
                    </div>
                    {khayNhapLo.length > 0 && (
                      <div className="text-[11px] font-bold text-indigo-800 mt-0.5 flex flex-wrap gap-2">
                        <span>
                          Chế phẩm:{" "}
                          {tomTatKhayLo.theoCP
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(" • ")}
                        </span>
                        <span>|</span>
                        <span>
                          Nhóm:{" "}
                          {tomTatKhayLo.theoNhom
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(" • ")}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {khayNhapLo.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Xóa sạch toàn bộ khay tạm?")) {
                            xoaSachKhayNhapLo();
                          }
                        }}
                        className="px-3 py-2.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black"
                      >
                        Xóa khay
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={
                        isSandboxMode || dangLuu || khayNhapLo.length === 0
                      }
                      onClick={() => {
                        void handleGhiCaLoLenKho();
                      }}
                      className="flex-1 sm:flex-none px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-emerald-600 hover:opacity-95 disabled:opacity-40 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {dangLuu
                          ? "Đang ghi cả lô..."
                          : `Ghi Cả Lô (${khayNhapLo.length} Túi)`}
                      </span>
                    </button>
                  </div>
                </div>

                {khayNhapLo.length === 0 ? (
                  <div className="py-4 text-center text-xs font-semibold text-indigo-700/80">
                    Bắn súng quét liên tiếp hoặc bật Camera liên tục — mỗi túi
                    vào khay tức thì trong 0,1 giây kèm âm bíp lớn, rung kép
                    &amp; chớp xác nhận, tự lưu an toàn nếu chuyển tab cấp máu
                    khẩn, xong bấm <strong>Ghi Cả Lô</strong> 1 lần duy nhất!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                    {khayNhapLo.map((m, idx) => (
                      <div
                        key={m.idTam}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-all ${
                          idx === 0 && chopKhayQuet === "THANH_CONG"
                            ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300 shadow-sm"
                            : "bg-white border-indigo-200"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-black text-slate-900 truncate">
                            #{khayNhapLo.length - idx}. {m.maTuiMau}
                          </div>
                          <div className="text-[10px] font-bold text-slate-500 truncate">
                            {m.loaiChePham} {m.theTich}ml • HSD:{" "}
                            {dinhDangNgayVN(m.hanSuDung)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-900 font-black">
                            {m.nhomMau}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              xoaMucKhayNhapLo(m.idTam);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitThuCong} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Mã Túi Máu *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    disabled={isSandboxMode}
                    value={formThuCong.maTuiMau}
                    onChange={(e) => {
                      setFormThuCong((prev) => ({
                        ...prev,
                        maTuiMau: e.target.value.toUpperCase(),
                      }));
                    }}
                    placeholder="VD: CD26-068367"
                    className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black uppercase bg-white"
                  />
                  <button
                    type="button"
                    disabled={isSandboxMode}
                    onClick={() => {
                      moKhoaAmThanhYKhoa();
                      setMoCamera(true);
                    }}
                    className="px-3 rounded-xl bg-pink-100 text-pink-800 border border-pink-200"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Loại Chế Phẩm *
                </label>
                <select
                  value={formThuCong.loaiChePham}
                  disabled={isSandboxMode}
                  onChange={(e) => {
                    const nextCp = e.target.value;
                    const cfg = danhSachChePhamHoatDong.find(
                      (c) => c.maChePham === nextCp
                    );
                    setFormThuCong((prev) => ({
                      ...prev,
                      loaiChePham: nextCp,
                      theTich: cfg?.theTichHopLe[0] || prev.theTich,
                    }));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                >
                  {danhSachChePhamHoatDong.map((cp) => (
                    <option key={cp.maChePham} value={cp.maChePham}>
                      {cp.tenHienThi}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Thể Tích (mL)
                </label>
                <select
                  value={formThuCong.theTich}
                  disabled={isSandboxMode}
                  onChange={(e) => {
                    setFormThuCong((prev) => ({
                      ...prev,
                      theTich: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                >
                  {theTichGoiYThuCong.map((v) => (
                    <option key={v} value={v}>
                      {v} mL
                    </option>
                  ))}
                  <option value="">Không ghi thể tích</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Nhóm Máu *
                </label>
                <select
                  value={formThuCong.nhomMau}
                  disabled={isSandboxMode}
                  onChange={(e) => {
                    setFormThuCong((prev) => ({
                      ...prev,
                      nhomMau: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                >
                  {DANH_SACH_NHOM_MAU.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Ngày Điều Chế
                </label>
                <input
                  type="date"
                  disabled={isSandboxMode}
                  value={formThuCong.ngayDieuChe}
                  onChange={(e) => {
                    setFormThuCong((prev) => ({
                      ...prev,
                      ngayDieuChe: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Hạn Sử Dụng *
                </label>
                <input
                  type="date"
                  required
                  disabled={isSandboxMode}
                  value={formThuCong.hanSuDung}
                  onChange={(e) => {
                    setFormThuCong((prev) => ({
                      ...prev,
                      hanSuDung: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Ghi chú thêm
                </label>
                <input
                  type="text"
                  disabled={isSandboxMode}
                  value={formThuCong.ghiChu}
                  onChange={(e) => {
                    setFormThuCong((prev) => ({
                      ...prev,
                      ghiChu: e.target.value,
                    }));
                  }}
                  placeholder="Ghi chú nguồn, tình trạng túi..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSandboxMode || dangLuu}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-black uppercase tracking-wider shadow-md"
            >
              {dangLuu ? "Đang lưu vào kho..." : "+ Lưu Túi Máu Vào Kho"}
            </button>
          </form>
        )}
      </div>

      {/* ==================== 3. DANH SÁCH TÚI MÁU CHIA 4 CỘT 4 NHÓM MÁU ==================== */}
      <div
        ref={(el) => {
          danhSachSectionRef.current = el;
        }}
        className="order-3 bg-white rounded-3xl p-3.5 sm:p-5 border-2 border-pink-100 shadow-card space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-pink-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tuKhoa}
              onChange={(e) => {
                setTuKhoa(e.target.value);
              }}
              placeholder="Tìm mã túi (gõ 4 số cuối), chế phẩm, đơn vị cung cấp, túi trả bù..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border-2 border-pink-200 bg-pink-50/30 focus:bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-pink-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {danhSachNutLocTrangThai.map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setLocTrangThai(k);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-black border transition ${
                  locTrangThai === k
                    ? k === "HET_DATE"
                      ? "bg-rose-700 text-white border-rose-700 shadow-sm"
                      : k === "CAN_DATE_5"
                      ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                      : k === "CAN_DATE_10"
                      ? "bg-amber-400 text-slate-950 border-amber-500 shadow-sm"
                      : k === "DOI_TRA"
                      ? "bg-violet-600 text-white border-violet-600 shadow-sm"
                      : k === "DA_XUAT"
                      ? "bg-fuchsia-600 text-white border-fuchsia-600 shadow-sm"
                      : "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}

            <select
              value={locChePham}
              onChange={(e) => {
                setLocChePham(e.target.value);
                setLocTheTich("ALL");
              }}
              className="px-3 py-2 rounded-xl border-2 border-pink-200 bg-pink-50/50 text-xs font-black text-slate-800"
            >
              <option value="ALL">Lọc chế phẩm: Tất cả</option>
              {danhSachChePhamLoc.map((maCp) => (
                <option key={maCp} value={maCp}>
                  {maCp}
                </option>
              ))}
              <option value="TIEU_CAU_ALL">Tất cả Tiểu Cầu (Nhóm TC)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Tổng hợp 4 cột nhóm máu: <strong>{tongTuiLoc}</strong> túi (
              {locTrangThai === "DA_XUAT" ? (
                <strong className="text-fuchsia-700">
                  Mới xuất trên cùng — Bấm ✏️ để Admin sửa giờ nhập/xuất
                </strong>
              ) : (
                <>
                  Ưu tiên đầu cột:{" "}
                  <strong className="text-rose-600">≤5n Nhấp nháy Đỏ</strong> ➔{" "}
                  <strong className="text-amber-700">
                    6–10n Nhấp nháy Vàng
                  </strong>{" "}
                  ➔ Xa date
                </>
              )}
              )
            </span>
            {dangCoBoLocPhu && (
              <button
                type="button"
                onClick={() => {
                  setLocChePham("ALL");
                  setLocTheTich("ALL");
                  setLocNhomMau("ALL");
                }}
                className="px-2.5 py-0.5 rounded-lg bg-pink-100 hover:bg-pink-200 text-pink-900 font-black"
              >
                Đang lọc: {locChePham !== "ALL" ? locChePham : ""}{" "}
                {locTheTich !== "ALL" ? `${locTheTich}mL` : ""}{" "}
                {locNhomMau !== "ALL" ? locNhomMau : ""} ✕ Bỏ lọc
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {CAU_HINH_4_COT_NHOM.map((cot) => {
            const dsTuiCot = bonCotTheoNhom[cot.nhom];
            const soAn = Math.max(0, dsTuiCot.length - MAX_CARDS_PER_COLUMN);
            return (
              <div
                key={cot.nhom}
                className={`rounded-3xl border-2 ${cot.colBorder} ${cot.colBg} overflow-hidden flex flex-col`}
              >
                <div
                  className={`bg-gradient-to-r ${cot.headerGrad} px-4 py-2.5 flex items-center justify-between`}
                >
                  <span className="text-sm font-black tracking-wide">
                    {cot.tieuDe}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-white text-xs font-black">
                    {dsTuiCot.length} túi
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 max-h-[560px] overflow-y-auto">
                  {dsTuiCot.length === 0 ? (
                    <div className="py-8 text-center text-xs font-semibold text-slate-400">
                      Trống
                    </div>
                  ) : (
                    <>
                      {dsTuiCot.slice(0, MAX_CARDS_PER_COLUMN).map((t) => {
                        const capHsd = phanCapCanhBaoHanSuDung(t.hanSuDung);
                        const nguonNhap = phanLoaiNguonNhapTui(t);
                        const laTon =
                          t.trangThai === "Tồn Kho" ||
                          t.trangThai === "Đổi Trả";
                        const laRhAm = t.nhomMau.endsWith("-");
                        const dangChoOutbox = maTuiDangChoOutbox.has(
                          t.maTuiMau.trim().toUpperCase()
                        );
                        const duocPhepSua =
                          !isMobileUserRestricted &&
                          !isSandboxMode &&
                          !dangChoOutbox &&
                          (t.trangThai === "Đổi Trả" || isAdmin);

                        const cardAlertClass =
                          laTon && capHsd.cap === "HET_HAN"
                            ? "bg-rose-100 border-rose-600 ring-2 ring-rose-300"
                            : laTon && capHsd.cap === "CAN_5_NGAY"
                            ? "orio-blink-red border-rose-500"
                            : laTon && capHsd.cap === "CAN_10_NGAY"
                            ? "orio-blink-yellow border-amber-500"
                            : "bg-white border-white hover:border-sky-300";

                        const hsdBarClass =
                          laTon && capHsd.cap === "HET_HAN"
                            ? "bg-rose-700 text-white"
                            : laTon && capHsd.cap === "CAN_5_NGAY"
                            ? "bg-rose-600 text-white"
                            : laTon && capHsd.cap === "CAN_10_NGAY"
                            ? "bg-amber-400 text-slate-950"
                            : "bg-slate-100 text-slate-800";

                        return (
                          <div
                            key={t.maTuiMau}
                            className={`rounded-2xl p-3 border-2 transition space-y-2 shadow-sm ${cardAlertClass}`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0">
                                <div className="text-sm font-black font-mono text-slate-900 truncate flex items-center gap-1.5">
                                  <span>{t.maTuiMau}</span>
                                  {dangChoOutbox && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-sans text-[9px] font-black uppercase shrink-0">
                                      ⏳ Outbox
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 flex-wrap mt-0.5">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-black ${layStylePastelChePham(
                                      t.loaiChePham
                                    )}`}
                                  >
                                    {chuanHoaLoaiChePham(t.loaiChePham)}
                                    {t.theTich ? ` • ${t.theTich}ml` : ""}
                                  </span>
                                  {nguonNhap.loai !== "NHAP_MOI" && (
                                    <span
                                      title={
                                        nguonNhap.maTuiGoc
                                          ? `${nguonNhap.nhanNgan} cho mã ${nguonNhap.maTuiGoc}`
                                          : nguonNhap.nhanNgan
                                      }
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black border ${
                                        nguonNhap.loai === "TRA_BU_DOI"
                                          ? "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300"
                                          : "bg-violet-100 text-violet-900 border-violet-300"
                                      }`}
                                    >
                                      {nguonNhap.nhanNgan}
                                    </span>
                                  )}
                                  {t.trangThai !== "Tồn Kho" && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${layStylePastelTrangThai(
                                        t.trangThai
                                      )}`}
                                    >
                                      {t.trangThai}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-xl text-xs font-black shrink-0 ${
                                  laRhAm
                                    ? "bg-sky-600 text-white ring-2 ring-sky-200"
                                    : cot.badgeCls
                                }`}
                              >
                                {t.nhomMau}
                              </span>
                            </div>

                            {locTrangThai === "DA_XUAT" ? (
                              <div className="px-2.5 py-1.5 rounded-xl bg-fuchsia-50 border border-fuchsia-200 text-[11px] font-bold text-fuchsia-950 space-y-0.5">
                                <div className="break-words font-black orio-vn-name">
                                  BN: {chuanHoaChuoiVN(t.hoTenMaBN || "---")} (
                                  {chuanHoaChuoiVN(t.donViNhan)})
                                </div>
                                <div className="font-mono text-[10px]">
                                  Xuất: {t.thoiGianXuat || "---"}
                                </div>
                              </div>
                            ) : (
                              <div
                                className={`px-2.5 py-1 rounded-xl text-xs font-black flex items-center justify-between gap-1.5 ${hsdBarClass}`}
                              >
                                <span>HSD: {dinhDangNgayVN(t.hanSuDung)}</span>
                                {laTon && capHsd.cap === "HET_HAN" ? (
                                  <span className="text-[10px] uppercase">
                                    QUÁ HẠN
                                  </span>
                                ) : laTon && capHsd.cap === "CAN_5_NGAY" ? (
                                  <span className="text-[10px] uppercase">
                                    🚨 Còn {capHsd.soNgayConLai}n
                                  </span>
                                ) : laTon && capHsd.cap === "CAN_10_NGAY" ? (
                                  <span className="text-[10px] uppercase">
                                    ⚠️ Còn {capHsd.soNgayConLai}n
                                  </span>
                                ) : null}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/70">
                              <span className="text-[10px] font-semibold text-slate-600 truncate">
                                {chuanHoaChuoiVN(t.donViCungCap)
                                  .replace("BV Huyết Học - Truyền Máu ", "")
                                  .replace("Trung Tâm Truyền Máu ", "") ||
                                  t.maTienTo}
                              </span>

                              <div className="flex items-center gap-1 shrink-0">
                                {!isMobileUserRestricted &&
                                  laTon &&
                                  !isSandboxMode &&
                                  !dangChoOutbox && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        chuyenSangCapPhatTui(t.maTuiMau);
                                      }}
                                      className="px-2 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[10px] font-black"
                                    >
                                      Phát →
                                    </button>
                                  )}
                                {duocPhepSua && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      moModalSuaTui(t);
                                    }}
                                    className="p-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900"
                                    title="Sửa thông tin & thời gian túi máu"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {!isMobileUserRestricted &&
                                  laTon &&
                                  capHsd.cap === "HET_HAN" &&
                                  !isSandboxMode &&
                                  !dangChoOutbox && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void handleDanhDauHetHan(t);
                                      }}
                                      className="p-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700"
                                      title="Chốt Hết Hạn / Hủy"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {/* D-04: Chỉ báo minh bạch khi cột có nhiều hơn 80 túi */}
                      {soAn > 0 && (
                        <div className="p-2.5 rounded-xl bg-white/90 border border-slate-200 text-[11px] font-bold text-slate-600 text-center">
                          Đang hiển thị {MAX_CARDS_PER_COLUMN}/{dsTuiCot.length}{" "}
                          túi đầu tiên (FEFO). Dùng ô tìm kiếm hoặc bộ lọc chế
                          phẩm để xem thêm <strong>{soAn}</strong> túi còn lại.
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================== 4. CUỐI TAB KHO MÁU: DASHBOARD BIỂU ĐỒ TÁCH BẠCH (PC & ADMIN) ==================== */}
      {!isMobileUserRestricted && (
        <div className="order-4 rounded-[28px] p-4 sm:p-5 bg-gradient-to-br from-[#E0F7FA] via-[#FFF8E7] to-[#FFE8DF] border-2 border-cyan-300/90 shadow-soft space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-cyan-200/80 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 text-white flex items-center justify-center shadow-md shrink-0">
                <Sun className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase text-slate-900">
                  Dashboard Hoạt Động &amp; Thống Kê Biểu Đồ Thời Gian Thực
                </h2>
                <p className="text-xs font-bold text-cyan-900">
                  Tách bạch Nhập mới / Trả bù • Phát thực tế / Mượn-Đổi BM.04 •
                  Top 5 Khoa nội viện • Top 3 Ngoại viện
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["HOM_NAY", "Hôm nay"],
                  ["TUAN_NAY", "7 ngày"],
                  ["THANG_NAY", "Tháng này"],
                  ["QUY_NAY", "Quý này"],
                  ["SAU_THANG", "6 tháng"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    apDungPresetDash(k);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border transition ${
                    presetDash === k
                      ? "bg-gradient-to-r from-cyan-600 to-sky-600 text-white border-cyan-600 shadow-sm"
                      : "bg-white/90 text-cyan-950 border-cyan-200 hover:bg-cyan-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center bg-white/90 p-3.5 rounded-2xl border border-cyan-200">
            <div className="lg:col-span-5 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-cyan-700 shrink-0" />
              <div className="flex-1">
                <label className="block text-[10px] font-black uppercase text-cyan-800">
                  Từ Ngày Giờ
                </label>
                <input
                  type="datetime-local"
                  value={dashTuNgayGio}
                  onChange={(e) => {
                    setPresetDash("TUY_CHINH");
                    setDashTuNgayGio(e.target.value);
                  }}
                  className="w-full px-3 py-1.5 rounded-xl border border-cyan-300 bg-cyan-50/40 text-xs font-black text-slate-900"
                />
              </div>
            </div>

            <div className="lg:col-span-5 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-orange-600 shrink-0" />
              <div className="flex-1">
                <label className="block text-[10px] font-black uppercase text-orange-800">
                  Đến Ngày Giờ
                </label>
                <input
                  type="datetime-local"
                  value={dashDenNgayGio}
                  onChange={(e) => {
                    setPresetDash("TUY_CHINH");
                    setDashDenNgayGio(e.target.value);
                  }}
                  className="w-full px-3 py-1.5 rounded-xl border border-orange-300 bg-orange-50/40 text-xs font-black text-slate-900"
                />
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              {!isSandboxMode && (
                <button
                  type="button"
                  disabled={dangTaiLichSuXa}
                  onClick={() => {
                    void handleTaiThemLichSuSheet();
                  }}
                  className="w-full py-2.5 px-2.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-900 border border-indigo-300 text-[11px] font-black"
                  title="Tải thêm lịch sử xa hơn 6 tháng từ Google Sheets"
                >
                  {dangTaiLichSuXa ? "Đang tải..." : "↻ Tải đủ từ Sheet"}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-8">
              <BieuDoDuongXuHuong14Ngay
                khoMau={khoMau}
                ngayThamChieu={ngayLamViec}
              />
            </div>
            <div className="xl:col-span-4 bg-white/95 rounded-3xl p-4 border-2 border-cyan-200 shadow-sm flex flex-col justify-center gap-3">
              <BieuDoDonutPastel
                tieuDe="Tỷ Lệ Phân Phiếu (Đã Xuất)"
                nhanA="Bảo Hiểm"
                giaTriA={thongKeBieuDoKho.soBH}
                mauA="#06b6d4"
                nhanB="Viện Phí"
                giaTriB={thongKeBieuDoKho.soVP}
                mauB="#f59e0b"
              />
              <BieuDoDonutPastel
                tieuDe="Tỷ Lệ Tuyến Nhận (Đã Xuất)"
                nhanA="Nội Viện"
                giaTriA={thongKeBieuDoKho.soNoiVien}
                mauA="#10b981"
                nhanB="Nhượng Ngoại Viện"
                giaTriB={thongKeBieuDoKho.soNgoaiVien}
                mauB="#6366f1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white/95 rounded-3xl p-4 sm:p-5 border-2 border-sky-200 shadow-sm flex flex-col justify-between space-y-4">
              <h3 className="text-sm font-black uppercase text-sky-950 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-sky-600" /> Nhập Mới vs Phát
                Thực Tế
              </h3>

              <div className="grid grid-cols-2 gap-4 items-end h-44 pt-4 px-2">
                <div className="flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="text-2xl font-black text-teal-700">
                    {thongKeBieuDoKho.tongNhapMoi}
                  </span>
                  <div className="w-full max-w-[84px] h-28 bg-teal-50 rounded-2xl border border-teal-200 flex items-end overflow-hidden p-1">
                    <div
                      className="w-full rounded-xl bg-gradient-to-t from-teal-500 to-cyan-400 transition-all duration-500"
                      style={{
                        height: `${Math.max(
                          10,
                          Math.round(
                            (thongKeBieuDoKho.tongNhapMoi / maxNhapPhatTong) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-black uppercase text-teal-900">
                    Nhập Mới
                  </span>
                  {thongKeBieuDoKho.tongTraBu > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-900 text-[10px] font-black">
                      +{thongKeBieuDoKho.tongTraBu} trả bù
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="text-2xl font-black text-rose-600">
                    {thongKeBieuDoKho.tongPhat}
                  </span>
                  <div className="w-full max-w-[84px] h-28 bg-rose-50 rounded-2xl border border-rose-200 flex items-end overflow-hidden p-1">
                    <div
                      className="w-full rounded-xl bg-gradient-to-t from-rose-500 to-orange-400 transition-all duration-500"
                      style={{
                        height: `${Math.max(
                          10,
                          Math.round(
                            (thongKeBieuDoKho.tongPhat / maxNhapPhatTong) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-black uppercase text-rose-900">
                    Tổng Phát
                  </span>
                  {thongKeBieuDoKho.tongMuonDoi > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[10px] font-black">
                      Mượn/Đổi: {thongKeBieuDoKho.tongMuonDoi}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white/95 rounded-3xl p-4 sm:p-5 border-2 border-teal-200 shadow-sm space-y-3">
              <h3 className="text-sm font-black uppercase text-teal-950 flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-teal-600" /> Máu Nhập Mới
                Các Loại ({thongKeBieuDoKho.tongNhapMoi})
              </h3>
              {thongKeBieuDoKho.nhapTheoLoai.length === 0 ? (
                <div className="py-8 text-center text-xs font-semibold text-slate-400">
                  Chưa có lượt nhập kho mới trong khoảng lọc.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                  {thongKeBieuDoKho.nhapTheoLoai.map(([loai, cnt]) => {
                    const pct = Math.round((cnt / maxNhapLoai) * 100);
                    return (
                      <div key={loai} className="space-y-1">
                        <div className="flex justify-between text-xs font-black">
                          <span className="text-slate-800">{loai}</span>
                          <span className="text-teal-700">{cnt} túi</span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-teal-50 overflow-hidden border border-teal-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-teal-400 to-cyan-500"
                            style={{ width: `${Math.max(8, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {thongKeBieuDoKho.tongTraBu > 0 && (
                <div className="p-2.5 rounded-2xl bg-violet-50 border border-violet-200 text-[11px] font-bold text-violet-950 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="uppercase font-black">
                      Nhận Máu Trả Bù
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-violet-600 text-white font-black">
                      +{thongKeBieuDoKho.tongTraBu}
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-violet-800">
                    Bù cho mượn: <strong>{thongKeBieuDoKho.soTraBuMuon}</strong>{" "}
                    • Bù đổi trả: <strong>{thongKeBieuDoKho.soTraBuDoi}</strong>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white/95 rounded-3xl p-4 sm:p-5 border-2 border-orange-200 shadow-sm space-y-3">
              <h3 className="text-sm font-black uppercase text-orange-950 flex items-center gap-2">
                <Droplets className="w-5 h-5 text-orange-500" /> Máu Phát Thực
                Tế ({thongKeBieuDoKho.tongPhat})
              </h3>
              {thongKeBieuDoKho.phatTheoLoai.length === 0 ? (
                <div className="py-8 text-center text-xs font-semibold text-slate-400">
                  Chưa có lượt phát máu thực tế trong khoảng lọc.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                  {thongKeBieuDoKho.phatTheoLoai.map(([loai, cnt]) => {
                    const pct = Math.round((cnt / maxPhatLoai) * 100);
                    return (
                      <div key={loai} className="space-y-1">
                        <div className="flex justify-between text-xs font-black">
                          <span className="text-slate-800">{loai}</span>
                          <span className="text-rose-600">{cnt} túi</span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-orange-50 overflow-hidden border border-orange-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-orange-400 to-rose-500"
                            style={{ width: `${Math.max(8, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {thongKeBieuDoKho.tongMuonDoi > 0 && (
                <div className="p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-950">
                  BM.04 tách riêng: Cho mượn (
                  <strong>{thongKeBieuDoKho.soChoMuon}</strong>) • Đổi trả (
                  <strong>{thongKeBieuDoKho.soDoiTra}</strong>)
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white/95 rounded-3xl p-4 sm:p-5 border-2 border-sky-200 shadow-sm space-y-3">
              <h3 className="text-sm font-black uppercase text-sky-950 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" /> Top 5 Khoa Truyền
                Máu Nhiều Nhất
              </h3>

              {thongKeBieuDoKho.top5KhoaNoiVien.length === 0 ? (
                <div className="py-8 text-center text-xs font-semibold text-slate-400">
                  Chưa phát sinh lượt truyền máu nội viện trong khoảng lọc.
                </div>
              ) : (
                <div className="space-y-3">
                  {thongKeBieuDoKho.top5KhoaNoiVien.map(([khoa, cnt], idx) => {
                    const pct = Math.round((cnt / maxTopKhoa) * 100);
                    const barColors = [
                      "from-amber-400 to-orange-500",
                      "from-sky-400 to-blue-500",
                      "from-emerald-400 to-teal-500",
                      "from-violet-400 to-purple-500",
                      "from-pink-400 to-rose-500",
                    ];
                    return (
                      <div key={khoa} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-black">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                                idx === 0
                                  ? "bg-amber-400 text-slate-950"
                                  : "bg-sky-100 text-sky-900"
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span className="text-slate-900 truncate">
                              {khoa}
                            </span>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-lg bg-sky-100 text-sky-900 font-black shrink-0">
                            {cnt} đơn vị
                          </span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${
                              barColors[idx] || barColors[0]
                            }`}
                            style={{ width: `${Math.max(10, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white/95 rounded-3xl p-4 sm:p-5 border-2 border-amber-200 shadow-sm space-y-3">
              <div>
                <h3 className="text-sm font-black uppercase text-amber-950 flex items-center gap-2">
                  <Award className="w-5 h-5 text-orange-500" /> Top 3 Đơn Vị
                  Ngoại Viện Lấy Máu Nhiều Nhất
                </h3>
                <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                  Chỉ xếp hạng máu nhượng / phát ngoại viện thực tế (Đã Xuất —
                  không tính mượn hay đổi trả)
                </p>
              </div>

              {thongKeBieuDoKho.top3NgoaiVien.length === 0 ? (
                <div className="py-6 text-center text-xs font-semibold text-slate-400">
                  Chưa có đơn vị ngoại viện lấy máu nhượng trong khoảng lọc.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {thongKeBieuDoKho.top3NgoaiVien.map(([dv, st], idx) => {
                    const pct = Math.round((st.tong / maxTopNgoai) * 100);
                    return (
                      <div
                        key={dv}
                        className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50/60 to-white border border-amber-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 rounded-lg bg-orange-500 text-white text-xs font-black shrink-0">
                              Top {idx + 1}
                            </span>
                            <span className="text-xs sm:text-sm font-black text-slate-900 truncate">
                              {dv}
                            </span>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-xl bg-rose-600 text-white text-xs font-black shrink-0">
                            {st.tong} túi
                          </span>
                        </div>

                        <div className="w-full h-2.5 rounded-full bg-white overflow-hidden border border-amber-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                            style={{ width: `${Math.max(12, pct)}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {Object.entries(st.chiTiet).map(([loai, sl]) => (
                            <span
                              key={loai}
                              className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[10px] font-black text-amber-950"
                            >
                              {loai}: {sl}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {thongKeBieuDoKho.muonDoiTheoDonVi.length > 0 && (
                <div className="pt-2.5 border-t border-amber-200/80 space-y-1.5">
                  <div className="text-[11px] font-black uppercase text-indigo-900 flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Cho Mượn &amp; Đổi Trả — BM.04 (Tách riêng)</span>
                  </div>
                  <div className="space-y-1.5">
                    {thongKeBieuDoKho.muonDoiTheoDonVi.map(([dv, st]) => (
                      <div
                        key={dv}
                        className="px-2.5 py-1.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="font-bold text-slate-800 truncate orio-vn-name">
                          {dv}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {st.muon > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-black">
                              Mượn: {st.muon}
                            </span>
                          )}
                          {st.doi > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[10px] font-black">
                              Đổi trả: {st.doi}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CAMERA & CÁC MODAL */}
      <MayQuetMaVach
        dangMo={moCamera}
        tieuDe={
          cheDoNhap === "NHAP_LO"
            ? "Quét Liên Tục Vào Khay Nhập Lô"
            : "Quét Mã Túi Máu Nhập Kho (1 Túi)"
        }
        cheDoLienTuc={cheDoNhap === "NHAP_LO"}
        cheDoMacDinh="QR"
        tatAmMacDinh={true}
        thongBaoPhanHoi={phanHoiQuet}
        demSoLuongQuet={cheDoNhap === "NHAP_LO" ? khayNhapLo.length : undefined}
        onQuetThanhCong={(code) => {
          void xuLyChuoiQuetVaoKho(code);
        }}
        onDong={() => {
          setMoCamera(false);
        }}
      />

      {yeuCauDoiNguon && (
        <div className="no-print fixed inset-0 z-[68] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border-2 border-amber-400 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase text-slate-900">
                  Phát Hiện Thay Đổi Đơn Vị Cấp Phát Máu!
                </h3>
                <p className="text-xs font-semibold text-slate-600 mt-1 leading-relaxed">
                  Tiền tố mã túi vừa đổi từ{" "}
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono font-black text-slate-900">
                    {yeuCauDoiNguon.tienToCu}
                  </span>{" "}
                  ➔{" "}
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 font-mono font-black text-amber-900">
                    {yeuCauDoiNguon.tienToMoi}
                  </span>{" "}
                  (Mã túi:{" "}
                  <strong>{yeuCauDoiNguon.duLieuQuetChoLuu.maTuiMau}</strong>).
                  Đề nghị bạn chọn lại đơn vị mới trước khi tiếp tục!
                </p>
              </div>
            </div>

            <select
              value={maNguonChonTrongModal}
              onChange={(e) => {
                setMaNguonChonTrongModal(e.target.value);
              }}
              className="w-full px-3.5 py-3 rounded-2xl border-2 border-amber-300 bg-amber-50/40 text-xs font-black text-slate-900"
            >
              {danhSachNguonHoatDong.map((n) => (
                <option key={n.maNguon} value={n.maNguon}>
                  {n.tenDonVi} ({n.nhomBaoCao})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setYeuCauDoiNguon(null);
                  setChuoiQuet("");
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black"
              >
                Hủy túi này
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleXacNhanDoiNguon();
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-md"
              >
                <CheckCircle2 className="w-4 h-4" /> Xác Nhận &amp;{" "}
                {yeuCauDoiNguon.choKhayLo ? "Vào Khay" : "Lưu"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL SỬA TÚI MÁU ==================== */}
      {tuiDangSua && (
        <div className="no-print fixed inset-0 z-[66] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleLuuSuaTui}
            className="bg-white rounded-3xl max-w-lg w-full p-5 border-2 border-amber-300 shadow-2xl space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black uppercase text-slate-900">
                  Cập Nhật Túi Máu: {tuiDangSua.maTuiMau}
                </h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  Ghi đè trực tiếp dữ liệu túi ({tuiDangSua.trangThai})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTuiDangSua(null);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {nguonNhapTuiDangSua && nguonNhapTuiDangSua.loai !== "NHAP_MOI" && (
              <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-[11px] font-bold text-violet-950">
                🔒 Nguồn gốc <strong>{nguonNhapTuiDangSua.nhanNgan}</strong>
                {nguonNhapTuiDangSua.maTuiGoc
                  ? ` (từ túi gốc ${nguonNhapTuiDangSua.maTuiGoc})`
                  : ""}{" "}
                được khóa bảo toàn tự động ở máy chủ kể cả khi sửa ghi chú.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Đơn Vị Cung Cấp
                </label>
                <select
                  value={formSua.donViCungCap}
                  onChange={(e) => {
                    const dv = e.target.value;
                    const found = danhSachNguonHoatDong.find(
                      (n) => n.tenDonVi === dv
                    );
                    setFormSua((prev) => ({
                      ...prev,
                      donViCungCap: dv,
                      nhomNguonBaoCao:
                        found?.nhomBaoCao || prev.nhomNguonBaoCao,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {danhSachNguonHoatDong.map((n) => (
                    <option key={n.maNguon} value={n.tenDonVi}>
                      {n.tenDonVi}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Loại Chế Phẩm
                </label>
                <select
                  value={formSua.loaiChePham}
                  onChange={(e) => {
                    setFormSua((prev) => ({
                      ...prev,
                      loaiChePham: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {danhSachChePhamHoatDong.map((c) => (
                    <option key={c.maChePham} value={c.maChePham}>
                      {c.maChePham}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Thể Tích (mL)
                </label>
                <input
                  type="text"
                  value={formSua.theTich}
                  onChange={(e) => {
                    setFormSua((prev) => ({
                      ...prev,
                      theTich: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Nhóm Máu
                </label>
                <select
                  value={formSua.nhomMau}
                  onChange={(e) => {
                    setFormSua((prev) => ({
                      ...prev,
                      nhomMau: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {DANH_SACH_NHOM_MAU.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Trạng Thái
                </label>
                <select
                  value={formSua.trangThai}
                  onChange={(e) => {
                    setFormSua((prev) => ({
                      ...prev,
                      trangThai: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  <option value="Tồn Kho">Tồn Kho</option>
                  <option value="Đổi Trả">Đổi Trả</option>
                  {tuiDangSua.trangThai === "Đã Xuất" && (
                    <option value="Đã Xuất">Đã Xuất</option>
                  )}
                  <option value="Hết Hạn">Hết Hạn</option>
                  <option value="Đã Hủy">Đã Hủy</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Ngày Điều Chế
                </label>
                <input
                  type="date"
                  value={formSua.ngayDieuChe}
                  onChange={(e) => {
                    setFormSua((prev) => ({
                      ...prev,
                      ngayDieuChe: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Hạn Sử Dụng
                </label>
                <input
                  type="date"
                  value={formSua.hanSuDung}
                  onChange={(e) => {
                    setFormSua((prev) => ({
                      ...prev,
                      hanSuDung: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>

              {isAdmin && (
                <div className="sm:col-span-2 p-3 rounded-2xl bg-fuchsia-50/80 border-2 border-fuchsia-200 space-y-2.5">
                  <div className="text-[11px] font-black uppercase text-fuchsia-900 flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4 text-fuchsia-600" />
                    <span>
                      Đặc Quyền Admin: Chỉnh Ngày – Giờ Nhập / Xuất (ISO 15189)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-fuchsia-900 mb-1">
                        Thời Gian Nhập Kho
                      </label>
                      <input
                        type="datetime-local"
                        value={formSua.thoiGianNhapLocal}
                        onChange={(e) => {
                          setFormSua((prev) => ({
                            ...prev,
                            thoiGianNhapLocal: e.target.value,
                          }));
                        }}
                        className="w-full px-2.5 py-2 rounded-xl border border-fuchsia-300 bg-white text-xs font-black text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-fuchsia-900 mb-1">
                        Thời Gian Cấp Phát (Nếu đã xuất)
                      </label>
                      <input
                        type="datetime-local"
                        value={formSua.thoiGianXuatLocal}
                        onChange={(e) => {
                          setFormSua((prev) => ({
                            ...prev,
                            thoiGianXuatLocal: e.target.value,
                          }));
                        }}
                        className="w-full px-2.5 py-2 rounded-xl border border-fuchsia-300 bg-white text-xs font-black text-slate-900"
                      />
                    </div>
                  </div>

                  {daThayDoiGioAdmin && (
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black uppercase text-rose-700">
                        Lý Do Điều Chỉnh Ngày – Giờ * (Bắt buộc lưu AUDIT_LOGS)
                      </label>
                      <input
                        type="text"
                        required
                        value={formSua.lyDoDieuChinhGio}
                        onChange={(e) => {
                          setFormSua((prev) => ({
                            ...prev,
                            lyDoDieuChinhGio: e.target.value,
                          }));
                        }}
                        placeholder="VD: Cấp cứu cúp điện 15p nhập bù theo phiếu giấy..."
                        className="w-full px-3 py-2 rounded-xl border-2 border-rose-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-rose-500"
                      />
                      <div className="text-[10px] font-bold text-fuchsia-900">
                        ℹ️ Hệ thống sẽ tự gắn dấu vết{" "}
                        <code className="font-mono bg-white px-1 rounded">
                          [AMENDED_BY_ADMIN]
                        </code>{" "}
                        vào lịch sử bàn giao nếu ngày bị sửa đã chốt Ca 4 để đối
                        chiếu lại BM.02.
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Ghi Chú
                </label>
                <input
                  type="text"
                  value={formSua.ghiChu}
                  onChange={(e) => {
                    setFormSua((prev) => ({ ...prev, ghiChu: e.target.value }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setTuiDangSua(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={dangCapNhatSua}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase"
              >
                {dangCapNhatSua ? "Đang lưu..." : "Lưu Ghi Đè"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default KhoMauVaNhapKho;
