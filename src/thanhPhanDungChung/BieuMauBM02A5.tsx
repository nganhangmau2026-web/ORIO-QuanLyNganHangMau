/**
 * ============================================================================
 *  COMPONENT DÙNG CHUNG: BIỂU MẪU BM.02.XN.QTKT.219 (1 TRANG A5 DỌC — V4.3.4-LTS)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.3.4-LTS (ORIO-ARCH V2 — Chống Mất Bản Chụp >2.400B & Khóa In Sớm):
 *    1. Khi pendingBm02.snapshot bị cắt gọn (>2.400B PropertiesService), tự động
 *       đọc lại bản chụp nguyên bản Ca 4 từ banGiaoCa RAM qua docSnapshotBM02TuBanGiao
 *       (0 lượt đọc Sheet thừa trên Mobile, 0 thay đổi KieuDuLieu.ts)
 *    2. Tạm khóa nút In trong 1–2 giây đầu nếu !daDongBoLanDau && chưa có bản chụp
 *       đầy đủ — chống User bấm mất lượt in 1/1 duy nhất ra tờ giấy toàn số 0
 *    3. Đổi sang import type { ReactNode } sạch 0 lỗi TS6133 (Vercel strict)
 *  - Bảo toàn 100%: Nguyên bản khổ A5 dọc BM.02.XN.QTKT.219, khóa nguyên tử 1/1
 *    lượt in User (op: "mark_bm02_printed" + print:hidden) & toàn quyền in Admin
 * ============================================================================
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Printer,
  RefreshCw,
  X,
} from "lucide-react";
import { thucThiInTheoKhoGiay } from "../cauHinh/HangSoHeThong";
import type {
  DuLieuBieuMauBM02,
  SoLieuNhomMauBM02,
  TrangThaiXemTruocBM02,
} from "../cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import { useBoNhoUngDung } from "../dichVu/BoNhoUngDung";
import {
  chuanHoaChuoiVN,
  dinhDangNgayVN,
  layThanhPhanGioVN,
  pad2,
} from "../dichVu/KetNoiApi";
import {
  docSnapshotBM02TuBanGiao,
  tinhSoLieuBM02TheoNgay,
} from "../dichVu/TinhToanBaoCao";

function hienSo(n: number): string {
  return n > 0 ? String(n) : "";
}

function dinhDangGioInBM02(ms?: number): string {
  if (!ms || ms <= 0) return "";
  const p = layThanhPhanGioVN(new Date(ms));
  return `${pad2(p.hour)}:${pad2(p.minute)} (${pad2(p.day)}/${pad2(p.month)})`;
}

function tachNgayThangNamNgan(ngayVN: string): [string, string, string] {
  const parts = ngayVN.split("/");
  if (parts.length === 3) {
    return [parts[0], parts[1], parts[2].slice(-2)];
  }
  return ["..", "..", ".."];
}

function rutGonTenBenhVienBM02(ten: string): string {
  const clean = chuanHoaChuoiVN(ten || "").trim();
  if (!clean) return "";
  return clean
    .replace(/^bệnh\s+viện\s+đa\s+khoa\s+khu\s+vực\s+/i, "")
    .replace(/^bệnh\s+viện\s+đa\s+khoa\s+huyện\s+/i, "")
    .replace(/^bệnh\s+viện\s+đa\s+khoa\s+tư\s+nhân\s+/i, "")
    .replace(/^bệnh\s+viện\s+đa\s+khoa\s+/i, "")
    .replace(/^bệnh\s+viện\s+chuyên\s+khoa\s+/i, "")
    .replace(/^bệnh\s+viện\s+/i, "")
    .replace(/^trung\s+tâm\s+y\s+tế\s+khu\s+vực\s+/i, "")
    .replace(/^trung\s+tâm\s+y\s+tế\s+huyện\s+/i, "")
    .replace(/^trung\s+tâm\s+y\s+tế\s+/i, "")
    .replace(/^bvđk\s+kv\s+/i, "")
    .replace(/^bvđk\s+/i, "")
    .replace(/^ttyt\s+/i, "")
    .replace(/^bv\s+/i, "")
    .trim();
}

export interface BanInBM02A5Props {
  duLieu: DuLieuBieuMauBM02;
  ngayXuatHienTai: string;
}

export function BanInBM02A5({ duLieu, ngayXuatHienTai }: BanInBM02A5Props) {
  const [tuNgayD, tuNgayM, tuNgayY] = tachNgayThangNamNgan(duLieu.tuNgay);
  const [denNgayD, denNgayM, denNgayY] = tachNgayThangNamNgan(duLieu.denNgay);
  const [tuGioH, tuGioP] = (duLieu.tuGio || "07:00").split(":");
  const [denGioH, denGioP] = (duLieu.denGio || "07:00").split(":");

  const dsBenhVienNgoai = useMemo(() => {
    const rows = [...duLieu.benhVienNgoai];
    while (rows.length < 3) {
      rows.push({
        tenDonVi: "",
        tm250: 0,
        tm350: 0,
        tm450: 0,
        cr250: 0,
        cr350: 0,
        cr450: 0,
        noPhieu: "",
      });
    }
    return rows;
  }, [duLieu.benhVienNgoai]);

  const cheDoNenGon = dsBenhVienNgoai.length > 5;

  const render3Cot = (o: SoLieuNhomMauBM02): ReactNode => (
    <>
      <td className="bm02-td text-center font-bold">{hienSo(o.theTich250)}</td>
      <td className="bm02-td text-center font-bold">{hienSo(o.theTich350)}</td>
      <td className="bm02-td text-center font-bold">{hienSo(o.theTich450)}</td>
    </>
  );

  return (
    <div
      className={`bm02-a5-sheet bg-white text-black mx-auto shadow-md border border-slate-300 ${
        cheDoNenGon ? "bm02-compact" : ""
      }`}
    >
      <style>{`
        .bm02-a5-sheet {
          width: 138mm;
          min-height: 196mm;
          padding: 4mm 4.5mm 3mm 4.5mm;
          box-sizing: border-box;
          font-family: "Times New Roman", Times, serif;
          color: #000000;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .bm02-table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
        }
        .bm02-th,
        .bm02-td {
          border: 0.8pt solid #000000;
          padding: 1.5px 2px;
          font-size: 8pt;
          line-height: 1.15;
          vertical-align: middle;
          word-wrap: break-word;
        }
        .bm02-compact .bm02-th,
        .bm02-compact .bm02-td {
          padding: 1px 1.5px;
          font-size: 7.4pt;
          line-height: 1.08;
        }
        .bm02-th {
          font-weight: 700;
          text-align: center;
        }
        @media print {
          .bm02-a5-sheet {
            width: 100% !important;
            max-width: 138mm !important;
            min-height: 196mm !important;
            border: none !important;
            box-shadow: none !important;
            margin: 0 auto !important;
            padding: 1mm 2mm !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      <div>
        <div className="flex items-end justify-between border-b border-black pb-1 mb-2 text-[9.5pt] font-bold">
          <span>Biên bản bàn giao hằng ngày</span>
          <span>BM.02.XN.QTKT.219</span>
        </div>

        <div className="text-center font-bold text-[11pt] leading-tight mb-1.5">
          Từ {Number(tuGioH)} giờ {tuGioP || "00"} ngày {tuNgayD}/{tuNgayM}/
          {tuNgayY} đến {Number(denGioH)} giờ {denGioP || "00"} ngày {denNgayD}/
          {denNgayM}/{denNgayY}
        </div>

        <div className="text-center font-bold text-[9.5pt] uppercase mb-0.5">
          PHÂN LOẠI THEO NHÓM MÁU
        </div>
        <table className="bm02-table mb-1.5">
          <thead>
            <tr>
              <th className="bm02-th w-[14%]" />
              <th className="bm02-th" colSpan={3}>
                A
              </th>
              <th className="bm02-th" colSpan={3}>
                B
              </th>
              <th className="bm02-th" colSpan={3}>
                O
              </th>
              <th className="bm02-th" colSpan={3}>
                AB
              </th>
              <th className="bm02-th w-[7%]" rowSpan={2}>
                TC
              </th>
              <th className="bm02-th w-[7%]" rowSpan={2}>
                HT
              </th>
            </tr>
            <tr>
              <th className="bm02-th text-left">Thể tích</th>
              <th className="bm02-th text-[7pt]">250</th>
              <th className="bm02-th text-[7pt]">350</th>
              <th className="bm02-th text-[7pt]">450</th>
              <th className="bm02-th text-[7pt]">250</th>
              <th className="bm02-th text-[7pt]">350</th>
              <th className="bm02-th text-[7pt]">450</th>
              <th className="bm02-th text-[7pt]">250</th>
              <th className="bm02-th text-[7pt]">350</th>
              <th className="bm02-th text-[7pt]">450</th>
              <th className="bm02-th text-[7pt]">250</th>
              <th className="bm02-th text-[7pt]">350</th>
              <th className="bm02-th text-[7pt]">450</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="bm02-td font-bold">Máu phát</td>
              {render3Cot(duLieu.phatTheoNhom.A)}
              {render3Cot(duLieu.phatTheoNhom.B)}
              {render3Cot(duLieu.phatTheoNhom.O)}
              {render3Cot(duLieu.phatTheoNhom.AB)}
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.phatTheoNhom.TC)}
              </td>
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.phatTheoNhom.HT)}
              </td>
            </tr>
            <tr>
              <td className="bm02-td font-bold">Máu tồn</td>
              {render3Cot(duLieu.tonTheoNhom.A)}
              {render3Cot(duLieu.tonTheoNhom.B)}
              {render3Cot(duLieu.tonTheoNhom.O)}
              {render3Cot(duLieu.tonTheoNhom.AB)}
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.tonTheoNhom.TC)}
              </td>
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.tonTheoNhom.HT)}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="text-center font-bold text-[9pt] mb-0.5">
          Phân Loại Theo Túi Máu
        </div>
        <table className="bm02-table mb-1.5">
          <thead>
            <tr>
              <th className="bm02-th w-[14%]" />
              <th className="bm02-th" colSpan={6}>
                TM-HN-CD....
              </th>
              <th className="bm02-th" colSpan={6}>
                CHỢ RẪY
              </th>
              <th className="bm02-th w-[7%]" rowSpan={2}>
                TC
              </th>
              <th className="bm02-th w-[7%]" rowSpan={2}>
                HT
              </th>
            </tr>
            <tr>
              <th className="bm02-th text-left">Thể tích</th>
              <th className="bm02-th" colSpan={2}>
                250
              </th>
              <th className="bm02-th" colSpan={2}>
                350
              </th>
              <th className="bm02-th" colSpan={2}>
                450
              </th>
              <th className="bm02-th" colSpan={2}>
                250
              </th>
              <th className="bm02-th" colSpan={2}>
                350
              </th>
              <th className="bm02-th" colSpan={2}>
                450
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="bm02-td font-bold">Máu phát</td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.phatTheoNguon.tm.theTich250)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.phatTheoNguon.tm.theTich350)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.phatTheoNguon.tm.theTich450)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.phatTheoNguon.cr.theTich250)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.phatTheoNguon.cr.theTich350)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.phatTheoNguon.cr.theTich450)}
              </td>
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.phatTheoNguon.TC)}
              </td>
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.phatTheoNguon.HT)}
              </td>
            </tr>
            <tr>
              <td className="bm02-td font-bold">Máu tồn</td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.tonTheoNguon.tm.theTich250)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.tonTheoNguon.tm.theTich350)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.tonTheoNguon.tm.theTich450)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.tonTheoNguon.cr.theTich250)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.tonTheoNguon.cr.theTich350)}
              </td>
              <td className="bm02-td text-center font-bold" colSpan={2}>
                {hienSo(duLieu.tonTheoNguon.cr.theTich450)}
              </td>
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.tonTheoNguon.TC)}
              </td>
              <td className="bm02-td text-center font-bold">
                {hienSo(duLieu.tonTheoNguon.HT)}
              </td>
            </tr>
            <tr>
              <td className="bm02-td font-bold" rowSpan={3}>
                Phân Phiếu
              </td>
              <th className="bm02-th" colSpan={3}>
                VP
              </th>
              <th className="bm02-th" colSpan={3}>
                BH
              </th>
              <th className="bm02-th" colSpan={3}>
                VP
              </th>
              <th className="bm02-th" colSpan={3}>
                BH
              </th>
              <td className="bm02-td" rowSpan={3} />
              <td className="bm02-td" rowSpan={3} />
            </tr>
            <tr>
              <th className="bm02-th text-[6.5pt]">250</th>
              <th className="bm02-th text-[6.5pt]">350</th>
              <th className="bm02-th text-[6.5pt]">450</th>
              <th className="bm02-th text-[6.5pt]">250</th>
              <th className="bm02-th text-[6.5pt]">350</th>
              <th className="bm02-th text-[6.5pt]">450</th>
              <th className="bm02-th text-[6.5pt]">250</th>
              <th className="bm02-th text-[6.5pt]">350</th>
              <th className="bm02-th text-[6.5pt]">450</th>
              <th className="bm02-th text-[6.5pt]">250</th>
              <th className="bm02-th text-[6.5pt]">350</th>
              <th className="bm02-th text-[6.5pt]">450</th>
            </tr>
            <tr>
              {render3Cot(duLieu.phanPhieu.tmVP)}
              {render3Cot(duLieu.phanPhieu.tmBH)}
              {render3Cot(duLieu.phanPhieu.crVP)}
              {render3Cot(duLieu.phanPhieu.crBH)}
            </tr>
          </tbody>
        </table>

        <div className="text-center font-bold text-[9pt] mb-0.5">
          Bệnh Viện Ngoài
        </div>
        <table className="bm02-table mb-2">
          <thead>
            <tr>
              <th className="bm02-th w-[22%]" rowSpan={2}>
                Tên đơn vị
              </th>
              <th className="bm02-th" colSpan={3}>
                TM-HN-CD...
              </th>
              <th className="bm02-th" colSpan={3}>
                CHỢ RẪY
              </th>
              <th className="bm02-th w-[14%]" rowSpan={2}>
                Nợ phiếu
              </th>
            </tr>
            <tr>
              <th className="bm02-th text-[7pt]">250</th>
              <th className="bm02-th text-[7pt]">350</th>
              <th className="bm02-th text-[7pt]">450</th>
              <th className="bm02-th text-[7pt]">250</th>
              <th className="bm02-th text-[7pt]">350</th>
              <th className="bm02-th text-[7pt]">450</th>
            </tr>
          </thead>
          <tbody>
            {dsBenhVienNgoai.map((bv, i) => (
              <tr
                key={`${bv.tenDonVi}_${i}`}
                className={cheDoNenGon ? "h-[14px]" : "h-[16px]"}
              >
                <td className="bm02-td text-[7.5pt] leading-tight whitespace-normal">
                  {rutGonTenBenhVienBM02(bv.tenDonVi)}
                </td>
                <td className="bm02-td text-center font-bold">
                  {hienSo(bv.tm250)}
                </td>
                <td className="bm02-td text-center font-bold">
                  {hienSo(bv.tm350)}
                </td>
                <td className="bm02-td text-center font-bold">
                  {hienSo(bv.tm450)}
                </td>
                <td className="bm02-td text-center font-bold">
                  {hienSo(bv.cr250)}
                </td>
                <td className="bm02-td text-center font-bold">
                  {hienSo(bv.cr350)}
                </td>
                <td className="bm02-td text-center font-bold">
                  {hienSo(bv.cr450)}
                </td>
                <td className="bm02-td text-center">{bv.noPhieu}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table className="bm02-table">
          <thead>
            <tr>
              <th className="bm02-th w-[8%]">STT</th>
              <th className="bm02-th w-[32%]">Nội dung bàn giao</th>
              <th className="bm02-th w-[7%]">Đủ</th>
              <th className="bm02-th w-[9%]">Không đủ</th>
              <th className="bm02-th w-[14%]">Người giao</th>
              <th className="bm02-th w-[14%]">Người nhận</th>
              <th className="bm02-th w-[16%]">Lý do nhận</th>
            </tr>
          </thead>
          <tbody>
            {[
              "Số lượng thực tế trong tủ trữ máu so với số lượng chế phẩm tồn trên phần mềm Quản lý NHM",
              "Số lượng chế phẩm máu (phiếu duyệt, nhập) so với SL chế phẩm xuất nhập trên phần mềm QLNHM",
              "Vật tư tiêu hao, hóa chất tồn trong tủ",
            ].map((noiDung, idx) => {
              const du = duLieu.mucKiemDemDu[idx] ?? true;
              return (
                <tr key={idx} className={cheDoNenGon ? "h-[36px]" : "h-[44px]"}>
                  <td className="bm02-td text-center font-bold">{idx + 1}</td>
                  <td className="bm02-td text-center text-[8pt] leading-snug px-1">
                    {noiDung}
                  </td>
                  <td className="bm02-td text-center text-[11pt]">
                    {du ? "☑" : "☐"}
                  </td>
                  <td className="bm02-td text-center text-[11pt]">
                    {!du ? "☑" : "☐"}
                  </td>
                  <td className="bm02-td text-center text-[7.5pt] font-bold">
                    {chuanHoaChuoiVN(duLieu.nguoiGiao)}
                  </td>
                  <td className="bm02-td text-center text-[7.5pt] font-bold">
                    {chuanHoaChuoiVN(duLieu.nguoiNhan)}
                  </td>
                  <td className="bm02-td text-[7.5pt]">
                    {idx === 0 ? chuanHoaChuoiVN(duLieu.lyDoNhan) : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="text-center font-bold text-[8.5pt] mt-1.5">
          Người kiểm tra
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-black pt-1 mt-3 text-[8pt] italic">
        <span>Ngày xuất: {ngayXuatHienTai}</span>
        <span>Lần ban hành: 01</span>
        <span>Trang 1</span>
      </div>
    </div>
  );
}

/* ============================================================================
 *  HỘP THOẠI XEM TRƯỚC BM.02 A5 SAU KHI CHỐT CA 4
 *  - User: chỉ được in ĐÚNG 1 LẦN DUY NHẤT (khóa nguyên tử trên server + chống Ctrl+P)
 *  - Admin: toàn quyền in mọi thời điểm không giới hạn (có lưu vết AUDIT_LOGS)
 * ============================================================================ */

export function HopThoaiXemTruocBM02() {
  const {
    auth,
    isAdmin,
    isSandboxMode,
    isMobileUserRestricted,
    daDongBoLanDau,
    pendingBm02,
    setPendingBm02,
    khoMau,
    banGiaoCa,
    ngayLamViec,
    goiApiCoToken,
    thongBao,
  } = useBoNhoUngDung();

  const [dangDong, setDangDong] = useState<boolean>(false);
  const [dangGoiIn, setDangGoiIn] = useState<boolean>(false);
  const [choPhepInMotLuot, setChoPhepInMotLuot] = useState<boolean>(false);

  const printTriggerTimerRef = useRef<number | null>(null);
  const printFallbackTimerRef = useRef<number | null>(null);
  const afterPrintFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (printTriggerTimerRef.current !== null) {
        window.clearTimeout(printTriggerTimerRef.current);
      }
      if (printFallbackTimerRef.current !== null) {
        window.clearTimeout(printFallbackTimerRef.current);
      }
      if (afterPrintFnRef.current) {
        window.removeEventListener("afterprint", afterPrintFnRef.current);
        afterPrintFnRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingBm02) {
      setChoPhepInMotLuot(false);
      setDangGoiIn(false);
    }
  }, [pendingBm02]);

  const { duLieuDayDu, dangChoDongBoSnapshot } = useMemo<{
    duLieuDayDu: DuLieuBieuMauBM02 | null;
    dangChoDongBoSnapshot: boolean;
  }>(() => {
    if (!pendingBm02) {
      return { duLieuDayDu: null, dangChoDongBoSnapshot: false };
    }
    const base = tinhSoLieuBM02TheoNgay(
      khoMau,
      pendingBm02.date,
      pendingBm02.nguoiGiao,
      pendingBm02.nguoiNhan
    );
    const snap = pendingBm02.snapshot;
    const coSnapTrucTiep = Boolean(
      snap &&
        snap.phatTheoNhom &&
        snap.tonTheoNhom &&
        snap.phatTheoNguon &&
        snap.tonTheoNguon &&
        snap.phanPhieu
    );
    if (coSnapTrucTiep && snap) {
      return {
        duLieuDayDu: {
          ...base,
          ...snap,
          nguoiGiao: chuanHoaChuoiVN(
            pendingBm02.nguoiGiao || snap.nguoiGiao || base.nguoiGiao
          ),
          nguoiNhan: chuanHoaChuoiVN(
            pendingBm02.nguoiNhan || snap.nguoiNhan || base.nguoiNhan
          ),
        },
        dangChoDongBoSnapshot: false,
      };
    }

    // V4.3.4-LTS: Nếu pendingBm02.snapshot bị cắt rỗng (>2.400B PropertiesService) -> lấy bản chụp gốc từ banGiaoCa RAM
    const snapTuBanGiao = docSnapshotBM02TuBanGiao(banGiaoCa, pendingBm02.date);
    if (snapTuBanGiao) {
      return {
        duLieuDayDu: {
          ...base,
          ...snapTuBanGiao.snapshot,
          nguoiGiao: chuanHoaChuoiVN(
            pendingBm02.nguoiGiao || snapTuBanGiao.nguoiGiao || base.nguoiGiao
          ),
          nguoiNhan: chuanHoaChuoiVN(
            pendingBm02.nguoiNhan || snapTuBanGiao.nguoiNhan || base.nguoiNhan
          ),
        },
        dangChoDongBoSnapshot: false,
      };
    }

    return {
      duLieuDayDu: base,
      dangChoDongBoSnapshot: !daDongBoLanDau,
    };
  }, [pendingBm02, khoMau, banGiaoCa, daDongBoLanDau]);

  if (!pendingBm02 || !duLieuDayDu || !auth || isMobileUserRestricted) {
    return null;
  }

  const userNameLower = chuanHoaChuoiVN(auth.user.name).trim().toLowerCase();
  const receiverLower = chuanHoaChuoiVN(pendingBm02.nguoiNhan || "")
    .trim()
    .toLowerCase();
  const senderLower = chuanHoaChuoiVN(pendingBm02.nguoiGiao || "")
    .trim()
    .toLowerCase();
  const duocPhepXemVaDong =
    isAdmin ||
    (receiverLower.length > 0 &&
      (receiverLower === userNameLower ||
        receiverLower.startsWith(userNameLower))) ||
    (senderLower.length > 0 && senderLower === userNameLower);

  if (!duocPhepXemVaDong) return null;

  const daInMotLuot = Number(pendingBm02.printCount || 0) >= 1;
  // Chống lách Ctrl+P: User chỉ hiển thị bản in đúng trong 1 lượt đã được server cấp phép
  const duocHienKhiIn = isAdmin || choPhepInMotLuot;
  const gioInLan1 = dinhDangGioInBM02(pendingBm02.printedAt);

  const handleInBM02Ca4 = async (): Promise<void> => {
    if (dangGoiIn || dangChoDongBoSnapshot) return;

    if (isAdmin) {
      if (!isSandboxMode) {
        setDangGoiIn(true);
        await goiApiCoToken("shiftOp", { op: "mark_bm02_printed" });
        setDangGoiIn(false);
      }
      thucThiInTheoKhoGiay("A5_DOC");
      return;
    }

    if (daInMotLuot) {
      phatAmThanhYKhoa("CANH_BAO");
      thongBao(
        "🔒 Biên bản BM.02 Ca 4 đã dùng hết 1 lượt in duy nhất! Nếu kẹt giấy cần in lại, vui lòng liên hệ Admin vào Tab 6.",
        "warning"
      );
      return;
    }

    if (
      !window.confirm(
        "🖨️ XÁC NHẬN IN BIÊN BẢN BM.02 (1 LẦN DUY NHẤT LÚC CHỐT CA 4):\n\nVui lòng kiểm tra máy in đã sẵn sàng giấy A5. Ngay sau lượt in này, nút In sẽ tự động khóa cứng (nếu kẹt giấy cần in lại, liên hệ Admin vào Tab 6 ➔ BM.02)."
      )
    ) {
      return;
    }

    setDangGoiIn(true);
    const res = await goiApiCoToken("shiftOp", { op: "mark_bm02_printed" });

    if (res.body.pendingBm02 && typeof res.body.pendingBm02 === "object") {
      setPendingBm02(res.body.pendingBm02 as TrangThaiXemTruocBM02);
    }

    if (!res.ok || !res.body.allowed) {
      setDangGoiIn(false);
      phatAmThanhYKhoa("NGUY_HIEM");
      thongBao(
        String(
          res.body.message ||
            "🔒 Không thể cấp lượt in BM.02 (đã dùng hết 1 lượt in duy nhất hoặc mất kết nối máy chủ)."
        ),
        "error"
      );
      return;
    }

    if (printTriggerTimerRef.current !== null) {
      window.clearTimeout(printTriggerTimerRef.current);
      printTriggerTimerRef.current = null;
    }
    if (printFallbackTimerRef.current !== null) {
      window.clearTimeout(printFallbackTimerRef.current);
      printFallbackTimerRef.current = null;
    }
    if (afterPrintFnRef.current) {
      window.removeEventListener("afterprint", afterPrintFnRef.current);
      afterPrintFnRef.current = null;
    }

    const ketThucLuotIn = (): void => {
      if (printFallbackTimerRef.current !== null) {
        window.clearTimeout(printFallbackTimerRef.current);
        printFallbackTimerRef.current = null;
      }
      if (afterPrintFnRef.current) {
        window.removeEventListener("afterprint", afterPrintFnRef.current);
        afterPrintFnRef.current = null;
      }
      setChoPhepInMotLuot(false);
      setDangGoiIn(false);
    };

    afterPrintFnRef.current = ketThucLuotIn;
    window.addEventListener("afterprint", ketThucLuotIn, { once: true });

    setChoPhepInMotLuot(true);
    phatAmThanhYKhoa("THANH_CONG");
    thongBao(
      "🖨️ Đã chốt 1/1 lượt in BM.02 Ca 4 — Đang mở hộp thoại in khổ A5 dọc...",
      "info"
    );

    printTriggerTimerRef.current = window.setTimeout(() => {
      printTriggerTimerRef.current = null;
      thucThiInTheoKhoGiay("A5_DOC");
    }, 90);

    printFallbackTimerRef.current = window.setTimeout(() => {
      ketThucLuotIn();
    }, 60000);
  };

  const handleDongXemTruoc = async (): Promise<void> => {
    setDangDong(true);
    const res = await goiApiCoToken("shiftOp", { op: "dismiss_bm02" });
    setDangDong(false);
    if (!res.ok) {
      thongBao(
        String(res.body.message || "Không thể đóng biểu mẫu BM.02 lúc này."),
        "error"
      );
      return;
    }
    setPendingBm02(null);
    thongBao(
      "Đã đóng biểu mẫu BM.02 — Chúc bạn một ca trực an toàn!",
      "success"
    );
  };

  return (
    <div className="fixed inset-0 z-[64] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <style>{`
        @media print {
          main { display: none !important; }
        }
      `}</style>

      <div className="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-5 shadow-2xl border-2 border-emerald-300 space-y-3 max-h-[95vh] overflow-y-auto print:border-none print:shadow-none print:max-h-none print:p-0 print:rounded-none">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-slate-900">
                Biểu Mẫu Bàn Giao Ca 4 Đã Điền Sẵn (BM.02.XN.QTKT.219)
              </h3>
              <p className="text-[11px] font-semibold text-slate-500">
                {isAdmin
                  ? "Đặc quyền Admin: Toàn quyền in biểu mẫu A5 dọc bất cứ lúc nào (có lưu vết kiểm toán)."
                  : daInMotLuot
                  ? `🔒 Đã dùng hết 1/1 lượt in duy nhất${
                      pendingBm02.printedBy
                        ? ` bởi ${pendingBm02.printedBy}`
                        : ""
                    }${
                      gioInLan1 ? ` lúc ${gioInLan1}` : ""
                    }. Nếu kẹt giấy cần in lại, liên hệ Admin vào Tab 6.`
                  : "Chép tay vào sổ hoặc bấm In trực tiếp khổ A5 dọc (giới hạn đúng 1 lượt in duy nhất lúc chốt Ca 4)."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void handleDongXemTruoc();
            }}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {dangChoDongBoSnapshot && (
          <div className="no-print p-3 rounded-2xl bg-sky-50 border-2 border-sky-300 text-sky-950 text-xs font-black flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-sky-600 animate-spin shrink-0" />
            <span>
              Đang đồng bộ bản chụp nguyên bản Ca 4 từ sổ bàn giao (1–2 giây) —
              Tạm khóa nút In để đảm bảo số liệu đủ 100% trước khi in!
            </span>
          </div>
        )}

        <div
          className={`overflow-x-auto py-1 ${
            duocHienKhiIn ? "" : "print:hidden"
          }`}
        >
          <BanInBM02A5
            duLieu={duLieuDayDu}
            ngayXuatHienTai={dinhDangNgayVN(ngayLamViec)}
          />
        </div>

        {!duocHienKhiIn && (
          <div className="hidden print:block p-6 text-center font-serif text-sm font-bold border border-black">
            Biên bản bàn giao hằng ngày BM.02.XN.QTKT.219 đã khóa lệnh in trực
            tiếp (Ctrl+P). Nhân viên chỉ được in 1 lần duy nhất qua nút &quot;In
            Biểu Mẫu A5 Dọc&quot; lúc chốt Ca 4 — mọi lượt in lại do Admin thực
            hiện.
          </div>
        )}

        <div className="no-print flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
          {isAdmin ? (
            <button
              type="button"
              disabled={dangGoiIn || dangChoDongBoSnapshot}
              onClick={() => {
                void handleInBM02Ca4();
              }}
              className="px-5 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>
                {dangChoDongBoSnapshot
                  ? "Đang nạp bản chụp Ca 4..."
                  : dangGoiIn
                  ? "Đang chuẩn bị in..."
                  : "In Biểu Mẫu A5 Dọc (Admin)"}
              </span>
            </button>
          ) : daInMotLuot ? (
            <button
              type="button"
              disabled
              className="px-5 py-2.5 rounded-2xl bg-slate-200 text-slate-500 text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-not-allowed"
              title="Đã sử dụng hết 1 lượt in duy nhất lúc chốt Ca 4 — Chỉ Admin có quyền in lại tại Tab 6"
            >
              <Lock className="w-4 h-4" />
              <span>Đã In (1/1 Lượt) — Khóa In Lại</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={dangGoiIn || dangChoDongBoSnapshot}
              onClick={() => {
                void handleInBM02Ca4();
              }}
              className="px-5 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>
                {dangChoDongBoSnapshot
                  ? "Đang nạp bản chụp Ca 4..."
                  : dangGoiIn
                  ? "Đang khóa lượt & mở in..."
                  : "In Biểu Mẫu A5 Dọc (1/1 Lượt)"}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={dangDong || dangGoiIn}
            onClick={() => {
              void handleDongXemTruoc();
            }}
            className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {dangDong ? "Đang đóng..." : "Đã Chép Sổ Tay — Vào Ca Làm Việc"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default BanInBM02A5;
