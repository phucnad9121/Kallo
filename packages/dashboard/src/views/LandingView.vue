<template>
  <div class="min-h-screen bg-white text-slate-900 flex flex-col">
    <!-- Sticky Navbar -->
    <header class="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
      <div class="max-w-[1240px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <RouterLink to="/" class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center text-lg shadow-sm">
            <i class="fa-solid fa-headset"></i>
          </div>
          <div class="leading-tight">
            <div class="text-base font-extrabold tracking-tight text-slate-900">Kallo</div>
            <div class="text-[11px] text-slate-500">AI Cloud Contact Center</div>
          </div>
        </RouterLink>

        <nav class="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <a href="#features" class="hover:text-[#16A34A] transition">Tính năng</a>
          <a href="#workflow" class="hover:text-[#16A34A] transition">Quy trình vận hành</a>
          <a href="#pricing" class="hover:text-[#16A34A] transition">Gói mở rộng</a>
        </nav>

        <div class="flex items-center gap-2.5">
          <RouterLink v-if="auth.isAuthenticated" to="/app">
            <BaseButton icon="fa-solid fa-arrow-right">Vào bảng điều khiển</BaseButton>
          </RouterLink>
          <template v-else>
            <RouterLink to="/login">
              <BaseButton variant="secondary" size="sm">Đăng nhập</BaseButton>
            </RouterLink>
            <RouterLink to="/login">
              <BaseButton size="sm" icon="fa-solid fa-rocket">Bắt đầu ngay</BaseButton>
            </RouterLink>
          </template>
        </div>
      </div>
    </header>

    <!-- Hero Section -->
    <section class="relative overflow-hidden bg-gradient-to-b from-[#F0FDF4]/80 via-white to-white pt-16 pb-20 px-6">
      <div class="max-w-[1240px] mx-auto grid gap-12 lg:grid-cols-12 items-center">
        <div class="lg:col-span-6 space-y-6">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-green-50 border border-green-200 text-[#15803D] text-xs font-semibold">
            <i class="fa-solid fa-sparkles"></i>
            <span>Nền tảng Tổng đài ảo WebRTC tích hợp AI</span>
          </div>

          <h1 class="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
            Vận hành tổng đài chuyên nghiệp,
            <span class="text-[#16A34A]">nghe gọi & phân tích AI</span>
            trên một nền tảng duy nhất.
          </h1>

          <p class="text-base text-slate-600 leading-relaxed max-w-xl">
            Kallo hợp nhất Webphone trình duyệt, quản trị hồ sơ khách hàng, điều phối IVR/Hàng đợi, giám sát thời gian thực và AI tự động chuyển giọng nói thành văn bản, tóm tắt & chấm điểm chất lượng Agent.
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <RouterLink :to="auth.isAuthenticated ? '/app' : '/login'">
              <BaseButton icon="fa-solid fa-arrow-right-to-bracket">
                {{ auth.isAuthenticated ? 'Mở hệ thống Kallo' : 'Đăng nhập hệ thống' }}
              </BaseButton>
            </RouterLink>
            <a href="#features">
              <BaseButton variant="secondary" icon="fa-solid fa-layer-group">
                Khám phá tính năng
              </BaseButton>
            </a>
          </div>

          <div class="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-lg">
            <div>
              <div class="text-2xl font-extrabold text-slate-900">WebRTC</div>
              <div class="text-xs text-slate-500 mt-0.5">Nghe gọi trực tiếp trên trình duyệt</div>
            </div>
            <div>
              <div class="text-2xl font-extrabold text-[#16A34A]">2 chiều</div>
              <div class="text-xs text-slate-500 mt-0.5">Ghi âm tách kênh Agent & Khách</div>
            </div>
            <div>
              <div class="text-2xl font-extrabold text-slate-900">AI QA</div>
              <div class="text-xs text-slate-500 mt-0.5">Transcript, cảm xúc & chấm điểm</div>
            </div>
          </div>
        </div>

        <!-- Bento UI Preview Mockup -->
        <div class="lg:col-span-6">
          <div class="bg-white rounded-3xl border border-slate-200/80 shadow-[0_20px_50px_rgba(15,23,42,0.08)] p-5 space-y-4">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <div class="flex items-center gap-2.5">
                <span class="w-8 h-8 rounded-xl bg-[#16A34A] text-white flex items-center justify-center text-xs">
                  <i class="fa-solid fa-headset"></i>
                </span>
                <div>
                  <div class="text-xs font-bold text-slate-900">Bàn làm việc Agent — Kallo</div>
                  <div class="text-[11px] text-slate-400">Máy nhánh 101 · Sẵn sàng nhận cuộc gọi</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 border border-green-200 text-[#15803D] text-[11px] font-semibold">
                <i class="fa-solid fa-circle text-[7px] text-[#16A34A]"></i> Online
              </span>
            </div>

            <div class="grid gap-3 sm:grid-cols-12">
              <div class="sm:col-span-7 rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white p-4 space-y-3">
                <div class="flex items-center justify-between text-xs text-green-100">
                  <span>Cuộc gọi đang kết nối</span>
                  <span class="font-mono font-bold bg-white/15 px-2 py-0.5 rounded-full">02:18</span>
                </div>
                <div class="flex items-center gap-3">
                  <span class="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold">
                    MQ
                  </span>
                  <div>
                    <div class="text-sm font-bold">Nguyễn Minh Quân</div>
                    <div class="text-xs text-green-100">Công ty CP TechViet · Hạng VIP</div>
                  </div>
                </div>
                <div class="flex items-center gap-2 pt-1">
                  <span class="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold">
                    <i class="fa-solid fa-microphone mr-1"></i>Đang thu âm
                  </span>
                  <span class="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold">
                    <i class="fa-solid fa-layer-group mr-1"></i>Queue Sales
                  </span>
                </div>
              </div>

              <div class="sm:col-span-5 rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col justify-between">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-700">Đánh giá AI</span>
                  <i class="fa-solid fa-brain text-[#16A34A]"></i>
                </div>
                <div class="my-2">
                  <div class="text-3xl font-extrabold text-[#16A34A]">9.2<span class="text-xs text-slate-400 font-medium"> / 10</span></div>
                  <div class="text-[11px] text-slate-500 mt-0.5">Cảm xúc: Tích cực</div>
                </div>
                <div class="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div class="h-full w-[92%] bg-[#16A34A] rounded-full"></div>
                </div>
              </div>
            </div>

            <div class="rounded-2xl bg-slate-50/80 border border-slate-100 p-3.5 space-y-2 text-xs">
              <div class="flex items-center justify-between text-slate-500">
                <span class="font-semibold text-slate-700"><i class="fa-solid fa-wand-magic-sparkles text-[#16A34A] mr-1.5"></i>Tóm tắt tự động</span>
                <span class="font-mono text-[10px]">Groq Whisper + LLM</span>
              </div>
              <p class="text-slate-600 leading-relaxed">
                Khách hàng quan tâm nâng cấp gói tổng đài 20 máy nhánh kèm tính năng phân tích AI. Agent đã tư vấn rõ ràng và hẹn gửi báo giá qua Zalo trong chiều nay.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Features Grid -->
    <section id="features" class="py-20 px-6 bg-[#F8FAFC] border-y border-slate-100">
      <div class="max-w-[1240px] mx-auto space-y-12">
        <div class="text-center max-w-2xl mx-auto space-y-2">
          <span class="text-xs font-bold uppercase tracking-wider text-[#16A34A]">Tính năng cốt lõi</span>
          <h2 class="text-3xl font-extrabold text-slate-900">Đầy đủ công cụ cho một trung tâm chăm sóc khách hàng</h2>
          <p class="text-sm text-slate-500">Thiết kế theo kiến trúc module rõ ràng, dễ vận hành và sẵn sàng tích hợp đầu số SIP Trunk.</p>
        </div>

        <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <div
            v-for="f in features"
            :key="f.title"
            class="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs hover:border-green-300 transition space-y-3"
          >
            <span class="w-11 h-11 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center text-lg">
              <i :class="f.icon"></i>
            </span>
            <h3 class="text-base font-bold text-slate-900">{{ f.title }}</h3>
            <p class="text-sm text-slate-500 leading-relaxed">{{ f.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Workflow Section -->
    <section id="workflow" class="py-20 px-6 bg-white">
      <div class="max-w-[1240px] mx-auto space-y-10">
        <div class="text-center max-w-2xl mx-auto space-y-2">
          <span class="text-xs font-bold uppercase tracking-wider text-[#16A34A]">Quy trình khép kín</span>
          <h2 class="text-3xl font-extrabold text-slate-900">Từ lúc khách gọi tới đến báo cáo AI hoàn chỉnh</h2>
        </div>

        <div class="grid gap-5 md:grid-cols-4">
          <div
            v-for="(s, idx) in steps"
            :key="s.title"
            class="rounded-3xl bg-[#F8FAFC] border border-slate-200/70 p-6 space-y-3"
          >
            <div class="flex items-center justify-between">
              <span class="w-8 h-8 rounded-full bg-[#16A34A] text-white text-xs font-extrabold flex items-center justify-center">
                0{{ idx + 1 }}
              </span>
              <i :class="s.icon" class="text-[#16A34A]"></i>
            </div>
            <h3 class="text-sm font-bold text-slate-900">{{ s.title }}</h3>
            <p class="text-xs text-slate-500 leading-relaxed">{{ s.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Pricing / Expansion Plans -->
    <section id="pricing" class="py-20 px-6 bg-[#F8FAFC] border-t border-slate-100">
      <div class="max-w-[1240px] mx-auto space-y-12">
        <div class="text-center max-w-2xl mx-auto space-y-2">
          <span class="text-xs font-bold uppercase tracking-wider text-[#16A34A]">Sẵn sàng mở rộng</span>
          <h2 class="text-3xl font-extrabold text-slate-900">Linh hoạt theo quy mô doanh nghiệp</h2>
          <p class="text-sm text-slate-500">Hỗ trợ đa tenant, kết nối đầu số 1900 / 024 / 028 và nhúng Webphone SDK vào CRM riêng.</p>
        </div>

        <div class="grid gap-6 lg:grid-cols-3 items-stretch">
          <div
            v-for="p in plans"
            :key="p.name"
            class="rounded-3xl p-7 flex flex-col justify-between gap-6 border transition"
            :class="
              p.featured
                ? 'bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white border-[#16A34A] shadow-lg'
                : 'bg-white border-slate-200/80 text-slate-900 shadow-xs'
            "
          >
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold">{{ p.name }}</span>
                <span
                  v-if="p.featured"
                  class="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold"
                >
                  Phổ biến
                </span>
              </div>
              <div class="text-3xl font-extrabold">{{ p.price }}</div>
              <p class="text-xs leading-relaxed" :class="p.featured ? 'text-green-100' : 'text-slate-500'">
                {{ p.desc }}
              </p>
              <ul class="space-y-2.5 pt-2 text-xs">
                <li v-for="item in p.items" :key="item" class="flex items-center gap-2">
                  <i class="fa-solid fa-circle-check" :class="p.featured ? 'text-green-200' : 'text-[#16A34A]'"></i>
                  <span>{{ item }}</span>
                </li>
              </ul>
            </div>

            <RouterLink to="/login">
              <button
                type="button"
                class="w-full py-2.5 px-5 rounded-full text-sm font-bold transition"
                :class="
                  p.featured
                    ? 'bg-white text-[#15803D] hover:bg-green-50'
                    : 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                "
              >
                {{ p.cta }}
              </button>
            </RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="bg-white border-t border-slate-100 py-8 px-6">
      <div class="max-w-[1240px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <div class="flex items-center gap-2.5 font-semibold text-slate-800">
          <span class="w-7 h-7 rounded-xl bg-[#16A34A] text-white flex items-center justify-center text-xs">
            <i class="fa-solid fa-headset"></i>
          </span>
          <span>Kallo AI Cloud Contact Center</span>
        </div>
        <div>Asterisk PJSIP · Go Realtime Core · Vue 3 · Groq AI</div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import BaseButton from '../components/ui/BaseButton.vue';

const auth = useAuthStore();

const features = [
  {
    icon: 'fa-solid fa-phone-volume',
    title: 'Webphone tích hợp sẵn',
    desc: 'Nghe gọi WebRTC trực tiếp trên trình duyệt không cần cài phần mềm, hỗ trợ giữ máy, tắt mic, DTMF và chuyển cuộc gọi.',
  },
  {
    icon: 'fa-solid fa-address-card',
    title: 'Bàn làm việc Agent & Screen Pop',
    desc: 'Tự động nhận diện số gọi đến và bật đúng hồ sơ khách hàng, lịch sử tương tác và ghi chú chăm sóc ngay khi đổ chuông.',
  },
  {
    icon: 'fa-solid fa-sitemap',
    title: 'IVR & Phân phối hàng đợi thông minh',
    desc: 'Thiết lập lời chào tự động, rẽ nhánh phím DTMF và phân bổ cuộc gọi đều tới agent rảnh lâu nhất.',
  },
  {
    icon: 'fa-solid fa-tower-broadcast',
    title: 'Giám sát thời gian thực',
    desc: 'Theo dõi kênh gọi đang diễn ra, trạng thái trực tuyến từng máy nhánh và đồng bộ tạm nghỉ QueuePause tức thì.',
  },
  {
    icon: 'fa-solid fa-brain',
    title: 'AI Transcript & Chấm điểm chất lượng',
    desc: 'Tự động bóc băng tiếng Việt có mốc thời gian, tóm tắt nội dung, phân tích cảm xúc và chấm điểm kỹ năng Agent.',
  },
  {
    icon: 'fa-solid fa-cubes',
    title: 'Sẵn sàng mở rộng đa chi nhánh',
    desc: 'Kiến trúc đa tenant, cấp phát máy nhánh nóng không gián đoạn, sẵn sàng đấu nối SIP Trunk và nhúng SDK vào CRM ngoài.',
  },
];

const steps = [
  {
    icon: 'fa-solid fa-phone-arrow-down-left',
    title: 'Tiếp nhận & Định tuyến',
    desc: 'Cuộc gọi vào IVR hoặc trực tiếp máy nhánh, hệ thống điều phối tới Agent phù hợp.',
  },
  {
    icon: 'fa-solid fa-headset',
    title: 'Xử lý trên Bàn làm việc',
    desc: 'Screen Pop hiện hồ sơ khách hàng tức thì, Agent trao đổi, ghi chú và chuyển máy nếu cần.',
  },
  {
    icon: 'fa-solid fa-microphone-lines',
    title: 'Lưu CDR & Ghi âm 2 chiều',
    desc: 'Cuộc gọi kết thúc tự động lưu lịch sử CDR và file ghi âm tách kênh an toàn.',
  },
  {
    icon: 'fa-solid fa-chart-line',
    title: 'Phân tích AI & Báo cáo',
    desc: 'AI tự động tạo transcript, tóm tắt, chấm điểm và cập nhật thống kê hiệu suất.',
  },
];

const plans = [
  {
    name: 'Khởi nghiệp',
    price: 'Miễn phí nội bộ',
    desc: 'Phù hợp đội nhóm nhỏ triển khai gọi nội bộ WebRTC và quản lý lịch sử cuộc gọi.',
    items: ['Tối đa 10 máy nhánh PJSIP', 'Bàn làm việc Agent & CRM cơ bản', 'Ghi âm cuộc gọi 2 chiều', 'Báo cáo thống kê theo ngày'],
    cta: 'Bắt đầu ngay',
    featured: false,
  },
  {
    name: 'Doanh nghiệp',
    price: 'Tích hợp AI đầy đủ',
    desc: 'Giải pháp toàn diện cho trung tâm CSKH & Telesales cần giám sát và đánh giá chất lượng tự động.',
    items: ['Không giới hạn máy nhánh & hàng đợi', 'AI Transcript tiếng Việt + Chấm điểm', 'Giám sát Realtime & QueuePause', 'Nhúng Webphone SDK vào CRM riêng'],
    cta: 'Đăng nhập trải nghiệm',
    featured: true,
  },
  {
    name: 'Tập đoàn / On-Premise',
    price: 'Triển khai riêng',
    desc: 'Hạ tầng độc lập kết nối đầu số SIP Trunk Viettel/VNPT/FPT và tùy chỉnh quy trình sâu.',
    items: ['Triển khai Docker / Kubernetes riêng', 'Đấu nối đầu số 1900 / 024 / 028', 'Phân quyền đa chi nhánh (Multi-tenant)', 'Hỗ trợ kỹ thuật & SLA riêng'],
    cta: 'Vào hệ thống',
    featured: false,
  },
];
</script>
