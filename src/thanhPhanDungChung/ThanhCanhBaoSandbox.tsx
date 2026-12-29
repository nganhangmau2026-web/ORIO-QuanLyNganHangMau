/**
 * ============================================================================
 *  THANH CẢNH BÁO SANDBOX, HẠN CHÓT CA & MÀN HÌNH KHÓA CỨNG 2B (V4.2.3)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Cập nhật V4.2.3 (100% Trong App + PIN 4 số ngay trên Camera Khóa 2B):
 *    1. Gắn trực tiếp nút "Nhập mã PIN 4 số" (nhapMaDuPhong) vào Camera trên
 *       Màn Hình Khóa Cứng 2B, gọi napMaPinBanGiaoNoiBo() giúp Người nhận /
 *       Người giao trên điện thoại vẫn chốt mở khóa được khi Camera bị chói
 *    2. Chủ phiên bị khóa 2B trên PC có nút khởi tạo ngay phiên bàn giao 2
 *       điện thoại (init_two_phone) để mở QR + PIN giải phóng khóa
 *    3. Khung mở khóa khẩn cấp của Admin gọi thẳng adminUnlockSession
 *       (emergencyBypass: true trên GAS — vượt mọi điểm nghẽn LockService)
 *  - Bảo toàn: Dải cảnh báo Sandbox Chỉ Đọc, dải đếm ngược hạn chót 4 ca,
 *    dải thông báo ân hạn Admin & khóa đăng xuất 2B đối với chủ phiên
 * ============================================================================
 */

import { Suspense, lazy, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Eye,
  EyeOff,
  FolderArchive,
  KeyRound,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  Repeat2,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import type {
  MapQuyenGiaHanCa,
  MucChecklistBanGiao,
  PhienLamViec,
  SoCaTruc,
  TrangThaiBanGiao2DienThoai,
  TuiMau,
} from "../cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import { useDongHoUngDung } from "../dichVu/DongHoContext";
import {
  dinhDangDemNguoc,
  dinhDangNgayVN,
  goiApiGas,
} from "../dichVu/KetNoiApi";
import { chuanHoaLoaiChePham } from "../dichVu/NghiepVuAnToanMau";

const MayQuetMaVach = lazy(() => import("./MayQuetMaVach"));

function taoChecklistKhoa2BTuKhoMau(khoMau: TuiMau[]): MucChecklistBanGiao[] {
  const tonHienTai = khoMau.filter(
    (t) => t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả"
  );

  const nhomDem = new Map<string, { cp: string; bg: string; count: number }>();
  for (const t of tonHienTai) {
    const cp = chuanHoaLoaiChePham(t.loaiChePham);
    const bg = (t.nhomMau || "KHÁC").trim().toUpperCase();
    const key = `${cp}__${bg}`;
    const prev = nhomDem.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      nhomDem.set(key, { cp, bg, count: 1 });
    }
  }

  const items: MucChecklistBanGiao[] = [];
  const sortedEntries = Array.from(nhomDem.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  if (sortedEntries.length === 0) {
    items.push({
      id: "CHK_TON_EMPTY",
      nhom: "TON_KHO",
      tieuDe: "Tủ máu hiện tại: 0 túi tồn kho",
      chiTiet: "Xác nhận tủ bảo quản máu trống tại thời điểm bàn giao",
      soLuongHeThong: 0,
    });
  } else {
    sortedEntries.forEach(([key, info]) => {
      items.push({
        id: `CHK_TON_${key.replace(/[^A-Z0-9_]/g, "")}`,
        nhom: "TON_KHO",
        tieuDe: `${info.cp} — Nhóm ${info.bg}`,
        chiTiet: `Kiểm đếm thực tế trong tủ bảo quản: ${info.count} túi`,
        soLuongHeThong: info.count,
      });
    });
  }

  items.push(
    {
      id: "CHK_PHIEU_2B",
      nhom: "PHIEU",
      tieuDe: "Phiếu lãnh máu, biên bản & sổ theo dõi ca trực",
      chiTiet:
        "Đối chiếu đủ phiếu phát máu, hoàn trả, cho mượn/đổi trả trong ca",
      soLuongHeThong: 1,
    },
    {
      id: "CHK_VATTU_2B",
      nhom: "VAT_TU",
      tieuDe: "Nhiệt độ tủ bảo quản (2–6°C / -25°C) & vật tư bàn giao",
      chiTiet: "Xác nhận tủ máu hoạt động ổn định, dây chuyền lạnh an toàn",
      soLuongHeThong: 1,
    }
  );

  return items;
}

/* ==================== 1. THANH CẢNH BÁO SANDBOX & HẠN CHÓT CA ==================== */

export function ThanhCanhBaoSandboxVaHanChot() {
  const {
    isAdmin,
    sandboxArchive,
    isSandboxMode,
    rutJsonSandbox,
    isMobileUserRestricted,
    khoDangDongBangBanGiao,
    handoverState,
    chuyenTab,
  } = useBoNhoUngDung();

  const { trangThaiHanChot } = useDongHoUngDung();

  const hienCanhBaoHanChot = Boolean(
    !isAdmin &&
      !isSandboxMode &&
      !isMobileUserRestricted &&
      trangThaiHanChot.dangCanhBao
  );

  const hienGiaHanAdmin = Boolean(
    !isAdmin &&
      !isSandboxMode &&
      !isMobileUserRestricted &&
      trangThaiHanChot.dangDuocGiaHan
  );

  const hienDongBangKho = Boolean(
    !isSandboxMode && khoDangDongBangBanGiao && handoverState
  );

  if (
    !isSandboxMode &&
    !hienCanhBaoHanChot &&
    !hienGiaHanAdmin &&
    !hienDongBangKho
  ) {
    return null;
  }

  return (
    <div className="no-print space-y-0">
      {isSandboxMode && sandboxArchive && (
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-slate-950 px-3 sm:px-5 py-2 shadow-md border-b border-amber-300">
          <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2 min-w-0">
              <FolderArchive className="w-4 h-4 shrink-0" />
              <span className="truncate">
                <strong>CHẾ ĐỘ SANDBOX CHỈ ĐỌC:</strong> Đang xem file lưu trữ{" "}
                <strong className="underline">{sandboxArchive.fileName}</strong>{" "}
                ({sandboxArchive.totalRecords} túi máu) — Mọi thao tác ghi đều
                tạm khóa để bảo vệ Google Sheet sống!
              </span>
            </div>
            <button
              type="button"
              onClick={rutJsonSandbox}
              className="px-3.5 py-1 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-300 text-[11px] font-black uppercase shrink-0"
            >
              ⏏ Rút File JSON
            </button>
          </div>
        </div>
      )}

      {hienDongBangKho && handoverState && (
        <div className="bg-gradient-to-r from-indigo-700 via-violet-700 to-indigo-800 text-white px-3 sm:px-5 py-2 shadow-md border-b border-indigo-400/50">
          <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="orio-vn-name">
                🧊 <strong>KHO MÁU ĐANG TẠM ĐÓNG BĂNG BÀN GIAO</strong> Ca{" "}
                {handoverState.shift} ({handoverState.senderName} ➔{" "}
                {handoverState.verifierName || "đang chờ người nhận"} •{" "}
                {handoverState.progressPct}%).
              </span>
            </div>
            {!isMobileUserRestricted && (
              <button
                type="button"
                onClick={() => {
                  chuyenTab("BAN_GIAO_CA");
                }}
                className="px-3 py-1 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 text-[11px] font-black uppercase shrink-0"
              >
                Mở Màn Hình Bàn Giao
              </button>
            )}
          </div>
        </div>
      )}

      {hienGiaHanAdmin && (
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-3 sm:px-5 py-2 shadow-sm border-b border-emerald-300/50">
          <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
              <span>
                ✅ <strong>Đang trong thời gian ân hạn của Admin</strong> cho Ca{" "}
                {trangThaiHanChot.caHienTai} (
                {dinhDangNgayVN(trangThaiHanChot.ngayTruc || "")}). Vui lòng
                hoàn tất bàn giao ca sớm nhất!
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                chuyenTab("BAN_GIAO_CA");
              }}
              className="px-3 py-1 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-[11px] font-black uppercase shrink-0"
            >
              Chốt Bàn Giao Ngay
            </button>
          </div>
        </div>
      )}

      {hienCanhBaoHanChot && (
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white px-3 sm:px-5 py-2 shadow-md border-b border-amber-200/60">
          <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-100 animate-pulse shrink-0" />
              <span>
                ⏳ Sắp đến hạn chót bàn giao{" "}
                <strong>
                  Ca {trangThaiHanChot.caHienTai} ({trangThaiHanChot.gioHanChot}
                  )
                </strong>{" "}
                — Còn lại:{" "}
                <strong className="px-2 py-0.5 rounded bg-black/25 font-mono text-amber-200">
                  {dinhDangDemNguoc(trangThaiHanChot.conLaiGiay)}
                </strong>
                . Quá giờ sẽ tự khóa cứng 2B!
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                chuyenTab("BAN_GIAO_CA");
              }}
              className="px-3.5 py-1 rounded-xl bg-white hover:bg-amber-50 text-rose-700 text-[11px] font-black uppercase shadow-sm shrink-0"
            >
              Bàn Giao Ca Ngay →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 2. MÀN HÌNH KHÓA CỨNG TOÀN ỨNG DỤNG (2B) ==================== */

export function ManHinhKhoaCungToanApp() {
  const {
    apiUrl,
    auth,
    khoMau,
    activeSession,
    setActiveSession,
    setHandoverState,
    setShiftOverrides,
    laChuPhienBiKhoa2B,
    isMobileUserRestricted,
    ngayLamViec,
    caHienTai,
    napYeuCauQrNoiBo,
    napMaPinBanGiaoNoiBo,
    chuyenTab,
    goiApiCoToken,
    dongBoTuCloud,
    thongBao,
    dangXuatHeThong,
  } = useBoNhoUngDung();

  const { trangThaiHanChot, lyDoKhoaCung } = useDongHoUngDung();

  const [moQuetQrKhoa2B, setMoQuetQrKhoa2B] = useState<boolean>(false);
  const [dangMoQrChuPhien, setDangMoQrChuPhien] = useState<boolean>(false);
  const [dangLamMoi, setDangLamMoi] = useState<boolean>(false);

  const [adminId, setAdminId] = useState<string>("");
  const [adminPassword, setAdminPassword] = useState<string>("");
  const [hienAdminPw, setHienAdminPw] = useState<boolean>(false);
  const [lyDoMoKhoa, setLyDoMoKhoa] = useState<string>("");
  const [dangMoKhoaAdmin, setDangMoKhoaAdmin] = useState<boolean>(false);
  const [loiMoKhoaAdmin, setLoiMoKhoaAdmin] = useState<string>("");

  const ngayKhoa =
    activeSession?.date || trangThaiHanChot.ngayTruc || ngayLamViec;
  const caKhoa: SoCaTruc = (activeSession?.shift ||
    trangThaiHanChot.caHienTai ||
    caHienTai) as SoCaTruc;

  const handleQuetQrTuManHinhKhoa = (rawCode: string): void => {
    setMoQuetQrKhoa2B(false);
    const kq = napYeuCauQrNoiBo(rawCode);
    if (kq.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(kq.message, "success");
    } else {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(kq.message, "error");
    }
  };

  const handleNhapPinTuManHinhKhoa = (rawPin: string): void => {
    setMoQuetQrKhoa2B(false);
    const kq = napMaPinBanGiaoNoiBo(rawPin);
    if (kq.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(kq.message, "success");
    } else {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(kq.message, "error");
    }
  };

  const handleKhoiTaoQrMoKhoa2B = async (): Promise<void> => {
    if (dangMoQrChuPhien) return;
    setDangMoQrChuPhien(true);
    const checklistItems = taoChecklistKhoa2BTuKhoMau(khoMau);
    const res = await goiApiCoToken("shiftOp", {
      op: "init_two_phone",
      ngayBC: ngayKhoa,
      caTruc: caKhoa,
      checklistItems,
      snapshotBM02: {},
    });
    setDangMoQrChuPhien(false);

    if (res.ok && res.body.handoverState) {
      phatAmThanhYKhoa("THANH_CONG");
      setHandoverState(res.body.handoverState as TrangThaiBanGiao2DienThoai);
      chuyenTab("BAN_GIAO_CA");
      thongBao(
        `Đã tạo mã QR & PIN bàn giao Ca ${caKhoa} (${dinhDangNgayVN(
          ngayKhoa
        )}). Mời đồng nghiệp nhận ca dùng App ORIO quét QR hoặc nhập PIN 4 số!`,
        "success"
      );
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(
          res.body.message ||
            "Không thể khởi tạo phiên bàn giao mở khóa. Vui lòng bấm Làm mới hoặc nhờ Admin mở khóa!"
        ),
        "error"
      );
    }
  };

  const handleAdminMoKhoa = async (
    mode: "EXTEND" | "RELEASE"
  ): Promise<void> => {
    setLoiMoKhoaAdmin("");
    if (!adminId.trim() || !adminPassword.trim()) {
      setLoiMoKhoaAdmin(
        "Vui lòng nhập đầy đủ Tài khoản Admin và Mật khẩu Admin."
      );
      return;
    }

    setDangMoKhoaAdmin(true);
    const res = await goiApiGas(apiUrl, "adminUnlockSession", {
      adminId: adminId.trim(),
      adminPassword: adminPassword.trim(),
      mode,
      extendMinutes: 30,
      reason:
        lyDoMoKhoa.trim() ||
        (mode === "EXTEND"
          ? "Admin mở khóa 2B & gia hạn 30 phút trực tiếp tại máy trạm"
          : "Admin giải phóng phiên khóa 2B trực tiếp tại máy trạm"),
      date: ngayKhoa,
      shift: caKhoa,
    });
    setDangMoKhoaAdmin(false);

    if (!res.net || res.body.status !== "success") {
      phatAmThanhYKhoa("NGUY_HIEM");
      setLoiMoKhoaAdmin(
        String(
          res.body.message ||
            "Xác thực Admin thất bại! Kiểm tra lại ID hoặc mật khẩu Admin."
        )
      );
      return;
    }

    setAdminPassword("");
    setLyDoMoKhoa("");
    setActiveSession((res.body.activeSession as PhienLamViec | null) || null);
    setHandoverState(null);
    if (
      res.body.shiftOverrides &&
      typeof res.body.shiftOverrides === "object"
    ) {
      setShiftOverrides(res.body.shiftOverrides as MapQuyenGiaHanCa);
    }

    phatAmThanhYKhoa("THANH_CONG");
    thongBao(
      String(res.body.message || "Admin đã mở khóa phiên thành công!"),
      "success"
    );
    void dongBoTuCloud(true);
  };

  const handleLamMoiTrangThai = async (): Promise<void> => {
    setDangLamMoi(true);
    await dongBoTuCloud(true);
    setDangLamMoi(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-950 via-slate-950 to-indigo-950 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-[32px] p-6 sm:p-8 shadow-2xl border-2 border-rose-400 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-600 to-red-700 text-white flex items-center justify-center mx-auto shadow-lg">
            <ShieldAlert className="w-9 h-9" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black uppercase tracking-wider">
            Khóa Cứng Toàn Hệ Thống (Cơ Chế 2B)
          </span>
          <h2 className="text-lg sm:text-xl font-black uppercase text-slate-900">
            Chưa Hoàn Thành Giao Nhận Ca {caKhoa}
          </h2>
          <p className="text-xs font-bold text-rose-700 leading-relaxed">
            {lyDoKhoaCung}
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1 text-slate-800">
          <div className="orio-vn-name">
            • Phiên đang bị khóa:{" "}
            <strong>
              {activeSession?.mainUser || auth?.user.name || "Nhân viên trực"}
            </strong>{" "}
            — Ngày <strong>{dinhDangNgayVN(ngayKhoa)}</strong> (Ca {caKhoa})
          </div>
          <div className="orio-vn-name">
            • Tài khoản đang mở máy: <strong>{auth?.user.name || "---"}</strong>{" "}
            (
            {laChuPhienBiKhoa2B ? "Chủ phiên bị khóa đăng xuất" : "Đồng nghiệp"}
            )
          </div>
        </div>

        {/* HÀNH ĐỘNG CHÍNH ĐỂ TỰ GỠ KHÓA QUA BÀN GIAO 2 ĐIỆN THOẠI TRONG APP */}
        <div className="space-y-2.5">
          {laChuPhienBiKhoa2B && !isMobileUserRestricted && (
            <button
              type="button"
              disabled={dangMoQrChuPhien}
              onClick={() => {
                void handleKhoiTaoQrMoKhoa2B();
              }}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 disabled:opacity-50 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition"
            >
              <Repeat2 className="w-5 h-5 shrink-0" />
              <span>
                {dangMoQrChuPhien
                  ? "Đang tạo QR & PIN bàn giao..."
                  : "Mở QR & PIN Bàn Giao Ca Ngay (Tự Gỡ Khóa 2B)"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMoQuetQrKhoa2B(true);
            }}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2 transition"
          >
            <QrCode className="w-5 h-5 shrink-0" />
            <span>Quét QR / Nhập PIN 4 Số Bàn Giao (Trong App)</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={dangLamMoi}
              onClick={() => {
                void handleLamMoiTrangThai();
              }}
              className="py-2.5 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-black flex items-center justify-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${dangLamMoi ? "animate-spin" : ""}`}
              />
              <span>Làm mới trạng thái</span>
            </button>

            {laChuPhienBiKhoa2B ? (
              <div className="py-2.5 px-3 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-black flex items-center justify-center gap-1.5 cursor-not-allowed">
                <Lock className="w-3.5 h-3.5" />
                <span>Đã khóa đăng xuất</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void dangXuatHeThong();
                }}
                className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 border border-slate-200 text-xs font-black flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            )}
          </div>
        </div>

        {/* KHUNG MỞ KHÓA KHẨN CẤP CỦA ADMIN (CHẠY QUA EMERGENCY BYPASS KHÔNG BAO GIỜ BUSY) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAdminMoKhoa("EXTEND");
          }}
          className="pt-4 border-t border-slate-200 space-y-3"
        >
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-900">
            <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Mở Khóa Khẩn Cấp Dành Cho Quản Trị Viên (Admin)</span>
          </div>

          {loiMoKhoaAdmin && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{loiMoKhoaAdmin}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={adminId}
              onChange={(e) => {
                setAdminId(e.target.value);
              }}
              placeholder="ID Admin (VD: thlong)"
              autoComplete="username"
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50 focus:bg-white focus:outline-none focus:border-amber-500"
            />
            <div className="relative">
              <input
                type={hienAdminPw ? "text" : "password"}
                value={adminPassword}
                onChange={(e) => {
                  setAdminPassword(e.target.value);
                }}
                placeholder="Mật khẩu Admin..."
                autoComplete="current-password"
                className="w-full px-3 py-2.5 pr-9 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50 focus:bg-white focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => {
                  setHienAdminPw((prev) => !prev);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
                title={hienAdminPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {hienAdminPw ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <input
            type="text"
            value={lyDoMoKhoa}
            onChange={(e) => {
              setLyDoMoKhoa(e.target.value);
            }}
            placeholder="Lý do mở khóa / gia hạn (tùy chọn)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="submit"
              disabled={dangMoKhoaAdmin}
              className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {dangMoKhoaAdmin ? "Đang mở..." : "Mở Khóa & Gia Hạn 30p"}
              </span>
            </button>

            <button
              type="button"
              disabled={dangMoKhoaAdmin}
              onClick={() => {
                void handleAdminMoKhoa("RELEASE");
              }}
              className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Unlock className="w-4 h-4 shrink-0" />
              <span>
                {dangMoKhoaAdmin ? "Đang giải phóng..." : "Giải Phóng Phiên"}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* CAMERA QUÉT QR + NHẬP PIN 4 SỐ NGAY TRÊN MÀN HÌNH KHÓA 2B (TẦNG z-[85]) */}
      {moQuetQrKhoa2B && (
        <Suspense fallback={null}>
          <MayQuetMaVach
            dangMo={moQuetQrKhoa2B}
            tieuDe="Quét QR Bàn Giao Mở Khóa 2B (Trong App)"
            moTa="Soi thẳng vào QR NGƯỜI NHẬN hoặc QR NGƯỜI GIAO trên màn hình PC — Hoặc bấm Nhập mã PIN 4 số nếu Camera bị chói."
            cheDoLienTuc={false}
            cheDoMacDinh="QR"
            tatAmMacDinh={true}
            nhapMaDuPhong={{
              nhanNut: "Nhập mã PIN 4 số",
              tieuDe: "Nhập Mã PIN 4 Số Bàn Giao Ca",
              moTa: "Nhập mã PIN 4 số đang hiển thị trên màn hình PC để xác thực FaceID/Vân tay và mở khóa phiên 2B.",
              doDai: 4,
              placeholder: "••••",
              chiSo: true,
              onXacNhanMa: (pin) => {
                handleNhapPinTuManHinhKhoa(pin);
              },
            }}
            onQuetThanhCong={(code) => {
              handleQuetQrTuManHinhKhoa(code);
            }}
            onDong={() => {
              setMoQuetQrKhoa2B(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default ThanhCanhBaoSandboxVaHanChot;
