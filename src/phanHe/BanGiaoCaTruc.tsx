/**
 * ============================================================================
 *  PHÂN HỆ 5: BÀN GIAO 4 CA & ĐIỀU PHỐI 2 ĐIỆN THOẠI (V4.3.3 — ORIO-ARCH V2)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.3 (Xuyên Ca 1 KTV Chỉ Cần Tích Chọn • Không Dùng Camera):
 *    1. Truyền boQuaQuetTuiPhan1={true} vào <DanhSachChecklist4Phan> trong
 *       chế độ "Tiếp Tục Làm Xuyên Ca" (1 KTV): bấm từng thẻ Phần 1 tích chọn
 *       trực tiếp, không mở hộp thoại quét túi / không dùng camera & loại bỏ
 *       triệt để tình trạng tự thoát Checklist trên PC
 *    2. Giữ nguyên bắt buộc quét/nhập mã 1 túi thật ở Phần 1 đối với luồng
 *       bàn giao 2 điện thoại (LopPhuBanGiaoDiDong) để kiểm chéo 2 KTV
 *  - Bảo toàn 100%: Toàn bộ V4.3.1 (Admin Bỏ Qua Ca bất kỳ kèm lý do ISO 15189,
 *    SHIFT_DUTY_OWNER T2–T6, Read-Only toàn tuần PC & ĐT, hàm thuần QuyTacCaTruc,
 *    ép sync RAM ĐT chống trễ 18s, Phương án B QR/PIN/OTP 6 số 30s & Khóa 2B)
 * ============================================================================
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FastForward,
  Fingerprint,
  KeyRound,
  Keyboard,
  Lock,
  LogOut,
  Moon,
  QrCode,
  RefreshCw,
  Repeat2,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Unlock,
  UserCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import { THONG_TIN_4_CA } from "../cauHinh/HangSoHeThong";
import type {
  MucChecklistBanGiao,
  PhienLamViec,
  QuyenGiaHanCa,
  SoCaTruc,
  ThongTinChuBanGiaoCa,
  TrangThaiBanGiao2DienThoai,
  TrangThaiTrucXuyenCaTrongNgay,
  TrangThaiXemTruocBM02,
} from "../cauHinh/KieuDuLieu";
import { moKhoaAmThanhYKhoa, phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import {
  chuanHoaChuoiVN,
  dinhDangDemNguoc,
  dinhDangNgayVN,
  layGioTinCay,
} from "../dichVu/KetNoiApi";
import {
  MOC_MO_KHOA_CHOT_CA,
  dinhDangChoMoChot,
  dinhDangGioPhutVN,
  kiemTraCungNguoiDung,
  kiemTraKhoaTuanTuCa,
  kiemTraMoKhoaGioChotCa,
  kiemTraNgayTrucXuyenCa,
} from "../dichVu/QuyTacCaTruc";
import { taoAnhQrNoiTuyenDataUrl } from "../dichVu/TaoMaQrNoiTuyen";
import {
  taoChecklistKiemDemTuMau,
  tinhSoLieuBM02TheoNgay,
} from "../dichVu/TinhToanBaoCao";
import { xacThucSinhTracHocWebAuthn } from "../dichVu/XacThucThietBi";
import { DanhSachChecklist4Phan } from "../thanhPhanDungChung/ChecklistBanGiao4Phan";
import { MayQuetMaVach } from "../thanhPhanDungChung/MayQuetMaVach";

const LY_DO_TU_CHOI_NHANH: readonly string[] = [
  "Lệch số lượng túi máu thực tế trong tủ lạnh so với phần mềm",
  "Thiếu / sai thông tin phiếu duyệt hoặc phiếu nhập kho trong ca",
  "Có túi máu hết hạn hoặc bất thường chưa được xử lý",
  "Vật tư tiêu hao / hóa chất định nhóm chưa khớp kiểm đếm",
];

const LY_DO_ADMIN_BO_QUA_NHANH: readonly string[] = [
  "Nâng cấp / bảo trì bản vá hệ thống, đã đối chiếu sổ giấy đầy đủ",
  "Sự cố kỹ thuật ca trước, Admin xác nhận đóng ca để chuyển tiếp",
  "Bỏ qua ca chuyển tiếp sau kiểm thử vận hành thực tế",
];

interface MucTieuChotCa {
  ngayBC: string;
  ca: SoCaTruc;
  laCa4DemQua: boolean;
  laDotXuat?: boolean;
}

interface MucTieuBoQuaCaAdmin {
  ngayBC: string;
  ca: SoCaTruc;
  laCa4DemQua: boolean;
}

// Đối xứng 100% từng bit với computeConfirmOtp6_() trong 03_Session_Shift.gs
async function tinhMaDong6So30s(
  qrToken: string,
  confirmSecret: string,
  slot30s: number
): Promise<string> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return "";
  try {
    const raw = `ORIO_OTP6|${qrToken}|${confirmSecret}|${slot30s}`;
    const encoded = new TextEncoder().encode(raw);
    const buf = await window.crypto.subtle.digest("SHA-256", encoded);
    const bytes = new Uint8Array(buf);
    const b0 = bytes[0] & 0x7f;
    const b1 = bytes[1] & 0xff;
    const b2 = bytes[2] & 0xff;
    const b3 = bytes[3] & 0xff;
    const num = ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
    return String(num % 1000000).padStart(6, "0");
  } catch {
    return "";
  }
}

function nenCheckedMapSangChiSo(
  items: MucChecklistBanGiao[],
  checkedMap: Record<string, boolean>
): number[] {
  const out: number[] = [];
  for (let i = 0; i < items.length; i++) {
    if (checkedMap[items[i].id]) out.push(i);
  }
  return out;
}

function giaiNenChiSoSangCheckedMap(
  items: MucChecklistBanGiao[],
  checkedIdx?: number[]
): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  if (!Array.isArray(checkedIdx)) return map;
  for (const idx of checkedIdx) {
    if (idx >= 0 && idx < items.length && items[idx]?.id) {
      map[items[idx].id] = true;
    }
  }
  return map;
}

// Sinh ảnh QR 100% nội tuyến ngay trên trình duyệt (0 kết nối ra ngoài)
function HinhAnhQrNoiTuyen({
  duLieu,
  alt,
  kichThuocClass = "w-48 h-48",
}: {
  duLieu: string;
  alt: string;
  kichThuocClass?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    if (!duLieu) {
      setDataUrl("");
      return;
    }
    let cancelled = false;
    void taoAnhQrNoiTuyenDataUrl(duLieu, 260).then((url) => {
      if (!cancelled) setDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [duLieu]);

  if (!dataUrl) {
    return (
      <div
        className={`${kichThuocClass} mx-auto rounded-xl bg-slate-50 flex items-center justify-center text-[11px] font-bold text-slate-400`}
      >
        Đang tạo QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      className={`${kichThuocClass} object-contain mx-auto rounded-xl bg-white`}
    />
  );
}

/* ============================================================================
 *  1. MÀN HÌNH CHÍNH PHÂN HỆ BÀN GIAO 4 CA (TRÊN PC — V4.3.3)
 * ============================================================================ */

export function BanGiaoCaTruc() {
  const {
    auth,
    isAdmin,
    duocPhepXuyenCa,
    isSandboxMode,
    khoMau,
    usersPublic,
    outbox,
    soTuiTrongKhayLo,
    banGiaoCa,
    ngayLamViec,
    caHienTai,
    minuteNowMs,
    adminClockOffsetMs,
    systemConfig,
    shiftOverrides,
    dailyContinuousDuty,
    setDailyContinuousDuty,
    shiftDutyOwner,
    setShiftDutyOwner,
    laNgayTrucXuyenCaHomNay,
    lyDoNgayTrucXuyenCaHomNay,
    dangTrongKhungKhoaXuyenCa,
    laCa4DemQuaChuaChot,
    ngayCa4DemQua,
    isReadOnlyKhacChuPhien,
    lyDoReadOnlyHienTai,
    handoverState,
    setHandoverState,
    setActiveSession,
    setPendingBm02,
    setAuth,
    goiApiCoToken,
    dongBoTuCloud,
    thongBao,
    khoaCungDoHuyHoacQuaHan,
  } = useBoNhoUngDung();

  const effectiveMinuteNowMs =
    adminClockOffsetMs !== null
      ? minuteNowMs + adminClockOffsetMs
      : minuteNowMs;

  const [mucTieuChot, setMucTieuChot] = useState<MucTieuChotCa | null>(null);
  const [cheDoChot, setCheDoChot] = useState<"HAI_DIEN_THOAI" | "XUYEN_CA">(
    "HAI_DIEN_THOAI"
  );
  const [dangKhoiTao, setDangKhoiTao] = useState<boolean>(false);
  const [dangCapPhepKey, setDangCapPhepKey] = useState<string>("");
  const [dangCanThiepXuyenCa, setDangCanThiepXuyenCa] =
    useState<boolean>(false);
  const [dangGoChuCa, setDangGoChuCa] = useState<boolean>(false);

  // V4.3.1: Hộp thoại Admin Bỏ Qua Ca Bất Kỳ
  const [mucTieuBoQua, setMucTieuBoQua] = useState<MucTieuBoQuaCaAdmin | null>(
    null
  );
  const [lyDoBoQua, setLyDoBoQua] = useState<string>(
    LY_DO_ADMIN_BO_QUA_NHANH[0]
  );
  const [dangBoQuaCa, setDangBoQuaCa] = useState<boolean>(false);

  const [checkedXuyenCa, setCheckedXuyenCa] = useState<Record<string, boolean>>(
    {}
  );
  const [matKhauXuyenCa, setMatKhauXuyenCa] = useState<string>("");
  const [ghiChuXuyenCa, setGhiChuXuyenCa] = useState<string>("");

  const [nowMs, setNowMs] = useState<number>(() => layGioTinCay().getTime());
  const [dangHuyQuayLai, setDangHuyQuayLai] = useState<boolean>(false);
  const [dangKhoaThoat, setDangKhoaThoat] = useState<boolean>(false);

  const daBaoAmMoc50Ref = useRef<boolean>(false);
  const inFlightPcPollRef = useRef<boolean>(false);

  const dutyHienTaiHomNay =
    dailyContinuousDuty && dailyContinuousDuty.date === ngayLamViec
      ? dailyContinuousDuty
      : null;

  const checklistHienTai = useMemo<MucChecklistBanGiao[]>(
    () =>
      taoChecklistKiemDemTuMau(
        khoMau,
        laCa4DemQuaChuaChot ? ngayCa4DemQua : ngayLamViec,
        laCa4DemQuaChuaChot ? 4 : caHienTai,
        usersPublic,
        banGiaoCa
      ),
    [
      khoMau,
      laCa4DemQuaChuaChot,
      ngayCa4DemQua,
      ngayLamViec,
      caHienTai,
      usersPublic,
      banGiaoCa,
    ]
  );

  const ngayMucTieuModal = mucTieuChot?.ngayBC || ngayLamViec;
  const caMucTieuModal: SoCaTruc = mucTieuChot?.ca || caHienTai;
  const checklistChoCaChon = useMemo<MucChecklistBanGiao[]>(
    () =>
      taoChecklistKiemDemTuMau(
        khoMau,
        ngayMucTieuModal,
        caMucTieuModal,
        usersPublic,
        banGiaoCa
      ),
    [khoMau, ngayMucTieuModal, caMucTieuModal, usersPublic, banGiaoCa]
  );

  const laNguoiGiaoDangMoQrPc = useMemo(() => {
    if (!auth || !handoverState) return false;
    const dangHoatDong =
      handoverState.status === "WAITING_RECEIVER" ||
      handoverState.status === "RECEIVER_CHECKING" ||
      handoverState.status === "WAITING_SENDER_SCAN";
    if (!dangHoatDong) return false;
    return kiemTraCungNguoiDung(
      handoverState.senderId,
      handoverState.senderName,
      auth.user.id,
      auth.user.name
    );
  }, [auth, handoverState]);

  useEffect(() => {
    const dangMoQr2 = Boolean(
      laNguoiGiaoDangMoQrPc && handoverState?.senderQrUnlocked
    );
    if (dangMoQr2 && !daBaoAmMoc50Ref.current) {
      daBaoAmMoc50Ref.current = true;
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        "🔓 Đạt mốc 50%! QR & PIN NGƯỜI GIAO đã mở khóa trên PC — Mở App ORIO trên điện thoại bấm Quét QR Bàn Giao!",
        "success"
      );
    }
    if (!laNguoiGiaoDangMoQrPc) {
      daBaoAmMoc50Ref.current = false;
    }
  }, [laNguoiGiaoDangMoQrPc, handoverState?.senderQrUnlocked, thongBao]);

  // Zero-Sheet Polling đệ quy + dừng ngay khi AUTH / AUTH_HANDOVER_COMPLETED
  useEffect(() => {
    if (!laNguoiGiaoDangMoQrPc) return;

    let cancelled = false;
    let pollTimeoutId: number | null = null;

    const secTimer = window.setInterval(() => {
      setNowMs(layGioTinCay().getTime());
    }, 1000);

    const chayMotVongPoll = async (): Promise<void> => {
      if (cancelled || inFlightPcPollRef.current) return;
      inFlightPcPollRef.current = true;
      let tiepTucPoll = true;
      try {
        const res = await goiApiCoToken("shiftOp", { op: "status" });
        if (cancelled) return;
        const errCode = String(res.body.code || "");
        if (errCode === "AUTH" || errCode === "AUTH_HANDOVER_COMPLETED") {
          tiepTucPoll = false;
          return;
        }
        if (res.ok) {
          const remote =
            (res.body.handoverState as TrangThaiBanGiao2DienThoai | null) ||
            null;
          if (!remote) {
            setHandoverState(null);
            tiepTucPoll = false;
            return;
          }
          if (remote.status === "ACCEPTED") {
            tiepTucPoll = false;
            phatAmThanhYKhoa("THANH_CONG");
            setHandoverState(null);
            setActiveSession(null);
            thongBao(
              remote.isEmergencyHandover
                ? `⚡ Bàn giao đột xuất cho [${remote.verifierName}] thành công! [${remote.verifierName}] là người trực xuyên ca duy nhất đến 06:30 sáng hôm sau; toàn bộ nhân sự khác chuyển sang Read-Only.`
                : `✅ Bàn giao Ca ${remote.shift} cho [${remote.verifierName}] thành công! PC tự động đăng xuất để người nhận tiếp quản.`,
              "success"
            );
            setAuth(null);
            return;
          }
          if (remote.status === "REJECTED") {
            tiepTucPoll = false;
            phatAmThanhYKhoa("CANH_BAO");
            setHandoverState(null);
            thongBao(
              `⚠️ [${
                remote.verifierName || "Người nhận"
              }] TỪ CHỐI nhận bàn giao Ca ${remote.shift}. Lý do: "${
                remote.rejectReason
              }". Ca đã mở khóa lại để kiểm tra!`,
              "error"
            );
            await dongBoTuCloud(true);
            return;
          }
          if (remote.status === "EXPIRED") {
            tiepTucPoll = false;
            phatAmThanhYKhoa("CANH_BAO");
            setHandoverState(null);
            thongBao(
              `⏰ Phiên QR bàn giao Ca ${remote.shift} đã hết hạn. Vui lòng khởi tạo lại (lưu ý hạn chót chốt ca).`,
              "warning"
            );
            await dongBoTuCloud(true);
            return;
          }
          setHandoverState((prev) =>
            prev
              ? {
                  ...remote,
                  checklistItems:
                    remote.checklistItems && remote.checklistItems.length > 0
                      ? remote.checklistItems
                      : prev.checklistItems,
                  snapshotBM02:
                    remote.snapshotBM02 &&
                    Object.keys(remote.snapshotBM02).length > 0
                      ? remote.snapshotBM02
                      : prev.snapshotBM02,
                }
              : remote
          );
        }
      } finally {
        inFlightPcPollRef.current = false;
        if (!cancelled && tiepTucPoll) {
          pollTimeoutId = window.setTimeout(() => {
            void chayMotVongPoll();
          }, 2500);
        }
      }
    };

    pollTimeoutId = window.setTimeout(() => {
      void chayMotVongPoll();
    }, 2200);

    return () => {
      cancelled = true;
      window.clearInterval(secTimer);
      if (pollTimeoutId !== null) window.clearTimeout(pollTimeoutId);
    };
  }, [
    laNguoiGiaoDangMoQrPc,
    goiApiCoToken,
    setHandoverState,
    setActiveSession,
    setAuth,
    thongBao,
    dongBoTuCloud,
  ]);

  const kiemTraTienKiemSachKho = (): string => {
    const curUidLower = (auth?.user.id || "").trim().toLowerCase();
    const outboxCuaToi = outbox.filter(
      (x) =>
        !x.ownerUserId || x.ownerUserId.trim().toLowerCase() === curUidLower
    );
    if (outboxCuaToi.length > 0) {
      return `⚠️ Đang còn ${outboxCuaToi.length} giao dịch chờ đồng bộ trong Hàng đợi Outbox! Hãy bấm nút "Chờ gửi" trên Header đẩy sạch lên Google Sheets trước khi bàn giao ca.`;
    }
    if (soTuiTrongKhayLo > 0) {
      return `⚠️ Đang còn ${soTuiTrongKhayLo} túi máu nằm trong Khay Nhập Lô ở Tab 1 chưa bấm "Ghi Cả Lô"! Hãy xử lý xong để số tồn tủ khớp 100% trước khi bàn giao.`;
    }
    return "";
  };

  const layOverrideCuaCa = (
    ngayBC: string,
    ca: SoCaTruc
  ): QuyenGiaHanCa | undefined => shiftOverrides[`${ngayBC}_CA${ca}`];

  // V4.3: Kiểm tra tuần tự thuần khiết theo đúng (ngayBC, ca) — triệt tiêu hoàn toàn lỗi Ca 4 đêm qua
  const layLyDoKhoaTuanTu = (ngayBC: string, ca: SoCaTruc): string =>
    kiemTraKhoaTuanTuCa({
      ngayBC,
      ca,
      isAdmin,
      systemConfig,
      banGiaoCa,
      shiftOverrides,
    });

  const moHopThoaiChotCa = (
    ngayBC: string,
    ca: SoCaTruc,
    laCa4DemQua = false,
    laDotXuat = false
  ): void => {
    moKhoaAmThanhYKhoa();
    if (isSandboxMode) {
      thongBao("Đang ở chế độ SANDBOX Chỉ Đọc — Không thể chốt ca!", "error");
      return;
    }
    if (!isAdmin && isReadOnlyKhacChuPhien) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        lyDoReadOnlyHienTai ||
          "👁️ Tài khoản của bạn đang ở chế độ Chỉ xem (Read-Only) nên không thể khởi tạo bàn giao ca!",
        "warning"
      );
      return;
    }
    const loiSachKho = kiemTraTienKiemSachKho();
    if (loiSachKho) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(loiSachKho, "error");
      return;
    }

    if (laDotXuat) {
      const targetIsContinuous = kiemTraNgayTrucXuyenCa(
        ngayBC,
        systemConfig
      ).laNgayTrucXuyenCa;
      if (!targetIsContinuous) {
        thongBao(
          "Chế độ Bàn giao đột xuất chỉ áp dụng cho Ngày trực xuyên ca (T7, CN hoặc ngày lễ Admin quy định)!",
          "warning"
        );
        return;
      }
    } else {
      const lyDoTuanTu = layLyDoKhoaTuanTu(ngayBC, ca);
      if (lyDoTuanTu) {
        phatAmThanhYKhoa("CANH_BAO");
        thongBao(lyDoTuanTu, "warning");
        return;
      }
      const ov = layOverrideCuaCa(ngayBC, ca);
      if (!isAdmin && !ov?.allowEarly) {
        const gioMo = kiemTraMoKhoaGioChotCa(ca, ngayBC, effectiveMinuteNowMs);
        if (!gioMo.daMoKhoa) {
          phatAmThanhYKhoa("CANH_BAO");
          thongBao(
            `🔒 Chưa đến khung giờ chốt Ca ${ca}! Nút bàn giao sẽ tự động mở lúc ${
              gioMo.nhanGio
            } (còn ${dinhDangChoMoChot(
              gioMo.conLaiGiay
            )}) hoặc nhờ Admin cấp phép chốt sớm.`,
            "warning"
          );
          return;
        }
      }
    }

    setMucTieuChot({ ngayBC, ca, laCa4DemQua, laDotXuat });
    setCheDoChot("HAI_DIEN_THOAI");
    setCheckedXuyenCa({});
    setMatKhauXuyenCa("");
    setGhiChuXuyenCa("");
  };

  // V4.3.1: Mở hộp thoại Admin Bỏ Qua Ca Bất Kỳ (truyền tường minh ngayBC & ca)
  const moHopThoaiBoQuaCa = (
    ngayBC: string,
    ca: SoCaTruc,
    laCa4DemQua = false
  ): void => {
    if (!isAdmin || isSandboxMode) return;
    setMucTieuBoQua({ ngayBC, ca, laCa4DemQua });
    setLyDoBoQua(LY_DO_ADMIN_BO_QUA_NHANH[0]);
  };

  const handleAdminXacNhanBoQuaCa = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    if (!isAdmin || isSandboxMode || !mucTieuBoQua || dangBoQuaCa) return;

    const cleanReason = chuanHoaChuoiVN(lyDoBoQua).trim();
    if (cleanReason.length < 3) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        "Vui lòng nhập lý do bỏ qua ca (tối thiểu 3 ký tự) để lưu nhật ký kiểm toán ISO 15189!",
        "warning"
      );
      return;
    }

    setDangBoQuaCa(true);
    const res = await goiApiCoToken("shiftOp", {
      op: "admin_skip_shift",
      ngayBC: mucTieuBoQua.ngayBC,
      caTruc: mucTieuBoQua.ca,
      reason: cleanReason,
    });
    setDangBoQuaCa(false);

    if (res.ok) {
      if (res.body.handoverState !== undefined) {
        setHandoverState(
          (res.body.handoverState as TrangThaiBanGiao2DienThoai | null) ?? null
        );
      }
      setMucTieuBoQua(null);
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            `⏭️ Admin đã xác nhận bỏ qua Ca ${
              mucTieuBoQua.ca
            } (${dinhDangNgayVN(mucTieuBoQua.ngayBC)}) thành công!`
        ),
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể bỏ qua ca trực này lúc này."),
        "error"
      );
    }
  };

  const handleKhoiTaoHaiDienThoai = async (): Promise<void> => {
    if (!auth || !mucTieuChot) return;
    moKhoaAmThanhYKhoa();
    const loiSachKho = kiemTraTienKiemSachKho();
    if (loiSachKho) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(loiSachKho, "error");
      return;
    }

    const laDotXuat = Boolean(mucTieuChot.laDotXuat);
    setDangKhoiTao(true);
    const snapBM02 = laDotXuat
      ? {}
      : tinhSoLieuBM02TheoNgay(khoMau, mucTieuChot.ngayBC, auth.user.name, "");
    const res = await goiApiCoToken("shiftOp", {
      op: "init_two_phone",
      ngayBC: mucTieuChot.ngayBC,
      caTruc: mucTieuChot.ca,
      isEmergencyHandover: laDotXuat,
      checklistItems: checklistChoCaChon,
      snapshotBM02: snapBM02,
    });
    setDangKhoiTao(false);

    if (!res.ok || !res.body.handoverState) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể khởi tạo phiên QR bàn giao."),
        "error"
      );
      return;
    }

    const caVuaMo = mucTieuChot.ca;
    setMucTieuChot(null);
    setNowMs(layGioTinCay().getTime());
    setHandoverState(res.body.handoverState as TrangThaiBanGiao2DienThoai);
    phatAmThanhYKhoa("THANH_CONG");
    thongBao(
      laDotXuat
        ? `⚡ Đã mở QR BÀN GIAO ĐỘT XUẤT (Ca ${caVuaMo}). Đồng nghiệp nhận ca chỉ cần bấm Quét QR / Nhập PIN ngay trong App ORIO trên Điện thoại!`
        : `Đã mở QR NGƯỜI NHẬN cho Ca ${caVuaMo}. QR & PIN NGƯỜI GIAO sẽ tự động mở khi Người nhận tích đạt ≥ 50%!`,
      "info"
    );
  };

  const handleChotXuyenCa = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    if (!auth || !mucTieuChot) return;

    if (!duocPhepXuyenCa) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        "Tài khoản của bạn chưa có quyền Bàn Giao Xuyên Ca hiệu lực hôm nay! Vui lòng bàn giao 2 điện thoại hoặc liên hệ Admin.",
        "error"
      );
      return;
    }

    const loiSachKho = kiemTraTienKiemSachKho();
    if (loiSachKho) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(loiSachKho, "error");
      return;
    }

    const daTichDu = checklistChoCaChon.every((it) =>
      Boolean(checkedXuyenCa[it.id])
    );
    if (!daTichDu) {
      thongBao(
        "Vui lòng tự kiểm và tích xác nhận đủ 100% từng mục trong 4 Phần trước khi chốt Xuyên ca!",
        "warning"
      );
      return;
    }
    if (!matKhauXuyenCa.trim()) {
      thongBao(
        "Vui lòng nhập mật khẩu cá nhân để ký số chốt xuyên ca!",
        "error"
      );
      return;
    }

    setDangKhoiTao(true);
    const snapBM02 = tinhSoLieuBM02TheoNgay(
      khoMau,
      mucTieuChot.ngayBC,
      auth.user.name,
      `${auth.user.name} (Xuyên ca)`
    );
    const res = await goiApiCoToken("shiftOp", {
      op: "self_continue",
      ngayBC: mucTieuChot.ngayBC,
      caTruc: mucTieuChot.ca,
      password: matKhauXuyenCa.trim(),
      checklistVerified: true,
      checklistData: {
        items: checklistChoCaChon,
        checkedMap: checkedXuyenCa,
      },
      snapshotBM02: snapBM02,
      ghiChu: chuanHoaChuoiVN(ghiChuXuyenCa).trim(),
    });
    setDangKhoiTao(false);

    if (!res.ok) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(String(res.body.message || "Không thể chốt xuyên ca."), "error");
      return;
    }

    if (res.body.activeSession !== undefined) {
      setActiveSession((res.body.activeSession as PhienLamViec | null) || null);
    }
    if (res.body.pendingBm02) {
      setPendingBm02(res.body.pendingBm02 as TrangThaiXemTruocBM02);
    }
    setMucTieuChot(null);
    setMatKhauXuyenCa("");
    phatAmThanhYKhoa("THANH_CONG");
    thongBao(
      String(res.body.message || "Đã chốt Xuyên ca thành công!"),
      "success"
    );
    if (res.body.warningMessage) {
      thongBao(String(res.body.warningMessage), "warning");
    }
    await dongBoTuCloud(true);
  };

  const handleQuayLaiKiemDem = async (): Promise<void> => {
    if (!handoverState) return;
    if (
      !window.confirm(
        "Quay lại kiểm đếm & sửa số liệu?\nLưu ý: Đồng hồ hạn chót chốt ca KHÔNG bị đặt lại."
      )
    ) {
      return;
    }
    setDangHuyQuayLai(true);
    const res = await goiApiCoToken("shiftOp", { op: "cancel_return" });
    setDangHuyQuayLai(false);
    if (res.ok) {
      setHandoverState(null);
      thongBao(
        "Đã quay lại giao diện làm việc để kiểm đếm lại (đồng hồ hạn chót vẫn tiếp tục chạy).",
        "info"
      );
      await dongBoTuCloud(true);
    } else {
      thongBao(
        String(res.body.message || "Không thể quay lại kiểm đếm lúc này."),
        "error"
      );
    }
  };

  const handleTuYThoatQrKhoaCung = async (): Promise<void> => {
    if (!handoverState) return;
    const xacNhan = window.confirm(
      "⚠️ CẢNH BÁO NGHIÊM TRỌNG (KHÓA 2B):\n\nNếu bạn tắt cửa sổ QR khi chưa hoàn tất bàn giao 2 điện thoại:\n- Toàn bộ tài khoản nhân viên (kể cả nhập kho di động) sẽ bị KHÓA CỨNG.\n- Chỉ mở lại khi chính bạn hoàn tất bàn giao trên PC hoặc Admin mở khóa!\n\nBạn có chắc chắn muốn đóng cửa sổ QR không?"
    );
    if (!xacNhan) return;

    if (isAdmin) {
      await handleQuayLaiKiemDem();
      return;
    }

    setDangKhoaThoat(true);
    await khoaCungDoHuyHoacQuaHan(
      `Tự ý bấm tắt cửa sổ QR bàn giao Ca ${handoverState.shift} khi chưa hoàn thành giao nhận.`,
      "HANDOVER_ABORTED_LOCKED",
      handoverState.date,
      handoverState.shift
    );
    setDangKhoaThoat(false);
  };

  const handleAdminResetCa = async (
    ngayBC: string,
    ca: SoCaTruc
  ): Promise<void> => {
    if (!isAdmin || isSandboxMode) return;
    if (
      !window.confirm(
        `[ADMIN] Mở khóa / Reset trạng thái Ca ${ca} ngày ${dinhDangNgayVN(
          ngayBC
        )} về OPEN (kèm tự động cấp quyền chốt sớm & gỡ chủ bàn giao nếu đang ghim)?`
      )
    ) {
      return;
    }
    const res = await goiApiCoToken("shiftOp", {
      op: "admin_reset_shift",
      ngayBC,
      caTruc: ca,
    });
    if (res.ok) {
      setHandoverState(
        (res.body.handoverState as TrangThaiBanGiao2DienThoai | null) || null
      );
      thongBao(
        `Admin đã mở khóa lại Ca ${ca} (${dinhDangNgayVN(ngayBC)}) thành công!`,
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      thongBao(String(res.body.message || "Lỗi mở khóa ca."), "error");
    }
  };

  const handleAdminCapPhepCa = async (
    ngayBC: string,
    ca: SoCaTruc,
    bypassSequential: boolean
  ): Promise<void> => {
    if (!isAdmin || isSandboxMode) return;
    const key = `${ngayBC}_CA${ca}`;
    setDangCapPhepKey(key);
    const res = await goiApiCoToken("shiftOp", {
      op: "admin_grant_override",
      ngayBC,
      caTruc: ca,
      extendMinutes: 30,
      allowEarly: true,
      bypassSequential,
      reason: bypassSequential
        ? `Admin cấp phép bỏ qua tuần tự + chốt sớm cho Ca ${ca}`
        : `Admin cấp phép chốt sớm cho Ca ${ca}`,
    });
    setDangCapPhepKey("");
    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            `Đã cấp phép Ca ${ca} (${dinhDangNgayVN(ngayBC)}) thành công!`
        ),
        "success"
      );
    } else {
      thongBao(
        String(res.body.message || "Không thể cấp phép cho ca này."),
        "error"
      );
    }
  };

  const handleAdminCanThiepXuyenCaNhanh = async (
    mode: "RESTORE_DEFAULT" | "OPEN_ALL"
  ): Promise<void> => {
    if (!isAdmin || isSandboxMode) return;
    const msg =
      mode === "RESTORE_DEFAULT"
        ? `↺ Phục hồi quyền trực xuyên ca mặc định cho ngày ${dinhDangNgayVN(
            ngayLamViec
          )}?\n(Hủy trạng thái bàn giao đột xuất & trả quyền thao tác cho danh sách nhân sự xuyên ca mặc định)`
        : `🔓 Tạm mở quyền thao tác cho TOÀN BỘ nhân sự trong ngày trực xuyên ca ${dinhDangNgayVN(
            ngayLamViec
          )}?`;
    if (!window.confirm(msg)) return;

    setDangCanThiepXuyenCa(true);
    const res = await goiApiCoToken("shiftOp", {
      op: "admin_continuous_duty_action",
      mode,
      ngayBC: ngayLamViec,
      reason:
        mode === "RESTORE_DEFAULT"
          ? "Admin phục hồi quyền trực xuyên ca từ Tab Bàn Giao Ca"
          : "Admin tạm mở quyền thao tác toàn khoa từ Tab Bàn Giao Ca",
    });
    setDangCanThiepXuyenCa(false);

    if (res.ok) {
      setDailyContinuousDuty(
        (res.body
          .dailyContinuousDuty as TrangThaiTrucXuyenCaTrongNgay | null) ?? null
      );
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            "Đã cập nhật trạng thái quyền thao tác ngày trực xuyên ca!"
        ),
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể cập nhật quyền xuyên ca."),
        "error"
      );
    }
  };

  const handleAdminGoChuBanGiao = async (): Promise<void> => {
    if (!isAdmin || isSandboxMode || !shiftDutyOwner) return;
    if (
      !window.confirm(
        `↺ Gỡ ghim Chủ bàn giao bắt buộc [${shiftDutyOwner.ownerName}] của Ca ${
          shiftDutyOwner.shift
        } (${dinhDangNgayVN(
          shiftDutyOwner.date
        )})?\nSau khi gỡ, nhân sự khác có thể tiếp quản phiên & thực hiện bàn giao ca này.`
      )
    ) {
      return;
    }
    setDangGoChuCa(true);
    const res = await goiApiCoToken("shiftOp", {
      op: "admin_shift_owner_action",
      mode: "CLEAR",
      reason: `Admin gỡ ghim chủ bàn giao [${shiftDutyOwner.ownerName}] từ Tab Bàn Giao Ca`,
    });
    setDangGoChuCa(false);
    if (res.ok) {
      setShiftDutyOwner(
        (res.body.shiftDutyOwner as ThongTinChuBanGiaoCa | null) ?? null
      );
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message || "Đã gỡ khóa chủ bàn giao bắt buộc thành công!"
        ),
        "success"
      );
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể gỡ khóa chủ bàn giao."),
        "error"
      );
    }
  };

  // Giao thức QR nội bộ ORIO_RX| & ORIO_TX|
  const payloadQrNguoiNhan = handoverState
    ? `ORIO_RX|${handoverState.qrToken}|${handoverState.receiverPin || ""}`
    : "";

  const payloadQrNguoiGiao =
    handoverState &&
    handoverState.senderQrUnlocked &&
    handoverState.senderSecret
      ? `ORIO_TX|${handoverState.senderSecret}|${handoverState.qrToken}|${
          handoverState.senderPin || ""
        }`
      : "";

  const conLaiQrGiay = handoverState
    ? Math.max(0, Math.floor((handoverState.expiresAt - nowMs) / 1000))
    : 0;

  const lichSuGanDay = useMemo(() => {
    return [...banGiaoCa].reverse().slice(0, 24);
  }, [banGiaoCa]);

  const soMucDaTichXuyenCa = checklistChoCaChon.filter((it) =>
    Boolean(checkedXuyenCa[it.id])
  ).length;

  const loiTienKiemHienTai = kiemTraTienKiemSachKho();
  const ovCa4DemQua = layOverrideCuaCa(ngayCa4DemQua, 4);
  const biKhoaReadOnly = !isAdmin && isReadOnlyKhacChuPhien;

  return (
    <div className="space-y-4">
      {loiTienKiemHienTai && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 text-xs font-black flex items-start gap-2 shadow-sm">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{loiTienKiemHienTai}</span>
        </div>
      )}

      {/* ==================== V4.3: BANNER CHẾ ĐỘ CHỈ XEM (READ-ONLY) ĐỒNG NHẤT ==================== */}
      {biKhoaReadOnly && !isSandboxMode && (
        <div className="p-3.5 rounded-2xl bg-sky-50 border-2 border-sky-300 text-sky-950 text-xs font-bold flex items-start gap-2.5 shadow-sm">
          <Eye className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-black uppercase text-sky-900">
              Đang Ở Chế Độ Chỉ Xem (Read-Only)
            </div>
            <div>
              {lyDoReadOnlyHienTai ||
                "Tài khoản hiện tại không giữ quyền thao tác ghi. Bạn vẫn xem đủ số liệu tồn tủ, tra cứu F2 và dùng điện thoại Quét QR / Nhập PIN để nhận bàn giao ca."}
            </div>
          </div>
        </div>
      )}

      {/* ==================== V4.3: BANNER CHỦ BÀN GIAO BẮT BUỘC T2–T6 (SHIFT_DUTY_OWNER) ==================== */}
      {shiftDutyOwner && (
        <div className="rounded-[26px] p-4 border-2 border-indigo-300 bg-gradient-to-r from-indigo-50 via-sky-50 to-violet-50 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px] font-black uppercase">
                  Chủ Bàn Giao Bắt Buộc • Ca {shiftDutyOwner.shift} (
                  {dinhDangNgayVN(shiftDutyOwner.date)})
                </span>
                {shiftDutyOwner.lockedAt > 0 && (
                  <span className="text-[11px] font-bold text-indigo-800">
                    Ghim lúc {dinhDangGioPhutVN(shiftDutyOwner.lockedAt)}
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-slate-700 leading-relaxed orio-vn-name">
                Tài khoản{" "}
                <strong className="px-1.5 py-0.5 rounded bg-indigo-600 text-white">
                  {shiftDutyOwner.ownerName}
                </strong>{" "}
                được ghim làm chủ bàn giao bắt buộc kể từ mốc mở chốt Ca{" "}
                {shiftDutyOwner.shift}. Mọi tài khoản nhân viên khác đều ở chế
                độ <strong>Chỉ xem (Read-Only)</strong> trên cả PC &amp; Điện
                thoại cho đến khi bàn giao hoàn tất (kể cả khi chủ ca tạm đăng
                xuất hoặc hết 20 phút không thao tác).
              </p>
            </div>
          </div>

          {isAdmin && !isSandboxMode && (
            <button
              type="button"
              disabled={dangGoChuCa}
              onClick={() => {
                void handleAdminGoChuBanGiao();
              }}
              className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {dangGoChuCa ? "Đang gỡ..." : "Gỡ Khóa Chủ Ca (Admin)"}
              </span>
            </button>
          )}
        </div>
      )}

      {/* ==================== V4.3: BANNER NGÀY TRỰC XUYÊN CA (T7/CN + NGÀY LỄ • READ-ONLY) ==================== */}
      {laNgayTrucXuyenCaHomNay && (
        <div
          className={`rounded-[26px] p-4 sm:p-5 border-2 shadow-md space-y-3 ${
            dutyHienTaiHomNay?.mode === "EMERGENCY_LOCKED"
              ? "bg-gradient-to-r from-amber-100 via-orange-50 to-rose-50 border-amber-400"
              : "bg-gradient-to-r from-teal-50 via-cyan-50 to-emerald-50 border-teal-400"
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0 ${
                  dutyHienTaiHomNay?.mode === "EMERGENCY_LOCKED"
                    ? "bg-gradient-to-br from-amber-500 to-rose-600"
                    : "bg-gradient-to-br from-teal-500 to-emerald-600"
                }`}
              >
                <Calendar className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-teal-700 text-white text-[11px] font-black uppercase">
                    Chế Độ Ngày Trực Xuyên Ca • {lyDoNgayTrucXuyenCaHomNay}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                      dangTrongKhungKhoaXuyenCa
                        ? "bg-rose-600 text-white"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {dangTrongKhungKhoaXuyenCa
                      ? "👁️ Read-Only ngoài ca (10:30 ➔ 06:30)"
                      : "🟢 Ngoài khung giới hạn (07:00 – 10:29)"}
                  </span>
                </div>

                {dutyHienTaiHomNay?.mode === "EMERGENCY_LOCKED" ? (
                  <p className="text-xs font-bold text-amber-950 leading-relaxed orio-vn-name">
                    ⚡ <strong>ĐÃ CHUYỂN GIAO ĐỘT XUẤT:</strong> Duy nhất{" "}
                    <strong className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950">
                      {dutyHienTaiHomNay.soleDutyUserName}
                    </strong>{" "}
                    (và Admin) có quyền thao tác ghi &amp; làm thẳng đến bàn
                    giao <strong>Ca 4 sáng hôm sau</strong> (06:30–08:00). Toàn
                    bộ nhân sự trực xuyên ca mặc định &amp; nhân sự khác đều ở
                    chế độ <strong>Chỉ xem (Read-Only)</strong> đến 06:30.
                  </p>
                ) : dutyHienTaiHomNay?.mode === "OPEN_ALL" ? (
                  <p className="text-xs font-bold text-sky-950 leading-relaxed">
                    🔓 Admin đang tạm mở quyền thao tác cho toàn khoa hỗ trợ
                    trong ngày trực xuyên ca {dinhDangNgayVN(ngayLamViec)}. Ca
                    1, Ca 2, Ca 3 vẫn được miễn chốt tuần tự.
                  </p>
                ) : (
                  <p className="text-xs font-bold text-teal-950 leading-relaxed">
                    Miễn chốt tuần tự <strong>Ca 1, Ca 2, Ca 3</strong> — Người
                    trực nhận Ca 4 đêm hôm trước rồi làm liền mạch đến bàn giao{" "}
                    <strong>Ca 4 sáng hôm sau</strong>. Trong khung 10:30 ➔
                    06:30, các tài khoản ngoài diện trực xuyên ca vẫn đăng nhập
                    được ở chế độ <strong>Chỉ xem (Read-Only)</strong> và sẵn
                    sàng Quét QR khi có <strong>⚡ Bàn Giao Đột Xuất</strong>.
                  </p>
                )}
              </div>
            </div>

            {isAdmin && !isSandboxMode && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {dutyHienTaiHomNay && (
                  <button
                    type="button"
                    disabled={dangCanThiepXuyenCa}
                    onClick={() => {
                      void handleAdminCanThiepXuyenCaNhanh("RESTORE_DEFAULT");
                    }}
                    className="px-3.5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Phục Hồi Quyền Xuyên Ca</span>
                  </button>
                )}
                {dutyHienTaiHomNay?.mode !== "OPEN_ALL" && (
                  <button
                    type="button"
                    disabled={dangCanThiepXuyenCa}
                    onClick={() => {
                      void handleAdminCanThiepXuyenCaNhanh("OPEN_ALL");
                    }}
                    className="px-3.5 py-2.5 rounded-2xl bg-white hover:bg-sky-50 disabled:opacity-50 text-sky-900 border-2 border-sky-300 text-xs font-black uppercase flex items-center gap-1.5"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Mở Toàn Khoa</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== THẺ ƯU TIÊN CHỐT CA 4 ĐÊM QUA ==================== */}
      {laCa4DemQuaChuaChot && (
        <div className="rounded-[26px] p-4 sm:p-5 bg-gradient-to-r from-rose-100 via-fuchsia-50 to-violet-100 border-2 border-rose-400 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-violet-700 text-white flex items-center justify-center shadow-md shrink-0">
              <Moon className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] font-black uppercase">
                  Ưu Tiên Giao Ban Sáng (07:00 –{" "}
                  {systemConfig.deadlines["4"] || "08:00"})
                </span>
                <span className="text-sm sm:text-base font-black uppercase text-rose-950">
                  Chờ Bàn Giao Ca 4 Đêm Qua (Ngày{" "}
                  {dinhDangNgayVN(ngayCa4DemQua)})
                </span>
              </div>
              <p className="text-xs font-bold text-slate-700">
                Hạn chót bàn giao Ca 4 đêm qua:{" "}
                <strong className="text-rose-700">
                  {systemConfig.deadlines["4"] || "08:00"} sáng hôm nay
                </strong>{" "}
                • Chốt tại đây để lưu đúng chu kỳ 24 giờ &amp; xuất chuẩn biểu
                mẫu <strong>BM.02.XN.QTKT.219</strong> ngày{" "}
                {dinhDangNgayVN(ngayCa4DemQua)}.
                {ovCa4DemQua &&
                  ovCa4DemQua.graceUntilMs > effectiveMinuteNowMs && (
                    <span className="ml-1.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black">
                      Admin gia hạn đến{" "}
                      {dinhDangGioPhutVN(ovCa4DemQua.graceUntilMs)}
                    </span>
                  )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isSandboxMode || biKhoaReadOnly}
              onClick={() => {
                moHopThoaiChotCa(ngayCa4DemQua, 4, true, false);
              }}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-violet-600 hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-black uppercase shadow-md flex items-center gap-1.5"
            >
              <QrCode className="w-4 h-4" /> Bàn Giao Ca 4 Đêm Qua Ngay
            </button>
            {isAdmin && !isSandboxMode && (
              <>
                <button
                  type="button"
                  disabled={dangCapPhepKey === `${ngayCa4DemQua}_CA4`}
                  onClick={() => {
                    void handleAdminCapPhepCa(ngayCa4DemQua, 4, true);
                  }}
                  className="px-3.5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black uppercase flex items-center gap-1 shadow-sm"
                >
                  <Zap className="w-4 h-4" /> Gia Hạn 30p (Admin)
                </button>
                <button
                  type="button"
                  disabled={dangBoQuaCa}
                  onClick={() => {
                    moHopThoaiBoQuaCa(ngayCa4DemQua, 4, true);
                  }}
                  className="px-3.5 py-3 rounded-2xl bg-fuchsia-700 hover:bg-fuchsia-600 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center gap-1 shadow-sm"
                  title="Admin xác nhận bỏ qua phiên Ca 4 đêm qua (không cần Checklist) để chuyển ngay sang ngày mới"
                >
                  <FastForward className="w-4 h-4" /> Bỏ Qua Ca (Admin)
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== 1. BẢNG TRẠNG THÁI 4 CA TRONG NGÀY ==================== */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <Repeat2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black uppercase text-slate-900">
                Điều Phối Bàn Giao 4 Ca — Ngày {dinhDangNgayVN(ngayLamViec)}
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                {laNgayTrucXuyenCaHomNay
                  ? "Ngày trực xuyên ca: Miễn chốt tuần tự Ca 1–3, chỉ chốt Ca 4 sáng hôm sau • Có sẵn nút Bàn giao đột xuất trên cả 4 ca"
                  : isAdmin
                  ? "Đặc quyền Admin: Mở khóa thao tác trực tiếp tất cả 4 ca, gỡ chủ ca, cấp phép chốt sớm hoặc Bỏ qua ca khi có sự cố"
                  : "Từ mốc mở chốt ca (T2–T6), tài khoản đang trực sẽ được ghim làm Chủ bàn giao bắt buộc; các tài khoản khác ở chế độ Read-Only"}{" "}
                • Đang neo:{" "}
                <strong className="text-violet-800">Ca {caHienTai}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              void dongBoTuCloud(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-black flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Cập nhật trạng thái
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {([1, 2, 3, 4] as SoCaTruc[]).map((ca) => {
            const info = THONG_TIN_4_CA[ca];
            const rec = banGiaoCa.find(
              (b) =>
                b.ngayBC === ngayLamViec &&
                Number(b.caTruc) === ca &&
                b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
            );
            const dsDotXuatCa = banGiaoCa.filter(
              (b) =>
                b.ngayBC === ngayLamViec &&
                Number(b.caTruc) === ca &&
                b.hinhThuc === "BAN_GIAO_DOT_XUAT" &&
                b.trangThai === "DOT_XUAT_XONG"
            );
            const dotXuatGanNhat =
              dsDotXuatCa.length > 0
                ? dsDotXuatCa[dsDotXuatCa.length - 1]
                : null;

            const trangThai = rec?.trangThai || "OPEN";
            const laAdminBoQua =
              trangThai === "HOAN_THANH" && rec?.hinhThuc === "ADMIN_BO_QUA";
            const deadlineKey = String(ca) as "1" | "2" | "3" | "4";
            const gioHanChot = systemConfig.deadlines[deadlineKey] || "11:30";
            const ov = layOverrideCuaCa(ngayLamViec, ca);
            const dangCoGiaHan = Boolean(
              ov && Number(ov.graceUntilMs || 0) > effectiveMinuteNowMs
            );

            const mienChotTuanTu = laNgayTrucXuyenCaHomNay && ca < 4;
            const lyDoTuanTu = layLyDoKhoaTuanTu(ngayLamViec, ca);
            const biKhoaTuanTu = Boolean(lyDoTuanTu) && !isAdmin;
            const gioMoChot = kiemTraMoKhoaGioChotCa(
              ca,
              ngayLamViec,
              effectiveMinuteNowMs
            );
            const biKhoaChuaDenGio =
              !isAdmin && !ov?.allowEarly && !gioMoChot.daMoKhoa;
            const biKhoaNutChot =
              isSandboxMode ||
              biKhoaReadOnly ||
              biKhoaTuanTu ||
              biKhoaChuaDenGio;
            const caKey = `${ngayLamViec}_CA${ca}`;

            const laCaDangGhimChu = Boolean(
              shiftDutyOwner &&
                shiftDutyOwner.date === ngayLamViec &&
                Number(shiftDutyOwner.shift) === ca
            );

            return (
              <div
                key={ca}
                className={`rounded-3xl p-4 border-2 flex flex-col justify-between gap-3 transition ${
                  ca === caHienTai ? "ring-2 ring-violet-400/70 shadow-md" : ""
                } ${info.cardBorderClass} ${info.softBgClass}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-black ${info.badgeClass}`}
                    >
                      {info.nhanNgan}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                        laAdminBoQua
                          ? "bg-fuchsia-100 text-fuchsia-900 border border-fuchsia-300"
                          : trangThai === "HOAN_THANH"
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : trangThai === "WAITING_RECEIVER"
                          ? "bg-amber-100 text-amber-900 border border-amber-300 animate-pulse"
                          : mienChotTuanTu
                          ? "bg-teal-100 text-teal-900 border border-teal-300"
                          : "bg-white text-slate-600 border border-slate-200"
                      }`}
                    >
                      {laAdminBoQua
                        ? "Admin bỏ qua"
                        : trangThai === "HOAN_THANH"
                        ? "Đã bàn giao"
                        : trangThai === "WAITING_RECEIVER"
                        ? "Đang chờ QR"
                        : mienChotTuanTu
                        ? "Xuyên ca (Miễn chốt)"
                        : "Đang mở"}
                    </span>
                  </div>

                  {laCaDangGhimChu && shiftDutyOwner && (
                    <div className="px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white text-[10px] font-black flex items-center gap-1 orio-vn-name">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        Chủ ca: {shiftDutyOwner.ownerName}
                      </span>
                    </div>
                  )}

                  {(dangCoGiaHan || ov?.allowEarly || ov?.bypassSequential) &&
                    trangThai !== "HOAN_THANH" && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[10px] font-black flex flex-wrap items-center gap-1">
                        <Unlock className="w-3 h-3 shrink-0" />
                        <span>
                          Phép Admin:
                          {dangCoGiaHan
                            ? ` Gia hạn → ${dinhDangGioPhutVN(
                                ov!.graceUntilMs
                              )}`
                            : ""}
                          {ov?.allowEarly ? " • Chốt sớm" : ""}
                          {ov?.bypassSequential ? " • Bỏ tuần tự" : ""}
                        </span>
                      </div>
                    )}

                  <div className="text-[11px] font-bold text-slate-600 space-y-0.5">
                    <div>Khung giờ: {info.khungGio}</div>
                    {mienChotTuanTu ? (
                      <div className="text-teal-800 font-black flex items-center gap-1">
                        <Repeat2 className="w-3 h-3 shrink-0" /> Miễn chốt tuần
                        tự (trực thẳng tới Ca 4)
                      </div>
                    ) : (
                      <>
                        <div className="text-sky-800 font-black flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 shrink-0" /> Mở chốt
                          từ:{" "}
                          {ov?.allowEarly ? "Đã mở (Admin)" : gioMoChot.nhanGio}
                        </div>
                        <div className="text-rose-700 font-black flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" /> Hạn chót khóa
                          app: {gioHanChot}
                          {ca === 4 ? " (Hôm sau)" : ""}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="p-2.5 rounded-2xl bg-white/85 border border-white text-[11px] space-y-1">
                    <div className="orio-vn-name">
                      <span className="text-slate-400 font-bold">Giao: </span>
                      <strong className="text-slate-900">
                        {rec?.nguoiGiao || dotXuatGanNhat?.nguoiGiao || "—"}
                      </strong>
                    </div>
                    <div className="orio-vn-name">
                      <span className="text-slate-400 font-bold">Nhận: </span>
                      <strong
                        className={
                          laAdminBoQua ? "text-fuchsia-800" : "text-emerald-800"
                        }
                      >
                        {rec?.nguoiNhan || dotXuatGanNhat?.nguoiNhan || "—"}
                      </strong>
                    </div>
                    {(rec?.gioGiao || dotXuatGanNhat?.gioGiao) && (
                      <div className="text-[10px] text-slate-400 font-semibold">
                        Lúc: {rec?.gioGiao || dotXuatGanNhat?.gioGiao}
                      </div>
                    )}
                    {dsDotXuatCa.length > 0 && (
                      <div className="pt-0.5">
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 text-[10px] font-black">
                          ⚡ Đã bàn giao đột xuất ({dsDotXuatCa.length} lượt)
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  {trangThai !== "HOAN_THANH" && !mienChotTuanTu && (
                    <button
                      type="button"
                      disabled={biKhoaNutChot}
                      onClick={() => {
                        moHopThoaiChotCa(ngayLamViec, ca, false, false);
                      }}
                      title={
                        biKhoaReadOnly
                          ? lyDoReadOnlyHienTai
                          : lyDoTuanTu ||
                            (biKhoaChuaDenGio
                              ? `Mở khóa bàn giao Ca ${ca} lúc ${gioMoChot.nhanGio}`
                              : `Bàn giao Ca ${ca}`)
                      }
                      className={`w-full py-2.5 px-3 rounded-2xl text-xs font-black uppercase transition ${
                        biKhoaNutChot
                          ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                          : "bg-violet-600 hover:bg-violet-500 text-white shadow-sm"
                      }`}
                    >
                      {biKhoaReadOnly
                        ? "👁️ Chỉ xem (Read-Only)"
                        : biKhoaTuanTu
                        ? `🔒 Chờ xong Ca ${ca - 1}`
                        : biKhoaChuaDenGio
                        ? `🔒 Mở lúc ${
                            MOC_MO_KHOA_CHOT_CA[ca].gio < 10
                              ? `0${MOC_MO_KHOA_CHOT_CA[ca].gio}`
                              : MOC_MO_KHOA_CHOT_CA[ca].gio
                          }:${String(MOC_MO_KHOA_CHOT_CA[ca].phut).padStart(
                            2,
                            "0"
                          )} (${dinhDangChoMoChot(gioMoChot.conLaiGiay)})`
                        : `Bàn Giao Ca ${ca}`}
                    </button>
                  )}

                  {laNgayTrucXuyenCaHomNay &&
                    trangThai !== "HOAN_THANH" &&
                    !isSandboxMode && (
                      <button
                        type="button"
                        disabled={biKhoaReadOnly}
                        onClick={() => {
                          moHopThoaiChotCa(ngayLamViec, ca, false, true);
                        }}
                        className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-black uppercase shadow-sm flex items-center justify-center gap-1.5 transition"
                        title={
                          biKhoaReadOnly
                            ? lyDoReadOnlyHienTai
                            : "Bàn giao đột xuất cho đồng nghiệp thay ca — người nhận mặc định trở thành người trực xuyên ca duy nhất hôm nay"
                        }
                      >
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        <span>Bàn Giao Đột Xuất</span>
                      </button>
                    )}

                  {isAdmin &&
                    trangThai !== "HOAN_THANH" &&
                    !mienChotTuanTu &&
                    !isSandboxMode && (
                      <div className="grid grid-cols-1 gap-1">
                        <button
                          type="button"
                          disabled={dangCapPhepKey === caKey}
                          onClick={() => {
                            void handleAdminCapPhepCa(ngayLamViec, ca, false);
                          }}
                          className="w-full py-1.5 px-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-[10px] font-black flex items-center justify-center gap-1"
                          title="Mở khóa chốt sớm (+30p ân hạn nếu đã sát hạn chót)"
                        >
                          <Zap className="w-3 h-3" />
                          <span>
                            {dangCapPhepKey === caKey
                              ? "Đang cấp phép..."
                              : "Cho User Chốt Sớm"}
                          </span>
                        </button>

                        {ca > 1 && !laNgayTrucXuyenCaHomNay && (
                          <button
                            type="button"
                            disabled={dangCapPhepKey === caKey}
                            onClick={() => {
                              void handleAdminCapPhepCa(ngayLamViec, ca, true);
                            }}
                            className="w-full py-1.5 px-2.5 rounded-xl bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-900 border border-fuchsia-200 text-[10px] font-black flex items-center justify-center gap-1"
                            title="Cho phép User bỏ qua khóa tuần tự của ca trước bị sự cố"
                          >
                            <Unlock className="w-3 h-3" /> Bỏ Qua Tuần Tự
                            (Admin)
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={dangBoQuaCa}
                          onClick={() => {
                            moHopThoaiBoQuaCa(ngayLamViec, ca, false);
                          }}
                          className="w-full py-1.5 px-2.5 rounded-xl bg-fuchsia-100 hover:bg-fuchsia-200 disabled:opacity-50 text-fuchsia-950 border border-fuchsia-300 text-[10px] font-black flex items-center justify-center gap-1"
                          title="Admin xác nhận đóng/bỏ qua hẳn ca này (không cần kiểm đếm Checklist) kèm lý do ISO 15189"
                        >
                          <FastForward className="w-3 h-3" /> Bỏ Qua Ca (Admin)
                        </button>
                      </div>
                    )}

                  {isAdmin && trangThai !== "OPEN" && !isSandboxMode && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleAdminResetCa(ngayLamViec, ca);
                      }}
                      className="w-full py-1.5 px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-black flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Mở khóa Ca (Admin)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================== 2. XEM TRƯỚC CHECKLIST 4 PHẦN HIỆN TẠI ==================== */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border-2 border-sky-100 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 tracking-tight">
                Bảng Kiểm Đếm Chuẩn BM.02.XN.QTKT.219 —{" "}
                {laCa4DemQuaChuaChot
                  ? `Ca 4 Đêm Qua • Ngày ${dinhDangNgayVN(ngayCa4DemQua)}`
                  : `Ca ${caHienTai} • Ngày ${dinhDangNgayVN(
                      ngayLamViec
                    )}`}{" "}
                ({checklistHienTai.length} Mục)
              </h3>
              <p className="text-xs sm:text-sm font-bold text-indigo-800">
                Đồng bộ sống từ Kho Máu &amp; toàn bộ phiếu phát trong ngày làm
                việc (07:00 ➔ 07:00)
              </p>
            </div>
          </div>
        </div>

        <DanhSachChecklist4Phan
          items={checklistHienTai}
          khoMau={khoMau}
          usersPublic={usersPublic}
          banGiaoCa={banGiaoCa}
          ngayBC={laCa4DemQuaChuaChot ? ngayCa4DemQua : ngayLamViec}
          chiXem={true}
        />
      </div>

      {/* ==================== 3. LỊCH SỬ BÀN GIAO CA GẦN ĐÂY ==================== */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3">
        <h3 className="text-sm font-black uppercase text-slate-900 border-b border-slate-100 pb-2.5">
          Lịch Sử Bàn Giao Ca ({lichSuGanDay.length})
        </h3>
        {lichSuGanDay.length === 0 ? (
          <div className="py-6 text-center text-xs font-semibold text-slate-400">
            Chưa có bản ghi bàn giao ca nào.
          </div>
        ) : (
          <div className="space-y-2">
            {lichSuGanDay.map((bg) => {
              const laSkip = bg.hinhThuc === "ADMIN_BO_QUA";
              const lyDoSkipDep = laSkip
                ? chuanHoaChuoiVN(bg.ghiChu || "")
                    .replace(/^\[ADMIN_SKIP_SHIFT\]\s*/i, "")
                    .trim()
                : "";
              return (
                <div
                  key={bg.shiftId}
                  className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    laSkip
                      ? "bg-fuchsia-50/70 border-fuchsia-200"
                      : "bg-slate-50/70 border-slate-200/80"
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-violet-100 text-violet-900 font-black">
                        {dinhDangNgayVN(bg.ngayBC)} • Ca {bg.caTruc}
                      </span>
                      <span className="font-bold text-slate-800 orio-vn-name">
                        {chuanHoaChuoiVN(bg.nguoiGiao || "—")} ➔{" "}
                        <strong
                          className={
                            laSkip ? "text-fuchsia-800" : "text-emerald-700"
                          }
                        >
                          {chuanHoaChuoiVN(bg.nguoiNhan || "—")}
                        </strong>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${
                          laSkip
                            ? "bg-fuchsia-100 border-fuchsia-300 text-fuchsia-950"
                            : bg.hinhThuc === "BAN_GIAO_DOT_XUAT"
                            ? "bg-amber-100 border-amber-300 text-amber-950"
                            : "bg-white border-slate-200 text-slate-500"
                        }`}
                      >
                        {laSkip
                          ? "⏭️ Admin bỏ qua"
                          : bg.hinhThuc === "BAN_GIAO_DOT_XUAT"
                          ? "⚡ Bàn giao đột xuất"
                          : bg.hinhThuc === "XUYEN_CA"
                          ? "Làm Xuyên Ca"
                          : "Quét chéo 2 ĐT"}
                      </span>
                      {bg.ghiChu && bg.ghiChu.includes("AMENDED_BY_ADMIN") && (
                        <span className="px-2 py-0.5 rounded-md bg-fuchsia-100 text-fuchsia-900 text-[10px] font-black">
                          Đã hiệu chỉnh giờ (Admin)
                        </span>
                      )}
                    </div>
                    {lyDoSkipDep && (
                      <div className="text-[11px] font-semibold text-fuchsia-900 pl-1">
                        Lý do ISO: {lyDoSkipDep}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-slate-400 font-semibold">
                      {bg.gioGiao}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-lg font-black ${
                        laSkip
                          ? "bg-fuchsia-200 text-fuchsia-950"
                          : bg.trangThai === "HOAN_THANH"
                          ? "bg-emerald-100 text-emerald-800"
                          : bg.trangThai === "DOT_XUAT_XONG"
                          ? "bg-teal-100 text-teal-900"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {laSkip
                        ? "ADMIN BỎ QUA"
                        : bg.trangThai === "DOT_XUAT_XONG"
                        ? "ĐỘT XUẤT XONG"
                        : bg.trangThai}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ==================== MODAL ADMIN BỎ QUA CA BẤT KỲ (ISO 15189) ==================== */}
      {isAdmin && mucTieuBoQua !== null && (
        <div
          onClick={() => {
            if (!dangBoQuaCa) setMucTieuBoQua(null);
          }}
          className="no-print fixed inset-0 z-[63] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleAdminXacNhanBoQuaCa}
            onClick={(e) => {
              e.stopPropagation();
            }}
            className="bg-white rounded-3xl max-w-lg w-full p-5 border-2 border-fuchsia-400 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-fuchsia-600 to-purple-700 text-white flex items-center justify-center shadow-sm shrink-0">
                  <FastForward className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black uppercase text-slate-900">
                    Admin Xác Nhận Bỏ Qua Ca {mucTieuBoQua.ca}
                    {mucTieuBoQua.laCa4DemQua ? " (Đêm Qua)" : ""}
                  </h3>
                  <p className="text-xs font-bold text-fuchsia-800">
                    Ngày báo cáo: {dinhDangNgayVN(mucTieuBoQua.ngayBC)} • Chuẩn
                    vết kiểm toán ISO 15189
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={dangBoQuaCa}
                onClick={() => {
                  setMucTieuBoQua(null);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-fuchsia-50 border border-fuchsia-200 text-xs font-semibold text-fuchsia-950 space-y-1 leading-relaxed">
              <div>
                • Đóng nhanh Ca {mucTieuBoQua.ca} (
                {dinhDangNgayVN(mucTieuBoQua.ngayBC)}) không cần kiểm đếm
                Checklist để chuyển mượt sang ca / ngày kế tiếp.
              </div>
              <div>
                • Tự động dọn sạch <strong>Chủ ca (SHIFT_DUTY_OWNER)</strong>,
                khóa 2B &amp; QR treo của ca này; ghi nhận mốc kết ca chuẩn để
                không làm lệch phân ca túi máu đã phát.
              </div>
              <div>
                • Lưu bất biến vào{" "}
                <strong>AUDIT_LOGS (ADMIN_SKIP_SHIFT)</strong>; có thể hoàn tác
                bất cứ lúc nào bằng nút <strong>Mở khóa Ca (Admin)</strong>.
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black uppercase text-slate-600">
                Chọn nhanh lý do hoặc nhập chi tiết *
              </div>
              <div className="space-y-1.5">
                {LY_DO_ADMIN_BO_QUA_NHANH.map((ld) => (
                  <button
                    key={ld}
                    type="button"
                    onClick={() => {
                      setLyDoBoQua(ld);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold border transition ${
                      lyDoBoQua === ld
                        ? "bg-fuchsia-600 text-white border-fuchsia-600 shadow-xs"
                        : "bg-slate-50 hover:bg-fuchsia-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {ld}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                required
                maxLength={200}
                value={lyDoBoQua}
                onChange={(e) => {
                  setLyDoBoQua(e.target.value);
                }}
                placeholder="Nhập lý do bỏ qua ca (tối thiểu 3 ký tự)..."
                className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-fuchsia-300 focus:border-fuchsia-500 bg-white text-xs font-bold focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={dangBoQuaCa}
                onClick={() => {
                  setMucTieuBoQua(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={dangBoQuaCa || lyDoBoQua.trim().length < 3}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-purple-700 hover:opacity-95 disabled:opacity-45 text-white text-xs font-black uppercase shadow-md flex items-center gap-1.5"
              >
                <FastForward className="w-4 h-4" />
                <span>
                  {dangBoQuaCa
                    ? "Đang bỏ qua ca..."
                    : `Xác Nhận Bỏ Qua Ca ${mucTieuBoQua.ca}`}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL CHỌN CHẾ ĐỘ CHỐT CA / BÀN GIAO ĐỘT XUẤT ==================== */}
      {mucTieuChot !== null && (
        <div className="no-print fixed inset-0 z-[60] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-4 sm:p-6 border-2 border-violet-200 shadow-2xl space-y-4 max-h-[94vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div>
                <h3 className="text-base font-black uppercase text-slate-900">
                  {mucTieuChot.laDotXuat
                    ? `⚡ Bàn Giao Đột Xuất — Ca ${
                        mucTieuChot.ca
                      } (${dinhDangNgayVN(mucTieuChot.ngayBC)})`
                    : `Bàn Giao Ca ${mucTieuChot.ca} ${
                        mucTieuChot.laCa4DemQua ? "(Đêm Qua) " : ""
                      }(${dinhDangNgayVN(mucTieuChot.ngayBC)})`}
                </h3>
                <p className="text-xs font-semibold text-slate-500">
                  {mucTieuChot.laDotXuat
                    ? "Bàn giao 2 điện thoại khẩn cấp trong Ngày trực xuyên ca — Chuyển giao quyền trực duy nhất cho đồng nghiệp thay thế"
                    : "Chọn bàn giao cho đồng nghiệp (2 điện thoại) hoặc làm xuyên ca (nếu được Admin cấp quyền)"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMucTieuChot(null);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!mucTieuChot.laDotXuat && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCheDoChot("HAI_DIEN_THOAI");
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-left transition space-y-1 ${
                    cheDoChot === "HAI_DIEN_THOAI"
                      ? "bg-sky-50 border-sky-400 ring-2 ring-sky-200"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="text-xs font-black uppercase text-sky-900 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-sky-600" /> Bàn Giao Cho Đồng
                    Nghiệp Khác
                  </div>
                  <p className="text-[11px] font-semibold text-slate-600">
                    Mở QR Người Nhận ➔ đạt ≥50% mở QR Người Giao ➔ 2 điện thoại
                    chính chủ quét chéo xác nhận.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!duocPhepXuyenCa}
                  onClick={() => {
                    if (duocPhepXuyenCa) {
                      setCheDoChot("XUYEN_CA");
                    }
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-left transition space-y-1 ${
                    !duocPhepXuyenCa
                      ? "bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed"
                      : cheDoChot === "XUYEN_CA"
                      ? "bg-emerald-50 border-emerald-400 ring-2 ring-emerald-200"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="text-xs font-black uppercase text-emerald-900 flex items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-emerald-600" /> Tiếp
                      Tục Làm Xuyên Ca
                    </span>
                    {!duocPhepXuyenCa && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[9px] font-black flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> Chưa cấp quyền
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-slate-600">
                    {duocPhepXuyenCa
                      ? "Tự kiểm đếm & tích chọn (stick) đủ 100% 4 Phần (không cần camera / quét túi) & ký mật khẩu cá nhân."
                      : "Chỉ các tài khoản được Admin bật quyền Xuyên ca trong Tab Quản Trị mới được sử dụng chế độ này."}
                  </p>
                </button>
              </div>
            )}

            {cheDoChot === "HAI_DIEN_THOAI" || mucTieuChot.laDotXuat ? (
              <div className="space-y-4 overflow-y-auto">
                {mucTieuChot.laDotXuat && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-400 text-xs text-amber-950 font-bold space-y-1.5 leading-relaxed">
                    <div className="font-black uppercase text-rose-800 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        Quy Tắc Bàn Giao Đột Xuất (1 Người Trực Duy Nhất • Toàn
                        Khoa Read-Only)
                      </span>
                    </div>
                    <div>
                      • Đồng nghiệp nhận ca chỉ cần mở{" "}
                      <strong>App ORIO trên Điện thoại</strong> (kể cả đang ở
                      chế độ Read-Only) rồi bấm Quét QR / Nhập PIN nhận
                      Checklist.
                    </div>
                    <div>
                      • Khi quét chéo hoàn tất,{" "}
                      <strong>Người nhận bàn giao</strong> sẽ mặc định trở thành{" "}
                      <strong>người trực xuyên ca duy nhất</strong> hôm nay cho
                      đến 06:30 sáng hôm sau (hỗ trợ chuyển tiếp A ➔ B ➔ C).
                    </div>
                    <div className="text-rose-700">
                      • <strong>Toàn bộ danh sách nhân sự xuyên ca cũ</strong>{" "}
                      (bao gồm cả bạn) sẽ lập tức chuyển sang chế độ{" "}
                      <strong>Chỉ xem (Read-Only)</strong> trên cả PC &amp; ĐT
                      phần còn lại của ngày hôm nay (Admin có toàn quyền phục
                      hồi).
                    </div>
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 font-semibold space-y-1.5 leading-relaxed">
                  <div className="font-black uppercase text-sky-800">
                    Quy trình 2 điện thoại 100% Trong App ORIO (
                    {checklistChoCaChon.length} mục kiểm đếm chuẩn BM.02):
                  </div>
                  <div>
                    1. Màn hình PC hiện <strong>QR NGƯỜI NHẬN</strong> (kèm mã
                    PIN 4 số dự phòng &amp; tạm đóng băng ghi kho để số tủ không
                    bị lệch).
                  </div>
                  <div>
                    2. Người nhận mở <strong>App ORIO</strong> trên điện thoại
                    chính chủ ➔ bấm <strong>Quét QR Bàn Giao</strong> (hoặc nhập
                    PIN 4 số) ➔ xác thực FaceID/Vân tay ➔ quét kiểm tủ Phần 1
                    &amp; đối chiếu phiếu Phần 2 (đếm ngược 2s/phiếu) đạt{" "}
                    <strong>≥ 50%</strong> ➔ PC mở khóa{" "}
                    <strong>QR &amp; PIN NGƯỜI GIAO</strong>.
                  </div>
                  <div>
                    3. Người giao soi QR #2 (hoặc nhập PIN 4 số Người giao) trên
                    PC ➔ soi vào <strong>QR 30s / Mã Động 6 Số</strong> trên máy
                    Người nhận sau khi xong 100% ➔ PC tự đăng xuất.
                  </div>
                  <div className="text-rose-700 font-bold">
                    ⚠️ Tự ý đóng cửa sổ QR khi chưa hoàn tất sẽ kích hoạt KHÓA
                    CỨNG 2B cho toàn bộ tài khoản nhân viên!
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMucTieuChot(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    disabled={dangKhoiTao}
                    onClick={() => {
                      void handleKhoiTaoHaiDienThoai();
                    }}
                    className={`px-6 py-3 rounded-2xl hover:opacity-95 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center gap-2 ${
                      mucTieuChot.laDotXuat
                        ? "bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600"
                        : "bg-gradient-to-r from-sky-600 to-indigo-600"
                    }`}
                  >
                    {mucTieuChot.laDotXuat ? (
                      <Zap className="w-4 h-4" />
                    ) : (
                      <QrCode className="w-4 h-4" />
                    )}
                    <span>
                      {dangKhoiTao
                        ? "Đang khởi tạo QR..."
                        : mucTieuChot.laDotXuat
                        ? `Mở QR Bàn Giao Đột Xuất (Ca ${mucTieuChot.ca})`
                        : `Mở Màn Hình QR Bàn Giao Ca ${mucTieuChot.ca}`}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleChotXuyenCa}
                className="flex-1 min-h-0 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between text-xs font-black shrink-0 px-1">
                  <span className="text-slate-800">
                    Tự kiểm &amp; tích chọn (stick) từng mục — không cần mở
                    camera (bắt buộc 100%):
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-xl ${
                      soMucDaTichXuyenCa === checklistChoCaChon.length
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {soMucDaTichXuyenCa}/{checklistChoCaChon.length} mục
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-3 min-h-[200px]">
                  <DanhSachChecklist4Phan
                    items={checklistChoCaChon}
                    khoMau={khoMau}
                    usersPublic={usersPublic}
                    banGiaoCa={banGiaoCa}
                    ngayBC={mucTieuChot.ngayBC}
                    boQuaQuetTuiPhan1={true}
                    checkedMap={checkedXuyenCa}
                    onToggle={(id) => {
                      setCheckedXuyenCa((prev) => ({
                        ...prev,
                        [id]: !prev[id],
                      }));
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 shrink-0">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Nhập Mật Khẩu Cá Nhân Ký Xuyên Ca *
                    </label>
                    <input
                      type="password"
                      required
                      value={matKhauXuyenCa}
                      onChange={(e) => {
                        setMatKhauXuyenCa(e.target.value);
                      }}
                      placeholder="Nhập mật khẩu tài khoản của bạn..."
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-emerald-300 bg-white text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Ghi chú xuyên ca
                    </label>
                    <input
                      type="text"
                      value={ghiChuXuyenCa}
                      onChange={(e) => {
                        setGhiChuXuyenCa(e.target.value);
                      }}
                      placeholder="VD: Trực liên tiếp Ca 1 -> Ca 2"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMucTieuChot(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={
                      dangKhoiTao ||
                      !duocPhepXuyenCa ||
                      soMucDaTichXuyenCa < checklistChoCaChon.length
                    }
                    className="px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black uppercase shadow-md"
                  >
                    {dangKhoiTao
                      ? "Đang chốt xuyên ca..."
                      : `✓ Ký Xác Nhận Chốt Xuyên Ca ${mucTieuChot.ca}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== MÀN HÌNH CHỜ 2 MÃ QR NỘI TUYẾN TRÊN PC ==================== */}
      {laNguoiGiaoDangMoQrPc && handoverState && (
        <div className="no-print fixed inset-0 z-[62] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-[28px] max-w-4xl w-full p-5 sm:p-6 border-2 border-sky-300 shadow-2xl space-y-4 max-h-[95vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black uppercase ${
                      handoverState.isEmergencyHandover
                        ? "bg-amber-500 text-slate-950"
                        : "bg-sky-100 text-sky-900"
                    }`}
                  >
                    {handoverState.isEmergencyHandover
                      ? `⚡ Bàn Giao Đột Xuất • Ca ${handoverState.shift}`
                      : `Bàn Giao 2 Điện Thoại • Ca ${handoverState.shift}`}{" "}
                    ({dinhDangNgayVN(handoverState.date)})
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-mono text-xs font-black">
                    Hết hạn QR: {dinhDangDemNguoc(conLaiQrGiay)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-600 mt-1 orio-vn-name">
                  Người giao: <strong>{handoverState.senderName}</strong> •
                  Người nhận:{" "}
                  <strong className="text-emerald-700">
                    {handoverState.verifierName || "Đang chờ quét QR..."}
                  </strong>
                </p>
              </div>

              <div className="w-full sm:w-56 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-black">
                  <span className="text-slate-600">Tiến độ kiểm đếm:</span>
                  <span
                    className={
                      handoverState.progressPct >= 50
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }
                  >
                    {handoverState.progressPct}% ({handoverState.checkedCount}/
                    {handoverState.totalCount})
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                  <div
                    className={`h-full transition-all duration-300 ${
                      handoverState.progressPct >= 100
                        ? "bg-emerald-500"
                        : handoverState.progressPct >= 50
                        ? "bg-sky-500"
                        : "bg-amber-400"
                    }`}
                    style={{
                      width: `${Math.max(4, handoverState.progressPct)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-3xl bg-sky-50/70 border-2 border-sky-300 text-center space-y-3">
                <div>
                  <span className="px-3 py-1 rounded-full bg-sky-600 text-white text-[11px] font-black uppercase">
                    Bước 1 • Dành Cho NGƯỜI NHẬN CA
                  </span>
                  <p className="text-xs font-bold text-slate-700 mt-1.5">
                    Mở <strong>App ORIO</strong> trên điện thoại chính chủ ➔ bấm{" "}
                    <strong>Quét QR Bàn Giao</strong> (hoặc bấm{" "}
                    <strong>Nhập mã PIN 4 số</strong> trên Camera).{" "}
                    <span className="text-rose-700">
                      Không dùng Camera thường hay Zalo!
                    </span>
                  </p>
                </div>

                <div className="inline-block p-3 bg-white rounded-2xl border-2 border-sky-200 shadow-sm">
                  <HinhAnhQrNoiTuyen
                    duLieu={payloadQrNguoiNhan}
                    alt="QR Người Nhận Ca (Nội tuyến)"
                    kichThuocClass="w-48 h-48"
                  />
                </div>

                <div className="bg-white rounded-2xl p-2.5 border border-sky-200">
                  <div className="text-[10px] font-black uppercase text-slate-400">
                    Mã PIN 4 Số Dự Phòng (Người nhận)
                  </div>
                  <div className="text-2xl font-black font-mono tracking-[0.35em] text-sky-900 pl-2">
                    {handoverState.receiverPin}
                  </div>
                </div>
              </div>

              <div
                className={`p-4 rounded-3xl border-2 text-center space-y-3 transition ${
                  handoverState.senderQrUnlocked
                    ? "bg-emerald-50/80 border-emerald-400"
                    : "bg-slate-100/80 border-slate-200"
                }`}
              >
                <div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-black uppercase ${
                      handoverState.senderQrUnlocked
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-400 text-white"
                    }`}
                  >
                    Bước 2 • Dành Cho NGƯỜI GIAO CA (Phương Án B)
                  </span>
                  <p className="text-xs font-bold text-slate-700 mt-1.5">
                    {handoverState.senderQrUnlocked
                      ? "ĐÃ MỞ KHÓA! Người giao bấm Quét QR Bàn Giao trong App ORIO soi mã này (hoặc nhập PIN 4 số bên dưới)."
                      : "Tự động mở khóa sau khi Người nhận kiểm đếm đạt tối thiểu 50% Checklist."}
                  </p>
                </div>

                {handoverState.senderQrUnlocked && payloadQrNguoiGiao ? (
                  <>
                    <div className="inline-block p-3 bg-white rounded-2xl border-2 border-emerald-300 shadow-sm">
                      <HinhAnhQrNoiTuyen
                        duLieu={payloadQrNguoiGiao}
                        alt="QR Người Giao Mở Camera Xác Nhận (Nội tuyến)"
                        kichThuocClass="w-48 h-48"
                      />
                    </div>
                    {handoverState.senderPin && (
                      <div className="bg-white rounded-2xl p-2.5 border border-emerald-200">
                        <div className="text-[10px] font-black uppercase text-emerald-700">
                          Mã PIN 4 Số Dự Phòng (Người giao)
                        </div>
                        <div className="text-2xl font-black font-mono tracking-[0.35em] text-emerald-950 pl-2">
                          {handoverState.senderPin}
                        </div>
                      </div>
                    )}
                    <div className="p-2.5 rounded-2xl bg-emerald-100/80 border border-emerald-300 text-[11px] font-black text-emerald-900">
                      {handoverState.status === "WAITING_SENDER_SCAN"
                        ? "✅ Người nhận đã xong 100%! Hãy quét QR #2 trên PC (nếu chưa quét) rồi soi vào QR 30s / Mã Động 6 Số trên máy Người nhận!"
                        : "📲 Mở App ORIO trên điện thoại Người giao ➔ bấm Quét QR Bàn Giao soi mã này để mở Camera xác nhận."}
                    </div>
                  </>
                ) : (
                  <div className="h-56 flex flex-col items-center justify-center p-4 rounded-2xl bg-white/70 border-2 border-dashed border-slate-300 space-y-2">
                    <Lock className="w-10 h-10 text-slate-400" />
                    <div className="text-xs font-black uppercase text-slate-600">
                      QR NGƯỜI GIAO ĐANG KHÓA ({handoverState.progressPct}% /
                      50%)
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 max-w-xs">
                      Người giao vui lòng ở lại Ngân Hàng Máu cùng kiểm tủ với
                      Người nhận cho đến khi mốc 50% mở khóa.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={dangHuyQuayLai}
                onClick={() => {
                  void handleQuayLaiKiemDem();
                }}
                className="px-4 py-3 rounded-2xl bg-sky-100 hover:bg-sky-200 disabled:opacity-50 text-sky-900 border border-sky-300 text-xs font-black uppercase flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {dangHuyQuayLai
                    ? "Đang mở lại..."
                    : "↺ Quay Lại Kiểm Đếm & Sửa Số Liệu"}
                </span>
              </button>

              <button
                type="button"
                disabled={dangKhoaThoat}
                onClick={() => {
                  void handleTuYThoatQrKhoaCung();
                }}
                className="px-4 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 border border-rose-300 text-xs font-black uppercase flex items-center justify-center gap-1.5"
              >
                <AlertOctagon className="w-4 h-4" />
                <span>
                  {dangKhoaThoat
                    ? "Đang khóa..."
                    : "✖ Tắt Cửa Sổ QR (Khóa 2B Toàn Bộ User)"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 *  2. LỚP PHỦ BÀN GIAO DI ĐỘNG (100% TRONG APP • PHƯƠNG ÁN B • PIN & OTP 30S)
 * ============================================================================ */

export function LopPhuBanGiaoDiDong() {
  const {
    auth,
    isAdmin,
    khoMau,
    usersPublic,
    banGiaoCa,
    thietBiCucBo,
    systemConfig,
    handoverState,
    setHandoverState,
    setActiveSession,
    yeuCauQrUrl,
    xoaYeuCauQrUrl,
    napYeuCauQrNoiBo,
    napMaPinBanGiaoNoiBo,
    goiApiCoToken,
    dongBoTuCloud,
    thongBao,
    dangXuatHeThong,
  } = useBoNhoUngDung();

  const [cheDoDienThoai, setCheDoDienThoai] = useState<
    | "NONE"
    | "RECEIVER_CHECKLIST"
    | "RECEIVER_SHOW_QR"
    | "SENDER_SCAN_ONLY"
    | "DONE_LOGOUT"
  >("NONE");

  const [phienMobile, setPhienMobile] =
    useState<TrangThaiBanGiao2DienThoai | null>(null);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [confirmSecret, setConfirmSecret] = useState<string>("");
  const [pinNhapTay, setPinNhapTay] = useState<string>("");
  const [dangXuLy, setDangXuLy] = useState<boolean>(false);
  const [loiDiDong, setLoiDiDong] = useState<string>("");
  const [hienKhungTuChoi, setHienKhungTuChoi] = useState<boolean>(false);
  const [lyDoTuChoiChon, setLyDoTuChoiChon] = useState<string>(
    LY_DO_TU_CHOI_NHANH[0]
  );
  const [lyDoTuChoiThem, setLyDoTuChoiThem] = useState<string>("");
  const [moCameraNguoiGiao, setMoCameraNguoiGiao] = useState<boolean>(false);
  const [moCameraQuetPcTuKhungPin, setMoCameraQuetPcTuKhungPin] =
    useState<boolean>(false);
  const [otp6NhapTay, setOtp6NhapTay] = useState<string>("");
  const [maDong6So30s, setMaDong6So30s] = useState<string>("");
  const [thongBaoHoanTat, setThongBaoHoanTat] = useState<string>("");

  const [nowMs, setNowMs] = useState<number>(() => layGioTinCay().getTime());

  const progressDebounceRef = useRef<number | null>(null);
  const inFlightMobilePollRef = useRef<boolean>(false);
  const openCamTimerRef = useRef<number | null>(null);
  const progressSeqRef = useRef<number>(0);
  const completingRef = useRef<boolean>(false);
  const daXacThucSinhTracRef = useRef<boolean>(false);
  const cheDoDienThoaiRef = useRef(cheDoDienThoai);
  cheDoDienThoaiRef.current = cheDoDienThoai;

  useEffect(() => {
    return () => {
      if (progressDebounceRef.current !== null) {
        window.clearTimeout(progressDebounceRef.current);
      }
      if (openCamTimerRef.current !== null) {
        window.clearTimeout(openCamTimerRef.current);
      }
    };
  }, []);

  const slot30sHienTai = Math.floor(nowMs / 30000);
  useEffect(() => {
    if (
      cheDoDienThoai !== "RECEIVER_SHOW_QR" ||
      !phienMobile?.qrToken ||
      !confirmSecret
    ) {
      setMaDong6So30s("");
      return;
    }
    let cancelled = false;
    void tinhMaDong6So30s(
      phienMobile.qrToken,
      confirmSecret,
      slot30sHienTai
    ).then((otp) => {
      if (!cancelled) setMaDong6So30s(otp);
    });
    return () => {
      cancelled = true;
    };
  }, [cheDoDienThoai, phienMobile?.qrToken, confirmSecret, slot30sHienTai]);

  const thucHienXacThucThietBi11 = useCallback(async (): Promise<{
    ok: boolean;
    deviceId: string;
    biometricVerified: boolean;
    message: string;
  }> => {
    if (!auth) {
      return {
        ok: false,
        deviceId: "",
        biometricVerified: false,
        message: "Chưa đăng nhập.",
      };
    }
    const devId = thietBiCucBo?.deviceId || "";
    if (!systemConfig.enforceDeviceLock || isAdmin) {
      daXacThucSinhTracRef.current = true;
      return {
        ok: true,
        deviceId: devId,
        biometricVerified: true,
        message: "OK",
      };
    }
    const bio = await xacThucSinhTracHocWebAuthn(
      auth.user.webAuthnCredId,
      auth.user.legacyMode
    );
    if (!bio.ok) {
      return {
        ok: false,
        deviceId: devId,
        biometricVerified: false,
        message: bio.message,
      };
    }
    daXacThucSinhTracRef.current = true;
    return {
      ok: true,
      deviceId: devId,
      biometricVerified: true,
      message: "OK",
    };
  }, [auth, isAdmin, thietBiCucBo?.deviceId, systemConfig.enforceDeviceLock]);

  const thucHienReceiverClaim = useCallback(
    async (qrToken: string, receiverPin: string): Promise<void> => {
      setLoiDiDong("");
      setDangXuLy(true);
      const dev = await thucHienXacThucThietBi11();
      if (!dev.ok) {
        setDangXuLy(false);
        setLoiDiDong(dev.message);
        phatAmThanhYKhoa("NGUY_HIEM");
        thongBao(dev.message, "error");
        return;
      }

      const res = await goiApiCoToken("shiftOp", {
        op: "receiver_claim",
        qrToken,
        receiverPin,
        deviceId: dev.deviceId,
        biometricVerified: dev.biometricVerified,
      });
      setDangXuLy(false);

      if (!res.ok || !res.body.handoverState) {
        const msg = String(res.body.message || "Không thể nhận Checklist.");
        setLoiDiDong(msg);
        phatAmThanhYKhoa("NGUY_HIEM");
        thongBao(msg, "error");
        return;
      }

      const st = res.body.handoverState as TrangThaiBanGiao2DienThoai;
      const secretRes = String(
        res.body.confirmSecret || st.confirmSecret || ""
      );
      const restoredCheckedMap =
        st.checkedMap && Object.keys(st.checkedMap).length > 0
          ? st.checkedMap
          : giaiNenChiSoSangCheckedMap(st.checklistItems || [], st.checkedIdx);

      completingRef.current = false;
      progressSeqRef.current = Number(st.progressSeq || 0);
      xoaYeuCauQrUrl();
      setPhienMobile(st);
      setHandoverState(st);
      setCheckedMap(restoredCheckedMap);

      // V4.3: Ép kéo khoMau mới nhất về RAM điện thoại Người nhận ngay lập tức (chống trễ 18s khi quét Phần 1)
      void dongBoTuCloud(false);

      if (st.status === "WAITING_SENDER_SCAN" && secretRes) {
        setConfirmSecret(secretRes);
        setNowMs(layGioTinCay().getTime());
        setCheDoDienThoai("RECEIVER_SHOW_QR");
        phatAmThanhYKhoa("THANH_CONG");
        thongBao(
          "Đã khôi phục mã QR & Mã Động 6 Số 30 giây — Đưa cho Người giao quét ngay!",
          "success"
        );
        return;
      }

      setCheDoDienThoai("RECEIVER_CHECKLIST");
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        st.isEmergencyHandover
          ? `⚡ Đã mở Checklist Bàn Giao Đột Xuất Ca ${st.shift}. Tích đạt 50% sẽ mở QR cho Người giao!`
          : `Đã mở Checklist 4 Phần Ca ${st.shift}. Tích đạt 50% sẽ mở QR cho Người giao!`,
        "success"
      );
    },
    [
      thucHienXacThucThietBi11,
      goiApiCoToken,
      xoaYeuCauQrUrl,
      setHandoverState,
      dongBoTuCloud,
      thongBao,
    ]
  );

  const thucHienSenderClaim = useCallback(
    async (
      senderSecret?: string,
      senderPin?: string,
      qrToken?: string
    ): Promise<void> => {
      setLoiDiDong("");
      setDangXuLy(true);
      const dev = await thucHienXacThucThietBi11();
      if (!dev.ok) {
        setDangXuLy(false);
        setLoiDiDong(dev.message);
        phatAmThanhYKhoa("NGUY_HIEM");
        thongBao(dev.message, "error");
        return;
      }

      const res = await goiApiCoToken("shiftOp", {
        op: "sender_claim_scan",
        senderSecret: senderSecret || "",
        senderPin: senderPin || "",
        qrToken: qrToken || "",
        deviceId: dev.deviceId,
        biometricVerified: dev.biometricVerified,
      });
      setDangXuLy(false);

      if (!res.ok || !res.body.handoverState) {
        const msg = String(
          res.body.message || "Không thể mở Camera xác nhận cho Người giao."
        );
        setLoiDiDong(msg);
        phatAmThanhYKhoa("NGUY_HIEM");
        thongBao(msg, "error");
        return;
      }

      const st = res.body.handoverState as TrangThaiBanGiao2DienThoai;
      xoaYeuCauQrUrl();
      setPhienMobile(st);
      setHandoverState(st);
      setOtp6NhapTay("");
      setCheDoDienThoai("SENDER_SCAN_ONLY");
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        "Đã xác thực bước 50% của Người giao! Đang mở Camera soi QR 30s trên điện thoại Người nhận...",
        "success"
      );

      if (openCamTimerRef.current !== null) {
        window.clearTimeout(openCamTimerRef.current);
      }
      openCamTimerRef.current = window.setTimeout(() => {
        setMoCameraNguoiGiao(true);
      }, 420);
    },
    [
      thucHienXacThucThietBi11,
      goiApiCoToken,
      xoaYeuCauQrUrl,
      setHandoverState,
      thongBao,
    ]
  );

  // Zero-Sheet Polling đệ quy cho RECEIVER_SHOW_QR, RECEIVER_CHECKLIST và SENDER_SCAN_ONLY
  useEffect(() => {
    if (
      cheDoDienThoai !== "RECEIVER_SHOW_QR" &&
      cheDoDienThoai !== "RECEIVER_CHECKLIST" &&
      cheDoDienThoai !== "SENDER_SCAN_ONLY"
    ) {
      return;
    }

    let cancelled = false;
    let pollTimeoutId: number | null = null;
    const intervalMs = cheDoDienThoai === "RECEIVER_CHECKLIST" ? 4000 : 2500;

    const secId =
      cheDoDienThoai === "RECEIVER_SHOW_QR"
        ? window.setInterval(() => {
            setNowMs(layGioTinCay().getTime());
          }, 1000)
        : null;

    const chayMotVongPollMobile = async (): Promise<void> => {
      if (cancelled || inFlightMobilePollRef.current) return;
      inFlightMobilePollRef.current = true;
      try {
        const res = await goiApiCoToken("shiftOp", { op: "status" });
        if (cancelled) return;
        const errCode = String(res.body.code || "");
        if (errCode === "AUTH_HANDOVER_COMPLETED") {
          phatAmThanhYKhoa("THANH_CONG");
          setActiveSession(null);
          setCheDoDienThoai("DONE_LOGOUT");
          setThongBaoHoanTat(
            "Bàn giao ca đã hoàn tất 100%! PC đã tự động đăng xuất."
          );
          return;
        }
        if (res.ok) {
          const remote =
            (res.body.handoverState as TrangThaiBanGiao2DienThoai | null) ||
            null;
          if (remote) {
            setPhienMobile((prev) =>
              prev
                ? {
                    ...remote,
                    checklistItems:
                      remote.checklistItems && remote.checklistItems.length > 0
                        ? remote.checklistItems
                        : prev.checklistItems,
                  }
                : remote
            );
            setHandoverState(remote);
          }
          if (remote && remote.status === "ACCEPTED") {
            phatAmThanhYKhoa("THANH_CONG");
            setActiveSession(null);
            setCheDoDienThoai("DONE_LOGOUT");
            setThongBaoHoanTat(
              remote.isEmergencyHandover
                ? `⚡ Bàn giao đột xuất ngày ${dinhDangNgayVN(
                    remote.date
                  )} đã hoàn tất 100%! Bạn mặc định trở thành người trực xuyên ca duy nhất hôm nay đến 06:30 sáng hôm sau.`
                : `Bàn giao Ca ${remote.shift} (${dinhDangNgayVN(
                    remote.date
                  )}) đã hoàn tất 100%! Hãy đăng xuất điện thoại và đăng nhập PC để làm việc (xem biểu mẫu A5 BM.02 nếu là Ca 4).`
            );
            return;
          }
          if (
            !remote ||
            remote.status === "EXPIRED" ||
            remote.status === "REJECTED" ||
            remote.status === "ABORTED_LOCKED"
          ) {
            if (progressDebounceRef.current !== null) {
              window.clearTimeout(progressDebounceRef.current);
              progressDebounceRef.current = null;
            }
            phatAmThanhYKhoa("CANH_BAO");
            setCheDoDienThoai("NONE");
            setPhienMobile(null);
            setHandoverState(null);
            thongBao(
              remote?.status === "EXPIRED"
                ? "⏰ Phiên QR bàn giao đã hết hạn 12 phút. Vui lòng quét mã QR mới trên PC!"
                : "⚠️ Phiên bàn giao đã bị hủy hoặc quay lại kiểm đếm từ máy PC.",
              "warning"
            );
            return;
          }
        }
      } finally {
        inFlightMobilePollRef.current = false;
        if (!cancelled) {
          pollTimeoutId = window.setTimeout(() => {
            void chayMotVongPollMobile();
          }, intervalMs);
        }
      }
    };

    pollTimeoutId = window.setTimeout(() => {
      void chayMotVongPollMobile();
    }, intervalMs);

    return () => {
      cancelled = true;
      if (secId !== null) window.clearInterval(secId);
      if (pollTimeoutId !== null) window.clearTimeout(pollTimeoutId);
    };
  }, [
    cheDoDienThoai,
    goiApiCoToken,
    setHandoverState,
    setActiveSession,
    thongBao,
  ]);

  const handleToggleChecklistItem = (itemId: string): void => {
    if (completingRef.current) return;
    const nextMap: Record<string, boolean> = {
      ...checkedMap,
      [itemId]: !checkedMap[itemId],
    };
    setCheckedMap(nextMap);

    const items = phienMobile?.checklistItems || [];
    const total = Math.max(1, items.length);
    const checkedIdx = nenCheckedMapSangChiSo(items, nextMap);
    const nextSeq = progressSeqRef.current + 1;
    progressSeqRef.current = nextSeq;

    if (progressDebounceRef.current !== null) {
      window.clearTimeout(progressDebounceRef.current);
    }
    progressDebounceRef.current = window.setTimeout(() => {
      progressDebounceRef.current = null;
      if (
        completingRef.current ||
        cheDoDienThoaiRef.current !== "RECEIVER_CHECKLIST"
      ) {
        return;
      }
      void (async () => {
        const res = await goiApiCoToken("shiftOp", {
          op: "receiver_progress",
          checkedIdx,
          totalCount: total,
          progressSeq: nextSeq,
        });
        if (
          completingRef.current ||
          cheDoDienThoaiRef.current !== "RECEIVER_CHECKLIST" ||
          nextSeq < progressSeqRef.current
        ) {
          return;
        }
        if (!res.ok) {
          const code = String(res.body.code || "");
          if (code === "QR_CLOSED" || code === "FORBIDDEN") {
            phatAmThanhYKhoa("CANH_BAO");
            setCheDoDienThoai("NONE");
            setPhienMobile(null);
            setHandoverState(null);
            thongBao(
              String(
                res.body.message ||
                  "Phiên bàn giao đã bị hủy hoặc hết hạn từ máy PC!"
              ),
              "warning"
            );
          }
          return;
        }
        if (res.body.handoverState && !res.body.ignored) {
          const updated = res.body.handoverState as TrangThaiBanGiao2DienThoai;
          setPhienMobile((prev) =>
            prev
              ? {
                  ...updated,
                  checklistItems:
                    updated.checklistItems && updated.checklistItems.length > 0
                      ? updated.checklistItems
                      : prev.checklistItems,
                }
              : updated
          );
          setHandoverState(updated);
        }
      })();
    }, 450);
  };

  const handleHoanThanh100Checklist = async (): Promise<void> => {
    if (!phienMobile) return;
    if (progressDebounceRef.current !== null) {
      window.clearTimeout(progressDebounceRef.current);
      progressDebounceRef.current = null;
    }

    completingRef.current = true;
    progressSeqRef.current += 1000;
    setDangXuLy(true);
    const res = await goiApiCoToken("shiftOp", {
      op: "receiver_complete",
      checkedMap,
    });
    setDangXuLy(false);

    if (!res.ok) {
      completingRef.current = false;
      const code = String(res.body.code || "");
      if (code === "QR_CLOSED" || code === "FORBIDDEN") {
        setCheDoDienThoai("NONE");
        setPhienMobile(null);
        setHandoverState(null);
      }
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(String(res.body.message || "Chưa đủ 100% kiểm đếm."), "error");
      return;
    }

    const secret = String(res.body.confirmSecret || "");
    if (res.body.handoverState) {
      const updated = res.body.handoverState as TrangThaiBanGiao2DienThoai;
      setPhienMobile(updated);
      setHandoverState(updated);
    }
    setConfirmSecret(secret);
    setNowMs(layGioTinCay().getTime());
    setCheDoDienThoai("RECEIVER_SHOW_QR");
    phatAmThanhYKhoa("THANH_CONG");
    thongBao(
      "Đã phát mã QR & Mã Động 6 Số (30 giây). Đưa màn hình điện thoại cho Người giao xác nhận!",
      "success"
    );
  };

  const handleTuChoiBanGiao = async (): Promise<void> => {
    if (!phienMobile) return;
    const themNfc = chuanHoaChuoiVN(lyDoTuChoiThem).trim();
    const lyDoFinal = themNfc
      ? `${lyDoTuChoiChon} (${themNfc})`
      : lyDoTuChoiChon;
    if (
      !window.confirm(
        `Xác nhận TỪ CHỐI nhận bàn giao Ca ${phienMobile.shift} và mở khóa lại để Người giao sửa số liệu trên PC?`
      )
    ) {
      return;
    }
    setDangXuLy(true);
    const res = await goiApiCoToken("shiftOp", {
      op: "receiver_reject",
      reason: lyDoFinal,
    });
    setDangXuLy(false);
    if (res.ok) {
      setCheDoDienThoai("NONE");
      setPhienMobile(null);
      setHandoverState(null);
      thongBao(
        "Đã từ chối nhận bàn giao và mở khóa ca trực. Phiên điện thoại đang đăng xuất an toàn.",
        "info"
      );
      await dangXuatHeThong();
    } else {
      thongBao(String(res.body.message || "Lỗi gửi từ chối."), "error");
    }
  };

  const guiXacNhanHoanTatNguoiGiao = async (opts: {
    scannedCode?: string;
    confirmOtp6?: string;
  }): Promise<void> => {
    setMoCameraNguoiGiao(false);
    setDangXuLy(true);
    setLoiDiDong("");

    let devId = thietBiCucBo?.deviceId || "";
    if (!daXacThucSinhTracRef.current) {
      const dev = await thucHienXacThucThietBi11();
      if (!dev.ok) {
        setDangXuLy(false);
        setLoiDiDong(dev.message);
        phatAmThanhYKhoa("NGUY_HIEM");
        return;
      }
      devId = dev.deviceId;
    }

    const res = await goiApiCoToken("shiftOp", {
      op: "sender_confirm_scan",
      ...(opts.scannedCode ? { scannedCode: opts.scannedCode.trim() } : {}),
      ...(opts.confirmOtp6 ? { confirmOtp6: opts.confirmOtp6.trim() } : {}),
      deviceId: devId,
      biometricVerified: true,
    });

    if (res.ok) {
      setDangXuLy(false);
      setActiveSession(null);
      phatAmThanhYKhoa("THANH_CONG");
      setCheDoDienThoai("DONE_LOGOUT");
      setThongBaoHoanTat(
        String(
          res.body.message ||
            "Xác nhận bàn giao 2 điện thoại thành công! PC đã tự động đăng xuất."
        )
      );
      return;
    }

    const errCode = String(res.body.code || "");
    if (errCode === "AUTH_HANDOVER_COMPLETED") {
      setDangXuLy(false);
      setActiveSession(null);
      phatAmThanhYKhoa("THANH_CONG");
      setCheDoDienThoai("DONE_LOGOUT");
      setThongBaoHoanTat(
        "Xác nhận bàn giao 2 điện thoại thành công! PC đã tự động đăng xuất."
      );
      return;
    }

    if (errCode === "NETWORK" || errCode === "NOT_READY") {
      const checkRes = await goiApiCoToken("shiftOp", { op: "status" });
      setDangXuLy(false);
      const remoteHo =
        (checkRes.body.handoverState as TrangThaiBanGiao2DienThoai | null) ||
        null;
      if (
        String(checkRes.body.code || "") === "AUTH_HANDOVER_COMPLETED" ||
        remoteHo?.status === "ACCEPTED"
      ) {
        setActiveSession(null);
        phatAmThanhYKhoa("THANH_CONG");
        setCheDoDienThoai("DONE_LOGOUT");
        setThongBaoHoanTat(
          "Xác nhận bàn giao 2 điện thoại thành công! PC đã tự động đăng xuất."
        );
        return;
      }
    } else {
      setDangXuLy(false);
    }

    const msg = String(
      res.body.message ||
        "Mã xác nhận không hợp lệ hoặc đã hết hạn 30 giây. Hãy quét lại QR mới hoặc nhập Mã Động 6 Số!"
    );
    setLoiDiDong(msg);
    phatAmThanhYKhoa("NGUY_HIEM");
    thongBao(msg, "error");
  };

  if (!auth || auth.mustChange) return null;

  /* ==================== THẺ XÁC THỰC USER GESTURE 1 CHẠM (FACEID/VÂN TAY) ==================== */
  if (cheDoDienThoai === "NONE" && yeuCauQrUrl) {
    const laNguoiNhanQr = yeuCauQrUrl.loai === "RECEIVER";
    const dungSinhTracHoc = Boolean(
      systemConfig.enforceDeviceLock &&
        !isAdmin &&
        !auth.user.legacyMode &&
        Boolean(auth.user.webAuthnCredId) &&
        thietBiCucBo?.hoTroWebAuthn
    );

    return (
      <div className="no-print fixed inset-0 z-[71] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4">
        <div className="bg-white rounded-[28px] max-w-md w-full p-6 border-2 border-emerald-400 shadow-2xl text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center mx-auto shadow-lg">
            {dungSinhTracHoc ? (
              <Fingerprint className="w-9 h-9" />
            ) : (
              <ShieldCheck className="w-9 h-9" />
            )}
          </div>

          <div className="space-y-1.5">
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-black uppercase">
              {laNguoiNhanQr
                ? "Bước 1 • QR / PIN Người Nhận Ca"
                : "Bước 2 • QR / PIN Người Giao Ca (Phương Án B)"}
            </span>
            <h3 className="text-base font-black uppercase text-slate-900 pt-1">
              {laNguoiNhanQr
                ? "Xác Thực Thiết Bị Chính Chủ Để Mở Checklist"
                : "Xác Thực Thiết Bị Chính Chủ Để Mở Camera"}
            </h3>
            <p className="text-xs font-semibold text-slate-600 leading-relaxed orio-vn-name">
              Tài khoản đang dùng: <strong>{auth.user.name}</strong>.{" "}
              {dungSinhTracHoc
                ? "Chạm nút bên dưới để kích hoạt FaceID / Vân tay đúng chuẩn bảo mật iOS & Android."
                : "Chạm nút bên dưới để xác thực thiết bị chính chủ 1–1 và tiếp tục bàn giao."}
            </p>
          </div>

          {loiDiDong && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold text-left flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{loiDiDong}</span>
            </div>
          )}

          <button
            type="button"
            disabled={dangXuLy}
            onClick={() => {
              moKhoaAmThanhYKhoa();
              if (laNguoiNhanQr) {
                void thucHienReceiverClaim(
                  yeuCauQrUrl.qrToken,
                  yeuCauQrUrl.pin || ""
                );
              } else {
                void thucHienSenderClaim(
                  yeuCauQrUrl.senderSecret,
                  yeuCauQrUrl.senderPin,
                  yeuCauQrUrl.qrToken
                );
              }
            }}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-sky-600 hover:opacity-95 disabled:opacity-50 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            {dungSinhTracHoc ? (
              <Fingerprint className="w-5 h-5" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
            <span>
              {dangXuLy
                ? "Đang xác thực thiết bị..."
                : laNguoiNhanQr
                ? dungSinhTracHoc
                  ? "Chạm FaceID / Vân Tay Mở Checklist"
                  : "Xác Nhận & Mở Checklist 4 Phần"
                : dungSinhTracHoc
                ? "Chạm FaceID / Vân Tay Mở Camera"
                : "Xác Nhận & Mở Camera Quét Mã"}
            </span>
          </button>

          <button
            type="button"
            disabled={dangXuLy}
            onClick={() => {
              setLoiDiDong("");
              xoaYeuCauQrUrl();
            }}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold"
          >
            Hủy mã vừa nhập
          </button>
        </div>
      </div>
    );
  }

  if (cheDoDienThoai === "DONE_LOGOUT") {
    return (
      <div className="no-print fixed inset-0 z-[72] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-6 border-4 border-emerald-400 shadow-2xl text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h3 className="text-lg font-black uppercase text-slate-900">
            Hoàn Tất Bàn Giao 100%!
          </h3>
          <p className="text-xs font-semibold text-slate-600 leading-relaxed">
            {thongBaoHoanTat}
          </p>
          <button
            type="button"
            onClick={() => {
              setCheDoDienThoai("NONE");
              setPhienMobile(null);
              void dangXuatHeThong();
            }}
            className="w-full py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg"
          >
            <LogOut className="w-4 h-4" /> Đăng Xuất Khỏi Điện Thoại Ngay
          </button>
        </div>
      </div>
    );
  }

  /* ==================== MÀN HÌNH CHECKLIST 4 PHẦN TRÊN ĐIỆN THOẠI NGƯỜI NHẬN ==================== */
  if (cheDoDienThoai === "RECEIVER_CHECKLIST" && phienMobile) {
    const items = phienMobile.checklistItems;
    const total = items.length;
    const checkedCnt = items.filter((it) => Boolean(checkedMap[it.id])).length;
    const pct = total > 0 ? Math.round((checkedCnt / total) * 100) : 0;
    const du100 = total > 0 && checkedCnt === total;

    return (
      <div className="no-print fixed inset-0 z-[70] bg-gradient-to-b from-[#F0F9FF] via-[#F8FAFC] to-[#FFF1F5] flex flex-col overflow-hidden">
        <div className="bg-gradient-to-r from-[#E0F2FE] via-[#F5F3FF] to-[#FCE7F3] px-4 pb-3 pt-[max(0.85rem,env(safe-area-inset-top))] border-b-2 border-sky-200/90 shadow-sm shrink-0">
          <div className="max-w-xl mx-auto space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`px-3 py-1 rounded-xl text-xs font-black uppercase shadow-sm ${
                  phienMobile.isEmergencyHandover
                    ? "bg-gradient-to-r from-amber-500 to-rose-600 text-white"
                    : "bg-gradient-to-r from-sky-600 to-indigo-600 text-white"
                }`}
              >
                {phienMobile.isEmergencyHandover
                  ? `⚡ Đột Xuất • Ca ${phienMobile.shift}`
                  : `Checklist BM.02 • Ca ${phienMobile.shift}`}{" "}
                ({dinhDangNgayVN(phienMobile.date)})
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 text-xs font-black text-indigo-900 shadow-sm">
                {checkedCnt}/{total} ({pct}%)
              </span>
            </div>

            <div className="text-xs font-bold text-slate-700 flex items-center justify-between gap-2 orio-vn-name">
              <span className="truncate">
                Giao:{" "}
                <strong className="text-slate-900">
                  {phienMobile.senderName}
                </strong>
              </span>
              <span className="text-emerald-800 truncate">
                Nhận: <strong>{auth.user.name}</strong>
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-white overflow-hidden border border-sky-200 shadow-inner">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  du100
                    ? "bg-gradient-to-r from-emerald-400 to-teal-500"
                    : pct >= 50
                    ? "bg-gradient-to-r from-sky-400 to-indigo-500"
                    : "bg-gradient-to-r from-amber-400 to-orange-400"
                }`}
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>

            <div className="text-[11px] font-black text-center">
              {pct >= 50 ? (
                <span className="text-emerald-700">
                  🔓 Đã đạt ≥ 50% — QR &amp; PIN NGƯỜI GIAO đã mở khóa trên màn
                  hình PC!
                </span>
              ) : (
                <span className="text-amber-800">
                  👉 Quét 1 túi thật ở Phần 1 &amp; kiểm phiếu (2s/phiếu) ở Phần
                  2 — đạt 50% sẽ mở QR Người giao
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="max-w-xl mx-auto pb-8">
            <DanhSachChecklist4Phan
              items={items}
              khoMau={khoMau}
              usersPublic={usersPublic}
              banGiaoCa={banGiaoCa}
              ngayBC={phienMobile.date}
              checkedMap={checkedMap}
              onToggle={handleToggleChecklistItem}
            />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-md border-t-2 border-sky-200 p-3.5 pb-[max(0.9rem,env(safe-area-inset-bottom))] shrink-0 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
          <div className="max-w-xl mx-auto space-y-2">
            {hienKhungTuChoi ? (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 space-y-2">
                <div className="flex items-center justify-between text-xs font-black text-rose-900">
                  <span>Chọn lý do không nhận bàn giao:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHienKhungTuChoi(false);
                    }}
                    className="text-slate-500 underline text-[11px]"
                  >
                    Đóng
                  </button>
                </div>
                {LY_DO_TU_CHOI_NHANH.map((ld) => (
                  <button
                    key={ld}
                    type="button"
                    onClick={() => {
                      setLyDoTuChoiChon(ld);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold border ${
                      lyDoTuChoiChon === ld
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {ld}
                  </button>
                ))}
                <input
                  type="text"
                  value={lyDoTuChoiThem}
                  onChange={(e) => {
                    setLyDoTuChoiThem(e.target.value);
                  }}
                  placeholder="Ghi chú chi tiết thêm (nếu có)..."
                  className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white text-xs font-bold"
                />
                <button
                  type="button"
                  disabled={dangXuLy}
                  onClick={() => {
                    void handleTuChoiBanGiao();
                  }}
                  className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-black uppercase"
                >
                  Xác Nhận Từ Chối &amp; Mở Khóa Cho PC Sửa
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!du100 || dangXuLy}
                  onClick={() => {
                    void handleHoanThanh100Checklist();
                  }}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-95 disabled:opacity-40 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2 transition"
                >
                  <QrCode className="w-4 h-4" />
                  <span>
                    {du100
                      ? dangXuLy
                        ? "Đang phát QR Xác Nhận..."
                        : "Hoàn Thành 100% ➔ Hiện QR & Mã Động 30s"
                      : `Tích đủ ${checkedCnt}/${total} mục để mở khóa nút Hoàn thành`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHienKhungTuChoi(true);
                  }}
                  className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black uppercase"
                >
                  ❌ Không Nhận Bàn Giao (Mở khóa sửa)
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== MÀN HÌNH HIỂN THỊ QR 30S + MÃ ĐỘNG 6 SỐ 30S TRÊN MÁY NGƯỜI NHẬN ==================== */
  if (cheDoDienThoai === "RECEIVER_SHOW_QR" && phienMobile && confirmSecret) {
    const giayConLaiTrongChuKy = 30 - (Math.floor(nowMs / 1000) % 30);
    const chuoiQrXacNhan = `ORIO_CONFIRM|${phienMobile.qrToken}|${confirmSecret}|${slot30sHienTai}`;

    return (
      <div className="no-print fixed inset-0 z-[70] bg-gradient-to-br from-emerald-50 via-sky-50 to-indigo-50 flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white rounded-[28px] max-w-md w-full p-5 sm:p-6 border-4 border-emerald-400 shadow-2xl text-center space-y-3.5">
          <div className="space-y-1">
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase">
              {phienMobile.isEmergencyHandover
                ? `⚡ Đột Xuất 100% • Ca ${phienMobile.shift}`
                : `Đã Kiểm Đếm 100% • Ca ${phienMobile.shift}`}
            </span>
            <h3 className="text-lg font-black uppercase text-slate-900">
              Đưa Mã Này Cho Người Giao Xác Nhận!
            </h3>
            <p className="text-xs font-semibold text-slate-600 orio-vn-name">
              Người giao (<strong>{phienMobile.senderName}</strong>) dùng App
              ORIO trên điện thoại chính chủ soi mã QR bên dưới (hoặc nhập Mã
              Động 6 Số dự phòng).
            </p>
          </div>

          <div className="inline-block p-3 bg-white rounded-3xl border-4 border-slate-900 shadow-lg">
            <HinhAnhQrNoiTuyen
              duLieu={chuoiQrXacNhan}
              alt="QR Xác Nhận Hoàn Tất 30s (Nội tuyến)"
              kichThuocClass="w-48 h-48"
            />
          </div>

          <div className="p-3 rounded-2xl bg-indigo-50 border-2 border-indigo-300 space-y-1">
            <div className="text-[10px] font-black uppercase text-indigo-800">
              Mã Xác Nhận Động 6 Số (Dự Phòng Nếu Camera Mờ)
            </div>
            <div className="text-3xl font-black font-mono tracking-[0.28em] text-indigo-950 pl-2">
              {maDong6So30s || "••••••"}
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950 flex items-center justify-between">
            <span>🔄 Tự động đổi mã mới chống chụp ảnh sau:</span>
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-mono text-sm font-black">
              {giayConLaiTrongChuKy}s
            </span>
          </div>

          <div className="text-[11px] font-semibold text-slate-400">
            Màn hình này sẽ tự báo hoàn tất ngay khi Người giao xác nhận xong...
          </div>
        </div>
      </div>
    );
  }

  /* ==================== MÀN HÌNH NGƯỜI GIAO QUÉT QR 30S HOẶC NHẬP MÃ ĐỘNG 6 SỐ ==================== */
  if (cheDoDienThoai === "SENDER_SCAN_ONLY" && phienMobile) {
    const sanSangChot = phienMobile.status === "WAITING_SENDER_SCAN";

    return (
      <div className="no-print fixed inset-0 z-[70] bg-gradient-to-br from-indigo-50 via-sky-50 to-emerald-50 flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white rounded-[28px] max-w-md w-full p-5 sm:p-6 border-4 border-indigo-400 shadow-2xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
            <Camera className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-900 text-[11px] font-black uppercase">
              {phienMobile.isEmergencyHandover
                ? `⚡ Đột Xuất • Người Giao Ca ${phienMobile.shift}`
                : `Đã Xác Thực Bước 50% • Người Giao Ca ${phienMobile.shift}`}
            </span>
            <h3 className="text-lg font-black uppercase text-slate-900">
              {sanSangChot
                ? "Quét Mã Xác Nhận Trên Điện Thoại Người Nhận"
                : `Đang Chờ ${
                    phienMobile.verifierName || "Người nhận"
                  } Đạt 100%`}
            </h3>
            <p className="text-xs font-semibold text-slate-600 orio-vn-name">
              Tài khoản: <strong>{auth.user.name}</strong> • Người nhận:{" "}
              <strong className="text-emerald-700">
                {phienMobile.verifierName || "Đang kiểm đếm"}
              </strong>{" "}
              ({phienMobile.progressPct}%)
            </p>
          </div>

          {loiDiDong && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold">
              {loiDiDong}
            </div>
          )}

          <button
            type="button"
            disabled={dangXuLy}
            onClick={() => {
              moKhoaAmThanhYKhoa();
              setMoCameraNguoiGiao(true);
            }}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:opacity-95 disabled:opacity-50 text-white text-sm font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2"
          >
            <Camera className="w-5 h-5" />
            <span>
              {dangXuLy
                ? "Đang xác nhận bàn giao..."
                : "Mở Camera Quét Mã Người Nhận"}
            </span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean6 = otp6NhapTay.replace(/\D/g, "").slice(0, 6);
              if (clean6.length !== 6) {
                setLoiDiDong(
                  "Vui lòng nhập đủ 6 chữ số động trên điện thoại Người nhận!"
                );
                return;
              }
              void guiXacNhanHoanTatNguoiGiao({ confirmOtp6: clean6 });
            }}
            className="pt-3 border-t border-slate-200 space-y-2"
          >
            <div className="text-[11px] font-black uppercase text-indigo-900 flex items-center justify-center gap-1.5">
              <Keyboard className="w-4 h-4 text-indigo-600" />
              <span>Camera Lỗi? Nhập Mã Động 6 Số Máy Người Nhận</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp6NhapTay}
                onChange={(e) => {
                  setOtp6NhapTay(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (loiDiDong) setLoiDiDong("");
                }}
                placeholder="6 chữ số..."
                className="flex-1 px-3 py-2.5 rounded-xl border-2 border-indigo-300 text-center text-xl font-mono font-black tracking-[0.25em] text-slate-900 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={dangXuLy || otp6NhapTay.length !== 6}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black uppercase shrink-0"
              >
                Chốt Ca
              </button>
            </div>
          </form>

          <button
            type="button"
            onClick={() => {
              setCheDoDienThoai("NONE");
              setPhienMobile(null);
            }}
            className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold"
          >
            Thu gọn tạm thời
          </button>
        </div>

        <MayQuetMaVach
          dangMo={moCameraNguoiGiao}
          tieuDe="Soi Vào QR Xác Nhận Trên Máy Người Nhận"
          moTa="Đưa khung ngắm vào mã QR xoay vòng 30 giây đang hiển thị trên màn hình điện thoại Người nhận — Hoặc bấm Nhập mã động 6 số."
          cheDoLienTuc={false}
          cheDoMacDinh="QR"
          tatAmMacDinh={true}
          nhapMaDuPhong={{
            nhanNut: "Nhập mã động 6 số",
            tieuDe: "Nhập Mã Xác Nhận Động 6 Số",
            moTa: "Nhập 6 chữ số đang đếm ngược 30 giây trên màn hình điện thoại của Người nhận ca.",
            doDai: 6,
            placeholder: "••••••",
            chiSo: true,
            onXacNhanMa: (otp6) => {
              void guiXacNhanHoanTatNguoiGiao({ confirmOtp6: otp6 });
            },
          }}
          onQuetThanhCong={(code) => {
            void guiXacNhanHoanTatNguoiGiao({ scannedCode: code });
          }}
          onDong={() => {
            setMoCameraNguoiGiao(false);
          }}
        />
      </div>
    );
  }

  /* ==================== KHUNG NHẬP PIN / MỞ CAMERA QUÉT QR / KHÔI PHỤC CHECKLIST ==================== */
  if (
    handoverState &&
    (handoverState.status === "WAITING_RECEIVER" ||
      handoverState.status === "RECEIVER_CHECKING" ||
      handoverState.status === "WAITING_SENDER_SCAN")
  ) {
    const laNguoiGiao = kiemTraCungNguoiDung(
      handoverState.senderId,
      handoverState.senderName,
      auth.user.id,
      auth.user.name
    );

    const laChinhNguoiNhanQuayLai =
      Boolean(handoverState.verifierId) &&
      kiemTraCungNguoiDung(
        handoverState.verifierId,
        handoverState.verifierName,
        auth.user.id,
        auth.user.name
      );

    const nenHienLopPhu = !laNguoiGiao && (!isAdmin || laChinhNguoiNhanQuayLai);

    if (nenHienLopPhu) {
      const daCoNguoiNhanKhac =
        Boolean(handoverState.verifierId) && !laChinhNguoiNhanQuayLai;

      return (
        <div className="no-print fixed inset-0 z-[69] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-md w-full p-6 border-2 border-amber-300 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              {daCoNguoiNhanKhac ? (
                <Lock className="w-7 h-7" />
              ) : (
                <KeyRound className="w-7 h-7" />
              )}
            </div>

            {daCoNguoiNhanKhac ? (
              <>
                <div className="space-y-1.5">
                  <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black uppercase">
                    Phiên Bàn Giao Đang Khóa Chặt
                  </span>
                  <h3 className="text-base font-black uppercase text-slate-900">
                    Ca {handoverState.shift} Đang Được Bàn Giao!
                  </h3>
                  <p className="text-xs font-semibold text-slate-600 leading-relaxed orio-vn-name">
                    Hiện đồng nghiệp <strong>{handoverState.senderName}</strong>{" "}
                    đang bàn giao Ca {handoverState.shift} cho{" "}
                    <strong className="text-emerald-700">
                      {handoverState.verifierName}
                    </strong>{" "}
                    (Tiến độ: {handoverState.progressPct}%). Tài khoản thứ 3 tạm
                    thời không thể can thiệp hay truy cập kho máu cho đến khi
                    hoàn tất.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void dongBoTuCloud(true);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-sky-100 text-sky-900 text-xs font-black uppercase"
                  >
                    ↻ Kiểm tra lại
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void dangXuatHeThong();
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-black uppercase"
                  >
                    Đăng xuất
                  </button>
                </div>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void thucHienReceiverClaim(
                    laChinhNguoiNhanQuayLai ? handoverState.qrToken : "",
                    pinNhapTay
                  );
                }}
                className="space-y-3.5"
              >
                <div className="space-y-1">
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-black uppercase ${
                      handoverState.isEmergencyHandover
                        ? "bg-amber-500 text-slate-950"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {handoverState.isEmergencyHandover
                      ? `⚡ Chờ Nhận Bàn Giao Đột Xuất • Ca ${handoverState.shift}`
                      : `Chờ Nhận Bàn Giao Ca ${handoverState.shift}`}{" "}
                    ({dinhDangNgayVN(handoverState.date)})
                  </span>
                  <h3 className="text-base font-black uppercase text-slate-900 pt-1">
                    {laChinhNguoiNhanQuayLai
                      ? handoverState.status === "WAITING_SENDER_SCAN"
                        ? "Khôi Phục Mã QR & Mã Động 30 Giây"
                        : "Tiếp Tục Bảng Checklist 4 Phần"
                      : "Quét QR Hoặc Nhập PIN 4 Số Mở Checklist"}
                  </h3>
                  <p className="text-xs font-semibold text-slate-600 orio-vn-name">
                    Người giao: <strong>{handoverState.senderName}</strong> •
                    Xác thực bằng thiết bị chính chủ 1–1
                  </p>
                </div>

                {loiDiDong && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-1.5 text-left">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{loiDiDong}</span>
                  </div>
                )}

                {!laChinhNguoiNhanQuayLai && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        moKhoaAmThanhYKhoa();
                        setMoCameraQuetPcTuKhungPin(true);
                      }}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:opacity-95 text-white text-xs sm:text-sm font-black uppercase shadow-md flex items-center justify-center gap-2"
                    >
                      <Camera className="w-5 h-5" /> Mở Camera Quét QR Trên PC
                    </button>

                    <div className="text-[11px] font-bold text-slate-400">
                      — Hoặc nhập mã PIN 4 số dự phòng bên dưới QR trên PC —
                    </div>

                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={pinNhapTay}
                      onChange={(e) => {
                        setPinNhapTay(
                          e.target.value.replace(/\D/g, "").slice(0, 4)
                        );
                      }}
                      placeholder="••••"
                      className="w-full py-3 rounded-2xl border-2 border-sky-400 text-center text-3xl font-black tracking-[0.4em] font-mono text-slate-900 focus:outline-none"
                    />
                  </>
                )}

                <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-indigo-700">
                  {thietBiCucBo?.hoTroWebAuthn ? (
                    <Fingerprint className="w-4 h-4" />
                  ) : (
                    <Smartphone className="w-4 h-4" />
                  )}
                  <span>
                    Hệ thống sẽ kiểm tra đúng thiết bị chính chủ của{" "}
                    {auth.user.name}
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void dangXuatHeThong();
                    }}
                    className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-black uppercase"
                  >
                    Đăng xuất
                  </button>
                  <button
                    type="submit"
                    disabled={
                      dangXuLy ||
                      (!laChinhNguoiNhanQuayLai && pinNhapTay.length < 4)
                    }
                    className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase shadow-md flex items-center justify-center gap-1"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {dangXuLy
                        ? "Đang xác thực..."
                        : laChinhNguoiNhanQuayLai &&
                          handoverState.status === "WAITING_SENDER_SCAN"
                        ? "Hiện Lại QR 30s"
                        : "Mở Checklist"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>

          <MayQuetMaVach
            dangMo={moCameraQuetPcTuKhungPin}
            tieuDe="Quét Mã QR Bàn Giao Trên PC (Trong App)"
            moTa="Soi thẳng vào QR NGƯỜI NHẬN trên màn hình PC — Hoặc bấm Nhập mã PIN 4 số nếu Camera bị chói."
            cheDoLienTuc={false}
            cheDoMacDinh="QR"
            tatAmMacDinh={true}
            nhapMaDuPhong={{
              nhanNut: "Nhập mã PIN 4 số",
              tieuDe: "Nhập Mã PIN 4 Số Người Nhận",
              moTa: "Nhập mã PIN 4 số hiển thị bên dưới mã QR Người nhận trên màn hình PC.",
              doDai: 4,
              placeholder: "••••",
              chiSo: true,
              onXacNhanMa: (pin) => {
                const kq = napMaPinBanGiaoNoiBo(pin);
                if (kq.ok) {
                  phatAmThanhYKhoa("THANH_CONG");
                } else {
                  phatAmThanhYKhoa("CANH_BAO");
                  thongBao(kq.message, "error");
                }
              },
            }}
            onQuetThanhCong={(code) => {
              const kq = napYeuCauQrNoiBo(code);
              if (kq.ok) {
                phatAmThanhYKhoa("THANH_CONG");
              } else {
                phatAmThanhYKhoa("CANH_BAO");
                thongBao(kq.message, "error");
              }
            }}
            onDong={() => {
              setMoCameraQuetPcTuKhungPin(false);
            }}
          />
        </div>
      );
    }
  }

  return null;
}

export default BanGiaoCaTruc;
