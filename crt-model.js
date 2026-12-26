// Reads the simple GLB exported by GeoMeshy: positions, normals, vertex colours and one material per part.
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC3: 3, VEC4: 4 };

export async function loadModel(THREE, url, colors) {
  const response = await fetch(url, AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : {});
  if (!response.ok) throw new Error(`Model: HTTP ${response.status}`);
  const file = await response.arrayBuffer();
  const view = new DataView(file);
  const jsonLength = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, jsonLength)));
  const binaryStart = 28 + jsonLength;

  function attribute(index) {
    const accessor = gltf.accessors[index];
    const bufferView = gltf.bufferViews[accessor.bufferView];
    const start = binaryStart + (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
    const size = SIZES[accessor.type];
    const array = new TYPES[accessor.componentType](file, start, accessor.count * size);
    return new THREE.BufferAttribute(array, size, accessor.normalized);
  }

  const materials = gltf.materials.map(({ name, pbrMetallicRoughness }) => new THREE.MeshStandardMaterial({
    color: colors[name], roughness: pbrMetallicRoughness.roughnessFactor, metalness: 0, vertexColors: true,
  }));
  const parts = {};
  for (const node of gltf.nodes) {
    parts[node.name] = gltf.meshes[node.mesh].primitives.map(primitive => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', attribute(primitive.attributes.POSITION));
      geometry.setAttribute('normal', attribute(primitive.attributes.NORMAL));
      const shade = attribute(primitive.attributes.COLOR_0);
      // This scene works in display colour, while GLB stores linear values.
      const display = new Float32Array(shade.count * 3);
      for (let i = 0; i < shade.count; i++) {
        display[i * 3] = shade.getX(i) ** (1 / 2.2);
        display[i * 3 + 1] = shade.getY(i) ** (1 / 2.2);
        display[i * 3 + 2] = shade.getZ(i) ** (1 / 2.2);
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(display, 3));
      geometry.setIndex(attribute(primitive.indices));
      const mesh = new THREE.Mesh(geometry, materials[primitive.material]);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }
  return parts;
}
