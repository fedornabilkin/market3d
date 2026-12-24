// Interfaces used by the calculator for the existing JavaScript model generator.
declare module '@/v3d/V3DFacade' {
  import type { Object3D, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
  import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

  export class V3DFacade {
    constructor(config: { debug: boolean });
    initialize(container: HTMLElement): void;
    getBox(): {
      renderer: WebGLRenderer;
      scene: Scene;
      sceneGraphRoot: Object3D;
      grid: Object3D;
      camera: PerspectiveCamera;
      controls: OrbitControls;
      getNodes(): Record<string, Object3D>;
      replaceModelNodes(nodes: Record<string, Object3D>): void;
    };
    setQRCodeBitMask(data: Uint8Array): void;
    generateModel(config: object): Promise<unknown>;
    setSize(width: number, height: number): void;
    render(): void;
    dispose(): void;
  }
}

declare module 'qrcode' {
  export function create(content: string, options: { errorCorrectionLevel: string }): {
    modules: { data: Uint8Array };
  };
}

declare module '@/components/example/demoModels' {
  export function exampleRoute(model: string): { name: string; query: { example: string } };
  export function demoSettings(model: 'grz'): object;
}

declare module '@/v3d/generator/GRZGenerator' {
  import type { Object3D } from 'three';
  export default class GRZGenerator {
    constructor(options: object);
    generate(): Record<string, Object3D>;
  }
}
