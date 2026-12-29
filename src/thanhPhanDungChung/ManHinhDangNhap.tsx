/**
 * ============================================================================
 *  MÀN HÌNH ĐĂNG NHẬP 2FA (100% TRONG APP), ĐỔI MẬT KHẨU & MẬT MÃ CẤP 2 (V4.2.3)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Cập nhật V4.2.3 (Luồng chuẩn 100% Trong App):
 *    + Gỡ bỏ nút "Quét QR Duyệt Đăng Nhập PC" ngoài màn hình Login để mọi
 *      thao tác duyệt PC & bàn giao đều diễn ra thống nhất sau khi đăng nhập
 *      trong App ORIO (qua Popup đối chiếu 4 số hoặc nút QR Ca trong App)
 *  - Bảo toàn: CHAIN-01 khóa onDangNhapThanhCong qua useRef, CHAIN-03 cửa sổ
 *    đệm 6s sau expiresAt khớp gia hạn 30s trên 02_Crypto_Auth_2FA.gs, QR 2FA
 *    nội tuyến 100% offline, 4 lối thoát khẩn cấp & Mật mã cấp 2 khung đêm
 * ============================================================================
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  MonitorCheck,
  Moon,
  ShieldCheck,
  Smartphone,
  User,
  X,
} from "lucide-react";
import type {
  CauHinhHeThong,
  LoaiThietBiDangNhap,
  MapQuyenGiaHanCa,
  PhienLamViec,
  ThongTinNguoiDung,
  ThongTinPhienVuaDangXuat,
  ThongTinThuThach2FA,
  TrangThaiBanGiao2DienThoai,
  TrangThaiDangNhap,
  TrangThaiXemTruocBM02,
  YeuCauQrTuUrl,
} from "../cauHinh/KieuDuLieu";
import { phatAmThanhYKhoa } from "../dichVu/AmThanhYKhoa";
import {
  goiApiGas,
  kiemTraKetNoiApiUrl,
  layGioTinCay,
} from "../dichVu/KetNoiApi";
import {
  kiemTraDoManhMatKhau,
  laMatKhauDatChuan,
} from "../dichVu/KiemTraMatKhau";
import { taoAnhQrNoiTuyenDataUrl } from "../dichVu/TaoMaQrNoiTuyen";
import {
  xacThucSinhTracHocWebAuthn,
  type ThongTinThietBiCucBo,
} from "../dichVu/XacThucThietBi";
import { LogoOrioBloodbank } from "./ThongBaoNoi";

export interface KetQuaDangNhapBundle {
  auth: TrangThaiDangNhap;
  activeSession: PhienLamViec | null;
  lastReleasedSession?: ThongTinPhienVuaDangXuat | null;
  handoverState: TrangThaiBanGiao2DienThoai | null;
  pendingBm02: TrangThaiXemTruocBM02 | null;
  shiftOverrides?: MapQuyenGiaHanCa;
  systemConfig?: CauHinhHeThong;
}

interface ManHinhDangNhapProps {
  apiUrl: string;
  yeuCauQrUrl: YeuCauQrTuUrl | null;
  isMobileViewport: boolean;
  thietBiCucBo: ThongTinThietBiCucBo | null;
  onDoiApiUrl: (nextUrl: string) => void;
  onDangNhapThanhCong: (bundle: KetQuaDangNhapBundle) => void;
}

type TabXacThuc2FA = "PRIMARY" | "ADMIN_OTP" | "SECOND_PASSWORD";

export function ManHinhDangNhap({
  apiUrl,
  yeuCauQrUrl,
  isMobileViewport,
  thietBiCucBo,
  onDoiApiUrl,
  onDangNhapThanhCong,
}: ManHinhDangNhapProps) {
  const [id, setId] = useState<string>("");
  const [matKhau, setMatKhau] = useState<string>("");
  const [hienMatKhau, setHienMatKhau] = useState<boolean>(false);
  const [dangTai, setDangTai] = useState<boolean>(false);
  const [loi, setLoi] = useState<string>("");

  const [challenge, setChallenge] = useState<ThongTinThuThach2FA | null>(null);
  const [qrInlineDataUrl, setQrInlineDataUrl] = useState<string>("");
  const [tab2FA, setTab2FA] = useState<TabXacThuc2FA>("PRIMARY");
  const [conLai2FAGiay, setConLai2FAGiay] = useState<number>(0);
  const [dangChoXacNhanCuoi2FA, setDangChoXacNhanCuoi2FA] =
    useState<boolean>(false);
  const [otpAdmin, setOtpAdmin] = useState<string>("");
  const [matMaCap2, setMatMaCap2] = useState<string>("");
  const [hienMatMaCap2, setHienMatMaCap2] = useState<boolean>(false);
  const [dangXacThuc2FA, setDangXacThuc2FA] = useState<boolean>(false);

  const matKhauDaNhapRef = useRef<string>("");
  const dangPollRef = useRef<boolean>(false);
  const onDangNhapThanhCongRef = useRef(onDangNhapThanhCong);
  onDangNhapThanhCongRef.current = onDangNhapThanhCong;

  useEffect(() => {
    return () => {
      matKhauDaNhapRef.current = "";
    };
  }, []);

  const chuaCoUrlHopLe =
    !apiUrl || !apiUrl.startsWith("https://script.google.com/macros/s/");
  const [urlTam, setUrlTam] = useState<string>(apiUrl);
  const [dangLuuUrl, setDangLuuUrl] = useState<boolean>(false);

  // Sinh ảnh QR nội tuyến 100% trong trình duyệt khi mở phiên 2FA trên PC
  useEffect(() => {
    if (!challenge || challenge.deviceType !== "PC" || !challenge.qrPayload) {
      setQrInlineDataUrl("");
      return;
    }
    let cancelled = false;
    void taoAnhQrNoiTuyenDataUrl(challenge.qrPayload, 220).then((dataUrl) => {
      if (!cancelled) setQrInlineDataUrl(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [challenge]);

  // Cố định tham chiếu callback qua Ref để không bao giờ bị reset bởi nhịp tick 1s từ UngDungChinh
  const hoanTatDangNhapTuBody = useCallback((body: Record<string, unknown>) => {
    const userObj = body.user as TrangThaiDangNhap["user"];
    const pwRaw = matKhauDaNhapRef.current || "";
    matKhauDaNhapRef.current = "";
    const matKhauYeuCanNangCap =
      pwRaw.length > 0 && !laMatKhauDatChuan(pwRaw, userObj.id);
    const batBuocDoiMatKhau =
      Boolean(body.mustChange ?? userObj.mustChange) || matKhauYeuCanNangCap;

    setChallenge(null);
    setDangChoXacNhanCuoi2FA(false);
    setMatKhau("");
    setOtpAdmin("");
    setMatMaCap2("");
    phatAmThanhYKhoa("THANH_CONG");

    onDangNhapThanhCongRef.current({
      auth: {
        token: String(body.token || ""),
        user: userObj,
        mustChange: batBuocDoiMatKhau,
      },
      activeSession: (body.activeSession as PhienLamViec | null) || null,
      lastReleasedSession:
        (body.lastReleasedSession as ThongTinPhienVuaDangXuat | null) || null,
      handoverState:
        (body.handoverState as TrangThaiBanGiao2DienThoai | null) || null,
      pendingBm02: (body.pendingBm02 as TrangThaiXemTruocBM02 | null) || null,
      shiftOverrides: body.shiftOverrides as MapQuyenGiaHanCa | undefined,
      systemConfig: body.systemConfig as CauHinhHeThong | undefined,
    });
  }, []);

  useEffect(() => {
    if (!challenge) {
      setConLai2FAGiay(0);
      setDangChoXacNhanCuoi2FA(false);
      return;
    }
    const updateTick = (): void => {
      const now = layGioTinCay().getTime();
      const remain = Math.max(0, Math.ceil((challenge.expiresAt - now) / 1000));
      setConLai2FAGiay(remain);
      setDangChoXacNhanCuoi2FA(
        challenge.deviceType === "PC" &&
          now >= challenge.expiresAt &&
          now <= challenge.expiresAt + 4500
      );
    };
    updateTick();
    const idInt = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(idInt);
  }, [challenge]);

  // Polling đệ quy an toàn + 6s đệm sau expiresAt khớp gia hạn 30s trên Backend (CHAIN-03)
  useEffect(() => {
    if (!challenge || challenge.deviceType !== "PC") return;
    let cancelled = false;
    let pollTimerId: number | null = null;
    dangPollRef.current = false;
    const pollDeadlineMs = challenge.expiresAt + 6000;

    const lenLichPollTiep = (delayMs: number): void => {
      if (cancelled) return;
      if (pollTimerId !== null) {
        window.clearTimeout(pollTimerId);
      }
      pollTimerId = window.setTimeout(() => {
        pollTimerId = null;
        void kiemTraKetQuaDuyet();
      }, delayMs);
    };

    const kiemTraKetQuaDuyet = async (): Promise<void> => {
      if (cancelled || dangPollRef.current) return;
      if (layGioTinCay().getTime() > pollDeadlineMs) return;

      dangPollRef.current = true;
      let tiepTuc = true;
      try {
        const res = await goiApiGas(apiUrl, "pollLogin2FA", {
          challengeId: challenge.challengeId,
          verifyCode: challenge.verifyCode,
        });
        if (cancelled || !res.net || res.body.status !== "success") return;

        const st = String(res.body.status2FA || "");
        if (st === "APPROVED" && res.body.token && res.body.user) {
          tiepTuc = false;
          hoanTatDangNhapTuBody(res.body);
        } else if (st === "REJECTED") {
          tiepTuc = false;
          phatAmThanhYKhoa("NGUY_HIEM");
          matKhauDaNhapRef.current = "";
          setChallenge(null);
          setDangChoXacNhanCuoi2FA(false);
          setLoi(
            String(
              res.body.message ||
                "Điện thoại chính chủ đã TỪ CHỐI yêu cầu đăng nhập PC này!"
            )
          );
        } else if (st === "EXPIRED") {
          tiepTuc = false;
          matKhauDaNhapRef.current = "";
          setChallenge(null);
          setDangChoXacNhanCuoi2FA(false);
          setLoi(
            "Phiên xác thực 2FA đã hết hạn 120 giây. Vui lòng bấm Đăng nhập lại!"
          );
        }
      } finally {
        dangPollRef.current = false;
        if (!cancelled && tiepTuc) {
          lenLichPollTiep(1800);
        }
      }
    };

    const onWindowFocus = (): void => {
      if (!cancelled && !dangPollRef.current) {
        if (pollTimerId !== null) {
          window.clearTimeout(pollTimerId);
          pollTimerId = null;
        }
        void kiemTraKetQuaDuyet();
      }
    };
    window.addEventListener("focus", onWindowFocus);
    lenLichPollTiep(1500);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onWindowFocus);
      if (pollTimerId !== null) {
        window.clearTimeout(pollTimerId);
      }
    };
  }, [challenge, apiUrl, hoanTatDangNhapTuBody]);

  const handleLuuUrlTam = async (): Promise<void> => {
    setLoi("");
    setDangLuuUrl(true);
    const check = await kiemTraKetNoiApiUrl(urlTam);
    setDangLuuUrl(false);
    if (!check.ok) {
      setLoi(check.message);
      return;
    }
    onDoiApiUrl(urlTam.trim());
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    setLoi("");
    if (chuaCoUrlHopLe) {
      setLoi(
        "Chưa dán link API Google Apps Script (/exec) vào MAC_DINH_API_URL trong src/cauHinh/HangSoHeThong.ts."
      );
      return;
    }
    if (!id.trim() || !matKhau.trim()) {
      setLoi("Vui lòng nhập đầy đủ Tài khoản đăng nhập và Mật khẩu.");
      return;
    }

    matKhauDaNhapRef.current = matKhau.trim();
    setDangTai(true);
    const res = await goiApiGas(apiUrl, "login", {
      id: id.trim(),
      password: matKhau.trim(),
      deviceType: isMobileViewport ? "MOBILE" : "PC",
    });
    setDangTai(false);

    if (!res.net || res.body.status !== "success") {
      matKhauDaNhapRef.current = "";
      setLoi(String(res.body.message || "Đăng nhập thất bại."));
      return;
    }

    if (res.body.requires2FA && res.body.challenge) {
      const ch = res.body.challenge as ThongTinThuThach2FA;
      setChallenge(ch);
      setTab2FA(ch.canUsePhoneApproval ? "PRIMARY" : "ADMIN_OTP");
      setOtpAdmin("");
      setMatMaCap2("");
      return;
    }

    hoanTatDangNhapTuBody(res.body);
  };

  const handleXacThucSinhTracMobile = async (): Promise<void> => {
    if (!challenge) return;
    setLoi("");
    setDangXacThuc2FA(true);

    const bio = await xacThucSinhTracHocWebAuthn(
      challenge.webAuthnCredId,
      challenge.legacyMode
    );
    if (!bio.ok) {
      setDangXacThuc2FA(false);
      phatAmThanhYKhoa("NGUY_HIEM");
      setLoi(bio.message);
      return;
    }

    const res = await goiApiGas(apiUrl, "completeLogin2FA", {
      challengeId: challenge.challengeId,
      mode: "MOBILE_BIO",
      deviceId: thietBiCucBo?.deviceId || "",
      biometricVerified: true,
    });
    setDangXacThuc2FA(false);

    if (!res.net || res.body.status !== "success") {
      phatAmThanhYKhoa("NGUY_HIEM");
      setLoi(
        String(res.body.message || "Xác thực thiết bị chính chủ thất bại.")
      );
      return;
    }
    hoanTatDangNhapTuBody(res.body);
  };

  const handleXacThucOtpAdmin = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    if (!challenge) return;
    const cleanOtp = otpAdmin.replace(/\D/g, "").trim();
    if (cleanOtp.length !== 6) {
      setLoi("Vui lòng nhập đủ 6 chữ số của Mã khẩn cấp từ Admin.");
      return;
    }
    setLoi("");
    setDangXacThuc2FA(true);
    const res = await goiApiGas(apiUrl, "completeLogin2FA", {
      challengeId: challenge.challengeId,
      mode: "ADMIN_OTP",
      otpCode: cleanOtp,
    });
    setDangXacThuc2FA(false);

    if (!res.net || res.body.status !== "success") {
      phatAmThanhYKhoa("NGUY_HIEM");
      setLoi(String(res.body.message || "Mã khẩn cấp không hợp lệ."));
      return;
    }
    hoanTatDangNhapTuBody(res.body);
  };

  const handleXacThucMatMaCap2 = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    if (!challenge) return;
    if (!matMaCap2.trim()) {
      setLoi("Vui lòng nhập Mật mã cấp 2 cá nhân.");
      return;
    }
    setLoi("");
    setDangXacThuc2FA(true);
    const res = await goiApiGas(apiUrl, "completeLogin2FA", {
      challengeId: challenge.challengeId,
      mode: "SECOND_PASSWORD",
      secondPassword: matMaCap2.trim(),
    });
    setDangXacThuc2FA(false);

    if (!res.net || res.body.status !== "success") {
      phatAmThanhYKhoa("NGUY_HIEM");
      setLoi(String(res.body.message || "Mật mã cấp 2 không chính xác."));
      return;
    }
    hoanTatDangNhapTuBody(res.body);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EDF6FF] via-[#F7FAFF] to-[#EEF2FF] flex items-center justify-center p-4">
      <div className="max-w-[560px] w-full bg-white rounded-[32px] p-6 sm:p-10 shadow-[0_24px_65px_rgba(37,99,235,0.13)] border border-sky-200/90 space-y-6">
        {/* CỤM LOGO + THƯƠNG HIỆU */}
        <div className="flex items-center gap-4 sm:gap-5">
          <LogoOrioBloodbank kichThuoc="lg" />
          <div className="flex-1 min-w-0 space-y-1">
            <h1 className="text-[22px] sm:text-[28px] font-black tracking-tight leading-none whitespace-nowrap">
              <span className="text-slate-900">ORIO </span>
              <span className="bg-gradient-to-r from-[#0284C7] via-[#2563EB] to-[#4F46E5] bg-clip-text text-transparent">
                BLOODBANK
              </span>
            </h1>
            <div className="text-[11px] sm:text-[13.5px] font-black italic tracking-wide whitespace-nowrap bg-gradient-to-r from-amber-600 via-orange-500 to-amber-600 bg-clip-text text-transparent">
              ✦ An intellectual product by Handsome Long ✦
            </div>
            <p className="text-[11px] sm:text-[12.5px] font-semibold text-slate-500 whitespace-nowrap truncate">
              Ngân Hàng Máu • Khoa Xét Nghiệm BVĐK Cà Mau
            </p>
          </div>
        </div>

        {yeuCauQrUrl && !challenge && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 text-xs font-bold space-y-1">
            <div className="flex items-center gap-1.5 font-black uppercase text-emerald-800">
              <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {yeuCauQrUrl.loai === "RECEIVER"
                  ? "Đã kết nối QR Bàn Giao — NGƯỜI NHẬN CA"
                  : "Đã kết nối QR Xác Nhận — NGƯỜI GIAO CA"}
              </span>
            </div>
            <p className="text-[11px] font-semibold">
              {yeuCauQrUrl.loai === "RECEIVER"
                ? "Đăng nhập tài khoản NGƯỜI NHẬN CA trên thiết bị chính chủ để mở bảng kiểm đếm tủ máu."
                : "Đăng nhập tài khoản NGƯỜI GIAO CA để mở ngay xác nhận bàn giao."}
            </p>
          </div>
        )}

        {chuaCoUrlHopLe && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2">
            <div className="text-[11px] font-black text-amber-900">
              ⚠️ Chưa dán link API (/exec) vào{" "}
              <code className="font-mono bg-white px-1 rounded">
                HangSoHeThong.ts
              </code>
              . Dán tạm link tại đây để kết nối ngay:
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={urlTam}
                onChange={(e) => {
                  setUrlTam(e.target.value);
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-mono"
              />
              <button
                type="button"
                disabled={dangLuuUrl}
                onClick={() => {
                  void handleLuuUrlTam();
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase shrink-0"
              >
                {dangLuuUrl ? "..." : "Lưu"}
              </button>
            </div>
          </div>
        )}

        {loi && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{loi}</span>
          </div>
        )}

        {/* ==================== BƯỚC 1: FORM TÀI KHOẢN + MẬT KHẨU ==================== */}
        {!challenge ? (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-extrabold text-slate-800 mb-1.5">
                  Tài khoản đăng nhập
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={id}
                    onChange={(e) => {
                      setId(e.target.value);
                    }}
                    placeholder="Nhập ID (VD: thlong, pmman, httong...)"
                    autoComplete="username"
                    autoFocus
                    className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-300 bg-slate-50/70 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15 text-sm font-bold text-slate-900 focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-extrabold text-slate-800 mb-1.5">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={hienMatKhau ? "text" : "password"}
                    value={matKhau}
                    onChange={(e) => {
                      setMatKhau(e.target.value);
                    }}
                    placeholder="Nhập mật khẩu..."
                    autoComplete="current-password"
                    className="w-full pl-11 pr-11 py-3.5 rounded-2xl border border-slate-300 bg-slate-50/70 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15 text-sm font-bold text-slate-900 focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setHienMatKhau((prev) => !prev);
                    }}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    title={hienMatKhau ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {hienMatKhau ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={dangTai}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#0EA5E9] via-[#2563EB] to-[#4F46E5] hover:opacity-95 disabled:opacity-60 text-white font-black text-sm uppercase tracking-wider shadow-[0_12px_28px_rgba(37,99,235,0.3)] transition"
              >
                {dangTai ? "Đang xác thực hệ thống..." : "ĐĂNG NHẬP HỆ THỐNG"}
              </button>
            </form>

            <div className="px-3.5 py-2.5 rounded-2xl bg-sky-50/80 border border-sky-200/80 flex items-start gap-2 text-[11px] font-semibold text-sky-900">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                <strong>Quy trình chuẩn 100% Trong App:</strong> Đăng nhập App
                ORIO trên <strong>Điện thoại chính chủ</strong> để duyệt PC 1
                chạm (FaceID / Vân tay), quét nhập kho &amp; bàn giao ca. Không
                dùng Camera ngoài hay trình duyệt khác!
              </span>
            </div>
          </>
        ) : (
          /* ==================== BƯỚC 2: XÁC THỰC 2 LỚP (2FA 120 GIÂY) ==================== */
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => {
                  matKhauDaNhapRef.current = "";
                  setChallenge(null);
                  setLoi("");
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Quay lại
              </button>
              <div className="flex items-center gap-1.5 text-xs font-black">
                <span className="text-slate-700 orio-vn-name truncate max-w-[160px]">
                  {challenge.userName}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-lg font-mono flex items-center gap-1 ${
                    conLai2FAGiay <= 20
                      ? "bg-rose-100 text-rose-800 animate-pulse"
                      : "bg-sky-100 text-sky-900"
                  }`}
                >
                  <Clock className="w-3 h-3" /> {conLai2FAGiay}s
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100">
              <button
                type="button"
                onClick={() => {
                  setTab2FA("PRIMARY");
                  setLoi("");
                }}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-black transition ${
                  tab2FA === "PRIMARY"
                    ? "bg-white text-sky-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {challenge.deviceType === "MOBILE"
                  ? "FaceID / Máy"
                  : "Duyệt Trong App"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab2FA("ADMIN_OTP");
                  setLoi("");
                }}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-black transition ${
                  tab2FA === "ADMIN_OTP"
                    ? "bg-white text-amber-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Mã Admin 6 số
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab2FA("SECOND_PASSWORD");
                  setLoi("");
                }}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-black transition ${
                  tab2FA === "SECOND_PASSWORD"
                    ? "bg-white text-indigo-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Mật mã cấp 2
              </button>
            </div>

            {conLai2FAGiay <= 0 ? (
              dangChoXacNhanCuoi2FA ? (
                <div className="p-4 rounded-2xl bg-sky-50 border-2 border-sky-300 text-center space-y-2">
                  <div className="text-xs font-black text-sky-900 animate-pulse">
                    ⏳ Đang kiểm tra xác nhận cuối cùng từ điện thoại chính
                    chủ...
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-center space-y-2">
                  <div className="text-xs font-black text-rose-800">
                    ⏰ Phiên xác thực 2FA đã hết hạn 120 giây!
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      matKhauDaNhapRef.current = "";
                      setChallenge(null);
                      setLoi("");
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black uppercase"
                  >
                    Đăng Nhập Lại Từ Đầu
                  </button>
                </div>
              )
            ) : tab2FA === "PRIMARY" ? (
              !challenge.canUsePhoneApproval ? (
                <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-2 text-xs font-bold text-amber-950">
                  <div className="font-black uppercase text-amber-900">
                    🔒 Tài khoản chưa có điện thoại chính chủ được duyệt!
                  </div>
                  <p className="font-semibold leading-relaxed">
                    Trạng thái máy hiện tại:{" "}
                    <strong>{challenge.deviceStatus || "UNBOUND"}</strong>. Vui
                    lòng chuyển sang tab <strong>Mã Admin 6 số</strong> (nhờ
                    Admin cấp mã khẩn cấp 1 lần hoặc bật Miễn 2FA tạm 15 phút để
                    vào đăng ký sinh trắc học).
                  </p>
                </div>
              ) : challenge.deviceType === "MOBILE" ? (
                <div className="p-5 rounded-2xl bg-sky-50 border-2 border-sky-300 text-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg">
                    <Fingerprint className="w-9 h-9" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-black uppercase text-slate-900">
                      Xác Thực Điện Thoại Chính Chủ
                    </div>
                    <p className="text-xs font-semibold text-slate-600">
                      Thiết bị đã khóa:{" "}
                      <strong>
                        {challenge.deviceLabel || "Máy chính chủ"}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={dangXacThuc2FA}
                    onClick={() => {
                      void handleXacThucSinhTracMobile();
                    }}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-sky-600 hover:opacity-95 disabled:opacity-50 text-white text-sm font-black uppercase tracking-wide shadow-lg flex items-center justify-center gap-2"
                  >
                    <Fingerprint className="w-5 h-5" />
                    <span>
                      {dangXacThuc2FA
                        ? "Đang xác thực..."
                        : "Chạm FaceID / Vân Tay Để Vào App"}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-sky-50/90 border-2 border-sky-300 space-y-3">
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="bg-white p-2 rounded-2xl border-2 border-sky-200 shadow-sm shrink-0 w-44 h-44 flex items-center justify-center">
                      {qrInlineDataUrl ? (
                        <img
                          src={qrInlineDataUrl}
                          alt="QR Duyệt Đăng Nhập PC (Nội tuyến)"
                          className="w-40 h-40 object-contain rounded-lg"
                        />
                      ) : (
                        <span className="text-[11px] font-bold text-slate-400">
                          Đang tạo QR...
                        </span>
                      )}
                    </div>
                    <div className="flex-1 text-center sm:text-left space-y-2">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-600 text-white text-[10px] font-black uppercase">
                        <MonitorCheck className="w-3.5 h-3.5" /> Đang chờ App
                        điện thoại duyệt...
                      </div>
                      <div>
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Mã Đối Chiếu 4 Số
                        </div>
                        <div className="text-3xl font-black font-mono tracking-[0.3em] text-sky-950">
                          {challenge.verifyCode}
                        </div>
                      </div>
                      <p className="text-[11px] font-semibold text-slate-700 leading-relaxed">
                        • <strong>Cách 1 (Khuyên dùng):</strong> Mở{" "}
                        <strong>App ORIO</strong> đã đăng nhập trên điện thoại
                        chính chủ (<strong>{challenge.deviceLabel}</strong>) ➔
                        chạm <strong>Cho Phép (FaceID)</strong> trên Popup vừa
                        bật!
                        <br />• <strong>Cách 2:</strong> Bấm nút{" "}
                        <strong>Quét QR Bàn Giao / QR Ca</strong> ngay bên trong
                        App ORIO để soi vào mã QR bên cạnh.
                      </p>
                    </div>
                  </div>
                </div>
              )
            ) : tab2FA === "ADMIN_OTP" ? (
              <form
                onSubmit={handleXacThucOtpAdmin}
                className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3"
              >
                <div className="text-xs font-black uppercase text-amber-950 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-700" />
                  <span>Mã Khẩn Cấp 6 Số Từ Admin (Dùng 1 Lần • 15 Phút)</span>
                </div>
                <p className="text-[11px] font-semibold text-amber-900">
                  Dùng khi mất/hỏng/quên điện thoại hoặc cần đăng nhập lần đầu
                  để đăng ký máy mới.
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpAdmin}
                  onChange={(e) => {
                    setOtpAdmin(e.target.value.replace(/\D/g, "").slice(0, 6));
                  }}
                  placeholder="Nhập 6 chữ số..."
                  className="w-full px-4 py-3 rounded-xl border-2 border-amber-300 bg-white text-center text-2xl font-mono font-black tracking-[0.35em] text-slate-900 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={dangXacThuc2FA || otpAdmin.length !== 6}
                  className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black uppercase shadow-sm"
                >
                  {dangXacThuc2FA
                    ? "Đang kiểm tra mã..."
                    : "Xác Nhận Mã Khẩn Cấp Admin"}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleXacThucMatMaCap2}
                className="p-4 rounded-2xl bg-indigo-50 border-2 border-indigo-300 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-black uppercase text-indigo-950 flex items-center gap-1.5">
                    <Moon className="w-4 h-4 text-indigo-600" />
                    <span>Mật Mã Cấp 2 (Chỉ Mở 17:00 – 07:00)</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                      challenge.isNightWindow
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {challenge.isNightWindow
                      ? "Đang mở ca đêm"
                      : "Khóa ban ngày"}
                  </span>
                </div>

                {!challenge.isNightWindow ? (
                  <div className="p-3 rounded-xl bg-rose-100/80 border border-rose-300 text-rose-900 text-xs font-bold leading-relaxed">
                    🔒 Hiện đang trong khung giờ ban ngày (07:00 – 16:59 GMT+7).
                    Mật mã cấp 2 tự động khóa để đảm bảo an toàn — vui lòng dùng{" "}
                    <strong>Điện thoại chính chủ</strong> hoặc nhờ Admin cấp mã
                    6 số!
                  </div>
                ) : !challenge.hasSecondPassword ? (
                  <div className="p-3 rounded-xl bg-amber-100/80 border border-amber-300 text-amber-950 text-xs font-bold">
                    Tài khoản của bạn chưa thiết lập Mật mã cấp 2. Sau khi vào
                    App, bấm biểu tượng <strong>Ổ khóa</strong> cạnh tên trên
                    thanh tiêu đề để cài đặt!
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <input
                        type={hienMatMaCap2 ? "text" : "password"}
                        value={matMaCap2}
                        onChange={(e) => {
                          setMatMaCap2(e.target.value);
                        }}
                        placeholder="Nhập Mật mã cấp 2 cá nhân..."
                        className="w-full px-4 py-3 pr-11 rounded-xl border-2 border-indigo-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setHienMatMaCap2((prev) => !prev);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400"
                      >
                        {hienMatMaCap2 ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={dangXacThuc2FA || !matMaCap2.trim()}
                      className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase shadow-sm"
                    >
                      {dangXacThuc2FA
                        ? "Đang kiểm tra..."
                        : "Đăng Nhập Bằng Mật Mã Cấp 2 (Ca Đêm)"}
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== MODAL ĐỔI MẬT KHẨU MẠNH (KHỚP 100% SERVER + C4) ==================== */

export interface HopThoaiDoiMatKhauProps {
  dangMo: boolean;
  batBuoc: boolean;
  apiUrl: string;
  token: string;
  userId: string;
  hoTen: string;
  deviceType?: LoaiThietBiDangNhap;
  onDong: () => void;
  onThanhCong: (
    newToken: string,
    nextActiveSession?: PhienLamViec | null
  ) => void;
  onDangXuat: () => void;
}

export function HopThoaiDoiMatKhau({
  dangMo,
  batBuoc,
  apiUrl,
  token,
  userId,
  hoTen,
  deviceType = "PC",
  onDong,
  onThanhCong,
  onDangXuat,
}: HopThoaiDoiMatKhauProps) {
  const [oldPw, setOldPw] = useState<string>("");
  const [newPw, setNewPw] = useState<string>("");
  const [confirmPw, setConfirmPw] = useState<string>("");
  const [hienPw, setHienPw] = useState<boolean>(false);
  const [dangLuu, setDangLuu] = useState<boolean>(false);
  const [loi, setLoi] = useState<string>("");

  const danhGiaDoManh = useMemo(
    () => kiemTraDoManhMatKhau(newPw, userId),
    [newPw, userId]
  );

  if (!dangMo) return null;

  const khopXacNhan = confirmPw.length > 0 && newPw.trim() === confirmPw.trim();

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    setLoi("");

    const check = kiemTraDoManhMatKhau(newPw.trim(), userId);
    if (!check.hopLe) {
      setLoi(check.thongBaoLoiDauTien);
      return;
    }
    if (newPw.trim() !== confirmPw.trim()) {
      setLoi("Mật khẩu xác nhận chưa trùng khớp.");
      return;
    }
    if (newPw.trim() === oldPw.trim()) {
      setLoi("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setDangLuu(true);
    const res = await goiApiGas(
      apiUrl,
      "changePassword",
      {
        oldPassword: oldPw.trim(),
        newPassword: newPw.trim(),
        deviceType,
      },
      token
    );
    setDangLuu(false);
    if (!res.net || res.body.status !== "success") {
      setLoi(String(res.body.message || "Không thể đổi mật khẩu."));
      return;
    }
    setOldPw("");
    setNewPw("");
    setConfirmPw("");
    const nextSes =
      res.body.activeSession !== undefined
        ? (res.body.activeSession as PhienLamViec | null)
        : undefined;
    onThanhCong(String(res.body.token || token), nextSes);
  };

  return (
    <div className="no-print fixed inset-0 z-[65] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-sky-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-slate-900">
                {batBuoc
                  ? "Thiết Lập Mật Khẩu Bảo Mật Bắt Buộc"
                  : "Đổi Mật Khẩu Cá Nhân"}
              </h3>
              <p className="text-xs font-semibold text-slate-500 orio-vn-name">
                Nhân viên: {hoTen} ({userId})
              </p>
            </div>
          </div>
          {!batBuoc && (
            <button
              type="button"
              onClick={onDong}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {batBuoc && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold leading-relaxed">
            Mật khẩu hiện tại của bạn là mật khẩu mặc định hoặc chưa đạt tiêu
            chuẩn an toàn mới. Vui lòng nâng cấp ngay để bảo vệ dấu vết truyền
            máu!
          </div>
        )}

        {loi && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{loi}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Mật khẩu hiện tại
            </label>
            <input
              type={hienPw ? "text" : "password"}
              value={oldPw}
              onChange={(e) => {
                setOldPw(e.target.value);
              }}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">
                Mật khẩu mới (Chuẩn bảo mật mạnh)
              </label>
              <button
                type="button"
                onClick={() => {
                  setHienPw((prev) => !prev);
                }}
                className="text-[11px] font-bold text-sky-700 hover:underline flex items-center gap-1"
              >
                {hienPw ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Ẩn
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Hiện
                  </>
                )}
              </button>
            </div>
            <input
              type={hienPw ? "text" : "password"}
              value={newPw}
              onChange={(e) => {
                setNewPw(e.target.value);
              }}
              placeholder="VD: Orio@Blood94!"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-sky-200 focus:border-sky-500 text-sm font-bold focus:outline-none"
            />
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            {danhGiaDoManh.danhSachTieuChi.map((tc) => (
              <div
                key={tc.ma}
                className={`flex items-center gap-2 text-[11px] font-bold ${
                  tc.dat ? "text-emerald-700" : "text-slate-500"
                }`}
              >
                {tc.dat ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}
                <span>{tc.nhan}</span>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nhập lại mật khẩu mới
            </label>
            <input
              type={hienPw ? "text" : "password"}
              value={confirmPw}
              onChange={(e) => {
                setConfirmPw(e.target.value);
              }}
              required
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold ${
                confirmPw.length > 0
                  ? khopXacNhan
                    ? "border-emerald-400 bg-emerald-50/40"
                    : "border-rose-400 bg-rose-50/40"
                  : "border-slate-300"
              }`}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={batBuoc ? onDangXuat : onDong}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              {batBuoc ? "Đăng xuất" : "Hủy"}
            </button>
            <button
              type="submit"
              disabled={dangLuu || !danhGiaDoManh.hopLe || !khopXacNhan}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:opacity-95 disabled:opacity-40 text-white text-xs font-black uppercase shadow-sm"
            >
              {dangLuu ? "Đang lưu..." : "Cập Nhật Mật Khẩu"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============= MODAL ĐẶT / ĐỔI MẬT MÃ CẤP 2 (KHUNG ĐÊM 17:00 – 07:00 GMT+7) ============= */

function kiemTraMatMaCap2Client(spw: string, userId: string): string {
  const s = spw.trim();
  if (s.length < 6 || s.length > 32 || /\s/.test(s)) {
    return "Mật mã cấp 2 phải có từ 6 đến 32 ký tự và không chứa khoảng trắng.";
  }
  if (/(.)\1{2,}/.test(s)) {
    return "Không được lặp 3 ký tự giống nhau liên tiếp (VD: 000000, 111111).";
  }
  if (/^\d{6,}$/.test(s)) {
    for (let i = 0; i <= s.length - 4; i++) {
      const d0 = Number(s[i]);
      const d1 = Number(s[i + 1]);
      const d2 = Number(s[i + 2]);
      const d3 = Number(s[i + 3]);
      const step = d1 - d0;
      if (
        (step === 1 || step === -1 || step === 2 || step === -2) &&
        d2 - d1 === step &&
        d3 - d2 === step
      ) {
        return "Không được dùng dãy số tiến/lùi đơn giản (VD: 123456, 654321, 246802).";
      }
    }
  }
  const uid = userId.trim().toLowerCase();
  if (uid.length >= 3 && s.toLowerCase().includes(uid)) {
    return "Mật mã cấp 2 không được chứa ID tài khoản.";
  }
  return "";
}

export interface HopThoaiMatMaCap2Props {
  dangMo: boolean;
  apiUrl: string;
  token: string;
  userId: string;
  hoTen: string;
  daCoMatMaCap2: boolean;
  onDong: () => void;
  onThanhCong: (updatedUser?: ThongTinNguoiDung) => void;
}

export function HopThoaiMatMaCap2({
  dangMo,
  apiUrl,
  token,
  userId,
  hoTen,
  daCoMatMaCap2,
  onDong,
  onThanhCong,
}: HopThoaiMatMaCap2Props) {
  const [mainPw, setMainPw] = useState<string>("");
  const [secondPw, setSecondPw] = useState<string>("");
  const [confirmSecondPw, setConfirmSecondPw] = useState<string>("");
  const [hienPw, setHienPw] = useState<boolean>(false);
  const [dangLuu, setDangLuu] = useState<boolean>(false);
  const [loi, setLoi] = useState<string>("");

  const loiQuyTac = useMemo(() => {
    if (!secondPw) return "";
    return kiemTraMatMaCap2Client(secondPw, userId);
  }, [secondPw, userId]);

  if (!dangMo) return null;

  const khopXacNhan =
    confirmSecondPw.length > 0 && secondPw.trim() === confirmSecondPw.trim();

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();
    setLoi("");

    if (!mainPw.trim()) {
      setLoi(
        "Vui lòng nhập Mật khẩu đăng nhập chính để xác nhận chủ tài khoản."
      );
      return;
    }
    const err = kiemTraMatMaCap2Client(secondPw, userId);
    if (err) {
      setLoi(err);
      return;
    }
    if (secondPw.trim() === mainPw.trim()) {
      setLoi("Mật mã cấp 2 phải khác với Mật khẩu đăng nhập chính!");
      return;
    }
    if (!khopXacNhan) {
      setLoi("Mật mã cấp 2 nhập lại chưa trùng khớp.");
      return;
    }

    setDangLuu(true);
    const res = await goiApiGas(
      apiUrl,
      "setSecondPassword",
      {
        mainPassword: mainPw.trim(),
        secondPassword: secondPw.trim(),
      },
      token
    );
    setDangLuu(false);

    if (!res.net || res.body.status !== "success") {
      setLoi(String(res.body.message || "Không thể lưu Mật mã cấp 2."));
      return;
    }

    setMainPw("");
    setSecondPw("");
    setConfirmSecondPw("");
    onThanhCong(res.body.user as ThongTinNguoiDung | undefined);
  };

  return (
    <div className="no-print fixed inset-0 z-[65] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-indigo-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-slate-900">
                {daCoMatMaCap2
                  ? "Đổi Mật Mã Cấp 2"
                  : "Đặt Mật Mã Cấp 2 Dự Phòng"}
              </h3>
              <p className="text-xs font-semibold text-slate-500 orio-vn-name">
                Nhân viên: {hoTen} ({userId})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDong}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-950 text-xs font-semibold flex items-start gap-2 leading-relaxed">
          <Moon className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <span>
            Dùng thay thế Điện thoại chính chủ khi trực đêm lỡ quên/hết pin máy.
            Bạn được phép đặt/đổi 24/7 nhưng hệ thống{" "}
            <strong>chỉ mở cho dùng đúng khung 17:00 – 07:00 GMT+7</strong>.
          </span>
        </div>

        {loi && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{loi}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">
                Mật khẩu đăng nhập chính hiện tại *
              </label>
              <button
                type="button"
                onClick={() => {
                  setHienPw((prev) => !prev);
                }}
                className="text-[11px] font-bold text-indigo-700 hover:underline flex items-center gap-1"
              >
                {hienPw ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Ẩn
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Hiện
                  </>
                )}
              </button>
            </div>
            <input
              type={hienPw ? "text" : "password"}
              value={mainPw}
              onChange={(e) => {
                setMainPw(e.target.value);
              }}
              required
              placeholder="Nhập mật khẩu chính để xác minh..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Mật mã cấp 2 mới (6 – 32 ký tự, không khoảng trắng) *
            </label>
            <input
              type={hienPw ? "text" : "password"}
              value={secondPw}
              onChange={(e) => {
                setSecondPw(e.target.value);
              }}
              required
              placeholder="Khác mật khẩu chính, cấm 123456 / 111111..."
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-indigo-200 focus:border-indigo-500 text-sm font-bold focus:outline-none"
            />
            {loiQuyTac && (
              <p className="mt-1 text-[11px] font-bold text-rose-700">
                {loiQuyTac}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nhập lại Mật mã cấp 2 *
            </label>
            <input
              type={hienPw ? "text" : "password"}
              value={confirmSecondPw}
              onChange={(e) => {
                setConfirmSecondPw(e.target.value);
              }}
              required
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold ${
                confirmSecondPw.length > 0
                  ? khopXacNhan
                    ? "border-emerald-400 bg-emerald-50/40"
                    : "border-rose-400 bg-rose-50/40"
                  : "border-slate-300"
              }`}
            />
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-[11px] font-semibold text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Mật mã cấp 2 được băm bảo mật 160 vòng SHA-256 trên máy chủ. Nếu
              quên, báo Admin xóa để đặt lại.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onDong}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={
                dangLuu ||
                !mainPw.trim() ||
                !secondPw.trim() ||
                Boolean(loiQuyTac) ||
                !khopXacNhan
              }
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 disabled:opacity-40 text-white text-xs font-black uppercase shadow-sm"
            >
              {dangLuu
                ? "Đang lưu..."
                : daCoMatMaCap2
                ? "Cập Nhật Mật Mã Cấp 2"
                : "Lưu Mật Mã Cấp 2"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ManHinhDangNhap;
