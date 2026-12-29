/**
 * ============================================================================
 *  PHÂN HỆ 2: CẤP PHÁT MÁU AN TOÀN • NHẬT KÝ 4 CỘT • DASHBOARD (V4.3.4-LTS)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (Lọc Nhanh & Hậu Tố Chế Phẩm Động 100% Theo Tab 7.2):
 *    + Dùng chung taoHauToChePham & boHauToChePham động từ NghiepVuAnToanMau.ts
 *    + Nút lọc nhanh danh sách chọn túi FEFO sinh động theo toàn bộ chế phẩm
 *      thực tế đang tồn kho (KHC, HTTĐL, KTCPOOL, KTCKIT, KTCM và mã mới thêm)
 *      xếp chuẩn nhóm qua soSanhChePhamVaTheTich()
 *  - Bảo toàn V4.2.7 (Đồng bộ Phương án 1 hậu tố -HT/-PL/-KIT/-KHC & Âm thanh):
 *    1. timVaChonTui(): Quét QR ưu tiên khớp MaVachQuet & hậu tố chế phẩm
 *       (-HT/-PL/-KIT/-KHC); gõ 4 số cuối hoặc mã gốc tự chọn nếu chỉ có 1 túi
 *       sẵn sàng, nếu có >=2 chế phẩm cùng tồn tủ -> nhắc chọn trực tiếp trong
 *       danh sách FEFO bên dưới (tuyệt đối không phát nhầm chế phẩm)
 *    2. Kiểm tra Outbox / Hàng đợi Tab 3 trên chính xác mã túi đã phân định;
 *       gọi moKhoaAmThanhYKhoa() & truyền demSoLuongQuet cho MayQuetMaVach
 *  - Bảo toàn 100%: V4.2.6 Dashboard tách bạch Nhập mới / Trả bù & Phát /
 *    Mượn-Đổi BM.04, nút Máu nhượng ngoại viện ↔ Cấp cứu KHÔNG XÁC ĐỊNH,
 *    chế độ Nhiều túi (1 BN), phân ca thực tế HOAN_THANH & Hoàn trả 30 phút
 * ============================================================================
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Eraser,
  Layers,
  PackageCheck,
  PieChart,
  Printer,
  RotateCcw,
  ScanBarcode,
  Search,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import {
  DANH_SACH_ABO,
  DANH_SACH_BENH_VIEN_NGOAI_VIEN,
  DANH_SACH_KHOA_NOI_VIEN,
  DANH_SACH_RH,
  THONG_TIN_4_CA,
  layStylePastelChePham,
  layStylePastelTrangThai,
} from "../cauHinh/HangSoHeThong";
import type {
  PhieuCapPhatChoChot,
  SoCaTruc,
  TuiMau,
} from "../cauHinh/KieuDuLieu";
import { moKhoaAmThanhYKhoa, phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import {
  chuanHoaChuoiVN,
  congNgayIso,
  dinhDangNgayVN,
  layGioTinCay,
  layThanhPhanGioVN,
  pad2,
} from "../dichVu/KetNoiApi";
import {
  boHauToChePham,
  bocTachMaVachTuiMau,
  chuanHoaLoaiChePham,
  kiemTraHanSuDung,
  kiemTraTuongThichTruyenMau,
  taoHauToChePham,
} from "../dichVu/NghiepVuAnToanMau";
import {
  chuyenEmailSangTenNV,
  laTrangThaiDaRoiKho,
  laTrangThaiPhatThucTe,
  parseVnDateTimeToMs,
  phanLoaiNguonNhapTui,
  phanLoaiXuatKhoTui,
  soSanhChePhamVaTheTich,
  tinhBangRanhGioi4CaTrongNgay,
  xacDinhCaTrongNgayTheoBanGiao,
  xacDinhCaTrucTuThoiGian,
} from "../dichVu/TinhToanBaoCao";
import { BieuDoDonutPastel } from "../thanhPhanDungChung/BieuDoDashboard";
import { MayQuetMaVach } from "../thanhPhanDungChung/MayQuetMaVach";

const MAX_QUICK_PICK_BAGS = 40;
const MAX_DISPENSED_PER_COL = 60;

type NhomCot4 = "O" | "B" | "A" | "AB";
type BoLocCaNhatKy = "ALL" | SoCaTruc;
type LocChePhamChonNhanh = string;

const CAU_HINH_4_COT_NHAT_KY: ReadonlyArray<{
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
    headerGrad: "from-orange-500 to-rose-500 text-white",
    colBg: "bg-orange-50/45",
    colBorder: "border-orange-200",
    badgeCls: "bg-rose-500 text-white",
  },
  {
    nhom: "B",
    tieuDe: "NHÓM B",
    headerGrad: "from-cyan-500 to-sky-500 text-white",
    colBg: "bg-cyan-50/45",
    colBorder: "border-cyan-200",
    badgeCls: "bg-cyan-600 text-white",
  },
  {
    nhom: "A",
    tieuDe: "NHÓM A",
    headerGrad: "from-amber-500 to-yellow-500 text-white",
    colBg: "bg-amber-50/45",
    colBorder: "border-amber-200",
    badgeCls: "bg-amber-500 text-white",
  },
  {
    nhom: "AB",
    tieuDe: "NHÓM AB",
    headerGrad: "from-teal-500 to-emerald-500 text-white",
    colBg: "bg-teal-50/45",
    colBorder: "border-teal-200",
    badgeCls: "bg-teal-600 text-white",
  },
];

function boDauTiengViet(str: string): string {
  return chuanHoaChuoiVN(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function dinhDangChuoiNgaySinhNhapTay(
  raw: string,
  chiNamSinh: boolean
): string {
  const digits = raw.replace(/\D/g, "");
  if (chiNamSinh) return digits.slice(0, 4);
  if (digits.length > 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
  }
  if (digits.length > 2) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

function kiemTraNgaySinhBNHopLe(
  raw: string,
  chiNamSinh: boolean
): { hopLe: boolean; loi: string } {
  const s = (raw || "").trim();
  if (!s) {
    return {
      hopLe: false,
      loi: chiNamSinh
        ? "Vui lòng nhập Năm sinh (4 chữ số, VD: 1985)."
        : "Vui lòng nhập Ngày/Tháng/Năm sinh (dd/mm/yyyy) hoặc tích Chỉ năm sinh.",
    };
  }
  const vnNow = layThanhPhanGioVN(layGioTinCay());
  const namHienTai = vnNow.year;
  const homNayIso = `${vnNow.year}-${pad2(vnNow.month)}-${pad2(vnNow.day)}`;

  if (chiNamSinh) {
    if (!/^\d{4}$/.test(s)) {
      return {
        hopLe: false,
        loi: "Năm sinh phải gồm đúng 4 chữ số (VD: 1985).",
      };
    }
    const y = Number(s);
    if (y < 1900 || y > namHienTai) {
      return {
        hopLe: false,
        loi: `Năm sinh (${s}) phải nằm trong khoảng 1900–${namHienTai}.`,
      };
    }
    return { hopLe: true, loi: "" };
  }

  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) {
    return {
      hopLe: false,
      loi: "Ngày sinh phải đúng định dạng dd/mm/yyyy (VD: 15/08/1985).",
    };
  }
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > namHienTai) {
    return { hopLe: false, loi: `Ngày sinh (${s}) không hợp lệ.` };
  }
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return {
      hopLe: false,
      loi: `Ngày sinh (${s}) không tồn tại trên lịch dương!`,
    };
  }
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  if (iso > homNayIso) {
    return {
      hopLe: false,
      loi: `Ngày sinh (${s}) không được lớn hơn ngày hiện tại!`,
    };
  }
  return { hopLe: true, loi: "" };
}

function layNhomAboChinh(nhomMau: string): NhomCot4 {
  const bg = (nhomMau || "").trim().toUpperCase();
  if (bg.startsWith("AB")) return "AB";
  if (bg.startsWith("A")) return "A";
  if (bg.startsWith("B")) return "B";
  return "O";
}

function dinhDangThoiGianXuatDep(raw: string): string {
  const clean = (raw || "").trim();
  if (!clean) return "---";
  const parts = clean.split(" ");
  if (parts.length >= 2) {
    return `${parts[1]} • ${dinhDangNgayVN(parts[0])}`;
  }
  return dinhDangNgayVN(clean);
}

export function CapPhatMau() {
  const {
    auth,
    isAdmin,
    khoMau,
    usersPublic,
    chePhamConfig,
    banGiaoCa,
    ngayLamViec,
    caHienTai,
    minuteNowMs,
    adminClockOffsetMs,
    isSandboxMode,
    khoDangDongBangBanGiao,
    handoverState,
    maTuiDangChoOutbox,
    goiApiCoToken,
    thongBao,
    chuyenTab,
    dayDuLieuSangInTem,
    soPhieuChoChot,
    maTuiDangChoChotSet,
    chuyenPhieuCapPhatSangInTem,
    bieuMauTruyenMauTam,
    setBieuMauTruyenMauTam,
    xoaTrangBieuMauTruyenMau,
    maTuiChonNhanhCapPhat,
    xoaMaTuiChonNhanhCapPhat,
  } = useBoNhoUngDung();

  const effectiveMinuteNowMs =
    adminClockOffsetMs !== null
      ? minuteNowMs + adminClockOffsetMs
      : minuteNowMs;

  // ==================== BỘ LỌC NGÀY-GIỜ DÙNG CHUNG CHO NHẬT KÝ & DASHBOARD ====================
  const [presetLoc, setPresetLoc] = useState<
    "HOM_NAY" | "TUAN_NAY" | "THANG_NAY" | "TUY_CHINH"
  >("HOM_NAY");
  const [tuNgayGio, setTuNgayGio] = useState<string>(
    () => `${ngayLamViec}T07:00`
  );
  const [denNgayGio, setDenNgayGio] = useState<string>(
    () => `${congNgayIso(ngayLamViec, 1)}T07:00`
  );

  const [locCaNhatKy, setLocCaNhatKy] = useState<BoLocCaNhatKy>(caHienTai);

  useEffect(() => {
    setLocCaNhatKy(caHienTai);
  }, [caHienTai]);

  useEffect(() => {
    if (presetLoc === "TUY_CHINH") return;
    if (presetLoc === "HOM_NAY") {
      setTuNgayGio(`${ngayLamViec}T07:00`);
      setDenNgayGio(`${congNgayIso(ngayLamViec, 1)}T07:00`);
      return;
    }
    if (presetLoc === "TUAN_NAY") {
      setTuNgayGio(`${congNgayIso(ngayLamViec, -6)}T07:00`);
      setDenNgayGio(`${congNgayIso(ngayLamViec, 1)}T07:00`);
      return;
    }
    const p = layThanhPhanGioVN(new Date(effectiveMinuteNowMs));
    setTuNgayGio(`${p.year}-${pad2(p.month)}-01T07:00`);
    setDenNgayGio(`${congNgayIso(ngayLamViec, 1)}T07:00`);
  }, [ngayLamViec, presetLoc, effectiveMinuteNowMs]);

  const apDungPreset = (loai: "HOM_NAY" | "TUAN_NAY" | "THANG_NAY"): void => {
    setPresetLoc(loai);
    if (loai === "HOM_NAY") {
      setTuNgayGio(`${ngayLamViec}T07:00`);
      setDenNgayGio(`${congNgayIso(ngayLamViec, 1)}T07:00`);
      return;
    }
    if (loai === "TUAN_NAY") {
      setTuNgayGio(`${congNgayIso(ngayLamViec, -6)}T07:00`);
      setDenNgayGio(`${congNgayIso(ngayLamViec, 1)}T07:00`);
      return;
    }
    const p = layThanhPhanGioVN(new Date(effectiveMinuteNowMs));
    setTuNgayGio(`${p.year}-${pad2(p.month)}-01T07:00`);
    setDenNgayGio(`${congNgayIso(ngayLamViec, 1)}T07:00`);
  };

  // ==================== STATE CẤP PHÁT MÁU (1 TÚI HOẶC NHIỀU TÚI CHO 1 BN) ====================
  const {
    hoTenMaBN,
    namSinhBN,
    chiNamSinhBN,
    chonAbo,
    chonRh,
    laKhongXacDinh,
    phanPhieu,
    loaiDonVi,
    donViNhan,
    ghiChu,
  } = bieuMauTruyenMauTam;
  const laNhuongNgoaiVien = Boolean(bieuMauTruyenMauTam.laNhuongNgoaiVien);

  const [cheDoNhieuTui, setCheDoNhieuTui] = useState<boolean>(false);
  const [danhSachTuiChon, setDanhSachTuiChon] = useState<TuiMau[]>([]);
  const [chuoiTimTui, setChuoiTimTui] = useState<string>("");
  const [locChePhamNhanh, setLocChePhamNhanh] =
    useState<LocChePhamChonNhanh>("ALL");
  const [moCamera, setMoCamera] = useState<boolean>(false);
  const [xacNhanDacBietTheoTui, setXacNhanDacBietTheoTui] = useState<
    Record<string, boolean>
  >({});

  // State Combobox Search Đơn Vị Nhận (Nội Viện & Ngoại Viện)
  const [moTimDonVi, setMoTimDonVi] = useState<boolean>(false);
  const [tuKhoaDonVi, setTuKhoaDonVi] = useState<string>("");
  const donViBoxRef = useRef<HTMLDivElement | null>(null);
  const donViSearchInputRef = useRef<HTMLInputElement | null>(null);

  const [tuKhoaDaPhat, setTuKhoaDaPhat] = useState<string>("");

  // State Hoàn Trả Kho
  const [tuiHoanTra, setTuiHoanTra] = useState<TuiMau | null>(null);
  const [trangThaiHoanTra, setTrangThaiHoanTra] = useState<
    "Tồn Kho" | "Đổi Trả"
  >("Tồn Kho");
  const [lyDoHoanTra, setLyDoHoanTra] = useState<string>("");
  const [xacNhanQua30Phut, setXacNhanQua30Phut] = useState<boolean>(false);
  const [dangHoanTra, setDangHoanTra] = useState<boolean>(false);

  const lastAlertSoundKeyRef = useRef<string>("");

  // Tự đồng bộ danhSachTuiChon với khoMau sống (loại bỏ nếu túi đã chuyển trạng thái / rơi vào Outbox / Hàng đợi Tab 3)
  useEffect(() => {
    if (danhSachTuiChon.length === 0) return;
    const nextList: TuiMau[] = [];
    let changed = false;
    for (const t of danhSachTuiChon) {
      const codeUpper = t.maTuiMau.trim().toUpperCase();
      if (
        maTuiDangChoOutbox.has(codeUpper) ||
        maTuiDangChoChotSet.has(codeUpper)
      ) {
        changed = true;
        continue;
      }
      const live = khoMau.find(
        (k) => k.maTuiMau.trim().toUpperCase() === codeUpper
      );
      if (
        !live ||
        (live.trangThai !== "Tồn Kho" && live.trangThai !== "Đổi Trả")
      ) {
        changed = true;
        continue;
      }
      if (live !== t) changed = true;
      nextList.push(live);
    }
    if (changed) {
      setDanhSachTuiChon(nextList);
    }
  }, [danhSachTuiChon, khoMau, maTuiDangChoOutbox, maTuiDangChoChotSet]);

  const maTuiDangChonSet = useMemo(() => {
    const s = new Set<string>();
    for (const t of danhSachTuiChon) {
      s.add(t.maTuiMau.trim().toUpperCase());
    }
    return s;
  }, [danhSachTuiChon]);

  // Đóng danh sách tìm Đơn vị nhận khi bấm ra ngoài
  useEffect(() => {
    if (!moTimDonVi) return;
    const onOutsideClick = (ev: MouseEvent): void => {
      if (
        donViBoxRef.current &&
        !donViBoxRef.current.contains(ev.target as Node)
      ) {
        setMoTimDonVi(false);
      }
    };
    document.addEventListener("mousedown", onOutsideClick);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
    };
  }, [moTimDonVi]);

  const themHoacChonTuiVaoDanhSach = (tui: TuiMau, coThongBao = true): void => {
    const maUpper = tui.maTuiMau.trim().toUpperCase();
    const hsd = kiemTraHanSuDung(tui.hanSuDung);
    if (hsd.trangThai === "HET_HAN") phatAmThanhYKhoa("NGUY_HIEM");
    else if (hsd.trangThai === "SAP_HET_HAN") phatAmThanhYKhoa("CANH_BAO");
    else phatAmThanhYKhoa("THANH_CONG");

    if (cheDoNhieuTui) {
      setXacNhanDacBietTheoTui((prev) => {
        if (!prev[maUpper]) return prev;
        const next = { ...prev };
        delete next[maUpper];
        return next;
      });
      setDanhSachTuiChon((prev) => {
        if (prev.some((x) => x.maTuiMau.trim().toUpperCase() === maUpper)) {
          return prev;
        }
        return [...prev, tui];
      });
      setChuoiTimTui("");
      if (coThongBao) {
        thongBao(
          `Đã thêm túi [${tui.maTuiMau}] (${
            tui.nhomMau
          } • ${chuanHoaLoaiChePham(
            tui.loaiChePham
          )}) vào danh sách đang chọn!`,
          "info"
        );
      }
    } else {
      setXacNhanDacBietTheoTui({});
      setDanhSachTuiChon([tui]);
      setChuoiTimTui(tui.maTuiMau);
      if (coThongBao) {
        thongBao(
          `Đã chọn túi [${tui.maTuiMau}] • ${
            tui.nhomMau
          } • ${chuanHoaLoaiChePham(tui.loaiChePham)}`,
          "info"
        );
      }
    }
  };

  const goTuiKhoiDanhSachChon = (maTui: string): void => {
    const codeUpper = maTui.trim().toUpperCase();
    setDanhSachTuiChon((prev) => {
      const next = prev.filter(
        (x) => x.maTuiMau.trim().toUpperCase() !== codeUpper
      );
      if (next.length === 0) setChuoiTimTui("");
      return next;
    });
    setXacNhanDacBietTheoTui((prev) => {
      if (!prev[codeUpper]) return prev;
      const next = { ...prev };
      delete next[codeUpper];
      return next;
    });
  };

  // Nạp túi chuyển nhanh từ Tab 1 (Kho Máu) hoặc Tra cứu F2
  useEffect(() => {
    if (!maTuiChonNhanhCapPhat) return;
    const keyUpper = maTuiChonNhanhCapPhat.trim().toUpperCase();
    if (maTuiDangChoOutbox.has(keyUpper)) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Túi [${keyUpper}] đang chờ đồng bộ trong Hàng đợi Outbox — không thể cấp phát đúp!`,
        "warning"
      );
      xoaMaTuiChonNhanhCapPhat();
      return;
    }
    if (maTuiDangChoChotSet.has(keyUpper)) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⏳ Túi [${keyUpper}] đã nằm trong hàng đợi chờ xác nhận tại Tab In Tem 247!`,
        "warning"
      );
      xoaMaTuiChonNhanhCapPhat();
      return;
    }
    const found = khoMau.find(
      (t) => t.maTuiMau.trim().toUpperCase() === keyUpper
    );
    if (
      found &&
      (found.trangThai === "Tồn Kho" || found.trangThai === "Đổi Trả")
    ) {
      setDanhSachTuiChon((prev) => {
        if (cheDoNhieuTui) {
          if (prev.some((x) => x.maTuiMau.trim().toUpperCase() === keyUpper)) {
            return prev;
          }
          return [...prev, found];
        }
        return [found];
      });
      setChuoiTimTui(cheDoNhieuTui ? "" : found.maTuiMau);
      setXacNhanDacBietTheoTui((prev) => {
        if (!cheDoNhieuTui) return {};
        const next = { ...prev };
        delete next[keyUpper];
        return next;
      });
      const hsd = kiemTraHanSuDung(found.hanSuDung);
      if (hsd.trangThai === "HET_HAN") phatAmThanhYKhoa("NGUY_HIEM");
      else if (hsd.trangThai === "SAP_HET_HAN") phatAmThanhYKhoa("CANH_BAO");
      else phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        `Đã nạp sẵn túi [${found.maTuiMau}] (${
          found.nhomMau
        } • ${chuanHoaLoaiChePham(found.loaiChePham)}) để cấp phát!`,
        "info"
      );
    }
    xoaMaTuiChonNhanhCapPhat();
  }, [
    maTuiChonNhanhCapPhat,
    maTuiDangChoOutbox,
    maTuiDangChoChotSet,
    khoMau,
    cheDoNhieuTui,
    xoaMaTuiChonNhanhCapPhat,
    thongBao,
  ]);

  const danhSachSanSang = useMemo(
    () =>
      khoMau
        .filter((t) => t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả")
        .sort((a, b) =>
          (a.hanSuDung || "9999-99-99").localeCompare(
            b.hanSuDung || "9999-99-99"
          )
        ),
    [khoMau]
  );

  const { danhSachSanSangLoc, cacNutLocChePhamNhanh } = useMemo(() => {
    const countsMap = new Map<string, { label: string; count: number }>();
    for (const t of danhSachSanSang) {
      const cp = chuanHoaLoaiChePham(t.loaiChePham);
      if (!cp) continue;
      const key = cp.toUpperCase();
      const prev = countsMap.get(key);
      if (prev) prev.count += 1;
      else countsMap.set(key, { label: cp, count: 1 });
    }

    if (
      locChePhamNhanh !== "ALL" &&
      !countsMap.has(locChePhamNhanh.toUpperCase())
    ) {
      countsMap.set(locChePhamNhanh.toUpperCase(), {
        label: locChePhamNhanh,
        count: 0,
      });
    }

    const sortedButtons = Array.from(countsMap.values())
      .sort((a, b) => soSanhChePhamVaTheTich(a.label, "", b.label, ""))
      .map((item) => ({
        key: item.label,
        label: item.label,
        count: item.count,
      }));

    const buttons = [
      { key: "ALL", label: "Tất cả", count: danhSachSanSang.length },
      ...sortedButtons,
    ];

    const q = chuanHoaChuoiVN(chuoiTimTui).trim().toLowerCase();
    const filtered = danhSachSanSang.filter((t) => {
      if (locChePhamNhanh !== "ALL") {
        if (
          chuanHoaLoaiChePham(t.loaiChePham).toUpperCase() !==
          locChePhamNhanh.toUpperCase()
        ) {
          return false;
        }
      }
      if (q && !q.includes("|")) {
        const hay = `${t.maTuiMau} ${t.nhomMau} ${chuanHoaLoaiChePham(
          t.loaiChePham
        )} ${t.theTich}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return { danhSachSanSangLoc: filtered, cacNutLocChePhamNhanh: buttons };
  }, [danhSachSanSang, locChePhamNhanh, chuoiTimTui]);

  // ==================== TÍNH TOÁN NHẬT KÝ 4 CỘT & DASHBOARD (V4.2.6 TÁCH BẠCH) ====================
  const thongKeTrongKy = useMemo(() => {
    const startMs = parseVnDateTimeToMs(tuNgayGio);
    const endMs = parseVnDateTimeToMs(denNgayGio);
    const hopLe = Number.isFinite(startMs) && Number.isFinite(endMs);
    const dungBienNuaMo = presetLoc !== "TUY_CHINH";

    const namTrongKhung = (ms: number): boolean => {
      if (!hopLe || !Number.isFinite(ms)) return false;
      return dungBienNuaMo
        ? ms >= startMs && ms < endMs
        : ms >= startMs && ms <= endMs;
    };

    const dsNhapMoiTrongKy: TuiMau[] = [];
    const dsRoiKhoTrongKy: TuiMau[] = [];
    let soTraBuMuon = 0;
    let soTraBuDoi = 0;

    const donViCapMauMap: Record<
      string,
      { nhap: number; phat: number; traBu: number }
    > = {};

    for (const t of khoMau) {
      const nhapMs = parseVnDateTimeToMs(t.thoiGianNhap);
      if (namTrongKhung(nhapMs)) {
        const nguonNhap = phanLoaiNguonNhapTui(t);
        const dv = t.donViCungCap || t.maTienTo || "Chưa rõ nguồn";
        if (!donViCapMauMap[dv]) {
          donViCapMauMap[dv] = { nhap: 0, phat: 0, traBu: 0 };
        }
        if (nguonNhap.loai === "NHAP_MOI") {
          dsNhapMoiTrongKy.push(t);
          donViCapMauMap[dv].nhap += 1;
        } else {
          if (nguonNhap.loai === "TRA_BU_MUON") soTraBuMuon += 1;
          else soTraBuDoi += 1;
          donViCapMauMap[dv].traBu += 1;
        }
      }

      if (laTrangThaiDaRoiKho(t.trangThai) && t.thoiGianXuat) {
        const xuatMs = parseVnDateTimeToMs(t.thoiGianXuat);
        if (namTrongKhung(xuatMs)) {
          dsRoiKhoTrongKy.push(t);
        }
      }
    }

    dsRoiKhoTrongKy.sort((a, b) => {
      const ma = parseVnDateTimeToMs(a.thoiGianXuat) || 0;
      const mb = parseVnDateTimeToMs(b.thoiGianXuat) || 0;
      return mb - ma;
    });

    const nhapTheoCP: Record<string, number> = {};
    for (const t of dsNhapMoiTrongKy) {
      const cp = chuanHoaLoaiChePham(t.loaiChePham);
      const key = t.theTich ? `${cp} ${t.theTich}ml` : cp;
      nhapTheoCP[key] = (nhapTheoCP[key] || 0) + 1;
    }

    // Tách bạch Phát thực tế ("Đã Xuất") khỏi Xuất Cho Mượn & Đổi Trả (BM.04)
    const phatTheoNhom: Record<string, number> = {};
    const phatTheoCP: Record<string, number> = {};
    const phatTheoKhoa: Record<string, number> = {};
    const muonDoiTheoDonViMap: Record<string, { muon: number; doi: number }> =
      {};

    let tongPhatThucTe = 0;
    let soBH = 0;
    let soVP = 0;
    let soNoiVien = 0;
    let soNgoaiVien = 0;
    let soChoMuon = 0;
    let soDoiTra = 0;

    for (const t of dsRoiKhoTrongKy) {
      const phanXuat = phanLoaiXuatKhoTui(t);

      if (laTrangThaiPhatThucTe(t.trangThai)) {
        tongPhatThucTe += 1;
        const bg = t.nhomMau || "Khác";
        phatTheoNhom[bg] = (phatTheoNhom[bg] || 0) + 1;

        const cp = chuanHoaLoaiChePham(t.loaiChePham);
        const cpKey = t.theTich ? `${cp} ${t.theTich}ml` : cp;
        phatTheoCP[cpKey] = (phatTheoCP[cpKey] || 0) + 1;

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
        } else {
          soNoiVien += 1;
        }

        const khoa = t.donViNhan || "Không rõ đơn vị";
        phatTheoKhoa[khoa] = (phatTheoKhoa[khoa] || 0) + 1;

        const dv = t.donViCungCap || t.maTienTo || "Chưa rõ nguồn";
        if (!donViCapMauMap[dv]) {
          donViCapMauMap[dv] = { nhap: 0, phat: 0, traBu: 0 };
        }
        donViCapMauMap[dv].phat += 1;
      } else if (
        phanXuat.loai === "XUAT_CHO_MUON" ||
        phanXuat.loai === "XUAT_DOI_TRA"
      ) {
        const dvNhan = t.donViNhan || "Đơn vị ngoại viện";
        if (!muonDoiTheoDonViMap[dvNhan]) {
          muonDoiTheoDonViMap[dvNhan] = { muon: 0, doi: 0 };
        }
        if (phanXuat.loai === "XUAT_CHO_MUON") {
          soChoMuon += 1;
          muonDoiTheoDonViMap[dvNhan].muon += 1;
        } else {
          soDoiTra += 1;
          muonDoiTheoDonViMap[dvNhan].doi += 1;
        }
      }
    }

    return {
      tongNhapMoi: dsNhapMoiTrongKy.length,
      tongTraBu: soTraBuMuon + soTraBuDoi,
      soTraBuMuon,
      soTraBuDoi,
      tongPhat: tongPhatThucTe,
      soChoMuon,
      soDoiTra,
      tongMuonDoi: soChoMuon + soDoiTra,
      dsRoiKhoTrongKy,
      nhapTheoCP: Object.entries(nhapTheoCP).sort((a, b) => b[1] - a[1]),
      phatTheoNhom: Object.entries(phatTheoNhom).sort((a, b) => b[1] - a[1]),
      phatTheoCP: Object.entries(phatTheoCP).sort((a, b) => b[1] - a[1]),
      phatTheoKhoa: Object.entries(phatTheoKhoa).sort((a, b) => b[1] - a[1]),
      muonDoiTheoDonVi: Object.entries(muonDoiTheoDonViMap).sort(
        (a, b) => b[1].muon + b[1].doi - (a[1].muon + a[1].doi)
      ),
      donViCapMau: Object.entries(donViCapMauMap).sort(
        (a, b) =>
          b[1].phat +
          b[1].nhap +
          b[1].traBu -
          (a[1].phat + a[1].nhap + a[1].traBu)
      ),
      soBH,
      soVP,
      soNoiVien,
      soNgoaiVien,
    };
  }, [khoMau, tuNgayGio, denNgayGio, presetLoc]);

  // Bảng ranh giới 4 ca thực tế hôm nay bám theo mốc bàn giao HOAN_THANH
  const bangRanhGioiHomNay = useMemo(
    () => tinhBangRanhGioi4CaTrongNgay(ngayLamViec, banGiaoCa, true),
    [ngayLamViec, banGiaoCa]
  );

  const {
    tongNhatKyTheoTuKhoa,
    tongNhatKyLoc,
    demTheoCa,
    bonCotNhatKy,
    nhanKhungLocNhatKy,
  } = useMemo(() => {
    const q = chuanHoaChuoiVN(tuKhoaDaPhat).trim().toLowerCase();
    const theoTuKhoa = thongKeTrongKy.dsRoiKhoTrongKy.filter((t) => {
      if (!q) return true;
      const tenXuat = chuyenEmailSangTenNV(t.nguoiXuat, usersPublic);
      return chuanHoaChuoiVN(
        [
          t.maTuiMau,
          t.hoTenMaBN,
          t.donViNhan,
          t.nhomMau,
          t.trangThai,
          t.nguoiXuat,
          tenXuat,
        ].join(" ")
      )
        .toLowerCase()
        .includes(q);
    });

    const layCaCuaTui = (t: TuiMau): SoCaTruc | null => {
      if (presetLoc === "HOM_NAY") {
        return xacDinhCaTrongNgayTheoBanGiao(
          t.thoiGianXuat,
          ngayLamViec,
          banGiaoCa,
          true
        );
      }
      return xacDinhCaTrucTuThoiGian(t.thoiGianXuat, banGiaoCa, ngayLamViec);
    };

    const counts: Record<SoCaTruc, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const tui of theoTuKhoa) {
      const ca = layCaCuaTui(tui);
      if (ca) counts[ca] += 1;
    }

    const filteredByCa =
      locCaNhatKy === "ALL"
        ? theoTuKhoa
        : theoTuKhoa.filter((t) => layCaCuaTui(t) === locCaNhatKy);

    const cols: Record<NhomCot4, TuiMau[]> = { O: [], B: [], A: [], AB: [] };
    for (const tui of filteredByCa) {
      cols[layNhomAboChinh(tui.nhomMau)].push(tui);
    }

    let nhanKhung = `${tuNgayGio.replace("T", " ")} ➔ ${denNgayGio.replace(
      "T",
      " "
    )}`;
    if (presetLoc === "HOM_NAY" && locCaNhatKy !== "ALL") {
      const ngayVN = dinhDangNgayVN(ngayLamViec);
      const rg = bangRanhGioiHomNay[locCaNhatKy];
      nhanKhung = `Ca ${locCaNhatKy} (${ngayVN}): ${rg.gioBatDauHienThi} ➔ ${rg.gioKetThucHienThi}`;
    } else if (locCaNhatKy !== "ALL") {
      const inf = THONG_TIN_4_CA[locCaNhatKy];
      nhanKhung = `${tuNgayGio.replace("T", " ")} ➔ ${denNgayGio.replace(
        "T",
        " "
      )} • Chỉ ${inf.nhanNgan} (${inf.khungGio})`;
    }

    return {
      tongNhatKyTheoTuKhoa: theoTuKhoa.length,
      tongNhatKyLoc: filteredByCa.length,
      demTheoCa: counts,
      bonCotNhatKy: cols,
      nhanKhungLocNhatKy: nhanKhung,
    };
  }, [
    thongKeTrongKy.dsRoiKhoTrongKy,
    tuKhoaDaPhat,
    locCaNhatKy,
    usersPublic,
    presetLoc,
    ngayLamViec,
    banGiaoCa,
    bangRanhGioiHomNay,
    tuNgayGio,
    denNgayGio,
  ]);

  const nhomMauBNGhep = useMemo(() => {
    if (laNhuongNgoaiVien) return "";
    if (laKhongXacDinh) return "KHÔNG XÁC ĐỊNH";
    if (!chonAbo || !chonRh) return "";
    return `${chonAbo}${chonRh}`;
  }, [laNhuongNgoaiVien, laKhongXacDinh, chonAbo, chonRh]);

  const ketQuaNgaySinh = useMemo(
    () => kiemTraNgaySinhBNHopLe(namSinhBN, chiNamSinhBN),
    [namSinhBN, chiNamSinhBN]
  );

  // Chạy độc lập 3 hàng rào lâm sàng (HSD luôn chạy; tương thích ABO/Rh bỏ qua khi bật Máu nhượng ngoại viện)
  const danhGiaAnToanDanhSach = useMemo(() => {
    const hetHanList: TuiMau[] = [];
    for (const t of danhSachTuiChon) {
      if (kiemTraHanSuDung(t.hanSuDung).trangThai === "HET_HAN") {
        hetHanList.push(t);
      }
    }

    if (laNhuongNgoaiVien || danhSachTuiChon.length === 0 || !nhomMauBNGhep) {
      return {
        coKetQua: false,
        hetHanList,
        chanCungList: [] as Array<{ tui: TuiMau; thongDiep: string }>,
        canhBaoList: [] as Array<{ tui: TuiMau; thongDiep: string }>,
        anToanCount: 0,
        mucDoTong: "AN_TOAN" as
          | "AN_TOAN"
          | "CANH_BAO_XAC_NHAN"
          | "CHAN_CUNG_NGUY_HIEM",
        thongDiepDon: "",
      };
    }

    const chanCungList: Array<{ tui: TuiMau; thongDiep: string }> = [];
    const canhBaoList: Array<{ tui: TuiMau; thongDiep: string }> = [];
    let anToanCount = 0;
    let thongDiepDon = "";

    for (const tui of danhSachTuiChon) {
      const kq = kiemTraTuongThichTruyenMau(
        tui.loaiChePham,
        tui.nhomMau,
        nhomMauBNGhep,
        chePhamConfig
      );
      thongDiepDon = kq.thongDiep;
      if (kq.mucDo === "CHAN_CUNG_NGUY_HIEM") {
        chanCungList.push({ tui, thongDiep: kq.thongDiep });
      } else if (kq.mucDo === "CANH_BAO_XAC_NHAN") {
        canhBaoList.push({ tui, thongDiep: kq.thongDiep });
      } else {
        anToanCount += 1;
      }
    }

    const mucDoTong: "AN_TOAN" | "CANH_BAO_XAC_NHAN" | "CHAN_CUNG_NGUY_HIEM" =
      chanCungList.length > 0
        ? "CHAN_CUNG_NGUY_HIEM"
        : canhBaoList.length > 0
        ? "CANH_BAO_XAC_NHAN"
        : "AN_TOAN";

    return {
      coKetQua: true,
      hetHanList,
      chanCungList,
      canhBaoList,
      anToanCount,
      mucDoTong,
      thongDiepDon,
    };
  }, [laNhuongNgoaiVien, danhSachTuiChon, nhomMauBNGhep, chePhamConfig]);

  useEffect(() => {
    if (!danhGiaAnToanDanhSach.coKetQua) {
      lastAlertSoundKeyRef.current = "";
      return;
    }
    const bagKey = danhSachTuiChon.map((t) => t.maTuiMau).join(",");
    const key = `${bagKey}_${nhomMauBNGhep}_${danhGiaAnToanDanhSach.mucDoTong}`;
    if (lastAlertSoundKeyRef.current === key) return;
    lastAlertSoundKeyRef.current = key;

    if (danhGiaAnToanDanhSach.mucDoTong === "CHAN_CUNG_NGUY_HIEM") {
      phatAmThanhYKhoa("NGUY_HIEM");
    } else if (danhGiaAnToanDanhSach.mucDoTong === "CANH_BAO_XAC_NHAN") {
      phatAmThanhYKhoa("CANH_BAO");
    }
  }, [danhSachTuiChon, nhomMauBNGhep, danhGiaAnToanDanhSach]);

  const daXacNhanHetCanhBao = useMemo(
    () =>
      danhGiaAnToanDanhSach.canhBaoList.every((it) =>
        Boolean(xacNhanDacBietTheoTui[it.tui.maTuiMau.trim().toUpperCase()])
      ),
    [danhGiaAnToanDanhSach.canhBaoList, xacNhanDacBietTheoTui]
  );

  const thongTinAnToanHoanTra = useMemo(() => {
    if (!tuiHoanTra) {
      return { daHetHan: false, soPhutDaXuat: -1, qua30Phut: false };
    }
    const daHetHan =
      kiemTraHanSuDung(tuiHoanTra.hanSuDung).trangThai === "HET_HAN";
    const xuatMs = parseVnDateTimeToMs(tuiHoanTra.thoiGianXuat);
    const soPhutDaXuat = Number.isFinite(xuatMs)
      ? Math.max(0, Math.floor((effectiveMinuteNowMs - xuatMs) / 60000))
      : -1;
    const qua30Phut = soPhutDaXuat > 30;
    return { daHetHan, soPhutDaXuat, qua30Phut };
  }, [tuiHoanTra, effectiveMinuteNowMs]);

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

  const moModalHoanTra = (tui: TuiMau): void => {
    if (tui.trangThai !== "Đã Xuất") {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `Chỉ túi ở trạng thái "Đã Xuất" mới thực hiện Hoàn trả kho (túi cho mượn/đổi trả vui lòng xử lý tại Tab 4)!`,
        "warning"
      );
      return;
    }
    if (maTuiDangChoOutbox.has(tui.maTuiMau.trim().toUpperCase())) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Túi [${tui.maTuiMau}] đang chờ đồng bộ trong Hàng đợi Outbox — Hãy đẩy đồng bộ xong trước khi hoàn trả!`,
        "warning"
      );
      return;
    }
    const hetHan = kiemTraHanSuDung(tui.hanSuDung).trangThai === "HET_HAN";
    setTuiHoanTra(tui);
    setTrangThaiHoanTra(hetHan ? "Đổi Trả" : "Tồn Kho");
    setLyDoHoanTra("");
    setXacNhanQua30Phut(false);
    if (hetHan) {
      phatAmThanhYKhoa("CANH_BAO");
    }
  };

  // V4.2.7 Phương án 1: Khớp thông minh QR gốc / hậu tố -HT/-PL/-KIT/-KHC / 4 số cuối
  const timVaChonTui = (rawInput: string): void => {
    moKhoaAmThanhYKhoa();
    const cleanRaw = rawInput.trim();
    if (!cleanRaw) return;
    const rawUpper = cleanRaw.toUpperCase();
    const isFullQr = cleanRaw.includes("|");
    const parsed = bocTachMaVachTuiMau(cleanRaw);
    const keyUpper = (parsed.maTuiMau || cleanRaw).trim().toUpperCase();
    if (!keyUpper) return;

    const baseCode = boHauToChePham(keyUpper);
    let found: TuiMau | undefined;

    if (isFullQr) {
      const cpUpper = chuanHoaLoaiChePham(parsed.loaiChePham).toUpperCase();
      const suffixed = cpUpper ? `${baseCode}${taoHauToChePham(cpUpper)}` : "";
      found =
        khoMau.find((t) => t.maVachQuet.trim().toUpperCase() === rawUpper) ||
        (suffixed
          ? khoMau.find((t) => t.maTuiMau.trim().toUpperCase() === suffixed)
          : undefined) ||
        khoMau.find(
          (t) =>
            t.maTuiMau.trim().toUpperCase() === keyUpper &&
            (!cpUpper ||
              chuanHoaLoaiChePham(t.loaiChePham).toUpperCase() === cpUpper)
        ) ||
        khoMau.find((t) => t.maTuiMau.trim().toUpperCase() === keyUpper);
    } else if (keyUpper !== baseCode) {
      // Người dùng gõ rõ hậu tố (VD: CD26-064157-HT)
      found = khoMau.find((t) => t.maTuiMau.trim().toUpperCase() === keyUpper);
    } else {
      const readySiblings = danhSachSanSang.filter(
        (t) => boHauToChePham(t.maTuiMau) === baseCode
      );
      if (readySiblings.length === 1) {
        found = readySiblings[0];
      } else if (readySiblings.length > 1) {
        phatAmThanhYKhoa("CANH_BAO");
        setChuoiTimTui(baseCode);
        thongBao(
          `⚠️ Có ${readySiblings.length} chế phẩm cùng mã hiến [${baseCode}] đang tồn kho — Vui lòng bấm chọn đúng chế phẩm trong danh sách bên dưới!`,
          "warning"
        );
        return;
      } else if (!keyUpper.includes("-") && keyUpper.length >= 3) {
        const subReady = danhSachSanSang.filter((t) =>
          t.maTuiMau.trim().toUpperCase().includes(keyUpper)
        );
        if (subReady.length === 1) {
          found = subReady[0];
        } else if (subReady.length > 1) {
          phatAmThanhYKhoa("CANH_BAO");
          thongBao(
            `Có ${subReady.length} túi sẵn sàng khớp "${keyUpper}" — Vui lòng bấm chọn đúng túi bên dưới!`,
            "info"
          );
          return;
        }
      }

      if (!found) {
        found =
          khoMau.find((t) => t.maTuiMau.trim().toUpperCase() === keyUpper) ||
          khoMau.find((t) => boHauToChePham(t.maTuiMau) === baseCode);
      }
    }

    if (!found) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `❌ Không tìm thấy túi máu [${keyUpper}] trong hệ thống!`,
        "error"
      );
      return;
    }

    const maFoundUpper = found.maTuiMau.trim().toUpperCase();
    if (maTuiDangChoOutbox.has(maFoundUpper)) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Túi [${maFoundUpper}] đang chờ đồng bộ trong Hàng đợi Outbox — Chặn cấp phát đúp!`,
        "warning"
      );
      return;
    }

    if (maTuiDangChoChotSet.has(maFoundUpper)) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⏳ Túi [${maFoundUpper}] đã nằm trong hàng đợi chờ bấm xác nhận tại Tab In Tem 247 — không thể gán trùng cho bệnh nhân khác!`,
        "warning"
      );
      return;
    }

    if (cheDoNhieuTui && maTuiDangChonSet.has(maFoundUpper)) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `Túi [${maFoundUpper}] đã có sẵn trong danh sách đang chọn!`,
        "info"
      );
      setChuoiTimTui("");
      return;
    }

    if (found.trangThai !== "Tồn Kho" && found.trangThai !== "Đổi Trả") {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        `❌ CHẶN CỨNG: Túi [${found.maTuiMau}] (${chuanHoaLoaiChePham(
          found.loaiChePham
        )}) đang ở trạng thái "${found.trangThai}", không thể cấp phát!`,
        "error"
      );
      return;
    }

    themHoacChonTuiVaoDanhSach(found, true);
  };

  const handleSubmitTim = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    moKhoaAmThanhYKhoa();
    timVaChonTui(chuoiTimTui);
  };

  const handleToggleNhuongNgoaiVien = (): void => {
    if (isSandboxMode) return;
    const next = !laNhuongNgoaiVien;
    setBieuMauTruyenMauTam((prev) => {
      if (next) {
        return {
          ...prev,
          laNhuongNgoaiVien: true,
          laKhongXacDinh: false,
          hoTenMaBN: "CẤP NGOẠI VIỆN",
          namSinhBN: "",
          chiNamSinhBN: false,
          chonAbo: "",
          chonRh: "",
          loaiDonVi: "Ngoại Viện",
          phanPhieu: "Viện Phí",
          donViNhan: prev.loaiDonVi === "Ngoại Viện" ? prev.donViNhan : "",
        };
      }
      return {
        ...prev,
        laNhuongNgoaiVien: false,
        hoTenMaBN:
          chuanHoaChuoiVN(prev.hoTenMaBN).trim().toUpperCase() ===
          "CẤP NGOẠI VIỆN"
            ? ""
            : prev.hoTenMaBN,
      };
    });
    setXacNhanDacBietTheoTui({});
    setMoTimDonVi(false);
    setTuKhoaDonVi("");
  };

  const handleToggleCapCuuKxd = (): void => {
    if (isSandboxMode) return;
    const next = !laKhongXacDinh;
    setBieuMauTruyenMauTam((prev) => ({
      ...prev,
      laNhuongNgoaiVien: false,
      laKhongXacDinh: next,
      hoTenMaBN:
        chuanHoaChuoiVN(prev.hoTenMaBN).trim().toUpperCase() ===
        "CẤP NGOẠI VIỆN"
          ? ""
          : prev.hoTenMaBN,
      ...(next ? { chonAbo: "", chonRh: "" } : {}),
    }));
    setXacNhanDacBietTheoTui({});
  };

  const handleChuyenSangInTem = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    moKhoaAmThanhYKhoa();
    if (danhSachTuiChon.length === 0 || isSandboxMode) return;

    const donViNhanNfc = chuanHoaChuoiVN(donViNhan).trim();

    if (laNhuongNgoaiVien) {
      if (!donViNhanNfc) {
        phatAmThanhYKhoa("CANH_BAO");
        thongBao(
          "Vui lòng chọn Đơn vị nhận (Ngoại Viện) trước khi chuyển sang Tab In Tem!",
          "error"
        );
        return;
      }
    } else {
      const tenUpperCheck = chuanHoaChuoiVN(hoTenMaBN).trim().toUpperCase();
      if (!tenUpperCheck || !nhomMauBNGhep || !phanPhieu || !donViNhanNfc) {
        phatAmThanhYKhoa("CANH_BAO");
        thongBao(
          laKhongXacDinh
            ? "Vui lòng nhập đầy đủ: Túi máu, Họ tên BN, Ngày/Năm sinh, Phân phiếu và Đơn vị nhận!"
            : "Vui lòng nhập đầy đủ 6 trường bắt buộc: Túi máu, Họ tên BN, Ngày/Năm sinh, Nhóm máu BN, Phân phiếu và Đơn vị nhận!",
          "error"
        );
        return;
      }

      const checkNs = kiemTraNgaySinhBNHopLe(namSinhBN, chiNamSinhBN);
      if (!checkNs.hopLe) {
        phatAmThanhYKhoa("CANH_BAO");
        thongBao(checkNs.loi || "Ngày / Năm sinh không hợp lệ!", "error");
        return;
      }
    }

    const tenUpper = laNhuongNgoaiVien
      ? "CẤP NGOẠI VIỆN"
      : chuanHoaChuoiVN(hoTenMaBN).trim().toUpperCase();
    const phanPhieuFinal: "Bảo Hiểm" | "Viện Phí" = laNhuongNgoaiVien
      ? "Viện Phí"
      : phanPhieu || "Viện Phí";
    const loaiDonViFinal: "Nội Viện" | "Ngoại Viện" = laNhuongNgoaiVien
      ? "Ngoại Viện"
      : loaiDonVi;

    const danhSachPhieuMoi: PhieuCapPhatChoChot[] = [];
    const nowTs = Date.now();

    for (let i = 0; i < danhSachTuiChon.length; i++) {
      const tui = danhSachTuiChon[i];
      const maUpper = tui.maTuiMau.trim().toUpperCase();

      if (maTuiDangChoOutbox.has(maUpper)) {
        phatAmThanhYKhoa("CANH_BAO");
        thongBao(
          `⚠️ Túi [${maUpper}] đang nằm trong Hàng đợi Offline (Outbox) — Không thể cấp phát lần 2!`,
          "warning"
        );
        return;
      }
      if (maTuiDangChoChotSet.has(maUpper)) {
        phatAmThanhYKhoa("CANH_BAO");
        thongBao(
          `⏳ Túi [${maUpper}] đã có sẵn trong hàng đợi chờ xác nhận tại Tab In Tem 247!`,
          "warning"
        );
        return;
      }
      if (tui.trangThai !== "Tồn Kho" && tui.trangThai !== "Đổi Trả") {
        phatAmThanhYKhoa("NGUY_HIEM");
        thongBao(
          `❌ CHẶN CỨNG: Túi [${tui.maTuiMau}] đang ở trạng thái "${tui.trangThai}", không được phép cấp phát!`,
          "error"
        );
        return;
      }
      const hsd = kiemTraHanSuDung(tui.hanSuDung);
      if (hsd.trangThai === "HET_HAN") {
        phatAmThanhYKhoa("NGUY_HIEM");
        thongBao(
          `❌ CHẶN CỨNG: Túi máu [${
            tui.maTuiMau
          }] ĐÃ HẾT HẠN SỬ DỤNG (${dinhDangNgayVN(tui.hanSuDung)})!`,
          "error"
        );
        return;
      }

      let xacNhanDacBietTui = false;
      if (!laNhuongNgoaiVien) {
        const anToan = kiemTraTuongThichTruyenMau(
          tui.loaiChePham,
          tui.nhomMau,
          nhomMauBNGhep,
          chePhamConfig
        );
        if (anToan.mucDo === "CHAN_CUNG_NGUY_HIEM") {
          phatAmThanhYKhoa("NGUY_HIEM");
          thongBao(`[${tui.maTuiMau}] ${anToan.thongDiep}`, "error");
          return;
        }
        const canXacNhanRieng = anToan.mucDo === "CANH_BAO_XAC_NHAN";
        const daXacNhanTuiNay = Boolean(xacNhanDacBietTheoTui[maUpper]);
        if (canXacNhanRieng && !daXacNhanTuiNay) {
          phatAmThanhYKhoa("CANH_BAO");
          thongBao(
            `Vui lòng tích vào ô xác nhận lâm sàng riêng cho túi [${maUpper}] trước khi chuyển sang In Tem!`,
            "warning"
          );
          return;
        }
        xacNhanDacBietTui = canXacNhanRieng ? daXacNhanTuiNay : false;
      }

      danhSachPhieuMoi.push({
        maTuiMau: maUpper,
        loaiChePham: chuanHoaLoaiChePham(tui.loaiChePham),
        theTich: tui.theTich,
        nhomMauTui: tui.nhomMau,
        ngayDieuChe: tui.ngayDieuChe,
        hanSuDung: tui.hanSuDung,
        hoTenMaBN: tenUpper,
        namSinhBN: laNhuongNgoaiVien ? "" : namSinhBN.trim(),
        chiNamSinhBN: laNhuongNgoaiVien ? false : chiNamSinhBN,
        nhomMauBN: laNhuongNgoaiVien ? "" : nhomMauBNGhep,
        phanPhieu: phanPhieuFinal,
        loaiDonVi: loaiDonViFinal,
        donViNhan: donViNhanNfc,
        ghiChu: chuanHoaChuoiVN(ghiChu).trim(),
        xacNhanKhongXacDinh: xacNhanDacBietTui,
        laNhuongNgoaiVien,
        createdAt: nowTs + i,
      });
    }

    setDanhSachTuiChon([]);
    setChuoiTimTui("");
    setXacNhanDacBietTheoTui({});
    setMoTimDonVi(false);
    setTuKhoaDonVi("");

    phatAmThanhYKhoa("THANH_CONG");
    chuyenPhieuCapPhatSangInTem(danhSachPhieuMoi);
  };

  const handleXacNhanHoanTra = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    if (!tuiHoanTra || isSandboxMode) return;

    const maHoan = tuiHoanTra.maTuiMau.trim().toUpperCase();
    if (maTuiDangChoOutbox.has(maHoan)) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Túi [${maHoan}] đang chờ đồng bộ trong Hàng đợi Outbox!`,
        "warning"
      );
      return;
    }

    if (trangThaiHoanTra === "Tồn Kho" && thongTinAnToanHoanTra.daHetHan) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        `❌ CHẶN CỨNG: Túi [${tuiHoanTra.maTuiMau}] ĐÃ HẾT HẠN SỬ DỤNG, không được hoàn trả về "Tồn Kho"!`,
        "error"
      );
      return;
    }

    if (
      trangThaiHoanTra === "Tồn Kho" &&
      thongTinAnToanHoanTra.qua30Phut &&
      !xacNhanQua30Phut
    ) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        "⚠️ Vui lòng tích xác nhận đảm bảo dây chuyền lạnh 2–6°C (hoặc chọn trạng thái Đổi Trả)!",
        "warning"
      );
      return;
    }

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang(`Hoàn trả túi ${maHoan}`)) return;
      confirmFreezeOverride = true;
    }

    const payloadHoanTra = {
      maTuiMau: maHoan,
      trangThaiMoi: trangThaiHoanTra,
      lyDo:
        chuanHoaChuoiVN(lyDoHoanTra).trim() ||
        "Hoàn trả từ khoa lâm sàng về kho",
      xacNhanQua30Phut,
      confirmFreezeOverride,
    };

    setDangHoanTra(true);
    let res = await goiApiCoToken("hoanTraKho", payloadHoanTra, {
      choPhepOutbox: true,
      moTaOutbox: `Hoàn trả [${maHoan}] về ${trangThaiHoanTra}`,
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
          )}\n\nAdmin có chắc chắn muốn ghi đè Hoàn trả túi [${maHoan}] không?`
        )
      ) {
        res = await goiApiCoToken(
          "hoanTraKho",
          { ...payloadHoanTra, confirmFreezeOverride: true },
          {
            choPhepOutbox: true,
            moTaOutbox: `Hoàn trả [${maHoan}] về ${trangThaiHoanTra}`,
          }
        );
      }
    }
    setDangHoanTra(false);

    if (res.ok || res.queued) {
      if (res.ok) {
        phatAmThanhYKhoa("THANH_CONG");
        thongBao(
          `Đã hoàn trả túi [${maHoan}] về trạng thái "${trangThaiHoanTra}".`,
          "success"
        );
      }
      setTuiHoanTra(null);
      setLyDoHoanTra("");
      setXacNhanQua30Phut(false);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(String(res.body.message || "Lỗi hoàn trả kho."), "error");
    }
  };

  const dayTuiDaPhatSangInTem = (tui: TuiMau): void => {
    dayDuLieuSangInTem({
      hoTenBN: chuanHoaChuoiVN(tui.hoTenMaBN).toUpperCase(),
      namSinhBN: tui.namSinhBN || "",
      khoa: chuanHoaChuoiVN(tui.donViNhan || ""),
      nhomMauBN: tui.nhomMauBN || "",
      maTuiMau: tui.maTuiMau,
      loaiChePham: chuanHoaLoaiChePham(tui.loaiChePham),
      theTich: tui.theTich,
      nhomMauTui: tui.nhomMau,
      ngayDieuChe: dinhDangNgayVN(tui.ngayDieuChe),
      hanSuDung: dinhDangNgayVN(tui.hanSuDung),
      nguoiThucHien: chuanHoaChuoiVN(
        auth?.user.name ||
          chuyenEmailSangTenNV(tui.nguoiXuat, usersPublic) ||
          ""
      ).toUpperCase(),
    });
  };

  const danhSachDonViTheoLoai =
    loaiDonVi === "Nội Viện"
      ? DANH_SACH_KHOA_NOI_VIEN
      : DANH_SACH_BENH_VIEN_NGOAI_VIEN;

  const danhSachDonViLoc = useMemo(() => {
    const qNorm = boDauTiengViet(tuKhoaDonVi);
    if (!qNorm) return danhSachDonViTheoLoai;
    return danhSachDonViTheoLoai.filter((dv) =>
      boDauTiengViet(dv).includes(qNorm)
    );
  }, [danhSachDonViTheoLoai, tuKhoaDonVi]);

  const moHoacDongTimDonVi = (): void => {
    if (isSandboxMode) return;
    setMoTimDonVi((prev) => {
      const next = !prev;
      if (next) {
        setTuKhoaDonVi("");
        window.setTimeout(() => {
          donViSearchInputRef.current?.focus();
        }, 40);
      }
      return next;
    });
  };

  const chonDonViNhan = (tenDv: string): void => {
    setBieuMauTruyenMauTam((prev) => ({ ...prev, donViNhan: tenDv }));
    setMoTimDonVi(false);
    setTuKhoaDonVi("");
  };

  const nutChuyenInTemBiKhoa = laNhuongNgoaiVien
    ? isSandboxMode ||
      danhSachTuiChon.length === 0 ||
      !donViNhan.trim() ||
      danhGiaAnToanDanhSach.hetHanList.length > 0
    : isSandboxMode ||
      danhSachTuiChon.length === 0 ||
      !hoTenMaBN.trim() ||
      !ketQuaNgaySinh.hopLe ||
      !nhomMauBNGhep ||
      !phanPhieu ||
      !donViNhan.trim() ||
      danhGiaAnToanDanhSach.hetHanList.length > 0 ||
      !danhGiaAnToanDanhSach.coKetQua ||
      danhGiaAnToanDanhSach.mucDoTong === "CHAN_CUNG_NGUY_HIEM" ||
      !daXacNhanHetCanhBao;

  const nutHoanTraBiKhoa =
    dangHoanTra ||
    (trangThaiHoanTra === "Tồn Kho" && thongTinAnToanHoanTra.daHetHan) ||
    (trangThaiHoanTra === "Tồn Kho" &&
      thongTinAnToanHoanTra.qua30Phut &&
      !xacNhanQua30Phut);

  const maxKhoaCount = thongKeTrongKy.phatTheoKhoa[0]?.[1] || 1;
  const maxNhomPhat = thongKeTrongKy.phatTheoNhom[0]?.[1] || 1;
  const soTuiChonNhanhBiAn = Math.max(
    0,
    danhSachSanSangLoc.length - MAX_QUICK_PICK_BAGS
  );
  const tuiDonDangChon =
    !cheDoNhieuTui && danhSachTuiChon.length === 1 ? danhSachTuiChon[0] : null;
  const hsdTuiDon = tuiDonDangChon
    ? kiemTraHanSuDung(tuiDonDangChon.hanSuDung)
    : null;

  return (
    <div className="space-y-5">
      {/* CSS RIÊNG CHO NÚT HOA ĐẬU BIẾC & 2 NÚT CHẾ ĐỘ ĐẶC BIỆT (CHUẨN CẢ SÁNG & TRỰC ĐÊM) */}
      <style>{`
        @keyframes orioGoldShimmer {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .orio-btn-nhuong-ngoai-vien {
          background: #f0fdfa;
          color: #0f766e;
          border: 1.5px solid #5eead4;
        }
        .orio-btn-nhuong-ngoai-vien:hover:not(:disabled) {
          background: #ccfbf1;
          border-color: #14b8a6;
        }
        .orio-btn-nhuong-ngoai-vien.is-active {
          background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%) !important;
          color: #ffffff !important;
          border-color: #0f766e !important;
          box-shadow: 0 6px 16px rgba(13, 148, 136, 0.35) !important;
        }
        .orio-midnight .orio-btn-nhuong-ngoai-vien {
          background: rgba(17, 94, 89, 0.42) !important;
          color: #5eead4 !important;
          border: 1.5px solid #2dd4bf !important;
        }
        .orio-midnight .orio-btn-nhuong-ngoai-vien:hover:not(:disabled) {
          background: rgba(15, 118, 110, 0.65) !important;
          color: #ccfbf1 !important;
        }
        .orio-midnight .orio-btn-nhuong-ngoai-vien.is-active {
          background: linear-gradient(135deg, #14b8a6 0%, #06b6d4 100%) !important;
          color: #042f2e !important;
          border-color: #99f6e4 !important;
          box-shadow: 0 0 18px rgba(45, 212, 191, 0.48) !important;
        }
        .orio-btn-cap-cuu-kxd {
          background: #fffbeb;
          color: #92400e;
          border: 1.5px solid #fcd34d;
        }
        .orio-btn-cap-cuu-kxd:hover:not(:disabled) {
          background: #fef3c7;
          border-color: #f59e0b;
        }
        .orio-btn-cap-cuu-kxd.is-active {
          background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%) !important;
          color: #0f172a !important;
          border-color: #d97706 !important;
          box-shadow: 0 6px 16px rgba(245, 158, 11, 0.36) !important;
        }
        .orio-midnight .orio-btn-cap-cuu-kxd {
          background: rgba(120, 53, 15, 0.42) !important;
          color: #fde68a !important;
          border: 1.5px solid #f59e0b !important;
        }
        .orio-midnight .orio-btn-cap-cuu-kxd:hover:not(:disabled) {
          background: rgba(146, 64, 14, 0.65) !important;
          color: #fef3c7 !important;
        }
        .orio-midnight .orio-btn-cap-cuu-kxd.is-active {
          background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%) !important;
          color: #0f172a !important;
          border-color: #fef08a !important;
          box-shadow: 0 0 18px rgba(251, 191, 36, 0.48) !important;
        }
        .orio-btn-hoa-dau-biec {
          background: linear-gradient(135deg, #1b2a78 0%, #312e81 48%, #4c1d95 100%) !important;
          border: 1.5px solid rgba(251, 191, 36, 0.72) !important;
          box-shadow: 0 10px 26px rgba(49, 46, 129, 0.34), inset 0 1px 0 rgba(254, 240, 138, 0.28) !important;
        }
        .orio-btn-hoa-dau-biec:hover:not(:disabled) {
          background: linear-gradient(135deg, #1e3a8a 0%, #3730a3 48%, #5b21b6 100%) !important;
          border-color: rgba(253, 224, 71, 0.92) !important;
          box-shadow: 0 12px 30px rgba(49, 46, 129, 0.44), 0 0 14px rgba(251, 191, 36, 0.28) !important;
        }
        .orio-midnight .orio-btn-hoa-dau-biec {
          background: linear-gradient(135deg, #253b9e 0%, #4338ca 50%, #6d28d9 100%) !important;
          border: 1.5px solid rgba(252, 211, 77, 0.85) !important;
          box-shadow: 0 10px 28px rgba(79, 70, 229, 0.42), 0 0 16px rgba(251, 191, 36, 0.22), inset 0 1px 0 rgba(254, 249, 195, 0.32) !important;
        }
        .orio-midnight .orio-btn-hoa-dau-biec:hover:not(:disabled) {
          background: linear-gradient(135deg, #2b45b8 0%, #4f46e5 50%, #7c3aed 100%) !important;
          border-color: #fde047 !important;
          box-shadow: 0 12px 32px rgba(99, 102, 241, 0.52), 0 0 20px rgba(253, 224, 71, 0.35) !important;
        }
        .orio-gold-shimmer-text {
          background: linear-gradient(90deg, #fef9c3 0%, #fde047 26%, #f59e0b 50%, #fef08a 74%, #fbbf24 100%);
          background-size: 220% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent !important;
          -webkit-text-fill-color: transparent;
          animation: orioGoldShimmer 3.2s ease-in-out infinite;
          filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.65));
        }
        .orio-btn-hoa-dau-biec .orio-gold-icon {
          color: #fde047 !important;
          filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.65));
        }
      `}</style>

      {/* DẢI NHẮC HÀNG ĐỢI ĐANG CHỜ XÁC NHẬN Ở TAB IN TEM 247 */}
      {soPhieuChoChot > 0 && (
        <div className="p-3.5 rounded-3xl bg-gradient-to-r from-indigo-50 via-violet-50 to-amber-50 border-2 border-indigo-300 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 text-indigo-950 text-xs sm:text-sm font-bold">
            <Layers className="w-5 h-5 text-indigo-600 shrink-0" />
            <span>
              Đang có{" "}
              <strong className="px-2 py-0.5 rounded-lg bg-rose-600 text-white font-black">
                {soPhieuChoChot} túi máu
              </strong>{" "}
              trong hàng đợi chờ bấm{" "}
              <strong>✓ Xác Nhận Cấp Phát Máu An Toàn</strong> tại Tab In Tem
              247. Bạn có thể chọn thêm túi hoặc sang chốt ngay!
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              chuyenTab("IN_TEM_247");
            }}
            className="px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm shrink-0"
          >
            <Printer className="w-4 h-4" /> Sang Tab In Tem Chốt (
            {soPhieuChoChot}) →
          </button>
        </div>
      )}

      {/* ==================== TẦNG 1: CẤP PHÁT MÁU AN TOÀN ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 bg-gradient-to-br from-[#ECFEFF] via-white to-[#FFF7ED] rounded-3xl p-4 sm:p-5 border-2 border-cyan-200 shadow-card space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-100 pb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-400 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Droplets className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black uppercase text-slate-900 truncate">
                  1. Chọn Túi Máu Cấp Phát
                </h2>
                <p className="text-xs font-semibold text-cyan-800 truncate">
                  Quét Camera / Súng quét hoặc chọn nhanh (FEFO)
                </p>
              </div>
            </div>

            {/* NÚT CHUYỂN NHANH 1 TÚI ↔ NHIỀU TÚI (CHO CÙNG 1 BỆNH NHÂN / ĐỢT NHƯỢNG) */}
            <div className="inline-flex items-center p-1 rounded-2xl bg-cyan-100/80 border border-cyan-300 shrink-0">
              <button
                type="button"
                disabled={isSandboxMode}
                onClick={() => {
                  setCheDoNhieuTui(false);
                  setDanhSachTuiChon((prev) =>
                    prev.length > 1 ? [prev[0]] : prev
                  );
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition ${
                  !cheDoNhieuTui
                    ? "bg-white text-cyan-950 shadow-sm"
                    : "text-cyan-800 hover:text-cyan-950"
                }`}
              >
                1 túi
              </button>
              <button
                type="button"
                disabled={isSandboxMode}
                onClick={() => {
                  setCheDoNhieuTui(true);
                  setChuoiTimTui("");
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center gap-1 transition ${
                  cheDoNhieuTui
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-cyan-800 hover:text-cyan-950"
                }`}
                title="Chọn nhiều túi máu / nhiều chế phẩm cho cùng 1 bệnh nhân hoặc 1 bệnh viện ngoại viện"
              >
                <Layers className="w-3 h-3" />
                <span>Nhiều túi (1 BN)</span>
              </button>
            </div>
          </div>

          {cheDoNhieuTui && (
            <div className="px-3 py-2 rounded-2xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-950 leading-snug">
              ✨ <strong>Chế độ Nhiều túi:</strong> Quét hoặc bấm chọn liên tiếp
              các túi máu bên dưới. Khi chuyển sang Tab In Tem, mỗi túi tự tách
              thành 1 phiếu độc lập để in tem &amp; chốt xuất riêng.
            </div>
          )}

          <form onSubmit={handleSubmitTim} className="flex gap-2">
            <div className="relative flex-1">
              <ScanBarcode className="w-4 h-4 text-cyan-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={chuoiTimTui}
                onChange={(e) => {
                  setChuoiTimTui(e.target.value);
                }}
                placeholder={
                  cheDoNhieuTui
                    ? "Quét/gõ 4 số cuối để thêm nhiều túi..."
                    : "Quét QR hoặc gõ 4 số cuối lọc nhanh..."
                }
                className="w-full pl-9 pr-3 py-2.5 rounded-2xl border-2 border-cyan-200 focus:border-orange-400 text-xs font-black uppercase bg-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                moKhoaAmThanhYKhoa();
                setMoCamera(true);
              }}
              className="px-3.5 py-2.5 rounded-2xl bg-cyan-100 hover:bg-cyan-200 text-cyan-900 border border-cyan-300"
              title="Mở Camera quét mã túi"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-xs font-black uppercase shadow-sm"
            >
              {cheDoNhieuTui ? "Thêm" : "Chọn"}
            </button>
          </form>

          {/* CHẾ ĐỘ 1 TÚI: THẺ CHI TIẾT TÚI ĐANG CHỌN */}
          {tuiDonDangChon ? (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-orange-50 via-white to-cyan-50 border-2 border-orange-300 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-orange-600">
                    Túi Máu Đang Chọn
                  </span>
                  <div className="text-base font-black font-mono text-slate-900">
                    {tuiDonDangChon.maTuiMau}
                  </div>
                </div>
                <div className="px-3.5 py-1.5 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white text-2xl font-black shadow-sm">
                  {tuiDonDangChon.nhomMau}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white p-2 rounded-xl border border-orange-100">
                  <span className="block text-[10px] font-bold text-slate-400">
                    Chế phẩm &amp; Thể tích
                  </span>
                  <strong className="text-slate-800">
                    {chuanHoaLoaiChePham(tuiDonDangChon.loaiChePham)}{" "}
                    {tuiDonDangChon.theTich
                      ? `(${tuiDonDangChon.theTich}mL)`
                      : ""}
                  </strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-orange-100">
                  <span className="block text-[10px] font-bold text-slate-400">
                    Hạn sử dụng
                  </span>
                  <strong
                    className={
                      hsdTuiDon?.trangThai === "HET_HAN"
                        ? "text-rose-600"
                        : hsdTuiDon?.trangThai === "SAP_HET_HAN"
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }
                  >
                    {dinhDangNgayVN(tuiDonDangChon.hanSuDung)}
                  </strong>
                </div>
              </div>

              {hsdTuiDon?.trangThai === "HET_HAN" && (
                <div className="p-2.5 rounded-xl bg-rose-600 text-white text-xs font-black text-center">
                  ❌ TÚI MÁU ĐÃ HẾT HẠN SỬ DỤNG — CẤM CẤP PHÁT!
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setDanhSachTuiChon([]);
                  setChuoiTimTui("");
                  setXacNhanDacBietTheoTui({});
                }}
                className="w-full py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold"
              >
                Chọn túi khác
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* CHẾ ĐỘ NHIỀU TÚI: DANH SÁCH CÁC TÚI ĐÃ CHỌN */}
              {cheDoNhieuTui && danhSachTuiChon.length > 0 && (
                <div className="p-3 rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-orange-50 border-2 border-indigo-300 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase text-indigo-900">
                      Đã chọn {danhSachTuiChon.length} túi:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDanhSachTuiChon([]);
                        setXacNhanDacBietTheoTui({});
                      }}
                      className="text-[10px] font-black text-rose-600 hover:underline"
                    >
                      Bỏ chọn hết
                    </button>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
                    {danhSachTuiChon.map((t, idx) => {
                      const hsd = kiemTraHanSuDung(t.hanSuDung);
                      return (
                        <div
                          key={t.maTuiMau}
                          className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                            hsd.trangThai === "HET_HAN"
                              ? "bg-rose-50 border-rose-400"
                              : "bg-white border-indigo-200"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-black">
                                #{idx + 1}
                              </span>
                              <span className="font-mono font-black text-slate-900 truncate">
                                {t.maTuiMau}
                              </span>
                            </div>
                            <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                              {chuanHoaLoaiChePham(t.loaiChePham)}{" "}
                              {t.theTich ? `${t.theTich}ml` : ""} • HSD:{" "}
                              <span
                                className={
                                  hsd.trangThai === "HET_HAN"
                                    ? "text-rose-600 font-black"
                                    : hsd.trangThai === "SAP_HET_HAN"
                                    ? "text-amber-700 font-black"
                                    : "text-emerald-700 font-bold"
                                }
                              >
                                {dinhDangNgayVN(t.hanSuDung)}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 text-white text-[11px] font-black">
                              {t.nhomMau}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                goTuiKhoiDanhSachChon(t.maTuiMau);
                              }}
                              className="p-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700"
                              title="Gỡ túi này khỏi danh sách chọn"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* DANH SÁCH CHỌN NHANH FEFO */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="text-[11px] font-black uppercase text-cyan-900">
                    Chọn nhanh ({danhSachSanSangLoc.length}/
                    {danhSachSanSang.length} túi):
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {cacNutLocChePhamNhanh.map((btn) => {
                      const active =
                        locChePhamNhanh.toUpperCase() === btn.key.toUpperCase();
                      return (
                        <button
                          key={btn.key}
                          type="button"
                          onClick={() => {
                            setLocChePhamNhanh(btn.key);
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black border transition ${
                            active
                              ? "bg-cyan-600 text-white border-cyan-600"
                              : "bg-white text-cyan-900 border-cyan-200 hover:bg-cyan-50"
                          }`}
                        >
                          {btn.label} ({btn.count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="max-h-[290px] overflow-y-auto space-y-1.5 pr-1">
                  {danhSachSanSangLoc.slice(0, MAX_QUICK_PICK_BAGS).map((t) => {
                    const maUpper = t.maTuiMau.trim().toUpperCase();
                    const hsd = kiemTraHanSuDung(t.hanSuDung);
                    const nguonNhap = phanLoaiNguonNhapTui(t);
                    const dangChoOutbox = maTuiDangChoOutbox.has(maUpper);
                    const dangChoChot = maTuiDangChoChotSet.has(maUpper);
                    const daChonTrongLo = maTuiDangChonSet.has(maUpper);
                    const biKhoaChon = dangChoOutbox || dangChoChot;

                    return (
                      <button
                        key={t.maTuiMau}
                        type="button"
                        disabled={biKhoaChon}
                        onClick={() => {
                          moKhoaAmThanhYKhoa();
                          if (cheDoNhieuTui && daChonTrongLo) {
                            goTuiKhoiDanhSachChon(t.maTuiMau);
                          } else {
                            themHoacChonTuiVaoDanhSach(t, false);
                          }
                        }}
                        className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition ${
                          dangChoOutbox
                            ? "bg-amber-50 border-amber-300 opacity-65 cursor-not-allowed"
                            : dangChoChot
                            ? "bg-indigo-50 border-indigo-300 opacity-70 cursor-not-allowed"
                            : daChonTrongLo
                            ? "bg-emerald-50 border-emerald-400 ring-1 ring-emerald-300"
                            : "bg-white hover:bg-cyan-50 border-cyan-100 hover:border-cyan-300"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black font-mono text-slate-900 truncate flex items-center gap-1.5 flex-wrap">
                            <span>{t.maTuiMau}</span>
                            {nguonNhap.loai !== "NHAP_MOI" && (
                              <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-900 font-sans text-[9px] font-black">
                                {nguonNhap.nhanNgan}
                              </span>
                            )}
                            {dangChoOutbox && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 font-sans text-[9px] font-black uppercase">
                                ⏳ Chờ Outbox
                              </span>
                            )}
                            {!dangChoOutbox && dangChoChot && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white font-sans text-[9px] font-black uppercase">
                                ⏳ Chờ chốt Tab 3
                              </span>
                            )}
                            {!biKhoaChon && daChonTrongLo && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-sans text-[9px] font-black uppercase">
                                ✓ Đã chọn
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-bold text-slate-500">
                            {chuanHoaLoaiChePham(t.loaiChePham)}{" "}
                            {t.theTich ? `${t.theTich}ml` : ""} • HSD:{" "}
                            <span
                              className={
                                hsd.trangThai === "HET_HAN"
                                  ? "text-rose-600 font-black"
                                  : hsd.trangThai === "SAP_HET_HAN"
                                  ? "text-amber-700 font-black"
                                  : ""
                              }
                            >
                              {dinhDangNgayVN(t.hanSuDung)}
                            </span>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-orange-400 to-rose-500 text-white text-xs font-black shrink-0">
                          {t.nhomMau}
                        </span>
                      </button>
                    );
                  })}

                  {soTuiChonNhanhBiAn > 0 && (
                    <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200 text-[11px] font-bold text-cyan-900 text-center">
                      Đang hiển thị {MAX_QUICK_PICK_BAGS}/
                      {danhSachSanSangLoc.length} túi gần hạn nhất (FEFO). Quét
                      mã, gõ tìm hoặc chọn lọc chế phẩm để xem thêm{" "}
                      <strong>{soTuiChonNhanhBiAn}</strong> túi.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ==================== KHUNG 2: THÔNG TIN BỆNH NHÂN / NHƯỢNG NGOẠI VIỆN ==================== */}
        <form
          onSubmit={handleChuyenSangInTem}
          className="lg:col-span-7 bg-white rounded-3xl p-4 sm:p-5 border-2 border-amber-200/80 shadow-card space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-amber-100 pb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-400 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black uppercase text-slate-900">
                  2. Thông Tin Bệnh Nhân &amp; Khóa Tương Thích ABO/Rh
                </h2>
                <p className="text-xs font-semibold text-amber-800">
                  {laNhuongNgoaiVien
                    ? 'Chế độ Máu nhượng ngoại viện • Tự gán "CẤP NGOẠI VIỆN" & Viện Phí • Chỉ cần chọn Đơn vị nhận'
                    : laKhongXacDinh
                    ? "Cấp cứu: KHÔNG XÁC ĐỊNH • Miễn chọn nhóm máu BN • Tích xác nhận khẩn cấp bên dưới"
                    : "Bắt buộc nhập đủ 6 trường chuyên môn • Tự xóa trắng sau khi chuyển sang Tab In Tem"}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isSandboxMode}
              onClick={() => {
                xoaTrangBieuMauTruyenMau();
                setXacNhanDacBietTheoTui({});
                setMoTimDonVi(false);
                setTuKhoaDonVi("");
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 text-[11px] font-black flex items-center gap-1 shrink-0 transition"
              title="Xóa trắng nhanh toàn bộ thông tin bệnh nhân"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Xóa trắng</span>
            </button>
          </div>

          {/* ẨN / KHÓA HỌ TÊN & NĂM SINH KHI BẬT CHẾ ĐỘ MÁU NHƯỢNG NGOẠI VIỆN */}
          {!laNhuongNgoaiVien && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Họ Tên / Mã Bệnh Nhân *
                </label>
                <input
                  type="text"
                  required
                  disabled={isSandboxMode}
                  value={hoTenMaBN}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBieuMauTruyenMauTam((prev) => ({
                      ...prev,
                      hoTenMaBN: val,
                    }));
                  }}
                  onBlur={() => {
                    const norm = chuanHoaChuoiVN(hoTenMaBN)
                      .trim()
                      .toUpperCase();
                    if (norm !== hoTenMaBN) {
                      setBieuMauTruyenMauTam((prev) => ({
                        ...prev,
                        hoTenMaBN: norm,
                      }));
                    }
                  }}
                  placeholder="VD: NGUYỄN VĂN ẤN"
                  className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-cyan-200 focus:border-cyan-500 text-sm font-black uppercase bg-cyan-50/20 focus:bg-white focus:outline-none orio-vn-name"
                />
              </div>

              {/* Ô NĂM SINH GIỐNG FORM 1 TAB IN TEM (CÓ LỊCH + TÍCH CHỈ NĂM SINH + BẮT BUỘC) */}
              <div className="sm:col-span-5">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-black uppercase text-slate-600">
                    Năm Sinh *
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isSandboxMode}
                      checked={chiNamSinhBN}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setBieuMauTruyenMauTam((prev) => {
                          let nextDob = prev.namSinhBN;
                          if (checked) {
                            const nums = prev.namSinhBN.replace(/\D/g, "");
                            if (nums.length >= 4) nextDob = nums.slice(-4);
                          }
                          return {
                            ...prev,
                            chiNamSinhBN: checked,
                            namSinhBN: nextDob,
                          };
                        });
                      }}
                      className="w-3.5 h-3.5 accent-cyan-600"
                    />
                    <span>Chỉ năm sinh</span>
                  </label>
                </div>

                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    disabled={isSandboxMode}
                    value={namSinhBN}
                    maxLength={chiNamSinhBN ? 4 : 10}
                    onChange={(e) => {
                      const formatted = dinhDangChuoiNgaySinhNhapTay(
                        e.target.value,
                        chiNamSinhBN
                      );
                      setBieuMauTruyenMauTam((prev) => ({
                        ...prev,
                        namSinhBN: formatted,
                      }));
                    }}
                    placeholder={chiNamSinhBN ? "yyyy" : "dd/mm/yyyy"}
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-2xl border-2 text-sm font-bold focus:bg-white focus:outline-none ${
                      namSinhBN.trim() && !ketQuaNgaySinh.hopLe
                        ? "border-rose-400 bg-rose-50/40 focus:border-rose-500"
                        : "border-cyan-200 bg-cyan-50/20 focus:border-cyan-500"
                    }`}
                  />
                  <Calendar className="w-4 h-4 text-cyan-600 absolute right-3 pointer-events-none" />
                  <input
                    type="date"
                    disabled={isSandboxMode}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const [y, m, d] = e.target.value.split("-");
                      setBieuMauTruyenMauTam((prev) => ({
                        ...prev,
                        namSinhBN: prev.chiNamSinhBN ? y : `${d}/${m}/${y}`,
                      }));
                    }}
                    className="absolute right-2 w-7 h-7 opacity-0 cursor-pointer"
                  />
                </div>
                {namSinhBN.trim() && !ketQuaNgaySinh.hopLe && (
                  <p className="mt-1 text-[10px] font-bold text-rose-600">
                    {ketQuaNgaySinh.loi}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* HÀNG 2 NÚT ĐỐI DIỆN NHAU: MÁU NHƯỢNG NGOẠI VIỆN (TRÁI) ↔ CẤP CỨU KHÔNG XÁC ĐỊNH (PHẢI) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={isSandboxMode}
                onClick={handleToggleNhuongNgoaiVien}
                className={`orio-btn-nhuong-ngoai-vien px-3.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition ${
                  laNhuongNgoaiVien ? "is-active" : ""
                }`}
                title="Nhượng / cấp máu ngoại viện — tự gán CẤP NGOẠI VIỆN, miễn nhập tên BN, năm sinh & nhóm máu BN"
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Máu nhượng ngoại viện</span>
              </button>

              <button
                type="button"
                disabled={isSandboxMode}
                onClick={handleToggleCapCuuKxd}
                className={`orio-btn-cap-cuu-kxd px-3.5 py-1.5 rounded-xl text-[11px] font-black transition ${
                  laKhongXacDinh ? "is-active" : ""
                }`}
                title="Cấp cứu chưa xác định nhóm máu bệnh nhân — vẫn nhập Họ tên, Năm sinh, Khoa/Đơn vị & tích xác nhận khẩn cấp"
              >
                ⚡ Cấp cứu: KHÔNG XÁC ĐỊNH
              </button>
            </div>

            {laNhuongNgoaiVien ? (
              <div className="p-3 rounded-2xl bg-teal-50/90 border-2 border-teal-300 text-teal-950 text-xs font-bold flex items-start gap-2">
                <Building2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 leading-snug">
                  <div>
                    Đang bật chế độ <strong>Máu nhượng ngoại viện</strong> — Hệ
                    thống tự động ghi nhận tên người nhận là{" "}
                    <strong className="px-1.5 py-0.5 rounded bg-teal-600 text-white font-black">
                      CẤP NGOẠI VIỆN
                    </strong>
                    , khóa <strong>Ngoại Viện • Viện Phí</strong> và tự động gom
                    nhóm theo từng bệnh viện ở Checklist Bàn Giao &amp; Biểu mẫu
                    BM.02.
                  </div>
                  <div className="text-[11px] opacity-85">
                    Miễn nhập Tên BN, Năm sinh, Nhóm máu BN &amp; không cần tích
                    cảnh báo. Chỉ cần chọn Túi máu và Đơn vị nhận (Ngoại Viện)
                    bên dưới.
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black uppercase text-slate-600">
                    Nhóm Máu Bệnh Nhân{" "}
                    {laKhongXacDinh ? "(Đang miễn chọn)" : "*"}
                  </label>
                  {laKhongXacDinh && (
                    <span className="text-[10px] font-black text-amber-700">
                      Đang áp dụng: KHÔNG XÁC ĐỊNH
                    </span>
                  )}
                </div>

                <div
                  className={`grid grid-cols-12 gap-2 transition ${
                    laKhongXacDinh ? "opacity-55" : ""
                  }`}
                >
                  <div className="col-span-8 grid grid-cols-4 gap-1.5">
                    {DANH_SACH_ABO.map((abo) => {
                      const active = !laKhongXacDinh && chonAbo === abo;
                      return (
                        <button
                          key={abo}
                          type="button"
                          disabled={isSandboxMode}
                          onClick={() => {
                            setBieuMauTruyenMauTam((prev) => ({
                              ...prev,
                              laNhuongNgoaiVien: false,
                              laKhongXacDinh: false,
                              chonAbo: abo,
                            }));
                            setXacNhanDacBietTheoTui({});
                          }}
                          className={`py-2.5 rounded-2xl text-sm font-black border-2 transition ${
                            active
                              ? "bg-cyan-600 text-white border-cyan-600 shadow-md"
                              : "bg-cyan-50/70 hover:bg-cyan-100 text-cyan-900 border-cyan-200"
                          }`}
                        >
                          {abo}
                        </button>
                      );
                    })}
                  </div>

                  <div className="col-span-4 grid grid-cols-2 gap-1.5">
                    {DANH_SACH_RH.map((rh) => {
                      const active = !laKhongXacDinh && chonRh === rh;
                      return (
                        <button
                          key={rh}
                          type="button"
                          disabled={isSandboxMode}
                          onClick={() => {
                            setBieuMauTruyenMauTam((prev) => ({
                              ...prev,
                              laNhuongNgoaiVien: false,
                              laKhongXacDinh: false,
                              chonRh: rh,
                            }));
                            setXacNhanDacBietTheoTui({});
                          }}
                          className={`py-2.5 rounded-2xl text-sm font-black border-2 transition ${
                            active
                              ? rh === "+"
                                ? "bg-amber-500 text-white border-amber-500 shadow-md"
                                : "bg-violet-600 text-white border-violet-600 shadow-md"
                              : "bg-amber-50/60 hover:bg-amber-100 text-slate-800 border-amber-200"
                          }`}
                        >
                          Rh{rh}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* KẾT QUẢ KIỂM TRA 3 HÀNG RÀO LÂM SÀNG (HSD LUÔN CHẶN; ABO/RH ẨN KHI NHƯỢNG NGOẠI VIỆN) */}
          {danhGiaAnToanDanhSach.hetHanList.length > 0 && (
            <div className="p-3 rounded-2xl bg-rose-100 border-2 border-rose-500 text-rose-950 text-xs font-black flex items-start gap-2">
              <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>
                ❌ CHẶN CỨNG HẠN SỬ DỤNG: Có{" "}
                {danhGiaAnToanDanhSach.hetHanList.length} túi ĐÃ HẾT HẠN (
                {danhGiaAnToanDanhSach.hetHanList
                  .map((t) => t.maTuiMau)
                  .join(", ")}
                ) — Gỡ túi hết hạn ra trước khi tiếp tục!
              </span>
            </div>
          )}

          {danhGiaAnToanDanhSach.coKetQua && (
            <div
              className={`p-3.5 rounded-2xl border-2 text-xs font-black space-y-2 ${
                danhGiaAnToanDanhSach.mucDoTong === "CHAN_CUNG_NGUY_HIEM"
                  ? "bg-rose-100 border-rose-500 text-rose-950"
                  : danhGiaAnToanDanhSach.mucDoTong === "CANH_BAO_XAC_NHAN"
                  ? "bg-amber-100 border-amber-400 text-amber-950"
                  : "bg-emerald-50 border-emerald-300 text-emerald-900"
              }`}
            >
              {danhSachTuiChon.length === 1 ? (
                <div className="flex items-start gap-2">
                  {danhGiaAnToanDanhSach.mucDoTong === "CHAN_CUNG_NGUY_HIEM" ? (
                    <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  ) : danhGiaAnToanDanhSach.mucDoTong ===
                    "CANH_BAO_XAC_NHAN" ? (
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-snug">
                    {danhGiaAnToanDanhSach.thongDiepDon}
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {danhGiaAnToanDanhSach.chanCungList.length > 0 && (
                    <div className="space-y-1">
                      {danhGiaAnToanDanhSach.chanCungList.map((it) => (
                        <div
                          key={it.tui.maTuiMau}
                          className="flex items-start gap-1.5"
                        >
                          <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>
                            [{it.tui.maTuiMau}] {it.thongDiep}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {danhGiaAnToanDanhSach.canhBaoList.length > 0 && (
                    <div className="space-y-1">
                      {danhGiaAnToanDanhSach.canhBaoList.map((it) => (
                        <div
                          key={it.tui.maTuiMau}
                          className="flex items-start gap-1.5"
                        >
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            [{it.tui.maTuiMau}] {it.thongDiep}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {danhGiaAnToanDanhSach.chanCungList.length === 0 &&
                    danhGiaAnToanDanhSach.canhBaoList.length === 0 && (
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>
                          ✓ Toàn bộ {danhGiaAnToanDanhSach.anToanCount}/
                          {danhSachTuiChon.length} túi máu đều TƯƠNG THÍCH AN
                          TOÀN với BN nhóm {nhomMauBNGhep}!
                        </span>
                      </div>
                    )}
                </div>
              )}

              {/* Tách xác nhận lâm sàng đích danh từng mã túi cần cảnh báo */}
              {danhGiaAnToanDanhSach.canhBaoList.length > 0 && (
                <div className="space-y-1.5 pt-0.5">
                  {danhGiaAnToanDanhSach.canhBaoList.map((it) => {
                    const codeUpper = it.tui.maTuiMau.trim().toUpperCase();
                    const checkedTui = Boolean(
                      xacNhanDacBietTheoTui[codeUpper]
                    );
                    return (
                      <label
                        key={codeUpper}
                        className="flex items-start gap-2 bg-white/95 px-3 py-2 rounded-xl border border-amber-300 cursor-pointer text-[11px] font-bold text-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={checkedTui}
                          onChange={(e) => {
                            const isChecked = e.target.checked;
                            setXacNhanDacBietTheoTui((prev) => ({
                              ...prev,
                              [codeUpper]: isChecked,
                            }));
                          }}
                          className="w-4 h-4 accent-amber-600 mt-0.5 shrink-0"
                        />
                        <span>
                          Tôi đã kiểm tra chỉ định lâm sàng / cấp cứu và xác
                          nhận xuất riêng túi{" "}
                          <strong className="font-mono text-rose-700">
                            [{codeUpper}]
                          </strong>{" "}
                          ({chuanHoaLoaiChePham(it.tui.loaiChePham)}{" "}
                          {it.tui.nhomMau} ➔ BN {nhomMauBNGhep}).
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Phân Phiếu *
              </label>
              <div
                className={`grid grid-cols-2 gap-1.5 p-1 rounded-2xl border ${
                  !phanPhieu
                    ? "bg-amber-50/70 border-amber-300"
                    : "bg-cyan-50 border-cyan-200"
                }`}
              >
                {(["Bảo Hiểm", "Viện Phí"] as const).map((pp) => {
                  const disabledBtn =
                    isSandboxMode || (laNhuongNgoaiVien && pp !== "Viện Phí");
                  return (
                    <button
                      key={pp}
                      type="button"
                      disabled={disabledBtn}
                      onClick={() => {
                        setBieuMauTruyenMauTam((prev) => ({
                          ...prev,
                          phanPhieu: pp,
                        }));
                      }}
                      className={`py-2 rounded-xl text-xs font-black transition disabled:opacity-40 disabled:cursor-not-allowed ${
                        phanPhieu === pp
                          ? "bg-cyan-600 text-white shadow-sm"
                          : "text-cyan-900 hover:bg-white/70"
                      }`}
                    >
                      {pp}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Loại Đơn Vị *
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-amber-50 p-1 rounded-2xl border border-amber-200">
                {(["Nội Viện", "Ngoại Viện"] as const).map((ldv) => {
                  const disabledBtn =
                    isSandboxMode ||
                    (laNhuongNgoaiVien && ldv !== "Ngoại Viện");
                  return (
                    <button
                      key={ldv}
                      type="button"
                      disabled={disabledBtn}
                      onClick={() => {
                        setBieuMauTruyenMauTam((prev) => ({
                          ...prev,
                          loaiDonVi: ldv,
                          donViNhan:
                            prev.loaiDonVi === ldv ? prev.donViNhan : "",
                          phanPhieu:
                            ldv === "Ngoại Viện" ? "Viện Phí" : prev.phanPhieu,
                        }));
                        setMoTimDonVi(false);
                        setTuKhoaDonVi("");
                      }}
                      className={`py-2 rounded-xl text-xs font-black transition disabled:opacity-40 disabled:cursor-not-allowed ${
                        loaiDonVi === ldv
                          ? "bg-amber-500 text-white shadow-sm"
                          : "text-amber-900"
                      }`}
                    >
                      {ldv}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* THANH CHỌN ĐƠN VỊ NHẬN TÍCH HỢP NÚT SEARCH (BẮT BUỘC CHỌN) */}
            <div
              ref={(el) => {
                donViBoxRef.current = el;
              }}
              className="sm:col-span-2 relative"
            >
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Đơn Vị Nhận ({loaiDonVi}) *
              </label>

              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  disabled={isSandboxMode}
                  onClick={moHoacDongTimDonVi}
                  className={`flex-1 px-3.5 py-2.5 rounded-2xl border-2 text-left flex items-center justify-between gap-2 transition disabled:opacity-60 ${
                    moTimDonVi
                      ? "border-cyan-500 bg-cyan-50/40 ring-2 ring-cyan-200/70"
                      : !donViNhan.trim()
                      ? "border-amber-300 hover:border-cyan-400 bg-amber-50/30"
                      : "border-slate-200 hover:border-cyan-300 bg-white"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Building2 className="w-4 h-4 text-cyan-600 shrink-0" />
                    <span
                      className={`text-xs truncate orio-vn-name ${
                        donViNhan.trim()
                          ? "font-black text-slate-800"
                          : "font-bold text-slate-400"
                      }`}
                    >
                      {donViNhan || `Bấm Tìm để chọn đơn vị (${loaiDonVi})...`}
                    </span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">
                    {moTimDonVi ? "Đóng" : donViNhan ? "Đổi" : "Chọn"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isSandboxMode}
                  onClick={moHoacDongTimDonVi}
                  className={`px-4 py-2.5 rounded-2xl border-2 text-xs font-black uppercase flex items-center gap-1.5 shrink-0 transition disabled:opacity-50 ${
                    moTimDonVi
                      ? "bg-cyan-600 text-white border-cyan-600 shadow-sm"
                      : "bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-300"
                  }`}
                  title={`Tìm kiếm nhanh Đơn vị nhận (${loaiDonVi})`}
                >
                  <Search className="w-4 h-4" />
                  <span>Tìm</span>
                </button>
              </div>

              {moTimDonVi && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white rounded-2xl border-2 border-cyan-300 shadow-2xl p-2.5 space-y-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-cyan-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      ref={(el) => {
                        donViSearchInputRef.current = el;
                      }}
                      type="text"
                      value={tuKhoaDonVi}
                      onChange={(e) => {
                        setTuKhoaDonVi(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (danhSachDonViLoc.length > 0) {
                            chonDonViNhan(danhSachDonViLoc[0]);
                          }
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          setMoTimDonVi(false);
                        }
                      }}
                      placeholder={`Gõ tên ${
                        loaiDonVi === "Nội Viện" ? "khoa" : "bệnh viện"
                      } (có dấu hoặc không dấu)...`}
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-cyan-300 bg-cyan-50/40 focus:bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-cyan-500"
                    />
                    {tuKhoaDonVi && (
                      <button
                        type="button"
                        onClick={() => {
                          setTuKhoaDonVi("");
                          donViSearchInputRef.current?.focus();
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700"
                        title="Xóa từ khóa tìm kiếm"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-1 pr-0.5">
                    {danhSachDonViLoc.length === 0 ? (
                      <div className="py-4 text-center text-xs font-semibold text-slate-400">
                        Không tìm thấy đơn vị phù hợp với &quot;{tuKhoaDonVi}
                        &quot;
                      </div>
                    ) : (
                      danhSachDonViLoc.map((dv) => {
                        const dangChon = dv === donViNhan;
                        return (
                          <button
                            key={dv}
                            type="button"
                            onClick={() => {
                              chonDonViNhan(dv);
                            }}
                            className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between gap-2 transition ${
                              dangChon
                                ? "bg-cyan-600 text-white font-black shadow-sm"
                                : "text-slate-800 hover:bg-cyan-50"
                            }`}
                          >
                            <span className="truncate orio-vn-name">{dv}</span>
                            {dangChon && (
                              <Check className="w-3.5 h-3.5 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Ghi chú cấp phát (Tùy chọn)
              </label>
              <input
                type="text"
                disabled={isSandboxMode}
                value={ghiChu}
                onChange={(e) => {
                  const val = e.target.value;
                  setBieuMauTruyenMauTam((prev) => ({ ...prev, ghiChu: val }));
                }}
                placeholder="Ghi chú thêm (nếu có)..."
                className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 text-xs font-semibold"
              />
            </div>
          </div>

          {/* NÚT MÀU HOA ĐẬU BIẾC — CHỮ VÀNG ÓNG ÁNH (CHUẨN CẢ SÁNG & TRỰC ĐÊM) */}
          <button
            type="submit"
            disabled={nutChuyenInTemBiKhoa}
            className="orio-btn-hoa-dau-biec w-full py-3.5 px-4 rounded-2xl disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 transition active:scale-[0.99]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 orio-gold-icon" />
            <span className="orio-gold-shimmer-text">
              {danhSachTuiChon.length > 1
                ? `Xác nhận đúng thông tin (${danhSachTuiChon.length} túi) & Chuyển sang tab in tem`
                : "Xác nhận đúng thông tin & Chuyển sang tab in tem"}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0 orio-gold-icon" />
          </button>
        </form>
      </div>

      {/* ==================== TẦNG 2 (CHÍNH GIỮA): NHẬT KÝ MÁU ĐÃ PHÁT — PHÂN CA THỰC TẾ THEO BÀN GIAO ==================== */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border-2 border-cyan-200 shadow-card space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-cyan-100 pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-black uppercase text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-cyan-600" />
              Nhật Ký Máu Đã Phát &amp; Cho Mượn Trong Khoảng Lọc (
              {tongNhatKyLoc} túi)
            </h3>
            <p className="text-xs font-semibold text-cyan-800 mt-0.5">
              Khung lọc: <strong>{nhanKhungLocNhatKy}</strong> • Chia 4 cột nhóm
              máu, gắn nhãn Ca 1–4 theo mốc bàn giao thực tế, xếp{" "}
              <strong>mới nhất (gần) lên trên ➔ xa bên dưới</strong>
            </p>
          </div>
          <div className="relative lg:w-80">
            <Search className="w-4 h-4 text-cyan-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tuKhoaDaPhat}
              onChange={(e) => {
                setTuKhoaDaPhat(e.target.value);
              }}
              placeholder="Tìm tên BN, mã túi, khoa nhận, người xuất..."
              className="w-full pl-9 pr-3 py-2.5 rounded-2xl border-2 border-cyan-200 bg-cyan-50/30 text-xs font-bold focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* THANH LỌC THEO CA (CA 1 • CA 2 • CA 3 • CA 4 — BÁM SÁT MỐC CHỐT THỰC TẾ) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLocCaNhatKy("ALL");
            }}
            className={`px-3.5 py-2 rounded-2xl text-xs font-black border-2 transition flex items-center gap-1.5 ${
              locCaNhatKy === "ALL"
                ? "bg-gradient-to-r from-cyan-600 to-sky-600 text-white border-cyan-600 shadow-sm"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <span>Tất cả ca</span>
            <span
              className={`px-1.5 py-0.5 rounded-lg text-[10px] font-black ${
                locCaNhatKy === "ALL"
                  ? "bg-white/25 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {tongNhatKyTheoTuKhoa}
            </span>
          </button>

          {([1, 2, 3, 4] as SoCaTruc[]).map((ca) => {
            const info = THONG_TIN_4_CA[ca];
            const active = locCaNhatKy === ca;
            const sl = demTheoCa[ca];
            const rgHomNay = bangRanhGioiHomNay[ca];
            const nhanGioCa =
              presetLoc === "HOM_NAY"
                ? rgHomNay.gioKetThucHienThi === "Chưa mở"
                  ? rgHomNay.gioBatDauHienThi
                  : `${rgHomNay.gioBatDauHienThi}–${rgHomNay.gioKetThucHienThi}`
                : info.khungGio;

            return (
              <button
                key={ca}
                type="button"
                onClick={() => {
                  setLocCaNhatKy(ca);
                }}
                className={`px-3 py-2 rounded-2xl text-xs font-black border-2 transition flex items-center gap-1.5 ${
                  active
                    ? `${info.badgeClass} border-transparent shadow-md scale-[1.02]`
                    : `${info.softBgClass} ${info.cardBorderClass} text-slate-800 hover:opacity-90`
                }`}
              >
                <span>
                  {info.nhanNgan}{" "}
                  <span className="hidden sm:inline opacity-80 font-bold text-[10px]">
                    ({nhanGioCa})
                  </span>
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-lg text-[10px] font-black ${
                    active
                      ? "bg-white/25 text-white"
                      : "bg-white text-slate-800 border border-slate-200"
                  }`}
                >
                  {sl}
                </span>
              </button>
            );
          })}
        </div>

        {/* 4 CỘT NHÓM MÁU (O • B • A • AB) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {CAU_HINH_4_COT_NHAT_KY.map((cot) => {
            const dsCot = bonCotNhatKy[cot.nhom];
            const soAn = Math.max(0, dsCot.length - MAX_DISPENSED_PER_COL);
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
                    {dsCot.length} lượt
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 max-h-[520px] overflow-y-auto">
                  {dsCot.length === 0 ? (
                    <div className="py-8 text-center text-xs font-semibold text-slate-400">
                      Chưa xuất nhóm {cot.nhom}
                      {locCaNhatKy !== "ALL"
                        ? ` (${THONG_TIN_4_CA[locCaNhatKy].nhanNgan})`
                        : ""}
                    </div>
                  ) : (
                    <>
                      {dsCot.slice(0, MAX_DISPENSED_PER_COL).map((t) => {
                        const caPhat = xacDinhCaTrucTuThoiGian(
                          t.thoiGianXuat,
                          banGiaoCa,
                          ngayLamViec
                        );
                        const caStyle = THONG_TIN_4_CA[caPhat];
                        const tenNguoiXuat = chuyenEmailSangTenNV(
                          t.nguoiXuat,
                          usersPublic
                        );
                        const phanXuat = phanLoaiXuatKhoTui(t);
                        const laCapPhatBN = t.trangThai === "Đã Xuất";
                        const laCapNgoaiVien =
                          chuanHoaChuoiVN(t.hoTenMaBN || "")
                            .trim()
                            .toUpperCase() === "CẤP NGOẠI VIỆN";
                        const tenBNHienThi = chuanHoaChuoiVN(
                          t.hoTenMaBN ||
                            (laCapPhatBN
                              ? "Không rõ BN"
                              : t.donViNhan || phanXuat.nhanNgan)
                        );

                        return (
                          <div
                            key={t.maTuiMau}
                            className="p-3 rounded-2xl bg-white border border-slate-200/80 hover:border-cyan-400 shadow-sm space-y-2 transition"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-black text-slate-900 uppercase break-words orio-vn-name flex items-center gap-1 flex-wrap">
                                  <span>{tenBNHienThi}</span>
                                  {laCapNgoaiVien && (
                                    <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-900 text-[9px] font-black">
                                      Nhượng NV
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono font-bold text-cyan-800 mt-0.5">
                                  {t.maTuiMau}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${cot.badgeCls}`}
                              >
                                {laCapPhatBN && t.nhomMauBN
                                  ? `${t.nhomMau} → ${t.nhomMauBN}`
                                  : t.nhomMau}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black ${caStyle.badgeClass}`}
                              >
                                {caStyle.nhanNgan}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${layStylePastelChePham(
                                  t.loaiChePham
                                )}`}
                              >
                                {chuanHoaLoaiChePham(t.loaiChePham)} {t.theTich}
                                ml
                              </span>
                              {laCapPhatBN ? (
                                <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-900 text-[10px] font-black">
                                  {t.phanPhieu}
                                </span>
                              ) : (
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${layStylePastelTrangThai(
                                    t.trangThai
                                  )}`}
                                >
                                  {phanXuat.nhanNgan}
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] font-bold text-slate-700 break-words orio-vn-name">
                              {chuanHoaChuoiVN(t.donViNhan)}
                            </div>

                            <div className="px-2 py-1 rounded-xl bg-cyan-50 border border-cyan-200/80 text-[11px] font-black text-cyan-950 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                              <span className="truncate">
                                {dinhDangThoiGianXuatDep(t.thoiGianXuat)}
                              </span>
                            </div>

                            <div className="text-[10px] font-semibold text-slate-500 truncate">
                              Người xuất: <strong>{tenNguoiXuat}</strong>
                            </div>

                            <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => {
                                  dayTuiDaPhatSangInTem(t);
                                }}
                                className="flex-1 py-1.5 px-2 rounded-xl bg-cyan-100 hover:bg-cyan-200 text-cyan-900 text-[11px] font-black flex items-center justify-center gap-1"
                              >
                                <Printer className="w-3.5 h-3.5" /> In Tem
                              </button>
                              {!isSandboxMode && laCapPhatBN && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    moModalHoanTra(t);
                                  }}
                                  className="py-1.5 px-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-black flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Trả
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {soAn > 0 && (
                        <div className="p-2.5 rounded-xl bg-white/90 border border-slate-200 text-[11px] font-bold text-slate-600 text-center">
                          Đang hiển thị {MAX_DISPENSED_PER_COL}/{dsCot.length}{" "}
                          lượt mới nhất. Dùng ô tìm kiếm hoặc lọc Ca để xem thêm{" "}
                          <strong>{soAn}</strong> lượt.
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

      {/* ==================== TẦNG 3 (CUỐI TAB): DASHBOARD 5 BIỂU ĐỒ TÁCH BẠCH MƯỢN/ĐỔI & TRẢ BÙ ==================== */}
      <div className="rounded-[28px] p-4 sm:p-5 bg-gradient-to-br from-[#E0F7FA] via-[#FFF8E7] to-[#FFE8DF] border-2 border-cyan-300/80 shadow-soft space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-cyan-200/80 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 text-white flex items-center justify-center shadow-md shrink-0">
              <Sun className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black uppercase text-slate-900">
                Dashboard Hoạt Động &amp; Thống Kê Thời Gian Thực
              </h2>
              <p className="text-xs font-bold text-cyan-900">
                Tách bạch Nhập mới / Nhận trả bù &amp; Phát máu thực tế / Cho
                mượn – Đổi trả BM.04 (khớp 100% BM.02 &amp; A4)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["HOM_NAY", "Hôm nay (07h➔07h)"],
                ["TUAN_NAY", "7 ngày qua"],
                ["THANG_NAY", "Tháng này"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  apDungPreset(k);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-black border transition ${
                  presetLoc === k
                    ? "bg-cyan-600 text-white border-cyan-600 shadow-sm"
                    : "bg-white/90 text-cyan-900 border-cyan-200 hover:bg-cyan-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center bg-white/85 p-3.5 rounded-2xl border border-cyan-200">
          <div className="lg:col-span-4 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-cyan-700 shrink-0" />
            <div className="flex-1">
              <label className="block text-[10px] font-black uppercase text-cyan-800">
                Từ Ngày Giờ
              </label>
              <input
                type="datetime-local"
                value={tuNgayGio}
                onChange={(e) => {
                  setPresetLoc("TUY_CHINH");
                  setTuNgayGio(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-cyan-300 bg-cyan-50/40 text-xs font-black text-slate-900"
              />
            </div>
          </div>

          <div className="lg:col-span-4 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-orange-600 shrink-0" />
            <div className="flex-1">
              <label className="block text-[10px] font-black uppercase text-orange-800">
                Đến Ngày Giờ
              </label>
              <input
                type="datetime-local"
                value={denNgayGio}
                onChange={(e) => {
                  setPresetLoc("TUY_CHINH");
                  setDenNgayGio(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-orange-300 bg-orange-50/40 text-xs font-black text-slate-900"
              />
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500 to-sky-500 text-white text-center shadow-sm">
              <div className="text-[10px] font-black uppercase opacity-90">
                Nhập Mới Kỳ
              </div>
              <div className="text-xl font-black leading-tight">
                {thongKeTrongKy.tongNhapMoi}
              </div>
              {thongKeTrongKy.tongTraBu > 0 && (
                <div className="text-[10px] font-bold opacity-95">
                  +{thongKeTrongKy.tongTraBu} trả bù
                </div>
              )}
            </div>
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 text-white text-center shadow-sm">
              <div className="text-[10px] font-black uppercase opacity-90">
                Phát Máu Kỳ
              </div>
              <div className="text-xl font-black leading-tight">
                {thongKeTrongKy.tongPhat}
              </div>
              {thongKeTrongKy.tongMuonDoi > 0 && (
                <div className="text-[10px] font-bold opacity-95">
                  Mượn/Đổi: {thongKeTrongKy.tongMuonDoi}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {/* 1. Báo Cáo Phát Máu Thực Tế (Chỉ Đã Xuất) */}
          <div className="bg-white/95 rounded-2xl p-4 border border-orange-200 shadow-sm space-y-2.5">
            <h3 className="text-xs font-black uppercase text-orange-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-orange-500" /> Báo Cáo Phát Máu
              Thực Tế ({thongKeTrongKy.tongPhat})
            </h3>
            {thongKeTrongKy.phatTheoNhom.length === 0 ? (
              <div className="py-6 text-center text-xs font-semibold text-slate-400">
                Chưa có lượt phát máu thực tế trong khoảng lọc.
              </div>
            ) : (
              <div className="space-y-2">
                {thongKeTrongKy.phatTheoNhom.map(([nhom, cnt]) => {
                  const pct = Math.round((cnt / maxNhomPhat) * 100);
                  return (
                    <div key={nhom} className="space-y-0.5">
                      <div className="flex justify-between text-xs font-black">
                        <span className="text-slate-800">Nhóm {nhom}</span>
                        <span className="text-rose-600">{cnt} túi</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-orange-50 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-orange-400 to-rose-500"
                          style={{ width: `${Math.max(8, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1">
                  {thongKeTrongKy.phatTheoCP.map(([cp, cnt]) => (
                    <span
                      key={cp}
                      className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-950 text-[10px] font-black"
                    >
                      {cp}: {cnt}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {thongKeTrongKy.tongMuonDoi > 0 && (
              <div className="pt-2 border-t border-orange-100 text-[11px] font-bold text-indigo-900 bg-indigo-50/70 px-2.5 py-1.5 rounded-xl">
                BM.04 tách riêng: Cho mượn ({thongKeTrongKy.soChoMuon}) • Đổi
                trả ({thongKeTrongKy.soDoiTra})
              </div>
            )}
          </div>

          {/* 2. Báo Cáo Phân Phiếu & Tuyến (Chỉ Đã Xuất) */}
          <div className="bg-white/95 rounded-2xl p-4 border border-cyan-200 shadow-sm space-y-2.5">
            <h3 className="text-xs font-black uppercase text-cyan-900 flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-cyan-600" /> Báo Cáo Phân Phiếu
              &amp; Tuyến (Đã Xuất)
            </h3>

            <BieuDoDonutPastel
              tieuDe="Phân Phiếu"
              nhanA="Bảo Hiểm"
              giaTriA={thongKeTrongKy.soBH}
              mauA="#06b6d4"
              nhanB="Viện Phí"
              giaTriB={thongKeTrongKy.soVP}
              mauB="#f59e0b"
            />
            <BieuDoDonutPastel
              tieuDe="Tuyến Nhận"
              nhanA="Nội Viện"
              giaTriA={thongKeTrongKy.soNoiVien}
              mauA="#10b981"
              nhanB="Nhượng Ngoại Viện"
              giaTriB={thongKeTrongKy.soNgoaiVien}
              mauB="#6366f1"
            />
          </div>

          {/* 3. Tổng Nhập Mới Trong Kỳ & Tách Riêng Trả Bù */}
          <div className="bg-white/95 rounded-2xl p-4 border border-teal-200 shadow-sm space-y-2.5">
            <h3 className="text-xs font-black uppercase text-teal-900 flex items-center gap-1.5">
              <PackageCheck className="w-4 h-4 text-teal-600" /> Tổng Nhập Mới
              Trong Kỳ ({thongKeTrongKy.tongNhapMoi})
            </h3>
            {thongKeTrongKy.nhapTheoCP.length === 0 ? (
              <div className="py-5 text-center text-xs font-semibold text-slate-400">
                Chưa có lượt nhập kho mới trong khoảng lọc.
              </div>
            ) : (
              <div className="space-y-1.5">
                {thongKeTrongKy.nhapTheoCP.map(([cp, cnt]) => (
                  <div
                    key={cp}
                    className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-teal-50/70 border border-teal-100 text-xs font-bold"
                  >
                    <span className="text-slate-800">{cp}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-teal-600 text-white font-black">
                      +{cnt}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {thongKeTrongKy.tongTraBu > 0 && (
              <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-[11px] font-bold text-violet-950 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="uppercase font-black">Nhận Máu Trả Bù</span>
                  <span className="px-2 py-0.5 rounded-lg bg-violet-600 text-white font-black">
                    +{thongKeTrongKy.tongTraBu}
                  </span>
                </div>
                <div className="text-[10px] font-semibold text-violet-800">
                  Trả bù cho mượn: <strong>{thongKeTrongKy.soTraBuMuon}</strong>{" "}
                  • Trả bù đổi trả: <strong>{thongKeTrongKy.soTraBuDoi}</strong>
                </div>
              </div>
            )}
          </div>

          {/* 4. Báo Cáo Khoa – Đơn Vị Nhận Phát Máu & Tách Riêng Mượn/Đổi Trả */}
          <div className="md:col-span-2 bg-white/95 rounded-2xl p-4 border border-sky-200 shadow-sm space-y-3">
            <h3 className="text-xs font-black uppercase text-sky-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-sky-600" /> Báo Cáo Khoa – Đơn
              Vị Nhận Phát / Nhượng Máu ({thongKeTrongKy.phatTheoKhoa.length}{" "}
              đơn vị)
            </h3>
            {thongKeTrongKy.phatTheoKhoa.length === 0 ? (
              <div className="py-4 text-center text-xs font-semibold text-slate-400">
                Chưa có dữ liệu khoa/đơn vị nhận phát máu trong khoảng lọc.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 max-h-[175px] overflow-y-auto pr-1">
                {thongKeTrongKy.phatTheoKhoa.map(([khoa, cnt]) => {
                  const pct = Math.round((cnt / maxKhoaCount) * 100);
                  return (
                    <div key={khoa} className="space-y-0.5">
                      <div className="flex justify-between gap-2 text-[11px] font-bold">
                        <span className="text-slate-800 truncate">{khoa}</span>
                        <span className="text-sky-700 font-black shrink-0">
                          {cnt} túi
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-sky-50 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-500"
                          style={{ width: `${Math.max(8, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {thongKeTrongKy.muonDoiTheoDonVi.length > 0 && (
              <div className="pt-2.5 border-t border-sky-100 space-y-1.5">
                <div className="text-[11px] font-black uppercase text-indigo-900 flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600" />
                  <span>
                    Đơn Vị Mượn Máu &amp; Đổi Trả — BM.04 (Tách riêng khỏi phát
                    máu)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {thongKeTrongKy.muonDoiTheoDonVi.map(([dv, st]) => (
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

          {/* 5. Báo Cáo Đơn Vị Cấp Máu (Tách Nhập Mới • Phát • Trả Bù) */}
          <div className="bg-white/95 rounded-2xl p-4 border border-amber-200 shadow-sm space-y-2.5">
            <h3 className="text-xs font-black uppercase text-amber-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-amber-600" /> Báo Cáo Đơn Vị
              Cấp Máu
            </h3>
            {thongKeTrongKy.donViCapMau.length === 0 ? (
              <div className="py-5 text-center text-xs font-semibold text-slate-400">
                Chưa có dữ liệu nguồn trong khoảng lọc.
              </div>
            ) : (
              <div className="space-y-2">
                {thongKeTrongKy.donViCapMau.map(([dv, st]) => (
                  <div
                    key={dv}
                    className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs space-y-1"
                  >
                    <div className="font-black text-slate-800 truncate">
                      {dv}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-teal-100 text-teal-900">
                        Nhập mới: {st.nhap}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-900">
                        Phát: {st.phat}
                      </span>
                      {st.traBu > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-900">
                          Trả bù: {st.traBu}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CAMERA & MODAL HOÀN TRẢ */}
      <MayQuetMaVach
        dangMo={moCamera}
        tieuDe={
          cheDoNhieuTui
            ? "Quét Liên Tiếp Các Túi Máu Cho Cùng 1 Bệnh Nhân"
            : "Quét Mã Túi Máu Cần Cấp Phát"
        }
        cheDoLienTuc={cheDoNhieuTui}
        cheDoMacDinh="QR"
        tatAmMacDinh={true}
        demSoLuongQuet={cheDoNhieuTui ? danhSachTuiChon.length : undefined}
        onQuetThanhCong={(code) => {
          timVaChonTui(code);
        }}
        onDong={() => {
          setMoCamera(false);
        }}
      />

      {tuiHoanTra && (
        <div className="no-print fixed inset-0 z-[66] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleXacNhanHoanTra}
            className="bg-white rounded-3xl max-w-md w-full p-5 border-2 border-amber-300 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-600" /> Hoàn Trả Túi
                Máu Về Kho
              </h3>
              <button
                type="button"
                onClick={() => {
                  setTuiHoanTra(null);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950 space-y-1">
              <div className="orio-vn-name">
                Túi <strong className="font-mono">{tuiHoanTra.maTuiMau}</strong>{" "}
                ({tuiHoanTra.nhomMau}) đã xuất cho BN{" "}
                <strong>{chuanHoaChuoiVN(tuiHoanTra.hoTenMaBN)}</strong>.
              </div>
              <div className="text-[11px] font-bold text-slate-600">
                HSD: <strong>{dinhDangNgayVN(tuiHoanTra.hanSuDung)}</strong>
                {thongTinAnToanHoanTra.soPhutDaXuat >= 0 && (
                  <>
                    {" "}
                    • Đã xuất cách đây:{" "}
                    <strong
                      className={
                        thongTinAnToanHoanTra.qua30Phut
                          ? "text-rose-700"
                          : "text-emerald-700"
                      }
                    >
                      {thongTinAnToanHoanTra.soPhutDaXuat} phút
                    </strong>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(["Tồn Kho", "Đổi Trả"] as const).map((st) => {
                const biKhoaTonKho =
                  st === "Tồn Kho" && thongTinAnToanHoanTra.daHetHan;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={biKhoaTonKho}
                    onClick={() => {
                      setTrangThaiHoanTra(st);
                    }}
                    className={`py-2.5 rounded-xl text-xs font-black border-2 transition ${
                      biKhoaTonKho
                        ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through"
                        : trangThaiHoanTra === st
                        ? "bg-amber-100 border-amber-400 text-amber-950"
                        : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            {thongTinAnToanHoanTra.daHetHan && (
              <div className="p-3 rounded-2xl bg-rose-100 border-2 border-rose-400 text-rose-950 text-xs font-black flex items-start gap-2">
                <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  Túi máu ĐÃ QUÁ HẠN SỬ DỤNG (
                  {dinhDangNgayVN(tuiHoanTra.hanSuDung)}) — Hệ thống khóa không
                  cho đưa về &quot;Tồn Kho&quot; (chỉ cho phép nhận về trạng
                  thái &quot;Đổi Trả&quot; để xử lý/hủy).
                </span>
              </div>
            )}

            {!thongTinAnToanHoanTra.daHetHan &&
              trangThaiHoanTra === "Tồn Kho" &&
              thongTinAnToanHoanTra.qua30Phut && (
                <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 text-xs space-y-2">
                  <div className="font-black flex items-start gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      Cảnh báo dây chuyền lạnh (Thông tư 26/2013/TT-BYT): Túi
                      máu đã xuất quá 30 phút (
                      {thongTinAnToanHoanTra.soPhutDaXuat} phút)!
                    </span>
                  </div>
                  <label className="flex items-start gap-2 bg-white px-2.5 py-2 rounded-xl border border-rose-200 cursor-pointer text-[11px] font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={xacNhanQua30Phut}
                      onChange={(e) => {
                        setXacNhanQua30Phut(e.target.checked);
                      }}
                      className="w-4 h-4 accent-rose-600 mt-0.5 shrink-0"
                    />
                    <span>
                      Tôi đã kiểm tra cảm quan &amp; xác nhận túi máu được bảo
                      quản liên tục đúng nhiệt độ 2–6°C, đủ điều kiện nhập lại
                      &quot;Tồn Kho&quot;.
                    </span>
                  </label>
                </div>
              )}

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Lý do hoàn trả *
              </label>
              <input
                type="text"
                required
                value={lyDoHoanTra}
                onChange={(e) => {
                  setLyDoHoanTra(e.target.value);
                }}
                placeholder="VD: BN ngưng chỉ định truyền..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setTuiHoanTra(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={nutHoanTraBiKhoa}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-black uppercase"
              >
                {dangHoanTra ? "Đang xử lý..." : "Xác Nhận Hoàn Trả"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default CapPhatMau;
