/**
 * ============================================================================
 *  TRUNG TÂM SỨC KHỎE CSDL 5 NĂM, DỰ PHÒNG & DỌN NHẸ SHEET (V4.3.4-LTS)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm – Bệnh viện Đa khoa Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Tách độc lập từ QuanTriHeThong.tsx theo kiến trúc Xương Sống — Xương Sườn:
 *    + Tầng 1: 4 Thẻ Đèn Sức Khỏe CSDL trực quan (Kho máu • Bàn giao & Kiểm toán
 *      • Tự động 7h sáng & Kho Drive • Trạng thái khóa sổ A4)
 *    + Tầng 2: 2 Tác vụ hằng ngày (Tải sổ dự phòng 1 chạm • Mở sổ cũ Xem/In Chỉ Đọc)
 *    + Tầng 3: Quy trình Dọn nhẹ Sheet 3 bước khóa liên động (Bước 1 Kiểm tra
 *      trước không xóa ➔ Bước 2 Tải file dự phòng đúng mốc ➔ Bước 3 Tự chụp bản
 *      Lưu Trữ Vĩnh Viễn 8 tab lên Drive & dọn nhẹ kèm link mở kiểm chứng ngay)
 * ============================================================================
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  FolderArchive,
  HardDrive,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  DuLieuJsonArchive,
  NhatKyKiemToan,
  TuiMau,
} from "../cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import { congNgayIso, dinhDangNgayVN } from "../dichVu/KetNoiApi";

type TrangThaiChecksum = "CHUA_CO" | "HOP_LE" | "SAI_LECH" | "BAN_CU_V1";

interface DuLieuSucKhoeCsdl {
  khoMauRows: number;
  activeBags: number;
  closedBags: number;
  recommendedLimitKhoMau: number;
  oldestClosedDate: string;
  banGiaoRows: number;
  auditRows: number;
  has7AmTrigger: boolean;
  snapshotFolderId: string;
  snapshotFolderUrl: string;
  snapshotFolderAccessible: boolean;
  snapshotFolderError: string;
  lastSnapshotName: string;
  lastSnapshotAt: string;
  permanentArchiveCount: number;
  lastPermanentArchiveName: string;
  lastPermanentArchiveUrl: string;
  unlockedPastMonths: string[];
  lockedMonths: string[];
  safeCutoffDate: string;
  suggested6MonthCutoff: string;
}

interface KetQuaKiemTraTruocDon {
  beforeDate: string;
  safeCutoffDate: string;
  isTooRecent: boolean;
  hasSnapshotFolder: boolean;
  totalKhoMau: number;
  willDeleteKhoMau: number;
  willKeepKhoMau: number;
  activeProtected: number;
  totalBanGiao: number;
  eligibleBanGiao: number;
  totalAudit: number;
  eligibleAudit: number;
  unlockedMonthsAffected: string[];
  recommendSplitAudit: boolean;
}

interface KetQuaBackupBuoc2 {
  beforeDate: string;
  fileName: string;
  totalRecords: number;
  truncatedWarning: string;
}

interface KetQuaDonXong {
  beforeDate: string;
  deleted: number;
  deletedAudit: number;
  deletedBanGiao: number;
  remaining: number;
  archiveSheetName: string;
  archiveSheetUrl: string;
  message: string;
}

async function tinhSha256HexClient(text: string): Promise<string> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return "";
  try {
    const encoded = new TextEncoder().encode(text);
    const buf = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return "";
  }
}

function dinhDangThangVN(ym: string): string {
  const parts = (ym || "").split("-");
  if (parts.length === 2) return `T${parts[1]}/${parts[0]}`;
  return ym;
}

export interface TrungTamSaoLuuDuLieuProps {
  onMoCaiDatDrive: () => void;
}

export function TrungTamSaoLuuDuLieu({
  onMoCaiDatDrive,
}: TrungTamSaoLuuDuLieuProps) {
  const {
    khoMauGoc,
    khoMauMeta,
    systemConfig,
    ngayLamViec,
    sandboxArchive,
    napJsonSandbox,
    rutJsonSandbox,
    chuyenTab,
    goiApiCoToken,
    dongBoTuCloud,
    thongBao,
  } = useBoNhoUngDung();

  // Tầng 1: Sức khỏe CSDL & Chụp dự phòng ngay
  const [health, setHealth] = useState<DuLieuSucKhoeCsdl | null>(null);
  const [dangTaiHealth, setDangTaiHealth] = useState<boolean>(false);
  const [loiTaiHealth, setLoiTaiHealth] = useState<string>("");
  const [dangChupSnapshot, setDangChupSnapshot] = useState<boolean>(false);
  const [snapshotVuaChup, setSnapshotVuaChup] = useState<{
    name: string;
    url: string;
  } | null>(null);

  // Tầng 2A: Tải file dự phòng JSON
  const [exportFromDate, setExportFromDate] = useState<string>("");
  const [exportToDate, setExportToDate] = useState<string>("");
  const [dangExportJson, setDangExportJson] = useState<boolean>(false);
  const [canhBaoExportTruncated, setCanhBaoExportTruncated] =
    useState<string>("");

  // Tầng 2B: Mở sổ cũ (Chỉ đọc) & Phục hồi chọn lọc
  const [trangThaiChecksum, setTrangThaiChecksum] =
    useState<TrangThaiChecksum>("CHUA_CO");
  const [thangPhucHoi, setThangPhucHoi] = useState<string>("ALL");
  const [dangPhucHoi, setDangPhucHoi] = useState<boolean>(false);
  const fileJsonInputRef = useRef<HTMLInputElement | null>(null);

  // Tầng 3: Quy trình dọn nhẹ 3 bước khóa liên động
  const [pruneBeforeDate, setPruneBeforeDate] = useState<string>(() =>
    congNgayIso(ngayLamViec, -180)
  );
  const [catGonCaAudit, setCatGonCaAudit] = useState<boolean>(true);
  const [catGonCaBanGiao, setCatGonCaBanGiao] = useState<boolean>(true);
  const [boQuaKhoa45Ngay, setBoQuaKhoa45Ngay] = useState<boolean>(false);
  const [dangKiemTraTruocDon, setDangKiemTraTruocDon] =
    useState<boolean>(false);
  const [previewPrune, setPreviewPrune] =
    useState<KetQuaKiemTraTruocDon | null>(null);
  const [dangTaiBackupBuoc2, setDangTaiBackupBuoc2] = useState<boolean>(false);
  const [backupBuoc2, setBackupBuoc2] = useState<KetQuaBackupBuoc2 | null>(
    null
  );
  const [daCamKetBuoc3, setDaCamKetBuoc3] = useState<boolean>(false);
  const [dangDonSheet, setDangDonSheet] = useState<boolean>(false);
  const [ketQuaDonXong, setKetQuaDonXong] = useState<KetQuaDonXong | null>(
    null
  );

  const taiSucKhoeCsdl = useCallback(async (): Promise<void> => {
    setDangTaiHealth(true);
    setLoiTaiHealth("");
    const res = await goiApiCoToken("adminGetDataHealth");
    setDangTaiHealth(false);
    if (res.ok) {
      const b = res.body;
      setHealth({
        khoMauRows: Number(b.khoMauRows || 0),
        activeBags: Number(b.activeBags || 0),
        closedBags: Number(b.closedBags || 0),
        recommendedLimitKhoMau: Number(b.recommendedLimitKhoMau || 4500),
        oldestClosedDate: String(b.oldestClosedDate || ""),
        banGiaoRows: Number(b.banGiaoRows || 0),
        auditRows: Number(b.auditRows || 0),
        has7AmTrigger: Boolean(b.has7AmTrigger),
        snapshotFolderId: String(b.snapshotFolderId || ""),
        snapshotFolderUrl: String(b.snapshotFolderUrl || ""),
        snapshotFolderAccessible: Boolean(b.snapshotFolderAccessible),
        snapshotFolderError: String(b.snapshotFolderError || ""),
        lastSnapshotName: String(b.lastSnapshotName || ""),
        lastSnapshotAt: String(b.lastSnapshotAt || ""),
        permanentArchiveCount: Number(b.permanentArchiveCount || 0),
        lastPermanentArchiveName: String(b.lastPermanentArchiveName || ""),
        lastPermanentArchiveUrl: String(b.lastPermanentArchiveUrl || ""),
        unlockedPastMonths: Array.isArray(b.unlockedPastMonths)
          ? (b.unlockedPastMonths as string[])
          : [],
        lockedMonths: Array.isArray(b.lockedMonths)
          ? (b.lockedMonths as string[])
          : [],
        safeCutoffDate: String(
          b.safeCutoffDate || congNgayIso(ngayLamViec, -45)
        ),
        suggested6MonthCutoff: String(
          b.suggested6MonthCutoff || congNgayIso(ngayLamViec, -180)
        ),
      });
    } else {
      setLoiTaiHealth(
        String(
          res.body.message ||
            "Không thể đọc thông số sức khỏe CSDL lúc này (kiểm tra đã Deploy GAS bản V4.3.4-LTS chưa)."
        )
      );
    }
  }, [goiApiCoToken, ngayLamViec]);

  useEffect(() => {
    void taiSucKhoeCsdl();
  }, [taiSucKhoeCsdl]);

  const mocAnToan45Ngay =
    health?.safeCutoffDate || congNgayIso(ngayLamViec, -45);
  const mocGoiY6Thang =
    health?.suggested6MonthCutoff || congNgayIso(ngayLamViec, -180);
  const mocGoiY3Thang = congNgayIso(ngayLamViec, -90);

  const tongDongKhoHienTai =
    health?.khoMauRows ?? khoMauMeta?.totalRowsInSheet ?? khoMauGoc.length;
  const nguongKhoKhuyenNghi = health?.recommendedLimitKhoMau || 4500;
  const tyLeKhoPct = Math.min(
    100,
    Math.round((tongDongKhoHienTai / Math.max(1, nguongKhoKhuyenNghi)) * 100)
  );
  const mucDenKho: "XANH" | "VANG" | "DO" =
    tyLeKhoPct >= 90 ? "DO" : tyLeKhoPct >= 70 ? "VANG" : "XANH";

  const { cacThangTrongSandbox, danhSachTuiCanPhucHoi } = useMemo(() => {
    if (!sandboxArchive) {
      return {
        cacThangTrongSandbox: [] as string[],
        danhSachTuiCanPhucHoi: [] as TuiMau[],
      };
    }
    const liveIds = new Set(
      khoMauGoc.map((t) => t.maTuiMau.trim().toUpperCase())
    );
    const monthSet = new Set<string>();
    const missingList: TuiMau[] = [];

    for (const bag of sandboxArchive.khoMau) {
      const mStr = (bag.thoiGianNhap || bag.thoiGianXuat || "").slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mStr)) monthSet.add(mStr);

      if (thangPhucHoi !== "ALL" && mStr !== thangPhucHoi) continue;
      if (!liveIds.has(bag.maTuiMau.trim().toUpperCase())) {
        missingList.push(bag);
      }
    }

    return {
      cacThangTrongSandbox: Array.from(monthSet).sort((a, b) =>
        b.localeCompare(a)
      ),
      danhSachTuiCanPhucHoi: missingList,
    };
  }, [sandboxArchive, khoMauGoc, thangPhucHoi]);

  const chayXuatVaTaiJson = useCallback(
    async (
      fromDate: string,
      toDate: string,
      tienToTenFile = "ORIO_Bloodbank_Backup"
    ): Promise<{
      ok: boolean;
      fileName: string;
      totalRecords: number;
      truncatedWarning: string;
    }> => {
      const res = await goiApiCoToken("adminExportJson", {
        fromDate,
        toDate,
      });
      if (!res.ok || !res.body.archive) {
        thongBao(String(res.body.message || "Lỗi xuất file JSON."), "error");
        return {
          ok: false,
          fileName: "",
          totalRecords: 0,
          truncatedWarning: "",
        };
      }

      const archiveObj = res.body.archive as Record<string, unknown>;
      const trunc = archiveObj.truncated as
        | { auditLogs?: boolean; banGiaoCa?: boolean }
        | undefined;
      const cacBangBiCat: string[] = [];
      if (trunc?.auditLogs)
        cacBangBiCat.push("Nhật ký kiểm toán (>5.000 dòng)");
      if (trunc?.banGiaoCa) cacBangBiCat.push("Sổ bàn giao ca (>2.500 dòng)");

      const stamp = new Date().toISOString().slice(0, 10);
      const suffix =
        fromDate || toDate
          ? `_${fromDate || "dau"}_den_${toDate || "cuoi"}`
          : "_TOAN_BO";
      const fileName = `${tienToTenFile}${suffix}_${stamp}.json`;

      const blob = new Blob([JSON.stringify(archiveObj, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const totalRecords = Number(archiveObj.totalRecords || 0);
      const truncatedWarning =
        cacBangBiCat.length > 0
          ? `Lưu ý: File JSON này bị chạm ngưỡng ở mục ${cacBangBiCat.join(
              ", "
            )}. Nếu cần lưu riêng nhật ký kiểm toán trên máy, hãy chia tải theo từng 6 tháng (bản Google Sheets Lưu Trữ Vĩnh Viễn 8 tab trên Drive vẫn luôn giữ đủ 100%).`
          : "";

      if (truncatedWarning) {
        phatAmThanhYKhoa("CANH_BAO");
        thongBao(truncatedWarning, "warning");
      } else {
        phatAmThanhYKhoa("THANH_CONG");
        thongBao(
          `✅ Đã tải xuống file dự phòng [${fileName}] (${totalRecords.toLocaleString(
            "vi-VN"
          )} túi máu — đã ký bảo toàn dữ liệu)!`,
          "success"
        );
      }

      return { ok: true, fileName, totalRecords, truncatedWarning };
    },
    [goiApiCoToken, thongBao]
  );

  const handleChupSnapshotNgay = async (): Promise<void> => {
    const folderId = String(
      health?.snapshotFolderId || systemConfig.snapshotFolderId || ""
    ).trim();
    if (!folderId) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        "Chưa dán ID Thư Mục Google Drive Lưu Dự Phòng ở Tab 3 (Phiên, Chủ Ca, Xuyên Ca & ID)!",
        "warning"
      );
      return;
    }
    setDangChupSnapshot(true);
    const res = await goiApiCoToken("adminCreateSnapshotNow");
    setDangChupSnapshot(false);
    if (res.ok) {
      const snapName = String(res.body.snapshotName || "");
      const snapUrl = String(res.body.snapshotUrl || "");
      if (snapName) {
        setSnapshotVuaChup({ name: snapName, url: snapUrl });
      }
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message ||
            "✅ Đã chụp bản dự phòng trọn vẹn 8 tab vào thư mục Google Drive!"
        ),
        "success"
      );
      void taiSucKhoeCsdl();
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Không thể chụp bản dự phòng lúc này."),
        "error"
      );
    }
  };

  const handleXuatFileJsonTang2 = async (): Promise<void> => {
    setDangExportJson(true);
    setCanhBaoExportTruncated("");
    const kq = await chayXuatVaTaiJson(exportFromDate, exportToDate);
    setDangExportJson(false);
    if (kq.ok && kq.truncatedWarning) {
      setCanhBaoExportTruncated(kq.truncatedWarning);
    }
  };

  const handleChonFileJsonSandbox = (
    e: ChangeEvent<HTMLInputElement>
  ): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fileNameConst = file.name;

    const reader = new FileReader();
    reader.onload = () => {
      void (async () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}")) as Record<
            string,
            unknown
          >;
          if (!Array.isArray(parsed.khoMau)) {
            thongBao(
              "File JSON không đúng định dạng lưu trữ của ORIO - Bloodbank (thiếu danh sách kho máu)!",
              "error"
            );
            return;
          }
          const khoList = parsed.khoMau as TuiMau[];
          const bgList = Array.isArray(parsed.banGiaoCa)
            ? (parsed.banGiaoCa as DuLieuJsonArchive["banGiaoCa"])
            : [];
          const gcList = Array.isArray(parsed.ghiChuBaoCao)
            ? (parsed.ghiChuBaoCao as DuLieuJsonArchive["ghiChuBaoCao"])
            : [];
          const auditList = Array.isArray(parsed.auditLogs)
            ? (parsed.auditLogs as NhatKyKiemToan[])
            : [];

          const expectedHash = String(parsed.checksumSha256 || "").trim();
          if (!expectedHash) {
            setTrangThaiChecksum("BAN_CU_V1");
          } else {
            const coreText = JSON.stringify({
              khoMau: khoList,
              banGiaoCa: bgList,
              ghiChuBaoCao: gcList,
              auditLogs: auditList,
            });
            const actualHash = await tinhSha256HexClient(coreText);
            if (actualHash && actualHash === expectedHash) {
              setTrangThaiChecksum("HOP_LE");
            } else {
              setTrangThaiChecksum("SAI_LECH");
              phatAmThanhYKhoa("NGUY_HIEM");
              thongBao(
                "⚠️ CẢNH BÁO: File lưu trữ này đã bị chỉnh sửa hoặc lỗi (không khớp chữ ký gốc). Hệ thống KHÓA nút Phục hồi lên dữ liệu sống!",
                "error"
              );
            }
          }

          const archive: DuLieuJsonArchive = {
            fileName: fileNameConst,
            system: String(parsed.system || "ORIO - Bloodbank"),
            schemaVersion: String(parsed.schemaVersion || "2.0"),
            exportedAt: String(parsed.exportedAt || new Date().toISOString()),
            exportedBy: String(parsed.exportedBy || "Admin"),
            dateRange: (parsed.dateRange as {
              from: string | null;
              to: string | null;
            }) || { from: null, to: null },
            totalRecords: khoList.length,
            checksumSha256: expectedHash || undefined,
            truncated: parsed.truncated as
              | { auditLogs: boolean; banGiaoCa: boolean }
              | undefined,
            khoMau: khoList,
            banGiaoCa: bgList,
            ghiChuBaoCao: gcList,
            auditLogs: auditList,
          };
          setThangPhucHoi("ALL");
          napJsonSandbox(archive);
        } catch {
          thongBao("Không thể đọc file JSON (lỗi cú pháp file).", "error");
        } finally {
          if (fileJsonInputRef.current) {
            fileJsonInputRef.current.value = "";
          }
        }
      })();
    };
    reader.readAsText(file, "utf-8");
  };

  const handlePhucHoiChonLocVaoSheet = async (): Promise<void> => {
    if (!sandboxArchive || danhSachTuiCanPhucHoi.length === 0) return;
    if (trangThaiChecksum === "SAI_LECH") {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        "❌ CHẶN AN TOÀN: Không được phép phục hồi file đã bị chỉnh sửa / sai chữ ký lên Google Sheet sống!",
        "error"
      );
      return;
    }
    const batch = danhSachTuiCanPhucHoi.slice(0, 500);
    if (
      !window.confirm(
        `Phục hồi an toàn ${batch.length} túi máu (thuộc ${
          thangPhucHoi === "ALL"
            ? "toàn bộ file lưu trữ"
            : `tháng ${thangPhucHoi}`
        }) vào Google Sheet?\n\nNguyên tắc an toàn: Máy chủ chỉ thêm những túi CHƯA tồn tại trên Sheet và tuyệt đối không ghi đè dữ liệu đang có!`
      )
    ) {
      return;
    }

    setDangPhucHoi(true);
    const res = await goiApiCoToken("adminRestoreJsonMerge", { bags: batch });
    setDangPhucHoi(false);

    if (res.ok) {
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(
        String(
          res.body.message || `Đã phục hồi an toàn ${batch.length} túi máu!`
        ),
        "success"
      );
      await dongBoTuCloud(true);
      void taiSucKhoeCsdl();
    } else {
      thongBao(
        String(res.body.message || "Lỗi phục hồi dữ liệu từ file lưu trữ."),
        "error"
      );
    }
  };

  const capNhatMocNgayDon = (nextDate: string): void => {
    setPruneBeforeDate(nextDate);
    setBoQuaKhoa45Ngay(false);
    setPreviewPrune(null);
    setDaCamKetBuoc3(false);
    setKetQuaDonXong(null);
  };

  const handleKiemTraTruocKhiDon = async (): Promise<void> => {
    if (!pruneBeforeDate) {
      thongBao("Vui lòng chọn mốc ngày cần dọn ở Bước 1!", "warning");
      return;
    }
    setDangKiemTraTruocDon(true);
    setKetQuaDonXong(null);
    const res = await goiApiCoToken("adminPreviewPrune", {
      beforeDate: pruneBeforeDate,
      includeAudit: catGonCaAudit,
      includeBanGiao: catGonCaBanGiao,
    });
    setDangKiemTraTruocDon(false);

    if (!res.ok) {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(
          res.body.message ||
            "Không thể kiểm tra số liệu trước khi dọn (hãy kiểm tra đã Deploy GAS V4.3.4-LTS)."
        ),
        "error"
      );
      return;
    }

    const b = res.body;
    const kq: KetQuaKiemTraTruocDon = {
      beforeDate: String(b.beforeDate || pruneBeforeDate),
      safeCutoffDate: String(b.safeCutoffDate || mocAnToan45Ngay),
      isTooRecent: Boolean(b.isTooRecent),
      hasSnapshotFolder: Boolean(b.hasSnapshotFolder),
      totalKhoMau: Number(b.totalKhoMau || 0),
      willDeleteKhoMau: Number(b.willDeleteKhoMau || 0),
      willKeepKhoMau: Number(b.willKeepKhoMau || 0),
      activeProtected: Number(b.activeProtected || 0),
      totalBanGiao: Number(b.totalBanGiao || 0),
      eligibleBanGiao: Number(b.eligibleBanGiao || 0),
      totalAudit: Number(b.totalAudit || 0),
      eligibleAudit: Number(b.eligibleAudit || 0),
      unlockedMonthsAffected: Array.isArray(b.unlockedMonthsAffected)
        ? (b.unlockedMonthsAffected as string[])
        : [],
      recommendSplitAudit: Boolean(b.recommendSplitAudit),
    };
    setPreviewPrune(kq);
    setDaCamKetBuoc3(false);
    phatAmThanhYKhoa("THANH_CONG");
  };

  const handleTaiBackupBuoc2 = async (): Promise<void> => {
    if (!pruneBeforeDate) return;
    setDangTaiBackupBuoc2(true);
    const kq = await chayXuatVaTaiJson(
      "",
      pruneBeforeDate,
      "ORIO_DuPhong_TruocDon"
    );
    setDangTaiBackupBuoc2(false);
    if (kq.ok) {
      setBackupBuoc2({
        beforeDate: pruneBeforeDate,
        fileName: kq.fileName,
        totalRecords: kq.totalRecords,
        truncatedWarning: kq.truncatedWarning,
      });
    }
  };

  const previewKhopMoc = Boolean(
    previewPrune && previewPrune.beforeDate === pruneBeforeDate
  );
  const backupBuoc2KhopMoc = Boolean(
    backupBuoc2 && backupBuoc2.beforeDate === pruneBeforeDate
  );
  const soBanGiaoSeDon =
    previewKhopMoc && previewPrune && catGonCaBanGiao
      ? previewPrune.eligibleBanGiao
      : 0;
  const soAuditSeDon =
    previewKhopMoc && previewPrune && catGonCaAudit
      ? previewPrune.eligibleAudit
      : 0;
  const tongDongSeDon =
    (previewKhopMoc && previewPrune ? previewPrune.willDeleteKhoMau : 0) +
    soBanGiaoSeDon +
    soAuditSeDon;

  const coThuMucDriveHopLe = Boolean(
    previewPrune
      ? previewPrune.hasSnapshotFolder
      : health?.snapshotFolderId || systemConfig.snapshotFolderId
  );
  const biChanDoNgayQuaGan = Boolean(
    previewKhopMoc &&
      previewPrune &&
      previewPrune.isTooRecent &&
      !boQuaKhoa45Ngay
  );

  const duDieuKienChayBuoc3 = Boolean(
    previewKhopMoc &&
      backupBuoc2KhopMoc &&
      coThuMucDriveHopLe &&
      tongDongSeDon > 0 &&
      !biChanDoNgayQuaGan &&
      daCamKetBuoc3 &&
      !dangDonSheet
  );

  const handleThucThiDonNheBuoc3 = async (): Promise<void> => {
    if (!duDieuKienChayBuoc3 || !previewPrune) return;

    const xacNhan = window.confirm(
      `🧹 XÁC NHẬN DỌN NHẸ GOOGLE SHEET (TRƯỚC NGÀY ${dinhDangNgayVN(
        pruneBeforeDate
      )}):\n\n` +
        `1. Hệ thống sẽ TỰ TẠO 1 BẢN GOOGLE SHEETS LƯU TRỮ VĨNH VIỄN ĐỦ 8 TAB trên Google Drive trước (nếu lỗi Drive sẽ tự hủy, 0 dòng bị xóa).\n` +
        `2. Giữ nguyên 100% ${
          previewPrune.activeProtected
        } túi đang Tồn Kho / Cho Mượn và toàn bộ dữ liệu từ ${dinhDangNgayVN(
          pruneBeforeDate
        )} đến nay.\n` +
        `3. Dọn gọn:\n` +
        `   - KHO_MAU đã chốt: ${previewPrune.willDeleteKhoMau.toLocaleString(
          "vi-VN"
        )} dòng\n` +
        `   - BAN_GIAO_CA cũ: ${soBanGiaoSeDon.toLocaleString(
          "vi-VN"
        )} dòng\n` +
        `   - AUDIT_LOGS cũ: ${soAuditSeDon.toLocaleString("vi-VN")} dòng\n\n` +
        `Bấm OK để bắt đầu thực hiện?`
    );
    if (!xacNhan) return;

    setDangDonSheet(true);
    const res = await goiApiCoToken("adminPruneArchivedRows", {
      beforeDate: pruneBeforeDate,
      confirmCode: "XAC_NHAN_DON_KHO",
      includeAudit: catGonCaAudit,
      includeBanGiao: catGonCaBanGiao,
      forceRecent: boQuaKhoa45Ngay,
    });
    setDangDonSheet(false);

    if (res.ok) {
      const kqDon: KetQuaDonXong = {
        beforeDate: pruneBeforeDate,
        deleted: Number(res.body.deleted || 0),
        deletedAudit: Number(res.body.deletedAudit || 0),
        deletedBanGiao: Number(res.body.deletedBanGiao || 0),
        remaining: Number(res.body.remaining || 0),
        archiveSheetName: String(
          res.body.archiveSheetName || res.body.autoSnapshot || ""
        ),
        archiveSheetUrl: String(res.body.archiveSheetUrl || ""),
        message: String(
          res.body.message || "Đã dọn nhẹ Google Sheet thành công!"
        ),
      };
      setKetQuaDonXong(kqDon);
      setPreviewPrune(null);
      setBackupBuoc2(null);
      setDaCamKetBuoc3(false);
      setBoQuaKhoa45Ngay(false);
      phatAmThanhYKhoa("THANH_CONG");
      thongBao(kqDon.message, "success");
      await dongBoTuCloud(true);
      await taiSucKhoeCsdl();
    } else {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(res.body.message || "Lỗi dọn nhẹ Google Sheet (0 dòng bị xóa)."),
        "error"
      );
    }
  };

  const namHienTai = ngayLamViec.slice(0, 4);

  return (
    <div className="space-y-4">
      {/* ==================== TẦNG 1: BẢNG SỨC KHỎE HỆ THỐNG & ĐÈN GIAO THÔNG ==================== */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-sky-200 shadow-card space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black uppercase text-slate-900">
                Trung Tâm Sức Khỏe CSDL 5 Năm &amp; Bảo Vệ Dữ Liệu Tự Động
              </h2>
              <p className="text-[11px] font-semibold text-slate-500">
                Theo dõi trực quan độ đầy của Google Sheet, trạng thái sao lưu
                7h sáng trên Drive và khóa sổ báo cáo trước khi dọn định kỳ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={dangTaiHealth}
              onClick={() => {
                void taiSucKhoeCsdl();
              }}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-black flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${dangTaiHealth ? "animate-spin" : ""}`}
              />
              <span>Kiểm tra lại</span>
            </button>

            {health?.snapshotFolderUrl && (
              <a
                href={health.snapshotFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-black flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở Thư Mục Drive</span>
              </a>
            )}

            <button
              type="button"
              disabled={dangChupSnapshot}
              onClick={() => {
                void handleChupSnapshotNgay();
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
            >
              <FolderArchive className="w-4 h-4" />
              <span>
                {dangChupSnapshot
                  ? "Đang chụp 8 tab..."
                  : "Chụp Dự Phòng 8 Tab Ngay"}
              </span>
            </button>
          </div>
        </div>

        {loiTaiHealth && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{loiTaiHealth}</span>
          </div>
        )}

        {snapshotVuaChup && (
          <div className="p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Đã chụp thành công bản dự phòng 8 tab:{" "}
                <strong className="font-mono">{snapshotVuaChup.name}</strong>
              </span>
            </div>
            {snapshotVuaChup.url && (
              <a
                href={snapshotVuaChup.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Mở File Vừa Chụp
              </a>
            )}
          </div>
        )}

        {/* 4 THẺ ĐÈN GIAO THÔNG */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* THẺ 1: KHO MÁU */}
          <div
            className={`p-3.5 rounded-2xl border-2 space-y-2 ${
              mucDenKho === "DO"
                ? "bg-rose-50/80 border-rose-300"
                : mucDenKho === "VANG"
                ? "bg-amber-50/80 border-amber-300"
                : "bg-emerald-50/70 border-emerald-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-sky-600 shrink-0" />
                1. Kho Máu (KHO_MAU)
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                  mucDenKho === "DO"
                    ? "bg-rose-600 text-white"
                    : mucDenKho === "VANG"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-emerald-600 text-white"
                }`}
              >
                {mucDenKho === "DO"
                  ? "Nên dọn ngay"
                  : mucDenKho === "VANG"
                  ? "Sắp đến kỳ dọn"
                  : "Rất nhẹ"}
              </span>
            </div>

            <div className="flex items-baseline justify-between">
              <div className="text-lg font-black text-slate-900">
                {tongDongKhoHienTai.toLocaleString("vi-VN")}{" "}
                <span className="text-xs font-bold text-slate-500">
                  / {nguongKhoKhuyenNghi.toLocaleString("vi-VN")} dòng
                </span>
              </div>
              <span className="text-xs font-black text-slate-700">
                {tyLeKhoPct}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/90 border border-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  mucDenKho === "DO"
                    ? "bg-rose-600"
                    : mucDenKho === "VANG"
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, tyLeKhoPct)}%` }}
              />
            </div>

            <div className="text-[11px] font-semibold text-slate-600 leading-snug">
              Đang tồn / cho mượn:{" "}
              <strong className="text-emerald-800">
                {health?.activeBags ?? khoMauMeta?.activeCount ?? "---"} túi
              </strong>{" "}
              (luôn bảo vệ 100%)
              {health?.oldestClosedDate && (
                <>
                  {" "}
                  • Cũ nhất:{" "}
                  <strong className="font-mono">
                    {dinhDangNgayVN(health.oldestClosedDate)}
                  </strong>
                </>
              )}
            </div>
          </div>

          {/* THẺ 2: SỔ BÀN GIAO & KIỂM TOÁN */}
          <div className="p-3.5 rounded-2xl border-2 border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-indigo-600 shrink-0" />
                2. Bàn Giao &amp; Kiểm Toán
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                  (health?.auditRows || 0) >= 25000
                    ? "bg-amber-500 text-slate-950"
                    : "bg-sky-100 text-sky-900"
                }`}
              >
                {(health?.auditRows || 0) >= 25000 ? "Log dày" : "Ổn định"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div className="p-2 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold text-slate-500">
                  Sổ bàn giao ca
                </div>
                <div className="text-sm font-black text-slate-900">
                  {health ? health.banGiaoRows.toLocaleString("vi-VN") : "---"}{" "}
                  <span className="text-[10px] font-semibold text-slate-400">
                    dòng
                  </span>
                </div>
              </div>
              <div className="p-2 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold text-slate-500">
                  Nhật ký kiểm toán
                </div>
                <div className="text-sm font-black text-slate-900">
                  {health ? health.auditRows.toLocaleString("vi-VN") : "---"}{" "}
                  <span className="text-[10px] font-semibold text-slate-400">
                    dòng
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] font-semibold text-slate-600 leading-snug">
              Khi dọn ở Bước 3, cả 2 bảng này đều được chụp nguyên bản vào kho
              lưu vĩnh viễn Drive.
            </div>
          </div>

          {/* THẺ 3: SAO LƯU TỰ ĐỘNG 7H SÁNG & DRIVE */}
          <div
            className={`p-3.5 rounded-2xl border-2 space-y-2 ${
              health &&
              (!health.snapshotFolderAccessible || !health.has7AmTrigger)
                ? "bg-amber-50/80 border-amber-300"
                : "bg-sky-50/70 border-sky-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <FolderArchive className="w-4 h-4 text-indigo-600 shrink-0" />
                3. Tự Động 7h Sáng &amp; Drive
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                  health?.has7AmTrigger && health?.snapshotFolderAccessible
                    ? "bg-emerald-600 text-white"
                    : "bg-rose-600 text-white"
                }`}
              >
                {health
                  ? health.has7AmTrigger && health.snapshotFolderAccessible
                    ? "Đang chạy"
                    : "Cần kiểm tra"
                  : "..."}
              </span>
            </div>

            <div className="text-[11px] font-semibold text-slate-700 space-y-1 leading-snug">
              <div>
                • Lịch 7h sáng:{" "}
                <strong>
                  {health
                    ? health.has7AmTrigger
                      ? "🟢 Đã bật tự động"
                      : "🔴 Chưa bật Trigger"
                    : "Đang kiểm..."}
                </strong>
              </div>
              {health?.lastSnapshotAt && (
                <div>
                  • Bản chụp gần nhất:{" "}
                  <strong className="font-mono text-sky-900">
                    {health.lastSnapshotAt}
                  </strong>
                </div>
              )}
              <div>
                • Kho lưu vĩnh viễn:{" "}
                <strong>{health?.permanentArchiveCount ?? 0} bản 8 tab</strong>
                {health?.lastPermanentArchiveUrl && (
                  <>
                    {" "}
                    (
                    <a
                      href={health.lastPermanentArchiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-700 underline font-black"
                    >
                      Mở bản mới nhất
                    </a>
                    )
                  </>
                )}
              </div>
              {health && !health.snapshotFolderAccessible && (
                <div className="text-rose-700 font-bold">
                  {health.snapshotFolderId
                    ? `Lỗi truy cập Drive: ${health.snapshotFolderError}`
                    : "Chưa dán ID Thư Mục Drive ở Tab 3."}
                  <button
                    type="button"
                    onClick={onMoCaiDatDrive}
                    className="ml-1.5 underline font-black text-indigo-700"
                  >
                    Cài ở Tab 3 ➔
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* THẺ 4: TRẠNG THÁI KHÓA SỔ BÁO CÁO A4 */}
          <div
            className={`p-3.5 rounded-2xl border-2 space-y-2 ${
              (health?.unlockedPastMonths.length || 0) > 0
                ? "bg-amber-50/80 border-amber-300"
                : "bg-emerald-50/70 border-emerald-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
                4. Khóa Sổ Báo Cáo A4
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                  (health?.unlockedPastMonths.length || 0) > 0
                    ? "bg-amber-500 text-slate-950"
                    : "bg-emerald-600 text-white"
                }`}
              >
                {health
                  ? health.unlockedPastMonths.length > 0
                    ? `${health.unlockedPastMonths.length} tháng chưa khóa`
                    : "Đã khóa đủ"
                  : "..."}
              </span>
            </div>

            <div className="text-[11px] font-semibold text-slate-700 space-y-1 leading-snug">
              <div>
                • Số tháng đã khóa sổ:{" "}
                <strong className="text-emerald-800">
                  {health?.lockedMonths.length ?? 0} tháng
                </strong>
              </div>
              {health && health.unlockedPastMonths.length > 0 ? (
                <div className="text-amber-950">
                  • Chưa khóa sổ A4:{" "}
                  <strong>
                    {health.unlockedPastMonths
                      .slice(0, 4)
                      .map(dinhDangThangVN)
                      .join(", ")}
                    {health.unlockedPastMonths.length > 4 ? "..." : ""}
                  </strong>
                </div>
              ) : (
                <div className="text-emerald-800">
                  Mọi tháng trước đều đã khóa sổ bất biến ISO 15189.
                </div>
              )}
            </div>

            {health && health.unlockedPastMonths.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  chuyenTab("BAO_CAO_A4");
                }}
                className="w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-400 text-amber-950 text-[11px] font-black"
              >
                Mở Tab 6 để Khóa Sổ Tháng ➔
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ==================== TẦNG 2: 2 TÁC VỤ DỰ PHÒNG & XEM SỔ CŨ HẰNG NGÀY ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CỘT TRÁI: TẢI SỔ DỰ PHÒNG VỀ MÁY */}
        <div className="bg-white rounded-3xl p-5 border border-sky-200 shadow-card space-y-3.5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-slate-900">
                Tải Sổ Dự Phòng Về Máy Tính (File .json)
              </h3>
              <p className="text-[11px] font-semibold text-slate-500">
                Lưu thêm 1 bản trên ổ cứng máy khoa hoặc USB phòng trường hợp
                cần đối chiếu ngoại tuyến (tự động ký xác thực file gốc)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setExportFromDate(mocGoiY6Thang);
                setExportToDate(ngayLamViec);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-black"
            >
              6 tháng gần nhất
            </button>
            <button
              type="button"
              onClick={() => {
                setExportFromDate(`${namHienTai}-01-01`);
                setExportToDate(`${namHienTai}-12-31`);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-black"
            >
              Cả năm {namHienTai}
            </button>
            <button
              type="button"
              onClick={() => {
                setExportFromDate("");
                setExportToDate("");
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-black"
            >
              Toàn bộ Sheet
            </button>
          </div>

          {canhBaoExportTruncated && (
            <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 text-xs font-bold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{canhBaoExportTruncated}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Từ ngày (Để trống = từ đầu)
              </label>
              <input
                type="date"
                value={exportFromDate}
                onChange={(e) => {
                  setExportFromDate(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Đến ngày (Để trống = hiện tại)
              </label>
              <input
                type="date"
                value={exportToDate}
                onChange={(e) => {
                  setExportToDate(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={dangExportJson}
            onClick={() => {
              void handleXuatFileJsonTang2();
            }}
            className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm"
          >
            <FileJson className="w-4 h-4" />
            <span>
              {dangExportJson
                ? "Đang đóng gói & ký xác thực..."
                : "Tải Xuống File Dự Phòng .JSON"}
            </span>
          </button>
        </div>

        {/* CỘT PHẢI: MỞ SỔ CŨ ĐỂ XEM / IN LẠI (CHẾ ĐỘ CHỈ ĐỌC) */}
        <div className="bg-white rounded-3xl p-5 border-2 border-amber-200 shadow-card space-y-3.5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-slate-900">
                Mở Sổ Cũ Để Xem / In Lại Báo Cáo (Chỉ Đọc)
              </h3>
              <p className="text-[11px] font-semibold text-slate-500">
                Nạp file .json các năm trước để xem lại kho, in lại Sổ A4 /
                BM.02 (tự khóa ghi nên không bao giờ ảnh hưởng dữ liệu thật)
              </p>
            </div>
          </div>

          <input
            ref={(el) => {
              fileJsonInputRef.current = el;
            }}
            type="file"
            accept=".json,application/json"
            onChange={handleChonFileJsonSandbox}
            className="hidden"
          />

          {sandboxArchive ? (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-amber-950 truncate">
                  {sandboxArchive.fileName} (
                  {sandboxArchive.totalRecords.toLocaleString("vi-VN")} túi)
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                    trangThaiChecksum === "HOP_LE"
                      ? "bg-emerald-600 text-white"
                      : trangThaiChecksum === "SAI_LECH"
                      ? "bg-rose-600 text-white"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {trangThaiChecksum === "HOP_LE"
                    ? "✅ File gốc nguyên vẹn"
                    : trangThaiChecksum === "SAI_LECH"
                    ? "🚫 File đã bị sửa — Khóa phục hồi"
                    : "File lưu trữ bản cũ (V1)"}
                </span>
              </div>

              {trangThaiChecksum === "SAI_LECH" && (
                <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-400 text-rose-950 text-[11px] font-black">
                  <Lock className="w-3.5 h-3.5 inline mr-1" />
                  Chữ ký SHA-256 không khớp (file đã bị chỉnh sửa hoặc lỗi tải).
                  Chỉ cho phép xem đối chiếu — đã khóa nút phục hồi lên Sheet!
                </div>
              )}

              <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-2">
                <div className="text-[11px] font-black text-slate-800">
                  Phục hồi túi máu bị thiếu về Sheet sống (chỉ thêm túi chưa có,
                  tuyệt đối không ghi đè):
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={thangPhucHoi}
                    onChange={(e) => {
                      setThangPhucHoi(e.target.value);
                    }}
                    className="flex-1 px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  >
                    <option value="ALL">
                      Tất cả tháng trong file ({sandboxArchive.totalRecords}{" "}
                      túi)
                    </option>
                    {cacThangTrongSandbox.map((th) => (
                      <option key={th} value={th}>
                        Riêng tháng {dinhDangThangVN(th)}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={
                      dangPhucHoi ||
                      trangThaiChecksum === "SAI_LECH" ||
                      danhSachTuiCanPhucHoi.length === 0
                    }
                    onClick={() => {
                      void handlePhucHoiChonLocVaoSheet();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-black uppercase flex items-center justify-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {dangPhucHoi
                        ? "Đang phục hồi..."
                        : trangThaiChecksum === "SAI_LECH"
                        ? "Đã khóa phục hồi"
                        : `Phục Hồi (${danhSachTuiCanPhucHoi.length} túi thiếu)`}
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTrangThaiChecksum("CHUA_CO");
                  rutJsonSandbox();
                }}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase"
              >
                ⏏️ Đóng Sổ Cũ &amp; Quay Về Dữ Liệu Sống
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                fileJsonInputRef.current?.click();
              }}
              className="w-full py-4 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 border-2 border-dashed border-amber-400 text-xs font-black uppercase flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" /> Chọn File .JSON Đã Tải Để Xem / In
              Lại
            </button>
          )}
        </div>
      </div>

      {/* ==================== TẦNG 3: QUY TRÌNH DỌN NHẸ SHEET 3 BƯỚC KHÓA LIÊN ĐỘNG ==================== */}
      <div className="bg-white rounded-3xl p-5 border-2 border-rose-200 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-100 pb-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black uppercase text-rose-950">
                Quy Trình Dọn Nhẹ Google Sheet Định Kỳ (3 Bước Khóa An Toàn)
              </h3>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                Giữ nguyên 100% túi đang Tồn Kho / Cho Mượn • Tự động chụp 1 bản{" "}
                <strong>Google Sheets Lưu Trữ Vĩnh Viễn đủ 8 tab</strong> lên
                Drive trước khi xóa dòng cũ (lỗi Drive là tự dừng, 0 dòng bị
                mất).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-black shrink-0">
            <span
              className={`px-2.5 py-1 rounded-xl ${
                previewKhopMoc
                  ? "bg-emerald-600 text-white"
                  : "bg-sky-600 text-white"
              }`}
            >
              1. Kiểm tra
            </span>
            <span className="text-slate-400">➔</span>
            <span
              className={`px-2.5 py-1 rounded-xl ${
                backupBuoc2KhopMoc
                  ? "bg-emerald-600 text-white"
                  : previewKhopMoc
                  ? "bg-sky-600 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              2. Lưu máy
            </span>
            <span className="text-slate-400">➔</span>
            <span
              className={`px-2.5 py-1 rounded-xl ${
                ketQuaDonXong
                  ? "bg-emerald-600 text-white"
                  : backupBuoc2KhopMoc
                  ? "bg-rose-600 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              3. Dọn nhẹ
            </span>
          </div>
        </div>

        {/* KẾT QUẢ SAU KHI DỌN THÀNH CÔNG */}
        {ketQuaDonXong && (
          <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black uppercase">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  Hoàn Tất Dọn Nhẹ Sheet Trước Ngày{" "}
                  {dinhDangNgayVN(ketQuaDonXong.beforeDate)}
                </span>
              </div>
              {ketQuaDonXong.archiveSheetUrl && (
                <a
                  href={ketQuaDonXong.archiveSheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Mở Bản Lưu Trữ Vĩnh Viễn 8 Tab Trên Drive</span>
                </a>
              )}
            </div>
            <div className="text-xs font-bold text-slate-700">
              Đã dọn gọn{" "}
              <strong>{ketQuaDonXong.deleted.toLocaleString("vi-VN")}</strong>{" "}
              dòng Kho máu +{" "}
              <strong>
                {ketQuaDonXong.deletedBanGiao.toLocaleString("vi-VN")}
              </strong>{" "}
              dòng Bàn giao ca +{" "}
              <strong>
                {ketQuaDonXong.deletedAudit.toLocaleString("vi-VN")}
              </strong>{" "}
              dòng Kiểm toán • Kho máu sống hiện chỉ còn{" "}
              <strong className="text-emerald-800">
                {ketQuaDonXong.remaining.toLocaleString("vi-VN")} dòng
              </strong>
              {ketQuaDonXong.archiveSheetName && (
                <>
                  {" "}
                  • File lưu vĩnh viễn:{" "}
                  <span className="font-mono">
                    {ketQuaDonXong.archiveSheetName}
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* BƯỚC 1: CHỌN MỐC & KIỂM TRA TRƯỚC */}
        <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black uppercase text-slate-900">
              Bước 1 — Chọn mốc ngày &amp; Kiểm tra trước số liệu (Chưa xóa gì
              cả)
            </div>
            {previewKhopMoc && (
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 text-[11px] font-black">
                ✓ Đã kiểm tra xong
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                capNhatMocNgayDon(mocGoiY6Thang);
              }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition ${
                pruneBeforeDate === mocGoiY6Thang
                  ? "bg-sky-600 text-white border-sky-600"
                  : "bg-white hover:bg-sky-50 text-sky-900 border-sky-200"
              }`}
            >
              Giữ lại 6 tháng gần nhất (Khuyên dùng)
            </button>
            <button
              type="button"
              onClick={() => {
                capNhatMocNgayDon(mocGoiY3Thang);
              }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition ${
                pruneBeforeDate === mocGoiY3Thang
                  ? "bg-sky-600 text-white border-sky-600"
                  : "bg-white hover:bg-sky-50 text-sky-900 border-sky-200"
              }`}
            >
              Giữ lại 3 tháng gần nhất
            </button>
            <button
              type="button"
              onClick={() => {
                capNhatMocNgayDon(mocAnToan45Ngay);
              }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition ${
                pruneBeforeDate === mocAnToan45Ngay
                  ? "bg-sky-600 text-white border-sky-600"
                  : "bg-white hover:bg-sky-50 text-sky-900 border-sky-200"
              }`}
            >
              Mốc an toàn tối đa (≤ {dinhDangNgayVN(mocAnToan45Ngay)})
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-4">
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Dọn các dòng đã chốt trước ngày *
              </label>
              <input
                type="date"
                value={pruneBeforeDate}
                onChange={(e) => {
                  capNhatMocNgayDon(e.target.value);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-black"
              />
            </div>

            <div className="md:col-span-5 flex flex-col gap-1.5">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catGonCaBanGiao}
                  onChange={(e) => {
                    setCatGonCaBanGiao(e.target.checked);
                    setDaCamKetBuoc3(false);
                  }}
                  className="w-4 h-4 accent-sky-600"
                />
                <span>Dọn kèm sổ BAN_GIAO_CA đã chốt cũ</span>
              </label>

              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catGonCaAudit}
                  onChange={(e) => {
                    setCatGonCaAudit(e.target.checked);
                    setDaCamKetBuoc3(false);
                  }}
                  className="w-4 h-4 accent-sky-600"
                />
                <span>Dọn kèm nhật ký AUDIT_LOGS cũ</span>
              </label>
            </div>

            <div className="md:col-span-3">
              <button
                type="button"
                disabled={dangKiemTraTruocDon || !pruneBeforeDate}
                onClick={() => {
                  void handleKiemTraTruocKhiDon();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Search className="w-4 h-4" />
                <span>
                  {dangKiemTraTruocDon
                    ? "Đang quét thử..."
                    : "Kiểm Tra Số Liệu"}
                </span>
              </button>
            </div>
          </div>

          {previewKhopMoc && previewPrune && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300 text-xs space-y-1">
                  <div className="font-black uppercase text-emerald-900">
                    🟢 Giữ nguyên trên Sheet sống
                  </div>
                  <div className="text-base font-black text-emerald-950">
                    {previewPrune.willKeepKhoMau.toLocaleString("vi-VN")} dòng
                    Kho máu
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-800">
                    Bao gồm 100%{" "}
                    <strong>{previewPrune.activeProtected} túi</strong> Tồn Kho
                    / Đang Cho Mượn &amp; mọi giao dịch từ{" "}
                    {dinhDangNgayVN(previewPrune.beforeDate)} đến nay.
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-1">
                  <div className="font-black uppercase text-amber-950">
                    🟠 Sẽ lưu Drive vĩnh viễn &amp; dọn gọn
                  </div>
                  <div className="text-base font-black text-amber-950">
                    {tongDongSeDon.toLocaleString("vi-VN")} dòng tổng cộng
                  </div>
                  <div className="text-[11px] font-semibold text-amber-900">
                    Kho máu đã chốt:{" "}
                    <strong>
                      {previewPrune.willDeleteKhoMau.toLocaleString("vi-VN")}
                    </strong>{" "}
                    • Bàn giao:{" "}
                    <strong>{soBanGiaoSeDon.toLocaleString("vi-VN")}</strong> •
                    Kiểm toán:{" "}
                    <strong>{soAuditSeDon.toLocaleString("vi-VN")}</strong>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-white border border-slate-200 text-xs space-y-1">
                  <div className="font-black uppercase text-slate-700">
                    🛡️ Kiểm tra điều kiện an toàn
                  </div>
                  <div className="text-[11px] font-bold space-y-0.5">
                    <div
                      className={
                        previewPrune.hasSnapshotFolder
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }
                    >
                      {previewPrune.hasSnapshotFolder
                        ? "✓ Đã có thư mục Drive Lưu Trữ Vĩnh Viễn"
                        : "✗ Chưa cài ID Thư Mục Drive ở Tab 3"}
                    </div>
                    <div
                      className={
                        previewPrune.isTooRecent
                          ? "text-rose-700"
                          : "text-emerald-700"
                      }
                    >
                      {previewPrune.isTooRecent
                        ? `⚠ Mốc < 45 ngày (an toàn ≤ ${dinhDangNgayVN(
                            previewPrune.safeCutoffDate
                          )})`
                        : "✓ Mốc ngày đạt chuẩn an toàn ≥ 45 ngày"}
                    </div>
                  </div>
                </div>
              </div>

              {!previewPrune.hasSnapshotFolder && (
                <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                  <span>
                    ❌ Chưa cấu hình ID Thư Mục Drive ở Tab 3 — Hệ thống khóa
                    Bước 3 để đảm bảo không bao giờ xóa dữ liệu khi chưa có bản
                    Lưu Trữ Vĩnh Viễn trên Drive!
                  </span>
                  <button
                    type="button"
                    onClick={onMoCaiDatDrive}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-black uppercase"
                  >
                    Cài ID Drive Ngay ➔
                  </button>
                </div>
              )}

              {previewPrune.unlockedMonthsAffected.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-100/80 border border-amber-400 text-amber-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                  <span>
                    ⚠️ Các tháng sắp dọn chưa bấm &quot;Chốt Khóa Sổ Tháng&quot;
                    tại Tab 6:{" "}
                    <strong>
                      {previewPrune.unlockedMonthsAffected
                        .map(dinhDangThangVN)
                        .join(", ")}
                    </strong>
                    . Khuyên nên vào Tab 6 khóa sổ trước để giữ nguyên số liệu
                    báo cáo tháng!
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      chuyenTab("BAO_CAO_A4");
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-amber-500 text-amber-950 text-[11px] font-black shrink-0"
                  >
                    Mở Tab 6 Khóa Sổ ➔
                  </button>
                </div>
              )}

              {previewPrune.recommendSplitAudit && catGonCaAudit && (
                <div className="p-3 rounded-2xl bg-sky-50 border border-sky-300 text-sky-950 text-xs font-bold">
                  💡 <strong>Gợi ý tăng tốc chống hết giờ 55 giây:</strong> Nhật
                  ký kiểm toán <code>AUDIT_LOGS</code> đang có{" "}
                  <strong>
                    {previewPrune.totalAudit.toLocaleString("vi-VN")} dòng
                  </strong>
                  . Nên bỏ tích &quot;Dọn kèm AUDIT_LOGS&quot; để dọn xong{" "}
                  <code>KHO_MAU</code> trước, sau đó chạy thêm 1 lượt riêng cho{" "}
                  <code>AUDIT_LOGS</code>.
                </div>
              )}

              {previewPrune.isTooRecent && (
                <label className="flex items-center gap-2 p-3 rounded-2xl bg-rose-100 border-2 border-rose-400 text-rose-950 text-xs font-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={boQuaKhoa45Ngay}
                    onChange={(e) => {
                      setBoQuaKhoa45Ngay(e.target.checked);
                    }}
                    className="w-4 h-4 accent-rose-600 shrink-0"
                  />
                  <span>
                    ⚠️ Mốc ngày {dinhDangNgayVN(pruneBeforeDate)} cách hôm nay
                    chưa đủ 45 ngày. Tích xác nhận bỏ qua khóa an toàn 45 ngày
                    nếu thực sự cần dọn sớm.
                  </span>
                </label>
              )}
            </div>
          )}
        </div>

        {/* BƯỚC 2: LƯU DỰ PHÒNG BẮT BUỘC ĐÚNG MỐC */}
        <div
          className={`p-4 rounded-2xl border space-y-3 transition ${
            previewKhopMoc
              ? "bg-sky-50/60 border-sky-300"
              : "bg-slate-50/50 border-slate-200 opacity-65"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black uppercase text-slate-900">
              Bước 2 — Lưu bản dự phòng bắt buộc trên máy (Khớp đúng mốc trước
              ngày {dinhDangNgayVN(pruneBeforeDate)})
            </div>
            {backupBuoc2KhopMoc && (
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black">
                ✅ Đã lưu bản trên máy
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs font-semibold text-slate-600 space-y-0.5">
              <div>
                • <strong>Lớp 1 (Máy tính khoa):</strong> Tải file{" "}
                <code>.json</code> chứa dữ liệu đến ngày{" "}
                <strong>{dinhDangNgayVN(pruneBeforeDate)}</strong> (nếu đổi mốc
                ngày ở Bước 1, hệ thống sẽ yêu cầu tải lại đúng mốc mới).
              </div>
              <div>
                • <strong>Lớp 2 (Google Drive tự động):</strong> Khi bấm Bước 3,
                máy chủ sẽ tự tạo thêm 1 file Google Sheets đủ 8 tab{" "}
                <code>LuuTruVinhVien_ORIO_TruocDon_...</code> (lưu vĩnh viễn,
                không bị xóa sau 30 ngày).
              </div>
            </div>

            <button
              type="button"
              disabled={
                !previewKhopMoc || tongDongSeDon === 0 || dangTaiBackupBuoc2
              }
              onClick={() => {
                void handleTaiBackupBuoc2();
              }}
              className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shrink-0 shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>
                {dangTaiBackupBuoc2
                  ? "Đang tải file dự phòng..."
                  : backupBuoc2KhopMoc
                  ? "↻ Tải Lại File Dự Phòng"
                  : `Tải Dự Phòng Trước ${dinhDangNgayVN(pruneBeforeDate)}`}
              </span>
            </button>
          </div>

          {backupBuoc2KhopMoc && backupBuoc2 && (
            <div className="p-2.5 rounded-xl bg-white border border-emerald-300 text-[11px] font-bold text-emerald-900 space-y-1">
              <div>
                ✅ Đã lưu:{" "}
                <strong className="font-mono">{backupBuoc2.fileName}</strong> (
                {backupBuoc2.totalRecords.toLocaleString("vi-VN")} túi máu).
              </div>
              {backupBuoc2.truncatedWarning && (
                <div className="text-amber-800">
                  {backupBuoc2.truncatedWarning}
                </div>
              )}
            </div>
          )}
        </div>

        {/* BƯỚC 3: XÁC NHẬN & DỌN NHẸ SHEET */}
        <div
          className={`p-4 rounded-2xl border-2 space-y-3 transition ${
            previewKhopMoc && backupBuoc2KhopMoc
              ? "bg-rose-50/70 border-rose-300"
              : "bg-slate-50/50 border-slate-200 opacity-60"
          }`}
        >
          <div className="text-xs font-black uppercase text-rose-950">
            Bước 3 — Chụp bản Lưu Trữ Vĩnh Viễn 8 tab lên Drive &amp; Dọn nhẹ
            Sheet
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-rose-200 text-xs font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              disabled={
                !previewKhopMoc ||
                !backupBuoc2KhopMoc ||
                !coThuMucDriveHopLe ||
                tongDongSeDon === 0 ||
                biChanDoNgayQuaGan
              }
              checked={daCamKetBuoc3}
              onChange={(e) => {
                setDaCamKetBuoc3(e.target.checked);
              }}
              className="w-4 h-4 mt-0.5 accent-rose-600 shrink-0"
            />
            <span>
              Tôi đã xem bảng số liệu ở Bước 1, đã tải bản dự phòng ở Bước 2 và
              đồng ý để hệ thống tự chụp bản Lưu Trữ Vĩnh Viễn 8 tab lên Google
              Drive rồi dọn gọn{" "}
              <strong>{tongDongSeDon.toLocaleString("vi-VN")} dòng</strong> đã
              chốt trước ngày {dinhDangNgayVN(pruneBeforeDate)}.
            </span>
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-[11px] font-semibold text-slate-600">
              {!previewKhopMoc
                ? "Hãy hoàn thành Bước 1 (Kiểm tra số liệu) trước."
                : tongDongSeDon === 0
                ? "Không có dòng đã chốt nào trước mốc ngày đã chọn cần dọn."
                : !backupBuoc2KhopMoc
                ? "Hãy bấm nút tải file dự phòng ở Bước 2 để mở khóa Bước 3."
                : !coThuMucDriveHopLe
                ? "Chưa cấu hình ID Thư Mục Drive ở Tab 3."
                : biChanDoNgayQuaGan
                ? "Mốc ngày < 45 ngày — cần chọn ngày xa hơn hoặc tích bỏ qua khóa 45 ngày."
                : !daCamKetBuoc3
                ? "Tích ô xác nhận phía trên để mở sáng nút Dọn Nhẹ Sheet."
                : "🟢 Đã đủ 100% điều kiện an toàn — Sẵn sàng thực hiện!"}
            </div>

            <button
              type="button"
              disabled={!duDieuKienChayBuoc3}
              onClick={() => {
                void handleThucThiDonNheBuoc3();
              }}
              className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {dangDonSheet
                  ? "Đang chụp Drive & dọn nhẹ..."
                  : "Bắt Đầu Dọn Nhẹ Google Sheet"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TrungTamSaoLuuDuLieu;
