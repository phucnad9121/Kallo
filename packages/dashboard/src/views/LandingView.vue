<template>
  <div class="landing-root min-h-screen bg-white text-slate-900 flex flex-col selection:bg-green-100 selection:text-[#15803D]">
    <!-- Scroll Progress Indicator -->
    <div class="fixed top-0 left-0 right-0 h-[3px] z-50 bg-transparent pointer-events-none">
      <div
        class="h-full bg-[#16A34A] transition-[width] duration-75"
        :style="{ width: `${progress}%` }"
      ></div>
    </div>

    <!-- HEADER: Floating Glassmorphism Capsule on Scroll -->
    <header
      class="sticky top-0 z-40 transition-all duration-300 px-4 sm:px-6"
      :class="scrolled ? 'pt-3' : 'pt-0'"
    >
      <div
        class="max-w-[1260px] mx-auto transition-all duration-300 flex items-center justify-between gap-4"
        :class="
          scrolled
            ? 'h-14 px-5 rounded-full bg-white/85 backdrop-blur-xl border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.08)]'
            : 'h-18 py-3.5 px-2 bg-transparent border-b border-slate-100'
        "
      >
        <RouterLink to="/" class="flex items-center gap-3 shrink-0 group">
          <div class="w-9 h-9 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center text-base shadow-sm group-hover:scale-105 transition">
            <i class="fa-solid fa-headset"></i>
          </div>
          <div class="leading-tight">
            <div class="text-base font-extrabold tracking-tight text-slate-900">Kallo</div>
            <div class="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Cloud Contact Center</div>
          </div>
        </RouterLink>

        <nav class="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
          <a href="#bento" class="px-3.5 py-1.5 rounded-full hover:text-[#16A34A] hover:bg-green-50/70 transition">Tính năng</a>
          <a href="#story" class="px-3.5 py-1.5 rounded-full hover:text-[#16A34A] hover:bg-green-50/70 transition">Quy trình vận hành</a>
          <a href="#pricing" class="px-3.5 py-1.5 rounded-full hover:text-[#16A34A] hover:bg-green-50/70 transition">Bảng giá</a>
          <a href="#footer" class="px-3.5 py-1.5 rounded-full hover:text-[#16A34A] hover:bg-green-50/70 transition">Liên hệ</a>
        </nav>

        <div class="flex items-center gap-2.5 shrink-0">
          <RouterLink
            v-if="auth.isAuthenticated"
            to="/app"
            class="magnetic-btn shimmer-btn inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-sm transition"
            @mousemove="handleMagneticMove"
            @mouseleave="handleMagneticLeave"
          >
            <span>Vào bảng điều khiển</span>
            <i class="fa-solid fa-arrow-right"></i>
          </RouterLink>
          <template v-else>
            <RouterLink
              to="/login"
              class="px-4 py-2 rounded-full text-xs font-semibold text-slate-700 hover:text-[#16A34A] hover:bg-green-50 transition"
            >
              Đăng nhập
            </RouterLink>
            <RouterLink
              to="/login"
              class="magnetic-btn shimmer-btn inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-sm transition"
              @mousemove="handleMagneticMove"
              @mouseleave="handleMagneticLeave"
            >
              <span>Dùng thử ngay</span>
              <i class="fa-solid fa-arrow-right text-[11px]"></i>
            </RouterLink>
          </template>
        </div>
      </div>
    </header>

    <!-- BODY -->
    <main class="flex-1">
      <!-- 1. HERO SECTION: Architectural Grid + Animated Emerald Beams + Staggered Reveal + 3D Tilt Stage -->
      <section class="relative overflow-hidden pt-14 pb-24 px-6">
        <!-- Grid Matrix Background with Radial Mask -->
        <div class="hero-grid-bg pointer-events-none absolute inset-0"></div>
        <!-- Animated Emerald Grid Beams -->
        <div class="grid-beam-h pointer-events-none"></div>
        <div class="grid-beam-v pointer-events-none"></div>

        <div class="relative max-w-[1260px] mx-auto grid gap-12 lg:grid-cols-12 items-center">
          <!-- Left Copy with Staggered Masked Reveal -->
          <div class="lg:col-span-6 space-y-6">
            <div class="reveal-line inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-green-50 border border-green-200/90 text-[#15803D] text-xs font-semibold">
              <span class="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse"></span>
              <span>Nền tảng Tổng đài ảo AI · Chuẩn WebRTC Doanh nghiệp</span>
            </div>

            <h1 class="text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-slate-900 tracking-tight leading-[1.1]">
              <span class="block overflow-hidden"><span class="stagger-word delay-1 block">Tổng đài ảo thông minh</span></span>
              <span class="block overflow-hidden"><span class="stagger-word delay-2 block text-[#16A34A]">kết nối & phân tích AI</span></span>
              <span class="block overflow-hidden"><span class="stagger-word delay-3 block">mọi cuộc gọi khách hàng.</span></span>
            </h1>

            <p class="stagger-fade delay-4 text-base text-slate-600 leading-relaxed max-w-xl">
              Thay thế tổng đài phần cứng cồng kềnh bằng hệ thống Webphone trực tiếp trên trình duyệt, tích hợp sẵn Mini CRM Screen Pop, điều phối IVR/Hàng đợi và AI tự động gỡ băng, chấm điểm chất lượng Agent.
            </p>

            <div class="stagger-fade delay-5 flex flex-wrap items-center gap-3.5 pt-1">
              <RouterLink
                :to="auth.isAuthenticated ? '/app' : '/login'"
                class="magnetic-btn shimmer-btn inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold shadow-[0_10px_28px_rgba(22,163,74,0.28)] transition"
                @mousemove="(e) => handleMagneticMove(e, 0.18)"
                @mouseleave="handleMagneticLeave"
              >
                <i class="fa-solid fa-right-to-bracket"></i>
                <span>{{ auth.isAuthenticated ? 'Mở hệ thống Kallo' : 'Đăng nhập trải nghiệm' }}</span>
              </RouterLink>

              <a
                href="#story"
                class="magnetic-btn inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-slate-200 hover:border-green-300 hover:text-[#15803D] text-slate-700 text-sm font-semibold shadow-xs transition"
                @mousemove="(e) => handleMagneticMove(e, 0.14)"
                @mouseleave="handleMagneticLeave"
              >
                <i class="fa-solid fa-circle-play text-[#16A34A]"></i>
                <span>Xem luồng hoạt động</span>
              </a>
            </div>

            <!-- Trust Metrics Strip -->
            <div class="stagger-fade delay-5 grid grid-cols-3 gap-4 pt-6 border-t border-slate-200/80 max-w-lg">
              <div>
                <div class="text-2xl font-extrabold text-slate-900 font-mono">100%</div>
                <div class="text-xs text-slate-500 mt-0.5">Ghi âm tách 2 chiều</div>
              </div>
              <div>
                <div class="text-2xl font-extrabold text-[#16A34A] font-mono">&lt;150ms</div>
                <div class="text-xs text-slate-500 mt-0.5">Độ trễ thoại WebRTC</div>
              </div>
              <div>
                <div class="text-2xl font-extrabold text-slate-900 font-mono">24/7</div>
                <div class="text-xs text-slate-500 mt-0.5">Giám sát & AI QA</div>
              </div>
            </div>
          </div>

          <!-- Right Interactive 3D Tilt Product Stage -->
          <div class="lg:col-span-6">
            <div
              class="tilt-stage relative rounded-3xl bg-white border border-slate-200/90 shadow-[0_24px_60px_rgba(15,23,42,0.10)] p-5 transition-transform duration-200 ease-out overflow-hidden"
              :style="tiltStyle"
              @mousemove="onTiltMove"
              @mouseleave="onTiltLeave"
            >
              <!-- Specular Glare Overlay -->
              <div class="pointer-events-none absolute inset-0 transition-opacity duration-200" :style="glareStyle"></div>

              <!-- Stage Window Bar + Interactive Tabs -->
              <div class="relative flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-slate-200"></span>
                  <span class="w-2.5 h-2.5 rounded-full bg-slate-200"></span>
                  <span class="w-2.5 h-2.5 rounded-full bg-[#16A34A]"></span>
                </div>
                <div class="inline-flex bg-slate-100 rounded-full p-0.5 text-[11px] font-semibold">
                  <button
                    v-for="tab in heroTabs"
                    :key="tab.id"
                    type="button"
                    @click="activeHeroTab = tab.id"
                    class="px-3 py-1 rounded-full transition"
                    :class="activeHeroTab === tab.id ? 'bg-white text-[#15803D] shadow-xs' : 'text-slate-500 hover:text-slate-800'"
                  >
                    {{ tab.label }}
                  </button>
                </div>
              </div>

              <!-- Stage Tab 1: Agent Workspace & Softphone -->
              <div v-if="activeHeroTab === 'workspace'" class="relative pt-4 space-y-3.5">
                <div class="grid sm:grid-cols-12 gap-3">
                  <div class="sm:col-span-7 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-4 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="text-[11px] font-bold uppercase text-[#16A34A]">
                        <i class="fa-solid fa-bolt mr-1"></i>Screen Pop tự động
                      </span>
                      <span class="px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[#15803D] text-[10px] font-bold">
                        VIP
                      </span>
                    </div>
                    <div class="flex items-center gap-3">
                      <span class="w-10 h-10 rounded-xl bg-[#16A34A] text-white font-bold text-sm flex items-center justify-center">
                        MQ
                      </span>
                      <div>
                        <div class="text-sm font-bold text-slate-900">Nguyễn Minh Quân</div>
                        <div class="text-xs text-slate-500">Công ty CP TechViet · 0909 123 456</div>
                      </div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-white border border-slate-100 text-xs text-slate-600">
                      <i class="fa-solid fa-note-sticky text-[#16A34A] mr-1.5"></i>
                      Đã báo giá gói 20 máy nhánh, hẹn gọi xác nhận hợp đồng.
                    </div>
                  </div>

                  <div class="sm:col-span-5 rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white p-4 flex flex-col justify-between">
                    <div class="flex items-center justify-between text-[11px] text-green-100">
                      <span>Ext 101</span>
                      <span class="font-mono font-bold bg-white/15 px-2 py-0.5 rounded-full">01:42</span>
                    </div>
                    <div class="my-3 text-center">
                      <div class="w-11 h-11 mx-auto rounded-full bg-white/15 flex items-center justify-center text-base mb-2">
                        <i class="fa-solid fa-phone-volume"></i>
                      </div>
                      <div class="text-xs font-semibold">Đang kết nối thoại</div>
                    </div>
                    <div class="flex justify-center gap-2 text-xs">
                      <span class="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center"><i class="fa-solid fa-microphone"></i></span>
                      <span class="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center"><i class="fa-solid fa-pause"></i></span>
                      <span class="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center"><i class="fa-solid fa-share"></i></span>
                    </div>
                  </div>
                </div>

                <!-- Live Dual-Channel Audio Bars -->
                <div class="rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3 flex items-center justify-between gap-4">
                  <div class="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <i class="fa-solid fa-wave-square text-[#16A34A]"></i>
                    <span>Ghi âm 2 chiều đang hoạt động</span>
                  </div>
                  <div class="flex items-end gap-1 h-5">
                    <span v-for="n in 12" :key="n" class="eq-bar w-1 rounded-full bg-[#16A34A]" :style="{ animationDelay: `${n * 90}ms` }"></span>
                  </div>
                </div>
              </div>

              <!-- Stage Tab 2: AI Voice Insights -->
              <div v-else-if="activeHeroTab === 'ai'" class="relative pt-4 space-y-3.5">
                <div class="grid grid-cols-12 gap-3">
                  <div class="col-span-5 rounded-2xl bg-[#16A34A] text-white p-4">
                    <div class="text-[11px] text-green-100">Điểm chất lượng Agent</div>
                    <div class="text-3xl font-extrabold mt-1">9.4<span class="text-xs text-green-100 font-normal"> / 10</span></div>
                    <div class="h-1.5 bg-white/25 rounded-full overflow-hidden mt-3">
                      <div class="h-full w-[94%] bg-white rounded-full"></div>
                    </div>
                  </div>
                  <div class="col-span-7 rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-slate-800">Phân tích cảm xúc</span>
                      <span class="px-2.5 py-0.5 rounded-full bg-green-50 border border-green-200 text-[#15803D] font-bold text-[11px]">
                        <i class="fa-solid fa-face-smile mr-1"></i>Tích cực
                      </span>
                    </div>
                    <p class="text-xs text-slate-600 leading-relaxed">
                      Agent chào đúng quy chuẩn, giải đáp rõ phương án đấu nối đầu số 1900 và chốt lịch triển khai.
                    </p>
                  </div>
                </div>

                <div class="space-y-2 text-xs">
                  <div class="flex justify-start">
                    <div class="bg-slate-100 text-slate-700 px-3.5 py-2 rounded-2xl rounded-tl-sm max-w-[85%]">
                      <span class="font-mono text-[10px] text-slate-400 mr-1.5">00:04</span>
                      Bên mình muốn mở rộng 20 máy nhánh và lưu toàn bộ ghi âm cuộc gọi.
                    </div>
                  </div>
                  <div class="flex justify-end">
                    <div class="bg-green-50 border border-green-200 text-slate-800 px-3.5 py-2 rounded-2xl rounded-tr-sm max-w-[85%]">
                      <span class="font-mono text-[10px] text-[#16A34A] mr-1.5">00:11</span>
                      Dạ Kallo cấp phát máy nhánh nóng trong 5 giây và tự động phân tích AI từng cuộc gọi ạ.
                    </div>
                  </div>
                </div>
              </div>

              <!-- Stage Tab 3: Live Realtime Wallboard -->
              <div v-else class="relative pt-4 space-y-3">
                <div class="grid grid-cols-3 gap-2.5 text-center">
                  <div class="p-3 rounded-2xl bg-green-50 border border-green-200">
                    <div class="text-xl font-extrabold text-[#15803D]">14</div>
                    <div class="text-[11px] text-slate-600">Agent sẵn sàng</div>
                  </div>
                  <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div class="text-xl font-extrabold text-slate-900">6</div>
                    <div class="text-[11px] text-slate-600">Đang đàm thoại</div>
                  </div>
                  <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div class="text-xl font-extrabold text-slate-900">96%</div>
                    <div class="text-[11px] text-slate-600">Tỉ lệ bắt máy</div>
                  </div>
                </div>

                <div class="space-y-2 text-xs">
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <span class="font-mono font-bold text-slate-800"><i class="fa-solid fa-headset text-[#16A34A] mr-2"></i>Ext 101 · Queue Sales</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-green-50 text-[#15803D] font-semibold text-[11px]">Sẵn sàng</span>
                  </div>
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <span class="font-mono font-bold text-slate-800"><i class="fa-solid fa-phone-volume text-[#16A34A] mr-2"></i>Ext 102 · Đang gọi 0912...</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold text-[11px]">02:05</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. INFINITE MARQUEE TICKER (Pause on Hover) -->
      <section class="py-6 border-y border-slate-100 bg-[#F8FAFC] overflow-hidden">
        <div class="marquee-mask max-w-[1360px] mx-auto overflow-hidden">
          <div class="marquee-track flex items-center gap-4 w-max">
            <template v-for="loop in 2" :key="loop">
              <div
                v-for="pill in marqueeItems"
                :key="`${loop}-${pill.text}`"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-slate-700 shadow-2xs shrink-0"
              >
                <i :class="pill.icon" class="text-[#16A34A]"></i>
                <span>{{ pill.text }}</span>
              </div>
            </template>
          </div>
        </div>
      </section>

      <!-- 3. ASYMMETRIC BENTO GRID WITH CURSOR SPOTLIGHT -->
      <section id="bento" class="py-24 px-6 bg-white">
        <div class="max-w-[1260px] mx-auto space-y-14">
          <div class="scroll-reveal max-w-2xl space-y-3">
            <span class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#16A34A]">
              <i class="fa-solid fa-grid-2"></i>
              <span>Hệ sinh thái tính năng</span>
            </span>
            <h2 class="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Mọi công cụ tổng đài & AI được tinh chỉnh trong một kiến trúc thống nhất
            </h2>
            <p class="text-sm text-slate-500 leading-relaxed">
              Thiết kế tối giản, tốc độ phản hồi tức thì cho đội ngũ Sale, CSKH và Quản trị vận hành.
            </p>
          </div>

          <!-- Row 1: 7 + 5 Asymmetric Bento -->
          <div class="grid gap-5 lg:grid-cols-12">
            <!-- Card 1 (7 cols) -->
            <div
              class="scroll-reveal spotlight-card lg:col-span-7 rounded-3xl bg-[#F8FAFC] border border-slate-200/80 p-7 flex flex-col justify-between gap-6"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2.5 max-w-lg">
                <span class="w-11 h-11 rounded-2xl bg-white border border-slate-200 text-[#16A34A] flex items-center justify-center text-lg shadow-2xs">
                  <i class="fa-solid fa-headset"></i>
                </span>
                <h3 class="text-xl font-bold text-slate-900">Bàn làm việc Agent 3 cột & Softphone WebRTC</h3>
                <p class="text-sm text-slate-500 leading-relaxed">
                  Nghe gọi ngay trên trình duyệt không cần cài ứng dụng. Tự động nhận diện số gọi đến để mở đúng hồ sơ khách hàng, lịch sử tương tác và ghi chú chăm sóc.
                </p>
              </div>
              <div class="grid sm:grid-cols-3 gap-3">
                <div class="rounded-2xl bg-white border border-slate-200/80 p-3.5 text-xs">
                  <div class="font-bold text-slate-800"><i class="fa-solid fa-bolt text-[#16A34A] mr-1.5"></i>Screen Pop</div>
                  <div class="text-slate-500 mt-1">Bật hồ sơ tức thì khi đổ chuông</div>
                </div>
                <div class="rounded-2xl bg-white border border-slate-200/80 p-3.5 text-xs">
                  <div class="font-bold text-slate-800"><i class="fa-solid fa-share text-[#16A34A] mr-1.5"></i>Blind Transfer</div>
                  <div class="text-slate-500 mt-1">Chuyển cuộc gọi mượt giữa các máy nhánh</div>
                </div>
                <div class="rounded-2xl bg-white border border-slate-200/80 p-3.5 text-xs">
                  <div class="font-bold text-slate-800"><i class="fa-solid fa-shield-halved text-[#16A34A] mr-1.5"></i>Coturn Relay</div>
                  <div class="text-slate-500 mt-1">Xuyên NAT ổn định trên cả Wi-Fi & 4G</div>
                </div>
              </div>
            </div>

            <!-- Card 2 (5 cols) -->
            <div
              class="scroll-reveal spotlight-card lg:col-span-5 rounded-3xl bg-[#F8FAFC] border border-slate-200/80 p-7 flex flex-col justify-between gap-6"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2.5">
                <span class="w-11 h-11 rounded-2xl bg-white border border-slate-200 text-[#16A34A] flex items-center justify-center text-lg shadow-2xs">
                  <i class="fa-solid fa-microphone-lines"></i>
                </span>
                <h3 class="text-xl font-bold text-slate-900">Ghi âm 2 chiều tách kênh</h3>
                <p class="text-sm text-slate-500 leading-relaxed">
                  Tách riêng giọng Agent và Khách hàng bằng MixMonitor, phát lại tức thì với HTTP Range và đồng bộ từng giây theo transcript.
                </p>
              </div>
              <div class="rounded-2xl bg-white border border-slate-200/80 p-4 space-y-2.5">
                <div class="flex items-center justify-between text-[11px] font-semibold">
                  <span class="text-[#16A34A]"><i class="fa-solid fa-headset mr-1"></i>Kênh Agent (out.wav)</span>
                  <span class="font-mono text-slate-400">8kHz PCM</span>
                </div>
                <div class="flex items-center gap-1 h-6">
                  <span v-for="i in 24" :key="'a' + i" class="flex-1 rounded-full bg-[#16A34A]/80" :style="{ height: `${25 + ((i * 37) % 70)}%` }"></span>
                </div>
                <div class="flex items-center justify-between text-[11px] font-semibold pt-1">
                  <span class="text-slate-700"><i class="fa-solid fa-user mr-1"></i>Kênh Khách (in.wav)</span>
                  <span class="font-mono text-slate-400">100% tự động</span>
                </div>
                <div class="flex items-center gap-1 h-6">
                  <span v-for="i in 24" :key="'b' + i" class="flex-1 rounded-full bg-slate-300" :style="{ height: `${20 + ((i * 53) % 75)}%` }"></span>
                </div>
              </div>
            </div>
          </div>

          <!-- Row 2: 4 + 4 + 4 Bento -->
          <div class="grid gap-5 md:grid-cols-3">
            <div
              class="scroll-reveal spotlight-card rounded-3xl bg-[#F8FAFC] border border-slate-200/80 p-6 flex flex-col justify-between gap-5"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2">
                <span class="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-[#16A34A] flex items-center justify-center">
                  <i class="fa-solid fa-sitemap"></i>
                </span>
                <h3 class="text-base font-bold text-slate-900">IVR & Hàng đợi thông minh</h3>
                <p class="text-xs text-slate-500 leading-relaxed">
                  Phát lời chào doanh nghiệp, rẽ nhánh phím DTMF và phân bổ đều tới Agent rảnh lâu nhất (leastrecent).
                </p>
              </div>
              <div class="flex items-center justify-between gap-2 rounded-2xl bg-white border border-slate-200/80 px-3.5 py-2.5 text-xs font-mono">
                <span class="font-bold text-slate-800">1900</span>
                <i class="fa-solid fa-arrow-right text-[10px] text-slate-300"></i>
                <span class="px-2 py-0.5 rounded-md bg-green-50 text-[#16A34A] font-bold">Phím 1</span>
                <i class="fa-solid fa-arrow-right text-[10px] text-slate-300"></i>
                <span class="font-bold text-slate-800">Sales</span>
              </div>
            </div>

            <div
              class="scroll-reveal spotlight-card rounded-3xl bg-[#F8FAFC] border border-slate-200/80 p-6 flex flex-col justify-between gap-5"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2">
                <span class="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-[#16A34A] flex items-center justify-center">
                  <i class="fa-solid fa-brain"></i>
                </span>
                <h3 class="text-base font-bold text-slate-900">AI Voice Insights tự động</h3>
                <p class="text-xs text-slate-500 leading-relaxed">
                  Chuyển giọng nói tiếng Việt thành văn bản, tóm tắt ý chính, phân tích cảm xúc và chấm điểm Agent theo thang 10.
                </p>
              </div>
              <div class="flex items-center justify-between rounded-2xl bg-white border border-slate-200/80 px-4 py-2.5 text-xs">
                <span class="font-semibold text-slate-700"><i class="fa-solid fa-face-smile text-[#16A34A] mr-1.5"></i>Tích cực</span>
                <span class="font-mono font-extrabold text-[#16A34A]">9.4 / 10</span>
              </div>
            </div>

            <div
              class="scroll-reveal spotlight-card rounded-3xl bg-[#F8FAFC] border border-slate-200/80 p-6 flex flex-col justify-between gap-5"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2">
                <span class="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-[#16A34A] flex items-center justify-center">
                  <i class="fa-solid fa-code"></i>
                </span>
                <h3 class="text-base font-bold text-slate-900">Mở rộng SIP Trunk & Webphone SDK</h3>
                <p class="text-xs text-slate-500 leading-relaxed">
                  Sẵn sàng đấu nối đầu số 1900 / 024 / 028 và nhúng Webphone vào CRM riêng chỉ bằng một thẻ script.
                </p>
              </div>
              <div class="rounded-2xl bg-slate-900 text-green-300 font-mono text-[11px] px-3.5 py-2.5 truncate">
                &lt;script src="voice-sdk.iife.js"&gt;&lt;/script&gt;
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. SCROLLYTELLING SECTION (Sticky Visual Stage + 4 Narrative Chapters) -->
      <section id="story" class="py-24 px-6 bg-[#F8FAFC] border-y border-slate-100">
        <div class="max-w-[1260px] mx-auto space-y-12">
          <div class="scroll-reveal max-w-2xl space-y-2">
            <span class="text-xs font-bold uppercase tracking-wider text-[#16A34A]">Luồng vận hành khép kín</span>
            <h2 class="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Trải nghiệm một cuộc gọi từ đầu đến cuối trong Kallo
            </h2>
          </div>

          <div class="grid gap-10 lg:grid-cols-12 items-start">
            <!-- Left Scrolling Chapters -->
            <div class="lg:col-span-5 space-y-4">
              <div
                v-for="(ch, idx) in chapters"
                :key="ch.id"
                :ref="(el) => setChapterRef(el, idx)"
                @click="activeChapter = idx"
                class="cursor-pointer rounded-3xl p-6 border transition-all duration-300"
                :class="
                  activeChapter === idx
                    ? 'bg-white border-[#16A34A] shadow-[0_12px_32px_rgba(22,163,74,0.10)]'
                    : 'bg-white/60 border-slate-200/70 hover:border-slate-300 opacity-75 hover:opacity-100'
                "
              >
                <div class="flex items-center justify-between mb-3">
                  <span
                    class="px-2.5 py-1 rounded-full font-mono text-xs font-extrabold"
                    :class="activeChapter === idx ? 'bg-[#16A34A] text-white' : 'bg-slate-100 text-slate-500'"
                  >
                    0{{ idx + 1 }}
                  </span>
                  <i :class="[ch.icon, activeChapter === idx ? 'text-[#16A34A]' : 'text-slate-400']"></i>
                </div>
                <h3 class="text-base font-bold text-slate-900">{{ ch.title }}</h3>
                <p class="text-xs text-slate-500 leading-relaxed mt-1.5">{{ ch.desc }}</p>
              </div>
            </div>

            <!-- Right Sticky Visual Stage -->
            <div class="lg:col-span-7 lg:sticky lg:top-28">
              <div class="rounded-3xl bg-white border border-slate-200/90 shadow-[0_20px_50px_rgba(15,23,42,0.08)] p-7 min-h-[380px] flex flex-col justify-between">
                <div class="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div class="flex items-center gap-3">
                    <span class="w-10 h-10 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center">
                      <i :class="chapters[activeChapter].icon"></i>
                    </span>
                    <div>
                      <div class="text-xs font-bold uppercase text-[#16A34A]">Bước 0{{ activeChapter + 1 }} / 04</div>
                      <div class="text-base font-bold text-slate-900">{{ chapters[activeChapter].title }}</div>
                    </div>
                  </div>
                  <span class="font-mono text-xs text-slate-400">{{ chapters[activeChapter].tag }}</span>
                </div>

                <!-- Dynamic Stage Content -->
                <div class="py-6">
                  <div v-if="activeChapter === 0" class="space-y-4">
                    <div class="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-between">
                      <div class="flex items-center gap-3">
                        <span class="w-9 h-9 rounded-full bg-[#16A34A] text-white flex items-center justify-center text-sm"><i class="fa-solid fa-phone-arrow-down-left"></i></span>
                        <div>
                          <div class="text-sm font-bold text-slate-900">Khách gọi vào tổng đài 1900</div>
                          <div class="text-xs text-slate-500">Phát lời chào custom/ivr-greeting.wav</div>
                        </div>
                      </div>
                      <span class="text-xs font-mono font-bold text-[#16A34A]">DTMF: 1</span>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                      <div class="p-4 rounded-2xl bg-green-50 border border-[#16A34A] text-xs">
                        <div class="font-bold text-[#15803D]">Phím 1 · Phòng Kinh doanh</div>
                        <div class="text-slate-600 mt-1">Đổ chuông Agent rảnh lâu nhất (Queue Sales)</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                        <div class="font-bold text-slate-800">Phím 2 · Hỗ trợ kỹ thuật</div>
                        <div class="text-slate-500 mt-1">Chuyển nhánh Queue Support</div>
                      </div>
                    </div>
                  </div>

                  <div v-else-if="activeChapter === 1" class="space-y-4">
                    <div class="p-5 rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white flex items-center justify-between">
                      <div>
                        <div class="text-xs text-green-100">Screen Pop tự động khớp số</div>
                        <div class="text-lg font-extrabold mt-0.5">Trần Thu Hà · Nha khoa An Tâm</div>
                        <div class="text-xs text-green-100 mt-1">Hạng Thân thiết · 4 cuộc gọi trước đó</div>
                      </div>
                      <span class="px-3.5 py-2 rounded-full bg-white text-[#15803D] text-xs font-bold">
                        <i class="fa-solid fa-phone mr-1.5"></i>Đang nghe
                      </span>
                    </div>
                    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                      Agent xem lịch sử chăm sóc, nhập ghi chú trực tiếp hoặc chuyển máy sang chuyên viên khác mà không làm gián đoạn khách hàng.
                    </div>
                  </div>

                  <div v-else-if="activeChapter === 2" class="space-y-4">
                    <div class="grid grid-cols-3 gap-3 text-center">
                      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <i class="fa-solid fa-file-audio text-[#16A34A] text-lg mb-2"></i>
                        <div class="font-mono text-xs font-bold text-slate-800">mixed.wav</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">Nghe lại trên web</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-green-50 border border-green-200">
                        <i class="fa-solid fa-user text-[#16A34A] text-lg mb-2"></i>
                        <div class="font-mono text-xs font-bold text-[#15803D]">in.wav</div>
                        <div class="text-[11px] text-slate-600 mt-0.5">Kênh Khách hàng</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-green-50 border border-green-200">
                        <i class="fa-solid fa-headset text-[#16A34A] text-lg mb-2"></i>
                        <div class="font-mono text-xs font-bold text-[#15803D]">out.wav</div>
                        <div class="text-[11px] text-slate-600 mt-0.5">Kênh Agent</div>
                      </div>
                    </div>
                    <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                      <span><i class="fa-solid fa-database text-[#16A34A] mr-2"></i>Lưu CDR chống trùng theo linked_id vào PostgreSQL</span>
                      <span class="font-mono font-bold text-[#16A34A]">OK</span>
                    </div>
                  </div>

                  <div v-else class="space-y-4">
                    <div class="grid grid-cols-2 gap-3">
                      <div class="p-4 rounded-2xl bg-green-50 border border-green-200">
                        <div class="text-xs text-slate-600">Chấm điểm AI QA</div>
                        <div class="text-3xl font-extrabold text-[#16A34A] mt-1">9.5 / 10</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <div class="text-xs text-slate-500">Trạng thái cảm xúc</div>
                        <div class="text-base font-bold text-slate-900 mt-2">
                          <i class="fa-solid fa-face-smile text-[#16A34A] mr-1.5"></i>Hài lòng
                        </div>
                      </div>
                    </div>
                    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                      <strong class="text-slate-900">Tóm tắt AI:</strong> Khách hàng xác nhận nâng cấp gói Call Center AI và hài lòng với tốc độ hỗ trợ. Đề xuất gửi hợp đồng điện tử trong ngày.
                    </div>
                  </div>
                </div>

                <div class="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-400">
                  <span>Đồng bộ thời gian thực qua WebSocket</span>
                  <div class="flex gap-1.5">
                    <span
                      v-for="(_, i) in chapters"
                      :key="i"
                      class="h-1.5 rounded-full transition-all"
                      :class="activeChapter === i ? 'w-6 bg-[#16A34A]' : 'w-2 bg-slate-200'"
                    ></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. PRICING / EXPANSION SECTION (OMICall-inspired SaaS Tiers) -->
      <section id="pricing" class="py-24 px-6 bg-white">
        <div class="max-w-[1260px] mx-auto space-y-12">
          <div class="scroll-reveal flex flex-wrap items-end justify-between gap-6">
            <div class="max-w-xl space-y-2">
              <span class="text-xs font-bold uppercase tracking-wider text-[#16A34A]">Bảng giá & Mở rộng</span>
              <h2 class="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Minh bạch theo quy mô đội ngũ tổng đài
              </h2>
              <p class="text-sm text-slate-500">
                Bắt đầu ngay với hạ tầng nội bộ hoặc mở rộng lên gói doanh nghiệp tích hợp AI và đầu số SIP Trunk.
              </p>
            </div>

            <!-- Billing Toggle -->
            <div class="inline-flex items-center bg-slate-100 rounded-full p-1 text-xs font-semibold">
              <button
                type="button"
                @click="billing = 'month'"
                class="px-4 py-2 rounded-full transition"
                :class="billing === 'month' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'"
              >
                Theo tháng
              </button>
              <button
                type="button"
                @click="billing = 'year'"
                class="px-4 py-2 rounded-full transition inline-flex items-center gap-1.5"
                :class="billing === 'year' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-slate-500'"
              >
                <span>Theo năm</span>
                <span class="px-1.5 py-0.5 rounded-full text-[10px]" :class="billing === 'year' ? 'bg-white/20 text-white' : 'bg-green-100 text-[#15803D]'">-20%</span>
              </button>
            </div>
          </div>

          <div class="grid gap-6 lg:grid-cols-3 items-stretch">
            <div
              v-for="plan in plans"
              :key="plan.name"
              class="scroll-reveal spotlight-card rounded-3xl p-7 flex flex-col justify-between gap-6 border transition"
              :class="
                plan.featured
                  ? 'bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white border-[#16A34A] shadow-[0_18px_42px_rgba(22,163,74,0.22)]'
                  : 'bg-[#F8FAFC] border-slate-200/80 text-slate-900'
              "
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-4">
                <div class="flex items-center justify-between">
                  <span class="text-sm font-bold">{{ plan.name }}</span>
                  <span
                    v-if="plan.featured"
                    class="px-3 py-1 rounded-full bg-white/20 text-[11px] font-bold"
                  >
                    Khuyên dùng
                  </span>
                </div>

                <div>
                  <div class="text-3xl font-extrabold tracking-tight">
                    {{ billing === 'year' ? plan.yearPrice : plan.monthPrice }}
                  </div>
                  <div class="text-xs mt-1" :class="plan.featured ? 'text-green-100' : 'text-slate-500'">
                    {{ plan.unit }}
                  </div>
                </div>

                <p class="text-xs leading-relaxed" :class="plan.featured ? 'text-green-50' : 'text-slate-600'">
                  {{ plan.desc }}
                </p>

                <ul class="space-y-2.5 pt-3 border-t text-xs" :class="plan.featured ? 'border-white/15' : 'border-slate-200/80'">
                  <li v-for="feat in plan.features" :key="feat" class="flex items-center gap-2.5">
                    <i class="fa-solid fa-circle-check" :class="plan.featured ? 'text-green-200' : 'text-[#16A34A]'"></i>
                    <span>{{ feat }}</span>
                  </li>
                </ul>
              </div>

              <RouterLink
                to="/login"
                class="w-full py-3 px-5 rounded-full text-center text-sm font-bold transition"
                :class="
                  plan.featured
                    ? 'shimmer-btn bg-white text-[#15803D] hover:bg-green-50'
                    : 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                "
              >
                {{ plan.cta }}
              </RouterLink>
            </div>
          </div>
        </div>
      </section>

      <!-- 6. FINAL CTA BANNER -->
      <section class="py-16 px-6 bg-white">
        <div class="scroll-reveal max-w-[1260px] mx-auto rounded-3xl bg-slate-900 text-white p-10 sm:p-14 relative overflow-hidden">
          <div class="cta-dots pointer-events-none absolute inset-0 opacity-20"></div>
          <div class="relative flex flex-wrap items-center justify-between gap-8">
            <div class="max-w-xl space-y-3">
              <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-green-300 text-xs font-semibold">
                <i class="fa-solid fa-rocket"></i>
                <span>Sẵn sàng vận hành ngay hôm nay</span>
              </span>
              <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Đưa đội ngũ CSKH & Telesales của bạn lên nền tảng Kallo
              </h2>
              <p class="text-sm text-slate-300 leading-relaxed">
                Đăng nhập vào bảng điều khiển để cấp phát máy nhánh, thiết lập hàng đợi và trải nghiệm gọi WebRTC kèm phân tích AI trực tiếp.
              </p>
            </div>

            <RouterLink
              :to="auth.isAuthenticated ? '/app' : '/login'"
              class="magnetic-btn shimmer-btn inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold shadow-lg transition shrink-0"
              @mousemove="(e) => handleMagneticMove(e, 0.18)"
              @mouseleave="handleMagneticLeave"
            >
              <span>{{ auth.isAuthenticated ? 'Vào hệ thống Kallo' : 'Đăng nhập hệ thống' }}</span>
              <i class="fa-solid fa-arrow-right"></i>
            </RouterLink>
          </div>
        </div>
      </section>
    </main>

    <!-- FOOTER: Structured 4-Column SaaS Footer -->
    <footer id="footer" class="bg-[#F8FAFC] border-t border-slate-200/80 pt-14 pb-8 px-6">
      <div class="max-w-[1260px] mx-auto space-y-10">
        <div class="grid gap-10 md:grid-cols-12">
          <div class="md:col-span-4 space-y-4">
            <div class="flex items-center gap-3">
              <span class="w-9 h-9 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center">
                <i class="fa-solid fa-headset"></i>
              </span>
              <div>
                <div class="text-base font-extrabold text-slate-900">Kallo PBX</div>
                <div class="text-[11px] text-slate-500">AI Cloud Contact Center</div>
              </div>
            </div>
            <p class="text-xs text-slate-500 leading-relaxed max-w-xs">
              Nền tảng tổng đài ảo WebRTC đa tenant tích hợp quản trị khách hàng, giám sát thời gian thực và phân tích cuộc gọi bằng AI.
            </p>
            <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-600">
              <span class="w-2 h-2 rounded-full bg-[#16A34A]"></span>
              <span>Hệ thống sẵn sàng hoạt động</span>
            </div>
          </div>

          <div class="md:col-span-2 space-y-3 text-xs">
            <div class="font-bold text-slate-900 uppercase tracking-wider">Sản phẩm</div>
            <ul class="space-y-2 text-slate-500">
              <li><a href="#bento" class="hover:text-[#16A34A] transition">Webphone WebRTC</a></li>
              <li><a href="#bento" class="hover:text-[#16A34A] transition">Bàn làm việc Agent</a></li>
              <li><a href="#story" class="hover:text-[#16A34A] transition">IVR & Hàng đợi</a></li>
              <li><a href="#bento" class="hover:text-[#16A34A] transition">AI Voice Insights</a></li>
            </ul>
          </div>

          <div class="md:col-span-3 space-y-3 text-xs">
            <div class="font-bold text-slate-900 uppercase tracking-wider">Giải pháp mở rộng</div>
            <ul class="space-y-2 text-slate-500">
              <li><a href="#pricing" class="hover:text-[#16A34A] transition">Tổng đài CSKH & Telesales</a></li>
              <li><a href="#pricing" class="hover:text-[#16A34A] transition">Đấu nối đầu số 1900 / SIP Trunk</a></li>
              <li><a href="#pricing" class="hover:text-[#16A34A] transition">Nhúng Webphone SDK vào CRM</a></li>
              <li><a href="#pricing" class="hover:text-[#16A34A] transition">Triển khai riêng On-Premise</a></li>
            </ul>
          </div>

          <div class="md:col-span-3 space-y-3 text-xs">
            <div class="font-bold text-slate-900 uppercase tracking-wider">Truy cập nhanh</div>
            <ul class="space-y-2 text-slate-500">
              <li><RouterLink to="/login" class="hover:text-[#16A34A] transition">Đăng nhập quản trị</RouterLink></li>
              <li><RouterLink to="/app/workspace" class="hover:text-[#16A34A] transition">Bàn làm việc Agent</RouterLink></li>
              <li><RouterLink to="/app/calls" class="hover:text-[#16A34A] transition">Lịch sử & Ghi âm AI</RouterLink></li>
              <li><RouterLink to="/app/settings" class="hover:text-[#16A34A] transition">Cài đặt tổng đài</RouterLink></li>
            </ul>
          </div>
        </div>

        <div class="pt-6 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div>© 2026 Kallo Contact Center. Thiết kế cho vận hành doanh nghiệp.</div>
          <div class="font-mono">Asterisk 20 · Coturn · Go Core · PostgreSQL · Vue 3 · Groq AI</div>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import {
  handleMagneticLeave,
  handleMagneticMove,
  handleSpotlightMove,
  useScrollProgress,
  useTilt3D,
} from '../composables/useLandingEffects';

const auth = useAuthStore();
const { progress, scrolled } = useScrollProgress();
const { tiltStyle, glareStyle, onTiltMove, onTiltLeave } = useTilt3D(5);

const activeHeroTab = ref<'workspace' | 'ai' | 'live'>('workspace');
const heroTabs: { id: 'workspace' | 'ai' | 'live'; label: string }[] = [
  { id: 'workspace', label: 'Bàn làm việc' },
  { id: 'ai', label: 'AI Insights' },
  { id: 'live', label: 'Giám sát' },
];

const marqueeItems = [
  { icon: 'fa-solid fa-phone-volume', text: 'Asterisk 20 PJSIP' },
  { icon: 'fa-solid fa-shield-halved', text: 'WebRTC DTLS-SRTP' },
  { icon: 'fa-solid fa-tower-broadcast', text: 'Coturn TURN Relay Wi-Fi/4G' },
  { icon: 'fa-solid fa-bolt', text: 'Go Realtime WebSocket Hub' },
  { icon: 'fa-solid fa-brain', text: 'Groq Whisper Tiếng Việt' },
  { icon: 'fa-solid fa-database', text: 'PostgreSQL CDR & Redis Presence' },
  { icon: 'fa-solid fa-building', text: 'Y tế · Nha khoa · BĐS · E-commerce' },
  { icon: 'fa-solid fa-code', text: 'Webphone SDK Nhúng 1 Dòng' },
];

const chapters = [
  {
    id: 'ivr',
    icon: 'fa-solid fa-sitemap',
    tag: 'IVR & Queue',
    title: 'Tiếp nhận cuộc gọi & Định tuyến IVR',
    desc: 'Khách hàng gọi vào đầu số tổng đài, nghe lời chào doanh nghiệp và bấm phím chuyển thẳng tới đúng phòng ban đang rảnh nhất.',
  },
  {
    id: 'screenpop',
    icon: 'fa-solid fa-address-card',
    tag: 'Screen Pop',
    title: 'Bật hồ sơ khách hàng & Đàm thoại WebRTC',
    desc: 'Bàn làm việc Agent tự động khớp số điện thoại, hiển thị đầy đủ lịch sử chăm sóc và cho phép ghi chú hoặc chuyển máy ngay trên trình duyệt.',
  },
  {
    id: 'record',
    icon: 'fa-solid fa-microphone-lines',
    tag: 'MixMonitor + CDR',
    title: 'Ghi âm 2 chiều & Lưu CDR chống trùng',
    desc: 'Toàn bộ cuộc gọi được ghi tách riêng 2 kênh Agent/Khách, lưu bản ghi CDR chính xác và sẵn sàng phát lại tua mượt bằng HTTP Range.',
  },
  {
    id: 'ai',
    icon: 'fa-solid fa-brain',
    tag: 'AI Voice QA',
    title: 'Tự động bóc băng & Chấm điểm chất lượng',
    desc: 'Pipeline AI chuyển giọng nói thành hội thoại có mốc thời gian, tóm tắt nội dung, phân loại cảm xúc và chấm điểm Agent theo tiêu chí chuẩn.',
  },
];

const activeChapter = ref(0);
const chapterEls: HTMLElement[] = [];
function setChapterRef(el: unknown, idx: number) {
  if (el instanceof HTMLElement) chapterEls[idx] = el;
}

const billing = ref<'month' | 'year'>('year');
const plans = [
  {
    name: 'Call Center',
    monthPrice: '199.000đ',
    yearPrice: '159.000đ',
    unit: 'mỗi máy nhánh / tháng',
    desc: 'Giải pháp tổng đài tiêu chuẩn cho đội nhóm CSKH & bán hàng cần gọi nội bộ và quản lý lịch sử tập trung.',
    features: [
      'Webphone trình duyệt tích hợp sẵn',
      'Bàn làm việc Agent & Mini CRM',
      'IVR lời chào & Hàng đợi phân phối',
      'Ghi âm 2 chiều & Lưu lịch sử CDR',
    ],
    cta: 'Bắt đầu với Call Center',
    featured: false,
  },
  {
    name: 'Call Center AI',
    monthPrice: '289.000đ',
    yearPrice: '229.000đ',
    unit: 'mỗi máy nhánh / tháng',
    desc: 'Gói toàn diện tích hợp AI tự động gỡ băng tiếng Việt, chấm điểm chất lượng Agent và giám sát thời gian thực.',
    features: [
      'Toàn bộ tính năng Call Center',
      'AI Transcript đồng bộ theo từng giây',
      'AI Tóm tắt, phân tích cảm xúc & chấm điểm',
      'Giám sát Realtime & Đồng bộ QueuePause',
      'Nhúng Webphone SDK vào hệ thống ngoài',
    ],
    cta: 'Trải nghiệm Call Center AI',
    featured: true,
  },
  {
    name: 'Enterprise / On-Premise',
    monthPrice: 'Liên hệ',
    yearPrice: 'Triển khai riêng',
    unit: 'hạ tầng độc lập theo doanh nghiệp',
    desc: 'Dành cho doanh nghiệp lớn cần chủ động dữ liệu ghi âm, đấu nối nhiều đầu số 1900/024/028 và tùy biến sâu.',
    features: [
      'Triển khai Docker / Kubernetes riêng biệt',
      'Đấu nối SIP Trunk Viettel, VNPT, FPT',
      'Phân quyền đa chi nhánh (Multi-tenant)',
      'Tùy chỉnh rubric chấm điểm AI theo ngành',
    ],
    cta: 'Đăng nhập xem hệ thống',
    featured: false,
  },
];

let revealObserver: IntersectionObserver | null = null;
let chapterObserver: IntersectionObserver | null = null;

onMounted(() => {
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver?.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.14 }
  );
  document.querySelectorAll('.scroll-reveal').forEach((el) => revealObserver?.observe(el));

  chapterObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const idx = chapterEls.indexOf(entry.target as HTMLElement);
          if (idx !== -1) activeChapter.value = idx;
        }
      }
    },
    { rootMargin: '-35% 0px -45% 0px', threshold: 0.1 }
  );
  chapterEls.forEach((el) => chapterObserver?.observe(el));
});

onUnmounted(() => {
  revealObserver?.disconnect();
  chapterObserver?.disconnect();
});
</script>

<style scoped>
/* 1. Architectural Grid Matrix Background with Radial Edge Mask */
.hero-grid-bg {
  background-image:
    linear-gradient(to right, rgba(15, 23, 42, 0.045) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(15, 23, 42, 0.045) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 80% 70% at 50% 35%, #000 45%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 80% 70% at 50% 35%, #000 45%, transparent 100%);
}

/* Animated Emerald Grid Beams */
.grid-beam-h {
  position: absolute;
  top: 144px;
  left: -20%;
  width: 240px;
  height: 1.5px;
  background: linear-gradient(90deg, transparent, #16a34a, transparent);
  opacity: 0.55;
  animation: beam-x 7s linear infinite;
}
.grid-beam-v {
  position: absolute;
  top: -20%;
  left: 48%;
  width: 1.5px;
  height: 200px;
  background: linear-gradient(180deg, transparent, #16a34a, transparent);
  opacity: 0.45;
  animation: beam-y 9s linear infinite 1.5s;
}
@keyframes beam-x {
  0% { transform: translateX(0); opacity: 0; }
  15% { opacity: 0.6; }
  85% { opacity: 0.6; }
  100% { transform: translateX(140vw); opacity: 0; }
}
@keyframes beam-y {
  0% { transform: translateY(0); opacity: 0; }
  15% { opacity: 0.5; }
  85% { opacity: 0.5; }
  100% { transform: translateY(110vh); opacity: 0; }
}

/* 2. Staggered Masked Text Reveal */
.stagger-word {
  opacity: 0;
  transform: translateY(105%);
  animation: word-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.stagger-fade {
  opacity: 0;
  transform: translateY(14px);
  animation: fade-up 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.delay-1 { animation-delay: 60ms; }
.delay-2 { animation-delay: 160ms; }
.delay-3 { animation-delay: 260ms; }
.delay-4 { animation-delay: 360ms; }
.delay-5 { animation-delay: 460ms; }
@keyframes word-up {
  to { opacity: 1; transform: translateY(0); }
}
@keyframes fade-up {
  to { opacity: 1; transform: translateY(0); }
}

/* 3. Magnetic & Shimmer CTA */
.magnetic-btn {
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s, box-shadow 0.2s;
  will-change: transform;
}
.shimmer-btn {
  position: relative;
  overflow: hidden;
}
.shimmer-btn::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-120%);
  background: linear-gradient(110deg, transparent 25%, rgba(255, 255, 255, 0.32) 50%, transparent 75%);
  animation: shimmer-sweep 3.8s ease-in-out infinite;
}
@keyframes shimmer-sweep {
  0%, 60% { transform: translateX(-120%); }
  100% { transform: translateX(120%); }
}

/* 4. Infinite Marquee Ticker (Pause on Hover) */
.marquee-mask {
  mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
  -webkit-mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
}
.marquee-track {
  animation: marquee-scroll 30s linear infinite;
}
.marquee-track:hover {
  animation-play-state: paused;
}
@keyframes marquee-scroll {
  0% { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}

/* 5. Cursor Spotlight Card */
.spotlight-card {
  position: relative;
  overflow: hidden;
  --mx: -300px;
  --my: -300px;
}
.spotlight-card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(320px circle at var(--mx) var(--my), rgba(22, 163, 74, 0.11), transparent 70%);
  opacity: 0;
  transition: opacity 0.25s ease;
}
.spotlight-card:hover::before {
  opacity: 1;
}

/* 6. Scroll-Triggered Reveal */
.scroll-reveal {
  opacity: 0;
  transform: translateY(22px);
  transition: opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1), transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}
.scroll-reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}

/* 7. Equalizer Audio Bars */
.eq-bar {
  height: 4px;
  animation: eq-bounce 1.1s ease-in-out infinite alternate;
}
@keyframes eq-bounce {
  0% { height: 4px; opacity: 0.45; }
  100% { height: 20px; opacity: 1; }
}

/* 8. Dot Matrix for CTA Banner */
.cta-dots {
  background-image: radial-gradient(#ffffff 1px, transparent 1px);
  background-size: 20px 20px;
}
</style>
