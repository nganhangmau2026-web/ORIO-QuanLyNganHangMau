/**
 * ============================================================================
 *  CONTEXT ĐỒNG HỒ, HẠN CHÓT 4 CA, AUTO-LOGOUT 20P & CẬP NHẬT PWA (V4.3.2)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.2 (Auto-Logout 20p Toàn Diện PC + Read-Only + Mobile):
 *    1. Mở dangBatDemAutoLogout20p cho TẤT CẢ tài khoản User (Chủ phiên PC,
 *       Read-Only PC và Điện thoại); chỉ miễn cho Admin, phiên đang khóa 2B
 *       (logoutLocked / isBiKhoaCungToanApp) và khi đang mở phiên QR bàn giao
 *    2. Cập nhật tức thì realNowMs trên visibilitychange / focus khi PC hoặc
 *       Điện thoại mở lại sau giấc ngủ (Sleep/Wake), loại bỏ độ trễ kích hoạt
 *    3. Đồng bộ kiểm biên động kiemTraNgayTrucXuyenCa(ngayMucTieu, systemConfig)
 *       & loại trừ hinhThuc === "BAN_GIAO_DOT_XUAT" trong trangThaiHanChot
 *  - Bảo toàn 100%: Pre-Timeout Verification Gate + E-01 (15s cuối) cho Chủ
 *    phiên PC, CHAIN-01 cô lập tick 1s, C-05 khóa 2B & mã sự kiện AUTO_TIMEOUT_10M
 * ============================================================================
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CANH_BAO_TU_DANG_XUAT_PC_MS,
  THOI_GIAN_TU_DANG_XUAT_PC_MS,
} from "../cauHinh/HangSoHeThong";
import type { SoCaTruc, TrangThaiHanChotCa } from "../cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "./AmThanhYKhoa";
import { useBoNhoUngDung } from "./BoNhoUngDung";
import {
  congNgayIso,
  layGioTinCay,
  layThanhPhanGioVN,
  pad2,
} from "./KetNoiApi";
import { kiemTraNgayTrucXuyenCa } from "./QuyTacCaTruc";

interface OrioSwWindow extends Window {
  __ORIO_SW_WAITING_REG__?: ServiceWorkerRegistration | null;
  __ORIO_SW_USER_APPROVED_RELOAD__?: boolean;
}

const SU_KIEN_SW_CAP_NHAT = "orio-sw-update-ready";

export interface GiaTriDongHoContext {
  realNowMs: number;
  effectiveNowMs: number;
  gioHienTaiDisplay: string;
  trangThaiHanChot: TrangThaiHanChotCa;
  isBiKhoaCungToanApp: boolean;
  lyDoKhoaCung: string;
  conLaiTuDangXuatGiay: number | null;
  dangCanhBaoTuDangXuat: boolean;
  datLaiDemNguocHoatDong: () => void;
  coBanCapNhatPwa: boolean;
  kichHoatCapNhatPwa: () => void;
}

const DongHoContext = createContext<GiaTriDongHoContext | null>(null);

export function DongHoProvider({ children }: { children: React.ReactNode }) {
  const {
    auth,
    isAdmin,
    daDongBoLanDau,
    isOnline,
    isSandboxMode,
    isMobileUserRestricted,
    isChuPhienTrucHienTai,
    laChuPhienBiKhoa2B,
    khoDangDongBangBanGiao,
    yeuCauQrUrl,
    activeSession,
    banGiaoCa,
    systemConfig,
    shiftOverrides,
    ngayLamViec,
    caHienTai,
    laCa4DemQuaChuaChot,
    ngayCa4DemQua,
    adminClockOffsetMs,
    getLastUserActivityMs,
    markUserActivity,
    thongBao,
    dongBoTuCloud,
    dangXuatHeThong,
    khoaCungDoHuyHoacQuaHan,
  } = useBoNhoUngDung();

  const [realNowMs, setRealNowMs] = useState<number>(() =>
    layGioTinCay().getTime()
  );
  const [coBanCapNhatPwa, setCoBanCapNhatPwa] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return Boolean((window as OrioSwWindow).__ORIO_SW_WAITING_REG__?.waiting);
  });

  const daGuiKhoaQuaHanRef = useRef<string>("");
  const dangGuiKhoaQuaHanRef = useRef<boolean>(false);
  const daTuDangXuat20pRef = useRef<boolean>(false);
  const dangXacMinhTimeoutRef = useRef<boolean>(false);
  const daKiemTraMobile15sCuoiRef = useRef<boolean>(false);

  const thongBaoRef = useRef(thongBao);
  thongBaoRef.current = thongBao;
  const dongBoTuCloudRef = useRef(dongBoTuCloud);
  dongBoTuCloudRef.current = dongBoTuCloud;
  const dangXuatHeThongRef = useRef(dangXuatHeThong);
  dangXuatHeThongRef.current = dangXuatHeThong;
  const khoaCungRef = useRef(khoaCungDoHuyHoacQuaHan);
  khoaCungRef.current = khoaCungDoHuyHoacQuaHan;

  // Nhịp tick 1 giây bằng setTimeout đệ quy + bắt tức thì sự kiện tỉnh giấc Sleep/Wake
  useEffect(() => {
    let cancelled = false;
    let timerId: number | null = null;

    const tick = (): void => {
      if (cancelled) return;
      setRealNowMs(layGioTinCay().getTime());
      timerId = window.setTimeout(tick, 1000);
    };

    const onWakeOrFocus = (): void => {
      if (cancelled) return;
      if (document.visibilityState === "visible") {
        setRealNowMs(layGioTinCay().getTime());
      }
    };

    timerId = window.setTimeout(tick, 1000);
    window.addEventListener("focus", onWakeOrFocus);
    document.addEventListener("visibilitychange", onWakeOrFocus);

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener("focus", onWakeOrFocus);
      document.removeEventListener("visibilitychange", onWakeOrFocus);
    };
  }, []);

  // Lắng nghe sự kiện Service Worker có bản mới sẵn sàng
  useEffect(() => {
    const onSwReady = (): void => {
      setCoBanCapNhatPwa(true);
    };
    window.addEventListener(SU_KIEN_SW_CAP_NHAT, onSwReady);
    return () => {
      window.removeEventListener(SU_KIEN_SW_CAP_NHAT, onSwReady);
    };
  }, []);

  const kichHoatCapNhatPwa = useCallback(() => {
    const win = window as OrioSwWindow;
    win.__ORIO_SW_USER_APPROVED_RELOAD__ = true;
    const waiting = win.__ORIO_SW_WAITING_REG__?.waiting;
    if (waiting) {
      waiting.postMessage({ type: "SKIP_WAITING" });
      window.setTimeout(() => {
        window.location.reload();
      }, 1200);
    } else {
      window.location.reload();
    }
  }, []);

  useEffect(() => {
    daGuiKhoaQuaHanRef.current = "";
    dangGuiKhoaQuaHanRef.current = false;
    daTuDangXuat20pRef.current = false;
    dangXacMinhTimeoutRef.current = false;
    daKiemTraMobile15sCuoiRef.current = false;
  }, [auth?.token]);

  const effectiveNowMs =
    isAdmin && adminClockOffsetMs !== null
      ? realNowMs + adminClockOffsetMs
      : realNowMs;

  const gioHienTaiDisplay = useMemo(() => {
    const p = layThanhPhanGioVN(new Date(effectiveNowMs));
    return `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
  }, [effectiveNowMs]);

  const dangThamGiaBanGiao = Boolean(yeuCauQrUrl || khoDangDongBangBanGiao);

  const trangThaiHanChot = useMemo<TrangThaiHanChotCa>(() => {
    const dangTrucCa4DemQua = Boolean(
      laCa4DemQuaChuaChot &&
        isChuPhienTrucHienTai &&
        activeSession &&
        activeSession.date === ngayCa4DemQua &&
        Number(activeSession.shift) === 4
    );

    const ngayMucTieu = dangTrucCa4DemQua ? ngayCa4DemQua : ngayLamViec;
    const caMucTieu: SoCaTruc = dangTrucCa4DemQua ? 4 : caHienTai;

    // Kiểm tra động theo đúng ngayMucTieu (cấm đọc cờ tĩnh của ngày hôm nay)
    const laNgayXuyenCaMucTieu = kiemTraNgayTrucXuyenCa(
      ngayMucTieu,
      systemConfig
    ).laNgayTrucXuyenCa;
    const mienHanChotCaNho = laNgayXuyenCaMucTieu && caMucTieu < 4;

    const caKey = String(caMucTieu) as "1" | "2" | "3" | "4";
    const gioHanChot = systemConfig.deadlines[caKey] || "11:30";
    const [hhStr, mmStr] = gioHanChot.split(":");
    const hh = Number(hhStr) || 0;
    const mm = Number(mmStr) || 0;

    const ngayHanChot =
      caMucTieu === 4 ? congNgayIso(ngayMucTieu, 1) : ngayMucTieu;

    const vnNow = layThanhPhanGioVN(new Date(effectiveNowMs));
    const nowUtcMs = Date.UTC(
      vnNow.year,
      vnNow.month - 1,
      vnNow.day,
      vnNow.hour,
      vnNow.minute,
      vnNow.second
    );
    const [dy, dm, dd] = ngayHanChot.split("-").map(Number);
    const deadlineUtcMs = Date.UTC(dy, dm - 1, dd, hh, mm, 0);

    const conLaiGiay = Math.floor((deadlineUtcMs - nowUtcMs) / 1000);
    const ov = shiftOverrides[`${ngayMucTieu}_CA${caMucTieu}`];
    const dangDuocGiaHan = Boolean(
      (activeSession && activeSession.deadlineOverrideUntil > realNowMs) ||
        (ov && Number(ov.graceUntilMs || 0) > realNowMs)
    );
    const warnSec = (systemConfig.warningBeforeMinutes || 15) * 60;

    const caDaHoanThanh = banGiaoCa.some(
      (b) =>
        b.ngayBC === ngayMucTieu &&
        Number(b.caTruc) === caMucTieu &&
        b.trangThai === "HOAN_THANH" &&
        b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
    );

    return {
      caHienTai: caMucTieu,
      ngayTruc: ngayMucTieu,
      laCa4DemQua: dangTrucCa4DemQua,
      laNgayTrucXuyenCa: laNgayXuyenCaMucTieu,
      gioHanChot,
      conLaiGiay,
      dangCanhBao:
        daDongBoLanDau &&
        !mienHanChotCaNho &&
        !caDaHoanThanh &&
        !dangDuocGiaHan &&
        conLaiGiay > 0 &&
        conLaiGiay <= warnSec,
      daQuaHanKhoaCung:
        daDongBoLanDau &&
        !mienHanChotCaNho &&
        !caDaHoanThanh &&
        !dangDuocGiaHan &&
        conLaiGiay <= 0,
      dangDuocGiaHan,
    };
  }, [
    daDongBoLanDau,
    laCa4DemQuaChuaChot,
    isChuPhienTrucHienTai,
    activeSession,
    ngayCa4DemQua,
    caHienTai,
    ngayLamViec,
    effectiveNowMs,
    realNowMs,
    systemConfig,
    shiftOverrides,
    banGiaoCa,
  ]);

  useEffect(() => {
    if (trangThaiHanChot.dangDuocGiaHan) {
      daGuiKhoaQuaHanRef.current = "";
    }
  }, [trangThaiHanChot.dangDuocGiaHan, shiftOverrides]);

  // C-05: Chỉ đánh dấu đã gửi khóa 2B nếu máy chủ xác nhận thành công; tự gửi lại khi có mạng
  useEffect(() => {
    if (
      !auth ||
      isAdmin ||
      auth.mustChange ||
      !daDongBoLanDau ||
      !isOnline ||
      isSandboxMode ||
      isMobileUserRestricted ||
      !isChuPhienTrucHienTai ||
      dangThamGiaBanGiao
    ) {
      return;
    }
    const targetDate = trangThaiHanChot.ngayTruc || ngayLamViec;
    const targetShift = trangThaiHanChot.caHienTai;
    const lockKey = `${targetDate}_CA${targetShift}`;
    if (
      trangThaiHanChot.daQuaHanKhoaCung &&
      !activeSession?.logoutLocked &&
      daGuiKhoaQuaHanRef.current !== lockKey &&
      !dangGuiKhoaQuaHanRef.current
    ) {
      dangGuiKhoaQuaHanRef.current = true;
      void khoaCungRef
        .current(
          `Quá hạn chót bàn giao Ca ${targetShift} (${trangThaiHanChot.gioHanChot}) nhưng chưa hoàn thành giao nhận.`,
          "SHIFT_DEADLINE_LOCKED",
          targetDate,
          targetShift
        )
        .then((ok) => {
          dangGuiKhoaQuaHanRef.current = false;
          if (ok) {
            daGuiKhoaQuaHanRef.current = lockKey;
          }
        });
    }
  }, [
    auth,
    isAdmin,
    daDongBoLanDau,
    isOnline,
    isSandboxMode,
    isMobileUserRestricted,
    isChuPhienTrucHienTai,
    dangThamGiaBanGiao,
    trangThaiHanChot,
    activeSession?.logoutLocked,
    ngayLamViec,
  ]);

  const isBiKhoaCungToanApp = useMemo(() => {
    if (!auth || isAdmin) return false;
    if (yeuCauQrUrl) return false;
    if (activeSession?.logoutLocked) return true;
    if (
      !daDongBoLanDau ||
      isMobileUserRestricted ||
      dangThamGiaBanGiao ||
      !isChuPhienTrucHienTai
    ) {
      return false;
    }
    return Boolean(trangThaiHanChot.daQuaHanKhoaCung);
  }, [
    auth,
    isAdmin,
    yeuCauQrUrl,
    activeSession?.logoutLocked,
    daDongBoLanDau,
    isMobileUserRestricted,
    dangThamGiaBanGiao,
    isChuPhienTrucHienTai,
    trangThaiHanChot.daQuaHanKhoaCung,
  ]);

  const lyDoKhoaCung = useMemo(() => {
    if (activeSession?.lockReason) return activeSession.lockReason;
    if (trangThaiHanChot.daQuaHanKhoaCung) {
      return `Quá hạn chót bàn giao Ca ${trangThaiHanChot.caHienTai} (${trangThaiHanChot.gioHanChot}).`;
    }
    return "Không hoàn thành giao nhận.";
  }, [activeSession?.lockReason, trangThaiHanChot]);

  // V4.3.2: Áp dụng tự đăng xuất 20 phút cho TẤT CẢ User (Chủ phiên PC + Read-Only PC + Điện thoại)
  // Chỉ miễn cho Admin, phiên đang khóa cứng 2B và khi đang mở phiên QR bàn giao
  const dangBatDemAutoLogout20p = Boolean(
    auth &&
      !auth.mustChange &&
      !isAdmin &&
      !isSandboxMode &&
      !khoDangDongBangBanGiao &&
      !yeuCauQrUrl &&
      !activeSession?.logoutLocked &&
      !laChuPhienBiKhoa2B &&
      !isBiKhoaCungToanApp
  );

  const datLaiDemNguocHoatDong = useCallback(() => {
    markUserActivity();
    daTuDangXuat20pRef.current = false;
    dangXacMinhTimeoutRef.current = false;
    daKiemTraMobile15sCuoiRef.current = false;
  }, [markUserActivity]);

  const conLaiTuDangXuatGiay = useMemo<number | null>(() => {
    if (!dangBatDemAutoLogout20p) return null;
    const elapsed = Math.max(0, realNowMs - getLastUserActivityMs());
    const remainMs = Math.max(0, THOI_GIAN_TU_DANG_XUAT_PC_MS - elapsed);
    return Math.ceil(remainMs / 1000);
  }, [dangBatDemAutoLogout20p, realNowMs, getLastUserActivityMs]);

  const dangCanhBaoTuDangXuat = Boolean(
    conLaiTuDangXuatGiay !== null &&
      conLaiTuDangXuatGiay > 0 &&
      conLaiTuDangXuatGiay * 1000 <= CANH_BAO_TU_DANG_XUAT_PC_MS
  );

  // E-01: Kiểm tra nhẹ 1 lần ở mốc <= 15s cuối cho Chủ phiên để bắt kịp thao tác mới từ thiết bị kia
  useEffect(() => {
    if (
      !dangBatDemAutoLogout20p ||
      !isChuPhienTrucHienTai ||
      conLaiTuDangXuatGiay === null
    ) {
      daKiemTraMobile15sCuoiRef.current = false;
      return;
    }
    if (conLaiTuDangXuatGiay > 20) {
      daKiemTraMobile15sCuoiRef.current = false;
      return;
    }
    if (
      conLaiTuDangXuatGiay <= 15 &&
      conLaiTuDangXuatGiay > 0 &&
      !daKiemTraMobile15sCuoiRef.current
    ) {
      daKiemTraMobile15sCuoiRef.current = true;
      void dongBoTuCloudRef.current(false);
    }
  }, [dangBatDemAutoLogout20p, isChuPhienTrucHienTai, conLaiTuDangXuatGiay]);

  // V4.3.2: Chủ phiên thực hiện Pre-Timeout Verification Gate trước khi đăng xuất; Read-Only PC & Mobile đăng xuất ngay tại 0s
  useEffect(() => {
    if (
      !dangBatDemAutoLogout20p ||
      conLaiTuDangXuatGiay === null ||
      conLaiTuDangXuatGiay > 0 ||
      daTuDangXuat20pRef.current ||
      dangXacMinhTimeoutRef.current
    ) {
      return;
    }

    let cancelled = false;
    const laChuPhienPc = isChuPhienTrucHienTai && !isMobileUserRestricted;

    const thucHienDangXuat = (): void => {
      if (cancelled || daTuDangXuat20pRef.current) return;
      const nowCheck = layGioTinCay().getTime();
      const elapsedAfter = Math.max(0, nowCheck - getLastUserActivityMs());
      if (elapsedAfter < THOI_GIAN_TU_DANG_XUAT_PC_MS) {
        daKiemTraMobile15sCuoiRef.current = false;
        return;
      }

      daTuDangXuat20pRef.current = true;
      phatAmThanhYKhoa("CANH_BAO");
      thongBaoRef.current(
        laChuPhienPc
          ? "⏰ Quá 20 phút không thao tác — Hệ thống tự động đăng xuất (cả PC & Điện thoại) để đồng nghiệp tiếp quản ca!"
          : "⏰ Quá 20 phút không thao tác — Hệ thống tự động đăng xuất phiên trên thiết bị này để bảo mật!",
        "warning"
      );
      void dangXuatHeThongRef.current({ reason: "AUTO_TIMEOUT_10M" });
    };

    if (isChuPhienTrucHienTai) {
      dangXacMinhTimeoutRef.current = true;
      void dongBoTuCloudRef
        .current(false)
        .catch(() => undefined)
        .finally(() => {
          dangXacMinhTimeoutRef.current = false;
          thucHienDangXuat();
        });
    } else {
      thucHienDangXuat();
    }

    return () => {
      cancelled = true;
    };
  }, [
    dangBatDemAutoLogout20p,
    isChuPhienTrucHienTai,
    isMobileUserRestricted,
    conLaiTuDangXuatGiay,
    getLastUserActivityMs,
  ]);

  const value = useMemo<GiaTriDongHoContext>(
    () => ({
      realNowMs,
      effectiveNowMs,
      gioHienTaiDisplay,
      trangThaiHanChot,
      isBiKhoaCungToanApp,
      lyDoKhoaCung,
      conLaiTuDangXuatGiay,
      dangCanhBaoTuDangXuat,
      datLaiDemNguocHoatDong,
      coBanCapNhatPwa,
      kichHoatCapNhatPwa,
    }),
    [
      realNowMs,
      effectiveNowMs,
      gioHienTaiDisplay,
      trangThaiHanChot,
      isBiKhoaCungToanApp,
      lyDoKhoaCung,
      conLaiTuDangXuatGiay,
      dangCanhBaoTuDangXuat,
      datLaiDemNguocHoatDong,
      coBanCapNhatPwa,
      kichHoatCapNhatPwa,
    ]
  );

  return (
    <DongHoContext.Provider value={value}>{children}</DongHoContext.Provider>
  );
}

export function useDongHoUngDung(): GiaTriDongHoContext {
  const ctx = useContext(DongHoContext);
  if (!ctx) {
    throw new Error("useDongHoUngDung phải được gọi bên trong DongHoProvider");
  }
  return ctx;
}
