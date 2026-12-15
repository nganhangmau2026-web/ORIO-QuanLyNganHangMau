/**
 * ============================================================================
 *  PHÂN HỆ 7: QUẢN TRỊ HỆ THỐNG ADMIN (V4.3.4-LTS — ORIO-ARCH V2 & 5-YEAR SCALE)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm – Bệnh viện Đa khoa Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (Xương Sống — Xương Sườn • Tab 7.4 Trực Quan 3 Tầng):
 *    + Tách trọn vẹn Tab 4 sang ../thanhPhanDungChung/TrungTamSaoLuuDuLieu.tsx
 *      (4 Thẻ Đèn Sức Khỏe CSDL • Tải/Mở Sổ Cũ 1 chạm • Quy trình Dọn nhẹ
 *      3 bước khóa liên động + bắt buộc chụp Drive Lưu Trữ Vĩnh Viễn 8 tab)
 *    + Dọn sạch import & state thừa của Tab 4 cũ (sạch 0 lỗi TS6133 Vercel)
 *  - Bảo toàn 100%: Toàn bộ Tab 1 (Nhân sự, 1–1, 2FA, Xuyên ca), Tab 2 (Nguồn &
 *    Chế phẩm), Tab 3 (Tháo nghẽn 1 chạm, Phiên, SHIFT_DUTY_OWNER T2–T6, Lịch
 *    Ngày Trực Xuyên Ca, 3 ID Drive, khóa daSuaDraftSys), Tab 5 (AUDIT_LOGS
 *    tô nổi tím Fuchsia ADMIN_SKIP_SHIFT & đỏ/vàng ISO 15189)
 * ============================================================================
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  FastForward,
  Fingerprint,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Repeat2,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import type {
  CauHinhChePham,
  CauHinhHeThong,
  CauHinhNguon,
  NgayTrucXuyenCaBoSung,
  NhatKyKiemToan,
  NhomNguonBaoCao,
  NhomTuongThich,
  PhienLamViec,
  QuyenNguoiDung,
  ThongTinChuBanGiaoCa,
  ThongTinNguoiDung,
  TrangThaiTrucXuyenCaTrongNgay,
} from "../cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import {
  chuanHoaChuoiVN,
  dinhDangNgayVN,
  layThanhPhanGioVN,
  pad2,
} from "../dichVu/KetNoiApi";
import { TrungTamSaoLuuDuLieu } from "../thanhPhanDungChung/TrungTamSaoLuuDuLieu";

type TabAdminCon =
  | "NHAN_SU_THIET_BI"
  | "NGUON_CHE_PHAM"
  | "PHIEN_VA_CAU_HINH"
  | "JSON_SANDBOX"
  | "AUDIT_LOGS";

interface ThongTinOtpVuaCap {
  userId: string;
  userName: string;
  otpCode: string;
  expiresAt: number;
}

// Đối xứng 100% với normalizeDriveIdForConfig_() bên 06_Admin_Archive_Maintenance.gs
function trichXuatIdGoogleDrive(rawVal: string): string {
  const s = (rawVal || "").trim();
  if (!s) return "";
  const mDoc = s.match(
    /\/(?:document|spreadsheets|presentation|file)\/d\/([a-zA-Z0-9_-]{15,})/
  );
  if (mDoc) return mDoc[1];
  const mFolder = s.match(/\/folders\/([a-zA-Z0-9_-]{15,})/);
  if (mFolder) return mFolder[1];
  const mParam = s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (mParam) return mParam[1];
  return s.replace(/\s+/g, "").slice(0, 120);
}

function dinhDangGioMoc(ms: number): string {
  if (!ms || ms <= 0) return "---";
  const p = layThanhPhanGioVN(new Date(ms));
  return `${pad2(p.hour)}:${pad2(p.minute)} (${pad2(p.day)}/${pad2(p.month)})`;
}

function nhanNguonGhimChuCa(source: string): string {
  switch (source) {
    case "ACTIVE_SESSION":
      return "Đang giữ phiên PC lúc mở chốt";
    case "LAST_RELEASED_SESSION":
      return "Phiên vừa đăng xuất / timeout 20p cùng ca";
    case "PREV_SHIFT_RECEIVER":
      return "Người nhận bàn giao Ca 3 (chống nhầm Ca 4)";
    case "FIRST_PC_LOGIN_AFTER_UNLOCK":
      return "Đăng nhập PC đầu tiên sau mốc mở chốt";
    case "ADMIN_ASSIGNED":
      return "Admin chỉ định trực tiếp";
    default:
      return source || "Tự động theo lịch ca";
  }
}

export function QuanTriHeThong() {
  const {
    auth,
    nguonConfig,
    chePhamConfig,
    systemConfig,
    shiftOverrides,
    dailyContinuousDuty,
    setDailyContinuousDuty,
    shiftDutyOwner,
    setShiftDutyOwner,
    laNgayTrucXuyenCaHomNay,
    lyDoNgayTrucXuyenCaHomNay,
    dangTrongKhungKhoaXuyenCa,
    ngayLamViec,
    minuteNowMs,
    adminClockOffsetMs,
    activeSession,
    setActiveSession,
    setHandoverState,
    goiApiCoToken,
    dongBoTuCloud,
    thongBao,
  } = useBoNhoUngDung();

  const effectiveMinuteNowMs =
    adminClockOffsetMs !== null
      ? minuteNowMs + adminClockOffsetMs
      : minuteNowMs;

  const [tabCon, setTabCon] = useState<TabAdminCon>("NHAN_SU_THIET_BI");

  // 1. State Nhân sự, Thiết bị 1–1, 2FA Khẩn cấp & Quyền Xuyên Ca
  const [users, setUsers] = useState<ThongTinNguoiDung[]>([]);
  const [dangTaiUsers, setDangTaiUsers] = useState<boolean>(false);
  const [dangBatXuyenCaId, setDangBatXuyenCaId] = useState<string>("");
  const [dangXuLy2FaId, setDangXuLy2FaId] = useState<string>("");
  const [otpVuaCap, setOtpVuaCap] = useState<ThongTinOtpVuaCap | null>(null);
  const [newUserId, setNewUserId] = useState<string>("");
  const [newUserName, setNewUserName] = useState<string>("");
  const [newUserRole, setNewUserRole] = useState<QuyenNguoiDung>("User");
  const [newUserEmail, setNewUserEmail] = useState<string>("");

  // 2. State Nguồn & Chế phẩm
  const [draftNguon, setDraftNguon] = useState<CauHinhNguon[]>(nguonConfig);
  const [draftChePham, setDraftChePham] =
    useState<CauHinhChePham[]>(chePhamConfig);
  const [dangLuuDanhMuc, setDangLuuDanhMuc] = useState<boolean>(false);

  // 3. State Hệ thống, Chủ Bàn Giao T2–T6, Lịch Ngày Trực Xuyên Ca & 3 ID Drive
  const [draftSys, setDraftSys] = useState<CauHinhHeThong>(systemConfig);
  const [daSuaDraftSys, setDaSuaDraftSys] = useState<boolean>(false);
  const [dangLuuSys, setDangLuuSys] = useState<boolean>(false);
  const [dangThaoNghenKhan, setDangThaoNghenKhan] = useState<boolean>(false);
  const [ngayXuyenCaMoi, setNgayXuyenCaMoi] = useState<string>("");
  const [ghiChuNgayXuyenCa, setGhiChuNgayXuyenCa] = useState<string>("");
  const [targetUserIdChiDinh, setTargetUserIdChiDinh] = useState<string>("");
  const [dangXuLyXuyenCa, setDangXuLyXuyenCa] = useState<boolean>(false);
  const [targetUserIdChuCa, setTargetUserIdChuCa] = useState<string>("");
  const [dangXuLyChuCa, setDangXuLyChuCa] = useState<boolean>(false);

  // 5. State Audit Logs
  const [auditLogs, setAuditLogs] = useState<NhatKyKiemToan[]>([]);
  const [tongDongAuditSheet, setTongDongAuditSheet] = useState<number | null>(
    null
  );
  const [dangTaiAudit, setDangTaiAudit] = useState<boolean>(false);
  const [tuKhoaAudit, setTuKhoaAudit] = useState<string>("");

  useEffect(() => {
    setDraftNguon(nguonConfig);
  }, [nguonConfig]);

  useEffect(() => {
    setDraftChePham(chePhamConfig);
  }, [chePhamConfig]);

  // V4.2.5+: Chỉ đồng bộ lại draftSys từ server khi Admin KHÔNG có thay đổi đang chỉnh dở
  useEffect(() => {
    if (!daSuaDraftSys) {
      setDraftSys(systemConfig);
    }
  }, [systemConfig, daSuaDraftSys]);

  const capNhatDraftSys = useCallback(
    (updater: (prev: CauHinhHeThong) => CauHinhHeThong) => {
      setDraftSys(updater);
      setDaSuaDraftSys(true);
    },
    []
  );

  const taiDanhSachUsers = useCallback(async () => {
    setDangTaiUsers(true);
    const res = await goiApiCoToken("adminListUsers");
    setDangTaiUsers(false);
    if (res.ok && Array.isArray(res.body.users)) {
      setUsers(res.body.users as ThongTinNguoiDung[]);
    }
  }, [goiApiCoToken]);

  const taiAuditLogs = useCallback(async () => {
    setDangTaiAudit(true);
    const res = await goiApiCoToken("adminGetAuditLogs");
    setDangTaiAudit(false);
    if (res.ok && Array.isArray(res.body.logs)) {
      setAuditLogs(res.body.logs as NhatKyKiemToan[]);
      if (typeof res.body.totalAuditRows === "number") {
        setTongDongAuditSheet(res.body.totalAuditRows);
      }
    }
  }, [goiApiCoToken]);

  useEffect(() => {
    void taiDanhSachUsers();
  }, [taiDanhSachUsers]);

  useEffect(() => {
    if (tabCon === "AUDIT_LOGS") {
      void taiAuditLogs();
    }
  }, [tabCon, taiAuditLogs]);

  const tapIdXuyenCa = useMemo(() => {
    const s = new Set<string>();
    for (const id of systemConfig.allowSelfContinueUserIds || []) {
      const clean = String(id || "")
        .trim()
        .toLowerCase();
      if (clean) s.add(clean);
    }
    return s;
  }, [systemConfig.allowSelfContinueUserIds]);

  const danhSachUserThuong = useMemo(
    () => users.filter((u) => u.role === "User"),
    [users]
  );

  const danhSachUserDuocXuyenCa = useMemo(() => {
    return danhSachUserThuong.filter((u) =>
      tapIdXuyenCa.has(u.id.trim().toLowerCase())
    );
  }, [danhSachUserThuong, tapIdXuyenCa]);

  const dsNgayXuyenCaBoSungDraft = useMemo<NgayTrucXuyenCaBoSung[]>(
    () =>
      Array.isArray(draftSys.continuousSpecialDates)
        ? draftSys.continuousSpecialDates
        : [],
    [draftSys.continuousSpecialDates]
  );

  const danhSachOverridesDangHieuLuc = useMemo(() => {
    return Object.values(shiftOverrides).sort(
      (a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0)
    );
  }, [shiftOverrides]);

  /* ==================== HANDLERS TAB 1: NHÂN SỰ, 2FA, THIẾT BỊ & XUYÊN CA ==================== */

  const handleThemHoacSuaUser = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    const cleanId = newUserId.trim();
    const cleanName = chuanHoaChuoiVN(newUserName).trim();
    if (!cleanId || !cleanName) {
      thongBao("Vui lòng nhập đầy đủ ID và Họ tên nhân viên!", "error");
      return;
    }
    const res = await goiApiCoToken("adminUpsertUser", {
      id: cleanId,
      name: cleanName,
      role: newUserRole,
      emailCu: newUserEmail.trim(),
    });
    if (res.ok && Array.isArray(res.body.users)) {
      setUsers(res.body.users as ThongTinNguoiDung[]);
      setNewUserId("");
      setNewUserName("");
      setNewUserEmail("");
      thongBao("Đã lưu tài khoản nhân sự thành công!", "success");
    } else {
      thongBao(String(res.body.message || "Lỗi lưu tài khoản."), "error");
    }
  };

  const handleToggleQuyenXuyenCa = async (
    u: ThongTinNguoiDung
  ): Promise<void> => {
    const uidLower = u.id.trim().toLowerCase();
    const dangChoPhep = tapIdXuyenCa.has(uidLower);
    setDangBatXuyenCaId(uidLower);
    const res = await goiApiCoToken("adminToggleSelfContinue", {
      userId: u.id,
      allowed: !dangChoPhep,
    });
    setDangBatXuyenCaId("");
    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            (!dangChoPhep
              ? `Đã cấp quyền Trực & Bàn Giao Xuyên Ca cho ${u.name}!`
              : `Đã thu hồi quyền Trực & Bàn Giao Xuyên Ca của ${u.name}.`)
        ),
        "success"
      );
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể cập nhật quyền Xuyên ca."),
        "error"
      );
    }
  };

  const handleCapOtpKhanCap = async (u: ThongTinNguoiDung): Promise<void> => {
    const uidLower = u.id.trim().toLowerCase();
    setDangXuLy2FaId(uidLower);
    const res = await goiApiCoToken("adminIssueLoginOtp", { userId: u.id });
    setDangXuLy2FaId("");
    if (res.ok && res.body.otpCode) {
      const code = String(res.body.otpCode);
      const exp = Number(res.body.expiresAt || Date.now() + 15 * 60 * 1000);
      setOtpVuaCap({
        userId: u.id,
        userName: u.name,
        otpCode: code,
        expiresAt: exp,
      });
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        `Đã cấp Mã khẩn cấp 1 lần [${code}] cho ${u.name} (hiệu lực 15 phút)!`,
        "success"
      );
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể cấp mã OTP khẩn cấp."),
        "error"
      );
    }
  };

  const handleSaoChepOtp = async (code: string): Promise<void> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        thongBao(`Đã sao chép mã OTP [${code}]!`, "success");
        return;
      }
    } catch {
      // fallback thông báo
    }
    thongBao(`Mã OTP cần đọc cho nhân viên: ${code}`, "info");
  };

  const handleMien2FaTam = async (
    u: ThongTinNguoiDung,
    minutes: number,
    revoke = false
  ): Promise<void> => {
    const uidLower = u.id.trim().toLowerCase();
    setDangXuLy2FaId(uidLower);
    const res = await goiApiCoToken("adminSetLogin2FABypass", {
      userId: u.id,
      minutes,
      revoke,
    });
    setDangXuLy2FaId("");
    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            (revoke
              ? `Đã thu hồi miễn trừ 2FA của ${u.name}.`
              : `Đã bật Miễn 2FA tạm ${minutes} phút cho ${u.name}!`)
        ),
        "success"
      );
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể cập nhật miễn trừ 2FA."),
        "error"
      );
    }
  };

  const handleXoaMatMaCap2 = async (u: ThongTinNguoiDung): Promise<void> => {
    if (
      !window.confirm(
        `Xóa Mật mã cấp 2 hiện tại của [${u.name}] (${u.id}) để nhân viên đặt lại mới?`
      )
    ) {
      return;
    }
    const uidLower = u.id.trim().toLowerCase();
    setDangXuLy2FaId(uidLower);
    const res = await goiApiCoToken("adminResetSecondPassword", {
      userId: u.id,
    });
    setDangXuLy2FaId("");
    if (res.ok) {
      if (Array.isArray(res.body.users)) {
        setUsers(res.body.users as ThongTinNguoiDung[]);
      }
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(res.body.message || `Đã xóa Mật mã cấp 2 của ${u.name}.`),
        "success"
      );
    } else {
      thongBao(
        String(res.body.message || "Không thể xóa Mật mã cấp 2."),
        "error"
      );
    }
  };

  const handleThaoTacThietBi = async (
    u: ThongTinNguoiDung,
    mode: "APPROVE" | "REVOKE" | "TOGGLE_LEGACY"
  ): Promise<void> => {
    const label =
      mode === "APPROVE"
        ? `Phê duyệt khóa 1–1 thiết bị [${u.deviceLabel}] cho ${u.name}?`
        : mode === "REVOKE"
        ? `Gỡ khóa thiết bị cũ của ${u.name} để nhân viên đăng ký điện thoại mới?`
        : `Chuyển đổi chế độ máy cũ (DeviceID không bắt buộc Vân tay/FaceID) cho ${u.name}?`;

    if (!window.confirm(label)) return;

    const res = await goiApiCoToken("adminDeviceAction", {
      userId: u.id,
      mode,
    });
    if (res.ok && Array.isArray(res.body.users)) {
      setUsers(res.body.users as ThongTinNguoiDung[]);
      thongBao("Đã cập nhật trạng thái thiết bị 1–1!", "success");
    } else {
      thongBao(String(res.body.message || "Lỗi cập nhật thiết bị."), "error");
    }
  };

  const handleResetMatKhau = async (u: ThongTinNguoiDung): Promise<void> => {
    if (
      !window.confirm(
        `Đặt lại mật khẩu mặc định (và mở khóa đăng nhập 5p) cho [${u.name}] (${u.id})?`
      )
    ) {
      return;
    }
    const res = await goiApiCoToken("adminResetPassword", { userId: u.id });
    if (res.ok) {
      if (Array.isArray(res.body.users)) {
        setUsers(res.body.users as ThongTinNguoiDung[]);
      }
      thongBao(
        String(res.body.message || "Đã reset mật khẩu mặc định."),
        "success"
      );
    } else {
      thongBao(String(res.body.message || "Lỗi reset mật khẩu."), "error");
    }
  };

  const handleMoKhoaDangNhap5p = async (
    u: ThongTinNguoiDung
  ): Promise<void> => {
    const res = await goiApiCoToken("adminUnlockLoginFail", { userId: u.id });
    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message || `Đã mở khóa đăng nhập / 2FA 5 phút cho ${u.name}!`
        ),
        "success"
      );
    } else {
      thongBao(
        String(res.body.message || "Không thể mở khóa đăng nhập."),
        "error"
      );
    }
  };

  const handleXoaUser = async (u: ThongTinNguoiDung): Promise<void> => {
    if (!window.confirm(`Xóa vĩnh viễn tài khoản [${u.name}] (${u.id})?`))
      return;
    const res = await goiApiCoToken("adminDeleteUser", { userId: u.id });
    if (res.ok && Array.isArray(res.body.users)) {
      setUsers(res.body.users as ThongTinNguoiDung[]);
      thongBao(`Đã xóa tài khoản ${u.name}.`, "info");
    } else {
      thongBao(String(res.body.message || "Không thể xóa tài khoản."), "error");
    }
  };

  /* ==================== HANDLERS TAB 2: NGUỒN & CHẾ PHẨM ==================== */

  const handleLuuDanhMucNguon = async (): Promise<void> => {
    setDangLuuDanhMuc(true);
    const res = await goiApiCoToken("adminSaveNguonConfig", {
      list: draftNguon,
    });
    setDangLuuDanhMuc(false);
    if (res.ok) {
      thongBao("Đã lưu danh mục Đơn vị cung cấp máu!", "success");
      await dongBoTuCloud(true);
    } else {
      thongBao(String(res.body.message || "Lỗi lưu nguồn."), "error");
    }
  };

  const handleLuuDanhMucChePham = async (): Promise<void> => {
    setDangLuuDanhMuc(true);
    const res = await goiApiCoToken("adminSaveChePhamConfig", {
      list: draftChePham,
    });
    setDangLuuDanhMuc(false);
    if (res.ok) {
      thongBao("Đã lưu danh mục Chế phẩm máu!", "success");
      await dongBoTuCloud(true);
    } else {
      thongBao(String(res.body.message || "Lỗi lưu chế phẩm."), "error");
    }
  };

  /* ==================== HANDLERS TAB 3: PHIÊN, CHỦ CA T2–T6, XUYÊN CA & 3 ID ==================== */

  const handleAdminGiaiPhongPhien = async (
    mode: "RELEASE" | "EXTEND"
  ): Promise<void> => {
    const msg =
      mode === "RELEASE"
        ? "Giải phóng hoàn toàn phiên trực hiện tại (gỡ ghim chủ ca & thu hồi chéo PC + Điện thoại của User giữ phiên)?"
        : "Mở khóa phiên & gia hạn thêm 30 phút (nếu ca đang sát/quá hạn chót) để nhân viên hoàn tất bàn giao lại?";
    if (!window.confirm(msg)) return;

    const res = await goiApiCoToken("adminUnlockSession", {
      mode,
      extendMinutes: 30,
      reason:
        mode === "RELEASE"
          ? "Admin giải phóng phiên từ Tab Quản Trị"
          : "Admin mở khóa & gia hạn từ Tab Quản Trị",
    });
    if (res.ok) {
      setActiveSession((res.body.activeSession as PhienLamViec | null) || null);
      setHandoverState(null);
      if (res.body.shiftDutyOwner !== undefined) {
        setShiftDutyOwner(
          (res.body.shiftDutyOwner as ThongTinChuBanGiaoCa | null) ?? null
        );
      }
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(res.body.message || "Đã giải phóng phiên thành công!"),
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      thongBao(String(res.body.message || "Lỗi giải phóng phiên."), "error");
    }
  };

  const handleThaoToanBoDiemNghen = async (): Promise<void> => {
    if (
      !window.confirm(
        "⚡ XÁC NHẬN THÁO TOÀN BỘ ĐIỂM NGHẼN KHẨN CẤP:\n\n" +
          "1. Xóa phiên trực kẹt / khóa đăng xuất 2B & gỡ ghim Chủ bàn giao ca (T2–T6)\n" +
          "2. Thu hồi chéo PC/ĐT phiên bị kẹt + hủy đóng băng QR bàn giao bị treo\n" +
          "3. Xóa khóa đăng nhập / 2FA 5 phút cho toàn bộ nhân sự\n" +
          "4. Chỉ cấp ân hạn 30p khi ca đang sát/quá hạn chót (không tạo banner ảo)\n\n" +
          "Thực hiện ngay?"
      )
    ) {
      return;
    }

    setDangThaoNghenKhan(true);
    const res = await goiApiCoToken("adminEmergencyUnblockAll", {
      extendMinutes: 30,
    });
    setDangThaoNghenKhan(false);

    if (res.ok) {
      setActiveSession(null);
      setHandoverState(null);
      setShiftDutyOwner(null);
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            "⚡ Đã tháo sạch toàn bộ điểm nghẽn khẩn cấp toàn hệ thống!"
        ),
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể thực hiện tháo điểm nghẽn."),
        "error"
      );
    }
  };

  // V4.3: Gỡ hoặc chỉ định Chủ Bàn Giao Bắt Buộc T2–T6 (SHIFT_DUTY_OWNER)
  const handleAdminDieuPhoiChuCa = async (
    mode: "CLEAR" | "ASSIGN"
  ): Promise<void> => {
    if (mode === "ASSIGN" && !targetUserIdChuCa) {
      thongBao(
        "Vui lòng chọn 1 nhân viên (User) trước khi bấm Chỉ định chủ bàn giao!",
        "warning"
      );
      return;
    }
    const targetName =
      danhSachUserThuong.find((u) => u.id === targetUserIdChuCa)?.name ||
      targetUserIdChuCa;

    const confirmMsg =
      mode === "CLEAR"
        ? `↺ GỠ GHIM CHỦ BÀN GIAO BẮT BUỘC [${
            shiftDutyOwner?.ownerName || "---"
          }] (Ca ${shiftDutyOwner?.shift || "?"} • ${dinhDangNgayVN(
            shiftDutyOwner?.date || ngayLamViec
          )})?\n\nNhân sự khác có thể tiếp quản phiên PC & chốt bàn giao ca này.`
        : `✓ CHỈ ĐỊNH [${targetName}] LÀM CHỦ BÀN GIAO BẮT BUỘC?\n\n- Duy nhất [${targetName}] (và Admin) được quyền thao tác ghi & chốt ca hiện tại.\n- Toàn bộ tài khoản nhân viên khác tự chuyển sang Read-Only trên cả PC & Mobile.`;

    if (!window.confirm(confirmMsg)) return;

    setDangXuLyChuCa(true);
    const res = await goiApiCoToken("shiftOp", {
      op: "admin_shift_owner_action",
      mode,
      ...(mode === "ASSIGN" ? { targetUserId: targetUserIdChuCa } : {}),
      reason:
        mode === "CLEAR"
          ? "Admin gỡ ghim chủ bàn giao bắt buộc từ Tab Quản Trị"
          : `Admin chỉ định [${targetName}] làm chủ bàn giao bắt buộc từ Tab Quản Trị`,
    });
    setDangXuLyChuCa(false);

    if (res.ok) {
      setShiftDutyOwner(
        (res.body.shiftDutyOwner as ThongTinChuBanGiaoCa | null) ?? null
      );
      if (mode === "ASSIGN") setTargetUserIdChuCa("");
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message || "Đã cập nhật Chủ bàn giao bắt buộc thành công!"
        ),
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể điều phối chủ bàn giao ca."),
        "error"
      );
    }
  };

  // V4.2.9+: Thêm / Xóa ngày trực xuyên ca bổ sung (Lễ, Tết, nghỉ bù)
  const handleThemNgayXuyenCa = (): void => {
    const cleanDate = ngayXuyenCaMoi.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      thongBao("Vui lòng chọn ngày hợp lệ trước khi thêm!", "warning");
      return;
    }
    const cleanNote = chuanHoaChuoiVN(ghiChuNgayXuyenCa).trim().slice(0, 40);
    if (dsNgayXuyenCaBoSungDraft.length >= 40) {
      thongBao(
        "Danh sách ngày trực xuyên ca bổ sung tối đa 40 ngày (tự dọn ngày quá khứ >30 ngày).",
        "warning"
      );
      return;
    }

    capNhatDraftSys((prev) => {
      const prevList = Array.isArray(prev.continuousSpecialDates)
        ? prev.continuousSpecialDates
        : [];
      const filtered = prevList.filter((it) => it.date !== cleanDate);
      const nextList = [
        ...filtered,
        { date: cleanDate, note: cleanNote || "Ngày lễ / trực xuyên ca" },
      ].sort((a, b) => a.date.localeCompare(b.date));
      return {
        ...prev,
        continuousSpecialDates: nextList,
      };
    });
    setNgayXuyenCaMoi("");
    setGhiChuNgayXuyenCa("");
  };

  const handleXoaNgayXuyenCa = (dateToRemove: string): void => {
    capNhatDraftSys((prev) => {
      const prevList = Array.isArray(prev.continuousSpecialDates)
        ? prev.continuousSpecialDates
        : [];
      return {
        ...prev,
        continuousSpecialDates: prevList.filter(
          (it) => it.date !== dateToRemove
        ),
      };
    });
  };

  // V4.3: Quyền tối thượng Admin can thiệp / phục hồi quyền thao tác Ngày trực xuyên ca (Read-Only toàn tuần)
  const handleAdminDieuPhoiXuyenCa = async (
    mode: "RESTORE_DEFAULT" | "ASSIGN_SOLE_USER" | "OPEN_ALL"
  ): Promise<void> => {
    if (mode === "ASSIGN_SOLE_USER" && !targetUserIdChiDinh) {
      thongBao(
        "Vui lòng chọn 1 tài khoản nhân viên trước khi bấm Chỉ định trực duy nhất!",
        "warning"
      );
      return;
    }

    const targetName =
      danhSachUserThuong.find((u) => u.id === targetUserIdChiDinh)?.name ||
      targetUserIdChiDinh;

    const confirmMsg =
      mode === "RESTORE_DEFAULT"
        ? `↺ PHỤC HỒI QUYỀN TRỰC XUYÊN CA MẶC ĐỊNH ngày ${dinhDangNgayVN(
            ngayLamViec
          )}?\n\n- Trả quyền thao tác ghi cho toàn bộ danh sách nhân sự xuyên ca mặc định.\n- Hủy phiên QR đột xuất treo (nếu có) và giải phóng phiên PC của người nhận đột xuất ngoài danh sách mặc định.`
        : mode === "OPEN_ALL"
        ? `🔓 TẠM MỞ QUYỀN THAO TÁC TOÀN KHOA cho ngày ${dinhDangNgayVN(
            ngayLamViec
          )}?\n\n- Tạm tắt chế độ Read-Only cho toàn khoa trong khung 10:30 ➔ 06:30.`
        : `✓ CHỈ ĐỊNH [${targetName}] LÀM NGƯỜI TRỰC XUYÊN CA DUY NHẤT ngày ${dinhDangNgayVN(
            ngayLamViec
          )}?\n\n- Duy nhất [${targetName}] (và Admin) có quyền thao tác ghi đến 06:30 sáng hôm sau.\n- Toàn bộ danh sách xuyên ca mặc định và nhân sự khác chuyển sang Read-Only trên cả PC & Mobile.`;

    if (!window.confirm(confirmMsg)) return;

    setDangXuLyXuyenCa(true);
    const res = await goiApiCoToken("shiftOp", {
      op: "admin_continuous_duty_action",
      mode,
      ngayBC: ngayLamViec,
      ...(mode === "ASSIGN_SOLE_USER"
        ? { targetUserId: targetUserIdChiDinh }
        : {}),
      reason:
        mode === "RESTORE_DEFAULT"
          ? "Admin phục hồi quyền trực xuyên ca từ Tab Quản Trị"
          : mode === "OPEN_ALL"
          ? "Admin tạm mở quyền thao tác toàn khoa ngày xuyên ca từ Tab Quản Trị"
          : `Admin chỉ định [${targetName}] trực xuyên ca duy nhất từ Tab Quản Trị`,
    });
    setDangXuLyXuyenCa(false);

    if (res.ok) {
      setDailyContinuousDuty(
        (res.body
          .dailyContinuousDuty as TrangThaiTrucXuyenCaTrongNgay | null) ?? null
      );
      if (mode === "ASSIGN_SOLE_USER") {
        setTargetUserIdChiDinh("");
      }
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            "Đã cập nhật điều phối quyền trực xuyên ca thành công!"
        ),
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(
          res.body.message || "Không thể điều phối quyền trực xuyên ca lúc này."
        ),
        "error"
      );
    }
  };

  const handleLuuCauHinhHeThong = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    const cleanConfigPayload: CauHinhHeThong = {
      ...draftSys,
      docTemplateId: trichXuatIdGoogleDrive(draftSys.docTemplateId),
      pdfFolderId: trichXuatIdGoogleDrive(draftSys.pdfFolderId),
      snapshotFolderId: trichXuatIdGoogleDrive(draftSys.snapshotFolderId),
      backupSheetId1: trichXuatIdGoogleDrive(draftSys.backupSheetId1),
      backupSheetId2: trichXuatIdGoogleDrive(draftSys.backupSheetId2),
      continuousWeekendsEnabled: draftSys.continuousWeekendsEnabled !== false,
      continuousSpecialDates: dsNgayXuyenCaBoSungDraft,
      allowSelfContinueUserIds: systemConfig.allowSelfContinueUserIds,
      login2faBypassMap: systemConfig.login2faBypassMap,
    };

    setDangLuuSys(true);
    const res = await goiApiCoToken("adminSaveSystemConfig", {
      config: cleanConfigPayload,
    });
    setDangLuuSys(false);

    if (res.ok) {
      const savedCfg =
        res.body.systemConfig && typeof res.body.systemConfig === "object"
          ? (res.body.systemConfig as CauHinhHeThong)
          : cleanConfigPayload;
      setDraftSys(savedCfg);
      setDaSuaDraftSys(false);
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        "Đã lưu cấu hình 2FA, Lịch trực xuyên ca, Hạn chót 4 ca & 3 ID Drive lên máy chủ!",
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(String(res.body.message || "Lỗi lưu cấu hình."), "error");
    }
  };

  const auditLoc = auditLogs.filter((l) => {
    const q = chuanHoaChuoiVN(tuKhoaAudit).trim().toLowerCase();
    if (!q) return true;
    return chuanHoaChuoiVN(
      [l.actorName, l.actorId, l.action, l.targetId, l.detailsJson].join(" ")
    )
      .toLowerCase()
      .includes(q);
  });

  const dutyHienTaiHomNay =
    dailyContinuousDuty && dailyContinuousDuty.date === ngayLamViec
      ? dailyContinuousDuty
      : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ["NHAN_SU_THIET_BI", "1. Nhân Sự, Thiết Bị & 2FA"],
            ["NGUON_CHE_PHAM", "2. Nguồn & Chế Phẩm"],
            ["PHIEN_VA_CAU_HINH", "3. Phiên, Chủ Ca, Xuyên Ca & ID"],
            ["JSON_SANDBOX", "4. Sức Khỏe CSDL, Dự Phòng & Dọn Sheet"],
            ["AUDIT_LOGS", "5. Nhật Ký Kiểm Toán"],
          ] as const
        ).map(([ma, nhan]) => (
          <button
            key={ma}
            type="button"
            onClick={() => {
              setTabCon(ma);
            }}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap border transition shrink-0 ${
              tabCon === ma
                ? "bg-amber-100 text-amber-950 border-amber-400 shadow-sm"
                : "bg-white text-slate-600 border-sky-100 hover:bg-slate-50"
            }`}
          >
            {nhan}
          </button>
        ))}
      </div>

      {/* ==================== TAB 1: NHÂN SỰ, THIẾT BỊ 1-1, 2FA & QUYỀN XUYÊN CA ==================== */}
      {tabCon === "NHAN_SU_THIET_BI" && (
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <div>
                <h2 className="text-sm font-black uppercase text-slate-900">
                  Quản Lý Nhân Sự, Thiết Bị 1–1, 2FA &amp; Quyền Xuyên Ca (
                  {users.length})
                </h2>
                <p className="text-[11px] font-semibold text-slate-500">
                  Khóa điện thoại chính chủ 1–1, cấp OTP khẩn cấp 15p / Miễn 2FA
                  tạm, Mật mã cấp 2 lưu trực tiếp trên tab USERS (không giới hạn
                  nhân sự 5 năm)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void taiDanhSachUsers();
              }}
              className="px-3 py-1.5 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-black flex items-center gap-1"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${dangTaiUsers ? "animate-spin" : ""}`}
              />{" "}
              Làm mới
            </button>
          </div>

          {otpVuaCap && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 border-2 border-amber-400 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-950">
                  <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="orio-vn-name">
                    Mã Khẩn Cấp 2FA (1 Lần) Cho {otpVuaCap.userName} (
                    {otpVuaCap.userId})
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-700">
                  Hiệu lực đến:{" "}
                  <strong className="text-rose-700">
                    {dinhDangGioMoc(otpVuaCap.expiresAt)}
                  </strong>{" "}
                  (còn ~
                  <strong className="font-mono text-rose-700">
                    {Math.max(
                      0,
                      Math.ceil(
                        (otpVuaCap.expiresAt - effectiveMinuteNowMs) / 60000
                      )
                    )}{" "}
                    phút
                  </strong>
                  ) — Đọc mã này để nhân viên nhập vào tab{" "}
                  <strong>Mã Admin 6 số</strong> trên màn hình đăng nhập.
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="px-4 py-2 rounded-2xl bg-white border-2 border-amber-400 text-2xl font-mono font-black tracking-[0.28em] text-slate-950 shadow-sm">
                  {otpVuaCap.otpCode}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleSaoChepOtp(otpVuaCap.otpCode);
                  }}
                  className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-sm"
                  title="Sao chép mã OTP"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpVuaCap(null);
                  }}
                  className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-500 border border-slate-200"
                  title="Đóng thông báo mã OTP"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border-2 border-emerald-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black uppercase text-emerald-950">
                <Repeat2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Tài Khoản Nhân Viên Được Phép Trực &amp; Bàn Giao Xuyên Ca (
                  {danhSachUserDuocXuyenCa.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTabCon("PHIEN_VA_CAU_HINH");
                }}
                className="px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black flex items-center gap-1"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Cài đặt Lịch Ngày Trực Xuyên Ca ➔</span>
              </button>
            </div>

            {danhSachUserDuocXuyenCa.length === 0 ? (
              <div className="text-xs font-semibold text-slate-600">
                Hiện chưa có tài khoản User nào được cấp quyền Xuyên ca (vào
                Ngày trực xuyên ca T7/CN/Lễ khung 10:30 ➔ 06:30, mọi User ngoài
                danh sách này sẽ ở chế độ Chỉ xem Read-Only trên cả PC &amp;
                ĐT).
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {danhSachUserDuocXuyenCa.map((u) => (
                  <span
                    key={u.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-emerald-300 text-emerald-950 text-xs font-black shadow-sm orio-vn-name"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      {u.name} ({u.id})
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleThemHoacSuaUser}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200"
          >
            <input
              type="text"
              value={newUserId}
              onChange={(e) => {
                setNewUserId(e.target.value);
              }}
              placeholder="ID (vd: nvmoi)"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            />
            <input
              type="text"
              value={newUserName}
              onChange={(e) => {
                setNewUserName(e.target.value);
              }}
              placeholder="Họ và tên nhân viên..."
              className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            />
            <input
              type="email"
              value={newUserEmail}
              onChange={(e) => {
                setNewUserEmail(e.target.value);
              }}
              placeholder="Email cũ (tùy chọn)"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
            />
            <select
              value={newUserRole}
              onChange={(e) => {
                setNewUserRole(e.target.value as QuyenNguoiDung);
              }}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
            >
              <option value="User">Nhân viên (User)</option>
              <option value="Admin">Quản trị (Admin)</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-2 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> Thêm / Sửa
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {users.map((u) => {
              const uidLower = u.id.trim().toLowerCase();
              const isRootOrSelf =
                uidLower === "thlong" ||
                uidLower === (auth?.user.id || "").trim().toLowerCase();
              const duocXuyenCa =
                u.role === "Admin" || tapIdXuyenCa.has(uidLower);
              const dangToggleXuyenCa = dangBatXuyenCaId === uidLower;
              const dangXuLy2Fa = dangXuLy2FaId === uidLower;
              const bypassExpireMs = Number(
                systemConfig.login2faBypassMap?.[uidLower] || 0
              );
              const dangMien2Fa =
                u.role === "User" && bypassExpireMs > effectiveMinuteNowMs;

              return (
                <div
                  key={u.id}
                  className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-slate-900 orio-vn-name">
                        {u.name}{" "}
                        <span className="font-mono text-slate-500">
                          ({u.id})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            u.role === "Admin"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {u.role}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            u.deviceStatus === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : u.deviceStatus === "PENDING"
                              ? "bg-amber-200 text-amber-950 animate-pulse"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {u.deviceStatus === "APPROVED"
                            ? "✓ Đã khóa 1–1"
                            : u.deviceStatus === "PENDING"
                            ? "⏳ Chờ duyệt máy"
                            : "Chưa đăng ký máy"}
                        </span>
                        {duocXuyenCa && (
                          <span className="px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-[10px] font-black">
                            ✓ Được Xuyên ca
                          </span>
                        )}
                        {u.role === "User" && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                              u.hasSecondPassword
                                ? "bg-indigo-100 text-indigo-900"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {u.hasSecondPassword
                              ? "✓ Có MM cấp 2"
                              : "Chưa đặt MM cấp 2"}
                          </span>
                        )}
                        {dangMien2Fa && (
                          <span className="px-2 py-0.5 rounded-md bg-orange-200 text-orange-950 text-[10px] font-black animate-pulse">
                            ⚡ Miễn 2FA → {dinhDangGioMoc(bypassExpireMs)}
                          </span>
                        )}
                        {u.legacyMode && (
                          <span className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-800 text-[10px] font-black">
                            Máy cũ (DeviceID)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          void handleMoKhoaDangNhap5p(u);
                        }}
                        className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800"
                        title="Xóa khóa đăng nhập / 2FA 5 phút"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleResetMatKhau(u);
                        }}
                        className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800"
                        title="Reset mật khẩu mặc định & mở khóa đăng nhập"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      {!isRootOrSelf && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleXoaUser(u);
                          }}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                          title="Xóa tài khoản"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px] space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-700">
                      {u.webAuthnCredId ? (
                        <Fingerprint className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Smartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate">
                        {u.deviceLabel || "Chưa có điện thoại đăng ký"}
                      </span>
                    </div>
                    {u.deviceId && (
                      <div className="font-mono text-[10px] text-slate-400 truncate">
                        ID: {u.deviceId}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {u.role === "User" && (
                        <button
                          type="button"
                          disabled={dangToggleXuyenCa}
                          onClick={() => {
                            void handleToggleQuyenXuyenCa(u);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 border transition ${
                            duocXuyenCa
                              ? "bg-teal-600 hover:bg-teal-500 text-white border-teal-600 shadow-sm"
                              : "bg-white hover:bg-teal-50 text-teal-900 border-teal-300"
                          }`}
                          title="Cấp hoặc thu hồi quyền Trực & Bàn Giao Xuyên Ca cho tài khoản này"
                        >
                          <Repeat2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {dangToggleXuyenCa
                              ? "Đang lưu..."
                              : duocXuyenCa
                              ? "Đang bật Xuyên ca"
                              : "Cấp quyền Xuyên ca"}
                          </span>
                        </button>
                      )}

                      {u.deviceId && u.deviceStatus !== "APPROVED" && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleThaoTacThietBi(u, "APPROVE");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Phê Duyệt Máy
                        </button>
                      )}
                      {u.deviceId && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleThaoTacThietBi(u, "REVOKE");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-[11px] font-black"
                        >
                          Gỡ Khóa Máy Cũ
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          void handleThaoTacThietBi(u, "TOGGLE_LEGACY");
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-[11px] font-bold"
                      >
                        {u.legacyMode
                          ? "Tắt chế độ máy cũ"
                          : "Bật máy cũ (No-Bio)"}
                      </button>
                    </div>

                    {u.role === "User" && (
                      <div className="pt-1.5 border-t border-slate-200/80 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={dangXuLy2Fa}
                          onClick={() => {
                            void handleCapOtpKhanCap(u);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-50 text-amber-950 border border-amber-300 text-[11px] font-black flex items-center gap-1"
                          title="Sinh mã khẩn cấp 6 số dùng 1 lần (hiệu lực 15 phút)"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                          <span>Cấp OTP 6 số (15p)</span>
                        </button>

                        {dangMien2Fa ? (
                          <button
                            type="button"
                            disabled={dangXuLy2Fa}
                            onClick={() => {
                              void handleMien2FaTam(u, 0, true);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-[11px] font-black flex items-center gap-1"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>Thu hồi Miễn 2FA</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={dangXuLy2Fa}
                              onClick={() => {
                                void handleMien2FaTam(u, 15, false);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 disabled:opacity-50 text-sky-950 border border-sky-300 text-[11px] font-black"
                              title="Miễn 2FA 15 phút để nhân viên vào đăng ký máy mới"
                            >
                              Miễn 2FA 15p
                            </button>
                            <button
                              type="button"
                              disabled={dangXuLy2Fa}
                              onClick={() => {
                                void handleMien2FaTam(u, 120, false);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-900 border border-sky-200 text-[11px] font-bold"
                              title="Miễn 2FA 2 giờ khi điện thoại hỏng / sửa chữa"
                            >
                              Miễn 2FA 2h
                            </button>
                          </>
                        )}

                        {u.hasSecondPassword && (
                          <button
                            type="button"
                            disabled={dangXuLy2Fa}
                            onClick={() => {
                              void handleXoaMatMaCap2(u);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-900 border border-indigo-200 text-[11px] font-bold flex items-center gap-1"
                            title="Xóa Mật mã cấp 2 để nhân viên tự đặt lại"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Xóa MM cấp 2</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: DANH MỤC NGUỒN & CHẾ PHẨM ==================== */}
      {tabCon === "NGUON_CHE_PHAM" && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-sky-600" />
                <div>
                  <h3 className="text-sm font-black uppercase text-slate-900">
                    Danh Mục Trung Tâm Truyền Máu / Đơn Vị Cung Cấp
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Hiển thị trong ô chọn nguồn khi nhập kho &amp; tự phân cột
                    BM.02 (TM-HN-CD / CHỢ RẪY)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftNguon((prev) => [
                      ...prev,
                      {
                        maNguon: "",
                        tenDonVi: "",
                        nhomBaoCao: "TM-HN-CD",
                        tienToGoiY: "",
                        trangThai: "ACTIVE",
                      },
                    ]);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm Nguồn
                </button>
                <button
                  type="button"
                  disabled={dangLuuDanhMuc}
                  onClick={() => {
                    void handleLuuDanhMucNguon();
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black uppercase flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" /> Lưu Nguồn
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {draftNguon.map((n, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 items-center"
                >
                  <input
                    type="text"
                    value={n.maNguon}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setDraftNguon((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, maNguon: val } : x
                        )
                      );
                    }}
                    placeholder="Mã (BVCT)"
                    className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black uppercase"
                  />
                  <input
                    type="text"
                    value={n.tenDonVi}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftNguon((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, tenDonVi: val } : x
                        )
                      );
                    }}
                    placeholder="Tên Trung tâm / Bệnh viện cung cấp..."
                    className="sm:col-span-4 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  />
                  <select
                    value={n.nhomBaoCao}
                    onChange={(e) => {
                      const val = e.target.value as NhomNguonBaoCao;
                      setDraftNguon((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, nhomBaoCao: val } : x
                        )
                      );
                    }}
                    className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                  >
                    <option value="TM-HN-CD">TM-HN-CD</option>
                    <option value="CHO_RAY">CHỢ RẪY</option>
                    <option value="KHAC">KHÁC</option>
                  </select>
                  <input
                    type="text"
                    value={n.tienToGoiY}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setDraftNguon((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, tienToGoiY: val } : x
                        )
                      );
                    }}
                    placeholder="Tiền tố gợi ý: CD,BV"
                    className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setDraftNguon((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="sm:col-span-1 p-2 rounded-xl text-rose-500 hover:bg-rose-50 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black uppercase text-slate-900">
                  Danh Mục Chế Phẩm Máu &amp; Thể Tích Hợp Lệ
                </h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  Chuẩn danh pháp (tuyệt đối không viết tắt KTCPOOL / KTCKIT
                  thành TC)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftChePham((prev) => [
                      ...prev,
                      {
                        maChePham: "",
                        tenHienThi: "",
                        nhanTem247: "",
                        theTichHopLe: ["250", "350"],
                        nhomTuongThich: "HONG_CAU",
                        trangThai: "ACTIVE",
                      },
                    ]);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm Chế Phẩm
                </button>
                <button
                  type="button"
                  disabled={dangLuuDanhMuc}
                  onClick={() => {
                    void handleLuuDanhMucChePham();
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" /> Lưu Chế Phẩm
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {draftChePham.map((cp, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 items-center"
                >
                  <input
                    type="text"
                    value={cp.maChePham}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setDraftChePham((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, maChePham: val } : x
                        )
                      );
                    }}
                    placeholder="Mã (KHC)"
                    className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                  />
                  <input
                    type="text"
                    value={cp.tenHienThi}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftChePham((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, tenHienThi: val } : x
                        )
                      );
                    }}
                    placeholder="Tên hiển thị đầy đủ..."
                    className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={cp.nhanTem247}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftChePham((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, nhanTem247: val } : x
                        )
                      );
                    }}
                    placeholder="Nhãn tem 247"
                    className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={cp.theTichHopLe.join(",")}
                    onChange={(e) => {
                      const vols = e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      setDraftChePham((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, theTichHopLe: vols } : x
                        )
                      );
                    }}
                    placeholder="250,350"
                    className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                  />
                  <select
                    value={cp.nhomTuongThich}
                    onChange={(e) => {
                      const val = e.target.value as NhomTuongThich;
                      setDraftChePham((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, nhomTuongThich: val } : x
                        )
                      );
                    }}
                    className="sm:col-span-2 px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                  >
                    <option value="HONG_CAU">Hồng cầu (Thuận)</option>
                    <option value="HUYET_TUONG">Huyết tương (Nghịch)</option>
                    <option value="TIEU_CAU">Tiểu cầu</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftChePham((prev) =>
                        prev.filter((_, i) => i !== idx)
                      );
                    }}
                    className="sm:col-span-1 p-2 rounded-xl text-rose-500 hover:bg-rose-50 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: THÁO NGHẼN, PHIÊN, CHỦ CA T2–T6, LỊCH XUYÊN CA, 2FA & 3 ID ==================== */}
      {tabCon === "PHIEN_VA_CAU_HINH" && (
        <div className="space-y-4">
          <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-rose-100 via-amber-50 to-orange-100 border-2 border-rose-400 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-amber-500 text-white flex items-center justify-center shadow-md shrink-0">
                <Zap className="w-6 h-6" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm sm:text-base font-black uppercase text-rose-950">
                  Van Quyền Tối Thượng Admin — Tháo Toàn Bộ Điểm Nghẽn (1 Chạm)
                </h3>
                <p className="text-xs font-bold text-slate-700 leading-relaxed">
                  Xóa ngay phiên kẹt / khóa đăng xuất 2B + Gỡ ghim Chủ bàn giao
                  ca T2–T6 + Thu hồi chéo PC/ĐT phiên kẹt + Hủy đóng băng QR +
                  Xóa khóa đăng nhập &amp; 2FA 5 phút cho toàn bộ nhân sự (chỉ
                  cấp ân hạn 30p nếu ca đang sát/quá hạn chót).
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={dangThaoNghenKhan}
              onClick={() => {
                void handleThaoToanBoDiemNghen();
              }}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-orange-600 hover:opacity-95 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 shrink-0"
            >
              <Zap className="w-4 h-4" />
              <span>
                {dangThaoNghenKhan
                  ? "Đang tháo toàn bộ..."
                  : "Tháo Toàn Bộ Điểm Nghẽn Ngay"}
              </span>
            </button>
          </div>

          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-black uppercase text-slate-900">
                  Trạng Thái Phiên Trực &amp; Giải Phóng Khóa Đăng Xuất 2B
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleAdminGiaiPhongPhien("EXTEND");
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1"
                >
                  <Clock className="w-3.5 h-3.5" /> Mở Khóa &amp; Gia Hạn
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleAdminGiaiPhongPhien("RELEASE");
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase flex items-center gap-1"
                >
                  <Unlock className="w-3.5 h-3.5" /> Giải Phóng Phiên
                </button>
              </div>
            </div>

            {activeSession ? (
              <div
                className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                  activeSession.logoutLocked
                    ? "bg-rose-50 border-rose-300 text-rose-950"
                    : "bg-sky-50 border-sky-200 text-sky-950"
                }`}
              >
                <div className="orio-vn-name">
                  Nhân viên đang giữ phiên:{" "}
                  <strong>{activeSession.mainUser}</strong> (
                  {activeSession.date} • Ca {activeSession.shift})
                </div>
                <div className="text-[11px] font-semibold text-slate-600">
                  Nhịp kết nối cuối:{" "}
                  <strong className="font-mono">
                    {dinhDangGioMoc(activeSession.lastPing)}
                  </strong>{" "}
                  • Thao tác thật gần nhất (PC/ĐT):{" "}
                  <strong className="font-mono text-sky-900">
                    {dinhDangGioMoc(
                      activeSession.lastUserActionAt || activeSession.lastPing
                    )}
                  </strong>
                </div>
                <div className="font-bold">
                  Trạng thái khóa đăng xuất:{" "}
                  {activeSession.logoutLocked
                    ? `🔒 ĐANG KHÓA CỨNG 2B (${activeSession.lockReason})`
                    : "🟢 Bình thường (Tự đăng xuất sau 20 phút không thao tác thật)"}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                Hiện không có máy trạm nào đang giữ khóa phiên (User hợp lệ đăng
                nhập mới trên PC sẽ tự động nhận phiên; PC đang treo Read-Only
                bấm Tiếp quản phiên).
              </div>
            )}

            {danhSachOverridesDangHieuLuc.length > 0 && (
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="text-[11px] font-black uppercase text-emerald-900">
                  Quyền Ân Hạn &amp; Cấp Phép Ca Đang Hiệu Lực
                  (SHIFT_OVERRIDES):
                </div>
                <div className="space-y-1.5">
                  {danhSachOverridesDangHieuLuc.map((ov) => {
                    const conHan =
                      Number(ov.graceUntilMs || 0) > effectiveMinuteNowMs;
                    return (
                      <div
                        key={ov.key}
                        className="px-3 py-2 rounded-xl bg-white border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-800">
                          <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-black">
                            {dinhDangNgayVN(ov.date)} • Ca {ov.shift}
                          </span>
                          {conHan && (
                            <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-black">
                              Gia hạn → {dinhDangGioMoc(ov.graceUntilMs)}
                            </span>
                          )}
                          {ov.allowEarly && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-black">
                              Cho chốt sớm
                            </span>
                          )}
                          {ov.bypassSequential && (
                            <span className="px-2 py-0.5 rounded bg-fuchsia-100 text-fuchsia-900 font-black">
                              Bỏ qua tuần tự
                            </span>
                          )}
                        </div>
                        <span className="text-slate-500 font-semibold orio-vn-name">
                          Cấp bởi: <strong>{ov.grantedBy}</strong>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* V4.3: KHUNG ĐIỀU PHỐI CHỦ BÀN GIAO BẮT BUỘC T2–T6 (SHIFT_DUTY_OWNER) */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-indigo-200 shadow-card space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-2.5">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-indigo-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-black uppercase text-slate-900">
                    Chủ Bàn Giao Bắt Buộc Ngày Thường T2–T6 (SHIFT_DUTY_OWNER)
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Từ mốc mở chốt ca (10:30 / 13:00 / 16:30 / 06:30), hệ thống
                    ghim cố định chủ bàn giao (tách khỏi phiên 20p) và ép
                    Read-Only toàn bộ tài khoản khác trên cả PC &amp; Mobile
                  </p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-xl text-[11px] font-black uppercase ${
                  shiftDutyOwner
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {shiftDutyOwner
                  ? `🔒 Đang ghim: Ca ${shiftDutyOwner.shift} (${dinhDangNgayVN(
                      shiftDutyOwner.date
                    )})`
                  : "Chưa ghim chủ bàn giao ca"}
              </span>
            </div>

            {shiftDutyOwner ? (
              <div className="p-3.5 rounded-2xl bg-indigo-50/80 border-2 border-indigo-300 text-xs text-indigo-950 space-y-1">
                <div className="orio-vn-name font-black">
                  Chủ bàn giao bắt buộc hiện tại:{" "}
                  <strong className="px-1.5 py-0.5 rounded bg-indigo-600 text-white">
                    {shiftDutyOwner.ownerName} ({shiftDutyOwner.ownerId})
                  </strong>{" "}
                  — Ca {shiftDutyOwner.shift} ngày{" "}
                  {dinhDangNgayVN(shiftDutyOwner.date)}
                </div>
                <div className="text-[11px] font-semibold text-slate-700">
                  Nguồn ghim:{" "}
                  <strong>{nhanNguonGhimChuCa(shiftDutyOwner.source)}</strong> •
                  Ghim lúc:{" "}
                  <span className="font-mono">
                    {dinhDangGioMoc(shiftDutyOwner.lockedAt)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold">
                Hiện chưa có ca T2–T6 nào đang ghim chủ bàn giao (chưa tới mốc
                mở chốt ca, hôm nay là Ngày trực xuyên ca, hoặc Admin vừa gỡ
                ghim).
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
              <div className="lg:col-span-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dangXuLyChuCa || !shiftDutyOwner}
                  onClick={() => {
                    void handleAdminDieuPhoiChuCa("CLEAR");
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Gỡ Khóa Chủ Ca</span>
                </button>
              </div>

              <div className="lg:col-span-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  value={targetUserIdChuCa}
                  disabled={dangXuLyChuCa}
                  onChange={(e) => {
                    setTargetUserIdChuCa(e.target.value);
                  }}
                  className="flex-1 px-3 py-2.5 rounded-xl border-2 border-indigo-300 bg-white text-xs font-black text-slate-900 disabled:opacity-50"
                >
                  <option value="">
                    -- Chọn NV chỉ định làm Chủ bàn giao ca hiện tại --
                  </option>
                  {danhSachUserThuong.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.id})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={dangXuLyChuCa || !targetUserIdChuCa}
                  onClick={() => {
                    void handleAdminDieuPhoiChuCa("ASSIGN");
                  }}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm shrink-0"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Chỉ Định Chủ Ca</span>
                </button>
              </div>
            </div>
          </div>

          {/* V4.3: KHUNG CAN THIỆP & PHỤC HỒI QUYỀN TRỰC XUYÊN CA HÔM NAY (READ-ONLY TOÀN TUẦN) */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-teal-200 shadow-card space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-100 pb-2.5">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-teal-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-black uppercase text-slate-900">
                    Can Thiệp Quyền Trực Xuyên Ca Hôm Nay (
                    {dinhDangNgayVN(ngayLamViec)})
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Quyền tối thượng Admin: Phục hồi danh sách xuyên ca mặc
                    định, chỉ định 1 người trực duy nhất hoặc tạm tắt Read-Only
                    toàn khoa hôm nay
                  </p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-xl text-[11px] font-black uppercase ${
                  laNgayTrucXuyenCaHomNay
                    ? "bg-teal-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {laNgayTrucXuyenCaHomNay
                  ? `✓ Ngày trực xuyên ca: ${lyDoNgayTrucXuyenCaHomNay}`
                  : "Hôm nay là ngày trực thường (4 ca tuần tự)"}
              </span>
            </div>

            <div
              className={`p-3.5 rounded-2xl border-2 text-xs space-y-1.5 ${
                dutyHienTaiHomNay?.mode === "EMERGENCY_LOCKED"
                  ? "bg-amber-50/90 border-amber-400 text-amber-950"
                  : dutyHienTaiHomNay?.mode === "OPEN_ALL"
                  ? "bg-sky-50 border-sky-300 text-sky-950"
                  : "bg-teal-50/70 border-teal-200 text-teal-950"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-black uppercase">
                  {dutyHienTaiHomNay?.mode === "EMERGENCY_LOCKED"
                    ? `⚡ ĐÃ BÀN GIAO ĐỘT XUẤT — DUY NHẤT [${dutyHienTaiHomNay.soleDutyUserName}] ĐƯỢC THAO TÁC GHI`
                    : dutyHienTaiHomNay?.mode === "OPEN_ALL"
                    ? "🔓 ADMIN ĐANG TẠM MỞ QUYỀN THAO TÁC TOÀN KHOA HÔM NAY"
                    : laNgayTrucXuyenCaHomNay
                    ? `🟢 ĐANG ÁP DỤNG DANH SÁCH TRỰC XUYÊN CA MẶC ĐỊNH (${danhSachUserDuocXuyenCa.length} nhân sự)`
                    : "ℹ️ Chưa kích hoạt chế độ xuyên ca (không nằm trong lịch ngày xuyên ca)"}
                </div>
                {laNgayTrucXuyenCaHomNay && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                      dangTrongKhungKhoaXuyenCa
                        ? "bg-rose-600 text-white"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {dangTrongKhungKhoaXuyenCa
                      ? "👁️ Read-Only ngoài ca (10:30 ➔ 06:30)"
                      : "🟢 Ngoài khung giới hạn (07:00 – 10:29 / 06:30 – 07:00)"}
                  </span>
                )}
              </div>

              {dutyHienTaiHomNay && (
                <div className="text-[11px] font-semibold text-slate-700 space-y-0.5">
                  <div className="orio-vn-name">
                    Lý do gần nhất:{" "}
                    <strong>{dutyHienTaiHomNay.reason || "---"}</strong> • Cập
                    nhật bởi <strong>{dutyHienTaiHomNay.updatedBy}</strong> lúc{" "}
                    <span className="font-mono">
                      {dinhDangGioMoc(dutyHienTaiHomNay.updatedAt)}
                    </span>
                  </div>
                  {dutyHienTaiHomNay.mode === "EMERGENCY_LOCKED" && (
                    <div className="text-rose-800 font-bold">
                      Số lượt bàn giao đột xuất hôm nay:{" "}
                      <strong>{dutyHienTaiHomNay.emergencyCount}</strong> • Đang
                      chuyển{" "}
                      <strong>{dutyHienTaiHomNay.blockedUserIds.length}</strong>{" "}
                      tài khoản xuyên ca cũ sang Read-Only đến 06:30 sáng hôm
                      sau.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
              <div className="lg:col-span-6 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dangXuLyXuyenCa || !dutyHienTaiHomNay}
                  onClick={() => {
                    void handleAdminDieuPhoiXuyenCa("RESTORE_DEFAULT");
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
                  title="Xóa trạng thái bàn giao đột xuất & phục hồi quyền thao tác cho toàn bộ danh sách xuyên ca mặc định"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Phục Hồi Quyền Xuyên Ca Mặc Định</span>
                </button>

                <button
                  type="button"
                  disabled={
                    dangXuLyXuyenCa ||
                    !laNgayTrucXuyenCaHomNay ||
                    dutyHienTaiHomNay?.mode === "OPEN_ALL"
                  }
                  onClick={() => {
                    void handleAdminDieuPhoiXuyenCa("OPEN_ALL");
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 disabled:opacity-45 text-sky-950 border border-sky-300 text-xs font-black uppercase flex items-center gap-1.5"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Tạm Mở Toàn Khoa Hôm Nay</span>
                </button>
              </div>

              <div className="lg:col-span-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  value={targetUserIdChiDinh}
                  disabled={dangXuLyXuyenCa || !laNgayTrucXuyenCaHomNay}
                  onChange={(e) => {
                    setTargetUserIdChiDinh(e.target.value);
                  }}
                  className="flex-1 px-3 py-2.5 rounded-xl border-2 border-teal-300 bg-white text-xs font-black text-slate-900 disabled:opacity-50"
                >
                  <option value="">
                    -- Chọn NV chỉ định trực xuyên ca duy nhất --
                  </option>
                  {danhSachUserThuong.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.id})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={
                    dangXuLyXuyenCa ||
                    !laNgayTrucXuyenCaHomNay ||
                    !targetUserIdChiDinh
                  }
                  onClick={() => {
                    void handleAdminDieuPhoiXuyenCa("ASSIGN_SOLE_USER");
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm shrink-0"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Chỉ Định Trực Duy Nhất</span>
                </button>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleLuuCauHinhHeThong}
            className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-black uppercase text-slate-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-violet-600" /> Cấu Hình Lịch
                  Xuyên Ca, 2FA, Hạn Chót 4 Ca &amp; 3 ID Google Drive
                </h3>
                {daSuaDraftSys && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black uppercase animate-pulse">
                    Có thay đổi chưa lưu
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {daSuaDraftSys && (
                  <button
                    type="button"
                    disabled={dangLuuSys}
                    onClick={() => {
                      setDraftSys(systemConfig);
                      setDaSuaDraftSys(false);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Hoàn tác
                  </button>
                )}
                <button
                  type="submit"
                  disabled={dangLuuSys}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <Save className="w-4 h-4" />
                  {dangLuuSys ? "Đang lưu..." : "Lưu Cấu Hình"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {(["1", "2", "3", "4"] as const).map((ca) => (
                <div key={ca}>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Hạn chót Ca {ca}
                  </label>
                  <input
                    type="time"
                    value={draftSys.deadlines[ca]}
                    onChange={(e) => {
                      const val = e.target.value;
                      capNhatDraftSys((prev) => ({
                        ...prev,
                        deadlines: { ...prev.deadlines, [ca]: val },
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black"
                  />
                </div>
              ))}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Nhắc trước (phút)
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={draftSys.warningBeforeMinutes}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 15;
                    capNhatDraftSys((prev) => ({
                      ...prev,
                      warningBeforeMinutes: val,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black text-center"
                />
              </div>
            </div>

            {/* V4.3: KHUNG QUY ĐỊNH NGÀY TRỰC XUYÊN CA (TÁCH KHÓA RIÊNG ORIO_BB_CONTINUOUS_DATES_V1) */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-50/90 via-cyan-50/50 to-white border-2 border-teal-300 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-teal-700 shrink-0" />
                  <div>
                    <div className="text-xs sm:text-sm font-black uppercase text-teal-950">
                      Quy Định Ngày Trực Xuyên Ca (Miễn Chốt Ca 1–3 &amp;
                      Read-Only 10:30 ➔ 06:30)
                    </div>
                    <p className="text-[11px] font-semibold text-teal-800">
                      Vào các ngày này, người trực làm thẳng đến Ca 4 hôm sau và
                      có nút Bàn giao đột xuất trên Ca 1–4. Trong khung 10:30 ➔
                      06:30, mọi tài khoản ngoài diện trực xuyên ca vẫn đăng
                      nhập được ở chế độ Read-Only (PC &amp; ĐT) để xem kho và
                      sẵn sàng Quét QR nhận bàn giao đột xuất.
                    </p>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-teal-200 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSys.continuousWeekendsEnabled !== false}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    capNhatDraftSys((prev) => ({
                      ...prev,
                      continuousWeekendsEnabled: checked,
                    }));
                  }}
                  className="w-4 h-4 mt-0.5 accent-teal-600 shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="font-black text-teal-950">
                    Mặc định Thứ 7 &amp; Chủ Nhật hằng tuần là Ngày trực xuyên
                    ca
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600">
                    Tự động nhận diện theo lịch y khoa GMT+7 (07:00 Thứ 7 ➔
                    07:00 Chủ Nhật và 07:00 Chủ Nhật ➔ 07:00 Thứ Hai).
                  </div>
                </div>
              </label>

              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase text-teal-900">
                  Các ngày trực xuyên ca bổ sung (Lễ, Tết, nghỉ bù — lưu khóa
                  riêng, tối đa 40 ngày, tự dọn quá khứ &gt;30 ngày):
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="date"
                    value={ngayXuyenCaMoi}
                    onChange={(e) => {
                      setNgayXuyenCaMoi(e.target.value);
                    }}
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-teal-300 bg-white text-xs font-black text-slate-900"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    value={ghiChuNgayXuyenCa}
                    onChange={(e) => {
                      setGhiChuNgayXuyenCa(e.target.value);
                    }}
                    placeholder="Ghi chú (VD: Lễ 30/4, Giỗ Tổ, Tết...)"
                    className="sm:col-span-5 px-3 py-2 rounded-xl border border-teal-300 bg-white text-xs font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleThemNgayXuyenCa}
                    className="sm:col-span-3 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase flex items-center justify-center gap-1 shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Thêm Ngày
                  </button>
                </div>

                {dsNgayXuyenCaBoSungDraft.length === 0 ? (
                  <div className="p-2.5 rounded-xl bg-white/80 border border-dashed border-teal-200 text-[11px] font-semibold text-slate-500 text-center">
                    Chưa có ngày trực xuyên ca bổ sung nào (đang áp dụng mặc
                    định Thứ 7 &amp; Chủ Nhật).
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {dsNgayXuyenCaBoSungDraft.map((item) => (
                      <div
                        key={item.date}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-teal-300 text-xs font-black text-teal-950 shadow-xs"
                      >
                        <Calendar className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="font-mono">
                          {dinhDangNgayVN(item.date)}
                        </span>
                        {item.note && (
                          <span className="text-[11px] font-bold text-slate-600">
                            • {item.note}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            handleXoaNgayXuyenCa(item.date);
                          }}
                          className="p-0.5 rounded-lg text-rose-500 hover:bg-rose-50"
                          title={`Xóa ngày ${dinhDangNgayVN(item.date)}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <label
                className={`flex items-start gap-2.5 p-3.5 rounded-2xl border-2 text-xs cursor-pointer transition ${
                  draftSys.enforceLogin2FA
                    ? "bg-emerald-50/80 border-emerald-400 text-emerald-950"
                    : "bg-amber-50 border-amber-400 text-amber-950"
                }`}
              >
                <input
                  type="checkbox"
                  checked={draftSys.enforceLogin2FA}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    capNhatDraftSys((prev) => ({
                      ...prev,
                      enforceLogin2FA: checked,
                    }));
                  }}
                  className="w-4 h-4 mt-0.5 accent-emerald-600 shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="font-black uppercase flex items-center gap-1.5 flex-wrap">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Bắt buộc Xác Thực 2 Lớp (2FA) Khi Đăng Nhập</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                        draftSys.enforceLogin2FA
                          ? "bg-emerald-600 text-white"
                          : "bg-rose-600 text-white"
                      }`}
                    >
                      {draftSys.enforceLogin2FA ? "ĐANG BẬT" : "ĐANG TẮT"}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold opacity-90 leading-relaxed">
                    Mặc định BẬT (Admin luôn miễn). Nhân viên đăng nhập PC/ĐT
                    cần xác nhận FaceID trên máy chính chủ (hoặc dùng OTP Admin
                    6 số / Mật mã cấp 2 ca đêm 17:00–07:00). Chỉ tắt tạm toàn
                    khoa khi sự cố khẩn cấp!
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-indigo-50/70 border-2 border-indigo-200 text-xs text-indigo-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSys.enforceDeviceLock}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    capNhatDraftSys((prev) => ({
                      ...prev,
                      enforceDeviceLock: checked,
                    }));
                  }}
                  className="w-4 h-4 mt-0.5 accent-indigo-600 shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="font-black uppercase">
                    Khóa Thiết Bị Chính Chủ 1–1 (WebAuthn / DeviceID)
                  </div>
                  <p className="text-[11px] font-semibold opacity-90 leading-relaxed">
                    Bắt buộc đúng điện thoại đã được Admin phê duyệt khi phê
                    duyệt đăng nhập 2FA và khi quét chéo bàn giao ca 2 điện
                    thoại.
                  </p>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  ID Google Docs Mẫu Biên Bản (BM.04.XN.QTQL.49)
                </label>
                <input
                  type="text"
                  value={draftSys.docTemplateId}
                  onChange={(e) => {
                    const val = e.target.value;
                    capNhatDraftSys((prev) => ({
                      ...prev,
                      docTemplateId: val,
                    }));
                  }}
                  onBlur={() => {
                    const cleaned = trichXuatIdGoogleDrive(
                      draftSys.docTemplateId
                    );
                    if (cleaned !== draftSys.docTemplateId) {
                      capNhatDraftSys((prev) => ({
                        ...prev,
                        docTemplateId: cleaned,
                      }));
                    }
                  }}
                  placeholder="Dán ID hoặc nguyên URL /document/d/{ID}/edit (tự tách ID)"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                />
                <p className="mt-1 text-[10px] font-semibold text-slate-500">
                  Bắt buộc là tệp <strong>Google Docs gốc</strong> (không có
                  nhãn .DOCX) thuộc Gmail chạy Script hoặc đã chia sẻ quyền
                  Người chỉnh sửa.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  ID Thư Mục Drive Lưu PDF Xuất Ra
                </label>
                <input
                  type="text"
                  value={draftSys.pdfFolderId}
                  onChange={(e) => {
                    const val = e.target.value;
                    capNhatDraftSys((prev) => ({
                      ...prev,
                      pdfFolderId: val,
                    }));
                  }}
                  onBlur={() => {
                    const cleaned = trichXuatIdGoogleDrive(
                      draftSys.pdfFolderId
                    );
                    if (cleaned !== draftSys.pdfFolderId) {
                      capNhatDraftSys((prev) => ({
                        ...prev,
                        pdfFolderId: cleaned,
                      }));
                    }
                  }}
                  placeholder="Dán ID hoặc nguyên URL /drive/folders/{ID} (tự tách ID)"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  ID Thư Mục Drive Lưu Daily Snapshot 7:00 AM &amp; Lưu Trữ Vĩnh
                  Viễn 8 Tab
                </label>
                <input
                  type="text"
                  value={draftSys.snapshotFolderId}
                  onChange={(e) => {
                    const val = e.target.value;
                    capNhatDraftSys((prev) => ({
                      ...prev,
                      snapshotFolderId: val,
                    }));
                  }}
                  onBlur={() => {
                    const cleaned = trichXuatIdGoogleDrive(
                      draftSys.snapshotFolderId
                    );
                    if (cleaned !== draftSys.snapshotFolderId) {
                      capNhatDraftSys((prev) => ({
                        ...prev,
                        snapshotFolderId: cleaned,
                      }));
                    }
                  }}
                  placeholder="Dán ID hoặc nguyên URL thư mục Drive chứa bản chụp hằng ngày 7:00 AM..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <div className="text-[11px] font-semibold text-slate-500">
                {daSuaDraftSys
                  ? "⚠️ Bạn vừa chỉnh sửa cấu hình (đã khóa đồng bộ nền 18s để tránh mất dữ liệu) — bấm Lưu Cấu Hình để ghi lên máy chủ."
                  : "✓ Đang khớp 100% với cấu hình lưu trên máy chủ Google Apps Script."}
              </div>
              <div className="flex items-center gap-2">
                {daSuaDraftSys && (
                  <button
                    type="button"
                    disabled={dangLuuSys}
                    onClick={() => {
                      setDraftSys(systemConfig);
                      setDaSuaDraftSys(false);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Hoàn tác
                  </button>
                )}
                <button
                  type="submit"
                  disabled={dangLuuSys}
                  className={`px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-md transition disabled:opacity-50 ${
                    daSuaDraftSys
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : "bg-indigo-600 hover:bg-indigo-500"
                  }`}
                >
                  <Save className="w-4 h-4" />
                  {dangLuuSys ? "Đang lưu lên máy chủ..." : "Lưu Cấu Hình"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== TAB 4: TRUNG TÂM SỨC KHỎE CSDL 5 NĂM, DỰ PHÒNG & DỌN NHẸ SHEET ==================== */}
      {tabCon === "JSON_SANDBOX" && (
        <TrungTamSaoLuuDuLieu
          onMoCaiDatDrive={() => {
            setTabCon("PHIEN_VA_CAU_HINH");
          }}
        />
      )}

      {/* ==================== TAB 5: NHẬT KÝ KIỂM TOÁN AUDIT_LOGS ==================== */}
      {tabCon === "AUDIT_LOGS" && (
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <div>
                <h3 className="text-sm font-black uppercase text-slate-900">
                  Nhật Ký Kiểm Toán Bất Biến — AUDIT_LOGS ({auditLoc.length})
                </h3>
                {tongDongAuditSheet !== null && (
                  <p className="text-[11px] font-semibold text-slate-500">
                    Đang hiển thị 350 dòng gần nhất trong tổng số{" "}
                    <strong
                      className={
                        tongDongAuditSheet >= 10000
                          ? "text-rose-700"
                          : "text-slate-800"
                      }
                    >
                      {tongDongAuditSheet.toLocaleString("vi-VN")}
                    </strong>{" "}
                    dòng trên Google Sheet
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={tuKhoaAudit}
                onChange={(e) => {
                  setTuKhoaAudit(e.target.value);
                }}
                placeholder="Lọc theo hành động, nhân viên, mã túi..."
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold w-56 sm:w-72"
              />
              <button
                type="button"
                onClick={() => {
                  void taiAuditLogs();
                }}
                className="p-2 rounded-xl bg-sky-50 text-sky-800 border border-sky-200"
              >
                <RefreshCw
                  className={`w-4 h-4 ${dangTaiAudit ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {auditLoc.map((log, idx) => {
              const laAdminBoQuaCa = log.action === "ADMIN_SKIP_SHIFT";
              const laCanhBaoDo =
                !laAdminBoQuaCa &&
                ((log.action.includes("LOCKED") &&
                  log.action !== "SHIFT_DUTY_OWNER_LOCKED") ||
                  log.action.includes("WRONG_DEVICE") ||
                  log.action.includes("REJECTED") ||
                  log.action.includes("BLOCKED") ||
                  log.action.includes("PRUNE") ||
                  log.action.includes("EMERGENCY") ||
                  log.action.includes("UNLOCK_FAILED") ||
                  log.action.includes("OVERRIDE_FROZEN") ||
                  log.action.includes("2FA_OTP_FAILED") ||
                  log.action.includes("2FA_SECOND_PW_FAILED") ||
                  log.action.includes("AUTO_LOGOUT_10M"));
              const laLuuYChuyenTiep =
                !laAdminBoQuaCa &&
                !laCanhBaoDo &&
                (log.action.includes("ADMIN_RESET_SHIFT") ||
                  log.action.includes("SELF_CONTINUOUS") ||
                  log.action.includes("SELF_CONTINUE") ||
                  log.action.includes("CONTINUOUS_DUTY") ||
                  log.action.includes("SHIFT_DUTY_OWNER") ||
                  log.action.includes("SHIFT_OWNER") ||
                  log.action.includes("PRINT_BM02") ||
                  log.action.includes("AMENDED") ||
                  log.action.includes("ISSUE_LOGIN_OTP") ||
                  log.action.includes("GRANT_2FA_BYPASS") ||
                  log.action.includes("BY_ADMIN_OTP") ||
                  log.action.includes("BY_SECOND_PASSWORD") ||
                  log.action.includes("RESET_SECOND_PASSWORD") ||
                  log.action.includes("CLAIM_SESSION") ||
                  log.action.includes("LOCK_MONTHLY_REPORT") ||
                  log.action.includes("SNAPSHOT"));

              return (
                <div
                  key={`${log.timestamp}_${idx}`}
                  className={`p-3 rounded-2xl border text-xs space-y-1 ${
                    laAdminBoQuaCa
                      ? "bg-fuchsia-50/85 border-fuchsia-300"
                      : laCanhBaoDo
                      ? "bg-rose-50/80 border-rose-300"
                      : laLuuYChuyenTiep
                      ? "bg-amber-50/70 border-amber-300"
                      : "bg-slate-50/70 border-slate-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {laAdminBoQuaCa && (
                        <FastForward className="w-3.5 h-3.5 text-fuchsia-700" />
                      )}
                      {laCanhBaoDo && (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-black ${
                          laAdminBoQuaCa
                            ? "bg-fuchsia-700 text-white"
                            : laCanhBaoDo
                            ? "bg-rose-600 text-white"
                            : laLuuYChuyenTiep
                            ? "bg-amber-500 text-slate-950"
                            : "bg-sky-100 text-sky-900"
                        }`}
                      >
                        {log.action}
                      </span>
                      <strong className="text-slate-900 orio-vn-name">
                        {log.actorName}
                      </strong>
                      <span className="text-slate-500 font-mono text-[11px]">
                        ➔ {log.targetId}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {log.timestamp.replace("T", " ").slice(0, 19)}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 break-all">
                    {log.detailsJson}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default QuanTriHeThong;
