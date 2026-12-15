"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Volume2, VolumeX } from "lucide-react";

const VIDEO_ID = "TB4KBHZE6x8";

function sendPlayerCommand(iframe: HTMLIFrameElement | null, func: string) {
  iframe?.contentWindow?.postMessage(
    JSON.stringify({ event: "command", func, args: [] }),
    "*"
  );
}

export function Hero() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Autoplay-with-sound is blocked by most browsers without a user gesture,
  // so the video starts muted and the visitor opts in to audio.
  const [muted, setMuted] = useState(true);

  const toggleMute = () => {
    if (muted) {
      sendPlayerCommand(iframeRef.current, "unMute");
      setMuted(false);
    } else {
      sendPlayerCommand(iframeRef.current, "mute");
      setMuted(true);
    }
  };

  return (
    <section className="relative overflow-hidden bg-primary pt-16">
      {/* Background photo + blue gradient (stronger behind the text) */}
      <div className="absolute inset-0 z-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/destinos/ensenada-hero.jpg"
          alt=""
          className="h-full w-full object-cover"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-primary/95 via-primary/85 to-primary/70 lg:bg-gradient-to-r lg:from-primary/95 lg:via-primary/80 lg:to-primary/45" />
      </div>

      <div className="relative z-20 mx-auto grid max-w-7xl items-center gap-12 px-6 pb-28 pt-16 lg:min-h-[85vh] lg:grid-cols-2 lg:gap-16 lg:pb-32">
        {/* Text */}
        <div className="text-center lg:text-left">
          <motion.h1
            initial={{ opacity: 0, transform: "translateY(24px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)" }}
            transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
            className="font-heading text-fluid-3xl leading-tight text-white"
          >
            Baja California
            <br />
            <span className="text-sand">en manos expertas</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, transform: "translateY(16px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)" }}
            transition={{ duration: 0.7, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}
            className="mx-auto mt-6 max-w-2xl text-fluid-lg text-white/85 font-body lg:mx-0"
          >
            17 operadores locales. 4 ciudades. Una red que conoce cada rincón del estado.
          </motion.p>
        </div>

        {/* Video */}
        <motion.div
          initial={{ opacity: 0, transform: "translateY(24px)" }}
          animate={{ opacity: 1, transform: "translateY(0px)" }}
          transition={{ duration: 0.7, delay: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-2xl ring-1 ring-white/15"
        >
          <iframe
            ref={iframeRef}
            src={`https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1&mute=1&loop=1&playlist=${VIDEO_ID}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`}
            title="Video AATOPBC"
            className="pointer-events-none absolute inset-0 h-full w-full"
            allow="autoplay; encrypted-media"
            loading="lazy"
          />

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Activar sonido del video" : "Silenciar video"}
            aria-pressed={!muted}
            className="absolute bottom-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-colors duration-200 hover:bg-black/70 active:scale-95"
          >
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </motion.div>
      </div>

      {/* Bottom fade */}
      <div className="absolute bottom-0 left-0 right-0 z-10 h-24 bg-gradient-to-t from-background to-transparent" />
    </section>
  );
}
