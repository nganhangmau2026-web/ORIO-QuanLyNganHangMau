/**
 * ============================================================================
 *  BỘ NHỚ TRUNG TÂM ỨNG DỤNG (REACT CONTEXT V4.3.4-LTS — ORIO-ARCH V2)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (Đồng Nhất Biên Ca 4 T6➔T7 & Giảm 75% Tải Ping GAS):
 *    1. laCa4DemQuaChuaChot & isReadOnlyKhacChuPhien: giữ hiệu lực khi Ca 4 đêm
 *       qua có ân hạn kéo quá 09:30 và truyền ngayKiemQuyenXuyenCa theo đúng
 *       ngày mục tiêu (khớp 100% effectiveDutyDateForWriteCheck_ bên BE)
 *    2. guiPingLoop: kiểm tra cục bộ mỗi 30s — có thao tác thật hoặc vừa vượt
 *       biên 10:30/06:30 thì gửi pingSession ngay; khi PC đứng yên giãn nhịp
 *       gửi mạng còn 120s/lần (kết hợp BE bỏ ghi Sheet khi đứng yên)
 *    3. Đồng bộ tự động Live Product Registry (capNhatDanhMucChePhamHoatDong)
 *       ngay trước khi nạp khoMauGoc & ngay khi Admin lưu CAU_HINH_CHE_PHAM
 *  - Bảo toàn 100%: Toàn bộ V4.3.2 (Auto-Logout 20p toàn diện PC+Mobile, cắt
 *    vòng lặp dương pingSession <-> dongBoHoatDongTuXa, QuyTacCaTruc.ts,
 *    SHIFT_DUTY_OWNER, hàng đợi Tab 3, Outbox, đa tab & IndexedDB cache)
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
  CAU_HINH_CHE_PHAM_MAC_DINH,
  CAU_HINH_HE_THONG_MAC_DINH,
  CAU_HINH_NGUON_MAC_DINH,
  KHOA_LUU_TRU,
  MAC_DINH_API_URL,
  capNhatDanhMucChePhamHoatDong,
} from "../cauHinh/HangSoHeThong";
import type {
  BanGhiBanGiaoCa,
  BieuMauTruyenMauTam,
  CapNhatThongTinBNPhieuCho,
  CauHinhChePham,
  CauHinhHeThong,
  CauHinhNguon,
  DuLieuChuyenInTem,
  DuLieuJsonArchive,
  GhiChuBaoCaoThang,
  MaPhanHe,
  MapQuyenGiaHanCa,
  MucKhayNhapLoLuuTru,
  NgayTrucXuyenCaBoSung,
  NguoiDungCongKhai,
  PhienLamViec,
  PhieuCapPhatChoChot,
  SoCaTruc,
  ThongBaoToast,
  ThongTinChuBanGiaoCa,
  ThongTinPhienVuaDangXuat,
  TrangThaiBanGiao2DienThoai,
  TrangThaiDangNhap,
  TrangThaiTrucXuyenCaTrongNgay,
  TrangThaiXemTruocBM02,
  TuiMau,
  YeuCauDuyetDangNhapPC,
  YeuCauQrTuUrl,
} from "../cauHinh/KieuDuLieu";
import {
  datTrangThaiAmThanh,
  layTrangThaiAmThanh,
  phatAmThanhYKhoa,
} from "./AmThanhYKhoa";
import {
  chuanHoaChuoiVN,
  congNgayIso,
  dinhDangNgayVN,
  goiApiGas,
  layCaTrucHienTaiVN,
  layGioTinCay,
  layNgayLamViecVN,
  layThanhPhanGioVN,
  pad2,
  taoClientTxId,
} from "./KetNoiApi";
import { docKhoMauCacheIdb, ghiKhoMauCacheIdb } from "./KhoLuuTruIdb";
import {
  dangTrongKhungKhoaDangNhapXuyenCa,
  kiemTraNgayTrucXuyenCa,
  kiemTraQuyenGhiChuBanGiaoCa,
  kiemTraQuyenGhiNgayXuyenCa,
  phanTichChuoiQrBanGiao,
} from "./QuyTacCaTruc";
import {
  layHoacTaoThongTinThietBi,
  xacThucSinhTracHocWebAuthn,
  type ThongTinThietBiCucBo,
} from "./XacThucThietBi";

export {
  dangTrongKhungKhoaDangNhapXuyenCa,
  kiemTraNgayTrucXuyenCa,
} from "./QuyTacCaTruc";

const KHOA_OUTBOX = "ORIO_BB_OUTBOX_QUEUE_V2";
const KHOA_TRUC_DEM = "ORIO_BB_MIDNIGHT_MODE_V2";
const KHOA_ADMIN_CLOCK = "ORIO_BB_ADMIN_CLOCK_OVERRIDE_V1";
const KHOA_ADMIN_SHIFT = "ORIO_BB_ADMIN_SHIFT_OVERRIDE_V1";
const KHOA_HANG_DOI_CHO_CHOT = "ORIO_BB_PENDING_DISPENSE_QUEUE_V1";
const KHOA_LAST_ACTIVITY = "ORIO_BB_LAST_ACTIVITY_V1";

interface MucPhieuChoChotLuuTru extends PhieuCapPhatChoChot {
  ownerUserId: string;
}

const BIEU_MAU_TRUYEN_MAU_TRONG: BieuMauTruyenMauTam = {
  hoTenMaBN: "",
  namSinhBN: "",
  chiNamSinhBN: false,
  chonAbo: "",
  chonRh: "",
  laKhongXacDinh: false,
  laNhuongNgoaiVien: false,
  phanPhieu: "",
  loaiDonVi: "Nội Viện",
  donViNhan: "",
  ghiChu: "",
};

const ACTIONS_CAN_IDEMPOTENCY: Readonly<Record<string, boolean>> = {
  nhapKho: true,
  capPhatMau: true,
  hoanTraKho: true,
  capNhatTuiMau: true,
  xuatBienBanPdf: true,
  nhanMauBu: true,
  saveMonthlyReportMeta: true,
  adminRestoreJsonMerge: true,
  adminPruneArchivedRows: true,
};

export interface MucHangDoiOutbox {
  qid: string;
  clientTxId: string;
  ownerUserId: string;
  action: string;
  payload: Record<string, unknown>;
  moTa: string;
  maTuiLienQuan?: string[];
  createdAt: number;
  attempts: number;
  paused: boolean;
  lastError?: string;
}

export interface ThongTinMetaKhoMau {
  totalRowsInSheet: number;
  activeCount: number;
  rollingDays: number;
}

interface TrangThaiDongHoAdmin {
  offsetMs: number;
  mocChonBanDau: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function docLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function docSessionJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function docHangDoiChoChotBanDau(): MucPhieuChoChotLuuTru[] {
  if (typeof window === "undefined") return [];
  const tuLocal = docLocalJson<MucPhieuChoChotLuuTru[]>(
    KHOA_HANG_DOI_CHO_CHOT,
    []
  );
  if (Array.isArray(tuLocal) && tuLocal.length > 0) {
    return tuLocal;
  }
  const tuSessionCu = docSessionJson<MucPhieuChoChotLuuTru[]>(
    KHOA_HANG_DOI_CHO_CHOT,
    []
  );
  if (Array.isArray(tuSessionCu) && tuSessionCu.length > 0) {
    try {
      window.localStorage.setItem(
        KHOA_HANG_DOI_CHO_CHOT,
        JSON.stringify(tuSessionCu)
      );
      window.sessionStorage.removeItem(KHOA_HANG_DOI_CHO_CHOT);
    } catch {
      // ignore
    }
    return tuSessionCu;
  }
  return [];
}

function formatDateToSheetDateTimeVN(dt: Date): string {
  const p = layThanhPhanGioVN(dt);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(
    p.minute
  )}:${pad2(p.second)}`;
}

function parseVnLocalInputToMs(isoLocal: string): number {
  const clean = (isoLocal || "").trim();
  const m = clean.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (!m) return NaN;
  const sec = m[6] || "00";
  const parsed = Date.parse(
    `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${sec}+07:00`
  );
  return Number.isFinite(parsed) ? parsed : NaN;
}

function nhanDienThietBiCamUngVaDienThoai(): {
  isTouchDevice: boolean;
  isMobilePhone: boolean;
} {
  if (typeof window === "undefined") {
    return { isTouchDevice: false, isMobilePhone: false };
  }
  const ua = navigator.userAgent || "";
  const coarse =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(pointer: coarse)").matches
      : false;
  const hasTouchPoints = (navigator.maxTouchPoints || 0) > 0;
  const isTouchDevice = coarse || hasTouchPoints;

  const isTabletUA =
    /iPad|Tablet/i.test(ua) ||
    (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  const isPhoneUA = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua);

  const minScreen = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight
  );

  const isMobilePhone =
    !isTabletUA && (isPhoneUA || (coarse && minScreen < 768));

  return { isTouchDevice, isMobilePhone };
}

function trichXuatMaTuiTuPayload(payload: Record<string, unknown>): string[] {
  const ketQua = new Set<string>();
  const themMa = (val: unknown): void => {
    if (typeof val === "string" && val.trim()) {
      ketQua.add(val.trim().toUpperCase());
    }
  };
  themMa(payload.maTuiMau);
  themMa(payload.oldMaTuiMau);
  if (Array.isArray(payload.maTuiList)) {
    for (const item of payload.maTuiList) themMa(item);
  }
  if (payload.bag && typeof payload.bag === "object") {
    themMa((payload.bag as Record<string, unknown>).maTuiMau);
  }
  if (payload.newBag && typeof payload.newBag === "object") {
    themMa((payload.newBag as Record<string, unknown>).maTuiMau);
  }
  if (Array.isArray(payload.bags)) {
    for (const b of payload.bags) {
      if (b && typeof b === "object") {
        themMa((b as Record<string, unknown>).maTuiMau);
      }
    }
  }
  return Array.from(ketQua);
}

function docOutboxChuanHoa(): MucHangDoiOutbox[] {
  const rawList = docLocalJson<Array<Partial<MucHangDoiOutbox>>>(
    KHOA_OUTBOX,
    []
  );
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((x) => Boolean(x && x.qid && x.action))
    .map((x) => {
      const pObj = (
        x.payload && typeof x.payload === "object" ? x.payload : {}
      ) as Record<string, unknown>;
      const txId =
        typeof x.clientTxId === "string" && x.clientTxId.trim()
          ? x.clientTxId
          : typeof pObj.clientTxId === "string" && pObj.clientTxId.trim()
          ? pObj.clientTxId
          : taoClientTxId("OB");
      return {
        qid: String(x.qid),
        clientTxId: txId,
        ownerUserId: String(x.ownerUserId || ""),
        action: String(x.action),
        payload: { ...pObj, clientTxId: txId },
        moTa: String(x.moTa || ""),
        maTuiLienQuan: Array.isArray(x.maTuiLienQuan)
          ? x.maTuiLienQuan.map((s) => String(s).trim().toUpperCase())
          : trichXuatMaTuiTuPayload(pObj),
        createdAt: Number(x.createdAt || Date.now()),
        attempts: Number(x.attempts || 0),
        paused: Boolean(x.paused),
        lastError: x.lastError ? String(x.lastError) : undefined,
      };
    });
}

function chuanHoaCauHinhHeThong(
  raw?: Partial<CauHinhHeThong> | null
): CauHinhHeThong {
  const merged: CauHinhHeThong = {
    ...CAU_HINH_HE_THONG_MAC_DINH,
    ...(raw || {}),
    deadlines: {
      ...CAU_HINH_HE_THONG_MAC_DINH.deadlines,
      ...(raw?.deadlines || {}),
    },
  };
  merged.enforceLogin2FA =
    raw?.enforceLogin2FA !== undefined
      ? Boolean(raw.enforceLogin2FA)
      : CAU_HINH_HE_THONG_MAC_DINH.enforceLogin2FA;
  merged.login2faBypassMap =
    raw?.login2faBypassMap && typeof raw.login2faBypassMap === "object"
      ? { ...raw.login2faBypassMap }
      : {};
  merged.allowSelfContinueUserIds = Array.isArray(
    merged.allowSelfContinueUserIds
  )
    ? merged.allowSelfContinueUserIds
        .map((x) =>
          String(x || "")
            .trim()
            .toLowerCase()
        )
        .filter(Boolean)
    : [];
  merged.continuousWeekendsEnabled =
    raw?.continuousWeekendsEnabled !== undefined
      ? Boolean(raw.continuousWeekendsEnabled)
      : true;
  merged.continuousSpecialDates = Array.isArray(raw?.continuousSpecialDates)
    ? raw.continuousSpecialDates
        .filter((it): it is NgayTrucXuyenCaBoSung =>
          Boolean(
            it &&
              typeof it.date === "string" &&
              /^\d{4}-\d{2}-\d{2}$/.test(it.date.trim())
          )
        )
        .map((it) => ({
          date: it.date.trim(),
          note: chuanHoaChuoiVN(it.note || "").trim(),
        }))
    : [];
  return merged;
}

function taoDuLieuInTemTuPhieu(
  phieu: PhieuCapPhatChoChot,
  nguoiThucHien: string,
  silent = false
): DuLieuChuyenInTem {
  return {
    hoTenBN: chuanHoaChuoiVN(phieu.hoTenMaBN).toUpperCase(),
    namSinhBN: phieu.namSinhBN,
    khoa: chuanHoaChuoiVN(phieu.donViNhan),
    nhomMauBN: phieu.nhomMauBN,
    maTuiMau: phieu.maTuiMau,
    loaiChePham: phieu.loaiChePham,
    theTich: phieu.theTich,
    nhomMauTui: phieu.nhomMauTui,
    ngayDieuChe: dinhDangNgayVN(phieu.ngayDieuChe),
    hanSuDung: dinhDangNgayVN(phieu.hanSuDung),
    nguoiThucHien: chuanHoaChuoiVN(nguoiThucHien).toUpperCase(),
    silent,
  };
}

export interface GiaTriBoNhoUngDung {
  apiUrl: string;
  setApiUrl: (url: string) => void;
  auth: TrangThaiDangNhap | null;
  setAuth: React.Dispatch<React.SetStateAction<TrangThaiDangNhap | null>>;
  isAdmin: boolean;
  duocPhepXuyenCa: boolean;
  daDongBoLanDau: boolean;
  thietBiCucBo: ThongTinThietBiCucBo | null;

  isTouchDevice: boolean;
  isMobileViewport: boolean;
  isMobileUserRestricted: boolean;

  khoMau: TuiMau[];
  khoMauGoc: TuiMau[];
  khoMauMeta: ThongTinMetaKhoMau | null;
  khayNhapLo: MucKhayNhapLoLuuTru[];
  soTuiTrongKhayLo: number;
  themMucKhayNhapLo: (muc: Omit<MucKhayNhapLoLuuTru, "ownerUserId">) => void;
  xoaMucKhayNhapLo: (idTam: string) => void;
  xoaSachKhayNhapLo: () => void;

  sandboxArchive: DuLieuJsonArchive | null;
  isSandboxMode: boolean;
  napJsonSandbox: (archive: DuLieuJsonArchive) => void;
  rutJsonSandbox: () => void;
  taiThemLichSuTheoKhoangNgay: (
    fromDate: string,
    toDate: string
  ) => Promise<number>;

  nguonConfig: CauHinhNguon[];
  chePhamConfig: CauHinhChePham[];
  banGiaoCa: BanGhiBanGiaoCa[];
  ghiChuBaoCao: GhiChuBaoCaoThang[];
  usersPublic: NguoiDungCongKhai[];
  systemConfig: CauHinhHeThong;
  setSystemConfig: React.Dispatch<React.SetStateAction<CauHinhHeThong>>;

  shiftOverrides: MapQuyenGiaHanCa;
  setShiftOverrides: React.Dispatch<React.SetStateAction<MapQuyenGiaHanCa>>;
  dailyContinuousDuty: TrangThaiTrucXuyenCaTrongNgay | null;
  setDailyContinuousDuty: React.Dispatch<
    React.SetStateAction<TrangThaiTrucXuyenCaTrongNgay | null>
  >;
  shiftDutyOwner: ThongTinChuBanGiaoCa | null;
  setShiftDutyOwner: React.Dispatch<
    React.SetStateAction<ThongTinChuBanGiaoCa | null>
  >;
  laNgayTrucXuyenCaHomNay: boolean;
  lyDoNgayTrucXuyenCaHomNay: string;
  dangTrongKhungKhoaXuyenCa: boolean;
  laCa4DemQuaChuaChot: boolean;
  ngayCa4DemQua: string;

  activeSession: PhienLamViec | null;
  setActiveSession: React.Dispatch<React.SetStateAction<PhienLamViec | null>>;
  lastReleasedSession: ThongTinPhienVuaDangXuat | null;
  setLastReleasedSession: React.Dispatch<
    React.SetStateAction<ThongTinPhienVuaDangXuat | null>
  >;
  isChuPhienTrucHienTai: boolean;
  isReadOnlyKhacChuPhien: boolean;
  lyDoReadOnlyHienTai: string;
  coTheTiepQuanPhien: boolean;
  dangTiepQuanPhien: boolean;
  tiepQuanPhienTruc: () => Promise<boolean>;
  laChuPhienBiKhoa2B: boolean;

  getLastUserActivityMs: () => number;
  markUserActivity: () => void;

  pendingPcLogin: YeuCauDuyetDangNhapPC | null;
  setPendingPcLogin: React.Dispatch<
    React.SetStateAction<YeuCauDuyetDangNhapPC | null>
  >;
  pheDuyetDangNhapPc: (
    decision: "APPROVE" | "REJECT"
  ) => Promise<{ ok: boolean; message: string }>;

  handoverState: TrangThaiBanGiao2DienThoai | null;
  setHandoverState: React.Dispatch<
    React.SetStateAction<TrangThaiBanGiao2DienThoai | null>
  >;
  khoDangDongBangBanGiao: boolean;
  pendingBm02: TrangThaiXemTruocBM02 | null;
  setPendingBm02: React.Dispatch<
    React.SetStateAction<TrangThaiXemTruocBM02 | null>
  >;
  yeuCauQrUrl: YeuCauQrTuUrl | null;
  napYeuCauQrNoiBo: (rawQr: string) => {
    ok: boolean;
    loai?: "RECEIVER" | "SENDER" | "LOGIN_PC";
    message: string;
  };
  napMaPinBanGiaoNoiBo: (rawPin: string) => {
    ok: boolean;
    loai?: "RECEIVER" | "SENDER";
    message: string;
  };
  xoaYeuCauQrUrl: () => void;

  ngayLamViec: string;
  caHienTai: SoCaTruc;
  minuteNowMs: number;
  adminClockOffsetMs: number | null;
  adminClockOverrideActive: boolean;
  adminCaOverride: SoCaTruc | null;
  datCaAdmin: (ca: SoCaTruc | null) => void;
  datDongHoAdmin: (isoLocal: string) => boolean;
  xoaDongHoAdmin: () => void;
  dinhDangNgayGioHieuLucVN: () => string;

  daCaiDatPwa: boolean;
  coTheCaiPwaAndroid: boolean;
  kichHoatCaiPwaAndroid: () => Promise<boolean>;

  tabHienTai: MaPhanHe;
  chuyenTab: (tab: MaPhanHe) => void;
  duLieuInTemChuyenSang: DuLieuChuyenInTem | null;
  dayDuLieuSangInTem: (duLieu: DuLieuChuyenInTem) => void;
  xoaDuLieuInTemChuyenSang: () => void;

  hangDoiCapPhatChoChot: PhieuCapPhatChoChot[];
  soPhieuChoChot: number;
  maTuiDangChoChotSet: Set<string>;
  phieuCapPhatChoChot: PhieuCapPhatChoChot | null;
  chonPhieuCapPhatChoChot: (
    maTuiMau: string,
    napLenFormInTem?: boolean
  ) => void;
  capNhatThongTinBNPhieuCho: (
    patch: CapNhatThongTinBNPhieuCho,
    apDungChoCungBenhNhan?: boolean
  ) => void;
  chuyenPhieuCapPhatSangInTem: (
    phieuHoacDanhSach: PhieuCapPhatChoChot | PhieuCapPhatChoChot[]
  ) => void;
  xoaPhieuCapPhatChoChot: (
    maTuiMau?: string,
    napPhieuKeTiepLenForm?: boolean
  ) => number;
  xoaSachHangDoiCapPhatChoChot: () => void;
  bieuMauTruyenMauTam: BieuMauTruyenMauTam;
  setBieuMauTruyenMauTam: React.Dispatch<
    React.SetStateAction<BieuMauTruyenMauTam>
  >;
  xoaTrangBieuMauTruyenMau: () => void;

  maTuiChonNhanhCapPhat: string;
  chuyenSangCapPhatTui: (maTui: string) => void;
  xoaMaTuiChonNhanhCapPhat: () => void;
  maTuiChonNhanhGiaoNhan: string;
  chuyenSangGiaoNhanPdfTui: (maTui: string) => void;
  xoaMaTuiChonNhanhGiaoNhan: () => void;

  cheDoTrucDem: boolean;
  doiCheDoTrucDem: () => void;
  batAmThanh: boolean;
  doiTrangThaiAmThanh: () => void;

  outbox: MucHangDoiOutbox[];
  maTuiDangChoOutbox: Set<string>;
  dayHangDoiOutbox: (boTamDung?: boolean) => Promise<void>;
  xoaMucOutbox: (qid: string) => void;

  isOnline: boolean;
  isSyncing: boolean;
  toasts: ThongBaoToast[];
  thongBao: (
    noiDung: string,
    loai?: "success" | "error" | "info" | "warning"
  ) => void;
  dongBoTuCloud: (forceFull?: boolean) => Promise<void>;
  goiApiCoToken: (
    action: string,
    payload?: Record<string, unknown>,
    tuyChon?: { choPhepOutbox?: boolean; moTaOutbox?: string }
  ) => Promise<{
    ok: boolean;
    body: Record<string, unknown>;
    queued?: boolean;
  }>;
  dangXuatHeThong: (tuyChon?: {
    giuQrUrl?: boolean;
    reason?: "LOGOUT" | "AUTO_TIMEOUT_10M";
  }) => Promise<void>;
  khoaCungDoHuyHoacQuaHan: (
    reason: string,
    code: string,
    overrideDate?: string,
    overrideShift?: SoCaTruc
  ) => Promise<boolean>;
}

const BoNhoContext = createContext<GiaTriBoNhoUngDung | null>(null);

export function BoNhoUngDungProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [apiUrl, setApiUrlState] = useState<string>(() => {
    const daDanCung =
      MAC_DINH_API_URL &&
      !MAC_DINH_API_URL.includes("DAN_LINK_API_CUA_BAN_VAO_DAY") &&
      MAC_DINH_API_URL.startsWith("https://script.google.com/macros/s/");
    if (daDanCung) return MAC_DINH_API_URL;
    return docLocalJson<string>(KHOA_LUU_TRU.API_URL, "");
  });

  const [auth, setAuth] = useState<TrangThaiDangNhap | null>(() =>
    docLocalJson<TrangThaiDangNhap | null>(KHOA_LUU_TRU.AUTH, null)
  );
  const [dataVersion, setDataVersion] = useState<string>(() =>
    docLocalJson<string>(KHOA_LUU_TRU.DATA_VERSION, "0")
  );
  const [thietBiCucBo, setThietBiCucBo] = useState<ThongTinThietBiCucBo | null>(
    null
  );

  const [daDongBoLanDau, setDaDongBoLanDau] = useState<boolean>(false);

  const [deviceProfile, setDeviceProfile] = useState<{
    isTouchDevice: boolean;
    isMobilePhone: boolean;
  }>(() => nhanDienThietBiCamUngVaDienThoai());

  useEffect(() => {
    const onResize = (): void => {
      setDeviceProfile(nhanDienThietBiCamUngVaDienThoai());
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  const isTouchDevice = deviceProfile.isTouchDevice;
  const isMobileViewport = deviceProfile.isMobilePhone;

  const [khoMauGoc, setKhoMauGoc] = useState<TuiMau[]>([]);
  const idbHydratedRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    void docKhoMauCacheIdb().then((cached) => {
      if (!active) return;
      idbHydratedRef.current = true;
      if (cached.length > 0) {
        setKhoMauGoc((prev) => (prev.length === 0 ? cached : prev));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!idbHydratedRef.current) return;
    if (khoMauGoc.length === 0 && !daDongBoLanDau) return;
    const tId = window.setTimeout(() => {
      void ghiKhoMauCacheIdb(khoMauGoc);
    }, 350);
    return () => window.clearTimeout(tId);
  }, [khoMauGoc, daDongBoLanDau]);

  const [khoMauMeta, setKhoMauMeta] = useState<ThongTinMetaKhoMau | null>(null);

  const [khayNhapLoTatCa, setKhayNhapLoTatCa] = useState<MucKhayNhapLoLuuTru[]>(
    () => docSessionJson<MucKhayNhapLoLuuTru[]>(KHOA_LUU_TRU.BATCH_TRAY, [])
  );

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        KHOA_LUU_TRU.BATCH_TRAY,
        JSON.stringify(khayNhapLoTatCa)
      );
    } catch {
      // ignore
    }
  }, [khayNhapLoTatCa]);

  const [hangDoiChoChotTatCa, setHangDoiChoChotTatCa] = useState<
    MucPhieuChoChotLuuTru[]
  >(() => docHangDoiChoChotBanDau());
  const hangDoiChoChotRef =
    useRef<MucPhieuChoChotLuuTru[]>(hangDoiChoChotTatCa);
  hangDoiChoChotRef.current = hangDoiChoChotTatCa;

  const [maTuiDangChonChoChot, setMaTuiDangChonChoChot] = useState<
    string | null
  >("");

  useEffect(() => {
    try {
      window.localStorage.setItem(
        KHOA_HANG_DOI_CHO_CHOT,
        JSON.stringify(hangDoiChoChotTatCa)
      );
    } catch {
      // ignore
    }
  }, [hangDoiChoChotTatCa]);

  const [sandboxArchive, setSandboxArchive] =
    useState<DuLieuJsonArchive | null>(null);

  const extraHistoricalIdsRef = useRef<Set<string>>(new Set());

  const [nguonConfig, setNguonConfig] = useState<CauHinhNguon[]>(
    CAU_HINH_NGUON_MAC_DINH
  );
  const [chePhamConfig, setChePhamConfig] = useState<CauHinhChePham[]>(
    CAU_HINH_CHE_PHAM_MAC_DINH
  );

  useEffect(() => {
    capNhatDanhMucChePhamHoatDong(chePhamConfig);
  }, [chePhamConfig]);
  const [banGiaoCa, setBanGiaoCa] = useState<BanGhiBanGiaoCa[]>([]);
  const [ghiChuBaoCao, setGhiChuBaoCao] = useState<GhiChuBaoCaoThang[]>([]);
  const [usersPublic, setUsersPublic] = useState<NguoiDungCongKhai[]>([]);
  const [systemConfig, setSystemConfig] = useState<CauHinhHeThong>(() =>
    chuanHoaCauHinhHeThong(CAU_HINH_HE_THONG_MAC_DINH)
  );
  const systemConfigRef = useRef<CauHinhHeThong>(systemConfig);
  systemConfigRef.current = systemConfig;

  const [shiftOverrides, setShiftOverrides] = useState<MapQuyenGiaHanCa>({});
  const [dailyContinuousDuty, setDailyContinuousDuty] =
    useState<TrangThaiTrucXuyenCaTrongNgay | null>(null);
  const [shiftDutyOwner, setShiftDutyOwner] =
    useState<ThongTinChuBanGiaoCa | null>(null);

  const [activeSessionRaw, setActiveSession] = useState<PhienLamViec | null>(
    null
  );
  const [lastReleasedSession, setLastReleasedSession] =
    useState<ThongTinPhienVuaDangXuat | null>(null);
  const [dangTiepQuanPhien, setDangTiepQuanPhien] = useState<boolean>(false);
  const [pendingPcLogin, setPendingPcLogin] =
    useState<YeuCauDuyetDangNhapPC | null>(null);

  const [handoverState, setHandoverState] =
    useState<TrangThaiBanGiao2DienThoai | null>(null);
  const handoverStateRef = useRef<TrangThaiBanGiao2DienThoai | null>(
    handoverState
  );
  handoverStateRef.current = handoverState;

  const [pendingBm02, setPendingBm02] = useState<TrangThaiXemTruocBM02 | null>(
    null
  );
  const [yeuCauQrUrl, setYeuCauQrUrl] = useState<YeuCauQrTuUrl | null>(null);

  const [tabHienTai, setTabHienTai] = useState<MaPhanHe>("KHO_MAU");
  const [duLieuInTemChuyenSang, setDuLieuInTemChuyenSang] =
    useState<DuLieuChuyenInTem | null>(null);
  const [bieuMauTruyenMauTam, setBieuMauTruyenMauTam] =
    useState<BieuMauTruyenMauTam>(BIEU_MAU_TRUYEN_MAU_TRONG);
  const [maTuiChonNhanhCapPhat, setMaTuiChonNhanhCapPhat] =
    useState<string>("");
  const [maTuiChonNhanhGiaoNhan, setMaTuiChonNhanhGiaoNhan] =
    useState<string>("");

  const [adminClockState, setAdminClockState] =
    useState<TrangThaiDongHoAdmin | null>(() =>
      docSessionJson<TrangThaiDongHoAdmin | null>(KHOA_ADMIN_CLOCK, null)
    );
  const [adminCaOverride, setAdminCaOverride] = useState<SoCaTruc | null>(() =>
    docSessionJson<SoCaTruc | null>(KHOA_ADMIN_SHIFT, null)
  );

  const [deferredPwaPrompt, setDeferredPwaPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [daCaiDatPwa, setDaCaiDatPwa] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const standaloneMatch =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches;
    const iosStandalone = Boolean(
      (window.navigator as unknown as { standalone?: boolean }).standalone
    );
    return standaloneMatch || iosStandalone;
  });

  const [cheDoTrucDem, setCheDoTrucDem] = useState<boolean>(() =>
    docLocalJson<boolean>(KHOA_TRUC_DEM, false)
  );
  const [batAmThanh, setBatAmThanh] = useState<boolean>(() =>
    layTrangThaiAmThanh()
  );

  const [outbox, setOutbox] = useState<MucHangDoiOutbox[]>(() =>
    docOutboxChuanHoa()
  );
  const outboxRef = useRef<MucHangDoiOutbox[]>(outbox);
  const dangDayOutboxRef = useRef<boolean>(false);
  const dangDongBoRef = useRef<boolean>(false);

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ThongBaoToast[]>([]);

  const [minuteNowMs, setMinuteNowMs] = useState<number>(() =>
    layGioTinCay().getTime()
  );

  useEffect(() => {
    let cancelled = false;
    let timerId: number | null = null;
    const tick = (): void => {
      if (cancelled) return;
      const now = layGioTinCay().getTime();
      setMinuteNowMs((prev) =>
        Math.floor(now / 60000) !== Math.floor(prev / 60000) ? now : prev
      );
      timerId = window.setTimeout(tick, 15000);
    };
    timerId = window.setTimeout(tick, 15000);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  const initialNowMs = layGioTinCay().getTime();
  const lastUserActivityMsRef = useRef<number>(initialNowMs);
  const lastReportedActivityMsRef = useRef<number>(initialNowMs);
  const lastBroadcastActivityMsRef = useRef<number>(0);
  const lastPcLoginAlertIdRef = useRef<string>("");
  const inFlightMobileStatusRef = useRef<boolean>(false);

  const authRef = useRef<TrangThaiDangNhap | null>(auth);
  authRef.current = auth;
  const apiUrlRef = useRef<string>(apiUrl);
  apiUrlRef.current = apiUrl;
  const dataVersionRef = useRef<string>(dataVersion);
  dataVersionRef.current = dataVersion;

  const isAdmin = Boolean(auth?.user.role === "Admin");
  const isSandboxMode = Boolean(sandboxArchive);
  const isMobileUserRestricted = Boolean(auth && !isAdmin && isMobileViewport);

  const getLastUserActivityMs = useCallback(
    () => lastUserActivityMsRef.current,
    []
  );

  const phatTinHieuHoatDongDaTab = useCallback((ts: number) => {
    const uid = authRef.current?.user.id?.trim().toLowerCase() || "";
    if (!uid || authRef.current?.user.role === "Admin") return;
    if (ts - lastBroadcastActivityMsRef.current < 5000) return;
    lastBroadcastActivityMsRef.current = ts;
    try {
      window.localStorage.setItem(
        KHOA_LAST_ACTIVITY,
        JSON.stringify({ uid, ts })
      );
    } catch {
      // ignore
    }
  }, []);

  const markUserActivity = useCallback(() => {
    const nowMs = layGioTinCay().getTime();
    lastUserActivityMsRef.current = nowMs;
    phatTinHieuHoatDongDaTab(nowMs);
  }, [phatTinHieuHoatDongDaTab]);

  // Đồng bộ đa tab: Hàng đợi chờ chốt, Outbox, Auth & mốc hoạt động 20 phút cùng tài khoản
  useEffect(() => {
    const onStorageSync = (e: StorageEvent): void => {
      if (e.key === KHOA_HANG_DOI_CHO_CHOT) {
        const syncedQueue = docLocalJson<MucPhieuChoChotLuuTru[]>(
          KHOA_HANG_DOI_CHO_CHOT,
          []
        );
        if (Array.isArray(syncedQueue)) {
          hangDoiChoChotRef.current = syncedQueue;
          setHangDoiChoChotTatCa(syncedQueue);
        }
      } else if (e.key === KHOA_OUTBOX) {
        const syncedOutbox = docOutboxChuanHoa();
        outboxRef.current = syncedOutbox;
        setOutbox(syncedOutbox);
      } else if (e.key === KHOA_LUU_TRU.AUTH) {
        const syncedAuth = docLocalJson<TrangThaiDangNhap | null>(
          KHOA_LUU_TRU.AUTH,
          null
        );
        setAuth(syncedAuth);
      } else if (e.key === KHOA_LAST_ACTIVITY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as {
            uid?: string;
            ts?: number;
          };
          const curUid = authRef.current?.user.id?.trim().toLowerCase() || "";
          const remoteTs = Number(parsed?.ts || 0);
          if (
            curUid &&
            parsed?.uid === curUid &&
            remoteTs > lastUserActivityMsRef.current
          ) {
            lastUserActivityMsRef.current = remoteTs;
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorageSync);
    return () => {
      window.removeEventListener("storage", onStorageSync);
    };
  }, []);

  const xoaTrangBieuMauTruyenMau = useCallback(() => {
    setBieuMauTruyenMauTam({ ...BIEU_MAU_TRUYEN_MAU_TRONG });
  }, []);

  // V4.3.2: Đồng bộ mốc thao tác từ xa PHẢI nâng đồng thời lastReportedActivityMsRef
  // để tuyệt đối không tạo vòng lặp dương gửi lại hasUserActivity: true mỗi 30 giây
  const dongBoHoatDongTuXa = useCallback(
    (nextSes: PhienLamViec | null, curAuth: TrangThaiDangNhap | null) => {
      if (
        !nextSes ||
        !curAuth ||
        curAuth.user.role === "Admin" ||
        nextSes.mainUserId.trim().toLowerCase() !==
          curAuth.user.id.trim().toLowerCase()
      ) {
        return;
      }
      const remoteActionAt = Number(nextSes.lastUserActionAt || 0);
      if (remoteActionAt <= 0) return;

      if (remoteActionAt > lastUserActivityMsRef.current) {
        lastUserActivityMsRef.current = remoteActionAt;
      }
      if (remoteActionAt > lastReportedActivityMsRef.current) {
        lastReportedActivityMsRef.current = remoteActionAt;
      }
    },
    []
  );

  const khayNhapLo = useMemo<MucKhayNhapLoLuuTru[]>(() => {
    if (!auth) return [];
    const uidLower = auth.user.id.trim().toLowerCase();
    return khayNhapLoTatCa.filter(
      (m) => !m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower
    );
  }, [auth, khayNhapLoTatCa]);

  const soTuiTrongKhayLo = khayNhapLo.length;

  const themMucKhayNhapLo = useCallback(
    (muc: Omit<MucKhayNhapLoLuuTru, "ownerUserId">) => {
      const ownerId = authRef.current?.user.id || "";
      setKhayNhapLoTatCa((prev) => [{ ...muc, ownerUserId: ownerId }, ...prev]);
    },
    []
  );

  const xoaMucKhayNhapLo = useCallback((idTam: string) => {
    setKhayNhapLoTatCa((prev) => prev.filter((x) => x.idTam !== idTam));
  }, []);

  const xoaSachKhayNhapLo = useCallback(() => {
    const uidLower = (authRef.current?.user.id || "").trim().toLowerCase();
    setKhayNhapLoTatCa((prev) =>
      prev.filter(
        (m) =>
          Boolean(m.ownerUserId) &&
          m.ownerUserId.trim().toLowerCase() !== uidLower
      )
    );
  }, []);

  const hangDoiCapPhatChoChot = useMemo<PhieuCapPhatChoChot[]>(() => {
    if (!auth) return [];
    const uidLower = auth.user.id.trim().toLowerCase();
    return hangDoiChoChotTatCa.filter(
      (m) => !m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower
    );
  }, [auth, hangDoiChoChotTatCa]);

  const soPhieuChoChot = hangDoiCapPhatChoChot.length;

  const maTuiDangChoChotSet = useMemo(() => {
    const s = new Set<string>();
    for (const p of hangDoiCapPhatChoChot) {
      s.add(p.maTuiMau.trim().toUpperCase());
    }
    return s;
  }, [hangDoiCapPhatChoChot]);

  const phieuCapPhatChoChot = useMemo<PhieuCapPhatChoChot | null>(() => {
    if (maTuiDangChonChoChot === null) return null;
    if (hangDoiCapPhatChoChot.length === 0) return null;
    if (!maTuiDangChonChoChot) return hangDoiCapPhatChoChot[0];
    return (
      hangDoiCapPhatChoChot.find(
        (p) => p.maTuiMau.trim().toUpperCase() === maTuiDangChonChoChot
      ) || hangDoiCapPhatChoChot[0]
    );
  }, [hangDoiCapPhatChoChot, maTuiDangChonChoChot]);

  const phieuDangChonCodeRef = useRef<string>("");
  phieuDangChonCodeRef.current = phieuCapPhatChoChot
    ? phieuCapPhatChoChot.maTuiMau.trim().toUpperCase()
    : "";

  const adminClockOffsetMs =
    isAdmin && adminClockState ? adminClockState.offsetMs : null;
  const adminClockOverrideActive = Boolean(isAdmin && adminClockState);
  const effectiveMinuteNowMs =
    adminClockOffsetMs !== null
      ? minuteNowMs + adminClockOffsetMs
      : minuteNowMs;

  const ngayLamViec = useMemo(() => {
    return layNgayLamViecVN(new Date(effectiveMinuteNowMs));
  }, [effectiveMinuteNowMs]);

  const ngayCa4DemQua = useMemo(
    () => congNgayIso(ngayLamViec, -1),
    [ngayLamViec]
  );

  const thongTinNgayTrucXuyenCa = useMemo(
    () => kiemTraNgayTrucXuyenCa(ngayLamViec, systemConfig),
    [ngayLamViec, systemConfig]
  );
  const laNgayTrucXuyenCaHomNay = thongTinNgayTrucXuyenCa.laNgayTrucXuyenCa;
  const lyDoNgayTrucXuyenCaHomNay = thongTinNgayTrucXuyenCa.lyDo;

  const dangTrongKhungKhoaXuyenCa = useMemo(
    () =>
      laNgayTrucXuyenCaHomNay &&
      dangTrongKhungKhoaDangNhapXuyenCa(ngayLamViec, effectiveMinuteNowMs),
    [laNgayTrucXuyenCaHomNay, ngayLamViec, effectiveMinuteNowMs]
  );

  const duocPhepXuyenCa = useMemo(() => {
    if (!auth) return false;
    if (isAdmin) return true;
    const uidLower = auth.user.id.trim().toLowerCase();
    if (
      dailyContinuousDuty &&
      dailyContinuousDuty.date === ngayLamViec &&
      dailyContinuousDuty.mode === "EMERGENCY_LOCKED"
    ) {
      return (
        dailyContinuousDuty.soleDutyUserId.trim().toLowerCase() === uidLower
      );
    }
    return (systemConfig.allowSelfContinueUserIds || []).some(
      (x) => x.trim().toLowerCase() === uidLower
    );
  }, [
    auth,
    isAdmin,
    dailyContinuousDuty,
    ngayLamViec,
    systemConfig.allowSelfContinueUserIds,
  ]);

  const khoDangDongBangBanGiao = useMemo(() => {
    if (!handoverState) return false;
    return (
      handoverState.status === "WAITING_RECEIVER" ||
      handoverState.status === "RECEIVER_CHECKING" ||
      handoverState.status === "WAITING_SENDER_SCAN"
    );
  }, [handoverState]);

  const maTuiDangChoOutbox = useMemo(() => {
    const curUidLower = (auth?.user.id || "").trim().toLowerCase();
    const s = new Set<string>();
    for (const item of outbox) {
      const thuocToi =
        !item.ownerUserId ||
        item.ownerUserId.trim().toLowerCase() === curUidLower;
      if (!thuocToi && item.paused) continue;
      const list = item.maTuiLienQuan || trichXuatMaTuiTuPayload(item.payload);
      for (const ma of list) s.add(ma);
    }
    return s;
  }, [outbox, auth?.user.id]);

  const activeSession = useMemo<PhienLamViec | null>(() => {
    if (!activeSessionRaw) return null;
    const ownerIdLower = (activeSessionRaw.mainUserId || "")
      .trim()
      .toLowerCase();
    const ownerIsAdmin =
      (isAdmin && auth && ownerIdLower === auth.user.id.trim().toLowerCase()) ||
      usersPublic.some(
        (u) => u.id.trim().toLowerCase() === ownerIdLower && u.role === "Admin"
      );
    if (ownerIsAdmin) {
      return null;
    }
    const ovKey = `${activeSessionRaw.date}_CA${activeSessionRaw.shift}`;
    const ov = shiftOverrides[ovKey];
    const effectiveOverride = Math.max(
      Number(activeSessionRaw.deadlineOverrideUntil || 0),
      ov ? Number(ov.graceUntilMs || 0) : 0
    );

    if (activeSessionRaw.logoutLocked) {
      const caDaXong = banGiaoCa.some(
        (b) =>
          b.ngayBC === activeSessionRaw.date &&
          Number(b.caTruc) === Number(activeSessionRaw.shift) &&
          b.trangThai === "HOAN_THANH" &&
          b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
      );
      if (caDaXong || effectiveOverride > minuteNowMs) {
        return {
          ...activeSessionRaw,
          logoutLocked: false,
          lockReason: "",
          deadlineOverrideUntil: effectiveOverride,
        };
      }
    }
    if (
      effectiveOverride > Number(activeSessionRaw.deadlineOverrideUntil || 0)
    ) {
      return {
        ...activeSessionRaw,
        deadlineOverrideUntil: effectiveOverride,
      };
    }
    return activeSessionRaw;
  }, [
    activeSessionRaw,
    isAdmin,
    auth,
    usersPublic,
    banGiaoCa,
    shiftOverrides,
    minuteNowMs,
  ]);

  const activeSessionRef = useRef<PhienLamViec | null>(activeSession);
  activeSessionRef.current = activeSession;
  const activeSessionEpochRef = useRef<string | undefined>(
    activeSession?.epoch
  );
  activeSessionEpochRef.current = activeSession?.epoch;

  // V4.3.2: Khởi tạo lastReportedActivityMsRef === nowInit để nhịp ping đầu tiên không tự bơm +30s
  useEffect(() => {
    setDaDongBoLanDau(false);
    const nowInit = layGioTinCay().getTime();
    lastUserActivityMsRef.current = nowInit;
    lastReportedActivityMsRef.current = nowInit;
    lastBroadcastActivityMsRef.current = 0;
    if (!auth?.token) {
      extraHistoricalIdsRef.current.clear();
      setPendingPcLogin(null);
      setLastReleasedSession(null);
      setActiveSession(null);
      setDailyContinuousDuty(null);
      setShiftDutyOwner(null);
      setMaTuiDangChonChoChot("");
      setBieuMauTruyenMauTam({ ...BIEU_MAU_TRUYEN_MAU_TRONG });
    }
  }, [auth?.token]);

  // V4.3.2: Bật lắng nghe thao tác thật cho TẤT CẢ User trên cả PC (Chủ ca + Read-Only) lẫn Mobile
  useEffect(() => {
    if (!auth?.token || isAdmin) return;
    let lastRecorded = Date.now();
    const onUserActivity = (): void => {
      const nowLocal = Date.now();
      if (nowLocal - lastRecorded < 1500) return;
      lastRecorded = nowLocal;
      const nowTrusted = layGioTinCay().getTime();
      lastUserActivityMsRef.current = nowTrusted;
      phatTinHieuHoatDongDaTab(nowTrusted);
    };
    const events: ReadonlyArray<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "mousemove",
      "touchstart",
      "wheel",
    ];
    for (const ev of events) {
      window.addEventListener(ev, onUserActivity, { passive: true });
    }
    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, onUserActivity);
      }
    };
  }, [auth?.token, isAdmin, phatTinHieuHoatDongDaTab]);

  useEffect(() => {
    if (isMobileUserRestricted && tabHienTai !== "KHO_MAU") {
      setTabHienTai("KHO_MAU");
    }
  }, [isMobileUserRestricted, tabHienTai]);

  useEffect(() => {
    if (!isAdmin) {
      if (adminClockState) setAdminClockState(null);
      if (adminCaOverride !== null) setAdminCaOverride(null);
      try {
        window.sessionStorage.removeItem(KHOA_ADMIN_CLOCK);
        window.sessionStorage.removeItem(KHOA_ADMIN_SHIFT);
      } catch {
        // ignore
      }
    }
  }, [isAdmin, adminClockState, adminCaOverride]);

  useEffect(() => {
    try {
      if (adminClockState && isAdmin) {
        window.sessionStorage.setItem(
          KHOA_ADMIN_CLOCK,
          JSON.stringify(adminClockState)
        );
      } else {
        window.sessionStorage.removeItem(KHOA_ADMIN_CLOCK);
      }
    } catch {
      // ignore
    }
  }, [adminClockState, isAdmin]);

  useEffect(() => {
    try {
      if (adminCaOverride !== null && isAdmin) {
        window.sessionStorage.setItem(
          KHOA_ADMIN_SHIFT,
          JSON.stringify(adminCaOverride)
        );
      } else {
        window.sessionStorage.removeItem(KHOA_ADMIN_SHIFT);
      }
    } catch {
      // ignore
    }
  }, [adminCaOverride, isAdmin]);

  useEffect(() => {
    const onBeforeInstall = (e: Event): void => {
      e.preventDefault();
      setDeferredPwaPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = (): void => {
      setDaCaiDatPwa(true);
      setDeferredPwaPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const kichHoatCaiPwaAndroid = useCallback(async (): Promise<boolean> => {
    if (!deferredPwaPrompt) return false;
    try {
      await deferredPwaPrompt.prompt();
      const choice = await deferredPwaPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDaCaiDatPwa(true);
        setDeferredPwaPrompt(null);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }, [deferredPwaPrompt]);

  const setApiUrl = useCallback((url: string) => {
    const clean = url.trim();
    setApiUrlState(clean);
    apiUrlRef.current = clean;
    try {
      window.localStorage.setItem(KHOA_LUU_TRU.API_URL, JSON.stringify(clean));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    outboxRef.current = outbox;
    try {
      window.localStorage.setItem(KHOA_OUTBOX, JSON.stringify(outbox));
    } catch {
      // ignore
    }
  }, [outbox]);

  useEffect(() => {
    const rootEl = document.documentElement;
    if (cheDoTrucDem) rootEl.classList.add("orio-midnight");
    else rootEl.classList.remove("orio-midnight");
    try {
      window.localStorage.setItem(KHOA_TRUC_DEM, JSON.stringify(cheDoTrucDem));
    } catch {
      // ignore
    }
  }, [cheDoTrucDem]);

  const doiCheDoTrucDem = useCallback(() => {
    setCheDoTrucDem((prev) => !prev);
  }, []);

  const doiTrangThaiAmThanh = useCallback(() => {
    setBatAmThanh((prev) => {
      const next = !prev;
      datTrangThaiAmThanh(next);
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(KHOA_LUU_TRU.AUTH, JSON.stringify(auth));
    } catch {
      // ignore
    }
  }, [auth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        KHOA_LUU_TRU.DATA_VERSION,
        JSON.stringify(dataVersion)
      );
    } catch {
      // ignore
    }
  }, [dataVersion]);

  useEffect(() => {
    let active = true;
    void layHoacTaoThongTinThietBi().then((info) => {
      if (active) setThietBiCucBo(info);
    });
    return () => {
      active = false;
    };
  }, []);

  const thongBao = useCallback(
    (
      noiDung: string,
      loai: "success" | "error" | "info" | "warning" = "info"
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, noiDung, loai }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4600);
    },
    []
  );

  const napYeuCauQrNoiBo = useCallback(
    (
      rawQr: string
    ): {
      ok: boolean;
      loai?: "RECEIVER" | "SENDER" | "LOGIN_PC";
      message: string;
    } => {
      const clean = (rawQr || "").trim();
      if (clean.startsWith("ORIO_LOGIN|")) {
        const parts = clean.split("|");
        const curAuth = authRef.current;
        if (parts.length !== 4 || !parts[1] || !parts[3] || !curAuth) {
          return {
            ok: false,
            message: "Mã QR Duyệt Đăng Nhập PC không hợp lệ!",
          };
        }
        const now = layGioTinCay().getTime();
        setPendingPcLogin({
          challengeId: parts[1].trim(),
          userId: curAuth.user.id,
          userName: curAuth.user.name,
          verifyCode: parts[3].trim(),
          createdAt: now,
          expiresAt: now + 120 * 1000,
        });
        return {
          ok: true,
          loai: "LOGIN_PC",
          message: `Đã nhận yêu cầu duyệt PC (Mã ${parts[3].trim()}) — Bấm Cho Phép để xác thực FaceID/Vân tay!`,
        };
      }

      const parsed = phanTichChuoiQrBanGiao(clean);
      if (!parsed) {
        return {
          ok: false,
          message:
            "Mã vừa quét không phải mã QR Bàn Giao Ca (ORIO_RX / ORIO_TX) hoặc QR Duyệt PC trên màn hình PC!",
        };
      }
      setYeuCauQrUrl(parsed);
      return {
        ok: true,
        loai: parsed.loai,
        message:
          parsed.loai === "RECEIVER"
            ? "Đã nhận QR NGƯỜI NHẬN CA — Bấm xác nhận thiết bị chính chủ để mở Checklist!"
            : "Đã nhận QR NGƯỜI GIAO CA — Bấm xác nhận thiết bị chính chủ để mở xác nhận bàn giao!",
      };
    },
    []
  );

  const napMaPinBanGiaoNoiBo = useCallback(
    (
      rawPin: string
    ): { ok: boolean; loai?: "RECEIVER" | "SENDER"; message: string } => {
      const pin = (rawPin || "").replace(/\D/g, "").slice(0, 4);
      if (pin.length !== 4) {
        return {
          ok: false,
          message:
            "Vui lòng nhập đủ 4 chữ số mã PIN hiển thị trên màn hình PC!",
        };
      }

      const curAuth = authRef.current;
      const ho = handoverStateRef.current;
      const ses = activeSessionRef.current;
      const uidLower = (curAuth?.user.id || "").trim().toLowerCase();
      const unameLower = chuanHoaChuoiVN(curAuth?.user.name || "")
        .trim()
        .toLowerCase();

      const hoDangMo = Boolean(
        ho &&
          (ho.status === "WAITING_RECEIVER" ||
            ho.status === "RECEIVER_CHECKING" ||
            ho.status === "WAITING_SENDER_SCAN")
      );

      const laNguoiGiaoTheoHo = Boolean(
        hoDangMo &&
          ho &&
          ((ho.senderId && ho.senderId.trim().toLowerCase() === uidLower) ||
            (ho.senderName &&
              chuanHoaChuoiVN(ho.senderName).trim().toLowerCase() ===
                unameLower))
      );

      const laChuPhienChuaSyncHo = Boolean(
        !hoDangMo &&
          ses &&
          ses.mainUserId &&
          ses.mainUserId.trim().toLowerCase() === uidLower
      );

      if (laNguoiGiaoTheoHo) {
        if (ho && !ho.senderQrUnlocked) {
          return {
            ok: false,
            message: `Người nhận mới kiểm đếm đạt ${ho.progressPct}% — Mã PIN Người giao sẽ mở khi đạt tối thiểu 50%!`,
          };
        }
        setYeuCauQrUrl({
          loai: "SENDER",
          qrToken: ho?.qrToken || "",
          senderPin: pin,
          capturedAt: Date.now(),
        });
        return {
          ok: true,
          loai: "SENDER",
          message:
            "Đã nhận mã PIN 4 số NGƯỜI GIAO — Chạm xác thực FaceID/Vân tay để mở màn hình xác nhận!",
        };
      }

      if (laChuPhienChuaSyncHo) {
        setYeuCauQrUrl({
          loai: "SENDER",
          qrToken: "",
          senderPin: pin,
          capturedAt: Date.now(),
        });
        return {
          ok: true,
          loai: "SENDER",
          message:
            "Đã nhận mã PIN 4 số NGƯỜI GIAO — Chạm xác thực FaceID/Vân tay để mở màn hình xác nhận!",
        };
      }

      setYeuCauQrUrl({
        loai: "RECEIVER",
        qrToken: hoDangMo ? ho?.qrToken || "" : "",
        pin,
        capturedAt: Date.now(),
      });
      return {
        ok: true,
        loai: "RECEIVER",
        message:
          "Đã nhận mã PIN 4 số NGƯỜI NHẬN — Chạm xác thực FaceID/Vân tay để mở Checklist 4 Phần!",
      };
    },
    []
  );

  const xoaYeuCauQrUrl = useCallback(() => {
    setYeuCauQrUrl(null);
    try {
      window.sessionStorage.removeItem(KHOA_LUU_TRU.PENDING_URL_QR);
    } catch {
      // ignore
    }
  }, []);

  const datCaAdmin = useCallback(
    (ca: SoCaTruc | null) => {
      if (!isAdmin) return;
      setAdminCaOverride(ca);
      if (ca === null) {
        thongBao("Đã trả Ca làm việc về chế độ tự động theo lịch.", "info");
      } else {
        thongBao(
          `Đã chuyển góc nhìn thao tác của Admin sang Ca ${ca}.`,
          "info"
        );
      }
    },
    [isAdmin, thongBao]
  );

  const datDongHoAdmin = useCallback(
    (isoLocal: string): boolean => {
      if (!isAdmin) return false;
      const targetMs = parseVnLocalInputToMs(isoLocal);
      if (!Number.isFinite(targetMs)) {
        thongBao("Định dạng ngày giờ Admin không hợp lệ!", "error");
        return false;
      }
      const curReal = layGioTinCay().getTime();
      setAdminClockState({
        offsetMs: targetMs - curReal,
        mocChonBanDau: isoLocal,
      });
      setAdminCaOverride(null);
      thongBao(
        `🕒 Đã chuyển sang Đồng hồ tùy chỉnh của Admin (${isoLocal.replace(
          "T",
          " "
        )}).`,
        "warning"
      );
      return true;
    },
    [isAdmin, thongBao]
  );

  const xoaDongHoAdmin = useCallback(() => {
    setAdminClockState(null);
    setAdminCaOverride(null);
    thongBao(
      "🕒 Đã trả đồng hồ & Ca làm việc Admin về thời gian thực máy chủ.",
      "success"
    );
  }, [thongBao]);

  const dinhDangNgayGioHieuLucVN = useCallback((): string => {
    const baseMs = layGioTinCay().getTime();
    const effMs =
      isAdmin && adminClockState ? baseMs + adminClockState.offsetMs : baseMs;
    return formatDateToSheetDateTimeVN(new Date(effMs));
  }, [isAdmin, adminClockState]);

  const hopNhatDeltaKhoMau = useCallback((cacTuiMoiHoacSua: TuiMau[]) => {
    if (cacTuiMoiHoacSua.length === 0) return;
    setKhoMauGoc((prev) => {
      const byId = new Map<string, TuiMau>();
      for (const t of cacTuiMoiHoacSua) {
        if (t && t.maTuiMau) {
          byId.set(t.maTuiMau.trim().toUpperCase(), t);
        }
      }
      const next: TuiMau[] = [];
      const seen = new Set<string>();
      for (const t of cacTuiMoiHoacSua) {
        const k = t.maTuiMau.trim().toUpperCase();
        if (!seen.has(k)) {
          seen.add(k);
          next.push(t);
        }
      }
      for (const old of prev) {
        const k = old.maTuiMau.trim().toUpperCase();
        if (!seen.has(k)) {
          seen.add(k);
          next.push(byId.get(k) || old);
        }
      }
      return next;
    });
  }, []);

  const xuLyDeltaTuResponse = useCallback(
    (body: Record<string, unknown>) => {
      const deltaList: TuiMau[] = [];
      if (body.updatedBag && typeof body.updatedBag === "object") {
        deltaList.push(body.updatedBag as TuiMau);
      }
      if (body.updatedOldBag && typeof body.updatedOldBag === "object") {
        deltaList.push(body.updatedOldBag as TuiMau);
      }
      if (body.addedNewBag && typeof body.addedNewBag === "object") {
        deltaList.push(body.addedNewBag as TuiMau);
      }
      if (Array.isArray(body.addedBags)) {
        for (const it of body.addedBags as TuiMau[]) {
          if (it && it.maTuiMau) deltaList.push(it);
        }
      }
      if (Array.isArray(body.updatedBags)) {
        for (const it of body.updatedBags as TuiMau[]) {
          if (it && it.maTuiMau) deltaList.push(it);
        }
      }
      if (deltaList.length > 0) {
        hopNhatDeltaKhoMau(deltaList);
      }
    },
    [hopNhatDeltaKhoMau]
  );

  const xuLyMatQuyenAuth = useCallback(
    (body: Record<string, unknown>) => {
      const code = String(body.code || "");
      if (code === "AUTH_HANDOVER_COMPLETED") {
        phatAmThanhYKhoa("THANH_CONG");
        setHandoverState(null);
        setActiveSession(null);
        thongBao(
          String(
            body.message ||
              "✅ Bàn giao ca đã hoàn tất thành công! Hệ thống tự động đăng xuất để người nhận tiếp quản."
          ),
          "success"
        );
        setAuth(null);
        return true;
      }
      if (code === "AUTH") {
        thongBao(
          String(
            body.message ||
              "Phiên đăng nhập đã hết hạn hoặc vừa đăng xuất từ máy tính. Vui lòng đăng nhập lại."
          ),
          "warning"
        );
        setAuth(null);
        return true;
      }
      return false;
    },
    [thongBao]
  );

  const duaVaoHangDoiOutbox = useCallback(
    (
      action: string,
      payload: Record<string, unknown>,
      moTa: string,
      clientTxId: string
    ) => {
      const ownerId = authRef.current?.user.id || "";
      const payloadCoTx = { ...payload, clientTxId };
      const mucMoi: MucHangDoiOutbox = {
        qid: `OB_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        clientTxId,
        ownerUserId: ownerId,
        action,
        payload: payloadCoTx,
        moTa,
        maTuiLienQuan: trichXuatMaTuiTuPayload(payloadCoTx),
        createdAt: Date.now(),
        attempts: 0,
        paused: false,
      };
      setOutbox((prev) => {
        const next = [...prev, mucMoi];
        outboxRef.current = next;
        return next;
      });
    },
    []
  );

  const xoaMucOutbox = useCallback((qid: string) => {
    setOutbox((prev) => {
      const next = prev.filter((x) => x.qid !== qid);
      outboxRef.current = next;
      return next;
    });
  }, []);

  const goiApiCoToken = useCallback(
    async (
      action: string,
      payload: Record<string, unknown> = {},
      tuyChon?: { choPhepOutbox?: boolean; moTaOutbox?: string }
    ): Promise<{
      ok: boolean;
      body: Record<string, unknown>;
      queued?: boolean;
    }> => {
      const curAuth = authRef.current;
      const curApi = apiUrlRef.current;
      if (!curAuth) {
        return {
          ok: false,
          body: { status: "error", message: "Chưa đăng nhập." },
        };
      }

      const laNenPolling =
        action === "pingSession" ||
        (action === "shiftOp" && String(payload.op || "") === "status");
      if (!laNenPolling && curAuth.user.role !== "Admin") {
        markUserActivity();
      }

      const laShiftWrite =
        action === "shiftOp" &&
        ["self_continue", "init_two_phone", "sender_confirm_scan"].includes(
          String(payload.op || "")
        );
      const txId =
        typeof payload.clientTxId === "string" && payload.clientTxId.trim()
          ? payload.clientTxId.trim()
          : ACTIONS_CAN_IDEMPOTENCY[action] || laShiftWrite
          ? taoClientTxId(action.slice(0, 4).toUpperCase())
          : "";

      const payloadGui: Record<string, unknown> = {
        deviceType: isMobileViewport ? "MOBILE" : "PC",
        ...payload,
        sessionEpoch: activeSessionEpochRef.current || undefined,
        ...(txId ? { clientTxId: txId } : {}),
      };

      const res = await goiApiGas(curApi, action, payloadGui, curAuth.token);
      if (!res.net) {
        setIsOnline(false);
        if (tuyChon?.choPhepOutbox) {
          const moTa = tuyChon.moTaOutbox || `Thao tác [${action}]`;
          duaVaoHangDoiOutbox(
            action,
            payloadGui,
            moTa,
            txId || taoClientTxId("OB")
          );
          thongBao(
            `📶 Mất mạng tạm thời! Đã cất [${moTa}] vào Hàng đợi Outbox (${curAuth.user.name}) và sẽ tự động đồng bộ ngay khi có mạng.`,
            "warning"
          );
          return {
            ok: false,
            queued: true,
            body: { status: "queued", message: "Đã lưu vào hàng đợi Outbox." },
          };
        }
        return { ok: false, body: res.body };
      }

      setIsOnline(true);
      if (xuLyMatQuyenAuth(res.body)) {
        return { ok: false, body: res.body };
      }
      if (res.body.activeSession !== undefined) {
        const nextSes = (res.body.activeSession as PhienLamViec | null) || null;
        dongBoHoatDongTuXa(nextSes, curAuth);
        setActiveSession(nextSes);
      }
      if (res.body.lastReleasedSession !== undefined) {
        setLastReleasedSession(
          (res.body.lastReleasedSession as ThongTinPhienVuaDangXuat | null) ||
            null
        );
      }
      if (res.body.pendingPcLogin !== undefined) {
        setPendingPcLogin(
          (res.body.pendingPcLogin as YeuCauDuyetDangNhapPC | null) || null
        );
      }
      if (
        res.body.shiftOverrides &&
        typeof res.body.shiftOverrides === "object"
      ) {
        setShiftOverrides(res.body.shiftOverrides as MapQuyenGiaHanCa);
      }
      if (res.body.dailyContinuousDuty !== undefined) {
        setDailyContinuousDuty(
          (res.body
            .dailyContinuousDuty as TrangThaiTrucXuyenCaTrongNgay | null) ||
            null
        );
      }
      if (res.body.shiftDutyOwner !== undefined) {
        setShiftDutyOwner(
          (res.body.shiftDutyOwner as ThongTinChuBanGiaoCa | null) || null
        );
      }
      if (res.body.systemConfig && typeof res.body.systemConfig === "object") {
        setSystemConfig(
          chuanHoaCauHinhHeThong(
            res.body.systemConfig as Partial<CauHinhHeThong>
          )
        );
      }
      if (
        Array.isArray(res.body.chePhamConfig) &&
        res.body.chePhamConfig.length > 0
      ) {
        const nextCp = res.body.chePhamConfig as CauHinhChePham[];
        capNhatDanhMucChePhamHoatDong(nextCp);
        setChePhamConfig(nextCp);
      }
      if (res.body.version) {
        const nextVer = String(res.body.version);
        const curNum = Number(dataVersionRef.current);
        const nextNum = Number(nextVer);
        if (
          !Number.isFinite(curNum) ||
          !Number.isFinite(nextNum) ||
          nextNum >= curNum
        ) {
          dataVersionRef.current = nextVer;
          setDataVersion(nextVer);
        }
      }
      if (res.body.status === "success") {
        xuLyDeltaTuResponse(res.body);
      }
      return {
        ok: res.body.status === "success",
        body: res.body,
      };
    },
    [
      isMobileViewport,
      markUserActivity,
      duaVaoHangDoiOutbox,
      thongBao,
      xuLyMatQuyenAuth,
      dongBoHoatDongTuXa,
      xuLyDeltaTuResponse,
    ]
  );

  const dongBoTuCloud = useCallback(
    async (forceFull = false) => {
      const curAuth = authRef.current;
      const curApi = apiUrlRef.current;
      if (!curAuth || curAuth.mustChange || !curApi) return;
      if (dangDayOutboxRef.current || dangDongBoRef.current) return;

      dangDongBoRef.current = true;
      setIsSyncing(true);
      try {
        const res = await goiApiGas(
          curApi,
          "getInitData",
          {
            knownVersion: forceFull ? "" : dataVersionRef.current,
            forceFull,
          },
          curAuth.token
        );

        if (!res.net) {
          setIsOnline(false);
          return;
        }
        setIsOnline(true);

        if (res.body.status !== "success") {
          xuLyMatQuyenAuth(res.body);
          return;
        }

        if (res.body.user) {
          const freshUser = res.body.user as TrangThaiDangNhap["user"];
          const nextMust = Boolean(res.body.mustChange ?? freshUser.mustChange);
          setAuth((prev) => {
            if (!prev) return prev;
            if (
              prev.mustChange === nextMust &&
              JSON.stringify(prev.user) === JSON.stringify(freshUser)
            ) {
              return prev;
            }
            return {
              ...prev,
              user: freshUser,
              mustChange: nextMust,
            };
          });
        }
        if (res.body.activeSession !== undefined) {
          const nextSes =
            (res.body.activeSession as PhienLamViec | null) || null;
          dongBoHoatDongTuXa(nextSes, curAuth);
          setActiveSession(nextSes);
        }
        if (res.body.lastReleasedSession !== undefined) {
          setLastReleasedSession(
            (res.body.lastReleasedSession as ThongTinPhienVuaDangXuat | null) ||
              null
          );
        }
        if (res.body.pendingPcLogin !== undefined) {
          setPendingPcLogin(
            (res.body.pendingPcLogin as YeuCauDuyetDangNhapPC | null) || null
          );
        }
        if (res.body.handoverState !== undefined) {
          setHandoverState(
            (res.body.handoverState as TrangThaiBanGiao2DienThoai | null) ||
              null
          );
        }
        if (res.body.pendingBm02 !== undefined) {
          setPendingBm02(
            (res.body.pendingBm02 as TrangThaiXemTruocBM02 | null) || null
          );
        }
        if (
          res.body.shiftOverrides &&
          typeof res.body.shiftOverrides === "object"
        ) {
          setShiftOverrides(res.body.shiftOverrides as MapQuyenGiaHanCa);
        }
        if (res.body.dailyContinuousDuty !== undefined) {
          setDailyContinuousDuty(
            (res.body
              .dailyContinuousDuty as TrangThaiTrucXuyenCaTrongNgay | null) ||
              null
          );
        }
        if (res.body.shiftDutyOwner !== undefined) {
          setShiftDutyOwner(
            (res.body.shiftDutyOwner as ThongTinChuBanGiaoCa | null) || null
          );
        }
        if (res.body.systemConfig) {
          setSystemConfig(
            chuanHoaCauHinhHeThong(
              res.body.systemConfig as Partial<CauHinhHeThong>
            )
          );
        }
        if (res.body.khoMauMeta && typeof res.body.khoMauMeta === "object") {
          setKhoMauMeta(res.body.khoMauMeta as ThongTinMetaKhoMau);
        }

        if (res.body.unchanged) {
          setDaDongBoLanDau(true);
          return;
        }

        const resVerStr = res.body.version ? String(res.body.version) : "";
        const resVerNum = Number(resVerStr);
        const curVerNum = Number(dataVersionRef.current);
        const laBanCu =
          !forceFull &&
          Number.isFinite(resVerNum) &&
          Number.isFinite(curVerNum) &&
          resVerNum > 0 &&
          curVerNum > 0 &&
          resVerNum < curVerNum;

        if (
          Array.isArray(res.body.chePhamConfig) &&
          res.body.chePhamConfig.length > 0
        ) {
          capNhatDanhMucChePhamHoatDong(
            res.body.chePhamConfig as CauHinhChePham[]
          );
        }

        if (!laBanCu && Array.isArray(res.body.khoMau)) {
          const incoming = res.body.khoMau as TuiMau[];
          setKhoMauGoc((prev) => {
            if (extraHistoricalIdsRef.current.size === 0) return incoming;
            const incomingIds = new Set<string>();
            for (const b of incoming) {
              incomingIds.add(b.maTuiMau.trim().toUpperCase());
            }
            const extraKeep: TuiMau[] = [];
            for (const old of prev) {
              const k = old.maTuiMau.trim().toUpperCase();
              if (extraHistoricalIdsRef.current.has(k) && !incomingIds.has(k)) {
                extraKeep.push(old);
              }
            }
            return extraKeep.length > 0
              ? [...incoming, ...extraKeep]
              : incoming;
          });
        }
        if (
          Array.isArray(res.body.nguonConfig) &&
          res.body.nguonConfig.length > 0
        ) {
          setNguonConfig(res.body.nguonConfig as CauHinhNguon[]);
        }
        if (
          Array.isArray(res.body.chePhamConfig) &&
          res.body.chePhamConfig.length > 0
        ) {
          setChePhamConfig(res.body.chePhamConfig as CauHinhChePham[]);
        }
        if (Array.isArray(res.body.banGiaoCa)) {
          setBanGiaoCa(res.body.banGiaoCa as BanGhiBanGiaoCa[]);
        }
        if (Array.isArray(res.body.ghiChuBaoCao)) {
          setGhiChuBaoCao(res.body.ghiChuBaoCao as GhiChuBaoCaoThang[]);
        }
        if (Array.isArray(res.body.usersPublic)) {
          setUsersPublic(res.body.usersPublic as NguoiDungCongKhai[]);
        }
        if (!laBanCu && resVerStr) {
          dataVersionRef.current = resVerStr;
          setDataVersion(resVerStr);
        }

        setDaDongBoLanDau(true);
      } finally {
        dangDongBoRef.current = false;
        setIsSyncing(false);
      }
    },
    [xuLyMatQuyenAuth, dongBoHoatDongTuXa]
  );

  const dayHangDoiOutbox = useCallback(
    async (boTamDung = false) => {
      const curAuth = authRef.current;
      const curApi = apiUrlRef.current;
      if (!curAuth || curAuth.mustChange || dangDayOutboxRef.current) return;

      const curUidLower = curAuth.user.id.trim().toLowerCase();
      const thuocTaiKhoanHienTai = (it: MucHangDoiOutbox): boolean =>
        !it.ownerUserId || it.ownerUserId.trim().toLowerCase() === curUidLower;

      if (boTamDung) {
        const unpaused = outboxRef.current.map((it) =>
          thuocTaiKhoanHienTai(it)
            ? {
                ...it,
                paused: false,
                attempts: 0,
                lastError: undefined,
              }
            : it
        );
        setOutbox(unpaused);
        outboxRef.current = unpaused;
      }

      if (
        !outboxRef.current.some((x) => !x.paused && thuocTaiKhoanHienTai(x))
      ) {
        return;
      }

      dangDayOutboxRef.current = true;
      let daGuiThanhCong = 0;

      try {
        while (true) {
          const item = outboxRef.current.find(
            (x) => !x.paused && thuocTaiKhoanHienTai(x)
          );
          if (!item) break;

          const res = await goiApiGas(
            curApi,
            item.action,
            {
              deviceType: isMobileViewport ? "MOBILE" : "PC",
              ...item.payload,
              clientTxId: item.clientTxId,
              sessionEpoch: activeSessionEpochRef.current || undefined,
            },
            curAuth.token
          );

          if (!res.net) {
            setIsOnline(false);
            const nextAtt = item.attempts + 1;
            const shouldPause = nextAtt >= 8;
            setOutbox((prev) => {
              const next = prev.map((x) =>
                x.qid === item.qid
                  ? {
                      ...x,
                      attempts: nextAtt,
                      paused: shouldPause,
                      lastError: shouldPause
                        ? "Tạm dừng sau 8 lần mất mạng. Bấm nút Outbox trên Header để gửi lại."
                        : "Đang chờ mạng ổn định...",
                    }
                  : x
              );
              outboxRef.current = next;
              return next;
            });
            break;
          }

          setIsOnline(true);

          if (xuLyMatQuyenAuth(res.body)) {
            break;
          }

          if (res.body.status === "success") {
            daGuiThanhCong += 1;
            if (res.body.version) {
              const nextVer = String(res.body.version);
              dataVersionRef.current = nextVer;
              setDataVersion(nextVer);
            }
            xuLyDeltaTuResponse(res.body);
            setOutbox((prev) => {
              const next = prev.filter((x) => x.qid !== item.qid);
              outboxRef.current = next;
              return next;
            });
            continue;
          }

          const code = String(res.body.code || "");
          const isTransient =
            code === "BUSY" ||
            code === "HANDOVER_WRITE_FROZEN" ||
            Boolean(res.body.retry);
          const errMsg = String(
            res.body.message || "Máy chủ từ chối thao tác."
          );

          if (isTransient) {
            const nextAtt = item.attempts + 1;
            const shouldPause = nextAtt >= 10;
            setOutbox((prev) => {
              const next = prev.map((x) =>
                x.qid === item.qid
                  ? {
                      ...x,
                      attempts: nextAtt,
                      paused: shouldPause,
                      lastError:
                        code === "HANDOVER_WRITE_FROZEN"
                          ? "Kho đang tạm đóng băng bàn giao — sẽ tự gửi lại ngay khi mở kho."
                          : errMsg,
                    }
                  : x
              );
              outboxRef.current = next;
              return next;
            });
            break;
          }

          setOutbox((prev) => {
            const next = prev.map((x) =>
              x.qid === item.qid ? { ...x, paused: true, lastError: errMsg } : x
            );
            outboxRef.current = next;
            return next;
          });
          thongBao(`⚠️ Hàng đợi [${item.moTa}]: ${errMsg}`, "error");
        }
      } finally {
        dangDayOutboxRef.current = false;
      }

      if (daGuiThanhCong > 0) {
        thongBao(
          `✅ Đã tự động đồng bộ thành công ${daGuiThanhCong} giao dịch từ Hàng đợi Outbox!`,
          "success"
        );
      }
    },
    [isMobileViewport, xuLyMatQuyenAuth, xuLyDeltaTuResponse, thongBao]
  );

  const dayHangDoiOutboxRef = useRef(dayHangDoiOutbox);
  dayHangDoiOutboxRef.current = dayHangDoiOutbox;

  useEffect(() => {
    if (!auth?.token || auth.mustChange) return;
    let cancelled = false;
    let timerId: number | null = null;
    const curUidLower = auth.user.id.trim().toLowerCase();

    const onBrowserOnline = (): void => {
      setIsOnline(true);
      void dayHangDoiOutboxRef.current(true);
    };
    window.addEventListener("online", onBrowserOnline);

    const loop = async (): Promise<void> => {
      if (cancelled) return;
      if (
        outboxRef.current.some(
          (x) =>
            !x.paused &&
            (!x.ownerUserId ||
              x.ownerUserId.trim().toLowerCase() === curUidLower)
        )
      ) {
        await dayHangDoiOutboxRef.current(false);
      }
      if (!cancelled) {
        timerId = window.setTimeout(() => {
          void loop();
        }, 5000);
      }
    };
    timerId = window.setTimeout(() => {
      void loop();
    }, 5000);

    return () => {
      cancelled = true;
      window.removeEventListener("online", onBrowserOnline);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [auth?.token, auth?.mustChange, auth?.user.id]);

  const taiThemLichSuTheoKhoangNgay = useCallback(
    async (fromDate: string, toDate: string): Promise<number> => {
      const curAuth = authRef.current;
      const curApi = apiUrlRef.current;
      if (!curAuth || isSandboxMode) return 0;
      setIsSyncing(true);
      const res = await goiApiGas(
        curApi,
        "getKhoMauByRange",
        { fromDate, toDate },
        curAuth.token
      );
      setIsSyncing(false);
      if (!res.net || res.body.status !== "success") {
        thongBao(
          String(res.body.message || "Không thể tải thêm lịch sử từ Sheet."),
          "error"
        );
        return 0;
      }
      const rows = Array.isArray(res.body.rows)
        ? (res.body.rows as TuiMau[])
        : [];
      if (rows.length > 0) {
        for (const r of rows) {
          if (r && r.maTuiMau) {
            extraHistoricalIdsRef.current.add(r.maTuiMau.trim().toUpperCase());
          }
        }
        hopNhatDeltaKhoMau(rows);
      }
      return rows.length;
    },
    [isSandboxMode, hopNhatDeltaKhoMau, thongBao]
  );

  const dongBoTuCloudRef = useRef(dongBoTuCloud);
  dongBoTuCloudRef.current = dongBoTuCloud;

  useEffect(() => {
    if (!auth?.token || auth.mustChange || !apiUrl) return;
    let cancelled = false;
    let timerId: number | null = null;

    const runLoop = async (firstRun: boolean): Promise<void> => {
      if (cancelled) return;
      if (firstRun || document.visibilityState === "visible") {
        await dongBoTuCloudRef.current(firstRun);
      }
      if (!cancelled) {
        timerId = window.setTimeout(() => {
          void runLoop(false);
        }, 18000);
      }
    };

    void runLoop(true);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [auth?.token, auth?.mustChange, apiUrl]);

  const laCa4DemQuaChuaChot = useMemo(() => {
    const ca4DaXong = banGiaoCa.some(
      (b) =>
        b.ngayBC === ngayCa4DemQua &&
        Number(b.caTruc) === 4 &&
        b.trangThai === "HOAN_THANH" &&
        b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
    );
    if (ca4DaXong) return false;

    const vnNow = layThanhPhanGioVN(new Date(effectiveMinuteNowMs));
    const nowMins = vnNow.hour * 60 + vnNow.minute;
    const trongKhungSang = nowMins >= 7 * 60 && nowMins <= 9 * 60 + 30;

    const phienThuocCa4DemQua = Boolean(
      activeSession &&
        activeSession.date === ngayCa4DemQua &&
        Number(activeSession.shift) === 4
    );
    if (phienThuocCa4DemQua && activeSession?.logoutLocked) {
      return true;
    }

    const ov4 = shiftOverrides[`${ngayCa4DemQua}_CA4`];
    const coGiaHanConHieuLuc = Boolean(
      ov4 && Number(ov4.graceUntilMs || 0) > minuteNowMs
    );
    const phienCa4CoGiaHan = Boolean(
      phienThuocCa4DemQua &&
        Number(activeSession?.deadlineOverrideUntil || 0) > minuteNowMs
    );

    // V4.3.4-LTS: Đồng nhất BE resolveActiveTargetShiftForDuty_ — vẫn giữ Ca 4 đêm qua nếu đang có ân hạn quá 09:30
    if (!trongKhungSang && !coGiaHanConHieuLuc && !phienCa4CoGiaHan) {
      return false;
    }

    const hm4 = (systemConfig.deadlines["4"] || "08:00").split(":").map(Number);
    const deadline4Mins = (hm4[0] || 8) * 60 + (hm4[1] || 0);
    const trongHanChotCa4 =
      nowMins <= deadline4Mins || coGiaHanConHieuLuc || phienCa4CoGiaHan;
    const coLichSuNgayHomQua = banGiaoCa.some(
      (b) => b.ngayBC === ngayCa4DemQua
    );
    const homQuaLaNgayXuyenCa = kiemTraNgayTrucXuyenCa(
      ngayCa4DemQua,
      systemConfig
    ).laNgayTrucXuyenCa;

    return (
      trongHanChotCa4 &&
      (phienThuocCa4DemQua ||
        coGiaHanConHieuLuc ||
        coLichSuNgayHomQua ||
        homQuaLaNgayXuyenCa)
    );
  }, [
    banGiaoCa,
    ngayCa4DemQua,
    activeSession,
    shiftOverrides,
    systemConfig,
    effectiveMinuteNowMs,
    minuteNowMs,
  ]);

  const isChuPhienTrucHienTai = useMemo(() => {
    if (!auth || isAdmin || !activeSession || !activeSession.mainUserId) {
      return false;
    }
    return (
      activeSession.mainUserId.trim().toLowerCase() ===
      auth.user.id.trim().toLowerCase()
    );
  }, [auth, isAdmin, activeSession]);

  const laChuPhienBiKhoa2B = useMemo(() => {
    if (!auth || !activeSession?.logoutLocked) return false;
    return (
      activeSession.mainUserId.trim().toLowerCase() ===
      auth.user.id.trim().toLowerCase()
    );
  }, [auth, activeSession]);

  const {
    isReadOnlyKhacChuPhien,
    lyDoReadOnlyHienTai,
    biChanQuyenGhiTheoLich,
  } = useMemo(() => {
    if (!auth || auth.mustChange || isAdmin || isSandboxMode) {
      return {
        isReadOnlyKhacChuPhien: false,
        lyDoReadOnlyHienTai: "",
        biChanQuyenGhiTheoLich: false,
      };
    }
    if (activeSession?.logoutLocked) {
      return {
        isReadOnlyKhacChuPhien: false,
        lyDoReadOnlyHienTai: "",
        biChanQuyenGhiTheoLich: false,
      };
    }

    // V4.3.4-LTS: Kiểm quyền xuyên ca theo đúng ngày mục tiêu (chống lấy Thứ 7 khóa Ca 4 đêm Thứ 6)
    const ngayKiemQuyenXuyenCa = laCa4DemQuaChuaChot
      ? ngayCa4DemQua
      : ngayLamViec;

    const kqXuyenCa = kiemTraQuyenGhiNgayXuyenCa({
      userId: auth.user.id,
      userName: auth.user.name,
      isAdmin,
      ngayBC: ngayKiemQuyenXuyenCa,
      effectiveNowMs: effectiveMinuteNowMs,
      systemConfig,
      dailyContinuousDuty,
    });
    if (!kqXuyenCa.duocGhi) {
      return {
        isReadOnlyKhacChuPhien: true,
        lyDoReadOnlyHienTai: kqXuyenCa.lyDoReadOnly,
        biChanQuyenGhiTheoLich: true,
      };
    }

    const kqChuCa = kiemTraQuyenGhiChuBanGiaoCa({
      userId: auth.user.id,
      userName: auth.user.name,
      isAdmin,
      shiftDutyOwner,
    });
    if (!kqChuCa.duocGhi) {
      return {
        isReadOnlyKhacChuPhien: true,
        lyDoReadOnlyHienTai: kqChuCa.lyDoReadOnly,
        biChanQuyenGhiTheoLich: true,
      };
    }

    if (activeSession && activeSession.mainUserId) {
      if (!isChuPhienTrucHienTai) {
        return {
          isReadOnlyKhacChuPhien: true,
          lyDoReadOnlyHienTai: `Ca trực hiện đang do [${
            activeSession.mainUser || activeSession.mainUserId
          }] nắm giữ. Bạn đang ở chế độ Chỉ xem (Read-Only).`,
          biChanQuyenGhiTheoLich: false,
        };
      }
      return {
        isReadOnlyKhacChuPhien: false,
        lyDoReadOnlyHienTai: "",
        biChanQuyenGhiTheoLich: false,
      };
    }

    if (isMobileUserRestricted) {
      return {
        isReadOnlyKhacChuPhien: false,
        lyDoReadOnlyHienTai: "",
        biChanQuyenGhiTheoLich: false,
      };
    }
    if (daDongBoLanDau) {
      return {
        isReadOnlyKhacChuPhien: true,
        lyDoReadOnlyHienTai:
          "Phiên trực PC đang trống. Bấm Tiếp Quản Phiên để bắt đầu thao tác ghi.",
        biChanQuyenGhiTheoLich: false,
      };
    }
    return {
      isReadOnlyKhacChuPhien: false,
      lyDoReadOnlyHienTai: "",
      biChanQuyenGhiTheoLich: false,
    };
  }, [
    auth,
    isAdmin,
    isSandboxMode,
    activeSession,
    laCa4DemQuaChuaChot,
    ngayCa4DemQua,
    ngayLamViec,
    effectiveMinuteNowMs,
    systemConfig,
    dailyContinuousDuty,
    shiftDutyOwner,
    isChuPhienTrucHienTai,
    isMobileUserRestricted,
    daDongBoLanDau,
  ]);

  const coTheTiepQuanPhien = useMemo(() => {
    if (!auth || auth.mustChange || isAdmin || isSandboxMode) return false;
    if (isMobileUserRestricted) return false;
    if (khoDangDongBangBanGiao) return false;
    if (biChanQuyenGhiTheoLich) return false;
    return isReadOnlyKhacChuPhien && !activeSession;
  }, [
    auth,
    isAdmin,
    isSandboxMode,
    isMobileUserRestricted,
    khoDangDongBangBanGiao,
    biChanQuyenGhiTheoLich,
    isReadOnlyKhacChuPhien,
    activeSession,
  ]);

  const caHienTai = useMemo<SoCaTruc>(() => {
    if (isAdmin && adminCaOverride !== null) {
      return adminCaOverride;
    }
    if (laNgayTrucXuyenCaHomNay) {
      return 4;
    }
    const caThucTe = layCaTrucHienTaiVN(new Date(effectiveMinuteNowMs));
    if (adminClockOverrideActive || !daDongBoLanDau) {
      return caThucTe;
    }

    let caChuaChotDauTien: SoCaTruc | null = null;
    for (let c = 1; c <= 4; c++) {
      const rec = banGiaoCa.find(
        (b) =>
          b.ngayBC === ngayLamViec &&
          Number(b.caTruc) === c &&
          b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
      );
      if (!rec || rec.trangThai !== "HOAN_THANH") {
        caChuaChotDauTien = c as SoCaTruc;
        break;
      }
    }

    if (
      activeSession &&
      activeSession.date === ngayLamViec &&
      activeSession.shift >= 1 &&
      activeSession.shift <= 4 &&
      (isChuPhienTrucHienTai || activeSession.logoutLocked)
    ) {
      const caPhien = activeSession.shift as SoCaTruc;
      const recPhien = banGiaoCa.find(
        (b) =>
          b.ngayBC === ngayLamViec &&
          Number(b.caTruc) === caPhien &&
          b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
      );
      if (!recPhien || recPhien.trangThai !== "HOAN_THANH") {
        const coBoQuaTuanTu = Boolean(
          shiftOverrides[`${ngayLamViec}_CA${caPhien}`]?.bypassSequential
        );
        if (
          coBoQuaTuanTu ||
          caChuaChotDauTien === null ||
          caPhien <= caChuaChotDauTien
        ) {
          return caPhien;
        }
      }
    }

    if (caChuaChotDauTien !== null) {
      return caChuaChotDauTien;
    }

    return caThucTe;
  }, [
    isAdmin,
    adminCaOverride,
    laNgayTrucXuyenCaHomNay,
    adminClockOverrideActive,
    daDongBoLanDau,
    isChuPhienTrucHienTai,
    activeSession,
    banGiaoCa,
    shiftOverrides,
    ngayLamViec,
    effectiveMinuteNowMs,
  ]);

  const tiepQuanPhienTruc = useCallback(async (): Promise<boolean> => {
    if (!authRef.current || isAdmin || isMobileUserRestricted) return false;
    if (biChanQuyenGhiTheoLich) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        lyDoReadOnlyHienTai ||
          "Tài khoản của bạn đang ở chế độ Chỉ xem (Read-Only) và không thể tiếp quản phiên lúc này.",
        "warning"
      );
      return false;
    }
    setDangTiepQuanPhien(true);
    const claimDate = laCa4DemQuaChuaChot ? ngayCa4DemQua : ngayLamViec;
    const claimShift: SoCaTruc = laCa4DemQuaChuaChot ? 4 : caHienTai;
    const res = await goiApiCoToken("claimSession", {
      deviceType: "PC",
      date: claimDate,
      shift: claimShift,
    });
    setDangTiepQuanPhien(false);

    if (res.ok) {
      const nowClaim = layGioTinCay().getTime();
      lastUserActivityMsRef.current = nowClaim;
      lastReportedActivityMsRef.current = nowClaim;
      phatTinHieuHoatDongDaTab(nowClaim);
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(res.body.message || "Đã tiếp quản phiên trực thành công!"),
        "success"
      );
      return true;
    }

    phatAmThanhYKhoa("CANH_BAO");
    thongBao(
      String(
        res.body.message || "Không thể tiếp quản phiên (đã có người nhận)."
      ),
      "warning"
    );
    return false;
  }, [
    isAdmin,
    isMobileUserRestricted,
    biChanQuyenGhiTheoLich,
    lyDoReadOnlyHienTai,
    laCa4DemQuaChuaChot,
    ngayCa4DemQua,
    ngayLamViec,
    caHienTai,
    goiApiCoToken,
    phatTinHieuHoatDongDaTab,
    thongBao,
  ]);

  // Polling đệ quy 5s trên Mobile: đồng bộ nhanh pendingPcLogin, handoverState, dailyContinuousDuty & shiftDutyOwner
  const xuLyMatQuyenAuthRef = useRef(xuLyMatQuyenAuth);
  xuLyMatQuyenAuthRef.current = xuLyMatQuyenAuth;

  useEffect(() => {
    if (
      !auth?.token ||
      auth.mustChange ||
      isAdmin ||
      !isMobileViewport ||
      !apiUrl
    ) {
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;

    const kiemTraYeuCauPc = async (): Promise<void> => {
      if (
        cancelled ||
        inFlightMobileStatusRef.current ||
        document.visibilityState !== "visible"
      ) {
        return;
      }
      inFlightMobileStatusRef.current = true;
      try {
        const res = await goiApiGas(
          apiUrlRef.current,
          "shiftOp",
          { op: "status" },
          authRef.current?.token
        );
        if (cancelled || !res.net) return;
        if (xuLyMatQuyenAuthRef.current(res.body)) return;
        if (res.body.status === "success") {
          const nextReq =
            (res.body.pendingPcLogin as YeuCauDuyetDangNhapPC | null) || null;
          setPendingPcLogin(nextReq);
          if (res.body.dailyContinuousDuty !== undefined) {
            setDailyContinuousDuty(
              (res.body
                .dailyContinuousDuty as TrangThaiTrucXuyenCaTrongNgay | null) ||
                null
            );
          }
          if (res.body.shiftDutyOwner !== undefined) {
            setShiftDutyOwner(
              (res.body.shiftDutyOwner as ThongTinChuBanGiaoCa | null) || null
            );
          }
          if (res.body.handoverState !== undefined) {
            const remoteHo =
              (res.body.handoverState as TrangThaiBanGiao2DienThoai | null) ||
              null;
            setHandoverState((prev) => {
              if (!remoteHo) return null;
              if (!prev) return remoteHo;
              return {
                ...remoteHo,
                checklistItems:
                  remoteHo.checklistItems && remoteHo.checklistItems.length > 0
                    ? remoteHo.checklistItems
                    : prev.checklistItems,
                snapshotBM02:
                  remoteHo.snapshotBM02 &&
                  Object.keys(remoteHo.snapshotBM02).length > 0
                    ? remoteHo.snapshotBM02
                    : prev.snapshotBM02,
              };
            });
          }
          if (res.body.lastReleasedSession !== undefined) {
            setLastReleasedSession(
              (res.body
                .lastReleasedSession as ThongTinPhienVuaDangXuat | null) || null
            );
          }
        }
      } finally {
        inFlightMobileStatusRef.current = false;
      }
    };

    const scheduleNext = (): void => {
      if (cancelled) return;
      timerId = window.setTimeout(() => {
        void kiemTraYeuCauPc().finally(scheduleNext);
      }, 5000);
    };

    const onFocusOrVisible = (): void => {
      if (document.visibilityState === "visible") {
        void kiemTraYeuCauPc();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    scheduleNext();

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [auth?.token, auth?.mustChange, isAdmin, isMobileViewport, apiUrl]);

  useEffect(() => {
    if (!pendingPcLogin) return;
    if (layGioTinCay().getTime() > Number(pendingPcLogin.expiresAt || 0)) {
      setPendingPcLogin(null);
      return;
    }
    if (lastPcLoginAlertIdRef.current !== pendingPcLogin.challengeId) {
      lastPcLoginAlertIdRef.current = pendingPcLogin.challengeId;
      phatAmThanhYKhoa("CANH_BAO");
    }
  }, [pendingPcLogin]);

  const pheDuyetDangNhapPc = useCallback(
    async (
      decision: "APPROVE" | "REJECT"
    ): Promise<{ ok: boolean; message: string }> => {
      const curAuth = authRef.current;
      if (!curAuth || !pendingPcLogin) {
        return {
          ok: false,
          message: "Yêu cầu đăng nhập PC không còn hiệu lực.",
        };
      }

      const devId = thietBiCucBo?.deviceId || "";
      let biometricVerified = false;

      if (decision === "APPROVE") {
        if (systemConfig.enforceDeviceLock) {
          const bio = await xacThucSinhTracHocWebAuthn(
            curAuth.user.webAuthnCredId,
            curAuth.user.legacyMode
          );
          if (!bio.ok) {
            phatAmThanhYKhoa("NGUY_HIEM");
            thongBao(bio.message, "error");
            return { ok: false, message: bio.message };
          }
          biometricVerified = true;
        } else {
          biometricVerified = true;
        }
      }

      const res = await goiApiCoToken("approveLogin2FA", {
        challengeId: pendingPcLogin.challengeId,
        decision,
        deviceId: devId,
        biometricVerified,
      });

      if (res.ok) {
        setPendingPcLogin(null);
        phatAmThanhYKhoa(decision === "APPROVE" ? "THANH_CONG" : "CANH_BAO");
        const msg = String(
          res.body.message ||
            (decision === "APPROVE"
              ? "Đã phê duyệt đăng nhập PC thành công!"
              : "Đã từ chối yêu cầu đăng nhập PC!")
        );
        thongBao(msg, decision === "APPROVE" ? "success" : "warning");
        return { ok: true, message: msg };
      }

      const errCode = String(res.body.code || "");
      const errMsg = String(
        res.body.message || "Không thể xử lý yêu cầu phê duyệt đăng nhập PC."
      );
      if (errCode === "CHALLENGE_EXPIRED" || errCode === "FORBIDDEN") {
        setPendingPcLogin(null);
      }
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(errMsg, "error");
      return { ok: false, message: errMsg };
    },
    [
      pendingPcLogin,
      thietBiCucBo?.deviceId,
      systemConfig.enforceDeviceLock,
      goiApiCoToken,
      thongBao,
    ]
  );

  // V4.3.4-LTS: Kiểm tra cục bộ mỗi 30s — gửi ngay khi có thao tác thật / vượt biên 10:30-06:30; đứng yên chỉ gửi 120s/lần
  const goiApiCoTokenRef = useRef(goiApiCoToken);
  goiApiCoTokenRef.current = goiApiCoToken;

  useEffect(() => {
    const dangHoacVuaBanGiao = Boolean(
      handoverState &&
        (handoverState.status === "WAITING_RECEIVER" ||
          handoverState.status === "RECEIVER_CHECKING" ||
          handoverState.status === "WAITING_SENDER_SCAN" ||
          handoverState.status === "ACCEPTED")
    );
    if (
      !auth?.token ||
      isAdmin ||
      auth.mustChange ||
      !daDongBoLanDau ||
      !isChuPhienTrucHienTai ||
      yeuCauQrUrl ||
      isMobileUserRestricted ||
      dangHoacVuaBanGiao ||
      activeSession?.logoutLocked
    ) {
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    const pingDate = laCa4DemQuaChuaChot ? ngayCa4DemQua : ngayLamViec;
    const pingShift: SoCaTruc = laCa4DemQuaChuaChot ? 4 : caHienTai;
    let lastPingSentMs = layGioTinCay().getTime();
    let prevBoundaryLocked =
      kiemTraNgayTrucXuyenCa(pingDate, systemConfigRef.current)
        .laNgayTrucXuyenCa &&
      dangTrongKhungKhoaDangNhapXuyenCa(pingDate, lastPingSentMs);

    const guiPingLoop = async (): Promise<void> => {
      if (cancelled) return;
      if (document.visibilityState === "visible") {
        const nowTrusted = layGioTinCay().getTime();
        const latestAct = lastUserActivityMsRef.current;
        const hasUserActivity = latestAct > lastReportedActivityMsRef.current;
        const curBoundaryLocked =
          kiemTraNgayTrucXuyenCa(pingDate, systemConfigRef.current)
            .laNgayTrucXuyenCa &&
          dangTrongKhungKhoaDangNhapXuyenCa(pingDate, nowTrusted);
        const boundaryChanged = curBoundaryLocked !== prevBoundaryLocked;
        const idleHeartbeatDue = nowTrusted - lastPingSentMs >= 120000;

        if (hasUserActivity || boundaryChanged || idleHeartbeatDue) {
          const res = await goiApiCoTokenRef.current("pingSession", {
            date: pingDate,
            shift: pingShift,
            hasUserActivity,
            ...(hasUserActivity ? { lastActivityMs: latestAct } : {}),
          });
          if (!cancelled && res.ok) {
            lastPingSentMs = layGioTinCay().getTime();
            prevBoundaryLocked = curBoundaryLocked;
            if (
              hasUserActivity &&
              latestAct > lastReportedActivityMsRef.current
            ) {
              lastReportedActivityMsRef.current = latestAct;
            }
          }
        }
      }
      if (!cancelled) {
        timerId = window.setTimeout(() => {
          void guiPingLoop();
        }, 30000);
      }
    };

    timerId = window.setTimeout(() => {
      void guiPingLoop();
    }, 30000);

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [
    auth?.token,
    auth?.mustChange,
    isAdmin,
    daDongBoLanDau,
    isChuPhienTrucHienTai,
    ngayLamViec,
    caHienTai,
    laCa4DemQuaChuaChot,
    ngayCa4DemQua,
    yeuCauQrUrl,
    isMobileUserRestricted,
    handoverState?.status,
    activeSession?.logoutLocked,
  ]);

  const khoaCungDoHuyHoacQuaHan = useCallback(
    async (
      reason: string,
      code: string,
      overrideDate?: string,
      overrideShift?: SoCaTruc
    ): Promise<boolean> => {
      if (!authRef.current || isAdmin) return true;
      const targetDate = overrideDate || ngayLamViec;
      const targetShift = overrideShift || caHienTai;
      if (
        kiemTraNgayTrucXuyenCa(targetDate, systemConfig).laNgayTrucXuyenCa &&
        targetShift >= 1 &&
        targetShift <= 3 &&
        !code.toUpperCase().includes("ABORT")
      ) {
        return true;
      }
      const res = await goiApiCoToken("lockSessionForAbortOrTimeout", {
        reason,
        code,
        date: targetDate,
        shift: targetShift,
      });
      if (res.ok && res.body.activeSession !== undefined) {
        setActiveSession(
          (res.body.activeSession as PhienLamViec | null) || null
        );
        if (!res.body.ignored) {
          setHandoverState(null);
        }
        return true;
      }
      return false;
    },
    [isAdmin, goiApiCoToken, ngayLamViec, caHienTai, systemConfig]
  );

  const dangXuatHeThong = useCallback(
    async (tuyChon?: {
      giuQrUrl?: boolean;
      reason?: "LOGOUT" | "AUTO_TIMEOUT_10M";
    }) => {
      if (activeSession?.logoutLocked && !isAdmin && laChuPhienBiKhoa2B) {
        thongBao(
          "Không hoàn thành giao nhận. Tài khoản đang bị KHÓA ĐĂNG XUẤT — Hãy hoàn tất bàn giao trên PC hoặc liên hệ Admin để mở khóa!",
          "error"
        );
        return;
      }
      const curAuth = authRef.current;
      const curUidLower = (curAuth?.user.id || "").trim().toLowerCase();
      if (
        !activeSession?.logoutLocked &&
        !isReadOnlyKhacChuPhien &&
        outboxRef.current.some(
          (x) =>
            !x.paused &&
            (!x.ownerUserId ||
              x.ownerUserId.trim().toLowerCase() === curUidLower)
        )
      ) {
        await dayHangDoiOutbox(false);
      }

      if (
        curAuth &&
        !isAdmin &&
        !isMobileViewport &&
        !activeSession?.logoutLocked
      ) {
        await goiApiGas(
          apiUrlRef.current,
          "clearSession",
          {
            deviceType: "PC",
            reason: tuyChon?.reason || "LOGOUT",
          },
          curAuth.token
        );
      }
      const nenGiuQr = Boolean(tuyChon?.giuQrUrl || curAuth?.mustChange);
      extraHistoricalIdsRef.current.clear();
      setAdminClockState(null);
      setAdminCaOverride(null);
      setSandboxArchive(null);
      setHandoverState(null);
      setPendingBm02(null);
      setPendingPcLogin(null);
      setDailyContinuousDuty(null);
      setShiftDutyOwner(null);

      const remainingOtherUsersQueue = hangDoiChoChotRef.current.filter(
        (m) =>
          Boolean(m.ownerUserId) &&
          m.ownerUserId.trim().toLowerCase() !== curUidLower
      );
      hangDoiChoChotRef.current = remainingOtherUsersQueue;
      setHangDoiChoChotTatCa(remainingOtherUsersQueue);

      setMaTuiDangChonChoChot("");
      setBieuMauTruyenMauTam({ ...BIEU_MAU_TRUYEN_MAU_TRONG });
      setDaDongBoLanDau(false);
      if (!nenGiuQr) {
        xoaYeuCauQrUrl();
      }
      setAuth(null);
    },
    [
      activeSession?.logoutLocked,
      isAdmin,
      laChuPhienBiKhoa2B,
      isReadOnlyKhacChuPhien,
      isMobileViewport,
      dayHangDoiOutbox,
      thongBao,
      xoaYeuCauQrUrl,
    ]
  );

  const napJsonSandbox = useCallback(
    (archive: DuLieuJsonArchive) => {
      setSandboxArchive(archive);
      thongBao(
        `Đã mở file lưu trữ [${archive.fileName}] ở chế độ SANDBOX CHỈ ĐỌC (${archive.totalRecords} dòng). Hoàn toàn không ảnh hưởng Google Sheet!`,
        "warning"
      );
    },
    [thongBao]
  );

  const rutJsonSandbox = useCallback(() => {
    setSandboxArchive(null);
    thongBao(
      "Đã rút file JSON lưu trữ và quay về dữ liệu Google Sheet hiện tại!",
      "success"
    );
  }, [thongBao]);

  const chuyenTab = useCallback(
    (tab: MaPhanHe) => {
      if (isMobileUserRestricted && tab !== "KHO_MAU") {
        thongBao(
          "Trên điện thoại nhân viên chỉ mở Nhập Kho Máu và Quét QR Bàn Giao. Các nghiệp vụ cấp phát / in tem thực hiện trên máy tính PC!",
          "info"
        );
        return;
      }
      if (tab === "QUAN_TRI" && !isAdmin) {
        thongBao(
          "Chỉ tài khoản Admin mới được truy cập mục Quản Trị.",
          "error"
        );
        return;
      }
      if (tab === "IN_TEM_247" && maTuiDangChonChoChot === null) {
        const uidLower = (authRef.current?.user.id || "").trim().toLowerCase();
        const userItems = hangDoiChoChotRef.current.filter(
          (m) =>
            !m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower
        );
        if (userItems.length > 0) {
          const phieuDau = userItems[0];
          setMaTuiDangChonChoChot(phieuDau.maTuiMau.trim().toUpperCase());
          setDuLieuInTemChuyenSang(
            taoDuLieuInTemTuPhieu(
              phieuDau,
              authRef.current?.user.name || "",
              true
            )
          );
        } else {
          setMaTuiDangChonChoChot("");
        }
      }
      setTabHienTai(tab);
    },
    [isMobileUserRestricted, isAdmin, maTuiDangChonChoChot, thongBao]
  );

  const dayDuLieuSangInTem = useCallback(
    (duLieu: DuLieuChuyenInTem) => {
      if (isMobileUserRestricted) return;
      setMaTuiDangChonChoChot(null);
      setDuLieuInTemChuyenSang(duLieu);
      setTabHienTai("IN_TEM_247");
    },
    [isMobileUserRestricted]
  );

  const xoaDuLieuInTemChuyenSang = useCallback(() => {
    setDuLieuInTemChuyenSang(null);
  }, []);

  const chonPhieuCapPhatChoChot = useCallback(
    (maTuiMau: string, napLenFormInTem = true) => {
      const codeUpper = maTuiMau.trim().toUpperCase();
      if (!codeUpper) return;
      const uidLower = (authRef.current?.user.id || "").trim().toLowerCase();
      const found = hangDoiChoChotRef.current.find(
        (m) =>
          (!m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower) &&
          m.maTuiMau.trim().toUpperCase() === codeUpper
      );
      if (!found) return;
      setMaTuiDangChonChoChot(codeUpper);
      if (napLenFormInTem) {
        setDuLieuInTemChuyenSang(
          taoDuLieuInTemTuPhieu(found, authRef.current?.user.name || "", true)
        );
      }
    },
    []
  );

  const capNhatThongTinBNPhieuCho = useCallback(
    (patch: CapNhatThongTinBNPhieuCho, apDungChoCungBenhNhan = true) => {
      const targetCode = phieuDangChonCodeRef.current;
      if (!targetCode) return;
      const uidLower = (authRef.current?.user.id || "").trim().toLowerCase();
      const prevAll = hangDoiChoChotRef.current;
      const targetItem = prevAll.find(
        (m) =>
          (!m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower) &&
          m.maTuiMau.trim().toUpperCase() === targetCode
      );
      if (!targetItem) return;

      const origName = targetItem.hoTenMaBN;
      const origDob = targetItem.namSinhBN;
      const origDept = targetItem.donViNhan;

      const nextAll = prevAll.map((m) => {
        const sameUser =
          !m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower;
        if (!sameUser) return m;

        const isSelected = m.maTuiMau.trim().toUpperCase() === targetCode;
        const isSamePatientGroup =
          apDungChoCungBenhNhan &&
          m.hoTenMaBN === origName &&
          m.namSinhBN === origDob &&
          m.donViNhan === origDept;

        if (!isSelected && !isSamePatientGroup) return m;

        return {
          ...m,
          ...(patch.hoTenMaBN !== undefined
            ? {
                hoTenMaBN: chuanHoaChuoiVN(patch.hoTenMaBN)
                  .trim()
                  .toUpperCase(),
              }
            : {}),
          ...(patch.namSinhBN !== undefined
            ? { namSinhBN: patch.namSinhBN.trim() }
            : {}),
          ...(patch.chiNamSinhBN !== undefined
            ? { chiNamSinhBN: patch.chiNamSinhBN }
            : {}),
          ...(patch.nhomMauBN !== undefined
            ? { nhomMauBN: patch.nhomMauBN }
            : {}),
          ...(patch.donViNhan !== undefined
            ? { donViNhan: chuanHoaChuoiVN(patch.donViNhan).trim() }
            : {}),
          ...(patch.ghiChu !== undefined
            ? { ghiChu: chuanHoaChuoiVN(patch.ghiChu).trim() }
            : {}),
          ...(patch.xacNhanKhongXacDinh !== undefined
            ? { xacNhanKhongXacDinh: patch.xacNhanKhongXacDinh }
            : {}),
          ...(patch.laNhuongNgoaiVien !== undefined
            ? { laNhuongNgoaiVien: patch.laNhuongNgoaiVien }
            : {}),
        };
      });

      hangDoiChoChotRef.current = nextAll;
      setHangDoiChoChotTatCa(nextAll);
    },
    []
  );

  const chuyenPhieuCapPhatSangInTem = useCallback(
    (phieuHoacDanhSach: PhieuCapPhatChoChot | PhieuCapPhatChoChot[]) => {
      if (isMobileUserRestricted) return;
      const danhSachDauVao = Array.isArray(phieuHoacDanhSach)
        ? phieuHoacDanhSach
        : [phieuHoacDanhSach];
      if (danhSachDauVao.length === 0) return;

      const ownerId = authRef.current?.user.id || "";
      const uidLower = ownerId.trim().toLowerCase();

      const daThay = new Set<string>();
      const cacMucMoi: MucPhieuChoChotLuuTru[] = [];
      for (const phieu of danhSachDauVao) {
        const maUpper = (phieu.maTuiMau || "").trim().toUpperCase();
        if (!maUpper || daThay.has(maUpper)) continue;
        daThay.add(maUpper);
        cacMucMoi.push({
          ...phieu,
          maTuiMau: maUpper,
          ownerUserId: ownerId,
        });
      }
      if (cacMucMoi.length === 0) return;

      const prevList = hangDoiChoChotRef.current;
      const filtered = prevList.filter((m) => {
        const sameUser =
          !m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower;
        if (!sameUser) return true;
        return !daThay.has(m.maTuiMau.trim().toUpperCase());
      });
      const nextList = [...filtered, ...cacMucMoi];
      hangDoiChoChotRef.current = nextList;
      setHangDoiChoChotTatCa(nextList);

      const phieuDauTien = cacMucMoi[0];
      setMaTuiDangChonChoChot(phieuDauTien.maTuiMau);
      setDuLieuInTemChuyenSang(
        taoDuLieuInTemTuPhieu(
          phieuDauTien,
          authRef.current?.user.name || "",
          false
        )
      );

      setBieuMauTruyenMauTam({ ...BIEU_MAU_TRUYEN_MAU_TRONG });
      setTabHienTai("IN_TEM_247");
    },
    [isMobileUserRestricted]
  );

  const xoaPhieuCapPhatChoChot = useCallback(
    (maTuiMau?: string, napPhieuKeTiepLenForm = true): number => {
      const uidLower = (authRef.current?.user.id || "").trim().toLowerCase();
      const prevAll = hangDoiChoChotRef.current;
      const curUserItems = prevAll.filter(
        (m) => !m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower
      );
      const targetCode = (maTuiMau || phieuDangChonCodeRef.current || "")
        .trim()
        .toUpperCase();

      if (!targetCode) {
        return curUserItems.length;
      }

      const dangChonBiXoa =
        !phieuDangChonCodeRef.current ||
        phieuDangChonCodeRef.current === targetCode;

      const remainingForUser = curUserItems.filter(
        (m) => m.maTuiMau.trim().toUpperCase() !== targetCode
      );
      const nextAll = prevAll.filter((m) => {
        const sameUser =
          !m.ownerUserId || m.ownerUserId.trim().toLowerCase() === uidLower;
        if (!sameUser) return true;
        return m.maTuiMau.trim().toUpperCase() !== targetCode;
      });

      hangDoiChoChotRef.current = nextAll;
      setHangDoiChoChotTatCa(nextAll);

      if (remainingForUser.length > 0) {
        if (dangChonBiXoa) {
          const phieuKeTiep = remainingForUser[0];
          setMaTuiDangChonChoChot(phieuKeTiep.maTuiMau.trim().toUpperCase());
          if (napPhieuKeTiepLenForm) {
            setDuLieuInTemChuyenSang(
              taoDuLieuInTemTuPhieu(
                phieuKeTiep,
                authRef.current?.user.name || "",
                true
              )
            );
          }
        }
      } else {
        setMaTuiDangChonChoChot("");
      }

      return remainingForUser.length;
    },
    []
  );

  const xoaSachHangDoiCapPhatChoChot = useCallback(() => {
    const uidLower = (authRef.current?.user.id || "").trim().toLowerCase();
    const nextAll = hangDoiChoChotRef.current.filter(
      (m) =>
        Boolean(m.ownerUserId) &&
        m.ownerUserId.trim().toLowerCase() !== uidLower
    );
    hangDoiChoChotRef.current = nextAll;
    setHangDoiChoChotTatCa(nextAll);
    setMaTuiDangChonChoChot("");
  }, []);

  const chuyenSangCapPhatTui = useCallback(
    (maTui: string) => {
      if (isMobileUserRestricted) return;
      setMaTuiChonNhanhCapPhat(maTui.trim().toUpperCase());
      setTabHienTai("CAP_PHAT");
    },
    [isMobileUserRestricted]
  );

  const xoaMaTuiChonNhanhCapPhat = useCallback(() => {
    setMaTuiChonNhanhCapPhat("");
  }, []);

  const chuyenSangGiaoNhanPdfTui = useCallback(
    (maTui: string) => {
      if (isMobileUserRestricted) return;
      setMaTuiChonNhanhGiaoNhan(maTui.trim().toUpperCase());
      setTabHienTai("GIAO_NHAN_PDF");
    },
    [isMobileUserRestricted]
  );

  const xoaMaTuiChonNhanhGiaoNhan = useCallback(() => {
    setMaTuiChonNhanhGiaoNhan("");
  }, []);

  const khoMau = useMemo(
    () => (sandboxArchive ? sandboxArchive.khoMau : khoMauGoc),
    [sandboxArchive, khoMauGoc]
  );

  const value = useMemo<GiaTriBoNhoUngDung>(
    () => ({
      apiUrl,
      setApiUrl,
      auth,
      setAuth,
      isAdmin,
      duocPhepXuyenCa,
      daDongBoLanDau,
      thietBiCucBo,
      isTouchDevice,
      isMobileViewport,
      isMobileUserRestricted,
      khoMau,
      khoMauGoc,
      khoMauMeta,
      khayNhapLo,
      soTuiTrongKhayLo,
      themMucKhayNhapLo,
      xoaMucKhayNhapLo,
      xoaSachKhayNhapLo,
      sandboxArchive,
      isSandboxMode,
      napJsonSandbox,
      rutJsonSandbox,
      taiThemLichSuTheoKhoangNgay,
      nguonConfig,
      chePhamConfig,
      banGiaoCa: sandboxArchive ? sandboxArchive.banGiaoCa : banGiaoCa,
      ghiChuBaoCao: sandboxArchive ? sandboxArchive.ghiChuBaoCao : ghiChuBaoCao,
      usersPublic,
      systemConfig,
      setSystemConfig,
      shiftOverrides,
      setShiftOverrides,
      dailyContinuousDuty,
      setDailyContinuousDuty,
      shiftDutyOwner,
      setShiftDutyOwner,
      laNgayTrucXuyenCaHomNay,
      lyDoNgayTrucXuyenCaHomNay,
      dangTrongKhungKhoaXuyenCa,
      laCa4DemQuaChuaChot,
      ngayCa4DemQua,
      activeSession,
      setActiveSession,
      lastReleasedSession,
      setLastReleasedSession,
      isChuPhienTrucHienTai,
      isReadOnlyKhacChuPhien,
      lyDoReadOnlyHienTai,
      coTheTiepQuanPhien,
      dangTiepQuanPhien,
      tiepQuanPhienTruc,
      laChuPhienBiKhoa2B,
      getLastUserActivityMs,
      markUserActivity,
      pendingPcLogin,
      setPendingPcLogin,
      pheDuyetDangNhapPc,
      handoverState,
      setHandoverState,
      khoDangDongBangBanGiao,
      pendingBm02,
      setPendingBm02,
      yeuCauQrUrl,
      napYeuCauQrNoiBo,
      napMaPinBanGiaoNoiBo,
      xoaYeuCauQrUrl,
      ngayLamViec,
      caHienTai,
      minuteNowMs,
      adminClockOffsetMs,
      adminClockOverrideActive,
      adminCaOverride,
      datCaAdmin,
      datDongHoAdmin,
      xoaDongHoAdmin,
      dinhDangNgayGioHieuLucVN,
      daCaiDatPwa,
      coTheCaiPwaAndroid: Boolean(deferredPwaPrompt),
      kichHoatCaiPwaAndroid,
      tabHienTai,
      chuyenTab,
      duLieuInTemChuyenSang,
      dayDuLieuSangInTem,
      xoaDuLieuInTemChuyenSang,
      hangDoiCapPhatChoChot,
      soPhieuChoChot,
      maTuiDangChoChotSet,
      phieuCapPhatChoChot,
      chonPhieuCapPhatChoChot,
      capNhatThongTinBNPhieuCho,
      chuyenPhieuCapPhatSangInTem,
      xoaPhieuCapPhatChoChot,
      xoaSachHangDoiCapPhatChoChot,
      bieuMauTruyenMauTam,
      setBieuMauTruyenMauTam,
      xoaTrangBieuMauTruyenMau,
      maTuiChonNhanhCapPhat,
      chuyenSangCapPhatTui,
      xoaMaTuiChonNhanhCapPhat,
      maTuiChonNhanhGiaoNhan,
      chuyenSangGiaoNhanPdfTui,
      xoaMaTuiChonNhanhGiaoNhan,
      cheDoTrucDem,
      doiCheDoTrucDem,
      batAmThanh,
      doiTrangThaiAmThanh,
      outbox,
      maTuiDangChoOutbox,
      dayHangDoiOutbox,
      xoaMucOutbox,
      isOnline,
      isSyncing,
      toasts,
      thongBao,
      dongBoTuCloud,
      goiApiCoToken,
      dangXuatHeThong,
      khoaCungDoHuyHoacQuaHan,
    }),
    [
      apiUrl,
      setApiUrl,
      auth,
      isAdmin,
      duocPhepXuyenCa,
      daDongBoLanDau,
      thietBiCucBo,
      isTouchDevice,
      isMobileViewport,
      isMobileUserRestricted,
      khoMau,
      khoMauGoc,
      khoMauMeta,
      khayNhapLo,
      soTuiTrongKhayLo,
      themMucKhayNhapLo,
      xoaMucKhayNhapLo,
      xoaSachKhayNhapLo,
      sandboxArchive,
      isSandboxMode,
      napJsonSandbox,
      rutJsonSandbox,
      taiThemLichSuTheoKhoangNgay,
      nguonConfig,
      chePhamConfig,
      banGiaoCa,
      ghiChuBaoCao,
      usersPublic,
      systemConfig,
      shiftOverrides,
      dailyContinuousDuty,
      shiftDutyOwner,
      laNgayTrucXuyenCaHomNay,
      lyDoNgayTrucXuyenCaHomNay,
      dangTrongKhungKhoaXuyenCa,
      laCa4DemQuaChuaChot,
      ngayCa4DemQua,
      activeSession,
      lastReleasedSession,
      isChuPhienTrucHienTai,
      isReadOnlyKhacChuPhien,
      lyDoReadOnlyHienTai,
      coTheTiepQuanPhien,
      dangTiepQuanPhien,
      tiepQuanPhienTruc,
      laChuPhienBiKhoa2B,
      getLastUserActivityMs,
      markUserActivity,
      pendingPcLogin,
      pheDuyetDangNhapPc,
      handoverState,
      khoDangDongBangBanGiao,
      pendingBm02,
      yeuCauQrUrl,
      napYeuCauQrNoiBo,
      napMaPinBanGiaoNoiBo,
      xoaYeuCauQrUrl,
      ngayLamViec,
      caHienTai,
      minuteNowMs,
      adminClockOffsetMs,
      adminClockOverrideActive,
      adminCaOverride,
      datCaAdmin,
      datDongHoAdmin,
      xoaDongHoAdmin,
      dinhDangNgayGioHieuLucVN,
      daCaiDatPwa,
      deferredPwaPrompt,
      kichHoatCaiPwaAndroid,
      tabHienTai,
      chuyenTab,
      duLieuInTemChuyenSang,
      dayDuLieuSangInTem,
      xoaDuLieuInTemChuyenSang,
      hangDoiCapPhatChoChot,
      soPhieuChoChot,
      maTuiDangChoChotSet,
      phieuCapPhatChoChot,
      chonPhieuCapPhatChoChot,
      capNhatThongTinBNPhieuCho,
      chuyenPhieuCapPhatSangInTem,
      xoaPhieuCapPhatChoChot,
      xoaSachHangDoiCapPhatChoChot,
      bieuMauTruyenMauTam,
      xoaTrangBieuMauTruyenMau,
      maTuiChonNhanhCapPhat,
      chuyenSangCapPhatTui,
      xoaMaTuiChonNhanhCapPhat,
      maTuiChonNhanhGiaoNhan,
      chuyenSangGiaoNhanPdfTui,
      xoaMaTuiChonNhanhGiaoNhan,
      cheDoTrucDem,
      doiCheDoTrucDem,
      batAmThanh,
      doiTrangThaiAmThanh,
      outbox,
      maTuiDangChoOutbox,
      dayHangDoiOutbox,
      xoaMucOutbox,
      isOnline,
      isSyncing,
      toasts,
      thongBao,
      dongBoTuCloud,
      goiApiCoToken,
      dangXuatHeThong,
      khoaCungDoHuyHoacQuaHan,
    ]
  );

  return (
    <BoNhoContext.Provider value={value}>{children}</BoNhoContext.Provider>
  );
}

export function useBoNhoUngDung(): GiaTriBoNhoUngDung {
  const ctx = useContext(BoNhoContext);
  if (!ctx) {
    throw new Error(
      "useBoNhoUngDung phải được gọi bên trong BoNhoUngDungProvider"
    );
  }
  return ctx;
}
