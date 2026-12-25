<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { playerPage } from '../../features/promo/playerPage'

const props = defineProps({
  source: { type: String, default: '/promo/vsqr.mp4' },
  cover: { type: String, default: '/promo/poster.jpg' },
})
const fileInput = ref(null)
const movie = ref(null)
const busy = ref(false)
const error = ref('')
const result = ref('')
const portable = ref('')
let disposed = false

function clearTrack() {
  if (result.value) URL.revokeObjectURL(result.value)
  if (portable.value) URL.revokeObjectURL(portable.value)
  portable.value = ''
  result.value = ''
  error.value = ''
}

async function mix(event) {
  const file = event.target.files?.[0]
  if (!file || busy.value) return
  event.target.value = ''
  movie.value.pause()
  busy.value = true
  error.value = ''
  try {
    const [{makeClip}, response] = await Promise.all([
      import('../../features/promo/mix'),
      fetch(props.source),
    ])
    if (!response.ok) throw new Error('Видеофайл пока недоступен.')
    const blob = await makeClip(await response.blob(), file)
    if (disposed) return
    clearTrack()
    result.value = URL.createObjectURL(blob)
    try {
      const poster = await fetch(props.cover)
      if (!poster.ok) throw new Error()
      const page = await playerPage(blob, await poster.blob())
      if (!disposed) portable.value = URL.createObjectURL(page)
    } catch {
      error.value = 'Не удалось собрать страницу. MP4 со звуком можно скачать отдельно.'
    }
  } catch (e) {
    error.value = e instanceof Error && /[а-яё]/i.test(e.message)
      ? e.message : 'Не удалось добавить звук. Попробуйте MP3 или WAV в последней версии Chrome.'
  } finally { busy.value = false }
}

onBeforeUnmount(() => {
  disposed = true
  clearTrack()
})
</script>
<template>
  <main class="promo-film">
    <video ref="movie" playsinline controls preload="metadata" :poster="cover" :src="result || source"
           aria-label="Сборка восьми 3D-моделей VSQR"></video>
    <div class="promo-copy">
      <h1>VSQR в движении</h1>
      <p>Восемь моделей от первой детали до последнего штриха.</p>
      <div class="promo-actions">
        <a v-if="portable" :href="portable" download="VSQR-Player.html" class="promo-action primary">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 12l4 2.5-4 2.5z"/>
          </svg>
          Скачать страницу со звуком
        </a>
        <a :href="result || source" download="VSQR.mp4" class="promo-action">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>
          </svg>
          {{ result ? 'Скачать MP4 со звуком' : 'Скачать MP4 без звука' }}
        </a>
        <input ref="fileInput" type="file" accept="audio/*,.mp3,.wav" hidden @change="mix">
        <button type="button" class="promo-action" :class="{ primary: !result }" :disabled="busy" @click="fileInput.click()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/>
          </svg>
          {{ busy ? 'Синхронизация…' : result ? 'Заменить музыку' : 'Добавить музыку' }}
        </button>
      </div>
      <p class="promo-info" role="status">
        {{ busy ? 'Подстраиваем движения под ритм записи.' : portable ? 'Готово. Откройте скачанную HTML-страницу в браузере. Музыка уже встроена в ролик.' : 'Выберите трек от 32 секунд. Видео подстроится под ритм. Страницу и MP4 можно сохранить на устройстве.' }}
      </p>
      <p v-if="error" role="alert">{{ error }}</p>
      <button v-if="result && !busy" class="promo-clear" type="button" @click="clearTrack">Убрать музыку</button>
    </div>
  </main>
</template>
<style scoped>
.promo-film {
  width: min(94%, 930px);
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
  margin: clamp(8px, 3vh, 36px) auto;
  align-items: center;
  gap: clamp(24px, 6vw, 78px);
  color: var(--ink);
  font-family: var(--type);
}
.promo-film video {
  display:block;
  width:100%;
  aspect-ratio:4/5;
  background:#251757;
  border-radius:var(--radius);
  box-shadow:0 20px 50px -18px #24106666;
}
.promo-copy h1 {
  margin:0 0 12px;
  font:800 clamp(30px, 3.8vw, 50px)/1.08 var(--headline);
  letter-spacing:-.04em;
  color:inherit;
}
.promo-copy p { margin:0; line-height:1.55; color:var(--muted); font-size:17px }
.promo-actions { display:grid; gap:10px; margin:24px 0 14px; }
.promo-action {
  display:flex;
  align-items:center;
  justify-content:center;
  gap:9px;
  text-align:center;
  min-height:48px;
  font:700 16px var(--type);
  padding:10px 12px;
  border:1px solid var(--line);
  background:var(--paper);
  color:var(--accent);
  border-radius:var(--edge);
  cursor:pointer;
  text-decoration:none;
}
.promo-action.primary { order:-1; background:var(--accent); color:var(--on-accent); }
.promo-action:disabled { opacity:.64; cursor:progress }
.promo-action:hover { filter:brightness(.95) }
.promo-copy .promo-info { font-size:14px }
.promo-copy [role=alert] { margin-top:10px; font-size:15px; color:var(--ink) }
.promo-clear { cursor:pointer; padding:10px 0; color:var(--accent); background:none; border:none; font:inherit }
@media (max-width: 700px) {
  .promo-film { width:min(91%, 410px); grid-template-columns:1fr; gap:21px; margin:5px auto 20px; }
  .promo-film video { width:min(100%, 45svh); justify-self:center }
  .promo-copy { text-align:center }
  .promo-copy h1 { font-size:28px; margin-bottom:5px }
  .promo-copy p { font-size:15px }
  .promo-actions {margin:14px 0 10px}
}
</style>
