/**
 * ============================================================================
 *  QUY TẮC CA TRỰC, LỊCH XUYÊN CA & PHÂN QUYỀN READ-ONLY THUẦN KHIẾT (V4.3)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nguồn chân lý duy nhất phía Frontend (đối xứng 100% với 00_Config_Schema.gs
 *    & 03_Session_Shift.gs V4.3) — tách riêng khỏi BoNhoUngDung.tsx & BanGiaoCaTruc.tsx
 *  - Nguyên tắc ORIO-ARCH V2: Mọi validator nhận tường minh (ngayBC, ca, nowMs),
 *    cấm tuyệt đối đọc cờ tĩnh của "hôm nay" cho đối tượng mang tham số ngày khác
 * ============================================================================
 */

import type {
  BanGhiBanGiaoCa,
  CauHinhHeThong,
  MapQuyenGiaHanCa,
  SoCaTruc,
  ThongTinChuBanGiaoCa,
  TrangThaiTrucXuyenCaTrongNgay,
  YeuCauQrTuUrl,
} from "../cauHinh/KieuDuLieu";
import {
  chuanHoaChuoiVN,
  dinhDangNgayVN,
  layThanhPhanGioVN,
  pad2,
} from "./KetNoiApi";

export const MOC_MO_KHOA_CHOT_CA: Record<
  SoCaTruc,
  { gio: number; phut: number; quaHomSau: boolean; nhanGio: string }
> = {
  1: { gio: 10, phut: 30, quaHomSau: false, nhanGio: "10:30" },
  2: { gio: 13, phut: 0, quaHomSau: false, nhanGio: "13:00" },
  3: { gio: 16, phut: 30, quaHomSau: false, nhanGio: "16:30" },
  4: { gio: 6, phut: 30, quaHomSau: true, nhanGio: "06:30 (Hôm sau)" },
};

/**
 * Mốc mở chốt ca theo UTC ms chuẩn GMT+7 (đối xứng 100% getShiftUnlockMs_ bên GAS)
 */
export function layMocMoKhoaChotCaMs(ngayBC: string, ca: SoCaTruc): number {
  const moc = MOC_MO_KHOA_CHOT_CA[ca];
  const parts = (ngayBC || "").trim().split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return 0;
  return Date.UTC(
    parts[0],
    parts[1] - 1,
    parts[2] + (moc.quaHomSau ? 1 : 0),
    moc.gio - 7,
    moc.phut,
    0
  );
}

export function kiemTraMoKhoaGioChotCa(
  ca: SoCaTruc,
  ngayBC: string,
  effectiveNowMs: number
): { daMoKhoa: boolean; conLaiGiay: number; nhanGio: string } {
  const moc = MOC_MO_KHOA_CHOT_CA[ca];
  const unlockMs = layMocMoKhoaChotCaMs(ngayBC, ca);
  if (!unlockMs) {
    return { daMoKhoa: true, conLaiGiay: 0, nhanGio: moc.nhanGio };
  }
  const diffSec = Math.floor((unlockMs - effectiveNowMs) / 1000);
  return {
    daMoKhoa: diffSec <= 0,
    conLaiGiay: Math.max(0, diffSec),
    nhanGio: moc.nhanGio,
  };
}

export function dinhDangChoMoChot(conLaiGiay: number): string {
  const tongPhut = Math.max(1, Math.ceil(Math.max(0, conLaiGiay) / 60));
  const gio = Math.floor(tongPhut / 60);
  const phut = tongPhut % 60;
  if (gio > 0) {
    return `${gio}g ${String(phut).padStart(2, "0")}p`;
  }
  return `${phut} phút`;
}

export function dinhDangGioPhutVN(ms: number): string {
  if (!ms || ms <= 0) return "";
  const p = layThanhPhanGioVN(new Date(ms));
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

export function kiemTraCungNguoiDung(
  idA: string,
  nameA: string,
  userId: string,
  userName: string
): boolean {
  if (idA && idA.trim().toLowerCase() === userId.trim().toLowerCase()) {
    return true;
  }
  if (
    nameA &&
    chuanHoaChuoiVN(nameA).trim().toLowerCase() ===
      chuanHoaChuoiVN(userName).trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

/**
 * Kiểm tra một ngày bất kỳ (isoDate) có phải Ngày trực xuyên ca hay không
 * (đối xứng 100% isContinuousDutyDate_ trong 00_Config_Schema.gs)
 */
export function kiemTraNgayTrucXuyenCa(
  isoDate: string,
  sysCfg: CauHinhHeThong
): { laNgayTrucXuyenCa: boolean; laCuoiTuan: boolean; lyDo: string } {
  const clean = (isoDate || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { laNgayTrucXuyenCa: false, laCuoiTuan: false, lyDo: "" };
  }

  const specials = Array.isArray(sysCfg.continuousSpecialDates)
    ? sysCfg.continuousSpecialDates
    : [];
  for (const it of specials) {
    if (it && it.date === clean) {
      return {
        laNgayTrucXuyenCa: true,
        laCuoiTuan: false,
        lyDo:
          chuanHoaChuoiVN(it.note || "").trim() || "Ngày trực xuyên ca bổ sung",
      };
    }
  }

  if (sysCfg.continuousWeekendsEnabled !== false) {
    const parts = clean.split("-").map(Number);
    if (parts.length === 3) {
      const dow = new Date(
        Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
      ).getUTCDay();
      if (dow === 6) {
        return {
          laNgayTrucXuyenCa: true,
          laCuoiTuan: true,
          lyDo: "Thứ 7 (Mặc định)",
        };
      }
      if (dow === 0) {
        return {
          laNgayTrucXuyenCa: true,
          laCuoiTuan: true,
          lyDo: "Chủ Nhật (Mặc định)",
        };
      }
    }
  }

  return { laNgayTrucXuyenCa: false, laCuoiTuan: false, lyDo: "" };
}

/**
 * Khung giờ Read-Only Ngày trực xuyên ca: [10:30 ngày trực, 06:30 sáng hôm sau) GMT+7
 */
export function dangTrongKhungKhoaDangNhapXuyenCa(
  ngayBC: string,
  effectiveNowMs: number
): boolean {
  const parts = (ngayBC || "").split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return false;
  const startMs = Date.UTC(parts[0], parts[1] - 1, parts[2], 10 - 7, 30, 0);
  const endMs = Date.UTC(parts[0], parts[1] - 1, parts[2] + 1, 6 - 7, 30, 0);
  return effectiveNowMs >= startMs && effectiveNowMs < endMs;
}

/**
 * Đối xứng 100% checkContinuousDutyWriteAccess_ trên Backend V4.3 (áp dụng cả PC & Mobile)
 */
export function kiemTraQuyenGhiNgayXuyenCa(opts: {
  userId: string;
  userName: string;
  isAdmin: boolean;
  ngayBC: string;
  effectiveNowMs: number;
  systemConfig: CauHinhHeThong;
  dailyContinuousDuty: TrangThaiTrucXuyenCaTrongNgay | null;
}): { duocGhi: boolean; lyDoReadOnly: string } {
  if (opts.isAdmin) {
    return { duocGhi: true, lyDoReadOnly: "" };
  }
  const dayInfo = kiemTraNgayTrucXuyenCa(opts.ngayBC, opts.systemConfig);
  if (!dayInfo.laNgayTrucXuyenCa) {
    return { duocGhi: true, lyDoReadOnly: "" };
  }
  if (!dangTrongKhungKhoaDangNhapXuyenCa(opts.ngayBC, opts.effectiveNowMs)) {
    return { duocGhi: true, lyDoReadOnly: "" };
  }

  const duty =
    opts.dailyContinuousDuty && opts.dailyContinuousDuty.date === opts.ngayBC
      ? opts.dailyContinuousDuty
      : null;

  if (duty && duty.mode === "OPEN_ALL") {
    return { duocGhi: true, lyDoReadOnly: "" };
  }

  const uidLower = (opts.userId || "").trim().toLowerCase();
  const inDefaultList = (opts.systemConfig.allowSelfContinueUserIds || []).some(
    (x) => x.trim().toLowerCase() === uidLower
  );
  const isBlockedToday = Boolean(
    duty &&
      Array.isArray(duty.blockedUserIds) &&
      duty.blockedUserIds.some((x) => x.trim().toLowerCase() === uidLower)
  );

  if (duty && duty.mode === "EMERGENCY_LOCKED") {
    if (
      kiemTraCungNguoiDung(
        duty.soleDutyUserId,
        duty.soleDutyUserName,
        opts.userId,
        opts.userName
      )
    ) {
      return { duocGhi: true, lyDoReadOnly: "" };
    }
    return {
      duocGhi: false,
      lyDoReadOnly: `Ngày trực xuyên ca ${dinhDangNgayVN(opts.ngayBC)} (${
        dayInfo.lyDo
      }) đã Bàn giao đột xuất cho [${
        duty.soleDutyUserName || duty.soleDutyUserId
      }]. Mọi tài khoản khác ở chế độ Chỉ xem (Read-Only) đến 06:30 sáng hôm sau.`,
    };
  }

  if (inDefaultList && !isBlockedToday) {
    return { duocGhi: true, lyDoReadOnly: "" };
  }

  return {
    duocGhi: false,
    lyDoReadOnly: `Ngày trực xuyên ca ${dinhDangNgayVN(opts.ngayBC)} (${
      dayInfo.lyDo
    }) trong khung 10:30 ➔ 06:30: chỉ nhân sự trực xuyên ca được quyền thao tác ghi (bạn đang ở chế độ Chỉ xem — vẫn có thể tra cứu F2 và Quét QR nhận Bàn giao đột xuất).`,
  };
}

/**
 * Đối xứng 100% chốt SHIFT_DUTY_OWNER T2–T6 trên Backend V4.3 (áp dụng cả PC & Mobile)
 */
export function kiemTraQuyenGhiChuBanGiaoCa(opts: {
  userId: string;
  userName: string;
  isAdmin: boolean;
  shiftDutyOwner: ThongTinChuBanGiaoCa | null;
}): { duocGhi: boolean; lyDoReadOnly: string } {
  if (opts.isAdmin || !opts.shiftDutyOwner) {
    return { duocGhi: true, lyDoReadOnly: "" };
  }
  if (
    kiemTraCungNguoiDung(
      opts.shiftDutyOwner.ownerId,
      opts.shiftDutyOwner.ownerName,
      opts.userId,
      opts.userName
    )
  ) {
    return { duocGhi: true, lyDoReadOnly: "" };
  }
  return {
    duocGhi: false,
    lyDoReadOnly: `Đã qua mốc mở chốt Ca ${
      opts.shiftDutyOwner.shift
    } (${dinhDangNgayVN(opts.shiftDutyOwner.date)}). Tài khoản [${
      opts.shiftDutyOwner.ownerName
    }] là chủ bàn giao bắt buộc của ca này — các tài khoản khác ở chế độ Chỉ xem (Read-Only) và có thể Quét QR nhận bàn giao.`,
  };
}

/**
 * Kiểm tra khóa chốt ca tuần tự thuần khiết theo đúng (ngayBC, ca)
 * Tuyệt đối không đọc cờ tĩnh của ngày hôm nay — xử lý chính xác cả Ca 4 đêm qua
 */
export function kiemTraKhoaTuanTuCa(opts: {
  ngayBC: string;
  ca: SoCaTruc;
  isAdmin: boolean;
  systemConfig: CauHinhHeThong;
  banGiaoCa: BanGhiBanGiaoCa[];
  shiftOverrides: MapQuyenGiaHanCa;
}): string {
  if (opts.isAdmin) return "";
  if (
    kiemTraNgayTrucXuyenCa(opts.ngayBC, opts.systemConfig).laNgayTrucXuyenCa
  ) {
    return "";
  }
  const ov = opts.shiftOverrides[`${opts.ngayBC}_CA${opts.ca}`];
  if (ov?.bypassSequential) return "";

  for (let truoc = 1; truoc < opts.ca; truoc++) {
    const rec = opts.banGiaoCa.find(
      (b) =>
        b.ngayBC === opts.ngayBC &&
        Number(b.caTruc) === truoc &&
        b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
    );
    if (!rec || rec.trangThai !== "HOAN_THANH") {
      return `Chốt ca tuần tự: Cần hoàn tất bàn giao Ca ${truoc} (${dinhDangNgayVN(
        opts.ngayBC
      )}) trước khi chốt Ca ${opts.ca} (hoặc nhờ Admin bấm Bỏ qua tuần tự)!`;
    }
  }
  return "";
}

/**
 * Phân tích mã QR nội bộ ORIO_RX| / ORIO_TX| (tương thích ngược URL cũ)
 */
export function phanTichChuoiQrBanGiao(rawInput: string): YeuCauQrTuUrl | null {
  const clean = (rawInput || "").trim();
  if (!clean) return null;

  if (clean.startsWith("ORIO_RX|")) {
    const parts = clean.split("|");
    const rxToken = (parts[1] || "").trim();
    const rxPin = (parts[2] || "").replace(/\D/g, "").slice(0, 4);
    if (rxToken || rxPin) {
      return {
        loai: "RECEIVER",
        qrToken: rxToken,
        pin: rxPin,
        capturedAt: Date.now(),
      };
    }
    return null;
  }

  if (clean.startsWith("ORIO_TX|")) {
    const parts = clean.split("|");
    const txSecret = (parts[1] || "").trim();
    const txToken = (parts[2] || "").trim();
    const txPin = (parts[3] || "").replace(/\D/g, "").slice(0, 4);
    if (txSecret || txPin) {
      return {
        loai: "SENDER",
        qrToken: txToken,
        senderSecret: txSecret || undefined,
        senderPin: txPin || undefined,
        capturedAt: Date.now(),
      };
    }
    return null;
  }

  let searchStr = "";
  try {
    const parsedUrl = new URL(clean);
    searchStr = parsedUrl.search || "";
  } catch {
    const qIdx = clean.indexOf("?");
    if (qIdx >= 0) searchStr = clean.slice(qIdx);
    else if (clean.includes("bb_rx=") || clean.includes("bb_tx=")) {
      searchStr = `?${clean}`;
    } else {
      return null;
    }
  }

  const params = new URLSearchParams(searchStr);
  const rxToken = (params.get("bb_rx") || "").trim();
  const rxPin = (params.get("pin") || "").replace(/\D/g, "").slice(0, 4);
  const txSecret = (params.get("bb_tx") || "").trim();
  const txToken = (params.get("token") || "").trim();

  if (rxToken || rxPin) {
    return {
      loai: "RECEIVER",
      qrToken: rxToken,
      pin: rxPin,
      capturedAt: Date.now(),
    };
  }
  if (txSecret) {
    return {
      loai: "SENDER",
      qrToken: txToken,
      senderSecret: txSecret,
      capturedAt: Date.now(),
    };
  }
  return null;
}
