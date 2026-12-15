/**
 * ============================================================================
 *  PHÂN HỆ 6: SỔ BÁO CÁO CUỐI THÁNG (1 TRANG A4 DỌC) & BIỂU MẪU BM.02 (1 TRANG A5 DỌC)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau — V4.3.4-LTS (ORIO-ARCH V2)
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (Tra Cứu BM.02 Vượt Quá 55 Ngày • Miễn Nhiễm Sync 18s):
 *    + Tự động gọi action getBanGiaoByRange (±15 ngày quanh ngayBM02) khi xem
 *      ngày BM.02 nằm ngoài cửa sổ 220 dòng của getInitData; lưu vào state cục
 *      bộ banGiaoLichSuMap nên tuyệt đối không bị nhịp sync 18s ghi đè xóa mất
 *    + Kèm nút "Tải bản chụp từ Sheet" thủ công khi cần đối chiếu ngày cũ
 *  - Bảo toàn 100%: V4.3 re-export HopThoaiXemTruocBM02, loại trừ
 *    BAN_GIAO_DOT_XUAT, log_admin_bm02_reprint, Bảng I/II/IIb Sổ A4 V4.2.6,
 *    B-06 khóa sổ >180 ngày, B-02, D-04 & khóa ghi Read-Only
 * ============================================================================
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  ClipboardCheck,
  CloudDownload,
  Edit3,
  FileSpreadsheet,
  History,
  Lock,
  Printer,
  RefreshCw,
  Save,
  Unlock,
} from "lucide-react";
import { thucThiInTheoKhoGiay } from "../cauHinh/HangSoHeThong";
import type { BanGhiBanGiaoCa, DuLieuBieuMauBM02 } from "../cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import {
  chuanHoaChuoiVN,
  congNgayIso,
  dinhDangNgayVN,
  layThanhPhanGioVN,
  pad2,
} from "../dichVu/KetNoiApi";
import {
  docSnapshotBM02TuBanGiao,
  tinhBaoCaoCuoiThangA4,
  tinhSoLieuBM02TheoNgay,
  type KetQuaBaoCaoThangA4,
} from "../dichVu/TinhToanBaoCao";
import { BanInBM02A5 } from "../thanhPhanDungChung/BieuMauBM02A5";

export { HopThoaiXemTruocBM02 } from "../thanhPhanDungChung/BieuMauBM02A5";

interface SnapshotThangDaKhoa extends KetQuaBaoCaoThangA4 {
  lockedAt?: string;
  lockedBy?: string;
}

function docLockedSnapshotBaoCaoThang(
  raw?: Record<string, unknown> | null
): SnapshotThangDaKhoa | null {
  if (!raw || typeof raw !== "object") return null;
  if (
    !Array.isArray(raw.bangCanDoi) ||
    !Array.isArray(raw.mauNhuongNgoaiVien)
  ) {
    return null;
  }
  return raw as unknown as SnapshotThangDaKhoa;
}

function taoKhoangMacDinhTuThang(
  thangNam: string,
  dungMoc7h: boolean
): { tu: string; den: string } {
  const [yStr, mStr] = thangNam.split("-");
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  if (dungMoc7h) {
    return {
      tu: `${y}-${pad2(m)}-01T07:00`,
      den: `${nextY}-${pad2(nextM)}-01T07:00`,
    };
  }
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    tu: `${y}-${pad2(m)}-01T00:00`,
    den: `${y}-${pad2(m)}-${pad2(lastDay)}T23:59`,
  };
}

export function BaoCaoCuoiThangA4() {
  const {
    isAdmin,
    khoMau,
    banGiaoCa,
    ghiChuBaoCao,
    ngayLamViec,
    minuteNowMs,
    adminClockOffsetMs,
    isSandboxMode,
    isReadOnlyKhacChuPhien,
    lyDoReadOnlyHienTai,
    goiApiCoToken,
    dongBoTuCloud,
    taiThemLichSuTheoKhoangNgay,
    thongBao,
  } = useBoNhoUngDung();

  const effectiveMinuteNowMs =
    adminClockOffsetMs !== null
      ? minuteNowMs + adminClockOffsetMs
      : minuteNowMs;

  const biKhoaGhiBaoCao = isSandboxMode || (!isAdmin && isReadOnlyKhacChuPhien);

  const [tabXem, setTabXem] = useState<"BAO_CAO_THANG_A4" | "BIEU_MAU_BM02_A5">(
    "BAO_CAO_THANG_A4"
  );

  // State Báo cáo tháng A4
  const vnNow = useMemo(
    () => layThanhPhanGioVN(new Date(effectiveMinuteNowMs)),
    [effectiveMinuteNowMs]
  );
  const thangMacDinh = `${vnNow.year}-${pad2(vnNow.month)}`;
  const [thangChon, setThangChon] = useState<string>(thangMacDinh);
  const [dungMoc7h, setDungMoc7h] = useState<boolean>(true);
  const [batLocTuyChinh, setBatLocTuyChinh] = useState<boolean>(false);
  const [tuNgayGioBC, setTuNgayGioBC] = useState<string>(
    () => taoKhoangMacDinhTuThang(thangMacDinh, true).tu
  );
  const [denNgayGioBC, setDenNgayGioBC] = useState<string>(
    () => taoKhoangMacDinhTuThang(thangMacDinh, true).den
  );

  const [ghiChuNhap, setGhiChuNhap] = useState<string>("");
  const [tonDauNhap, setTonDauNhap] = useState<Record<string, number>>({});
  const [moSuaTonDau, setMoSuaTonDau] = useState<boolean>(false);
  const [dangLuuMeta, setDangLuuMeta] = useState<boolean>(false);
  const [dangKhoaSo, setDangKhoaSo] = useState<boolean>(false);

  const [dangTaiLichSuXa, setDangTaiLichSuXa] = useState<boolean>(false);
  const [khoangDaTaiKey, setKhoangDaTaiKey] = useState<string>("");

  // State Biểu mẫu A5 BM.02 & bộ đệm lịch sử BAN_GIAO_CA cục bộ (miễn nhiễm sync 18s)
  const [ngayBM02, setNgayBM02] = useState<string>(ngayLamViec);
  const [daTuChonNgayBM02, setDaTuChonNgayBM02] = useState<boolean>(false);
  const [xemLiveBM02, setXemLiveBM02] = useState<boolean>(false);
  const [nguoiGiaoBM02, setNguoiGiaoBM02] = useState<string>("");
  const [nguoiNhanBM02, setNguoiNhanBM02] = useState<string>("");
  const [lyDoNhanBM02, setLyDoNhanBM02] = useState<string>("");
  const [daSuaLyDoBM02, setDaSuaLyDoBM02] = useState<boolean>(false);

  const [banGiaoLichSuMap, setBanGiaoLichSuMap] = useState<
    Record<string, BanGhiBanGiaoCa>
  >({});
  const [dangTaiBanGiaoCu, setDangTaiBanGiaoCu] = useState<boolean>(false);
  const cacKhoangBanGiaoDaTaiRef = useRef<Array<{ from: string; to: string }>>(
    []
  );
  const dangTaiBanGiaoRef = useRef<boolean>(false);

  useEffect(() => {
    if (!daTuChonNgayBM02) {
      setNgayBM02(ngayLamViec);
    }
  }, [ngayLamViec, daTuChonNgayBM02]);

  useEffect(() => {
    setXemLiveBM02(false);
    setDaSuaLyDoBM02(false);
  }, [ngayBM02]);

  const banGiaoCaGop = useMemo<BanGhiBanGiaoCa[]>(() => {
    const extraList = Object.values(banGiaoLichSuMap);
    if (isSandboxMode || extraList.length === 0) return banGiaoCa;
    const byId = new Map<string, BanGhiBanGiaoCa>();
    for (const rec of banGiaoCa) {
      if (rec.shiftId) byId.set(rec.shiftId, rec);
    }
    for (const rec of extraList) {
      if (rec.shiftId && !byId.has(rec.shiftId)) {
        byId.set(rec.shiftId, rec);
      }
    }
    return Array.from(byId.values());
  }, [banGiaoCa, banGiaoLichSuMap, isSandboxMode]);

  const ngayCuNhatTrongRamBanGiao = useMemo(() => {
    let minDate = "";
    for (const b of banGiaoCa) {
      if (b.ngayBC && (!minDate || b.ngayBC < minDate)) {
        minDate = b.ngayBC;
      }
    }
    return minDate;
  }, [banGiaoCa]);

  const taiLichSuBanGiaoQuanhNgay = useCallback(
    async (targetDate: string, epTaiLai = false): Promise<void> => {
      if (!targetDate || isSandboxMode || dangTaiBanGiaoRef.current) return;
      if (
        !epTaiLai &&
        cacKhoangBanGiaoDaTaiRef.current.some(
          (r) => targetDate >= r.from && targetDate <= r.to
        )
      ) {
        return;
      }
      const fromDate = congNgayIso(targetDate, -15);
      const toDate = congNgayIso(targetDate, 15);
      dangTaiBanGiaoRef.current = true;
      setDangTaiBanGiaoCu(true);
      try {
        const res = await goiApiCoToken("getBanGiaoByRange", {
          fromDate,
          toDate,
        });
        if (res.ok && Array.isArray(res.body.rows)) {
          const rows = res.body.rows as BanGhiBanGiaoCa[];
          cacKhoangBanGiaoDaTaiRef.current.push({ from: fromDate, to: toDate });
          if (rows.length > 0) {
            setBanGiaoLichSuMap((prev) => {
              const next = { ...prev };
              for (const r of rows) {
                if (r && r.shiftId) next[r.shiftId] = r;
              }
              return next;
            });
          }
          if (epTaiLai) {
            thongBao(
              rows.length > 0
                ? `✅ Đã nạp ${
                    rows.length
                  } bản ghi bàn giao quanh ngày ${dinhDangNgayVN(
                    targetDate
                  )} từ Google Sheet!`
                : `Không tìm thấy thêm bản ghi bàn giao quanh ngày ${dinhDangNgayVN(
                    targetDate
                  )} trên Sheet sống (nếu đã cắt gọn, hãy mở File Backup JSON).`,
              rows.length > 0 ? "success" : "info"
            );
          }
        } else if (epTaiLai) {
          thongBao(
            String(
              res.body.message || "Không thể tải lịch sử bàn giao từ Sheet."
            ),
            "error"
          );
        }
      } finally {
        dangTaiBanGiaoRef.current = false;
        setDangTaiBanGiaoCu(false);
      }
    },
    [isSandboxMode, goiApiCoToken, thongBao]
  );

  // V4.3.4-LTS: Tự tải lịch sử BAN_GIAO_CA khi xem BM.02 vượt ngoài cửa sổ 220 dòng (~55 ngày)
  useEffect(() => {
    if (isSandboxMode || tabXem !== "BIEU_MAU_BM02_A5" || !ngayBM02) return;
    const daCoCa4 = banGiaoCaGop.some(
      (b) =>
        b.ngayBC === ngayBM02 &&
        Number(b.caTruc) === 4 &&
        b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
    );
    if (daCoCa4) return;
    const moc45Ngay = congNgayIso(ngayLamViec, -45);
    const ngoaiCuaSoRam = Boolean(
      (ngayCuNhatTrongRamBanGiao && ngayBM02 <= ngayCuNhatTrongRamBanGiao) ||
        ngayBM02 < moc45Ngay
    );
    if (ngoaiCuaSoRam) {
      void taiLichSuBanGiaoQuanhNgay(ngayBM02, false);
    }
  }, [
    isSandboxMode,
    tabXem,
    ngayBM02,
    ngayLamViec,
    ngayCuNhatTrongRamBanGiao,
    banGiaoCaGop,
    taiLichSuBanGiaoQuanhNgay,
  ]);

  const metaThangHienTai = useMemo(
    () => ghiChuBaoCao.find((g) => g.thangNam === thangChon),
    [ghiChuBaoCao, thangChon]
  );

  const lockedSnapshotThang = useMemo(
    () =>
      !batLocTuyChinh
        ? docLockedSnapshotBaoCaoThang(metaThangHienTai?.lockedSnapshot)
        : null,
    [batLocTuyChinh, metaThangHienTai]
  );

  useEffect(() => {
    setGhiChuNhap(metaThangHienTai?.ghiChuCuoiThang || "");
    setTonDauNhap(metaThangHienTai?.tonDauKy || {});
  }, [metaThangHienTai, thangChon]);

  useEffect(() => {
    if (!batLocTuyChinh) {
      const k = taoKhoangMacDinhTuThang(thangChon, dungMoc7h);
      setTuNgayGioBC(k.tu);
      setDenNgayGioBC(k.den);
    }
  }, [thangChon, dungMoc7h, batLocTuyChinh]);

  const snapshotCa4BM02 = useMemo(
    () => docSnapshotBM02TuBanGiao(banGiaoCaGop, ngayBM02),
    [banGiaoCaGop, ngayBM02]
  );

  const bm02LiveCalc = useMemo(
    () =>
      tinhSoLieuBM02TheoNgay(khoMau, ngayBM02, nguoiGiaoBM02, nguoiNhanBM02),
    [khoMau, ngayBM02, nguoiGiaoBM02, nguoiNhanBM02]
  );

  useEffect(() => {
    if (snapshotCa4BM02) {
      setNguoiGiaoBM02(snapshotCa4BM02.nguoiGiao);
      setNguoiNhanBM02(snapshotCa4BM02.nguoiNhan);
      if (!daSuaLyDoBM02) {
        setLyDoNhanBM02(snapshotCa4BM02.snapshot.lyDoNhan || "");
      }
      return;
    }
    // V4.3: Lọc chặt loại trừ dòng Bàn giao đột xuất để không kéo nhầm tên lên BM.02 Ca 4
    const ca4 = banGiaoCaGop.find(
      (b) =>
        b.ngayBC === ngayBM02 &&
        Number(b.caTruc) === 4 &&
        b.hinhThuc !== "BAN_GIAO_DOT_XUAT"
    );
    setNguoiGiaoBM02(ca4?.nguoiGiao || "");
    setNguoiNhanBM02(ca4?.nguoiNhan || "");
  }, [snapshotCa4BM02, banGiaoCaGop, ngayBM02, daSuaLyDoBM02]);

  useEffect(() => {
    if (!daSuaLyDoBM02 && (!snapshotCa4BM02 || xemLiveBM02)) {
      setLyDoNhanBM02(bm02LiveCalc.lyDoNhan || "");
    }
  }, [daSuaLyDoBM02, snapshotCa4BM02, xemLiveBM02, bm02LiveCalc.lyDoNhan]);

  const { ngayBatDauKyIso, ngayKetThucKyIso, canNhacTaiLichSuXa } =
    useMemo(() => {
      const fDate = batLocTuyChinh
        ? tuNgayGioBC.slice(0, 10)
        : `${thangChon}-01`;
      const tDate = batLocTuyChinh
        ? denNgayGioBC.slice(0, 10)
        : taoKhoangMacDinhTuThang(thangChon, true).den.slice(0, 10);
      const moc180 = congNgayIso(ngayLamViec, -180);
      const vuot180 = Boolean(!isSandboxMode && fDate && fDate < moc180);
      return {
        ngayBatDauKyIso: fDate,
        ngayKetThucKyIso: tDate,
        canNhacTaiLichSuXa: vuot180,
      };
    }, [
      batLocTuyChinh,
      tuNgayGioBC,
      denNgayGioBC,
      thangChon,
      ngayLamViec,
      isSandboxMode,
    ]);

  const khoaKhoangHienTai = `${ngayBatDauKyIso}_${ngayKetThucKyIso}`;
  const daTaiKhoangNay = khoangDaTaiKey === khoaKhoangHienTai;
  // B-06: Bắt buộc tải đủ lịch sử xa trước khi cho phép Chốt Khóa Sổ Tháng
  const thieuLichSuXaChuaTai = canNhacTaiLichSuXa && !daTaiKhoangNay;

  const handleTaiDuLichSuKyBaoCao = async (): Promise<void> => {
    if (!ngayBatDauKyIso || !ngayKetThucKyIso || isSandboxMode) return;
    setDangTaiLichSuXa(true);
    // B-02: Backend actGetKhoMauByRange_ đã có spannedRange lấy đủ HTTĐL tồn vắt ngang kỳ
    const count = await taiThemLichSuTheoKhoangNgay(
      ngayBatDauKyIso,
      ngayKetThucKyIso
    );
    setDangTaiLichSuXa(false);
    setKhoangDaTaiKey(khoaKhoangHienTai);
    thongBao(
      `✅ Đã nạp bổ sung ${count} dòng lịch sử (bao gồm cả túi tồn vắt ngang kỳ) từ Google Sheet cho kỳ ${dinhDangNgayVN(
        ngayBatDauKyIso
      )} ➔ ${dinhDangNgayVN(ngayKetThucKyIso)}!`,
      "success"
    );
  };

  const baoCaoTinhLive = useMemo(
    () =>
      tinhBaoCaoCuoiThangA4(
        khoMau,
        thangChon,
        dungMoc7h,
        {
          thangNam: thangChon,
          tonDauKy: tonDauNhap,
          ghiChuCuoiThang: ghiChuNhap,
          updatedAt: "",
          updatedBy: "",
        },
        batLocTuyChinh
          ? { tuNgayGio: tuNgayGioBC, denNgayGio: denNgayGioBC }
          : null
      ),
    [
      khoMau,
      thangChon,
      dungMoc7h,
      tonDauNhap,
      ghiChuNhap,
      batLocTuyChinh,
      tuNgayGioBC,
      denNgayGioBC,
    ]
  );

  const baoCaoThang = lockedSnapshotThang || baoCaoTinhLive;
  const dangDungSoDaKhoa = Boolean(lockedSnapshotThang);

  const tongNhanTraBu = baoCaoThang.tongNhanTraBu ?? 0;
  const tongNhanTraBuMuon = baoCaoThang.tongNhanTraBuMuon ?? 0;
  const tongNhanTraBuDoi = baoCaoThang.tongNhanTraBuDoi ?? 0;
  const tongXuatMuonDoi = baoCaoThang.tongXuatMuonDoi ?? 0;
  const tongXuatChoMuon = baoCaoThang.tongXuatChoMuon ?? 0;
  const tongXuatDoiTra = baoCaoThang.tongXuatDoiTra ?? 0;
  const dsMuonDoiA4 = baoCaoThang.xuatMuonDoiNgoaiVien ?? [];

  // D-04: Tự nén gọn khổ chữ khi bảng cân đối hoặc danh sách ngoại viện/mượn-đổi dài
  const cheDoNenGonA4 =
    baoCaoThang.mauNhuongNgoaiVien.length + dsMuonDoiA4.length > 5 ||
    baoCaoThang.bangCanDoi.length > 6;

  const duLieuBM02 = useMemo<DuLieuBieuMauBM02>(() => {
    if (snapshotCa4BM02 && !xemLiveBM02) {
      return {
        ...snapshotCa4BM02.snapshot,
        nguoiGiao: nguoiGiaoBM02 || snapshotCa4BM02.nguoiGiao,
        nguoiNhan: nguoiNhanBM02 || snapshotCa4BM02.nguoiNhan,
        lyDoNhan: daSuaLyDoBM02
          ? lyDoNhanBM02
          : lyDoNhanBM02 || snapshotCa4BM02.snapshot.lyDoNhan || "",
      };
    }
    return {
      ...bm02LiveCalc,
      lyDoNhan: daSuaLyDoBM02
        ? lyDoNhanBM02
        : lyDoNhanBM02 || bm02LiveCalc.lyDoNhan || "",
    };
  }, [
    snapshotCa4BM02,
    xemLiveBM02,
    bm02LiveCalc,
    nguoiGiaoBM02,
    nguoiNhanBM02,
    lyDoNhanBM02,
    daSuaLyDoBM02,
  ]);

  const dangXemSnapshotBM02 = Boolean(snapshotCa4BM02 && !xemLiveBM02);

  const handleLuuMetaBaoCao = async (): Promise<void> => {
    if (biKhoaGhiBaoCao) {
      thongBao(
        isSandboxMode
          ? "Chế độ SANDBOX Chỉ Đọc — Không thể lưu ghi chú lên Sheet!"
          : lyDoReadOnlyHienTai ||
              "Chế độ Chỉ xem (Read-Only) — Không thể lưu thay đổi lên Sheet!",
        "warning"
      );
      return;
    }
    setDangLuuMeta(true);
    const res = await goiApiCoToken("saveMonthlyReportMeta", {
      thangNam: thangChon,
      tonDauKy: tonDauNhap,
      ghiChuCuoiThang: chuanHoaChuoiVN(ghiChuNhap),
    });
    setDangLuuMeta(false);
    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        `Đã lưu tồn đầu kỳ & ghi chú báo cáo tháng ${baoCaoThang.nhanThangNam}!`,
        "success"
      );
      setMoSuaTonDau(false);
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(String(res.body.message || "Lỗi lưu ghi chú báo cáo."), "error");
    }
  };

  const handleChotKhoaSoThang = async (): Promise<void> => {
    if (biKhoaGhiBaoCao || batLocTuyChinh) return;
    if (thieuLichSuXaChuaTai) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        '⚠️ Vui lòng bấm "Tải Đủ Lịch Sử Từ Sheet" trước khi Chốt Khóa Sổ Tháng (>180 ngày) để tránh khóa số liệu thiếu!',
        "warning"
      );
      return;
    }
    if (
      !window.confirm(
        `🔒 XÁC NHẬN CHỐT KHÓA SỔ BÁO CÁO THÁNG ${baoCaoTinhLive.nhanThangNam} (ISO 15189):\n\nSau khi khóa sổ:\n- Toàn bộ bảng cân đối Nhập mới / Nhận bù / Xuất / Nhượng / Mượn-Đổi / Hủy / Tồn cuối tháng ${baoCaoTinhLive.nhanThangNam} sẽ được đóng băng bất biến trên Google Sheet.\n- Các thao tác hoàn trả hay sửa túi ở tháng sau sẽ KHÔNG làm lệch số liệu sổ tháng này.\n- Chỉ Admin mới có quyền mở khóa nếu cần hiệu chỉnh.\n\nTiếp tục chốt khóa sổ?`
      )
    ) {
      return;
    }
    setDangKhoaSo(true);
    const res = await goiApiCoToken("saveMonthlyReportMeta", {
      thangNam: thangChon,
      tonDauKy: tonDauNhap,
      ghiChuCuoiThang: chuanHoaChuoiVN(ghiChuNhap),
      lockedSnapshot: baoCaoTinhLive,
    });
    setDangKhoaSo(false);
    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        `🔒 Đã chốt khóa sổ bất biến tháng ${baoCaoTinhLive.nhanThangNam} thành công!`,
        "success"
      );
      setMoSuaTonDau(false);
      await dongBoTuCloud(true);
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(String(res.body.message || "Không thể khóa sổ tháng."), "error");
    }
  };

  const handleAdminMoKhoaSoThang = async (): Promise<void> => {
    if (!isAdmin || isSandboxMode) return;
    if (
      !window.confirm(
        `🔓 [ADMIN] Mở khóa sổ báo cáo tháng ${baoCaoThang.nhanThangNam} để tính lại theo dữ liệu sống?`
      )
    ) {
      return;
    }
    setDangKhoaSo(true);
    const res = await goiApiCoToken("saveMonthlyReportMeta", {
      thangNam: thangChon,
      tonDauKy: tonDauNhap,
      ghiChuCuoiThang: chuanHoaChuoiVN(ghiChuNhap),
      unlockSnapshot: true,
    });
    setDangKhoaSo(false);
    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        `🔓 Admin đã mở khóa sổ báo cáo tháng ${baoCaoThang.nhanThangNam}.`,
        "info"
      );
      await dongBoTuCloud(true);
    } else {
      thongBao(String(res.body.message || "Không thể mở khóa sổ."), "error");
    }
  };

  // V4.3: Khép kín vết kiểm toán ISO 15189 khi Admin in lại BM.02 tại Tab 6 (không chặn luồng in)
  const handleAdminInBM02Tab6 = (): void => {
    if (!isAdmin) return;
    if (!isSandboxMode) {
      void goiApiCoToken("shiftOp", {
        op: "log_admin_bm02_reprint",
        ngayBC: ngayBM02,
        viewMode: dangXemSnapshotBM02 ? "SNAPSHOT" : "LIVE",
        nguoiGiao: duLieuBM02.nguoiGiao,
        nguoiNhan: duLieuBM02.nguoiNhan,
      });
    }
    thucThiInTheoKhoGiay("A5_DOC");
  };

  const ngayXuatVN = `${pad2(vnNow.day)}/${pad2(vnNow.month)}/${vnNow.year}`;

  return (
    <div className="space-y-4">
      {/* THANH CHỌN 2 BIỂU MẪU IN */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setTabXem("BAO_CAO_THANG_A4");
          }}
          className={`p-3.5 rounded-2xl border-2 text-xs sm:text-sm font-black uppercase flex items-center justify-center gap-2 transition shadow-card ${
            tabXem === "BAO_CAO_THANG_A4"
              ? "bg-emerald-100 border-emerald-400 text-emerald-950"
              : "bg-white border-sky-100 text-slate-600"
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
          <span>1. Sổ Báo Cáo Cuối Tháng (1 Trang A4)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTabXem("BIEU_MAU_BM02_A5");
          }}
          className={`p-3.5 rounded-2xl border-2 text-xs sm:text-sm font-black uppercase flex items-center justify-center gap-2 transition shadow-card ${
            tabXem === "BIEU_MAU_BM02_A5"
              ? "bg-sky-100 border-sky-400 text-sky-950"
              : "bg-white border-sky-100 text-slate-600"
          }`}
        >
          <ClipboardCheck className="w-4 h-4 text-sky-700" />
          <span>2. Biên Bản Hằng Ngày BM.02 (1 Trang A5 Dọc)</span>
        </button>
      </div>

      {/* ==================== VIEW 1: SỔ BÁO CÁO CUỐI THÁNG A4 ==================== */}
      {tabXem === "BAO_CAO_THANG_A4" && (
        <div className="space-y-4">
          {dangDungSoDaKhoa && lockedSnapshotThang && (
            <div className="no-print p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-sm">
              <div className="flex items-start sm:items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
                <span className="orio-vn-name">
                  🔒{" "}
                  <strong>
                    SỔ THÁNG {baoCaoThang.nhanThangNam} ĐÃ KHÓA SỔ BẤT BIẾN (ISO
                    15189)
                  </strong>
                  {lockedSnapshotThang.lockedBy && (
                    <>
                      {" "}
                      — Chốt bởi <strong>{lockedSnapshotThang.lockedBy}</strong>
                    </>
                  )}
                  {lockedSnapshotThang.lockedAt && (
                    <>
                      {" "}
                      lúc{" "}
                      <span className="font-mono">
                        {lockedSnapshotThang.lockedAt
                          .slice(0, 16)
                          .replace("T", " ")}
                      </span>
                    </>
                  )}
                  . Số liệu không bị biến động bởi các giao dịch hoàn trả phát
                  sinh về sau.
                </span>
              </div>
              {isAdmin && !isSandboxMode && (
                <button
                  type="button"
                  disabled={dangKhoaSo}
                  onClick={() => {
                    void handleAdminMoKhoaSoThang();
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black uppercase flex items-center gap-1 shrink-0"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>
                    {dangKhoaSo ? "Đang mở..." : "Mở Khóa Sổ (Admin)"}
                  </span>
                </button>
              )}
            </div>
          )}

          {!dangDungSoDaKhoa && baoCaoThang.soTuiTonQuaHanChuaChot > 0 && (
            <div className="no-print p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 text-xs font-black flex items-start gap-2 shadow-sm">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                Phát hiện{" "}
                <strong>
                  {baoCaoThang.soTuiTonQuaHanChuaChot} túi máu trong kỳ đang ở
                  trạng thái Tồn Kho / Đổi Trả nhưng đã quá Hạn sử dụng
                </strong>{" "}
                chưa bấm chốt &quot;Hết Hạn&quot; ở Tab 1. Nên chốt Hết Hạn
                trước khi in / khóa sổ A4 để cột <em>Máu Hủy</em> &amp;{" "}
                <em>Tồn Cuối Kỳ</em> khớp 100% thực tế!
              </span>
            </div>
          )}

          {canNhacTaiLichSuXa && !dangDungSoDaKhoa && (
            <div
              className={`no-print p-3.5 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-bold shadow-sm ${
                daTaiKhoangNay
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : "bg-indigo-50 border-indigo-300 text-indigo-950"
              }`}
            >
              <div className="flex items-start gap-2">
                <CloudDownload className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  {daTaiKhoangNay
                    ? `✅ Đã nạp đầy đủ lịch sử từ Google Sheet cho kỳ ${dinhDangNgayVN(
                        ngayBatDauKyIso
                      )} ➔ ${dinhDangNgayVN(
                        ngayKetThucKyIso
                      )} (dữ liệu được giữ cố định không bị xóa bởi chu kỳ sync 18s).`
                    : `Kỳ báo cáo này vượt quá cửa sổ 180 ngày mặc định trên RAM (Rolling 190 ngày). Bấm nút bên phải để tải đủ 100% lịch sử từ Google Sheets trước khi in hoặc Chốt Khóa Sổ A4!`}
                </span>
              </div>
              <button
                type="button"
                disabled={dangTaiLichSuXa}
                onClick={() => {
                  void handleTaiDuLichSuKyBaoCao();
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shrink-0 shadow-sm"
              >
                <CloudDownload className="w-4 h-4" />
                <span>
                  {dangTaiLichSuXa
                    ? "Đang tải từ Sheet..."
                    : daTaiKhoangNay
                    ? "↻ Tải Lại Kỳ Này"
                    : "Tải Đủ Lịch Sử Từ Sheet"}
                </span>
              </button>
            </div>
          )}

          <div className="no-print bg-white rounded-3xl p-4 sm:p-5 border border-sky-100 shadow-card space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <input
                    type="month"
                    value={thangChon}
                    onChange={(e) => {
                      if (e.target.value) {
                        setBatLocTuyChinh(false);
                        setThangChon(e.target.value);
                      }
                    }}
                    className="bg-transparent text-xs font-black text-slate-800 focus:outline-none"
                  />
                </div>

                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!batLocTuyChinh && dungMoc7h}
                    onChange={(e) => {
                      setBatLocTuyChinh(false);
                      setDungMoc7h(e.target.checked);
                    }}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>
                    Mốc giao ca 07h00 ngày 01 ➔ 07h00 ngày 01 tháng sau
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!dangDungSoDaKhoa && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoSuaTonDau((prev) => !prev);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Chỉnh Tồn Đầu &amp; Ghi
                    Chú
                  </button>
                )}

                {!dangDungSoDaKhoa && !batLocTuyChinh && !biKhoaGhiBaoCao && (
                  <button
                    type="button"
                    disabled={dangKhoaSo || thieuLichSuXaChuaTai}
                    onClick={() => {
                      void handleChotKhoaSoThang();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-45 disabled:cursor-not-allowed text-indigo-950 border border-indigo-300 text-xs font-black flex items-center gap-1.5"
                    title={
                      thieuLichSuXaChuaTai
                        ? 'Cần bấm "Tải Đủ Lịch Sử Từ Sheet" trước khi khóa sổ tháng >180 ngày'
                        : "Đóng băng số liệu sổ tháng theo chuẩn ISO 15189 để chống lệch về sau"
                    }
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {dangKhoaSo
                        ? "Đang khóa..."
                        : thieuLichSuXaChuaTai
                        ? "Tải đủ lịch sử để khóa sổ"
                        : "Chốt Khóa Sổ Tháng"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    thucThiInTheoKhoGiay("A4_DOC");
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" /> In Sổ Báo Cáo (1 Trang A4)
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-gradient-to-r from-sky-50 via-emerald-50/70 to-amber-50/70 border border-emerald-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
              <div className="lg:col-span-4 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-emerald-700 shrink-0" />
                <div className="flex-1">
                  <label className="block text-[10px] font-black uppercase text-emerald-900">
                    Từ Ngày – Giờ (Lọc tùy chỉnh)
                  </label>
                  <input
                    type="datetime-local"
                    value={tuNgayGioBC}
                    onChange={(e) => {
                      setBatLocTuyChinh(true);
                      setTuNgayGioBC(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white text-xs font-black text-slate-900"
                  />
                </div>
              </div>

              <div className="lg:col-span-4 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-sky-700 shrink-0" />
                <div className="flex-1">
                  <label className="block text-[10px] font-black uppercase text-sky-900">
                    Đến Ngày – Giờ (Lọc tùy chỉnh)
                  </label>
                  <input
                    type="datetime-local"
                    value={denNgayGioBC}
                    onChange={(e) => {
                      setBatLocTuyChinh(true);
                      setDenNgayGioBC(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-sky-300 bg-white text-xs font-black text-slate-900"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
                <span
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black ${
                    batLocTuyChinh
                      ? "bg-amber-200 text-amber-950"
                      : dangDungSoDaKhoa
                      ? "bg-emerald-600 text-white"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {batLocTuyChinh
                    ? "Đang lọc theo khung giờ tùy chỉnh"
                    : dangDungSoDaKhoa
                    ? `🔒 Sổ đã khóa tháng ${baoCaoThang.nhanThangNam}`
                    : `Đang lọc trọn tháng ${baoCaoThang.nhanThangNam}`}
                </span>
                {batLocTuyChinh && (
                  <button
                    type="button"
                    onClick={() => {
                      setBatLocTuyChinh(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-black"
                  >
                    Về mặc định tháng
                  </button>
                )}
              </div>
            </div>

            {moSuaTonDau && !dangDungSoDaKhoa && (
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="text-xs font-black uppercase text-amber-900">
                  Cập nhật Tồn đầu kỳ theo từng dòng chế phẩm (dòng không nhập
                  tay tự động tính chính xác từ kho):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {baoCaoTinhLive.bangCanDoi.map((d) => {
                    const laNhapTay = tonDauNhap[d.key] !== undefined;
                    return (
                      <div
                        key={d.key}
                        className={`p-2 rounded-xl border ${
                          laNhapTay
                            ? "bg-amber-50 border-amber-400"
                            : "bg-white border-amber-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[10px] font-black text-slate-600 truncate">
                            {d.nhan}
                          </label>
                          {laNhapTay ? (
                            <button
                              type="button"
                              disabled={biKhoaGhiBaoCao}
                              onClick={() => {
                                setTonDauNhap((prev) => {
                                  const next = { ...prev };
                                  delete next[d.key];
                                  return next;
                                });
                              }}
                              className="text-[9px] font-black text-rose-600 hover:underline shrink-0"
                              title="Trả dòng này về chế độ tự tính từ kho"
                            >
                              ↺ Tự tính
                            </button>
                          ) : (
                            <span className="text-[9px] font-bold text-emerald-700 shrink-0">
                              Tự tính
                            </span>
                          )}
                        </div>
                        <input
                          type="number"
                          min={0}
                          disabled={biKhoaGhiBaoCao}
                          value={laNhapTay ? tonDauNhap[d.key] : d.tonDauKy}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Number(e.target.value) || 0
                            );
                            setTonDauNhap((prev) => ({
                              ...prev,
                              [d.key]: val,
                            }));
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-black text-center disabled:opacity-60"
                        />
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Ghi chú cuối tháng (VD: Hoàn Mỹ - 02 đv 350mL phát 31/10
                    chuyển T11 xuất hóa đơn):
                  </label>
                  <textarea
                    rows={2}
                    disabled={biKhoaGhiBaoCao}
                    value={ghiChuNhap}
                    onChange={(e) => {
                      setGhiChuNhap(e.target.value);
                    }}
                    placeholder="- Nhập ghi chú chuyển kỳ hóa đơn hoặc tồn thực tế..."
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold disabled:opacity-60"
                  />
                </div>

                {!biKhoaGhiBaoCao && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={dangLuuMeta}
                      onClick={() => {
                        void handleLuuMetaBaoCao();
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {dangLuuMeta ? "Đang lưu..." : "Lưu Vào Google Sheet"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* TRANG IN SỔ BÁO CÁO CUỐI THÁNG — 1 TRANG A4 DỌC (TỰ NÉN GỌN KHI ĐÔNG ĐƠN VỊ) */}
          <div className="overflow-x-auto">
            <div
              className={`a4-report-sheet bg-white text-black mx-auto shadow-md border border-slate-300 ${
                cheDoNenGonA4 ? "a4-compact" : ""
              }`}
            >
              <style>{`
                .a4-report-sheet {
                  width: 194mm;
                  min-height: 277mm;
                  padding: 8mm 9mm;
                  box-sizing: border-box;
                  font-family: "Times New Roman", Times, serif;
                  display: flex;
                  flex-direction: column;
                  justify-content: space-between;
                }
                .a4-tbl {
                  width: 100%;
                  border-collapse: collapse;
                }
                .a4-tbl th,
                .a4-tbl td {
                  border: 0.8pt solid #000000;
                  padding: 3.5px 4px;
                  font-size: 9.5pt;
                  line-height: 1.22;
                }
                .a4-compact .a4-tbl th,
                .a4-compact .a4-tbl td {
                  padding: 2px 3.5px;
                  font-size: 8.6pt;
                  line-height: 1.12;
                }
                .a4-tbl th {
                  background-color: #f1f5f9;
                  font-weight: 700;
                  text-align: center;
                }
                @media print {
                  .a4-report-sheet {
                    width: 100% !important;
                    min-height: 274mm !important;
                    border: none !important;
                    box-shadow: none !important;
                    padding: 2mm 3mm !important;
                    margin: 0 !important;
                    page-break-inside: avoid !important;
                    break-inside: avoid !important;
                  }
                }
              `}</style>

              <div className={cheDoNenGonA4 ? "space-y-2.5" : "space-y-3.5"}>
                <div className="flex items-start justify-between text-[10.5pt]">
                  <div className="text-center leading-snug">
                    <div className="font-bold uppercase">
                      BỆNH VIỆN ĐA KHOA CÀ MAU
                    </div>
                    <div className="font-bold uppercase underline">
                      KHOA XÉT NGHIỆM – NGÂN HÀNG MÁU
                    </div>
                  </div>
                  <div className="text-center leading-snug">
                    <div className="font-bold uppercase">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </div>
                    <div className="font-bold underline">
                      Độc lập – Tự do – Hạnh phúc
                    </div>
                  </div>
                </div>

                <div className="text-center space-y-1 pt-1">
                  <h1 className="text-[14pt] font-bold uppercase tracking-wide">
                    {batLocTuyChinh
                      ? "BÁO CÁO NHẬP – XUẤT – TỒN NGÂN HÀNG MÁU THEO KỲ"
                      : `BÁO CÁO NHẬP – XUẤT – TỒN NGÂN HÀNG MÁU THÁNG ${baoCaoThang.nhanThangNam}`}
                  </h1>
                  <div className="text-[10pt] italic">
                    (Số liệu tổng hợp từ {baoCaoThang.mocBatDau} đến{" "}
                    {baoCaoThang.mocKetThuc})
                  </div>
                </div>

                <div>
                  <div className="font-bold text-[10.5pt] uppercase mb-1">
                    I. Tổng Hợp Nhập Mới – Nhận Bù – Phát Nội Viện – Nhượng
                    Ngoại Viện – Mượn/Đổi – Hủy – Tồn Cuối Kỳ
                  </div>
                  <table className="a4-tbl">
                    <thead>
                      <tr>
                        <th rowSpan={2} className="w-[4%]">
                          STT
                        </th>
                        <th rowSpan={2} className="w-[19%]">
                          Chế Phẩm &amp; Thể Tích
                        </th>
                        <th rowSpan={2} className="w-[8%]">
                          Tồn Đầu
                        </th>
                        <th rowSpan={2} className="w-[8%]">
                          Nhập Mới
                        </th>
                        <th rowSpan={2} className="w-[8%]">
                          Nhận Bù
                        </th>
                        <th colSpan={2} className="w-[16%]">
                          Phát Nội Viện
                        </th>
                        <th rowSpan={2} className="w-[9%]">
                          Nhượng NV
                        </th>
                        <th rowSpan={2} className="w-[9%]">
                          Mượn / Đổi
                        </th>
                        <th rowSpan={2} className="w-[9%]">
                          Máu Hủy
                        </th>
                        <th rowSpan={2} className="w-[10%]">
                          Tồn Cuối
                        </th>
                      </tr>
                      <tr>
                        <th className="w-[8%]">BHYT</th>
                        <th className="w-[8%]">Viện Phí</th>
                      </tr>
                    </thead>
                    <tbody>
                      {baoCaoThang.bangCanDoi.map((d, idx) => (
                        <tr key={d.key}>
                          <td className="text-center">{idx + 1}</td>
                          <td className="font-bold">{d.nhan}</td>
                          <td className="text-center font-bold">
                            {d.tonDauKy}
                          </td>
                          <td className="text-center font-bold">
                            {d.nhapTrongKy}
                          </td>
                          <td className="text-center font-bold">
                            {d.nhanTraBu ?? 0}
                          </td>
                          <td className="text-center">{d.phatNoiVienBH}</td>
                          <td className="text-center">{d.phatNoiVienVP}</td>
                          <td className="text-center font-bold">
                            {d.nhuongNgoaiVien}
                          </td>
                          <td className="text-center font-bold">
                            {d.xuatMuonDoi ?? 0}
                          </td>
                          <td className="text-center">{d.mauHuyHetHan}</td>
                          <td className="text-center font-bold">
                            {d.tonCuoiKy}
                          </td>
                        </tr>
                      ))}
                      <tr className="font-bold bg-slate-50">
                        <td colSpan={2} className="text-center uppercase">
                          Tổng Cộng (Đơn vị)
                        </td>
                        <td className="text-center">
                          {baoCaoThang.bangCanDoi.reduce(
                            (s, x) => s + x.tonDauKy,
                            0
                          )}
                        </td>
                        <td className="text-center">{baoCaoThang.tongNhap}</td>
                        <td className="text-center">{tongNhanTraBu}</td>
                        <td className="text-center">
                          {baoCaoThang.tongPhatNoiVienBH}
                        </td>
                        <td className="text-center">
                          {baoCaoThang.tongPhatNoiVienVP}
                        </td>
                        <td className="text-center">
                          {baoCaoThang.tongNhuongNgoaiVien}
                        </td>
                        <td className="text-center">{tongXuatMuonDoi}</td>
                        <td className="text-center">{baoCaoThang.tongHuy}</td>
                        <td className="text-center">
                          {baoCaoThang.tongTonCuoi}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {(tongNhanTraBu > 0 || tongXuatMuonDoi > 0) && (
                    <div className="text-[8.5pt] italic mt-1 leading-snug">
                      * Chi tiết đối chiếu tách bạch:{" "}
                      {tongNhanTraBu > 0 && (
                        <span>
                          Nhận trả bù <strong>{tongNhanTraBu} đv</strong> (Trả
                          bù cho mượn: {tongNhanTraBuMuon} • Trả bù đổi trả:{" "}
                          {tongNhanTraBuDoi})
                        </span>
                      )}
                      {tongNhanTraBu > 0 && tongXuatMuonDoi > 0 ? "; " : ""}
                      {tongXuatMuonDoi > 0 && (
                        <span>
                          Xuất biên bản BM.04{" "}
                          <strong>{tongXuatMuonDoi} đv</strong> (Cho mượn:{" "}
                          {tongXuatChoMuon} • Đổi trả: {tongXuatDoiTra})
                        </span>
                      )}
                      .
                    </div>
                  )}
                </div>

                <div>
                  <div className="font-bold text-[10.5pt] uppercase mb-1">
                    II. Chi Tiết Máu Nhượng Cho Các Đơn Vị Ngoại Viện
                  </div>
                  <table className="a4-tbl">
                    <thead>
                      <tr>
                        <th className="w-[7%]">STT</th>
                        <th className="w-[45%]">Đơn Vị Nhận Máu Nhượng</th>
                        <th className="w-[33%]">
                          Chi Tiết Chế Phẩm &amp; Thể Tích
                        </th>
                        <th className="w-[15%]">Tổng Đơn Vị</th>
                      </tr>
                    </thead>
                    <tbody>
                      {baoCaoThang.mauNhuongNgoaiVien.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center italic">
                            Không phát sinh máu nhượng ngoại viện trong kỳ báo
                            cáo.
                          </td>
                        </tr>
                      ) : (
                        baoCaoThang.mauNhuongNgoaiVien.map((dv, idx) => (
                          <tr key={dv.donViNhan}>
                            <td className="text-center">{idx + 1}</td>
                            <td className="font-bold">{dv.donViNhan}</td>
                            <td>
                              {dv.chiTiet
                                .map(
                                  (ct) =>
                                    `${ct.soLuong} đv ${ct.loaiChePham}${
                                      ct.theTich ? ` (${ct.theTich}mL)` : ""
                                    }`
                                )
                                .join(" ; ")}
                            </td>
                            <td className="text-center font-bold">
                              {dv.tongDonVi} đv
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {dsMuonDoiA4.length > 0 && (
                  <div>
                    <div className="font-bold text-[10pt] uppercase mb-1">
                      IIb. Chi Tiết Xuất Cho Mượn &amp; Đổi Trả (Biên Bản
                      BM.04.XN.QTQL.49)
                    </div>
                    <table className="a4-tbl">
                      <thead>
                        <tr>
                          <th className="w-[6%]">STT</th>
                          <th className="w-[33%]">Đơn Vị Đối Ứng</th>
                          <th className="w-[15%]">Diện Xuất</th>
                          <th className="w-[31%]">
                            Chi Tiết Chế Phẩm &amp; Thể Tích
                          </th>
                          <th className="w-[15%]">SL (Đã Bù)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dsMuonDoiA4.map((md, idx) => (
                          <tr key={`${md.donViNhan}_${md.loai}`}>
                            <td className="text-center">{idx + 1}</td>
                            <td className="font-bold">{md.donViNhan}</td>
                            <td className="text-center font-bold">
                              {md.loai === "CHO_MUON" ? "Cho mượn" : "Đổi trả"}
                            </td>
                            <td>
                              {md.chiTiet
                                .map(
                                  (ct) =>
                                    `${ct.soLuong} đv ${ct.loaiChePham}${
                                      ct.theTich ? ` (${ct.theTich}mL)` : ""
                                    }`
                                )
                                .join(" ; ")}
                            </td>
                            <td className="text-center font-bold">
                              {md.tongDonVi} đv ({md.soDaNhanBu}/{md.tongDonVi})
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div className="border border-black p-2.5 text-[10pt]">
                    <div className="font-bold uppercase border-b border-black pb-1 mb-1.5">
                      III. Chi Tiết Tồn Cuối Kỳ
                    </div>
                    <ul className="space-y-1">
                      {baoCaoThang.bangCanDoi
                        .filter((d) => d.tonCuoiKy > 0)
                        .map((d) => (
                          <li
                            key={d.key}
                            className="flex items-center justify-between"
                          >
                            <span>- {d.nhan}:</span>
                            <strong>{d.tonCuoiKy} đơn vị</strong>
                          </li>
                        ))}
                    </ul>
                  </div>

                  <div className="border border-black p-2.5 text-[10pt]">
                    <div className="font-bold uppercase border-b border-black pb-1 mb-1.5">
                      IV. Ghi Chú Cuối Kỳ
                    </div>
                    <div className="whitespace-pre-line leading-relaxed min-h-[54px]">
                      {ghiChuNhap.trim() ||
                        "- Không có ghi chú chuyển kỳ phát sinh."}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className={`grid grid-cols-2 gap-6 text-center text-[10.5pt] ${
                  cheDoNenGonA4 ? "pt-3" : "pt-6"
                }`}
              >
                <div>
                  <div className="font-bold uppercase">Người Lập Báo Cáo</div>
                  <div className="italic text-[9.5pt]">
                    (Ký và ghi rõ họ tên)
                  </div>
                  <div className={cheDoNenGonA4 ? "h-12" : "h-16"} />
                </div>
                <div>
                  <div className="italic text-[9.5pt] mb-0.5">
                    Cà Mau, ngày {pad2(vnNow.day)} tháng {pad2(vnNow.month)} năm{" "}
                    {vnNow.year}
                  </div>
                  <div className="font-bold uppercase">
                    Trưởng Khoa Xét Nghiệm
                  </div>
                  <div className="italic text-[9.5pt]">
                    (Ký và ghi rõ họ tên)
                  </div>
                  <div className={cheDoNenGonA4 ? "h-12" : "h-16"} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW 2: BIỂU MẪU BM.02 A5 DỌC (CHỈ ADMIN IN MỌI LÚC) ==================== */}
      {tabXem === "BIEU_MAU_BM02_A5" && (
        <div className="space-y-4">
          {!isAdmin && (
            <div className="no-print p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-xs font-bold flex items-start gap-2 shadow-sm">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                🔒 <strong>Quy định kiểm soát biểu mẫu BM.02:</strong> Biên bản
                bàn giao hằng ngày BM.02 chỉ được in{" "}
                <strong>1 lần duy nhất lúc chốt bàn giao Ca 4</strong>. Tại Tab
                6 nhân viên chỉ xem đối chiếu số liệu trên màn hình; chỉ{" "}
                <strong>Admin</strong> mới có quyền in lại mọi thời điểm.
              </span>
            </div>
          )}

          {dangTaiBanGiaoCu && (
            <div className="no-print p-3 rounded-2xl bg-indigo-50 border border-indigo-300 text-indigo-950 text-xs font-black flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
              <span>
                Đang tra cứu bản chụp Ca 4 gốc quanh ngày{" "}
                {dinhDangNgayVN(ngayBM02)} từ Google Sheet...
              </span>
            </div>
          )}

          {snapshotCa4BM02 ? (
            <div
              className={`no-print p-3.5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold shadow-sm ${
                dangXemSnapshotBM02
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : "bg-amber-50 border-amber-300 text-amber-950"
              }`}
            >
              <div className="flex items-start sm:items-center gap-2">
                <History className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  {dangXemSnapshotBM02
                    ? `✅ Đang hiển thị BẢN CHỤP NGUYÊN BẢN CA 4 ngày ${dinhDangNgayVN(
                        ngayBM02
                      )} (chốt lúc ${
                        snapshotCa4BM02.gioGiao || "---"
                      }) — Giữ đúng số lượng Máu Tồn tại thời điểm bàn giao chuẩn ISO 15189.`
                    : `⚠️ Đang xem số liệu tính lại theo Tồn Kho sống hiện tại (chỉ dùng để so sánh${
                        snapshotCa4BM02.daChinhSuaAdmin
                          ? " vì ngày này có dấu vết hiệu chỉnh giờ bởi Admin"
                          : ""
                      }).`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setXemLiveBM02((prev) => !prev);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-[11px] font-black shrink-0"
              >
                {dangXemSnapshotBM02
                  ? "So sánh với dữ liệu sống"
                  : "← Quay về Bản chụp nguyên bản Ca 4"}
              </button>
            </div>
          ) : (
            ngayBM02 < ngayLamViec && (
              <div className="no-print p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Ngày {dinhDangNgayVN(ngayBM02)} chưa có bản chụp chốt Ca 4
                    trong lịch sử bàn giao đang nạp — Hệ thống đang tạm tính số
                    liệu phát trong ngày kèm Tồn Kho sống hiện tại.
                  </span>
                </div>
                {!isSandboxMode && (
                  <button
                    type="button"
                    disabled={dangTaiBanGiaoCu}
                    onClick={() => {
                      void taiLichSuBanGiaoQuanhNgay(ngayBM02, true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 disabled:opacity-50 border border-amber-400 text-amber-950 text-[11px] font-black flex items-center gap-1 shrink-0"
                  >
                    <CloudDownload className="w-3.5 h-3.5" />
                    <span>
                      {dangTaiBanGiaoCu
                        ? "Đang tìm..."
                        : "Tìm Bản Chụp Từ Sheet"}
                    </span>
                  </button>
                )}
              </div>
            )
          )}

          {duLieuBM02.benhVienNgoai.length > 5 && (
            <div className="no-print p-3 rounded-2xl bg-sky-50 border border-sky-300 text-sky-950 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                Ngày {dinhDangNgayVN(ngayBM02)} có{" "}
                <strong>
                  {duLieuBM02.benhVienNgoai.length} Bệnh viện ngoài
                </strong>{" "}
                — Biểu mẫu đã tự động nén gọn cỡ chữ để hiển thị đủ 100% đơn vị
                (không cắt bỏ dòng nào).
              </span>
            </div>
          )}

          <div className="no-print bg-white rounded-3xl p-4 border border-sky-100 shadow-card space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Ngày Bàn Giao (07h00 ➔ 07h00)
                </label>
                <input
                  type="date"
                  value={ngayBM02}
                  onChange={(e) => {
                    if (e.target.value) {
                      setDaTuChonNgayBM02(true);
                      setNgayBM02(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Người Giao (Ca 4)
                </label>
                <input
                  type="text"
                  value={nguoiGiaoBM02}
                  onChange={(e) => {
                    setNguoiGiaoBM02(e.target.value);
                  }}
                  placeholder="Tự lấy từ Ca 4..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Người Nhận (Ca 4)
                </label>
                <input
                  type="text"
                  value={nguoiNhanBM02}
                  onChange={(e) => {
                    setNguoiNhanBM02(e.target.value);
                  }}
                  placeholder="Tự lấy từ Ca 4..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Lý Do Nhận / Tóm Tắt Bù-Mượn
                </label>
                <input
                  type="text"
                  value={lyDoNhanBM02}
                  onChange={(e) => {
                    setDaSuaLyDoBM02(true);
                    setLyDoNhanBM02(e.target.value);
                  }}
                  placeholder="Tự điền nếu có trả bù / mượn / đổi..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={handleAdminInBM02Tab6}
                  className="py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" /> In BM.02 (Admin)
                </button>
              ) : (
                <div
                  className="py-2.5 px-3 rounded-xl bg-slate-100 border border-slate-300 text-slate-600 text-[11px] font-black uppercase flex items-center justify-center gap-1.5 select-none"
                  title="Chỉ Admin có quyền in BM.02 tại Tab 6; nhân viên chỉ được in 1 lần duy nhất lúc chốt bàn giao Ca 4"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>Chỉ Xem (In: Admin)</span>
                </div>
              )}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">
              Hiển thị dữ liệu từ{" "}
              <strong>07:00 {dinhDangNgayVN(ngayBM02)}</strong> đến{" "}
              <strong>07:00 ngày kế tiếp</strong> theo nguyên bản{" "}
              <strong>BM.02.XN.QTKT.219</strong> (chuẩn Lựa chọn 1: bảng Phát
              &amp; Phân phiếu chỉ đếm túi Đã Xuất; Cho mượn / Đổi trả tách dòng
              ở Bệnh viện ngoài &amp; tóm tắt ở chân phiếu).
            </div>
          </div>

          <div
            className={`overflow-x-auto pb-4 ${isAdmin ? "" : "print:hidden"}`}
          >
            <BanInBM02A5 duLieu={duLieuBM02} ngayXuatHienTai={ngayXuatVN} />
          </div>

          {!isAdmin && (
            <div className="hidden print:block p-6 text-center font-serif text-sm font-bold border border-black">
              Chức năng in Biên bản bàn giao hằng ngày BM.02.XN.QTKT.219 tại Tab
              6 chỉ dành cho tài khoản Admin. Nhân viên chỉ được in 1 lần duy
              nhất tại hộp thoại chốt bàn giao Ca 4.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default BaoCaoCuoiThangA4;
