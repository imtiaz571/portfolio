import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import model from './CartonCafe/CartonCafe.glb'

const canvas = document.querySelector('canvas')
const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
const scene = new THREE.Scene()
const camera = new THREE.OrthographicCamera(-5,5,5,-5,.1,100)
const controls = new OrbitControls(camera,canvas)
controls.target.set(0,2.98,.45)
camera.position.set(9,8.34,13)
controls.minZoom = .45
controls.maxZoom = 8
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
controls.enableDamping = !reduced.matches
controls.dampingFactor = .12
controls.rotateSpeed = .65
controls.zoomSpeed = 1.15
controls.update()
controls.saveState()

scene.add(new THREE.HemisphereLight(0xfff6ed,0xe9bbba,1.55))
const sun = new THREE.DirectionalLight(0xffeed9,2.1)
sun.position.set(-6,12,6)
sun.target.position.set(0,3,0)
sun.castShadow = true
Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:1,far:24})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias = .012
sun.shadow.bias = -.0002
scene.add(sun,sun.target)
const rim = new THREE.DirectionalLight(0xffefdc,1.1)
rim.position.set(3,5,-6)
scene.add(rim)

const motions = []
const tapActions = new Map()
function rabbit(parts, index) {
  const body = parts.Mochi[0]
  const bunny = new THREE.Group()
  bunny.position.copy(body.position)
  bunny.position.y -= body.scale.y
  const ground = bunny.position.y
  let started = -1
  function hop() {
    if (!reduced.matches && elapsed-started >= .60) started = elapsed
  }
  scene.add(bunny)
  for (const part of Object.values(parts).flat()) {
    tapActions.set(part,hop)
    part.castShadow = part.receiveShadow = true
    bunny.attach(part)
  }
  const ears = parts.Ear.map((ear,i)=>{
    const hinge = new THREE.Group()
    hinge.position.copy(ear.position)
    hinge.position.y -= ear.scale.y * .65
    bunny.add(hinge)
    hinge.attach(ear)
    hinge.attach(parts.Pink[i])
    return hinge
  })
  const eyeHeight = parts.Eye[0].scale.y
  motions.push(t=>{
    const phase = index*2.4
    const breath = Math.sin(t*(1.72+index*.076)+phase)
    const age = t-started
    const flight = THREE.MathUtils.clamp((age-.1)/.35,0,1)
    const lift = 4*flight*(1-flight)
    const squash = age<.1 ? .085*Math.sin(Math.PI*age/.1)**2 :
      age>.45 && age<.60 ? .065*Math.sin(Math.PI*(age-.45)/.15)**2 : 0
    bunny.position.y = ground + body.scale.x*.76*lift
    const width = 1-.009*breath+.45*squash
    bunny.scale.set(width,1+.032*breath-squash+.029*lift,width)
    bunny.rotation.y = .072*Math.sin(.83*t+phase)
    const blink = Math.pow(.5+.5*Math.cos(t*(1.26+index*.085)+phase+1),180)
    for (const eye of parts.Eye) eye.scale.y = eyeHeight*(1-.92*blink)
    ears.forEach((ear,i)=>{
      const flick = Math.pow(.5+.5*Math.cos(1.13*t+phase-i*.23),24)
      ear.rotation.z = (i ? -1 : 1)*.29*flick + .042*breath
      ear.rotation.x = .15*flick + .13*Math.sin(2*Math.PI*flight)
    })
  })
}

// Each leaf rotates about its stem, with neighboring leaves sharing the breeze.
function foliage(leaves) {
  const {geometry,material} = leaves[0]
  const batch = new THREE.InstancedMesh(geometry,material,leaves.length)
  batch.castShadow = batch.receiveShadow = true
  scene.add(batch)
  const roots = leaves.map(leaf=>new THREE.Vector3(0,-1,0).applyMatrix4(leaf.matrixWorld))
  const turn = new THREE.Matrix4()
  motions.push(t=>{
    leaves.forEach((leaf,i)=>{
      const {x,y,z} = roots[i]
      const wind = .079*Math.sin(t*1.48+x+y*.8)+.036*Math.sin(t*2.36+z+i*.32)
      turn.makeRotationZ(wind)
      const c = Math.cos(wind), s = Math.sin(wind)
      turn.setPosition(x*(1-c)+y*s,y*(1-c)-x*s,0)
      batch.setMatrixAt(i,turn.multiply(leaf.matrixWorld))
    })
    batch.instanceMatrix.needsUpdate = true
  })
  return batch
}

function tapSpring(frequency, damping, impulse, apply) {
  let angle = 0, velocity = 0, last = 0
  motions.push(t=>{
    const dt = t-last
    last = t
    if (!angle && !velocity) return
    const decay = Math.exp(-damping*dt)
    const c = Math.cos(frequency*dt), s = Math.sin(frequency*dt)
    const b = (velocity+damping*angle)/frequency
    const next = decay*(angle*c+b*s)
    velocity = decay*frequency*(b*c-angle*s)-damping*next
    angle = next
    if (Math.abs(angle)+Math.abs(velocity)/frequency < .0001) angle = velocity = 0
    apply(angle)
  })
  return ()=>{
    if (!reduced.matches) velocity = velocity < 0 ? -impulse : impulse
  }
}

function straw(part) {
  const tube = part.clone()
  tube.geometry = part.geometry.clone()
  tube.castShadow = tube.receiveShadow = true
  scene.add(tube)
  const rest = part.geometry.attributes
  const {position,normal} = tube.geometry.attributes
  // Distribute the bend over the corrugated elbow. Keep the mouth rigid.
  const weights = Float32Array.from({length:position.count},(_,i)=>
    THREE.MathUtils.smoothstep(Math.atan2(position.getY(i)-6.18, -.30-position.getX(i)),0,Math.PI/2))
  tapActions.set(tube,tapSpring(13,3.6,.95,angle=>{
    for (let i=0;i<weights.length;i++) {
      if (!weights[i]) continue
      const a = angle*weights[i], c = Math.cos(a), s = Math.sin(a)
      const x = rest.position.getX(i)+.54, y = rest.position.getY(i)-6.42
      position.setXY(i,c*x-s*y-.54,s*x+c*y+6.42)
      const nx = rest.normal.getX(i), ny = rest.normal.getY(i)
      normal.setXY(i,c*nx-s*ny,s*nx+c*ny)
    }
    position.needsUpdate = normal.needsUpdate = true
  }))
}

function hangingSign(parts) {
  const hinge = new THREE.Group()
  hinge.position.set(-2.26,3.21,1.594) // end of the wall bracket
  scene.add(hinge)
  const swing = tapSpring(9,2.65,1.06,angle=>{ hinge.rotation.x = angle })
  const sprigs = new Map()
  for (const part of parts) {
    if (part.userData.name.startsWith('Leaf')) {
      if (!sprigs.has(part.material)) sprigs.set(part.material,[])
      sprigs.get(part.material).push(part)
    } else {
      part.castShadow = part.receiveShadow = true
      hinge.attach(part)
    }
  }
  sprigs.forEach(leaves=>hinge.attach(foliage(leaves)))
  hinge.children.forEach(part=>tapActions.set(part,swing))
}

function glowTexture() {
  const map = document.createElement('canvas')
  map.width = map.height = 128
  const ctx = map.getContext('2d')
  const glow = ctx.createRadialGradient(64,64,0,64,64,64)
  glow.addColorStop(0,'#fff4ca')
  glow.addColorStop(.25,'#ffb44788')
  glow.addColorStop(1,'#ff912000')
  ctx.fillStyle = glow
  ctx.fillRect(0,0,128,128)
  return new THREE.CanvasTexture(map)
}
const texture = glowTexture()

const trim = new THREE.MeshStandardMaterial({color:0x925d45})
const clearGlass = new THREE.MeshStandardMaterial({
  color:0xffe4c7,transparent:true,opacity:.15,depthWrite:false,roughness:.26
})
const tapSurface = new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false})

function roofClock(side) {
  const dial = new THREE.Group()
  dial.position.set(side*2.043,5.225,0)
  dial.rotation.y = side*Math.PI/2
  scene.add(dial)
  const cocoa = new THREE.MeshStandardMaterial({color:0x593839})
  const brass = new THREE.MeshStandardMaterial({color:0xe2a75e,metalness:.24,roughness:.36})
  const paper = new THREE.MeshStandardMaterial({color:0xffefd0})
  const coral = new THREE.MeshStandardMaterial({color:0xcd5037})
  function disk(radius,depth,z,material) {
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,depth,64),material)
    disk.rotation.x = Math.PI/2
    disk.position.z = z
    dial.add(disk)
  }
  disk(.279,.069,.015,cocoa)
  disk(.253,.014,.054,paper)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.253,.016,12,64),brass)
  rim.position.z = .06
  dial.add(rim)
  const tick = new THREE.BoxGeometry(.012,.029,.006)
  for (let i=0;i<12;i++) {
    const mark = new THREE.Mesh(tick,cocoa)
    const a = i*Math.PI/6
    mark.position.set(.208*Math.sin(a),.208*Math.cos(a),.065)
    mark.rotation.z = -a
    if (i%3===0) mark.scale.set(1.7,1.55,1)
    dial.add(mark)
  }
  function hand(length,width,z,material) {
    const geometry = new THREE.BoxGeometry(width,length,.006)
    geometry.translate(0,length/2-.021,0)
    const mesh = new THREE.Mesh(geometry,material)
    mesh.position.z=z
    dial.add(mesh)
    return mesh
  }
  const hour = hand(.136,.025,.073,cocoa)
  const minute = hand(.195,.016,.081,cocoa)
  const second = hand(.208,.007,.089,coral)
  disk(.022,.014,.098,brass)
  function sync() {
    const now = new Date()
    const seconds = now.getSeconds() + (reduced.matches ? 0 : now.getMilliseconds()/1000)
    const minutes = now.getMinutes()+seconds/60
    hour.rotation.z = -(now.getHours()+minutes/60)*Math.PI/6
    minute.rotation.z = -minutes*Math.PI/30
    second.rotation.z = -seconds*Math.PI/30
    second.visible = !reduced.matches
  }
  motions.push(sync)
  reduced.addEventListener('change',sync)
  setInterval(()=>{ if (reduced.matches) { sync(); invalidate() } },10000)
}

function slidingWindow(position,yaw,width,height,glass,direction=1) {
  const frame = new THREE.Group()
  frame.position.copy(position)
  frame.rotation.y = yaw
  scene.add(frame)
  const vertical = width<.6
  const axis = vertical ? 'y' : 'x'
  const distance = (vertical ? height : width)*.5*direction
  const w = vertical ? width : width/2
  const h = vertical ? height/2 : height
  function panel(parent,x,y,z,w,h,d,material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  if (glass!==clearGlass) {
    for (const sign of [-1,1]) {
      panel(frame,sign*(width+.024)/2,0,.028,.048,height+.08,.105,trim)
      panel(frame,0,sign*(height+.02)/2,.028,width,.04,.105,trim)
    }
  }
  const fixed = new THREE.Group(), sash = new THREE.Group()
  frame.add(fixed,sash)
  fixed.position[axis] = distance/2
  fixed.position.z = .018
  sash.position.z = .055
  for (const half of [fixed,sash]) {
    panel(half,0,0,0,w,h,.012,glass)
    for (const sign of [-1,1]) {
      panel(half,sign*(w-.032)/2,0,0,.032,h,.035,trim)
      panel(half,0,sign*(h-.032)/2,0,w,.032,.035,trim)
    }
  }
  let open=false, progress=0, last=0
  function update(t) {
    const step = (t-last)/.68
    last=t
    progress = reduced.matches ? Number(open) :
      THREE.MathUtils.clamp(progress+(open ? step : -step),0,1)
    sash.position[axis] = distance*(THREE.MathUtils.smootherstep(progress,0,1)*.94-.5)
  }
  motions.push(update)
  // Keep the empty opening clickable after the sash slides aside.
  panel(frame,0,0,.08,width,height,.004,tapSurface)
  const toggle=()=>{
    open=!open
    update(elapsed)
    invalidate()
  }
  frame.traverse(o=>{if (o.isMesh) tapActions.set(o,toggle)})
}

function pendants(bulbs) {
  slidingWindow(new THREE.Vector3(-.852,4.255,1.436),0,1.506,1.19,clearGlass,-1)
  slidingWindow(new THREE.Vector3(.664,4.255,1.436),0,1.526,1.19,clearGlass)
  bulbs.forEach((bulb,i)=>{
    const lamp = bulb.clone()
    lamp.material = bulb.material.clone()
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map:texture,blending:THREE.AdditiveBlending,depthWrite:false
    }))
    halo.scale.setScalar(.63)
    halo.position.copy(bulb.position)
    const light = new THREE.PointLight(0xffad4a,.26,1.2)
    light.position.copy(bulb.position)
    scene.add(lamp,halo,light)
    motions.push(t=>{
      const warmth = Math.sin(1.06*t+i*.72)
      lamp.material.emissiveIntensity = 3
      halo.material.opacity = .56+.085*warmth
      light.intensity = .29+.042*warmth
    })
  })
}

function headlights(lenses) {
  const lens = lenses[0].material.clone()
  lens.emissive.set(0xffb654)
  const haze = new THREE.SpriteMaterial({
    map:texture,blending:THREE.AdditiveBlending,depthWrite:false
  })
  const lights = lenses.map(part=>{
    const lamp = new THREE.Mesh(part.geometry,lens)
    lamp.applyMatrix4(part.matrixWorld)
    lamp.receiveShadow = true
    const halo = new THREE.Sprite(haze)
    halo.scale.set(.84,.65,1)
    halo.position.copy(lamp.position)
    halo.position.z += .067
    const light = new THREE.PointLight(0xffb458,0,.92)
    light.position.copy(halo.position)
    light.position.z += .12
    scene.add(lamp,halo,light)
    return light
  })
  let on = false, level = 0, last = 0
  function update(t) {
    const target = on ? 1 : 0
    level = reduced.matches ? target : THREE.MathUtils.damp(level,target,11,t-last)
    last = t
    lens.emissiveIntensity = level*1.12
    haze.opacity = level*.51
    for (const light of lights) light.intensity = level*.052
  }
  motions.push(update)
  return ()=>{
    on = !on
    update(elapsed)
    invalidate()
  }
}

function airConditioner(center) {
  const rotor = new THREE.Group()
  rotor.position.copy(center)
  rotor.position.x += .014
  rotor.rotation.y = Math.PI/2
  scene.add(rotor)

  const blade = new THREE.Shape()
  blade.moveTo(.042,-.016)
  blade.bezierCurveTo(.088,-.04,.173,-.075,.19,-.023)
  blade.bezierCurveTo(.202,.025,.162,.108,.128,.084)
  blade.quadraticCurveTo(.092,.037,.042,.021)
  blade.closePath()
  const geometry = new THREE.ExtrudeGeometry(blade,{depth:.004,bevelEnabled:false})
  const material = new THREE.MeshStandardMaterial({color:0xc1a39a,roughness:.64})
  for (let i=0;i<3;i++) {
    const fin = new THREE.Mesh(geometry,material)
    fin.rotation.z = i*2*Math.PI/3
    rotor.add(fin)
  }
  let running = true, speed = 4.2, last = 0
  motions.push(t=>{
    const dt = t-last
    last = t
    speed = THREE.MathUtils.damp(speed,running ? 4.2 : 0,4,dt)
    rotor.rotateZ(-speed*dt)
  })

  return ()=>{ running = !running }
}

const portfolio = document.querySelector('dialog')
const rows = [...portfolio.querySelectorAll('details')]
function openSign(index) {
  rows.forEach((row,i)=>{ row.open = i===index })
  portfolio.showModal()
}
portfolio.addEventListener('click',e=>{
  if (e.target===portfolio && !portfolio.matches(':hover')) portfolio.close()
})

function sidewalkSign(part) {
  const board = part.clone()
  board.scale.x = 1.18/.543
  board.castShadow = board.receiveShadow = true
  scene.add(board)
  const print = document.createElement('canvas')
  print.width=1024
  print.height=608
  const ctx=print.getContext('2d')
  ctx.fillStyle='#67372a'
  ctx.font='bold 128px "Trebuchet MS", sans-serif'
  ctx.textBaseline='middle'
  rows.forEach((row,i)=>{
    ctx.fillText(row.querySelector('summary').lastChild.textContent,355,116+i*188,635)
  })
  ctx.fillStyle='#ae7862'
  ctx.fillRect(310,46,5,516)
  const map = new THREE.CanvasTexture(print)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=renderer.capabilities.getMaxAnisotropy()
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.12,.665),
    new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  face.position.copy(board.position)
  face.quaternion.copy(board.quaternion)
  face.translateZ(.039)
  scene.add(face)
  const choose = hit=>{
    const y=face.worldToLocal(hit.point.clone()).y
    openSign(THREE.MathUtils.clamp(Math.round(1-y/.206),0,2))
  }
  tapActions.set(face,choose)
  tapActions.set(board,choose)
}

function interactions(toggleAC,toggleTruck) {
  const truck = new THREE.Box3(new THREE.Vector3(-1.53,.02,1.46),new THREE.Vector3(.11,1.63,2.66))
  const ray = new THREE.Raycaster()
  let start, tappedAction
  canvas.addEventListener('pointerdown',e=>{
    start = e.isPrimary && e.button===0 ? new THREE.Vector2(e.clientX,e.clientY) : null
  })
  canvas.addEventListener('pointermove',e=>{
    if (start && Math.hypot(e.clientX-start.x,e.clientY-start.y)>5) start=null
  })
  canvas.addEventListener('click',e=>{
    const p = new THREE.Vector2(e.clientX,e.clientY)
    if (!start || start.distanceTo(p)>5) return
    p.set(2*p.x/innerWidth-1,1-2*p.y/innerHeight)
    ray.setFromCamera(p,camera)
    const hit = ray.intersectObjects(scene.children,true).find(h=>h.object.isMesh)
    if (!hit) return
    tappedAction = tapActions.get(hit.object)
    if (tappedAction) tappedAction(hit)
    else if (truck.containsPoint(hit.point)) toggleTruck()
    else if (hit.point.x>2 && Math.abs(hit.point.y-2.665)<.31 &&
        Math.abs(hit.point.z+.623)<.47) toggleAC()
  })
  canvas.addEventListener('dblclick',()=>{ if (!tappedAction) reset() })
}

function install(root) {
  root.updateMatrixWorld()
  const batches = new Map(), leaves = new Map(), rabbits = [], bulbs = [], lenses = []
  const sign = []
  let toggleAC
  root.traverse(part=>{
    if (!part.isMesh) return
    // Blender numbers paired features twice per bunny.
    const [name,suffix] = part.userData.name.split('.')
    if (name==='Chalkboard') return sidewalkSign(part)
    const row = ['お茶','珈琲','牛乳'].indexOf(name)
    if (row!==-1) {
      const label = part.clone()
      label.position.copy(new THREE.Vector3(-.38,(1-row)*.206,.04)
        .applyAxisAngle(new THREE.Vector3(1,0,0),-.214))
      label.position.add(new THREE.Vector3(1.904,.529,2.432))
      scene.add(label)
      tapActions.set(label,()=>openSign(row))
      return
    }
    if (name==='Rivet') return roofClock(Math.sign(part.position.x))
    if (name==='Tucked corner') {
      // Keep the roof seam fixed and lift the tip above the 4.82 window head.
      part.matrixWorld.elements[5] = .69
      part.matrixWorld.elements[13] = 5.61*(1-.69)
    }
    if (name==='Milk straw') return straw(part)
    if (name==='Blade sign' || (name==='茶' && part.position.x<0) ||
        (name==='Leaf' && part.position.x < -2 && part.position.y>3.5 && part.position.z>1.6)) {
      sign.push(part)
      return
    }
    if (['Mochi','Ear','Pink','Paw','Eye','Nose','Cheek','Pom'].includes(name)) {
      const count = ['Mochi','Nose','Pom'].includes(name) ? 1 : 2
      const index = Math.floor(Number(suffix || 0)/count)
      const parts = rabbits[index] ??= {}
      ;(parts[name] ??= []).push(part)
      return
    }
    if (name==='Leaf') {
      if (!leaves.has(part.material)) leaves.set(part.material,[])
      leaves.get(part.material).push(part)
      return
    }
    if (name==='Divider' || name==='Mullion') return
    if (name==='Glazing') {
      const size = new THREE.Box3().setFromObject(part).getSize(new THREE.Vector3())
      return slidingWindow(part.position,Math.sign(part.position.x)*Math.PI/2,size.z,size.y,part.material,Math.sign(part.position.x))
    }
    if (name==='Frosted glass') {
      if (!suffix) slidingWindow(new THREE.Vector3(-.81,4.097,-1.55),Math.PI,1.39,.824,part.material)
      return
    }
    if (name==='Pendant') return bulbs.push(part)
    if (name==='Light') {
      lenses.push(part)
      return
    }
    if (name==='Fan recess') toggleAC = airConditioner(part.position)
    // Leave clearance between the moving blades and the stationary grille.
    if (name==='Fan grille') part.matrixWorld.elements[12] += .012
    const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld)
    geometry.deleteAttribute('uv')
    geometry.deleteAttribute('tangent')
    if (!batches.has(part.material)) batches.set(part.material,[])
    batches.get(part.material).push(geometry)
  })
  rabbits.forEach(rabbit)
  hangingSign(sign)
  leaves.forEach(foliage)
  pendants(bulbs)
  interactions(toggleAC,headlights(lenses))
  for (const motion of motions) motion(0)
  for (const [material,parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts),material)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  renderer.shadowMap.needsUpdate = true
}

function resize() {
  const ratio = innerWidth / innerHeight
  camera.top = 4.65 * Math.max(1, .92 / ratio)
  camera.right = camera.top * ratio
  camera.left = -camera.right
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setSize(innerWidth,innerHeight,false)
  renderer.render(scene,camera)
}

let frame, elapsed=0, previous=0
function invalidate() {
  if (!frame) frame=requestAnimationFrame(now=>{
    frame=0
    if (!reduced.matches) {
      elapsed += Math.min((now-previous)/1000,.05)
      previous = now
      for (const motion of motions) motion(elapsed)
      invalidate()
    }
    controls.update()
    renderer.render(scene,camera)
  })
}
function reset() {
  const damping = controls.enableDamping
  controls.enableDamping = false
  controls.update()
  controls.reset()
  controls.enableDamping = damping
  invalidate()
}
canvas.addEventListener('keydown',e=>{
  const offset=camera.position.clone().sub(controls.target)
  const orbit=new THREE.Spherical().setFromVector3(offset)
  switch(e.key) {
    case 'Enter': e.preventDefault(); openSign(); return
    case 'ArrowLeft': orbit.theta-=.12; break
    case 'ArrowRight': orbit.theta+=.12; break
    case 'ArrowUp': orbit.phi-=.12; break
    case 'ArrowDown': orbit.phi+=.12; break
    case '+': case '=': camera.zoom=Math.min(controls.maxZoom,camera.zoom*1.15); break
    case '-': camera.zoom=Math.max(controls.minZoom,camera.zoom/1.15); break
    case 'Home': case '0': reset(); return
    default: return
  }
  e.preventDefault()
  camera.position.copy(controls.target).add(offset.setFromSpherical(orbit.makeSafe()))
  camera.updateProjectionMatrix()
  invalidate()
})
new GLTFLoader().parse(model.buffer,'',gltf=>{
  install(gltf.scene)
  resize()
  canvas.hidden=false
  document.querySelector('img').hidden=true
  controls.addEventListener('change',invalidate)
  window.addEventListener('resize',resize)
  reduced.addEventListener('change',()=>{
    controls.enableDamping = !reduced.matches
    invalidate()
  })
  invalidate()
},console.error)




