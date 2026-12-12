<template>
  <div class="min-h-screen bg-[#FDFCFC] text-[#0A0A0A] flex flex-col selection:bg-stone-900 selection:text-white">
    <!-- Scroll Progress Hairline -->
    <div class="fixed top-0 left-0 right-0 h-[2px] z-50 pointer-events-none">
      <div class="h-full bg-[#0A0A0A] transition-[width] duration-75" :style="{ width: `${progress}%` }"></div>
    </div>

    <!-- HEADER: Minimalist Editorial Bar -> Floating Frosted Capsule -->
    <header class="sticky top-0 z-40 transition-all duration-300 px-4 sm:px-6" :class="scrolled ? 'pt-3' : 'pt-0'">
      <div
        class="max-w-[1240px] mx-auto transition-all duration-300 flex items-center justify-between gap-4"
        :class="
          scrolled
            ? 'h-14 px-5 rounded-full bg-white/85 backdrop-blur-xl border border-stone-200/90 shadow-[0_8px_30px_rgba(10,10,10,0.06)]'
            : 'h-16 px-1 bg-transparent border-b border-stone-200/70'
        "
      >
        <RouterLink to="/" class="flex items-center gap-2.5 shrink-0">
          <span class="w-8 h-8 rounded-xl bg-[#0A0A0A] text-white flex items-center justify-center text-sm">
            <i class="fa-solid fa-wave-square"></i>
          </span>
          <span class="text-base font-bold tracking-tight text-[#0A0A0A]">Kallo</span>
          <span class="hidden sm:inline text-[11px] font-medium text-stone-400 border-l border-stone-200 pl-2.5">
            Voice &amp; CRM
          </span>
        </RouterLink>

        <nav class="hidden md:flex items-center gap-1 text-[13px] font-medium text-stone-600">
          <a href="#platform" class="px-3.5 py-1.5 rounded-full hover:text-[#0A0A0A] hover:bg-stone-100 transition">Nền tảng</a>
          <a href="#bento" class="px-3.5 py-1.5 rounded-full hover:text-[#0A0A0A] hover:bg-stone-100 transition">Tính năng</a>
          <a href="#sdk" class="px-3.5 py-1.5 rounded-full hover:text-[#0A0A0A] hover:bg-stone-100 transition">Webphone SDK</a>
          <a href="#studio" class="px-3.5 py-1.5 rounded-full hover:text-[#0A0A0A] hover:bg-stone-100 transition">Quy trình</a>
          <a href="#cases" class="px-3.5 py-1.5 rounded-full hover:text-[#0A0A0A] hover:bg-stone-100 transition">Ngành nghề</a>
          <a href="#pricing" class="px-3.5 py-1.5 rounded-full hover:text-[#0A0A0A] hover:bg-stone-100 transition">Bảng giá</a>
        </nav>

        <div class="flex items-center gap-2 shrink-0">
          <RouterLink
            v-if="auth.isAuthenticated"
            to="/app"
            class="magnetic-btn shimmer-dark inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#0A0A0A] hover:bg-stone-800 text-white text-xs font-semibold transition"
            @mousemove="handleMagneticMove"
            @mouseleave="handleMagneticLeave"
          >
            <span>Vào bảng điều khiển</span>
            <i class="fa-solid fa-arrow-right text-[10px]"></i>
          </RouterLink>
          <template v-else>
            <RouterLink
              to="/login"
              class="px-4 py-2 rounded-full text-xs font-semibold text-stone-700 hover:text-[#0A0A0A] hover:bg-stone-100 transition"
            >
              Đăng nhập
            </RouterLink>
            <RouterLink
              to="/login"
              class="magnetic-btn shimmer-dark inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#0A0A0A] hover:bg-stone-800 text-white text-xs font-semibold transition"
              @mousemove="handleMagneticMove"
              @mouseleave="handleMagneticLeave"
            >
              <span>Bắt đầu ngay</span>
            </RouterLink>
          </template>
        </div>
      </div>
    </header>

    <main class="flex-1">
      <!-- SECTION 01: EDITORIAL HERO + INTERACTIVE VOICE & CRM PLAYGROUND -->
      <section class="relative overflow-hidden pt-16 pb-24 px-6 border-b border-stone-200/80">
        <!-- Subtle Architectural Grid + Ethereal Atmospheric Studio Orbs (ElevenLabs Voltage) -->
        <div class="editorial-grid pointer-events-none absolute inset-0"></div>
        <div class="studio-orb orb-warm pointer-events-none"></div>
        <div class="studio-orb orb-cool pointer-events-none"></div>

        <div class="relative max-w-[1100px] mx-auto text-center space-y-7">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-stone-200 text-stone-600 text-xs font-medium shadow-2xs">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Kallo Agents &amp; Contact Center · WebRTC + AI Voice Insights</span>
          </div>

          <h1 class="text-4xl sm:text-6xl lg:text-[64px] font-light tracking-[-0.035em] text-[#0A0A0A] leading-[1.06] max-w-4xl mx-auto">
            <span class="block overflow-hidden"><span class="stagger-word delay-1 block">Tổng đài ảo <strong class="font-semibold">thông minh</strong></span></span>
            <span class="block overflow-hidden"><span class="stagger-word delay-2 block">cho mọi cuộc hội thoại khách hàng.</span></span>
          </h1>

          <p class="stagger-fade delay-3 text-base sm:text-lg text-stone-500 font-normal leading-relaxed max-w-2xl mx-auto">
            Hợp nhất Webphone trên trình duyệt, hồ sơ CRM 360° Screen Pop, điều phối IVR/Hàng đợi và AI tự động gỡ băng, chấm điểm chất lượng cuộc gọi trong một không gian duy nhất.
          </p>

          <div class="stagger-fade delay-4 flex flex-wrap items-center justify-center gap-3 pt-1">
            <RouterLink
              :to="auth.isAuthenticated ? '/app' : '/login'"
              class="magnetic-btn shimmer-dark inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#0A0A0A] hover:bg-stone-800 text-white text-sm font-semibold shadow-sm transition"
              @mousemove="(e) => handleMagneticMove(e, 0.16)"
              @mouseleave="handleMagneticLeave"
            >
              <span>{{ auth.isAuthenticated ? 'Mở hệ thống Kallo' : 'Đăng nhập trải nghiệm' }}</span>
              <i class="fa-solid fa-arrow-right text-xs"></i>
            </RouterLink>
            <a
              href="#studio"
              class="magnetic-btn inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-stone-300/90 hover:border-[#0A0A0A] text-[#0A0A0A] text-sm font-semibold transition"
              @mousemove="(e) => handleMagneticMove(e, 0.12)"
              @mouseleave="handleMagneticLeave"
            >
              <span>Xem cách vận hành</span>
            </a>
          </div>

          <!-- INTERACTIVE VOICE & CRM DEMO STAGE (ElevenLabs Signature Immediate Interaction) -->
          <div class="pt-8">
            <div
              class="tilt-stage relative max-w-[980px] mx-auto rounded-[28px] bg-white/95 backdrop-blur border border-stone-200/90 shadow-[0_24px_70px_rgba(10,10,10,0.08)] overflow-hidden text-left transition-transform duration-200 ease-out"
              :style="tiltStyle"
              @mousemove="onTiltMove"
              @mouseleave="onTiltLeave"
            >
              <div class="pointer-events-none absolute inset-0 transition-opacity duration-200" :style="glareStyle"></div>

              <!-- Scenario Tabs Bar -->
              <div class="relative px-5 py-3.5 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3 bg-[#FAFAF9]">
                <div class="flex flex-wrap items-center gap-1.5">
                  <button
                    v-for="(sc, idx) in demoScenarios"
                    :key="sc.id"
                    type="button"
                    @click="selectScenario(idx)"
                    class="px-3.5 py-1.5 rounded-full text-xs font-medium transition inline-flex items-center gap-1.5"
                    :class="
                      activeScenario === idx
                        ? 'bg-[#0A0A0A] text-white'
                        : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-400'
                    "
                  >
                    <i :class="sc.icon" class="text-[11px]"></i>
                    <span>{{ sc.label }}</span>
                  </button>
                </div>

                <div class="flex items-center gap-2 text-[11px] font-mono text-stone-500">
                  <span class="w-1.5 h-1.5 rounded-full" :class="playingDemo ? 'bg-emerald-500 animate-pulse' : 'bg-stone-300'"></span>
                  <span>{{ playingDemo ? 'Đang mô phỏng cuộc gọi...' : 'Sẵn sàng thử nghiệm' }}</span>
                </div>
              </div>

              <!-- Stage Body: Interactive Acoustic Orb + Live CRM & AI Transcript -->
              <div class="relative grid md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-stone-100">
                <!-- Left: Acoustic Voice Orb & Play Control -->
                <div class="md:col-span-5 p-7 flex flex-col items-center justify-between gap-6 bg-gradient-to-b from-white to-[#FAFAF9]">
                  <div class="w-full flex items-center justify-between text-xs text-stone-500">
                    <span class="font-medium text-stone-800">{{ currentScenario.queue }}</span>
                    <span class="font-mono">{{ currentScenario.latency }}</span>
                  </div>

                  <!-- Atmospheric Interactive Orb -->
                  <button
                    type="button"
                    @click="togglePlayDemo"
                    class="voice-orb-btn relative w-36 h-36 rounded-full flex items-center justify-center group cursor-pointer"
                    :class="{ 'is-playing': playingDemo }"
                    title="Bấm để mô phỏng luồng thoại & AI"
                  >
                    <span class="orb-ring ring-1"></span>
                    <span class="orb-ring ring-2"></span>
                    <span class="orb-core flex flex-col items-center justify-center text-white">
                      <i :class="playingDemo ? 'fa-solid fa-pause' : 'fa-solid fa-play'" class="text-xl mb-1"></i>
                      <span class="text-[10px] font-semibold tracking-wide uppercase">
                        {{ playingDemo ? 'Tạm dừng' : 'Nghe luồng' }}
                      </span>
                    </span>
                  </button>

                  <div class="w-full space-y-2">
                    <div class="flex items-end justify-center gap-1 h-7">
                      <span
                        v-for="n in 20"
                        :key="n"
                        class="w-1 rounded-full transition-all duration-300"
                        :class="playingDemo ? 'bg-[#0A0A0A] wave-active' : 'bg-stone-200'"
                        :style="{
                          height: playingDemo ? undefined : `${6 + ((n * 17) % 14)}px`,
                          animationDelay: `${n * 70}ms`,
                        }"
                      ></span>
                    </div>
                    <div class="text-center text-[11px] text-stone-500">
                      {{ currentScenario.caller }} · <span class="font-mono text-stone-700">{{ currentScenario.phone }}</span>
                    </div>
                  </div>
                </div>

                <!-- Right: Live Screen Pop + Synchronized Transcript + AI QA -->
                <div class="md:col-span-7 p-6 flex flex-col justify-between gap-5 bg-white">
                  <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
                    <div>
                      <div class="text-[11px] font-semibold uppercase tracking-wider text-stone-400">Hồ sơ Screen Pop 360°</div>
                      <div class="text-sm font-bold text-[#0A0A0A] mt-0.5">{{ currentScenario.customer }}</div>
                    </div>
                    <span class="px-3 py-1 rounded-full bg-stone-100 text-stone-700 text-[11px] font-semibold">
                      {{ currentScenario.tag }}
                    </span>
                  </div>

                  <!-- Synchronized Dialogue Lines -->
                  <div class="space-y-2.5 text-xs min-h-[132px]">
                    <div
                      v-for="(line, lIdx) in currentScenario.lines"
                      :key="lIdx"
                      class="p-3 rounded-2xl border transition-all duration-300"
                      :class="
                        playingDemo && demoStep === lIdx
                          ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] shadow-xs'
                          : 'bg-[#FAFAF9] text-stone-700 border-stone-200/70'
                      "
                    >
                      <div class="flex items-center justify-between mb-1 text-[10px]">
                        <span class="font-bold uppercase tracking-wide" :class="playingDemo && demoStep === lIdx ? 'text-stone-300' : 'text-stone-400'">
                          {{ line.speaker }}
                        </span>
                        <span class="font-mono" :class="playingDemo && demoStep === lIdx ? 'text-stone-300' : 'text-stone-400'">
                          {{ line.time }}
                        </span>
                      </div>
                      <p class="leading-relaxed">{{ line.text }}</p>
                    </div>
                  </div>

                  <!-- Bottom AI Insight Strip -->
                  <div class="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div class="flex items-center gap-2 text-stone-600">
                      <i class="fa-solid fa-wand-magic-sparkles text-stone-900"></i>
                      <span>AI QA: <strong class="text-[#0A0A0A]">{{ currentScenario.score }}</strong> · {{ currentScenario.sentiment }}</span>
                    </div>
                    <RouterLink
                      :to="auth.isAuthenticated ? '/app/workspace' : '/login'"
                      class="text-xs font-semibold text-[#0A0A0A] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Mở Bàn làm việc thật</span>
                      <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                    </RouterLink>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 02: MONOCHROME MARQUEE / ARCHITECTURE PROOF -->
      <section class="py-7 bg-white border-b border-stone-200/80 overflow-hidden">
        <div class="max-w-[1240px] mx-auto px-6 mb-4 text-center">
          <span class="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-400">
            Hạ tầng viễn thông &amp; AI chuẩn doanh nghiệp
          </span>
        </div>
        <div class="marquee-mask max-w-[1360px] mx-auto overflow-hidden">
          <div class="marquee-track flex items-center gap-10 w-max">
            <template v-for="loop in 2" :key="loop">
              <div
                v-for="brand in stackLogos"
                :key="`${loop}-${brand.name}`"
                class="inline-flex items-center gap-2.5 text-sm font-semibold text-stone-400 hover:text-[#0A0A0A] transition shrink-0"
              >
                <i :class="brand.icon" class="text-base"></i>
                <span class="tracking-tight">{{ brand.name }}</span>
              </div>
            </template>
          </div>
        </div>
      </section>

      <!-- SECTION 03: DUAL-PLATFORM EDITORIAL SPLIT (Kallo Voice AI vs Kallo CRM Workspace) -->
      <section id="platform" class="py-24 px-6 bg-[#FDFCFC] border-b border-stone-200/80">
        <div class="max-w-[1240px] mx-auto space-y-14">
          <div class="scroll-reveal max-w-2xl space-y-3">
            <div class="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">Hai trụ cột trên một nền tảng</div>
            <h2 class="text-3xl sm:text-5xl font-light tracking-[-0.03em] text-[#0A0A0A] leading-tight">
              Tổng đài WebRTC tốc độ cao kết hợp <strong class="font-semibold">CRM chăm sóc khách hàng 360°</strong>.
            </h2>
          </div>

          <div class="grid lg:grid-cols-2 border border-stone-200/90 rounded-[28px] overflow-hidden bg-white divide-y lg:divide-y-0 lg:divide-x divide-stone-200/90">
            <!-- Pillar 1: Kallo Voice & AI -->
            <div class="scroll-reveal spotlight-card p-8 sm:p-10 flex flex-col justify-between gap-8" @mousemove="handleSpotlightMove">
              <div class="space-y-4">
                <div class="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-stone-500">
                  <span>01</span>
                  <span class="w-4 h-px bg-stone-300"></span>
                  <span>Kallo Voice &amp; AI</span>
                </div>
                <h3 class="text-2xl font-semibold tracking-tight text-[#0A0A0A]">
                  Lõi viễn thông Asterisk PJSIP &amp; Phân tích giọng nói AI
                </h3>
                <p class="text-sm text-stone-500 leading-relaxed">
                  Gọi trực tiếp trên trình duyệt qua WebSocket/WebRTC, vượt NAT/4G ổn định bằng Coturn TURN Relay, tự động ghi âm tách 2 kênh và chạy AI bóc băng tiếng Việt ngay khi kết thúc cuộc gọi.
                </p>
              </div>

              <div class="grid grid-cols-2 gap-3 pt-4 border-t border-stone-100 text-xs">
                <div class="p-3.5 rounded-2xl bg-[#F5F5F4]">
                  <div class="font-mono text-lg font-bold text-[#0A0A0A]">&lt;150ms</div>
                  <div class="text-stone-500 mt-0.5">Độ trễ WebRTC nội mạng</div>
                </div>
                <div class="p-3.5 rounded-2xl bg-[#F5F5F4]">
                  <div class="font-mono text-lg font-bold text-[#0A0A0A]">3 files</div>
                  <div class="text-stone-500 mt-0.5">Mixed + In + Out mỗi cuộc gọi</div>
                </div>
              </div>
            </div>

            <!-- Pillar 2: Kallo Workspace CRM -->
            <div class="scroll-reveal spotlight-card p-8 sm:p-10 flex flex-col justify-between gap-8" @mousemove="handleSpotlightMove">
              <div class="space-y-4">
                <div class="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-stone-500">
                  <span>02</span>
                  <span class="w-4 h-px bg-stone-300"></span>
                  <span>Kallo Workspace CRM</span>
                </div>
                <h3 class="text-2xl font-semibold tracking-tight text-[#0A0A0A]">
                  Không gian làm việc 3 cột tập trung cho Agent &amp; Quản lý
                </h3>
                <p class="text-sm text-stone-500 leading-relaxed">
                  Học hỏi luồng thao tác mượt mà của OMICRM: danh bạ khách hàng, hồ sơ Screen Pop, ghi chú chăm sóc, lịch sử CDR và bàn phím Softphone nằm gọn trong một màn hình duy nhất — không cần nhảy tab.
                </p>
              </div>

              <div class="grid grid-cols-2 gap-3 pt-4 border-t border-stone-100 text-xs">
                <div class="p-3.5 rounded-2xl bg-[#F5F5F4]">
                  <div class="font-mono text-lg font-bold text-[#0A0A0A]">1 chạm</div>
                  <div class="text-stone-500 mt-0.5">Click-to-call &amp; Screen Pop</div>
                </div>
                <div class="p-3.5 rounded-2xl bg-[#F5F5F4]">
                  <div class="font-mono text-lg font-bold text-[#0A0A0A]">Realtime</div>
                  <div class="text-stone-500 mt-0.5">Đồng bộ trạng thái QueuePause</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 04: ASYMMETRIC ARCHITECTURAL BENTO GRID WITH SPOTLIGHT -->
      <section id="bento" class="py-24 px-6 bg-white border-b border-stone-200/80">
        <div class="max-w-[1240px] mx-auto space-y-12">
          <div class="scroll-reveal flex flex-wrap items-end justify-between gap-6">
            <div class="max-w-xl space-y-2.5">
              <div class="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">Năng lực cốt lõi</div>
              <h2 class="text-3xl sm:text-4xl font-light tracking-[-0.03em] text-[#0A0A0A]">
                Thiết kế cho <strong class="font-semibold">độ tin cậy</strong> và tốc độ phản hồi thực tế.
              </h2>
            </div>
            <RouterLink
              :to="auth.isAuthenticated ? '/app' : '/login'"
              class="text-xs font-semibold text-[#0A0A0A] border-b border-[#0A0A0A] pb-0.5 hover:opacity-70 transition"
            >
              Khám phá bảng điều khiển trực tiếp
            </RouterLink>
          </div>

          <div class="grid gap-4 lg:grid-cols-12">
            <!-- Bento 1 (7 cols) -->
            <div
              class="scroll-reveal spotlight-card lg:col-span-7 rounded-3xl bg-[#F5F5F4] border border-stone-200/80 p-7 flex flex-col justify-between gap-6"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2 max-w-md">
                <i class="fa-solid fa-sitemap text-lg text-[#0A0A0A]"></i>
                <h3 class="text-lg font-semibold text-[#0A0A0A]">Định tuyến IVR &amp; Hàng đợi tự động</h3>
                <p class="text-xs text-stone-500 leading-relaxed">
                  Thiết lập lời chào doanh nghiệp, rẽ nhánh phím DTMF linh hoạt và phân phối cuộc gọi công bằng theo chiến lược rảnh lâu nhất (leastrecent).
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2 bg-white border border-stone-200/80 rounded-2xl p-4 text-xs font-mono">
                <span class="px-3 py-1.5 rounded-xl bg-[#0A0A0A] text-white font-semibold">Hotline 1900</span>
                <i class="fa-solid fa-arrow-right text-[10px] text-stone-300"></i>
                <span class="px-3 py-1.5 rounded-xl bg-stone-100 text-stone-700">Phím 1 · Kinh doanh</span>
                <i class="fa-solid fa-arrow-right text-[10px] text-stone-300"></i>
                <span class="px-3 py-1.5 rounded-xl bg-stone-100 text-stone-700">Queue Sales (Ext 101, 102)</span>
              </div>
            </div>

            <!-- Bento 2 (5 cols) -->
            <div
              class="scroll-reveal spotlight-card lg:col-span-5 rounded-3xl bg-[#F5F5F4] border border-stone-200/80 p-7 flex flex-col justify-between gap-6"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2">
                <i class="fa-solid fa-bolt text-lg text-[#0A0A0A]"></i>
                <h3 class="text-lg font-semibold text-[#0A0A0A]">Cấp phát máy nhánh nóng</h3>
                <p class="text-xs text-stone-500 leading-relaxed">
                  Tạo máy nhánh mới ngay trên giao diện quản trị — tự động sinh cấu hình PJSIP và nạp nóng Asterisk mà không làm rớt cuộc gọi đang diễn ra.
                </p>
              </div>
              <div class="bg-white border border-stone-200/80 rounded-2xl px-4 py-3 flex items-center justify-between text-xs font-mono">
                <span class="text-stone-600">POST /api/v1/extensions</span>
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">201 Created</span>
              </div>
            </div>

            <!-- Bento 3 (4 cols) -->
            <div
              class="scroll-reveal spotlight-card lg:col-span-4 rounded-3xl bg-[#F5F5F4] border border-stone-200/80 p-6 flex flex-col justify-between gap-5"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2">
                <i class="fa-solid fa-brain text-lg text-[#0A0A0A]"></i>
                <h3 class="text-base font-semibold text-[#0A0A0A]">AI Voice Insights tiếng Việt</h3>
                <p class="text-xs text-stone-500 leading-relaxed">
                  Bóc băng có mốc thời gian, tóm tắt ý chính, phân tích cảm xúc và chấm điểm Agent tự động.
                </p>
              </div>
              <div class="bg-white border border-stone-200/80 rounded-2xl p-3.5 flex items-center justify-between text-xs">
                <span class="text-stone-500">Điểm trung bình tuần</span>
                <span class="font-mono font-bold text-[#0A0A0A]">9.3 / 10</span>
              </div>
            </div>

            <!-- Bento 4 (4 cols) -->
            <div
              class="scroll-reveal spotlight-card lg:col-span-4 rounded-3xl bg-[#F5F5F4] border border-stone-200/80 p-6 flex flex-col justify-between gap-5"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2">
                <i class="fa-solid fa-tower-broadcast text-lg text-[#0A0A0A]"></i>
                <h3 class="text-base font-semibold text-[#0A0A0A]">Giám sát Realtime WebSocket</h3>
                <p class="text-xs text-stone-500 leading-relaxed">
                  Theo dõi toàn bộ kênh gọi đang đổ chuông, đang đàm thoại và trạng thái trực tuyến của từng Agent.
                </p>
              </div>
              <div class="bg-white border border-stone-200/80 rounded-2xl p-3.5 flex items-center justify-between text-xs">
                <span class="inline-flex items-center gap-2 text-stone-700 font-medium">
                  <span class="w-2 h-2 rounded-full bg-emerald-500"></span>WebSocket Hub
                </span>
                <span class="font-mono text-stone-400">Redis TTL</span>
              </div>
            </div>

            <!-- Bento 5 (4 cols) -->
            <div
              class="scroll-reveal spotlight-card lg:col-span-4 rounded-3xl bg-[#F5F5F4] border border-stone-200/80 p-6 flex flex-col justify-between gap-5"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-2">
                <i class="fa-solid fa-code text-lg text-[#0A0A0A]"></i>
                <h3 class="text-base font-semibold text-[#0A0A0A]">Nhúng Webphone SDK độc lập</h3>
                <p class="text-xs text-stone-500 leading-relaxed">
                  Đóng gói 1 file IIFE bọc Shadow DOM — dễ dàng nhúng vào CRM/ERP sẵn có của doanh nghiệp.
                </p>
              </div>
              <div class="bg-[#0A0A0A] text-stone-200 rounded-2xl px-3.5 py-3 font-mono text-[11px] truncate">
                &lt;voice-widget server="wss://..." /&gt;
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 04.5: LIVE WEBPHONE SDK EMBED (widget thật, nhúng bằng 1 thẻ) -->
      <section id="sdk" class="py-24 px-6 bg-[#FDFCFC] border-b border-stone-200/80">
        <div class="max-w-[1240px] mx-auto grid gap-12 lg:grid-cols-12 items-start">
          <!-- Left: Giải thích + mã nhúng -->
          <div class="lg:col-span-5 space-y-7">
            <div class="scroll-reveal space-y-3">
              <div class="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">Webphone SDK</div>
              <h2 class="text-3xl sm:text-4xl font-light tracking-[-0.03em] text-[#0A0A0A] leading-tight">
                Nhúng tổng đài vào <strong class="font-semibold">bất kỳ website nào</strong> chỉ với một thẻ script.
              </h2>
              <p class="text-sm text-stone-500 leading-relaxed">
                Widget bên cạnh là <strong class="text-[#0A0A0A]">SDK thật đang chạy</strong> trên chính trang này — bọc trong Shadow DOM nên
                CSS của trang chủ không ảnh hưởng. Nhập máy nhánh <span class="font-mono">101</span> /
                <span class="font-mono">102</span> (xem mật khẩu bằng <span class="font-mono">mingw32-make creds</span>) để gọi thử ngay.
              </p>
            </div>

            <!-- Code tabs -->
            <div class="scroll-reveal rounded-3xl bg-[#0A0A0A] text-stone-200 overflow-hidden border border-stone-800">
              <div class="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
                <div class="flex items-center gap-1">
                  <button
                    v-for="t in sdkCodeTabs"
                    :key="t.id"
                    type="button"
                    @click="sdkCodeTab = t.id"
                    class="px-3 py-1 rounded-full text-[11px] font-semibold transition"
                    :class="sdkCodeTab === t.id ? 'bg-white text-[#0A0A0A]' : 'text-stone-400 hover:text-white'"
                  >
                    {{ t.label }}
                  </button>
                </div>
                <button
                  type="button"
                  @click="copySdkCode"
                  class="text-[11px] font-semibold text-stone-400 hover:text-white inline-flex items-center gap-1.5 transition"
                >
                  <i :class="sdkCopied ? 'fa-solid fa-check' : 'fa-regular fa-copy'"></i>
                  <span>{{ sdkCopied ? 'Đã chép' : 'Sao chép' }}</span>
                </button>
              </div>
              <pre class="px-5 py-4 text-[12px] leading-relaxed font-mono overflow-x-auto"><code>{{ currentSdkCode }}</code></pre>
            </div>

            <ul class="scroll-reveal space-y-3 text-sm">
              <li v-for="s in sdkSteps" :key="s.title" class="flex items-start gap-3">
                <span class="w-8 h-8 rounded-xl bg-[#F5F5F4] border border-stone-200 text-[#0A0A0A] flex items-center justify-center text-xs shrink-0">
                  <i :class="s.icon"></i>
                </span>
                <div>
                  <div class="font-semibold text-[#0A0A0A]">{{ s.title }}</div>
                  <div class="text-xs text-stone-500 mt-0.5">{{ s.desc }}</div>
                </div>
              </li>
            </ul>
          </div>

          <!-- Right: Khung trình duyệt giả lập website khách hàng + widget SDK thật -->
          <div class="lg:col-span-7">
            <div class="scroll-reveal rounded-[28px] bg-white border border-stone-200/90 shadow-[0_24px_70px_rgba(10,10,10,0.08)] overflow-hidden">
              <div class="flex items-center gap-3 px-4 py-3 border-b border-stone-100 bg-[#FAFAF9]">
                <div class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-stone-300"></span>
                  <span class="w-2.5 h-2.5 rounded-full bg-stone-300"></span>
                  <span class="w-2.5 h-2.5 rounded-full bg-stone-300"></span>
                </div>
                <div class="flex-1 flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-stone-200 text-[11px] font-mono text-stone-500">
                  <i class="fa-solid fa-lock text-[10px]"></i>
                  <span>crm.doanhnghiep.vn/khach-hang</span>
                </div>
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold" :class="sdkRegistered ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'">
                  <span class="w-1.5 h-1.5 rounded-full" :class="sdkRegistered ? 'bg-emerald-500' : 'bg-stone-400'"></span>
                  {{ sdkRegistered ? 'SDK online' : 'SDK sẵn sàng' }}
                </span>
              </div>

              <div class="grid md:grid-cols-12">
                <!-- Website khách hàng giả lập -->
                <div class="md:col-span-6 p-5 space-y-3 border-b md:border-b-0 md:border-r border-stone-100">
                  <div class="text-[11px] font-semibold uppercase tracking-wider text-stone-400">CRM của doanh nghiệp</div>
                  <div
                    v-for="r in sdkDemoRows"
                    :key="r.phone"
                    class="p-3 rounded-2xl bg-[#FAFAF9] border border-stone-200/70 flex items-center justify-between gap-2"
                  >
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-[#0A0A0A] truncate">{{ r.name }}</div>
                      <div class="text-[11px] font-mono text-stone-500">{{ r.phone }}</div>
                    </div>
                    <button
                      type="button"
                      @click="sdkQuickCall(r.phone)"
                      class="px-3 py-1.5 rounded-full bg-[#0A0A0A] hover:bg-stone-800 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition shrink-0"
                    >
                      <i class="fa-solid fa-phone text-[10px]"></i>
                      <span>Gọi</span>
                    </button>
                  </div>

                  <!-- Nhật ký sự kiện SDK thật -->
                  <div class="rounded-2xl bg-[#0A0A0A] text-stone-300 p-3 font-mono text-[10.5px] leading-relaxed h-32 overflow-auto">
                    <div class="text-stone-500 mb-1">// sự kiện phát ra từ &lt;voice-widget&gt;</div>
                    <div v-for="(ev, i) in sdkEvents" :key="i">
                      <span class="text-stone-500">{{ ev.at }}</span>
                      <span class="text-emerald-400"> {{ ev.name }}</span>
                      <span class="text-stone-400"> {{ ev.detail }}</span>
                    </div>
                    <div v-if="!sdkEvents.length" class="text-stone-500">Chưa có sự kiện — hãy kết nối máy nhánh.</div>
                  </div>
                </div>

                <!-- Widget SDK thật -->
                <div class="md:col-span-6 p-5 bg-[#FAFAF9] flex items-center justify-center">
                  <voice-widget
                    ref="sdkWidgetEl"
                    inline
                    :server="sdkServer"
                  ></voice-widget>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 05: DARK EDITORIAL SCROLLYTELLING STUDIO (ElevenLabs Signature Dark Contrast Band) -->
      <section id="studio" class="py-24 px-6 bg-[#0A0A0A] text-white">
        <div class="max-w-[1240px] mx-auto space-y-14">
          <div class="scroll-reveal max-w-2xl space-y-3">
            <div class="text-xs font-mono uppercase tracking-[0.18em] text-stone-400">Luồng vận hành chuẩn xác</div>
            <h2 class="text-3xl sm:text-5xl font-light tracking-[-0.03em] leading-tight">
              Từ giây đầu tiên đổ chuông đến <strong class="font-semibold text-white">báo cáo AI hoàn chỉnh</strong>.
            </h2>
          </div>

          <div class="grid gap-10 lg:grid-cols-12 items-start">
            <!-- Left Scrolling Chapters -->
            <div class="lg:col-span-5 space-y-3">
              <div
                v-for="(ch, idx) in chapters"
                :key="ch.id"
                :ref="(el) => setChapterRef(el, idx)"
                @click="activeChapter = idx"
                class="cursor-pointer rounded-2xl p-6 border transition-all duration-300"
                :class="
                  activeChapter === idx
                    ? 'bg-white/[0.07] border-white/30 text-white'
                    : 'bg-transparent border-white/10 text-stone-400 hover:border-white/20 hover:text-stone-200'
                "
              >
                <div class="flex items-center justify-between mb-2.5 text-xs font-mono">
                  <span :class="activeChapter === idx ? 'text-white font-bold' : 'text-stone-500'">0{{ idx + 1 }}</span>
                  <span class="text-stone-500">{{ ch.tag }}</span>
                </div>
                <h3 class="text-base font-semibold" :class="activeChapter === idx ? 'text-white' : 'text-stone-300'">
                  {{ ch.title }}
                </h3>
                <p class="text-xs leading-relaxed mt-1.5 text-stone-400">{{ ch.desc }}</p>
              </div>
            </div>

            <!-- Right Sticky Visual Stage -->
            <div class="lg:col-span-7 lg:sticky lg:top-28">
              <div class="rounded-3xl bg-[#141413] border border-white/15 p-7 min-h-[380px] flex flex-col justify-between relative overflow-hidden">
                <div class="dark-studio-glow pointer-events-none"></div>

                <div class="relative flex items-center justify-between pb-4 border-b border-white/10">
                  <div class="flex items-center gap-3">
                    <span class="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center text-sm">
                      <i :class="chapters[activeChapter].icon"></i>
                    </span>
                    <div>
                      <div class="text-[11px] font-mono text-stone-400">STEP 0{{ activeChapter + 1 }} / 04</div>
                      <div class="text-sm font-semibold text-white">{{ chapters[activeChapter].title }}</div>
                    </div>
                  </div>
                  <span class="px-2.5 py-1 rounded-full bg-white/10 font-mono text-[11px] text-stone-300">
                    {{ chapters[activeChapter].tag }}
                  </span>
                </div>

                <div class="relative py-7">
                  <div v-if="activeChapter === 0" class="space-y-3">
                    <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-xs">
                      <span class="font-medium text-white"><i class="fa-solid fa-phone-volume mr-2 text-stone-300"></i>Inbound SIP / WebRTC → 1900</span>
                      <span class="font-mono text-emerald-400">DTMF: 1</span>
                    </div>
                    <div class="grid grid-cols-2 gap-3 text-xs">
                      <div class="p-4 rounded-2xl bg-white text-[#0A0A0A]">
                        <div class="font-bold">Phím 1 · Sales Queue</div>
                        <div class="text-stone-500 mt-1">Điều phối Agent rảnh lâu nhất</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-stone-300">
                        <div class="font-semibold">Phím 2 · Support Queue</div>
                        <div class="text-stone-500 mt-1">Chuyển nhánh kỹ thuật</div>
                      </div>
                    </div>
                  </div>

                  <div v-else-if="activeChapter === 1" class="space-y-3">
                    <div class="p-5 rounded-2xl bg-white text-[#0A0A0A] flex items-center justify-between">
                      <div>
                        <div class="text-[11px] font-semibold uppercase text-stone-400">Screen Pop khớp hồ sơ</div>
                        <div class="text-lg font-bold mt-0.5">Nguyễn Minh Quân · TechViet</div>
                        <div class="text-xs text-stone-500 mt-0.5">VIP · 6 cuộc gọi trước · Đã gửi báo giá</div>
                      </div>
                      <span class="px-3.5 py-1.5 rounded-full bg-[#0A0A0A] text-white text-xs font-semibold">Đang kết nối</span>
                    </div>
                    <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-stone-300">
                      Agent ghi chú chăm sóc trực tiếp, tắt mic, giữ máy hoặc chuyển tiếp (Blind Transfer) ngay trên bàn làm việc.
                    </div>
                  </div>

                  <div v-else-if="activeChapter === 2" class="space-y-3">
                    <div class="grid grid-cols-3 gap-3 text-center text-xs">
                      <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10">
                        <div class="font-mono font-bold text-white">mixed.wav</div>
                        <div class="text-stone-400 mt-1">Phát HTTP Range</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-white/[0.08] border border-white/20">
                        <div class="font-mono font-bold text-white">in.wav</div>
                        <div class="text-stone-300 mt-1">Kênh Khách</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-white/[0.08] border border-white/20">
                        <div class="font-mono font-bold text-white">out.wav</div>
                        <div class="text-stone-300 mt-1">Kênh Agent</div>
                      </div>
                    </div>
                    <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-stone-300 flex items-center justify-between">
                      <span>Lưu CDR chống trùng theo linked_id vào PostgreSQL</span>
                      <span class="font-mono text-emerald-400">COMMITTED</span>
                    </div>
                  </div>

                  <div v-else class="space-y-3">
                    <div class="grid grid-cols-2 gap-3">
                      <div class="p-4 rounded-2xl bg-white text-[#0A0A0A]">
                        <div class="text-xs text-stone-500">Điểm chất lượng AI</div>
                        <div class="text-3xl font-bold font-mono mt-1">9.5 / 10</div>
                      </div>
                      <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10">
                        <div class="text-xs text-stone-400">Cảm xúc khách hàng</div>
                        <div class="text-base font-semibold text-white mt-2">Tích cực · Hài lòng</div>
                      </div>
                    </div>
                    <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-stone-300 leading-relaxed">
                      <strong class="text-white">AI Summary:</strong> Khách xác nhận triển khai gói 20 máy nhánh và đánh giá cao thái độ tư vấn rõ ràng của nhân viên.
                    </div>
                  </div>
                </div>

                <div class="relative flex items-center justify-between pt-4 border-t border-white/10 text-xs text-stone-500">
                  <span>Sự kiện đẩy tức thì qua WebSocket Hub</span>
                  <div class="flex gap-1.5">
                    <span
                      v-for="(_, i) in chapters"
                      :key="i"
                      class="h-1 rounded-full transition-all"
                      :class="activeChapter === i ? 'w-6 bg-white' : 'w-2 bg-white/20'"
                    ></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 06: USE-CASE & INDUSTRY GALLERY (OMICRM + ElevenLabs Proof Cards) -->
      <section id="cases" class="py-24 px-6 bg-[#FDFCFC] border-b border-stone-200/80">
        <div class="max-w-[1240px] mx-auto space-y-12">
          <div class="scroll-reveal max-w-2xl space-y-2.5">
            <div class="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">Ứng dụng thực tế</div>
            <h2 class="text-3xl sm:text-4xl font-light tracking-[-0.03em] text-[#0A0A0A]">
              Tối ưu cho từng <strong class="font-semibold">mô hình doanh nghiệp</strong>.
            </h2>
          </div>

          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div
              v-for="u in useCases"
              :key="u.title"
              class="scroll-reveal spotlight-card rounded-3xl bg-white border border-stone-200/90 p-6 flex flex-col justify-between gap-6 hover:border-stone-400 transition"
              @mousemove="handleSpotlightMove"
            >
              <div class="space-y-3">
                <span class="w-10 h-10 rounded-2xl bg-[#F5F5F4] text-[#0A0A0A] flex items-center justify-center text-base">
                  <i :class="u.icon"></i>
                </span>
                <h3 class="text-base font-semibold text-[#0A0A0A]">{{ u.title }}</h3>
                <p class="text-xs text-stone-500 leading-relaxed">{{ u.desc }}</p>
              </div>
              <div class="pt-4 border-t border-stone-100">
                <div class="font-mono text-2xl font-bold text-[#0A0A0A]">{{ u.metric }}</div>
                <div class="text-[11px] text-stone-500 mt-0.5">{{ u.metricLabel }}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 07: CLEAN MONOCHROME PRICING -->
      <section id="pricing" class="py-24 px-6 bg-white border-b border-stone-200/80">
        <div class="max-w-[1240px] mx-auto space-y-12">
          <div class="scroll-reveal flex flex-wrap items-end justify-between gap-6">
            <div class="max-w-xl space-y-2">
              <div class="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">Gói triển khai</div>
              <h2 class="text-3xl sm:text-4xl font-light tracking-[-0.03em] text-[#0A0A0A]">
                Linh hoạt theo <strong class="font-semibold">quy mô đội ngũ</strong>.
              </h2>
            </div>

            <div class="inline-flex items-center bg-[#F5F5F4] rounded-full p-1 text-xs font-semibold border border-stone-200/80">
              <button
                type="button"
                @click="billing = 'month'"
                class="px-4 py-1.5 rounded-full transition"
                :class="billing === 'month' ? 'bg-white text-[#0A0A0A] shadow-2xs' : 'text-stone-500'"
              >
                Theo tháng
              </button>
              <button
                type="button"
                @click="billing = 'year'"
                class="px-4 py-1.5 rounded-full transition inline-flex items-center gap-1.5"
                :class="billing === 'year' ? 'bg-[#0A0A0A] text-white shadow-2xs' : 'text-stone-500'"
              >
                <span>Theo năm</span>
                <span class="text-[10px] opacity-80">-20%</span>
              </button>
            </div>
          </div>

          <div class="grid gap-5 lg:grid-cols-3 items-stretch">
            <div
              v-for="plan in plans"
              :key="plan.name"
              class="scroll-reveal rounded-3xl p-7 flex flex-col justify-between gap-7 border transition"
              :class="
                plan.featured
                  ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] shadow-[0_20px_50px_rgba(10,10,10,0.16)]'
                  : 'bg-[#FAFAF9] text-[#0A0A0A] border-stone-200/90'
              "
            >
              <div class="space-y-4">
                <div class="flex items-center justify-between">
                  <span class="text-sm font-semibold">{{ plan.name }}</span>
                  <span v-if="plan.featured" class="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
                    Phổ biến nhất
                  </span>
                </div>

                <div>
                  <div class="text-3xl font-bold tracking-tight font-mono">
                    {{ billing === 'year' ? plan.yearPrice : plan.monthPrice }}
                  </div>
                  <div class="text-xs mt-1" :class="plan.featured ? 'text-stone-400' : 'text-stone-500'">
                    {{ plan.unit }}
                  </div>
                </div>

                <p class="text-xs leading-relaxed" :class="plan.featured ? 'text-stone-300' : 'text-stone-500'">
                  {{ plan.desc }}
                </p>

                <ul class="space-y-2.5 pt-4 border-t text-xs" :class="plan.featured ? 'border-white/10 text-stone-200' : 'border-stone-200 text-stone-600'">
                  <li v-for="feat in plan.features" :key="feat" class="flex items-center gap-2.5">
                    <i class="fa-solid fa-check text-[11px]" :class="plan.featured ? 'text-white' : 'text-[#0A0A0A]'"></i>
                    <span>{{ feat }}</span>
                  </li>
                </ul>
              </div>

              <RouterLink
                to="/login"
                class="w-full py-3 px-5 rounded-full text-center text-xs font-semibold transition"
                :class="
                  plan.featured
                    ? 'bg-white text-[#0A0A0A] hover:bg-stone-100'
                    : 'bg-[#0A0A0A] text-white hover:bg-stone-800'
                "
              >
                {{ plan.cta }}
              </RouterLink>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 08: HIGH-WHITESPACE CLOSING CTA -->
      <section class="relative overflow-hidden py-24 px-6 bg-[#FDFCFC]">
        <div class="studio-orb orb-footer pointer-events-none"></div>
        <div class="scroll-reveal relative max-w-3xl mx-auto text-center space-y-6">
          <h2 class="text-3xl sm:text-5xl font-light tracking-[-0.03em] text-[#0A0A0A] leading-tight">
            Sẵn sàng nâng cấp <strong class="font-semibold">trung tâm chăm sóc khách hàng</strong> của bạn?
          </h2>
          <p class="text-sm sm:text-base text-stone-500 max-w-xl mx-auto">
            Đăng nhập vào Kallo để trải nghiệm Bàn làm việc 3 cột, nghe gọi WebRTC trực tiếp và hệ thống AI đánh giá chất lượng cuộc gọi.
          </p>
          <div class="flex flex-wrap justify-center gap-3 pt-2">
            <RouterLink
              :to="auth.isAuthenticated ? '/app' : '/login'"
              class="magnetic-btn shimmer-dark inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-[#0A0A0A] hover:bg-stone-800 text-white text-sm font-semibold transition"
              @mousemove="(e) => handleMagneticMove(e, 0.16)"
              @mouseleave="handleMagneticLeave"
            >
              <span>{{ auth.isAuthenticated ? 'Mở bảng điều khiển' : 'Đăng nhập ngay' }}</span>
              <i class="fa-solid fa-arrow-right text-xs"></i>
            </RouterLink>
          </div>
        </div>
      </section>
    </main>

    <!-- FOOTER: Crisp Multi-Column Editorial Sitemap -->
    <footer class="bg-white border-t border-stone-200/80 pt-14 pb-8 px-6">
      <div class="max-w-[1240px] mx-auto space-y-10">
        <div class="grid gap-10 md:grid-cols-12 text-xs">
          <div class="md:col-span-4 space-y-4">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-xl bg-[#0A0A0A] text-white flex items-center justify-center text-sm">
                <i class="fa-solid fa-wave-square"></i>
              </span>
              <span class="text-base font-bold text-[#0A0A0A]">Kallo</span>
            </div>
            <p class="text-stone-500 leading-relaxed max-w-xs">
              Nền tảng Tổng đài ảo WebRTC &amp; CRM tích hợp AI Voice Insights dành cho doanh nghiệp hiện đại.
            </p>
            <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F5F5F4] text-stone-600 font-medium">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>All systems operational</span>
            </div>
          </div>

          <div class="md:col-span-2 space-y-2.5">
            <div class="font-semibold text-[#0A0A0A]">Sản phẩm</div>
            <ul class="space-y-2 text-stone-500">
              <li><a href="#platform" class="hover:text-[#0A0A0A] transition">Kallo Voice &amp; AI</a></li>
              <li><a href="#platform" class="hover:text-[#0A0A0A] transition">Workspace CRM</a></li>
              <li><a href="#bento" class="hover:text-[#0A0A0A] transition">IVR &amp; Hàng đợi</a></li>
              <li><a href="#bento" class="hover:text-[#0A0A0A] transition">Webphone SDK</a></li>
            </ul>
          </div>

          <div class="md:col-span-3 space-y-2.5">
            <div class="font-semibold text-[#0A0A0A]">Giải pháp</div>
            <ul class="space-y-2 text-stone-500">
              <li><a href="#cases" class="hover:text-[#0A0A0A] transition">Thương mại điện tử</a></li>
              <li><a href="#cases" class="hover:text-[#0A0A0A] transition">Y tế &amp; Nha khoa</a></li>
              <li><a href="#cases" class="hover:text-[#0A0A0A] transition">Bất động sản &amp; Tài chính</a></li>
              <li><a href="#pricing" class="hover:text-[#0A0A0A] transition">Triển khai On-Premise</a></li>
            </ul>
          </div>

          <div class="md:col-span-3 space-y-2.5">
            <div class="font-semibold text-[#0A0A0A]">Hệ thống</div>
            <ul class="space-y-2 text-stone-500">
              <li><RouterLink to="/login" class="hover:text-[#0A0A0A] transition">Đăng nhập</RouterLink></li>
              <li><RouterLink to="/app/workspace" class="hover:text-[#0A0A0A] transition">Bàn làm việc Agent</RouterLink></li>
              <li><RouterLink to="/app/calls" class="hover:text-[#0A0A0A] transition">Lịch sử &amp; Ghi âm AI</RouterLink></li>
              <li><RouterLink to="/app/settings" class="hover:text-[#0A0A0A] transition">Cài đặt tổng đài</RouterLink></li>
            </ul>
          </div>
        </div>

        <div class="pt-6 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-4 text-[11px] text-stone-400">
          <div>© 2026 Kallo Contact Center. All rights reserved.</div>
          <div class="font-mono">Asterisk 20 · Coturn · Go Realtime Core · PostgreSQL · Vue 3 · Groq AI</div>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { registerVoiceWidget } from '../../../sdk/src/widget';
import {
  handleMagneticLeave,
  handleMagneticMove,
  handleSpotlightMove,
  useScrollProgress,
  useTilt3D,
} from '../composables/useLandingEffects';

const auth = useAuthStore();
const { progress, scrolled } = useScrollProgress();
const { tiltStyle, glareStyle, onTiltMove, onTiltLeave } = useTilt3D(4);

const demoScenarios = [
  {
    id: 'sales',
    label: 'Tư vấn Bán hàng',
    icon: 'fa-solid fa-briefcase',
    queue: 'Queue Kinh doanh · Ext 101',
    latency: '142ms WebRTC',
    caller: 'Khách gọi vào',
    phone: '0909 123 456',
    customer: 'Nguyễn Minh Quân · Công ty CP TechViet',
    tag: 'Khách VIP',
    score: '9.4 / 10',
    sentiment: 'Tích cực',
    lines: [
      { speaker: 'Khách hàng', time: '00:03', text: 'Chào em, bên anh cần triển khai tổng đài 20 máy nhánh có ghi âm và AI tóm tắt cuộc gọi.' },
      { speaker: 'Agent (Ext 101)', time: '00:10', text: 'Dạ Kallo hỗ trợ cấp phát máy nhánh ngay trên web và tự động phân tích AI từng cuộc gọi ạ.' },
    ],
  },
  {
    id: 'health',
    label: 'Chăm sóc Y tế',
    icon: 'fa-solid fa-stethoscope',
    queue: 'Queue Đặt lịch · Ext 102',
    latency: '138ms WebRTC',
    caller: 'Khách gọi vào',
    phone: '0918 456 789',
    customer: 'Trần Thu Hà · Hệ thống Nha khoa An Tâm',
    tag: 'Thân thiết',
    score: '9.6 / 10',
    sentiment: 'Hài lòng',
    lines: [
      { speaker: 'Khách hàng', time: '00:02', text: 'Cho chị đổi lịch tái khám sang 15h chiều thứ Năm tuần này được không em?' },
      { speaker: 'Agent (Ext 102)', time: '00:09', text: 'Dạ em đã thấy hồ sơ của chị trên Screen Pop và cập nhật lịch hẹn 15h thứ Năm rồi ạ.' },
    ],
  },
  {
    id: 'support',
    label: 'Hỗ trợ Kỹ thuật',
    icon: 'fa-solid fa-screwdriver-wrench',
    queue: 'Queue Kỹ thuật · IVR Phím 2',
    latency: '151ms WebRTC',
    caller: 'Khách gọi vào',
    phone: '0987 222 333',
    customer: 'Phạm Quốc Bảo · Logistics Minh Phát',
    tag: 'Doanh nghiệp',
    score: '9.2 / 10',
    sentiment: 'Ổn định',
    lines: [
      { speaker: 'Khách hàng', time: '00:04', text: 'Bên mình muốn nhúng nút gọi nhanh từ CRM nội bộ vào tổng đài Kallo.' },
      { speaker: 'Agent (Ext 104)', time: '00:12', text: 'Anh chỉ cần nhúng 1 thẻ script voice-sdk.iife.js là có ngay Webphone Shadow DOM ạ.' },
    ],
  },
];

const activeScenario = ref(0);
const currentScenario = computed(() => demoScenarios[activeScenario.value]);
const playingDemo = ref(false);
const demoStep = ref(0);
let demoInterval: ReturnType<typeof setInterval> | null = null;

function stopDemo() {
  playingDemo.value = false;
  if (demoInterval) {
    clearInterval(demoInterval);
    demoInterval = null;
  }
}

function togglePlayDemo() {
  if (playingDemo.value) {
    stopDemo();
    return;
  }
  playingDemo.value = true;
  demoStep.value = 0;
  demoInterval = setInterval(() => {
    demoStep.value = (demoStep.value + 1) % currentScenario.value.lines.length;
  }, 2600);
}

function selectScenario(idx: number) {
  activeScenario.value = idx;
  demoStep.value = 0;
}

const stackLogos = [
  { icon: 'fa-solid fa-phone-volume', name: 'Asterisk 20 PJSIP' },
  { icon: 'fa-solid fa-shield-halved', name: 'WebRTC DTLS-SRTP' },
  { icon: 'fa-solid fa-tower-broadcast', name: 'Coturn TURN Relay' },
  { icon: 'fa-solid fa-bolt', name: 'Go Realtime Hub' },
  { icon: 'fa-solid fa-brain', name: 'Groq Whisper AI' },
  { icon: 'fa-solid fa-database', name: 'PostgreSQL & Redis' },
  { icon: 'fa-solid fa-code', name: 'Shadow DOM SDK' },
];

const chapters = [
  {
    id: 'ivr',
    icon: 'fa-solid fa-sitemap',
    tag: 'IVR & QUEUE',
    title: 'Tiếp nhận & Định tuyến thông minh',
    desc: 'Khách hàng gọi vào hotline 1900, nghe lời chào doanh nghiệp và bấm phím rẽ thẳng vào hàng đợi phù hợp.',
  },
  {
    id: 'crm',
    icon: 'fa-solid fa-address-card',
    tag: 'SCREEN POP',
    title: 'Bật hồ sơ CRM 360° ngay khi đổ chuông',
    desc: 'Bàn làm việc tự động nhận diện số gọi đến, hiển thị lịch sử chăm sóc và cho phép ghi chú ngay trong cuộc gọi.',
  },
  {
    id: 'record',
    icon: 'fa-solid fa-microphone-lines',
    tag: 'DUAL-CHANNEL',
    title: 'Ghi âm tách 2 kênh & Lưu CDR chuẩn xác',
    desc: 'MixMonitor ghi đồng thời bản gộp và 2 kênh tách riêng Agent/Khách, lưu CDR chống trùng theo linked_id.',
  },
  {
    id: 'ai',
    icon: 'fa-solid fa-brain',
    tag: 'AI INSIGHTS',
    title: 'Gỡ băng tiếng Việt & Chấm điểm QA tự động',
    desc: 'Pipeline AI tạo transcript theo mốc giây, tóm tắt nội dung, phân tích cảm xúc và đánh giá chất lượng nhân viên.',
  },
];

const activeChapter = ref(0);
const chapterEls: HTMLElement[] = [];
function setChapterRef(el: unknown, idx: number) {
  if (el instanceof HTMLElement) chapterEls[idx] = el;
}

// --- Webphone SDK nhúng thật trên landing ---
registerVoiceWidget();

const sdkServer =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SIP_WS_URL || 'ws://localhost:8088/ws';
const sdkWidgetEl = ref<HTMLElement | null>(null);
const sdkRegistered = ref(false);
const sdkEvents = ref<{ at: string; name: string; detail: string }[]>([]);
const sdkCodeTab = ref<'html' | 'js' | 'events'>('html');
const sdkCopied = ref(false);

const sdkCodeTabs: { id: 'html' | 'js' | 'events'; label: string }[] = [
  { id: 'html', label: 'HTML' },
  { id: 'js', label: 'JavaScript API' },
  { id: 'events', label: 'Sự kiện' },
];

const sdkCodeMap: Record<'html' | 'js' | 'events', string> = {
  html: `<!-- 1. Nhúng SDK -->
<script src="https://cdn.kallo.vn/voice-sdk.iife.js"><\/script>

<!-- 2. Đặt widget vào trang -->
<voice-widget
  server="wss://pbx.doanhnghiep.vn/ws"
  extension="101"
  password="••••••">
</voice-widget>`,
  js: `const { VoiceSDK } = window.KalloVoiceSDK;

const phone = new VoiceSDK({
  server: 'wss://pbx.doanhnghiep.vn/ws',
  extension: '101',
  password: '••••••',
});

await phone.register();
await phone.call('102');   // gọi đi
phone.mute();              // tắt mic
await phone.blindTransfer('103');`,
  events: `const w = document.querySelector('voice-widget');

w.addEventListener('incomingCall', (e) => {
  const call = e.detail[0];
  // Screen Pop: mở hồ sơ khách theo số gọi đến
  openCustomer(call.remoteNumber);
});

w.addEventListener('callEnded', (e) => {
  saveNote(e.detail[0].id);
});`,
};

const currentSdkCode = computed(() => sdkCodeMap[sdkCodeTab.value]);

const sdkSteps = [
  { icon: 'fa-solid fa-code', title: 'Một file IIFE duy nhất', desc: 'Không cần build, không phụ thuộc framework của website.' },
  { icon: 'fa-solid fa-layer-group', title: 'Shadow DOM cách ly', desc: 'Giao diện widget không bị CSS trang chủ làm vỡ.' },
  { icon: 'fa-solid fa-bolt', title: 'Sự kiện công khai', desc: 'Bắt incomingCall, callStarted, callEnded để làm Screen Pop.' },
];

const sdkDemoRows = [
  { name: 'Trần Thu Hà · Nha khoa An Tâm', phone: '102' },
  { name: 'Echo kiểm tra micro / loa', phone: '600' },
  { name: 'Tổng đài IVR · Phím 1 Sales', phone: '1900' },
];

async function copySdkCode() {
  await navigator.clipboard?.writeText(currentSdkCode.value).catch(() => undefined);
  sdkCopied.value = true;
  setTimeout(() => (sdkCopied.value = false), 1800);
}

function logSdkEvent(name: string, payload: unknown) {
  const at = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  let detail = '';
  try {
    detail = JSON.stringify(payload);
  } catch {
    detail = String(payload);
  }
  if (detail.length > 70) detail = detail.slice(0, 70) + '…';
  sdkEvents.value = [...sdkEvents.value, { at, name, detail }].slice(-8);
}

type WidgetSdk = { call: (n: string) => Promise<void> } | undefined;

function getWidgetSdk(): WidgetSdk {
  const el = sdkWidgetEl.value as unknown as {
    sdk?: WidgetSdk;
    _instance?: { exposed?: { sdk?: WidgetSdk } };
  } | null;
  return el?.sdk || el?._instance?.exposed?.sdk;
}

async function sdkQuickCall(num: string) {
  if (!sdkRegistered.value) {
    logSdkEvent('error', 'Hãy kết nối máy nhánh trên widget trước khi gọi');
    return;
  }
  try {
    await getWidgetSdk()?.call(num);
  } catch (e) {
    logSdkEvent('error', e instanceof Error ? e.message : String(e));
  }
}

const sdkEventNames = ['registered', 'unregistered', 'incomingCall', 'callStarted', 'callEnded', 'error'];
const sdkListeners: [string, EventListener][] = [];

function attachSdkListeners() {
  const el = sdkWidgetEl.value;
  if (!el) return;
  for (const name of sdkEventNames) {
    const fn: EventListener = (e) => {
      const detail = (e as CustomEvent).detail;
      const payload = Array.isArray(detail) ? detail[0] : detail;
      if (name === 'registered') sdkRegistered.value = true;
      if (name === 'unregistered') sdkRegistered.value = false;
      logSdkEvent(name, payload);
    };
    el.addEventListener(name, fn);
    sdkListeners.push([name, fn]);
  }
}

function detachSdkListeners() {
  const el = sdkWidgetEl.value;
  for (const [name, fn] of sdkListeners) el?.removeEventListener(name, fn);
  sdkListeners.length = 0;
}

const useCases = [
  {
    icon: 'fa-solid fa-bag-shopping',
    title: 'Thương mại điện tử',
    desc: 'Xác nhận đơn hàng nhanh bằng Click-to-call, lưu lịch sử giao nhận và đánh giá chất lượng telesale tự động.',
    metric: '-73%',
    metricLabel: 'Giảm tỉ lệ cuộc gọi nhỡ giờ cao điểm',
  },
  {
    icon: 'fa-solid fa-heart-pulse',
    title: 'Y tế & Nha khoa',
    desc: 'Screen Pop hiện ngay hồ sơ bệnh nhân, lịch tái khám và ghi chú bác sĩ ngay khi khách gọi tới phòng khám.',
    metric: '2.4x',
    metricLabel: 'Tốc độ tra cứu và đặt lịch hẹn',
  },
  {
    icon: 'fa-solid fa-building-columns',
    title: 'Bất động sản & Tài chính',
    desc: 'Ghi âm 100% cuộc tư vấn giá trị cao, AI tự động tóm tắt nhu cầu và lưu trữ tập trung bảo mật.',
    metric: '100%',
    metricLabel: 'Cuộc gọi được kiểm soát chất lượng QA',
  },
  {
    icon: 'fa-solid fa-truck-fast',
    title: 'Logistics & CSKH 24/7',
    desc: 'Phân phối cuộc gọi qua IVR đa nhánh, giám sát thời gian thực trạng thái trực của toàn bộ tổng đài viên.',
    metric: '<150ms',
    metricLabel: 'Chất lượng thoại ổn định trên Wi-Fi & 4G',
  },
];

const billing = ref<'month' | 'year'>('year');
const plans = [
  {
    name: 'Call Center',
    monthPrice: '199.000đ',
    yearPrice: '159.000đ',
    unit: 'mỗi người dùng / tháng',
    desc: 'Dành cho đội ngũ cần tổng đài WebRTC, IVR, ghi âm và CRM chăm sóc khách hàng tập trung.',
    features: [
      'Webphone tích hợp sẵn trên trình duyệt',
      'Bàn làm việc Agent 3 cột & Screen Pop',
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
    unit: 'mỗi người dùng / tháng',
    desc: 'Trọn bộ tổng đài ảo kết hợp AI Voice Insights tự động bóc băng, tóm tắt và chấm điểm Agent.',
    features: [
      'Toàn bộ tính năng gói Call Center',
      'AI Transcript tiếng Việt đồng bộ audio',
      'AI Tóm tắt, phân tích cảm xúc & chấm điểm',
      'Giám sát Realtime & Đồng bộ QueuePause',
      'Webphone SDK nhúng vào CRM riêng',
    ],
    cta: 'Trải nghiệm Call Center AI',
    featured: true,
  },
  {
    name: 'Enterprise On-Premise',
    monthPrice: 'Liên hệ',
    yearPrice: 'Triển khai riêng',
    unit: 'hạ tầng độc lập theo doanh nghiệp',
    desc: 'Toàn quyền làm chủ dữ liệu ghi âm, đấu nối đầu số 1900 / 024 / 028 và tùy chỉnh sâu theo nghiệp vụ.',
    features: [
      'Triển khai Docker / Kubernetes độc lập',
      'Đấu nối SIP Trunk Viettel, VNPT, FPT',
      'Phân quyền đa chi nhánh (Multi-tenant)',
      'Tùy biến tiêu chí chấm điểm AI riêng',
    ],
    cta: 'Đăng nhập xem hệ thống',
    featured: false,
  },
];

let revealObserver: IntersectionObserver | null = null;
let chapterObserver: IntersectionObserver | null = null;

onMounted(() => {
  attachSdkListeners();
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver?.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 }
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
  detachSdkListeners();
  stopDemo();
  revealObserver?.disconnect();
  chapterObserver?.disconnect();
});
</script>

<style scoped>
/* Subtle Architectural Editorial Grid */
.editorial-grid {
  background-image:
    linear-gradient(to right, rgba(10, 10, 10, 0.035) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(10, 10, 10, 0.035) 1px, transparent 1px);
  background-size: 64px 64px;
  mask-image: radial-gradient(ellipse 75% 65% at 50% 28%, #000 35%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 75% 65% at 50% 28%, #000 35%, transparent 100%);
}

/* Ethereal Studio Pastel Orbs (ElevenLabs Atmospheric Voltage) */
.studio-orb {
  position: absolute;
  border-radius: 999px;
  filter: blur(80px);
  opacity: 0.42;
  animation: orb-drift 14s ease-in-out infinite alternate;
}
.orb-warm {
  width: 360px;
  height: 360px;
  top: -80px;
  left: 12%;
  background: radial-gradient(circle, #fed7aa 0%, rgba(254, 215, 170, 0) 70%);
}
.orb-cool {
  width: 400px;
  height: 400px;
  top: 40px;
  right: 10%;
  background: radial-gradient(circle, #bae6fd 0%, rgba(186, 230, 253, 0) 70%);
  animation-delay: -5s;
}
.orb-footer {
  width: 480px;
  height: 260px;
  bottom: -100px;
  left: 50%;
  transform: translateX(-50%);
  background: radial-gradient(circle, #fde68a 0%, #bae6fd 45%, transparent 72%);
  opacity: 0.35;
}
.dark-studio-glow {
  position: absolute;
  top: -120px;
  right: -80px;
  width: 320px;
  height: 320px;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.12), transparent 70%);
  filter: blur(40px);
}
@keyframes orb-drift {
  0% { transform: translate3d(0, 0, 0) scale(1); }
  100% { transform: translate3d(24px, 18px, 0) scale(1.06); }
}

/* Interactive Acoustic Voice Orb */
.voice-orb-btn {
  background: transparent;
  border: none;
}
.orb-core {
  position: relative;
  z-index: 2;
  width: 96px;
  height: 96px;
  border-radius: 999px;
  background: radial-gradient(circle at 30% 30%, #292524, #0a0a0a);
  box-shadow: 0 14px 36px rgba(10, 10, 10, 0.25);
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}
.voice-orb-btn:hover .orb-core {
  transform: scale(1.06);
}
.orb-ring {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  border: 1px solid rgba(10, 10, 10, 0.12);
  transition: transform 0.4s ease, opacity 0.4s ease;
}
.ring-1 {
  inset: 12px;
  background: radial-gradient(circle, rgba(253, 186, 116, 0.22), rgba(125, 211, 252, 0.18), transparent 70%);
}
.ring-2 {
  inset: 0;
}
.voice-orb-btn.is-playing .ring-1 {
  animation: orb-pulse 1.8s ease-out infinite;
}
.voice-orb-btn.is-playing .ring-2 {
  animation: orb-pulse 1.8s ease-out infinite 0.5s;
}
@keyframes orb-pulse {
  0% { transform: scale(0.92); opacity: 0.9; }
  100% { transform: scale(1.22); opacity: 0; }
}

/* Live Waveform Bars */
.wave-active {
  animation: wave-bar 0.95s ease-in-out infinite alternate;
}
@keyframes wave-bar {
  0% { height: 5px; opacity: 0.35; }
  100% { height: 26px; opacity: 0.95; }
}

/* Staggered Masked Text Reveal */
.stagger-word {
  opacity: 0;
  transform: translateY(105%);
  animation: word-up 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.stagger-fade {
  opacity: 0;
  transform: translateY(14px);
  animation: fade-up 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.delay-1 { animation-delay: 50ms; }
.delay-2 { animation-delay: 160ms; }
.delay-3 { animation-delay: 280ms; }
.delay-4 { animation-delay: 380ms; }
@keyframes word-up {
  to { opacity: 1; transform: translateY(0); }
}
@keyframes fade-up {
  to { opacity: 1; transform: translateY(0); }
}

/* Magnetic & Subtle Sheen on Dark CTA */
.magnetic-btn {
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s, border-color 0.2s;
  will-change: transform;
}
.shimmer-dark {
  position: relative;
  overflow: hidden;
}
.shimmer-dark::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-120%);
  background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.22) 50%, transparent 70%);
  animation: sheen-sweep 4.2s ease-in-out infinite;
}
@keyframes sheen-sweep {
  0%, 62% { transform: translateX(-120%); }
  100% { transform: translateX(120%); }
}

/* Infinite Marquee */
.marquee-mask {
  mask-image: linear-gradient(to right, transparent, #000 10%, #000 90%, transparent);
  -webkit-mask-image: linear-gradient(to right, transparent, #000 10%, #000 90%, transparent);
}
.marquee-track {
  animation: marquee-run 32s linear infinite;
}
.marquee-track:hover {
  animation-play-state: paused;
}
@keyframes marquee-run {
  0% { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}

/* Subtle Monochrome Spotlight */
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
  background: radial-gradient(300px circle at var(--mx) var(--my), rgba(10, 10, 10, 0.045), transparent 70%);
  opacity: 0;
  transition: opacity 0.25s ease;
}
.spotlight-card:hover::before {
  opacity: 1;
}

/* Scroll Reveal */
.scroll-reveal {
  opacity: 0;
  transform: translateY(20px);
  transition: opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1), transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}
.scroll-reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}
</style>
