/**
 * ============================================================================
 *  BỘ SINH MÃ QR NỘI TUYẾN 100% OFFLINE (ZERO EXTERNAL LEAK) — V4.0
 *  - Vá B2: Sinh ảnh PNG DataURL trực tiếp ngay trong trình duyệt bằng thư viện
 *    `qrcode`, loại bỏ hoàn toàn việc gửi qrToken, receiverPin, senderSecret,
 *    confirmSecret và secret đăng nhập PC lên máy chủ thứ 3 (api.qrserver.com
 *    / quickchart.io). Hoạt động 100% kể cả khi tường lửa bệnh viện chặn ngoài.
 * ============================================================================
 */

import QRCode from "qrcode";

export async function taoAnhQrNoiTuyenDataUrl(
  noiDung: string,
  kichThuocPx = 260
): Promise<string> {
  const clean = (noiDung || "").trim();
  if (!clean) return "";
  try {
    return await QRCode.toDataURL(clean, {
      width: kichThuocPx,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0F172A",
        light: "#FFFFFF",
      },
    });
  } catch {
    return "";
  }
}
