import { build } from 'esbuild'
import * as T from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

// Compress the model. Keep the names, materials and precision that cafe.js and the bake rely on.
execFileSync(process.execPath,['node_modules/gltfpack/cli.js','-i','CartonCafe/CartonCafe.glb','-o','CartonCafe/packed.glb',
  ...'-kn -km -ke -vpf -vp 16 -vnf -vn 12 -cc'.split(' ')],{stdio:'inherit'})
const options={entryPoints:['cafe.js'],bundle:true,loader:{'.glb':'binary'}}
const source=await build({...options,platform:'node',write:false,define:{BAKING:'true'}})
// Only the browser needs the canvas and dialog event handlers.
const element={addEventListener(){},querySelectorAll(){return []}}
const sceneReady=new Function('document','finishBake',source.outputFiles[0].text)
const [scene,bulbs,meshes]=await new Promise(resolve=>
  sceneReady({querySelector:()=>element},(...args)=>resolve(args)))
scene.updateMatrixWorld()
const blockers=[]
const matrix=new T.Matrix4()
function transform(mesh,i) {
  if (!mesh.isInstancedMesh) return mesh.matrixWorld
  mesh.getMatrixAt(i,matrix)
  return matrix.premultiply(mesh.matrixWorld)
}
scene.traverse(mesh=>{
  if (!mesh.isMesh || mesh.material.isMeshBasicMaterial) return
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
const sun=new T.Vector3(-5,7,4).normalize(), rim=new T.Vector3(-1,6,-4).normalize()
const front=new T.Vector3(4,3,6).normalize(), bounce=new T.Color(0xffcf9e)
const sky=new T.Color(0xfff6ed), ground=new T.Color(0xe9bbba)
const direct=new T.Color(0xffeed9), fill=new T.Color(0xffefdc), warm=new T.Color(0xffad4a)
const ray=new T.Ray(new T.Vector3(),sun)
const color=new T.Color(), p=new T.Vector3(), n=new T.Vector3(), delta=new T.Vector3()
const bytes=[]
const contribution=new T.Color()
function add(light,amount) {
  color.add(contribution.copy(light).multiplyScalar(amount))
}
for (const mesh of meshes) {
  const {position,normal}=mesh.geometry.attributes
  const mat=mesh.material
  assert(!mesh.isInstancedMesh)
  const nm=new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
  for (let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
    n.fromBufferAttribute(normal,i).applyNormalMatrix(nm)
    color.copy(ground).lerp(sky,.5+.5*n.y).multiplyScalar(1.55)
    add(fill,1.3*Math.max(0,n.dot(rim)))
    add(bounce,1.14*Math.max(0,n.dot(front)))
    ray.origin.copy(p).addScaledVector(n,.008)
    const cosine=n.dot(sun)
    if (cosine>0 && !tree.raycastFirst(ray,T.DoubleSide,.001))
      add(direct,2.6*cosine)
    for (const bulb of bulbs) {
      delta.subVectors(bulb,p)
      const d=delta.length()
      if (d<1.2) add(warm,.29*Math.max(0,n.dot(delta.normalize()))*
        (1-(d/1.2)**4)**2/Math.max(.01,d*d))
    }
    color.multiplyScalar(1/Math.PI).multiply(mat.color)
    add(mat.emissive,mat.emissiveIntensity)
    for (const channel of color) {
      assert(Number.isFinite(channel))
      bytes.push(Math.round(255*Math.min(1,Math.max(0,channel))))
    }
  }
}
assert(bytes.length && bulbs.length)
const names=meshes.map(mesh=>mesh.userData.name.split('.')[0])
assert.deepEqual(names.sort(),['Milk straw','Blade sign','茶','茶','Sign ear','Sign ear','Sign ear inner','Sign ear inner'].sort())
console.log(names)
console.log(meshes.length,'meshes,',bytes.length/3,'lighting samples')
await build({...options,define:{BAKING:'false'},minify:true,outfile:'cafe.bundle.js',
  banner:{js:"(()=>{const baked=Uint8Array.from(atob('"+Buffer.from(bytes).toString('base64')+"'),c=>c.charCodeAt(0));"},
  footer:{js:'})();'}})

// Publish only the static site. Keep the editable Blender sources outside the web root.
mkdirSync('public', {recursive:true})
for (const file of ['index.html','style.css','site.js','cafe.bundle.js','assets','chess-world.jpg','chess-world.mp4']) {
  cpSync(file, 'public/'+file, {recursive:true})
}
