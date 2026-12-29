/**
 * ============================================================================
 *  PHÂN HỆ 4: IN TEM NHIỆT LÂM SÀNG TSC TTP 247 (1.58" × 0.79") — V4.2.4
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.2.4 (Khớp nguyên tử Cấp cứu KXD & Máu nhượng ngoại viện):
 *    1. Phiếu "Máu nhượng ngoại viện" (laNhuongNgoaiVien / CẤP NGOẠI VIỆN):
 *       + Giữ khóa cứng Rào 1 (Trạng thái kho), Rào 2 (HSD) & Outbox; miễn
 *         Năm sinh, Nhóm máu BN & Rào 3 (ABO/Rh BN); gửi laNhuongNgoaiVien: true
 *         khớp 100% 04_Blood_Clinical.gs V4.2.4
 *       + Khóa giữ nhãn "CẤP NGOẠI VIỆN" trên Form 1/2, cho phép bấm chốt xuất
 *         kho trực tiếp hoặc in tem (nhãn NV) mà không bị chặn thiếu năm sinh
 *    2. Phiếu "⚡ Cấp cứu: KHÔNG XÁC ĐỊNH":
 *       + Mở khóa nút In Tem Dán Túi Máu (hiển thị nhãn "KXD" gọn trong ô nhóm
 *         máu trên tem nhiệt 1.58"×0.79"), vẫn kiểm tra đủ Tên BN, Năm sinh,
 *         Khoa/Đơn vị & tích xác nhận khẩn cấp
 *  - Bảo toàn: 0 tem trống (position: fixed 1.58"×0.77"), đồng bộ 2 chiều Form 1
 *    & hàng đợi nhiều túi, chống phá Unikey/EVKey & danh pháp KHC/HTTĐL/KTC
 * ============================================================================
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Droplets,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import {
  DANH_SACH_ABO,
  DANH_SACH_KHOA_NOI_VIEN,
  thucThiInTheoKhoGiay,
} from "../cauHinh/HangSoHeThong";
import { phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import {
  chuanHoaChuoiVN,
  dinhDangNgayVN,
  layGioTinCay,
  layThanhPhanGioVN,
  pad2,
} from "../dichVu/KetNoiApi";
import {
  bocTachMaVachTuiMau,
  chuanHoaLoaiChePham,
  kiemTraHanSuDung,
  kiemTraTuongThichTruyenMau,
  tachAboRh,
} from "../dichVu/NghiepVuAnToanMau";
import { MayQuetMaVach } from "../thanhPhanDungChung/MayQuetMaVach";

type LoaiTemIn = "TEM_TUI_MAU" | "TEM_CHI_DINH" | "TEM_ONG";

interface DuLieuTemInChuanBi {
  loai: LoaiTemIn;
  tenBN: string;
  namSinh: string;
  khoa: string;
  nhomMauHienThi: string;
  maTui: string;
  nhanChePham: string;
  theTich: string;
  ngayDieuChe: string;
  ngayHetHan: string;
  nguoiThucHien: string;
}

function dinhDangChuoiNgayNhapTay(raw: string, chiNamSinh: boolean): string {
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

function kiemTraNgayInTemHopLe(
  raw: string,
  chiNamSinh: boolean,
  nhanTruong: string,
  chanTuongLai = false
): { hopLe: boolean; iso: string; loi?: string } {
  const s = (raw || "").trim();
  const vnNow = layThanhPhanGioVN(layGioTinCay());
  const namHienTai = vnNow.year;
  const homNayIso = `${vnNow.year}-${pad2(vnNow.month)}-${pad2(vnNow.day)}`;
  const maxYear = chanTuongLai ? namHienTai : 2100;

  if (chiNamSinh) {
    if (!/^\d{4}$/.test(s)) {
      return {
        hopLe: false,
        iso: "",
        loi: `${nhanTruong} phải gồm đúng 4 chữ số (VD: 1985).`,
      };
    }
    const y = Number(s);
    if (y < 1900 || y > maxYear) {
      return {
        hopLe: false,
        iso: "",
        loi: `${nhanTruong} (${s}) nằm ngoài khoảng năm hợp lệ (1900–${maxYear}).`,
      };
    }
    return { hopLe: true, iso: `${s}-01-01` };
  }

  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) {
    return {
      hopLe: false,
      iso: "",
      loi: `${nhanTruong} phải đúng định dạng dd/mm/yyyy (VD: 12/12/2026).`,
    };
  }
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > maxYear) {
    return {
      hopLe: false,
      iso: "",
      loi: `${nhanTruong} (${s}) không phải ngày hợp lệ.`,
    };
  }
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return {
      hopLe: false,
      iso: "",
      loi: `${nhanTruong} (${s}) không tồn tại trên lịch dương!`,
    };
  }
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  if (chanTuongLai && iso > homNayIso) {
    return {
      hopLe: false,
      iso: "",
      loi: `${nhanTruong} (${s}) không được lớn hơn ngày hiện tại!`,
    };
  }
  return { hopLe: true, iso };
}

function laThayTheHoanToanTenBN(tenCuRaw: string, tenMoiRaw: string): boolean {
  const cu = chuanHoaChuoiVN(tenCuRaw).trim().toUpperCase();
  const moi = chuanHoaChuoiVN(tenMoiRaw).trim().toUpperCase();

  if (!cu) return false;
  if (!moi) return true;
  if (cu === moi) return false;

  if (cu.length >= 3 && moi.length <= 2) return true;
  if (Math.abs(cu.length - moi.length) > 2) return true;

  let prefixLen = 0;
  const minLen = Math.min(cu.length, moi.length);
  while (prefixLen < minLen && cu[prefixLen] === moi[prefixLen]) {
    prefixLen += 1;
  }

  let suffixLen = 0;
  while (
    suffixLen < minLen - prefixLen &&
    cu[cu.length - 1 - suffixLen] === moi[moi.length - 1 - suffixLen]
  ) {
    suffixLen += 1;
  }

  const maxLen = Math.max(cu.length, moi.length);
  const soKyTuKhac = maxLen - (prefixLen + suffixLen);
  return soKyTuKhac > 2;
}

export function InTemNhiet247() {
  const {
    auth,
    isAdmin,
    khoMau,
    chePhamConfig,
    isSandboxMode,
    adminClockOverrideActive,
    khoDangDongBangBanGiao,
    handoverState,
    maTuiDangChoOutbox,
    dinhDangNgayGioHieuLucVN,
    duLieuInTemChuyenSang,
    xoaDuLieuInTemChuyenSang,
    hangDoiCapPhatChoChot,
    soPhieuChoChot,
    phieuCapPhatChoChot,
    chonPhieuCapPhatChoChot,
    capNhatThongTinBNPhieuCho,
    xoaPhieuCapPhatChoChot,
    xoaSachHangDoiCapPhatChoChot,
    chuyenTab,
    goiApiCoToken,
    thongBao,
  } = useBoNhoUngDung();

  const dangChotPhieuCho = Boolean(phieuCapPhatChoChot);

  const laPhieuNhuongNgoaiVienHienTai = useMemo(() => {
    if (!phieuCapPhatChoChot) return false;
    return Boolean(
      phieuCapPhatChoChot.laNhuongNgoaiVien ||
        (chuanHoaChuoiVN(phieuCapPhatChoChot.loaiDonVi || "")
          .toLowerCase()
          .includes("ngoại") &&
          chuanHoaChuoiVN(phieuCapPhatChoChot.hoTenMaBN || "")
            .trim()
            .toUpperCase() === "CẤP NGOẠI VIỆN")
    );
  }, [phieuCapPhatChoChot]);

  const laPhieuCapCuuKxdHienTai = useMemo(() => {
    if (!phieuCapPhatChoChot || laPhieuNhuongNgoaiVienHienTai) return false;
    const bg = chuanHoaChuoiVN(phieuCapPhatChoChot.nhomMauBN || "")
      .trim()
      .toUpperCase();
    return bg.includes("KHÔNG XÁC ĐỊNH") || bg === "KXD";
  }, [phieuCapPhatChoChot, laPhieuNhuongNgoaiVienHienTai]);

  const danhSachChePham = useMemo(
    () => chePhamConfig.filter((c) => c.trangThai === "ACTIVE"),
    [chePhamConfig]
  );

  // ==================== STATE FORM 1: TEM DÁN TÚI MÁU ====================
  const [f1Name, setF1Name] = useState<string>("");
  const [f1OnlyYear, setF1OnlyYear] = useState<boolean>(false);
  const [f1Dob, setF1Dob] = useState<string>("");
  const [f1Dept, setF1Dept] = useState<string>("");
  const [f1Abo, setF1Abo] = useState<string>("");
  const [f1Rh, setF1Rh] = useState<string>("");
  const [f1LaKxd, setF1LaKxd] = useState<boolean>(false);
  const [f1Locked, setF1Locked] = useState<boolean>(false);

  const f1NameInputRef = useRef<HTMLInputElement | null>(null);
  const f1DobInputRef = useRef<HTMLInputElement | null>(null);

  // ==================== STATE FORM 2: TEM CHỈ ĐỊNH & ỐNG ====================
  const [f2Name, setF2Name] = useState<string>("");
  const [f2BagCode, setF2BagCode] = useState<string>("");
  const [f2Prod, setF2Prod] = useState<string>("");
  const [f2Volume, setF2Volume] = useState<string>("");
  const [f2Abo, setF2Abo] = useState<string>("");
  const [f2Rh, setF2Rh] = useState<string>("");
  const [f2PrepDate, setF2PrepDate] = useState<string>("");
  const [f2ExpDate, setF2ExpDate] = useState<string>("");
  const [f2Executor, setF2Executor] = useState<string>(() =>
    chuanHoaChuoiVN(auth?.user.name || "").toUpperCase()
  );
  const [f2Locked, setF2Locked] = useState<boolean>(false);
  const [f2ScanFlash, setF2ScanFlash] = useState<boolean>(false);
  const [moCameraF2, setMoCameraF2] = useState<boolean>(false);

  // ==================== STATE CHỐT CẤP PHÁT MÁU TẠI TAB IN TEM ====================
  const [dangXuatCapPhat, setDangXuatCapPhat] = useState<boolean>(false);

  const [temDangIn, setTemDangIn] = useState<DuLieuTemInChuanBi | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) {
        window.clearTimeout(scanTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!duLieuInTemChuyenSang) return;

    const d = duLieuInTemChuyenSang;
    const tenNfc = chuanHoaChuoiVN(d.hoTenBN).toUpperCase();
    setF1Name(tenNfc);
    setF2Name(tenNfc);
    setF1Dob(d.namSinhBN || "");
    setF1OnlyYear(/^\d{4}$/.test((d.namSinhBN || "").trim()));
    setF1Dept(chuanHoaChuoiVN(d.khoa || ""));

    const patBgUpper = chuanHoaChuoiVN(d.nhomMauBN || "")
      .trim()
      .toUpperCase();
    const isKxd = patBgUpper.includes("KHÔNG XÁC ĐỊNH") || patBgUpper === "KXD";
    const parsedPatBg = tachAboRh(d.nhomMauBN);
    if (parsedPatBg) {
      setF1Abo(parsedPatBg.abo);
      setF1Rh(parsedPatBg.rh === "+" ? "Rh+" : "Rh-");
      setF1LaKxd(false);
    } else {
      setF1Abo("");
      setF1Rh("");
      setF1LaKxd(isKxd);
    }
    setF1Locked(false);

    setF2BagCode(d.maTuiMau);
    setF2Prod(chuanHoaLoaiChePham(d.loaiChePham));
    setF2Volume(d.theTich || "");
    const parsedBagBg = tachAboRh(d.nhomMauTui);
    if (parsedBagBg) {
      setF2Abo(parsedBagBg.abo);
      setF2Rh(parsedBagBg.rh === "+" ? "Rh+" : "Rh-");
    }
    setF2PrepDate(d.ngayDieuChe || "");
    setF2ExpDate(d.hanSuDung || "");
    if (d.nguoiThucHien) {
      setF2Executor(chuanHoaChuoiVN(d.nguoiThucHien).toUpperCase());
    }
    setF2Locked(false);

    if (!d.silent) {
      thongBao(
        tenNfc === "CẤP NGOẠI VIỆN"
          ? `Đã nạp phiếu Nhượng Ngoại Viện [${d.khoa}] & Túi [${d.maTuiMau}] sang Tab In Tem 247!`
          : `Đã tự động điền thông tin BN [${tenNfc}] & Túi [${d.maTuiMau}] sang Form In Tem 247!`,
        "success"
      );
    }
    xoaDuLieuInTemChuyenSang();
  }, [duLieuInTemChuyenSang, xoaDuLieuInTemChuyenSang, thongBao]);

  // Đối chiếu trực tiếp trạng thái sống & điều kiện chuyên môn của phiếu đang chọn trên RAM
  const kiemTraPhieuChoSong = useMemo(() => {
    if (!phieuCapPhatChoChot) {
      return {
        sanSang: false,
        loiChan: "",
        laCanhBaoDacBiet: false,
      };
    }

    const maUpper = phieuCapPhatChoChot.maTuiMau.trim().toUpperCase();
    if (maTuiDangChoOutbox.has(maUpper)) {
      return {
        sanSang: false,
        loiChan: `Túi [${maUpper}] đang nằm trong Hàng đợi Offline (Outbox) — không thể xuất lần 2!`,
        laCanhBaoDacBiet: false,
      };
    }

    const donViNfc = chuanHoaChuoiVN(phieuCapPhatChoChot.donViNhan).trim();

    // Kiểm tra sống trạng thái túi & HSD trên kho (luôn khóa cứng cho MỌI chế độ kể cả Ngoại viện)
    const tuiSong = khoMau.find(
      (t) => t.maTuiMau.trim().toUpperCase() === maUpper
    );
    if (!tuiSong) {
      return {
        sanSang: false,
        loiChan: `Không tìm thấy túi [${maUpper}] trong kho hiện tại.`,
        laCanhBaoDacBiet: false,
      };
    }

    if (tuiSong.trangThai !== "Tồn Kho" && tuiSong.trangThai !== "Đổi Trả") {
      return {
        sanSang: false,
        loiChan: `Túi [${maUpper}] hiện đã chuyển sang trạng thái "${tuiSong.trangThai}" — không thể cấp phát!`,
        laCanhBaoDacBiet: false,
      };
    }

    const hsd = kiemTraHanSuDung(tuiSong.hanSuDung);
    if (hsd.trangThai === "HET_HAN") {
      return {
        sanSang: false,
        loiChan: `Túi [${maUpper}] ĐÃ HẾT HẠN SỬ DỤNG (${dinhDangNgayVN(
          tuiSong.hanSuDung
        )}) — CẤM CẤP PHÁT!`,
        laCanhBaoDacBiet: false,
      };
    }

    // Nhánh Máu nhượng ngoại viện: miễn Năm sinh, Nhóm máu BN & Rào 3 ABO/Rh bệnh nhân
    if (laPhieuNhuongNgoaiVienHienTai) {
      if (!donViNfc || !phieuCapPhatChoChot.phanPhieu) {
        return {
          sanSang: false,
          loiChan:
            "Thiếu Đơn vị nhận (Ngoại Viện) trên Form 1 — vui lòng kiểm tra lại!",
          laCanhBaoDacBiet: false,
        };
      }
      return {
        sanSang: true,
        loiChan: "",
        laCanhBaoDacBiet: false,
      };
    }

    const tenUpper = chuanHoaChuoiVN(phieuCapPhatChoChot.hoTenMaBN)
      .trim()
      .toUpperCase();
    if (
      !tenUpper ||
      !phieuCapPhatChoChot.nhomMauBN ||
      !phieuCapPhatChoChot.phanPhieu ||
      !donViNfc
    ) {
      return {
        sanSang: false,
        loiChan:
          "Thiếu thông tin Bệnh nhân (Họ tên, Nhóm máu BN, Phân phiếu hoặc Đơn vị nhận) trên Form 1!",
        laCanhBaoDacBiet: false,
      };
    }

    const dobTrim = (phieuCapPhatChoChot.namSinhBN || "").trim();
    const checkDob = kiemTraNgayInTemHopLe(
      dobTrim,
      Boolean(phieuCapPhatChoChot.chiNamSinhBN) || /^\d{4}$/.test(dobTrim),
      "Ngày / Năm sinh BN",
      true
    );
    if (!checkDob.hopLe) {
      return {
        sanSang: false,
        loiChan: checkDob.loi || "Ngày / Năm sinh BN trên Form 1 không hợp lệ!",
        laCanhBaoDacBiet: false,
      };
    }

    const anToan = kiemTraTuongThichTruyenMau(
      tuiSong.loaiChePham,
      tuiSong.nhomMau,
      phieuCapPhatChoChot.nhomMauBN,
      chePhamConfig
    );
    if (anToan.mucDo === "CHAN_CUNG_NGUY_HIEM") {
      return {
        sanSang: false,
        loiChan: anToan.thongDiep,
        laCanhBaoDacBiet: false,
      };
    }
    if (
      anToan.mucDo === "CANH_BAO_XAC_NHAN" &&
      !phieuCapPhatChoChot.xacNhanKhongXacDinh
    ) {
      return {
        sanSang: false,
        loiChan: `Túi [${maUpper}] thuộc diện chỉ định đặc biệt (${anToan.thongDiep}) — vui lòng quay lại Tab 2 để tích xác nhận lâm sàng!`,
        laCanhBaoDacBiet: true,
      };
    }

    return {
      sanSang: true,
      loiChan: "",
      laCanhBaoDacBiet: anToan.mucDo === "CANH_BAO_XAC_NHAN",
    };
  }, [
    phieuCapPhatChoChot,
    laPhieuNhuongNgoaiVienHienTai,
    khoMau,
    maTuiDangChoOutbox,
    chePhamConfig,
  ]);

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

  // Chốt xong còn >= 1 phiếu -> ở lại Tab 3 & tự nạp phiếu kế tiếp lên Form 1 & 2; hết hàng đợi (0) -> tự quay về Tab 2
  const handleXacNhanCapPhatTaiTabInTem = async (): Promise<void> => {
    if (!phieuCapPhatChoChot || isSandboxMode || dangXuatCapPhat) return;

    if (!kiemTraPhieuChoSong.sanSang) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        kiemTraPhieuChoSong.loiChan || "Túi máu không đủ điều kiện cấp phát!",
        "error"
      );
      return;
    }

    const phieu = phieuCapPhatChoChot;
    const maTuiDangXuat = phieu.maTuiMau.trim().toUpperCase();
    const laNhuongNV = laPhieuNhuongNgoaiVienHienTai;
    const tenUpper = laNhuongNV
      ? "CẤP NGOẠI VIỆN"
      : chuanHoaChuoiVN(phieu.hoTenMaBN).trim().toUpperCase();
    const donViNhanNfc = chuanHoaChuoiVN(phieu.donViNhan).trim();

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang(`Cấp phát túi ${maTuiDangXuat}`)) return;
      confirmFreezeOverride = true;
    }

    const payloadCapPhat: Record<string, unknown> = {
      maTuiMau: maTuiDangXuat,
      hoTenMaBN: tenUpper,
      namSinhBN: laNhuongNV ? "" : phieu.namSinhBN.trim(),
      nhomMauBN: laNhuongNV ? "" : phieu.nhomMauBN,
      phanPhieu: laNhuongNV ? "Viện Phí" : phieu.phanPhieu,
      loaiDonVi: laNhuongNV ? "Ngoại Viện" : phieu.loaiDonVi,
      donViNhan: donViNhanNfc,
      ghiChu: chuanHoaChuoiVN(phieu.ghiChu).trim(),
      xacNhanKhongXacDinh: laNhuongNV ? false : phieu.xacNhanKhongXacDinh,
      laNhuongNgoaiVien: laNhuongNV,
      confirmFreezeOverride,
      ...(adminClockOverrideActive
        ? {
            adminClockOverride: true,
            thoiGianXuat: dinhDangNgayGioHieuLucVN(),
          }
        : {}),
    };

    const moTaOutbox = laNhuongNV
      ? `Nhượng NV [${maTuiDangXuat}] ➔ ${donViNhanNfc}`
      : `Cấp phát [${maTuiDangXuat}] ➔ BN ${tenUpper}`;

    setDangXuatCapPhat(true);
    let res = await goiApiCoToken("capPhatMau", payloadCapPhat, {
      choPhepOutbox: true,
      moTaOutbox,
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
          )}\n\nAdmin có chắc chắn muốn ghi đè Cấp phát túi [${maTuiDangXuat}] không?`
        )
      ) {
        res = await goiApiCoToken(
          "capPhatMau",
          { ...payloadCapPhat, confirmFreezeOverride: true },
          {
            choPhepOutbox: true,
            moTaOutbox,
          }
        );
      }
    }
    setDangXuatCapPhat(false);

    if (!res.ok && !res.queued) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Cấp phát máu không thành công."),
        "error"
      );
      return;
    }

    const conLaiTrongHangDoi = xoaPhieuCapPhatChoChot(maTuiDangXuat, true);

    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      const gioXuatThuc =
        String(res.body.thoiGianXuat || "").slice(11) ||
        dinhDangNgayGioHieuLucVN().slice(11);
      const nhanDoiTuong = laNhuongNV
        ? `đơn vị ${donViNhanNfc} (CẤP NGOẠI VIỆN)`
        : `BN ${tenUpper}`;
      if (conLaiTrongHangDoi > 0) {
        thongBao(
          `✅ Đã chốt cấp phát túi [${maTuiDangXuat}] cho ${nhanDoiTuong} lúc ${gioXuatThuc}! Đã chuyển sang túi kế tiếp (còn ${conLaiTrongHangDoi} túi chờ chốt).`,
          "success"
        );
      } else {
        thongBao(
          `✅ Cấp phát thành công túi [${maTuiDangXuat}] cho ${nhanDoiTuong} lúc ${gioXuatThuc}! Đã chốt hết hàng đợi — tự động quay về Tab Cấp Phát.`,
          "success"
        );
      }
    } else {
      phatAmThanhYKhoa("CANH_BAO");
    }

    if (conLaiTrongHangDoi === 0) {
      chuyenTab("CAP_PHAT");
    }
  };

  const layNhanChePhamTrenTem = (maCP: string): string => {
    const norm = chuanHoaLoaiChePham(maCP);
    const found = danhSachChePham.find(
      (c) => c.maChePham.toUpperCase() === norm.toUpperCase()
    );
    if (found?.nhanTem247) return found.nhanTem247;
    if (norm === "KTCPOOL") return "TC PL";
    if (norm === "KTCKIT") return "TC KID";
    return norm;
  };

  const theTichNutNhanhF2 = useMemo(() => {
    const found = danhSachChePham.find(
      (c) => c.maChePham.toUpperCase() === f2Prod.toUpperCase()
    );
    return found ? found.theTichHopLe : [];
  }, [danhSachChePham, f2Prod]);

  const apDungQrVaoForm2 = (rawVal: string): void => {
    if (dangChotPhieuCho) return;
    const parsed = bocTachMaVachTuiMau(rawVal);
    if (!parsed.hopLe) {
      phatAmThanhYKhoa("CANH_BAO");
      return;
    }

    if (parsed.laMaQrDayDu) {
      setF2BagCode(parsed.maTuiMau);
      setF2Prod(parsed.loaiChePham);
      setF2Volume(parsed.theTich);
      setF2Abo(parsed.abo);
      setF2Rh(parsed.rh === "+" ? "Rh+" : parsed.rh === "-" ? "Rh-" : "");
      setF2PrepDate(dinhDangNgayVN(parsed.ngayDieuChe));
      setF2ExpDate(dinhDangNgayVN(parsed.hanSuDung));
      setF2Locked(false);
      setF2ScanFlash(true);
      phatAmThanhYKhoa("THANH_CONG");
      window.setTimeout(() => {
        setF2ScanFlash(false);
      }, 900);
    } else {
      setF2BagCode(parsed.maTuiMau);
      setF2Locked(false);
      phatAmThanhYKhoa("THANH_CONG");
    }
  };

  const handleTaoBenhNhanMoiF1 = (): void => {
    if (dangChotPhieuCho) return;
    setF1Name("");
    setF2Name("");
    setF1Dob("");
    setF1Dept("");
    setF1OnlyYear(false);
    setF1Abo("");
    setF1Rh("");
    setF1LaKxd(false);
    setF1Locked(false);
    window.setTimeout(() => {
      f1NameInputRef.current?.focus();
    }, 40);
  };

  const handleF1NameChange = (val: string): void => {
    if (laPhieuNhuongNgoaiVienHienTai) return;
    const coDuLieuChiTiet = Boolean(f1Dob || f1Dept || f1Abo || f1Rh);
    const thayMoiHoanToan =
      !dangChotPhieuCho &&
      coDuLieuChiTiet &&
      laThayTheHoanToanTenBN(f1Name, val);

    setF1Name(val);
    setF2Name(val);

    if (dangChotPhieuCho) {
      capNhatThongTinBNPhieuCho({ hoTenMaBN: val }, true);
      return;
    }

    if (!f1Locked && thayMoiHoanToan) {
      setF1Dob("");
      setF1Dept("");
      setF1OnlyYear(false);
      setF1Abo("");
      setF1Rh("");
      setF1LaKxd(false);
      setF1Locked(true);
    }
  };

  const handleF2NameChange = (val: string): void => {
    if (laPhieuNhuongNgoaiVienHienTai) return;
    setF2Name(val);
    if (dangChotPhieuCho) {
      setF1Name(val);
      capNhatThongTinBNPhieuCho({ hoTenMaBN: val }, true);
    }
  };

  const handleF2BagChange = (val: string): void => {
    if (dangChotPhieuCho) return;
    setF2BagCode(val);
    if (!f2Locked) {
      setF2PrepDate("");
      setF2ExpDate("");
      setF2Volume("");
      setF2Prod("");
      setF2Abo("");
      setF2Rh("");
      setF2Locked(true);
    }

    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
    }
    const captured = val;
    scanTimerRef.current = window.setTimeout(() => {
      if (captured.includes("|")) {
        apDungQrVaoForm2(captured);
      }
    }, 110);
  };

  const kichHoatInTem = (duLieu: DuLieuTemInChuanBi): void => {
    setTemDangIn(duLieu);
    window.setTimeout(() => {
      thucThiInTheoKhoGiay("TEM_247");
    }, 60);
  };

  const handleInForm1 = (): void => {
    const name = chuanHoaChuoiVN(f1Name).trim().toUpperCase();
    const dob = f1Dob.trim();
    const dept = chuanHoaChuoiVN(f1Dept).trim();
    const laNhuongNv =
      laPhieuNhuongNgoaiVienHienTai || name === "CẤP NGOẠI VIỆN";
    const laKxd = f1LaKxd || laPhieuCapCuuKxdHienTai;

    if (laNhuongNv) {
      if (!name || !dept) {
        thongBao(
          "Vui lòng đảm bảo đủ Tên hiển thị (CẤP NGOẠI VIỆN) và Đơn vị nhận trước khi in!",
          "error"
        );
        return;
      }
      if (dob) {
        const checkDob = kiemTraNgayInTemHopLe(
          dob,
          f1OnlyYear || /^\d{4}$/.test(dob),
          "Ngày / Năm sinh",
          true
        );
        if (!checkDob.hopLe) {
          phatAmThanhYKhoa("CANH_BAO");
          thongBao(checkDob.loi || "Ngày / Năm sinh không hợp lệ!", "error");
          return;
        }
      }
      if (dangChotPhieuCho) {
        capNhatThongTinBNPhieuCho({ donViNhan: dept }, true);
      }
      kichHoatInTem({
        loai: "TEM_TUI_MAU",
        tenBN: name,
        namSinh: dob,
        khoa: dept,
        nhomMauHienThi: f1Abo && f1Rh ? `${f1Abo} (${f1Rh})` : "NV",
        maTui: "",
        nhanChePham: "",
        theTich: "",
        ngayDieuChe: "",
        ngayHetHan: "",
        nguoiThucHien: "",
      });
      return;
    }

    if (!name || !dob || !dept || (!laKxd && (!f1Abo || !f1Rh))) {
      thongBao(
        laKxd
          ? "Vui lòng điền ĐẦY ĐỦ: Tên bệnh nhân, Năm sinh và Khoa/Đơn vị trước khi in!"
          : "Vui lòng điền ĐẦY ĐỦ: Tên bệnh nhân, Năm sinh, Khoa và Nhóm máu trước khi in!",
        "error"
      );
      return;
    }

    const checkDob = kiemTraNgayInTemHopLe(
      dob,
      f1OnlyYear || /^\d{4}$/.test(dob),
      "Ngày / Năm sinh",
      true
    );
    if (!checkDob.hopLe) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(checkDob.loi || "Ngày / Năm sinh không hợp lệ!", "error");
      return;
    }

    setF1Name(name);
    setF2Name(name);
    if (dangChotPhieuCho) {
      capNhatThongTinBNPhieuCho(
        {
          hoTenMaBN: name,
          namSinhBN: dob,
          chiNamSinhBN: f1OnlyYear,
          donViNhan: dept,
          ...(f1Abo && f1Rh
            ? { nhomMauBN: `${f1Abo}${f1Rh === "Rh+" ? "+" : "-"}` }
            : {}),
        },
        true
      );
    }
    kichHoatInTem({
      loai: "TEM_TUI_MAU",
      tenBN: name,
      namSinh: dob,
      khoa: dept,
      nhomMauHienThi: f1Abo && f1Rh ? `${f1Abo} (${f1Rh})` : "KXD",
      maTui: "",
      nhanChePham: "",
      theTich: "",
      ngayDieuChe: "",
      ngayHetHan: "",
      nguoiThucHien: "",
    });
  };

  const handleInTemChiDinh = (): void => {
    const patientName = chuanHoaChuoiVN(f2Name).trim().toUpperCase();
    const bagCode = f2BagCode.trim().toUpperCase();
    const volume = f2Volume.trim();
    const prepDate = f2PrepDate.trim();
    const expDate = f2ExpDate.trim();
    const executor = chuanHoaChuoiVN(f2Executor).trim().toUpperCase();

    if (
      !patientName ||
      !bagCode ||
      !f2Prod ||
      !volume ||
      !f2Abo ||
      !f2Rh ||
      !prepDate ||
      !expDate ||
      !executor
    ) {
      thongBao(
        "Vui lòng điền ĐẦY ĐỦ tất cả trường thông tin Form 2 (bao gồm cả Thể tích) trước khi in Tem Chỉ Định!",
        "error"
      );
      return;
    }

    const checkPrep = kiemTraNgayInTemHopLe(prepDate, false, "Ngày Điều Chế");
    if (!checkPrep.hopLe) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(checkPrep.loi || "Ngày Điều Chế không hợp lệ!", "error");
      return;
    }
    const checkExp = kiemTraNgayInTemHopLe(expDate, false, "Ngày Hết Hạn");
    if (!checkExp.hopLe) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(checkExp.loi || "Ngày Hết Hạn không hợp lệ!", "error");
      return;
    }
    if (checkExp.iso < checkPrep.iso) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        "❌ Ngày Hết Hạn không được nhỏ hơn Ngày Điều Chế trên tem chỉ định!",
        "error"
      );
      return;
    }

    setF2Name(patientName);
    if (dangChotPhieuCho && !laPhieuNhuongNgoaiVienHienTai) {
      setF1Name(patientName);
      capNhatThongTinBNPhieuCho({ hoTenMaBN: patientName }, true);
    }
    setF2Executor(executor);
    kichHoatInTem({
      loai: "TEM_CHI_DINH",
      tenBN: patientName,
      namSinh: "",
      khoa: "",
      nhomMauHienThi: `${f2Abo} (${f2Rh})`,
      maTui: bagCode,
      nhanChePham: layNhanChePhamTrenTem(f2Prod),
      theTich: volume,
      ngayDieuChe: prepDate,
      ngayHetHan: expDate,
      nguoiThucHien: executor,
    });
  };

  const handleInTemOng = (): void => {
    const patientName = chuanHoaChuoiVN(f2Name).trim().toUpperCase();
    const bagCode = f2BagCode.trim().toUpperCase();
    const prepDate = f2PrepDate.trim();
    const expDate = f2ExpDate.trim();
    const executor = chuanHoaChuoiVN(f2Executor).trim().toUpperCase();

    if (
      !patientName ||
      !bagCode ||
      !f2Prod ||
      !f2Abo ||
      !f2Rh ||
      !prepDate ||
      !expDate ||
      !executor
    ) {
      thongBao(
        "Vui lòng điền ĐẦY ĐỦ thông tin Form 2 trước khi in Tem Ống!",
        "error"
      );
      return;
    }

    const checkPrep = kiemTraNgayInTemHopLe(prepDate, false, "Ngày Điều Chế");
    if (!checkPrep.hopLe) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(checkPrep.loi || "Ngày Điều Chế không hợp lệ!", "error");
      return;
    }
    const checkExp = kiemTraNgayInTemHopLe(expDate, false, "Ngày Hết Hạn");
    if (!checkExp.hopLe) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(checkExp.loi || "Ngày Hết Hạn không hợp lệ!", "error");
      return;
    }
    if (checkExp.iso < checkPrep.iso) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        "❌ Ngày Hết Hạn không được nhỏ hơn Ngày Điều Chế trên tem ống!",
        "error"
      );
      return;
    }

    setF2Name(patientName);
    if (dangChotPhieuCho && !laPhieuNhuongNgoaiVienHienTai) {
      setF1Name(patientName);
      capNhatThongTinBNPhieuCho({ hoTenMaBN: patientName }, true);
    }
    setF2Executor(executor);
    kichHoatInTem({
      loai: "TEM_ONG",
      tenBN: patientName,
      namSinh: "",
      khoa: "",
      nhomMauHienThi: `${f2Abo} (${f2Rh})`,
      maTui: bagCode,
      nhanChePham: layNhanChePhamTrenTem(f2Prod),
      theTich: f2Volume.trim(),
      ngayDieuChe: prepDate,
      ngayHetHan: expDate,
      nguoiThucHien: executor,
    });
  };

  const renderNoiDungTem = (d: DuLieuTemInChuanBi): React.ReactNode => {
    const tenChuan = chuanHoaChuoiVN(d.tenBN).toUpperCase();
    const nguoiThucHienChuan = chuanHoaChuoiVN(d.nguoiThucHien).toUpperCase();

    if (d.loai === "TEM_TUI_MAU") {
      const isLongName = tenChuan.length > 18;
      return (
        <div className="orio-tsc-page">
          <div className={`p-f1-name ${isLongName ? "long-text" : ""}`}>
            {tenChuan}
          </div>
          <div className="p-bottom-row">
            <div className="p-f1-details">
              {d.namSinh ? (
                <>
                  NS: {d.namSinh}
                  <br />
                </>
              ) : null}
              {d.khoa}
            </div>
            <div className="p-blood">{d.nhomMauHienThi}</div>
          </div>
        </div>
      );
    }

    if (d.loai === "TEM_CHI_DINH") {
      const isLongExecutor = nguoiThucHienChuan.length > 18;
      return (
        <div className="orio-tsc-page">
          <div className="p-top-row">
            <span className="p-f2-code">{d.maTui}</span>
            <span className="p-f2-prod">{d.nhanChePham}</span>
          </div>
          <div className="p-mid-row">
            <div className="p-f2-dates">
              NĐC: {d.ngayDieuChe}
              <br />
              NHH: {d.ngayHetHan}
            </div>
            <div className="p-mid-right">
              <span className="p-tag-big">CĐ</span>
              <span className="p-vol-small">{d.theTich}ml</span>
            </div>
          </div>
          <div className="p-bottom-row">
            <div
              className="p-f2-exec"
              style={{ fontSize: isLongExecutor ? "6.5pt" : "7.5pt" }}
            >
              {nguoiThucHienChuan}
            </div>
            <div className="p-blood">{d.nhomMauHienThi}</div>
          </div>
        </div>
      );
    }

    const isLongName = tenChuan.length > 14;
    return (
      <div className="orio-tsc-page">
        <div className="p-top-row">
          <span className="p-f2-code">{d.maTui}</span>
          <span className="p-f2-prod">{d.nhanChePham}</span>
        </div>
        <div className="p-mid-row">
          <div className="p-f2-dates">NHH: {d.ngayHetHan}</div>
          <span className="p-tag-big">ỐNG</span>
        </div>
        <div className="p-ong-bottom">
          <div
            className="p-ong-name"
            style={{ fontSize: isLongName ? "6.5pt" : "7.5pt" }}
          >
            {tenChuan}
          </div>
          <div className="p-blood">{d.nhomMauHienThi}</div>
        </div>
      </div>
    );
  };

  const nutXacNhanCapPhatBiKhoa =
    isSandboxMode ||
    dangXuatCapPhat ||
    !phieuCapPhatChoChot ||
    !kiemTraPhieuChoSong.sanSang;

  const maDangChonUpper = phieuCapPhatChoChot
    ? phieuCapPhatChoChot.maTuiMau.trim().toUpperCase()
    : "";

  const nhomMauXemTruocF1 =
    f1Abo && f1Rh
      ? `${f1Abo} (${f1Rh})`
      : f1LaKxd || laPhieuCapCuuKxdHienTai
      ? "KXD"
      : laPhieuNhuongNgoaiVienHienTai ||
        chuanHoaChuoiVN(f1Name).trim().toUpperCase() === "CẤP NGOẠI VIỆN"
      ? "NV"
      : "O (Rh+)";

  return (
    <div>
      {/* CSS CHUẨN KHỔ TEM NHIỆT TSC TTP 247 (1.58in x 0.79in — 0 TEM TRỐNG) & CHẾ ĐỘ ĐÊM */}
      <style>{`
        .orio-btn-xac-nhan-cap-phat {
          background: linear-gradient(90deg, #f97316 0%, #f43f5e 52%, #ec4899 100%) !important;
          color: #ffffff !important;
          border: 1.5px solid rgba(255, 255, 255, 0.35) !important;
          box-shadow: 0 10px 24px rgba(244, 63, 94, 0.3) !important;
        }
        .orio-btn-xac-nhan-cap-phat:hover:not(:disabled) {
          filter: brightness(1.04);
          box-shadow: 0 12px 28px rgba(244, 63, 94, 0.4) !important;
        }
        .orio-midnight .orio-btn-xac-nhan-cap-phat {
          background: linear-gradient(90deg, #ea580c 0%, #e11d48 52%, #db2777 100%) !important;
          border: 1.5px solid rgba(253, 164, 175, 0.55) !important;
          box-shadow: 0 10px 26px rgba(225, 29, 72, 0.38) !important;
        }
        .orio-tsc-page {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          width: 1.58in;
          height: 0.79in;
          box-sizing: border-box;
          padding: 0.04in 0.06in;
          overflow: hidden;
          background: #ffffff;
          color: #000000;
          font-family: Arial, "Segoe UI", sans-serif;
        }
        .orio-tsc-page .p-f1-name {
          font-weight: 900;
          font-size: 9pt;
          text-transform: uppercase;
          margin: 0;
          padding-top: 1px;
          line-height: 1.18;
          white-space: normal;
          overflow: hidden;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          max-height: 0.38in;
        }
        .orio-tsc-page .p-f1-name.long-text {
          font-size: 7pt;
          line-height: 1.12;
        }
        .orio-tsc-page .p-f1-details {
          font-size: 7pt;
          font-weight: 700;
          line-height: 1.15;
        }
        .orio-tsc-page .p-top-row,
        .orio-tsc-page .p-mid-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .orio-tsc-page .p-bottom-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-top: 1px;
        }
        .orio-tsc-page .p-blood {
          font-size: 10.5pt;
          font-weight: 900;
          border: 1px solid #000000;
          padding: 1px 3px;
          border-radius: 3px;
          line-height: 1;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .orio-tsc-page .p-f2-code {
          font-size: 9pt;
          font-weight: 900;
          letter-spacing: -0.2px;
          line-height: 1;
        }
        .orio-tsc-page .p-f2-prod {
          font-size: 7.5pt;
          font-weight: 900;
          color: #000000;
          border: 1px solid #000000;
          padding: 1px 3px;
          border-radius: 2px;
          line-height: 1;
        }
        .orio-tsc-page .p-f2-dates {
          font-size: 6.5pt;
          font-weight: 700;
          line-height: 1.1;
          margin: 0;
        }
        .orio-tsc-page .p-mid-right {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
        }
        .orio-tsc-page .p-tag-big {
          font-size: 9.5pt;
          font-weight: 900;
          line-height: 1;
        }
        .orio-tsc-page .p-vol-small {
          font-size: 7pt;
          font-weight: 900;
          line-height: 1;
          margin-top: 2px;
        }
        .orio-tsc-page .p-f2-exec {
          margin: 0;
          padding-top: 1px;
          flex: 1;
          padding-right: 5px;
          font-weight: 700;
          line-height: 1.08;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          white-space: normal;
          word-wrap: break-word;
        }
        .orio-tsc-page .p-ong-bottom {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex: 1;
          margin-top: 1px;
        }
        .orio-tsc-page .p-ong-name {
          margin: 0;
          padding-top: 1px;
          flex: 1;
          padding-right: 5px;
          font-weight: 900;
          line-height: 1.12;
          white-space: normal;
          word-wrap: break-word;
        }
        @media print {
          .orio-tsc-print-host {
            display: block !important;
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 1.58in !important;
            height: 0.78in !important;
            max-height: 0.78in !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            background: #ffffff !important;
            page-break-before: avoid !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
          .orio-tsc-page {
            width: 1.58in !important;
            height: 0.77in !important;
            max-height: 0.77in !important;
            margin: 0 !important;
            page-break-before: avoid !important;
            page-break-after: avoid !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            break-after: avoid !important;
          }
        }
      `}</style>

      {/* GIAO DIỆN 2 FORM IN TEM (ẨN HOÀN TOÀN KHI IN) */}
      <div className="no-print space-y-4">
        <div className="p-3.5 rounded-2xl bg-cyan-50 border border-cyan-200 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-950 font-bold">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-600 shrink-0" />
            <span>
              Máy in nhiệt{" "}
              <strong>TSC TTP 247 (1.58&quot; × 0.79&quot;)</strong> — Khóa 1
              lệnh = đúng 1 tem (0 tem trống).{" "}
              {laPhieuNhuongNgoaiVienHienTai ? (
                <strong>
                  Đang chốt phiếu Máu nhượng ngoại viện (CẤP NGOẠI VIỆN): có thể
                  bấm chốt xuất kho ngay hoặc in tem nếu cần!
                </strong>
              ) : dangChotPhieuCho ? (
                <strong>
                  Đang chốt phiếu chờ: mọi chỉnh sửa thông tin Bệnh nhân trên
                  Form 1 tự động đồng bộ vào phiếu xuất kho!
                </strong>
              ) : (
                <strong>
                  Bôi đen gõ tên BN mới ➔ tự xóa &amp; khóa Form ➔ Enter mở khóa
                </strong>
              )}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* ================= CỘT TRÁI: FORM 1 + HÀNG ĐỢI CHỜ CHỐT & NÚT XÁC NHẬN CẤP PHÁT ================= */}
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-5 border-2 border-cyan-200 shadow-card space-y-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-cyan-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-cyan-100 text-cyan-700 flex items-center justify-center">
                    <Printer className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-black uppercase text-slate-900">
                      Form 1: Tem Dán Túi Máu
                    </h2>
                    <p className="text-[11px] font-semibold text-slate-500">
                      {laPhieuNhuongNgoaiVienHienTai
                        ? 'Phiếu Nhượng Ngoại Viện — khóa tên "CẤP NGOẠI VIỆN"'
                        : dangChotPhieuCho
                        ? "Đồng bộ 2 chiều với Form 2 & phiếu xuất kho"
                        : "Tự động đồng bộ Tên Bệnh Nhân sang Form 2"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {laPhieuNhuongNgoaiVienHienTai && (
                    <span className="px-2.5 py-1 rounded-xl bg-teal-100 text-teal-900 border border-teal-300 text-[10px] font-black flex items-center gap-1">
                      <Building2 className="w-3 h-3" /> Nhượng NV
                    </span>
                  )}
                  {f1Locked && !dangChotPhieuCho && (
                    <button
                      type="button"
                      onClick={() => {
                        setF1Locked(false);
                        f1DobInputRef.current?.focus();
                      }}
                      className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black flex items-center gap-1"
                    >
                      <Lock className="w-3 h-3" /> Enter mở khóa
                    </button>
                  )}
                  {!dangChotPhieuCho && (
                    <button
                      type="button"
                      onClick={handleTaoBenhNhanMoiF1}
                      className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-cyan-100 text-slate-700 hover:text-cyan-900 border border-slate-200 text-[10px] font-black flex items-center gap-1"
                      title="Xóa sạch Form 1 để nhập bệnh nhân mới"
                    >
                      <RotateCcw className="w-3 h-3" /> BN mới
                    </button>
                  )}
                </div>
              </div>

              {laPhieuNhuongNgoaiVienHienTai && (
                <div className="px-3 py-2 rounded-2xl bg-teal-50 border border-teal-300 text-teal-950 text-[11px] font-bold flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>
                    Phiếu <strong>Máu nhượng ngoại viện</strong> — Miễn Năm sinh
                    &amp; Nhóm máu BN. Bạn có thể bấm chốt xuất kho ngay bên
                    dưới!
                  </span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  {laPhieuNhuongNgoaiVienHienTai
                    ? "Diện Xuất Máu (Khóa chuẩn CẤP NGOẠI VIỆN)"
                    : dangChotPhieuCho
                    ? "Tên Bệnh Nhân (Đồng bộ trực tiếp phiếu xuất kho)"
                    : "Tên Bệnh Nhân (Bôi đen gõ mới ➔ Enter mở khóa)"}
                </label>
                <div className="flex gap-1.5">
                  <input
                    ref={(el) => {
                      f1NameInputRef.current = el;
                    }}
                    type="text"
                    readOnly={laPhieuNhuongNgoaiVienHienTai}
                    value={f1Name}
                    onFocus={(e) => {
                      if (!dangChotPhieuCho) {
                        e.currentTarget.select();
                      }
                    }}
                    onChange={(e) => {
                      handleF1NameChange(e.target.value);
                    }}
                    onBlur={() => {
                      if (laPhieuNhuongNgoaiVienHienTai) return;
                      const norm = chuanHoaChuoiVN(f1Name).trim().toUpperCase();
                      if (norm !== f1Name) {
                        setF1Name(norm);
                        setF2Name(norm);
                      }
                      if (dangChotPhieuCho) {
                        capNhatThongTinBNPhieuCho({ hoTenMaBN: norm }, true);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !laPhieuNhuongNgoaiVienHienTai) {
                        e.preventDefault();
                        const norm = chuanHoaChuoiVN(f1Name)
                          .trim()
                          .toUpperCase();
                        setF1Name(norm);
                        setF2Name(norm);
                        if (dangChotPhieuCho) {
                          capNhatThongTinBNPhieuCho({ hoTenMaBN: norm }, true);
                        }
                        setF1Locked(false);
                        f1DobInputRef.current?.focus();
                      }
                    }}
                    placeholder="NHẬP TÊN CÓ DẤU..."
                    className={`flex-1 px-3.5 py-2.5 rounded-xl border-2 text-sm font-black uppercase focus:outline-none orio-vn-name ${
                      laPhieuNhuongNgoaiVienHienTai
                        ? "border-teal-300 bg-teal-50/70 text-teal-950 cursor-not-allowed"
                        : "border-slate-200 focus:border-cyan-400 bg-slate-50 focus:bg-white"
                    }`}
                  />
                  {f1Locked && !dangChotPhieuCho && (
                    <button
                      type="button"
                      onClick={() => {
                        setF1Locked(false);
                        f1DobInputRef.current?.focus();
                      }}
                      className="px-3 rounded-xl bg-cyan-600 text-white text-xs font-black flex items-center gap-1"
                      title="Mở khóa form (tương đương phím Enter trên điện thoại)"
                    >
                      <Unlock className="w-3.5 h-3.5" /> Mở
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`space-y-3.5 transition ${
                  f1Locked && !dangChotPhieuCho
                    ? "opacity-45 pointer-events-none"
                    : "opacity-100"
                }`}
              >
                {!laPhieuNhuongNgoaiVienHienTai && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-black uppercase text-slate-600">
                        Năm Sinh
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={f1OnlyYear}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setF1OnlyYear(checked);
                            let nextDob = f1Dob;
                            if (checked) {
                              const nums = f1Dob.replace(/\D/g, "");
                              if (nums.length >= 4) {
                                nextDob = nums.slice(-4);
                                setF1Dob(nextDob);
                              }
                            }
                            if (dangChotPhieuCho) {
                              capNhatThongTinBNPhieuCho(
                                {
                                  chiNamSinhBN: checked,
                                  namSinhBN: nextDob,
                                },
                                true
                              );
                            }
                          }}
                          className="w-3.5 h-3.5 accent-cyan-600"
                        />
                        <span>Chỉ năm sinh</span>
                      </label>
                    </div>

                    <div className="relative flex items-center">
                      <input
                        ref={(el) => {
                          f1DobInputRef.current = el;
                        }}
                        type="text"
                        value={f1Dob}
                        maxLength={f1OnlyYear ? 4 : 10}
                        onChange={(e) => {
                          const formatted = dinhDangChuoiNgayNhapTay(
                            e.target.value,
                            f1OnlyYear
                          );
                          setF1Dob(formatted);
                          if (dangChotPhieuCho) {
                            capNhatThongTinBNPhieuCho(
                              { namSinhBN: formatted },
                              true
                            );
                          }
                        }}
                        placeholder={f1OnlyYear ? "yyyy" : "dd/mm/yyyy"}
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border-2 border-slate-200 focus:border-cyan-400 text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none"
                      />
                      <Calendar className="w-4 h-4 text-cyan-600 absolute right-3 pointer-events-none" />
                      <input
                        type="date"
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const [y, m, d] = e.target.value.split("-");
                          const nextVal = f1OnlyYear ? y : `${d}/${m}/${y}`;
                          setF1Dob(nextVal);
                          if (dangChotPhieuCho) {
                            capNhatThongTinBNPhieuCho(
                              { namSinhBN: nextVal },
                              true
                            );
                          }
                        }}
                        className="absolute right-2 w-7 h-7 opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Khoa / Đơn Vị Nhận (Gõ để tìm kiếm)
                  </label>
                  <input
                    type="text"
                    list="orio-khoa-list-247"
                    value={f1Dept}
                    onChange={(e) => {
                      const val = e.target.value;
                      setF1Dept(val);
                      if (dangChotPhieuCho) {
                        capNhatThongTinBNPhieuCho({ donViNhan: val }, true);
                      }
                    }}
                    placeholder="Tìm kiếm hoặc chọn khoa..."
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-cyan-400 text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none"
                  />
                  <datalist id="orio-khoa-list-247">
                    {DANH_SACH_KHOA_NOI_VIEN.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </div>

                {!laPhieuNhuongNgoaiVienHienTai && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-black uppercase text-slate-600">
                        Nhóm Máu Bệnh Nhân
                      </label>
                      {(f1LaKxd || laPhieuCapCuuKxdHienTai) && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
                          ⚡ Cấp cứu: KXD
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1 grid grid-cols-4 bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden">
                        {DANH_SACH_ABO.map((abo) => (
                          <button
                            key={abo}
                            type="button"
                            onClick={() => {
                              setF1Abo(abo);
                              setF1LaKxd(false);
                              if (dangChotPhieuCho && f1Rh) {
                                capNhatThongTinBNPhieuCho(
                                  {
                                    nhomMauBN: `${abo}${
                                      f1Rh === "Rh+" ? "+" : "-"
                                    }`,
                                    xacNhanKhongXacDinh: false,
                                  },
                                  true
                                );
                              }
                            }}
                            className={`py-2.5 text-xs font-black border-r last:border-r-0 border-slate-200 transition ${
                              f1Abo === abo
                                ? "bg-cyan-500 text-white"
                                : "text-slate-600 hover:bg-cyan-50"
                            }`}
                          >
                            {abo}
                          </button>
                        ))}
                      </div>
                      <div className="w-28 grid grid-cols-2 bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden">
                        {(["Rh+", "Rh-"] as const).map((rh) => (
                          <button
                            key={rh}
                            type="button"
                            onClick={() => {
                              setF1Rh(rh);
                              setF1LaKxd(false);
                              if (dangChotPhieuCho && f1Abo) {
                                capNhatThongTinBNPhieuCho(
                                  {
                                    nhomMauBN: `${f1Abo}${
                                      rh === "Rh+" ? "+" : "-"
                                    }`,
                                    xacNhanKhongXacDinh: false,
                                  },
                                  true
                                );
                              }
                            }}
                            className={`py-2.5 text-xs font-black border-r last:border-r-0 border-slate-200 transition ${
                              f1Rh === rh
                                ? "bg-emerald-500 text-white"
                                : "text-slate-600 hover:bg-emerald-50"
                            }`}
                          >
                            {rh === "Rh+" ? "+" : "-"}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleInForm1}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-sky-600 hover:opacity-95 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" /> In Tem Dán Túi Máu
              </button>
            </div>

            {/* KHU VỰC HÀNG ĐỢI ĐA TÚI & NÚT XÁC NHẬN CẤP PHÁT MÁU AN TOÀN (DƯỚI FORM 1) */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-rose-200 shadow-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-xs font-black uppercase text-slate-900">
                        Chốt Xuất Kho Sau Khi In Tem
                      </h3>
                      {soPhieuChoChot > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                          Hàng đợi: {soPhieuChoChot}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 truncate">
                      {soPhieuChoChot > 1
                        ? "Nhấp từng dòng để nạp lên Form 1 & 2 • Còn nhiều túi sẽ ở lại Tab 3"
                        : soPhieuChoChot === 1
                        ? "Túi cuối cùng: chốt xong tự quay về Tab 2 cấp lượt mới"
                        : "Chọn túi ở Tab 2 (Cấp Phát) để đưa vào hàng đợi chốt"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      chuyenTab("CAP_PHAT");
                    }}
                    className="px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[10px] font-black flex items-center gap-1"
                    title="Quay lại Tab 2 chọn thêm túi khác vào hàng đợi"
                  >
                    <Plus className="w-3 h-3" /> Thêm túi (Tab 2)
                  </button>
                  {soPhieuChoChot > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Xóa toàn bộ ${soPhieuChoChot} túi khỏi hàng đợi chờ chốt (không làm mất dữ liệu kho)?`
                          )
                        ) {
                          xoaSachHangDoiCapPhatChoChot();
                        }
                      }}
                      className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700"
                      title="Xóa sạch hàng đợi chờ chốt"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* LUÔN HIỂN THỊ DANH SÁCH HÀNG ĐỢI NGAY TỪ >= 1 TÚI • CLICK LÀ NẠP FORM 1 & FORM 2 */}
              {soPhieuChoChot > 0 && (
                <div className="space-y-1.5">
                  {!phieuCapPhatChoChot && (
                    <div className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-xl">
                      Đang mở chế độ in lại tem túi cũ từ Nhật ký Tab 2. Bấm vào
                      1 phiếu bên dưới để nạp lại Form 1 &amp; 2 và chốt xuất
                      kho:
                    </div>
                  )}

                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                    {hangDoiCapPhatChoChot.map((item, idx) => {
                      const itemCodeUpper = item.maTuiMau.trim().toUpperCase();
                      const dangChon = itemCodeUpper === maDangChonUpper;
                      const itemLaNhuongNV = Boolean(
                        item.laNhuongNgoaiVien ||
                          chuanHoaChuoiVN(item.hoTenMaBN || "")
                            .trim()
                            .toUpperCase() === "CẤP NGOẠI VIỆN"
                      );
                      return (
                        <div
                          key={itemCodeUpper}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            chonPhieuCapPhatChoChot(itemCodeUpper, true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              chonPhieuCapPhatChoChot(itemCodeUpper, true);
                            }
                          }}
                          className={`px-3 py-2 rounded-2xl border-2 flex items-center justify-between gap-2 cursor-pointer transition text-xs ${
                            dangChon
                              ? "bg-rose-50 border-rose-400 shadow-sm"
                              : "bg-slate-50/70 hover:bg-rose-50/40 border-slate-200"
                          }`}
                          title="Nhấp để chọn phiếu này & nạp lại đầy đủ thông tin lên Form 1 & Form 2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                                  dangChon
                                    ? "bg-rose-600 text-white"
                                    : "bg-slate-200 text-slate-700"
                                }`}
                              >
                                #{idx + 1}
                              </span>
                              <span className="font-mono font-black text-slate-900">
                                {item.maTuiMau}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-black text-slate-700">
                                {item.loaiChePham}
                                {item.theTich ? ` ${item.theTich}ml` : ""}
                              </span>
                              {itemLaNhuongNV ? (
                                <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-900 text-[10px] font-black">
                                  {item.nhomMauTui} • Nhượng NV
                                </span>
                              ) : (
                                <span className="text-[10px] font-black text-rose-700">
                                  ({item.nhomMauTui} → {item.nhomMauBN})
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-bold text-slate-700 truncate orio-vn-name mt-0.5">
                              <strong>{chuanHoaChuoiVN(item.hoTenMaBN)}</strong>{" "}
                              {item.namSinhBN ? `(${item.namSinhBN})` : ""} •{" "}
                              {chuanHoaChuoiVN(item.donViNhan)} (
                              {item.phanPhieu})
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {dangChon && (
                              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-lg bg-cyan-100 text-cyan-900 text-[9px] font-black uppercase">
                                Đang chọn
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                xoaPhieuCapPhatChoChot(itemCodeUpper, true);
                              }}
                              className="p-1.5 rounded-xl bg-white hover:bg-rose-100 text-slate-500 hover:text-rose-700 border border-slate-200"
                              title="Bỏ túi này khỏi hàng đợi chờ chốt"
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

              {phieuCapPhatChoChot &&
                kiemTraPhieuChoSong.laCanhBaoDacBiet &&
                kiemTraPhieuChoSong.sanSang && (
                  <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[10px] font-black text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      Túi [{phieuCapPhatChoChot.maTuiMau}] đã có xác nhận chỉ
                      định lâm sàng / cấp cứu từ Tab 2
                    </span>
                  </div>
                )}

              {phieuCapPhatChoChot && !kiemTraPhieuChoSong.sanSang && (
                <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-400 text-rose-950 text-[11px] font-black flex items-start gap-1.5">
                  <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{kiemTraPhieuChoSong.loiChan}</span>
                </div>
              )}

              <button
                type="button"
                disabled={nutXacNhanCapPhatBiKhoa}
                onClick={() => {
                  void handleXacNhanCapPhatTaiTabInTem();
                }}
                className="orio-btn-xac-nhan-cap-phat w-full py-3.5 px-4 rounded-2xl disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 transition active:scale-[0.99]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {dangXuatCapPhat
                    ? "Đang ghi nhận xuất máu..."
                    : phieuCapPhatChoChot && soPhieuChoChot > 1
                    ? `✓ Xác Nhận Cấp Phát [${phieuCapPhatChoChot.maTuiMau}] (Còn ${soPhieuChoChot})`
                    : laPhieuNhuongNgoaiVienHienTai
                    ? "✓ Xác Nhận Xuất Máu Nhượng Ngoại Viện"
                    : "✓ Xác Nhận Cấp Phát Máu An Toàn"}
                </span>
              </button>
            </div>
          </div>

          {/* ================= CỘT PHẢI: FORM 2: TEM CHỈ ĐỊNH & ỐNG NGHIỆM ================= */}
          <div className="bg-white rounded-3xl p-5 border-2 border-violet-200 shadow-card space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-violet-100 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black uppercase text-slate-900">
                    Form 2: Tem Chỉ Định &amp; Ống Nghiệm
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {dangChotPhieuCho
                      ? "Thông số túi khóa chuẩn theo kho (giữ nguyên Người thực hiện)"
                      : "Quét QR tự điền toàn bộ túi máu (giữ nguyên Người thực hiện)"}
                  </p>
                </div>
              </div>
              {dangChotPhieuCho ? (
                <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-black flex items-center gap-1 shrink-0">
                  <Lock className="w-3 h-3" /> Khóa túi chờ
                </span>
              ) : (
                f2Locked && (
                  <button
                    type="button"
                    onClick={() => {
                      setF2Locked(false);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3" /> Enter mở khóa
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  {laPhieuNhuongNgoaiVienHienTai
                    ? "Diện Xuất (Khóa)"
                    : "Tên Bệnh Nhân"}
                </label>
                <input
                  type="text"
                  readOnly={laPhieuNhuongNgoaiVienHienTai}
                  value={f2Name}
                  onChange={(e) => {
                    handleF2NameChange(e.target.value);
                  }}
                  onBlur={() => {
                    if (laPhieuNhuongNgoaiVienHienTai) return;
                    const norm = chuanHoaChuoiVN(f2Name).trim().toUpperCase();
                    if (norm !== f2Name) setF2Name(norm);
                    if (dangChotPhieuCho) {
                      setF1Name(norm);
                      capNhatThongTinBNPhieuCho({ hoTenMaBN: norm }, true);
                    }
                  }}
                  placeholder="NHẬP TÊN CÓ DẤU..."
                  className={`w-full px-3 py-2.5 rounded-xl border-2 text-xs font-black uppercase focus:outline-none orio-vn-name ${
                    laPhieuNhuongNgoaiVienHienTai
                      ? "border-teal-300 bg-teal-50/70 text-teal-950 cursor-not-allowed"
                      : "border-slate-200 focus:border-violet-400 bg-slate-50 focus:bg-white"
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Mã Túi Máu {dangChotPhieuCho ? "(Đã khóa)" : "(Quét / Nhập)"}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    readOnly={dangChotPhieuCho}
                    value={f2BagCode}
                    onFocus={(e) => {
                      if (!dangChotPhieuCho) {
                        e.currentTarget.select();
                      }
                    }}
                    onChange={(e) => {
                      handleF2BagChange(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !dangChotPhieuCho) {
                        e.preventDefault();
                        setF2Locked(false);
                      }
                    }}
                    placeholder="Quét QR / gõ mã..."
                    className={`flex-1 px-3 py-2.5 rounded-xl border-2 text-xs font-black uppercase focus:outline-none transition ${
                      dangChotPhieuCho
                        ? "border-slate-200 bg-slate-100 text-slate-700 cursor-not-allowed"
                        : f2ScanFlash
                        ? "border-emerald-500 bg-emerald-50"
                        : "border-slate-200 focus:border-violet-400 bg-slate-50 focus:bg-white"
                    }`}
                  />
                  {!dangChotPhieuCho && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoCameraF2(true);
                      }}
                      className="px-2.5 rounded-xl bg-violet-100 text-violet-800 border border-violet-200"
                      title="Quét QR túi máu bằng Camera"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div
              className={`space-y-3 transition ${
                dangChotPhieuCho
                  ? "opacity-75 pointer-events-none"
                  : f2Locked
                  ? "opacity-45 pointer-events-none"
                  : "opacity-100"
              }`}
            >
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Chế Phẩm Máu
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden">
                  {danhSachChePham.map((cp) => (
                    <button
                      key={cp.maChePham}
                      type="button"
                      onClick={() => {
                        if (dangChotPhieuCho) return;
                        setF2Prod(cp.maChePham);
                        setF2Volume("");
                      }}
                      className={`py-2 px-1 text-[11px] font-black border-r last:border-r-0 border-slate-200 transition ${
                        f2Prod === cp.maChePham
                          ? "bg-violet-600 text-white"
                          : "text-slate-600 hover:bg-violet-50"
                      }`}
                    >
                      {cp.maChePham}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Thể Tích (mL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly={dangChotPhieuCho}
                    value={f2Volume}
                    onChange={(e) => {
                      if (dangChotPhieuCho) return;
                      setF2Volume(e.target.value.replace(/[^\d]/g, ""));
                    }}
                    placeholder="ml..."
                    className="w-20 px-2 py-2 rounded-xl border-2 border-slate-200 text-center text-xs font-black bg-slate-50 focus:bg-white focus:border-amber-400 focus:outline-none"
                  />
                  {theTichNutNhanhF2.length > 0 && (
                    <div className="flex-1 flex bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden">
                      {theTichNutNhanhF2.map((vol) => (
                        <button
                          key={vol}
                          type="button"
                          onClick={() => {
                            if (dangChotPhieuCho) return;
                            setF2Volume(vol);
                          }}
                          className={`flex-1 py-2 text-xs font-black border-r last:border-r-0 border-slate-200 transition ${
                            f2Volume === vol
                              ? "bg-amber-500 text-white"
                              : "text-slate-600 hover:bg-amber-50"
                          }`}
                        >
                          {vol}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Nhóm Máu Túi
                </label>
                <div className="flex gap-2">
                  <div className="flex-1 grid grid-cols-4 bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden">
                    {DANH_SACH_ABO.map((abo) => (
                      <button
                        key={abo}
                        type="button"
                        onClick={() => {
                          if (dangChotPhieuCho) return;
                          setF2Abo(abo);
                        }}
                        className={`py-2 text-xs font-black border-r last:border-r-0 border-slate-200 transition ${
                          f2Abo === abo
                            ? "bg-cyan-500 text-white"
                            : "text-slate-600 hover:bg-cyan-50"
                        }`}
                      >
                        {abo}
                      </button>
                    ))}
                  </div>
                  <div className="w-28 grid grid-cols-2 bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden">
                    {(["Rh+", "Rh-"] as const).map((rh) => (
                      <button
                        key={rh}
                        type="button"
                        onClick={() => {
                          if (dangChotPhieuCho) return;
                          setF2Rh(rh);
                        }}
                        className={`py-2 text-xs font-black border-r last:border-r-0 border-slate-200 transition ${
                          f2Rh === rh
                            ? "bg-emerald-500 text-white"
                            : "text-slate-600 hover:bg-emerald-50"
                        }`}
                      >
                        {rh === "Rh+" ? "+" : "-"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Ngày Điều Chế
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      readOnly={dangChotPhieuCho}
                      maxLength={10}
                      value={f2PrepDate}
                      onChange={(e) => {
                        if (dangChotPhieuCho) return;
                        setF2PrepDate(
                          dinhDangChuoiNgayNhapTay(e.target.value, false)
                        );
                      }}
                      placeholder="dd/mm/yyyy"
                      className="w-full pl-3 pr-9 py-2 rounded-xl border-2 border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white focus:outline-none"
                    />
                    <Calendar className="w-4 h-4 text-violet-600 absolute right-2.5 pointer-events-none" />
                    {!dangChotPhieuCho && (
                      <input
                        type="date"
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const [y, m, d] = e.target.value.split("-");
                          setF2PrepDate(`${d}/${m}/${y}`);
                        }}
                        className="absolute right-1.5 w-7 h-7 opacity-0 cursor-pointer"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Ngày Hết Hạn
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      readOnly={dangChotPhieuCho}
                      maxLength={10}
                      value={f2ExpDate}
                      onChange={(e) => {
                        if (dangChotPhieuCho) return;
                        setF2ExpDate(
                          dinhDangChuoiNgayNhapTay(e.target.value, false)
                        );
                      }}
                      placeholder="dd/mm/yyyy"
                      className="w-full pl-3 pr-9 py-2 rounded-xl border-2 border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white focus:outline-none"
                    />
                    <Calendar className="w-4 h-4 text-violet-600 absolute right-2.5 pointer-events-none" />
                    {!dangChotPhieuCho && (
                      <input
                        type="date"
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const [y, m, d] = e.target.value.split("-");
                          setF2ExpDate(`${d}/${m}/${y}`);
                        }}
                        className="absolute right-1.5 w-7 h-7 opacity-0 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Người Thực Hiện (Giữ cố định khi in nhiều túi)
              </label>
              <input
                type="text"
                value={f2Executor}
                onChange={(e) => {
                  setF2Executor(e.target.value);
                }}
                onBlur={() => {
                  const norm = chuanHoaChuoiVN(f2Executor).trim().toUpperCase();
                  if (norm !== f2Executor) setF2Executor(norm);
                }}
                placeholder="NHẬP TÊN CÓ DẤU..."
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-violet-400 text-xs font-black uppercase bg-slate-50 focus:bg-white focus:outline-none orio-vn-name"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleInTemChiDinh}
                className="py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-700 hover:opacity-95 text-white text-xs font-black uppercase shadow-md flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> In Tem Chỉ Định
              </button>
              <button
                type="button"
                onClick={handleInTemOng}
                className="py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-95 text-white text-xs font-black uppercase shadow-md flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> In Tem Ống
              </button>
            </div>
          </div>
        </div>

        {/* XEM TRƯỚC TRỰC QUAN 3 MẪU TEM (TỶ LỆ THỰC 1.58" × 0.79") */}
        <div className="bg-white rounded-3xl p-4 border border-sky-100 shadow-card">
          <div className="text-[11px] font-black uppercase text-slate-500 mb-3">
            Xem trước tỷ lệ thực (1.58&quot; × 0.79&quot; — TSC TTP 247):
          </div>
          <div className="flex flex-wrap items-center justify-around gap-4">
            <div className="space-y-1 text-center">
              <div className="text-[10px] font-black text-cyan-700 uppercase">
                Tem Dán Túi Máu
              </div>
              <div className="inline-block border-2 border-dashed border-cyan-300 rounded-lg p-1 bg-slate-50">
                {renderNoiDungTem({
                  loai: "TEM_TUI_MAU",
                  tenBN: f1Name || "NGUYỄN VĂN ẤN",
                  namSinh: laPhieuNhuongNgoaiVienHienTai
                    ? f1Dob
                    : f1Dob || "1985",
                  khoa: f1Dept || "Cấp Cứu",
                  nhomMauHienThi: nhomMauXemTruocF1,
                  maTui: "",
                  nhanChePham: "",
                  theTich: "",
                  ngayDieuChe: "",
                  ngayHetHan: "",
                  nguoiThucHien: "",
                })}
              </div>
            </div>

            <div className="space-y-1 text-center">
              <div className="text-[10px] font-black text-violet-700 uppercase">
                Tem Chỉ Định (CĐ)
              </div>
              <div className="inline-block border-2 border-dashed border-violet-300 rounded-lg p-1 bg-slate-50">
                {renderNoiDungTem({
                  loai: "TEM_CHI_DINH",
                  tenBN: f2Name || "NGUYỄN VĂN ẤN",
                  namSinh: "",
                  khoa: "",
                  nhomMauHienThi: `${f2Abo || "O"} (${f2Rh || "Rh+"})`,
                  maTui: f2BagCode || "CD26-068367",
                  nhanChePham: f2Prod ? layNhanChePhamTrenTem(f2Prod) : "KHC",
                  theTich: f2Volume || "350",
                  ngayDieuChe: f2PrepDate || "01/11/2026",
                  ngayHetHan: f2ExpDate || "12/12/2026",
                  nguoiThucHien: f2Executor || "NHÂN VIÊN XÉT NGHIỆM",
                })}
              </div>
            </div>

            <div className="space-y-1 text-center">
              <div className="text-[10px] font-black text-orange-700 uppercase">
                Tem Ống Nghiệm (ỐNG)
              </div>
              <div className="inline-block border-2 border-dashed border-orange-300 rounded-lg p-1 bg-slate-50">
                {renderNoiDungTem({
                  loai: "TEM_ONG",
                  tenBN: f2Name || "NGUYỄN VĂN ẤN",
                  namSinh: "",
                  khoa: "",
                  nhomMauHienThi: `${f2Abo || "O"} (${f2Rh || "Rh+"})`,
                  maTui: f2BagCode || "CD26-068367",
                  nhanChePham: f2Prod ? layNhanChePhamTrenTem(f2Prod) : "KHC",
                  theTich: f2Volume || "350",
                  ngayDieuChe: f2PrepDate || "01/11/2026",
                  ngayHetHan: f2ExpDate || "12/12/2026",
                  nguoiThucHien: f2Executor || "NHÂN VIÊN XÉT NGHIỆM",
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* VÙNG IN TEM NHIỆT CHUYÊN DỤNG (CHỈ HIỆN KHI BẤM IN — ĐÚNG 1 TEM) */}
      <div className="hidden orio-tsc-print-host">
        {temDangIn && renderNoiDungTem(temDangIn)}
      </div>

      <MayQuetMaVach
        dangMo={moCameraF2 && !dangChotPhieuCho}
        tieuDe="Quét Mã QR Túi Máu Để In Tem 247"
        cheDoLienTuc={false}
        cheDoMacDinh="QR"
        tatAmMacDinh={true}
        onQuetThanhCong={(code) => {
          apDungQrVaoForm2(code);
        }}
        onDong={() => {
          setMoCameraF2(false);
        }}
      />
    </div>
  );
}

export default InTemNhiet247;
