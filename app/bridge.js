import { install } from './anchor.js'
install()
window.addEventListener('message', (e) => {
  if (e.source !== parent) return
  if(e.data?.kind!=='restore')return
  const {state,scroll}=e.data.context
  const restore=(attempt=0)=>{
   if(state&&Object.keys(state).length&&!window.adlState&&attempt<24){
    setTimeout(()=>restore(attempt+1),35);return
   }
   window.dispatchEvent(new CustomEvent('adl:restore',{detail:state}))
   setTimeout(()=>scrollTo(0,scroll||0),90)
  }
  setTimeout(()=>restore(),40)
})
window.adlPick = async (payload) => {
  const context = { scroll: scrollY, width: innerWidth, height: innerHeight }
  try {
    const s = JSON.stringify(window.adlState || {})
    if (s.length < 45000) context.state = JSON.parse(s)
  } catch {}
  let shot = ''
  try {
    const clone = document.documentElement.cloneNode(true)
    clone
      .querySelectorAll('script,iframe,object,embed,link,meta,video,audio')
      .forEach((el) => el.remove())
    clone.querySelectorAll('input,textarea').forEach((el) => {
      el.removeAttribute('value')
      el.textContent = ''
    })
    const markup = new XMLSerializer().serializeToString(clone)
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      innerWidth +
      '" height="' +
      innerHeight +
      '"><foreignObject width="' +
      innerWidth +
      '" height="' +
      Math.max(document.documentElement.scrollHeight, innerHeight) +
      '" y="-' +
      scrollY +
      '">' +
      markup +
      '</foreignObject></svg>'
    const img = new Image()
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    await Promise.race([
      img.decode(),
      new Promise((_, reject) => setTimeout(reject, 1800)),
    ])
    const canvas = document.createElement('canvas'),
      scale = Math.min(1, 1240 / innerWidth, 1100 / innerHeight)
    canvas.width = innerWidth * scale
    canvas.height = innerHeight * scale
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    shot = canvas.toDataURL('image/jpeg', 0.78)
  } catch (err) {
    console.error('captura', String(err))
  }
  parent.postMessage({ kind: 'adl-pick', ...payload, context, shot }, '*')
}
