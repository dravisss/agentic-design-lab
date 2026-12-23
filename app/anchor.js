export function install() {
  let selecting = false,
    notes = [],
    last,
    focus
  const send = (kind, extra = {}) => parent.postMessage({ kind, ...extra }, '*')
  const box = document.createElement('div')
  box.style.cssText =
    'position:fixed;z-index:2147483647;pointer-events:none;outline:3px solid #ed502e;background:#ff60321a;display:none'
  function target(e) {
    let el = e.target.closest('[data-node],button,a,textarea,input') || e.target
    return e.shiftKey && el.parentElement ? el.parentElement : el
  }
  function mark(el) {
    let r = el.getBoundingClientRect()
    Object.assign(box.style, {
      display: 'block',
      left: r.left + 'px',
      top: r.top + 'px',
      width: r.width + 'px',
      height: r.height + 'px',
    })
  }
  function path(el) {
    let parts = []
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.dataset?.node) {
        parts.unshift('[data-node=' + CSS.escape(el.dataset.node) + ']')
        break
      }
      if (el.id) {
        parts.unshift('#' + CSS.escape(el.id))
        break
      }
      parts.unshift(
        el.localName +
          ':nth-of-type(' +
          (1 +
            [...el.parentElement.children]
              .filter((x) => x.localName === el.localName)
              .indexOf(el)) +
          ')',
      )
      el = el.parentElement
    }
    return parts.join(' > ') || 'body'
  }
  function quote(el) {
    return String(
      el.getAttribute('aria-label') ||
        el.innerText ||
        el.textContent ||
        el.getAttribute('title') ||
        '',
    )
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 160)
  }
  function cancel() {
    selecting = false
    box.remove()
    send('adl-cancel')
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        cancel()
        send('adl-escape')
      }
    },
    true,
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      if (selecting) mark(target(e))
    },
    true,
  )
  for (let k of ['mousedown', 'pointerdown', 'pointerup', 'mouseup'])
    window.addEventListener(
      k,
      (e) => {
        if (selecting) e.stopImmediatePropagation()
      },
      true,
    )
  window.addEventListener(
    'click',
    (e) => {
      if (!selecting) return
      e.preventDefault()
      e.stopImmediatePropagation()
      const el = target(e),
        r = el.getBoundingClientRect()
      cancel()
      window.adlPick({
        anchor: {
          selector: path(el),
          tag: el.localName,
          node: el.dataset?.node,
          quote: quote(el),
          x: (e.clientX - r.left) / Math.max(1, r.width),
          y: (e.clientY - r.top) / Math.max(1, r.height),
        },
        point: [
          (100 * e.clientX) / innerWidth,
          (100 * e.clientY) / innerHeight,
        ],
      })
    },
    true,
  )
  function show() {
    for (let { id, anchor: a, pin } of notes) {
      let matches
      try {
        matches = document.querySelectorAll(a.selector)
      } catch {
        continue
      }
      let el = matches.length === 1 ? matches[0] : null
      if (
        !el ||
        (!a.node && quote(el) !== a.quote) ||
        !el.getClientRects().length
      ) {
        pin.style.display = 'none'
        continue
      }
      if (focus === id) {
        el.scrollIntoView({ block: 'center' })
        mark(el)
        setTimeout(() => {
          if (!selecting) box.remove()
        }, 1900)
        focus = null
      }
      let r = el.getBoundingClientRect(),
        x = r.x + r.width * a.x,
        y = r.y + r.height * a.y
      let visible = document
        .elementsFromPoint(x, y)
        .some((n) => n === el || el.contains(n))
      Object.assign(pin.style, {
        display: visible && !selecting ? 'block' : 'none',
        left: Math.max(0, Math.min(innerWidth - 34, x + 5)) + 'px',
        top: Math.max(0, y - 30) + 'px',
      })
    }
  }
  window.addEventListener('message', (e) => {
    if (e.source !== parent) return
    if (e.data?.kind === 'adl-select') {
      selecting = true
      document.documentElement.append(box)
      window.focus()
      return
    }
    if (e.data?.kind === 'adl-stop') cancel()
    if (e.data?.kind !== 'adl-notes') return
    notes.forEach((n) => n.pin.remove())
    focus = e.data.focus
    if (focus) {
      document.documentElement.append(box)
      let orig = focus
      setTimeout(() => {
        if (focus === orig) {
          focus = null
          box.remove()
          send('adl-lost')
        }
      }, 1700)
    }
    notes = e.data.notes.map((n) => {
      let pin = document.createElement('button')
      pin.style.cssText =
        'all:initial;position:fixed;z-index:2147483646;cursor:pointer;background:#a33316;color:white;border:2px solid white;box-shadow:0px 2px 7px #0003;border-radius:24px;width:29px;height:29px;font:bold 15px/29px system-ui;text-align:center'
      pin.textContent = n.number
      pin.title = n.text
      pin.onclick = () => send('adl-thread', { id: n.id })
      document.documentElement.append(pin)
      return { ...n, pin }
    })
    show()
  })
  setInterval(() => {
    if (notes.length) show()
  }, 200)
  addEventListener('scroll', show, true)
  addEventListener('resize', show)
}
