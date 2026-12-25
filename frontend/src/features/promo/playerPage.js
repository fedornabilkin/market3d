// Only the finished clip and cover go into the portable player. The original
// audio, filenames, object URLs and editor state stay out of the document.
async function dataURL(blob, type) {
  const reader = new FileReader()
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob.slice(0, blob.size, type))
  })
}

export async function playerPage(clip, cover) {
  const [video, poster] = await Promise.all([
    dataURL(clip, 'video/mp4'),
    dataURL(cover, 'image/jpeg'),
  ])
  return new Blob([
    `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>VSQR в движении</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;min-height:100vh;min-height:100svh;
  background:radial-gradient(ellipse at 18% 0,#e0d9ff,transparent 58%),
    radial-gradient(ellipse at 95% 0,#c6f5ee,transparent 54%),#f5f6fe;
  font:16px system-ui,sans-serif;color:#242541}
main{width:min(90vw,56svh,540px);margin:24px auto;text-align:center}
h1{font-size:clamp(23px,4.2svh,34px);line-height:1.12;letter-spacing:-.04em;margin:0 0 20px}
video{display:block;width:100%;aspect-ratio:4/5;border-radius:20px;background:#251757;
  box-shadow:0 20px 50px -18px #24106666}
a{display:inline-block;margin-top:22px;border-radius:12px;padding:13px 28px;
  color:white;background:#6051cc;text-decoration:none;font-weight:650}
a:hover{background:#473ab7}
@media (orientation:landscape) and (max-height:520px){
  main{width:94vw;display:grid;grid-template-columns:1fr 1fr;align-items:center;margin:8px auto}
  video{grid-area:1/1/3/2;width:min(46vw,74svh);justify-self:center}
  h1{align-self:end;margin:0}a{align-self:start;justify-self:center}
}
</style>
</head>
<body>
<main>
<h1>VSQR в движении</h1>
<video controls playsinline preload="metadata" aria-label="Сборка восьми 3D-моделей VSQR" poster="`,
    poster, `"></video>
<a download="VSQR.mp4">Скачать MP4</a>
</main>
<script id="clip" type="application/octet-stream">`, video.slice(video.indexOf(',') + 1), `</script>
<script>
(() => {
  const block = document.getElementById('clip')
  const data = block.textContent
  block.remove()
  const parts = []
  // Decode in small, base64-aligned blocks to limit temporary allocations.
  for (let i = 0; i < data.length; i += 262144) {
    const raw = atob(data.slice(i, i + 262144))
    const part = new Uint8Array(raw.length)
    for (let j = 0; j < raw.length; j++) part[j] = raw.charCodeAt(j)
    parts.push(part)
  }
  const url = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }))
  document.querySelector('video').src = url
  document.querySelector('a').href = url
})()
</script>
</body>
</html>`,
  ], { type: 'text/html;charset=utf-8' })
}
