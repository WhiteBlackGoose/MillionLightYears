import { Box3, CircleGeometry, Sphere, Triangle, Vector3 } from 'three';
import { Octree } from 'three/addons/math/Octree.js';

// One acceleration structure per shared mesh. Narrow-phase distances are
// measured after stretching the instance, so tilted slabs keep their shape.
const trees = new WeakMap();
function indexMesh(geometry) {
  const tree = new Octree(), p = geometry.attributes.position;
  tree.maxLevel = 5;
  tree.trianglesPerLeaf = 24;
  const point = i => new Vector3().fromBufferAttribute(p, geometry.index ? geometry.index.getX(i) : i);
  for (let i=0; i<(geometry.index?.count ?? p.count); i+=3)
    tree.addTriangle(new Triangle(point(i),point(i+1),point(i+2)));
  // Keep coplanar faces on the maximum bound inside the split boxes.
  tree.bounds.expandByScalar(1e-5);
  tree.build();
  trees.set(geometry,tree);
  return tree;
}

export function instanceSurface(geometry,matrix,minScale) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const bound = geometry.boundingSphere.clone().applyMatrix4(matrix);
  return {geometry, bound, matrix:matrix.clone(), inverse:matrix.clone().invert(), minScale};
}

// Fracture meshes already emit pairs of triangles in scanline order. Use
// those ranges for local queries instead of building a new octree per cut.
const rowIndex=new WeakMap();
export function indexRows(geometry,rows,columns,ny,step){
  rowIndex.set(geometry,{rows,columns,ny,step});
}
export function visitRows(geometry,box,tri,visit){
  const grid=rowIndex.get(geometry);
  if(!grid)return false;
  const {rows,columns,ny,step}=grid,nz=(rows.length-1)/ny;
  // Surface net vertices lie within one grid interval of the source cell.
  const x0=box.min.x/step-1,x1=box.max.x/step+1;
  const y0=Math.max(0,Math.ceil(box.min.y/step-1)),y1=Math.min(ny-1,box.max.y/step+1);
  const z0=Math.max(0,Math.ceil(box.min.z/step-1)),z1=Math.min(nz-1,box.max.z/step+1);
  const p=geometry.attributes.position,index=geometry.index.array;
  for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++){
    const row=z*ny+y;
    for(let k=rows[row];k<rows[row+1];k++){
      if(columns[k]<x0)continue;
      if(columns[k]>x1)break;
      for(let j=k*6;j<k*6+6;j+=3){
        tri.a.fromBufferAttribute(p,index[j]);
        tri.b.fromBufferAttribute(p,index[j+1]);
        tri.c.fromBufferAttribute(p,index[j+2]);
        visit(tri);
      }
    }
  }
  return true;
}
const search = new Sphere(), bounds=new Box3(), tri = new Triangle(), nearest = new Vector3(), normal = new Vector3();
export function pushSurface(surface, point, radius) {
  const {geometry, matrix, inverse, minScale, bound} = surface;
  if (point.distanceToSquared(bound.center) > (bound.radius+radius)**2) return null;
  search.center.copy(point).applyMatrix4(inverse);
  search.radius = radius/minScale;
  if (!geometry.boundingBox.intersectsSphere(search)) return null;
  let depth = 0;
  function check(face) {
    if(face!==tri)tri.copy(face);
    tri.a.applyMatrix4(matrix); tri.b.applyMatrix4(matrix); tri.c.applyMatrix4(matrix);
    tri.closestPointToPoint(point,nearest);
    nearest.subVectors(point,nearest);
    const distance = nearest.length();
    if (radius-distance <= depth || distance < 1e-8) return;
    depth = radius-distance;
    normal.copy(nearest).divideScalar(distance);
  }
  if(!visitRows(geometry,search.getBoundingBox(bounds),tri,check)){
    const tree = trees.get(geometry) ?? indexMesh(geometry);
    const candidates = [];
    tree.getSphereTriangles(search,candidates);
    for(const face of candidates)check(face);
  }
  if (!depth) return null;
  point.addScaledVector(normal,depth);
  return normal.clone();
}

// Capture the animated exterior in ship-centred metres once per frame.
// The interior, light sprites and exhaust volumes are deliberately excluded.
export function shipContacts(ship,props) {
  const parts=[], centre=new Vector3(), local=new Vector3();
  ship.body.traverse(mesh=>{
    if (!mesh.isMesh || mesh.isInstancedMesh) return;
    if (mesh.material.isShaderMaterial && mesh.geometry.type!=='CircleGeometry') return;
    // The luminous engine cores are smaller than the open nozzle mouths.
    // Close the recess at the back so the annular gap is not an entrance.
    const geometry=mesh.geometry.type==='CircleGeometry'
      ? new CircleGeometry(mesh.geometry.parameters.radius/.72,32)
      : mesh.geometry;
    parts.push({mesh,surface:instanceSurface(geometry,mesh.matrix.clone().identity(),1)});
  });
  let active=false;
  return {
    update(player,shipPosition,planetPosition) {
      centre.copy(shipPosition).sub(planetPosition);
      active=player.distanceToSquared(shipPosition)<180*180;
      if (!active) return;
      ship.group.updateMatrixWorld(true);
      for(const {mesh,surface} of parts) {
        // Hidden parts (a stowed lift, an open gate) are not there to stand
        // on, except ghost groups marked solid (panel collision proxies).
        let o=mesh; surface.off=false; while(o&&o!==ship.body&&!o.userData.solid){ if(!o.visible){surface.off=true;break;} o=o.parent; }
        if(surface.off)continue;
        const m=surface.matrix.copy(mesh.matrixWorld);
        m.elements[12]-=ship.group.position.x;
        m.elements[13]-=ship.group.position.y;
        m.elements[14]-=ship.group.position.z;
        surface.inverse.copy(m).invert();
        surface.minScale=1/surface.inverse.getMaxScaleOnAxis();
        surface.bound.copy(surface.geometry.boundingSphere).applyMatrix4(m);
      }
    },
    collide(point,radius,minR) {
      return this.shipOnly(point,radius,props.collide(point,radius,minR));
    },
    shipOnly(point,radius,hit=null) {
      if (!active) return hit;
      local.copy(point).sub(centre);
      for (const {surface} of parts) {
        if(surface.off)continue;
        const n=pushSurface(surface,local,radius);
        if(n) { hit=n; point.copy(local).add(centre); }
      }
      return hit;
    }
  };
}
