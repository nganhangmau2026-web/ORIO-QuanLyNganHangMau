/**
 * ============================================================================
 *  BỘ KIỂM TRA ĐỘ MẠNH MẬT KHẨU Y KHOA — ORIO - BLOODBANK
 *  - Tối thiểu 8 ký tự, có chữ IN HOA, chữ thường, chữ số & ký tự đặc biệt
 *  - Chặn quy luật số dễ đoán: 123456, 22446688, 2468, 1357, 9876, 111...
 * ============================================================================
 */

export interface TieuChiMatKhau {
    ma: string;
    nhan: string;
    dat: boolean;
  }
  
  export interface KetQuaKiemTraMatKhau {
    hopLe: boolean;
    thongBaoLoiDauTien: string;
    danhSachTieuChi: TieuChiMatKhau[];
  }
  
  const CHUOI_CAM_PHO_BIEN: readonly string[] = [
    "qwerty",
    "asdfgh",
    "zxcvbn",
    "password",
    "longdeptrai",
    "bloodbank",
    "admin123"
  ];
  
  /**
   * Phát hiện các chuỗi số/ký tự theo quy luật yếu:
   * - Tăng/giảm đều 4 chữ số liên tiếp (step -2, -1, 0, +1, +2):
   *   1234, 123456, 9876, 2468, 0246, 1357, 3579, 8642, 9753...
   * - Chuỗi cặp số lặp dạng XXYYZZ: 22446688, 112233, 113355, 002244...
   * - Lặp cùng 1 ký tự từ 3 lần liên tiếp: 000, 111, aaa...
   * - Chuỗi bàn phím hoặc mật khẩu mặc định
   */
  function coQuyLuatYeu(matKhau: string, userId = ""): string {
    const lower = matKhau.toLowerCase();
  
    // 1. Lặp 3 ký tự giống nhau liên tiếp (VD: 111, 222, aaa)
    if (/(.)\1{2,}/.test(matKhau)) {
      return "Không được lặp cùng một ký tự từ 3 lần liên tiếp (VD: 111, aaa).";
    }
  
    // 2. Dãy cặp số lặp (VD: 22446688, 112233, 113355, 002244)
    if (/(\d)\1(\d)\2(\d)\3/.test(matKhau)) {
      return "Không được đặt dãy cặp số theo quy luật (VD: 22446688, 112233).";
    }
  
    // 3. Dãy 4 chữ số tăng/giảm đều (bước 1 hoặc bước 2): 123456, 2468, 1357, 9876, 8642...
    const cumSoList = matKhau.match(/\d{4,}/g) || [];
    for (const cumSo of cumSoList) {
      for (let i = 0; i <= cumSo.length - 4; i++) {
        const d0 = Number(cumSo[i]);
        const d1 = Number(cumSo[i + 1]);
        const d2 = Number(cumSo[i + 2]);
        const d3 = Number(cumSo[i + 3]);
        const step = d1 - d0;
        if (
          (step === 1 || step === -1 || step === 2 || step === -2 || step === 0) &&
          d2 - d1 === step &&
          d3 - d2 === step
        ) {
          return "Không được đặt dãy số theo quy luật liên tiếp hoặc chẵn/lẻ (123456, 2468, 1357...).";
        }
      }
    }
  
    // 4. Chuỗi bàn phím hoặc mật khẩu mặc định
    for (const tuCam of CHUOI_CAM_PHO_BIEN) {
      if (lower.includes(tuCam)) {
        return `Mật khẩu không được chứa chuỗi dễ đoán ("${tuCam}").`;
      }
    }
  
    // 5. Không chứa ID đăng nhập (nếu ID dài >= 3 ký tự)
    const cleanId = userId.trim().toLowerCase();
    if (cleanId.length >= 3 && lower.includes(cleanId)) {
      return "Mật khẩu mới không được chứa ID tài khoản của bạn.";
    }
  
    return "";
  }
  
  export function kiemTraDoManhMatKhau(
    matKhau: string,
    userId = ""
  ): KetQuaKiemTraMatKhau {
    const pw = matKhau || "";
    const duDoDai = pw.length >= 8 && !/\s/.test(pw);
    const coChuHoa = /[A-Z]/.test(pw);
    const coChuThuong = /[a-z]/.test(pw);
    const coChuSo = /[0-9]/.test(pw);
    const coKyTuDacBiet = /[^A-Za-z0-9\s]/.test(pw);
    const loiQuyLuat = pw.length > 0 ? coQuyLuatYeu(pw, userId) : "";
    const khongCoQuyLuatYeu = pw.length > 0 && loiQuyLuat === "";
  
    const danhSachTieuChi: TieuChiMatKhau[] = [
      {
        ma: "LEN",
        nhan: "Tối thiểu 8 ký tự (không chứa khoảng trắng)",
        dat: duDoDai
      },
      {
        ma: "UPPER",
        nhan: "Có ít nhất 1 chữ IN HOA (A–Z) và chữ thường (a–z)",
        dat: coChuHoa && coChuThuong
      },
      {
        ma: "DIGIT_SPECIAL",
        nhan: "Có chữ số (0–9) và ký tự đặc biệt (!@#$%^&*...)",
        dat: coChuSo && coKyTuDacBiet
      },
      {
        ma: "NO_PATTERN",
        nhan: "Không chứa dãy số quy luật (123456, 22446688, 2468, 1357...)",
        dat: khongCoQuyLuatYeu
      }
    ];
  
    let thongBaoLoiDauTien = "";
    if (!duDoDai) {
      thongBaoLoiDauTien = "Mật khẩu phải có tối thiểu 8 ký tự và không chứa khoảng trắng.";
    } else if (!coChuHoa || !coChuThuong) {
      thongBaoLoiDauTien = "Mật khẩu phải có cả chữ IN HOA và chữ thường.";
    } else if (!coChuSo || !coKyTuDacBiet) {
      thongBaoLoiDauTien = "Mật khẩu phải có chữ số và ít nhất 1 ký tự đặc biệt (!@#$%^&*...).";
    } else if (loiQuyLuat) {
      thongBaoLoiDauTien = loiQuyLuat;
    }
  
    return {
      hopLe: thongBaoLoiDauTien === "",
      thongBaoLoiDauTien,
      danhSachTieuChi
    };
  }
  
  export function laMatKhauDatChuan(matKhau: string, userId = ""): boolean {
    return kiemTraDoManhMatKhau(matKhau, userId).hopLe;
  }