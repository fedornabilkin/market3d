import JSZip from 'jszip';

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// 3MF core assigns materials to triangles. PrusaSlicer additionally needs the
// triangle range of each printable volume and its one-based extruder number.
function serializeObject(id, name, volumes, palette) {
  const vertices = [];
  const triangles = [];
  const ranges = [];
  for (const { color, positions, indices } of volumes) {
    const startVertex = vertices.length;
    const first = triangles.length;
    const material = palette.indexOf(color);
    for (let i = 0; i < positions.length; i += 3) {
      vertices.push(`<vertex x="${positions[i]}" y="${positions[i + 1]}" z="${positions[i + 2]}"/>`);
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = startVertex + indices[i];
      const b = startVertex + indices[i + 1];
      const c = startVertex + indices[i + 2];
      triangles.push(`<triangle v1="${a}" v2="${b}" v3="${c}" pid="1" p1="${material}"/>`);
    }
    ranges.push(`<volume firstid="${first}" lastid="${triangles.length - 1}">`
      + `<metadata type="volume" key="name" value="${color}"/>`
      + `<metadata type="volume" key="extruder" value="${material + 1}"/></volume>`);
  }

  return {
    mesh: `<object id="${id}" type="model" pid="1" pindex="${palette.indexOf(volumes[0].color)}" name="${escapeXml(name)}"><mesh>`
      + `<vertices>${vertices.join('')}</vertices><triangles>${triangles.join('')}</triangles></mesh></object>`,
    config: `<object id="${id}" instances_count="1"><metadata type="object" key="name" value="${escapeXml(name)}"/>${ranges.join('')}</object>`,
    item: `<item objectid="${id}"/>`,
  };
}

export class ThreeMFExporter {
  async parse(nodes) {
    const { buildMaterialVolumes } = await import('@/v3d/print/ManifoldKernel');
    const assemblies = new Map();
    for (const node of Object.values(nodes)) {
      if (!node) continue;
      const name = node.userData.printObjectName ?? 'Model';
      if (!assemblies.has(name)) assemblies.set(name, []);
      assemblies.get(name).push(node);
    }

    const objects = [];
    const palette = [];
    for (const [name, parts] of assemblies) {
      const volumes = await buildMaterialVolumes(parts);
      if (!volumes.length) continue;
      for (const { color } of volumes) {
        if (!palette.includes(color)) palette.push(color);
      }
      objects.push(serializeObject(objects.length + 2, name, volumes, palette));
    }
    if (!objects.length) throw new Error('Нет геометрии для экспорта 3MF.');

    const header = '<?xml version="1.0" encoding="UTF-8"?>';
    const model = [
      header,
      '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">',
      '<metadata name="Application">VSQR</metadata><metadata name="slic3rpe:Version3mf">1</metadata>',
      '<resources><basematerials id="1">',
      ...palette.map(color => `<base name="${color}" displaycolor="${color}FF"/>`),
      '</basematerials>',
      ...objects.map(o => o.mesh),
      '</resources><build>',
      ...objects.map(o => o.item),
      '</build></model>',
    ].join('');

    const zip = new JSZip();
    zip.file('[Content_Types].xml', this.createContentTypesXml());
    zip.file('_rels/.rels', this.createRelsXml());
    zip.file('3D/3dmodel.model', model);
    zip.file('Metadata/Slic3r_PE_model.config', header + '<config>' + objects.map(o => o.config).join('') + '</config>');
    zip.file('Metadata/Slic3r_PE.config', [
      '; VSQR',
      `; filament_colour = ${palette.join(';')}`,
      `; extruder_colour = ${palette.join(';')}`,
      // Prusa determines the number of filament slots from the nozzle list.
      `; nozzle_diameter = ${palette.map(() => '0.4').join(',')}`,
      '',
    ].join('\n'));

    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }

  createContentTypesXml() {
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
      '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>',
      '<Override PartName="/Metadata/Slic3r_PE_model.config" ContentType="application/xml"/>',
      '<Override PartName="/Metadata/Slic3r_PE.config" ContentType="text/plain"/>',
      '</Types>',
    ].join('');
  }

  createRelsXml() {
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>',
      '</Relationships>',
    ].join('');
  }
}
