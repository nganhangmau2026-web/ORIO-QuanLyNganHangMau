/**
 * ============================================================================
 *  TRA CỨU NHANH VÒNG ĐỜI TÚI MÁU TOÀN CỤC (FLOATING BUTTON + PHÍM TẮT F2) — V4.2.7
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.2.7 (Đồng bộ Phương án 1 hậu tố -HT/-PL/-KIT/-KHC):
 *    1. Gõ 3–4 số cuối (VD: 4157) hoặc mã gốc tự hiện gợi ý nhanh tất cả chế
 *       phẩm khớp (KHC + HTTĐL + KTCPOOL/KTCKIT) — không cần nhớ/gõ hậu tố
 *    2. Quét QR 8 trường ưu tiên khớp MaVachQuet & hậu tố chế phẩm (đối xứng
 *       100% với findKhoMauRowSmart_ bên 05_Handover_PDF_Report.gs V4.2.7)
 *    3. Hiển thị thanh chuyển 1 chạm giữa các chế phẩm cùng mã hiến (gộp cả
 *       RAM lẫn siblingBags từ toàn Google Sheet)
 *  - Bảo toàn: V4.2.6 Timeline 3 chặng & nhảy chéo Túi gốc ↔ Túi bù, React.lazy
 *    cho MayQuetMaVach, chặn F2 khi mustChange & khóa nút ghi ở Read-Only
 * ============================================================================
 */

import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Droplets,
  Eye,
  Layers,
  Link2,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  ScanBarcode,
  Search,
  X,
} from "lucide-react";
import {
  layStylePastelChePham,
  layStylePastelTrangThai,
} from "../cauHinh/HangSoHeThong";
import type { TuiMau } from "../cauHinh/KieuDuLieu";
import {
  moKhoaAmThanhYKhoa,
  phatAmThanhYKhoa,
} from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import { chuanHoaChuoiVN, dinhDangNgayVN } from "../dichVu/KetNoiApi";
import {
  bocTachMaVachTuiMau,
  chuanHoaLoaiChePham,
  kiemTraHanSuDung,
} from "../dichVu/NghiepVuAnToanMau";
import {
  chuyenEmailSangTenNV,
  lamSachGhiChuHienThi,
  phanLoaiNguonNhapTui,
  phanLoaiXuatKhoTui,
} from "../dichVu/TinhToanBaoCao";

const MayQuetMaVach = lazy(() => import("./MayQuetMaVach"));

function taoHauToChePham(loaiChePham: string): string {
  const cp = chuanHoaLoaiChePham(loaiChePham).toUpperCase();
  if (cp === "HTTĐL" || cp === "HTTDL") return "-HT";
  if (cp === "KTCPOOL") return "-PL";
  if (cp === "KTCKIT") return "-KIT";
  if (cp === "KHC") return "-KHC";
  const slug = cp.replace(/[^A-Z0-9]/g, "").slice(0, 4);
  return `-${slug || "CP"}`;
}

function boHauToChePham(maTui: string): string {
  return (maTui || "")
    .trim()
    .toUpperCase()
    .replace(/-(HT|PL|KIT|KHC)$/, "");
}

export function TraCuuNhanhTuiMau() {
  const {
    auth,
    khoMau,
    usersPublic,
    isSandboxMode,
    isReadOnlyKhacChuPhien,
    goiApiCoToken,
    dayDuLieuSangInTem,
    chuyenSangCapPhatTui,
    chuyenSangGiaoNhanPdfTui,
    thongBao,
  } = useBoNhoUngDung();

  const [dangMo, setDangMo] = useState<boolean>(false);
  const [chuoiTim, setChuoiTim] = useState<string>("");
  const [moCamera, setMoCamera] = useState<boolean>(false);
  const [dangTimCloud, setDangTimCloud] = useState<boolean>(false);
  const [tuiTimThayRaw, setTuiTimThayRaw] = useState<TuiMau | null>(null);
  const [siblingBagsCloud, setSiblingBagsCloud] = useState<TuiMau[]>([]);
  const [maTruocDo, setMaTruocDo] = useState<string>("");
  const [khongTimThayMsg, setKhongTimThayMsg] = useState<string>("");

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Luôn đồng bộ trạng thái túi đang mở với khoMau mới nhất trên RAM
  const tuiTimThay = useMemo<TuiMau | null>(() => {
    if (!tuiTimThayRaw) return null;
    const keyUpper = tuiTimThayRaw.maTuiMau.trim().toUpperCase();
    return (
      khoMau.find((t) => t.maTuiMau.trim().toUpperCase() === keyUpper) ||
      tuiTimThayRaw
    );
  }, [tuiTimThayRaw, khoMau]);

  const dongModalSach = useCallback(() => {
    setDangMo(false);
    setMoCamera(false);
    setChuoiTim("");
    setTuiTimThayRaw(null);
    setSiblingBagsCloud([]);
    setMaTruocDo("");
    setKhongTimThayMsg("");
  }, []);

  // Phím tắt F2 toàn cục (chặn khi mustChange) và Esc (đóng & dọn sạch)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "F2") {
        if (auth?.mustChange) return;
        e.preventDefault();
        moKhoaAmThanhYKhoa();
        setDangMo(true);
        setKhongTimThayMsg("");
        window.setTimeout(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        }, 60);
      } else if (e.key === "Escape" && dangMo && !moCamera) {
        dongModalSach();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [auth?.mustChange, dangMo, moCamera, dongModalSach]);

  const phatAmTheoTrangThaiTui = useCallback((bag: TuiMau) => {
    const laTon = bag.trangThai === "Tồn Kho" || bag.trangThai === "Đổi Trả";
    const hsd = kiemTraHanSuDung(bag.hanSuDung);
    if (laTon && hsd.trangThai === "HET_HAN") {
      phatAmThanhYKhoa("NGUY_HIEM");
    } else if (laTon && hsd.trangThai === "SAP_HET_HAN") {
      phatAmThanhYKhoa("CANH_BAO");
    } else {
      phatAmThanhYKhoa("THANH_CONG");
    }
  }, []);

  // Gợi ý nhanh trên RAM khi gõ >= 3 ký tự (VD: gõ 4 số cuối "4157" hiện đủ cả KHC & HTTĐL)
  const goiYNhanhTrenRam = useMemo<TuiMau[]>(() => {
    const q = chuoiTim.trim().toUpperCase();
    if (q.length < 3 || q.includes("|")) return [];

    const matches = khoMau.filter(
      (t) =>
        t.maTuiMau.trim().toUpperCase().includes(q) ||
        t.maVachQuet.trim().toUpperCase().includes(q)
    );
    if (matches.length === 0) return [];
    if (
      matches.length === 1 &&
      tuiTimThay &&
      matches[0].maTuiMau.trim().toUpperCase() ===
        tuiTimThay.maTuiMau.trim().toUpperCase()
    ) {
      return [];
    }

    return [...matches]
      .sort((a, b) => {
        const aTon =
          a.trangThai === "Tồn Kho" || a.trangThai === "Đổi Trả" ? 0 : 1;
        const bTon =
          b.trangThai === "Tồn Kho" || b.trangThai === "Đổi Trả" ? 0 : 1;
        if (aTon !== bTon) return aTon - bTon;
        return (b.thoiGianNhap || "").localeCompare(a.thoiGianNhap || "");
      })
      .slice(0, 6);
  }, [chuoiTim, khoMau, tuiTimThay]);

  // Tập các chế phẩm khác có cùng mã hiến gốc (VD: CD26-064157 KHC <-> CD26-064157-HT HTTĐL)
  const danhSachCungMaHien = useMemo<TuiMau[]>(() => {
    if (!tuiTimThay) return [];
    const curUpper = tuiTimThay.maTuiMau.trim().toUpperCase();
    const baseCode = boHauToChePham(curUpper);
    if (!baseCode) return [];

    const map = new Map<string, TuiMau>();
    for (const b of siblingBagsCloud) {
      const u = b.maTuiMau.trim().toUpperCase();
      if (u && u !== curUpper && boHauToChePham(u) === baseCode) {
        map.set(u, b);
      }
    }
    for (const b of khoMau) {
      const u = b.maTuiMau.trim().toUpperCase();
      if (u && u !== curUpper && boHauToChePham(u) === baseCode) {
        map.set(u, b);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.maTuiMau.localeCompare(b.maTuiMau)
    );
  }, [tuiTimThay, siblingBagsCloud, khoMau]);

  const thucHienTraCuu = useCallback(
    async (
      rawInput: string,
      tuyChon?: { epTimSheet?: boolean; luuMaTruoc?: string }
    ): Promise<void> => {
      const clean = rawInput.trim();
      if (!clean) return;
      const isFullQr = clean.includes("|");
      const parsed = bocTachMaVachTuiMau(clean);
      const keyUpper = (parsed.maTuiMau || clean).trim().toUpperCase();
      const baseCode = boHauToChePham(keyUpper);
      const cpUpper = isFullQr
        ? chuanHoaLoaiChePham(parsed.loaiChePham).toUpperCase()
        : "";
      const suffixedCandidate =
        isFullQr && cpUpper ? `${baseCode}${taoHauToChePham(cpUpper)}` : "";

      setChuoiTim(keyUpper);
      setKhongTimThayMsg("");

      if (tuyChon?.luuMaTruoc !== undefined) {
        setMaTruocDo(tuyChon.luuMaTruoc);
      }

      // 1. Tìm tức thì trên RAM cục bộ trước (0ms) trừ khi bấm ép làm mới từ Sheet
      if (!tuyChon?.epTimSheet) {
        let localMatch: TuiMau | undefined;

        if (isFullQr) {
          const cleanUpper = clean.toUpperCase();
          localMatch =
            khoMau.find(
              (t) => t.maVachQuet.trim().toUpperCase() === cleanUpper
            ) ||
            (suffixedCandidate
              ? khoMau.find(
                  (t) => t.maTuiMau.trim().toUpperCase() === suffixedCandidate
                )
              : undefined) ||
            khoMau.find(
              (t) =>
                t.maTuiMau.trim().toUpperCase() === keyUpper &&
                (!cpUpper ||
                  chuanHoaLoaiChePham(t.loaiChePham).toUpperCase() === cpUpper)
            ) ||
            khoMau.find((t) => t.maTuiMau.trim().toUpperCase() === keyUpper);
        } else {
          localMatch = khoMau.find(
            (t) => t.maTuiMau.trim().toUpperCase() === keyUpper
          );
          if (!localMatch) {
            const cungMaHien = khoMau.filter(
              (t) => boHauToChePham(t.maTuiMau) === baseCode
            );
            if (cungMaHien.length > 0) {
              localMatch =
                cungMaHien.find(
                  (t) => t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả"
                ) || cungMaHien[0];
            } else if (!keyUpper.includes("-") && keyUpper.length >= 3) {
              // Cho phép gõ 4 số cuối (VD: "4157") rồi nhấn Enter
              const subMatches = khoMau.filter((t) =>
                t.maTuiMau.trim().toUpperCase().includes(keyUpper)
              );
              if (subMatches.length > 0) {
                localMatch =
                  subMatches.find(
                    (t) =>
                      t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả"
                  ) || subMatches[0];
              }
            }
          }
        }

        if (localMatch) {
          setTuiTimThayRaw(localMatch);
          setChuoiTim(localMatch.maTuiMau.trim().toUpperCase());
          phatAmTheoTrangThaiTui(localMatch);
          return;
        }
      }

      // 2. Truy vấn trực tiếp toàn Google Sheet KHO_MAU (không giới hạn 190 ngày)
      if (isSandboxMode) {
        setTuiTimThayRaw(null);
        setSiblingBagsCloud([]);
        setKhongTimThayMsg(
          `Không tìm thấy túi [${keyUpper}] trong file JSON Sandbox hiện tại.`
        );
        phatAmThanhYKhoa("CANH_BAO");
        return;
      }

      setDangTimCloud(true);
      const res = await goiApiCoToken("timTuiMau", {
        query: isFullQr ? clean : keyUpper,
      });
      setDangTimCloud(false);

      if (res.ok && res.body.bag) {
        const bag = res.body.bag as TuiMau;
        const siblings = Array.isArray(res.body.siblingBags)
          ? (res.body.siblingBags as TuiMau[])
          : [];
        setTuiTimThayRaw(bag);
        setSiblingBagsCloud(siblings);
        setChuoiTim(bag.maTuiMau.trim().toUpperCase());
        phatAmTheoTrangThaiTui(bag);
      } else {
        setTuiTimThayRaw(null);
        setSiblingBagsCloud([]);
        setKhongTimThayMsg(
          String(
            res.body.message ||
              `Không tồn tại mã túi [${keyUpper}] trong hệ thống!`
          )
        );
        phatAmThanhYKhoa("CANH_BAO");
      }
    },
    [khoMau, isSandboxMode, goiApiCoToken, phatAmTheoTrangThaiTui]
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    moKhoaAmThanhYKhoa();
    void thucHienTraCuu(chuoiTim, { luuMaTruoc: "" });
  };

  // Phân tích nguồn gốc nhập (NHAP_MOI / TRA_BU_MUON / TRA_BU_DOI) & bản chất xuất (Phát / Cho mượn / Đổi trả / Đã nhận bù)
  const phanTichVongDoi = useMemo(() => {
    if (!tuiTimThay) return null;
    const maHienTaiUpper = tuiTimThay.maTuiMau.trim().toUpperCase();
    const nguonNhap = phanLoaiNguonNhapTui(tuiTimThay);
    const xuatKho = phanLoaiXuatKhoTui(tuiTimThay);

    // Fallback đối chiếu chéo RAM cho dữ liệu lịch sử trước V4.2.6 nếu thiếu mã liên kết ở 1 đầu
    let maTuiGocLienKet = nguonNhap.maTuiGoc;
    let loaiNhapHienThi = nguonNhap.loai;
    if (!maTuiGocLienKet) {
      const gocOnRam = khoMau.find((b) => {
        const x = phanLoaiXuatKhoTui(b);
        return x.maTuiBu === maHienTaiUpper;
      });
      if (gocOnRam) {
        maTuiGocLienKet = gocOnRam.maTuiMau.trim().toUpperCase();
        const xGoc = phanLoaiXuatKhoTui(gocOnRam);
        loaiNhapHienThi =
          xGoc.loai === "XUAT_DOI_TRA" ? "TRA_BU_DOI" : "TRA_BU_MUON";
      }
    }

    let maTuiBuLienKet = xuatKho.maTuiBu;
    if (tuiTimThay.trangThai === "Đã Nhận Bù" && !maTuiBuLienKet) {
      const buOnRam = khoMau.find((b) => {
        const n = phanLoaiNguonNhapTui(b);
        return n.maTuiGoc === maHienTaiUpper;
      });
      if (buOnRam) {
        maTuiBuLienKet = buOnRam.maTuiMau.trim().toUpperCase();
      }
    }

    const ghiChuSach = lamSachGhiChuHienThi(tuiTimThay.ghiChu);

    return {
      loaiNhap: loaiNhapHienThi,
      maTuiGocLienKet,
      xuatKho,
      maTuiBuLienKet,
      ghiChuSach,
    };
  }, [tuiTimThay, khoMau]);

  const handleInTemNhanh = (tui: TuiMau): void => {
    if (isReadOnlyKhacChuPhien) return;
    dayDuLieuSangInTem({
      hoTenBN: chuanHoaChuoiVN(tui.hoTenMaBN || "").toUpperCase(),
      namSinhBN: tui.namSinhBN || "",
      khoa: chuanHoaChuoiVN(tui.donViNhan || ""),
      nhomMauBN: tui.nhomMauBN || "",
      maTuiMau: tui.maTuiMau,
      loaiChePham: chuanHoaLoaiChePham(tui.loaiChePham),
      theTich: tui.theTich,
      nhomMauTui: tui.nhomMau,
      ngayDieuChe: dinhDangNgayVN(tui.ngayDieuChe),
      hanSuDung: dinhDangNgayVN(tui.hanSuDung),
      nguoiThucHien: chuanHoaChuoiVN(auth?.user.name || "").toUpperCase(),
    });
    dongModalSach();
  };

  const handleCapPhatNhanh = (tui: TuiMau): void => {
    if (isReadOnlyKhacChuPhien) return;
    const hsd = kiemTraHanSuDung(tui.hanSuDung);
    if (hsd.trangThai === "HET_HAN") {
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        `❌ Túi [${tui.maTuiMau}] ĐÃ HẾT HẠN — Không được phép cấp phát!`,
        "error"
      );
      return;
    }
    chuyenSangCapPhatTui(tui.maTuiMau);
    dongModalSach();
  };

  const handleXuatPdfNhanh = (tui: TuiMau): void => {
    if (isReadOnlyKhacChuPhien) return;
    const hsd = kiemTraHanSuDung(tui.hanSuDung);
    if (hsd.trangThai === "HET_HAN") {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        `⚠️ Lưu ý: Túi [${tui.maTuiMau}] ĐÃ HẾT HẠN — chỉ được chọn mục đích "Đổi trả chất lượng" (cấm Cho mượn)!`,
        "warning"
      );
    }
    chuyenSangGiaoNhanPdfTui(tui.maTuiMau);
    dongModalSach();
  };

  const hsdInfo = tuiTimThay ? kiemTraHanSuDung(tuiTimThay.hanSuDung) : null;
  const laTonTrongKho = Boolean(
    tuiTimThay &&
      (tuiTimThay.trangThai === "Tồn Kho" || tuiTimThay.trangThai === "Đổi Trả")
  );
  const coTheXuatBienBan = Boolean(
    tuiTimThay && (laTonTrongKho || tuiTimThay.trangThai === "Hết Hạn")
  );
  const dangChoNhanBu = Boolean(
    tuiTimThay &&
      (tuiTimThay.trangThai === "Đang Cho Mượn" ||
        tuiTimThay.trangThai === "Đã Xuất Đổi")
  );

  return (
    <>
      <button
        type="button"
        onClick={() => {
          moKhoaAmThanhYKhoa();
          setDangMo(true);
          setKhongTimThayMsg("");
          window.setTimeout(() => {
            inputRef.current?.focus();
          }, 80);
        }}
        title="Tra cứu nhanh vòng đời túi máu (Phím tắt F2)"
        className="no-print fixed bottom-20 right-3.5 lg:bottom-6 lg:right-6 z-40 px-4 py-3 rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-600 hover:opacity-95 text-white shadow-[0_10px_28px_rgba(79,70,229,0.4)] border-2 border-white/80 flex items-center gap-2 transition active:scale-95"
      >
        <ScanBarcode className="w-5 h-5 shrink-0" />
        <span className="text-xs font-black uppercase tracking-wide hidden sm:inline">
          Tra Cứu Túi (F2)
        </span>
      </button>

      {dangMo && (
        <div className="no-print fixed inset-0 z-[64] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-[28px] max-w-xl w-full p-5 sm:p-6 border-2 border-indigo-200 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <ScanBarcode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black uppercase text-slate-900">
                    Tra Cứu Vòng Đời Túi Máu (F2)
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {isReadOnlyKhacChuPhien
                      ? "Đang ở chế độ Chỉ xem (Read-Only) — Tra cứu đủ cả lịch sử Mượn / Đổi trả / Trả bù"
                      : "Gõ 4 số cuối hoặc quét QR • Hiện đủ mọi chế phẩm cùng mã hiến (không cần gõ hậu tố)"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={dongModalSach}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isReadOnlyKhacChuPhien && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Chế độ Chỉ xem (Read-Only): Bạn có thể tra cứu vòng đời túi
                  máu nhưng các nút thao tác cấp phát / xuất PDF đang khóa.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={(el) => {
                    inputRef.current = el;
                  }}
                  type="text"
                  value={chuoiTim}
                  onChange={(e) => {
                    setChuoiTim(e.target.value);
                  }}
                  placeholder="Quét QR / gõ 4 số cuối (VD: 4157) hoặc mã túi..."
                  className="w-full pl-10 pr-3 py-3 rounded-2xl border-2 border-indigo-200 focus:border-indigo-500 bg-indigo-50/30 focus:bg-white text-sm font-black uppercase focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  moKhoaAmThanhYKhoa();
                  setMoCamera(true);
                }}
                className="px-3.5 rounded-2xl bg-indigo-100 hover:bg-indigo-200 text-indigo-900 border border-indigo-300"
                title="Quét bằng Camera"
              >
                <Camera className="w-5 h-5" />
              </button>
              <button
                type="submit"
                disabled={dangTimCloud}
                className="px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase"
              >
                {dangTimCloud ? "..." : "Tìm"}
              </button>
            </form>

            {/* GỢI Ý NHANH TRÊN RAM KHI GÕ 3–4 SỐ CUỐI (HIỆN RÕ CẢ KHC & HTTĐL KHÔNG CẦN GÕ HẬU TỐ) */}
            {goiYNhanhTrenRam.length > 0 && (
              <div className="p-2.5 rounded-2xl bg-sky-50/80 border border-sky-200 space-y-1.5">
                <div className="text-[10px] font-black uppercase text-sky-900 px-1">
                  Kết quả khớp nhanh ({goiYNhanhTrenRam.length} túi) — Bấm chọn
                  chế phẩm cần xem:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {goiYNhanhTrenRam.map((g) => {
                    const dangXem =
                      tuiTimThay?.maTuiMau.trim().toUpperCase() ===
                      g.maTuiMau.trim().toUpperCase();
                    return (
                      <button
                        key={g.maTuiMau}
                        type="button"
                        onClick={() => {
                          moKhoaAmThanhYKhoa();
                          setTuiTimThayRaw(g);
                          setChuoiTim(g.maTuiMau.trim().toUpperCase());
                          setKhongTimThayMsg("");
                          phatAmTheoTrangThaiTui(g);
                        }}
                        className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                          dangXem
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                            : "bg-white hover:bg-indigo-50 text-slate-900 border-sky-200"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-black truncate">
                            {g.maTuiMau}
                          </div>
                          <div
                            className={`text-[10px] font-bold truncate ${
                              dangXem ? "text-indigo-100" : "text-slate-500"
                            }`}
                          >
                            {chuanHoaLoaiChePham(g.loaiChePham)} •{" "}
                            {g.trangThai}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${
                            dangXem
                              ? "bg-white/25 text-white"
                              : "bg-rose-100 text-rose-900"
                          }`}
                        >
                          {g.nhomMau}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {maTruocDo && (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const prevCode = maTruocDo;
                    void thucHienTraCuu(prevCode, { luuMaTruoc: "" });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-900 text-xs font-black flex items-center gap-1.5 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại túi [{maTruocDo}]</span>
                </button>
              </div>
            )}

            {khongTimThayMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{khongTimThayMsg}</span>
              </div>
            )}

            {tuiTimThay && phanTichVongDoi && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-50 via-indigo-50/60 to-rose-50 border-2 border-indigo-200 flex items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-black font-mono text-slate-900">
                        {tuiTimThay.maTuiMau}
                      </span>
                      {!isSandboxMode && (
                        <button
                          type="button"
                          disabled={dangTimCloud}
                          onClick={() => {
                            void thucHienTraCuu(tuiTimThay.maTuiMau, {
                              epTimSheet: true,
                            });
                          }}
                          className="p-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
                          title="Đọc trực tiếp bản ghi mới nhất & tất cả chế phẩm cùng mã hiến từ Google Sheet"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              dangTimCloud ? "animate-spin" : ""
                            }`}
                          />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black ${layStylePastelChePham(
                          tuiTimThay.loaiChePham
                        )}`}
                      >
                        {chuanHoaLoaiChePham(tuiTimThay.loaiChePham)}
                        {tuiTimThay.theTich ? ` • ${tuiTimThay.theTich}mL` : ""}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black ${layStylePastelTrangThai(
                          tuiTimThay.trangThai
                        )}`}
                      >
                        {tuiTimThay.trangThai}
                      </span>
                      {phanTichVongDoi.loaiNhap === "TRA_BU_MUON" && (
                        <span className="px-2 py-0.5 rounded-lg bg-violet-600 text-white text-[10px] font-black">
                          Trả bù Cho mượn
                        </span>
                      )}
                      {phanTichVongDoi.loaiNhap === "TRA_BU_DOI" && (
                        <span className="px-2 py-0.5 rounded-lg bg-fuchsia-600 text-white text-[10px] font-black">
                          Trả bù Đổi trả
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="px-4 py-2 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white text-2xl font-black shadow-md shrink-0">
                    {tuiTimThay.nhomMau}
                  </div>
                </div>

                {/* THANH CHUYỂN 1 CHẠM GIỮA CÁC CHẾ PHẨM CÙNG MÃ HIẾN (VD: KHC <-> HTTĐL -HT) */}
                {danhSachCungMaHien.length > 0 && (
                  <div className="p-3 rounded-2xl bg-cyan-50/90 border-2 border-cyan-300 space-y-2 text-xs">
                    <div className="flex items-center gap-1.5 font-black text-cyan-950">
                      <Layers className="w-4 h-4 text-cyan-700 shrink-0" />
                      <span>
                        Chế phẩm khác tách từ cùng mã hiến{" "}
                        <span className="font-mono">
                          {boHauToChePham(tuiTimThay.maTuiMau)}
                        </span>
                        :
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {danhSachCungMaHien.map((sib) => (
                        <button
                          key={sib.maTuiMau}
                          type="button"
                          onClick={() => {
                            moKhoaAmThanhYKhoa();
                            setMaTruocDo(tuiTimThay.maTuiMau);
                            setTuiTimThayRaw(sib);
                            setChuoiTim(sib.maTuiMau.trim().toUpperCase());
                            phatAmTheoTrangThaiTui(sib);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-cyan-100 border border-cyan-300 text-cyan-950 text-[11px] font-black flex items-center gap-1.5 shadow-sm transition"
                        >
                          <span className="font-mono">{sib.maTuiMau}</span>
                          <span>•</span>
                          <span>{chuanHoaLoaiChePham(sib.loaiChePham)}</span>
                          <span className="px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-900 text-[10px]">
                            {sib.trangThai}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-cyan-700" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* THẺ LIÊN KẾT 2 CHIỀU: TÚI BÙ ↔ TÚI GỐC (NHẢY CHÉO 1 CHẠM) */}
                {phanTichVongDoi.maTuiGocLienKet && (
                  <div className="p-3 rounded-2xl bg-violet-50 border-2 border-violet-300 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-violet-950 font-bold min-w-0">
                      <Link2 className="w-4 h-4 text-violet-600 shrink-0" />
                      <span>
                        Túi này là{" "}
                        <strong>
                          {phanTichVongDoi.loaiNhap === "TRA_BU_DOI"
                            ? "máu trả bù Đổi trả"
                            : "máu trả bù Cho mượn"}
                        </strong>{" "}
                        cho túi gốc{" "}
                        <strong className="font-mono text-violet-900">
                          {phanTichVongDoi.maTuiGocLienKet}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={dangTimCloud}
                      onClick={() => {
                        void thucHienTraCuu(phanTichVongDoi.maTuiGocLienKet, {
                          luuMaTruoc: tuiTimThay.maTuiMau,
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0 shadow-sm"
                    >
                      <span>Xem túi gốc</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {phanTichVongDoi.maTuiBuLienKet && (
                  <div className="p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-950 font-bold min-w-0">
                      <Link2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Đã được đơn vị đối ứng trả bù bằng túi{" "}
                        <strong className="font-mono text-emerald-900">
                          {phanTichVongDoi.maTuiBuLienKet}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={dangTimCloud}
                      onClick={() => {
                        void thucHienTraCuu(phanTichVongDoi.maTuiBuLienKet, {
                          luuMaTruoc: tuiTimThay.maTuiMau,
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0 shadow-sm"
                    >
                      <span>Xem túi bù</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {hsdInfo &&
                  laTonTrongKho &&
                  hsdInfo.trangThai === "HET_HAN" && (
                    <div className="p-3 rounded-2xl bg-rose-600 text-white text-xs font-black flex items-center gap-2">
                      <AlertOctagon className="w-5 h-5 shrink-0" />
                      <span>
                        TÚI MÁU ĐÃ QUÁ HẠN SỬ DỤNG (
                        {dinhDangNgayVN(tuiTimThay.hanSuDung)}) — CẤM CẤP PHÁT
                        &amp; CẤM CHO MƯỢN!
                      </span>
                    </div>
                  )}

                <div className="pl-4 border-l-2 border-indigo-200 space-y-3 ml-2">
                  {/* CHẶNG 1: NHẬP KHO HOẶC NHẬN MÁU TRẢ BÙ */}
                  <div className="relative">
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow absolute -left-[23px] top-1 ${
                        phanTichVongDoi.loaiNhap === "NHAP_MOI"
                          ? "bg-emerald-500"
                          : "bg-violet-600"
                      }`}
                    />
                    <div
                      className={`p-3 rounded-2xl border text-xs space-y-0.5 ${
                        phanTichVongDoi.loaiNhap === "NHAP_MOI"
                          ? "bg-emerald-50/70 border-emerald-200"
                          : "bg-violet-50/80 border-violet-200"
                      }`}
                    >
                      <div
                        className={`font-black flex items-center gap-1.5 ${
                          phanTichVongDoi.loaiNhap === "NHAP_MOI"
                            ? "text-emerald-950"
                            : "text-violet-950"
                        }`}
                      >
                        <Package
                          className={`w-3.5 h-3.5 ${
                            phanTichVongDoi.loaiNhap === "NHAP_MOI"
                              ? "text-emerald-600"
                              : "text-violet-600"
                          }`}
                        />
                        {phanTichVongDoi.loaiNhap === "TRA_BU_MUON"
                          ? `1. Nhận Máu Trả Bù Cho Mượn (${
                              tuiTimThay.thoiGianNhap || "---"
                            })`
                          : phanTichVongDoi.loaiNhap === "TRA_BU_DOI"
                          ? `1. Nhận Máu Trả Bù Đổi Trả (${
                              tuiTimThay.thoiGianNhap || "---"
                            })`
                          : `1. Nhập Kho Mới (${
                              tuiTimThay.thoiGianNhap || "---"
                            })`}
                      </div>
                      <div className="text-slate-700 font-semibold orio-vn-name">
                        Nguồn:{" "}
                        <strong>
                          {chuanHoaChuoiVN(tuiTimThay.donViCungCap || "---")}
                        </strong>{" "}
                        • Người nhận/nhập:{" "}
                        <strong>
                          {chuyenEmailSangTenNV(
                            tuiTimThay.nguoiNhap,
                            usersPublic
                          )}
                        </strong>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        NĐC: {dinhDangNgayVN(tuiTimThay.ngayDieuChe)} • HSD:{" "}
                        <strong
                          className={
                            hsdInfo?.trangThai === "HET_HAN"
                              ? "text-rose-600"
                              : hsdInfo?.trangThai === "SAP_HET_HAN"
                              ? "text-amber-700"
                              : "text-emerald-800"
                          }
                        >
                          {dinhDangNgayVN(tuiTimThay.hanSuDung)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* CHẶNG 2: XUẤT KHO (TÁCH RÕ PHÁT ĐIỀU TRỊ / NHƯỢNG / CHO MƯỢN BM.04 / ĐỔI TRẢ BM.04) */}
                  {tuiTimThay.thoiGianXuat && (
                    <div className="relative">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow absolute -left-[23px] top-1 ${
                          phanTichVongDoi.xuatKho.loai === "XUAT_CHO_MUON"
                            ? "bg-indigo-600"
                            : phanTichVongDoi.xuatKho.loai === "XUAT_DOI_TRA"
                            ? "bg-orange-500"
                            : "bg-sky-500"
                        }`}
                      />
                      <div
                        className={`p-3 rounded-2xl border text-xs space-y-0.5 ${
                          phanTichVongDoi.xuatKho.loai === "XUAT_CHO_MUON"
                            ? "bg-indigo-50/80 border-indigo-200"
                            : phanTichVongDoi.xuatKho.loai === "XUAT_DOI_TRA"
                            ? "bg-orange-50/80 border-orange-200"
                            : "bg-sky-50/70 border-sky-200"
                        }`}
                      >
                        <div className="font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>
                            {phanTichVongDoi.xuatKho.loai === "XUAT_CHO_MUON"
                              ? `2. Xuất Cho Mượn — Biên Bản BM.04 (${tuiTimThay.thoiGianXuat})`
                              : phanTichVongDoi.xuatKho.loai === "XUAT_DOI_TRA"
                              ? `2. Xuất Đổi Trả — Biên Bản BM.04 (${tuiTimThay.thoiGianXuat})`
                              : phanTichVongDoi.xuatKho.loai ===
                                "NHUONG_NGOAI_VIEN"
                              ? `2. Nhượng / Cấp Ngoại Viện (${tuiTimThay.thoiGianXuat})`
                              : `2. Cấp Phát Nội Viện (${tuiTimThay.thoiGianXuat})`}
                          </span>
                        </div>
                        {tuiTimThay.hoTenMaBN && (
                          <div className="text-slate-800 font-bold orio-vn-name">
                            BN / Diện:{" "}
                            <strong>
                              {chuanHoaChuoiVN(tuiTimThay.hoTenMaBN)}
                            </strong>
                            {tuiTimThay.nhomMauBN
                              ? ` (Nhóm ${tuiTimThay.nhomMauBN})`
                              : ""}
                            {tuiTimThay.phanPhieu
                              ? ` • ${tuiTimThay.phanPhieu}`
                              : ""}
                          </div>
                        )}
                        <div className="text-slate-700 font-semibold orio-vn-name">
                          Đơn vị nhận:{" "}
                          <strong>
                            {chuanHoaChuoiVN(tuiTimThay.donViNhan || "---")}
                          </strong>{" "}
                          • Người giao/xuất:{" "}
                          <strong>
                            {chuyenEmailSangTenNV(
                              tuiTimThay.nguoiXuat,
                              usersPublic
                            )}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* CHẶNG 3: ĐÃ NHẬN BÙ / HOÀN TRẢ / GHI CHÚ */}
                  {(tuiTimThay.thoiGianHoanTra ||
                    phanTichVongDoi.ghiChuSach) && (
                    <div className="relative">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow absolute -left-[23px] top-1 ${
                          tuiTimThay.trangThai === "Đã Nhận Bù"
                            ? "bg-emerald-600"
                            : "bg-amber-500"
                        }`}
                      />
                      <div
                        className={`p-3 rounded-2xl border text-xs space-y-0.5 ${
                          tuiTimThay.trangThai === "Đã Nhận Bù"
                            ? "bg-emerald-50/80 border-emerald-300"
                            : "bg-amber-50/80 border-amber-200"
                        }`}
                      >
                        <div
                          className={`font-black flex items-center gap-1.5 ${
                            tuiTimThay.trangThai === "Đã Nhận Bù"
                              ? "text-emerald-950"
                              : "text-amber-950"
                          }`}
                        >
                          <RotateCcw
                            className={`w-3.5 h-3.5 ${
                              tuiTimThay.trangThai === "Đã Nhận Bù"
                                ? "text-emerald-600"
                                : "text-amber-600"
                            }`}
                          />
                          {tuiTimThay.trangThai === "Đã Nhận Bù"
                            ? `3. Đã Chốt Sổ Nhận Máu Trả Bù (${
                                tuiTimThay.thoiGianHoanTra || "---"
                              })`
                            : `3. Hoàn Trả / Xử Lý / Ghi Chú ${
                                tuiTimThay.thoiGianHoanTra
                                  ? `(${tuiTimThay.thoiGianHoanTra})`
                                  : ""
                              }`}
                        </div>
                        {tuiTimThay.nguoiHoanTra && (
                          <div className="text-slate-700 font-semibold orio-vn-name">
                            Thực hiện:{" "}
                            <strong>
                              {chuyenEmailSangTenNV(
                                tuiTimThay.nguoiHoanTra,
                                usersPublic
                              )}
                            </strong>
                          </div>
                        )}
                        {phanTichVongDoi.ghiChuSach && (
                          <div className="text-slate-800 font-bold orio-vn-name">
                            {phanTichVongDoi.ghiChuSach}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {dangChoNhanBu && (
                    <div className="relative">
                      <span className="w-3.5 h-3.5 rounded-full bg-amber-500 border-2 border-white shadow absolute -left-[23px] top-1" />
                      <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-black text-amber-950 flex items-center gap-1.5">
                        <ArrowLeftRight className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          Đang theo dõi công nợ: chờ{" "}
                          <strong>
                            {chuanHoaChuoiVN(
                              tuiTimThay.donViNhan || "đơn vị đối ứng"
                            )}
                          </strong>{" "}
                          trả máu bù tại Tab 4.
                        </span>
                      </div>
                    </div>
                  )}

                  {laTonTrongKho && (
                    <div className="relative">
                      <span className="w-3.5 h-3.5 rounded-full bg-indigo-500 border-2 border-white shadow absolute -left-[23px] top-1" />
                      <div className="px-3 py-2 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-black text-indigo-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                        <span>
                          Hiện đang sẵn sàng trong tủ Ngân Hàng Máu (
                          {tuiTimThay.trangThai})
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {!isReadOnlyKhacChuPhien && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                    {laTonTrongKho && !isSandboxMode && (
                      <button
                        type="button"
                        onClick={() => {
                          handleCapPhatNhanh(tuiTimThay);
                        }}
                        className="py-2.5 px-3 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 hover:opacity-95 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Droplets className="w-4 h-4" /> Cấp Phát Ngay
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        handleInTemNhanh(tuiTimThay);
                      }}
                      className="py-2.5 px-3 rounded-2xl bg-cyan-100 hover:bg-cyan-200 text-cyan-950 border border-cyan-300 text-xs font-black uppercase flex items-center justify-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" /> In Tem 247
                    </button>

                    {coTheXuatBienBan && !isSandboxMode && (
                      <button
                        type="button"
                        onClick={() => {
                          handleXuatPdfNhanh(tuiTimThay);
                        }}
                        className="py-2.5 px-3 rounded-2xl bg-indigo-100 hover:bg-indigo-200 text-indigo-950 border border-indigo-300 text-xs font-black uppercase flex items-center justify-center gap-1.5"
                      >
                        <ArrowLeftRight className="w-4 h-4" />{" "}
                        {hsdInfo?.trangThai === "HET_HAN"
                          ? "Đổi Trả PDF"
                          : "Cho Mượn PDF"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {moCamera && (
        <Suspense fallback={null}>
          <MayQuetMaVach
            dangMo={moCamera}
            tieuDe="Quét Nhanh Mã Túi Máu Để Tra Cứu Vòng Đời"
            cheDoLienTuc={false}
            cheDoMacDinh="QR"
            tatAmMacDinh={true}
            onQuetThanhCong={(code) => {
              void thucHienTraCuu(code, { luuMaTruoc: "" });
            }}
            onDong={() => {
              setMoCamera(false);
            }}
          />
        </Suspense>
      )}
    </>
  );
}

export default TraCuuNhanhTuiMau;