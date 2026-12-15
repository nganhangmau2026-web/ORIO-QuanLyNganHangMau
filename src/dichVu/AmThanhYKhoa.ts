/**
 * ============================================================================
 *  BỘ PHÁT ÂM THANH & RUNG CẢNH BÁO Y KHOA 3 CẤP ĐỘ (WINDOWS • ANDROID • iOS — V4.2.7)
 *  ORIO - Bloodbank • Khoa Xét Nghiệm BVĐK Cà Mau
 *  ✦ AN INTELLECTUAL PRODUCT OF HANDSOME LONG ✦
 *  - Nâng cấp V4.2.7 (Tăng âm lượng quét sắc nét & Rung kép xúc giác):
 *    1. Đưa toàn bộ tín hiệu qua Singleton DynamicsCompressorNode giúp nâng
 *       âm lượng bíp THANH_CONG (1760Hz -> 2349Hz, sóng kép triangle + sine,
 *       gain 0.85) vang, sắc, dễ nghe trong phòng xét nghiệm mà không rè loa
 *    2. Nâng rung khi quét thành công lên nhịp kép [110, 45, 95] ms (cảm nhận
 *       rõ trên Android; bọc try/catch an toàn cho iOS WebKit & Windows)
 *  - Bảo toàn: moKhoaAmThanhYKhoa() tự mở khóa AudioContext trên iOS Safari/PWA,
 *    Singleton AudioContext & tự giải phóng node onended chống chạm ngưỡng loa
 * ============================================================================
 */

export type CapDoAmThanhYKhoa = "THANH_CONG" | "CANH_BAO" | "NGUY_HIEM";

const KHOA_BAT_AM_THANH = "ORIO_BB_SOUND_ENABLED_V1";

interface WindowCoWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

let singletonAudioCtx: AudioContext | null = null;
let singletonCompressor: DynamicsCompressorNode | null = null;
let daMoKhoaIosSilentBuffer = false;
let daDangKyAutoUnlock = false;

function taoHoacLayAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!singletonAudioCtx || singletonAudioCtx.state === "closed") {
      const win = window as WindowCoWebkitAudio;
      const AudioCtx = window.AudioContext || win.webkitAudioContext;
      if (!AudioCtx) return null;
      singletonAudioCtx = new AudioCtx();
      singletonCompressor = null;
      daMoKhoaIosSilentBuffer = false;
    }
    return singletonAudioCtx;
  } catch {
    return null;
  }
}

function layDauRaChongRe(ctx: AudioContext): AudioNode {
  try {
    if (!singletonCompressor || singletonCompressor.context !== ctx) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-10, ctx.currentTime);
      comp.knee.setValueAtTime(12, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.003, ctx.currentTime);
      comp.release.setValueAtTime(0.12, ctx.currentTime);
      comp.connect(ctx.destination);
      singletonCompressor = comp;
    }
    return singletonCompressor;
  } catch {
    return ctx.destination;
  }
}

function kichHoatRungXucGiac(pattern: number | number[]): void {
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      navigator.vibrate(pattern);
    }
  } catch {
    // iOS Safari/PWA không hỗ trợ navigator.vibrate -> bỏ qua an toàn
  }
}

/**
 * Mở khóa AudioContext bắt buộc trong user gesture (click / touchstart / keydown)
 * để iOS Safari/PWA, Android Chrome & Windows Edge phát được tiếng khi quét Camera
 */
export function moKhoaAmThanhYKhoa(): void {
  const ctx = taoHoacLayAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    if (!daMoKhoaIosSilentBuffer) {
      const silentBuf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
      daMoKhoaIosSilentBuffer = true;
    }
  } catch {
    // ignore
  }
}

function dangKyTuDongMoKhoaAmThanh(): void {
  if (typeof window === "undefined" || daDangKyAutoUnlock) return;
  daDangKyAutoUnlock = true;

  const onFirstGesture = (): void => {
    moKhoaAmThanhYKhoa();
    if (singletonAudioCtx && singletonAudioCtx.state === "running") {
      window.removeEventListener("pointerdown", onFirstGesture, true);
      window.removeEventListener("touchstart", onFirstGesture, true);
      window.removeEventListener("keydown", onFirstGesture, true);
      window.removeEventListener("click", onFirstGesture, true);
    }
  };

  window.addEventListener("pointerdown", onFirstGesture, {
    passive: true,
    capture: true,
  });
  window.addEventListener("touchstart", onFirstGesture, {
    passive: true,
    capture: true,
  });
  window.addEventListener("keydown", onFirstGesture, {
    passive: true,
    capture: true,
  });
  window.addEventListener("click", onFirstGesture, {
    passive: true,
    capture: true,
  });
}

dangKyTuDongMoKhoaAmThanh();

function chayVoiAudioContext(phatFn: (ctx: AudioContext) => void): void {
  const ctx = taoHoacLayAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === "running") {
      phatFn(ctx);
      return;
    }
    if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === "running") {
            phatFn(ctx);
          }
        })
        .catch(() => undefined);
    }
  } catch {
    // ignore
  }
}

export function layTrangThaiAmThanh(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(KHOA_BAT_AM_THANH);
    if (raw === null) return true;
    return raw !== "false";
  } catch {
    return true;
  }
}

export function datTrangThaiAmThanh(bat: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KHOA_BAT_AM_THANH, bat ? "true" : "false");
    if (bat) moKhoaAmThanhYKhoa();
  } catch {
    // ignore
  }
}

/**
 * Âm bíp rõ nét + rung kép cho Camera khi component cha không phát âm 3 cấp
 */
export function phatAmBipNganMayQuet(): void {
  if (typeof window === "undefined") return;
  kichHoatRungXucGiac([110, 45, 95]);

  if (!layTrangThaiAmThanh()) return;

  chayVoiAudioContext((ctx) => {
    const now = ctx.currentTime;
    const out = layDauRaChongRe(ctx);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = "triangle";
    osc2.type = "sine";
    osc1.frequency.setValueAtTime(1975.5, now);
    osc2.frequency.setValueAtTime(1975.5, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.82, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(out);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.17);
    osc2.stop(now + 0.17);
    osc1.onended = () => {
      try {
        osc1.disconnect();
        osc2.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
  });
}

export function phatAmThanhYKhoa(
  capDo: CapDoAmThanhYKhoa,
  boQuaTatTieng = false
): void {
  if (typeof window === "undefined") return;
  if (!boQuaTatTieng && !layTrangThaiAmThanh()) return;

  // Rung xúc giác rõ rệt trên Android (iOS Safari tự bỏ qua an toàn)
  if (capDo === "THANH_CONG") {
    kichHoatRungXucGiac([110, 45, 95]);
  } else if (capDo === "CANH_BAO") {
    kichHoatRungXucGiac([120, 60, 120]);
  } else {
    kichHoatRungXucGiac([220, 70, 220, 70, 260]);
  }

  chayVoiAudioContext((ctx) => {
    const now = ctx.currentTime;
    const out = layDauRaChongRe(ctx);

    if (capDo === "THANH_CONG") {
      // Âm bíp đôi máy quét y khoa tần số cao (A6 1760Hz -> D7 2349Hz), vang rõ trên loa điện thoại & PC
      const oscMain = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const gain = ctx.createGain();

      oscMain.type = "triangle";
      oscHarm.type = "sine";

      oscMain.frequency.setValueAtTime(1760, now);
      oscMain.frequency.setValueAtTime(2349.3, now + 0.085);
      oscHarm.frequency.setValueAtTime(880, now);
      oscHarm.frequency.setValueAtTime(1174.7, now + 0.085);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.85, now + 0.012);
      gain.gain.setValueAtTime(0.85, now + 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      oscMain.connect(gain);
      oscHarm.connect(gain);
      gain.connect(out);
      oscMain.start(now);
      oscHarm.start(now);
      oscMain.stop(now + 0.26);
      oscHarm.stop(now + 0.26);
      oscMain.onended = () => {
        try {
          oscMain.disconnect();
          oscHarm.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      return;
    }

    if (capDo === "CANH_BAO") {
      // Âm cảnh báo kép trầm (659Hz -> 440Hz)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(659.3, now);
      osc.frequency.setValueAtTime(440, now + 0.14);
      gain.gain.setValueAtTime(0.58, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.36);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      return;
    }

    // NGUY_HIEM: Còi y khoa 3 nhịp dứt khoát (880Hz + 1174Hz)
    const nhipList = [0, 0.22, 0.44];
    for (const offset of nhipList) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sawtooth";
      osc2.type = "square";
      osc1.frequency.setValueAtTime(880, now + offset);
      osc2.frequency.setValueAtTime(1174.6, now + offset);
      gain.gain.setValueAtTime(0.45, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(out);
      osc1.start(now + offset);
      osc2.start(now + offset);
      osc1.stop(now + offset + 0.18);
      osc2.stop(now + offset + 0.18);
      osc2.onended = () => {
        try {
          osc1.disconnect();
          osc2.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
    }
  });
}