import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useToast } from '../composables/useToast';
import { canOpen, startPage } from './access';
import AppLayout from '../layouts/AppLayout.vue';
import LandingView from '../views/LandingView.vue';
import LoginView from '../views/LoginView.vue';
import HomeView from '../views/HomeView.vue';
import WorkspaceView from '../views/WorkspaceView.vue';
import CallsView from '../views/CallsView.vue';
import InsightsView from '../views/InsightsView.vue';
import InsightDetailView from '../views/InsightDetailView.vue';
import CampaignsView from '../views/CampaignsView.vue';
import AnalyticsView from '../views/AnalyticsView.vue';
import SettingsView from '../views/SettingsView.vue';

// Tải riêng: thư viện video lớn, chỉ cần khi mở phòng gọi.
const VideoRoomView = () => import('../views/VideoRoomView.vue');
const VideoGuestView = () => import('../views/VideoGuestView.vue');

const router = createRouter({
  history: createWebHistory(),
  // Sang trang khác thì về đầu trang; chỉ đổi bộ lọc hay tab thì giữ nguyên chỗ đang xem.
  scrollBehavior: (to, from, saved) => (to.path === from.path || to.hash ? false : saved ?? { top: 0 }),
  routes: [
    { path: '/', name: 'landing', component: LandingView, meta: { public: true } },
    { path: '/login', name: 'login', component: LoginView, meta: { public: true } },
    { path: '/v', name: 'video-guest', component: VideoGuestView, meta: { public: true } },
    {
      path: '/app',
      component: AppLayout,
      children: [
        { path: '', name: 'home', component: HomeView },
        { path: 'workspace', name: 'workspace', component: WorkspaceView },
        { path: 'calls', name: 'calls', component: CallsView },
        { path: 'calls/:id', name: 'call-detail', component: InsightDetailView, props: (r) => ({ callId: r.params.id }) },
        { path: 'insights', name: 'insights', component: InsightsView },
        { path: 'insights/:id', name: 'insight-detail', component: InsightDetailView, props: (r) => ({ analysisId: r.params.id }) },
        { path: 'campaigns', name: 'campaigns', component: CampaignsView },
        { path: 'video', name: 'video', component: () => import('../views/VideoCallsView.vue') },
        { path: 'video/:id', name: 'video-room', component: VideoRoomView },
        { path: 'analytics', name: 'analytics', component: AnalyticsView },
        { path: 'settings', name: 'settings', component: SettingsView },
        // Giữ đường dẫn rút gọn chuyển hướng sạch về trang hợp nhất
        { path: 'realtime', redirect: { name: 'analytics', query: { tab: 'live' } } },
        { path: 'stats', redirect: { name: 'analytics', query: { tab: 'stats' } } },
        { path: 'extensions', redirect: { name: 'settings', query: { tab: 'extensions' } } },
        { path: 'agents', redirect: { name: 'settings', query: { tab: 'agents' } } },
        { path: 'queues', redirect: { name: 'settings', query: { tab: 'queues' } } },
        { path: 'ivr', redirect: { name: 'settings', query: { tab: 'ivr' } } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  auth.checkExpiry(); // token hết hạn trong lúc tab đang mở: xoá phiên trước khi xét quyền
  if (!to.meta.public && !auth.isAuthenticated) {
    return { name: 'login' };
  }
  if (to.name === 'login' && auth.isAuthenticated) {
    return startPage(auth.role);
  }
  if (!to.meta.public && !canOpen(auth, to.path, to.query.tab)) {
    useToast().show('Tài khoản của bạn không có quyền mở trang này', 'fa-solid fa-lock');
    return startPage(auth.role);
  }
  return true;
});

export default router;
