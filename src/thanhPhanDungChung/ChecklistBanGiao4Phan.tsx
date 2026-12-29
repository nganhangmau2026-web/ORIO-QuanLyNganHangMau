/**
 * ============================================================================
 *  COMPONENT DÙNG CHUNG: CHECKLIST BÀN GIAO 4 PHẦN CHUẨN BM.02 (V4.3.4-LTS)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (Phân Nhóm & Hậu Tố Chế Phẩm Động 100% Theo Tab 7.2):
 *    + Dùng chung taoHauToChePham, boHauToChePham & xacDinhNhomChePham từ
 *      NghiepVuAnToanMau.ts — mọi mã Tiểu cầu / Huyết tương mới (KTCM, TỦA LẠNH...)
 *      tự nhận đúng bảng màu Pastel & bóc hậu tố chính xác khi quét túi Phần 1
 *    + Nâng phanTichThongSoMucTon() & loaiCpGoc hỗ trợ mã chế phẩm có khoảng trắng / "_"
 *  - Bảo toàn V4.3.3 (ORIO-ARCH V2 — Xuyên Ca 1 KTV Chỉ Cần Tích • Sạch Build Vercel):
 *    1. Bổ sung prop boQuaQuetTuiPhan1?: boolean (mặc định false):
 *       + Khi true (Bàn giao xuyên ca 1 KTV): bấm thẻ Phần 1 tích chọn trực tiếp
 *         1 chạm, không mở hộp thoại quét túi & không dùng camera
 *       + Khi false (Bàn giao 2 điện thoại): giữ nguyên bắt buộc quét/nhập mã
 *         1 túi máu thật trong tủ + tra cứu live Sheet chống trễ RAM 18s
 *    2. Loại bỏ thẻ <form> lồng nhau trong modal quét túi (chuyển sang <div> +
 *       onKeyDown stopPropagation & button type="button") triệt tiêu xung đột
 *       phím Enter từ súng quét mã vạch trên PC
 *    3. Khóa sạch import Vercel TS Strict (bỏ React thừa, đầy đủ xacDinhCaTrucTuThoiGian)
 *  - Bảo toàn 100%: Giao diện Pastel phân khu 2B (V4.2.8), đếm ngược 2s Phần 2,
 *    đối chiếu Ngoại viện & nhận máu trả bù, âm thanh y khoa + rung kép
 * ============================================================================
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  FileSpreadsheet,
  FlaskConical,
  PackagePlus,
  RefreshCw,
  Repeat2,
  ScanBarcode,
  Thermometer,
  X,
} from "lucide-react";
import {
  THONG_TIN_4_CA,
  layStylePastelChePham,
} from "../cauHinh/HangSoHeThong";
import type {
  BanGhiBanGiaoCa,
  MucChecklistBanGiao,
  NguoiDungCongKhai,
  SoCaTruc,
  TuiMau,
} from "../cauHinh/KieuDuLieu";
import { moKhoaAmThanhYKhoa, phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import { chuanHoaChuoiVN, dinhDangNgayVN } from "../dichVu/KetNoiApi";
import {
  boHauToChePham,
  bocTachMaVachTuiMau,
  chuanHoaLoaiChePham,
  taoHauToChePham,
  xacDinhNhomChePham,
} from "../dichVu/NghiepVuAnToanMau";
import {
  chuyenEmailSangTenNV,
  gomTuiTheoChePhamVaTheTich,
  laTuiNgoaiVienKhongXacDinhBN,
  layKhungGioNgayLamViecMs,
  parseVnDateTimeToMs,
  phanLoaiNguonNhapTui,
  phanLoaiXuatKhoTui,
  xacDinhCaTrucTuThoiGian,
  type NhomTuiChePhamTheTich,
} from "../dichVu/TinhToanBaoCao";
import { MayQuetMaVach, type ThongBaoPhanHoiCamera } from "./MayQuetMaVach";

const THOI_GIAN_DEM_NGUOC_PHIEU_MS = 2000;

interface ThongSoMucTonKho {
  loaiChePham: string;
  theTich: string;
  nhomMau: string;
}

interface KetQuaKiemChungTui {
  ok: boolean;
  khongTimThay?: boolean;
  bag?: TuiMau;
  loi?: string;
}

function phanTichThongSoMucTon(it: MucChecklistBanGiao): ThongSoMucTonKho {
  const rawBody = it.id.replace(/^CHK_TON_/, "");
  const parts = rawBody.split("_");
  if (parts.length >= 3) {
    const nhomMau = parts[parts.length - 1].trim().toUpperCase();
    const volRaw = String(parts[parts.length - 2] || "").replace(/[^\d]/g, "");
    const theTich = volRaw && volRaw !== "0" ? volRaw : "";
    const loaiChePham = chuanHoaLoaiChePham(parts.slice(0, -2).join("_"));
    return { loaiChePham, theTich, nhomMau };
  }

  const titleParts = it.tieuDe.split("•").map((s) => s.trim());
  const left = titleParts[0] || "";
  const mLeft = left.match(/^(.+?)(?:\s+(\d+)\s*m?l)?$/i);
  const loaiChePham = chuanHoaLoaiChePham(mLeft ? mLeft[1] : left);
  const theTich = mLeft && mLeft[2] ? mLeft[2] : "";
  const nhomMau = (titleParts[1] || "")
    .replace(/^Nhóm\s*/i, "")
    .trim()
    .toUpperCase();
  return { loaiChePham, theTich, nhomMau };
}

function timVaKiemChungTuiTonKho(
  rawInput: string,
  mucTon: MucChecklistBanGiao,
  danhSachKho: TuiMau[]
): KetQuaKiemChungTui {
  const clean = rawInput.trim();
  if (!clean) {
    return { ok: false, loi: "Vui lòng quét mã hoặc nhập mã túi máu!" };
  }

  const expected = phanTichThongSoMucTon(mucTon);
  const expectedCpUpper = chuanHoaLoaiChePham(
    expected.loaiChePham
  ).toUpperCase();
  const expectedVol = expected.theTich.replace(/[^\d]/g, "");
  const expectedBg = expected.nhomMau.trim().toUpperCase();

  const rawUpper = clean.toUpperCase();
  const isFullQr = clean.includes("|");
  const parsed = bocTachMaVachTuiMau(clean);
  const codeUpper = (parsed.maTuiMau || clean).trim().toUpperCase();
  const baseCode = boHauToChePham(codeUpper);

  let found: TuiMau | undefined;

  if (isFullQr) {
    const cpQrUpper = chuanHoaLoaiChePham(parsed.loaiChePham).toUpperCase();
    const suffixed = cpQrUpper
      ? `${baseCode}${taoHauToChePham(cpQrUpper)}`
      : "";
    found =
      danhSachKho.find((t) => t.maVachQuet.trim().toUpperCase() === rawUpper) ||
      (suffixed
        ? danhSachKho.find((t) => t.maTuiMau.trim().toUpperCase() === suffixed)
        : undefined) ||
      danhSachKho.find(
        (t) =>
          t.maTuiMau.trim().toUpperCase() === codeUpper &&
          (!cpQrUpper ||
            chuanHoaLoaiChePham(t.loaiChePham).toUpperCase() === cpQrUpper)
      ) ||
      danhSachKho.find((t) => t.maTuiMau.trim().toUpperCase() === codeUpper);
  } else {
    const suffixedExpected = expectedCpUpper
      ? `${baseCode}${taoHauToChePham(expectedCpUpper)}`
      : "";

    const exactMatch = danhSachKho.find(
      (t) => t.maTuiMau.trim().toUpperCase() === codeUpper
    );
    const exactMatchCungCpTon =
      exactMatch &&
      (exactMatch.trangThai === "Tồn Kho" ||
        exactMatch.trangThai === "Đổi Trả") &&
      chuanHoaLoaiChePham(exactMatch.loaiChePham).toUpperCase() ===
        expectedCpUpper;

    if (exactMatchCungCpTon) {
      found = exactMatch;
    } else if (suffixedExpected) {
      const suffixedMatch = danhSachKho.find(
        (t) => t.maTuiMau.trim().toUpperCase() === suffixedExpected
      );
      found = suffixedMatch || exactMatch;
    } else {
      found = exactMatch;
    }

    if (!found) {
      found = danhSachKho.find(
        (t) =>
          t.maVachQuet.trim().toUpperCase() === rawUpper ||
          (boHauToChePham(t.maTuiMau) === baseCode &&
            (t.trangThai === "Tồn Kho" || t.trangThai === "Đổi Trả") &&
            chuanHoaLoaiChePham(t.loaiChePham).toUpperCase() ===
              expectedCpUpper)
      );
    }
  }

  if (!found) {
    return {
      ok: false,
      khongTimThay: true,
      loi: `Không tìm thấy túi máu [${codeUpper}] trong hệ thống Kho Máu!`,
    };
  }

  if (found.trangThai !== "Tồn Kho" && found.trangThai !== "Đổi Trả") {
    return {
      ok: false,
      loi: `Túi [${found.maTuiMau}] đang ở trạng thái "${found.trangThai}", không còn tồn trong tủ!`,
    };
  }

  const actualCp = chuanHoaLoaiChePham(found.loaiChePham);
  if (expectedCpUpper && actualCp.toUpperCase() !== expectedCpUpper) {
    return {
      ok: false,
      loi: `Sai loại chế phẩm! Thẻ yêu cầu [${expected.loaiChePham}], túi [${found.maTuiMau}] là [${actualCp}].`,
    };
  }

  const actualVol = String(found.theTich || "").replace(/[^\d]/g, "");
  if (expectedVol && actualVol !== expectedVol) {
    return {
      ok: false,
      loi: `Sai thể tích! Thẻ yêu cầu [${expectedVol}mL], túi [${
        found.maTuiMau
      }] là [${actualVol || "không rõ"}mL].`,
    };
  }

  const actualBg = found.nhomMau.trim().toUpperCase();
  if (expectedBg && actualBg !== expectedBg) {
    return {
      ok: false,
      loi: `Sai nhóm máu! Thẻ yêu cầu [${expectedBg}], túi [${found.maTuiMau}] thuộc nhóm [${actualBg}].`,
    };
  }

  return { ok: true, bag: found };
}

function layMauTheTonNhom(tieuDe: string): {
  cardSoft: string;
  badgeGrad: string;
  countBg: string;
  textTitle: string;
} {
  const maChePham = (tieuDe.split("•")[0] || "")
    .replace(/\s+\d+\s*m?l$/i, "")
    .trim();
  const nhom = xacDinhNhomChePham(maChePham || tieuDe);
  if (nhom === "HUYET_TUONG") {
    return {
      cardSoft:
        "bg-gradient-to-r from-[#FFFBEB] via-white to-[#FEF9C3]/60 border-amber-300",
      badgeGrad: "bg-gradient-to-r from-amber-500 to-orange-500 text-white",
      countBg: "bg-amber-100 text-amber-950 border-amber-300",
      textTitle: "text-amber-950",
    };
  }
  if (nhom === "TIEU_CAU") {
    return {
      cardSoft:
        "bg-gradient-to-r from-[#F5F3FF] via-white to-[#EDE9FE]/70 border-violet-300",
      badgeGrad: "bg-gradient-to-r from-violet-600 to-purple-600 text-white",
      countBg: "bg-violet-100 text-violet-950 border-violet-300",
      textTitle: "text-violet-950",
    };
  }
  return {
    cardSoft:
      "bg-gradient-to-r from-[#FFF1F5] via-white to-[#FFE4EC]/60 border-rose-300",
    badgeGrad: "bg-gradient-to-r from-rose-500 to-pink-500 text-white",
    countBg: "bg-rose-100 text-rose-950 border-rose-300",
    textTitle: "text-rose-950",
  };
}

function layStylePhanKhuNhapPastel(loaiChePham: string): {
  cardSoft: string;
  zoneBg: string;
  headerBadge: string;
  countBadge: string;
  groupChip: string;
  bagCard: string;
  titleText: string;
} {
  const cleanCp = chuanHoaLoaiChePham(loaiChePham).trim();
  if (!cleanCp) {
    return {
      cardSoft:
        "bg-gradient-to-r from-[#F0F9FF] via-white to-[#E0F2FE]/80 border-sky-300 hover:border-sky-400",
      zoneBg: "bg-sky-50/75 border-sky-200",
      headerBadge: "bg-gradient-to-r from-sky-500 to-cyan-500 text-white",
      countBadge: "bg-sky-100 text-sky-950 border-sky-300",
      groupChip: "bg-sky-200/80 text-sky-950 border-sky-300",
      bagCard: "bg-white border-sky-200/90",
      titleText: "text-sky-950",
    };
  }
  const nhom = xacDinhNhomChePham(cleanCp);
  if (nhom === "HUYET_TUONG") {
    return {
      cardSoft:
        "bg-gradient-to-r from-[#FFFBEB] via-white to-[#FEF9C3]/80 border-amber-300 hover:border-amber-400",
      zoneBg: "bg-amber-50/75 border-amber-200",
      headerBadge: "bg-gradient-to-r from-amber-500 to-orange-500 text-white",
      countBadge: "bg-amber-100 text-amber-950 border-amber-300",
      groupChip: "bg-amber-200/80 text-amber-950 border-amber-300",
      bagCard: "bg-white border-amber-200/90",
      titleText: "text-amber-950",
    };
  }
  if (nhom === "TIEU_CAU") {
    return {
      cardSoft:
        "bg-gradient-to-r from-[#F5F3FF] via-white to-[#EDE9FE]/80 border-violet-300 hover:border-violet-400",
      zoneBg: "bg-violet-50/75 border-violet-200",
      headerBadge: "bg-gradient-to-r from-violet-600 to-purple-600 text-white",
      countBadge: "bg-violet-100 text-violet-950 border-violet-300",
      groupChip: "bg-violet-200/80 text-violet-950 border-violet-300",
      bagCard: "bg-white border-violet-200/90",
      titleText: "text-violet-950",
    };
  }
  return {
    cardSoft:
      "bg-gradient-to-r from-[#FFF1F5] via-white to-[#FFE4EC]/80 border-rose-300 hover:border-rose-400",
    zoneBg: "bg-rose-50/75 border-rose-200",
    headerBadge: "bg-gradient-to-r from-rose-500 to-pink-500 text-white",
    countBadge: "bg-rose-100 text-rose-950 border-rose-300",
    groupChip: "bg-rose-200/80 text-rose-950 border-rose-300",
    bagCard: "bg-white border-rose-200/90",
    titleText: "text-rose-950",
  };
}

function tachTieuDePhieuNhap(tieuDe: string): {
  tenNguon: string;
  nhanChePham: string;
} {
  const clean = chuanHoaChuoiVN(tieuDe.replace(/^Phiếu nhập:\s*/i, "")).trim();
  const sepIdx = clean.lastIndexOf(" • ");
  if (sepIdx > 0) {
    return {
      tenNguon: clean.slice(0, sepIdx).trim(),
      nhanChePham: clean.slice(sepIdx + 3).trim(),
    };
  }
  return { tenNguon: clean, nhanChePham: "" };
}

function chuanHoaSoCaHopLe(raw: number): SoCaTruc {
  if (raw === 1 || raw === 2 || raw === 3 || raw === 4) return raw;
  return 1;
}

function KhungPhanKhuMaTuiPastel({
  nhomList,
  hienMaGocTraBu = false,
}: {
  nhomList: NhomTuiChePhamTheTich[];
  hienMaGocTraBu?: boolean;
}) {
  if (nhomList.length === 0) return null;

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
      }}
      className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5"
    >
      {nhomList.map((nhom) => {
        const st = layStylePhanKhuNhapPastel(nhom.loaiChePham);
        return (
          <div
            key={nhom.key}
            className={`rounded-2xl p-2.5 border space-y-2 ${st.zoneBg}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black shadow-sm ${st.headerBadge}`}
                >
                  {nhom.nhan} — {nhom.danhSachTui.length} túi
                </span>
                <span className="text-[11px] font-extrabold text-slate-700">
                  {nhom.tomTatNhom}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {nhom.theoNhom.map((grp) => (
                <div key={grp.nhomMau} className="space-y-1">
                  <div className="flex items-center gap-1.5 px-0.5">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${st.groupChip}`}
                    >
                      Nhóm {grp.nhomMau} ({grp.tuiList.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {grp.tuiList.map((bag) => {
                      const nguonBu = hienMaGocTraBu
                        ? phanLoaiNguonNhapTui(bag)
                        : null;
                      return (
                        <div
                          key={bag.maTuiMau}
                          className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-[11px] shadow-xs ${st.bagCard}`}
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <span className="font-mono font-black text-slate-900 truncate">
                              {bag.maTuiMau}
                            </span>
                            {nguonBu?.maTuiGoc && (
                              <span className="text-[10px] font-bold text-violet-700 truncate">
                                ← {nguonBu.maTuiGoc}
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-slate-700 shrink-0">
                            {nhom.nhan} •{" "}
                            <strong className="text-rose-600">
                              {bag.nhomMau}
                            </strong>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NutTickBenPhai({
  daTich,
  chiXem,
  demNguocGiay = 0,
  canQuetTui = false,
}: {
  daTich: boolean;
  chiXem: boolean;
  demNguocGiay?: number;
  canQuetTui?: boolean;
}) {
  if (chiXem) return null;

  if (!daTich && demNguocGiay > 0) {
    return (
      <div
        title={`Đang đếm ngược ${demNguocGiay} giây đối chiếu phiếu...`}
        className="w-10 h-10 rounded-2xl border-2 bg-amber-100 border-amber-400 text-amber-900 flex items-center justify-center shrink-0 font-mono text-sm font-black shadow-inner cursor-wait select-none"
      >
        {demNguocGiay}s
      </div>
    );
  }

  if (!daTich && canQuetTui) {
    return (
      <div
        title="Bấm để quét hoặc nhập mã 1 túi máu thật trong tủ"
        className="w-10 h-10 rounded-2xl border-2 bg-sky-50 border-sky-400 text-sky-700 flex items-center justify-center shrink-0 shadow-inner transition-all duration-200"
      >
        <ScanBarcode className="w-5 h-5" />
      </div>
    );
  }

  return (
    <div
      className={`w-10 h-10 rounded-2xl border-2 flex items-center justify-center shrink-0 transition-all duration-200 ${
        daTich
          ? "bg-gradient-to-br from-emerald-500 to-teal-500 border-emerald-500 text-white shadow-md scale-105"
          : "bg-white border-slate-300 text-transparent shadow-inner"
      }`}
    >
      <Check className="w-5 h-5 stroke-[3.2]" />
    </div>
  );
}

export interface DanhSachChecklist4PhanProps {
  items: MucChecklistBanGiao[];
  khoMau: TuiMau[];
  usersPublic: NguoiDungCongKhai[];
  banGiaoCa?: BanGhiBanGiaoCa[];
  ngayBC: string;
  chiXem?: boolean;
  boQuaQuetTuiPhan1?: boolean;
  checkedMap?: Record<string, boolean>;
  onToggle?: (itemId: string) => void;
}

export function DanhSachChecklist4Phan({
  items,
  khoMau,
  usersPublic,
  banGiaoCa,
  ngayBC,
  chiXem = false,
  boQuaQuetTuiPhan1 = false,
  checkedMap = {},
  onToggle,
}: DanhSachChecklist4PhanProps) {
  const { goiApiCoToken, dongBoTuCloud, isSandboxMode, ngayLamViec } =
    useBoNhoUngDung();

  const [moDanhSachNhapId, setMoDanhSachNhapId] = useState<
    Record<string, boolean>
  >({});
  const [moDanhSachNgoaiVienId, setMoDanhSachNgoaiVienId] = useState<
    Record<string, boolean>
  >({});

  // Phần 1 (chỉ dùng khi boQuaQuetTuiPhan1 === false, tức bàn giao 2 điện thoại)
  const [mucChoQuet, setMucChoQuet] = useState<MucChecklistBanGiao | null>(
    null
  );
  const [maQuetTonInput, setMaQuetTonInput] = useState<string>("");
  const [loiQuetTon, setLoiQuetTon] = useState<string>("");
  const [dangTraCuuCloud, setDangTraCuuCloud] = useState<boolean>(false);
  const [moCameraTon, setMoCameraTon] = useState<boolean>(false);
  const [phanHoiCameraTon, setPhanHoiCameraTon] =
    useState<ThongBaoPhanHoiCamera | null>(null);
  const [daQuetTuiTheoMuc, setDaQuetTuiTheoMuc] = useState<
    Record<string, string>
  >({});

  const inputQuetTonRef = useRef<HTMLInputElement | null>(null);
  const phanHoiTonTimerRef = useRef<number | null>(null);
  const dangKiemChungCloudRef = useRef<boolean>(false);
  const mucChoQuetIdRef = useRef<string>("");
  mucChoQuetIdRef.current = mucChoQuet ? mucChoQuet.id : "";

  // Phần 2: Đồng hồ đếm ngược 2 giây ngay trên nút tích
  const [cooldownPhan2UntilMs, setCooldownPhan2UntilMs] = useState<number>(0);
  const [conLaiGiayPhan2, setConLaiGiayPhan2] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (phanHoiTonTimerRef.current !== null) {
        window.clearTimeout(phanHoiTonTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (boQuaQuetTuiPhan1 && mucChoQuet) {
      setMucChoQuet(null);
      setMoCameraTon(false);
    }
  }, [boQuaQuetTuiPhan1, mucChoQuet]);

  useEffect(() => {
    if (cooldownPhan2UntilMs <= 0) {
      setConLaiGiayPhan2(0);
      return;
    }

    const capNhat = (): void => {
      const diffMs = cooldownPhan2UntilMs - Date.now();
      if (diffMs <= 0) {
        setConLaiGiayPhan2(0);
        setCooldownPhan2UntilMs(0);
      } else {
        setConLaiGiayPhan2(Math.ceil(diffMs / 1000));
      }
    };

    capNhat();
    const timerId = window.setInterval(capNhat, 100);
    return () => {
      window.clearInterval(timerId);
    };
  }, [cooldownPhan2UntilMs]);

  useEffect(() => {
    if (!boQuaQuetTuiPhan1 && mucChoQuet && !moCameraTon) {
      const tId = window.setTimeout(() => {
        inputQuetTonRef.current?.focus();
      }, 60);
      return () => {
        window.clearTimeout(tId);
      };
    }
    return undefined;
  }, [boQuaQuetTuiPhan1, mucChoQuet, moCameraTon]);

  const banDoTuiTheoMa = useMemo(() => {
    const map = new Map<string, TuiMau>();
    for (const t of khoMau) {
      map.set(t.maTuiMau.trim().toUpperCase(), t);
    }
    return map;
  }, [khoMau]);

  // Đồng bộ đối chiếu ngoại viện theo cặp (Đơn vị • Diện: NHUONG / MUON / DOI) theo đúng ngayBC
  const phatNgoaiVienTheoDonViDien = useMemo(() => {
    const map = new Map<string, TuiMau[]>();
    const { startMs, endMs } = layKhungGioNgayLamViecMs(ngayBC);
    for (const t of khoMau) {
      const daRoiKho =
        t.trangThai === "Đã Xuất" ||
        t.trangThai === "Đang Cho Mượn" ||
        t.trangThai === "Đã Xuất Đổi" ||
        t.trangThai === "Đã Nhận Bù";
      if (!daRoiKho || !t.thoiGianXuat) continue;
      const ms = parseVnDateTimeToMs(t.thoiGianXuat);
      if (!Number.isFinite(ms) || ms < startMs || ms >= endMs) continue;

      const phanXuat = phanLoaiXuatKhoTui(t);
      const laNgoaiGom =
        phanXuat.loai === "XUAT_CHO_MUON" ||
        phanXuat.loai === "XUAT_DOI_TRA" ||
        laTuiNgoaiVienKhongXacDinhBN(t);
      if (!laNgoaiGom) continue;

      const tenDv = chuanHoaChuoiVN(t.donViNhan || "Đơn vị ngoại viện").trim();
      const dienKey =
        phanXuat.loai === "XUAT_CHO_MUON"
          ? "MUON"
          : phanXuat.loai === "XUAT_DOI_TRA"
          ? "DOI"
          : "NHUONG";
      const mapKey = `${tenDv}__${dienKey}`;
      const arr = map.get(mapKey) || [];
      arr.push(t);
      map.set(mapKey, arr);
    }
    map.forEach((arr) => {
      arr.sort((a, b) =>
        (b.thoiGianXuat || "").localeCompare(a.thoiGianXuat || "")
      );
    });
    return map;
  }, [khoMau, ngayBC]);

  // Tách sạch túi NHAP_MOI (theo Nguồn • Chế phẩm • Thể tích) với túi Trả bù (Mượn / Đổi trả)
  const {
    nhapMoiTheoNguonVaCp,
    nhapMoiTheoNguon,
    traBuMuonTrongNgay,
    traBuDoiTrongNgay,
  } = useMemo(() => {
    const mapNguonCp = new Map<string, TuiMau[]>();
    const mapNguon = new Map<string, TuiMau[]>();
    const dsBuMuon: TuiMau[] = [];
    const dsBuDoi: TuiMau[] = [];
    const { startMs, endMs } = layKhungGioNgayLamViecMs(ngayBC);

    for (const t of khoMau) {
      if (!t.thoiGianNhap) continue;
      const ms = parseVnDateTimeToMs(t.thoiGianNhap);
      if (!Number.isFinite(ms) || ms < startMs || ms >= endMs) continue;

      const nguonNhap = phanLoaiNguonNhapTui(t);
      if (nguonNhap.loai === "TRA_BU_MUON") {
        dsBuMuon.push(t);
        continue;
      }
      if (nguonNhap.loai === "TRA_BU_DOI") {
        dsBuDoi.push(t);
        continue;
      }

      const dv = chuanHoaChuoiVN(
        t.donViCungCap || "Nguồn chưa phân loại"
      ).trim();
      const cp = chuanHoaLoaiChePham(t.loaiChePham);
      const vol = String(t.theTich || "").replace(/[^\d]/g, "");
      const nhanCp = vol ? `${cp} ${vol}ml` : cp;

      const arrNguon = mapNguon.get(dv) || [];
      arrNguon.push(t);
      mapNguon.set(dv, arrNguon);

      const keyCp = `${dv}__${nhanCp.toUpperCase()}`;
      const arrCp = mapNguonCp.get(keyCp) || [];
      arrCp.push(t);
      mapNguonCp.set(keyCp, arrCp);
    }

    return {
      nhapMoiTheoNguonVaCp: mapNguonCp,
      nhapMoiTheoNguon: mapNguon,
      traBuMuonTrongNgay: dsBuMuon,
      traBuDoiTrongNgay: dsBuDoi,
    };
  }, [khoMau, ngayBC]);

  const phanNhom = useMemo(() => {
    const p1Ton: MucChecklistBanGiao[] = [];
    const p2Phat: MucChecklistBanGiao[] = [];
    const p2Nhap: MucChecklistBanGiao[] = [];
    const p3Bm02: MucChecklistBanGiao[] = [];
    const p4VatTu: MucChecklistBanGiao[] = [];

    for (const it of items) {
      if (it.id.startsWith("CHK_TON_")) {
        p1Ton.push(it);
      } else if (it.id.startsWith("CHK_OUT_")) {
        p2Phat.push(it);
      } else if (it.id.startsWith("CHK_IN_")) {
        p2Nhap.push(it);
      } else if (it.id.startsWith("CHK_BM02_")) {
        p3Bm02.push(it);
      } else if (it.nhom === "VAT_TU") {
        p4VatTu.push(it);
      } else {
        p2Phat.push(it);
      }
    }
    return { p1Ton, p2Phat, p2Nhap, p3Bm02, p4VatTu };
  }, [items]);

  const cauTruc2B = useMemo(() => {
    const mucTrong: MucChecklistBanGiao[] = [];
    const mucTraBu: MucChecklistBanGiao[] = [];
    const mapNguon = new Map<
      string,
      { tenNguon: string; items: MucChecklistBanGiao[]; tongTui: number }
    >();

    for (const it of phanNhom.p2Nhap) {
      if (it.id === "CHK_IN_NONE") {
        mucTrong.push(it);
      } else if (it.id === "CHK_IN_BU_MUON" || it.id === "CHK_IN_BU_DOI") {
        mucTraBu.push(it);
      } else {
        const { tenNguon } = tachTieuDePhieuNhap(it.tieuDe);
        const keyNguon = tenNguon || "Nguồn chưa phân loại";
        const entry = mapNguon.get(keyNguon) || {
          tenNguon: keyNguon,
          items: [],
          tongTui: 0,
        };
        entry.items.push(it);
        entry.tongTui += Number(it.soLuongHeThong || 0);
        mapNguon.set(keyNguon, entry);
      }
    }

    return {
      mucTrong,
      nhomPhieuNhapTheoNguon: Array.from(mapNguon.values()),
      mucTraBu,
    };
  }, [phanNhom.p2Nhap]);

  const demDaTich = (arr: MucChecklistBanGiao[]): number =>
    arr.filter((it) => Boolean(checkedMap[it.id])).length;

  const hienLoiQuetTon = (msgLoi: string): void => {
    phatAmThanhYKhoa("NGUY_HIEM");
    setLoiQuetTon(msgLoi);
    setPhanHoiCameraTon({
      loai: "LOI",
      tieuDe: "Sai túi máu kiểm đếm!",
      chiTiet: msgLoi,
      at: Date.now(),
    });
    if (phanHoiTonTimerRef.current !== null) {
      window.clearTimeout(phanHoiTonTimerRef.current);
    }
    phanHoiTonTimerRef.current = window.setTimeout(() => {
      phanHoiTonTimerRef.current = null;
      setPhanHoiCameraTon(null);
    }, 3200);
  };

  const xuLyQuetHoacNhapMaTon = async (rawCode: string): Promise<void> => {
    const targetMuc = mucChoQuet;
    if (!targetMuc || !onToggle || dangKiemChungCloudRef.current) return;
    moKhoaAmThanhYKhoa();

    let kq = timVaKiemChungTuiTonKho(rawCode, targetMuc, khoMau);

    // V4.3: Vá lỗ hổng trễ RAM 18s giữa PC và ĐT — nếu không thấy mã trên RAM, tra cứu live ngay từ Google Sheet
    if (!kq.ok && kq.khongTimThay && !isSandboxMode) {
      dangKiemChungCloudRef.current = true;
      setDangTraCuuCloud(true);
      setLoiQuetTon("");
      try {
        const ngayTruyVan = /^\d{4}-\d{2}-\d{2}$/.test(ngayBC)
          ? ngayBC
          : ngayLamViec;
        const res = await goiApiCoToken("getKhoMauByRange", {
          fromDate: ngayTruyVan,
          toDate: ngayTruyVan,
        });
        if (mucChoQuetIdRef.current !== targetMuc.id) return;
        if (res.ok && Array.isArray(res.body.rows)) {
          const freshRows = res.body.rows as TuiMau[];
          kq = timVaKiemChungTuiTonKho(rawCode, targetMuc, freshRows);
          void dongBoTuCloud(false);
        }
      } finally {
        dangKiemChungCloudRef.current = false;
        setDangTraCuuCloud(false);
      }
    }

    if (mucChoQuetIdRef.current !== targetMuc.id) return;

    if (!kq.ok || !kq.bag) {
      hienLoiQuetTon(
        kq.loi || "Mã túi máu không khớp nhóm/chế phẩm đang kiểm!"
      );
      return;
    }

    const bag = kq.bag;
    const targetId = targetMuc.id;
    phatAmThanhYKhoa("THANH_CONG");
    setDaQuetTuiTheoMuc((prev) => ({ ...prev, [targetId]: bag.maTuiMau }));
    setLoiQuetTon("");
    setPhanHoiCameraTon(null);
    setMaQuetTonInput("");
    setMoCameraTon(false);
    setMucChoQuet(null);
    if (!checkedMap[targetId]) {
      onToggle(targetId);
    }
  };

  // V4.3.3: Xuyên ca 1 KTV (boQuaQuetTuiPhan1=true) tích trực tiếp không cần camera / modal quét túi
  const bamChonMucPhan1 = (it: MucChecklistBanGiao): void => {
    if (chiXem || !onToggle) return;
    moKhoaAmThanhYKhoa();

    if (
      boQuaQuetTuiPhan1 ||
      it.id === "CHK_TON_EMPTY" ||
      it.soLuongHeThong <= 0
    ) {
      onToggle(it.id);
      return;
    }

    if (checkedMap[it.id]) {
      onToggle(it.id);
      setDaQuetTuiTheoMuc((prev) => {
        if (!prev[it.id]) return prev;
        const next = { ...prev };
        delete next[it.id];
        return next;
      });
      return;
    }

    setMucChoQuet(it);
    setMaQuetTonInput("");
    setLoiQuetTon("");
    setPhanHoiCameraTon(null);
    setMoCameraTon(false);
  };

  // Phần 2: Đếm ngược 2 giây ngay trên nút tích cho mỗi click xanh
  const bamChonMucPhan2 = (id: string): void => {
    if (chiXem || !onToggle) return;
    moKhoaAmThanhYKhoa();

    if (checkedMap[id]) {
      onToggle(id);
      return;
    }

    if (conLaiGiayPhan2 > 0) {
      return;
    }

    onToggle(id);
    setCooldownPhan2UntilMs(Date.now() + THOI_GIAN_DEM_NGUOC_PHIEU_MS);
    setConLaiGiayPhan2(2);
  };

  // Phần 3 & Phần 4: Tích tức thì như bình thường
  const bamChonMucThuong = (id: string): void => {
    if (chiXem || !onToggle) return;
    moKhoaAmThanhYKhoa();
    onToggle(id);
  };

  const tongTuiTonPhan1 = phanNhom.p1Ton.reduce(
    (s, it) => s + it.soLuongHeThong,
    0
  );
  const soTuiDaPhat2A = phanNhom.p2Phat.reduce(
    (s, x) =>
      s +
      (x.id === "CHK_OUT_NONE"
        ? 0
        : Math.max(1, Number(x.soLuongHeThong || 1))),
    0
  );
  const thongSoMucChoQuet = mucChoQuet
    ? phanTichThongSoMucTon(mucChoQuet)
    : null;

  return (
    <div className="space-y-5">
      {/* ==================== PHẦN 1: TỒN TỦ THỰC TẾ ==================== */}
      <section className="rounded-[26px] p-3.5 sm:p-4 bg-gradient-to-br from-[#ECFDF5] via-[#F7FEFC] to-[#FFF1F5] border-2 border-emerald-200/90 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-black uppercase shadow-sm">
              Phần 1
            </span>
            <div>
              <h4 className="text-xs sm:text-sm font-black uppercase text-emerald-950">
                Tồn Tủ Thực Tế Theo Nhóm Máu, Thể Tích &amp; Nguồn Túi
              </h4>
              <p className="text-[11px] font-bold text-emerald-800">
                Tổng tồn tủ: <strong>{tongTuiTonPhan1} đơn vị</strong> •{" "}
                {chiXem
                  ? "Khi bàn giao 2 ĐT: bấm từng thẻ phải quét/nhập mã 1 túi máu thật trong tủ (Xuyên ca 1 KTV chỉ cần tích chọn)"
                  : boQuaQuetTuiPhan1
                  ? "Chế độ Xuyên ca (1 KTV): Bấm trực tiếp từng thẻ để tích chọn xác nhận tồn tủ (không cần mở camera / quét túi)"
                  : "Bấm từng thẻ ➔ Quét hoặc nhập mã 1 túi thật khớp nhóm & chế phẩm để bật tích xanh"}
              </p>
            </div>
          </div>
          {!chiXem && (
            <span className="px-2.5 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-black">
              {demDaTich(phanNhom.p1Ton)}/{phanNhom.p1Ton.length}
            </span>
          )}
        </div>

        <div
          className={`grid grid-cols-1 ${
            chiXem ? "md:grid-cols-2" : ""
          } gap-2.5`}
        >
          {phanNhom.p1Ton.map((it) => {
            const daTich = Boolean(checkedMap[it.id]);
            const canQuet =
              !chiXem &&
              !boQuaQuetTuiPhan1 &&
              it.id !== "CHK_TON_EMPTY" &&
              it.soLuongHeThong > 0;
            const maDaQuet = daQuetTuiTheoMuc[it.id] || "";
            const mau = layMauTheTonNhom(it.tieuDe);
            const cacChip = it.chiTiet
              .split("•")
              .map((s) => s.trim())
              .filter(Boolean);
            const partsTitle = it.tieuDe.split("•").map((s) => s.trim());
            const tenChePham = partsTitle[0] || it.tieuDe;
            const nhomBadge = partsTitle[1] || "";

            return (
              <div
                key={it.id}
                role={chiXem ? undefined : "button"}
                tabIndex={chiXem ? undefined : 0}
                onClick={() => {
                  bamChonMucPhan1(it);
                }}
                onKeyDown={(e) => {
                  if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    bamChonMucPhan1(it);
                  }
                }}
                className={`rounded-2xl p-3.5 border-2 transition-all duration-200 flex items-center justify-between gap-3 shadow-sm ${
                  !chiXem ? "cursor-pointer active:scale-[0.99]" : ""
                } ${
                  daTich
                    ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                    : mau.cardSoft
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm sm:text-base font-black ${mau.textTitle}`}
                    >
                      {tenChePham}
                    </span>
                    {nhomBadge && (
                      <span
                        className={`px-2.5 py-0.5 rounded-xl text-xs font-black shadow-sm ${mau.badgeGrad}`}
                      >
                        {nhomBadge}
                      </span>
                    )}
                    {!chiXem && !boQuaQuetTuiPhan1 && daTich && maDaQuet && (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-mono text-[10px] font-black shadow-xs">
                        ✓ Quét: {maDaQuet}
                      </span>
                    )}
                    {canQuet && !daTich && (
                      <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-900 border border-sky-300 text-[10px] font-black">
                        Quét 1 túi xác thực
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {cacChip.map((chip) => {
                      const laQuaHan = chip.toLowerCase().includes("quá hạn");
                      const laCanDate = chip.toLowerCase().includes("cận date");
                      return (
                        <span
                          key={chip}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${
                            laQuaHan
                              ? "bg-rose-600 text-white border-rose-700"
                              : laCanDate
                              ? "bg-amber-300 text-slate-950 border-amber-400"
                              : "bg-white/95 text-slate-700 border-slate-200"
                          }`}
                        >
                          {chip}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div
                    className={`px-3 py-1.5 rounded-2xl border text-center min-w-[58px] ${mau.countBg}`}
                  >
                    <div className="text-xl font-black leading-none">
                      {it.soLuongHeThong}
                    </div>
                    <div className="text-[9px] font-black uppercase opacity-80 mt-0.5">
                      túi
                    </div>
                  </div>
                  <NutTickBenPhai
                    daTich={daTich}
                    chiXem={chiXem}
                    canQuetTui={canQuet}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== PHẦN 2: ĐỐI CHIẾU PHIẾU PHÁT & PHIẾU NHẬP (ĐẾM NGƯỢC 2 GIÂY MỖI CLICK) ==================== */}
      <section className="rounded-[26px] p-3.5 sm:p-4 bg-gradient-to-br from-[#FFF1F2] via-[#FFFFFF] to-[#EFF6FF] border-2 border-rose-200/90 shadow-sm space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-xl bg-gradient-to-r from-rose-500 via-pink-500 to-orange-500 text-white text-xs font-black uppercase shadow-sm">
              Phần 2
            </span>
            <div>
              <h4 className="text-xs sm:text-sm font-black uppercase text-rose-950">
                Đối Chiếu Phiếu Duyệt Phát Máu &amp; Phiếu Nhập (07:00 ngày{" "}
                {dinhDangNgayVN(ngayBC)})
              </h4>
              <p className="text-[11px] font-bold text-rose-800">
                Khớp từng tờ phiếu duyệt phát máu &amp; phiếu nhập giấy (mỗi
                click xanh đếm ngược <strong>2 giây</strong> ngay trên nút tích)
              </p>
            </div>
          </div>
          {!chiXem && (
            <div className="flex items-center gap-1.5">
              {conLaiGiayPhan2 > 0 && (
                <span className="px-2.5 py-1 rounded-xl bg-amber-100 border border-amber-400 text-amber-950 text-[11px] font-black font-mono">
                  ⏳ Mở sau {conLaiGiayPhan2}s
                </span>
              )}
              <span className="px-2.5 py-1 rounded-xl bg-white border border-rose-200 text-rose-900 text-xs font-black">
                {demDaTich([...phanNhom.p2Phat, ...phanNhom.p2Nhap])}/
                {phanNhom.p2Phat.length + phanNhom.p2Nhap.length}
              </span>
            </div>
          )}
        </div>

        {/* 2A: DANH SÁCH CÁC ĐƠN VỊ MÁU ĐÃ PHÁT */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-black uppercase text-rose-800 flex items-center gap-1.5 px-1">
            <Droplets className="w-4 h-4 text-rose-500" />
            <span>
              2A. Danh Sách Các Đơn Vị Máu Đã Phát ({soTuiDaPhat2A} túi •{" "}
              {phanNhom.p2Phat[0]?.id === "CHK_OUT_NONE"
                ? 0
                : phanNhom.p2Phat.length}{" "}
              phiếu)
            </span>
          </div>

          <div
            className={`grid grid-cols-1 ${
              chiXem ? "md:grid-cols-2" : ""
            } gap-2.5`}
          >
            {phanNhom.p2Phat.map((it, idx) => {
              const daTich = Boolean(checkedMap[it.id]);
              const giayCho = !daTich ? conLaiGiayPhan2 : 0;

              if (it.id === "CHK_OUT_NONE" || !it.id.startsWith("CHK_OUT_")) {
                return (
                  <div
                    key={it.id}
                    role={chiXem ? undefined : "button"}
                    tabIndex={chiXem ? undefined : 0}
                    onClick={() => {
                      bamChonMucPhan2(it.id);
                    }}
                    onKeyDown={(e) => {
                      if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        e.stopPropagation();
                        bamChonMucPhan2(it.id);
                      }
                    }}
                    className={`col-span-full rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 transition ${
                      !chiXem
                        ? giayCho > 0
                          ? "cursor-wait"
                          : "cursor-pointer"
                        : ""
                    } ${
                      daTich
                        ? "bg-emerald-50 border-emerald-500"
                        : "bg-white border-rose-200/80"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-sm font-black text-slate-900">
                        {it.tieuDe}
                      </div>
                      <div className="text-xs font-semibold text-slate-500">
                        {it.chiTiet}
                      </div>
                    </div>
                    <NutTickBenPhai
                      daTich={daTich}
                      chiXem={chiXem}
                      demNguocGiay={giayCho}
                    />
                  </div>
                );
              }

              if (it.id.startsWith("CHK_OUT_EXT_")) {
                const tenDonVi = chuanHoaChuoiVN(
                  it.tieuDe.replace(/^Ngoại viện:\s*/i, "")
                ).trim();
                const cols = it.chiTiet.split("|").map((s) => s.trim());
                const tomTatNhom = cols[0] || "";
                const tomTatCP = cols[1] || "";
                const thoiGianNguoiXuat = cols[2] || "";
                const phanPhieu = cols[3] || "Viện Phí";

                const phieuLower = phanPhieu.toLowerCase();
                const dienKey = phieuLower.includes("mượn")
                  ? "MUON"
                  : phieuLower.includes("đổi")
                  ? "DOI"
                  : "NHUONG";

                const dsTuiNgoaiVien =
                  phatNgoaiVienTheoDonViDien.get(`${tenDonVi}__${dienKey}`) ||
                  [];
                const dangMoMa = Boolean(moDanhSachNgoaiVienId[it.id]);

                return (
                  <div
                    key={it.id}
                    role={chiXem ? undefined : "button"}
                    tabIndex={chiXem ? undefined : 0}
                    onClick={() => {
                      bamChonMucPhan2(it.id);
                    }}
                    onKeyDown={(e) => {
                      if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        e.stopPropagation();
                        bamChonMucPhan2(it.id);
                      }
                    }}
                    className={`col-span-full rounded-2xl p-3.5 border-2 transition-all duration-200 shadow-sm space-y-2.5 ${
                      !chiXem
                        ? giayCho > 0
                          ? "cursor-wait"
                          : "cursor-pointer"
                        : ""
                    } ${
                      daTich
                        ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                        : "bg-gradient-to-r from-[#FFF5F7] via-white to-[#FFF7ED] border-rose-200/95 hover:border-rose-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-black text-rose-950 leading-snug orio-vn-name">
                            <Building2 className="w-4 h-4 text-rose-500 shrink-0" />
                            <span>Ngoại viện: {tenDonVi}</span>
                          </span>
                          <span className="px-2.5 py-0.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs font-black shadow-sm shrink-0">
                            {it.soLuongHeThong} túi
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-900 text-[11px] font-black shrink-0">
                            {phanPhieu}
                          </span>
                        </div>

                        <div className="text-xs font-bold text-slate-700 leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {tomTatNhom && (
                            <span className="text-rose-900 font-extrabold">
                              {tomTatNhom}
                            </span>
                          )}
                          {tomTatCP && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="text-indigo-900 font-extrabold">
                                {tomTatCP}
                              </span>
                            </>
                          )}
                          {thoiGianNguoiXuat && (
                            <>
                              <span className="text-slate-300">|</span>
                              <span className="text-slate-600">
                                {thoiGianNguoiXuat}
                              </span>
                            </>
                          )}
                        </div>

                        {dsTuiNgoaiVien.length > 0 && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMoDanhSachNgoaiVienId((prev) => ({
                                  ...prev,
                                  [it.id]: !prev[it.id],
                                }));
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-black shadow-sm transition"
                            >
                              {dangMoMa ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {dangMoMa
                                  ? "Thu gọn danh sách mã túi"
                                  : `Xem chi tiết ${dsTuiNgoaiVien.length} mã túi đã xuất`}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      <NutTickBenPhai
                        daTich={daTich}
                        chiXem={chiXem}
                        demNguocGiay={giayCho}
                      />
                    </div>

                    {dangMoMa && dsTuiNgoaiVien.length > 0 && (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                        className="p-2.5 rounded-xl bg-white border border-rose-200 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto"
                      >
                        {dsTuiNgoaiVien.map((bag) => {
                          const caBag = xacDinhCaTrucTuThoiGian(
                            bag.thoiGianXuat,
                            banGiaoCa,
                            ngayBC
                          );
                          const caBadge = THONG_TIN_4_CA[caBag];
                          const gioBag = (bag.thoiGianXuat || "").slice(11, 16);
                          return (
                            <div
                              key={bag.maTuiMau}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50/60 border border-rose-100 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-mono font-black text-slate-900 truncate">
                                  {bag.maTuiMau}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${caBadge.badgeClass}`}
                                >
                                  {caBadge.nhanNgan}
                                </span>
                              </div>
                              <span className="font-bold text-slate-700 shrink-0">
                                {chuanHoaLoaiChePham(bag.loaiChePham)}{" "}
                                {bag.theTich}ml •{" "}
                                <strong className="text-rose-600">
                                  {bag.nhomMau}
                                </strong>
                                {gioBag ? (
                                  <span className="text-slate-400 ml-1">
                                    ({gioBag})
                                  </span>
                                ) : null}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const maTui = it.id.replace("CHK_OUT_", "").trim().toUpperCase();
              const tuiLive = banDoTuiTheoMa.get(maTui);
              const cols = it.chiTiet.split("|");
              const titleParts = it.tieuDe.split("•").map((s) => s.trim());

              const tenBN = chuanHoaChuoiVN(
                tuiLive
                  ? tuiLive.hoTenMaBN || tuiLive.donViNhan || "Không rõ BN"
                  : titleParts[0] || "Không rõ BN"
              );
              const nhomCap = tuiLive
                ? `${tuiLive.nhomMau} → ${tuiLive.nhomMauBN || "?"}`
                : (cols[0] || "").replace("→", " → ");
              const caPhatSo: SoCaTruc = tuiLive
                ? xacDinhCaTrucTuThoiGian(
                    tuiLive.thoiGianXuat,
                    banGiaoCa,
                    ngayBC
                  )
                : chuanHoaSoCaHopLe(Number(cols[1] || 1));
              const caStyle = THONG_TIN_4_CA[caPhatSo];
              const chePhamStr = tuiLive
                ? `${chuanHoaLoaiChePham(tuiLive.loaiChePham)} ${
                    tuiLive.theTich
                  }ml`
                : cols[2] || "";
              const loaiChePhamRaw = tuiLive
                ? tuiLive.loaiChePham
                : (cols[2] || "KHC").split(" ")[0];
              const phanPhieu = tuiLive
                ? (() => {
                    const px = phanLoaiXuatKhoTui(tuiLive);
                    if (px.loai === "XUAT_CHO_MUON") {
                      return px.daNhanBu ? "Mượn (Đã bù)" : "Cho mượn";
                    }
                    if (px.loai === "XUAT_DOI_TRA") {
                      return px.daNhanBu ? "Đổi trả (Đã bù)" : "Đổi trả";
                    }
                    return tuiLive.phanPhieu;
                  })()
                : cols[3] || "";
              const donViNhan = chuanHoaChuoiVN(
                tuiLive ? tuiLive.donViNhan : cols[4] || ""
              );
              const thoiGianXuatDep = tuiLive
                ? `${tuiLive.thoiGianXuat.slice(11, 19)} • ${dinhDangNgayVN(
                    tuiLive.thoiGianXuat.slice(0, 10)
                  )}`
                : cols[5] || "";
              const nguoiXuatTen = tuiLive
                ? chuyenEmailSangTenNV(tuiLive.nguoiXuat, usersPublic)
                : cols[6] || "";

              return (
                <div
                  key={it.id}
                  role={chiXem ? undefined : "button"}
                  tabIndex={chiXem ? undefined : 0}
                  onClick={() => {
                    bamChonMucPhan2(it.id);
                  }}
                  onKeyDown={(e) => {
                    if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      e.stopPropagation();
                      bamChonMucPhan2(it.id);
                    }
                  }}
                  className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-2.5 transition-all duration-200 shadow-sm ${
                    !chiXem
                      ? giayCho > 0
                        ? "cursor-wait"
                        : "cursor-pointer active:scale-[0.99]"
                      : ""
                  } ${
                    daTich
                      ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                      : "bg-white border-cyan-200/90 hover:border-cyan-400"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-900 text-[10px] font-black shrink-0">
                          #{idx + 1}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-slate-900 uppercase break-words orio-vn-name">
                          {tenBN}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-cyan-800 shrink-0">
                          ({maTui})
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-rose-500 text-white text-[11px] font-black shrink-0">
                        {nhomCap}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 text-[11px]">
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${caStyle.badgeClass}`}
                      >
                        {caStyle.nhanNgan}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${layStylePastelChePham(
                          loaiChePhamRaw
                        )}`}
                      >
                        {chePhamStr}
                      </span>
                      {phanPhieu && (
                        <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-900 text-[10px] font-black">
                          {phanPhieu}
                        </span>
                      )}
                      <span className="font-extrabold text-slate-800 break-words ml-0.5 orio-vn-name">
                        • {donViNhan}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1 text-cyan-900 font-black bg-cyan-50 px-2 py-0.5 rounded-lg border border-cyan-200/80">
                        <Clock className="w-3 h-3 text-cyan-600 shrink-0" />
                        {thoiGianXuatDep}
                      </span>
                      <span className="truncate">
                        Xuất:{" "}
                        <strong className="text-slate-900">
                          {nguoiXuatTen}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <NutTickBenPhai
                    daTich={daTich}
                    chiXem={chiXem}
                    demNguocGiay={giayCho}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* 2B: PHIẾU NHẬP KHO PHÂN TÁCH PASTEL THEO NGUỒN • CHẾ PHẨM • THỂ TÍCH & NHẬN MÁU TRẢ BÙ */}
        {phanNhom.p2Nhap.length > 0 && (
          <div className="space-y-2.5 pt-2 border-t border-rose-200/70">
            <div className="text-[11px] font-black uppercase text-sky-900 flex items-center gap-1.5 px-1">
              <PackagePlus className="w-4 h-4 text-sky-600" />
              <span>
                2B. Đối Chiếu Phiếu Nhập Kho (07:00 ngày{" "}
                {dinhDangNgayVN(ngayBC)})
              </span>
            </div>

            <div className="space-y-3">
              {cauTruc2B.mucTrong.map((it) => {
                const daTich = Boolean(checkedMap[it.id]);
                const giayCho = !daTich ? conLaiGiayPhan2 : 0;
                return (
                  <div
                    key={it.id}
                    role={chiXem ? undefined : "button"}
                    tabIndex={chiXem ? undefined : 0}
                    onClick={() => {
                      bamChonMucPhan2(it.id);
                    }}
                    onKeyDown={(e) => {
                      if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        e.stopPropagation();
                        bamChonMucPhan2(it.id);
                      }
                    }}
                    className={`rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 transition ${
                      !chiXem
                        ? giayCho > 0
                          ? "cursor-wait"
                          : "cursor-pointer"
                        : ""
                    } ${
                      daTich
                        ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                        : "bg-gradient-to-r from-[#F0F9FF] via-white to-[#ECFEFF] border-sky-200"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-black text-sky-950">
                        {chuanHoaChuoiVN(it.tieuDe)}
                      </div>
                      <div className="text-xs font-bold text-slate-600">
                        {it.chiTiet}
                      </div>
                    </div>
                    <NutTickBenPhai
                      daTich={daTich}
                      chiXem={chiXem}
                      demNguocGiay={giayCho}
                    />
                  </div>
                );
              })}

              {cauTruc2B.nhomPhieuNhapTheoNguon.map((nhomNguon) => {
                const soDaTichTrongNguon = demDaTich(nhomNguon.items);
                const tatCaDaTich =
                  !chiXem &&
                  nhomNguon.items.length > 0 &&
                  soDaTichTrongNguon === nhomNguon.items.length;
                const tatCaDangMo =
                  nhomNguon.items.length > 0 &&
                  nhomNguon.items.every((x) => Boolean(moDanhSachNhapId[x.id]));

                const toggleMoTatCaTrongNguon = (): void => {
                  const nextVal = !tatCaDangMo;
                  setMoDanhSachNhapId((prev) => {
                    const next = { ...prev };
                    for (const x of nhomNguon.items) {
                      next[x.id] = nextVal;
                    }
                    return next;
                  });
                };

                return (
                  <div
                    key={nhomNguon.tenNguon}
                    className={`rounded-3xl p-3.5 sm:p-4 border-2 shadow-sm space-y-3 transition-all ${
                      tatCaDaTich
                        ? "bg-emerald-50/80 border-emerald-400"
                        : "bg-gradient-to-br from-[#F0F9FF] via-white to-[#ECFEFF] border-sky-200/95"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky-200/70">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Building2 className="w-4 h-4 text-sky-700 shrink-0" />
                        <span className="text-sm sm:text-base font-black text-sky-950 orio-vn-name">
                          Phiếu nhập: {nhomNguon.tenNguon}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-xl bg-sky-600 text-white text-xs font-black shadow-sm">
                          +{nhomNguon.tongTui} túi
                        </span>
                        {!chiXem && (
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-black border ${
                              tatCaDaTich
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-sky-900 border-sky-200"
                            }`}
                          >
                            {soDaTichTrongNguon}/{nhomNguon.items.length} phiếu
                          </span>
                        )}
                      </div>

                      {nhomNguon.items.length >= 2 && (
                        <button
                          type="button"
                          onClick={toggleMoTatCaTrongNguon}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-white hover:bg-sky-100 border border-sky-300 text-sky-900 text-[11px] font-black shadow-xs transition"
                        >
                          {tatCaDangMo ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {tatCaDangMo
                              ? "Thu gọn tất cả phân khu"
                              : `Mở tất cả phân khu mã túi (${nhomNguon.tongTui})`}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {nhomNguon.items.map((it) => {
                        const daTich = Boolean(checkedMap[it.id]);
                        const giayCho = !daTich ? conLaiGiayPhan2 : 0;
                        const { tenNguon, nhanChePham } = tachTieuDePhieuNhap(
                          it.tieuDe
                        );
                        const loaiCpGoc = (nhanChePham || "KHC")
                          .replace(/\s+\d+\s*m?l$/i, "")
                          .trim();
                        const styleCp = layStylePhanKhuNhapPastel(loaiCpGoc);

                        const partsChiTiet = it.chiTiet
                          .split("|")
                          .map((s) => s.trim());
                        const tomTatNhom = partsChiTiet[0] || "";
                        const thongTinGioNguoi = partsChiTiet[1] || "";

                        const dsTuiItem = nhanChePham
                          ? nhapMoiTheoNguonVaCp.get(
                              `${tenNguon}__${nhanChePham.toUpperCase()}`
                            ) || []
                          : nhapMoiTheoNguon.get(tenNguon) || [];
                        const nhomPhanKhu =
                          gomTuiTheoChePhamVaTheTich(dsTuiItem);
                        const dangMoMa = Boolean(moDanhSachNhapId[it.id]);

                        return (
                          <div
                            key={it.id}
                            role={chiXem ? undefined : "button"}
                            tabIndex={chiXem ? undefined : 0}
                            onClick={() => {
                              bamChonMucPhan2(it.id);
                            }}
                            onKeyDown={(e) => {
                              if (
                                !chiXem &&
                                (e.key === "Enter" || e.key === " ")
                              ) {
                                e.preventDefault();
                                e.stopPropagation();
                                bamChonMucPhan2(it.id);
                              }
                            }}
                            className={`rounded-2xl p-3 border-2 transition-all duration-200 shadow-xs space-y-2.5 ${
                              !chiXem
                                ? giayCho > 0
                                  ? "cursor-wait"
                                  : "cursor-pointer active:scale-[0.995]"
                                : ""
                            } ${
                              daTich
                                ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                                : styleCp.cardSoft
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-lg text-xs font-black shadow-xs ${styleCp.headerBadge}`}
                                  >
                                    {nhanChePham || "Tổng hợp"} (
                                    {it.soLuongHeThong} túi)
                                  </span>
                                  <span
                                    className={`font-black ${styleCp.titleText}`}
                                  >
                                    {tomTatNhom}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-slate-600">
                                  {thongTinGioNguoi && (
                                    <span className="orio-vn-name">
                                      {thongTinGioNguoi}
                                    </span>
                                  )}
                                  {dsTuiItem.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setMoDanhSachNhapId((prev) => ({
                                          ...prev,
                                          [it.id]: !prev[it.id],
                                        }));
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-[11px] font-black shadow-xs transition"
                                    >
                                      {dangMoMa ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                      <span>
                                        {dangMoMa
                                          ? "Thu gọn danh sách mã túi"
                                          : `Xem ${dsTuiItem.length} mã túi ${
                                              nhanChePham || ""
                                            }`}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <NutTickBenPhai
                                daTich={daTich}
                                chiXem={chiXem}
                                demNguocGiay={giayCho}
                              />
                            </div>

                            {dangMoMa && nhomPhanKhu.length > 0 && (
                              <KhungPhanKhuMaTuiPastel nhomList={nhomPhanKhu} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {cauTruc2B.mucTraBu.map((it) => {
                const daTich = Boolean(checkedMap[it.id]);
                const giayCho = !daTich ? conLaiGiayPhan2 : 0;
                const laBuDoi = it.id === "CHK_IN_BU_DOI";
                const dsBu = laBuDoi ? traBuDoiTrongNgay : traBuMuonTrongNgay;
                const nhomPhanKhuBu = gomTuiTheoChePhamVaTheTich(dsBu);
                const dangMoMa = Boolean(moDanhSachNhapId[it.id]);
                const partsChiTiet = it.chiTiet.split("|").map((s) => s.trim());

                return (
                  <div
                    key={it.id}
                    role={chiXem ? undefined : "button"}
                    tabIndex={chiXem ? undefined : 0}
                    onClick={() => {
                      bamChonMucPhan2(it.id);
                    }}
                    onKeyDown={(e) => {
                      if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        e.stopPropagation();
                        bamChonMucPhan2(it.id);
                      }
                    }}
                    className={`rounded-3xl p-3.5 border-2 transition-all duration-200 shadow-sm space-y-2.5 ${
                      !chiXem
                        ? giayCho > 0
                          ? "cursor-wait"
                          : "cursor-pointer"
                        : ""
                    } ${
                      daTich
                        ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                        : laBuDoi
                        ? "bg-gradient-to-r from-[#FDF4FF] via-white to-[#FAE8FF]/70 border-fuchsia-300"
                        : "bg-gradient-to-r from-[#F5F3FF] via-white to-[#EDE9FE]/70 border-violet-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Repeat2
                            className={`w-4 h-4 shrink-0 ${
                              laBuDoi ? "text-fuchsia-600" : "text-violet-600"
                            }`}
                          />
                          <span
                            className={`text-sm font-black ${
                              laBuDoi ? "text-fuchsia-950" : "text-violet-950"
                            }`}
                          >
                            {chuanHoaChuoiVN(it.tieuDe)}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-xl text-white text-xs font-black ${
                              laBuDoi ? "bg-fuchsia-600" : "bg-violet-600"
                            }`}
                          >
                            +{it.soLuongHeThong} túi bù
                          </span>
                        </div>

                        <div className="text-xs font-extrabold text-slate-800">
                          {partsChiTiet[0] || it.chiTiet}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-slate-600">
                          {partsChiTiet[1] && (
                            <span className="orio-vn-name">
                              {partsChiTiet[1]}
                            </span>
                          )}
                          {dsBu.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMoDanhSachNhapId((prev) => ({
                                  ...prev,
                                  [it.id]: !prev[it.id],
                                }));
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-white hover:bg-violet-50 border border-violet-300 text-violet-900 text-[11px] font-black shadow-xs transition"
                            >
                              {dangMoMa ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {dangMoMa
                                  ? "Thu gọn danh sách mã túi bù"
                                  : `Xem ${dsBu.length} mã túi trả bù`}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      <NutTickBenPhai
                        daTich={daTich}
                        chiXem={chiXem}
                        demNguocGiay={giayCho}
                      />
                    </div>

                    {dangMoMa && nhomPhanKhuBu.length > 0 && (
                      <KhungPhanKhuMaTuiPastel
                        nhomList={nhomPhanKhuBu}
                        hienMaGocTraBu={true}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ==================== PHẦN 3: KHỚP SỐ LIỆU TỔNG HỢP BM.02.XN.QTKT.219 ==================== */}
      {phanNhom.p3Bm02.length > 0 && (
        <section className="rounded-[26px] p-3.5 sm:p-4 bg-gradient-to-br from-[#FFFBEB] via-[#FFFFFF] to-[#FEF3C7]/70 border-2 border-amber-300/90 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black uppercase shadow-sm">
                Phần 3
              </span>
              <div>
                <h4 className="text-xs sm:text-sm font-black uppercase text-amber-950">
                  Khớp Số Liệu Tổng Hợp BM.02.XN.QTKT.219
                </h4>
                <p className="text-[11px] font-bold text-amber-800">
                  Số liệu đối chiếu trực tiếp để điền mẫu giấy A5 cuối Ca 4
                </p>
              </div>
            </div>
            {!chiXem && (
              <span className="px-2.5 py-1 rounded-xl bg-white border border-amber-200 text-amber-900 text-xs font-black">
                {demDaTich(phanNhom.p3Bm02)}/{phanNhom.p3Bm02.length}
              </span>
            )}
          </div>

          {phanNhom.p3Bm02.map((it) => {
            const daTich = Boolean(checkedMap[it.id]);
            const lines = it.chiTiet
              .split("|")
              .map((s) => s.trim())
              .filter(Boolean);

            return (
              <div
                key={it.id}
                role={chiXem ? undefined : "button"}
                tabIndex={chiXem ? undefined : 0}
                onClick={() => {
                  bamChonMucThuong(it.id);
                }}
                onKeyDown={(e) => {
                  if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    bamChonMucThuong(it.id);
                  }
                }}
                className={`rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 transition-all duration-200 shadow-sm ${
                  !chiXem ? "cursor-pointer active:scale-[0.99]" : ""
                } ${
                  daTich
                    ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                    : "bg-white border-amber-300"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-sm font-black text-amber-950">
                      {it.tieuDe}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {lines.map((ln) => (
                      <span
                        key={ln}
                        className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-950"
                      >
                        {ln}
                      </span>
                    ))}
                  </div>
                </div>

                <NutTickBenPhai daTich={daTich} chiXem={chiXem} />
              </div>
            );
          })}
        </section>
      )}

      {/* ==================== PHẦN 4: NHIỆT ĐỘ TỦ & VẬT TƯ HÓA CHẤT ==================== */}
      {phanNhom.p4VatTu.length > 0 && (
        <section className="rounded-[26px] p-3.5 sm:p-4 bg-gradient-to-br from-[#F5F3FF] via-[#FFFFFF] to-[#EEF2FF] border-2 border-indigo-200/90 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 text-white text-xs font-black uppercase shadow-sm">
                Phần 4
              </span>
              <div>
                <h4 className="text-xs sm:text-sm font-black uppercase text-indigo-950">
                  Nhiệt Độ Tủ Máu &amp; Vật Tư Tiêu Hao, Hóa Chất
                </h4>
                <p className="text-[11px] font-bold text-indigo-800">
                  Đảm bảo điều kiện bảo quản chuẩn &amp; sẵn sàng sinh phẩm cho
                  ca sau
                </p>
              </div>
            </div>
            {!chiXem && (
              <span className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 text-indigo-900 text-xs font-black">
                {demDaTich(phanNhom.p4VatTu)}/{phanNhom.p4VatTu.length}
              </span>
            )}
          </div>

          <div
            className={`grid grid-cols-1 ${
              chiXem ? "md:grid-cols-2" : ""
            } gap-2.5`}
          >
            {phanNhom.p4VatTu.map((it) => {
              const daTich = Boolean(checkedMap[it.id]);
              const laNhietDo = it.id === "CHK_NHIET_DO_TU";

              return (
                <div
                  key={it.id}
                  role={chiXem ? undefined : "button"}
                  tabIndex={chiXem ? undefined : 0}
                  onClick={() => {
                    bamChonMucThuong(it.id);
                  }}
                  onKeyDown={(e) => {
                    if (!chiXem && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      e.stopPropagation();
                      bamChonMucThuong(it.id);
                    }
                  }}
                  className={`rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 transition-all duration-200 shadow-sm ${
                    !chiXem ? "cursor-pointer active:scale-[0.99]" : ""
                  } ${
                    daTich
                      ? "bg-emerald-50/95 border-emerald-500 ring-2 ring-emerald-200/70"
                      : "bg-white border-indigo-200"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                        laNhietDo
                          ? "bg-gradient-to-br from-sky-500 to-cyan-500 text-white"
                          : "bg-gradient-to-br from-violet-500 to-indigo-500 text-white"
                      }`}
                    >
                      {laNhietDo ? (
                        <Thermometer className="w-5 h-5" />
                      ) : (
                        <FlaskConical className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-black text-slate-900">
                        {it.tieuDe}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 leading-relaxed">
                        {it.chiTiet}
                      </div>
                    </div>
                  </div>

                  <NutTickBenPhai daTich={daTich} chiXem={chiXem} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== MODAL XÁC THỰC QUÉT / NHẬP 1 TÚI MÁU PHẦN 1 (CHỈ BÀN GIAO 2 ĐT) ==================== */}
      {!chiXem && !boQuaQuetTuiPhan1 && mucChoQuet && !moCameraTon && (
        <div
          onClick={() => {
            if (!dangTraCuuCloud) {
              setMucChoQuet(null);
              setLoiQuetTon("");
              setPhanHoiCameraTon(null);
            }
          }}
          className="no-print fixed inset-0 z-[71] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => {
              e.stopPropagation();
            }}
            className="bg-white rounded-[28px] max-w-md w-full p-5 border-2 border-emerald-400 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <ScanBarcode className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-black uppercase text-slate-900">
                    Xác Thực Tủ Máu Thực Tế
                  </h4>
                  <p className="text-[11px] font-bold text-emerald-800 truncate">
                    {mucChoQuet.tieuDe} ({mucChoQuet.soLuongHeThong} túi tồn)
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={dangTraCuuCloud}
                onClick={() => {
                  setMucChoQuet(null);
                  setLoiQuetTon("");
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {thongSoMucChoQuet && (
              <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs font-bold text-emerald-950 space-y-1">
                <div>
                  Quét mã QR/Barcode hoặc nhập mã <strong>1 túi bất kỳ</strong>{" "}
                  trong tủ thỏa đủ 3 tiêu chuẩn:
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-[11px] font-black">
                    Chế phẩm: {thongSoMucChoQuet.loaiChePham}
                  </span>
                  {thongSoMucChoQuet.theTich && (
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-[11px] font-black">
                      Thể tích: {thongSoMucChoQuet.theTich}mL
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] font-black">
                    Nhóm: {thongSoMucChoQuet.nhomMau}
                  </span>
                </div>
              </div>
            )}

            {dangTraCuuCloud && (
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-300 text-sky-900 text-xs font-bold flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-sky-600 animate-spin shrink-0" />
                <span>
                  Đang đối chiếu trực tiếp mã túi mới nhập trên Google Sheet...
                </span>
              </div>
            )}

            {loiQuetTon && !dangTraCuuCloud && (
              <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 text-xs font-bold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{loiQuetTon}</span>
              </div>
            )}

            <button
              type="button"
              disabled={dangTraCuuCloud}
              onClick={() => {
                moKhoaAmThanhYKhoa();
                setLoiQuetTon("");
                setPhanHoiCameraTon(null);
                setMoCameraTon(true);
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-orange-500 hover:opacity-95 disabled:opacity-50 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              <Camera className="w-5 h-5" />
              <span>Mở Camera Quét Mã Túi (Chuẩn HD)</span>
            </button>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="block text-[11px] font-black uppercase text-slate-600">
                Hoặc bắn súng quét / nhập tay mã túi máu:
              </label>
              <div className="flex gap-2">
                <input
                  ref={(el) => {
                    inputQuetTonRef.current = el;
                  }}
                  type="text"
                  disabled={dangTraCuuCloud}
                  value={maQuetTonInput}
                  onChange={(e) => {
                    setMaQuetTonInput(e.target.value);
                    if (loiQuetTon) setLoiQuetTon("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      void xuLyQuetHoacNhapMaTon(maQuetTonInput);
                    }
                  }}
                  placeholder="Quét QR 8 trường hoặc gõ CD26-..."
                  className="flex-1 px-3.5 py-2.5 rounded-2xl border-2 border-emerald-300 focus:border-emerald-500 bg-emerald-50/30 focus:bg-white text-xs font-black uppercase focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={dangTraCuuCloud || !maQuetTonInput.trim()}
                  onClick={() => {
                    void xuLyQuetHoacNhapMaTon(maQuetTonInput);
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black uppercase flex items-center gap-1 shrink-0 shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" /> Khớp
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CAMERA QUÉT TÚI PHẦN 1 — CHỈ BÀN GIAO 2 ĐT */}
      {!chiXem && !boQuaQuetTuiPhan1 && mucChoQuet && (
        <MayQuetMaVach
          dangMo={moCameraTon}
          tieuDe={`Quét Xác Thực Tủ: ${mucChoQuet.tieuDe}`}
          moTa="Soi vào QR 8 trường hoặc Barcode 1D trên túi máu thật trong tủ — hỗ trợ Đèn Flash, Zoom & Chụp Ảnh Macro 12MP."
          cheDoLienTuc={true}
          cheDoMacDinh="QR"
          tatAmMacDinh={true}
          thongBaoPhanHoi={phanHoiCameraTon}
          onQuetThanhCong={(code) => {
            void xuLyQuetHoacNhapMaTon(code);
          }}
          onDong={() => {
            setMoCameraTon(false);
          }}
        />
      )}
    </div>
  );
}

export default DanhSachChecklist4Phan;
