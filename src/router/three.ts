import { createRouter, createWebHistory } from 'vue-router'

const routerBase = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/three/`

const router = createRouter({
  history: createWebHistory(routerBase),
  routes: [
    {
      path: '/',
      name: 'ThreeHome',
      component: () => import('@/views/three/index.vue'),
      meta: { title: '模型预览' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.afterEach((to) => {
  const title = (to.meta?.title as string) || 'Three.js'
  document.title = `${title} · 3D 模型`
})

export default router
