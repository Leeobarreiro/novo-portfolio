// Uso:
//   node glb-textures.mjs extract <in.glb> <dir>          -> grava dir/tex-<i>.png
//   node glb-textures.mjs replace <in.glb> <dir> <out.glb> -> troca cada imagem por dir/tex-<i>.jpg
import fs from 'node:fs';
import path from 'node:path';

const [mode, input, dir, output] = process.argv.slice(2);

function readGlb(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('não é GLB');
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8'));
  const binHeader = 20 + jsonLength;
  const binLength = buf.readUInt32LE(binHeader);
  const bin = buf.subarray(binHeader + 8, binHeader + 8 + binLength);
  return { json, bin };
}

const pad4 = (n) => (n + 3) & ~3;

function writeGlb(file, json, bin) {
  const jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPadded = Buffer.concat([jsonBuf, Buffer.alloc(pad4(jsonBuf.length) - jsonBuf.length, 0x20)]);
  const binPadded = Buffer.concat([bin, Buffer.alloc(pad4(bin.length) - bin.length)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binPadded.length, 8);
  const chunk = (type, data) => {
    const h = Buffer.alloc(8);
    h.writeUInt32LE(data.length, 0);
    h.writeUInt32LE(type, 4);
    return Buffer.concat([h, data]);
  };
  fs.writeFileSync(file, Buffer.concat([header, chunk(0x4e4f534a, jsonPadded), chunk(0x004e4942, binPadded)]));
}

const { json, bin } = readGlb(input);
const view = (index) => {
  const bv = json.bufferViews[index];
  return bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
};

if (mode === 'extract') {
  fs.mkdirSync(dir, { recursive: true });
  json.images.forEach((image, i) => fs.writeFileSync(path.join(dir, `tex-${i}.png`), view(image.bufferView)));
  // Mostra o papel de cada imagem: o dilate.ps1 espera a cor (baseColor) no índice informado em -Color.
  const role = (textureIndex) => json.textures?.[textureIndex]?.source;
  json.materials?.forEach((material) => {
    const pbr = material.pbrMetallicRoughness ?? {};
    console.log('cor (baseColor): tex-%s', role(pbr.baseColorTexture?.index));
    console.log('relevo (normal): tex-%s', role(material.normalTexture?.index));
    console.log('metal/rugosidade: tex-%s', role(pbr.metallicRoughnessTexture?.index));
  });
  console.log(`${json.images.length} texturas extraídas`);
} else if (mode === 'replace') {
  const replacements = new Map(
    json.images.map((image, i) => [image.bufferView, fs.readFileSync(path.join(dir, `tex-${i}.jpg`))]),
  );
  // Remonta o buffer binário na ordem original, com as imagens novas e alinhamento de 4 bytes.
  const parts = [];
  let offset = 0;
  json.bufferViews.forEach((bv, index) => {
    const data = replacements.get(index) ?? view(index);
    const padding = pad4(offset) - offset;
    if (padding) parts.push(Buffer.alloc(padding));
    offset += padding;
    bv.byteOffset = offset;
    bv.byteLength = data.length;
    parts.push(data);
    offset += data.length;
  });
  json.images.forEach((image) => (image.mimeType = 'image/jpeg'));
  // --matte: só a cor; sem mapa de relevo e de metal/rugosidade (as emendas deles geram pontinhos).
  if (process.argv.includes('--matte')) {
    json.materials.forEach((material) => {
      delete material.normalTexture;
      const pbr = (material.pbrMetallicRoughness ??= {});
      delete pbr.metallicRoughnessTexture;
      pbr.metallicFactor = 0;
      pbr.roughnessFactor = 0.85;
    });
  }
  const newBin = Buffer.concat(parts);
  json.buffers[0].byteLength = newBin.length;
  writeGlb(output, json, newBin);
  console.log(`gravado ${output}: ${(fs.statSync(output).size / 1024).toFixed(0)} KB`);
}
