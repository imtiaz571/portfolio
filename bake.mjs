import { build } from 'esbuild'
import * as T from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync } from 'node:fs'

const options={entryPoints:['cafe.js'],bundle:true,loader:{'.glb':'binary'}}
const source=await build({...options,platform:'node',write:false,define:{BAKING:'true'}})
// Only the browser needs the canvas and dialog event handlers.
const element={addEventListener(){},querySelectorAll(){return []}}
const sceneReady=new Function('document','finishBake',source.outputFiles[0].text)
const [scene,bulbs,truckLights]=await new Promise(resolve=>
  sceneReady({querySelector:()=>element},(...args)=>resolve(args)))
scene.updateMatrixWorld()
const meshes=[], blockers=[]
const matrix=new T.Matrix4()
function transform(mesh,i) {
  if (!mesh.isInstancedMesh) return mesh.matrixWorld
  mesh.getMatrixAt(i,matrix)
  return matrix.premultiply(mesh.matrixWorld)
}
scene.traverse(mesh=>{
  if (!mesh.isMesh || mesh.material.isMeshBasicMaterial) return
  meshes.push(mesh)
  if (mesh.material.transparent || mesh.material.emissiveIntensity===3) return
  for (let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',mesh.geometry.attributes.position.clone())
    if (mesh.geometry.index) g.setIndex(mesh.geometry.index)
    g.applyMatrix4(transform(mesh,i))
    blockers.push(g.index?g.toNonIndexed():g)
  }
})
const tree=new MeshBVH(mergeGeometries(blockers))
const sun=new T.Vector3(-6,9,6).normalize(), rim=new T.Vector3(3,5,-6).normalize()
const sky=new T.Color(0xfff6ed), ground=new T.Color(0xe9bbba)
const direct=new T.Color(0xffeed9), fill=new T.Color(0xffefdc), warm=new T.Color(0xffad4a)
const ray=new T.Ray(new T.Vector3(),sun)
const color=new T.Color(), p=new T.Vector3(), n=new T.Vector3(), delta=new T.Vector3()
const bytes=[], changes=[]
const headlight=new T.Color(0xffb458), lens=new T.Color(0xffb654)
const contribution=new T.Color()
function add(light,amount) {
  color.add(contribution.copy(light).multiplyScalar(amount))
}
for (const mesh of meshes) {
  const {position,normal}=mesh.geometry.attributes
  const mat=mesh.material
  const instanced=mesh.isInstancedMesh
  const nm=new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
  for (let i=0;i<(instanced?mesh.count:position.count);i++) {
    if (instanced) {
      p.setFromMatrixPosition(transform(mesh,i))
      n.set(0,1,0)
    } else {
      p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
      n.fromBufferAttribute(normal,i).applyNormalMatrix(nm)
    }
    color.copy(ground).lerp(sky,.5+.5*n.y).multiplyScalar(1.55)
    add(fill,1.1*Math.max(0,n.dot(rim)))
    ray.origin.copy(p).addScaledVector(n,.008)
    const cosine=n.dot(sun)
    if (cosine>0 && !tree.raycastFirst(ray,T.DoubleSide,.001))
      add(direct,2.1*cosine)
    for (const bulb of bulbs) {
      delta.subVectors(bulb,p)
      const d=delta.length()
      if (d<1.2) add(warm,.29*Math.max(0,n.dot(delta.normalize()))*
        (1-(d/1.2)**4)**2/Math.max(.01,d*d))
    }
    color.multiplyScalar(1/Math.PI).multiply(mat.color)
    add(mat.emissive,mat.emissiveIntensity)
    const start=bytes.length
    for (const channel of color) {
      assert(Number.isFinite(channel))
      bytes.push(Math.round(255*Math.min(1,Math.max(0,channel))))
    }
    if (mat.userData.headlight) add(lens,1.12)
    for (const light of truckLights) {
      delta.subVectors(light,p)
      const d=delta.length()
      if (d<.92) {
        contribution.copy(headlight).multiply(mat.color)
        const intensity=.052*Math.max(0,n.dot(delta.normalize()))*
          (1-(d/.92)**4)**2/(Math.PI*Math.max(.01,d*d))
        color.add(contribution.multiplyScalar(intensity))
      }
    }
    const r=Math.min(255,Math.round(color.r*255)), g=Math.min(255,Math.round(color.g*255)), b=Math.min(255,Math.round(color.b*255))
    if (r!==bytes[start] || g!==bytes[start+1] || b!==bytes[start+2]) changes.push(start,r,g,b)
  }
}
assert(bytes.length && bulbs.length && truckLights.length && changes.length)
console.log(changes.length/4,'headlight samples')
console.log(meshes.length,'meshes,',bytes.length/3,'lighting samples')
await build({...options,define:{BAKING:'false'},minify:true,outfile:'cafe.bundle.js',
  banner:{js:"(()=>{const changes=["+changes.join(",")+"],baked=Uint8Array.from(atob('"+Buffer.from(bytes).toString('base64')+"'),c=>c.charCodeAt(0));"},
  footer:{js:'})();'}})

// Publish only the static site. Keep the editable Blender sources outside the web root.
mkdirSync('public', {recursive:true})
for (const file of ['index.html','style.css','cafe.bundle.js','assets','chess-world.jpg','chess-world.mp4']) {
  cpSync(file, 'public/'+file, {recursive:true})
}
