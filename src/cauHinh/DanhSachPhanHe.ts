/**
 * ============================================================================
 *  CỔNG CẮM MODULE XƯƠNG SƯỜN (PLUGIN REGISTRY) — ORIO - BLOODBANK
 *  Khi có ý tưởng/tính năng mới: chỉ cần tạo 1 file trong src/phanHe/
 *  và đăng ký thêm 1 dòng trong DANH_SACH_PHAN_HE dưới đây!
 * ============================================================================
 */

import type { MaPhanHe } from "./KieuDuLieu";

export interface ThongTinPhanHe {
  ma: MaPhanHe;
  tieuDe: string;
  tenNganMobile: string;
  moTaNgan: string;
  chiAdmin: boolean;
  hienTrenBottomNav: boolean;
  mauActiveTab: string;
}

export const DANH_SACH_PHAN_HE: readonly ThongTinPhanHe[] = [
  {
    ma: "KHO_MAU",
    tieuDe: "Kho Máu & Nhập Kho",
    tenNganMobile: "Kho Máu",
    moTaNgan: "Tồn kho theo nhóm máu, cảnh báo HSD & Quét nhập hàng loạt",
    chiAdmin: false,
    hienTrenBottomNav: true,
    mauActiveTab: "bg-sky-100 text-sky-900 border-sky-300",
  },
  {
    ma: "CAP_PHAT",
    tieuDe: "Cấp Phát An Toàn",
    tenNganMobile: "Cấp Phát",
    moTaNgan: "Xuất máu bệnh nhân, khóa tương thích ABO/Rh & Hoàn trả kho",
    chiAdmin: false,
    hienTrenBottomNav: true,
    mauActiveTab: "bg-rose-100 text-rose-900 border-rose-300",
  },
  {
    ma: "IN_TEM_247",
    tieuDe: "In Tem TSC 247",
    tenNganMobile: "In Tem",
    moTaNgan: 'Tem dán túi máu, Tem chỉ định & Tem ống nghiệm (1.58"×0.79")',
    chiAdmin: false,
    hienTrenBottomNav: true,
    mauActiveTab: "bg-cyan-100 text-cyan-900 border-cyan-300",
  },
  {
    ma: "GIAO_NHAN_PDF",
    tieuDe: "Cho Mượn & Nhận Bù",
    tenNganMobile: "Đổi Trả",
    moTaNgan: "Xuất Biên bản giao nhận PDF & Nhận máu bù đối chiếu 2 chiều",
    chiAdmin: false,
    hienTrenBottomNav: false,
    mauActiveTab: "bg-indigo-100 text-indigo-900 border-indigo-300",
  },
  {
    ma: "BAN_GIAO_CA",
    tieuDe: "Bàn Giao 4 Ca",
    tenNganMobile: "Giao Ca",
    moTaNgan: "Bàn giao 2 điện thoại quét chéo mốc 50%, Xuyên ca & BM.02 A5",
    chiAdmin: false,
    hienTrenBottomNav: true,
    mauActiveTab: "bg-violet-100 text-violet-900 border-violet-300",
  },
  {
    ma: "BAO_CAO_A4",
    tieuDe: "Báo Cáo A4 & BM.02",
    tenNganMobile: "Báo Cáo",
    moTaNgan: "Sổ báo cáo cuối tháng A4 (mốc 07h00) & Biểu mẫu A5 BM.02",
    chiAdmin: false,
    hienTrenBottomNav: true,
    mauActiveTab: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  {
    ma: "QUAN_TRI",
    tieuDe: "Quản Trị Admin",
    tenNganMobile: "Admin",
    moTaNgan:
      "Nhân sự, Khóa thiết bị 1–1, Nguồn/Chế phẩm, Backup & JSON Sandbox",
    chiAdmin: true,
    hienTrenBottomNav: false,
    mauActiveTab: "bg-amber-100 text-amber-900 border-amber-300",
  },
];
