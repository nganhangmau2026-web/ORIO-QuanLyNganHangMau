/**
 * ============================================================================
 *  PHÂN HỆ 3: GIAO NHẬN CHO MƯỢN – ĐỔI TRẢ PDF ĐA TÚI & NHẬN MÁU BÙ (V4.1)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Vá A-02 + E-04: Bắt buộc đối chiếu khớp Loại chế phẩm (KHC / HTTĐL /
 *    KTCPOOL / KTCKIT) giữa túi nợ và túi bù đối xứng 100% với actNhanMauBu_
 *    ở Backend; chặn trường hợp thiếu loại chế phẩm ở cả Quét QR & Nhập thủ công
 *  - Bảo toàn: Xóa tên gán cứng (A11), chặn HSD < NĐC (A4), dọn sạch form khi
 *    rơi vào Outbox (C9), 1–10 túi/biên bản BM.04, 4A ghi đè đóng băng QR
 * ============================================================================
 */

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  X,
} from "lucide-react";
import {
  DANH_SACH_BENH_VIEN_NGOAI_VIEN,
  DANH_SACH_NHOM_MAU,
  layStylePastelChePham,
  layStylePastelTrangThai,
} from "../cauHinh/HangSoHeThong";
import type { TuiMau } from "../cauHinh/KieuDuLieu";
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
  chuanHoaNhomMau,
  kiemTraHanSuDung,
  trichXuatTienTo,
} from "../dichVu/NghiepVuAnToanMau";
import { MayQuetMaVach } from "../thanhPhanDungChung/MayQuetMaVach";

interface ThongTinTuiBuMoi {
  maVachQuet: string;
  maTuiMau: string;
  maTienTo: string;
  loaiChePham: string;
  theTich: string;
  nhomMau: string;
  ngayDieuChe: string;
  hanSuDung: string;
}

type ViTriMoCamera = "TIM_XUAT" | "TIM_NO" | "QUET_TUI_BU" | null;

export function GiaoNhanDoiTraPdf() {
  const {
    auth,
    isAdmin,
    khoMau,
    usersPublic,
    nguonConfig,
    chePhamConfig,
    isSandboxMode,
    khoDangDongBangBanGiao,
    handoverState,
    maTuiDangChoOutbox,
    goiApiCoToken,
    dongBoTuCloud,
    thongBao,
    maTuiChonNhanhGiaoNhan,
    xoaMaTuiChonNhanhGiaoNhan,
  } = useBoNhoUngDung();

  const [tabCon, setTabCon] = useState<"XUAT" | "NHAN">("XUAT");
  const [dangXuLy, setDangXuLy] = useState<boolean>(false);
  const [viTriCamera, setViTriCamera] = useState<ViTriMoCamera>(null);
  const [pdfUrlMoi, setPdfUrlMoi] = useState<string>("");

  const danhSachNhanVien = useMemo(() => {
    const names = usersPublic
      .map((u) => chuanHoaChuoiVN(u.name).trim())
      .filter(Boolean);
    const currentName = chuanHoaChuoiVN(auth?.user.name || "").trim();
    if (currentName && !names.includes(currentName)) {
      names.unshift(currentName);
    }
    return names;
  }, [usersPublic, auth?.user.name]);

  const tenMacDinhNV = useMemo(() => {
    const cur = chuanHoaChuoiVN(auth?.user.name || "").trim();
    if (cur) return cur;
    return danhSachNhanVien[0] || "";
  }, [auth?.user.name, danhSachNhanVien]);

  const danhSachNguonHoatDong = useMemo(
    () => nguonConfig.filter((n) => n.trangThai === "ACTIVE"),
    [nguonConfig]
  );

  const danhSachChePhamHoatDong = useMemo(
    () => chePhamConfig.filter((c) => c.trangThai === "ACTIVE"),
    [chePhamConfig]
  );

  const danhSachTuiChoNhanBu = useMemo(
    () =>
      khoMau.filter(
        (t) =>
          t.trangThai === "Đang Cho Mượn" ||
          t.trangThai === "Đã Xuất Đổi" ||
          t.trangThai.toLowerCase() === "đang cho mượn" ||
          t.trangThai.toLowerCase() === "đã xuất đổi"
      ),
    [khoMau]
  );

  /* ==================== STATE TAB 1: XUẤT ĐA TÚI (1–10 TÚI) ==================== */
  const [maTimXuat, setMaTimXuat] = useState<string>("");
  const [danhSachTuiXuat, setDanhSachTuiXuat] = useState<TuiMau[]>([]);
  const [formXuat, setFormXuat] = useState({
    mucDich: "Cho mượn máu/chế phẩm máu giữa các đơn vị",
    donViNhan: "",
    daiDienNhan: "",
    chucVuNhan: "",
    thanhPhanKhac: "",
    daiDienGiao: tenMacDinhNV,
    chucVuGiao: "Nhân viên",
    tinhTrangTuiMau: "Nguyên vẹn, không bọt khí, đúng nhãn",
    dieuKienBaoQuan: "Đạt yêu cầu quy định",
    lyDo: "",
    yKienDeNghi: "",
    ghiChu: "",
  });

  useEffect(() => {
    if (tenMacDinhNV && !formXuat.daiDienGiao) {
      setFormXuat((prev) => ({ ...prev, daiDienGiao: tenMacDinhNV }));
    }
  }, [tenMacDinhNV, formXuat.daiDienGiao]);

  const laMucDichChoMuon = formXuat.mucDich.includes("Cho mượn");

  const loiDanhSachXuat = useMemo<string[]>(() => {
    const errs: string[] = [];
    for (const b of danhSachTuiXuat) {
      const maUpper = b.maTuiMau.trim().toUpperCase();
      if (maTuiDangChoOutbox.has(maUpper)) {
        errs.push(
          `Túi [${b.maTuiMau}] đang chờ đồng bộ trong Hàng đợi Outbox — hãy gửi Outbox xong trước khi xuất PDF.`
        );
      }
      const hsd = kiemTraHanSuDung(b.hanSuDung);
      if (laMucDichChoMuon) {
        if (b.trangThai !== "Tồn Kho" && b.trangThai !== "Đổi Trả") {
          errs.push(
            `Túi [${b.maTuiMau}] đang ở trạng thái "${b.trangThai}" không thể xuất Cho mượn.`
          );
        }
        if (hsd.trangThai === "HET_HAN") {
          errs.push(
            `Túi [${b.maTuiMau}] ĐÃ HẾT HẠN (${dinhDangNgayVN(
              b.hanSuDung
            )}) — CẤM xuất Cho mượn!`
          );
        }
      } else {
        if (
          b.trangThai !== "Tồn Kho" &&
          b.trangThai !== "Đổi Trả" &&
          b.trangThai !== "Hết Hạn"
        ) {
          errs.push(
            `Túi [${b.maTuiMau}] đang ở trạng thái "${b.trangThai}" không thể xuất Đổi trả.`
          );
        }
      }
    }
    return errs;
  }, [danhSachTuiXuat, laMucDichChoMuon, maTuiDangChoOutbox]);

  useEffect(() => {
    if (!maTuiChonNhanhGiaoNhan) return;
    const keyUpper = maTuiChonNhanhGiaoNhan.trim().toUpperCase();
    const found = khoMau.find(
      (t) => t.maTuiMau.trim().toUpperCase() === keyUpper
    );
    if (found) {
      if (
        found.trangThai !== "Tồn Kho" &&
        found.trangThai !== "Đổi Trả" &&
        found.trangThai !== "Hết Hạn"
      ) {
        phatAmThanhYKhoa("NGUY_HIEM");
        thongBao(
          `❌ Túi [${found.maTuiMau}] đang ở trạng thái "${found.trangThai}", không thể đưa vào Biên bản giao nhận!`,
          "error"
        );
      } else {
        setTabCon("XUAT");
        setDanhSachTuiXuat((prev) => {
          if (prev.some((x) => x.maTuiMau.toUpperCase() === keyUpper)) {
            return prev;
          }
          return [...prev, found].slice(0, 10);
        });
        phatAmThanhYKhoa("THANH_CONG");
        thongBao(
          `Đã thêm túi [${found.maTuiMau}] vào danh sách xuất Biên bản BM.04.XN.QTQL.49!`,
          "info"
        );
      }
    }
    xoaMaTuiChonNhanhGiaoNhan();
  }, [maTuiChonNhanhGiaoNhan, khoMau, xoaMaTuiChonNhanhGiaoNhan, thongBao]);

  /* ==================== STATE TAB 2: NHẬN MÁU BÙ TRẢ NỢ ==================== */
  const [maTimNo, setMaTimNo] = useState<string>("");
  const [tuiNoCu, setTuiNoCu] = useState<TuiMau | null>(null);
  const [cheDoNhapTuiBu, setCheDoNhapTuiBu] = useState<"SCAN" | "MANUAL">(
    "SCAN"
  );
  const [maQuetTuiBu, setMaQuetTuiBu] = useState<string>("");
  const [maNguonTuiBu, setMaNguonTuiBu] = useState<string>(
    danhSachNguonHoatDong[0]?.maNguon || "BVCT"
  );
  const [formThuCongTuiBu, setFormThuCongTuiBu] = useState({
    maTuiMau: "",
    nhomMau: "O+",
    loaiChePham: "KHC",
    theTich: "350",
    ngayDieuChe: "",
    hanSuDung: "",
  });
  const [tuiBuMoi, setTuiBuMoi] = useState<ThongTinTuiBuMoi | null>(null);
  const [nguoiNhanBu, setNguoiNhanBu] = useState<string>(tenMacDinhNV);

  useEffect(() => {
    if (tenMacDinhNV && !nguoiNhanBu) {
      setNguoiNhanBu(tenMacDinhNV);
    }
  }, [tenMacDinhNV, nguoiNhanBu]);

  useEffect(() => {
    if (
      danhSachNguonHoatDong.length > 0 &&
      !danhSachNguonHoatDong.some((n) => n.maNguon === maNguonTuiBu)
    ) {
      setMaNguonTuiBu(danhSachNguonHoatDong[0].maNguon);
    }
  }, [danhSachNguonHoatDong, maNguonTuiBu]);

  // A-02 + E-04: Đối chiếu đầy đủ 4 chốt: Chế phẩm, Nhóm máu, Thể tích, HSD & NĐC
  const ketQuaDoiChieu = useMemo(() => {
    if (!tuiNoCu || !tuiBuMoi) return null;
    const loiList: string[] = [];

    const cpCu = chuanHoaLoaiChePham(tuiNoCu.loaiChePham);
    const cpMoi = chuanHoaLoaiChePham(tuiBuMoi.loaiChePham);
    if (!cpMoi) {
      loiList.push("THIẾU LOẠI CHẾ PHẨM TÚI BÙ");
    } else if (cpCu && cpCu.toUpperCase() !== cpMoi.toUpperCase()) {
      loiList.push(`BẤT ĐỒNG LOẠI CHẾ PHẨM (Túi nợ ${cpCu} ≠ Túi bù ${cpMoi})`);
    }

    if (
      chuanHoaNhomMau(tuiNoCu.nhomMau) !== chuanHoaNhomMau(tuiBuMoi.nhomMau)
    ) {
      loiList.push(
        `BẤT ĐỒNG NHÓM MÁU (Túi nợ ${tuiNoCu.nhomMau} ≠ Túi bù ${tuiBuMoi.nhomMau})`
      );
    }
    const volCu = String(tuiNoCu.theTich || "").replace(/[^\d]/g, "");
    const volMoi = String(tuiBuMoi.theTich || "").replace(/[^\d]/g, "");
    if (volCu && volMoi && volCu !== volMoi) {
      loiList.push(`LỆCH THỂ TÍCH (Túi nợ ${volCu}mL ≠ Túi bù ${volMoi}mL)`);
    }
    const hsdMoi = kiemTraHanSuDung(tuiBuMoi.hanSuDung);
    if (hsdMoi.trangThai === "HET_HAN") {
      loiList.push(
        `TÚI BÙ ĐÃ HẾT HẠN SỬ DỤNG (${dinhDangNgayVN(tuiBuMoi.hanSuDung)})`
      );
    }
    if (
      tuiBuMoi.ngayDieuChe &&
      tuiBuMoi.hanSuDung &&
      tuiBuMoi.hanSuDung < tuiBuMoi.ngayDieuChe
    ) {
      loiList.push(
        `HẠN SỬ DỤNG (${dinhDangNgayVN(
          tuiBuMoi.hanSuDung
        )}) NHỎ HƠN NGÀY ĐIỀU CHẾ (${dinhDangNgayVN(tuiBuMoi.ngayDieuChe)})`
      );
    }
    return {
      khopHoanToan: loiList.length === 0,
      thongDiep:
        loiList.length === 0
          ? "✅ THÔNG TIN KHỚP TUYỆT ĐỐI (CHẾ PHẨM • NHÓM MÁU • THỂ TÍCH • CÒN HẠN). Đủ điều kiện chốt nhận bù vào kho."
          : `❌ CẢNH BÁO: ${loiList.join(" • ")}`,
    };
  }, [tuiNoCu, tuiBuMoi]);

  const xacNhanAdminGhiDeDongBang = (tenThaoTac: string): boolean => {
    if (!isAdmin || !khoDangDongBangBanGiao) return true;
    return window.confirm(
      `⚠️ CẢNH BÁO ĐÓNG BĂNG BÀN GIAO (4A):\n\nHiện kho máu đang tạm đóng băng để bàn giao Ca ${
        handoverState?.shift || ""
      } (${handoverState?.senderName || "NV giao"} ➔ ${
        handoverState?.verifierName || "đang chờ"
      }).\n\nAdmin có chắc chắn muốn ghi đè thực hiện [${tenThaoTac}] không?\n(Thao tác sẽ được lưu vết ADMIN_OVERRIDE_FROZEN_KHO trong AUDIT_LOGS)`
    );
  };

  /* ==================== HÀM XỬ LÝ TAB 1: XUẤT PDF ĐA TÚI ==================== */

  const themTuiVaoBienBan = async (raw: string): Promise<void> => {
    const parsed = bocTachMaVachTuiMau(raw);
    const queryId = (parsed.maTuiMau || raw).trim().toUpperCase();
    if (!queryId) return;

    if (maTuiDangChoOutbox.has(queryId)) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Túi [${queryId}] đang nằm trong Hàng đợi Offline (Outbox) — Hãy đẩy đồng bộ xong trước khi lập biên bản!`,
        "warning"
      );
      return;
    }

    if (danhSachTuiXuat.length >= 10) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao("Tối đa 10 túi máu trên cùng 1 Biên bản giao nhận!", "warning");
      return;
    }
    if (
      danhSachTuiXuat.some((x) => x.maTuiMau.trim().toUpperCase() === queryId)
    ) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `Túi [${queryId}] đã có sẵn trong danh sách biên bản!`,
        "warning"
      );
      setMaTimXuat("");
      return;
    }

    setPdfUrlMoi("");
    const localFound = khoMau.find(
      (t) => t.maTuiMau.trim().toUpperCase() === queryId
    );
    let bag: TuiMau | null = localFound || null;

    if (!bag) {
      setDangXuLy(true);
      const res = await goiApiCoToken("timTuiMau", { query: queryId });
      setDangXuLy(false);
      if (res.ok && res.body.bag) {
        bag = res.body.bag as TuiMau;
      }
    }

    if (!bag) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(`Không tìm thấy túi [${queryId}] trong kho!`, "error");
      return;
    }

    if (
      bag.trangThai !== "Tồn Kho" &&
      bag.trangThai !== "Đổi Trả" &&
      bag.trangThai !== "Hết Hạn"
    ) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        `❌ CHẶN CỨNG: Túi [${bag.maTuiMau}] đang ở trạng thái "${bag.trangThai}", không thể thêm vào Biên bản!`,
        "error"
      );
      setMaTimXuat("");
      return;
    }

    const hsd = kiemTraHanSuDung(bag.hanSuDung);
    if (hsd.trangThai === "HET_HAN") {
      phatAmThanhYKhoa("NGUY_HIEM");
      if (laMucDichChoMuon) {
        thongBao(
          `❌ Túi [${bag.maTuiMau}] ĐÃ HẾT HẠN (${dinhDangNgayVN(
            bag.hanSuDung
          )}) — Không thể xuất Cho mượn (chỉ được chọn mục đích Đổi trả chất lượng)!`,
          "error"
        );
      }
    } else if (hsd.trangThai === "SAP_HET_HAN") {
      phatAmThanhYKhoa("CANH_BAO");
    } else {
      phatAmThanhYKhoa("THANH_CONG");
    }

    const bagFound = bag;
    setDanhSachTuiXuat((prev) => [...prev, bagFound]);
    setMaTimXuat("");
    if (hsd.trangThai !== "HET_HAN" || !laMucDichChoMuon) {
      thongBao(
        `✅ Đã thêm [${bagFound.maTuiMau}] (${bagFound.nhomMau} • ${bagFound.theTich}mL) vào biên bản.`,
        "success"
      );
    }
  };

  const handleSubmitTimXuat = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    void themTuiVaoBienBan(maTimXuat);
  };

  const handleXuatBienBanPdf = async (): Promise<void> => {
    if (danhSachTuiXuat.length === 0 || isSandboxMode) return;
    if (loiDanhSachXuat.length > 0) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(loiDanhSachXuat[0], "error");
      return;
    }
    const donViNhanNfc = chuanHoaChuoiVN(formXuat.donViNhan).trim();
    if (!donViNhanNfc) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        "Vui lòng nhập Đơn vị nhận trước khi xuất Biên bản PDF!",
        "error"
      );
      return;
    }

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang("Xuất Biên Bản PDF")) return;
      confirmFreezeOverride = true;
    }

    const now = layGioTinCay();
    const end = new Date(now.getTime() + 30 * 60000);
    const pNow = layThanhPhanGioVN(now);
    const pEnd = layThanhPhanGioVN(end);

    const laNhieuTui = danhSachTuiXuat.length > 1;
    const soBienBan = laNhieuTui
      ? `${danhSachTuiXuat[0].maTuiMau} (+${danhSachTuiXuat.length - 1})`
      : danhSachTuiXuat[0].maTuiMau;

    const daiDienGiaoChuan = chuanHoaChuoiVN(
      formXuat.daiDienGiao || tenMacDinhNV
    ).trim();

    const payloadData: Record<string, string> = {
      SoBienBan: soBienBan,
      SoLuongTui: String(danhSachTuiXuat.length),
      KinhGui: donViNhanNfc,
      Gio: pad2(pNow.hour),
      Phut: pad2(pNow.minute),
      Ngay: pad2(pNow.day),
      Thang: pad2(pNow.month),
      Nam: String(pNow.year).slice(-2),
      GioKetThuc: pad2(pEnd.hour),
      PhutKetThuc: pad2(pEnd.minute),
      NgayHienTai: pad2(pNow.day),
      ThangHienTai: pad2(pNow.month),
      NamHienTai: String(pNow.year).slice(-2),
      DiaDiem: "Khoa Xét nghiệm Bệnh viện Đa khoa Cà Mau",
      CheckDoiTra: formXuat.mucDich.includes("Đổi trả") ? "☒" : "☐",
      CheckChoMuon: laMucDichChoMuon ? "☒" : "☐",
      CheckHoanTra: "☐",
      DonViGiao: "Khoa Xét Nghiệm - BVĐK Cà Mau",
      DaiDienGiao: daiDienGiaoChuan,
      ChucVuGiao: chuanHoaChuoiVN(formXuat.chucVuGiao),
      DonViNhan: donViNhanNfc,
      DaiDienNhan: chuanHoaChuoiVN(formXuat.daiDienNhan).trim(),
      ChucVuNhan: chuanHoaChuoiVN(formXuat.chucVuNhan).trim(),
      ThanhPhanKhac:
        chuanHoaChuoiVN(formXuat.thanhPhanKhac).trim() || "Không có",
      MaTui: danhSachTuiXuat.map((b) => b.maTuiMau).join("\n"),
      ChePham: danhSachTuiXuat
        .map((b) => chuanHoaLoaiChePham(b.loaiChePham))
        .join("\n"),
      NhomMau: danhSachTuiXuat.map((b) => b.nhomMau).join("\n"),
      TheTich: danhSachTuiXuat.map((b) => b.theTich).join("\n"),
      NgayDieuChe: danhSachTuiXuat
        .map((b) => dinhDangNgayVN(b.ngayDieuChe))
        .join("\n"),
      HanSuDung: danhSachTuiXuat
        .map((b) => dinhDangNgayVN(b.hanSuDung))
        .join("\n"),
      TinhTrangTuiMau: chuanHoaChuoiVN(formXuat.tinhTrangTuiMau).trim(),
      DieuKienBaoQuan: chuanHoaChuoiVN(formXuat.dieuKienBaoQuan).trim(),
      LyDo: chuanHoaChuoiVN(formXuat.lyDo).trim() || "Không có",
      YKienDeNghi: chuanHoaChuoiVN(formXuat.yKienDeNghi).trim(),
      GhiChu: chuanHoaChuoiVN(formXuat.ghiChu).trim(),
      SoBan: "02",
    };

    const maTuiList = danhSachTuiXuat.map((b) => b.maTuiMau);

    setDangXuLy(true);
    let res = await goiApiCoToken("xuatBienBanPdf", {
      maTuiList,
      data: payloadData,
      confirmFreezeOverride,
    });

    if (
      !res.ok &&
      isAdmin &&
      String(res.body.code || "") === "ADMIN_CONFIRM_FROZEN_KHO" &&
      !confirmFreezeOverride
    ) {
      if (
        window.confirm(
          `${String(
            res.body.message || "Kho đang đóng băng bàn giao."
          )}\n\nAdmin có chắc chắn muốn ghi đè xuất Biên bản PDF không?`
        )
      ) {
        res = await goiApiCoToken("xuatBienBanPdf", {
          maTuiList,
          data: payloadData,
          confirmFreezeOverride: true,
        });
      }
    }
    setDangXuLy(false);

    if (!res.ok) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể tạo Biên bản PDF."),
        "error"
      );
      if (String(res.body.code || "") === "BAG_STATUS_CHANGED") {
        await dongBoTuCloud(true);
      }
      return;
    }

    const url = String(res.body.pdfUrl || "");
    setPdfUrlMoi(url);
    setDanhSachTuiXuat([]);
    setMaTimXuat("");
    phatAmThanhYKhoa("THANH_CONG");
    thongBao(
      `✅ Tạo Biên bản PDF BM.04.XN.QTQL.49 (${maTuiList.length} túi) & cập nhật kho thành công!`,
      "success"
    );
  };

  /* ==================== HÀM XỬ LÝ TAB 2: NHẬN MÁU BÙ ==================== */

  const timTuiNoCu = async (raw: string): Promise<void> => {
    const parsed = bocTachMaVachTuiMau(raw);
    const queryId = (parsed.maTuiMau || raw).trim().toUpperCase();
    if (!queryId) return;

    setMaTimNo(queryId);
    setTuiBuMoi(null);
    setDangXuLy(true);
    const res = await goiApiCoToken("timTuiMau", { query: queryId });
    setDangXuLy(false);

    if (!res.ok || !res.body.bag) {
      setTuiNoCu(null);
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        String(res.body.message || `Không tìm thấy mã túi [${queryId}]!`),
        "error"
      );
      return;
    }

    const bag = res.body.bag as TuiMau;
    const stLower = bag.trangThai.trim().toLowerCase();
    if (stLower !== "đang cho mượn" && stLower !== "đã xuất đổi") {
      setTuiNoCu(null);
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        `❌ Túi [${bag.maTuiMau}] đang ở trạng thái "${bag.trangThai}", không thuộc danh sách chờ nhận bù (Đang Cho Mượn / Đã Xuất Đổi)!`,
        "error"
      );
      return;
    }

    setTuiNoCu(bag);
    setFormThuCongTuiBu((prev) => ({
      ...prev,
      loaiChePham: chuanHoaLoaiChePham(bag.loaiChePham) || prev.loaiChePham,
      nhomMau: chuanHoaNhomMau(bag.nhomMau) || prev.nhomMau,
      theTich: String(bag.theTich || "").replace(/[^\d]/g, "") || prev.theTich,
    }));
    phatAmThanhYKhoa("THANH_CONG");
    thongBao(
      `✅ Tìm thấy túi nợ [${bag.maTuiMau}] (${chuanHoaLoaiChePham(
        bag.loaiChePham
      )} • ${bag.nhomMau} • ${
        bag.theTich
      }mL). Vui lòng quét hoặc nhập túi bù mới.`,
      "success"
    );
  };

  const handleSubmitTimNo = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    void timTuiNoCu(maTimNo);
  };

  const xuLyQuetTuiBu = (raw: string): void => {
    const parsed = bocTachMaVachTuiMau(raw);
    if (!parsed.hopLe || !parsed.laMaQrDayDu) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        "❌ Mã QR túi bù phải đủ chuẩn 8 trường ngăn cách bởi dấu '|'. Nếu chỉ có mã ngắn, hãy chuyển sang Nhập Thủ Công!",
        "error"
      );
      return;
    }
    const cpChuan = chuanHoaLoaiChePham(parsed.loaiChePham);
    if (!cpChuan) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao("❌ Mã QR túi bù bị thiếu Loại chế phẩm hợp lệ!", "error");
      return;
    }
    setMaQuetTuiBu(parsed.maVachQuet);
    setTuiBuMoi({
      maVachQuet: parsed.maVachQuet,
      maTuiMau: parsed.maTuiMau,
      maTienTo: parsed.maTienTo,
      loaiChePham: cpChuan,
      theTich: parsed.theTich,
      nhomMau: parsed.nhomMau,
      ngayDieuChe: parsed.ngayDieuChe,
      hanSuDung: parsed.hanSuDung,
    });
    const hsdCheck = kiemTraHanSuDung(parsed.hanSuDung);
    phatAmThanhYKhoa(
      hsdCheck.trangThai === "HET_HAN" ? "NGUY_HIEM" : "THANH_CONG"
    );
  };

  const handleSubmitQuetTuiBu = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    xuLyQuetTuiBu(maQuetTuiBu);
  };

  const handleSubmitThuCongTuiBu = (
    e: React.FormEvent<HTMLFormElement>
  ): void => {
    e.preventDefault();
    const maUpper = formThuCongTuiBu.maTuiMau.trim().toUpperCase();
    const cpChuan = chuanHoaLoaiChePham(formThuCongTuiBu.loaiChePham);
    if (
      !maUpper ||
      !cpChuan ||
      !formThuCongTuiBu.ngayDieuChe ||
      !formThuCongTuiBu.hanSuDung
    ) {
      thongBao(
        "Vui lòng nhập đủ Mã túi bù, Loại chế phẩm, Ngày điều chế và Hạn sử dụng!",
        "error"
      );
      return;
    }
    if (formThuCongTuiBu.hanSuDung < formThuCongTuiBu.ngayDieuChe) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        "❌ Lỗi ngày tháng: Hạn sử dụng nhỏ hơn Ngày điều chế!",
        "error"
      );
      return;
    }
    setTuiBuMoi({
      maVachQuet: maUpper,
      maTuiMau: maUpper,
      maTienTo: trichXuatTienTo(maUpper),
      loaiChePham: cpChuan,
      theTich: formThuCongTuiBu.theTich,
      nhomMau: formThuCongTuiBu.nhomMau,
      ngayDieuChe: formThuCongTuiBu.ngayDieuChe,
      hanSuDung: formThuCongTuiBu.hanSuDung,
    });
  };

  const handleChotNhanBu = async (): Promise<void> => {
    if (!tuiNoCu || !tuiBuMoi || isSandboxMode) return;
    if (!ketQuaDoiChieu?.khopHoanToan) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        ketQuaDoiChieu?.thongDiep ||
          "Thông tin túi bù chưa khớp với túi nợ hoặc đã hết hạn — không thể chốt!",
        "error"
      );
      return;
    }

    let confirmFreezeOverride = false;
    if (isAdmin && khoDangDongBangBanGiao) {
      if (!xacNhanAdminGhiDeDongBang("Nhận Máu Bù")) return;
      confirmFreezeOverride = true;
    }

    const nguonChon =
      danhSachNguonHoatDong.find((n) => n.maNguon === maNguonTuiBu) ||
      danhSachNguonHoatDong[0];

    const oldMa = tuiNoCu.maTuiMau;
    const newMa = tuiBuMoi.maTuiMau;
    const payloadNhanBu = {
      oldMaTuiMau: oldMa,
      nguoiThaoTac: chuanHoaChuoiVN(nguoiNhanBu || tenMacDinhNV),
      confirmFreezeOverride,
      newBag: {
        ...tuiBuMoi,
        donViCungCap:
          nguonChon?.tenDonVi ||
          tuiNoCu.donViCungCap ||
          "BV Huyết Học - Truyền Máu Cần Thơ",
        nhomNguonBaoCao:
          nguonChon?.nhomBaoCao || tuiNoCu.nhomNguonBaoCao || "TM-HN-CD",
      },
    };

    setDangXuLy(true);
    let res = await goiApiCoToken("nhanMauBu", payloadNhanBu, {
      choPhepOutbox: true,
      moTaOutbox: `Nhận máu bù [${newMa}] trả nợ [${oldMa}]`,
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
          )}\n\nAdmin có chắc chắn muốn ghi đè chốt Nhận máu bù không?`
        )
      ) {
        res = await goiApiCoToken(
          "nhanMauBu",
          { ...payloadNhanBu, confirmFreezeOverride: true },
          {
            choPhepOutbox: true,
            moTaOutbox: `Nhận máu bù [${newMa}] trả nợ [${oldMa}]`,
          }
        );
      }
    }
    setDangXuLy(false);

    if (!res.ok && !res.queued) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(String(res.body.message || "Lỗi chốt nhận máu bù."), "error");
      return;
    }

    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            `✅ Hoàn tất chốt túi cũ [${oldMa}] và nhập túi bù [${newMa}] vào kho!`
        ),
        "success"
      );
    } else {
      phatAmThanhYKhoa("CANH_BAO");
    }
    setTuiNoCu(null);
    setTuiBuMoi(null);
    setMaTimNo("");
    setMaQuetTuiBu("");
    setFormThuCongTuiBu((prev) => ({ ...prev, maTuiMau: "" }));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setTabCon("XUAT");
          }}
          className={`p-3.5 rounded-2xl border-2 text-xs sm:text-sm font-black uppercase flex items-center justify-center gap-2 transition shadow-card ${
            tabCon === "XUAT"
              ? "bg-rose-100 border-rose-400 text-rose-950"
              : "bg-white border-sky-100 text-slate-600 hover:bg-rose-50/40"
          }`}
        >
          <ArrowUpFromLine className="w-4 h-4 text-rose-600 shrink-0" />
          <span>Xuất Cho Mượn / Đổi Trả</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTabCon("NHAN");
          }}
          className={`p-3.5 rounded-2xl border-2 text-xs sm:text-sm font-black uppercase flex items-center justify-center gap-2 transition shadow-card ${
            tabCon === "NHAN"
              ? "bg-indigo-100 border-indigo-400 text-indigo-950"
              : "bg-white border-sky-100 text-slate-600 hover:bg-indigo-50/40"
          }`}
        >
          <ArrowDownToLine className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Nhận Máu Bù ({danhSachTuiChoNhanBu.length})</span>
        </button>
      </div>

      {pdfUrlMoi && (
        <div className="p-4 rounded-3xl bg-amber-50 border-2 border-amber-300 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-amber-950 text-xs font-black">
            <FileText className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              Biên bản giao nhận PDF (BM.04.XN.QTQL.49) đã tạo thành công và lưu
              trên Drive!
            </span>
          </div>
          <a
            href={pdfUrlMoi}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="w-4 h-4" /> Mở &amp; In Biên Bản PDF{" "}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* ==================== TAB 1: XUẤT ĐA TÚI (1–10 TÚI) ==================== */}
      {tabCon === "XUAT" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-black uppercase text-slate-900">
                1. Quét / Thêm Túi Xuất ({danhSachTuiXuat.length}/10)
              </h3>
              {danhSachTuiXuat.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDanhSachTuiXuat([]);
                  }}
                  className="text-[11px] font-black text-rose-600 hover:underline"
                >
                  Xóa hết
                </button>
              )}
            </div>

            <form onSubmit={handleSubmitTimXuat} className="flex gap-2">
              <div className="relative flex-1">
                <ScanBarcode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={maTimXuat}
                  onChange={(e) => {
                    setMaTimXuat(e.target.value);
                  }}
                  placeholder="Quét thêm 1–10 túi vào biên bản..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-2xl border-2 border-slate-200 text-xs font-black uppercase bg-slate-50 focus:bg-white focus:border-rose-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setViTriCamera("TIM_XUAT");
                }}
                className="px-3 rounded-2xl bg-indigo-100 text-indigo-900 border border-indigo-200"
                title="Quét Camera"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="submit"
                disabled={dangXuLy}
                className="px-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm
              </button>
            </form>

            {danhSachTuiXuat.length === 0 ? (
              <div className="py-8 text-center text-xs font-semibold text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200 px-3">
                Quét 1 hoặc nhiều túi máu (tối đa 10 túi) để gộp chung trên cùng
                1 Biên bản giao nhận <strong>BM.04.XN.QTQL.49</strong>.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[390px] overflow-y-auto pr-1">
                {danhSachTuiXuat.map((tui, idx) => {
                  const hsd = kiemTraHanSuDung(tui.hanSuDung);
                  return (
                    <div
                      key={tui.maTuiMau}
                      className={`p-3 rounded-2xl border-2 space-y-1.5 text-xs ${
                        hsd.trangThai === "HET_HAN"
                          ? "bg-rose-100/80 border-rose-400"
                          : "bg-rose-50/50 border-rose-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-sm font-black text-slate-900">
                            #{idx + 1}. {tui.maTuiMau}
                          </span>
                          <div className="text-[11px] font-bold text-slate-600">
                            {chuanHoaLoaiChePham(tui.loaiChePham)} •{" "}
                            {tui.theTich}mL • HSD:{" "}
                            <strong
                              className={
                                hsd.trangThai === "HET_HAN"
                                  ? "text-rose-600"
                                  : "text-slate-900"
                              }
                            >
                              {dinhDangNgayVN(tui.hanSuDung)}
                            </strong>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-sm font-black">
                            {tui.nhomMau}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setDanhSachTuiXuat((prev) =>
                                prev.filter((x) => x.maTuiMau !== tui.maTuiMau)
                              );
                            }}
                            className="p-1.5 rounded-lg bg-white hover:bg-rose-100 text-rose-600 border border-rose-200"
                            title="Bỏ túi này khỏi biên bản"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {hsd.trangThai === "HET_HAN" && (
                        <div className="text-[11px] font-black text-rose-800 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>
                            {laMucDichChoMuon
                              ? "CHẶN CỨNG: TÚI HẾT HẠN — KHÔNG ĐƯỢC CHO MƯỢN!"
                              : "Túi hết hạn (hợp lệ cho mục đích Đổi trả chất lượng)"}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className={`lg:col-span-7 bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3.5 transition ${
              danhSachTuiXuat.length > 0
                ? "opacity-100"
                : "opacity-55 pointer-events-none"
            }`}
          >
            <h3 className="text-sm font-black uppercase text-slate-900 border-b border-slate-100 pb-2">
              2. Hoàn Thiện Biên Bản Giao Nhận (BM.04.XN.QTQL.49)
            </h3>

            {loiDanhSachXuat.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-rose-100 border-2 border-rose-400 text-rose-950 text-xs font-black space-y-1">
                <div className="flex items-center gap-1.5 uppercase text-rose-800">
                  <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Không đủ điều kiện xuất Biên bản:</span>
                </div>
                {loiDanhSachXuat.map((err) => (
                  <div key={err}>• {err}</div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Nhân viên đại diện giao
                </label>
                <select
                  value={formXuat.daiDienGiao}
                  onChange={(e) => {
                    setFormXuat((prev) => ({
                      ...prev,
                      daiDienGiao: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  {danhSachNhanVien.map((nv) => (
                    <option key={nv} value={nv}>
                      {nv}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Mục đích xuất
                </label>
                <select
                  value={formXuat.mucDich}
                  onChange={(e) => {
                    setFormXuat((prev) => ({
                      ...prev,
                      mucDich: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option>Cho mượn máu/chế phẩm máu giữa các đơn vị</option>
                  <option>Đổi trả máu/chế phẩm máu do vấn đề chất lượng</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Đơn vị nhận (Bệnh viện / Trung tâm) *
                </label>
                <input
                  type="text"
                  list="ds-bv-ngoai-vien-pdf"
                  value={formXuat.donViNhan}
                  onChange={(e) => {
                    setFormXuat((prev) => ({
                      ...prev,
                      donViNhan: e.target.value,
                    }));
                  }}
                  placeholder="VD: Bệnh viện Huyết học - Truyền máu Cần Thơ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                />
                <datalist id="ds-bv-ngoai-vien-pdf">
                  <option value="Bệnh viện Huyết Học - Truyền Máu Cần Thơ" />
                  {DANH_SACH_BENH_VIEN_NGOAI_VIEN.map((bv) => (
                    <option key={bv} value={bv} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Người nhận
                </label>
                <input
                  type="text"
                  value={formXuat.daiDienNhan}
                  onChange={(e) => {
                    setFormXuat((prev) => ({
                      ...prev,
                      daiDienNhan: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Chức vụ
                </label>
                <input
                  type="text"
                  value={formXuat.chucVuNhan}
                  onChange={(e) => {
                    setFormXuat((prev) => ({
                      ...prev,
                      chucVuNhan: e.target.value,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Thành phần khác
                </label>
                <input
                  type="text"
                  value={formXuat.thanhPhanKhac}
                  onChange={(e) => {
                    setFormXuat((prev) => ({
                      ...prev,
                      thanhPhanKhac: e.target.value,
                    }));
                  }}
                  placeholder="Trống = Không có"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Tình trạng túi máu
                  </label>
                  <input
                    type="text"
                    value={formXuat.tinhTrangTuiMau}
                    onChange={(e) => {
                      setFormXuat((prev) => ({
                        ...prev,
                        tinhTrangTuiMau: e.target.value,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Điều kiện bảo quản / Vận chuyển
                  </label>
                  <input
                    type="text"
                    value={formXuat.dieuKienBaoQuan}
                    onChange={(e) => {
                      setFormXuat((prev) => ({
                        ...prev,
                        dieuKienBaoQuan: e.target.value,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Lý do chi tiết
                  </label>
                  <input
                    type="text"
                    value={formXuat.lyDo}
                    onChange={(e) => {
                      setFormXuat((prev) => ({
                        ...prev,
                        lyDo: e.target.value,
                      }));
                    }}
                    placeholder="Trống = Không có"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Ý kiến đề nghị
                  </label>
                  <input
                    type="text"
                    value={formXuat.yKienDeNghi}
                    onChange={(e) => {
                      setFormXuat((prev) => ({
                        ...prev,
                        yKienDeNghi: e.target.value,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Ghi chú thêm
                  </label>
                  <input
                    type="text"
                    value={formXuat.ghiChu}
                    onChange={(e) => {
                      setFormXuat((prev) => ({
                        ...prev,
                        ghiChu: e.target.value,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={
                dangXuLy ||
                isSandboxMode ||
                danhSachTuiXuat.length === 0 ||
                loiDanhSachXuat.length > 0
              }
              onClick={() => {
                void handleXuatBienBanPdf();
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>
                {dangXuLy
                  ? "Đang tạo PDF & ghi Google Sheet..."
                  : `Xác Nhận Xuất ${danhSachTuiXuat.length} Túi & Tạo Biên Bản PDF`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: NHẬN MÁU BÙ VỀ (TRẢ NỢ) ==================== */}
      {tabCon === "NHAN" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3.5">
            <h3 className="text-sm font-black uppercase text-slate-900 border-b border-slate-100 pb-2">
              1. Chọn / Tìm Túi Máu Đã Xuất Nợ
            </h3>

            <form onSubmit={handleSubmitTimNo} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={maTimNo}
                  onChange={(e) => {
                    setMaTimNo(e.target.value);
                  }}
                  placeholder="Quét mã túi cũ chờ bù..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-2xl border-2 border-slate-200 text-xs font-black uppercase bg-slate-50 focus:bg-white focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setViTriCamera("TIM_NO");
                }}
                className="px-3 rounded-2xl bg-indigo-100 text-indigo-900 border border-indigo-200"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="submit"
                disabled={dangXuLy}
                className="px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase"
              >
                Tìm
              </button>
            </form>

            {tuiNoCu ? (
              <div className="p-4 rounded-2xl bg-indigo-50/70 border-2 border-dashed border-indigo-400 space-y-2 text-center">
                <div className="text-[11px] font-black uppercase text-indigo-700">
                  Túi Cũ Chờ Trả Có Nhóm Máu
                </div>
                <div className="text-4xl font-black text-indigo-900">
                  {tuiNoCu.nhomMau}
                </div>
                <div className="text-xs font-mono font-black text-slate-900">
                  {tuiNoCu.maTuiMau}
                </div>
                <div className="flex items-center justify-center gap-2 text-xs font-bold">
                  <span
                    className={`px-2 py-0.5 rounded-lg ${layStylePastelChePham(
                      tuiNoCu.loaiChePham
                    )}`}
                  >
                    {chuanHoaLoaiChePham(tuiNoCu.loaiChePham)} •{" "}
                    {tuiNoCu.theTich}mL
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg ${layStylePastelTrangThai(
                      tuiNoCu.trangThai
                    )}`}
                  >
                    {tuiNoCu.trangThai}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-slate-600 orio-vn-name">
                  Đơn vị mượn/đổi: <strong>{tuiNoCu.donViNhan || "---"}</strong>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase text-slate-500">
                  Danh sách túi đang chờ nhận bù ({danhSachTuiChoNhanBu.length}
                  ):
                </div>
                {danhSachTuiChoNhanBu.length === 0 ? (
                  <div className="py-6 text-center text-xs font-semibold text-slate-400">
                    Không có túi máu nào đang ở trạng thái Đang Cho Mượn / Đã
                    Xuất Đổi.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
                    {danhSachTuiChoNhanBu.map((t) => (
                      <button
                        key={t.maTuiMau}
                        type="button"
                        onClick={() => {
                          setTuiNoCu(t);
                          setMaTimNo(t.maTuiMau);
                          setTuiBuMoi(null);
                          setFormThuCongTuiBu((prev) => ({
                            ...prev,
                            loaiChePham:
                              chuanHoaLoaiChePham(t.loaiChePham) ||
                              prev.loaiChePham,
                            nhomMau: chuanHoaNhomMau(t.nhomMau) || prev.nhomMau,
                            theTich:
                              String(t.theTich || "").replace(/[^\d]/g, "") ||
                              prev.theTich,
                          }));
                        }}
                        className="w-full p-2.5 rounded-xl bg-indigo-50/40 hover:bg-indigo-100/70 border border-indigo-200 flex items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-black text-slate-900">
                            {t.maTuiMau}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-500 truncate">
                            {chuanHoaLoaiChePham(t.loaiChePham)} {t.theTich}mL •{" "}
                            {t.donViNhan}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-black shrink-0">
                          {t.nhomMau}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            className={`lg:col-span-7 bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3.5 transition ${
              tuiNoCu ? "opacity-100" : "opacity-55 pointer-events-none"
            }`}
          >
            <h3 className="text-sm font-black uppercase text-slate-900 border-b border-slate-100 pb-2">
              2. Quét / Nhập Túi Bù Mới &amp; Đối Chiếu Chốt Sổ
            </h3>

            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setCheDoNhapTuiBu("SCAN");
                  setTuiBuMoi(null);
                }}
                className={`py-2 rounded-xl text-xs font-black transition ${
                  cheDoNhapTuiBu === "SCAN"
                    ? "bg-white text-emerald-800 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                📷 Quét Mã QR
              </button>
              <button
                type="button"
                onClick={() => {
                  setCheDoNhapTuiBu("MANUAL");
                  setTuiBuMoi(null);
                }}
                className={`py-2 rounded-xl text-xs font-black transition ${
                  cheDoNhapTuiBu === "MANUAL"
                    ? "bg-white text-emerald-800 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                ✍️ Nhập Thủ Công
              </button>
            </div>

            {cheDoNhapTuiBu === "SCAN" ? (
              <form onSubmit={handleSubmitQuetTuiBu} className="flex gap-2">
                <input
                  type="text"
                  value={maQuetTuiBu}
                  onChange={(e) => {
                    setMaQuetTuiBu(e.target.value);
                  }}
                  placeholder="Quét mã QR 8 trường trên túi bù mang về..."
                  className="flex-1 px-3.5 py-2.5 rounded-2xl border-2 border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setViTriCamera("QUET_TUI_BU");
                  }}
                  className="px-3.5 rounded-2xl bg-emerald-100 text-emerald-900 border border-emerald-300"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  className="px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase"
                >
                  Tách Mã
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleSubmitThuCongTuiBu}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Mã túi bù (giữ nguyên mã thật) *
                    </label>
                    <input
                      type="text"
                      required
                      value={formThuCongTuiBu.maTuiMau}
                      onChange={(e) => {
                        setFormThuCongTuiBu((prev) => ({
                          ...prev,
                          maTuiMau: e.target.value.toUpperCase(),
                        }));
                      }}
                      placeholder="VD: CD26-061234"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Nhóm máu *
                    </label>
                    <select
                      value={formThuCongTuiBu.nhomMau}
                      onChange={(e) => {
                        setFormThuCongTuiBu((prev) => ({
                          ...prev,
                          nhomMau: e.target.value,
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                    >
                      {DANH_SACH_NHOM_MAU.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Chế phẩm *
                    </label>
                    <select
                      value={formThuCongTuiBu.loaiChePham}
                      onChange={(e) => {
                        setFormThuCongTuiBu((prev) => ({
                          ...prev,
                          loaiChePham: e.target.value,
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                    >
                      {danhSachChePhamHoatDong.map((cp) => (
                        <option key={cp.maChePham} value={cp.maChePham}>
                          {cp.tenHienThi}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Thể tích (mL)
                    </label>
                    <select
                      value={formThuCongTuiBu.theTich}
                      onChange={(e) => {
                        setFormThuCongTuiBu((prev) => ({
                          ...prev,
                          theTich: e.target.value,
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                    >
                      <option value="150">150 mL</option>
                      <option value="200">200 mL</option>
                      <option value="250">250 mL</option>
                      <option value="350">350 mL</option>
                      <option value="450">450 mL</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Ngày điều chế *
                    </label>
                    <input
                      type="date"
                      required
                      value={formThuCongTuiBu.ngayDieuChe}
                      onChange={(e) => {
                        setFormThuCongTuiBu((prev) => ({
                          ...prev,
                          ngayDieuChe: e.target.value,
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Hạn sử dụng *
                    </label>
                    <input
                      type="date"
                      required
                      value={formThuCongTuiBu.hanSuDung}
                      onChange={(e) => {
                        setFormThuCongTuiBu((prev) => ({
                          ...prev,
                          hanSuDung: e.target.value,
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-black uppercase"
                >
                  Tạo Túi Bù &amp; Đối Chiếu Ngay
                </button>
              </form>
            )}

            {tuiBuMoi && ketQuaDoiChieu && (
              <div
                className={`p-4 rounded-2xl border-2 space-y-3 ${
                  ketQuaDoiChieu.khopHoanToan
                    ? "bg-emerald-50/70 border-emerald-400"
                    : "bg-rose-50 border-rose-400"
                }`}
              >
                <div
                  className={`text-xs font-black flex items-center gap-2 ${
                    ketQuaDoiChieu.khopHoanToan
                      ? "text-emerald-900"
                      : "text-rose-900"
                  }`}
                >
                  {ketQuaDoiChieu.khopHoanToan ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                  <span>{ketQuaDoiChieu.thongDiep}</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs bg-white p-2.5 rounded-xl border border-slate-200">
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold">
                      Mã túi mới
                    </span>
                    <strong className="font-mono text-slate-900">
                      {tuiBuMoi.maTuiMau}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold">
                      Nhóm máu
                    </span>
                    <strong className="text-base text-emerald-800">
                      {tuiBuMoi.nhomMau}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold">
                      Chế phẩm / HSD
                    </span>
                    <strong>
                      {tuiBuMoi.loaiChePham} • {tuiBuMoi.theTich}mL (
                      {dinhDangNgayVN(tuiBuMoi.hanSuDung)})
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Đơn vị cung cấp túi bù
                    </label>
                    <select
                      value={maNguonTuiBu}
                      onChange={(e) => {
                        setMaNguonTuiBu(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      {danhSachNguonHoatDong.map((n) => (
                        <option key={n.maNguon} value={n.maNguon}>
                          {n.tenDonVi}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                      Nhân viên thực hiện nhận bù
                    </label>
                    <select
                      value={nguoiNhanBu}
                      onChange={(e) => {
                        setNguoiNhanBu(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      {danhSachNhanVien.map((nv) => (
                        <option key={nv} value={nv}>
                          {nv}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {ketQuaDoiChieu.khopHoanToan && (
                  <button
                    type="button"
                    disabled={dangXuLy || isSandboxMode}
                    onClick={() => {
                      void handleChotNhanBu();
                    }}
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-md"
                  >
                    {dangXuLy
                      ? "Đang chốt sổ 2 chiều..."
                      : "✅ Xác Nhận Đổi Máu & Nhập Túi Bù Vào Kho"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <MayQuetMaVach
        dangMo={viTriCamera !== null}
        tieuDe={
          viTriCamera === "TIM_XUAT"
            ? "Quét Túi Máu Thêm Vào Biên Bản BM.04.XN.QTQL.49"
            : viTriCamera === "TIM_NO"
            ? "Quét Mã Túi Nợ Cũ"
            : "Quét Mã QR Túi Bù Mới"
        }
        cheDoLienTuc={viTriCamera === "TIM_XUAT"}
        cheDoMacDinh="QR"
        tatAmMacDinh={true}
        onQuetThanhCong={(code) => {
          const target = viTriCamera;
          if (target === "TIM_XUAT") void themTuiVaoBienBan(code);
          else if (target === "TIM_NO") void timTuiNoCu(code);
          else if (target === "QUET_TUI_BU") xuLyQuetTuiBu(code);
        }}
        onDong={() => {
          setViTriCamera(null);
        }}
      />
    </div>
  );
}

export default GiaoNhanDoiTraPdf;
