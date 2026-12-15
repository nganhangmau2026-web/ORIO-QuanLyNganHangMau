/**
 * ============================================================================
 *  ĐỊNH NGHĨA KIỂU DỮ LIỆU STRICT TYPESCRIPT (V4.3) — ORIO - BLOODBANK
 *  Khớp 100% với 7 tệp Backend V4.3, 8 Tab Google Sheets, CacheService _v40
 *  - Cập nhật V4.3 (ORIO-ARCH V2):
 *    + Bổ sung ThongTinChuBanGiaoCa (SHIFT_DUTY_OWNER cho T2–T6 sau mốc mở
 *      chốt ca) khớp nguyên tử 00_Config_Schema.gs & 03_Session_Shift.gs V4.3
 *  - Bảo toàn: printCount?/printedAt?/printedBy? BM.02, NgayTrucXuyenCaBoSung,
 *    TrangThaiTrucXuyenCaTrongNgay, laNhuongNgoaiVien, senderPin & checkedIdx
 * ============================================================================
 */

export type QuyenNguoiDung = "Admin" | "User";
export type SoCaTruc = 1 | 2 | 3 | 4;
export type NhomNguonBaoCao = "TM-HN-CD" | "CHO_RAY" | "KHAC";
export type NhomTuongThich = "HONG_CAU" | "HUYET_TUONG" | "TIEU_CAU";
export type TrangThaiThietBi = "UNBOUND" | "PENDING" | "APPROVED";
export type CheDoQuetCamera = "QR" | "BARCODE";
export type LoaiThietBiDangNhap = "PC" | "MOBILE";
export type CheDoTrucXuyenCaNgay = "DEFAULT" | "EMERGENCY_LOCKED" | "OPEN_ALL";

export type TrangThaiTuiMau =
  | "Tồn Kho"
  | "Đã Xuất"
  | "Đổi Trả"
  | "Đang Cho Mượn"
  | "Đã Xuất Đổi"
  | "Đã Nhận Bù"
  | "Hết Hạn"
  | "Đã Hủy";

export type MaPhanHe =
  | "KHO_MAU"
  | "CAP_PHAT"
  | "GIAO_NHAN_PDF"
  | "IN_TEM_247"
  | "BAN_GIAO_CA"
  | "BAO_CAO_A4"
  | "QUAN_TRI";

export interface ThongTinNguoiDung {
  id: string;
  name: string;
  role: QuyenNguoiDung;
  mustChange: boolean;
  deviceId: string;
  deviceLabel: string;
  webAuthnCredId: string;
  deviceStatus: TrangThaiThietBi;
  legacyMode: boolean;
  emailCu: string;
  hasSecondPassword?: boolean;
}

export interface NguoiDungCongKhai {
  id: string;
  name: string;
  role: QuyenNguoiDung;
}

export interface TrangThaiDangNhap {
  token: string;
  user: ThongTinNguoiDung;
  mustChange: boolean;
}

export interface ThongTinThuThach2FA {
  challengeId: string;
  userId: string;
  userName: string;
  deviceType: LoaiThietBiDangNhap;
  verifyCode: string;
  qrPayload: string;
  expiresAt: number;
  deviceStatus: TrangThaiThietBi;
  deviceLabel: string;
  webAuthnCredId: string;
  legacyMode: boolean;
  hasSecondPassword: boolean;
  isNightWindow: boolean;
  canUsePhoneApproval: boolean;
}

export interface YeuCauDuyetDangNhapPC {
  challengeId: string;
  userId: string;
  userName: string;
  verifyCode: string;
  createdAt: number;
  expiresAt: number;
}

export type LyDoGiaiPhongPhien =
  | "LOGOUT"
  | "AUTO_TIMEOUT_10M"
  | "HANDOVER_DONE"
  | "HANDOVER_ACCEPTED"
  | "ADMIN_RELEASE"
  | "ADMIN_EMERGENCY_UNBLOCK";

export interface ThongTinPhienVuaDangXuat {
  userId: string;
  userName: string;
  date: string;
  shift: SoCaTruc;
  reason: LyDoGiaiPhongPhien;
  releasedAt: number;
}

export interface TuiMau {
  rowIndex?: number;
  maTuiMau: string;
  maVachQuet: string;
  maTienTo: string;
  donViCungCap: string;
  nhomNguonBaoCao: string;
  loaiChePham: string;
  theTich: string;
  nhomMau: string;
  ngayDieuChe: string; // YYYY-MM-DD
  hanSuDung: string; // YYYY-MM-DD
  trangThai: string;
  thoiGianNhap: string; // YYYY-MM-DD HH:mm:ss
  nguoiNhap: string;
  thoiGianXuat: string;
  nguoiXuat: string;
  hoTenMaBN: string;
  namSinhBN: string;
  nhomMauBN: string;
  phanPhieu: string;
  loaiDonVi: string;
  donViNhan: string;
  thoiGianHoanTra: string;
  nguoiHoanTra: string;
  ghiChu: string;
}

export interface CauHinhNguon {
  maNguon: string;
  tenDonVi: string;
  nhomBaoCao: NhomNguonBaoCao;
  tienToGoiY: string;
  trangThai: "ACTIVE" | "INACTIVE";
}

export interface CauHinhChePham {
  maChePham: string;
  tenHienThi: string;
  nhanTem247: string;
  theTichHopLe: string[];
  nhomTuongThich: NhomTuongThich;
  trangThai: "ACTIVE" | "INACTIVE";
}

export interface NgayTrucXuyenCaBoSung {
  date: string; // YYYY-MM-DD
  note: string;
}

export interface TrangThaiTrucXuyenCaTrongNgay {
  date: string;
  mode: CheDoTrucXuyenCaNgay;
  soleDutyUserId: string;
  soleDutyUserName: string;
  supersededByEmergency: boolean;
  emergencyCount: number;
  blockedUserIds: string[];
  updatedAt: number;
  updatedBy: string;
  reason: string;
}

export interface ThongTinChuBanGiaoCa {
  date: string;
  shift: SoCaTruc;
  ownerId: string;
  ownerName: string;
  lockedAt: number;
  source: string;
}

export interface CauHinhHeThong {
  deadlines: Record<"1" | "2" | "3" | "4", string>;
  warningBeforeMinutes: number;
  enforceDeviceLock: boolean;
  enforceLogin2FA: boolean;
  login2faBypassMap: Record<string, number>;
  allowSelfContinueUserIds: string[];
  continuousWeekendsEnabled?: boolean;
  continuousSpecialDates?: NgayTrucXuyenCaBoSung[];
  backupSheetId1: string;
  backupSheetId2: string;
  pdfFolderId: string;
  docTemplateId: string;
  snapshotFolderId: string;
}

export interface PhienLamViec {
  date: string;
  shift: SoCaTruc;
  mainUser: string;
  mainUserId: string;
  lastPing: number;
  lastUserActionAt?: number;
  epoch: string;
  logoutLocked: boolean;
  lockReason: string;
  lockedAt: number;
  deadlineOverrideUntil: number;
}

export interface QuyenGiaHanCa {
  key: string;
  date: string;
  shift: SoCaTruc;
  graceUntilMs: number;
  allowEarly: boolean;
  bypassSequential: boolean;
  grantedBy: string;
  reason: string;
  updatedAt: number;
}

export type MapQuyenGiaHanCa = Record<string, QuyenGiaHanCa>;

export interface MucKhayNhapLoLuuTru {
  idTam: string;
  ownerUserId: string;
  maVachQuet: string;
  maTienTo: string;
  maTuiMau: string;
  loaiChePham: string;
  theTich: string;
  nhomMau: string;
  ngayDieuChe: string;
  hanSuDung: string;
  nguon: CauHinhNguon;
  ghiChu: string;
  createdAt: number;
}

export interface MucChecklistBanGiao {
  id: string;
  nhom: "TON_KHO" | "PHIEU" | "VAT_TU";
  tieuDe: string;
  chiTiet: string;
  soLuongHeThong: number;
}

export type TrangThaiBanGiaoQr =
  | "WAITING_RECEIVER"
  | "RECEIVER_CHECKING"
  | "WAITING_SENDER_SCAN"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "ABORTED_LOCKED";

export interface SoLieuNhomMauBM02 {
  theTich250: number;
  theTich350: number;
  theTich450: number;
}

export interface DongBenhVienNgoaiBM02 {
  tenDonVi: string;
  tm250: number;
  tm350: number;
  tm450: number;
  cr250: number;
  cr350: number;
  cr450: number;
  noPhieu: string;
  chiTietKhac?: string;
}

export interface DuLieuBieuMauBM02 {
  tuGio: string;
  tuNgay: string;
  denGio: string;
  denNgay: string;
  phatTheoNhom: Record<"A" | "B" | "O" | "AB", SoLieuNhomMauBM02> & {
    TC: number;
    HT: number;
  };
  tonTheoNhom: Record<"A" | "B" | "O" | "AB", SoLieuNhomMauBM02> & {
    TC: number;
    HT: number;
  };
  phatTheoNguon: {
    tm: SoLieuNhomMauBM02;
    cr: SoLieuNhomMauBM02;
    TC: number;
    HT: number;
  };
  tonTheoNguon: {
    tm: SoLieuNhomMauBM02;
    cr: SoLieuNhomMauBM02;
    TC: number;
    HT: number;
  };
  phanPhieu: {
    tmVP: SoLieuNhomMauBM02;
    tmBH: SoLieuNhomMauBM02;
    crVP: SoLieuNhomMauBM02;
    crBH: SoLieuNhomMauBM02;
  };
  benhVienNgoai: DongBenhVienNgoaiBM02[];
  nguoiGiao: string;
  nguoiNhan: string;
  mucKiemDemDu: [boolean, boolean, boolean];
  lyDoNhan: string;
}

export interface TrangThaiBanGiao2DienThoai {
  shiftId?: string;
  isEmergencyHandover?: boolean;
  qrToken: string;
  receiverPin: string;
  senderPin?: string;
  senderSecret?: string;
  confirmSecret?: string;
  date: string;
  shift: SoCaTruc;
  senderId: string;
  senderName: string;
  gioGiao: string;
  status: TrangThaiBanGiaoQr;
  verifierId: string;
  verifierName: string;
  progressPct: number;
  checkedCount: number;
  totalCount: number;
  checklistItems: MucChecklistBanGiao[];
  checkedMap: Record<string, boolean>;
  checkedIdx?: number[];
  progressSeq?: number;
  hasSheetPayload?: boolean;
  senderQrUnlocked: boolean;
  senderDeviceVerified: boolean;
  snapshotBM02: Partial<DuLieuBieuMauBM02>;
  rejectReason: string;
  createdAt: number;
  expiresAt: number;
  acceptedAt?: number;
  rejectedAt?: number;
}

export interface BanGhiBanGiaoCa {
  shiftId: string;
  ngayBC: string;
  caTruc: SoCaTruc;
  gioGiao: string;
  nguoiGiao: string;
  nguoiNhan: string;
  hinhThuc: string;
  trangThai: string;
  checklistJson: string;
  snapshotBM02Json: string;
  ghiChu: string;
  updatedAt: string;
}

export interface TrangThaiXemTruocBM02 {
  date: string;
  shift: number;
  nguoiGiao: string;
  nguoiNhan: string;
  createdAt: number;
  snapshot: Partial<DuLieuBieuMauBM02>;
  dismissed?: boolean;
  printCount?: number;
  printedAt?: number;
  printedBy?: string;
}

export interface GhiChuBaoCaoThang {
  thangNam: string; // YYYY-MM
  tonDauKy: Record<string, number>;
  ghiChuCuoiThang: string;
  updatedAt: string;
  updatedBy: string;
  lockedSnapshot?: Record<string, unknown> | null;
}

export interface NhatKyKiemToan {
  timestamp: string;
  actorId: string;
  actorName: string;
  action: string;
  targetId: string;
  detailsJson: string;
}

export interface DuLieuJsonArchive {
  fileName: string;
  system: string;
  schemaVersion: string;
  exportedAt: string;
  exportedBy: string;
  dateRange: { from: string | null; to: string | null };
  totalRecords: number;
  checksumSha256?: string;
  truncated?: {
    auditLogs: boolean;
    banGiaoCa: boolean;
  };
  khoMau: TuiMau[];
  banGiaoCa: BanGhiBanGiaoCa[];
  ghiChuBaoCao: GhiChuBaoCaoThang[];
  auditLogs?: NhatKyKiemToan[];
}

export interface DuLieuChuyenInTem {
  hoTenBN: string;
  namSinhBN: string;
  khoa: string;
  nhomMauBN: string;
  maTuiMau: string;
  loaiChePham: string;
  theTich: string;
  nhomMauTui: string;
  ngayDieuChe: string;
  hanSuDung: string;
  nguoiThucHien: string;
  silent?: boolean;
}

export interface PhieuCapPhatChoChot {
  maTuiMau: string;
  loaiChePham: string;
  theTich: string;
  nhomMauTui: string;
  ngayDieuChe: string; // YYYY-MM-DD
  hanSuDung: string; // YYYY-MM-DD
  hoTenMaBN: string;
  namSinhBN: string;
  chiNamSinhBN?: boolean;
  nhomMauBN: string;
  phanPhieu: "Bảo Hiểm" | "Viện Phí";
  loaiDonVi: "Nội Viện" | "Ngoại Viện";
  donViNhan: string;
  ghiChu: string;
  xacNhanKhongXacDinh: boolean;
  laNhuongNgoaiVien?: boolean;
  createdAt: number;
}

export interface CapNhatThongTinBNPhieuCho {
  hoTenMaBN?: string;
  namSinhBN?: string;
  chiNamSinhBN?: boolean;
  nhomMauBN?: string;
  donViNhan?: string;
  ghiChu?: string;
  xacNhanKhongXacDinh?: boolean;
  laNhuongNgoaiVien?: boolean;
}

export interface BieuMauTruyenMauTam {
  hoTenMaBN: string;
  namSinhBN: string;
  chiNamSinhBN: boolean;
  chonAbo: string;
  chonRh: string;
  laKhongXacDinh: boolean;
  laNhuongNgoaiVien?: boolean;
  phanPhieu: "" | "Bảo Hiểm" | "Viện Phí";
  loaiDonVi: "Nội Viện" | "Ngoại Viện";
  donViNhan: string;
  ghiChu: string;
}

export interface ThongBaoToast {
  id: number;
  noiDung: string;
  loai: "success" | "error" | "info" | "warning";
}

export interface YeuCauQrTuUrl {
  loai: "RECEIVER" | "SENDER";
  qrToken: string;
  pin?: string;
  senderPin?: string;
  senderSecret?: string;
  capturedAt: number;
}

export interface TrangThaiHanChotCa {
  caHienTai: SoCaTruc;
  ngayTruc?: string;
  laCa4DemQua?: boolean;
  laNgayTrucXuyenCa?: boolean;
  gioHanChot: string;
  conLaiGiay: number;
  dangCanhBao: boolean;
  daQuaHanKhoaCung: boolean;
  dangDuocGiaHan: boolean;
}
