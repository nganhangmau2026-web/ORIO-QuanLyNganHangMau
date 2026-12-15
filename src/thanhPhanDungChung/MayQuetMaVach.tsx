/**
 * ============================================================================
 *  CAMERA QUÉT FULL-HD 1:1 (WINDOWS • ANDROID • iOS — QR ↔ BARCODE 1D) — V4.2.6
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.2.6 (Hiệu ứng quét rõ nét & mở khóa âm thanh 3 nền tảng):
 *    1. Tự gọi moKhoaAmThanhYKhoa() ngay tại các thao tác chạm trên Camera
 *       giúp iOS Safari/PWA, Android & Windows phát âm thanh quét ổn định
 *    2. Thêm hiệu ứng chớp viền & huy hiệu nổi trực tiếp trên khung ngắm mỗi
 *       khi bắt mã thành công (xanh ngọc) hoặc nhận phản hồi từ màn hình cha
 *       (THANH_CONG xanh lá / CANH_BAO vàng / LOI đỏ) kèm bộ đếm quét liên tục
 *  - Bảo toàn: Luồng video HD 1280×720, jsQR + Quagga2 trên iPhone, phần cứng
 *    BarcodeDetector trên Android, Chụp Ảnh Macro 12MP & nhapMaDuPhong (z-[85])
 * ============================================================================
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Barcode,
  Camera,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  Keyboard,
  QrCode,
  ScanLine,
  X,
  ZoomIn,
} from "lucide-react";
import Quagga from "@ericblade/quagga2";
import jsQR from "jsqr";
import type { CheDoQuetCamera } from "../cauHinh/KieuDuLieu";
import {
  moKhoaAmThanhYKhoa,
  phatAmBipNganMayQuet,
} from "../dichVu/AmThanhYKhoa";

interface NativeBarcodeResult {
  rawValue: string;
}

interface NativeBarcodeDetector {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement
  ) => Promise<NativeBarcodeResult[]>;
}

interface NativeBarcodeDetectorCtor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

interface ExtendedMediaCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
  zoom?: { min: number; max: number; step: number };
}

interface ExtendedConstraintSet extends MediaTrackConstraintSet {
  torch?: boolean;
  zoom?: number;
  focusMode?: string;
}

export interface CauHinhNhapMaDuPhongCamera {
  nhanNut: string;
  tieuDe: string;
  moTa: string;
  doDai: number;
  placeholder?: string;
  chiSo?: boolean;
  onXacNhanMa: (ma: string) => void;
}

export interface ThongBaoPhanHoiCamera {
  loai: "THANH_CONG" | "CANH_BAO" | "LOI";
  tieuDe: string;
  chiTiet?: string;
  at: number;
}

export interface MayQuetMaVachProps {
  dangMo: boolean;
  tieuDe?: string;
  moTa?: string;
  cheDoLienTuc?: boolean;
  cheDoMacDinh?: CheDoQuetCamera;
  tatAmMacDinh?: boolean;
  nhapMaDuPhong?: CauHinhNhapMaDuPhongCamera;
  thongBaoPhanHoi?: ThongBaoPhanHoiCamera | null;
  demSoLuongQuet?: number;
  onQuetThanhCong: (maQuetDuoc: string) => void;
  onDong: () => void;
}

const SAME_CODE_COOLDOWN_MS = 2200;

let activeStreamReleasePromise: Promise<void> = Promise.resolve();

interface KetQuaQuaggaNoiBo {
  code: string;
  avgErr: number;
}

function giaiMaBarcodeBangQuagga(
  dataUrl: string,
  sizePx: number
): Promise<KetQuaQuaggaNoiBo | null> {
  return new Promise((resolve) => {
    try {
      Quagga.decodeSingle(
        {
          src: dataUrl,
          numOfWorkers: 0,
          locate: true,
          inputStream: {
            size: sizePx,
          },
          decoder: {
            readers: [
              "code_128_reader",
              "code_39_reader",
              "codabar_reader",
              "ean_reader",
              "ean_8_reader",
              "i2of5_reader",
            ],
          },
        },
        (result) => {
          const rawCode = result?.codeResult?.code;
          if (!rawCode || rawCode.trim().length < 4) {
            resolve(null);
            return;
          }
          const decodedCodes = result?.codeResult?.decodedCodes;
          let avgErr = 0;
          if (Array.isArray(decodedCodes) && decodedCodes.length > 0) {
            const errs = decodedCodes
              .map((c) => (typeof c.error === "number" ? c.error : NaN))
              .filter((n) => Number.isFinite(n));
            if (errs.length > 0) {
              avgErr = errs.reduce((a, b) => a + b, 0) / errs.length;
            }
          }
          resolve({ code: rawCode.trim(), avgErr });
        }
      );
    } catch {
      resolve(null);
    }
  });
}

function giaiMaQrTuCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const w = canvas.width;
  const h = canvas.height;
  if (w < 16 || h < 16) return null;
  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
      inversionAttempts: "attemptBoth",
    });
    const text = decoded?.data?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export function MayQuetMaVach({
  dangMo,
  tieuDe = "Quét Mã Túi Máu (QR / Barcode)",
  moTa = "Giữ mã nằm gọn trong khung ngắm. Nếu tem quá bóng/mờ trên iPhone, bấm Chụp Ảnh Đọc Mã để dùng lấy nét Macro.",
  cheDoLienTuc = false,
  cheDoMacDinh = "QR",
  tatAmMacDinh = false,
  nhapMaDuPhong,
  thongBaoPhanHoi = null,
  demSoLuongQuet,
  onQuetThanhCong,
  onDong,
}: MayQuetMaVachProps) {
  const [cheDoQuet, setCheDoQuet] = useState<CheDoQuetCamera>(cheDoMacDinh);
  const [cheDoEngine, setCheDoEngine] = useState<"NATIVE" | "JS_HD">("JS_HD");
  const [loiCamera, setLoiCamera] = useState<string>("");
  const [hoTroFlash, setHoTroFlash] = useState<boolean>(false);
  const [batFlash, setBatFlash] = useState<boolean>(false);
  const [hoTroZoomPhanCung, setHoTroZoomPhanCung] = useState<boolean>(false);
  const [maxZoom, setMaxZoom] = useState<number>(3);
  const [mucZoom, setMucZoom] = useState<number>(1);
  const [maVuaQuet, setMaVuaQuet] = useState<string>("");
  const [soLanBatPhien, setSoLanBatPhien] = useState<number>(0);
  const [flashOverlay, setFlashOverlay] = useState<
    "THANH_CONG" | "CANH_BAO" | "LOI" | null
  >(null);
  const [huyHieuNoi, setHuyHieuNoi] = useState<ThongBaoPhanHoiCamera | null>(
    null
  );
  const [dangDocAnhChup, setDangDocAnhChup] = useState<boolean>(false);
  const [thongBaoAnhChup, setThongBaoAnhChup] = useState<string>("");

  const [dangNhapMaTay, setDangNhapMaTay] = useState<boolean>(false);
  const [maNhapTay, setMaNhapTay] = useState<string>("");
  const [loiNhapTay, setLoiNhapTay] = useState<string>("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeTrackRef = useRef<MediaStreamTrack | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const badgeTimerRef = useRef<number | null>(null);
  const singleScanLockedRef = useRef<boolean>(false);
  const decodingFrameRef = useRef<boolean>(false);
  const frameCounterRef = useRef<number>(0);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const barcodeConfirmRef = useRef<{ code: string; at: number }>({
    code: "",
    at: 0,
  });

  const onQuetRef = useRef(onQuetThanhCong);
  const onDongRef = useRef(onDong);
  const tatAmRef = useRef<boolean>(tatAmMacDinh);
  const dangNhapMaTayRef = useRef<boolean>(dangNhapMaTay);
  const mucZoomRef = useRef<number>(mucZoom);
  const hoTroZoomPhanCungRef = useRef<boolean>(hoTroZoomPhanCung);

  useEffect(() => {
    onQuetRef.current = onQuetThanhCong;
    onDongRef.current = onDong;
    tatAmRef.current = tatAmMacDinh;
  }, [onQuetThanhCong, onDong, tatAmMacDinh]);

  useEffect(() => {
    dangNhapMaTayRef.current = dangNhapMaTay;
  }, [dangNhapMaTay]);

  useEffect(() => {
    mucZoomRef.current = mucZoom;
    hoTroZoomPhanCungRef.current = hoTroZoomPhanCung;
  }, [mucZoom, hoTroZoomPhanCung]);

  const kichHoatHieuUngChop = useCallback(
    (
      loai: "THANH_CONG" | "CANH_BAO" | "LOI",
      tieuDeHuyHieu?: string,
      chiTietHuyHieu?: string
    ) => {
      setFlashOverlay(loai);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        flashTimerRef.current = null;
        setFlashOverlay(null);
      }, 650);

      if (tieuDeHuyHieu) {
        setHuyHieuNoi({
          loai,
          tieuDe: tieuDeHuyHieu,
          chiTiet: chiTietHuyHieu,
          at: Date.now(),
        });
        if (badgeTimerRef.current !== null) {
          window.clearTimeout(badgeTimerRef.current);
        }
        badgeTimerRef.current = window.setTimeout(() => {
          badgeTimerRef.current = null;
          setHuyHieuNoi(null);
        }, 2100);
      }
    },
    []
  );

  // Nhận phản hồi trạng thái thực tế từ màn hình cha (VD: KhoMauVaNhapKho báo trùng mã / cận date / đã thêm vào khay lô)
  useEffect(() => {
    if (!dangMo || !thongBaoPhanHoi) return;
    kichHoatHieuUngChop(
      thongBaoPhanHoi.loai,
      thongBaoPhanHoi.tieuDe,
      thongBaoPhanHoi.chiTiet
    );
  }, [dangMo, thongBaoPhanHoi, kichHoatHieuUngChop]);

  useEffect(() => {
    if (dangMo) {
      moKhoaAmThanhYKhoa();
      singleScanLockedRef.current = false;
      setCheDoQuet(cheDoMacDinh);
      setDangNhapMaTay(false);
      setMaNhapTay("");
      setLoiNhapTay("");
      setThongBaoAnhChup("");
      setSoLanBatPhien(0);
      setFlashOverlay(null);
      setHuyHieuNoi(null);
    }
  }, [dangMo, cheDoMacDinh]);

  const xuLyMaBatDuoc = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      if (!cheDoLienTuc && singleScanLockedRef.current) {
        return;
      }

      const now = Date.now();
      if (
        lastScanRef.current.code === code &&
        now - lastScanRef.current.at < SAME_CODE_COOLDOWN_MS
      ) {
        return;
      }
      lastScanRef.current = { code, at: now };

      if (!cheDoLienTuc) {
        singleScanLockedRef.current = true;
      }

      if (!tatAmRef.current) {
        phatAmBipNganMayQuet();
      }

      setSoLanBatPhien((prev) => prev + 1);
      setMaVuaQuet(code);
      setThongBaoAnhChup("");
      const maHienNgan = code.includes("|")
        ? code.split("|")[1]?.trim() || code
        : code;
      kichHoatHieuUngChop("THANH_CONG", `✓ Đã bắt mã: ${maHienNgan}`);

      onQuetRef.current(code);
      if (!cheDoLienTuc) {
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current);
        }
        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null;
          onDongRef.current();
        }, 220);
      }
    },
    [cheDoLienTuc, kichHoatHieuUngChop]
  );

  const donDepCamera = useCallback((): Promise<void> => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    if (badgeTimerRef.current !== null) {
      window.clearTimeout(badgeTimerRef.current);
      badgeTimerRef.current = null;
    }
    decodingFrameRef.current = false;

    const streamCanDung = streamRef.current;
    streamRef.current = null;
    activeTrackRef.current = null;

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.style.transform = "";
      videoEl.srcObject = null;
    }

    setBatFlash(false);
    setMucZoom(1);
    setHoTroFlash(false);
    setHoTroZoomPhanCung(false);
    setMaxZoom(3);
    setFlashOverlay(null);
    setHuyHieuNoi(null);

    const tacVuGiaiPhong = async (): Promise<void> => {
      if (streamCanDung) {
        streamCanDung.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // ignore
          }
        });
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 120);
        });
      }
    };

    const nextPromise = activeStreamReleasePromise
      .catch(() => undefined)
      .then(tacVuGiaiPhong);
    activeStreamReleasePromise = nextPromise;
    return nextPromise;
  }, []);

  const docKhaNangPhanCungTuTrack = useCallback(
    async (videoTrack: MediaStreamTrack | null): Promise<void> => {
      activeTrackRef.current = videoTrack;
      if (!videoTrack) {
        setHoTroFlash(false);
        setHoTroZoomPhanCung(false);
        setMaxZoom(3);
        return;
      }

      const caps =
        (videoTrack.getCapabilities?.() as ExtendedMediaCapabilities) || {};
      setHoTroFlash(Boolean(caps.torch));

      if (caps.zoom && caps.zoom.max > 1) {
        setHoTroZoomPhanCung(true);
        setMaxZoom(Math.min(3, Math.max(2, caps.zoom.max)));
      } else {
        setHoTroZoomPhanCung(false);
        setMaxZoom(3);
      }

      try {
        const afConstraints: MediaTrackConstraints = {
          advanced: [{ focusMode: "continuous" } as ExtendedConstraintSet],
        };
        await videoTrack.applyConstraints(afConstraints);
      } catch {
        // Không phải thiết bị nào cũng hỗ trợ focusMode
      }
    },
    []
  );

  useEffect(() => {
    if (!dangMo) {
      void donDepCamera();
      return;
    }

    let daHuy = false;
    singleScanLockedRef.current = false;
    barcodeConfirmRef.current = { code: "", at: 0 };
    frameCounterRef.current = 0;
    setLoiCamera("");
    setMaVuaQuet("");
    setMucZoom(1);
    setBatFlash(false);

    const khoiDongCamera = async (): Promise<void> => {
      await activeStreamReleasePromise;
      if (daHuy) return;

      if (!navigator.mediaDevices?.getUserMedia) {
        setLoiCamera(
          "Trình duyệt chưa hỗ trợ truy cập Camera trực tiếp. Bạn có thể dùng nút Chụp Ảnh Đọc Mã hoặc Nhập Mã bên dưới."
        );
        return;
      }

      const NativeCtor = (
        window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor }
      ).BarcodeDetector;

      const nativeFormats =
        cheDoQuet === "QR"
          ? ["qr_code", "data_matrix"]
          : ["code_128", "code_39", "codabar", "ean_13", "ean_8", "itf"];

      let nativeDetector: NativeBarcodeDetector | null = null;
      if (NativeCtor) {
        try {
          const supported = NativeCtor.getSupportedFormats
            ? await NativeCtor.getSupportedFormats()
            : ["qr_code", "code_128", "code_39"];
          const requiredFmt = cheDoQuet === "QR" ? "qr_code" : "code_128";
          if (supported.includes(requiredFmt)) {
            nativeDetector = new NativeCtor({ formats: nativeFormats });
          }
        } catch {
          nativeDetector = null;
        }
      }

      if (daHuy) return;
      setCheDoEngine(nativeDetector ? "NATIVE" : "JS_HD");

      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment" },
            audio: false,
          });
        } catch (err: unknown) {
          if (daHuy) return;
          const msg =
            err instanceof Error
              ? err.message
              : "Không thể truy cập Camera. Vui lòng cấp quyền Camera cho trình duyệt!";
          setLoiCamera(msg);
          return;
        }
      }

      if (daHuy || !stream) {
        stream?.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        return;
      }

      streamRef.current = stream;
      const videoTrack = stream.getVideoTracks()[0] || null;
      await docKhaNangPhanCungTuTrack(videoTrack);

      const videoEl = videoRef.current;
      if (!videoEl || daHuy) return;

      videoEl.srcObject = stream;
      videoEl.setAttribute("playsinline", "true");
      videoEl.muted = true;
      try {
        await videoEl.play();
      } catch {
        // Bỏ qua nếu Safari yêu cầu thao tác chạm tiếp theo
      }

      if (!canvasRef.current) {
        canvasRef.current = document.createElement("canvas");
      }

      const lenLichKhungKeTiep = (delayMs: number): void => {
        if (daHuy) return;
        if (!cheDoLienTuc && singleScanLockedRef.current) return;
        scanTimerRef.current = window.setTimeout(() => {
          scanTimerRef.current = null;
          void quetMotKhung();
        }, delayMs);
      };

      const quetMotKhung = async (): Promise<void> => {
        if (daHuy || !videoRef.current) return;
        if (!cheDoLienTuc && singleScanLockedRef.current) return;

        if (
          dangNhapMaTayRef.current ||
          decodingFrameRef.current ||
          videoRef.current.readyState < 2
        ) {
          lenLichKhungKeTiep(180);
          return;
        }

        const vEl = videoRef.current;
        const vw = vEl.videoWidth;
        const vh = vEl.videoHeight;
        if (vw < 100 || vh < 100) {
          lenLichKhungKeTiep(180);
          return;
        }

        decodingFrameRef.current = true;
        try {
          // 1. Tầng phần cứng Android Chrome (BarcodeDetector)
          if (nativeDetector) {
            try {
              const hits = await nativeDetector.detect(vEl);
              if (hits.length > 0 && hits[0].rawValue) {
                xuLyMaBatDuoc(hits[0].rawValue);
              }
            } catch {
              // Bỏ qua lỗi frame đơn lẻ
            }
            return;
          }

          // 2. Tầng Full-HD 1:1 cho iPhone / Safari WebKit (jsQR & Quagga2)
          const canvas = canvasRef.current;
          if (!canvas) return;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return;

          const digitalZoomFactor =
            !hoTroZoomPhanCungRef.current && mucZoomRef.current > 1
              ? mucZoomRef.current
              : 1;

          frameCounterRef.current += 1;

          if (cheDoQuet === "QR") {
            const quetToanKhung = frameCounterRef.current % 3 === 0;
            let sx = 0;
            let sy = 0;
            let sw = vw;
            let sh = vh;

            if (!quetToanKhung) {
              const baseSide = Math.min(vw, vh) * 0.78;
              const cropSide = Math.max(
                180,
                Math.floor(baseSide / digitalZoomFactor)
              );
              sx = Math.max(0, Math.floor((vw - cropSide) / 2));
              sy = Math.max(0, Math.floor((vh - cropSide) / 2));
              sw = Math.min(vw - sx, cropSide);
              sh = Math.min(vh - sy, cropSide);
            } else if (digitalZoomFactor > 1) {
              sw = Math.max(240, Math.floor(vw / digitalZoomFactor));
              sh = Math.max(240, Math.floor(vh / digitalZoomFactor));
              sx = Math.max(0, Math.floor((vw - sw) / 2));
              sy = Math.max(0, Math.floor((vh - sh) / 2));
            }

            const maxDim = quetToanKhung ? 800 : 640;
            const scale = Math.min(1, maxDim / Math.max(sw, sh));
            canvas.width = Math.max(64, Math.floor(sw * scale));
            canvas.height = Math.max(64, Math.floor(sh * scale));
            ctx.drawImage(
              vEl,
              sx,
              sy,
              sw,
              sh,
              0,
              0,
              canvas.width,
              canvas.height
            );

            const qrText = giaiMaQrTuCanvas(canvas);
            if (qrText) {
              xuLyMaBatDuoc(qrText);
            }
          } else {
            // Chế độ Barcode 1D trên iPhone: cắt dải ngang giữ nguyên pixel gốc HD (tối đa 960px ngang)
            const cropW = Math.max(
              320,
              Math.floor((vw * 0.94) / digitalZoomFactor)
            );
            const cropH = Math.max(
              140,
              Math.floor((vh * 0.48) / digitalZoomFactor)
            );
            const sx = Math.max(0, Math.floor((vw - cropW) / 2));
            const sy = Math.max(0, Math.floor((vh - cropH) / 2));
            const sw = Math.min(vw - sx, cropW);
            const sh = Math.min(vh - sy, cropH);

            const targetW = Math.min(960, sw);
            const scale = targetW / sw;
            canvas.width = Math.max(200, Math.floor(sw * scale));
            canvas.height = Math.max(80, Math.floor(sh * scale));
            ctx.drawImage(
              vEl,
              sx,
              sy,
              sw,
              sh,
              0,
              0,
              canvas.width,
              canvas.height
            );

            const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
            const hit = await giaiMaBarcodeBangQuagga(dataUrl, canvas.width);
            if (!daHuy && hit) {
              const now = Date.now();
              const trungKhungTruoc =
                barcodeConfirmRef.current.code === hit.code &&
                now - barcodeConfirmRef.current.at < 1500;
              barcodeConfirmRef.current = { code: hit.code, at: now };

              // Chấp nhận ngay khi độ tin cậy cao (avgErr <= 0.18) hoặc khớp 2 khung liên tiếp
              if (hit.avgErr <= 0.18 || trungKhungTruoc) {
                xuLyMaBatDuoc(hit.code);
              }
            }
          }
        } finally {
          decodingFrameRef.current = false;
          const nextDelay = nativeDetector
            ? 70
            : cheDoQuet === "QR"
            ? 120
            : 180;
          lenLichKhungKeTiep(nextDelay);
        }
      };

      lenLichKhungKeTiep(120);
    };

    void khoiDongCamera();

    return () => {
      daHuy = true;
      void donDepCamera();
    };
  }, [
    dangMo,
    cheDoQuet,
    cheDoLienTuc,
    donDepCamera,
    docKhaNangPhanCungTuTrack,
    xuLyMaBatDuoc,
  ]);

  const handleToggleFlash = async (): Promise<void> => {
    moKhoaAmThanhYKhoa();
    const track = activeTrackRef.current;
    if (!track) return;
    const nextFlash = !batFlash;
    try {
      await track.applyConstraints({
        advanced: [{ torch: nextFlash } as ExtendedConstraintSet],
      });
      setBatFlash(nextFlash);
    } catch {
      setHoTroFlash(false);
    }
  };

  const handleChangeZoom = async (val: number): Promise<void> => {
    moKhoaAmThanhYKhoa();
    const clamped = Math.max(1, Math.min(maxZoom, val));
    setMucZoom(clamped);

    if (hoTroZoomPhanCung) {
      const track = activeTrackRef.current;
      if (track) {
        try {
          await track.applyConstraints({
            advanced: [{ zoom: clamped } as ExtendedConstraintSet],
          });
          return;
        } catch {
          setHoTroZoomPhanCung(false);
        }
      }
    }
  };

  // Tầng cứu hộ Macro 12MP cho iPhone: chụp ảnh tĩnh và giải mã trực tiếp
  const handleChupAnhDocMa = (e: React.ChangeEvent<HTMLInputElement>): void => {
    moKhoaAmThanhYKhoa();
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setDangDocAnhChup(true);
    setThongBaoAnhChup("Đang phân tích ảnh chụp Macro...");

    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      void (async () => {
        try {
          const maxSide = 1400;
          const scale = Math.min(
            1,
            maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
          );
          const off = document.createElement("canvas");
          off.width = Math.max(
            100,
            Math.floor((img.naturalWidth || 800) * scale)
          );
          off.height = Math.max(
            100,
            Math.floor((img.naturalHeight || 600) * scale)
          );
          const ctx = off.getContext("2d", { willReadFrequently: true });
          if (!ctx) {
            setThongBaoAnhChup("Không thể khởi tạo bộ đọc ảnh.");
            return;
          }
          ctx.drawImage(img, 0, 0, off.width, off.height);

          let foundCode: string | null = null;

          // Ưu tiên giải mã đúng chế độ đang chọn, sau đó tự thử chế độ còn lại
          if (cheDoQuet === "QR") {
            foundCode = giaiMaQrTuCanvas(off);
            if (!foundCode) {
              const barHit = await giaiMaBarcodeBangQuagga(
                off.toDataURL("image/jpeg", 0.92),
                Math.min(1200, off.width)
              );
              if (barHit) foundCode = barHit.code;
            }
          } else {
            const barHit = await giaiMaBarcodeBangQuagga(
              off.toDataURL("image/jpeg", 0.92),
              Math.min(1200, off.width)
            );
            if (barHit) foundCode = barHit.code;
            if (!foundCode) {
              foundCode = giaiMaQrTuCanvas(off);
            }
          }

          if (foundCode) {
            setThongBaoAnhChup("");
            xuLyMaBatDuoc(foundCode);
          } else {
            setThongBaoAnhChup(
              "Chưa nhận diện được mã trong ảnh vừa chụp. Hãy chụp rõ nét, tránh chói đèn và thử lại!"
            );
          }
        } finally {
          URL.revokeObjectURL(objUrl);
          setDangDocAnhChup(false);
        }
      })();
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      setDangDocAnhChup(false);
      setThongBaoAnhChup("Không thể mở ảnh vừa chụp.");
    };
    img.src = objUrl;
  };

  const handleSubmitMaDuPhong = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    moKhoaAmThanhYKhoa();
    if (!nhapMaDuPhong) return;
    const clean =
      nhapMaDuPhong.chiSo !== false
        ? maNhapTay.replace(/\D/g, "").trim()
        : maNhapTay.trim();
    if (clean.length < nhapMaDuPhong.doDai) {
      setLoiNhapTay(
        `Vui lòng nhập đủ ${nhapMaDuPhong.doDai} ký tự theo yêu cầu!`
      );
      return;
    }
    setLoiNhapTay("");
    nhapMaDuPhong.onXacNhanMa(clean);
    onDongRef.current();
  };

  if (!dangMo) return null;

  const soLuongHienThi =
    typeof demSoLuongQuet === "number" ? demSoLuongQuet : soLanBatPhien;

  const khungFlashClass =
    flashOverlay === "LOI"
      ? "border-rose-500 shadow-[0_0_0_9999px_rgba(225,29,72,0.38)]"
      : flashOverlay === "CANH_BAO"
      ? "border-amber-400 shadow-[0_0_0_9999px_rgba(245,158,11,0.34)]"
      : flashOverlay === "THANH_CONG"
      ? "border-emerald-400 shadow-[0_0_0_9999px_rgba(16,185,129,0.35)]"
      : cheDoQuet === "QR"
      ? "border-cyan-300 shadow-[0_0_0_9999px_rgba(2,6,23,0.48)]"
      : "border-amber-300 shadow-[0_0_0_9999px_rgba(2,6,23,0.48)]";

  return (
    <div
      onPointerDown={() => {
        moKhoaAmThanhYKhoa();
      }}
      className="no-print fixed inset-0 z-[85] bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-md bg-white rounded-3xl overflow-hidden shadow-2xl border-2 border-sky-200 flex flex-col max-h-[92vh]">
        <div className="bg-gradient-to-r from-sky-100 via-indigo-50 to-violet-100 px-4 py-3 flex items-center justify-between border-b border-sky-200">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              {dangNhapMaTay ? (
                <Keyboard className="w-5 h-5" />
              ) : (
                <Camera className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-black text-slate-900 truncate">
                  {dangNhapMaTay && nhapMaDuPhong
                    ? nhapMaDuPhong.tieuDe
                    : tieuDe}
                </h3>
                {cheDoLienTuc && soLuongHienThi > 0 && !dangNhapMaTay && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0">
                    {soLuongHienThi} túi
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold text-sky-700 uppercase">
                {dangNhapMaTay
                  ? "Chế độ nhập mã dự phòng trong App"
                  : `${
                      cheDoQuet === "QR"
                        ? "Chế độ QR Code"
                        : "Chế độ Barcode 1D"
                    } • ${
                      cheDoEngine === "NATIVE"
                        ? "Phần cứng Android"
                        : "Full-HD 1:1 iOS"
                    }`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onDong}
            className="p-2 rounded-xl bg-white/80 hover:bg-rose-100 text-slate-600 hover:text-rose-700 transition"
            aria-label="Đóng Camera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CHUYỂN CHẾ ĐỘ QR ↔ BARCODE 1D (KHI ĐANG QUÉT CAMERA) */}
        {!dangNhapMaTay && (
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200">
            <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-2xl border border-sky-200 shadow-inner">
              <button
                type="button"
                onClick={() => {
                  moKhoaAmThanhYKhoa();
                  if (cheDoQuet !== "QR") setCheDoQuet("QR");
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 transition ${
                  cheDoQuet === "QR"
                    ? "bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-sky-50"
                }`}
              >
                <QrCode className="w-4 h-4 shrink-0" />
                <span>Quét QR Code</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  moKhoaAmThanhYKhoa();
                  if (cheDoQuet !== "BARCODE") setCheDoQuet("BARCODE");
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 transition ${
                  cheDoQuet === "BARCODE"
                    ? "bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-sm"
                    : "text-slate-600 hover:bg-rose-50"
                }`}
              >
                <Barcode className="w-4 h-4 shrink-0" />
                <span>Quét Barcode 1D</span>
              </button>
            </div>
          </div>
        )}

        {/* LUỒNG VIDEO FULL-HD 1:1 (GIỮ MOUNT ỔN ĐỊNH, ẨN KHI CHUYỂN NHẬP MÃ TAY) */}
        <div
          className={`relative bg-slate-950 w-full aspect-[4/3] overflow-hidden flex items-center justify-center ${
            dangNhapMaTay ? "hidden" : ""
          }`}
        >
          <video
            ref={(el) => {
              videoRef.current = el;
            }}
            playsInline
            muted
            autoPlay
            style={{
              transform:
                !hoTroZoomPhanCung && mucZoom > 1
                  ? `scale(${mucZoom.toFixed(2)})`
                  : undefined,
            }}
            className="w-full h-full object-cover transition-transform duration-150"
          />

          {/* Lớp chớp flash trực quan toàn khung ngắm khi bắt mã thành công / cảnh báo / lỗi */}
          {flashOverlay && (
            <div
              className={`pointer-events-none absolute inset-0 z-20 border-[6px] transition-opacity duration-200 ${
                flashOverlay === "LOI"
                  ? "bg-rose-500/25 border-rose-500"
                  : flashOverlay === "CANH_BAO"
                  ? "bg-amber-400/25 border-amber-400"
                  : "bg-emerald-400/25 border-emerald-400"
              }`}
            />
          )}

          {/* Khung ngắm thống nhất 100% giữa Android và iPhone */}
          {!loiCamera && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
              {cheDoQuet === "QR" ? (
                <div
                  className={`w-[62%] aspect-square max-h-[82%] rounded-2xl border-2 relative overflow-hidden transition-all duration-150 ${khungFlashClass}`}
                >
                  <div className="absolute top-2 left-2 w-5 h-5 border-t-4 border-l-4 border-cyan-300 rounded-tl" />
                  <div className="absolute top-2 right-2 w-5 h-5 border-t-4 border-r-4 border-cyan-300 rounded-tr" />
                  <div className="absolute bottom-2 left-2 w-5 h-5 border-b-4 border-l-4 border-cyan-300 rounded-bl" />
                  <div className="absolute bottom-2 right-2 w-5 h-5 border-b-4 border-r-4 border-cyan-300 rounded-br" />
                </div>
              ) : (
                <div
                  className={`w-[86%] h-[38%] rounded-2xl border-2 relative overflow-hidden transition-all duration-150 ${khungFlashClass}`}
                >
                  <div className="absolute inset-x-2 top-1/2 h-0.5 bg-rose-500 shadow-[0_0_12px_#fb7185] animate-pulse" />
                  <div className="absolute top-2 left-2 w-4 h-4 border-t-4 border-l-4 border-amber-300 rounded-tl" />
                  <div className="absolute top-2 right-2 w-4 h-4 border-t-4 border-r-4 border-amber-300 rounded-tr" />
                  <div className="absolute bottom-2 left-2 w-4 h-4 border-b-4 border-l-4 border-amber-300 rounded-bl" />
                  <div className="absolute bottom-2 right-2 w-4 h-4 border-b-4 border-r-4 border-amber-300 rounded-br" />
                </div>
              )}
            </div>
          )}

          {/* Huy hiệu nổi ngay trên khung ngắm xác nhận từng túi máu vừa quét */}
          {huyHieuNoi && !loiCamera && (
            <div className="pointer-events-none absolute bottom-3 inset-x-3 z-30 flex justify-center">
              <div
                className={`px-3.5 py-2 rounded-2xl shadow-xl border-2 text-xs font-black flex items-center gap-2 max-w-full ${
                  huyHieuNoi.loai === "LOI"
                    ? "bg-rose-600/95 border-rose-200 text-white"
                    : huyHieuNoi.loai === "CANH_BAO"
                    ? "bg-amber-400/95 border-amber-100 text-slate-950"
                    : "bg-emerald-600/95 border-emerald-200 text-white"
                }`}
              >
                {huyHieuNoi.loai === "THANH_CONG" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <div className="min-w-0 truncate">
                  <div className="truncate">{huyHieuNoi.tieuDe}</div>
                  {huyHieuNoi.chiTiet && (
                    <div className="text-[10px] font-bold opacity-90 truncate">
                      {huyHieuNoi.chiTiet}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {loiCamera && (
            <div className="absolute inset-0 z-20 bg-slate-900/95 p-6 flex flex-col items-center justify-center text-center space-y-3">
              <ScanLine className="w-10 h-10 text-rose-400" />
              <div className="text-xs font-bold text-rose-200 leading-relaxed">
                {loiCamera}
              </div>
              <div className="text-[11px] text-slate-300">
                Đảm bảo bạn đang truy cập qua đường dẫn HTTPS (Vercel) và đã bấm
                &quot;Cho phép&quot; quyền Camera.
              </div>
            </div>
          )}
        </div>

        {/* BẢNG NHẬP MÃ PIN / MÃ ĐỘNG DỰ PHÒNG NGAY TRONG CỬA SỔ CAMERA */}
        {dangNhapMaTay && nhapMaDuPhong ? (
          <form
            onSubmit={handleSubmitMaDuPhong}
            className="p-4 sm:p-5 space-y-3.5 bg-white"
          >
            <p className="text-xs font-semibold text-slate-600 text-center leading-relaxed">
              {nhapMaDuPhong.moTa}
            </p>

            {loiNhapTay && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold text-center">
                {loiNhapTay}
              </div>
            )}

            <input
              type="text"
              inputMode={nhapMaDuPhong.chiSo !== false ? "numeric" : "text"}
              maxLength={nhapMaDuPhong.doDai}
              autoFocus
              value={maNhapTay}
              onChange={(e) => {
                const raw = e.target.value;
                setMaNhapTay(
                  nhapMaDuPhong.chiSo !== false
                    ? raw.replace(/\D/g, "").slice(0, nhapMaDuPhong.doDai)
                    : raw.slice(0, nhapMaDuPhong.doDai)
                );
                if (loiNhapTay) setLoiNhapTay("");
              }}
              placeholder={
                nhapMaDuPhong.placeholder || "•".repeat(nhapMaDuPhong.doDai)
              }
              className="w-full py-3.5 px-4 rounded-2xl border-2 border-indigo-400 text-center text-3xl font-black tracking-[0.35em] font-mono text-slate-900 focus:outline-none focus:border-indigo-600"
            />

            <button
              type="submit"
              disabled={maNhapTay.trim().length < nhapMaDuPhong.doDai}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-95 disabled:opacity-45 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-md"
            >
              ✓ Xác Nhận Mã Dự Phòng
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDangNhapMaTay(false);
                  setLoiNhapTay("");
                }}
                className="py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-black uppercase flex items-center justify-center gap-1.5"
              >
                <Camera className="w-4 h-4" /> Quay lại Camera
              </button>
              <button
                type="button"
                onClick={onDong}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase"
              >
                Đóng
              </button>
            </div>
          </form>
        ) : (
          <div className="p-3.5 sm:p-4 space-y-2.5 bg-white">
            <input
              ref={(el) => {
                photoInputRef.current = el;
              }}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleChupAnhDocMa}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50/80 p-2.5 rounded-2xl border border-sky-200">
              <button
                type="button"
                disabled={!hoTroFlash}
                onClick={() => {
                  void handleToggleFlash();
                }}
                className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition shrink-0 ${
                  !hoTroFlash
                    ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                    : batFlash
                    ? "bg-amber-400 text-slate-950 shadow-sm"
                    : "bg-white text-slate-800 border border-slate-300 hover:bg-amber-50"
                }`}
                title={
                  hoTroFlash
                    ? "Bật / tắt đèn Flash chiếu sáng túi máu"
                    : "Trình duyệt/camera này không hỗ trợ điều khiển đèn Flash"
                }
              >
                {batFlash ? (
                  <Flashlight className="w-4 h-4" />
                ) : (
                  <FlashlightOff className="w-4 h-4" />
                )}
                <span>
                  {!hoTroFlash
                    ? "Flash N/A"
                    : batFlash
                    ? "Đang bật Đèn"
                    : "Đèn Flash"}
                </span>
              </button>

              <div className="flex-1 flex items-center gap-2 min-w-[155px]">
                <ZoomIn className="w-4 h-4 text-sky-700 shrink-0" />
                <input
                  type="range"
                  aria-label="Điều chỉnh Zoom Camera"
                  min={1}
                  max={maxZoom}
                  step={0.1}
                  value={mucZoom}
                  onChange={(e) => {
                    void handleChangeZoom(Number(e.target.value));
                  }}
                  className="flex-1 accent-sky-600"
                />
                <span
                  className="text-xs font-black text-sky-900 font-mono shrink-0"
                  title={
                    hoTroZoomPhanCung
                      ? "Đang dùng Zoom quang học phần cứng"
                      : "Đang dùng Zoom số cắt khung HD (iOS/WebKit)"
                  }
                >
                  {mucZoom.toFixed(1)}x{" "}
                  <span className="text-[9px] font-sans uppercase opacity-75">
                    ({hoTroZoomPhanCung ? "Quang" : "Số"})
                  </span>
                </span>
              </div>

              <div className="w-full flex items-center justify-end gap-1 pt-0.5">
                {[1, 1.5, 2, 2.5].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => {
                      void handleChangeZoom(z);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black border transition ${
                      Math.abs(mucZoom - z) < 0.08
                        ? "bg-sky-600 text-white border-sky-600"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-sky-50"
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>
            </div>

            {/* CỤM DỰ PHÒNG: CHỤP ẢNH MACRO iPHONE + NHẬP MÃ PIN/OTP NGAY TRÊN CAMERA */}
            <div
              className={`grid gap-2 ${
                nhapMaDuPhong ? "grid-cols-2" : "grid-cols-1"
              }`}
            >
              <button
                type="button"
                disabled={dangDocAnhChup}
                onClick={() => {
                  moKhoaAmThanhYKhoa();
                  setThongBaoAnhChup("");
                  photoInputRef.current?.click();
                }}
                className="py-2.5 px-3 rounded-2xl bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-950 border border-amber-300 text-[11px] font-black uppercase flex items-center justify-center gap-1.5 transition"
                title="Dùng Camera Macro 12MP chụp 1 tấm để đọc mã mờ/chói trên iPhone"
              >
                <ImagePlus className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {dangDocAnhChup ? "Đang đọc ảnh..." : "Chụp Ảnh Đọc Mã"}
                </span>
              </button>

              {nhapMaDuPhong && (
                <button
                  type="button"
                  onClick={() => {
                    moKhoaAmThanhYKhoa();
                    setDangNhapMaTay(true);
                    setMaNhapTay("");
                    setLoiNhapTay("");
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-300 text-[11px] font-black uppercase flex items-center justify-center gap-1.5 transition"
                >
                  <Keyboard className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>{nhapMaDuPhong.nhanNut}</span>
                </button>
              )}
            </div>

            {thongBaoAnhChup && (
              <div className="p-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold text-center">
                {thongBaoAnhChup}
              </div>
            )}

            <p className="text-[11px] font-semibold text-slate-600 leading-relaxed text-center">
              {moTa}
            </p>

            {maVuaQuet && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold text-center truncate">
                ✓ Đã bắt mã: <span className="font-mono">{maVuaQuet}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onDong}
              className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase tracking-wider"
            >
              {cheDoLienTuc ? "Xong — Đóng Camera" : "Đóng"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default MayQuetMaVach;
