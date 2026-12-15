/**
 * ============================================================================
 *  BIỂU ĐỒ SVG THUẦN SIÊU NHẸ — ORIO - BLOODBANK (V4.2.6)
 *  - Nâng cấp V4.2.6:
 *    + Đường "Nhập mới" chỉ đếm NHAP_MOI (không cộng nhầm túi Nhận trả bù)
 *    + Đường "Phát" chỉ đếm "Đã Xuất" thực tế (không cộng nhầm túi Cho mượn /
 *      Xuất đổi trả BM.04); hiển thị chip phụ Trả bù & Mượn/Đổi nếu ngày đang
 *      chọn có phát sinh
 *  - Bảo toàn: Ngày y khoa 07:00 ➔ 07:00 GMT+7, khớp 100% BM.02 & Sổ A4
 * ============================================================================
 */

import { useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
import type { TuiMau } from "../cauHinh/KieuDuLieu";
import {
  congNgayIso,
  dinhDangNgayVN,
  layNgayLamViecTuChuoiThoiGianVN,
} from "../dichVu/KetNoiApi";
import {
  laTrangThaiDaRoiKho,
  laTrangThaiPhatThucTe,
  phanLoaiNguonNhapTui,
} from "../dichVu/TinhToanBaoCao";

interface DiemNgay14 {
  ngayIso: string;
  nhanNgan: string;
  nhap: number;
  phat: number;
  traBu: number;
  muonDoi: number;
}

interface BieuDoDuongXuHuong14NgayProps {
  khoMau: TuiMau[];
  ngayThamChieu: string;
  tieuDe?: string;
}

export function BieuDoDuongXuHuong14Ngay({
  khoMau,
  ngayThamChieu,
  tieuDe = "Xu Hướng Nhập Mới – Phát Máu 14 Ngày Y Khoa Gần Nhất",
}: BieuDoDuongXuHuong14NgayProps) {
  const [chiSoChon, setChiSoChon] = useState<number>(13);

  const duLieu14Ngay = useMemo<DiemNgay14[]>(() => {
    const mapNhap: Record<string, number> = {};
    const mapTraBu: Record<string, number> = {};
    const mapPhat: Record<string, number> = {};
    const mapMuonDoi: Record<string, number> = {};

    const startDay = congNgayIso(ngayThamChieu, -13);
    for (const t of khoMau) {
      const dNhap = layNgayLamViecTuChuoiThoiGianVN(t.thoiGianNhap || "");
      if (dNhap && dNhap >= startDay && dNhap <= ngayThamChieu) {
        const nguonNhap = phanLoaiNguonNhapTui(t);
        if (nguonNhap.loai === "NHAP_MOI") {
          mapNhap[dNhap] = (mapNhap[dNhap] || 0) + 1;
        } else {
          mapTraBu[dNhap] = (mapTraBu[dNhap] || 0) + 1;
        }
      }

      if (laTrangThaiDaRoiKho(t.trangThai) && t.thoiGianXuat) {
        const dXuat = layNgayLamViecTuChuoiThoiGianVN(t.thoiGianXuat);
        if (dXuat && dXuat >= startDay && dXuat <= ngayThamChieu) {
          if (laTrangThaiPhatThucTe(t.trangThai)) {
            mapPhat[dXuat] = (mapPhat[dXuat] || 0) + 1;
          } else {
            mapMuonDoi[dXuat] = (mapMuonDoi[dXuat] || 0) + 1;
          }
        }
      }
    }

    const list: DiemNgay14[] = [];
    for (let i = -13; i <= 0; i++) {
      const iso = congNgayIso(ngayThamChieu, i);
      const parts = iso.split("-");
      list.push({
        ngayIso: iso,
        nhanNgan: parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso,
        nhap: mapNhap[iso] || 0,
        phat: mapPhat[iso] || 0,
        traBu: mapTraBu[iso] || 0,
        muonDoi: mapMuonDoi[iso] || 0,
      });
    }
    return list;
  }, [khoMau, ngayThamChieu]);

  const maxVal = useMemo(() => {
    let m = 4;
    for (const d of duLieu14Ngay) {
      if (d.nhap > m) m = d.nhap;
      if (d.phat > m) m = d.phat;
    }
    return Math.ceil(m * 1.15);
  }, [duLieu14Ngay]);

  const width = 640;
  const height = 190;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xOf = (idx: number): number =>
    padL + (idx / Math.max(1, duLieu14Ngay.length - 1)) * innerW;
  const yOf = (val: number): number => padT + innerH - (val / maxVal) * innerH;

  const lineNhap = duLieu14Ngay
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(d.nhap).toFixed(1)}`
    )
    .join(" ");
  const linePhat = duLieu14Ngay
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(d.phat).toFixed(1)}`
    )
    .join(" ");

  const areaPhat = `${linePhat} L ${xOf(duLieu14Ngay.length - 1).toFixed(1)} ${(
    padT + innerH
  ).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const diemDangXem =
    duLieu14Ngay[Math.min(duLieu14Ngay.length - 1, Math.max(0, chiSoChon))];

  const tbPhatNgay = useMemo(() => {
    const tong = duLieu14Ngay.reduce((s, d) => s + d.phat, 0);
    return (tong / 14).toFixed(1);
  }, [duLieu14Ngay]);

  return (
    <div className="bg-white/95 rounded-3xl p-4 sm:p-5 border-2 border-indigo-200 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-600 shrink-0" />
          <div>
            <h3 className="text-sm font-black uppercase text-slate-900">
              {tieuDe}
            </h3>
            <p className="text-[11px] font-bold text-slate-500">
              Chu kỳ 07:00 ➔ 07:00 • Trung bình phát thực tế:{" "}
              <strong className="text-rose-600">{tbPhatNgay} túi/ngày</strong> •
              Chạm chấm ngày để xem
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-black">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-teal-50 text-teal-800 border border-teal-200">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
            Nhập mới: {diemDangXem?.nhap ?? 0}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 text-rose-800 border border-rose-200">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Phát: {diemDangXem?.phat ?? 0}
          </span>
          {(diemDangXem?.traBu ?? 0) > 0 && (
            <span className="px-2 py-1 rounded-xl bg-violet-50 text-violet-900 border border-violet-200 text-[11px]">
              Trả bù: +{diemDangXem.traBu}
            </span>
          )}
          {(diemDangXem?.muonDoi ?? 0) > 0 && (
            <span className="px-2 py-1 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-[11px]">
              Mượn/Đổi: {diemDangXem.muonDoi}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-xl bg-indigo-100 text-indigo-900">
            {diemDangXem ? dinhDangNgayVN(diemDangXem.ngayIso) : "---"}
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-auto select-none"
        >
          <defs>
            <linearGradient id="orioPhatAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.33, 0.66, 1].map((ratio, idx) => {
            const val = Math.round(maxVal * ratio);
            const y = yOf(val);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight="700"
                  fill="#64748b"
                >
                  {val}
                </text>
              </g>
            );
          })}

          <path d={areaPhat} fill="url(#orioPhatAreaGrad)" />

          <path
            d={lineNhap}
            fill="none"
            stroke="#14b8a6"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={linePhat}
            fill="none"
            stroke="#f43f5e"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {duLieu14Ngay.map((d, i) => {
            const cx = xOf(i);
            const selected = i === chiSoChon;
            return (
              <g
                key={d.ngayIso}
                className="cursor-pointer"
                onMouseEnter={() => {
                  setChiSoChon(i);
                }}
                onClick={() => {
                  setChiSoChon(i);
                }}
              >
                {selected && (
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={padT + innerH}
                    stroke="#6366f1"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                )}
                <circle
                  cx={cx}
                  cy={yOf(d.nhap)}
                  r={selected ? 5.5 : 3.5}
                  fill="#14b8a6"
                  stroke="#ffffff"
                  strokeWidth="1.8"
                />
                <circle
                  cx={cx}
                  cy={yOf(d.phat)}
                  r={selected ? 5.5 : 3.8}
                  fill="#f43f5e"
                  stroke="#ffffff"
                  strokeWidth="1.8"
                />
                {(i % 2 === 0 || i === duLieu14Ngay.length - 1 || selected) && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight={selected ? "900" : "700"}
                    fill={selected ? "#4338ca" : "#64748b"}
                  >
                    {d.nhanNgan}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

interface BieuDoDonutPastelProps {
  tieuDe: string;
  nhanA: string;
  giaTriA: number;
  mauA: string;
  nhanB: string;
  giaTriB: number;
  mauB: string;
  donVi?: string;
}

export function BieuDoDonutPastel({
  tieuDe,
  nhanA,
  giaTriA,
  mauA,
  nhanB,
  giaTriB,
  mauB,
  donVi = "túi",
}: BieuDoDonutPastelProps) {
  const tong = giaTriA + giaTriB;
  const pctA = tong > 0 ? Math.round((giaTriA / tong) * 100) : 0;
  const pctB = tong > 0 ? 100 - pctA : 0;

  const r = 36;
  const chuVi = 2 * Math.PI * r;
  const doDaiA = tong > 0 ? (giaTriA / tong) * chuVi : 0;

  return (
    <div className="flex items-center gap-3.5 p-2.5 rounded-2xl bg-slate-50/70 border border-slate-200/80">
      <div className="relative w-24 h-24 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={tong > 0 ? mauB : "#e2e8f0"}
            strokeWidth="13"
          />
          {tong > 0 && (
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={mauA}
              strokeWidth="13"
              strokeDasharray={`${doDaiA} ${chuVi}`}
              strokeLinecap="butt"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-sm font-black text-slate-900 leading-none">
            {tong > 0 ? `${pctA}%` : "0%"}
          </span>
          <span className="text-[9px] font-bold text-slate-500 mt-0.5">
            {tong} {donVi}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="text-[11px] font-black uppercase text-slate-700">
          {tieuDe}
        </div>
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-slate-800 truncate">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: mauA }}
            />
            {nhanA}
          </span>
          <strong className="text-slate-900 shrink-0">
            {giaTriA} ({pctA}%)
          </strong>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-slate-800 truncate">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: mauB }}
            />
            {nhanB}
          </span>
          <strong className="text-slate-900 shrink-0">
            {giaTriB} ({pctB}%)
          </strong>
        </div>
      </div>
    </div>
  );
}
