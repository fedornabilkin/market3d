import JSZip from 'jszip';
import { Box3, Vector3 } from 'three';

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// OrcaSlicer assigns filaments to component meshes, PrusaSlicer uses triangle
// ranges within those meshes. Both number extruders from 1, 3MF starts at 0.
function serializeAssembly(id, name, volumes, palette, bounds) {
  const point = new Vector3();
  const meshes = [];
  const components = [];
  const prusa = [];
  const parts = [];
  const label = escapeXml(name);
  for (const { color, positions, indices } of volumes) {
    const partId = id + meshes.length + 1;
    const material = palette.indexOf(color);
    const vertices = [];
    const triangles = [];
    for (let i = 0; i < positions.length; i += 3) {
      bounds.expandByPoint(point.fromArray(positions, i));
      vertices.push(`<vertex x="${positions[i]}" y="${positions[i + 1]}" z="${positions[i + 2]}"/>`);
    }
    for (let i = 0; i < indices.length; i += 3) {
      triangles.push(`<triangle v1="${indices[i]}" v2="${indices[i + 1]}" v3="${indices[i + 2]}" pid="1" p1="${material}"/>`);
    }
    meshes.push(`<object id="${partId}" type="model" pid="1" pindex="${material}" name="${color}"><mesh>`
      + `<vertices>${vertices.join('')}</vertices><triangles>${triangles.join('')}</triangles></mesh></object>`);
    components.push(`<component objectid="${partId}"/>`);
    prusa.push(`<object id="${partId}" instances_count="1"><metadata type="object" key="name" value="${label} ${color}"/>`
      + `<volume firstid="0" lastid="${triangles.length - 1}"><metadata type="volume" key="name" value="${color}"/>`
      + `<metadata type="volume" key="extruder" value="${material + 1}"/></volume></object>`);
    parts.push(`<part id="${partId}" subtype="normal_part"><metadata key="name" value="${color}"/>`
      + `<metadata key="extruder" value="${material + 1}"/></part>`);
  }

  return {
    mesh: meshes.join('') + `<object id="${id}" type="model" name="${label}"><components>${components.join('')}</components></object>`,
    prusa: prusa.join(''),
    orca: `<object id="${id}"><metadata key="name" value="${label}"/>`
      + `<metadata key="extruder" value="${palette.indexOf(volumes[0].color) + 1}"/>${parts.join('')}</object>`,
    instance: `<model_instance><metadata key="object_id" value="${id}"/><metadata key="instance_id" value="0"/>`
      + `<metadata key="identify_id" value="${id}"/></model_instance>`,
    id,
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
    const bounds = new Box3();
    let nextId = 2; // Resource 1 is the material palette.
    for (const [name, parts] of assemblies) {
      const volumes = await buildMaterialVolumes(parts);
      if (!volumes.length) continue;
      for (const { color } of volumes) {
        if (!palette.includes(color)) palette.push(color);
      }
      objects.push(serializeAssembly(nextId, name, volumes, palette, bounds));
      nextId += volumes.length + 1;
    }
    if (!objects.length) throw new Error('Нет геометрии для экспорта 3MF.');

    // Keep the entire layout together on the 200 mm preview bed. An item at
    // the origin can be moved off the plate by Orca's purge tower placement.
    const center = bounds.getCenter(new Vector3());
    const x = Math.max(100 - center.x, -bounds.min.x);
    const y = Math.max(100 - center.y, -bounds.min.y);
    const transform = `1 0 0 0 1 0 0 0 1 ${x} ${y} ${-bounds.min.z}`;
    const header = '<?xml version="1.0" encoding="UTF-8"?>';
    const model = [
      header,
      '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">',
      '<metadata name="Application">VSQR</metadata><metadata name="slic3rpe:Version3mf">1</metadata>',
      '<metadata name="OrcaSlicer">2.3.2</metadata>',
      '<resources><basematerials id="1">',
      ...palette.map(color => `<base name="${color}" displaycolor="${color}FF"/>`),
      '</basematerials>',
      ...objects.map(o => o.mesh),
      '</resources><build>',
      ...objects.map(o => `<item objectid="${o.id}" transform="${transform}"/>`),
      '</build></model>',
    ].join('');

    const zip = new JSZip();
    zip.file('[Content_Types].xml', this.createContentTypesXml());
    zip.file('_rels/.rels', this.createRelsXml());
    zip.file('3D/3dmodel.model', model);
    zip.file('Metadata/model_settings.config', header + '<config>' + objects.map(o => o.orca).join('')
      + '<plate><metadata key="plater_id" value="1"/>' + objects.map(o => o.instance).join('') + '</plate></config>');
    // Orca 2.3.2 also reads diameter and support flags when loading a palette.
    zip.file('Metadata/project_settings.config', JSON.stringify({
      filament_colour: palette,
      default_filament_colour: palette,
      filament_settings_id: palette.map(() => 'Generic PLA'),
      filament_type: palette.map(() => 'PLA'),
      filament_diameter: palette.map(() => '1.75'),
      filament_is_support: palette.map(() => '0'),
    }));
    zip.file('Metadata/Slic3r_PE_model.config', header + '<config>' + objects.map(o => o.prusa).join('') + '</config>');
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
      '<Override PartName="/Metadata/model_settings.config" ContentType="application/xml"/>',
      '<Override PartName="/Metadata/project_settings.config" ContentType="application/json"/>',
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
