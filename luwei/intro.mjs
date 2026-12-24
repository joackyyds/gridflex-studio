// Original Studio v5 silent film. Playback never changes the selected recording.
const motion=matchMedia('(prefers-reduced-motion: reduce)')
document.getElementById('filmStart').addEventListener('click',()=>{
  if(document.getElementById('studioFilm'))return
  const layer=document.createElement('dialog')
  layer.id='studioFilm'
  layer.setAttribute('aria-label','录微片头回放')
  layer.innerHTML=`
    <video muted playsinline aria-label="开关柜与铁芯磁通演示"></video>
    <div class="film-actions">
      <button class="toggle">播放</button>
      <button class="skip" autofocus>跳过片头 <kbd aria-hidden="true">Esc</kbd></button>
    </div>
    <div class="film-title">
      <b>录微 <span>LuWei Studio</span></b>
      <p>原版演示片 · 片中读数与当前录波无关</p>
      <p role="status"></p>
      <progress aria-label="片头进度" max="1" value="0"></progress>
    </div>`
  document.body.append(layer)
  const v=layer.querySelector('video'),bar=layer.querySelector('progress')
  const skip=layer.querySelector('.skip'),toggle=layer.querySelector('.toggle')
  const note=layer.querySelector('[role="status"]')
  const close=()=>layer.close()
  const pause=()=>v.pause()
  const play=()=>{
    note.textContent=''
    v.play().catch(()=>{
      if(layer.open&&!v.error&&v.paused)note.textContent='播放已暂停，可再次播放或返回。'
    })
  }
  layer.onclose=()=>{
    motion.removeEventListener('change',pause)
    document.removeEventListener('visibilitychange',pause)
    document.removeEventListener('drop',close)
    v.pause()
    v.removeAttribute('src')
    v.load()
    layer.remove()
  }
  layer.onkeydown=e=>e.stopPropagation()
  skip.onclick=close
  toggle.onclick=()=>v.paused?play():pause()
  v.onplay=()=>{toggle.textContent='暂停'}
  v.onpause=()=>{toggle.textContent='播放'}
  v.ontimeupdate=()=>{if(v.duration)bar.value=v.currentTime/v.duration}
  v.onended=close
  v.onerror=()=>{
    note.textContent='本机片头无法播放，录波复核仍可使用。'
    toggle.hidden=true
    skip.focus()
  }
  motion.addEventListener('change',pause)
  document.addEventListener('visibilitychange',pause)
  document.addEventListener('drop',close)
  layer.showModal()
  v.muted=true
  v.src='./opening.webm'
  if(motion.matches)note.textContent='已减少动态效果，按播放观看。'
  else play()
})
