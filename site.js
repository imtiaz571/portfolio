// Scrolling moves the café's camera and stacks the project cards.
// cafe.js reads `stage`, so this file must load first. The page also works without either script.
const stage = window.stage = {at:0,visible:true,wake() {}}
const $ = selector=>document.querySelector(selector)
const root = document.documentElement
const cafe = $('.cafe'), deck = $('.deck'), hero = $('.hero'), nav = $('nav')
const cards = [...document.querySelectorAll('.card')]
const sections = [...document.querySelectorAll('main>section')]
const links = [...document.querySelectorAll('nav a')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const tall = matchMedia('(max-aspect-ratio:11/10)')
const stacks = matchMedia('(min-width:900px) and (min-height:600px)') // Must match .card in style.css.
const clamp = (x,a=0,b=1)=>Math.min(b,Math.max(a,x))

let vh, stops, sheet, pitch, first
function measure() {
  vh = innerHeight
  // The camera holds each section's view while that section fills the window.
  stops = sections.map(section=>{
    const start = section.offsetTop-parseFloat(getComputedStyle(section).scrollMarginTop)
    return {start,end:Math.max(start,start+section.offsetHeight-vh)}
  })
  sheet = {top:sections[1].offsetTop,bottom:sections[1].offsetTop+sections[1].offsetHeight}
  // Pinned cards report where they are pinned, so work out where each one lies in the page.
  const style = getComputedStyle(cards[0])
  pitch = cards[0].offsetHeight+parseFloat(style.marginBottom)
  first = deck.getBoundingClientRect().top+scrollY-parseFloat(style.top)
  wake()
}

let y = scrollY, last = 0, frame = 0
const wake = ()=>{ frame ||= requestAnimationFrame(tick) }
function tick(now) {
  frame = 0
  const dt = clamp((now-last)/1000,.001,.05)
  last = now
  // Mouse wheels scroll in jumps. Easing towards the real position makes the camera glide.
  y = calm.matches || Math.abs(scrollY-y)<.3 ? scrollY : y+(scrollY-y)*(1-Math.exp(-dt*10))
  const i = Math.max(0,stops.findLastIndex(stop=>y>=stop.start)), next = stops[i+1]
  const between = next ? clamp((y-stops[i].end)/Math.max(1,next.start-stops[i].end)) : 0
  stage.at = calm.matches ? Math.round(i+between) : i+between

  // The café scrolls away with the Projects heading and comes back with Contact.
  const arriving = stops[4].start-scrollY
  const shift = arriving<vh ? arriving : Math.min(0,(stops[2].start-scrollY)*(tall.matches ? 1 : 2.2))
  const visible = Math.abs(shift)<vh
  cafe.style.transform = `translate3d(0,${shift}px,0)`
  cafe.style.visibility = visible ? '' : 'hidden'
  // On phones the About text slides over the café, so there's nothing to draw behind it.
  const covered = tall.matches && scrollY>sheet.top+60 && scrollY+vh<sheet.bottom-50
  stage.visible = visible && !covered
  stage.wake()

  // On phones the greeting and then the menu fade out before they slide over the café.
  const fade = distance=>tall.matches ? clamp(1-scrollY/(vh*distance)) : ''
  hero.style.opacity = fade(.08)
  nav.style.opacity = fade(.2)
  nav.style.pointerEvents = nav.style.opacity==='0' ? 'none' : ''

  // Each card settles back as the next one lands on it.
  if (stacks.matches && !calm.matches) cards.forEach((card,n)=>{
    const under = n<cards.length-1 ? clamp((y-first-n*pitch)/pitch) : 0
    card.classList.toggle('under',under>.3)
    card.firstElementChild.style.transform = under ? `scale(${1-.06*under*under})` : ''
  })
  else for (const card of cards) {
    card.classList.remove('under')
    card.firstElementChild.style.transform = ''
  }

  const here = stops.findLastIndex(stop=>scrollY>=stop.start-vh*.45)
  links.forEach((link,n)=>{
    if (n===here-1) link.setAttribute('aria-current','true')
    else link.removeAttribute('aria-current')
  })
  if (y!==scrollY) wake()
}

// Steam from the café fogs each preview. It is wiped clear when you reach it.
function fogUp(glass) {
  const picture = glass.querySelector('img')
  const fog = document.createElement('canvas')
  fog.width = 480
  fog.height = 300
  const ctx = fog.getContext('2d')
  // Shrinking and enlarging the picture blurs it in every browser.
  let source = picture
  for (const width of [40,20,40,80,160,320]) {
    const step = document.createElement('canvas')
    step.width = width
    step.height = width*.625
    const s = step.getContext('2d')
    s.imageSmoothingQuality = 'high'
    s.drawImage(source,0,0,step.width,step.height)
    source = step
  }
  ctx.drawImage(source,0,0,480,300)
  ctx.fillStyle = '#e9d3c166'
  ctx.fillRect(0,0,480,300)
  glass.append(fog)
  return ()=>{
    const brush = document.createElement('canvas')
    brush.width = brush.height = 150
    const b = brush.getContext('2d')
    const soft = b.createRadialGradient(75,75,38,75,75,75)
    soft.addColorStop(0,'#000')
    soft.addColorStop(1,'#0000')
    b.fillStyle = soft
    b.fillRect(0,0,150,150)
    ctx.globalCompositeOperation = 'destination-out'
    let started, done = 0
    requestAnimationFrame(function wipe(now) {
      started ??= now
      const progress = clamp((now-started)/1500)
      const reach = 1-(1-progress)**2.2
      for (;done<reach;done+=.004) {
        const sweep = done*4
        const across = .5-.5*Math.cos(Math.PI*sweep)
        ctx.drawImage(brush,across*480-75,done*330-90+14*Math.sin(sweep*5))
      }
      if (progress<1) return requestAnimationFrame(wipe)
      fog.addEventListener('transitionend',()=>fog.remove())
      fog.style.opacity = 0
    })
  }
}

// A rabbit pops up behind each preview as it comes into view.
if (!calm.matches && 'IntersectionObserver' in window) {
  root.classList.add('hiding')
  const wipes = new Map()
  for (const picture of document.querySelectorAll('.window>img')) {
    const loaded = picture.naturalWidth ? Promise.resolve() :
      new Promise(resolve=>picture.addEventListener('load',resolve,{once:true}))
    wipes.set(picture.closest('.show'),loaded.then(()=>fogUp(picture.parentElement)))
  }
  const arrivals = new IntersectionObserver(entries=>{
    for (const {isIntersecting,target} of entries) {
      if (!isIntersecting) continue
      arrivals.unobserve(target)
      target.classList.add('here')
      wipes.get(target)?.then(wipe=>wipe())
    }
  },{threshold:.55})
  for (const show of document.querySelectorAll('.show')) arrivals.observe(show)
  new IntersectionObserver(([{isIntersecting}],own)=>{
    if (!isIntersecting) return
    $('.list').classList.add('here')
    own.disconnect()
  },{rootMargin:'0px 0px -30%'}).observe($('.list'))
}

// Don't leave the trailer talking after you scroll past it.
const trailer = $('video')
new IntersectionObserver(([{isIntersecting}])=>{ if (!isIntersecting) trailer.pause() }).observe(trailer)
addEventListener('scroll',()=>{ if (!trailer.paused && scrollY>first+(cards.indexOf(trailer.closest('.card'))+.6)*pitch) trailer.pause() },{passive:true})

// Previews tilt towards the pointer and catch the light.
if (matchMedia('(hover:hover)').matches && !calm.matches) for (const glass of document.querySelectorAll('a.window')) {
  const show = glass.parentElement
  show.addEventListener('pointermove',e=>{
    const box = show.getBoundingClientRect()
    glass.style.setProperty('--px',((e.clientX-box.left)/box.width-.5).toFixed(3))
    glass.style.setProperty('--py',((e.clientY-box.top)/box.height-.5).toFixed(3))
  })
  show.addEventListener('pointerleave',()=>{
    glass.style.removeProperty('--px')
    glass.style.removeProperty('--py')
  })
}

// A pinned card can be focused while it is buried, so bring it back to the top.
deck.addEventListener('focusin',e=>{
  if (stacks.matches && e.target.matches(':focus-visible')) scrollTo({top:first+cards.indexOf(e.target.closest('.card'))*pitch})
})
$('.brand').addEventListener('click',()=>stage.reset?.())

addEventListener('scroll',wake,{passive:true})
addEventListener('resize',measure)
for (const query of [calm,stacks,tall]) query.addEventListener('change',measure)
document.fonts.ready.then(measure)
new ResizeObserver(measure).observe($('main'))
measure()
