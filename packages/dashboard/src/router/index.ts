import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import AppLayout from '../layouts/AppLayout.vue';
import LoginView from '../views/LoginView.vue';
import HomeView from '../views/HomeView.vue';
import ExtensionsView from '../views/ExtensionsView.vue';
import QueuesView from '../views/QueuesView.vue';
import CallsView from '../views/CallsView.vue';
import CallDetailView from '../views/CallDetailView.vue';
import RealtimeView from '../views/RealtimeView.vue';
import StatsView from '../views/StatsView.vue';
import IvrView from '../views/IvrView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: LoginView, meta: { public: true } },
    {
      path: '/',
      component: AppLayout,
      children: [
        { path: '', name: 'home', component: HomeView },
        { path: 'realtime', name: 'realtime', component: RealtimeView },
        { path: 'extensions', name: 'extensions', component: ExtensionsView },
        { path: 'queues', name: 'queues', component: QueuesView },
        { path: 'calls', name: 'calls', component: CallsView },
        { path: 'calls/:id', name: 'call-detail', component: CallDetailView },
        { path: 'stats', name: 'stats', component: StatsView },
        { path: 'ivr', name: 'ivr', component: IvrView },
      ],
    },
  ],
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (!to.meta.public && !auth.isAuthenticated) {
    return { name: 'login' };
  }
  if (to.name === 'login' && auth.isAuthenticated) {
    return { name: 'home' };
  }
  return true;
});

export default router;
