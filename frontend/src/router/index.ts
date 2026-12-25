import {createRouter, createWebHistory, RouteRecordRaw} from 'vue-router';
import PageNotFound from '@/components/page/PageNotFound.vue';
import { useAuthStore } from '../store/auth';


const routes: RouteRecordRaw[] = [

    {
      path: '/',
      name: 'Main',
      component: () => import('../components/page/Main.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/promo',
      name: 'Promo',
      component: () => import('../components/page/Promo.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/examples',
      name: 'Example',
      component: () => import('../components/page/Example.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/generator/qr',
      name: 'GeneratorQR',
      component: () => import('../views/GeneratorQR.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/generator/barcode',
      name: 'GeneratorBarcode',
      component: () => import('../views/GeneratorBarcode.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/generator/whistle',
      redirect: { name: 'KeychainCalculator' },
    },
    {
      path: '/generator/grz',
      name: 'GeneratorGRZ',
      component: () => import('../views/GeneratorGRZ.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/generator/braille',
      name: 'GeneratorBraille',
      component: () => import('../views/GeneratorBraille.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/generator/stele',
      name: 'GeneratorStele',
      component: () => import('../views/GeneratorStele.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/generator/coaster',
      name: 'GeneratorCoaster',
      component: () => import('../views/GeneratorCoaster.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/generator/nametag',
      name: 'GeneratorNameTag',
      component: () => import('../views/GeneratorNameTag.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/constructor',
      name: 'Constructor',
      component: () => import('../views/Constructor.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/calculator/keychains',
      name: 'KeychainCalculator',
      component: () => import('../views/KeychainCalculator.vue'),
      meta: { requiresAuth: false },
    },
  {
    path: '/payment-methods',
    name: 'PaymentMethods',
    component: () => import('../views/PaymentMethods.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('../views/Register.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/stats',
    name: 'Statistics',
    component: () => import('../views/Statistics.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/printers',
    name: 'PrinterList',
    component: () => import('../views/PrinterList.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/printers/register',
    name: 'PrinterRegister',
    component: () => import('../views/PrinterRegister.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders',
    name: 'OrderList',
    component: () => import('../views/OrderList.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/create',
    name: 'OrderCreate',
    component: () => import('../views/OrderCreate.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/:id',
    name: 'OrderDetail',
    component: () => import('../views/OrderDetail.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/:id/edit',
    name: 'OrderEdit',
    component: () => import('../views/OrderCreate.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/printers/:id',
    name: 'PrinterDetail',
    component: () => import('../views/PrinterDetail.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/printers/:id/edit',
    name: 'PrinterEdit',
    component: () => import('../views/PrinterRegister.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('../views/Profile.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/clusters',
    name: 'ClusterList',
    component: () => import('../views/ClusterList.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/clusters/create',
    name: 'ClusterCreate',
    component: () => import('../views/ClusterCreate.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/clusters/:id',
    name: 'ClusterDetail',
    component: () => import('../views/ClusterDetail.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/clusters/:id/edit',
    name: 'ClusterEdit',
    component: () => import('../views/ClusterCreate.vue'),
    meta: { requiresAuth: true },
  },

  { path: '/:pathMatch(.*)', component: PageNotFound },

]

const router = createRouter({
    history: createWebHistory(),
    scrollBehavior(to, _from, savedPosition) {
      if (savedPosition) return savedPosition;
      if (to.path.startsWith('/generator/') && to.query.example) return { top: 0 };
      return false;
    },
    routes,
})

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore();
  authStore.init();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    next('/login');
  } else if (to.meta.requiresRole && authStore.user?.role !== to.meta.requiresRole) {
    next('/');
  } else {
    next();
  }
});

export default router;
