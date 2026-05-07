"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type ChatRole = "user" | "assistant";
type ChatMessage = { role: ChatRole; content: string };

const SUGGESTIONS = [
  "What is Civilization 2.0?",
  "Tell me about Imet Elite",
  "Who is Prashanth M?",
  "All 10 divisions",
  "MeghVahan aerospace",
  "Company location",
];

export default function MiryalanClient() {
  const starsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const showcaseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const civMapSvgRef = useRef<SVGSVGElement | null>(null);
  const marqueeTrackRef = useRef<HTMLDivElement | null>(null);
  const cursorGlowRef = useRef<HTMLDivElement | null>(null);

  const aiMessagesRef = useRef<HTMLDivElement | null>(null);
  const aiInputRef = useRef<HTMLInputElement | null>(null);
  const replyTypingTimerRef = useRef<number | null>(null);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState("● Online · Powered by Groq");
  const [isTyping, setIsTyping] = useState(false);
  const [isReplyAnimating, setIsReplyAnimating] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Namaste! I'm Mirya, AI assistant for Miryalan Dynasty. Ask me anything about our 10 divisions, founder Prashanth M, our Civilization 2.0 mission, or our work in AI, aerospace, sustainability, and more.",
    },
  ]);

  const canSend = !isTyping;

  function scrollCloseMobile() {
    setMobileOpen(false);
  }

  function toggleAI() {
    setAiOpen((v) => !v);
  }

  function suggest(text: string) {
    if (!canSend) return;
    void sendMsg(text);
  }

  async function animateAssistantReply(fullReply: string) {
    let messageIndex = -1;
    setChatMessages((prev) => {
      messageIndex = prev.length;
      return [...prev, { role: "assistant", content: "" }];
    });

    await new Promise<void>((resolve) => {
      if (!fullReply) {
        resolve();
        return;
      }

      const totalChars = fullReply.length;
      const chunkSize = Math.max(1, Math.floor(totalChars / 140));
      let cursor = 0;

      const tick = () => {
        cursor = Math.min(totalChars, cursor + chunkSize);
        const nextText = fullReply.slice(0, cursor);

        setChatMessages((prev) => {
          const next = [...prev];
          if (messageIndex >= 0 && next[messageIndex]) {
            next[messageIndex] = { ...next[messageIndex], content: nextText };
          }
          return next;
        });

        if (cursor >= totalChars) {
          resolve();
          return;
        }

        replyTypingTimerRef.current = window.setTimeout(tick, 18);
      };

      tick();
    });
  }

  async function sendMsg(overrideText?: string) {
    if (isTyping) return;

    const text =
      overrideText ??
      (aiInputRef.current?.value ? aiInputRef.current?.value.trim() : "");
    if (!text) return;

    if (!overrideText && aiInputRef.current) aiInputRef.current.value = "";

    setAiStatus("● Thinking…");
    setIsTyping(true);
    setIsReplyAnimating(false);

    setChatMessages((prev) => [...prev, { role: "user", content: text }]);

    try {
      const res = await fetch("/api/mirya", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            ...chatMessages,
            { role: "user", content: text } satisfies ChatMessage,
          ],
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Request failed");
      }

      const reply = data.reply ?? "";
      setIsReplyAnimating(true);
      await animateAssistantReply(reply);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Network error. Please check your connection and try again.",
        },
      ]);
    } finally {
      setIsReplyAnimating(false);
      setIsTyping(false);
      setAiStatus("● Online · Powered by Groq");
    }
  }

  // Focus AI input when opening.
  useEffect(() => {
    if (!aiOpen) return;
    const t = window.setTimeout(() => aiInputRef.current?.focus(), 350);
    return () => window.clearTimeout(t);
  }, [aiOpen]);

  // Auto-scroll AI messages.
  useEffect(() => {
    if (!aiMessagesRef.current) return;
    aiMessagesRef.current.scrollTop = aiMessagesRef.current.scrollHeight;
  }, [chatMessages, isTyping]);

  useEffect(() => {
    return () => {
      if (replyTypingTimerRef.current) {
        window.clearTimeout(replyTypingTimerRef.current);
      }
    };
  }, []);

  // Cursor glow.
  useEffect(() => {
    const el = cursorGlowRef.current;
    if (!el) return;

    const onMove = (e: MouseEvent) => {
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
    };

    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, []);

  // Starfield + three hero + showcase + civmap + marquee + reveal/count.
  useEffect(() => {
    // -------------------------
    // STARFIELD
    // -------------------------
    const starsCanvas = starsCanvasRef.current;
    const starsCtx = starsCanvas?.getContext("2d");
    if (starsCanvas && starsCtx) {
      let stars: { x: number; y: number; r: number; o: number; sp: number; ph: number }[] = [];
      let t = 0;

      const resize = () => {
        starsCanvas.width = window.innerWidth;
        starsCanvas.height = window.innerHeight;
        stars = Array.from({ length: 180 }).map(() => ({
          x: Math.random() * starsCanvas.width,
          y: Math.random() * starsCanvas.height,
          r: Math.random() * 1.2 + 0.2,
          o: Math.random() * 0.6 + 0.15,
          sp: Math.random() * 0.3 + 0.05,
          ph: Math.random() * Math.PI * 2,
        }));
      };

      resize();
      const onResize = () => resize();
      window.addEventListener("resize", onResize);

      let raf = 0;
      const loop = () => {
        const { width, height } = starsCanvas;
        starsCtx.clearRect(0, 0, width, height);
        t += 0.012;
        for (const s of stars) {
          const op = s.o * (0.7 + 0.3 * Math.sin(t * s.sp + s.ph));
          starsCtx.beginPath();
          starsCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          starsCtx.fillStyle = `rgba(240,192,80,${op})`;
          starsCtx.fill();
        }
        raf = window.requestAnimationFrame(loop);
      };

      raf = window.requestAnimationFrame(loop);

      // -------------------------
      // Cleanup for starfield
      // -------------------------
      return () => {
        window.removeEventListener("resize", onResize);
        window.cancelAnimationFrame(raf);
      };
    }
    return;
  }, []);

  useEffect(() => {
    // -------------------------
    // Fix up: do the rest of the DOM-based effects
    // -------------------------

    // -------------------------
    // THREE.JS HERO
    // -------------------------
    const canvas = heroCanvasRef.current;
    let heroRaf = 0;
    let heroScene: THREE.Scene | null = null;
    let heroRenderer: THREE.WebGLRenderer | null = null;

    const cleanupFns: (() => void)[] = [];

    if (canvas) {
      heroRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      heroRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      heroRenderer.setClearColor(0x000000, 0);
      heroScene = new THREE.Scene();

      const W = () => canvas.offsetWidth || window.innerWidth;
      const H = () => canvas.offsetHeight || window.innerHeight;
      const camera = new THREE.PerspectiveCamera(60, W() / H(), 0.1, 100);
      camera.position.z = 4.5;

      const resize = () => {
        heroRenderer!.setSize(W(), H(), false);
        camera.aspect = W() / H();
        camera.updateProjectionMatrix();
      };
      resize();

      const onResize = () => resize();
      window.addEventListener("resize", onResize);

      const ico = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.3, 1),
        new THREE.MeshBasicMaterial({
          color: 0xc49c3c,
          wireframe: true,
          transparent: true,
          opacity: 0.4,
        }),
      );
      heroScene.add(ico);

      const ico2 = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.9, 0),
        new THREE.MeshBasicMaterial({
          color: 0xe8933a,
          wireframe: true,
          transparent: true,
          opacity: 0.2,
        }),
      );
      heroScene.add(ico2);

      const oct = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.9, 0),
        new THREE.MeshBasicMaterial({
          color: 0x2eb8a0,
          wireframe: true,
          transparent: true,
          opacity: 0.12,
        }),
      );
      heroScene.add(oct);

      const mkTorus = (r: number, c: number, rx: number, ry: number) => {
        const m = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.006, 4, 90),
          new THREE.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: 0.3,
          }),
        );
        m.rotation.x = rx;
        m.rotation.y = ry;
        heroScene!.add(m);
        return m;
      };
      const t1 = mkTorus(2, 0x2eb8a0, Math.PI / 4, 0);
      const t2 = mkTorus(2.5, 0xc49c3c, -Math.PI / 5, Math.PI / 6);

      const pBuf = new Float32Array(260 * 3);
      for (let i = 0; i < 260 * 3; i++) pBuf[i] = (Math.random() - 0.5) * 9;
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pBuf, 3));
      const points = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: 0xf0c050, size: 0.028, transparent: true, opacity: 0.55 }),
      );
      heroScene.add(points);

      let mx = 0;
      let my = 0;
      const onMouse = (e: MouseEvent) => {
        mx = (e.clientX / window.innerWidth - 0.5) * 0.9;
        my = (e.clientY / window.innerHeight - 0.5) * 0.6;
      };
      document.addEventListener("mousemove", onMouse);

      let f = 0;
      const animate = () => {
        f++;
        ico.rotation.x += 0.003;
        ico.rotation.y += 0.005;
        ico2.rotation.x -= 0.004;
        ico2.rotation.z += 0.003;
        oct.rotation.y += 0.002;
        oct.rotation.z += 0.001;
        t1.rotation.z += 0.003;
        t2.rotation.y += 0.002;
        heroScene!.rotation.y += (mx - heroScene!.rotation.y) * 0.04;
        heroScene!.rotation.x += (my - heroScene!.rotation.x) * 0.04;
        heroRenderer!.render(heroScene!, camera);
        heroRaf = window.requestAnimationFrame(animate);
      };
      animate();

      cleanupFns.push(() => {
        window.removeEventListener("resize", onResize);
        document.removeEventListener("mousemove", onMouse);
        window.cancelAnimationFrame(heroRaf);
        heroRenderer?.dispose();
        pGeo.dispose();
        ico.geometry.dispose();
        ico2.geometry.dispose();
        oct.geometry.dispose();
        t1.geometry.dispose();
        t2.geometry.dispose();
      });
    }

    // -------------------------
    // THREE.JS SHOWCASE DNA HELIX
    // -------------------------
    let showcaseRaf = 0;
    if (showcaseCanvasRef.current) {
      const canvas2 = showcaseCanvasRef.current;
      const renderer2 = new THREE.WebGLRenderer({ canvas: canvas2, alpha: true, antialias: true });
      renderer2.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer2.setClearColor(0x090b12, 1);

      const el = document.getElementById("showcase-3d");
      const w = el?.offsetWidth || 400;
      const h = el?.offsetHeight || 420;
      renderer2.setSize(w, h, false);

      const scene2 = new THREE.Scene();
      const camera2 = new THREE.PerspectiveCamera(55, w / h, 0.1, 100);
      camera2.position.set(0, 0, 5.5);

      const onResize2 = () => {
        const w2 = el?.offsetWidth || 400;
        const h2 = el?.offsetHeight || 420;
        renderer2.setSize(w2, h2, false);
        camera2.aspect = w2 / h2;
        camera2.updateProjectionMatrix();
      };
      window.addEventListener("resize", onResize2);

      const group = new THREE.Group();
      scene2.add(group);

      for (let strand = 0; strand < 2; strand++) {
        for (let i = 0; i < 64; i++) {
          const t = (i / 64) * Math.PI * 5 + strand * Math.PI;
          const x = Math.cos(t) * 1.1;
          const z = Math.sin(t) * 1.1;
          const y = (i / 64) * 5 - 2.5;
          const m = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 8, 8),
            new THREE.MeshBasicMaterial({
              color: strand === 0 ? 0xc49c3c : 0x2eb8a0,
              transparent: true,
              opacity: 0.9,
            }),
          );
          m.position.set(x, y, z);
          group.add(m);
        }
      }

      // Cross bridges.
      for (let i = 0; i < 64; i += 4) {
        const t = (i / 64) * Math.PI * 5;
        const ax = Math.cos(t) * 1.1;
        const az = Math.sin(t) * 1.1;
        const y = (i / 64) * 5 - 2.5;
        const bx = -ax;
        const bz = -az;
        const pts = [new THREE.Vector3(ax, y, az), new THREE.Vector3(bx, y, bz)];
        const lg = new THREE.BufferGeometry().setFromPoints(pts);
        group.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xf0c050, transparent: true, opacity: 0.25 })));
      }

      const pd = new Float32Array(140 * 3);
      for (let i = 0; i < 140 * 3; i++) pd[i] = (Math.random() - 0.5) * 7;
      const pg = new THREE.BufferGeometry();
      pg.setAttribute("position", new THREE.BufferAttribute(pd, 3));
      scene2.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xc49c3c, size: 0.022, transparent: true, opacity: 0.45 })));

      let f = 0;
      const animate2 = () => {
        f++;
        group.rotation.y = f * 0.009;
        group.rotation.x = Math.sin(f * 0.005) * 0.12;
        renderer2.render(scene2, camera2);
        showcaseRaf = window.requestAnimationFrame(animate2);
      };
      animate2();

      cleanupFns.push(() => {
        window.removeEventListener("resize", onResize2);
        window.cancelAnimationFrame(showcaseRaf);
        renderer2.dispose();
        pg.dispose();
      });
    }

    // -------------------------
    // CIVILIZATION MAP SVG
    // -------------------------
    const svg = civMapSvgRef.current;
    if (svg) {
      svg.innerHTML = "";
      const NS = "http://www.w3.org/2000/svg";

      const nodes: {
        id: string;
        x: number;
        y: number;
        label: string;
        r: number;
        col: string;
        core?: boolean;
      }[] = [
        { id: "c", x: 450, y: 190, label: "Miryalan", r: 22, col: "#c49c3c", core: true },
        { id: "ie", x: 200, y: 70, label: "Imet Elite", r: 13, col: "#f0c050" },
        { id: "mv", x: 700, y: 70, label: "MeghVahan", r: 13, col: "#e8933a" },
        { id: "pr", x: 100, y: 190, label: "Prakrithi", r: 13, col: "#2eb8a0" },
        { id: "pm", x: 800, y: 190, label: "PMIT", r: 13, col: "#2eb8a0" },
        { id: "mc", x: 165, y: 320, label: "Marc", r: 13, col: "#f0c050" },
        { id: "av", x: 735, y: 320, label: "Avinya", r: 13, col: "#e8933a" },
        { id: "mb", x: 340, y: 50, label: "M Bank", r: 13, col: "#c49c3c" },
        { id: "co", x: 560, y: 50, label: "Mcorp", r: 13, col: "#c49c3c" },
        { id: "in", x: 340, y: 335, label: "Indrajal", r: 13, col: "#e8933a" },
        { id: "pn", x: 560, y: 335, label: "Pranika", r: 13, col: "#2eb8a0" },
      ];

      const links = [
        ["c", "ie"],
        ["c", "mv"],
        ["c", "pr"],
        ["c", "pm"],
        ["c", "mc"],
        ["c", "av"],
        ["c", "mb"],
        ["c", "co"],
        ["c", "in"],
        ["c", "pn"],
        ["ie", "mb"],
        ["mv", "pm"],
        ["mc", "pr"],
        ["av", "pm"],
        ["mb", "co"],
        ["in", "pn"],
        ["ie", "co"],
      ] as const;

      // Grid BG.
      for (let x = 0; x <= 900; x += 45) {
        const l = document.createElementNS(NS, "line");
        l.setAttribute("x1", String(x));
        l.setAttribute("y1", "0");
        l.setAttribute("x2", String(x));
        l.setAttribute("y2", "380");
        l.setAttribute("stroke", "rgba(196,156,60,.04)");
        svg.appendChild(l);
      }
      for (let y = 0; y <= 380; y += 45) {
        const l = document.createElementNS(NS, "line");
        l.setAttribute("x1", "0");
        l.setAttribute("y1", String(y));
        l.setAttribute("x2", "900");
        l.setAttribute("y2", String(y));
        l.setAttribute("stroke", "rgba(196,156,60,.04)");
        svg.appendChild(l);
      }

      // Links.
      const linkElMap: Record<string, SVGLineElement[]> = {};
      links.forEach(([a, b]) => {
        const na = nodes.find((n) => n.id === a)!;
        const nb = nodes.find((n) => n.id === b)!;

        const l = document.createElementNS(NS, "line");
        l.setAttribute("x1", String(na.x));
        l.setAttribute("y1", String(na.y));
        l.setAttribute("x2", String(nb.x));
        l.setAttribute("y2", String(nb.y));
        l.setAttribute("stroke", "rgba(196,156,60,.15)");
        l.setAttribute("stroke-width", "1");
        svg.appendChild(l);

        (linkElMap[a] ||= []).push(l);
        (linkElMap[b] ||= []).push(l);
      });

      // Animated flow particles.
      links.slice(0, 8).forEach(([a, b], idx) => {
        const na = nodes.find((n) => n.id === a)!;
        const nb = nodes.find((n) => n.id === b)!;

        const c = document.createElementNS(NS, "circle");
        c.setAttribute("r", "2.5");
        c.setAttribute("fill", "#f0c050");
        c.setAttribute("opacity", "0.75");
        svg.appendChild(c);

        const am = document.createElementNS(NS, "animateMotion");
        am.setAttribute("dur", `${2 + idx * 0.35}s`);
        am.setAttribute("repeatCount", "indefinite");
        am.setAttribute("path", `M${na.x},${na.y} L${nb.x},${nb.y}`);
        c.appendChild(am);
      });

      // Defs glow filter.
      const defs = document.createElementNS(NS, "defs");
      const f = document.createElementNS(NS, "filter");
      f.setAttribute("id", "ng");

      const blur = document.createElementNS(NS, "feGaussianBlur");
      blur.setAttribute("stdDeviation", "2.5");
      blur.setAttribute("result", "b");

      const fm = document.createElementNS(NS, "feMerge");
      ["b", "SourceGraphic"].forEach((n) => {
        const mn = document.createElementNS(NS, "feMergeNode");
        mn.setAttribute("in", n);
        fm.appendChild(mn);
      });

      f.appendChild(blur);
      f.appendChild(fm);
      defs.appendChild(f);
      svg.appendChild(defs);

      // Nodes.
      nodes.forEach((node) => {
        const g = document.createElementNS(NS, "g");
        g.setAttribute("class", "map-node");
        g.setAttribute("filter", "url(#ng)");

        if (node.core) {
          const pulse = document.createElementNS(NS, "circle");
          pulse.setAttribute("cx", String(node.x));
          pulse.setAttribute("cy", String(node.y));
          pulse.setAttribute("r", String(node.r));
          pulse.setAttribute("fill", "none");
          pulse.setAttribute("stroke", node.col);
          pulse.setAttribute("class", "map-pulse");
          g.appendChild(pulse);
        }

        const circ = document.createElementNS(NS, "circle");
        circ.setAttribute("cx", String(node.x));
        circ.setAttribute("cy", String(node.y));
        circ.setAttribute("r", String(node.r));
        circ.setAttribute("fill", node.core ? "rgba(196,156,60,0.15)" : "rgba(196,156,60,0.07)");
        circ.setAttribute("stroke", node.col);
        circ.setAttribute("stroke-width", node.core ? "2.5" : "1.5");
        g.appendChild(circ);

        const txt = document.createElementNS(NS, "text");
        txt.setAttribute("x", String(node.x));
        txt.setAttribute("y", String(node.y + (node.r + 13)));
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("fill", "rgba(232,228,216,0.65)");
        txt.setAttribute("font-family", "Space Mono,monospace");
        txt.setAttribute("font-size", "8.5");
        txt.setAttribute("letter-spacing", "1");
        txt.textContent = node.label.toUpperCase();
        g.appendChild(txt);

        g.addEventListener("mouseenter", () => {
          circ.setAttribute("fill", node.core ? "rgba(196,156,60,0.32)" : "rgba(196,156,60,0.22)");
          (linkElMap[node.id] || []).forEach((l) => l.setAttribute("stroke", "rgba(196,156,60,.7)"));
        });
        g.addEventListener("mouseleave", () => {
          circ.setAttribute("fill", node.core ? "rgba(196,156,60,0.15)" : "rgba(196,156,60,0.07)");
          (linkElMap[node.id] || []).forEach((l) => l.setAttribute("stroke", "rgba(196,156,60,.15)"));
        });

        svg.appendChild(g);
      });

      cleanupFns.push(() => {
        svg.innerHTML = "";
      });
    }

    // -------------------------
    // MARQUEE
    // -------------------------
    const track = marqueeTrackRef.current;
    if (track) {
      track.innerHTML = "";
      const mitems = [
        "Imet Elite",
        "MeghVahan",
        "Prakrithi",
        "PMIT",
        "Marc",
        "Avinya",
        "M Bank",
        "Mcorp",
        "Indrajal",
        "Pranika",
        "Civilization 2.0",
        "Zero Poverty",
        "Zero Pollution",
        "Telangana · India",
        "Prashanth M",
      ];

      [...mitems, ...mitems].forEach((t) => {
        const d = document.createElement("div");
        d.className = "marquee-item";
        d.textContent = t;
        track.appendChild(d);
      });
    }

    // -------------------------
    // SCROLL REVEAL + COUNT UP
    // -------------------------
    const countUp = (el: Element, target: number) => {
      const h = el as HTMLElement;
      if (h.dataset.done) return;
      h.dataset.done = "1";

      const dur = 1800;
      const t0 = performance.now();

      const step = (now: number) => {
        const p = Math.min((now - t0) / dur, 1);
        const e = 1 - Math.pow(1 - p, 3);
        h.textContent = Math.round(target * e).toLocaleString();
        if (p < 1) requestAnimationFrame(step);
      };

      requestAnimationFrame(step);
    };

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target as HTMLElement;
          el.classList.add("visible");
          el.querySelectorAll("[data-target]").forEach((n) => {
            const t = Number((n as HTMLElement).dataset.target);
            if (Number.isFinite(t)) countUp(n, t);
          });
        });
      },
      { threshold: 0.12 },
    );

    document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

    // -------------------------
    // MOBILE NAV + NAV BACKGROUND ON SCROLL
    // -------------------------
    const onScroll = () => {
      const nav = document.getElementById("mainNav");
      if (!nav) return;
      nav.style.background = window.scrollY > 80 ? "rgba(5,5,7,.98)" : "";
    };
    window.addEventListener("scroll", onScroll);

    cleanupFns.push(() => {
      revealObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
    });

    return () => cleanupFns.forEach((fn) => fn());
  }, []);

  return (
    <>
      <canvas id="stars-canvas" ref={starsCanvasRef} />
      <div className="cursor-glow" id="cursorGlow" ref={cursorGlowRef} />

      {/* NAV */}
      <nav id="mainNav">
        <a href="#hero" className="nav-logo" onClick={() => scrollCloseMobile()}>
          <img
            src="/favicon.ico"
            alt="Miryalan logo"
            className="nav-logo-img"
          />
          <div className="nav-wordmark">
            Miryalan Dynasty
            <small>Pvt Ltd · Est. 2025</small>
          </div>
        </a>

        <ul className="nav-links">
          <li>
            <a href="#divisions">Divisions</a>
          </li>
          <li>
            <a href="#civmap">Network</a>
          </li>
          <li>
            <a href="#vision">Vision</a>
          </li>
          <li>
            <a href="#showcase">3D Lab</a>
          </li>
          <li>
            <a href="#founder">Founder</a>
          </li>
        </ul>

        <a href="#mission" className="nav-cta">
          Join Us
        </a>

        <div className="hamburger" id="hamburger" onClick={() => setMobileOpen((v) => !v)}>
          <span />
          <span />
          <span />
        </div>
      </nav>

      <div className={`mobile-menu ${mobileOpen ? "open" : ""}`} id="mobileMenu">
        <a
          href="#divisions"
          onClick={(e) => {
            e.preventDefault();
            scrollCloseMobile();
            document.location.hash = "#divisions";
          }}
        >
          Divisions
        </a>
        <a
          href="#vision"
          onClick={(e) => {
            e.preventDefault();
            scrollCloseMobile();
            document.location.hash = "#vision";
          }}
        >
          Vision
        </a>
        <a
          href="#founder"
          onClick={(e) => {
            e.preventDefault();
            scrollCloseMobile();
            document.location.hash = "#founder";
          }}
        >
          Founder
        </a>
        <a
          href="#mission"
          onClick={(e) => {
            e.preventDefault();
            scrollCloseMobile();
            document.location.hash = "#mission";
          }}
          style={{ color: "var(--gold)" }}
        >
          Join the Dynasty →
        </a>
      </div>

      {/* HERO */}
      <section className="hero" id="hero">
        <canvas id="three-canvas" ref={heroCanvasRef} />
        <div className="hero-geo">
          <div className="orbit orbit-1">
            <div className="orbit-dot" />
          </div>
          <div className="orbit orbit-2">
            <div className="orbit-dot" />
          </div>
          <div className="orbit orbit-3">
            <div className="orbit-dot" />
          </div>
        </div>

        <div className="hero-content">
          <p className="hero-eyebrow">Mukundapuram, Telangana · India</p>
          <h1 className="hero-title">
            Architecting
            <br />
            <span className="gold">Civilization 2.0</span>
          </h1>
          <p className="hero-sub">A Zero-Poverty · Zero-Pollution World</p>
          <p className="hero-desc">
            Miryalan Dynasty is a visionary conglomerate spanning 10 divisions — from aerospace to education, AI to
            philanthropy — reshaping the fabric of human civilization.
          </p>
          <div className="hero-actions">
            <a href="#divisions" className="btn-primary">
              Explore Divisions
            </a>
            <a href="#vision" className="btn-outline">
              Our Vision
            </a>
          </div>
        </div>
        <div className="hero-scroll">
          <div className="scroll-line" />
          <span className="scroll-label">Scroll</span>
        </div>
      </section>

      {/* MARQUEE */}
      <div className="marquee-wrap">
        <div className="marquee-track" id="marqueeTrack" ref={marqueeTrackRef} />
      </div>

      {/* STATS */}
      <section className="stats-section">
        <div className="stats-grid reveal">
          <div className="stat-item">
            <span className="stat-num" data-target="10">
              0
            </span>
            <div className="stat-desc">Innovation Divisions</div>
          </div>
          <div className="stat-item">
            <span className="stat-num">ZERO</span>
            <div className="stat-desc">Pollution Target</div>
          </div>
          <div className="stat-item">
            <span className="stat-num">ZERO</span>
            <div className="stat-desc">Poverty Target</div>
          </div>
          <div className="stat-item">
            <span className="stat-num" data-target="2025">
              0
            </span>
            <div className="stat-desc">Year Founded</div>
          </div>
          <div className="stat-item">
            <span className="stat-num">∞</span>
            <div className="stat-desc">Civilizational Impact</div>
          </div>
        </div>
      </section>

      {/* 2D CIVILIZATION MAP */}
      <section className="civ-map-section" id="civmap">
        <div className="section-inner">
          <div className="section-label reveal">Live Division Network</div>
          <h2 className="section-title reveal">The Civilization Map</h2>
          <p className="section-body reveal">
            Hover over any node to see the interconnections between all 10 divisions — one mission, infinite synergy.
          </p>
          <div className="civ-map-wrap reveal">
            <svg id="civMap" viewBox="0 0 900 380" preserveAspectRatio="xMidYMid meet" ref={civMapSvgRef} />
          </div>
        </div>
      </section>

      {/* DIVISIONS */}
      <section id="divisions">
        <div className="section-inner">
          <div className="divisions-header">
            <div>
              <div className="section-label reveal">Our 10 Divisions</div>
              <h2 className="section-title reveal">
                The Pillars of
                <br />
                Civilization 2.0
              </h2>
            </div>
            <p className="section-body reveal" style={{ maxWidth: 340, fontSize: "1rem" }}>
              Each division is an independent force for transformation — together forming an unstoppable engine of
              civilizational progress.
            </p>
          </div>

          <div className="divisions-grid reveal">
            <div className="div-card">
              <span className="div-num">01</span>
              <span className="div-icon">🎓</span>
              <div className="div-name">Imet Elite</div>
              <div className="div-tag">Education · EdTech · Leadership</div>
              <p className="div-desc">
                Where vision meets execution. Developing next-generation leaders through elite education platforms and
                transformative learning ecosystems.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">02</span>
              <span className="div-icon">🛸</span>
              <div className="div-name">MeghVahan</div>
              <div className="div-tag">Aerospace · Mobility · Defence</div>
              <p className="div-desc">
                Engineering the skies of tomorrow. Advanced aerospace bridging ground-level mobility with next-generation
                aerial systems.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">03</span>
              <span className="div-icon">🌿</span>
              <div className="div-name">Prakrithi</div>
              <div className="div-tag">Sustainability · Energy · Agriculture</div>
              <p className="div-desc">
                Sustainable agriculture, clean energy, and environmental technologies for a zero-pollution planet.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">04</span>
              <span className="div-icon">⚡</span>
              <div className="div-name">PMIT</div>
              <div className="div-tag">Semiconductors · AI · IoT</div>
              <p className="div-desc">
                The silicon backbone of Civilization 2.0 — semiconductors, artificial intelligence, and IoT powering a smarter
                world.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">05</span>
              <span className="div-icon">🎬</span>
              <div className="div-name">Marc</div>
              <div className="div-tag">Media · VFX · Animation</div>
              <p className="div-desc">
                World-class media production, visual effects, and animation studio shaping cultural narratives for a new era.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">06</span>
              <span className="div-icon">🏛️</span>
              <div className="div-name">Avinya</div>
              <div className="div-tag">Architecture · Smart Cities · Construction</div>
              <p className="div-desc">
                Smart urban ecosystems merging architecture with intelligent infrastructure for human flourishing.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">07</span>
              <span className="div-icon">🏦</span>
              <div className="div-name">M Bank</div>
              <div className="div-tag">Finance · Investment · Banking</div>
              <p className="div-desc">
                Capital aligned with civilization — financial instruments funding humanity's most consequential transformations.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">08</span>
              <span className="div-icon">💼</span>
              <div className="div-name">Mcorp</div>
              <div className="div-tag">SaaS · Business Tools · Enterprise</div>
              <p className="div-desc">
                Enterprise-grade SaaS platforms and business intelligence tools for organizations shaping the future.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">09</span>
              <span className="div-icon">🛡️</span>
              <div className="div-name">Indrajal</div>
              <div className="div-tag">Defence · Cybersecurity · Intelligence</div>
              <p className="div-desc">
                Advanced cyber-defence and intelligence infrastructure protecting the civilization we build.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
            <div className="div-card">
              <span className="div-num">10</span>
              <span className="div-icon">🙏</span>
              <div className="div-name">Pranika</div>
              <div className="div-tag">Philanthropy · CSR · Social Impact</div>
              <p className="div-desc">
                The soul of the dynasty — philanthropic programs anchoring our civilizational mission in compassion.
              </p>
              <div className="div-arrow">↗</div>
              <div className="div-bar" />
            </div>
          </div>
        </div>
      </section>

      {/* VISION */}
      <section className="vision-section" id="vision">
        <div className="section-inner">
          <div className="vision-inner">
            <div>
              <div className="section-label reveal">The Manifesto</div>
              <p className="vision-manifesto reveal">
                We do not build companies.
                <br />
                We build <strong>civilizations.</strong>
                <br />
                <br />
                Every line of code, every policy shaped, every child educated — moves humanity toward a world of{" "}
                <strong>zero poverty,</strong> <strong>zero pollution,</strong> and infinite possibility.
              </p>
            </div>
            <div className="vision-pillars reveal">
              <div className="pillar">
                <span className="pillar-icon">🌐</span>
                <div>
                  <div className="pillar-title">Systems Thinking</div>
                  <p className="pillar-text">
                    10 interconnected domains, one civilizational mission — because systemic problems need systemic
                    solutions.
                  </p>
                </div>
              </div>
              <div className="pillar">
                <span className="pillar-icon">🔬</span>
                <div>
                  <div className="pillar-title">Science-First Innovation</div>
                  <p className="pillar-text">
                    From semiconductor R&amp;D to environmental science — every decision anchored in rigorous research.
                  </p>
                </div>
              </div>
              <div className="pillar">
                <span className="pillar-icon">🤝</span>
                <div>
                  <div className="pillar-title">People-Centred Purpose</div>
                  <p className="pillar-text">
                    Profit is a tool, not the goal. Every division serves a deeper human purpose — ending poverty, restoring
                    the planet.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3D SHOWCASE */}
      <section className="showcase-section" id="showcase">
        <div className="section-inner">
          <div className="showcase-inner">
            <div>
              <div className="section-label reveal">3D Innovation Lab</div>
              <h2 className="section-title reveal">
                Technology at the
                <br />
                Core of Everything
              </h2>
              <p className="section-body reveal">
                PMIT and Imet Elite drive the technological foundation — real-time AI, semiconductors, and IoT powering
                every other division.
              </p>
              <div className="showcase-list reveal">
                <div className="showcase-item">
                  <span>Artificial Intelligence</span>
                </div>
                <div className="showcase-item">
                  <span>Semiconductor R&amp;D</span>
                </div>
                <div className="showcase-item">
                  <span>IoT Ecosystems</span>
                </div>
                <div className="showcase-item">
                  <span>Quantum Readiness</span>
                </div>
              </div>
            </div>
            <div id="showcase-3d" className="reveal">
              <canvas id="showcaseCanvas" ref={showcaseCanvasRef} />
            </div>
          </div>
        </div>
      </section>

      {/* FOUNDER */}
      <section id="founder">
        <div className="section-inner">
          <div className="founder-inner">
            <div className="founder-portrait reveal">
              <div className="portrait-ring">
                <span className="portrait-initials">PM</span>
              </div>
            </div>
            <div className="reveal">
              <div className="section-label">Founder's Word</div>
              <blockquote className="founder-quote">
                "We are not building a conglomerate. We are writing the source code of the next epoch of human civilization
                — one division, one breakthrough, one life at a time."
              </blockquote>
              <div className="founder-name">Prashanth M</div>
              <div className="founder-role">Founder &amp; Chief Architect — Miryalan Dynasty Pvt Ltd</div>
            </div>
          </div>
        </div>
      </section>

      {/* MISSION */}
      <section className="mission-section" id="mission">
        <div style={{ position: "relative", zIndex: 1 }}>
          <p className="mission-label">The Call</p>
          <h2 className="mission-headline">
            Ready to help architect
            <br />
            the next civilization?
          </h2>
          <p className="mission-sub">Miryalan Dynasty is looking for visionaries, builders, and believers who refuse to think small.</p>
          <a href="https://miryalan.com" target="_blank" rel="noreferrer" className="btn-dark">
            Explore miryalan.com →
          </a>
        </div>
      </section>

      {/* FOOTER */}
      <footer>
        <div className="footer-inner">
          <div className="footer-brand">
            <div className="nav-wordmark">
              Miryalan Dynasty <small>Pvt Ltd</small>
            </div>
            <p>
              Architecting Civilization 2.0 — a zero-poverty, zero-pollution world through 10 transformative divisions.
              Mukundapuram, Telangana, India.
            </p>
          </div>
          <div className="footer-col">
            <h4>Divisions</h4>
            <ul>
              <li>
                <a href="#">Imet Elite</a>
              </li>
              <li>
                <a href="#">MeghVahan</a>
              </li>
              <li>
                <a href="#">Prakrithi</a>
              </li>
              <li>
                <a href="#">PMIT</a>
              </li>
              <li>
                <a href="#">Marc</a>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>More</h4>
            <ul>
              <li>
                <a href="#">Avinya</a>
              </li>
              <li>
                <a href="#">M Bank</a>
              </li>
              <li>
                <a href="#">Mcorp</a>
              </li>
              <li>
                <a href="#">Indrajal</a>
              </li>
              <li>
                <a href="#">Pranika</a>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Company</h4>
            <ul>
              <li>
                <a href="https://miryalan.com" target="_blank" rel="noreferrer">
                  Website
                </a>
              </li>
              <li>
                <a href="#">About</a>
              </li>
              <li>
                <a href="#">Careers</a>
              </li>
              <li>
                <a href="#">Press</a>
              </li>
              <li>
                <a href="#">Contact</a>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>
            © 2025 <span className="gold">Miryalan Dynasty Pvt Ltd</span> · CIN U72100TS2025PTC198359 · Mukundapuram,
            Telangana
          </p>
          <p style={{ color: "var(--dim)" }}>
            Architecting Civilization <span className="gold">2.0</span>
          </p>
        </div>
      </footer>

      {/* AI ASSISTANT */}
      <button id="ai-btn" onClick={toggleAI} title="Ask Mirya AI">
        <svg viewBox="0 0 24 24">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" />
        </svg>
      </button>

      <div id="ai-panel" className={aiOpen ? "open" : ""}>
        <div className="ai-header">
          <div className="ai-avatar">M</div>
          <div>
            <div className="ai-name">Mirya — AI Assistant</div>
            <div className="ai-status">{aiStatus}</div>
          </div>
          <button className="ai-close" onClick={toggleAI} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="ai-messages" id="aiMessages" ref={aiMessagesRef}>
          {chatMessages.map((m, idx) => (
            <div key={`${m.role}-${idx}`} className={`msg ${m.role === "user" ? "user" : "bot"}`} style={{ whiteSpace: "pre-wrap" }}>
              {m.content}
            </div>
          ))}
          {isTyping && !isReplyAnimating && (
            <div className="msg bot" id="typing">
              <div className="typing-dots">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
        </div>

        <div className="ai-suggestions" id="aiSugg">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="sug-btn" onClick={() => suggest(s)}>
              {s}
            </button>
          ))}
        </div>

        <div className="ai-input-row">
          <input
            ref={aiInputRef}
            type="text"
            id="aiInput"
            placeholder="Ask about Miryalan Dynasty…"
            onKeyDown={(e) => {
              if (e.key === "Enter") void sendMsg();
            }}
          />
          <button className="ai-send" onClick={() => void sendMsg()} aria-label="Send">
            ➤
          </button>
        </div>

        <div className="ai-powered">Powered by Groq · Miryalan Dynasty Knowledge Base</div>
      </div>
    </>
  );
}

