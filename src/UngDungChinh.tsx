/**
 * ============================================================================
 *  VỎ XƯƠNG SỐNG MASTER UI V4.3.2 — ORIO - BLOODBANK (100% TRONG APP)
 *  Khoa Xét Nghiệm – Bệnh viện Đa khoa Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Cập nhật V4.3.2 (Đồng Bộ Read-Only Toàn Tuần & Auto-Logout 20p Toàn Diện):
 *    1. Nối trực tiếp lyDoReadOnlyHienTai vào dải thông báo Read-Only đầu trang
 *       (hiển thị chính xác lý do SHIFT_DUTY_OWNER T2–T6 hoặc Ngày trực xuyên
 *       ca T7/CN/Lễ trên cả PC & Mobile khi nút Tiếp quản phiên bị ẩn)
 *    2. BannerTuDangXuat20p tự phân biệt phạm vi hiển thị (Chủ phiên PC: cả PC
 *       & Điện thoại; Read-Only PC / Mobile: phiên trên thiết bị này) và luôn
 *       bấm được nút "Tôi Vẫn Đang Làm Việc" kể cả khi <main> đang inert
 *  - Bảo toàn 100%: V4.2.3 (100% Trong App + PIN 4 số trên Camera + ORIO_LOGIN),
 *    huy hiệu soPhieuChoChot trên Tab In Tem 247, CHAIN-01 cô lập tick 1s trong
 *    5 component lá, lazy-load MayQuetMaVach & inert Read-Only
 * ============================================================================
 */

import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  Clock,
  CloudUpload,
  Download,
  Droplets,
  Eye,
  Fingerprint,
  KeyRound,
  Lock,
  LogOut,
  MonitorCheck,
  Moon,
  Package,
  Printer,
  QrCode,
  RefreshCw,
  Repeat2,
  RotateCcw,
  Settings,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { DANH_SACH_PHAN_HE } from "./cauHinh/DanhSachPhanHe";
import { TEN_UNG_DUNG, THONG_TIN_4_CA } from "./cauHinh/HangSoHeThong";
import type {
  MaPhanHe,
  PhienLamViec,
  SoCaTruc,
  ThongTinNguoiDung,
} from "./cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "./dichVu/AmThanhYKhoa";
import { BoNhoUngDungProvider, useBoNhoUngDung } from "./dichVu/BoNhoUngDung";
import { DongHoProvider, useDongHoUngDung } from "./dichVu/DongHoContext";
import {
  congNgayIso,
  dinhDangNgayVN,
  layGioTinCay,
  layThanhPhanGioVN,
  pad2,
} from "./dichVu/KetNoiApi";
import { dangKySinhTracHocWebAuthn } from "./dichVu/XacThucThietBi";
import {
  HopThoaiDoiMatKhau,
  HopThoaiMatMaCap2,
  ManHinhDangNhap,
  type KetQuaDangNhapBundle,
} from "./thanhPhanDungChung/ManHinhDangNhap";
import {
  ManHinhKhoaCungToanApp,
  ThanhCanhBaoSandboxVaHanChot,
} from "./thanhPhanDungChung/ThanhCanhBaoSandbox";
import {
  DanhSachThongBaoNoi,
  KhungBaoVeLoiUngDung,
  LogoOrioBloodbank,
} from "./thanhPhanDungChung/ThongBaoNoi";
import { TraCuuNhanhTuiMau } from "./thanhPhanDungChung/TraCuuNhanhTuiMau";

const MayQuetMaVach = lazy(() => import("./thanhPhanDungChung/MayQuetMaVach"));
const KhoMauVaNhapKho = lazy(() => import("./phanHe/KhoMauVaNhapKho"));
const CapPhatMau = lazy(() => import("./phanHe/CapPhatMau"));
const GiaoNhanDoiTraPdf = lazy(() => import("./phanHe/GiaoNhanDoiTraPdf"));
const InTemNhiet247 = lazy(() => import("./phanHe/InTemNhiet247"));
const BanGiaoCaTruc = lazy(() => import("./phanHe/BanGiaoCaTruc"));
const LopPhuBanGiaoDiDong = lazy(() =>
  import("./phanHe/BanGiaoCaTruc").then((m) => ({
    default: m.LopPhuBanGiaoDiDong,
  }))
);
const BaoCaoCuoiThangA4 = lazy(() => import("./phanHe/BaoCaoCuoiThangA4"));
const HopThoaiXemTruocBM02 = lazy(() =>
  import("./phanHe/BaoCaoCuoiThangA4").then((m) => ({
    default: m.HopThoaiXemTruocBM02,
  }))
);
const QuanTriHeThong = lazy(() => import("./phanHe/QuanTriHeThong"));

function layBieuTuongPhanHe(
  ma: MaPhanHe,
  className = "w-4 h-4"
): React.ReactNode {
  switch (ma) {
    case "KHO_MAU":
      return <Package className={className} />;
    case "CAP_PHAT":
      return <Droplets className={className} />;
    case "IN_TEM_247":
      return <Printer className={className} />;
    case "GIAO_NHAN_PDF":
      return <ArrowLeftRight className={className} />;
    case "BAN_GIAO_CA":
      return <Repeat2 className={className} />;
    case "BAO_CAO_A4":
      return <BarChart3 className={className} />;
    case "QUAN_TRI":
      return <Settings className={className} />;
    default:
      return <Package className={className} />;
  }
}

function KhungTaiPhanHe() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
      <RefreshCw className="w-6 h-6 animate-spin text-sky-600" />
      <span className="text-xs font-black uppercase tracking-wider">
        Đang nạp phân hệ...
      </span>
    </div>
  );
}

/* ==================== 5 COMPONENT LÁ CÔ LẬP NHỊP TICK 1 GIÂY (CHAIN-01) ==================== */

function DongHoTrenHeader({
  isAdmin,
  adminClockOverrideActive,
  ngayLamViec,
  onMoModalDongHoAdmin,
}: {
  isAdmin: boolean;
  adminClockOverrideActive: boolean;
  ngayLamViec: string;
  onMoModalDongHoAdmin: () => void;
}) {
  const { gioHienTaiDisplay } = useDongHoUngDung();

  if (isAdmin) {
    return (
      <button
        type="button"
        onClick={onMoModalDongHoAdmin}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border transition ${
          adminClockOverrideActive
            ? "bg-fuchsia-600 text-white border-fuchsia-300 font-black animate-pulse"
            : "bg-slate-800/80 hover:bg-slate-700 text-white/95 border-slate-600"
        }`}
        title="Chỉnh Ngày – Giờ làm việc riêng của Admin (Admin Clock Override)"
      >
        <CalendarClock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span className="font-mono text-[10px] sm:text-[11px]">
          {dinhDangNgayVN(ngayLamViec)} • {gioHienTaiDisplay}
        </span>
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-white/90 font-mono text-[10px] sm:text-[11px]">
      <Clock className="w-3 h-3 text-amber-300 shrink-0" />
      {dinhDangNgayVN(ngayLamViec)} • {gioHienTaiDisplay}
    </span>
  );
}

function NutCapNhatPwaHeader() {
  const { coBanCapNhatPwa, kichHoatCapNhatPwa } = useDongHoUngDung();
  if (!coBanCapNhatPwa) return null;
  return (
    <button
      type="button"
      onClick={kichHoatCapNhatPwa}
      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 border border-emerald-200 text-[11px] font-black flex items-center gap-1 shadow-md animate-pulse"
      title="Đã có phiên bản ORIO - Bloodbank mới — Bấm để cập nhật an toàn khi đã lưu xong dữ liệu"
    >
      <Sparkles className="w-3.5 h-3.5 shrink-0" />
      <span>Cập nhật mới</span>
    </button>
  );
}

function BannerTuDangXuat20p() {
  const { isChuPhienTrucHienTai, isMobileUserRestricted } = useBoNhoUngDung();
  const {
    conLaiTuDangXuatGiay,
    dangCanhBaoTuDangXuat,
    datLaiDemNguocHoatDong,
  } = useDongHoUngDung();

  if (!dangCanhBaoTuDangXuat || conLaiTuDangXuatGiay === null) return null;

  const laChuPhienPc = isChuPhienTrucHienTai && !isMobileUserRestricted;

  return (
    <div className="no-print bg-gradient-to-r from-rose-700 via-red-600 to-orange-600 text-white px-3 sm:px-5 py-2 shadow-md border-b border-rose-300/60">
      <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-200 animate-pulse shrink-0" />
          <span>
            ⏰ Không thấy thao tác gần 20 phút — Hệ thống sẽ tự đăng xuất{" "}
            {laChuPhienPc ? "(cả PC & Điện thoại)" : "phiên trên thiết bị này"}{" "}
            sau{" "}
            <strong className="px-1.5 py-0.5 rounded bg-black/25 font-mono text-amber-200">
              {conLaiTuDangXuatGiay}s
            </strong>
            !
          </span>
        </div>
        <button
          type="button"
          onClick={datLaiDemNguocHoatDong}
          className="px-3.5 py-1 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 text-[11px] font-black uppercase shadow-sm shrink-0"
        >
          Tôi Vẫn Đang Làm Việc
        </button>
      </div>
    </div>
  );
}

function BannerDieuChinhAdmin({
  ngayLamViec,
  caHienTai,
  onMoModalDongHoAdmin,
  onXoaDongHoAdmin,
}: {
  ngayLamViec: string;
  caHienTai: SoCaTruc;
  onMoModalDongHoAdmin: () => void;
  onXoaDongHoAdmin: () => void;
}) {
  const { gioHienTaiDisplay } = useDongHoUngDung();

  return (
    <div className="no-print bg-gradient-to-r from-fuchsia-700 via-purple-700 to-indigo-700 text-white px-3 sm:px-5 py-2 shadow-md border-b border-fuchsia-300/40">
      <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-amber-300 shrink-0" />
          <span>
            ĐANG DÙNG CHẾ ĐỘ ĐIỀU CHỈNH CỦA ADMIN:{" "}
            <strong className="font-mono text-amber-200">
              {dinhDangNgayVN(ngayLamViec)} • {gioHienTaiDisplay} (Ca{" "}
              {caHienTai})
            </strong>{" "}
            — Chỉ áp dụng trên phiên Admin (User vẫn khóa chặt theo giờ máy
            chủ).
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onMoModalDongHoAdmin}
            className="px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-black uppercase"
          >
            Đổi giờ khác
          </button>
          <button
            type="button"
            onClick={onXoaDongHoAdmin}
            className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black uppercase flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Trả Về Giờ &amp; Ca Thực Tế
          </button>
        </div>
      </div>
    </div>
  );
}

function DemNguocDuyetPc({ expiresAt }: { expiresAt: number }) {
  const { effectiveNowMs } = useDongHoUngDung();
  return (
    <div className="text-[11px] font-bold text-rose-700">
      Hết hạn sau: {Math.max(0, Math.ceil((expiresAt - effectiveNowMs) / 1000))}
      s
    </div>
  );
}

function CongKiemSoatKhoaCung({ children }: { children: React.ReactNode }) {
  const { auth, isMobileUserRestricted, handoverState } = useBoNhoUngDung();
  const { isBiKhoaCungToanApp } = useDongHoUngDung();

  if (!isBiKhoaCungToanApp) {
    return <>{children}</>;
  }

  const laNguoiGiaoDangMoQrKhoa2B = Boolean(
    auth &&
      !isMobileUserRestricted &&
      handoverState &&
      (handoverState.status === "WAITING_RECEIVER" ||
        handoverState.status === "RECEIVER_CHECKING" ||
        handoverState.status === "WAITING_SENDER_SCAN") &&
      (handoverState.senderId.trim().toLowerCase() ===
        auth.user.id.trim().toLowerCase() ||
        handoverState.senderName.trim().toLowerCase() ===
          auth.user.name.trim().toLowerCase())
  );

  return laNguoiGiaoDangMoQrKhoa2B ? (
    <Suspense fallback={<KhungTaiPhanHe />}>
      <BanGiaoCaTruc />
    </Suspense>
  ) : (
    <ManHinhKhoaCungToanApp />
  );
}

/* ==================== NỘI DUNG CHÍNH (0 SUBSCRIPTION TICK 1 GIÂY) ==================== */

function NoiDungUngDungChinh() {
  const {
    apiUrl,
    auth,
    setAuth,
    isAdmin,
    thietBiCucBo,
    isTouchDevice,
    isMobileViewport,
    isMobileUserRestricted,
    activeSession,
    setActiveSession,
    lastReleasedSession,
    isReadOnlyKhacChuPhien,
    lyDoReadOnlyHienTai,
    coTheTiepQuanPhien,
    dangTiepQuanPhien,
    tiepQuanPhienTruc,
    pendingPcLogin,
    pheDuyetDangNhapPc,
    pendingBm02,
    napYeuCauQrNoiBo,
    napMaPinBanGiaoNoiBo,
    ngayLamViec,
    caHienTai,
    adminClockOffsetMs,
    adminClockOverrideActive,
    adminCaOverride,
    datCaAdmin,
    datDongHoAdmin,
    xoaDongHoAdmin,
    daCaiDatPwa,
    coTheCaiPwaAndroid,
    kichHoatCaiPwaAndroid,
    tabHienTai,
    chuyenTab,
    soPhieuChoChot,
    cheDoTrucDem,
    doiCheDoTrucDem,
    batAmThanh,
    doiTrangThaiAmThanh,
    outbox,
    dayHangDoiOutbox,
    xoaMucOutbox,
    isOnline,
    isSyncing,
    thongBao,
    dongBoTuCloud,
    goiApiCoToken,
    dangXuatHeThong,
  } = useBoNhoUngDung();

  const [moDoiMatKhau, setMoDoiMatKhau] = useState<boolean>(false);
  const [moMatMaCap2, setMoMatMaCap2] = useState<boolean>(false);
  const [dangDangKyMay, setDangDangKyMay] = useState<boolean>(false);
  const [moHopOutbox, setMoHopOutbox] = useState<boolean>(false);
  const [moQuetQrBanGiao, setMoQuetQrBanGiao] = useState<boolean>(false);
  const [moHopDongHoAdmin, setMoHopDongHoAdmin] = useState<boolean>(false);
  const [nhapDongHoAdmin, setNhapDongHoAdmin] = useState<string>("");
  const [moHopCaiPwa, setMoHopCaiPwa] = useState<boolean>(false);
  const [dangXuLyDuyetPc, setDangXuLyDuyetPc] = useState<boolean>(false);

  const mainRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = mainRef.current as (HTMLElement & { inert?: boolean }) | null;
    if (el) {
      el.inert = isReadOnlyKhacChuPhien;
    }
  }, [isReadOnlyKhacChuPhien]);

  const moModalDongHoAdmin = useCallback((): void => {
    if (!isAdmin) return;
    const baseMs = layGioTinCay().getTime();
    const effMs =
      adminClockOverrideActive && adminClockOffsetMs !== null
        ? baseMs + adminClockOffsetMs
        : baseMs;
    const p = layThanhPhanGioVN(new Date(effMs));
    setNhapDongHoAdmin(
      `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(
        p.minute
      )}`
    );
    setMoHopDongHoAdmin(true);
  }, [isAdmin, adminClockOverrideActive, adminClockOffsetMs]);

  if (!auth) return null;

  const handleLuuDongHoAdmin = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (datDongHoAdmin(nhapDongHoAdmin)) {
      setMoHopDongHoAdmin(false);
    }
  };

  const chonNhanhCaAdmin = (gioHm: string): void => {
    const ngayHienChon = nhapDongHoAdmin.slice(0, 10) || ngayLamViec;
    setNhapDongHoAdmin(`${ngayHienChon}T${gioHm}`);
  };

  const dichNgayAdmin = (deltaNgay: number): void => {
    const ngayHienChon = nhapDongHoAdmin.slice(0, 10) || ngayLamViec;
    const gioHienChon = nhapDongHoAdmin.slice(11, 16) || "08:00";
    setNhapDongHoAdmin(
      `${congNgayIso(ngayHienChon, deltaNgay)}T${gioHienChon}`
    );
  };

  const handleBamNutCaiApp = async (): Promise<void> => {
    if (coTheCaiPwaAndroid) {
      const ok = await kichHoatCaiPwaAndroid();
      if (ok) {
        thongBao(
          "✅ Đã cài đặt ORIO - Bloodbank ra màn hình chính!",
          "success"
        );
        return;
      }
    }
    setMoHopCaiPwa(true);
  };

  const handleQuetDuocQrBanGiaoNoiBo = (rawCode: string): void => {
    setMoQuetQrBanGiao(false);
    const kq = napYeuCauQrNoiBo(rawCode);
    if (kq.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(kq.message, "success");
    } else {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(kq.message, "error");
    }
  };

  const handleNhapPinBanGiaoNoiBo = (rawPin: string): void => {
    setMoQuetQrBanGiao(false);
    const kq = napMaPinBanGiaoNoiBo(rawPin);
    if (kq.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(kq.message, "success");
    } else {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(kq.message, "error");
    }
  };

  const handleDangKyThietBiChinhChu = async (): Promise<void> => {
    if (!thietBiCucBo) return;
    setDangDangKyMay(true);
    let credId = "";
    let legacyMode = false;

    if (thietBiCucBo.hoTroWebAuthn) {
      const bio = await dangKySinhTracHocWebAuthn(auth.user.id, auth.user.name);
      if (bio.ok) {
        credId = bio.credId;
      } else {
        legacyMode = true;
      }
    } else {
      legacyMode = true;
    }

    const res = await goiApiCoToken("registerDevice", {
      deviceId: thietBiCucBo.deviceId,
      deviceLabel: thietBiCucBo.deviceLabel,
      webAuthnCredId: credId,
      legacyMode,
    });
    setDangDangKyMay(false);

    if (res.ok && res.body.user) {
      const updatedUser = res.body.user as ThongTinNguoiDung;
      setAuth((prev) => (prev ? { ...prev, user: updatedUser } : prev));
      thongBao(
        String(res.body.message || "Đã gửi đăng ký thiết bị chính chủ!"),
        "success"
      );
    } else {
      thongBao(
        String(res.body.message || "Không thể đăng ký thiết bị này."),
        "error"
      );
    }
  };

  const caTheme = THONG_TIN_4_CA[caHienTai];
  const danhSachTabHienThi = DANH_SACH_PHAN_HE.filter(
    (p) => !p.chiAdmin || isAdmin
  );
  const danhSachBottomNav = danhSachTabHienThi.filter(
    (p) => p.hienTrenBottomNav
  );

  const thietBiDaKhopMayNay = Boolean(
    thietBiCucBo &&
      auth.user.deviceStatus === "APPROVED" &&
      auth.user.deviceId === thietBiCucBo.deviceId
  );

  const curUidLower = auth.user.id.trim().toLowerCase();
  const coMucOutboxTamDung = outbox.some((x) => x.paused);
  const soMucOutboxCuaToi = outbox.filter(
    (x) => !x.ownerUserId || x.ownerUserId.trim().toLowerCase() === curUidLower
  ).length;
  const soMucOutboxNguoiKhac = outbox.length - soMucOutboxCuaToi;

  return (
    <div className="orio-app-shell min-h-screen bg-[#F5F9FF] text-slate-800 flex flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-0 transition-colors">
      {!isMobileUserRestricted && pendingBm02 && (
        <Suspense fallback={null}>
          <HopThoaiXemTruocBM02 />
        </Suspense>
      )}
      {!isMobileUserRestricted && !auth.mustChange && <TraCuuNhanhTuiMau />}

      {/* MASTER HEADER — CHUẨN SAFE-AREA TAI THỎ iOS & GỌN 2 DÒNG TRÊN MOBILE DỌC */}
      <header className="no-print sticky top-0 z-40 bg-gradient-to-r from-slate-950 via-slate-900 to-sky-950 text-white shadow-lg border-b border-amber-400/40 pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1560px] mx-auto px-3 sm:px-5 py-2 sm:py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
          {/* HÀNG 1: Logo + Tên hệ thống + Đồng hồ & Nhãn Ca */}
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <LogoOrioBloodbank kichThuoc="sm" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h1 className="text-[13px] sm:text-base font-black uppercase tracking-wider text-white truncate">
                    {TEN_UNG_DUNG}
                    <span className="hidden sm:inline"> • BVĐK CÀ MAU</span>
                  </h1>
                  <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-[10px] font-black tracking-[0.14em] uppercase text-amber-300 shadow-sm">
                    ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] font-semibold text-sky-300 mt-0.5">
                  <span className="hidden md:inline">
                    Khoa Xét Nghiệm • Ngân Hàng Máu
                  </span>

                  <DongHoTrenHeader
                    isAdmin={isAdmin}
                    adminClockOverrideActive={adminClockOverrideActive}
                    ngayLamViec={ngayLamViec}
                    onMoModalDongHoAdmin={moModalDongHoAdmin}
                  />

                  {isAdmin ? (
                    <select
                      aria-label="Chọn Ca làm việc (Admin)"
                      value={String(caHienTai)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "AUTO") {
                          datCaAdmin(null);
                        } else {
                          const num = Number(val);
                          if (
                            num === 1 ||
                            num === 2 ||
                            num === 3 ||
                            num === 4
                          ) {
                            datCaAdmin(num as SoCaTruc);
                          }
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer focus:outline-none ring-1 ring-white/30 ${caTheme.badgeClass}`}
                      title="Đặc quyền Admin: Chọn trực tiếp Ca 1 / Ca 2 / Ca 3 / Ca 4 (tự đồng bộ bộ lọc Tab 2)"
                    >
                      {([1, 2, 3, 4] as SoCaTruc[]).map((ca) => {
                        const inf = THONG_TIN_4_CA[ca];
                        return (
                          <option
                            key={ca}
                            value={String(ca)}
                            className="bg-slate-900 text-white font-bold"
                          >
                            {inf.nhanNgan} ({inf.khungGio})
                          </option>
                        );
                      })}
                      {adminCaOverride !== null && (
                        <option
                          value="AUTO"
                          className="bg-slate-800 text-amber-300 font-bold"
                        >
                          ↻ Trả về Ca tự động
                        </option>
                      )}
                    </select>
                  ) : (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black whitespace-nowrap ${caTheme.badgeClass}`}
                    >
                      {caTheme.nhanNgan}
                      <span className="hidden xs:inline">
                        {" "}
                        ({caTheme.khungGio})
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* HÀNG 2 (Mobile) / BÊN PHẢI (Desktop): Cụm công cụ điều khiển gọn sạch */}
          <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <NutCapNhatPwaHeader />

              {isTouchDevice && !isMobileUserRestricted && (
                <button
                  type="button"
                  onClick={() => {
                    setMoQuetQrBanGiao(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white border border-violet-300/60 text-[11px] font-black flex items-center gap-1 shadow-sm"
                  title="Quét QR Bàn Giao / Duyệt PC hoặc nhập mã PIN 4 số ngay trong App"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR Ca</span>
                </button>
              )}

              {!daCaiDatPwa && (
                <button
                  type="button"
                  onClick={() => {
                    void handleBamNutCaiApp();
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:opacity-95 text-white border border-cyan-300/60 text-[11px] font-black flex items-center gap-1 shadow-sm transition"
                  title="Cài đặt ORIO - Bloodbank ra màn hình chính Android / iPhone"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Cài App</span>
                </button>
              )}

              {outbox.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMoHopOutbox(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 border shadow-sm transition ${
                    coMucOutboxTamDung
                      ? "bg-rose-600 text-white border-rose-300 animate-pulse"
                      : "bg-amber-400 text-slate-950 border-amber-200 animate-pulse"
                  }`}
                  title="Xem Hàng đợi Offline (Outbox)"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{outbox.length}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const sapBat = !batAmThanh;
                  doiTrangThaiAmThanh();
                  if (sapBat) phatAmThanhYKhoa("THANH_CONG", true);
                }}
                className={`p-2 rounded-xl border transition ${
                  batAmThanh
                    ? "bg-emerald-900/60 text-emerald-300 border-emerald-500/50 hover:bg-emerald-800/70"
                    : "bg-slate-800 text-slate-400 border-slate-700 hover:text-white"
                }`}
                title={
                  batAmThanh
                    ? "Đang bật Âm thanh cảnh báo y khoa 3 cấp"
                    : "Đang tắt Âm thanh cảnh báo"
                }
              >
                {batAmThanh ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={doiCheDoTrucDem}
                className={`p-2 rounded-xl border transition ${
                  cheDoTrucDem
                    ? "bg-indigo-600 text-amber-200 border-indigo-400 shadow-sm"
                    : "bg-slate-800 text-sky-200 border-slate-700 hover:bg-slate-700"
                }`}
                title={
                  cheDoTrucDem
                    ? "Đang bật Chế độ Trực Đêm Pastel Midnight"
                    : "Chuyển sang Chế độ Trực Đêm dịu mắt (Ca 4)"
                }
              >
                {cheDoTrucDem ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                disabled={dangDangKyMay || thietBiDaKhopMayNay}
                onClick={() => {
                  void handleDangKyThietBiChinhChu();
                }}
                className={`p-2 sm:px-2.5 sm:py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 border transition ${
                  thietBiDaKhopMayNay
                    ? "bg-emerald-600/90 text-white border-emerald-400/60 cursor-default"
                    : auth.user.deviceStatus === "PENDING"
                    ? "bg-amber-500/90 text-slate-950 border-amber-300"
                    : "bg-sky-600/80 hover:bg-sky-500 text-white border-sky-400/60"
                }`}
                title={
                  thietBiDaKhopMayNay
                    ? `Máy chính chủ (${auth.user.deviceLabel})`
                    : "Đăng ký điện thoại chính chủ 1–1"
                }
              >
                {thietBiDaKhopMayNay ? (
                  <ShieldCheck className="w-3.5 h-3.5" />
                ) : thietBiCucBo?.hoTroWebAuthn ? (
                  <Fingerprint className="w-3.5 h-3.5" />
                ) : (
                  <Smartphone className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">
                  {dangDangKyMay
                    ? "Đang khóa..."
                    : thietBiDaKhopMayNay
                    ? "Máy chính chủ"
                    : auth.user.deviceStatus === "PENDING"
                    ? "Chờ duyệt máy"
                    : "Đăng ký máy"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void dongBoTuCloud(true);
                }}
                className={`p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 border transition ${
                  isOnline
                    ? "bg-slate-800 hover:bg-slate-700 text-sky-200 border-slate-700"
                    : "bg-rose-600 text-white border-rose-400"
                }`}
                title="Đồng bộ dữ liệu với Google Sheets"
              >
                {isOnline ? (
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
                  />
                ) : (
                  <WifiOff className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">
                  {isOnline ? "Đã đồng bộ" : "Offline"}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1 bg-slate-800/90 border border-slate-700 rounded-xl px-2 py-1 min-w-0">
              <span className="text-[11px] sm:text-xs font-black text-sky-100 max-w-[110px] sm:max-w-none truncate px-1 orio-vn-name">
                {auth.user.name}
                {isAdmin && (
                  <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-black">
                    ADMIN
                  </span>
                )}
              </span>
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMoMatMaCap2(true);
                  }}
                  className={`p-1.5 rounded-lg transition ${
                    auth.user.hasSecondPassword
                      ? "text-emerald-300 hover:text-white hover:bg-emerald-700/70"
                      : "text-amber-300 hover:text-white hover:bg-amber-600/70"
                  }`}
                  title={
                    auth.user.hasSecondPassword
                      ? "Đổi Mật mã cấp 2 (Dự phòng ca đêm 17:00 – 07:00)"
                      : "Đặt Mật mã cấp 2 (Dự phòng ca đêm 17:00 – 07:00)"
                  }
                >
                  <Lock className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMoDoiMatKhau(true);
                }}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700"
                title="Đổi mật khẩu chính"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  void dangXuatHeThong();
                }}
                className="p-1.5 rounded-lg text-rose-300 hover:text-white hover:bg-rose-600/80"
                title="Đăng xuất"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {!isMobileUserRestricted && (
          <div className="max-w-[1560px] mx-auto px-3 sm:px-5 flex items-center gap-1 overflow-x-auto border-t border-slate-800/80 pt-1">
            {danhSachTabHienThi.map((ph, idx) => {
              const active = tabHienTai === ph.ma;
              const hienBadgeChoChot =
                ph.ma === "IN_TEM_247" && soPhieuChoChot > 0;
              return (
                <button
                  key={ph.ma}
                  type="button"
                  onClick={() => {
                    chuyenTab(ph.ma);
                  }}
                  title={
                    hienBadgeChoChot
                      ? `Đang có ${soPhieuChoChot} túi máu chờ bấm xác nhận cấp phát tại Tab In Tem 247`
                      : undefined
                  }
                  className={`px-3.5 py-2.5 rounded-t-xl text-xs font-black uppercase tracking-wide whitespace-nowrap flex items-center gap-1.5 transition shrink-0 ${
                    active
                      ? cheDoTrucDem
                        ? "bg-[#0B1120] text-sky-300 shadow-sm border-t border-x border-slate-700"
                        : ph.chiAdmin
                        ? "bg-[#F5F9FF] text-amber-700 shadow-sm"
                        : "bg-[#F5F9FF] text-sky-900 shadow-sm"
                      : ph.chiAdmin
                      ? "text-amber-300 hover:text-amber-200 hover:bg-slate-800/60"
                      : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  {layBieuTuongPhanHe(ph.ma)}
                  <span>
                    {idx + 1}. {ph.tieuDe}
                  </span>
                  {hienBadgeChoChot && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-black leading-none shadow-sm ring-1 ring-amber-200/80 animate-pulse">
                      {soPhieuChoChot}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* DẢI THÔNG BÁO CỐ ĐỊNH CHẾ ĐỘ CHỈ XEM (READ-ONLY) & TIẾP QUẢN PHIÊN NGUYÊN TỬ */}
      {isReadOnlyKhacChuPhien && (
        <div className="no-print sticky top-[54px] sm:top-[62px] z-30 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white px-3 sm:px-5 py-2.5 shadow-md border-b-2 border-amber-200/70">
          <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2.5 text-xs font-bold">
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <Eye className="w-4 h-4 text-amber-100 shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-snug orio-vn-name">
                {!coTheTiepQuanPhien && lyDoReadOnlyHienTai ? (
                  <>
                    👁️ <strong>CHẾ ĐỘ CHỈ XEM (READ-ONLY)</strong> —{" "}
                    {lyDoReadOnlyHienTai}
                  </>
                ) : activeSession && activeSession.mainUser ? (
                  <>
                    👁️ <strong>CHẾ ĐỘ CHỈ XEM (READ-ONLY)</strong> — Ca trực
                    đang do{" "}
                    <strong className="underline">
                      {activeSession.mainUser}
                    </strong>{" "}
                    nắm giữ. Bạn chỉ có thể quan sát hoặc bấm{" "}
                    <strong>Quét QR Bàn Giao</strong> khi đồng nghiệp giao ca.
                  </>
                ) : lastReleasedSession && lastReleasedSession.userName ? (
                  <>
                    👁️ <strong>CHẾ ĐỘ CHỈ XEM (READ-ONLY)</strong> — Ca trực
                    trước do{" "}
                    <strong className="underline">
                      {lastReleasedSession.userName}
                    </strong>{" "}
                    nắm giữ. <strong>{lastReleasedSession.userName}</strong> đã
                    rời phiên, bạn hãy bấm <strong>Tiếp quản phiên</strong>.
                  </>
                ) : (
                  <>
                    👁️ <strong>CHẾ ĐỘ CHỈ XEM (READ-ONLY)</strong> — Phiên trực
                    PC hiện đang trống. Bạn hãy bấm{" "}
                    <strong>Tiếp quản phiên</strong> để bắt đầu thao tác.
                  </>
                )}
              </span>
            </div>

            {coTheTiepQuanPhien && (
              <button
                type="button"
                disabled={dangTiepQuanPhien}
                onClick={() => {
                  void tiepQuanPhienTruc();
                }}
                className="px-4 py-1.5 rounded-xl bg-white hover:bg-amber-50 disabled:opacity-60 text-rose-700 text-xs font-black uppercase shadow-md flex items-center gap-1.5 shrink-0 active:scale-[0.98] transition"
              >
                <Zap className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  {dangTiepQuanPhien ? "Đang tiếp quản..." : "Tiếp Quản Phiên"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* CẢNH BÁO TỰ ĐĂNG XUẤT 60 GIÂY CUỐI (COMPONENT LÁ TỰ CẬP NHẬT 1S — NGOÀI <main>) */}
      <BannerTuDangXuat20p />

      {isAdmin && (adminClockOverrideActive || adminCaOverride !== null) && (
        <BannerDieuChinhAdmin
          ngayLamViec={ngayLamViec}
          caHienTai={caHienTai}
          onMoModalDongHoAdmin={moModalDongHoAdmin}
          onXoaDongHoAdmin={xoaDongHoAdmin}
        />
      )}

      <ThanhCanhBaoSandboxVaHanChot />

      <main
        ref={(el) => {
          mainRef.current = el;
        }}
        aria-disabled={isReadOnlyKhacChuPhien}
        className={`flex-1 max-w-[1560px] w-full mx-auto px-2.5 sm:px-5 py-3 sm:py-4 transition-all ${
          isReadOnlyKhacChuPhien
            ? "opacity-55 grayscale-[15%] pointer-events-none select-none"
            : ""
        }`}
      >
        <Suspense fallback={<KhungTaiPhanHe />}>
          {isMobileUserRestricted ? (
            <KhoMauVaNhapKho />
          ) : (
            <>
              {tabHienTai === "KHO_MAU" && <KhoMauVaNhapKho />}
              {tabHienTai === "CAP_PHAT" && <CapPhatMau />}
              {tabHienTai === "GIAO_NHAN_PDF" && <GiaoNhanDoiTraPdf />}
              {tabHienTai === "IN_TEM_247" && <InTemNhiet247 />}
              {tabHienTai === "BAN_GIAO_CA" && <BanGiaoCaTruc />}
              {tabHienTai === "BAO_CAO_A4" && <BaoCaoCuoiThangA4 />}
              {tabHienTai === "QUAN_TRI" && isAdmin && <QuanTriHeThong />}
            </>
          )}
        </Suspense>
      </main>

      <footer className="no-print hidden lg:block bg-slate-950 text-center py-3 border-t border-slate-800">
        <span className="text-[11px] font-black tracking-[0.22em] uppercase bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-200 bg-clip-text text-transparent">
          ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG • ORIO BLOODBANK BVĐK CÀ
          MAU ✦
        </span>
      </footer>

      {isMobileUserRestricted ? (
        <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t-2 border-sky-200 shadow-[0_-6px_24px_rgba(15,23,42,0.1)] px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
            <button
              type="button"
              disabled={isReadOnlyKhacChuPhien}
              onClick={() => {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`min-h-[46px] py-2.5 px-3 rounded-2xl border-2 text-xs font-black uppercase flex items-center justify-center gap-2 shadow-sm transition ${
                isReadOnlyKhacChuPhien
                  ? "bg-slate-100 border-slate-300 text-slate-400 cursor-not-allowed"
                  : "bg-emerald-100 border-emerald-400 text-emerald-950 active:scale-[0.98]"
              }`}
            >
              <Package
                className={`w-5 h-5 shrink-0 ${
                  isReadOnlyKhacChuPhien ? "text-slate-400" : "text-emerald-700"
                }`}
              />
              <span>
                {isReadOnlyKhacChuPhien ? "Chỉ Xem Kho" : "Nhập Kho Máu"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoQuetQrBanGiao(true);
              }}
              className="min-h-[46px] py-2.5 px-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-black uppercase flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition"
            >
              <QrCode className="w-5 h-5 shrink-0" />
              <span>Quét QR Bàn Giao</span>
            </button>
          </div>
        </nav>
      ) : (
        <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-sky-200 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-5 gap-1">
            {danhSachBottomNav.map((ph) => {
              const active = tabHienTai === ph.ma;
              const hienBadgeChoChot =
                ph.ma === "IN_TEM_247" && soPhieuChoChot > 0;
              return (
                <button
                  key={ph.ma}
                  type="button"
                  onClick={() => {
                    chuyenTab(ph.ma);
                  }}
                  className={`relative py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition ${
                    active
                      ? "bg-sky-100 text-sky-900 font-black"
                      : "text-slate-500 font-bold hover:bg-slate-50"
                  }`}
                >
                  {hienBadgeChoChot && (
                    <span className="absolute top-0.5 right-1.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black leading-none shadow-sm animate-pulse">
                      {soPhieuChoChot}
                    </span>
                  )}
                  {layBieuTuongPhanHe(ph.ma, "w-5 h-5")}
                  <span className="text-[10px] leading-tight truncate max-w-full">
                    {ph.tenNganMobile}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* POPUP PHÊ DUYỆT ĐĂNG NHẬP PC TRỰC TIẾP TRÊN ĐIỆN THOẠI CHÍNH CHỦ */}
      {pendingPcLogin &&
        !isAdmin &&
        (isMobileViewport || thietBiDaKhopMayNay) && (
          <div className="no-print fixed inset-0 z-[75] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-[28px] max-w-md w-full p-6 border-2 border-sky-400 shadow-2xl text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg">
                <MonitorCheck className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-900 text-[11px] font-black uppercase">
                  Xác Nhận Đăng Nhập 2 Lớp (PC)
                </span>
                <h3 className="text-base font-black uppercase text-slate-900 pt-1">
                  Máy Tính PC Đang Yêu Cầu Đăng Nhập!
                </h3>
                <p className="text-xs font-semibold text-slate-600 leading-relaxed orio-vn-name">
                  Tài khoản <strong>{pendingPcLogin.userName}</strong> vừa nhập
                  đúng mật khẩu trên PC. Kiểm tra mã đối chiếu trên màn hình PC
                  trước khi bấm Cho phép:
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-sky-50 border-2 border-sky-300 space-y-1">
                <div className="text-[10px] font-black uppercase text-sky-700">
                  Mã Đối Chiếu 4 Số Trên Màn Hình PC
                </div>
                <div className="text-3xl font-black font-mono tracking-[0.35em] text-sky-950 pl-2">
                  {pendingPcLogin.verifyCode}
                </div>
                <DemNguocDuyetPc expiresAt={pendingPcLogin.expiresAt} />
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={dangXuLyDuyetPc}
                  onClick={() => {
                    void (async () => {
                      setDangXuLyDuyetPc(true);
                      await pheDuyetDangNhapPc("APPROVE");
                      setDangXuLyDuyetPc(false);
                    })();
                  }}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-sky-600 hover:opacity-95 disabled:opacity-50 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 active:scale-[0.98] transition"
                >
                  {thietBiCucBo?.hoTroWebAuthn && !auth.user.legacyMode ? (
                    <Fingerprint className="w-5 h-5" />
                  ) : (
                    <ShieldCheck className="w-5 h-5" />
                  )}
                  <span>
                    {dangXuLyDuyetPc
                      ? "Đang xác thực chính chủ..."
                      : "Cho Phép Đăng Nhập PC (FaceID / Vân Tay)"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={dangXuLyDuyetPc}
                  onClick={() => {
                    void (async () => {
                      setDangXuLyDuyetPc(true);
                      await pheDuyetDangNhapPc("REJECT");
                      setDangXuLyDuyetPc(false);
                    })();
                  }}
                  className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 border border-rose-200 text-xs font-black uppercase"
                >
                  ✖ Từ Chối (Không Phải Tôi)
                </button>
              </div>
            </div>
          </div>
        )}

      {moQuetQrBanGiao && (
        <Suspense fallback={null}>
          <MayQuetMaVach
            dangMo={moQuetQrBanGiao}
            tieuDe="Quét QR Bàn Giao / Duyệt PC (Trong App)"
            moTa="Soi thẳng vào QR NGƯỜI NHẬN (Bước 1), QR NGƯỜI GIAO (mốc ≥ 50%) hoặc QR Duyệt PC ngay trong App — Hoặc bấm Nhập mã PIN 4 số nếu Camera bị chói."
            cheDoLienTuc={false}
            cheDoMacDinh="QR"
            tatAmMacDinh={true}
            nhapMaDuPhong={{
              nhanNut: "Nhập mã PIN 4 số",
              tieuDe: "Nhập Mã PIN 4 Số Bàn Giao Ca",
              moTa: "Nhập mã PIN 4 số đang hiển thị trên màn hình PC (PIN Người nhận ở Bước 1, hoặc PIN Người giao khi đã đạt ≥ 50% ở Bước 2).",
              doDai: 4,
              placeholder: "••••",
              chiSo: true,
              onXacNhanMa: (pin) => {
                handleNhapPinBanGiaoNoiBo(pin);
              },
            }}
            onQuetThanhCong={(code) => {
              handleQuetDuocQrBanGiaoNoiBo(code);
            }}
            onDong={() => {
              setMoQuetQrBanGiao(false);
            }}
          />
        </Suspense>
      )}

      {isAdmin && moHopDongHoAdmin && (
        <div className="no-print fixed inset-0 z-[67] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleLuuDongHoAdmin}
            className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 border-2 border-fuchsia-300 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-fuchsia-100 text-fuchsia-700 flex items-center justify-center">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase text-slate-900">
                    Chỉnh Ngày – Giờ Làm Việc (Admin)
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Dùng khi nhập/cấp phát bù ca cũ hoặc kiểm tra hạn chót
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMoHopDongHoAdmin(false);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-black uppercase text-slate-600">
                Chọn Ngày &amp; Giờ mong muốn (GMT+7):
              </label>
              <input
                type="datetime-local"
                required
                value={nhapDongHoAdmin}
                onChange={(e) => {
                  setNhapDongHoAdmin(e.target.value);
                }}
                className="w-full px-3.5 py-3 rounded-2xl border-2 border-fuchsia-300 bg-fuchsia-50/30 text-sm font-black text-slate-900 focus:outline-none focus:border-fuchsia-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase text-slate-500">
                Chọn nhanh ngày &amp; khung giờ 4 ca:
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    dichNgayAdmin(-1);
                  }}
                  className="py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black"
                >
                  ← Lùi 1 ngày
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = layThanhPhanGioVN(layGioTinCay());
                    setNhapDongHoAdmin(
                      `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(
                        p.hour
                      )}:${pad2(p.minute)}`
                    );
                  }}
                  className="py-1.5 px-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-black"
                >
                  Giờ hiện tại
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dichNgayAdmin(1);
                  }}
                  className="py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black"
                >
                  Tới 1 ngày →
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {(
                  [
                    ["Ca 1", "08:00"],
                    ["Ca 2", "12:00"],
                    ["Ca 3", "15:00"],
                    ["Ca 4", "20:00"],
                  ] as const
                ).map(([label, hm]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      chonNhanhCaAdmin(hm);
                    }}
                    className="py-2 rounded-xl bg-fuchsia-50 hover:bg-fuchsia-100 border border-fuchsia-200 text-fuchsia-950 text-[11px] font-black"
                  >
                    {label} ({hm})
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-950 leading-relaxed">
              Chỉ áp dụng trong phiên đăng nhập hiện tại của Admin. Tài khoản
              nhân viên (User) vẫn luôn khóa chặt theo giờ máy chủ Google.
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              {adminClockOverrideActive || adminCaOverride !== null ? (
                <button
                  type="button"
                  onClick={() => {
                    xoaDongHoAdmin();
                    setMoHopDongHoAdmin(false);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Về giờ thực tế
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMoHopDongHoAdmin(false);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  Đóng
                </button>
              )}

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:opacity-95 text-white text-xs font-black uppercase shadow-md"
              >
                Áp Dụng Giờ Admin
              </button>
            </div>
          </form>
        </div>
      )}

      {moHopCaiPwa && (
        <div className="no-print fixed inset-0 z-[67] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 border-2 border-cyan-300 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-cyan-100 text-cyan-700 flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase text-slate-900">
                    Cài Đặt App ORIO - Bloodbank
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Chạy toàn màn hình như ứng dụng thật trên Android &amp; iOS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMoHopCaiPwa(false);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5">
                <div className="font-black uppercase text-sky-900 flex items-center gap-1.5">
                  <Share className="w-4 h-4 text-sky-600" /> Trên iPhone / iPad
                  (Bắt buộc dùng Safari)
                </div>
                <ol className="list-decimal pl-5 space-y-1 font-semibold text-slate-700">
                  <li>
                    Mở link Vercel của ORIO - Bloodbank bằng trình duyệt{" "}
                    <strong>Safari</strong>.
                  </li>
                  <li>
                    Bấm biểu tượng <strong>Chia sẻ (Share)</strong> ở giữa thanh
                    dưới cùng.
                  </li>
                  <li>
                    Cuộn xuống chọn{" "}
                    <strong>Thêm vào MH chính (Add to Home Screen)</strong> ➔
                    bấm <strong>Thêm</strong>.
                  </li>
                </ol>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <div className="font-black uppercase text-emerald-900 flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-emerald-600" /> Trên Android
                  (Chrome / Edge)
                </div>
                <ol className="list-decimal pl-5 space-y-1 font-semibold text-slate-700">
                  <li>
                    Mở link Vercel bằng <strong>Google Chrome</strong> hoặc{" "}
                    <strong>Edge</strong>.
                  </li>
                  <li>
                    Bấm dấu <strong>⋮ (3 chấm góc phải trên)</strong> ➔ chọn{" "}
                    <strong>Cài đặt ứng dụng (Install app)</strong> hoặc{" "}
                    <strong>Thêm vào màn hình chính</strong>.
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMoHopCaiPwa(false);
              }}
              className="w-full py-2.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black uppercase"
            >
              Đã Hiểu
            </button>
          </div>
        </div>
      )}

      {moHopOutbox && (
        <div className="no-print fixed inset-0 z-[66] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 border-2 border-amber-300 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CloudUpload className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="text-sm font-black uppercase text-slate-900">
                    Hàng Đợi Đồng Bộ Offline (Outbox: {outbox.length})
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Chỉ tự động đồng bộ giao dịch thuộc tài khoản{" "}
                    <strong>{auth.user.name}</strong> ({soMucOutboxCuaToi} mục)
                    để đảm bảo đúng danh tính ISO 15189
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMoHopOutbox(false);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {soMucOutboxNguoiKhac > 0 && (
              <div className="p-3 rounded-2xl bg-violet-50 border border-violet-300 text-violet-950 text-[11px] font-bold">
                ⚠️ Có <strong>{soMucOutboxNguoiKhac}</strong> giao dịch offline
                thuộc tài khoản đồng nghiệp khác trên máy tính này. Hệ thống
                khóa không đẩy nhầm bằng tên của bạn (các mục bị lỗi tạm dừng
                của đồng nghiệp khác sẽ không chặn cấp phát khẩn của ca hiện
                tại).
              </div>
            )}

            {outbox.length === 0 ? (
              <div className="py-6 text-center text-xs font-bold text-emerald-700">
                ✅ Toàn bộ giao dịch đã đồng bộ sạch lên Google Sheets!
              </div>
            ) : (
              <div className="space-y-2">
                {outbox.map((item) => {
                  const thuocToi =
                    !item.ownerUserId ||
                    item.ownerUserId.trim().toLowerCase() === curUidLower;
                  return (
                    <div
                      key={item.qid}
                      className={`p-3 rounded-2xl border text-xs flex items-start justify-between gap-2 ${
                        !thuocToi
                          ? "bg-violet-50/70 border-violet-200 text-violet-950"
                          : item.paused
                          ? "bg-rose-50 border-rose-300 text-rose-900"
                          : "bg-amber-50 border-amber-200 text-amber-950"
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-black">{item.moTa}</span>
                          {item.ownerUserId && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                                thuocToi
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-violet-200 text-violet-950"
                              }`}
                            >
                              ID: {item.ownerUserId}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono opacity-80">
                          Action: {item.action} • Đã thử: {item.attempts} lần
                        </div>
                        {item.lastError && (
                          <div className="text-[11px] font-bold text-rose-700">
                            {item.lastError}
                          </div>
                        )}
                      </div>
                      {(thuocToi || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => {
                            xoaMucOutbox(item.qid);
                          }}
                          className="p-1.5 rounded-lg bg-white hover:bg-rose-100 text-rose-600 border border-rose-200 shrink-0"
                          title="Xóa khỏi hàng đợi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMoHopOutbox(false);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Đóng
              </button>
              {soMucOutboxCuaToi > 0 && !isReadOnlyKhacChuPhien && (
                <button
                  type="button"
                  onClick={() => {
                    void dayHangDoiOutbox(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Gửi Lại Mục Của Tôi (
                  {soMucOutboxCuaToi})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <HopThoaiDoiMatKhau
        dangMo={moDoiMatKhau || auth.mustChange}
        batBuoc={auth.mustChange}
        apiUrl={apiUrl}
        token={auth.token}
        userId={auth.user.id}
        hoTen={auth.user.name}
        deviceType={isMobileViewport ? "MOBILE" : "PC"}
        onDong={() => {
          setMoDoiMatKhau(false);
        }}
        onThanhCong={(newToken, nextActiveSession?: PhienLamViec | null) => {
          setAuth((prev) =>
            prev ? { ...prev, token: newToken, mustChange: false } : prev
          );
          if (nextActiveSession !== undefined) {
            setActiveSession(nextActiveSession);
          }
          setMoDoiMatKhau(false);
          thongBao("Đổi mật khẩu thành công!", "success");
        }}
        onDangXuat={() => {
          void dangXuatHeThong({ giuQrUrl: auth.mustChange });
        }}
      />

      <HopThoaiMatMaCap2
        dangMo={moMatMaCap2}
        apiUrl={apiUrl}
        token={auth.token}
        userId={auth.user.id}
        hoTen={auth.user.name}
        daCoMatMaCap2={Boolean(auth.user.hasSecondPassword)}
        onDong={() => {
          setMoMatMaCap2(false);
        }}
        onThanhCong={(updatedUser) => {
          if (updatedUser) {
            setAuth((prev) => (prev ? { ...prev, user: updatedUser } : prev));
          } else {
            setAuth((prev) =>
              prev
                ? {
                    ...prev,
                    user: { ...prev.user, hasSecondPassword: true },
                  }
                : prev
            );
          }
          setMoMatMaCap2(false);
          thongBao(
            "Đã lưu Mật mã cấp 2 thành công! (Chỉ có hiệu lực dự phòng khung đêm 17:00 – 07:00 GMT+7).",
            "success"
          );
        }}
      />
    </div>
  );
}

/* ==================== KHUNG NGOÀI CÔ LẬP TOÀN BỘ ỨNG DỤNG ==================== */

function KhungNgoaiUngDung() {
  const {
    apiUrl,
    setApiUrl,
    auth,
    setAuth,
    thietBiCucBo,
    isMobileViewport,
    setSystemConfig,
    setShiftOverrides,
    setActiveSession,
    setLastReleasedSession,
    handoverState,
    setHandoverState,
    khoDangDongBangBanGiao,
    setPendingBm02,
    yeuCauQrUrl,
    toasts,
  } = useBoNhoUngDung();

  const handleDangNhapThanhCong = useCallback(
    (bundle: KetQuaDangNhapBundle) => {
      setAuth(bundle.auth);
      setActiveSession(bundle.activeSession);
      if (bundle.lastReleasedSession !== undefined) {
        setLastReleasedSession(bundle.lastReleasedSession || null);
      }
      setHandoverState(bundle.handoverState);
      setPendingBm02(bundle.pendingBm02);
      if (bundle.systemConfig) {
        setSystemConfig(bundle.systemConfig);
      }
      if (bundle.shiftOverrides) {
        setShiftOverrides(bundle.shiftOverrides);
      }
    },
    [
      setAuth,
      setActiveSession,
      setLastReleasedSession,
      setHandoverState,
      setPendingBm02,
      setSystemConfig,
      setShiftOverrides,
    ]
  );

  if (!auth) {
    return (
      <div className="orio-app-shell min-h-screen">
        <DanhSachThongBaoNoi toasts={toasts} />
        <ManHinhDangNhap
          apiUrl={apiUrl}
          yeuCauQrUrl={yeuCauQrUrl}
          isMobileViewport={isMobileViewport}
          thietBiCucBo={thietBiCucBo}
          onDoiApiUrl={setApiUrl}
          onDangNhapThanhCong={handleDangNhapThanhCong}
        />
      </div>
    );
  }

  const canNapLopPhuBanGiao = Boolean(
    yeuCauQrUrl ||
      khoDangDongBangBanGiao ||
      handoverState?.status === "ACCEPTED"
  );

  return (
    <div className="orio-app-shell min-h-screen">
      <DanhSachThongBaoNoi toasts={toasts} />
      {canNapLopPhuBanGiao && (
        <Suspense fallback={null}>
          <LopPhuBanGiaoDiDong />
        </Suspense>
      )}
      <CongKiemSoatKhoaCung>
        <NoiDungUngDungChinh />
      </CongKiemSoatKhoaCung>
    </div>
  );
}

export function UngDungChinh() {
  return (
    <KhungBaoVeLoiUngDung>
      <BoNhoUngDungProvider>
        <DongHoProvider>
          <KhungNgoaiUngDung />
        </DongHoProvider>
      </BoNhoUngDungProvider>
    </KhungBaoVeLoiUngDung>
  );
}

export default UngDungChinh;
